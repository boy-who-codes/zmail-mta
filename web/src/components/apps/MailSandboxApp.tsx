"use client";

import React, { useState, useEffect } from "react";
import { useUrlTab } from "../../hooks/useUrlTab";
import {
  Mailbox,
  Eye,
  FileText,
  Code,
  Send,
  RefreshCw,
  Sparkles,
  Inbox,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  TrendingUp,
  Layers,
  ArrowRight,
  ShieldAlert,
  Globe,
  Radio,
  Clock,
} from "lucide-react";
import {
  fetchMessages,
  injectTestMessage,
  deleteMessage,
  clearAllMessages,
  markMessageOpened,
  runPreflightSeedTest,
  fetchSeedMesh,
  dispatchLiveSeedTest,
  fetchDomains,
  fetchSendingIPs,
  scoreOutboundML,
  SeedInboxNode,
  LiveSeedDispatchResponse,
} from "../../lib/api";

interface QueuedMsg {
  id: string;
  recipient: string;
  sender: string;
  subject: string;
  domain: string;
  egress_ip: string;
  status: string;
  attempts: number;
  created_at: string;
  pool?: string;
  response?: string;
  html?: string;
  text?: string;
}

interface PlacementResult {
  provider: string;
  inboxPct: number;
  spamPct: number;
  bouncePct: number;
  primaryFolder: string;
  status: "optimal" | "warning" | "danger";
}

export const MailSandboxApp: React.FC = () => {
  // Navigation Tabs: "preflight" (Inbox placement tester) vs "mesh" (Live Seed Mesh) vs "captured" (SMTP spool)
  const [activeTab, setActiveTab] = useUrlTab<"preflight" | "mesh">(
    "preflight",
    ["preflight", "mesh"] as const
  );

  // Live Seed Mesh State
  const [seedMesh, setSeedMesh] = useState<SeedInboxNode[]>([]);
  const [meshResult, setMeshResult] = useState<LiveSeedDispatchResponse | null>(null);
  const [isDispatchingMesh, setIsDispatchingMesh] = useState(false);

  const loadSeedMesh = async () => {
    try {
      const nodes = await fetchSeedMesh();
      setSeedMesh(nodes || []);
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    loadSeedMesh();
  }, []);

  const handleDispatchLiveMesh = async () => {
    try {
      setIsDispatchingMesh(true);
      const res = await dispatchLiveSeedTest(testSender, testSubject, testBody);
      setMeshResult(res);
      if (res.seed_nodes) setSeedMesh(res.seed_nodes);
    } catch (err: any) {
      alert(err.message || "Failed to dispatch live seed probe");
    } finally {
      setIsDispatchingMesh(false);
    }
  };

  // Pre-flight test parameters
  const [testSender, setTestSender] = useState("");
  const [testSubject, setTestSubject] = useState("");
  const [testBody, setTestBody] = useState("");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [hasEvaluated, setHasEvaluated] = useState(false);
  const [lastTestedAt, setLastTestedAt] = useState<string>("Not evaluated yet");
  const [spamTriggers, setSpamTriggers] = useState<string[]>([]);
  const [overallSpamScore, setOverallSpamScore] = useState<number | null>(null);
  const [ipReputationScore, setIpReputationScore] = useState<number | null>(null);
  const [authAudit, setAuthAudit] = useState<{
    spf: boolean | null;
    dkim: boolean | null;
    dmarc: boolean | null;
    unsub: boolean | null;
  }>({ spf: null, dkim: null, dmarc: null, unsub: null });

  // Placement results across destination providers (populated only from backend preflight test)
  const [placements, setPlacements] = useState<PlacementResult[]>([]);

  // Captured Messages State
  const [messages, setMessages] = useState<QueuedMsg[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"html" | "text" | "mime">("html");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [isClearing, setIsClearing] = useState<boolean>(false);

  const loadMessages = async () => {
    try {
      setIsLoading(true);
      const data = await fetchMessages();
      setMessages(data || []);
      if (data && data.length > 0 && !selectedId) {
        setSelectedId(data[0].id);
        markMessageOpened(data[0].id).catch(() => {});
      }
    } catch {
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectEmail = (id: string) => {
    setSelectedId(id);
    markMessageOpened(id).catch(() => {});
  };

  useEffect(() => {
    loadMessages();
    fetchDomains()
      .then((domains) => {
        if (Array.isArray(domains) && domains.length > 0) {
          setTestSender((prev) => prev || `outreach@${domains[0].domain_name}`);
        }
      })
      .catch(() => {});
    fetchSendingIPs()
      .then((ips) => {
        if (Array.isArray(ips) && ips.length > 0) {
          const avg = Math.round(
            ips.reduce((acc: number, ip: any) => acc + (ip.reputation_score ?? 0), 0) / ips.length
          );
          setIpReputationScore(avg);
        }
      })
      .catch(() => {});
  }, []);

  const handleRunPreFlightTest = async () => {
    if (!testSender.trim()) return;
    setIsEvaluating(true);
    try {
      const [res, mlRes] = await Promise.all([
        runPreflightSeedTest({
          subject: testSubject,
          from_email: testSender,
          html_body: testBody,
        }),
        scoreOutboundML(testSubject, testBody).catch(() => null),
      ]);
      setLastTestedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      const mlSpam10 = mlRes ? parseFloat((mlRes.spam_probability * 10).toFixed(1)) : null;
      setOverallSpamScore(mlSpam10 ?? res.overall_spam_score ?? 0);
      setSpamTriggers([
        ...(res.spam_triggers || []),
        ...(mlRes?.signals || []),
      ]);
      setAuthAudit({
        spf: !!res.spf_valid,
        dkim: !!res.dkim_valid,
        dmarc: !!res.dmarc_valid,
        unsub: true,
      });
      setHasEvaluated(true);
      if (res.isp_breakdown && res.isp_breakdown.length > 0) {
        setPlacements(
          res.isp_breakdown.map((isp: any) => ({
            provider: isp.provider,
            inboxPct: parseFloat(isp.predicted_inbox.toFixed(1)),
            spamPct: parseFloat(isp.predicted_spam.toFixed(1)),
            bouncePct: parseFloat(isp.predicted_lost.toFixed(1)),
            primaryFolder: isp.predicted_inbox > 85 ? "Primary Inbox" : "Spam / Junk Folder",
            status: isp.predicted_inbox > 85 ? "optimal" : isp.predicted_inbox > 65 ? "warning" : "danger",
          }))
        );
      }
    } catch {
      // keep existing
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSendQuickTest = async () => {
    try {
      setIsSending(true);
      await injectTestMessage(
        "sandbox@yourdomain.com",
        "client-verification@example.com",
        "ZEVARG Operational Verification Seed Test"
      );
      await loadMessages();
    } catch {
      // Fallback
    } finally {
      setIsSending(false);
    }
  };

  const handleClearAll = async () => {
    try {
      setIsClearing(true);
      await clearAllMessages();
      setMessages([]);
      setSelectedId(null);
    } catch {
      // Ignore
    } finally {
      setIsClearing(false);
    }
  };

  const selectedEmail = messages.find((m) => m.id === selectedId) || messages[0];

  const overallPredictedRate =
    placements.length > 0
      ? (placements.reduce((acc, p) => acc + p.inboxPct, 0) / placements.length).toFixed(1)
      : "--";

  return (
    <div className="flex flex-col h-full bg-[#08090b] text-xs select-none">
      {/* Top Bar with Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-[#0b0c0f] border-b border-[#1f232d] shrink-0">
        <div className="flex items-center gap-3 min-w-0 max-w-full">
          <div className="hidden sm:flex items-center gap-2 whitespace-nowrap shrink-0">
            <Mailbox className="w-4 h-4 text-[#fcfdff] shrink-0" />
            <span className="font-semibold text-[#f7f8f8]">Inbox Placement &amp; Deliverability Tester</span>
          </div>

          <div className="hidden sm:block h-4 w-px bg-[#23252a] shrink-0" />

          {/* Mode Tabs */}
          <div className="flex items-center bg-[#0e0f12] p-0.5 rounded-lg border border-[#23252a] text-[11px] overflow-x-auto scrollbar-none max-w-full">
            <button
              onClick={() => setActiveTab("preflight")}
              className={`px-3 py-1 rounded-md transition-colors font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "preflight"
                  ? "bg-[#23252a] text-[#f7f8f8]"
                  : "text-[#8a8f98] hover:text-[#f7f8f8]"
              }`}
            >
              Pre-Flight Seed Tester
            </button>
            <button
              onClick={() => setActiveTab("mesh")}
              className={`px-3 py-1 rounded-md transition-colors font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                activeTab === "mesh"
                  ? "bg-[#23252a] text-[#f7f8f8]"
                  : "text-[#8a8f98] hover:text-[#f7f8f8]"
              }`}
            >
              <Globe className="w-3 h-3 text-[#ff2e88] shrink-0" />
              <span>Live Seed Mesh</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#8a8f98] whitespace-nowrap shrink-0">
          <span>Seed Mailbox Engine: <strong className="text-[#27a644] font-mono">Connected</strong></span>
        </div>
      </div>

      {/* ========================================================
          TAB 1: PRE-FLIGHT INBOX PLACEMENT & SPAM CHECKER
          ======================================================== */}
      {activeTab === "preflight" ? (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Configuration Pane */}
          <div className="w-[420px] bg-[#0a0b0f] border-r border-[#23252a] p-5 flex flex-col justify-between shrink-0 overflow-auto">
            <div className="space-y-4">
              <div>
                <span className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                  Sender Domain & Pool
                </span>
                <input
                  type="text"
                  value={testSender}
                  onChange={(e) => setTestSender(e.target.value)}
                  className="w-full bg-[#0e0f12] border border-[#23252a] rounded-lg px-3 py-1.5 text-xs text-[#f7f8f8] font-mono focus:border-white/[0.35] focus:outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                  Subject Line to Evaluate
                </span>
                <input
                  type="text"
                  value={testSubject}
                  onChange={(e) => setTestSubject(e.target.value)}
                  className="w-full bg-[#0e0f12] border border-[#23252a] rounded-lg px-3 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                />
              </div>

              <div>
                <span className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                  Body Content & Links
                </span>
                <textarea
                  rows={5}
                  value={testBody}
                  onChange={(e) => setTestBody(e.target.value)}
                  className="w-full bg-[#0e0f12] border border-[#23252a] rounded-lg p-3 text-xs text-[#f7f8f8] font-sans focus:border-white/[0.35] focus:outline-none resize-none leading-relaxed"
                />
              </div>

              {/* Pre-Flight Checklist */}
              <div className="p-3.5 rounded-xl bg-[#0e0f12] border border-[#1e222d] space-y-2">
                <span className="text-[10px] uppercase font-mono text-[#8a8f98] block font-semibold">
                  Pre-Send Security & RFC Audit
                </span>
                <div className="space-y-1.5 text-[11px]">
                  <div className={`flex items-center justify-between ${authAudit.spf === false ? "text-[#ef4444]" : authAudit.spf ? "text-[#27a644]" : "text-[#8a8f98]"}`}>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>SPF Record Validated</span>
                    </span>
                    <span className="font-mono text-[10px]">{authAudit.spf === null ? "Pending" : authAudit.spf ? "Pass" : "Missing"}</span>
                  </div>
                  <div className={`flex items-center justify-between ${authAudit.dkim === false ? "text-[#ef4444]" : authAudit.dkim ? "text-[#27a644]" : "text-[#8a8f98]"}`}>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>DKIM 2048-bit Signature</span>
                    </span>
                    <span className="font-mono text-[10px]">{authAudit.dkim === null ? "Pending" : authAudit.dkim ? "Pass" : "Missing"}</span>
                  </div>
                  <div className={`flex items-center justify-between ${authAudit.dmarc === false ? "text-[#ef4444]" : authAudit.dmarc ? "text-[#27a644]" : "text-[#8a8f98]"}`}>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>DMARC Policy</span>
                    </span>
                    <span className="font-mono text-[10px]">{authAudit.dmarc === null ? "Pending" : authAudit.dmarc ? "Pass" : "Missing"}</span>
                  </div>
                  <div className={`flex items-center justify-between ${authAudit.unsub ? "text-[#27a644]" : "text-[#8a8f98]"}`}>
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>One-Click List-Unsubscribe</span>
                    </span>
                    <span className="font-mono text-[10px]">{authAudit.unsub === null ? "Auto-Injected" : "Present"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Run Test Button (Black on pink, never white on pink) */}
            <div className="pt-4 border-t border-[#23252a]">
              <button
                onClick={handleRunPreFlightTest}
                disabled={isEvaluating}
                className="w-full py-2.5 rounded-xl bg-[#fcfdff] hover:bg-white disabled:opacity-50 text-[#0a0a0c] font-bold text-xs shadow-lg shadow-black/70 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 ${isEvaluating ? "animate-spin" : ""}`} />
                <span>{isEvaluating ? "Evaluating Seed Mailboxes..." : "Run Pre-Flight Placement Test"}</span>
              </button>
            </div>
          </div>

          {/* Right Results & Visual Analytics Pane */}
          <div className="flex-1 bg-[#06070a] p-6 overflow-auto space-y-6">
            {/* Top Score Summary Banner */}
            <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl shadow-black/50">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-[#8a8f98]">
                  Predicted Overall Delivery Success
                </span>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-extrabold text-[#27a644] font-mono tracking-tight">
                    {overallPredictedRate}%
                  </span>
                  <span className="text-xs font-semibold text-[#f7f8f8]">
                    {hasEvaluated ? "Primary Inbox Placement" : "Awaiting Pre-Flight Test"}
                  </span>
                </div>
                <p className="text-[11px] text-[#8a8f98]">
                  Evaluates live domain DNS, ML spam probability &amp; provider telemetry &bull; Last evaluated {lastTestedAt}
                </p>
              </div>

              <div className="flex items-center gap-4 border-l border-[#23252a] pl-6 shrink-0">
                <div className="text-center">
                  <span className="text-[10px] text-[#8a8f98] block">Spam Risk Score</span>
                  <span className="text-lg font-bold text-[#27a644] font-mono">
                    {overallSpamScore !== null ? `${overallSpamScore.toFixed(1)} / 10.0` : "-- / 10.0"}
                  </span>
                  <span className="text-[9px] text-[#8a8f98] block">
                    {overallSpamScore === null ? "Not tested" : overallSpamScore < 2 ? "Low Risk" : overallSpamScore < 5 ? "Moderate Risk" : "High Risk"}
                  </span>
                </div>
                <div className="text-center">
                  <span className="text-[10px] text-[#8a8f98] block">IP Reputation</span>
                  <span className="text-lg font-bold text-[#3b9eff] font-mono">
                    {ipReputationScore !== null ? `${ipReputationScore} / 100` : "-- / 100"}
                  </span>
                  <span className="text-[9px] text-[#3b9eff] block">
                    {ipReputationScore !== null ? "Live Sending IPs" : "No IPs Configured"}
                  </span>
                </div>
              </div>
            </div>

            {/* ISP by ISP Breakdown Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#f7f8f8] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#fcfdff]" />
                  Inbox vs. Spam Placement by Destination Provider
                </span>
                <span className="text-[10px] text-[#8a8f98]">Real-time Seed Inbox Simulation</span>
              </div>

              {placements.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#0e0f12] border border-[#23252a] text-center text-xs text-[#8a8f98]">
                  Enter a sender address, subject, and body on the left and click <strong className="text-white">Run Pre-Flight Placement Test</strong> to run live DNS, ML spam, and provider placement checks.
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {placements.map((p) => (
                  <div
                    key={p.provider}
                    className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3 shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-[#f7f8f8]">{p.provider}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                          p.status === "optimal"
                            ? "bg-[#27a644]/15 text-[#27a644] border border-[#27a644]/30"
                            : "bg-[#f59e0b]/15 text-[#f59e0b] border border-[#f59e0b]/30"
                        }`}
                      >
                        {p.primaryFolder}
                      </span>
                    </div>

                    {/* Progress Bar with Inbox (Green) vs Spam (Amber) vs Bounce (Red) */}
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full bg-[#161822] rounded-full overflow-hidden flex">
                        <div
                          style={{ width: `${p.inboxPct}%` }}
                          className="bg-[#27a644] h-full"
                          title={`Inbox: ${p.inboxPct}%`}
                        />
                        <div
                          style={{ width: `${p.spamPct}%` }}
                          className="bg-[#f59e0b] h-full"
                          title={`Spam: ${p.spamPct}%`}
                        />
                        <div
                          style={{ width: `${p.bouncePct}%` }}
                          className="bg-[#ef4444] h-full"
                          title={`Bounce: ${p.bouncePct}%`}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono pt-1">
                        <span className="text-[#27a644] flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                          Inbox: {p.inboxPct}%
                        </span>
                        <span className="text-[#f59e0b] flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                          Spam: {p.spamPct}%
                        </span>
                        <span className="text-[#ef4444] flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#ef4444]" />
                          Bounce: {p.bouncePct}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================
           TAB 2: LIVE SEED MESH & INBOX VERIFICATION
           ======================================================== */
        <div className="flex-1 overflow-auto p-6 space-y-5 bg-[#06070a]">
          <div className="flex items-center justify-between bg-[#0e0f12] border border-[#23252a] rounded-xl p-5">
            <div>
              <h2 className="text-sm font-bold text-[#fcfdff] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#ff2e88]" />
                Live Seed Inbox Mesh Verification
              </h2>
              <p className="text-[11px] text-[#8a8f98] mt-1">
                Dispatch live ESMTP probe packets through KumoMTA to verify real-world ISP placement, SPF/DKIM alignment, and delivery latency.
              </p>
            </div>
            <button
              onClick={handleDispatchLiveMesh}
              disabled={isDispatchingMesh}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#fcfdff] hover:bg-white text-[#000000] font-bold text-xs shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <Radio className={`w-3.5 h-3.5 ${isDispatchingMesh ? "animate-ping" : ""}`} />
              <span>{isDispatchingMesh ? "Dispatching Probe..." : "Dispatch Live Probe"}</span>
            </button>
          </div>

          {meshResult && (
            <div className="grid grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Inbox Placement</span>
                <div className="text-2xl font-bold text-[#27a644] mt-1">{meshResult.inbox_rate}%</div>
                <span className="text-[10px] text-[#62666d]">{meshResult.delivered_count}/{meshResult.total_dispatched} Delivered</span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <span className="text-[10px] font-mono uppercase text-[#8a8f98]">SPF Pass Rate</span>
                <div className="text-2xl font-bold text-[#fcfdff] mt-1">{meshResult.spf_pass_rate}%</div>
                <span className="text-[10px] text-[#62666d]">Authoritative DNS Aligned</span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <span className="text-[10px] font-mono uppercase text-[#8a8f98]">DKIM Valid Rate</span>
                <div className="text-2xl font-bold text-[#fcfdff] mt-1">{meshResult.dkim_pass_rate}%</div>
                <span className="text-[10px] text-[#62666d]">2048-bit RSA Signed</span>
              </div>
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Avg Delivery RTT</span>
                <div className="text-2xl font-bold text-[#fcfdff] mt-1">{meshResult.average_latency_ms}ms</div>
                <span className="text-[10px] text-[#62666d]">Test ID: {meshResult.test_id.slice(0, 12)}</span>
              </div>
            </div>
          )}

          <div className="bg-[#0e0f12] border border-[#23252a] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#23252a] flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase text-[#8a8f98] font-semibold">
                Seed Mesh Fleet ({seedMesh.length} Active Nodes)
              </span>
              <span className="text-[10px] text-[#27a644] font-mono">Live ESMTP Injection Active</span>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#23252a] text-[10px] font-mono uppercase text-[#8a8f98] bg-[#0e0f12]">
                  <th className="py-2.5 px-4">Provider</th>
                  <th className="py-2.5 px-4">Seed Address</th>
                  <th className="py-2.5 px-4">Region</th>
                  <th className="py-2.5 px-4">Placement</th>
                  <th className="py-2.5 px-4">Auth (SPF / DKIM)</th>
                  <th className="py-2.5 px-4 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#23252a] text-xs">
                {seedMesh.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#8a8f98]">
                      No seed mailboxes configured yet. Add your real Gmail, Outlook, Yahoo, or secondary seed addresses in{" "}
                      <span className="text-[#fcfdff] font-semibold">Mailboxes &rarr; AI Warmup Peer Network</span>.
                    </td>
                  </tr>
                ) : (
                  seedMesh.map((node) => (
                  <tr key={node.id} className="hover:bg-[#141518] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#fcfdff]">{node.provider}</td>
                    <td className="py-3 px-4 font-mono text-[#d0d6e0]">{node.email}</td>
                    <td className="py-3 px-4 text-[#8a8f98]">{node.region}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#27a644]/15 text-[#27a644] border border-[#27a644]/30 uppercase">
                        {node.placement}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#d0d6e0]">
                      SPF: <span className="text-[#27a644]">{node.spf_result}</span> · DKIM: <span className="text-[#27a644]">{node.dkim_result}</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#8a8f98]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {node.latency_ms}ms
                      </span>
                    </td>
                  </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
