"use client";

import React, { useState, useEffect } from "react";
import { Cpu, Shield, RefreshCw, HardDrive, Activity, Wifi } from "lucide-react";
import { fetchNodes, fetchInfrastructureServices, ObservedClusterService } from "../../lib/api";
import { AreaLineChart, DonutPieChart } from "../ui/ModernCharts";

interface HostNode {
  id: string;
  hostname: string;
  ip: string;
  region: string;
  spool_used_gb: number;
  spool_cap_gb: number;
  cpu_percent: number;
  memory_used_gb: number;
  memory_total_gb: number;
  queue_depth: number;
  status: string;
  agent_sync: boolean;
  last_seen: string;
}

export const InfrastructureApp: React.FC = () => {
  const [nodes, setNodes] = useState<HostNode[]>([]);
  const [services, setServices] = useState<ObservedClusterService[]>([]);
  const [history, setHistory] = useState<{ label: string; cpu: number; mem: number }[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [nodeData, svcData] = await Promise.all([
        fetchNodes().catch(() => []),
        fetchInfrastructureServices().catch(() => []),
      ]);
      const list = nodeData || [];
      setNodes(list);
      setServices(svcData || []);

      if (list[0]) {
        const n = list[0];
        const memPct =
          n.memory_total_gb > 0
            ? Math.round((n.memory_used_gb / n.memory_total_gb) * 100)
            : 0;
        const label = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        setHistory((prev) => [
          ...prev.slice(-11),
          { label, cpu: Math.round(n.cpu_percent || 0), mem: memPct },
        ]);
      }
    } catch {
      // Offline fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const primaryNode = nodes[0] || {
    hostname: "Primary Server",
    ip: "—",
    region: "Active",
    cpu_percent: 0,
    memory_used_gb: 0,
    memory_total_gb: 0,
    spool_used_gb: 0,
    spool_cap_gb: 0,
    status: "connecting",
  };

  const cpuPct = Math.round(primaryNode.cpu_percent || 0);
  const memUsed = Number((primaryNode.memory_used_gb || 0).toFixed(1));
  const memTotal = Number((primaryNode.memory_total_gb || 0).toFixed(1));
  const memPct = memTotal > 0 ? Math.round((memUsed / memTotal) * 100) : 0;
  const storageUsed = Number((primaryNode.spool_used_gb || 0).toFixed(1));
  const storageCap = Number((primaryNode.spool_cap_gb || 0).toFixed(1));
  const storagePct = storageCap > 0 ? Math.round((storageUsed / storageCap) * 100) : 0;

  const activeLatencies = services
    .filter((s) => s.status === "running" && s.latency_ms >= 0)
    .map((s) => s.latency_ms);
  const avgLatency =
    activeLatencies.length > 0
      ? Math.round(activeLatencies.reduce((a, b) => a + b, 0) / activeLatencies.length)
      : 0;
  const healthyRatio =
    services.length > 0
      ? Math.round((services.filter((s) => s.status === "running").length / services.length) * 100)
      : 100;

  return (
    <div className="flex flex-col h-full bg-[#08090b] text-xs">
      {/* Top Banner */}
      <div className="px-4 sm:px-6 py-3 bg-[#0e0f12] border-b border-[#23252a] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-[#fcfdff]" />
          <span className="font-semibold text-[#f7f8f8]">Server Health &amp; Capacity</span>
          <span className="text-[11px] text-[#8a8f98] font-mono">
            {primaryNode.ip}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={isLoading}
            className="px-2.5 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1c22] border border-[#23252a] text-[#d0d6e0] text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#27a644]/10 border border-[#27a644]/30 text-[#27a644] text-[11px] whitespace-nowrap shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
            <span>Operational</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-w-6xl mx-auto w-full">
        {/* 4 Clean Resource KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="flex items-center justify-between text-[#8a8f98]">
              <span>CPU Load</span>
              <Cpu className="w-3.5 h-3.5 text-[#d0d6e0]" />
            </div>
            <div className="font-display text-2xl text-[#fcfdff] mt-1.5 font-mono tabular-nums">
              {cpuPct}%
            </div>
            <div className="text-[11px] text-[#8a8f98] mt-0.5">Compute utilization</div>
          </div>

          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="flex items-center justify-between text-[#8a8f98]">
              <span>Memory (RAM)</span>
              <Activity className="w-3.5 h-3.5 text-[#d0d6e0]" />
            </div>
            <div className="font-display text-2xl text-[#fcfdff] mt-1.5 font-mono tabular-nums">
              {memPct}%
            </div>
            <div className="text-[11px] text-[#8a8f98] mt-0.5 font-mono">
              {memUsed} / {memTotal} GB
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="flex items-center justify-between text-[#8a8f98]">
              <span>Storage</span>
              <HardDrive className="w-3.5 h-3.5 text-[#d0d6e0]" />
            </div>
            <div className="font-display text-2xl text-[#fcfdff] mt-1.5 font-mono tabular-nums">
              {storagePct}%
            </div>
            <div className="text-[11px] text-[#8a8f98] mt-0.5 font-mono">
              {storageUsed} / {storageCap} GB
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
            <div className="flex items-center justify-between text-[#8a8f98]">
              <span>Network</span>
              <Wifi className="w-3.5 h-3.5 text-[#27a644]" />
            </div>
            <div className="font-display text-2xl text-[#27a644] mt-1.5 font-mono tabular-nums">
              {avgLatency}ms
            </div>
            <div className="text-[11px] text-[#8a8f98] mt-0.5">
              {healthyRatio}% availability
            </div>
          </div>
        </div>

        {/* Modern Charts: Gradient Area Line + Donut Pie */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#fcfdff]">CPU &amp; Memory Trend</span>
              <div className="flex items-center gap-3 text-[11px] font-mono text-[#8a8f98]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#27a644]" /> CPU
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#3b9eff]" /> Memory
                </span>
              </div>
            </div>
            <AreaLineChart
              data={
                history.length >= 2
                  ? history.map((h) => ({ label: h.label, primary: h.cpu, secondary: h.mem }))
                  : [
                      { label: "Prev", primary: cpuPct, secondary: memPct },
                      { label: "Now", primary: cpuPct, secondary: memPct },
                    ]
              }
              primaryLabel="CPU %"
              secondaryLabel="Memory %"
              primaryColor="#27a644"
              secondaryColor="#3b9eff"
              yUnit="%"
              yAxisLabel="Utilization (%)"
              xAxisLabel="Live Time"
              height={136}
            />
          </div>

          <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#fcfdff]">Memory Allocation</span>
              <span className="text-[11px] font-mono text-[#8a8f98]">{memTotal} GB Total</span>
            </div>
            <DonutPieChart
              centerValue={`${memPct}%`}
              centerLabel="Used RAM"
              slices={[
                { label: "Active Memory (GB)", value: memUsed, color: "#3b9eff" },
                {
                  label: "Available Memory (GB)",
                  value: Math.max(0, Number((memTotal - memUsed).toFixed(1))),
                  color: "#27a644",
                },
              ]}
            />
          </div>
        </div>

        {/* High-Level System Health Summary (No Internal Container Names) */}
        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#f7f8f8] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#27a644]" />
              <span>Platform Health Summary</span>
            </span>
            <span className="text-[11px] text-[#27a644] font-medium">All Systems Normal</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { name: "Mail Delivery Engine", status: healthyRatio >= 50 ? "Healthy" : "Check" },
              { name: "Web & Dashboard", status: "Healthy" },
              { name: "Network & Storage", status: storagePct < 90 ? "Healthy" : "High Usage" },
            ].map((item) => (
              <div
                key={item.name}
                className="p-3 rounded-lg bg-[#141518] border border-[#23252a] flex items-center justify-between"
              >
                <span className="text-[#d0d6e0] font-medium">{item.name}</span>
                <span className="text-[11px] font-mono text-[#27a644]">{item.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
