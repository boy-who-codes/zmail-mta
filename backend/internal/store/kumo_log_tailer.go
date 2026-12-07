package store

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type rawKumoLogRecord struct {
	Type       string `json:"type"`
	Sender     string `json:"sender"`
	Recipient  string `json:"recipient"`
	EgressPool string `json:"egress_pool"`
	Response   struct {
		Code    int    `json:"code"`
		Content string `json:"content"`
	} `json:"response"`
}

func resolveKumoLogDir() string {
	for _, dir := range []string{"/var/log/kumomta", "deploy/docker/logs"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return dir
		}
	}
	return ""
}

func resolveTailerStatePath() string {
	for _, dir := range []string{"/app/data", "data"} {
		if st, err := os.Stat(dir); err == nil && st.IsDir() {
			return filepath.Join(dir, "kumo-tailer.state")
		}
	}
	return filepath.Join("data", "kumo-tailer.state")
}

// StartKumoLogTailer watches /var/log/kumomta segments and feeds live Delivery/Bounce/TransientFailure
// records into ProcessKumoDeliveryEvent so DeliveryBandit & Reputation Shield react automatically.
func StartKumoLogTailer(ctx context.Context, s *Store, interval time.Duration) {
	logDir := resolveKumoLogDir()
	if logDir == "" {
		return
	}
	if _, err := exec.LookPath("zstd"); err != nil {
		return
	}

	statePath := resolveTailerStatePath()
	lastSeen := ""
	if b, err := os.ReadFile(statePath); err == nil {
		lastSeen = strings.TrimSpace(string(b))
	} else {
		// On first run, watermark at current newest file so we don't replay historical logs
		if entries, err := os.ReadDir(logDir); err == nil {
			names := make([]string, 0, len(entries))
			for _, e := range entries {
				if !e.IsDir() && !strings.HasPrefix(e.Name(), ".") {
					names = append(names, e.Name())
				}
			}
			sort.Strings(names)
			if len(names) > 0 {
				lastSeen = names[len(names)-1]
				_ = os.WriteFile(statePath, []byte(lastSeen), 0644)
			}
		}
	}

	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				entries, err := os.ReadDir(logDir)
				if err != nil {
					continue
				}
				var candidates []string
				now := time.Now()
				for _, e := range entries {
					if e.IsDir() || strings.HasPrefix(e.Name(), ".") {
						continue
					}
					if e.Name() <= lastSeen {
						continue
					}
					info, err := e.Info()
					if err != nil || now.Sub(info.ModTime()) < 6*time.Second || info.Size() == 0 {
						continue
					}
					candidates = append(candidates, e.Name())
				}
				sort.Strings(candidates)

				for _, name := range candidates {
					fullPath := filepath.Join(logDir, name)
					out, err := exec.Command("zstd", "-dc", fullPath).Output()
					if err == nil {
						scanner := bufio.NewScanner(bytes.NewReader(out))
						scanner.Buffer(make([]byte, 64*1024), 1024*1024)
						for scanner.Scan() {
							var rec rawKumoLogRecord
							if json.Unmarshal(scanner.Bytes(), &rec) != nil {
								continue
							}
							t := strings.ToLower(rec.Type)
							if t == "delivery" || t == "bounce" || t == "transientfailure" || t == "adminbounce" {
								s.ProcessKumoDeliveryEvent(KumoDeliveryEvent{
									Type:         rec.Type,
									Recipient:    rec.Recipient,
									Sender:       rec.Sender,
									Pool:         rec.EgressPool,
									ResponseCode: rec.Response.Code,
									ResponseText: rec.Response.Content,
								})
							}
						}
					}
					lastSeen = name
					_ = os.WriteFile(statePath, []byte(lastSeen), 0644)
				}
			}
		}
	}()
}
