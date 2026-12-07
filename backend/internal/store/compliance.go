package store

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type ComplianceRule struct {
	ID          string `json:"id"`
	Regulation  string `json:"regulation"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Compulsory  bool   `json:"compulsory"`
	Enabled     bool   `json:"enabled"`
}

type ComplianceConfig struct {
	Rules                  []ComplianceRule `json:"rules"`
	UnsubscribeLabel       string           `json:"unsubscribe_label"`
	SubscribeLabel         string           `json:"subscribe_label"`
	PrivacyPortalLabel     string           `json:"privacy_portal_label"`
	PrivacyPortalTitle     string           `json:"privacy_portal_title"`
	PrivacyPortalIntro     string           `json:"privacy_portal_intro"`
	GrievanceOfficerEmail  string           `json:"grievance_officer_email"`
	EnforceFooter          bool             `json:"enforce_footer"`
	EnforceOneClickRFC8058 bool             `json:"enforce_one_click_rfc8058"`
	UpdatedAt              time.Time        `json:"updated_at"`
}

var (
	complianceMu     sync.RWMutex
	complianceConfig *ComplianceConfig
)

func defaultComplianceConfig() ComplianceConfig {
	return ComplianceConfig{
		Rules: []ComplianceRule{
			{
				ID:          "unsubscribe",
				Regulation:  "CAN-SPAM / GDPR / RFC 8058",
				Label:       "One-Click Unsubscribe Link & Header",
				Description: "Immediate opt-out link in footer + List-Unsubscribe-Post header",
				Compulsory:  true,
				Enabled:     true,
			},
			{
				ID:          "subscribe",
				Regulation:  "GDPR / India DPDP Act 2023",
				Label:       "Explicit Subscribe / Consent Renewal Link",
				Description: "Allows recipients to opt back in or renew verifiable consent",
				Compulsory:  true,
				Enabled:     true,
			},
			{
				ID:          "ccpa_dpdp",
				Regulation:  "CCPA / CPRA / DPDP 2023",
				Label:       "Do Not Sell/Share & Data Erasure Portal",
				Description: "Statutory opt-out of data sharing and right-to-erasure submission",
				Compulsory:  true,
				Enabled:     true,
			},
			{
				ID:          "physical_address",
				Regulation:  "CAN-SPAM / DPDP Data Fiduciary",
				Label:       "Physical Postal & Grievance Address",
				Description: "Valid sender street address and Data Protection Officer contact",
				Compulsory:  true,
				Enabled:     true,
			},
		},
		UnsubscribeLabel:       "Unsubscribe",
		SubscribeLabel:         "Subscribe / Manage Preferences",
		PrivacyPortalLabel:     "Do Not Sell or Share (CCPA) & DPDP Privacy Rights",
		PrivacyPortalTitle:     "Your Privacy Choices (CCPA · GDPR · DPDP)",
		PrivacyPortalIntro:     "Exercise your statutory rights: opt out of data sharing/marketing (CCPA), withdraw consent, or request personal data erasure (GDPR Art. 17 & India DPDP Act 2023 Sec. 12).",
		GrievanceOfficerEmail:  "privacy@hawkmta.local",
		EnforceFooter:          true,
		EnforceOneClickRFC8058: true,
		UpdatedAt:              time.Now().UTC(),
	}
}

func resolveComplianceConfigPath() string {
	if _, err := os.Stat("/app/data"); err == nil {
		return "/app/data/compliance-config.json"
	}
	return filepath.Join("data", "compliance-config.json")
}

// GetComplianceConfig returns the mutable, persisted compliance configuration
func (s *Store) GetComplianceConfig() ComplianceConfig {
	complianceMu.RLock()
	if complianceConfig != nil {
		cfg := *complianceConfig
		complianceMu.RUnlock()
		return cfg
	}
	complianceMu.RUnlock()

	complianceMu.Lock()
	defer complianceMu.Unlock()
	if complianceConfig != nil {
		return *complianceConfig
	}

	path := resolveComplianceConfigPath()
	if data, err := os.ReadFile(path); err == nil {
		var loaded ComplianceConfig
		if json.Unmarshal(data, &loaded) == nil && len(loaded.Rules) > 0 {
			complianceConfig = &loaded
			return loaded
		}
	}

	def := defaultComplianceConfig()
	complianceConfig = &def
	return def
}

// UpdateComplianceConfig updates and persists compliance rules & labels dynamically
func (s *Store) UpdateComplianceConfig(cfg ComplianceConfig) (ComplianceConfig, error) {
	complianceMu.Lock()
	defer complianceMu.Unlock()

	if cfg.UnsubscribeLabel == "" {
		cfg.UnsubscribeLabel = "Unsubscribe"
	}
	if cfg.SubscribeLabel == "" {
		cfg.SubscribeLabel = "Subscribe / Manage Preferences"
	}
	if cfg.PrivacyPortalLabel == "" {
		cfg.PrivacyPortalLabel = "Do Not Sell or Share (CCPA) & DPDP Privacy Rights"
	}
	if cfg.PrivacyPortalTitle == "" {
		cfg.PrivacyPortalTitle = "Your Privacy Choices (CCPA · GDPR · DPDP)"
	}
	cfg.UpdatedAt = time.Now().UTC()

	complianceConfig = &cfg

	path := resolveComplianceConfigPath()
	_ = os.MkdirAll(filepath.Dir(path), 0755)
	if raw, err := json.MarshalIndent(cfg, "", "  "); err == nil {
		if err := os.WriteFile(path, raw, 0644); err != nil {
			return cfg, err
		}
	}
	return cfg, nil
}
