"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Webhook,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Send,
  ShieldCheck,
  Clock,
  Activity,
} from "lucide-react";
import {
  fetchWebhookSubscriptions,
  addWebhookSubscription,
  updateWebhookSubscription,
  deleteWebhookSubscription,
  testWebhookEvent,
  fetchWebhookStats,
  fetchWebhookLogs,
  fetchDomains,
} from "../../lib/api";
import { WebhookSubscription, EventWebhookPayload, WebhookStats } from "../../types/os";
import { useUrlTab } from "../../hooks/useUrlTab";

const WEBHOOK_TABS = ["webhooks", "logs", "verify"] as const;

const EVENT_OPTIONS = [
  { id: "delivered", label: "Delivered" },
  { id: "opened", label: "Opened" },
  { id: "clicked", label: "Clicked" },
  { id: "bounced", label: "Bounced" },
  { id: "unsubscribed", label: "Unsubscribed" },
  { id: "spam_complaint", label: "Spam Report" },
];

export const WebhooksApp: React.FC = () => {
  const [activeTab, setActiveTab] = useUrlTab<(typeof WEBHOOK_TABS)[number]>(
    "webhooks",
    WEBHOOK_TABS
  );

  const [subscriptions, setSubscriptions] = useState<WebhookSubscription[]>([]);
  const [webhookStats, setWebhookStats] = useState<WebhookStats>({
    total_subscriptions: 0,
    active_subscriptions: 0,
    total_dispatched: 0,
    total_failed: 0,
  });
  const [logs, setLogs] = useState<EventWebhookPayload[]>([]);
  const [primaryDomain, setPrimaryDomain] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [showSubModal, setShowSubModal] = useState(false);
  const [subName, setSubName] = useState("");
  const [subUrl, setSubUrl] = useState("");
  const [subEvents, setSubEvents] = useState<string[]>([
    "delivered",
    "bounced",
    "opened",
    "clicked",
  ]);
  const [creatingSub, setCreatingSub] = useState(false);
  const [testingEvent, setTestingEvent] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<EventWebhookPayload | null>(null);

  const liveOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : primaryDomain
      ? `https://${primaryDomain}`
      : "https://your-server";

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [subs, wStats, lgs, doms] = await Promise.all([
        fetchWebhookSubscriptions().catch(() => []),
        fetchWebhookStats().catch(() => ({
          total_subscriptions: 0,
          active_subscriptions: 0,
          total_dispatched: 0,
          total_failed: 0,
        })),
        fetchWebhookLogs().catch(() => []),
        fetchDomains().catch(() => []),
      ]);
      setSubscriptions(Array.isArray(subs) ? subs : []);
      setWebhookStats(wStats);
      setLogs(Array.isArray(lgs) ? lgs : []);
      const prim = Array.isArray(doms)
        ? doms.find((d: any) => d.is_primary)?.domain_name || doms[0]?.domain_name || ""
        : "";
      setPrimaryDomain(prim);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleCreateSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !subUrl.trim()) return;
    setCreatingSub(true);
    try {
      await addWebhookSubscription({
        name: subName.trim(),
        url: subUrl.trim(),
        events: subEvents,
        status: "active",
      });
      setSubName("");
      setSubUrl("");
      setShowSubModal(false);
      await loadData();
    } catch (err: any) {
      alert(err?.message || "Failed to add webhook");
    } finally {
      setCreatingSub(false);
    }
  };

  const handleToggleSub = async (sub: WebhookSubscription) => {
    await updateWebhookSubscription({
      ...sub,
      status: sub.status === "active" ? "paused" : "active",
    });
    await loadData();
  };

  const handleDeleteSub = async (id: string) => {
    if (!confirm("Delete this webhook endpoint?")) return;
    await deleteWebhookSubscription(id);
    await loadData();
  };

  const handleSendTest = async () => {
    setTestingEvent(true);
    setTestResult(null);
    try {
      await testWebhookEvent("delivered");
      setTestResult("Test event dispatched to all active endpoints.");
      await loadData();
    } catch (err: any) {
      setTestResult(err?.message || "Test delivery failed");
    } finally {
      setTestingEvent(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#08090b] text-xs">
      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-3 bg-[#0e0f12] border-b border-[#23252a] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <Webhook className="w-4 h-4 text-[#fcfdff]" />
          <span className="font-semibold text-[#f7f8f8]">Real-Time Event Webhooks</span>
          {primaryDomain && (
            <span className="text-[11px] font-mono text-[#8a8f98]">
              Origin: {primaryDomain}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1c22] border border-[#23252a] text-[#d0d6e0] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSendTest}
            disabled={testingEvent || subscriptions.length === 0}
            className="px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1c22] border border-[#23252a] text-[#fcfdff] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testingEvent ? "Sending..." : "Send Test Event"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSubModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-[#010102] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Webhook</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 sm:px-6 bg-[#0b0c0f] border-b border-[#23252a] overflow-x-auto scrollbar-none shrink-0">
        {[
          { id: "webhooks", label: `Endpoints (${subscriptions.length})` },
          { id: "logs", label: `Delivery Logs (${logs.length})` },
          { id: "verify", label: "Setup & Verification" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as (typeof WEBHOOK_TABS)[number])}
            className={`px-3.5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              activeTab === t.id
                ? "border-[#fcfdff] text-[#fcfdff]"
                : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {testResult && (
        <div className="mx-4 sm:mx-6 mt-3 px-3.5 py-2 rounded-lg bg-[#27a644]/10 border border-[#27a644]/30 text-[#27a644] text-xs">
          {testResult}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-w-6xl mx-auto w-full">
        {/* KPI Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="text-[11px] text-[#8a8f98]">Total Endpoints</div>
            <div className="font-display text-xl text-[#fcfdff] mt-1 font-mono">
              {webhookStats.total_subscriptions}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="text-[11px] text-[#8a8f98]">Active</div>
            <div className="font-display text-xl text-[#27a644] mt-1 font-mono">
              {webhookStats.active_subscriptions}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="text-[11px] text-[#8a8f98]">Events Delivered</div>
            <div className="font-display text-xl text-[#fcfdff] mt-1 font-mono">
              {webhookStats.total_dispatched}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="text-[11px] text-[#8a8f98]">Failed Deliveries</div>
            <div className="font-display text-xl text-red-400 mt-1 font-mono">
              {webhookStats.total_failed}
            </div>
          </div>
        </div>

        {/* TAB 1: ENDPOINTS */}
        {activeTab === "webhooks" && (
          <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] overflow-hidden">
            {subscriptions.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Webhook className="w-8 h-8 text-[#62666d] mx-auto" />
                <p className="text-sm font-medium text-[#fcfdff]">No webhooks configured</p>
                <p className="text-xs text-[#8a8f98] max-w-md mx-auto">
                  Connect an endpoint URL (Slack, Zapier, n8n, or your app) to receive live notifications when emails are delivered, opened, clicked, or bounced.
                </p>
                <button
                  type="button"
                  onClick={() => setShowSubModal(true)}
                  className="mt-2 px-4 py-2 rounded-lg bg-[#fcfdff] text-[#010102] font-semibold text-xs cursor-pointer"
                >
                  Add First Webhook
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#1a1c22]">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#141518] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#fcfdff]">{sub.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono ${
                            sub.status === "active"
                              ? "bg-[#27a644]/15 text-[#27a644]"
                              : "bg-white/5 text-[#8a8f98]"
                          }`}
                        >
                          {sub.status === "active" ? "Active" : "Paused"}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#8a8f98] truncate max-w-xl">
                        {sub.url}
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {(sub.events || []).map((ev) => (
                          <span
                            key={ev}
                            className="px-1.5 py-0.5 rounded bg-[#141518] border border-[#23252a] font-mono text-[10px] text-[#d0d6e0]"
                          >
                            {ev}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSub(sub)}
                        className="px-2.5 py-1 rounded-lg bg-[#141518] hover:bg-[#1c1e24] border border-[#23252a] text-[#d0d6e0] text-[11px] cursor-pointer"
                      >
                        {sub.status === "active" ? "Pause" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(sub.id)}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DELIVERY LOGS */}
        {activeTab === "logs" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#23252a] font-semibold text-[#fcfdff] flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-[#27a644]" />
                <span>Recent Deliveries</span>
              </div>
              <div className="divide-y divide-[#1a1c22] max-h-96 overflow-y-auto">
                {logs.length === 0 ? (
                  <div className="p-8 text-center text-[#8a8f98]">
                    No webhook deliveries yet. Click &quot;Send Test Event&quot; to test an endpoint.
                  </div>
                ) : (
                  logs.map((l, i) => (
                    <div
                      key={l.event_id || i}
                      onClick={() => setSelectedLog(l)}
                      className={`p-3 cursor-pointer transition-colors ${
                        selectedLog?.event_id === l.event_id
                          ? "bg-[#141518]"
                          : "hover:bg-[#141518]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-[#fcfdff]">{l.event_type}</span>
                        <span className="flex items-center gap-1 text-[11px] font-mono text-[#27a644]">
                          <CheckCircle2 className="w-3 h-3" />
                          {l.details?.status_code || "200"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8a8f98] mt-1 flex items-center justify-between">
                        <span className="truncate">{l.recipient || "—"}</span>
                        <span className="font-mono flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          {new Date(l.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] p-4 space-y-2">
              <div className="font-semibold text-[#fcfdff]">Event Payload Inspector</div>
              <pre className="p-3 rounded-lg bg-[#090a0d] border border-[#23252a] font-mono text-[11px] text-[#d0d6e0] overflow-auto max-h-80">
                {selectedLog
                  ? JSON.stringify(selectedLog, null, 2)
                  : "Select a delivery log on the left to inspect its JSON payload."}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 3: SETUP & VERIFICATION */}
        {activeTab === "verify" && (
          <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#27a644]" />
              <h3 className="font-semibold text-[#fcfdff]">
                How to Receive &amp; Verify ZEVARG Events
              </h3>
            </div>
            <p className="text-xs text-[#8a8f98] leading-relaxed">
              Every request sent from <code className="text-[#fcfdff] font-mono">{liveOrigin}</code> includes a signed{" "}
              <code className="text-[#fcfdff] font-mono">X-ZEVARG-Signature</code> header so your server can confirm the event genuinely came from your ZEVARG instance.
            </p>
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `// Node.js / Express Webhook Receiver (${liveOrigin})\napp.post("/webhooks/zevarg", (req, res) => {\n  const signature = req.headers["x-zevarg-signature"];\n  const event = req.body;\n  console.log("Event:", event.event_type, event.recipient);\n  res.status(200).send("ok");\n});`,
                    "wh-code"
                  )
                }
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-[#141518] border border-[#23252a] text-[10px] text-[#fcfdff] flex items-center gap-1 cursor-pointer"
              >
                {copiedId === "wh-code" ? <Check className="w-3 h-3 text-[#27a644]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedId === "wh-code" ? "Copied" : "Copy"}</span>
              </button>
              <pre className="p-4 rounded-lg bg-[#090a0d] border border-[#23252a] font-mono text-[11px] text-[#d0d6e0] overflow-x-auto leading-relaxed">
{`// Node.js / Express Webhook Receiver (${liveOrigin})
app.post("/webhooks/zevarg", (req, res) => {
  const signature = req.headers["x-zevarg-signature"];
  const event = req.body;
  console.log("Event:", event.event_type, event.recipient);
  res.status(200).send("ok");
});`}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Add Webhook Modal */}
      {showSubModal && (
        <div
          onClick={() => setShowSubModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreateSub}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-[#0e0f12] border border-[#23252a] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm text-[#fcfdff] tracking-wider">
                ADD WEBHOOK ENDPOINT
              </h3>
              <button
                type="button"
                onClick={() => setShowSubModal(false)}
                className="text-[#8a8f98] hover:text-[#fcfdff] cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[11px] text-[#8a8f98]">Endpoint Name</label>
              <input
                type="text"
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="e.g. CRM Sync"
                className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-3 py-2 text-xs text-[#fcfdff] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#8a8f98]">Destination URL (HTTPS)</label>
              <input
                type="url"
                required
                value={subUrl}
                onChange={(e) => setSubUrl(e.target.value)}
                placeholder={`${liveOrigin}/webhooks/events`}
                className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-3 py-2 text-xs text-[#fcfdff] font-mono focus:outline-none"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#8a8f98] block mb-1.5">Events to Subscribe</label>
              <div className="grid grid-cols-2 gap-2">
                {EVENT_OPTIONS.map((ev) => {
                  const checked = subEvents.includes(ev.id);
                  return (
                    <label
                      key={ev.id}
                      className="flex items-center gap-2 p-2 rounded-lg bg-[#141518] border border-[#23252a] cursor-pointer text-xs text-[#d0d6e0]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSubEvents((prev) =>
                            checked ? prev.filter((x) => x !== ev.id) : [...prev, ev.id]
                          )
                        }
                        className="accent-[#27a644]"
                      />
                      <span>{ev.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#141518] border border-[#23252a] text-[#d0d6e0] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingSub}
                className="px-4 py-1.5 rounded-lg bg-[#fcfdff] text-[#010102] font-semibold text-xs cursor-pointer disabled:opacity-50"
              >
                {creatingSub ? "Saving..." : "Save Webhook"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
