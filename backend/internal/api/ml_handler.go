package api

import (
	"encoding/json"
	"net/http"

	"mailops.io/backend/internal/ml"
)

func (s *Server) handleMLScoreOutbound(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Subject string `json:"subject"`
		Body    string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "invalid json payload"}`, http.StatusBadRequest)
		return
	}
	res := ml.ScoreOutbound(req.Subject, req.Body)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(res)
}

func (s *Server) handleMLClassifyInbound(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Subject string `json:"subject"`
		Body    string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "invalid json payload"}`, http.StatusBadRequest)
		return
	}
	res := ml.ClassifyInbound(req.Subject, req.Body)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(res)
}

func (s *Server) handleMLInsights(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"bandit_arms":          ml.GetBandit().Snapshot(),
		"transformers_enabled": ml.IsTransformersEnabled(),
		"sidecar_health":       ml.GetSidecarHealth(),
		"algorithm":            "Thompson Sampling (Beta-Bernoulli) + EWMA Anomaly Guard + STO + Logistic Lead Risk",
	})
}

func (s *Server) handleMLSTO(w http.ResponseWriter, r *http.Request) {
	email := r.URL.Query().Get("email")
	hour, source := ml.GetSTO().BestSendHourUTC(email)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"email":             email,
		"best_send_hour_utc": hour,
		"source":            source,
	})
}

func (s *Server) handleMLLeadRisk(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "invalid json payload"}`, http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(ml.ScoreLeadBounceRisk(req.Email))
}
