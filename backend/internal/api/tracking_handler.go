package api

import (
	"encoding/json"
	"net/http"
	"regexp"
	"strings"

	"mailops.io/backend/internal/store"
)

// 1x1 transparent GIF (43 bytes)
var transparentGIF = []byte{
	0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
	0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff,
	0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x01, 0x00,
	0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00,
	0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44,
	0x01, 0x00, 0x3b,
}

var validTrackingIDRegex = regexp.MustCompile(`^[a-zA-Z0-9_-]{4,96}$`)

// handleTrackOpen records an open event and responds with a 1x1 transparent GIF.
func (s *Server) handleTrackOpen(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/t/o/")
	id = strings.TrimSuffix(id, ".gif")
	id = strings.TrimSpace(id)

	if validTrackingIDRegex.MatchString(id) {
		s.store.RecordMessageOpen(id)
	}

	w.Header().Set("Content-Type", "image/gif")
	w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
	w.Header().Set("Pragma", "no-cache")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(transparentGIF)
}

// handleTrackClick verifies HMAC-signed destination URLs before recording clicks and redirecting.
func (s *Server) handleTrackClick(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(strings.TrimPrefix(r.URL.Path, "/t/c/"))
	target := strings.TrimSpace(r.URL.Query().Get("u"))
	sig := strings.TrimSpace(r.URL.Query().Get("sig"))

	if !validTrackingIDRegex.MatchString(id) || !store.VerifyTrackingURL(id, target, sig) {
		w.Header().Set("Content-Type", "application/json")
		http.Error(w, `{"error": "invalid or tampered tracking link"}`, http.StatusForbidden)
		return
	}

	s.store.RecordMessageClick(id)

	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	http.Redirect(w, r, target, http.StatusFound)
}

// handleGetCampaignAnalytics returns full delivery/open/click metrics for a campaign.
func (s *Server) handleGetCampaignAnalytics(w http.ResponseWriter, r *http.Request) {
	campaignID := strings.TrimSpace(r.PathValue("id"))
	if !validTrackingIDRegex.MatchString(campaignID) {
		http.Error(w, `{"error": "invalid campaign id"}`, http.StatusBadRequest)
		return
	}

	analytics, err := s.store.GetCampaignAnalytics(campaignID)
	if err != nil {
		http.Error(w, `{"error": "campaign not found"}`, http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(analytics)
}
