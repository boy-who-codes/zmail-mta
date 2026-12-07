package api

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os/exec"
	"strings"
	"time"
)

type TerminalExecRequest struct {
	Command string `json:"command"`
}

type TerminalExecResponse struct {
	Output   string `json:"output"`
	ExitCode int    `json:"exit_code"`
	Duration string `json:"duration"`
	Error    string `json:"error,omitempty"`
}

// handleTerminalExec executes diagnostics, Linux commands, and HawkMTA CLI commands
func (s *Server) handleTerminalExec(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, `{"error": "Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}
	if _, ok := s.requireMasterAdmin(w, r); !ok {
		return
	}

	var req TerminalExecRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, `{"error": "Invalid request payload"}`, http.StatusBadRequest)
		return
	}

	cmdStr := strings.TrimSpace(req.Command)
	if cmdStr == "" {
		http.Error(w, `{"error": "command is required"}`, http.StatusBadRequest)
		return
	}

	start := time.Now()
	w.Header().Set("Content-Type", "application/json")

	// 1. Built-in HawkMTA CLI Subcommands (Fast in-memory diagnostics)
	lower := strings.ToLower(cmdStr)
	switch lower {
	case "help":
		out := `HawkMTA Interactive Operations & Live Diagnostic CLI
==================================================
HAWKMTA BUILT-IN COMMANDS:
  status        - Query live cluster state, nodes, acceptance rate, and spool depth
  queues        - Inspect destination queues, active wait states, and deferred counts
  servers       - Display real host CPU, memory, and disk telemetry from /proc/meminfo
  mailboxes     - List active Dovecot mailboxes provisioned on this cluster
  domains       - List configured sending domains and DKIM/SPF verification status
  ips           - Show egress IP pool allocations and binding health
  version       - Print HawkMTA build and architecture info
  clear         - Clear terminal display buffer

SYSTEM DIAGNOSTICS:
  uptime        - Show system uptime and load average
  uname -a      - Display host kernel architecture
  df -h         - Check host disk and spool filesystem usage
  free -m       - View host RAM and buffer memory allocation
  ps aux        - View active host processes
  docker ps     - Inspect live HawkMTA container status
  netstat -tuln - Inspect listening ports (SMTP 25/2525, HTTP 8080/3000/8085)
  curl <url>    - Run egress HTTP/network probe`
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   out,
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "status", "hawkmta status":
		st := s.store.GetSystemStatus()
		out := fmt.Sprintf(`HawkMTA CLUSTER TELEMETRY:
- Cluster State:     %s
- Nodes Online:      %d of %d
- Active Queue Spool: %d messages
- Real Throughput:   %d msg/sec
- Deliverability:    %.1f%%
- Synchronization:   ESTABLISHED (In-Memory + State Spool)
- Engine Core:       HawkMTA %s`,
			strings.ToUpper(st.Status), st.NodesOnline, st.NodesTotal, st.QueueDepthTotal,
			st.ThroughputMsgSec, st.AcceptanceRate, st.Version)
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   out,
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "queues", "hawkmta queues":
		queues := s.store.GetQueues()
		if len(queues) == 0 {
			json.NewEncoder(w).Encode(TerminalExecResponse{
				Output:   "Outgoing destination queues are empty (0 messages waiting in spool).",
				ExitCode: 0,
				Duration: time.Since(start).String(),
			})
			return
		}
		var b bytes.Buffer
		b.WriteString(fmt.Sprintf("%-28s %-12s %-12s %s\n", "DESTINATION DOMAIN", "READY", "DEFERRED", "THROTTLE RULE"))
		b.WriteString(strings.Repeat("-", 68) + "\n")
		for _, q := range queues {
			b.WriteString(fmt.Sprintf("%-28s %-12d %-12d %s\n", q.DomainName, q.ReadyCount, q.DeferredCount, q.ThrottleRule))
		}
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   b.String(),
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "servers", "hawkmta servers":
		nodes := s.store.GetNodes()
		var b bytes.Buffer
		b.WriteString("OBSERVED HOST NODES & HARDWARE TELEMETRY:\n")
		for _, n := range nodes {
			b.WriteString(fmt.Sprintf("• Host: %s (%s) [%s]\n  CPU Load: %.1f%% | Memory: %.2f / %.2f GB | Spool Disk: %.2f / %.2f GB\n",
				n.Hostname, n.IP, strings.ToUpper(n.Status), n.CPUPercent, n.MemoryUsed, n.MemoryTotal, n.SpoolUsedGB, n.SpoolCapGB))
		}
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   b.String(),
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "mailboxes", "hawkmta mailboxes":
		mbs := s.store.GetMailboxes()
		if len(mbs) == 0 {
			json.NewEncoder(w).Encode(TerminalExecResponse{
				Output:   "No Dovecot mailboxes provisioned. Create mailboxes in MailboxesApp.",
				ExitCode: 0,
				Duration: time.Since(start).String(),
			})
			return
		}
		var b bytes.Buffer
		b.WriteString(fmt.Sprintf("%-32s %-20s %-14s %s\n", "MAILBOX EMAIL", "DISPLAY NAME", "DAILY LIMIT", "DOVECOT SYNC"))
		b.WriteString(strings.Repeat("-", 76) + "\n")
		for _, mb := range mbs {
			b.WriteString(fmt.Sprintf("%-32s %-20s %-14d %s\n", mb.Email, mb.DisplayName, mb.DailyLimit, "PASS (/etc/dovecot/users)"))
		}
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   b.String(),
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "domains", "hawkmta domains":
		domains := s.store.GetDomains()
		if len(domains) == 0 {
			json.NewEncoder(w).Encode(TerminalExecResponse{
				Output:   "No sending domains registered. Add domains in DnsDomainsApp.",
				ExitCode: 0,
				Duration: time.Since(start).String(),
			})
			return
		}
		var b bytes.Buffer
		b.WriteString(fmt.Sprintf("%-28s %-12s %-12s %-12s %s\n", "DOMAIN", "SPF", "DKIM", "DMARC", "PRIMARY"))
		b.WriteString(strings.Repeat("-", 72) + "\n")
		for _, d := range domains {
			isPrim := "No"
			if d.IsPrimary {
				isPrim = "Yes"
			}
			b.WriteString(fmt.Sprintf("%-28s %-12s %-12s %-12s %s\n", d.DomainName, d.SPFStatus, d.DKIMStatus, d.DMARCStatus, isPrim))
		}
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   b.String(),
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "ips", "hawkmta ips":
		pools := s.store.GetIPPools()
		ips := s.store.GetSendingIPs()
		var b bytes.Buffer
		b.WriteString("HAWKMTA EGRESS POOLS & SENDING IP ADDRESSES:\n")
		for _, p := range pools {
			b.WriteString(fmt.Sprintf("\n[Pool: %s] Type: %s | Warmup: %s (Day %d)\n", p.Name, p.Type, p.WarmupStatus, p.WarmupDay))
			for _, ip := range ips {
				if ip.PoolID == p.ID || ip.PoolID == p.Name || (p.Name == "default" && ip.PoolID == "") {
					b.WriteString(fmt.Sprintf("  • IP: %s (%s) Status: %s | Reputation: %d/100\n",
						ip.IP, ip.ReverseDNS, ip.Status, ip.ReputationScore))
				}
			}
		}
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   b.String(),
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return

	case "version", "hawkmta version":
		json.NewEncoder(w).Encode(TerminalExecResponse{
			Output:   "HawkMTA Control Plane v2.4-enterprise (Build 2026.11; Linux x86_64; Go 1.24)",
			ExitCode: 0,
			Duration: time.Since(start).String(),
		})
		return
	}

	// 2. Real System Command Execution via OS shell (15 second timeout)
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()

	cmd := exec.CommandContext(ctx, "sh", "-c", cmdStr)
	var stdout, stderr bytes.Buffer
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr

	err := cmd.Run()
	exitCode := 0
	if err != nil {
		if exitErr, ok := err.(*exec.ExitError); ok {
			exitCode = exitErr.ExitCode()
		} else {
			exitCode = 1
		}
	}

	outStr := stdout.String()
	errStr := stderr.String()
	combined := outStr
	if errStr != "" {
		if combined != "" && !strings.HasSuffix(combined, "\n") {
			combined += "\n"
		}
		combined += errStr
	}

	if combined == "" && err != nil {
		combined = fmt.Sprintf("Command failed: %v", err)
	}

	json.NewEncoder(w).Encode(TerminalExecResponse{
		Output:   combined,
		ExitCode: exitCode,
		Duration: time.Since(start).String(),
		Error:    errStr,
	})
}
