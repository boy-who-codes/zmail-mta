package store

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// AdminUser represents an additional Master Administrator account persisted on disk.
type AdminUser struct {
	ID           string    `json:"id"`
	Username     string    `json:"username"`
	Name         string    `json:"name"`
	PasswordHash string    `json:"password_hash,omitempty"`
	Salt         string    `json:"salt,omitempty"`
	CreatedBy    string    `json:"created_by"`
	CreatedAt    time.Time `json:"created_at"`
}

var (
	adminsMu     sync.RWMutex
	adminsLoaded bool
	adminUsers   = make([]AdminUser, 0)
)

func resolveAdminsPath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "admins.json")
		}
	}
	return filepath.Join("data", "admins.json")
}

func ensureAdminsLoadedLocked() {
	if adminsLoaded {
		return
	}
	adminsLoaded = true
	data, err := os.ReadFile(resolveAdminsPath())
	if err != nil {
		return
	}
	var loaded []AdminUser
	if json.Unmarshal(data, &loaded) == nil {
		adminUsers = loaded
	}
}

func saveAdminsLocked() {
	path := resolveAdminsPath()
	_ = os.MkdirAll(filepath.Dir(path), 0700)
	payload, err := json.MarshalIndent(adminUsers, "", "  ")
	if err == nil {
		_ = os.WriteFile(path, payload, 0600)
	}
}

func hashAdminPassword(password, salt string) string {
	sum := sha256.Sum256([]byte(salt + ":" + password))
	return hex.EncodeToString(sum[:])
}

// ListAdminUsers returns all secondary master_admin accounts without password hashes.
func (s *Store) ListAdminUsers() []AdminUser {
	adminsMu.Lock()
	defer adminsMu.Unlock()
	ensureAdminsLoadedLocked()

	out := make([]AdminUser, 0, len(adminUsers))
	for _, a := range adminUsers {
		out = append(out, AdminUser{
			ID:        a.ID,
			Username:  a.Username,
			Name:      a.Name,
			CreatedBy: a.CreatedBy,
			CreatedAt: a.CreatedAt,
		})
	}
	return out
}

// CreateAdminUser creates and persists a new master_admin account.
func (s *Store) CreateAdminUser(username, name, password, createdBy string) (*AdminUser, error) {
	cleanUser := strings.TrimSpace(strings.ToLower(username))
	cleanName := strings.TrimSpace(name)
	if cleanUser == "" || len(password) < 8 {
		return nil, fmt.Errorf("username and a password of at least 8 characters are required")
	}
	if cleanName == "" {
		cleanName = cleanUser
	}

	adminsMu.Lock()
	defer adminsMu.Unlock()
	ensureAdminsLoadedLocked()

	for _, existing := range adminUsers {
		if strings.EqualFold(existing.Username, cleanUser) {
			return nil, fmt.Errorf("admin user %q already exists", cleanUser)
		}
	}

	saltBytes := make([]byte, 16)
	_, _ = rand.Read(saltBytes)
	salt := hex.EncodeToString(saltBytes)

	created := AdminUser{
		ID:           fmt.Sprintf("adm-%d", time.Now().UnixNano()),
		Username:     cleanUser,
		Name:         cleanName,
		PasswordHash: hashAdminPassword(password, salt),
		Salt:         salt,
		CreatedBy:    createdBy,
		CreatedAt:    time.Now().UTC(),
	}
	adminUsers = append(adminUsers, created)
	saveAdminsLocked()

	return &AdminUser{
		ID:        created.ID,
		Username:  created.Username,
		Name:      created.Name,
		CreatedBy: created.CreatedBy,
		CreatedAt: created.CreatedAt,
	}, nil
}

// DeleteAdminUser removes a secondary master_admin account by ID.
func (s *Store) DeleteAdminUser(id string) error {
	adminsMu.Lock()
	defer adminsMu.Unlock()
	ensureAdminsLoadedLocked()

	for i, a := range adminUsers {
		if a.ID == id {
			adminUsers = append(adminUsers[:i], adminUsers[i+1:]...)
			saveAdminsLocked()
			return nil
		}
	}
	return fmt.Errorf("admin user not found")
}

// VerifyAdminLogin checks credentials against persisted secondary master_admin accounts.
func (s *Store) VerifyAdminLogin(username, password string) (*AdminUser, bool) {
	cleanUser := strings.TrimSpace(strings.ToLower(username))
	if cleanUser == "" || password == "" {
		return nil, false
	}

	adminsMu.Lock()
	defer adminsMu.Unlock()
	ensureAdminsLoadedLocked()

	for _, a := range adminUsers {
		if strings.EqualFold(a.Username, cleanUser) || strings.EqualFold("admin@"+a.Username, cleanUser) {
			expected := hashAdminPassword(password, a.Salt)
			if subtle.ConstantTimeCompare([]byte(expected), []byte(a.PasswordHash)) == 1 {
				return &AdminUser{
					ID:        a.ID,
					Username:  a.Username,
					Name:      a.Name,
					CreatedBy: a.CreatedBy,
					CreatedAt: a.CreatedAt,
				}, true
			}
		}
	}
	return nil, false
}
