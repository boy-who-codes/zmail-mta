"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Send,
  Users,
  Mail,
  ShieldCheck,
  Settings,
  Search,
  Bell,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Stethoscope,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  XCircle,
  Lock,
  LogOut,
  ChevronDown,
  ChevronRight,
  Server,
  GitBranch,
  Repeat,
  FileCode2,
  LayoutGrid,
  BarChart3,
  Webhook,
  KeyRound,
  Terminal as TerminalIcon,
  BookOpen,
  Globe,
  Cpu,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useWindowManager, isAppAllowedForUser } from "../../context/WindowManagerContext";
import { AppId } from "../../types/os";
import { getPathForView, resolveRouteFromPath } from "../../lib/routes";
import {
  fetchDomains,
  fetchMailboxes,
  fetchOutboundPreflight,
  OutboundPreflightReport,
} from "../../lib/api";

import { OverviewDashboard } from "./OverviewDashboard";
import { NotificationCenter } from "./NotificationCenter";
import { CommandPalette } from "./CommandPalette";
import { LoginPage } from "./LoginPage";

// Existing full-featured app views
import { CampaignsApp } from "../apps/CampaignsApp";
import { WorkflowsApp } from "../apps/WorkflowsApp";
import { TemplatesApp } from "../apps/TemplatesApp";
import { ContactsApp } from "../apps/ContactsApp";
import { SuppressionApp } from "../apps/SuppressionApp";
import { MailboxesApp } from "../apps/MailboxesApp";
import { DnsDomainsApp } from "../apps/DnsDomainsApp";
import { IpPoolsApp } from "../apps/IpPoolsApp";
import { MailSandboxApp } from "../apps/MailSandboxApp";
import { AnalyticsApp } from "../apps/AnalyticsApp";
import { KumoMtaApp } from "../apps/KumoMtaApp";
import { WebhooksApp } from "../apps/WebhooksApp";
import { SmtpConnectApp } from "../apps/SmtpConnectApp";
import { SubaccountsApp } from "../apps/SubaccountsApp";
import { InfrastructureApp } from "../apps/InfrastructureApp";
import { TerminalApp } from "../apps/TerminalApp";
import { SystemSettingsApp } from "../apps/SystemSettingsApp";
import { DocsApp } from "../apps/DocsApp";

type ViewId =
  | AppId
  | "overview"
  | "drip_sequences"
  | "mb_senders"
  | "mb_warmup"
  | "mb_ai"
  | "mb_sim";

interface SectionTab {
  id: ViewId;
  label: string;
  desc?: string;
  icon?: React.FC<{ className?: string }>;
}

interface SidebarSection {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  tabs: SectionTab[];
}

const SECTIONS: SidebarSection[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    tabs: [{ id: "overview", label: "Dashboard", desc: "Setup checklist & live metrics", icon: LayoutDashboard }],
  },
  {
    id: "campaigns",
    label: "Campaigns",
    icon: Send,
    tabs: [
      { id: "campaigns", label: "Mass Campaigns", desc: "Create & send email broadcasts", icon: Send },
      { id: "templates", label: "Templates", desc: "Reusable HTML email templates", icon: FileCode2 },
    ],
  },
  {
    id: "drip_sequences",
    label: "Drip Sequences",
    icon: Repeat,
    tabs: [{ id: "drip_sequences", label: "Drip Sequence Studio", desc: "Multi-step auto-stop follow-ups", icon: Repeat }],
  },
  {
    id: "workflows",
    label: "Workflows Studio",
    icon: GitBranch,
    tabs: [{ id: "workflows", label: "Visual Workflow Studio", desc: "Node-based automation canvas", icon: GitBranch }],
  },
  {
    id: "contacts",
    label: "Contacts",
    icon: Users,
    tabs: [
      { id: "contacts", label: "Subscribers", desc: "Lists, segments & CSV import", icon: Users },
      { id: "suppressions", label: "Suppressions & Bounces", desc: "Blocked & bounced addresses", icon: ShieldAlert },
    ],
  },
  {
    id: "mailboxes",
    label: "Mailboxes",
    icon: Mail,
    tabs: [
      { id: "mb_senders", label: "Sender Mailboxes", desc: "Create & manage sender accounts", icon: Mail },
      { id: "mailboxes", label: "Mailbox Pools", desc: "Sender rotation & pool rules", icon: Server },
      { id: "mb_warmup", label: "Warmup & Seeds", desc: "Gradual IP & domain warmup", icon: Sparkles },
      { id: "mb_ai", label: "AI Warmup Network", desc: "Automated peer warmup & seeds", icon: Cpu },
      { id: "mb_sim", label: "Rotation Simulator", desc: "Preview weighted pool routing", icon: BarChart3 },
    ],
  },
  {
    id: "deliverability",
    label: "Deliverability",
    icon: ShieldCheck,
    tabs: [
      { id: "dns", label: "Domains & DNS", desc: "SPF, DKIM, DMARC & Cloudflare", icon: Globe },
      { id: "ippools", label: "IP Pools & Shaping", desc: "Dedicated IPs & warmup schedules", icon: Server },
      { id: "sandbox", label: "Inbox Sandbox", desc: "Test inbox vs spam placement", icon: Sparkles },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Settings,
    tabs: [
      { id: "analytics", label: "Analytics", desc: "Delivery & engagement reports", icon: BarChart3 },
      { id: "kumomta", label: "Delivery Queues", desc: "Live queues & delivery pacing", icon: Cpu },
      { id: "smtp_connect", label: "Sending Setup", desc: "External app mail credentials", icon: KeyRound },
      { id: "webhooks", label: "Webhooks", desc: "Real-time event notifications", icon: Webhook },
      { id: "subaccounts", label: "API Keys", desc: "API keys & domain access", icon: UserCheck },
      { id: "infrastructure", label: "Server Health", desc: "CPU, memory, storage & network", icon: Server },
      { id: "settings", label: "Settings", desc: "Access, security & preferences", icon: Settings },
    ],
  },
];

// Top Navbar Dropdown Groups
const NAVBAR_DROPDOWNS: { id: string; label: string; items: { id: ViewId; label: string; desc: string }[] }[] = [
  {
    id: "outreach",
    label: "Outreach",
    items: [
      { id: "campaigns", label: "Mass Campaigns", desc: "Broadcasts & schedules" },
      { id: "drip_sequences", label: "Drip Sequences", desc: "Multi-step follow-up cadence" },
      { id: "workflows", label: "Workflows Studio", desc: "Visual automation canvas" },
      { id: "templates", label: "Email Templates", desc: "HTML editor & preview" },
      { id: "mailboxes", label: "Mailboxes & Warmup", desc: "Senders & seed warmup" },
      { id: "contacts", label: "Contacts", desc: "Lists & CSV import" },
    ],
  },
  {
    id: "deliverability",
    label: "Deliverability",
    items: [
      { id: "dns", label: "Domains & DNS", desc: "SPF, DKIM, DMARC & Cloudflare" },
      { id: "ippools", label: "IP Pools & Shaping", desc: "IPs & rate limits" },
      { id: "suppressions", label: "Suppressions & Bounces", desc: "Blocked addresses" },
      { id: "sandbox", label: "Inbox Sandbox", desc: "Seed inbox placement test" },
    ],
  },
  {
    id: "ops",
    label: "Operations",
    items: [
      { id: "analytics", label: "Analytics", desc: "Delivery & engagement stats" },
      { id: "kumomta", label: "Delivery Queues", desc: "Engine status & queues" },
      { id: "smtp_connect", label: "Sending Setup", desc: "Mail server credentials" },
      { id: "webhooks", label: "Webhooks", desc: "Event notifications" },
      { id: "subaccounts", label: "API Keys", desc: "API keys & access" },
      { id: "infrastructure", label: "Server Health", desc: "CPU, memory & network" },
      { id: "settings", label: "Settings", desc: "Security & preferences" },
      { id: "docs", label: "User Guide", desc: "Guides & help" },
    ],
  },
];

const VIEW_COMPONENTS: Record<string, React.FC> = {
  workflows: WorkflowsApp,
  templates: TemplatesApp,
  contacts: ContactsApp,
  suppressions: SuppressionApp,
  mailboxes: MailboxesApp,
  dns: DnsDomainsApp,
  ippools: IpPoolsApp,
  sandbox: MailSandboxApp,
  analytics: AnalyticsApp,
  kumomta: KumoMtaApp,
  smtp_connect: SmtpConnectApp,
  webhooks: WebhooksApp,
  subaccounts: SubaccountsApp,
  infrastructure: InfrastructureApp,
  terminal: TerminalApp,
  settings: SystemSettingsApp,
  docs: DocsApp,
};

export const SaasShell: React.FC = () => {
  const {
    activeView,
    setActiveView,
    openApp,
    clusterStatus,
    notifications,
    toggleNotificationCenter,
    toggleCommandPalette,
    currentUser,
    isLocked,
    authChecked,
    lockScreen,
    logout,
  } = useWindowManager();

  const router = useRouter();
  const pathname = usePathname() || "/";

  const { view: rawView, campaignId: routeCampaignId } = useMemo(
    () => resolveRouteFromPath(pathname),
    [pathname]
  );

  const isRouteAllowed =
    rawView === "overview" ||
    rawView === "drip_sequences" ||
    rawView.startsWith("mb_") ||
    isAppAllowedForUser(rawView as AppId, currentUser);

  const currentView: ViewId = isRouteAllowed ? (rawView as ViewId) : "overview";

  useEffect(() => {
    if (!isLocked && !isRouteAllowed) {
      router.replace("/overview");
    }
  }, [isLocked, isRouteAllowed, router]);

  const navigateTo = (view: ViewId) => {
    const target = getPathForView(view);
    if (pathname !== target) {
      router.push(target);
    }
    setOpenDropdown(null);
    setRightMenuOpen(false);
    setMobileDrawerOpen(false);
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    campaigns: true,
    deliverability: true,
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [rightMenuOpen, setRightMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Top-bar Deliverability Doctor state
  const [doctorOpen, setDoctorOpen] = useState(false);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorReport, setDoctorReport] = useState<OutboundPreflightReport | null>(null);
  const [doctorDomains, setDoctorDomains] = useState<any[]>([]);
  const [doctorMailboxes, setDoctorMailboxes] = useState<any[]>([]);
  const [doctorError, setDoctorError] = useState("");

  const runDoctorProbe = async () => {
    setDoctorLoading(true);
    setDoctorError("");
    try {
      const [report, dRes, mRes] = await Promise.all([
        fetchOutboundPreflight(),
        fetchDomains().catch(() => []),
        fetchMailboxes().catch(() => []),
      ]);
      setDoctorReport(report);
      setDoctorDomains(Array.isArray(dRes) ? dRes : []);
      setDoctorMailboxes(Array.isArray(mRes) ? mRes : []);
    } catch (err: any) {
      setDoctorError(err?.message || "Failed to run Deliverability Doctor probe");
    } finally {
      setDoctorLoading(false);
    }
  };

  useEffect(() => {
    if (!isLocked) {
      fetchOutboundPreflight()
        .then(setDoctorReport)
        .catch(() => {});
      fetchDomains()
        .then((res) => setDoctorDomains(Array.isArray(res) ? res : []))
        .catch(() => {});
      fetchMailboxes()
        .then((res) => setDoctorMailboxes(Array.isArray(res) ? res : []))
        .catch(() => {});
    }
  }, [isLocked]);

  const doctorReadinessSteps = useMemo(() => {
    const verifiedDomains = doctorDomains.filter(
      (d) => d.dkim_status === "valid" && d.spf_status === "valid"
    ).length;
    const fcrdnsOk = Boolean(doctorReport?.reverse_dns?.forward_confirmed);
    const activeMailboxes = doctorMailboxes.filter((m) => m.enabled !== false).length;
    const warmupMailboxes = doctorMailboxes.filter((m) => m.warmup_enabled).length;

    return [
      {
        num: "01",
        title: "Domain Verification",
        done: verifiedDomains > 0,
        detail:
          verifiedDomains > 0
            ? `${verifiedDomains}/${doctorDomains.length} verified`
            : doctorDomains.length > 0
            ? "Verification pending"
            : "Add your domain",
        action: () => {
          navigateTo("dns");
          setDoctorOpen(false);
        },
      },
      {
        num: "02",
        title: "Reverse DNS Check",
        done: fcrdnsOk,
        detail: fcrdnsOk
          ? doctorReport?.reverse_dns?.ptr_hostname || "Matched"
          : "Check PTR & A record",
        action: runDoctorProbe,
      },
      {
        num: "03",
        title: "Sender Mailboxes",
        done: activeMailboxes > 0,
        detail:
          activeMailboxes > 0
            ? `${activeMailboxes} active sender${activeMailboxes > 1 ? "s" : ""}`
            : "Create a mailbox",
        action: () => {
          navigateTo("mailboxes");
          setDoctorOpen(false);
        },
      },
      {
        num: "04",
        title: "IP & Domain Warmup",
        done: warmupMailboxes > 0,
        detail:
          warmupMailboxes > 0
            ? `${warmupMailboxes} warming up`
            : "Enable warmup",
        action: () => {
          navigateTo("mailboxes");
          setDoctorOpen(false);
        },
      },
    ];
  }, [doctorDomains, doctorMailboxes, doctorReport, setActiveView]);

  // Filter sections/tabs by RBAC
  const visibleSections = useMemo(() => {
    return SECTIONS.map((sec) => ({
      ...sec,
      tabs: sec.tabs.filter(
        (t) =>
          t.id === "overview" ||
          t.id === "drip_sequences" ||
          t.id.startsWith("mb_") ||
          isAppAllowedForUser(t.id, currentUser)
      ),
    })).filter((sec) => sec.tabs.length > 0);
  }, [currentUser]);

  const activeSection = useMemo(() => {
    if (currentView === "docs") {
      return {
        id: "docs",
        label: "Documentation",
        icon: BookOpen,
        tabs: [{ id: "docs" as ViewId, label: "Documentation", desc: "Screenshots & step-by-step usage guide", icon: BookOpen }],
      };
    }
    return (
      visibleSections.find((sec) => sec.tabs.some((t) => t.id === currentView)) ||
      visibleSections[0]
    );
  }, [visibleSections, currentView]);

  const activeTab = useMemo(() => {
    return (
      activeSection?.tabs.find((t) => t.id === currentView) ||
      activeSection?.tabs[0]
    );
  }, [activeSection, currentView]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const doctorBadgeColor =
    doctorReport?.overall_status === "ready"
      ? "bg-[#27a644]"
      : doctorReport?.overall_status === "blocked"
      ? "bg-[#ff2047]"
      : "bg-[#ffc53d]";

  if (!authChecked) {
    return <div className="h-screen w-screen bg-[#010102]" />;
  }

  if (isLocked) {
    return <LoginPage />;
  }

  const ActiveViewComponent =
    currentView !== "overview" &&
    currentView !== "campaigns" &&
    currentView !== "drip_sequences" &&
    currentView !== "mailboxes" &&
    currentView !== "mb_senders" &&
    currentView !== "mb_warmup" &&
    currentView !== "mb_ai" &&
    currentView !== "mb_sim"
      ? VIEW_COMPONENTS[currentView]
      : null;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#08090b] text-[#f7f8f8] overflow-hidden">
      {/* FIXED HORIZONTAL TOP NAVBAR WITH DROPDOWNS & RIGHT APPS MENU */}
      <header className="h-14 shrink-0 bg-[#0d0e11] border-b border-[#202227] px-3 sm:px-4 flex items-center justify-between gap-2 z-30">
        {/* Left: Sidebar Toggle + Brand + Navbar Dropdowns */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-lg hover:bg-[#1a1b20] text-[#d0d6e0] cursor-pointer"
            title="Toggle navigation"
          >
            {mobileDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="hidden md:flex p-1.5 rounded-lg hover:bg-[#1a1b20] text-[#8a8f98] hover:text-[#fcfdff] cursor-pointer"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTo("overview")}
            className="flex items-center gap-2 cursor-pointer shrink-0"
          >
            <span className="font-display text-sm sm:text-base text-[#fcfdff] tracking-wider">
              ZEVARG
            </span>
          </button>

          {/* Horizontal Navbar Dropdowns */}
          <nav className="hidden lg:flex items-center gap-1 pl-3 border-l border-[#202227]">
            {NAVBAR_DROPDOWNS.map((group) => {
              const allowedItems = group.items.filter(
                (item) => item.id === "drip_sequences" || isAppAllowedForUser(item.id, currentUser)
              );
              if (allowedItems.length === 0) return null;
              const isOpen = openDropdown === group.id;
              return (
                <div key={group.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenDropdown(isOpen ? null : group.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer ${
                      isOpen
                        ? "bg-[#1a1c22] text-[#fcfdff]"
                        : "text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519]"
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {isOpen && (
                    <div
                      onMouseLeave={() => setOpenDropdown(null)}
                      className="absolute left-0 mt-1.5 w-64 rounded-xl bg-[#111216] border border-[#23252a] shadow-2xl p-1.5 z-50"
                    >
                      {allowedItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateTo(item.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                            currentView === item.id
                              ? "bg-white/10 text-[#fcfdff]"
                              : "hover:bg-[#1a1c22] text-[#d0d6e0]"
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#f7f8f8]">{item.label}</div>
                          <div className="text-[10px] text-[#8a8f98]">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Right: Search + Doctor + Engine Status + Webmail + All Apps Right Menu + Bell + User */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search */}
          <button
            type="button"
            onClick={toggleCommandPalette}
            className="hidden xl:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs text-[#8a8f98] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#0a0b0d] border border-[#23252a] text-[10px] font-mono text-[#62666d]">
              ⌘K
            </kbd>
          </button>

          {/* Deliverability Doctor on Top */}
          <button
            type="button"
            onClick={() => {
              setDoctorOpen(true);
              if (!doctorReport) runDoctorProbe();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs font-medium text-[#f7f8f8] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Open Deliverability & Port 25 Doctor"
          >
            <Stethoscope className="w-3.5 h-3.5 text-[#27a644]" />
            <span className="hidden sm:inline">Doctor</span>
            <span className={`w-2 h-2 rounded-full ${doctorBadgeColor}`} />
          </button>

          {/* Live Engine Pill */}
          <button
            type="button"
            onClick={() => navigateTo("kumomta")}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-[11px] font-mono text-[#d0d6e0] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="View KumoMTA Engine & Queues"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                clusterStatus.agentHealthy ? "bg-[#27a644]" : "bg-[#ffc53d]"
              }`}
            />
            <span>
              {clusterStatus.agentHealthy ? "Online" : "Check"} • {clusterStatus.queueDepth}q
            </span>
          </button>

          {/* Open Roundcube Webmail */}
          <button
            type="button"
            onClick={() => openApp("webmail")}
            className="px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs font-medium text-[#d0d6e0] hover:text-[#fcfdff] whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Open Roundcube Webmail"
          >
            <Mail className="w-3.5 h-3.5 text-[#d0d6e0]" />
            <span className="hidden sm:inline">Webmail</span>
            <ExternalLink className="w-3 h-3 text-[#62666d] hidden sm:inline" />
          </button>

          {/* Right Menu: All Features / Apps Drawer Trigger */}
          <button
            type="button"
            onClick={() => setRightMenuOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
              rightMenuOpen
                ? "bg-[#fcfdff] text-[#010102] border-[#fcfdff]"
                : "bg-[#141519] hover:bg-[#1a1c22] border-[#23252a] text-[#d0d6e0] hover:text-[#fcfdff]"
            }`}
            title="All Apps & Tools (Right Menu)"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Apps</span>
          </button>

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={toggleNotificationCenter}
            className="relative p-2 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-[#d0d6e0] hover:text-[#fcfdff] cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#27a644] text-[#010102] text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {/* User Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs text-[#f7f8f8] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold uppercase">
                {currentUser?.username?.[0] || "A"}
              </span>
              <span className="hidden md:inline max-w-[90px] truncate">
                {currentUser?.username || "Admin"}
              </span>
              <ChevronDown className="w-3 h-3 text-[#8a8f98]" />
            </button>

            {userMenuOpen && (
              <div
                onMouseLeave={() => setUserMenuOpen(false)}
                className="absolute right-0 mt-1.5 w-44 rounded-xl bg-[#141518] border border-[#23252a] shadow-2xl py-1.5 z-50 text-xs"
              >
                <div className="px-3 py-1.5 border-b border-[#23252a] text-[11px] text-[#8a8f98]">
                  Signed in as <span className="text-[#f7f8f8] font-medium">{currentUser?.username || "Admin"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigateTo("settings");
                    setUserMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1c1e24] text-[#d0d6e0] flex items-center gap-2 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    lockScreen();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1c1e24] text-[#d0d6e0] flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Screen</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1c1e24] text-red-400 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY: COLLAPSIBLE SIDEBAR + TABBED MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Mobile Backdrop */}
        {mobileDrawerOpen && (
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 z-30 md:hidden"
          />
        )}

        {/* Collapsible Left Sidebar */}
        <aside
          className={`${
            mobileDrawerOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          } ${
            sidebarCollapsed ? "md:w-16" : "md:w-56"
          } fixed md:static inset-y-0 left-0 top-14 md:top-0 w-60 bg-[#0b0c0f] border-r border-[#202227] flex flex-col justify-between transition-[transform,width] duration-200 z-40 shrink-0`}
        >
          <nav className="p-2.5 space-y-1 overflow-y-auto flex-1">
            {visibleSections.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection?.id === sec.id;
              const hasSubItems = sec.tabs.length > 1;
              const isExpanded = Boolean(expandedSections[sec.id] ?? isActive);

              return (
                <div key={sec.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (hasSubItems && !sidebarCollapsed) {
                        setExpandedSections((prev) => ({ ...prev, [sec.id]: !isExpanded }));
                      } else {
                        navigateTo(sec.tabs[0].id);
                      }
                    }}
                    title={sidebarCollapsed ? sec.label : undefined}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#fcfdff] text-[#010102] font-semibold shadow-sm"
                        : "text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519]"
                    } ${sidebarCollapsed ? "md:justify-center md:px-2" : ""}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className={`truncate ${sidebarCollapsed ? "md:hidden" : ""}`}>
                        {sec.label}
                      </span>
                    </span>
                    {hasSubItems && !sidebarCollapsed && (
                      isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      )
                    )}
                  </button>

                  {hasSubItems && isExpanded && !sidebarCollapsed && (
                    <div className="ml-4 pl-2.5 border-l border-[#202227] space-y-0.5 py-0.5">
                      {sec.tabs.map((tab) => {
                        const TabIcon = tab.icon || Icon;
                        const isTabActive = currentView === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => navigateTo(tab.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                              isTabActive
                                ? "bg-white/10 text-[#fcfdff]"
                                : "text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519]"
                            }`}
                          >
                            <TabIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="pt-3 mt-3 border-t border-[#202227] space-y-1">
              <button
                type="button"
                onClick={() => {
                  openApp("webmail");
                  setMobileDrawerOpen(false);
                }}
                title={sidebarCollapsed ? "Open Roundcube" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519] transition-colors cursor-pointer ${
                  sidebarCollapsed ? "md:justify-center md:px-2" : ""
                }`}
              >
                <ExternalLink className="w-4 h-4 shrink-0 text-[#3b9eff]" />
                <span className={sidebarCollapsed ? "md:hidden" : ""}>
                  Open Roundcube
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateTo("docs")}
                title={sidebarCollapsed ? "Documentation" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  currentView === "docs"
                    ? "bg-[#fcfdff] text-[#010102] font-semibold shadow-sm"
                    : "text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519]"
                } ${sidebarCollapsed ? "md:justify-center md:px-2" : ""}`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className={sidebarCollapsed ? "md:hidden" : ""}>
                  Documentation
                </span>
              </button>
            </div>
          </nav>

          {/* Sidebar Footer */}
          <div className="p-3 border-t border-[#202227] hidden md:block">
            {!sidebarCollapsed ? (
              <div className="flex items-center justify-between text-[11px] text-[#62666d]">
                <span className="flex items-center gap-1.5">
                  <Server className="w-3 h-3" />
                  <span>Mail Engine</span>
                </span>
                <span className="font-mono text-[#27a644]">LIVE</span>
              </div>
            ) : (
              <div className="flex justify-center">
                <span className="w-2 h-2 rounded-full bg-[#27a644]" />
              </div>
            )}
          </div>
        </aside>

        {/* MAIN AREA WITH TABBED VIEW */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#08090b] overflow-hidden">
          {currentView !== "overview" && activeSection && (
            <div className="shrink-0 bg-[#0b0c0f] border-b border-[#202227] px-4 sm:px-6 py-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-lg sm:text-xl text-[#fcfdff] tracking-wider">
                    {activeTab?.label || activeSection.label}
                  </h1>
                  {activeTab?.desc && (
                    <p className="text-xs text-[#8a8f98] mt-0.5">{activeTab.desc}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Active Page Content (Full height for Studios!) */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            {currentView === "overview" ? (
              <OverviewDashboard />
            ) : currentView === "campaigns" ? (
              <div className="h-full min-h-[600px]">
                <CampaignsApp initialMode="campaigns" initialCampaignId={routeCampaignId} />
              </div>
            ) : currentView === "drip_sequences" ? (
              <div className="h-full min-h-[600px]">
                <CampaignsApp initialMode="cadence" />
              </div>
            ) : currentView === "mailboxes" ? (
              <div className="h-full min-h-[600px]">
                <MailboxesApp initialTab="pools" />
              </div>
            ) : currentView === "mb_senders" ? (
              <div className="h-full min-h-[600px]">
                <MailboxesApp initialTab="mailboxes" />
              </div>
            ) : currentView === "mb_warmup" ? (
              <div className="h-full min-h-[600px]">
                <MailboxesApp initialTab="warmup" />
              </div>
            ) : currentView === "mb_ai" ? (
              <div className="h-full min-h-[600px]">
                <MailboxesApp initialTab="ai_network" />
              </div>
            ) : currentView === "mb_sim" ? (
              <div className="h-full min-h-[600px]">
                <MailboxesApp initialTab="simulator" />
              </div>
            ) : ActiveViewComponent ? (
              <div className="h-full min-h-[600px]">
                <ActiveViewComponent />
              </div>
            ) : null}
          </div>
        </main>
      </div>

      {/* RIGHT MENU DRAWER: ALL FEATURES FROM OLD UI */}
      {rightMenuOpen && (
        <div
          onClick={() => setRightMenuOpen(false)}
          className="fixed inset-0 bg-black/50 z-50 flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-80 sm:w-96 h-full bg-[#0e0f12] border-l border-[#23252a] shadow-2xl flex flex-col"
          >
            <div className="px-4 py-3.5 border-b border-[#23252a] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-[#fcfdff]" />
                <h2 className="font-display text-sm text-[#fcfdff] tracking-wider">
                  ALL ZEVARG APPS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRightMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#1a1c22] text-[#8a8f98] hover:text-[#fcfdff] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {visibleSections.map((sec) => (
                <div key={sec.id} className="space-y-2">
                  <div className="text-[10px] font-display text-[#8a8f98] tracking-wider">
                    {sec.label}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {sec.tabs.map((tab) => {
                      const TabIcon = tab.icon || sec.icon;
                      const isCurrent = currentView === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => navigateTo(tab.id)}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-center gap-3 cursor-pointer ${
                            isCurrent
                              ? "bg-white/10 border-white/25 text-[#fcfdff]"
                              : "bg-[#141518] hover:bg-[#1a1c22] border-[#23252a] text-[#d0d6e0]"
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#0a0b0d] border border-[#23252a] flex items-center justify-center shrink-0">
                            <TabIcon className="w-4 h-4 text-[#fcfdff]" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#f7f8f8] truncate">
                              {tab.label}
                            </div>
                            {tab.desc && (
                              <div className="text-[10px] text-[#8a8f98] truncate">
                                {tab.desc}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DELIVERABILITY DOCTOR TOP-BAR MODAL */}
      {doctorOpen && (
        <div
          onClick={() => setDoctorOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-xl bg-[#0e0f12] border border-[#23252a] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-4 border-b border-[#23252a] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Stethoscope className="w-4 h-4 text-[#27a644]" />
                <h2 className="font-display text-sm sm:text-base text-[#fcfdff] tracking-wider">
                  DELIVERABILITY DOCTOR
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={runDoctorProbe}
                  disabled={doctorLoading}
                  className="px-3 py-1.5 rounded-lg bg-[#fcfdff] text-[#010102] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${doctorLoading ? "animate-spin" : ""}`} />
                  <span>{doctorLoading ? "Probing..." : "Re-run Probe"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#1a1c22] text-[#8a8f98] hover:text-[#fcfdff] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {doctorError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400">
                  {doctorError}
                </div>
              )}

              {/* Deliverability Readiness Checklist inside Doctor Modal */}
              <div className="p-3.5 rounded-lg bg-[#141518] border border-[#23252a] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[11px] text-[#d0d6e0] tracking-wider">
                    DELIVERABILITY READINESS CHECKLIST
                  </span>
                  <span className="text-[11px] font-mono text-[#8a8f98]">
                    {doctorReadinessSteps.filter((s) => s.done).length} / 4 READY
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {doctorReadinessSteps.map((step) => (
                    <button
                      key={step.num}
                      type="button"
                      onClick={step.action}
                      className="text-left p-3 rounded-lg bg-[#0e0f12] hover:bg-[#18191e] border border-[#23252a] hover:border-[#34363e] transition-colors flex items-start justify-between gap-2.5 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-[#62666d]">{step.num}</span>
                          <span className="text-xs font-semibold text-[#f7f8f8] truncate">
                            {step.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8a8f98] mt-0.5 truncate">{step.detail}</p>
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

              {doctorReport && (
                <>
                  <div className="p-3 rounded-lg bg-[#141518] border border-[#23252a] flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-[#f7f8f8]">
                        {doctorReport.summary}
                      </div>
                      <div className="text-[11px] text-[#8a8f98] mt-0.5 font-mono">
                        Public IP: {doctorReport.public_ip} • KumoMTA:{" "}
                        {doctorReport.kumomta_status?.is_healthy ? "Online" : "Offline"}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase font-bold ${
                        doctorReport.overall_status === "ready"
                          ? "bg-[#27a644]/20 text-[#27a644]"
                          : doctorReport.overall_status === "blocked"
                          ? "bg-red-500/20 text-red-400"
                          : "bg-amber-500/20 text-amber-400"
                      }`}
                    >
                      {doctorReport.overall_status}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[#141518] border border-[#23252a] space-y-1.5">
                      <div className="text-[11px] text-[#8a8f98] font-medium">
                        Outbound Mail Access
                      </div>
                      <div className="flex items-center gap-2 font-semibold text-[#f7f8f8]">
                        {doctorReport.port_25_status?.is_open ? (
                          <CheckCircle2 className="w-4 h-4 text-[#27a644]" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400" />
                        )}
                        <span>
                          {doctorReport.port_25_status?.is_open
                            ? "OPEN (Ready to send)"
                            : "BLOCKED"}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-[#141518] border border-[#23252a] space-y-1.5">
                      <div className="text-[11px] text-[#8a8f98] font-medium">
                        Reverse DNS Check
                      </div>
                      <div className="flex items-center gap-2 font-semibold text-[#f7f8f8]">
                        {doctorReport.reverse_dns?.forward_confirmed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#27a644]" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-400" />
                        )}
                        <span className="font-mono truncate">
                          {doctorReport.reverse_dns?.ptr_hostname || "Not configured"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {doctorReport.actionable_recommendations?.length > 0 && (
                    <div className="p-3 rounded-lg bg-[#141518] border border-[#23252a] space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#d0d6e0]">
                        Recommendations
                      </div>
                      <ul className="space-y-1 text-[11px] text-[#8a8f98] list-disc pl-4">
                        {doctorReport.actionable_recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Slide-out Notification Center & Cmd+K Palette */}
      <NotificationCenter />
      <CommandPalette />
    </div>
  );
};
