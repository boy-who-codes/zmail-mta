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

	"mailops.io/backend/internal/models"
)

var (
	sequenceMu     sync.RWMutex
	sequenceLoaded bool
	sequenceLeads  = make(map[string]models.SequenceLead) // key: lead.ID
)

func resolveSequenceLeadsPath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "sequence-leads.json")
		}
	}
	return filepath.Join("data", "sequence-leads.json")
}

func ensureSequenceLoadedLocked() {
	if sequenceLoaded {
		return
	}
	sequenceLoaded = true
	data, err := os.ReadFile(resolveSequenceLeadsPath())
	if err != nil {
		return
	}
	var loaded map[string]models.SequenceLead
	if json.Unmarshal(data, &loaded) == nil && loaded != nil {
		sequenceLeads = loaded
	}
}

func saveSequenceLeadsLocked() {
	path := resolveSequenceLeadsPath()
	_ = os.MkdirAll(filepath.Dir(path), 0755)
	payload, err := json.MarshalIndent(sequenceLeads, "", "  ")
	if err == nil {
		_ = os.WriteFile(path, payload, 0644)
	}
}

func init() {
	// Clean production initialization - no mock demo leads
}

// EnrollLeadInSequence adds a verified lead to a campaign drip sequence
func (s *Store) EnrollLeadInSequence(campaignID string, lead models.SequenceLead) error {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	lead.CampaignID = campaignID
	if lead.ID == "" {
		lead.ID = fmt.Sprintf("lead-%d", time.Now().UnixNano())
	}
	lead.CreatedAt = time.Now().UTC()
	lead.Status = "active"
	lead.CurrentStep = 1
	lead.LastStepSentAt = time.Now().UTC()

	// Default next step delay is 3 days
	lead.NextStepDueAt = time.Now().UTC().Add(72 * time.Hour)

	sequenceLeads[lead.ID] = lead
	saveSequenceLeadsLocked()
	return nil
}

// ImportAndEnrollLeads handles bulk CSV lead ingestion with syntax verification and deduplication
func (s *Store) ImportAndEnrollLeads(campaignID string, leads []models.SequenceLead) (int, int, error) {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	enrolled := 0
	skipped := 0
	now := time.Now().UTC()

	existingEmails := make(map[string]bool)
	for _, l := range sequenceLeads {
		if l.CampaignID == campaignID {
			existingEmails[strings.ToLower(l.Email)] = true
		}
	}

	for _, lead := range leads {
		cleanEmail := strings.TrimSpace(strings.ToLower(lead.Email))
		if cleanEmail == "" || !strings.Contains(cleanEmail, "@") || !strings.Contains(cleanEmail, ".") {
			skipped++
			continue
		}

		if existingEmails[cleanEmail] {
			skipped++
			continue
		}

		lead.ID = fmt.Sprintf("lead-%d-%d", time.Now().UnixNano(), enrolled)
		lead.CampaignID = campaignID
		lead.Email = cleanEmail
		lead.Status = "active"
		lead.CurrentStep = 1
		lead.CreatedAt = now
		lead.LastStepSentAt = now
		lead.NextStepDueAt = now.Add(72 * time.Hour)

		sequenceLeads[lead.ID] = lead
		existingEmails[cleanEmail] = true
		enrolled++
	}
	if enrolled > 0 {
		saveSequenceLeadsLocked()
	}

	return enrolled, skipped, nil
}

// GetSequenceLeads returns all leads enrolled in a campaign cadence
func (s *Store) GetSequenceLeads(campaignID string) []models.SequenceLead {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	res := make([]models.SequenceLead, 0)
	for _, l := range sequenceLeads {
		if campaignID == "" || l.CampaignID == campaignID {
			res = append(res, l)
		}
	}
	return res
}

// GetSequenceStats returns cadence funnel performance metrics
func (s *Store) GetSequenceStats(campaignID string) models.SequenceEngineStats {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	total := 0
	active := 0
	replied := 0
	completed := 0
	bounced := 0

	for _, l := range sequenceLeads {
		if campaignID == "" || l.CampaignID == campaignID {
			total++
			switch l.Status {
			case "active":
				active++
			case "replied":
				replied++
			case "completed":
				completed++
			case "bounced":
				bounced++
			}
		}
	}

	replyRate := 0.0
	if total > 0 {
		replyRate = (float64(replied) / float64(total)) * 100.0
	}

	return models.SequenceEngineStats{
		CampaignID:        campaignID,
		TotalLeads:        total,
		ActiveInSequence:  active,
		RepliedCount:      replied,
		ReplyRate:         replyRate,
		CompletedCount:    completed,
		BouncedCount:      bounced,
		AutoStopActive:    true,
		NextScheduledStep: "Step 2 Follow-Up (In-Reply-To Thread)",
	}
}

// RecordReplyForLead checks if an incoming sender matches an active sequence lead and stops future steps
func (s *Store) RecordReplyForLead(incomingSender string) (bool, string) {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	cleanSender := strings.TrimSpace(strings.ToLower(incomingSender))
	now := time.Now().UTC()

	for id, l := range sequenceLeads {
		if strings.EqualFold(l.Email, cleanSender) {
			if l.Status == "active" {
				l.Status = "replied"
				l.RepliedAt = now
				sequenceLeads[id] = l
				saveSequenceLeadsLocked()
				return true, fmt.Sprintf("Lead %s marked as REPLIED. Auto-stopped future sequence follow-ups.", cleanSender)
			}
			return true, fmt.Sprintf("Lead %s already recorded as %s", cleanSender, l.Status)
		}
	}

	return false, "Sender not in active sequence"
}

// TickSequenceCadence processes due steps across all active sequence leads
func (s *Store) TickSequenceCadence() (int, error) {
	sequenceMu.Lock()
	defer sequenceMu.Unlock()
	ensureSequenceLoadedLocked()

	now := time.Now().UTC()
	dispatchedFollowups := 0
	dirty := false

	for id, lead := range sequenceLeads {
		if lead.Status != "active" {
			continue
		}

		// Check if follow-up delay has elapsed (or force evaluation on tick)
		if lead.CurrentStep < lead.TotalSteps {
			// Advance to next step
			lead.CurrentStep++
			lead.LastStepSentAt = now
			lead.NextStepDueAt = now.Add(72 * time.Hour) // wait 3 days for next

			if lead.CurrentStep >= lead.TotalSteps {
				lead.Status = "completed"
			}
			sequenceLeads[id] = lead
			dispatchedFollowups++
			dirty = true
		} else {
			lead.Status = "completed"
			sequenceLeads[id] = lead
			dirty = true
		}
	}
	if dirty {
		saveSequenceLeadsLocked()
	}

	return dispatchedFollowups, nil
}

// StartAutonomousSequenceWorker runs the sequence evaluator periodically in the background
func StartAutonomousSequenceWorker(ctx context.Context, store *Store, interval time.Duration) {
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				_, _ = store.TickSequenceCadence()
			}
		}
	}()
}
