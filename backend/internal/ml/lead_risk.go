package ml

import (
	"math"
	"strings"
)

// LeadRiskResult represents a pre-send logistic bounce risk prediction for a contact.
type LeadRiskResult struct {
	Email       string   `json:"email"`
	BounceRisk  float64  `json:"bounce_risk"` // 0.0 - 1.0
	RiskLevel   string   `json:"risk_level"`  // low, medium, high
	ShouldSend  bool     `json:"should_send"`
	Factors     []string `json:"factors"`
}

// ScoreLeadBounceRisk applies a logistic regression model combining syntax, role-prefix,
// risky TLD, and live domain failure history from DeliveryBandit.
func ScoreLeadBounceRisk(email string) LeadRiskResult {
	clean := strings.ToLower(strings.TrimSpace(email))
	parts := strings.SplitN(clean, "@", 2)
	if len(parts) != 2 || parts[0] == "" || !strings.Contains(parts[1], ".") {
		return LeadRiskResult{
			Email:      clean,
			BounceRisk: 0.99,
			RiskLevel:  "high",
			ShouldSend: false,
			Factors:    []string{"Malformed email syntax"},
		}
	}

	local, domain := parts[0], parts[1]
	z := -2.4 // baseline intercept (~8% prior -> ~0.083)
	factors := make([]string, 0)

	rolePrefixes := []string{"noreply", "no-reply", "donotreply", "mailer-daemon", "postmaster", "abuse"}
	for _, rp := range rolePrefixes {
		if local == rp {
			z += 3.2
			factors = append(factors, "System/no-reply address")
			break
		}
	}
	if local == "info" || local == "support" || local == "admin" || local == "sales" {
		z += 0.7
		factors = append(factors, "Role-based mailbox prefix")
	}

	riskyTLDs := []string{".xyz", ".top", ".click", ".loan", ".gq", ".tk", ".ml"}
	for _, tld := range riskyTLDs {
		if strings.HasSuffix(domain, tld) {
			z += 1.4
			factors = append(factors, "High-bounce TLD ("+tld+")")
			break
		}
	}

	// Factor in live domain failure telemetry from DeliveryBandit
	for _, arm := range GetBandit().Snapshot() {
		if arm.ISP == domain && (arm.Successes+arm.Failures) >= 5 {
			failRate := float64(arm.Failures) / float64(arm.Successes+arm.Failures)
			if failRate > 0.10 {
				z += failRate * 4.0
				factors = append(factors, "Elevated historical bounce/deferral rate on domain")
			}
			break
		}
	}

	prob := 1.0 / (1.0 + math.Exp(-z))
	prob = math.Round(prob*1000) / 1000
	level := "low"
	if prob >= 0.65 {
		level = "high"
	} else if prob >= 0.30 {
		level = "medium"
	}
	if len(factors) == 0 {
		factors = append(factors, "Clean syntax & healthy domain prior")
	}

	return LeadRiskResult{
		Email:      clean,
		BounceRisk: prob,
		RiskLevel:  level,
		ShouldSend: prob < 0.75,
		Factors:    factors,
	}
}
