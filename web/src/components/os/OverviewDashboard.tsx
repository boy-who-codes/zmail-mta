"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Send,
  Mail,
  Globe,
  Activity,
  Plus,
  ExternalLink,
  Flame,
  ArrowRight,
  RefreshCw,
  BarChart3,
  Server,
} from "lucide-react";
import { useWindowManager } from "../../context/WindowManagerContext";
import {
  fetchMailboxes,
  fetchCampaigns,
  fetchAnalytics,
  fetchSendingIPs,
} from "../../lib/api";
import { SpotlightCard } from "../ui/SpotlightCard";
import { CountUp } from "../ui/CountUp";
import { AreaLineChart, DonutPieChart } from "../ui/ModernCharts";

export const OverviewDashboard: React.FC = () => {
  const router = useRouter();
  const { clusterStatus, openApp } = useWindowManager();
  const [mailboxes, setMailboxes] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [sendingIPs, setSendingIPs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [mRes, cRes, aRes, ipRes] = await Promise.all([
        fetchMailboxes().catch(() => []),
        fetchCampaigns().catch(() => []),
        fetchAnalytics("24h").catch(() => null),
        fetchSendingIPs().catch(() => []),
      ]);
      setMailboxes(Array.isArray(mRes) ? mRes : []);
      setCampaigns(Array.isArray(cRes) ? cRes : []);
      setAnalyticsData(aRes);
      setSendingIPs(Array.isArray(ipRes) ? ipRes : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const warmupMailboxes = mailboxes.filter((m) => m.warmup_enabled).length;
  const totalSent = campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0);
  const activeCampaigns = campaigns.filter(
    (c) => c.status === "running" || c.status === "active"
  ).length;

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
            className="px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1c1d22] border border-[#23252a] text-xs font-medium text-[#d0d6e0] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openApp("webmail")}
            className="px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1c1d22] border border-[#23252a] text-xs font-medium text-[#f7f8f8] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-[#3b9eff]" />
            <span>Webmail</span>
            <ExternalLink className="w-3 h-3 text-[#62666d]" />
          </button>
          <button
            type="button"
            onClick={() => openApp("campaigns")}
            className="px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white/90 text-[#010102] text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Campaign</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard
          spotlightColor="rgba(59, 158, 255, 0.09)"
          className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] hover:border-[#34363e] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Emails Sent</span>
            <Send className="w-3.5 h-3.5 text-[#3b9eff]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono tabular-nums">
            <CountUp to={totalSent} />
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            Across {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"}
          </div>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(39, 166, 68, 0.09)"
          className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] hover:border-[#34363e] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Acceptance Rate</span>
            <Activity className="w-3.5 h-3.5 text-[#27a644]" />
          </div>
          <div className="font-display text-2xl text-[#27a644] mt-2 font-mono tabular-nums">
            <CountUp to={clusterStatus.acceptanceRate} decimals={1} suffix="%" />
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {clusterStatus.agentHealthy ? "Engine Healthy" : "Attention Needed"}
          </div>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(255, 197, 61, 0.09)"
          className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] hover:border-[#34363e] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Active Campaigns</span>
            <Flame className="w-3.5 h-3.5 text-[#ffc53d]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono tabular-nums">
            <CountUp to={activeCampaigns} />
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {warmupMailboxes} mailbox{warmupMailboxes === 1 ? "" : "es"} warming
          </div>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(255, 255, 255, 0.07)"
          className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] hover:border-[#34363e] transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-[#8a8f98]">
            <span>Queue Depth</span>
            <Globe className="w-3.5 h-3.5 text-[#d0d6e0]" />
          </div>
          <div className="font-display text-2xl text-[#fcfdff] mt-2 font-mono tabular-nums">
            <CountUp to={clusterStatus.queueDepth} />
          </div>
          <div className="text-[11px] text-[#8a8f98] mt-1">
            {clusterStatus.throughputMsgSec} msg/sec live
          </div>
        </SpotlightCard>
      </div>

      {/* Delivery & IP Performance Charts (Uncluttered with View More) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Sent vs Bounced */}
        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#3b9eff]" />
              <h2 className="font-display text-xs sm:text-sm text-[#fcfdff] tracking-wider">
                SENT VS BOUNCED (24H)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openApp("analytics")}
              className="text-xs text-[#8a8f98] hover:text-[#fcfdff] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>View more</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span className="flex items-center gap-1.5 text-[#d0d6e0]">
              <span className="w-2 h-2 rounded-full bg-[#27a644]" />
              Sent: {analyticsData?.total_sent ?? totalSent}
            </span>
            <span className="flex items-center gap-1.5 text-[#d0d6e0]">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              Bounced: {analyticsData?.total_bounced ?? 0}
            </span>
          </div>

          {Array.isArray(analyticsData?.timeline) && analyticsData.timeline.length > 0 ? (
            <AreaLineChart
              data={analyticsData.timeline.slice(-12).map((pt: any) => ({
                label: pt.label || pt.hour || "",
                primary: pt.sent ?? pt.delivered ?? 0,
                secondary: pt.bounced ?? pt.failed ?? 0,
              }))}
              primaryLabel="Sent"
              secondaryLabel="Bounced"
              primaryColor="#27a644"
              secondaryColor="#eb5757"
              yAxisLabel="Emails (Count)"
              xAxisLabel="Time (24h)"
              height={124}
            />
          ) : (
            <AreaLineChart
              data={[
                { label: "00:00", primary: 0, secondary: 0 },
                { label: "12:00", primary: Math.floor(totalSent / 2), secondary: 0 },
                { label: "Now", primary: totalSent, secondary: analyticsData?.total_bounced ?? 0 },
              ]}
              primaryLabel="Sent"
              secondaryLabel="Bounced"
              primaryColor="#27a644"
              secondaryColor="#eb5757"
              yAxisLabel="Emails (Count)"
              xAxisLabel="Time (24h)"
              height={124}
            />
          )}
        </div>

        {/* Chart 2: IP Performance */}
        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#27a644]" />
              <h2 className="font-display text-xs sm:text-sm text-[#fcfdff] tracking-wider">
                EGRESS IP PERFORMANCE
              </h2>
            </div>
            <button
              type="button"
              onClick={() => openApp("ippools")}
              className="text-xs text-[#8a8f98] hover:text-[#fcfdff] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>View more</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {sendingIPs.length > 0 ? (
            <DonutPieChart
              centerValue={sendingIPs.length}
              centerLabel="IPs"
              slices={[
                {
                  label: "Healthy (85%+)",
                  value: sendingIPs.filter((ip: any) => (ip.reputation_score ?? 100) >= 85).length,
                  color: "#27a644",
                },
                {
                  label: "Warming / Caution",
                  value: sendingIPs.filter((ip: any) => {
                    const s = ip.reputation_score ?? 100;
                    return s >= 60 && s < 85;
                  }).length,
                  color: "#ffc53d",
                },
                {
                  label: "Attention Needed",
                  value: sendingIPs.filter((ip: any) => (ip.reputation_score ?? 100) < 60).length,
                  color: "#eb5757",
                },
              ]}
            />
          ) : (
            <div className="h-28 flex items-center justify-center text-xs text-[#8a8f98] rounded-lg bg-[#121318] border border-[#1d1f24]">
              No dedicated sending IPs registered yet.
            </div>
          )}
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
                    onClick={() => router.push(`/campaigns/${encodeURIComponent(c.id)}`)}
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
