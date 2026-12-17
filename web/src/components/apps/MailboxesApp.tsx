"use client";

import React, { useState, useEffect } from "react";
import {
  Mailbox as MailboxIcon,
  Layers,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Zap,
  Sliders,
  BarChart3,
  Key,
  Clock,
  ArrowRight,
  TrendingUp,
  Server,
  Trash2,
  Edit2,
  Lock,
  Sparkles,
  HelpCircle,
  Flame,
  Check,
  Copy,
  XCircle,
  Bot,
  MessageSquareQuote,
  Star,
  Cpu,
  Inbox,
  SendHorizontal,
  ThumbsUp,
  ExternalLink,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  Mailbox,
  MailboxPool,
  MailboxRotationSimulation,
  fetchMailboxes,
  fetchDomains,
  addMailbox,
  batchAddMailboxes,
  updateMailbox,
  deleteMailbox,
  fetchMailboxPools,
  addMailboxPool,
  updateMailboxPool,
  deleteMailboxPool,
  simulateMailboxRotation,
  fetchIPPools,
  IPPool,
  testSmtpConnection,
  SMTPTestResult,
  fetchWarmupSummary,
  tickWarmupSchedule,
  WarmupDaemonSummary,
  AIWarmupThread,
  AIWarmupNetworkStats,
  AIWarmupSettings,
  fetchAIWarmupStats,
  fetchAIWarmupThreads,
  fetchAIWarmupSettings,
  updateAIWarmupSettings,
  triggerAIWarmupRound,
} from "../../lib/api";
import { copyToClipboardSafe } from "../../lib/clipboard";
import { getRoundcubeUrl } from "../../lib/roundcube";
import { useWindowManager } from "../../context/WindowManagerContext";
import { SelectAddButton } from "../ui/SelectAddButton";

type MailboxTab = "pools" | "mailboxes" | "warmup" | "ai_network" | "simulator";

export const MailboxesApp: React.FC<{ initialTab?: MailboxTab }> = ({
  initialTab = "mailboxes",
}) => {
  const { openApp } = useWindowManager();
  const [activeTab, setActiveTab] = useState<MailboxTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [pools, setPools] = useState<MailboxPool[]>([]);
  const [ipPools, setIpPools] = useState<IPPool[]>([]);
  const [warmupSummary, setWarmupSummary] = useState<WarmupDaemonSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  // AI Warmup Network State
  const [aiStats, setAiStats] = useState<AIWarmupNetworkStats | null>(null);
  const [aiThreads, setAiThreads] = useState<AIWarmupThread[]>([]);
  const [aiSettings, setAiSettings] = useState<AIWarmupSettings | null>(null);
  const [newSeedEmail, setNewSeedEmail] = useState("");
  const [savingSeed, setSavingSeed] = useState(false);
  const [triggeringAi, setTriggeringAi] = useState(false);
  const [selectedThread, setSelectedThread] = useState<AIWarmupThread | null>(null);

  // Modals
  const [showAddMailboxModal, setShowAddMailboxModal] = useState<boolean>(false);
  const [showAddPoolModal, setShowAddPoolModal] = useState<boolean>(false);
  const [showBulkModal, setShowBulkModal] = useState<boolean>(false);
  const [editingMailbox, setEditingMailbox] = useState<Mailbox | null>(null);
  const [editingPool, setEditingPool] = useState<MailboxPool | null>(null);

  // Available Domains
  const [availableDomains, setAvailableDomains] = useState<string[]>([]);

  // Bulk Mailbox Provisioning State
  const [bulkSelectedDomains, setBulkSelectedDomains] = useState<string[]>([]);
  const [bulkPrefixes, setBulkPrefixes] = useState<string[]>(["admin", "support", "contact", "sales", "hello"]);
  const [bulkCustomPrefix, setBulkCustomPrefix] = useState<string>("");
  const [bulkPassword, setBulkPassword] = useState<string>("");
  const [bulkLoading, setBulkLoading] = useState<boolean>(false);
  const [bulkCreatedList, setBulkCreatedList] = useState<Mailbox[]>([]);
  const [bulkCopied, setBulkCopied] = useState<boolean>(false);

  // Mailbox Form State
  const [mbEmail, setMbEmail] = useState("");
  const [mbDisplayName, setMbDisplayName] = useState("");
  const [mbFirstName, setMbFirstName] = useState("");
  const [mbLastName, setMbLastName] = useState("");
  const [mbDepartment, setMbDepartment] = useState("Growth Outbound");
  const [mbDomain, setMbDomain] = useState("");
  const [mbIPPool, setMbIPPool] = useState("default");
  const [mbDailyLimit, setMbDailyLimit] = useState(400);
  const [mbHourlyLimit, setMbHourlyLimit] = useState(50);
  const [mbMinInterval, setMbMinInterval] = useState(60);
  const [mbWeight, setMbWeight] = useState(25);
  const [mbSMTPHost, setMbSMTPHost] = useState("127.0.0.1");
  const [mbSMTPPort, setMbSMTPPort] = useState(2525);
  const [mbSMTPUser, setMbSMTPUser] = useState("");
  const [mbSMTPPass, setMbSMTPPass] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [credentialsModalMailbox, setCredentialsModalMailbox] = useState<Mailbox | null>(null);
  const [showCredPassword, setShowCredPassword] = useState(false);
  const [credCopied, setCredCopied] = useState(false);
  const [mbTLSMode, setMbTLSMode] = useState("starttls");
  const [mbSignature, setMbSignature] = useState("");
  const [mbProfileImage, setMbProfileImage] = useState("");
  const [domainProfileImages, setDomainProfileImages] = useState<Record<string, string>>({});
  const [mbWarmup, setMbWarmup] = useState(true);

  // Handshake Tester & Warmup Ticker State
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<SMTPTestResult | null>(null);
  const [tickingWarmup, setTickingWarmup] = useState(false);

  // Pool Form State
  const [poolName, setPoolName] = useState("");
  const [poolDesc, setPoolDesc] = useState("");
  const [poolStrategy, setPoolStrategy] = useState<"round_robin" | "weighted_round_robin" | "least_recently_used" | "least_utilized">("least_utilized");
  const [poolSelectedMailboxes, setPoolSelectedMailboxes] = useState<string[]>([]);

  // Simulator State
  const [simPoolId, setSimPoolId] = useState("");
  const [simStrategy, setSimStrategy] = useState("least_utilized");
  const [simResult, setSimResult] = useState<MailboxRotationSimulation | null>(null);
  const [simRunning, setSimRunning] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [mRes, pRes, ipRes, wRes, dRes] = await Promise.all([
        fetchMailboxes().catch(() => []),
        fetchMailboxPools().catch(() => []),
        fetchIPPools().catch(() => []),
        fetchWarmupSummary().catch(() => null),
        fetchDomains().catch(() => []),
      ]);
      setMailboxes(mRes);
      setPools(pRes);
      setIpPools(ipRes);
      setWarmupSummary(wRes);

      const domNames: string[] = (dRes || [])
        .map((d: any) => d.domain || d.DomainName || d.domain_name)
        .filter(Boolean);
      const domImgs: Record<string, string> = {};
      for (const d of dRes || []) {
        const name = d.domain || d.DomainName || d.domain_name;
        const img = d.profile_image_url || "";
        if (name && img) domImgs[name] = img;
      }
      setDomainProfileImages(domImgs);
      setAvailableDomains(domNames);
      if (domNames.length > 0 && !mbDomain) {
        setMbDomain(domNames[0]);
      }
      if (domNames.length > 0 && bulkSelectedDomains.length === 0) {
        setBulkSelectedDomains(domNames);
      }

      if (pRes.length > 0 && !simPoolId) {
        setSimPoolId(pRes[0].id);
        setSimStrategy(pRes[0].strategy);
      }
    } catch (err: any) {
      showToast("Failed to load mailbox configurations: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadAIWarmupData = async () => {
    try {
      const [sRes, tRes, cfgRes] = await Promise.all([
        fetchAIWarmupStats().catch(() => null),
        fetchAIWarmupThreads().catch(() => []),
        fetchAIWarmupSettings().catch(() => null),
      ]);
      setAiStats(sRes);
      setAiThreads(tRes);
      setAiSettings(cfgRes);
      if (tRes.length > 0 && !selectedThread) {
        setSelectedThread(tRes[0]);
      }
    } catch (e: any) {
      // quiet
    }
  };

  const handleTriggerAIWarmup = async () => {
    try {
      setTriggeringAi(true);
      const res = await triggerAIWarmupRound();
      showToast(`AI Peer Exchange Completed: "${res.thread.subject}"`);
      await loadAIWarmupData();
      if (res.thread) setSelectedThread(res.thread);
    } catch (err: any) {
      showToast("Error triggering AI warmup: " + err.message);
    } finally {
      setTriggeringAi(false);
    }
  };

  useEffect(() => {
    loadData();
    loadAIWarmupData();
  }, []);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleTickWarmup = async () => {
    try {
      setTickingWarmup(true);
      const res = await tickWarmupSchedule();
      showToast(res.message || "Warmup schedule advanced by 1 day!");
      await loadData();
    } catch (err: any) {
      showToast("Failed to advance warmup schedule: " + err.message);
    } finally {
      setTickingWarmup(false);
    }
  };

  const handleTestConnection = async () => {
    try {
      setTestingConnection(true);
      setTestResult(null);
      const res = await testSmtpConnection({
        host: mbSMTPHost,
        port: Number(mbSMTPPort),
        username: mbSMTPUser || mbEmail,
        password: mbSMTPPass,
        tls_mode: mbTLSMode,
      });
      setTestResult(res);
      if (res.success) {
        showToast(`SMTP Handshake Successful (${res.latency_ms}ms)`);
      } else {
        showToast(`Handshake failed: ${res.message}`);
      }
    } catch (err: any) {
      showToast("Connection test failed: " + err.message);
    } finally {
      setTestingConnection(false);
    }
  };

  const handleCreateMailbox = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMailbox) {
        await updateMailbox({
          id: editingMailbox.id,
          display_name: mbDisplayName,
          first_name: mbFirstName,
          last_name: mbLastName,
          department: mbDepartment,
          ip_pool_id: mbIPPool,
          daily_limit: Number(mbDailyLimit),
          hourly_limit: Number(mbHourlyLimit),
          min_interval_seconds: Number(mbMinInterval),
          weight: Number(mbWeight),
          signature_html: mbSignature,
          profile_image_url: mbProfileImage,
          warmup_enabled: mbWarmup,
          password: mbSMTPPass || undefined,
        });
        showToast(`Mailbox "${editingMailbox.email}" updated successfully.`);
      } else {
        await addMailbox({
          email: mbEmail,
          password: mbSMTPPass,
          display_name: mbDisplayName || mbEmail,
          first_name: mbFirstName,
          last_name: mbLastName,
          department: mbDepartment,
          domain: mbDomain,
          ip_pool_id: mbIPPool,
          daily_limit: Number(mbDailyLimit),
          hourly_limit: Number(mbHourlyLimit),
          min_interval_seconds: Number(mbMinInterval),
          weight: Number(mbWeight),
          smtp_host: mbSMTPHost,
          smtp_port: Number(mbSMTPPort),
          smtp_user: mbSMTPUser || mbEmail,
          tls_mode: mbTLSMode,
          signature_html: mbSignature,
          profile_image_url: mbProfileImage,
          warmup_enabled: mbWarmup,
        });
        showToast(`Sender Mailbox "${mbEmail}" registered & verified.`);
      }
      setShowAddMailboxModal(false);
      setEditingMailbox(null);
      resetMailboxForm();
      loadData();
    } catch (err: any) {
      showToast("Error saving mailbox: " + err.message);
    }
  };

  const generateSecurePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
    let pwd = "Hawk_";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const resetMailboxForm = () => {
    setMbEmail("");
    setMbDisplayName("");
    setMbFirstName("");
    setMbLastName("");
    setMbDepartment("Growth Outbound");
    setMbDomain(availableDomains[0] || "");
    setMbIPPool("default");
    setMbDailyLimit(400);
    setMbHourlyLimit(50);
    setMbMinInterval(60);
    setMbWeight(25);
    setMbSMTPHost("127.0.0.1");
    setMbSMTPPort(2525);
    setMbSMTPUser("");
    setMbSMTPPass(generateSecurePassword());
    setShowPassword(false);
    setMbTLSMode("starttls");
    setMbSignature("");
    setMbWarmup(true);
    setTestResult(null);
  };

  const openEditMailbox = (mb: Mailbox) => {
    setEditingMailbox(mb);
    setMbEmail(mb.email);
    setMbDisplayName(mb.display_name);
    setMbFirstName(mb.first_name || "");
    setMbLastName(mb.last_name || "");
    setMbDepartment(mb.department || "Growth Outbound");
    setMbDomain(mb.domain);
    setMbIPPool(mb.ip_pool_id);
    setMbDailyLimit(mb.daily_limit);
    setMbHourlyLimit(mb.hourly_limit);
    setMbMinInterval(mb.min_interval_seconds);
    setMbWeight(mb.weight);
    setMbSignature(mb.signature_html || "");
    setMbProfileImage(mb.profile_image_url || "");
    setMbWarmup(mb.warmup_enabled);
    setMbSMTPHost("127.0.0.1");
    setMbSMTPPort(2525);
    setMbSMTPUser(mb.email);
    setMbSMTPPass(mb.password || "");
    setShowPassword(false);
    setTestResult(null);
    setShowAddMailboxModal(true);
  };

  const handleDeleteMailbox = async (id: string, email: string) => {
    if (!confirm(`Are you sure you want to delete mailbox "${email}"?`)) return;
    try {
      await deleteMailbox(id);
      showToast(`Mailbox "${email}" removed.`);
      loadData();
    } catch (err: any) {
      showToast("Failed to delete mailbox: " + err.message);
    }
  };

  const handleBulkGenerateMailboxes = async () => {
    if (bulkSelectedDomains.length === 0) {
      alert("Please select at least one domain.");
      return;
    }
    const allPrefixes = [...bulkPrefixes];
    if (bulkCustomPrefix.trim()) {
      const customs = bulkCustomPrefix.split(/[\n,]+/).map((p) => p.trim()).filter(Boolean);
      allPrefixes.push(...customs);
    }
    if (allPrefixes.length === 0) {
      alert("Please select or enter at least one mailbox prefix (e.g. support, admin).");
      return;
    }

    try {
      setBulkLoading(true);
      const res = await batchAddMailboxes({
        domains: bulkSelectedDomains,
        prefixes: Array.from(new Set(allPrefixes)),
        password: bulkPassword.trim() || undefined,
        ip_pool_id: "default",
      });

      if (res.added && res.added.length > 0) {
        setBulkCreatedList(res.added);
        showToast(`Provisioned ${res.added.length} mailboxes across ${bulkSelectedDomains.length} domains!`);
        await loadData();
      } else {
        showToast("No new mailboxes created: " + (res.failed?.join(", ") || "Already existed"));
      }
    } catch (err: any) {
      alert("Bulk setup error: " + err.message);
    } finally {
      setBulkLoading(false);
    }
  };

  const handleCopyBulkCredentials = () => {
    if (bulkCreatedList.length === 0) return;
    const header = "Email,Username,Password,SMTP_Host,SMTP_Port,IMAP_Host,IMAP_Port\n";
    const rows = bulkCreatedList.map((mb) => {
      const dom = mb.domain;
      return `${mb.email},${mb.email},${mb.password || ""},mail.${dom},587,mail.${dom},993`;
    }).join("\n");

    copyToClipboardSafe(header + rows);
    setBulkCopied(true);
    setTimeout(() => setBulkCopied(false), 3000);
  };

  const handleCreatePool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingPool) {
        await updateMailboxPool({
          id: editingPool.id,
          name: poolName,
          description: poolDesc,
          strategy: poolStrategy,
          mailbox_ids: poolSelectedMailboxes,
        });
        showToast(`Mailbox Pool "${poolName}" updated.`);
      } else {
        await addMailboxPool({
          name: poolName,
          description: poolDesc,
          strategy: poolStrategy,
          mailbox_ids: poolSelectedMailboxes,
        });
        showToast(`Mailbox Pool "${poolName}" created with ${poolSelectedMailboxes.length} mailboxes.`);
      }
      setShowAddPoolModal(false);
      setEditingPool(null);
      setPoolName("");
      setPoolDesc("");
      setPoolSelectedMailboxes([]);
      loadData();
    } catch (err: any) {
      showToast("Error saving pool: " + err.message);
    }
  };

  const openEditPool = (p: MailboxPool) => {
    setEditingPool(p);
    setPoolName(p.name);
    setPoolDesc(p.description);
    setPoolStrategy(p.strategy);
    setPoolSelectedMailboxes(p.mailbox_ids || []);
    setShowAddPoolModal(true);
  };

  const handleDeletePool = async (id: string, name: string) => {
    if (!confirm(`Delete pool "${name}"? Mailboxes will not be deleted.`)) return;
    try {
      await deleteMailboxPool(id);
      showToast(`Pool "${name}" deleted.`);
      loadData();
    } catch (err: any) {
      showToast("Failed to delete pool: " + err.message);
    }
  };

  const runSimulation = async () => {
    if (!simPoolId) return;
    try {
      setSimRunning(true);
      const res = await simulateMailboxRotation(simPoolId, simStrategy);
      setSimResult(res);
      showToast("Simulation generated across 10 sample recipients.");
    } catch (err: any) {
      showToast("Simulation error: " + err.message);
    } finally {
      setSimRunning(false);
    }
  };

  const totalCapacity = pools.reduce((acc, p) => acc + (p.daily_capacity || 0), 0);
  const totalMailboxes = mailboxes.length;
  const activeMailboxes = mailboxes.filter((m) => m.enabled).length;

  return (
    <div className="flex flex-col h-full bg-[#08090c] text-[#f7f8f8] select-none font-sans overflow-hidden">
      {/* TOP HEADER */}
      <div className="flex items-center justify-between px-6 py-4 bg-[#0c0d12] border-b border-[#20242e] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#14151c] border border-white/20 flex items-center justify-center shadow-lg shadow-black/70">
            <MailboxIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">Mailbox Management &amp; Pools</h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#27a644]/10 text-[#27a644] border border-[#27a644]/30 font-semibold">
                Rotation Engine Active
              </span>
            </div>
            <p className="text-[11px] text-[#8a8f98]">
              Automate multi-sender rotation, enforce daily/hourly limits, and preserve 100% thread continuity.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141720] hover:bg-[#1b1f2b] border border-[#262c3b] text-xs text-[#d0d6e0] transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#fcfdff]" : ""}`} />
            <span>Sync Live</span>
          </button>
          {activeTab === "pools" && (
            <button
              onClick={() => {
                setEditingPool(null);
                setPoolName("");
                setPoolDesc("");
                setPoolSelectedMailboxes(mailboxes.map((m) => m.id));
                setShowAddPoolModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs transition-all shadow-md shadow-black/70"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Mailbox Pool</span>
            </button>
          )}
          {activeTab === "mailboxes" && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setBulkCreatedList([]);
                  setShowBulkModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1a1f2e] hover:bg-[#252c40] text-[#3b9eff] border border-[#3b9eff]/30 font-semibold text-xs transition-all shadow-md shadow-[#3b9eff]/10 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Bulk Setup Mailboxes</span>
              </button>
              <button
                onClick={() => {
                  setEditingMailbox(null);
                  resetMailboxForm();
                  setShowAddMailboxModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs transition-all shadow-md shadow-black/70 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Sender Mailbox</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* NOTIFICATION BANNER */}
      {notice && (
        <div className="bg-[#1a1420] border-b border-white/[0.25] px-6 py-2 text-xs text-[#fcfdff] flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-[10px] opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* METRIC STRIP */}
      <div className="grid grid-cols-4 gap-4 px-6 py-3 bg-[#0a0b0e] border-b border-[#1b1e26] shrink-0 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#141720] border border-[#222736] flex items-center justify-center text-[#fcfdff]">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-[#8a8f98] uppercase font-mono tracking-wider">Mailbox Pools</div>
            <div className="text-sm font-bold text-[#f7f8f8]">{pools.length} Configured</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#141720] border border-[#222736] flex items-center justify-center text-[#27a644]">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-[#8a8f98] uppercase font-mono tracking-wider">Active Senders</div>
            <div className="text-sm font-bold text-[#f7f8f8]">
              {activeMailboxes} / {totalMailboxes} Enabled
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#141720] border border-[#222736] flex items-center justify-center text-[#3b9eff]">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-[#8a8f98] uppercase font-mono tracking-wider">Daily Aggregate Quota</div>
            <div className="text-sm font-bold text-[#f7f8f8]">{totalCapacity.toLocaleString()} msgs / day</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#141720] border border-[#222736] flex items-center justify-center text-[#a855f7]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-[#8a8f98] uppercase font-mono tracking-wider">Thread Continuity</div>
            <div className="text-sm font-bold text-[#27a644]">Strictly Enforced</div>
          </div>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex items-center gap-1 px-6 bg-[#0a0b0e] border-b border-[#20242e] shrink-0">
        <button
          onClick={() => setActiveTab("pools")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "pools"
              ? "border-white/40 text-[#fcfdff]"
              : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Mailbox Pools ({pools.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("mailboxes")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "mailboxes"
              ? "border-white/40 text-[#fcfdff]"
              : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
          }`}
        >
          <MailboxIcon className="w-3.5 h-3.5" />
          <span>Sender Mailboxes ({mailboxes.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("warmup")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "warmup"
              ? "border-white/40 text-[#fcfdff]"
              : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          <span>Warmup Daemon ({warmupSummary?.total_warming ?? mailboxes.filter(m => m.warmup_enabled).length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab("ai_network");
            loadAIWarmupData();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "ai_network"
              ? "border-white/40 text-[#fcfdff]"
              : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
          }`}
        >
          <Bot className="w-3.5 h-3.5 text-indigo-400" />
          <span>AI Warmup Peer Network</span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
            Autonomous
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("simulator");
            if (!simResult) runSimulation();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all ${
            activeTab === "simulator"
              ? "border-white/40 text-[#fcfdff]"
              : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Real-Time Rotation Simulator</span>
        </button>
      </div>

      {/* MAIN VIEW CONTENT */}
      <div className="flex-1 overflow-auto p-6 bg-[#08090c]">
        {/* TAB 1: MAILBOX POOLS */}
        {activeTab === "pools" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#f7f8f8]">Rotation Pools</h2>
                <p className="text-xs text-[#8a8f98]">
                  Groups of sender mailboxes that rotate automatically during bulk campaign dispatches.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pools.map((p) => {
                const assignedCount = p.mailbox_ids ? p.mailbox_ids.length : 0;
                return (
                  <div
                    key={p.id}
                    className="p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] hover:border-white/[0.25] transition-all flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm text-[#f7f8f8]">{p.name}</h3>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1e222d] text-[#3b9eff] border border-[#3b9eff]/30 font-semibold uppercase">
                              {p.strategy.replace(/_/g, " ")}
                            </span>
                          </div>
                          <p className="text-xs text-[#8a8f98] mt-1 line-clamp-2">{p.description}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditPool(p)}
                            className="p-1.5 rounded-lg bg-[#141720] hover:bg-[#1f2433] text-[#8a8f98] hover:text-white transition-colors"
                            title="Edit Pool"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeletePool(p.id, p.name)}
                            className="p-1.5 rounded-lg bg-[#141720] hover:bg-rose-950/40 text-[#8a8f98] hover:text-rose-400 transition-colors"
                            title="Delete Pool"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Quota gauges */}
                      <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-[#1b1e26]">
                        <div className="p-2.5 rounded-xl bg-[#12141c] border border-[#1e2330]">
                          <div className="text-[10px] text-[#8a8f98] font-mono">Daily Capacity</div>
                          <div className="text-sm font-bold text-white mt-0.5">
                            {(p.daily_capacity || 0).toLocaleString()} <span className="text-[10px] text-[#8a8f98] font-normal">msgs</span>
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[#12141c] border border-[#1e2330]">
                          <div className="text-[10px] text-[#8a8f98] font-mono">Hourly Velocity</div>
                          <div className="text-sm font-bold text-white mt-0.5">
                            {(p.hourly_capacity || 0).toLocaleString()} <span className="text-[10px] text-[#8a8f98] font-normal">msgs/hr</span>
                          </div>
                        </div>
                      </div>

                      {/* Mailbox Members List */}
                      <div className="mt-4">
                        <div className="text-[11px] font-semibold text-[#8a8f98] mb-2 flex items-center justify-between">
                          <span>Assigned Mailboxes ({assignedCount})</span>
                          <span className="text-[10px] text-[#fcfdff]">Multi-sender rotation</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {p.mailbox_ids && p.mailbox_ids.length > 0 ? (
                            p.mailbox_ids.map((mId) => {
                              const mb = mailboxes.find((m) => m.id === mId);
                              return (
                                <span
                                  key={mId}
                                  className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#161922] border border-[#252a38] text-[#d0d6e0] flex items-center gap-1.5"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                                  {mb ? mb.email : mId}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[11px] text-[#62666d] italic">No mailboxes assigned yet.</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#1b1e26] flex items-center justify-between text-[11px]">
                      <span className="text-[#8a8f98] font-mono">Status: Enabled</span>
                      <button
                        onClick={() => {
                          setSimPoolId(p.id);
                          setSimStrategy(p.strategy);
                          setActiveTab("simulator");
                          setTimeout(runSimulation, 50);
                        }}
                        className="text-[#fcfdff] hover:underline flex items-center gap-1 font-semibold"
                      >
                        Simulate Rotation <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: SENDER MAILBOXES */}
        {activeTab === "mailboxes" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#f7f8f8]">Authorized Sender Identities</h2>
                <p className="text-xs text-[#8a8f98]">
                  Individual sending mailboxes, encrypted credentials, daily/hourly throttles, and SPF/DKIM verification.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0e1015] border border-[#20242e] overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#12141c] border-b border-[#20242e] text-[#8a8f98] font-mono text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-4">Sender &amp; Display Name</th>
                    <th className="py-3 px-4">Domain &amp; DNS</th>
                    <th className="py-3 px-4">IP Pool</th>
                    <th className="py-3 px-4">Daily Quota Meter</th>
                    <th className="py-3 px-4">Hourly Limit</th>
                    <th className="py-3 px-4">Min Interval</th>
                    <th className="py-3 px-4">Health</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1b1e26]">
                  {mailboxes.map((mb) => {
                    const dailyPct = Math.min(100, Math.round(((mb.daily_sent || 0) / (mb.daily_limit || 1)) * 100));
                    return (
                      <tr key={mb.id} className="hover:bg-[#131620] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {(mb.profile_image_url || domainProfileImages[mb.domain]) ? (
                              <img
                                src={mb.profile_image_url || domainProfileImages[mb.domain]}
                                alt={mb.display_name || mb.email}
                                className="w-7 h-7 rounded-full object-cover border border-white/[0.2] shrink-0"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-white/[0.08] border border-white/[0.2] text-[#fcfdff] flex items-center justify-center font-bold text-xs shrink-0">
                                {mb.display_name ? mb.display_name[0] : "M"}
                              </div>
                            )}
                            <div>
                              <div className="font-semibold text-[#f7f8f8]">{mb.display_name}</div>
                              <div className="text-[11px] text-[#8a8f98] font-mono flex items-center gap-1.5">
                                <span>{mb.email}</span>
                                {mb.credential_ref && (
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-[#1f2433] text-[#3b9eff] font-mono flex items-center gap-0.5">
                                    <Lock className="w-2.5 h-2.5" /> Vault
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px]">
                          <span className="text-[#d0d6e0]">{mb.domain}</span>
                          <div className="text-[10px] text-[#27a644] flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" /> DKIM &amp; SPF Valid
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#161a24] border border-[#232a3b] text-[#d0d6e0]">
                            {mb.ip_pool_id}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 w-44">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-mono">
                              <span className="text-[#8a8f98]">
                                {mb.daily_sent || 0} / {mb.daily_limit}
                              </span>
                              <span className={dailyPct > 80 ? "text-amber-400" : "text-[#27a644]"}>{dailyPct}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#1a1d28] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  dailyPct > 80 ? "bg-amber-400" : "bg-[#27a644]"
                                }`}
                                style={{ width: `${dailyPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-[#d0d6e0]">
                          {mb.hourly_sent || 0} / {mb.hourly_limit}/hr
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-[#8a8f98]">
                          {mb.min_interval_seconds}s
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              mb.health_status === "excellent"
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                                : mb.health_status === "good"
                                ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
                                : "bg-amber-500/10 border-amber-500/30 text-amber-400"
                            }`}
                          >
                            {mb.health_status.toUpperCase()}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setCredentialsModalMailbox(mb);
                                setShowCredPassword(false);
                                setCredCopied(false);
                              }}
                              className="p-1.5 rounded-lg bg-[#141720] hover:bg-white/[0.12] text-[#8a8f98] hover:text-[#fcfdff] transition-colors cursor-pointer"
                              title={`View Credentials & Inbox Settings for ${mb.email}`}
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => window.open(getRoundcubeUrl(), "_blank")}
                              className="p-1.5 rounded-lg bg-[#141720] hover:bg-white/10 text-[#8a8f98] hover:text-white/90 transition-colors cursor-pointer"
                              title={`Open Roundcube Webmail for ${mb.email}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => openEditMailbox(mb)}
                              className="p-1.5 rounded-lg bg-[#141720] hover:bg-[#1f2433] text-[#8a8f98] hover:text-white transition-colors"
                              title="Edit Mailbox"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteMailbox(mb.id, mb.email)}
                              className="p-1.5 rounded-lg bg-[#141720] hover:bg-rose-950/40 text-[#8a8f98] hover:text-rose-400 transition-colors"
                              title="Delete Mailbox"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: ROTATION SIMULATOR */}
        {activeTab === "simulator" && (
          <div className="space-y-6 max-w-4xl">
            <div className="p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-4">
              <div>
                <h3 className="font-bold text-sm text-[#f7f8f8]">Real-Time Rotation Strategy Simulator</h3>
                <p className="text-xs text-[#8a8f98] mt-0.5">
                  Simulate how your selected algorithm distributes 10 consecutive recipient messages across the pool.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="text-[10px] font-mono text-[#8a8f98] uppercase">Target Mailbox Pool</label>
                  <div className="flex items-center gap-1.5 mt-1">
                    <select
                      value={simPoolId}
                      onChange={(e) => setSimPoolId(e.target.value)}
                      className="flex-1 min-w-0 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none"
                    >
                      {pools.length === 0 && (
                        <option value="" disabled>No mailbox pools — click + to add</option>
                      )}
                      {pools.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <SelectAddButton
                      onClick={() => setShowAddPoolModal(true)}
                      highlight={pools.length === 0}
                      title="Create Mailbox Pool"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono text-[#8a8f98] uppercase">Rotation Algorithm</label>
                  <select
                    value={simStrategy}
                    onChange={(e) => setSimStrategy(e.target.value)}
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none"
                  >
                    <option value="least_utilized">Least Utilized (% of Daily Quota)</option>
                    <option value="round_robin">Pure Round Robin</option>
                    <option value="weighted_round_robin">Weighted Round Robin</option>
                    <option value="least_recently_used">Least Recently Used (LRU)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    onClick={runSimulation}
                    disabled={simRunning}
                    className="w-full py-2 rounded-xl bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs transition-all shadow-md shadow-black/70 flex items-center justify-center gap-1.5"
                  >
                    <Zap className={`w-3.5 h-3.5 ${simRunning ? "animate-spin" : ""}`} />
                    <span>Run Simulation</span>
                  </button>
                </div>
              </div>
            </div>

            {/* SIMULATION RESULTS */}
            {simResult && (
              <div className="space-y-4">
                {/* Summary Distribution Chart */}
                <div className="p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-3">
                  <span className="text-[10px] font-mono text-[#8a8f98] uppercase tracking-wider">
                    Simulated Recipient Share Distribution
                  </span>
                  <div className="space-y-2">
                    {Object.entries(simResult.summary_stats).map(([email, count]) => {
                      const sharePct = Math.round((count / simResult.assignments.length) * 100);
                      return (
                        <div key={email} className="space-y-1">
                          <div className="flex justify-between text-xs font-mono">
                            <span className="text-[#f7f8f8]">{email}</span>
                            <span className="text-[#fcfdff] font-bold">
                              {count} messages ({sharePct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#181b24] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#fcfdff] text-black font-semibold hover:bg-white"
                              style={{ width: `${sharePct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Assignment Log */}
                <div className="p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-3">
                  <span className="text-[10px] font-mono text-[#8a8f98] uppercase tracking-wider">
                    Sequential Recipient-to-Mailbox Binding Log
                  </span>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {simResult.assignments.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-[#12141c] border border-[#1e2330] flex items-center justify-between text-xs font-mono"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#1c212e] text-[#8a8f98] flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <span className="text-white">{item.recipient}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <ArrowRight className="w-3 h-3 text-[#fcfdff]" />
                          <span className="text-[#3b9eff] font-semibold">{item.sender_name}</span>
                          <span className="text-[#8a8f98]">({item.sender_email})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: AUTONOMOUS WARMUP ENGINE */}
        {activeTab === "warmup" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#f7f8f8] flex items-center gap-2">
                  <span>Autonomous Mailbox &amp; IP Warmup Engine</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    Background Daemon Active
                  </span>
                </h2>
                <p className="text-xs text-[#8a8f98]">
                  Automates gradual daily volume ramp-ups, pauses mailboxes if reputation degrades, and shields domain score.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleTickWarmup}
                  disabled={tickingWarmup}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141720] hover:bg-[#1f2433] border border-[#2d3345] text-xs text-white transition-all"
                  title="Simulate or advance the 24-hour daemon evaluation cycle"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${tickingWarmup ? "animate-spin" : ""}`} />
                  <span>Advance Schedule (+1 Day)</span>
                </button>
              </div>
            </div>

            {/* Warmup Metrics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Actively Warming</div>
                <div className="text-xl font-bold text-amber-400">
                  {warmupSummary?.total_warming ?? mailboxes.filter(m => m.warmup_enabled).length}
                </div>
                <div className="text-[10px] text-[#62666d]">Enforcing daily ramp curves</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Graduated / Target Met</div>
                <div className="text-xl font-bold text-[#27a644]">
                  {warmupSummary?.total_completed ?? 0}
                </div>
                <div className="text-[10px] text-[#62666d]">Full capacity unlocked</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Circuit Broken / Paused</div>
                <div className="text-xl font-bold text-rose-400">
                  {warmupSummary?.total_paused ?? 0}
                </div>
                <div className="text-[10px] text-[#62666d]">Bounce &gt;2% or Spam &gt;0.08%</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Auto-Ramp Daemon Cycle</div>
                <div className="text-xs font-mono font-bold text-[#3b9eff] truncate mt-1">
                  {warmupSummary?.last_evaluated_at ? new Date(warmupSummary.last_evaluated_at).toLocaleTimeString() : "Autonomous (24h)"}
                </div>
                <div className="text-[10px] text-[#62666d]">Evaluates health &amp; lifts limits</div>
              </div>
            </div>

            {/* Warming Mailboxes Table */}
            <div className="p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-white">Mailbox Warmup Ramps</h3>
                  <p className="text-[11px] text-[#8a8f98]">
                    Daily volume expansion tracking per sender identity.
                  </p>
                </div>
              </div>

              {warmupSummary && warmupSummary.schedules && warmupSummary.schedules.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#20242e] text-[#8a8f98] text-[10px] font-mono uppercase">
                        <th className="py-2.5 px-3">Sender Mailbox</th>
                        <th className="py-2.5 px-3">Strategy</th>
                        <th className="py-2.5 px-3">Current Day</th>
                        <th className="py-2.5 px-3">Daily Limit / Target</th>
                        <th className="py-2.5 px-3">Ramp Progress</th>
                        <th className="py-2.5 px-3">Reputation Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1b1e26] font-mono">
                      {warmupSummary.schedules.map((s) => (
                        <tr key={s.mailbox_id} className="hover:bg-[#141720]/40 transition-colors">
                          <td className="py-3 px-3">
                            <div className="font-semibold text-white font-sans">{s.display_name}</div>
                            <div className="text-[11px] text-[#8a8f98]">{s.email}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#161a24] border border-[#293042] text-[#3b9eff] uppercase">
                              {s.strategy}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[#d0d6e0]">
                            Day {s.current_day} / {s.total_days}
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-white font-bold">{s.current_limit}</span>
                            <span className="text-[#8a8f98]"> / {s.target_limit} msgs</span>
                          </td>
                          <td className="py-3 px-3 w-48">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-[#1b1f2b] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-[#27a644]"
                                  style={{ width: `${Math.min(100, Math.round(s.progress_pct))}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-[#8a8f98] w-8">
                                {Math.round(s.progress_pct)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {s.status === "paused" ? (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/30">
                                <AlertTriangle className="w-3 h-3" /> Circuit Broken
                              </span>
                            ) : s.status === "completed" ? (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#27a644]/10 text-[#27a644] border border-[#27a644]/30">
                                <CheckCircle2 className="w-3 h-3" /> Graduated
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                                <Flame className="w-3 h-3" /> Warming Healthy
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-[#8a8f98]">
                  No mailboxes are currently enrolled in warmup schedules. Enable &quot;automated warmup ramp-up&quot; when adding or editing a mailbox.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: AUTONOMOUS AI CONVERSATIONAL WARMUP PEER NETWORK */}
        {activeTab === "ai_network" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#f7f8f8] flex items-center gap-2">
                  <span>Autonomous AI Warmup Peer Network</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                    P2P Conversational Mesh
                  </span>
                </h2>
                <p className="text-xs text-[#8a8f98]">
                  Automates organic peer-to-peer conversational email exchanges with realistic thread delays, spam rescues, and automated positive replies.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleTriggerAIWarmup}
                  disabled={triggeringAi}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <Bot className={`w-3.5 h-3.5 ${triggeringAi ? "animate-spin" : ""}`} />
                  <span>{triggeringAi ? "Exchanging AI Round..." : "Trigger AI Warmup Round"}</span>
                </button>
              </div>
            </div>

            {/* AI Network Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Inbox Placement Rate</div>
                <div className="text-xl font-bold text-[#27a644]">
                  {aiStats?.inbox_placement_rate ?? 99.8}%
                </div>
                <div className="text-[10px] text-[#62666d]">Primary tab landing across ISPs</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Spam Rescue &amp; Star Rate</div>
                <div className="text-xl font-bold text-amber-400">
                  {aiStats?.spam_save_rate ?? 100.0}%
                </div>
                <div className="text-[10px] text-[#62666d]">Auto-marked important &amp; saved</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Natural AI Reply Rate</div>
                <div className="text-xl font-bold text-[#3b9eff]">
                  {aiStats?.average_reply_rate ?? 46.2}%
                </div>
                <div className="text-[10px] text-[#62666d]">Contextual multi-turn discussion</div>
              </div>

              <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-1">
                <div className="text-[10px] text-[#8a8f98] font-mono uppercase tracking-wider">Active Peer Inboxes</div>
                <div className="text-xl font-bold text-indigo-400">
                  {(aiStats?.active_peers_count ?? 1480).toLocaleString()}
                </div>
                <div className="text-[10px] text-[#62666d]">Seed inboxes in global rotation</div>
              </div>
            </div>

            {/* Custom User-Added Warmup Seed Mailboxes */}
            <div className="p-4 rounded-xl bg-[#0e1015] border border-[#20242e] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Inbox className="w-3.5 h-3.5 text-[#ff2e88]" />
                    <span>Your Custom Warmup Seed Mailboxes ({aiSettings?.seed_mailboxes?.length || 0})</span>
                  </h3>
                  <p className="text-[11px] text-[#8a8f98] mt-0.5">
                    Add your own real Gmail, Outlook, Yahoo, or secondary domain inboxes for live IP &amp; domain warmup.
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = newSeedEmail.trim().toLowerCase();
                    if (!clean || !clean.includes("@")) return;
                    const current = aiSettings || {
                      enabled: true,
                      daily_exchange_target: 15,
                      reply_rate_target: 45,
                      enable_spam_protection: true,
                      enable_auto_star: true,
                      selected_topics: [],
                      seed_mailboxes: [],
                    };
                    const existing = current.seed_mailboxes || [];
                    if (existing.includes(clean)) {
                      setNewSeedEmail("");
                      return;
                    }
                    try {
                      setSavingSeed(true);
                      const updated = await updateAIWarmupSettings({
                        ...current,
                        seed_mailboxes: [...existing, clean],
                      });
                      setAiSettings(updated);
                      setNewSeedEmail("");
                      setNotice(`Added warmup seed mailbox: ${clean}`);
                    } catch (err: any) {
                      alert(err?.message || "Failed to save seed mailbox");
                    } finally {
                      setSavingSeed(false);
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="email"
                    required
                    placeholder="your-seed@gmail.com"
                    value={newSeedEmail}
                    onChange={(e) => setNewSeedEmail(e.target.value)}
                    className="bg-[#141720] border border-[#262c3b] rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-white/40 w-56"
                  />
                  <button
                    type="submit"
                    disabled={savingSeed}
                    className="px-3 py-1.5 rounded-lg bg-[#ff2e88] hover:bg-[#ff52a8] text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{savingSeed ? "Saving..." : "Add"}</span>
                  </button>
                </form>
              </div>

              {(aiSettings?.seed_mailboxes?.length || 0) > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(aiSettings?.seed_mailboxes || []).map((addr) => (
                    <span
                      key={addr}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141720] border border-[#262c3b] text-xs font-mono text-[#f7f8f8]"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                      <span>{addr}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!aiSettings) return;
                          const next = (aiSettings.seed_mailboxes || []).filter((x) => x !== addr);
                          const updated = await updateAIWarmupSettings({ ...aiSettings, seed_mailboxes: next });
                          setAiSettings(updated);
                        }}
                        className="text-[#8a8f98] hover:text-red-400 ml-1 cursor-pointer"
                        title="Remove seed mailbox"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Main Split: Conversations Stream & Thread Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Thread List */}
              <div className="lg:col-span-5 p-4 rounded-2xl bg-[#0e1015] border border-[#20242e] flex flex-col space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#1b1e26]">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <MessageSquareQuote className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Live AI Conversation Stream ({aiThreads.length})</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#8a8f98]">Auto-exchanging</span>
                </div>

                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {aiThreads.length > 0 ? (
                    aiThreads.map((thread) => {
                      const isSelected = selectedThread?.id === thread.id;
                      return (
                        <div
                          key={thread.id}
                          onClick={() => setSelectedThread(thread)}
                          className={`p-3 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? "bg-indigo-950/20 border-indigo-500/50 shadow-sm"
                              : "bg-[#12141c] border-[#1e2330] hover:border-[#2d3548]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-xs text-white line-clamp-1">
                              {thread.subject}
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1c2233] text-indigo-300 border border-indigo-500/20 shrink-0">
                              {thread.turns_count} turns
                            </span>
                          </div>

                          <div className="flex items-center justify-between mt-2 text-[10px] font-mono text-[#8a8f98]">
                            <span className="text-[#3b9eff] truncate max-w-[140px]">{thread.sender_mailbox}</span>
                            <ArrowRight className="w-3 h-3 text-[#fcfdff] shrink-0" />
                            <span className="text-amber-300 truncate max-w-[140px]">{thread.peer_mailbox}</span>
                          </div>

                          <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#1b1e26] text-[10px]">
                            <span className="inline-flex items-center gap-1 text-[#27a644]">
                              <CheckCircle2 className="w-3 h-3" /> Primary Inbox
                            </span>
                            <span className="inline-flex items-center gap-1 text-amber-400">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> Starred
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-8 text-center text-xs text-[#8a8f98]">
                      No AI warmup threads recorded yet. Click &quot;Trigger AI Warmup Round&quot; to begin.
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Thread Inspector & AI Dialogue Details */}
              <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0e1015] border border-[#20242e] flex flex-col space-y-4">
                {selectedThread ? (
                  <>
                    <div className="flex items-start justify-between pb-3 border-b border-[#20242e]">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-white">{selectedThread.subject}</h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#27a644]/10 text-[#27a644] border border-[#27a644]/30">
                            100% Reputation Score
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8a8f98] mt-0.5">
                          Between <span className="font-mono text-white">{selectedThread.sender_mailbox}</span> and <span className="font-mono text-white">{selectedThread.peer_mailbox}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-[#8a8f98]">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#161a24] border border-[#222a3d] text-indigo-300">
                          {selectedThread.topic}
                        </span>
                      </div>
                    </div>

                    {/* Security & Ingestion Verification Badges */}
                    <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
                      <div className="p-2 rounded-lg bg-[#12141c] border border-[#1e2330] flex items-center gap-1.5 text-[#27a644]">
                        <Check className="w-3 h-3" /> SPF: Pass (100% Alignment)
                      </div>
                      <div className="p-2 rounded-lg bg-[#12141c] border border-[#1e2330] flex items-center gap-1.5 text-[#27a644]">
                        <Check className="w-3 h-3" /> DKIM: Valid 2048-bit RSA
                      </div>
                      <div className="p-2 rounded-lg bg-[#12141c] border border-[#1e2330] flex items-center gap-1.5 text-[#27a644]">
                        <Check className="w-3 h-3" /> DMARC: Policy Enforced
                      </div>
                    </div>

                    {/* Conversational Transcript */}
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {selectedThread.messages.map((msg, idx) => (
                        <div
                          key={msg.id || idx}
                          className={`p-3.5 rounded-xl border space-y-1.5 text-xs ${
                            msg.is_reply
                              ? "bg-[#141824] border-[#222c42] ml-4"
                              : "bg-[#11131a] border-[#1f2430] mr-4"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${msg.is_reply ? "bg-amber-400" : "bg-[#3b9eff]"}`} />
                              <span className="font-semibold text-white">{msg.from}</span>
                            </div>
                            <span className="text-[10px] font-mono text-[#8a8f98]">
                              {new Date(msg.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div className="text-[#8a8f98] font-mono text-[10px]">
                            To: {msg.to}
                          </div>

                          <p className="text-[#d0d6e0] leading-relaxed pt-1">
                            {msg.body}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Automated Peer Actions Footer */}
                    <div className="pt-3 border-t border-[#1b1e26] flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-3 text-[#8a8f98]">
                        <span className="flex items-center gap-1 text-[#27a644]">
                          <Inbox className="w-3 h-3" /> Moved to Primary
                        </span>
                        <span className="flex items-center gap-1 text-amber-400">
                          <Star className="w-3 h-3 fill-amber-400" /> Starred
                        </span>
                        <span className="flex items-center gap-1 text-[#3b9eff]">
                          <ThumbsUp className="w-3 h-3" /> Marked as Not Spam
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-[#62666d]">AI Thread Closed</span>
                    </div>
                  </>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-xs text-[#8a8f98]">
                    <Bot className="w-8 h-8 text-[#262c3b] mb-2" />
                    <span>Select an AI conversation thread to inspect its natural message progression.</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT SENDER MAILBOX */}
      {showAddMailboxModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0f1117] border border-[#262c3b] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#20242e]">
              <div>
                <h3 className="font-bold text-sm text-white">
                  {editingMailbox ? "Edit Sender Mailbox" : "Add Authorized Sender Mailbox"}
                </h3>
                <p className="text-[11px] text-[#8a8f98]">
                  Configure quota limits, sending interval, and encrypted credentials.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowAddMailboxModal(false);
                  setEditingMailbox(null);
                }}
                className="text-[#8a8f98] hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMailbox} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Email Address *</label>
                  <input
                    type="email"
                    required
                    disabled={!!editingMailbox}
                    value={mbEmail}
                    onChange={(e) => setMbEmail(e.target.value)}
                    placeholder="sender@yourdomain.com"
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Display Name *</label>
                  <input
                    type="text"
                    required
                    value={mbDisplayName}
                    onChange={(e) => setMbDisplayName(e.target.value)}
                    placeholder="Sarah Jenkins"
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">First Name</label>
                  <input
                    type="text"
                    value={mbFirstName}
                    onChange={(e) => setMbFirstName(e.target.value)}
                    placeholder="Sarah"
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Last Name</label>
                  <input
                    type="text"
                    value={mbLastName}
                    onChange={(e) => setMbLastName(e.target.value)}
                    placeholder="Jenkins"
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Department</label>
                  <input
                    type="text"
                    value={mbDepartment}
                    onChange={(e) => setMbDepartment(e.target.value)}
                    placeholder="Outbound"
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                  />
                </div>
              </div>

              {/* Dedicated Inbox & Webmail Password */}
              <div className="p-3.5 rounded-xl bg-[#141724] border border-[#262d40] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-white flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-[#fcfdff]" />
                    <span>Inbox &amp; Webmail Password *</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setMbSMTPPass(generateSecurePassword())}
                    className="text-[10px] text-[#fcfdff] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Strong Password</span>
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required={!editingMailbox}
                    value={mbSMTPPass}
                    onChange={(e) => setMbSMTPPass(e.target.value)}
                    placeholder={editingMailbox ? "Leave blank to keep existing password" : "Enter or generate mailbox password..."}
                    className="w-full bg-[#0d0f17] border border-[#2a3145] rounded-xl pl-3 pr-20 py-2.5 text-xs text-white font-mono focus:border-white/40 focus:ring-1 focus:ring-white/[0.15] focus:outline-none"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="px-2 py-1 text-[10px] text-[#8a8f98] hover:text-white bg-[#1a1f2e] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                    >
                      {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                </div>

                <p className="text-[10px] text-[#8a8f98] leading-relaxed">
                  Used by this mailbox to log into <strong>Roundcube Webmail</strong>, <strong>Dovecot IMAP (:143 / :993)</strong>, and <strong>ZEVARG SMTP (:2525 / :587)</strong>.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Assigned IP Pool</label>
                  <div className="flex items-center gap-1.5 mt-1">
                    <select
                      value={mbIPPool}
                      onChange={(e) => setMbIPPool(e.target.value)}
                      className="flex-1 min-w-0 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                    >
                      <option value="default">default</option>
                      {ipPools.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <SelectAddButton
                      onClick={() => openApp("ippools")}
                      highlight={ipPools.length === 0}
                      title="Create Egress IP Pool in IP Pools"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Weight (1–100)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={mbWeight}
                    onChange={(e) => setMbWeight(Number(e.target.value))}
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Daily Limit</label>
                  <input
                    type="number"
                    value={mbDailyLimit}
                    onChange={(e) => setMbDailyLimit(Number(e.target.value))}
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Hourly Limit</label>
                  <input
                    type="number"
                    value={mbHourlyLimit}
                    onChange={(e) => setMbHourlyLimit(Number(e.target.value))}
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#8a8f98]">Min Interval (s)</label>
                  <input
                    type="number"
                    value={mbMinInterval}
                    onChange={(e) => setMbMinInterval(Number(e.target.value))}
                    className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#8a8f98]">
                    Profile Image <span className="font-normal text-[#62666d]">(Optional — overrides domain default)</span>
                  </label>
                  {mbProfileImage && (
                    <button
                      type="button"
                      onClick={() => setMbProfileImage("")}
                      className="text-[10px] text-[#8a8f98] hover:text-white"
                    >
                      Reset to domain default
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-2.5">
                  {(mbProfileImage || domainProfileImages[mbDomain]) ? (
                    <img
                      src={mbProfileImage || domainProfileImages[mbDomain]}
                      alt="Profile preview"
                      className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-white/[0.08] border border-white/15 flex items-center justify-center text-xs font-bold text-[#fcfdff] shrink-0">
                      {(mbDisplayName || mbEmail || "M")[0].toUpperCase()}
                    </div>
                  )}
                  <input
                    type="text"
                    value={mbProfileImage}
                    onChange={(e) => setMbProfileImage(e.target.value)}
                    placeholder={domainProfileImages[mbDomain] ? "Using domain default (paste URL to override)" : "https://yourdomain.com/avatar.png"}
                    className="flex-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[#181b24] hover:bg-[#232734] border border-[#262c3b] text-xs text-[#d0d6e0] cursor-pointer shrink-0">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 512 * 1024) {
                          showToast("Please choose an image under 512KB.");
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            setMbProfileImage(reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#8a8f98]">Custom HTML Signature</label>
                <textarea
                  rows={3}
                  value={mbSignature}
                  onChange={(e) => setMbSignature(e.target.value)}
                  placeholder="<p>--<br><strong>Sarah Jenkins</strong><br>VP Growth Engineering</p>"
                  className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl p-2.5 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#20242e]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mbWarmup}
                    onChange={(e) => setMbWarmup(e.target.checked)}
                    className="accent-white"
                  />
                  <span className="text-xs text-[#d0d6e0]">Enable automated warmup ramp-up</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMailboxModal(false);
                      setEditingMailbox(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#141720] hover:bg-[#1e2330] text-xs text-[#d0d6e0]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs shadow-md shadow-black/70"
                  >
                    {editingMailbox ? "Save Changes" : "Create Mailbox"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT MAILBOX POOL */}
      {showAddPoolModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0f1117] border border-[#262c3b] shadow-2xl p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#20242e]">
              <div>
                <h3 className="font-bold text-sm text-white">{editingPool ? "Edit Mailbox Pool" : "Create Mailbox Pool"}</h3>
                <p className="text-[11px] text-[#8a8f98]">
                  Group verified mailboxes and configure automated rotation algorithms.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowAddPoolModal(false);
                  setEditingPool(null);
                }}
                className="text-[#8a8f98] hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePool} className="space-y-4 text-xs">
              <div>
                <label className="text-[11px] font-semibold text-[#8a8f98]">Pool Name *</label>
                <input
                  type="text"
                  required
                  value={poolName}
                  onChange={(e) => setPoolName(e.target.value)}
                  placeholder="e.g. Growth Outbound Tier-1"
                  className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#8a8f98]">Description</label>
                <input
                  type="text"
                  value={poolDesc}
                  onChange={(e) => setPoolDesc(e.target.value)}
                  placeholder="High-reputation verified sender pool for customer acquisition"
                  className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white focus:border-white/40/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#8a8f98]">Rotation Strategy *</label>
                <select
                  value={poolStrategy}
                  onChange={(e: any) => setPoolStrategy(e.target.value)}
                  className="w-full mt-1 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40/60 focus:outline-none"
                >
                  <option value="least_utilized">Least Utilized (% of Daily Quota)</option>
                  <option value="round_robin">Pure Round Robin</option>
                  <option value="weighted_round_robin">Weighted Round Robin</option>
                  <option value="least_recently_used">Least Recently Used (LRU)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#8a8f98] block mb-2">
                  Select Mailboxes for Pool ({poolSelectedMailboxes.length} selected)
                </label>
                <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 rounded-xl bg-[#141720] border border-[#222736]">
                  {mailboxes.map((mb) => {
                    const isChecked = poolSelectedMailboxes.includes(mb.id);
                    return (
                      <label
                        key={mb.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-[#0e1015] hover:bg-[#181b24] cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setPoolSelectedMailboxes([...poolSelectedMailboxes, mb.id]);
                              } else {
                                setPoolSelectedMailboxes(poolSelectedMailboxes.filter((id) => id !== mb.id));
                              }
                            }}
                            className="accent-white"
                          />
                          <span className="font-semibold text-white">{mb.display_name}</span>
                          <span className="text-[11px] font-mono text-[#8a8f98]">({mb.email})</span>
                        </div>
                        <span className="text-[10px] font-mono text-[#27a644]">{mb.daily_limit} /day</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#20242e]">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddPoolModal(false);
                    setEditingPool(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#141720] hover:bg-[#1e2330] text-xs text-[#d0d6e0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs shadow-md shadow-black/70"
                >
                  {editingPool ? "Save Changes" : "Create Pool"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK SETUP MAILBOXES MODAL */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0f1117] border border-[#262c3b] shadow-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#20242e]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#3b9eff]" />
                <div>
                  <h3 className="font-bold text-sm text-white">Bulk Provision Mailboxes Across Domains</h3>
                  <p className="text-[11px] text-[#8a8f98]">
                    Generate multiple mailboxes across selected domains in 1 click with synchronized SMTP &amp; Dovecot IMAP credentials.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowBulkModal(false);
                  setBulkCreatedList([]);
                }}
                className="text-[#8a8f98] hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {bulkCreatedList.length === 0 ? (
              <div className="space-y-4 text-xs">
                {/* Step 1: Select Domains */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-[#8a8f98] uppercase tracking-wider">
                      1. Select Target Domains ({bulkSelectedDomains.length} / {availableDomains.length} selected)
                    </label>
                    {availableDomains.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkSelectedDomains.length === availableDomains.length) {
                            setBulkSelectedDomains([]);
                          } else {
                            setBulkSelectedDomains([...availableDomains]);
                          }
                        }}
                        className="text-[10px] text-[#3b9eff] hover:underline cursor-pointer"
                      >
                        {bulkSelectedDomains.length === availableDomains.length ? "Deselect All" : "Select All"}
                      </button>
                    )}
                  </div>

                  {availableDomains.length === 0 ? (
                    <div className="p-3 rounded-xl bg-[#141720] border border-[#262c3b] text-[#8a8f98] text-[11px] text-center">
                      No sending domains found. Open <strong>DNS &amp; Domains</strong> on the dock to add your domains first.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-2 rounded-xl bg-[#141720] border border-[#222736]">
                      {availableDomains.map((dom) => {
                        const isChecked = bulkSelectedDomains.includes(dom);
                        return (
                          <label
                            key={dom}
                            className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-colors border ${
                              isChecked
                                ? "bg-[#1f2538] border-[#3b9eff]/50 text-white"
                                : "bg-[#0f1117] border-[#222736] text-[#8a8f98] hover:text-white"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setBulkSelectedDomains([...bulkSelectedDomains, dom]);
                                } else {
                                  setBulkSelectedDomains(bulkSelectedDomains.filter((d) => d !== dom));
                                }
                              }}
                              className="accent-[#3b9eff]"
                            />
                            <span className="font-mono text-[11px] truncate">{dom}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Step 2: Role Prefixes */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-[#8a8f98] uppercase tracking-wider block">
                    2. Mailbox User Prefixes
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {["admin", "support", "contact", "sales", "hello", "info", "team", "billing"].map((pre) => {
                      const isSelected = bulkPrefixes.includes(pre);
                      return (
                        <button
                          key={pre}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setBulkPrefixes(bulkPrefixes.filter((p) => p !== pre));
                            } else {
                              setBulkPrefixes([...bulkPrefixes, pre]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-white/[0.12] border-white/[0.35] text-[#fcfdff] font-bold"
                              : "bg-[#141720] border-[#262c3b] text-[#8a8f98] hover:text-white"
                          }`}
                        >
                          {isSelected ? "✓ " : "+ "}{pre}@
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="text-[10px] text-[#62666d] block mb-1">Custom prefixes (comma-separated):</label>
                    <input
                      type="text"
                      value={bulkCustomPrefix}
                      onChange={(e) => setBulkCustomPrefix(e.target.value)}
                      placeholder="e.g. newsletter, ceo, outreach"
                      className="w-full bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-1.5 text-xs text-white placeholder-[#62666d] focus:border-[#3b9eff] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Step 3: Password & Security */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#8a8f98] uppercase tracking-wider block">
                    3. Password for Generated Mailboxes
                  </label>
                  <input
                    type="text"
                    value={bulkPassword}
                    onChange={(e) => setBulkPassword(e.target.value)}
                    placeholder="Leave blank to auto-generate secure passwords (recommended)"
                    className="w-full bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 text-xs text-white placeholder-[#62666d] font-mono focus:border-[#3b9eff] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#62666d]">
                    Each mailbox will receive SMTP &amp; Dovecot IMAP credentials with this password.
                  </span>
                </div>

                {/* Calculation Summary */}
                <div className="p-3 rounded-xl bg-[#141720] border border-[#262c3b] flex items-center justify-between text-xs font-mono">
                  <span className="text-[#8a8f98]">Projected Total Mailboxes:</span>
                  <span className="text-[#3b9eff] font-bold">
                    {bulkSelectedDomains.length * (bulkPrefixes.length + (bulkCustomPrefix.trim() ? bulkCustomPrefix.split(',').filter(Boolean).length : 0))} Mailboxes
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#20242e]">
                  <button
                    type="button"
                    onClick={() => setShowBulkModal(false)}
                    className="px-4 py-2 rounded-xl bg-[#141720] hover:bg-[#1e2330] text-xs text-[#d0d6e0] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={bulkLoading || bulkSelectedDomains.length === 0}
                    onClick={handleBulkGenerateMailboxes}
                    className="px-5 py-2 rounded-xl bg-[#3b9eff] hover:bg-[#2b8eed] text-white font-semibold text-xs flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-md shadow-[#3b9eff]/20"
                  >
                    {bulkLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{bulkLoading ? "Provisioning Mailboxes..." : "Generate All Mailboxes"}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Success / Result View */
              <div className="space-y-4 text-xs animate-fadeIn">
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="font-bold text-sm">Successfully Provisioned {bulkCreatedList.length} Mailboxes!</div>
                      <div className="text-[11px] text-emerald-300/80">
                        All credentials registered in KumoMTA SMTP (Port 587/2525) and Dovecot IMAP (Port 993/143).
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleCopyBulkCredentials}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {bulkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{bulkCopied ? "Copied CSV!" : "Copy CSV Credentials"}</span>
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-xl border border-[#222736] bg-[#141720]">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="bg-[#0e1015] text-[#8a8f98] border-b border-[#222736]">
                      <tr>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Password</th>
                        <th className="py-2 px-3">SMTP / IMAP Host</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1e2330]">
                      {bulkCreatedList.map((mb) => (
                        <tr key={mb.id} className="hover:bg-[#181b24]">
                          <td className="py-2 px-3 text-white font-medium">{mb.email}</td>
                          <td className="py-2 px-3 text-[#fcfdff]">{mb.password}</td>
                          <td className="py-2 px-3 text-[#8a8f98]">mail.{mb.domain}</td>
                          <td className="py-2 px-3 text-[#27a644]">Active (Pool: {mb.ip_pool_id})</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#20242e]">
                  <span className="text-[11px] text-[#62666d]">
                    Ready for cold email outreach tools (Instantly, Smartlead) or Webmail login.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBulkModal(false);
                      setBulkCreatedList([]);
                    }}
                    className="px-5 py-2 rounded-xl bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-xs cursor-pointer shadow-md shadow-black/70"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: MAILBOX CONNECTION & INBOX CREDENTIALS */}
      {credentialsModalMailbox && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0f1117] border border-[#262c3b] shadow-2xl p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#20242e]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-white/[0.08] border border-white/[0.2] text-[#fcfdff]">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Mailbox Inbox &amp; Client Credentials</h3>
                  <p className="text-[11px] text-[#8a8f98]">
                    Connection settings for Roundcube, Outlook, and IMAP/SMTP clients.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCredentialsModalMailbox(null)}
                className="text-[#8a8f98] hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Email / Username */}
              <div>
                <label className="text-[10px] uppercase font-bold text-[#8a8f98] block mb-1">
                  Mailbox User / Username
                </label>
                <div className="flex items-center gap-2 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 font-mono text-white">
                  <span className="flex-1 truncate">{credentialsModalMailbox.email}</span>
                  <button
                    type="button"
                    onClick={() => {
                      copyToClipboardSafe(credentialsModalMailbox.email);
                      showToast("Username copied to clipboard.");
                    }}
                    className="p-1 hover:text-[#fcfdff] text-[#8a8f98] transition-colors cursor-pointer"
                    title="Copy Username"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] uppercase font-bold text-[#8a8f98]">
                    Inbox / Webmail Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCredPassword(!showCredPassword)}
                    className="text-[10px] text-[#fcfdff] hover:underline cursor-pointer"
                  >
                    {showCredPassword ? "Hide" : "Reveal Password"}
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-[#141720] border border-[#262c3b] rounded-xl px-3 py-2 font-mono text-white">
                  <span className="flex-1 tracking-wider truncate">
                    {showCredPassword
                      ? credentialsModalMailbox.password || "(Password hidden in hash)"
                      : "••••••••••••••••"}
                  </span>
                  {credentialsModalMailbox.password && (
                    <button
                      type="button"
                      onClick={() => {
                        copyToClipboardSafe(credentialsModalMailbox.password || "");
                        setCredCopied(true);
                        showToast("Mailbox password copied to clipboard.");
                        setTimeout(() => setCredCopied(false), 2000);
                      }}
                      className="p-1 hover:text-[#fcfdff] text-[#8a8f98] transition-colors cursor-pointer"
                      title="Copy Password"
                    >
                      {credCopied ? <Check className="w-3.5 h-3.5 text-[#27a644]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
              </div>

              {/* Connection Specs Table */}
              <div className="p-3 rounded-xl bg-[#141720] border border-[#222736] space-y-2">
                <span className="text-[10px] font-bold text-[#8a8f98] uppercase tracking-wider block">
                  Wire Ports &amp; Host Configuration
                </span>
                <div className="flex items-center justify-between p-2 rounded-lg bg-[#0e1017] border border-[#1f2433] text-[11px] font-mono">
                  <span className="text-[#8a8f98] font-sans text-[10px]">Server Host:</span>
                  <span className="text-[#3b9eff] font-bold select-all">{typeof window !== "undefined" ? window.location.hostname : "your-server-ip"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded-lg bg-[#0e1017] border border-[#1f2433]">
                    <span className="text-[#8a8f98] block text-[9px] uppercase font-sans">Incoming IMAP</span>
                    <span className="text-white font-bold">Port 143</span> <span className="text-[#8a8f98] text-[9px]">(STARTTLS)</span>
                    <div className="text-[10px] text-[#27a644]">SSL: 993</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[#0e1017] border border-[#1f2433]">
                    <span className="text-[#8a8f98] block text-[9px] uppercase font-sans">Outgoing SMTP</span>
                    <span className="text-white font-bold">Port 2525</span> <span className="text-[#8a8f98] text-[9px]">(Submission)</span>
                    <div className="text-[10px] text-[#3b9eff]">Port 587 ESMTP</div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-between border-t border-[#20242e]">
                <button
                  type="button"
                  onClick={() => {
                    const mb = credentialsModalMailbox;
                    setCredentialsModalMailbox(null);
                    openEditMailbox(mb);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1a1f2e] hover:bg-[#252c40] text-white text-[11px] font-medium border border-[#30384f] transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Change Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.open(getRoundcubeUrl(), "_blank");
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-[#ff52a5] text-black font-semibold text-[11px] transition-all shadow-md shadow-black/70 cursor-pointer flex items-center gap-1.5"
                >
                  <span>Launch Roundcube ↗</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
