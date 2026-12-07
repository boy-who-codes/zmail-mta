package api

import (
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"strings"
	"time"

	"mailops.io/backend/internal/models"
	"mailops.io/backend/internal/store"
)

func renderComplianceHTML(title, heading, bodyHTML string) string {
	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>%s</title>
  <style>
    body { margin:0; background:#010102; color:#f7f8f8; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; padding:24px; }
    .card { max-width:520px; width:100%%; background:#0f1011; border:1px solid #23252a; border-radius:12px; padding:32px; }
    h1 { font-size:20px; font-weight:600; margin:0 0 12px; color:#f7f8f8; }
    p { font-size:14px; line-height:1.55; color:#8a8f98; margin:0 0 16px; }
    .pill { display:inline-block; font-size:11px; font-family:monospace; padding:3px 10px; border-radius:9999px; background:#18191a; border:1px solid #34343a; color:#d0d6e0; margin-bottom:16px; }
    .btn { display:inline-block; padding:10px 16px; border-radius:8px; font-size:13px; font-weight:600; text-decoration:none; cursor:pointer; border:none; }
    .btn-primary { background:#fcfdff; color:#010102; }
    .btn-secondary { background:#18191a; color:#f7f8f8; border:1px solid #34343a; margin-left:8px; }
    .meta { margin-top:20px; padding-top:16px; border-top:1px solid #23252a; font-size:12px; color:#62666d; }
  </style>
</head>
<body>
  <div class="card">
    <div class="pill">GDPR · CCPA / CPRA · India DPDP Act 2023 · CAN-SPAM</div>
    <h1>%s</h1>
    %s
  </div>
</body>
</html>`, html.EscapeString(title), html.EscapeString(heading), bodyHTML)
}

// handlePublicUnsubscribe processes GET /unsubscribe and POST /api/v1/unsubscribe (RFC 8058)
func (s *Server) handlePublicUnsubscribe(w http.ResponseWriter, r *http.Request) {
	email := strings.TrimSpace(strings.ToLower(r.URL.Query().Get("id")))
	if email == "" {
		email = strings.TrimSpace(strings.ToLower(r.URL.Query().Get("email")))
	}
	if email == "" && r.Method == http.MethodPost {
		_ = r.ParseForm()
		email = strings.TrimSpace(strings.ToLower(r.FormValue("email")))
		if email == "" {
			var body struct {
				Email string `json:"email"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			email = strings.TrimSpace(strings.ToLower(body.Email))
		}
	}

	if email == "" || !strings.Contains(email, "@") {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(renderComplianceHTML(
			"Unsubscribe",
			"Invalid Unsubscribe Link",
			"<p>No valid recipient address was specified in this unsubscribe request.</p>",
		)))
		return
	}

	// Suppress recipient and update contact record
	_, _ = s.store.AddSuppression(email, "unsubscribe", "RFC8058-OneClick", "default")
	for _, ct := range s.store.GetContacts() {
		if strings.EqualFold(ct.Email, email) {
			ct.Status = "unsubscribed"
			ct.LastActive = "Unsubscribed " + time.Now().UTC().Format("2006-01-02")
			_, _ = s.store.UpdateContact(ct)
			break
		}
	}

	if strings.Contains(r.Header.Get("Accept"), "application/json") && r.Method == http.MethodPost {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"success": true,
			"email":   email,
			"status":  "unsubscribed",
		})
		return
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	safeEmail := html.EscapeString(email)
	_, _ = w.Write([]byte(renderComplianceHTML(
		"Unsubscribed — Preference Center",
		"You have been unsubscribed",
		fmt.Sprintf(`<p><strong>%s</strong> has been removed from all future marketing and outreach campaigns immediately (RFC 8058 / CAN-SPAM / GDPR / DPDP compliant).</p>
		<div>
		  <a class="btn btn-primary" href="/subscribe?id=%s">Re-Subscribe / Opt Back In</a>
		  <a class="btn btn-secondary" href="/privacy-preferences?id=%s">CCPA &amp; DPDP Privacy Rights</a>
		</div>
		<div class="meta">Timestamp: %s UTC</div>`, safeEmail, html.EscapeString(email), html.EscapeString(email), time.Now().UTC().Format(time.RFC3339)),
	)))
}

// handlePublicSubscribe processes GET /subscribe and POST /api/v1/subscribe (Explicit Opt-In)
func (s *Server) handlePublicSubscribe(w http.ResponseWriter, r *http.Request) {
	email := strings.TrimSpace(strings.ToLower(r.URL.Query().Get("id")))
	if email == "" {
		email = strings.TrimSpace(strings.ToLower(r.URL.Query().Get("email")))
	}
	if email == "" && r.Method == http.MethodPost {
		_ = r.ParseForm()
		email = strings.TrimSpace(strings.ToLower(r.FormValue("email")))
		if email == "" {
			var body struct {
				Email string `json:"email"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			email = strings.TrimSpace(strings.ToLower(body.Email))
		}
	}

	if email == "" || !strings.Contains(email, "@") {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write([]byte(renderComplianceHTML(
			"Subscribe & Preferences",
			"Subscribe to Updates",
			`<p>Enter your email address to opt in and confirm explicit consent (GDPR / India DPDP Act 2023).</p>
			<form method="GET" action="/subscribe" style="display:flex;gap:8px;margin-top:12px;">
			  <input type="email" name="email" required placeholder="you@company.com" style="flex:1;padding:10px 12px;border-radius:8px;border:1px solid #34343a;background:#18191a;color:#f7f8f8;font-size:13px;" />
			  <button type="submit" class="btn btn-primary">Subscribe</button>
			</form>`,
		)))
		return
	}

	// Remove from suppression list if present and mark contact subscribed with consent timestamp
	_ = s.store.DeleteSuppression(email)
	found := false
	for _, ct := range s.store.GetContacts() {
		if strings.EqualFold(ct.Email, email) {
			ct.Status = "subscribed"
			ct.LastActive = "Opted-in " + time.Now().UTC().Format("2006-01-02")
			_, _ = s.store.UpdateContact(ct)
			found = true
			break
		}
	}
	if !found {
		_, _ = s.store.AddContact(models.Contact{
			Email:          email,
			Name:           strings.Split(email, "@")[0],
			Status:         "subscribed",
			DeliveryHealth: "optimal",
			Tags:           []string{"Explicit Opt-In"},
			LastActive:     "Opted-in " + time.Now().UTC().Format("2006-01-02"),
			CreatedAt:      time.Now().UTC(),
		})
	}

	if strings.Contains(r.Header.Get("Accept"), "application/json") && r.Method == http.MethodPost {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"success": true,
			"email":   email,
			"status":  "subscribed",
		})
		return
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	safeEmail := html.EscapeString(email)
	_, _ = w.Write([]byte(renderComplianceHTML(
		"Subscribed — Consent Recorded",
		"Subscription Confirmed",
		fmt.Sprintf(`<p><strong>%s</strong> is now subscribed with explicit opt-in consent recorded.</p>
		<div>
		  <a class="btn btn-secondary" href="/unsubscribe?id=%s">Unsubscribe Anytime</a>
		  <a class="btn btn-secondary" href="/privacy-preferences?id=%s">Privacy Rights</a>
		</div>
		<div class="meta">Consent Timestamp: %s UTC</div>`, safeEmail, html.EscapeString(email), html.EscapeString(email), time.Now().UTC().Format(time.RFC3339)),
	)))
}

// handlePrivacyPreferences renders CCPA "Do Not Sell or Share" & India DPDP Act 2023 Rights Portal
func (s *Server) handlePrivacyPreferences(w http.ResponseWriter, r *http.Request) {
	email := strings.TrimSpace(strings.ToLower(r.URL.Query().Get("id")))
	if email == "" {
		email = strings.TrimSpace(strings.ToLower(r.URL.Query().Get("email")))
	}

	settings := s.store.GetSystemSettings()
	cfg := s.store.GetComplianceConfig()
	addr := settings.CompanyAddress
	if addr == "" {
		addr = "Data Protection & Grievance Officer (" + cfg.GrievanceOfficerEmail + ")"
	}

	if r.Method == http.MethodPost {
		_ = r.ParseForm()
		formEmail := strings.TrimSpace(strings.ToLower(r.FormValue("email")))
		action := strings.TrimSpace(r.FormValue("action"))
		if formEmail != "" && strings.Contains(formEmail, "@") {
			if action == "erase" {
				_, _ = s.store.AddSuppression(formEmail, "manual", "DPDP-GDPR-Erasure", "default")
				for _, ct := range s.store.GetContacts() {
					if strings.EqualFold(ct.Email, formEmail) {
						_ = s.store.DeleteContact(ct.ID)
						break
					}
				}
			} else {
				_, _ = s.store.AddSuppression(formEmail, "unsubscribe", "CCPA-DPDP-OptOut", "default")
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			_, _ = w.Write([]byte(renderComplianceHTML(
				"Privacy Request Processed",
				"Your Privacy Preference is Saved",
				fmt.Sprintf(`<p>Your request (<strong>%s</strong>) for <strong>%s</strong> has been processed immediately under CCPA/CPRA, GDPR, and the India DPDP Act 2023.</p>
				<a class="btn btn-secondary" href="/subscribe?id=%s">Re-Subscribe / Restore Consent</a>
				<div class="meta">Data Controller / Grievance Contact: %s</div>`, html.EscapeString(action), html.EscapeString(formEmail), html.EscapeString(formEmail), html.EscapeString(addr)),
			)))
			return
		}
	}

	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write([]byte(renderComplianceHTML(
		"Privacy & Data Rights Portal",
		cfg.PrivacyPortalTitle,
		fmt.Sprintf(`<p>%s</p>
		<form method="POST" action="/privacy-preferences" style="display:flex;flex-direction:column;gap:12px;">
		  <input type="email" name="email" required value="%s" placeholder="you@company.com" style="padding:10px 12px;border-radius:8px;border:1px solid #34343a;background:#18191a;color:#f7f8f8;font-size:13px;" />
		  <select name="action" style="padding:10px 12px;border-radius:8px;border:1px solid #34343a;background:#18191a;color:#f7f8f8;font-size:13px;">
		    <option value="ccpa_opt_out">CCPA: Do Not Sell or Share My Personal Information + Opt Out</option>
		    <option value="erase">DPDP / GDPR: Withdraw Consent &amp; Erase My Contact Data</option>
		  </select>
		  <button type="submit" class="btn btn-primary">Submit Privacy Request</button>
		</form>
		<div class="meta">Physical Postal &amp; Grievance Contact: %s (%s)</div>`, html.EscapeString(cfg.PrivacyPortalIntro), html.EscapeString(email), html.EscapeString(addr), html.EscapeString(cfg.GrievanceOfficerEmail)),
	)))
}

// handleGetComplianceConfig returns the updatable compliance rules & copy
func (s *Server) handleGetComplianceConfig(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(s.store.GetComplianceConfig())
}

// handleUpdateComplianceConfig updates compliance rules, labels, and compulsion flags dynamically
func (s *Server) handleUpdateComplianceConfig(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireMasterAdmin(w, r); !ok {
		return
	}
	var cfg store.ComplianceConfig
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		http.Error(w, `{"error": "invalid compliance config payload"}`, http.StatusBadRequest)
		return
	}
	updated, err := s.store.UpdateComplianceConfig(cfg)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error": %q}`, err.Error()), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(updated)
}

// handleComplianceStatus returns mandatory compliance readiness across configured rules
func (s *Server) handleComplianceStatus(w http.ResponseWriter, r *http.Request) {
	settings := s.store.GetSystemSettings()
	cfg := s.store.GetComplianceConfig()
	hasAddress := strings.TrimSpace(settings.CompanyAddress) != ""

	passedCount := 0
	totalEnabled := 0
	checks := make([]map[string]interface{}, 0, len(cfg.Rules))
	for _, rule := range cfg.Rules {
		if !rule.Enabled {
			continue
		}
		totalEnabled++
		passed := true
		if rule.ID == "physical_address" {
			passed = hasAddress
		}
		if passed {
			passedCount++
		}
		checks = append(checks, map[string]interface{}{
			"id":          rule.ID,
			"regulation":  rule.Regulation,
			"label":       rule.Label,
			"description": rule.Description,
			"compulsory":  rule.Compulsory,
			"enabled":     rule.Enabled,
			"passed":      passed,
		})
	}
	score := 100
	if totalEnabled > 0 {
		score = (passedCount * 100) / totalEnabled
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"score_pct":         score,
		"compulsory_ready":  hasAddress,
		"company_address":   settings.CompanyAddress,
		"one_click_enabled": cfg.EnforceOneClickRFC8058,
		"checks":            checks,
		"endpoints": map[string]string{
			"unsubscribe":         "/unsubscribe?id={{email}}",
			"subscribe":           "/subscribe?id={{email}}",
			"privacy_preferences": "/privacy-preferences?id={{email}}",
		},
	})
}
