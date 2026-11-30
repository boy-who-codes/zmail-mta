package api

import (
	"encoding/json"
	"fmt"
	"net/http"
)

// handleGetSeedFleet returns available physical seed inboxes in the network
func (s *Server) handleGetSeedFleet(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(s.store.GetSeedFleet())
}

// handleDispatchLiveSeedTest triggers a live probe across the seed mesh
func (s *Server) handleDispatchLiveSeedTest(w http.ResponseWriter, r *http.Request) {
	var body struct {
		FromEmail string `json:"from_email"`
		Subject   string `json:"subject"`
		HTMLBody  string `json:"html_body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, `{"error": "invalid payload"}`, http.StatusBadRequest)
		return
	}

	res, err := s.store.DispatchLiveSeedTest(body.FromEmail, body.Subject, body.HTMLBody)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
}
