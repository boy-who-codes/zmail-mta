package store

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"mailops.io/backend/internal/ml"
)

// ReputationAlert records an automatic IP/pool protection event (circuit breaker or RBL listing).
type ReputationAlert struct {
	ID         string    `json:"id"`
	Severity   string    `json:"severity"` // critical, warning, info
	Category   string    `json:"category"` // circuit_breaker, rbl_listed, hygiene_block
	Target     string    `json:"target"`   // pool, IP, or ISP domain
	Message    string    `json:"message"`
	ActionUsed string    `json:"action_used"`
	CreatedAt  time.Time `json:"created_at"`
}

// KumoDeliveryEvent models an outbound delivery, deferral, or bounce event from KumoMTA.
type KumoDeliveryEvent struct {
	Type         string `json:"type"` // Delivery, Bounce, TransientFailure, AdminBounce
	Recipient    string `json:"recipient"`
	Sender       string `json:"sender"`
	Pool         string `json:"pool"`
	EgressIP     string `json:"egress_ip"`
	ResponseCode int    `json:"response_code"`
	ResponseText string `json:"response_text"`
}

var (
	repMu     sync.RWMutex
	repLoaded bool
	repAlerts = make([]ReputationAlert, 0)
)

func resolveReputationPath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "reputation-shield.json")
		}
	}
	return filepath.Join("data", "reputation-shield.json")
}

func ensureRepLoadedLocked() {
	if repLoaded {
		return
	}
	repLoaded = true
	data, err := os.ReadFile(resolveReputationPath())
	if err != nil {
		return
	}
	var loaded []ReputationAlert
	if json.Unmarshal(data, &loaded) == nil {
		repAlerts = loaded
	}
}

func saveRepAlertsLocked() {
	path := resolveReputationPath()
	_ = os.MkdirAll(filepath.Dir(path), 0755)
	if len(repAlerts) > 200 {
		repAlerts = repAlerts[:200]
	}
	if data, err := json.MarshalIndent(repAlerts, "", "  "); err == nil {
		_ = os.WriteFile(path, data, 0644)
	}
}

func (s *Store) addReputationAlert(severity, category, target, message, action string) {
	repMu.Lock()
	defer repMu.Unlock()
	ensureRepLoadedLocked()

	alert := ReputationAlert{
		ID:         fmt.Sprintf("rep-%d", time.Now().UnixNano()),
		Severity:   severity,
		Category:   category,
		Target:     target,
		Message:    message,
		ActionUsed: action,
		CreatedAt:  time.Now().UTC(),
	}
	repAlerts = append([]ReputationAlert{alert}, repAlerts...)
	saveRepAlertsLocked()
}

// GetReputationShieldStatus returns recent reputation shield alerts and live ML bandit arms.
func (s *Store) GetReputationShieldStatus() map[string]any {
	repMu.Lock()
	ensureRepLoadedLocked()
	alertsCopy := make([]ReputationAlert, len(repAlerts))
	copy(alertsCopy, repAlerts)
	repMu.Unlock()

	arms := ml.GetBandit().Snapshot()
	anomalies := 0
	for _, a := range arms {
		if a.AnomalyAlert {
			anomalies++
		}
	}

	return map[string]any{
		"alerts":        alertsCopy,
		"anomaly_count": anomalies,
		"bandit_arms":   arms,
	}
}

// ProcessKumoDeliveryEvent updates ML Bandit, auto-suppresses hard bounces, and trips
// the automatic circuit breaker if an IP/pool hits an error/deferral spike.
func (s *Store) ProcessKumoDeliveryEvent(ev KumoDeliveryEvent) (bool, string) {
	pool := strings.TrimSpace(ev.Pool)
	if pool == "" {
		pool = "default"
	}
	isp := "global"
	if parts := strings.SplitN(ev.Recipient, "@", 2); len(parts) == 2 {
		isp = strings.ToLower(strings.TrimSpace(parts[1]))
	}

	evType := strings.ToLower(strings.TrimSpace(ev.Type))
	bandit := ml.GetBandit()

	switch evType {
	case "delivery":
		bandit.RecordOutcome(pool, isp, true)
		if ev.EgressIP != "" {
			bandit.RecordOutcome(ev.EgressIP, isp, true)
		}
		return false, "recorded delivery"

	case "adminbounce":
		// Admin queue clears/expirations are not recipient hard bounces; never suppress or trip breaker
		return false, "recorded adminbounce (no suppression)"

	case "bounce":
		bandit.RecordOutcome(pool, isp, false)
		if ev.EgressIP != "" {
			bandit.RecordOutcome(ev.EgressIP, isp, false)
		}
		if ev.Recipient != "" && ev.ResponseCode >= 500 && ev.ResponseCode < 600 && !strings.Contains(ev.ResponseText, "MAILOPS SUPPRESSION") {
			s.mu.Lock()
			_, _ = s.addSuppressionLocked(
				ev.Recipient,
				"hard_bounce",
				fmt.Sprintf("KumoMTA %d: %s", ev.ResponseCode, ev.ResponseText),
				pool,
			)
			s.mu.Unlock()
		}

	case "transientfailure", "deferral":
		bandit.RecordOutcome(pool, isp, false)
		if ev.EgressIP != "" {
			bandit.RecordOutcome(ev.EgressIP, isp, false)
		}
	}

	// Check circuit breaker across bandit arms for this pool/ISP
	for _, arm := range bandit.Snapshot() {
		total := arm.Successes + arm.Failures
		bounceRate := 0.0
		if total > 0 {
			bounceRate = float64(arm.Failures) / float64(total)
		}
		if (arm.Arm == pool || arm.Arm == ev.EgressIP) && (arm.AnomalyAlert || (total >= 20 && bounceRate > 0.05)) {
			// Trip circuit breaker: pause active campaigns on this pool and suspend queue
			s.mu.Lock()
			pausedCampaigns := 0
			for id, cmp := range s.campaigns {
				if cmp.Status == "running" || cmp.Status == "sending" {
					cmp.Status = "paused"
					s.campaigns[id] = cmp
					pausedCampaigns++
				}
			}
			if pausedCampaigns > 0 {
				s.scheduleSaveLocked()
			}
			s.mu.Unlock()

			if s.kumoAdmin != nil && isp != "global" {
				_, _ = s.kumoAdmin.SuspendDomain(context.Background(), isp, "HawkMTA Reputation Shield auto-pause", "15m")
			}

			msg := fmt.Sprintf("Error/deferral spike on %s → %s (EWMA %.1f%%, failures=%d)", arm.Arm, arm.ISP, arm.EWMAError, arm.Failures)
			s.addReputationAlert("critical", "circuit_breaker", arm.Arm+"|"+arm.ISP, msg, "Auto-paused active campaigns & suspended ISP queue for 15m")
			return true, msg
		}
	}

	return false, "recorded event"
}

// RunRBLWatchdogScan checks all active sending IPs against Spamhaus/Barracuda/SpamCop
// and automatically pauses any listed IP so traffic drains to clean IPs.
func (s *Store) RunRBLWatchdogScan() []ReputationAlert {
	ips := s.GetSendingIPs()
	triggered := make([]ReputationAlert, 0)

	for _, ipObj := range ips {
		if ipObj.IP == "" || ipObj.Status == "quarantine" {
			continue
		}
		report := CheckTargetRBL(ipObj.IP, "ip")
		if report.ListedCount > 0 {
			s.mu.Lock()
			if existing, ok := s.ips[ipObj.IP]; ok {
				existing.Status = "quarantine"
				s.ips[ipObj.IP] = existing
				s.saveLocked()
			}
			s.mu.Unlock()

			msg := fmt.Sprintf("Sending IP %s was listed on %d RBL(s)", ipObj.IP, report.ListedCount)
			s.addReputationAlert("critical", "rbl_listed", ipObj.IP, msg, "Auto-quarantined IP to protect domain reputation")
			triggered = append(triggered, ReputationAlert{
				Severity:   "critical",
				Category:   "rbl_listed",
				Target:     ipObj.IP,
				Message:    msg,
				ActionUsed: "Auto-quarantined IP",
				CreatedAt:  time.Now().UTC(),
			})
		}
	}
	return triggered
}

// StartReputationWatchdog runs periodic RBL scans in the background to protect IP reputation.
func StartReputationWatchdog(ctx context.Context, s *Store, interval time.Duration) {
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				_ = s.RunRBLWatchdogScan()
			}
		}
	}()
}

// ValidateOutboundHygiene blocks known spam URL shorteners and severe ML spam copy before KumoMTA injection.
func ValidateOutboundHygiene(subject, htmlBody, textBody string) error {
	combined := strings.ToLower(subject + " " + htmlBody + " " + textBody)
	shorteners := []string{"bit.ly/", "tinyurl.com/", "goo.gl/", "ow.ly/", "rb.gy/", "is.gd/", "tiny.cc/"}
	for _, sh := range shorteners {
		if strings.Contains(combined, sh) {
			return fmt.Errorf("reputation shield: public URL shortener (%s) is blocked; use your own domain link", strings.TrimSuffix(sh, "/"))
		}
	}
	mlRes := ml.ScoreOutbound(subject, htmlBody+"\n"+textBody)
	if mlRes.SpamProbability >= 0.90 {
		return fmt.Errorf("reputation shield: message blocked due to extreme spam probability (%.0f%%)", mlRes.SpamProbability*100)
	}
	return nil
}
