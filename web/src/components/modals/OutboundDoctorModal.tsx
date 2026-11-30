"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Send,
  Globe,
  Radio,
  Server,
  KeyRound,
  ExternalLink,
  Flame,
  ArrowRight,
  Info,
  Clock,
  Activity,
  Check,
} from "lucide-react";
import {
  fetchOutboundPreflight,
  runCanaryProbe,
  OutboundPreflightReport,
  CanaryProbeResult,
} from "../../lib/api";

interface OutboundDoctorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OutboundDoctorModal: React.FC<OutboundDoctorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [mounted, setMounted] = useState(false);
  const [report, setReport] = useState<OutboundPreflightReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [canaryRecipient, setCanaryRecipient] = useState("");
  const [canarySending, setCanarySending] = useState(false);
  const [canaryResult, setCanaryResult] = useState<CanaryProbeResult | null>(null);
  const [canaryError, setCanaryError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const loadDiagnostics = async () => {
    setLoading(true);
    try {
      const data = await fetchOutboundPreflight();
      setReport(data);
    } catch (err: any) {
      console.error("Failed to run outbound preflight:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadDiagnostics();
    }
  }, [isOpen]);

  if (!isOpen || !mounted) return null;

  const handleSendCanary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canaryRecipient.trim()) return;

    setCanarySending(true);
    setCanaryError(null);
    setCanaryResult(null);

    try {
      const res = await runCanaryProbe(canaryRecipient.trim());
      setCanaryResult(res);
      if (!res.success) {
        setCanaryError(res.response || "Transmission rejected by MTA queue");
      }
    } catch (err: any) {
      setCanaryError(err.message || "Failed to dispatch canary probe");
    } finally {
      setCanarySending(false);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "ready":
        return {
          bg: "bg-[#27a644]/10",
          border: "border-[#27a644]/30",
          text: "text-[#27a644]",
          badgeBg: "bg-[#27a644]",
          title: "ALL SYSTEMS READY — EGRESS UNBLOCKED",
        };
      case "degraded":
        return {
          bg: "bg-amber-500/10",
          border: "border-amber-500/30",
          text: "text-amber-400",
          badgeBg: "bg-amber-400",
          title: "DELIVERABILITY DEGRADED",
        };
      case "blocked":
      default:
        return {
          bg: "bg-[#ff2047]/10",
          border: "border-[#ff2047]/30",
          text: "text-[#ff2047]",
          badgeBg: "bg-[#ff2047]",
          title: "OUTBOUND TRANSMISSION BLOCKED",
        };
    }
  };

  const st = getStatusColor(report?.overall_status);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] overflow-y-auto bg-black/80 backdrop-blur-md p-3 sm:p-5 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="min-h-full flex items-center justify-center py-2">
        {/* Fixed-height container with min-h-0 strictly preventing overflow past viewport */}
        <div
          className="bg-[#0f1011] border border-[#23252a] w-full max-w-4xl max-h-[88vh] rounded-xl flex flex-col shadow-2xl overflow-hidden text-[#f7f8f8] font-sans"
          onClick={(e) => e.stopPropagation()}
        >
        
        {/* Header (shrink-0: always visible) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#23252a] bg-[#141516] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center text-[#fcfdff]">
              <Radio className={`w-4 h-4 ${loading ? "animate-spin text-[#fcfdff]" : "animate-pulse"}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#f7f8f8] tracking-tight">
                  Outbound Deliverability Doctor
                </h2>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#18191a] border border-[#23252a] text-[#8a8f98]">
                  Network Preflight
                </span>
              </div>
              <p className="text-xs text-[#8a8f98]">
                Real-time TCP Port 25 egress probe against Google Workspace, Yahoo Mail, and Apple iCloud MX
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadDiagnostics}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#18191a] hover:bg-[#23252a] border border-[#23252a] text-xs font-medium text-[#d0d6e0] hover:text-white transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#fcfdff]" : ""}`} />
              <span>{loading ? "Testing..." : "Re-run Probe"}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-[#23252a] text-[#8a8f98] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body (flex-1 min-h-0 overflow-y-auto: scrolls smoothly inside modal) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          
          {loading && !report ? (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin flex items-center justify-center">
                <Radio className="w-5 h-5 text-[#fcfdff] animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#f7f8f8]">Running Network Preflight Probe...</h3>
                <p className="text-xs text-[#8a8f98] max-w-sm mt-1">
                  Performing live TCP 3-way handshakes to Google Workspace, Yahoo Mail, and Apple iCloud MX servers...
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Status Hero Banner */}
              <div className={`p-4 rounded-lg border ${st.bg} ${st.border} transition-all`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${st.badgeBg} shadow-sm shrink-0`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold tracking-wider uppercase font-mono ${st.text}`}>
                          {st.title}
                        </span>
                        <span className="text-[11px] text-[#8a8f98] font-mono">
                          • Probe {report?.tested_at ? new Date(report.tested_at).toLocaleTimeString() : "just now"}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#f7f8f8] mt-1 leading-relaxed">
                        {report?.summary || "Testing live network egress..."}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 font-mono">
                    <span className="text-[10px] text-[#8a8f98] block uppercase">Network Egress</span>
                    <span className={`text-xs font-bold ${report?.can_send_outbound ? "text-[#27a644]" : "text-[#ff2047]"}`}>
                      {report?.can_send_outbound ? "DELIVERY READY" : "TRANSMISSION BLOCKED"}
                    </span>
                  </div>
                </div>

                {/* Actionable Recommendations List */}
                {report?.actionable_recommendations && report.actionable_recommendations.length > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-[#23252a]/60 space-y-1.5">
                    <div className="text-[10px] font-semibold text-[#8a8f98] uppercase font-mono tracking-wider">
                      Remediation &amp; Required Action:
                    </div>
                    {report.actionable_recommendations.map((rec, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-[#d0d6e0] leading-relaxed">
                        <ArrowRight className="w-3.5 h-3.5 text-[#fcfdff] shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4 Core Diagnostic Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                
                {/* 1. Port 25 Outbound Egress */}
                <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                      <Radio className="w-3.5 h-3.5 text-[#fcfdff]" />
                      <span>Port 25 Outbound Egress</span>
                    </div>
                    {report?.port_25_status?.is_open ? (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#27a644] bg-[#27a644]/10 px-2 py-0.5 rounded border border-[#27a644]/30 font-mono">
                        <CheckCircle2 className="w-3 h-3" />
                        OPEN ({report?.port_25_status?.latency_ms ?? 0}ms)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#ff2047] bg-[#ff2047]/10 px-2 py-0.5 rounded border border-[#ff2047]/30 font-mono">
                        <XCircle className="w-3 h-3" />
                        BLOCKED / FIREWALLED
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#8a8f98]">
                    Direct TCP handshakes to primary public mail exchangers:
                  </p>

                  <div className="space-y-1.5">
                    {report?.port_25_status?.targets?.map((tgt, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 rounded-md bg-[#0f1011] border border-[#23252a] text-xs font-mono"
                      >
                        <div>
                          <div className="font-sans font-medium text-[#f7f8f8] text-[11px]">{tgt.provider}</div>
                          <div className="text-[10px] text-[#8a8f98]">{tgt.target}</div>
                        </div>
                        <div>
                          {tgt.connected ? (
                            <span className="text-[10px] font-semibold text-[#27a644] bg-[#27a644]/10 px-1.5 py-0.5 rounded border border-[#27a644]/30">
                              {tgt.latency_ms}ms OK
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-[#ff2047] bg-[#ff2047]/10 px-1.5 py-0.5 rounded border border-[#ff2047]/30" title={tgt.error}>
                              TIMED OUT
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Reverse DNS (PTR) & Public IP */}
                <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                      <Globe className="w-3.5 h-3.5 text-[#3b9eff]" />
                      <span>Reverse DNS &amp; Egress IP</span>
                    </div>
                    {report?.reverse_dns?.is_configured && report.reverse_dns.forward_confirmed ? (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#27a644] bg-[#27a644]/10 px-2 py-0.5 rounded border border-[#27a644]/30 font-mono">
                        <CheckCircle2 className="w-3 h-3" />
                        FCrDNS VALID
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30 font-mono">
                        <AlertTriangle className="w-3 h-3" />
                        PTR ATTENTION
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="flex items-center justify-between p-2 rounded-md bg-[#0f1011] border border-[#23252a]">
                      <span className="text-[#8a8f98] text-[11px] font-sans">Detected Egress IP</span>
                      <span className="text-[#f7f8f8] font-medium">
                        {report?.public_ip || "Detecting..."} {report?.is_public_ip ? "(Public)" : "(Private)"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-md bg-[#0f1011] border border-[#23252a]">
                      <span className="text-[#8a8f98] text-[11px] font-sans">PTR Hostname</span>
                      <span className="text-[#f7f8f8] font-medium truncate max-w-[200px]">
                        {report?.reverse_dns?.ptr_hostname || "None (Unconfigured)"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2 rounded-md bg-[#0f1011] border border-[#23252a]">
                      <span className="text-[#8a8f98] text-[11px] font-sans">Forward Match</span>
                      <span className={`font-semibold ${report?.reverse_dns?.forward_confirmed ? "text-[#27a644]" : "text-amber-400"}`}>
                        {report?.reverse_dns?.forward_confirmed ? "Confirmed (A == PTR)" : "Unmatched"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. KumoMTA Core Engine */}
                <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                      <Server className="w-3.5 h-3.5 text-[#a855f7]" />
                      <span>KumoMTA Engine Listener</span>
                    </div>
                    {report?.kumomta_status?.is_healthy ? (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#27a644] bg-[#27a644]/10 px-2 py-0.5 rounded border border-[#27a644]/30 font-mono">
                        <CheckCircle2 className="w-3 h-3" />
                        ONLINE (Port 2525)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#ff2047] bg-[#ff2047]/10 px-2 py-0.5 rounded border border-[#ff2047]/30 font-mono">
                        <XCircle className="w-3 h-3" />
                        OFFLINE
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="text-[#8a8f98] text-[11px] font-sans">Internal ESMTP Endpoint:</div>
                    <div className="text-[#d0d6e0] bg-[#0f1011] p-2 rounded-md border border-[#23252a] text-[11px]">
                      {report?.kumomta_status?.endpoint || "kumomta:2525"} • Response: {report?.kumomta_status?.latency_ms ?? 0}ms
                    </div>
                    {report?.kumomta_status?.banner && (
                      <div className="text-[10px] text-[#8a8f98] truncate">
                        Banner: {report.kumomta_status.banner}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Reputation & Blacklists */}
                <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#27a644]" />
                      <span>Reputation &amp; Blacklists</span>
                    </div>
                    <span className="text-[10px] text-[#8a8f98] font-mono">
                      {report?.blacklist_status?.filter((b) => !b.listed).length || 0} / {report?.blacklist_status?.length || 3} Clean
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs font-mono">
                    {report?.blacklist_status?.map((bl, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-2 rounded-md bg-[#0f1011] border border-[#23252a]"
                      >
                        <span className="text-[#d0d6e0] font-sans text-[11px]">{bl.rbl}</span>
                        <span className={`text-[10px] font-semibold ${bl.listed ? "text-[#ff2047]" : "text-[#27a644]"}`}>
                          {bl.listed ? "LISTED" : "CLEAN ✓"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sender Domains Cryptographic Strip */}
              <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                    <KeyRound className="w-3.5 h-3.5 text-[#fcfdff]" />
                    <span>Configured Sender Domains ({report?.domain_health?.length || 0})</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {report?.domain_health?.map((dom, idx) => (
                    <div key={idx} className="p-2.5 rounded-md bg-[#0f1011] border border-[#23252a] space-y-1.5 text-xs">
                      <div className="font-medium text-[#f7f8f8] truncate font-mono text-[11px]">{dom.domain}</div>
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${dom.spf_valid ? "bg-[#27a644]/15 text-[#27a644]" : "bg-[#ff2047]/15 text-[#ff2047]"}`}>
                          SPF {dom.spf_valid ? "✓" : "✗"}
                        </span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${dom.dkim_valid ? "bg-[#27a644]/15 text-[#27a644]" : "bg-[#ff2047]/15 text-[#ff2047]"}`}>
                          DKIM {dom.dkim_valid ? "✓" : "✗"}
                        </span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${dom.dmarc_valid ? "bg-[#27a644]/15 text-[#27a644]" : "bg-[#ff2047]/15 text-[#ff2047]"}`}>
                          DMARC {dom.dmarc_valid ? "✓" : "✗"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Canary Probe Tool */}
              <div className="p-4 rounded-lg bg-[#141516] border border-[#23252a] space-y-3">
                <div className="flex items-center gap-2 text-[#f7f8f8] font-medium text-xs">
                  <Send className="w-3.5 h-3.5 text-[#fcfdff]" />
                  <span>Live Canary Probe (Instant Echo Test)</span>
                </div>
                <p className="text-[11px] text-[#8a8f98]">
                  Transmit an instantaneous diagnostic probe packet through the local MTA to verify queue acceptance and live outbound handshake.
                </p>

                <form onSubmit={handleSendCanary} className="flex gap-2">
                  <input
                    type="email"
                    value={canaryRecipient}
                    onChange={(e) => setCanaryRecipient(e.target.value)}
                    placeholder="Enter test address (e.g. personal Gmail or test-mail@...)"
                    required
                    className="flex-1 px-3 py-1.5 rounded-md bg-[#0f1011] border border-[#23252a] text-xs text-[#f7f8f8] placeholder-[#62666d] focus:outline-none focus:border-white/40 font-mono"
                  />
                  <button
                    type="submit"
                    disabled={canarySending}
                    className="px-4 py-1.5 rounded-md bg-[#fcfdff] hover:bg-white text-black font-semibold shadow-sm text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className={`w-3.5 h-3.5 ${canarySending ? "animate-spin" : ""}`} />
                    <span>{canarySending ? "Transmitting..." : "Send Probe"}</span>
                  </button>
                </form>

                {canaryResult && (
                  <div className="p-3 rounded-md bg-[#0f1011] border border-[#27a644]/40 text-xs space-y-1">
                    <div className="flex items-center gap-2 text-[#27a644] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Canary Dispatched to Queue: {canaryResult.queue}</span>
                    </div>
                    <div className="text-[10px] text-[#8a8f98] font-mono">
                      Message ID: {canaryResult.message_id} • Response: {canaryResult.response}
                    </div>
                  </div>
                )}

                {canaryError && (
                  <div className="p-3 rounded-md bg-[#0f1011] border border-[#ff2047]/40 text-xs space-y-1">
                    <div className="flex items-center gap-2 text-[#ff2047] font-medium">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Canary Transmission Error</span>
                    </div>
                    <div className="text-[10px] text-[#8a8f98] font-mono">{canaryError}</div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer (shrink-0: always pinned at bottom, never cut off) */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-[#23252a] bg-[#141516] text-xs text-[#8a8f98] shrink-0 font-mono">
          <div>
            Overall Deliverability Diagnostic:{" "}
            <span className={`font-bold ${st.text}`}>
              {report?.overall_status?.toUpperCase() || (loading ? "SCANNING..." : "UNKNOWN")}
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[#18191a] hover:bg-[#23252a] border border-[#23252a] text-xs font-sans text-[#f7f8f8] hover:text-white transition-colors cursor-pointer"
          >
            Close Doctor
          </button>
        </div>

      </div>
      </div>
    </div>,
    document.body
  );
};
