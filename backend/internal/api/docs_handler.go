package api

import (
	"encoding/json"
	"net/http"
)

type DocSection struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Category    string   `json:"category"`
	ReadTime    string   `json:"read_time"`
	Description string   `json:"description"`
	Content     string   `json:"content"`
	Endpoints   []string `json:"endpoints,omitempty"`
}

// handleGetDocs serves dynamically generated system blueprints, architecture specs, and API documentation
func (s *Server) handleGetDocs(w http.ResponseWriter, r *http.Request) {
	docs := []DocSection{
		{
			ID:          "quickstart",
			Title:       "HawkMTA Cluster Quickstart",
			Category:    "Getting Started",
			ReadTime:    "3 min",
			Description: "Initial setup, domain verification, and high-velocity ESMTP submission.",
			Content: "HawkMTA combines high-velocity modern MTA infrastructure with developer-first API controls:\n\n" +
				"• KumoMTA Core: Live daemon listening on port 2525 (ESMTP) and port 8000 (HTTP administration).\n" +
				"• Dovecot IMAP: Local authentication database stored in /etc/dovecot/users.\n" +
				"• Roundcube Webmail: Webmail client listening on HTTP port 8085.\n" +
				"• Go Control Plane: Central state spool, multi-tenant RBAC, and deliverability doctor listening on port 8080.\n" +
				"• Next.js Desktop OS: High-precision Resend/Linear cold monochrome user interface.",
			Endpoints: []string{
				"POST /api/v1/auth/login",
				"POST /api/v1/inject",
				"GET /api/v1/system/status",
			},
		},
		{
			ID:          "kumomta-policy",
			Title:       "KumoMTA Lua Shaping Policy",
			Category:    "MTA Configuration",
			ReadTime:    "5 min",
			Description: "Custom queue routing, egress pool binding, and MX-specific rate limits.",
			Content: "HawkMTA automatically generates /api/v1/kumo/policy.lua dynamically based on configured sending IP pools and rate-limiting profiles.\n\n" +
				"KumoMTA reads this policy at boot and reloads dynamically when IP pools or rate limits are updated via the HawkMTA dashboard.",
			Endpoints: []string{
				"GET /api/v1/kumo/policy.lua",
				"GET /api/v1/kumo/admin/queues",
				"POST /api/v1/kumo/admin/suspend",
			},
		},
		{
			ID:          "api-keys",
			Title:       "API Keys & Multi-Tenant RBAC",
			Category:    "Security",
			ReadTime:    "4 min",
			Description: "Tenant isolation, scoped permissions, and dedicated IP pool assignment.",
			Content: "Authenticate requests using either Authorization: Bearer <key> or X-API-Key: <key> headers.\n\n" +
				"Scopes supported:\n" +
				"• mail:send - Inject and spool messages\n" +
				"• analytics:read - Retrieve delivery metrics\n" +
				"• suppressions:write - Add addresses to suppression list\n" +
				"• domains:write - Add and verify sending domains",
			Endpoints: []string{
				"GET /api/v1/apikeys",
				"POST /api/v1/apikeys",
				"POST /api/v1/subaccounts",
			},
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(docs)
}

// handleTriggerWorkflowEvent triggers workflows based on an incoming event
func (s *Server) handleTriggerWorkflowEvent(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, `{"error": "Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Event       string                 `json:"event"`
		TargetEmail string                 `json:"target_email"`
		Payload     map[string]interface{} `json:"payload"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Event == "" {
		http.Error(w, `{"error": "event name is required"}`, http.StatusBadRequest)
		return
	}

	results, err := s.store.TriggerEvent(req.Event, req.TargetEmail, req.Payload)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"event":    req.Event,
		"executed": len(results),
		"results":  results,
	})
}
