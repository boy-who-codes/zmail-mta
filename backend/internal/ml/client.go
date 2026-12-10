package ml

import (
	"bytes"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"sync/atomic"
	"time"
)

var transformersEnabled atomic.Bool

// SetTransformersEnabled toggles whether heavy Transformer NLP models are used.
func SetTransformersEnabled(enabled bool) {
	transformersEnabled.Store(enabled)
}

// IsTransformersEnabled returns whether Transformer NLP inference is enabled.
func IsTransformersEnabled() bool {
	return transformersEnabled.Load()
}

// SyncSidecarToggle instructs mailops-ml to load or unload Transformer weights from RAM.
func SyncSidecarToggle(enabled bool) {
	payload, _ := json.Marshal(map[string]bool{"enabled": enabled})
	resp, err := mlHTTPClient.Post(mlServiceURL()+"/toggle", "application/json", bytes.NewReader(payload))
	if err == nil && resp != nil {
		_ = resp.Body.Close()
	}
}

// GetSidecarHealth queries live model load status from mailops-ml.
func GetSidecarHealth() map[string]any {
	resp, err := mlHTTPClient.Get(mlServiceURL() + "/health")
	if err != nil || resp == nil {
		return map[string]any{"status": "offline", "transformers_enabled": IsTransformersEnabled()}
	}
	defer resp.Body.Close()
	var out map[string]any
	if json.NewDecoder(resp.Body).Decode(&out) != nil {
		return map[string]any{"status": "unknown"}
	}
	return out
}

// OutboundMLResult represents pre-send ML spam & inbox placement scoring.
type OutboundMLResult struct {
	SpamProbability float64  `json:"spam_probability"`
	InboxScore      float64  `json:"inbox_score"`
	RiskLevel       string   `json:"risk_level"`
	Signals         []string `json:"signals"`
	Model           string   `json:"model"`
	SidecarUsed     bool     `json:"sidecar_used"`
}

// InboundMLResult represents ML intent classification for incoming replies.
type InboundMLResult struct {
	Intent       string  `json:"intent"` // interested, unsubscribe, out_of_office, complaint, neutral
	Confidence   float64 `json:"confidence"`
	AutoSuppress bool    `json:"auto_suppress"`
	Model        string  `json:"model"`
	SidecarUsed  bool    `json:"sidecar_used"`
}

var mlHTTPClient = &http.Client{
	Timeout: 1500 * time.Millisecond,
	Transport: &http.Transport{
		MaxIdleConns:        64,
		MaxIdleConnsPerHost: 64,
		IdleConnTimeout:     60 * time.Second,
	},
}

func mlServiceURL() string {
	if u := strings.TrimSpace(os.Getenv("ML_SERVICE_URL")); u != "" {
		return strings.TrimRight(u, "/")
	}
	return "http://ml:8090"
}

// ScoreOutbound evaluates outbound subject/body via the pre-trained mailops-ml sidecar,
// falling back gracefully to a fast Go statistical scorer if disabled or unavailable.
func ScoreOutbound(subject, body string) OutboundMLResult {
	if !IsTransformersEnabled() {
		return fallbackScoreOutbound(subject, body)
	}
	payload, _ := json.Marshal(map[string]string{
		"subject": subject,
		"body":    body,
	})
	resp, err := mlHTTPClient.Post(mlServiceURL()+"/score-outbound", "application/json", bytes.NewReader(payload))
	if err == nil && resp != nil {
		defer resp.Body.Close()
		if resp.StatusCode == http.StatusOK {
			var out OutboundMLResult
			if json.NewDecoder(resp.Body).Decode(&out) == nil {
				out.SidecarUsed = true
				return out
			}
		}
	}
	return fallbackScoreOutbound(subject, body)
}

// ClassifyInbound classifies an incoming reply via mailops-ml, falling back to Go rules if disabled or unavailable.
func ClassifyInbound(subject, body string) InboundMLResult {
	if !IsTransformersEnabled() {
		return fallbackClassifyInbound(subject, body)
	}
	payload, _ := json.Marshal(map[string]string{
		"subject": subject,
		"body":    body,
	})
	resp, err := mlHTTPClient.Post(mlServiceURL()+"/classify-inbound", "application/json", bytes.NewReader(payload))
	if err == nil && resp != nil {
		defer resp.Body.Close()
		if resp.StatusCode == http.StatusOK {
			var out InboundMLResult
			if json.NewDecoder(resp.Body).Decode(&out) == nil {
				out.SidecarUsed = true
				return out
			}
		}
	}
	return fallbackClassifyInbound(subject, body)
}

func fallbackScoreOutbound(subject, body string) OutboundMLResult {
	combined := strings.ToLower(subject + " " + body)
	signals := make([]string, 0)
	score := 0.06

	highRisk := []string{"act now", "100% free", "winner", "urgent wire", "bitcoin giveaway", "click below immediately", "guaranteed income"}
	for _, kw := range highRisk {
		if strings.Contains(combined, kw) {
			score += 0.18
			signals = append(signals, "High-risk spam phrase: "+kw)
		}
	}
	if strings.Count(combined, "http://") > 2 {
		score += 0.14
		signals = append(signals, "Multiple non-HTTPS http:// links detected")
	}
	if len(subject) > 0 && strings.ToUpper(subject) == subject && len(subject) > 8 {
		score += 0.15
		signals = append(signals, "All-caps subject line")
	}
	if score > 0.99 {
		score = 0.99
	}
	inbox := (1.0 - score) * 100.0
	risk := "low"
	if score >= 0.6 {
		risk = "high"
	} else if score >= 0.3 {
		risk = "medium"
	}
	if len(signals) == 0 {
		signals = append(signals, "Clean phrasing and balanced link structure")
	}
	return OutboundMLResult{
		SpamProbability: float64(int(score*1000)) / 1000,
		InboxScore:      float64(int(inbox*10)) / 10,
		RiskLevel:       risk,
		Signals:         signals,
		Model:           "go-statistical-fallback",
		SidecarUsed:     false,
	}
}

func fallbackClassifyInbound(subject, body string) InboundMLResult {
	text := strings.ToLower(subject + " " + body)
	for _, kw := range []string{"unsubscribe", "remove me", "stop emailing", "opt out", "take me off", "do not contact"} {
		if strings.Contains(text, kw) {
			return InboundMLResult{
				Intent:       "unsubscribe",
				Confidence:   0.92,
				AutoSuppress: true,
				Model:        "go-intent-fallback",
			}
		}
	}
	for _, kw := range []string{"spam", "report you", "harassment", "abuse"} {
		if strings.Contains(text, kw) {
			return InboundMLResult{
				Intent:       "complaint",
				Confidence:   0.88,
				AutoSuppress: true,
				Model:        "go-intent-fallback",
			}
		}
	}
	for _, kw := range []string{"out of office", "automatic reply", "auto-reply", "vacation"} {
		if strings.Contains(text, kw) {
			return InboundMLResult{
				Intent:       "out_of_office",
				Confidence:   0.90,
				AutoSuppress: false,
				Model:        "go-intent-fallback",
			}
		}
	}
	return InboundMLResult{
		Intent:       "interested",
		Confidence:   0.72,
		AutoSuppress: false,
		Model:        "go-intent-fallback",
	}
}
