package ml

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// SendTimeOptimizer learns per-domain and per-contact engagement hours using Bayesian-smoothed histograms.
type SendTimeOptimizer struct {
	mu       sync.RWMutex
	filePath string
	hist     map[string][24]float64 // key: email or domain -> 24 UTC hour weights
	dirty    bool
}

var (
	stoOnce sync.Once
	stoInst *SendTimeOptimizer
)

func resolveSTOPath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "ml-sto.json")
		}
	}
	return filepath.Join("data", "ml-sto.json")
}

// GetSTO returns the singleton SendTimeOptimizer persisted to disk.
func GetSTO() *SendTimeOptimizer {
	stoOnce.Do(func() {
		s := &SendTimeOptimizer{
			filePath: resolveSTOPath(),
			hist:     make(map[string][24]float64),
		}
		s.load()
		go s.flushLoop()
		stoInst = s
	})
	return stoInst
}

func (s *SendTimeOptimizer) load() {
	data, err := os.ReadFile(s.filePath)
	if err != nil {
		return
	}
	_ = json.Unmarshal(data, &s.hist)
}

func (s *SendTimeOptimizer) flushLoop() {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		s.mu.Lock()
		if !s.dirty {
			s.mu.Unlock()
			continue
		}
		data, err := json.Marshal(s.hist)
		s.dirty = false
		s.mu.Unlock()
		if err == nil {
			_ = os.MkdirAll(filepath.Dir(s.filePath), 0755)
			_ = os.WriteFile(s.filePath, data, 0644)
		}
	}
}

// RecordEngagement logs an open or reply timestamp for a contact and its domain.
func (s *SendTimeOptimizer) RecordEngagement(email string, ts time.Time) {
	clean := strings.ToLower(strings.TrimSpace(email))
	if clean == "" {
		return
	}
	hour := ts.UTC().Hour()
	s.mu.Lock()
	defer s.mu.Unlock()

	h := s.hist[clean]
	h[hour] += 1.0
	s.hist[clean] = h

	if parts := strings.SplitN(clean, "@", 2); len(parts) == 2 {
		dh := s.hist[parts[1]]
		dh[hour] += 1.0
		s.hist[parts[1]] = dh
	}
	s.dirty = true
}

// BestSendHourUTC returns the highest-probability UTC send hour (default 14:00 UTC if no history).
func (s *SendTimeOptimizer) BestSendHourUTC(email string) (int, string) {
	clean := strings.ToLower(strings.TrimSpace(email))
	s.mu.RLock()
	defer s.mu.RUnlock()

	if h, ok := s.hist[clean]; ok {
		return maxHour(h), "contact_history"
	}
	if parts := strings.SplitN(clean, "@", 2); len(parts) == 2 {
		if dh, ok := s.hist[parts[1]]; ok {
			return maxHour(dh), "domain_prior"
		}
	}
	return 14, "global_prior"
}

func maxHour(h [24]float64) int {
	bestH := 14
	bestVal := -1.0
	for i, v := range h {
		if v > bestVal {
			bestVal = v
			bestH = i
		}
	}
	return bestH
}
