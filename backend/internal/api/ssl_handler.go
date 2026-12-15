package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
)

// handleGetSSLCertificates returns the active TLS certificate status
func (s *Server) handleGetSSLCertificates(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(s.store.GetSSLCertificates())
}

// handleProvisionSSLCertificate generates or issues a new TLS certificate
func (s *Server) handleProvisionSSLCertificate(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Domain     string   `json:"domain"`
		SANs       []string `json:"sans"`
		AdminEmail string   `json:"admin_email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, `{"error": "invalid payload"}`, http.StatusBadRequest)
		return
	}

	cert, err := s.store.ProvisionSSLCertificate(body.Domain, body.SANs, body.AdminEmail)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(cert)
}

// handleRenewSSLCertificate forces an immediate renewal
func (s *Server) handleRenewSSLCertificate(w http.ResponseWriter, r *http.Request) {
	certs := s.store.GetSSLCertificates()
	domain := strings.TrimSpace(os.Getenv("SMTP_HOSTNAME"))
	if domain == "" {
		domain = s.store.GetEffectiveDomain()
	}
	var sans []string
	if len(certs) > 0 {
		domain = certs[0].Domain
		sans = certs[0].SANs
	}

	cert, err := s.store.ProvisionSSLCertificate(domain, sans, "admin@"+s.store.GetEffectiveDomain())
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(cert)
}
