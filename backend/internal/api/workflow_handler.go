package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"mailops.io/backend/internal/models"
)

// handleGetWorkflows returns all saved visual workflow graphs
func (s *Server) handleGetWorkflows(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	if id != "" {
		wf, err := s.store.GetWorkflow(id)
		if err != nil {
			http.Error(w, err.Error(), http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(wf)
		return
	}

	wfs := s.store.GetWorkflows()
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(wfs)
}

// handleSaveWorkflow creates or updates a visual workflow graph
func (s *Server) handleSaveWorkflow(w http.ResponseWriter, r *http.Request) {
	var wf models.Workflow
	if err := json.NewDecoder(r.Body).Decode(&wf); err != nil {
		http.Error(w, "invalid request payload: "+err.Error(), http.StatusBadRequest)
		return
	}

	saved, err := s.store.SaveWorkflow(wf)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(saved)
}

// handleDeleteWorkflow removes a workflow by ID
func (s *Server) handleDeleteWorkflow(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	if id == "" {
		var body struct {
			ID string `json:"id"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		id = body.ID
	}

	if strings.TrimSpace(id) == "" {
		http.Error(w, "workflow id is required", http.StatusBadRequest)
		return
	}

	if err := s.store.DeleteWorkflow(id); err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "Workflow deleted successfully",
		"id":      id,
	})
}

// handleExecuteWorkflow runs the workflow graph through trigger -> conditions/delays -> email steps
func (s *Server) handleExecuteWorkflow(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ID          string `json:"id"`
		WorkflowID  string `json:"workflow_id"`
		TargetEmail string `json:"target_email"`
	}

	_ = json.NewDecoder(r.Body).Decode(&req)
	targetID := req.ID
	if targetID == "" {
		targetID = req.WorkflowID
	}
	if targetID == "" {
		targetID = r.URL.Query().Get("id")
	}

	if targetID == "" {
		http.Error(w, "workflow id is required for execution", http.StatusBadRequest)
		return
	}

	result, err := s.store.ExecuteWorkflow(targetID, req.TargetEmail)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(result)
}
