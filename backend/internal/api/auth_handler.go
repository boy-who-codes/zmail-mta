package api

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"mailops.io/backend/internal/models"
)

var (
	authSecretOnce sync.Once
	authSecretKey  []byte
)

// getAuthHMACSecret dynamically loads or generates a 32-byte random HMAC-SHA256 signing key.
func getAuthHMACSecret() []byte {
	authSecretOnce.Do(func() {
		if envSecret := strings.TrimSpace(os.Getenv("AUTH_HMAC_SECRET")); envSecret != "" {
			authSecretKey = []byte(envSecret)
			return
		}
		for _, p := range []string{"data/.auth_secret", "/app/data/.auth_secret"} {
			if data, err := os.ReadFile(p); err == nil && len(strings.TrimSpace(string(data))) >= 16 {
				authSecretKey = []byte(strings.TrimSpace(string(data)))
				return
			}
		}
		buf := make([]byte, 32)
		_, _ = rand.Read(buf)
		hexKey := hex.EncodeToString(buf)
		authSecretKey = []byte(hexKey)
		_ = os.MkdirAll("data", 0700)
		_ = os.WriteFile(filepath.Join("data", ".auth_secret"), []byte(hexKey), 0600)
	})
	return authSecretKey
}

// GetMasterAdminCredentials dynamically resolves master credentials from environment variables or cred.txt file
// No credentials are hardcoded anywhere in the codebase.
func GetMasterAdminCredentials() (string, string) {
	user := strings.TrimSpace(os.Getenv("MASTER_ADMIN_USER"))
	pass := strings.TrimSpace(os.Getenv("MASTER_ADMIN_PASSWORD"))

	if user != "" && pass != "" {
		return strings.ToLower(user), pass
	}

	// Try resolving from cred.txt in candidate locations
	candidatePaths := []string{
		"cred.txt",
		"/app/cred.txt",
		"/app/data/cred.txt",
		"data/cred.txt",
		"../cred.txt",
		"../../cred.txt",
	}

	for _, path := range candidatePaths {
		data, err := os.ReadFile(path)
		if err != nil {
			continue
		}
		lines := strings.Split(string(data), "\n")
		for _, line := range lines {
			line = strings.TrimSpace(line)
			lower := strings.ToLower(line)
			if strings.HasPrefix(lower, "master email / username:") || strings.HasPrefix(lower, "master email:") || strings.HasPrefix(lower, "master username:") {
				parts := strings.SplitN(line, ":", 2)
				if len(parts) == 2 && user == "" {
					user = strings.TrimSpace(parts[1])
				}
			} else if strings.HasPrefix(lower, "master password:") {
				parts := strings.SplitN(line, ":", 2)
				if len(parts) == 2 && pass == "" {
					pass = strings.TrimSpace(parts[1])
				}
			}
		}
		if user != "" && pass != "" {
			return strings.ToLower(user), pass
		}
	}

	return strings.ToLower(user), pass
}

// GenerateAuthToken creates a tamper-proof HMAC-SHA256 signed bearer token
func GenerateAuthToken(user models.AuthUser) (string, error) {
	if user.ExpiresAt == 0 {
		user.ExpiresAt = time.Now().Add(7 * 24 * time.Hour).Unix()
	}
	payloadBytes, err := json.Marshal(user)
	if err != nil {
		return "", err
	}
	payloadB64 := base64.RawURLEncoding.EncodeToString(payloadBytes)

	mac := hmac.New(sha256.New, getAuthHMACSecret())
	mac.Write([]byte(payloadB64))
	sigB64 := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))

	return payloadB64 + "." + sigB64, nil
}

// ValidateAuthToken verifies token signature and expiration
func ValidateAuthToken(tokenStr string) (*models.AuthUser, error) {
	parts := strings.Split(tokenStr, ".")
	if len(parts) != 2 {
		return nil, fmt.Errorf("malformed authentication token")
	}

	payloadB64 := parts[0]
	sigB64 := parts[1]

	mac := hmac.New(sha256.New, getAuthHMACSecret())
	mac.Write([]byte(payloadB64))
	expectedSig := mac.Sum(nil)

	actualSig, err := base64.RawURLEncoding.DecodeString(sigB64)
	if err != nil || !hmac.Equal(actualSig, expectedSig) {
		return nil, fmt.Errorf("invalid token cryptographic signature")
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(payloadB64)
	if err != nil {
		return nil, fmt.Errorf("invalid token payload encoding")
	}

	var user models.AuthUser
	if err := json.Unmarshal(payloadBytes, &user); err != nil {
		return nil, fmt.Errorf("invalid token payload json")
	}

	if time.Now().Unix() > user.ExpiresAt {
		return nil, fmt.Errorf("authentication token has expired")
	}

	return &user, nil
}

// authenticateRequest extracts and validates the caller's session token
func (s *Server) authenticateRequest(r *http.Request) (*models.AuthUser, error) {
	// 1. Authorization header: "Bearer <token>"
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
		token := strings.TrimSpace(authHeader[7:])
		if token != "" {
			return ValidateAuthToken(token)
		}
	}

	// 2. X-Auth-Token header
	if token := r.Header.Get("X-Auth-Token"); token != "" {
		return ValidateAuthToken(token)
	}

	// 3. Query param for downloads/webhooks
	if token := r.URL.Query().Get("token"); token != "" {
		return ValidateAuthToken(token)
	}

	// 4. Session Cookie
	if cookie, err := r.Cookie("mailops_session"); err == nil && cookie.Value != "" {
		return ValidateAuthToken(cookie.Value)
	}

	return nil, fmt.Errorf("no authorization token provided")
}

// handleAuthLogin processes login for both Master Admin and Tenants
func (s *Server) handleAuthLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, `{"error": "Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}

	var req models.AuthLoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	cleanUser := strings.TrimSpace(strings.ToLower(req.Username))

	// 1. Check Master Admin Credentials dynamically (from environment or cred.txt)
	masterUser, masterPass := GetMasterAdminCredentials()
	if masterUser != "" && masterPass != "" {
		if (cleanUser == masterUser || cleanUser == "admin@"+masterUser) && req.Password == masterPass {
			authUser := models.AuthUser{
				Role:             "master_admin",
				Username:         masterUser,
				Name:             "Master Administrator",
				CanManageTenants: true,
				ExpiresAt:        time.Now().Add(7 * 24 * time.Hour).Unix(),
			}

			token, err := GenerateAuthToken(authUser)
			if err != nil {
				http.Error(w, `{"error": "Failed to generate session token"}`, http.StatusInternalServerError)
				return
			}

			http.SetCookie(w, &http.Cookie{
				Name:     "mailops_session",
				Value:    token,
				Path:     "/",
				HttpOnly: true,
				SameSite: http.SameSiteLaxMode,
				MaxAge:   7 * 24 * 3600,
			})
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(models.AuthResponse{
				Token:            token,
				Role:             authUser.Role,
				Username:         authUser.Username,
				Name:             authUser.Name,
				CanManageTenants: authUser.CanManageTenants,
			})
			return
		}
	}

	// 1b. Check Persisted Additional Master Admin Accounts
	if adm, ok := s.store.VerifyAdminLogin(cleanUser, req.Password); ok && adm != nil {
		authUser := models.AuthUser{
			Role:             "master_admin",
			Username:         adm.Username,
			Name:             adm.Name,
			CanManageTenants: true,
			ExpiresAt:        time.Now().Add(7 * 24 * time.Hour).Unix(),
		}

		token, err := GenerateAuthToken(authUser)
		if err != nil {
			http.Error(w, `{"error": "Failed to generate session token"}`, http.StatusInternalServerError)
			return
		}

		http.SetCookie(w, &http.Cookie{
			Name:     "mailops_session",
			Value:    token,
			Path:     "/",
			HttpOnly: true,
			SameSite: http.SameSiteLaxMode,
			MaxAge:   7 * 24 * 3600,
		})
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(models.AuthResponse{
			Token:            token,
			Role:             authUser.Role,
			Username:         authUser.Username,
			Name:             authUser.Name,
			CanManageTenants: authUser.CanManageTenants,
		})
		return
	}

	// 2. Check Tenant Credentials
	sub, err := s.store.VerifyTenantLogin(req.Username, req.Password)
	if err == nil && sub != nil {
		authUser := models.AuthUser{
			Role:             "tenant",
			Username:         sub.Email,
			Name:             sub.Name,
			TenantID:         sub.ID,
			DedicatedPool:    sub.DedicatedPool,
			AllowedDomains:   sub.AllowedDomains,
			CanManageTenants: false,
			ExpiresAt:        time.Now().Add(7 * 24 * time.Hour).Unix(),
		}

		token, err := GenerateAuthToken(authUser)
		if err != nil {
			http.Error(w, `{"error": "Failed to generate session token"}`, http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(models.AuthResponse{
			Token:            token,
			Role:             authUser.Role,
			Username:         authUser.Username,
			Name:             authUser.Name,
			TenantID:         authUser.TenantID,
			DedicatedPool:    authUser.DedicatedPool,
			AllowedDomains:   authUser.AllowedDomains,
			CanManageTenants: authUser.CanManageTenants,
		})
		return
	}

	// Invalid credentials
	http.Error(w, `{"error": "Invalid username/email or password"}`, http.StatusUnauthorized)
}

// handleAuthMe returns current session details based on bearer token
func (s *Server) handleAuthMe(w http.ResponseWriter, r *http.Request) {
	user, err := s.authenticateRequest(r)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusUnauthorized)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(models.AuthResponse{
		Role:             user.Role,
		Username:         user.Username,
		Name:             user.Name,
		TenantID:         user.TenantID,
		DedicatedPool:    user.DedicatedPool,
		AllowedDomains:   user.AllowedDomains,
		CanManageTenants: user.CanManageTenants,
	})
}

// requireMasterAdmin enforces that the caller is authenticated with role == "master_admin".
func (s *Server) requireMasterAdmin(w http.ResponseWriter, r *http.Request) (*models.AuthUser, bool) {
	user, err := s.authenticateRequest(r)
	if err != nil {
		http.Error(w, `{"error": "Unauthorized"}`, http.StatusUnauthorized)
		return nil, false
	}
	if user.Role != "master_admin" {
		http.Error(w, `{"error": "Forbidden: Master Administrator access required"}`, http.StatusForbidden)
		return nil, false
	}
	return user, true
}

func (s *Server) handleListAdmins(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireMasterAdmin(w, r); !ok {
		return
	}
	masterUser, _ := GetMasterAdminCredentials()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]any{
		"primary_admin": masterUser,
		"admins":        s.store.ListAdminUsers(),
	})
}

func (s *Server) handleCreateAdmin(w http.ResponseWriter, r *http.Request) {
	caller, ok := s.requireMasterAdmin(w, r)
	if !ok {
		return
	}
	var req struct {
		Username string `json:"username"`
		Name     string `json:"name"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "Invalid JSON payload"}`, http.StatusBadRequest)
		return
	}
	masterUser, _ := GetMasterAdminCredentials()
	if strings.EqualFold(strings.TrimSpace(req.Username), masterUser) {
		http.Error(w, `{"error": "Cannot overwrite primary master admin"}`, http.StatusBadRequest)
		return
	}
	created, err := s.store.CreateAdminUser(req.Username, req.Name, req.Password, caller.Username)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(created)
}

func (s *Server) handleDeleteAdmin(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireMasterAdmin(w, r); !ok {
		return
	}
	id := strings.TrimSpace(r.URL.Query().Get("id"))
	if id == "" {
		http.Error(w, `{"error": "id parameter required"}`, http.StatusBadRequest)
		return
	}
	if err := s.store.DeleteAdminUser(id); err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]bool{"deleted": true})
}
