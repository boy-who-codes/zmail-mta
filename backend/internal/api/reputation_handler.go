package api

import (
	"encoding/json"
	"net/http"

	"mailops.io/backend/internal/store"
)

func (s *Server) handleKumoEventIngest(w http.ResponseWriter, r *http.Request) {
	var ev store.KumoDeliveryEvent
	if err := json.NewDecoder(r.Body).Decode(&ev); err != nil {
		http.Error(w, `{"error": "invalid kumo event payload"}`, http.StatusBadRequest)
		return
	}
	tripped, msg := s.store.ProcessKumoDeliveryEvent(ev)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"ok":                      true,
		"circuit_breaker_tripped": tripped,
		"message":                 msg,
	})
}

func (s *Server) handleGetReputationShield(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(s.store.GetReputationShieldStatus())
}

func (s *Server) handleRunRBLWatchdogScan(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireMasterAdmin(w, r); !ok {
		return
	}
	alerts := s.store.RunRBLWatchdogScan()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"scanned":        true,
		"alerts_created": len(alerts),
		"alerts":         alerts,
	})
}
