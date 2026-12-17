"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Send,
  Mail,
  Globe,
  Activity,
  Plus,
  ExternalLink,
  Stethoscope,
  Flame,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { useWindowManager } from "../../context/WindowManagerContext";
import {
  fetchDomains,
  fetchMailboxes,
  fetchCampaigns,
  fetchOutboundPreflight,
  OutboundPreflightReport,
} from "../../lib/api";

interface OverviewDashboardProps {
  onOpenDoctor: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({ onOpenDoctor }) => {
  const { clusterStatus, openApp, setActiveView } = useWindowManager();
  const [domains, setDomains] = useState<any[]>([]);
  const [mailboxes, setMailboxes] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [preflight, setPreflight] = useState<OutboundPreflightReport | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [dRes, mRes, cRes, pRes] = await Promise.all([
        fetchDomains().catch(() => []),
        fetchMailboxes().catch(() => []),
        fetchCampaigns().catch(() => []),
        fetchOutboundPreflight().catch(() => null),
      ]);
      setDomains(Array.isArray(dRes) ? dRes : []);
      setMailboxes(Array.isArray(mRes) ? mRes : []);
      setCampaigns(Array.isArray(cRes) ? cRes : []);
      setPreflight(pRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const verifiedDomains = domains.filter(
    (d) => d.dkim_status === "valid" && d.spf_status === "valid"
  ).length;
  const fcrdnsOk = Boolean(preflight?.reverse_dns?.forward_confirmed);
  const activeMailboxes = mailboxes.filter((m) => m.enabled !== false).length;
  const warmupMailboxes = mailboxes.filter((m) => m.warmup_enabled).length;
  const totalSent = campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0);
  const activeCampaigns = campaigns.filter(
    (c) => c.status === "running" || c.status === "active"
  ).length;

  const steps = [
    {
      num: "01",
      title: "Domain & DKIM",
      done: verifiedDomains > 0,
      detail:
        verifiedDomains > 0
          ? `${verifiedDomains}/${domains.length} verified`
          : domains.length > 0
          ? "Verification pending"
          : "Add your domain",
      action: () => setActiveView("dns"),
    },
    {
      num: "02",
      title: "FCrDNS / PTR",
      done: fcrdnsOk,
      detail: fcrdnsOk
        ? preflight?.reverse_dns?.ptr_hostname || "Matched"
        : "Check PTR & A record",
      action: onOpenDoctor,
    },
    {
      num: "03",
      title: "Sender Mailboxes",
      done: activeMailboxes > 0,
      detail:
        activeMailboxes > 0
          ? `${activeMailboxes} active sender${activeMailboxes > 1 ? "s" : ""}`
          : "Create a mailbox",
      action: () => setActiveView("mailboxes"),
    },
    {
      num: "04",
      title: "IP & Domain Warmup",
      done: warmupMailboxes > 0,
      detail:
        warmupMailboxes > 0
          ? `${warmupMailboxes} warming up`
          : "Enable warmup",
      action: () => setActiveView("mailboxes"),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-[#fcfdff] tracking-wider">
            COMMAND OVERVIEW
          </h1>
          <p className="text-xs sm:text-sm text-[#8a8f98] mt-1">
            Monitor outbound deliverability, domain authentication, and active bulk campaigns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-2 rounded-lg bg-[#141518] hover:bg-[#1c1d22] border border-[#23252a] text-xs font-medium text-[#d0d6e0] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onOpenDoctor}
            className="px-3 py-2 rounded-lg bg-[#141518] hover:bg-[#1c1d22] border border-[#23252a] text-xs font-medium text-[#f7f8f8] flex items-center gap-1.5 cursor-pointer"
          >
            <Stethoscope className="w-3.5 h-3.5 text-[#27a644]" />
            <span>Run Doctor</span>
          </button>
          <button
            type="button"
            onClick={() => openApp("webmail")}
            className="px-3 py-2 rounded-lg bg-[#141518] hover:bg-[#1c1d22] border border-[#23252a] text-xs font-medium text-[#f7f8f8] flex items-center gap-1.5 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-[#3b9eff]" />
            <span>Webmail</span>
            <ExternalLink className="w-3 h-3 text-[#62666d]" />
          </button>
          <button
            type="button"
            onClick={() => openApp("campaigns")}
            className="px-3.5 py-2 rounded-lg bg-[#fcfdff] hover:bg-white/90 text-[#010102] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Campaign</span>
          </button>
        </div>
      </div>

      {/* 4-Step Onboarding & Readiness Bar */}
      <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xs sm:text-sm text-[#d0d6e0] tracking-wider">
            DELIVERABILITY READINESS CHECKLIST
          </h2>
          <span className="text-[11px] font-mono text-[#8a8f98]">
            {steps.filter((s) => s.done).length} / 4 READY
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {steps.map((step) => (
            <button
              key={step.num}
              type="button"
              onClick={step.action}
              className="text-left p-3.5 rounded-lg bg-[#141518] hover:bg-[#18191e] border border-[#23252a] hover:border-[#34363e] transition-all flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-[#62666d]">{step.num}</span>
                  <span className="text-xs font-semibold text-[#f7f8f8] truncate">
                    {step.title}
                  </span>
                </div>
                <p className="text-[11px] text-[#8a8f98] mt-1 truncate">{step.detail}</p>
              </div>
              {step.done ? (
                <CheckCircle2 className="w-4 h-4 text-[#27a644] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#ffc53d] shrink-0 mt-0.5" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Emails Sent</span>
            <Send className="w-3.5 h-3.5 text-[#3b9eff]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono">
            {totalSent.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            Across {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Acceptance Rate</span>
            <Activity className="w-3.5 h-3.5 text-[#27a644]" />
          </div>
          <div className="font-display text-2xl text-[#27a644] mt-2 font-mono">
            {clusterStatus.acceptanceRate.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {clusterStatus.agentHealthy ? "Engine Healthy" : "Attention Needed"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Active Campaigns</span>
            <Flame className="w-3.5 h-3.5 text-[#ffc53d]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono">
            {activeCampaigns}
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {warmupMailboxes} mailbox{warmupMailboxes === 1 ? "" : "es"} warming
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Queue Depth</span>
            <Globe className="w-3.5 h-3.5 text-[#d0d6e0]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono">
            {clusterStatus.queueDepth}
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {clusterStatus.throughputMsgSec} msg/sec live
          </div>
        </div>
      </div>

      {/* Recent Campaigns Table */}
      <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#23252a] flex items-center justify-between">
          <h2 className="font-display text-sm text-[#fcfdff] tracking-wider">
            RECENT CAMPAIGNS
          </h2>
          <button
            type="button"
            onClick={() => openApp("campaigns")}
            className="text-xs text-[#8a8f98] hover:text-[#fcfdff] flex items-center gap-1 cursor-pointer"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {campaigns.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-xs text-[#8a8f98]">No campaigns created yet.</p>
            <button
              type="button"
              onClick={() => openApp("campaigns")}
              className="mt-3 px-3.5 py-2 rounded-lg bg-[#fcfdff] text-[#010102] text-xs font-semibold cursor-pointer"
            >
              Create First Campaign
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141518] text-[#8a8f98] border-b border-[#23252a]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Campaign</th>
                  <th className="py-2.5 px-4 font-medium">From</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Sent</th>
                  <th className="py-2.5 px-4 font-medium text-right">Opened</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1b1c20]">
                {campaigns.slice(0, 6).map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => openApp("campaigns")}
                    className="hover:bg-[#141518] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-[#f7f8f8]">{c.name}</td>
                    <td className="py-3 px-4 font-mono text-[#8a8f98]">{c.from_email}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                          c.status === "running" || c.status === "active"
                            ? "bg-[#27a644]/15 text-[#27a644] border border-[#27a644]/30"
                            : "bg-white/[0.06] text-[#d0d6e0] border border-white/10"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#d0d6e0]">
                      {c.sent_count || 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#8a8f98]">
                      {c.open_count || 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
