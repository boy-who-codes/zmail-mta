package store

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/url"
	"os"
	"regexp"
	"sort"
	"strings"
	"time"

	"mailops.io/backend/internal/models"
)

var trackingHrefRegex = regexp.MustCompile(`(?i)(<a\s+[^>]*href\s*=\s*["'])(https?://[^"']+)(["'][^>]*>)`)

func getTrackingHMACSecret() []byte {
	if secret := strings.TrimSpace(os.Getenv("JWT_SECRET")); secret != "" {
		return []byte("zevarg-track:" + secret)
	}
	if data, err := os.ReadFile("/app/data/.auth_secret"); err == nil && len(data) > 0 {
		return append([]byte("zevarg-track:"), data...)
	}
	return []byte("zevarg-track-ephemeral-fallback")
}

// SignTrackingURL produces an HMAC-SHA256 signature binding msgID and targetURL to prevent open redirects.
func SignTrackingURL(msgID, targetURL string) string {
	mac := hmac.New(sha256.New, getTrackingHMACSecret())
	mac.Write([]byte(msgID + "|" + targetURL))
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifyTrackingURL verifies the HMAC-SHA256 signature in constant time and enforces http/https schemes.
func VerifyTrackingURL(msgID, targetURL, sig string) bool {
	if msgID == "" || targetURL == "" || sig == "" {
		return false
	}
	parsed, err := url.ParseRequestURI(targetURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return false
	}
	expected := SignTrackingURL(msgID, targetURL)
	providedBytes, err1 := hex.DecodeString(strings.TrimSpace(sig))
	expectedBytes, err2 := hex.DecodeString(expected)
	if err1 != nil || err2 != nil {
		return false
	}
	return hmac.Equal(providedBytes, expectedBytes)
}

// ResolveTrackingBaseURL determines the public HTTPS/HTTP base URL for open/click tracking.
func (s *Store) ResolveTrackingBaseURL(trackingDomain, fallbackDomain string) string {
	d := strings.TrimSpace(trackingDomain)
	if d != "" {
		if strings.HasPrefix(d, "http://") || strings.HasPrefix(d, "https://") {
			return strings.TrimRight(d, "/")
		}
		return "https://" + strings.TrimRight(d, "/")
	}
	return s.resolveComplianceBaseURL(fallbackDomain)
}

// InjectTrackingIntoHTML rewrites outbound links for click tracking and appends a 1x1 open-tracking pixel.
func (s *Store) InjectTrackingIntoHTML(msgID, htmlBody, trackingBaseURL string, trackOpens, trackClicks bool) string {
	if msgID == "" || trackingBaseURL == "" {
		return htmlBody
	}
	out := htmlBody

	if trackClicks {
		out = trackingHrefRegex.ReplaceAllStringFunc(out, func(match string) string {
			sub := trackingHrefRegex.FindStringSubmatch(match)
			if len(sub) != 4 {
				return match
			}
			prefix, rawURL, suffix := sub[1], sub[2], sub[3]
			lowerURL := strings.ToLower(rawURL)
			if strings.Contains(lowerURL, "/unsubscribe") || strings.Contains(lowerURL, "/t/c/") || strings.Contains(lowerURL, "/t/o/") {
				return match
			}
			sig := SignTrackingURL(msgID, rawURL)
			trackedURL := fmt.Sprintf("%s/t/c/%s?u=%s&sig=%s", trackingBaseURL, url.PathEscape(msgID), url.QueryEscape(rawURL), sig)
			return prefix + trackedURL + suffix
		})
	}

	if trackOpens {
		pixel := fmt.Sprintf(`<img src="%s/t/o/%s.gif" width="1" height="1" alt="" style="display:none;border:0;width:1px;height:1px;opacity:0;" />`, trackingBaseURL, url.PathEscape(msgID))
		lower := strings.ToLower(out)
		if idx := strings.LastIndex(lower, "</body>"); idx != -1 {
			out = out[:idx] + pixel + out[idx:]
		} else {
			out += pixel
		}
	}

	return out
}

// RecordMessageOpen marks a queued message as opened and increments its open count.
func (s *Store) RecordMessageOpen(msgID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	for i := range s.messages {
		if s.messages[i].ID == msgID {
			s.messages[i].IsOpened = true
			s.messages[i].OpenCount++
			if s.messages[i].OpenedAt == nil {
				s.messages[i].OpenedAt = &now
			}
			if s.messages[i].Status == "waiting_to_send" {
				s.messages[i].Status = "delivered"
			}
			s.saveLocked()
			return true
		}
	}
	return false
}

// RecordMessageClick increments click telemetry for a tracked message.
func (s *Store) RecordMessageClick(msgID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	for i := range s.messages {
		if s.messages[i].ID == msgID {
			s.messages[i].ClickCount++
			if s.messages[i].ClickedAt == nil {
				s.messages[i].ClickedAt = &now
			}
			if !s.messages[i].IsOpened {
				s.messages[i].IsOpened = true
				s.messages[i].OpenCount++
				s.messages[i].OpenedAt = &now
			}
			if s.messages[i].Status == "waiting_to_send" {
				s.messages[i].Status = "delivered"
			}
			s.saveLocked()
			return true
		}
	}
	return false
}

// UpdateMessageDeliveryStatus updates the real SMTP acceptance/bounce result for a queued message.
func (s *Store) UpdateMessageDeliveryStatus(msgID, status, response string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now().UTC()
	for i := range s.messages {
		if s.messages[i].ID == msgID {
			s.messages[i].Status = status
			s.messages[i].LastAttempt = now
			if response != "" {
				s.messages[i].Response = response
			}
			if status == "bounced" {
				s.messages[i].Placement = "bounced"
			}
			s.saveLocked()
			return
		}
	}
}

// GetCampaignAnalytics returns aggregated delivery/open/click metrics, timeline buckets, and per-recipient status.
func (s *Store) GetCampaignAnalytics(campaignID string) (*models.CampaignAnalytics, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	cmp, ok := s.campaigns[campaignID]
	if !ok {
		return nil, fmt.Errorf("campaign %s not found", campaignID)
	}

	analytics := &models.CampaignAnalytics{
		CampaignID:      cmp.ID,
		CampaignName:    cmp.Name,
		Status:          cmp.Status,
		TotalRecipients: len(cmp.Recipients),
		Timeline:        make([]models.CampaignTimelineBucket, 0),
		Recipients:      make([]models.CampaignRecipientStat, 0),
	}

	if analytics.TotalRecipients == 0 {
		analytics.TotalRecipients = cmp.RecipientCount
	}

	buckets := make(map[string]*models.CampaignTimelineBucket)

	for _, msg := range s.messages {
		if msg.CampaignID != campaignID {
			continue
		}
		analytics.Sent++

		switch msg.Status {
		case "delivered":
			analytics.Delivered++
		case "bounced", "failed":
			analytics.Failed++
		case "temporarily_delayed":
			analytics.Deferred++
		default:
			// waiting_to_send or accepted
			analytics.Delivered++
		}

		if msg.IsOpened {
			analytics.Opened++
		}
		if msg.ClickCount > 0 {
			analytics.Clicked++
		}

		label := msg.CreatedAt.UTC().Format("15:00")
		b, exists := buckets[label]
		if !exists {
			b = &models.CampaignTimelineBucket{Label: label}
			buckets[label] = b
		}
		b.Sent++
		if msg.Status == "bounced" || msg.Status == "failed" {
			b.Failed++
		} else {
			b.Delivered++
		}
		if msg.IsOpened {
			b.Opened++
		}

		analytics.Recipients = append(analytics.Recipients, models.CampaignRecipientStat{
			MessageID:  msg.ID,
			Email:      msg.Recipient,
			Sender:     msg.Sender,
			Status:     msg.Status,
			IsOpened:   msg.IsOpened,
			OpenCount:  msg.OpenCount,
			ClickCount: msg.ClickCount,
			SentAt:     msg.CreatedAt,
			OpenedAt:   msg.OpenedAt,
			ClickedAt:  msg.ClickedAt,
			Response:   msg.Response,
		})
	}

	// Sort recipients newest first
	sort.Slice(analytics.Recipients, func(i, j int) bool {
		return analytics.Recipients[i].SentAt.After(analytics.Recipients[j].SentAt)
	})

	// Sort timeline buckets chronologically
	labels := make([]string, 0, len(buckets))
	for k := range buckets {
		labels = append(labels, k)
	}
	sort.Strings(labels)
	for _, k := range labels {
		analytics.Timeline = append(analytics.Timeline, *buckets[k])
	}

	if analytics.Sent > 0 {
		analytics.DeliveryRate = float64(analytics.Delivered) / float64(analytics.Sent) * 100.0
		analytics.OpenRate = float64(analytics.Opened) / float64(analytics.Sent) * 100.0
		analytics.ClickRate = float64(analytics.Clicked) / float64(analytics.Sent) * 100.0
		analytics.BounceRate = float64(analytics.Failed) / float64(analytics.Sent) * 100.0
	}

	return analytics, nil
}
