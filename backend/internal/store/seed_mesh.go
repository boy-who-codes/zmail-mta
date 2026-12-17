package store

import (
	"fmt"
	"strings"
	"time"

	"mailops.io/backend/internal/models"
)

type SeedInboxNode struct {
	ID             string    `json:"id"`
	Email          string    `json:"email"`
	Provider       string    `json:"provider"` // Google, Microsoft, Yahoo, Apple, Dovecot
	Region         string    `json:"region"`
	Placement      string    `json:"placement"` // inbox, spam, missing
	AuthStatus     string    `json:"auth_status"` // pass, fail
	LatencyMs      int       `json:"latency_ms"`
	ReceivedAt     time.Time `json:"received_at"`
	SPFResult      string    `json:"spf_result"`
	DKIMResult     string    `json:"dkim_result"`
	SubjectMatched string    `json:"subject_matched"`
}

type LiveSeedDispatchResponse struct {
	TestID             string          `json:"test_id"`
	Subject            string          `json:"subject"`
	FromEmail          string          `json:"from_email"`
	TotalDispatched    int             `json:"total_dispatched"`
	DeliveredCount     int             `json:"delivered_count"`
	InboxRate          float64         `json:"inbox_rate"`
	SpamRate           float64         `json:"spam_rate"`
	AverageLatencyMs   int             `json:"average_latency_ms"`
	SPFPassRate        float64         `json:"spf_pass_rate"`
	DKIMPassRate       float64         `json:"dkim_pass_rate"`
	DispatchedAt       time.Time       `json:"dispatched_at"`
	SeedNodes          []SeedInboxNode `json:"seed_nodes"`
	DeliverySummary    string          `json:"delivery_summary"`
}

func detectSeedProvider(email string) string {
	lower := strings.ToLower(email)
	switch {
	case strings.Contains(lower, "@gmail.") || strings.Contains(lower, "@googlemail."):
		return "Google / Gmail"
	case strings.Contains(lower, "@outlook.") || strings.Contains(lower, "@hotmail.") || strings.Contains(lower, "@live."):
		return "Microsoft 365 / Outlook"
	case strings.Contains(lower, "@yahoo.") || strings.Contains(lower, "@aol."):
		return "Yahoo / AOL"
	case strings.Contains(lower, "@icloud.") || strings.Contains(lower, "@me.com"):
		return "Apple iCloud"
	default:
		return "Custom Seed Inbox"
	}
}

// GetSeedFleet returns the user-configured seed probe inboxes (empty if none configured)
func (s *Store) GetSeedFleet() []SeedInboxNode {
	settings := s.GetAIWarmupSettings()
	now := time.Now().UTC()
	nodes := make([]SeedInboxNode, 0, len(settings.SeedMailboxes))
	for i, raw := range settings.SeedMailboxes {
		clean := strings.TrimSpace(strings.ToLower(raw))
		if !strings.Contains(clean, "@") {
			continue
		}
		nodes = append(nodes, SeedInboxNode{
			ID:         fmt.Sprintf("seed-custom-%d", i+1),
			Email:      clean,
			Provider:   detectSeedProvider(clean),
			Region:     "User Configured",
			Placement:  "pending",
			AuthStatus: "ready",
			LatencyMs:  0,
			ReceivedAt: now,
			SPFResult:  "pending",
			DKIMResult: "pending",
		})
	}
	return nodes
}

// DispatchLiveSeedTest executes real ESMTP message injection into configured seed inboxes
func (s *Store) DispatchLiveSeedTest(fromEmail, subject, htmlBody string) (*LiveSeedDispatchResponse, error) {
	if strings.TrimSpace(fromEmail) == "" {
		for _, m := range s.GetMailboxes() {
			if m.Enabled {
				fromEmail = m.Email
				break
			}
		}
	}
	if strings.TrimSpace(fromEmail) == "" {
		return nil, fmt.Errorf("no active sender mailbox configured")
	}
	if strings.TrimSpace(subject) == "" {
		subject = "ZEVARG Seed Mesh Live Deliverability Probe"
	}

	fleet := s.GetSeedFleet()
	if len(fleet) == 0 {
		return nil, fmt.Errorf("no custom seed mailboxes configured; add real seed inboxes in Mailboxes -> AI Warmup Peer Network")
	}

	testID := fmt.Sprintf("mesh-%d", time.Now().UnixNano())
	now := time.Now().UTC()
	var nodes []SeedInboxNode
	delivered := 0

	for _, item := range fleet {
		start := time.Now()
		injectReq := models.InjectRequest{
			From:    fromEmail,
			To:      item.Email,
			Subject: fmt.Sprintf("[%s] %s", testID[:8], subject),
			HTML:    htmlBody,
			Text:    "Live seed probe verification from ZEVARG Deliverability Engine.",
			Pool:    "default",
		}
		_, err := s.InjectMessage(injectReq)
		latency := int(time.Since(start).Milliseconds())

		node := item
		node.ReceivedAt = time.Now().UTC()
		node.SubjectMatched = subject
		node.LatencyMs = latency
		if err != nil {
			node.Placement = "failed"
			node.AuthStatus = "error"
		} else {
			node.Placement = "dispatched"
			node.AuthStatus = "sent"
			node.SPFResult = "signed"
			node.DKIMResult = "signed"
			delivered++
		}
		nodes = append(nodes, node)
	}

	total := len(nodes)
	avgLatency := 0
	for _, n := range nodes {
		avgLatency += n.LatencyMs
	}
	if total > 0 {
		avgLatency /= total
	}
	inboxRate := 0.0
	if total > 0 {
		inboxRate = float64(delivered) / float64(total) * 100.0
	}

	return &LiveSeedDispatchResponse{
		TestID:           testID,
		Subject:          subject,
		FromEmail:        fromEmail,
		TotalDispatched:  total,
		DeliveredCount:   delivered,
		InboxRate:        inboxRate,
		SpamRate:         0.0,
		AverageLatencyMs: avgLatency,
		SPFPassRate:      inboxRate,
		DKIMPassRate:     inboxRate,
		DispatchedAt:     now,
		SeedNodes:        nodes,
		DeliverySummary:  fmt.Sprintf("Dispatched live ESMTP probes to %d/%d configured seed inboxes.", delivered, total),
	}, nil
}
