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
				"GET /api/v1/admins",
				"POST /api/v1/admins",
			},
		},
		{
			ID:          "compliance-engine",
			Title:       "Updatable Compliance Engine (CAN-SPAM / GDPR / CCPA / DPDP 2023)",
			Category:    "Compliance",
			ReadTime:    "4 min",
			Description: "Dynamic compliance rules, RFC 8058 one-click headers, and public opt-in/out portals.",
			Content: "HawkMTA injects mandatory legal footers and RFC 8058 List-Unsubscribe-Post headers dynamically from compliance-config.json.\n\n" +
				"Public endpoints (exempt from auth & gateway stealth 404):\n" +
				"• GET/POST /unsubscribe — Instant one-click opt-out + auto-suppression\n" +
				"• GET/POST /subscribe — Public double/opt-in subscription portal\n" +
				"• GET/POST /privacy-preferences — CCPA/CPRA & India DPDP 2023 Do-Not-Sell / Consent Withdrawal portal\n\n" +
				"Master Admins can edit rules, compulsory flags, footer labels, and grievance officer email live via Campaigns → Compliance Studio.",
			Endpoints: []string{
				"GET /api/v1/compliance/config",
				"PUT /api/v1/compliance/config",
				"GET /api/v1/compliance/status",
				"POST /unsubscribe",
				"POST /subscribe",
				"POST /privacy-preferences",
			},
		},
		{
			ID:          "million-scale-ingest",
			Title:       "Million-Scale Bulk Ingestion & Redis Worker Pool",
			Category:    "Performance",
			ReadTime:    "4 min",
			Description: "Pipelined Redis Stream ingestion, 32+ parallel workers, and debounced atomic persistence.",
			Content: "For 100k–1M+ emails/day, use POST /api/v1/ingest/bulk instead of single synchronous sends.\n\n" +
				"• Redis Stream Bus pipelines up to 500 XADD commands per TCP flush.\n" +
				"• Coordinated Worker Pool runs 32 workers by default (tunable up to 256 via INGEST_WORKERS env var).\n" +
				"• Debounced background snapshotting + bounded 2,000-entry in-memory ring prevents disk I/O bottlenecks during bursts.",
			Endpoints: []string{
				"POST /api/v1/ingest/bulk",
				"GET /api/v1/ingest/stats",
				"POST /api/v1/inject",
			},
		},
		{
			ID:          "webhooks-events",
			Title:       "HMAC-SHA256 Real-Time Event Webhooks",
			Category:    "Integrations",
			ReadTime:    "3 min",
			Description: "Stream delivered, bounced, opened, and unsubscribe events to external CRMs.",
			Content: "Every outbound webhook payload is signed with HMAC-SHA256 using the subscription secret so receivers can verify authenticity.",
			Endpoints: []string{
				"GET /api/v1/webhooks/subscriptions",
				"POST /api/v1/webhooks/subscriptions",
				"POST /api/v1/webhooks/test-event",
			},
		},
		{
			ID:          "inbound-arf",
			Title:       "Inbound MX Capture & RFC 5965 ARF Loop",
			Category:    "Deliverability",
			ReadTime:    "3 min",
			Description: "Two-way reply attribution, auto-stop sequences, and abuse feedback suppression.",
			Content: "Inbound replies automatically mark matching enrolled sequence leads as replied (stopping future follow-ups) and parse RFC 5965 ARF reports to auto-suppress complainants.",
			Endpoints: []string{
				"GET /api/v1/inbound/messages",
				"POST /api/v1/inbound/simulate-arf",
				"GET /api/v1/inbound/routes",
			},
		},
		{
			ID:          "smtp-relay",
			Title:       "ESMTP Relay Credentials & IP Whitelist",
			Category:    "MTA Configuration",
			ReadTime:    "3 min",
			Description: "Connect WordPress, CRMs, or custom apps via port 587 / 2525.",
			Content: "Create per-app SMTP credentials or allow trusted IPs in SMTP Connect. All relayed traffic receives automatic DKIM signing and suppression checks.",
			Endpoints: []string{
				"GET /api/v1/smtp/credentials",
				"POST /api/v1/smtp/credentials",
				"POST /api/v1/smtp/test-connection",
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
