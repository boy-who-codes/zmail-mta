"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  AlertTriangle,
  XCircle,
  Lock,
  LogOut,
  ChevronDown,
  Server,
} from "lucide-react";
import { useWindowManager, isAppAllowedForUser } from "../../context/WindowManagerContext";
import { AppId } from "../../types/os";
import {
  fetchOutboundPreflight,
  OutboundPreflightReport,
} from "../../lib/api";

import { OverviewDashboard } from "./OverviewDashboard";
import { NotificationCenter } from "./NotificationCenter";
import { CommandPalette } from "./CommandPalette";
import { GnomeLoginPanel } from "./GnomeLoginPanel";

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

interface SectionTab {
  id: AppId | "overview";
  label: string;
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
    tabs: [{ id: "overview", label: "Dashboard" }],
  },
  {
    id: "campaigns",
    label: "Campaigns",
    icon: Send,
    tabs: [
      { id: "campaigns", label: "Broadcasts & Drips" },
      { id: "workflows", label: "Workflows" },
      { id: "templates", label: "Templates" },
    ],
  },
  {
    id: "contacts",
    label: "Contacts",
    icon: Users,
    tabs: [
      { id: "contacts", label: "Subscribers" },
      { id: "suppressions", label: "Suppressions & Bounces" },
    ],
  },
  {
    id: "mailboxes",
    label: "Mailboxes",
    icon: Mail,
    tabs: [{ id: "mailboxes", label: "Senders & Warmup" }],
  },
  {
    id: "deliverability",
    label: "Deliverability",
    icon: ShieldCheck,
    tabs: [
      { id: "dns", label: "Domains & DNS" },
      { id: "ippools", label: "IP Pools & Shaping" },
      { id: "sandbox", label: "Inbox Sandbox" },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Settings,
    tabs: [
      { id: "analytics", label: "Analytics" },
      { id: "kumomta", label: "KumoMTA Queues" },
      { id: "smtp_connect", label: "SMTP Connect" },
      { id: "webhooks", label: "Webhooks" },
      { id: "subaccounts", label: "Sub-accounts & API" },
      { id: "infrastructure", label: "Server & ML" },
      { id: "terminal", label: "Terminal" },
      { id: "settings", label: "Settings" },
      { id: "docs", label: "Docs" },
    ],
  },
];

const VIEW_COMPONENTS: Record<string, React.FC> = {
  campaigns: CampaignsApp,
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
    unlockScreen,
    lockScreen,
    logout,
  } = useWindowManager();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Top-bar Deliverability Doctor state
  const [doctorOpen, setDoctorOpen] = useState(false);
  const [doctorLoading, setDoctorLoading] = useState(false);
  const [doctorReport, setDoctorReport] = useState<OutboundPreflightReport | null>(null);
  const [doctorError, setDoctorError] = useState("");

  const runDoctorProbe = async () => {
    setDoctorLoading(true);
    setDoctorError("");
    try {
      const report = await fetchOutboundPreflight();
      setDoctorReport(report);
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
    }
  }, [isLocked]);

  // Filter sections/tabs by RBAC
  const visibleSections = useMemo(() => {
    return SECTIONS.map((sec) => ({
      ...sec,
      tabs: sec.tabs.filter(
        (t) => t.id === "overview" || isAppAllowedForUser(t.id, currentUser)
      ),
    })).filter((sec) => sec.tabs.length > 0);
  }, [currentUser]);

  const activeSection = useMemo(() => {
    return (
      visibleSections.find((sec) => sec.tabs.some((t) => t.id === activeView)) ||
      visibleSections[0]
    );
  }, [visibleSections, activeView]);

  const activeTab = useMemo(() => {
    return (
      activeSection?.tabs.find((t) => t.id === activeView) ||
      activeSection?.tabs[0]
    );
  }, [activeSection, activeView]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const doctorBadgeColor =
    doctorReport?.overall_status === "ready"
      ? "bg-[#27a644]"
      : doctorReport?.overall_status === "blocked"
      ? "bg-[#ff2047]"
      : "bg-[#ffc53d]";

  if (isLocked) {
    return <GnomeLoginPanel />;
  }

  const ActiveViewComponent =
    activeView !== "overview" ? VIEW_COMPONENTS[activeView] : null;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#08090b] text-[#f7f8f8] overflow-hidden">
      {/* FIXED HORIZONTAL TOP NAVBAR */}
      <header className="h-14 shrink-0 bg-[#0d0e11] border-b border-[#202227] px-3 sm:px-4 flex items-center justify-between gap-2 z-30">
        {/* Left: Sidebar Toggle + Brand + Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0">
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
            onClick={() => setActiveView("overview")}
            className="flex items-center gap-2 cursor-pointer shrink-0"
          >
            <div className="w-7 h-7 rounded-lg bg-[#fcfdff] text-[#010102] flex items-center justify-center font-display text-xs">
              H
            </div>
            <span className="font-display text-sm sm:text-base text-[#fcfdff] tracking-wider">
              HAWKMTA
            </span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#62666d] pl-2 border-l border-[#202227] truncate">
            <span>{activeSection?.label}</span>
            <span>/</span>
            <span className="text-[#d0d6e0] font-medium truncate">
              {activeTab?.label}
            </span>
          </div>
        </div>

        {/* Right: Search + Doctor + Engine Status + Webmail + Bell + User */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Search */}
          <button
            type="button"
            onClick={toggleCommandPalette}
            className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs text-[#8a8f98] cursor-pointer"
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
            className="px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs font-medium text-[#f7f8f8] flex items-center gap-1.5 cursor-pointer"
            title="Open Deliverability & Port 25 Doctor"
          >
            <Stethoscope className="w-3.5 h-3.5 text-[#27a644]" />
            <span className="hidden sm:inline">Doctor</span>
            <span className={`w-2 h-2 rounded-full ${doctorBadgeColor}`} />
          </button>

          {/* Live Engine Pill */}
          <button
            type="button"
            onClick={() => setActiveView("kumomta")}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-[11px] font-mono text-[#d0d6e0] cursor-pointer"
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
            className="px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs font-medium text-[#d0d6e0] hover:text-[#fcfdff] flex items-center gap-1.5 cursor-pointer"
            title="Open Roundcube Webmail"
          >
            <Mail className="w-3.5 h-3.5 text-[#3b9eff]" />
            <span className="hidden sm:inline">Webmail</span>
            <ExternalLink className="w-3 h-3 text-[#62666d] hidden sm:inline" />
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
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141519] hover:bg-[#1a1c22] border border-[#23252a] text-xs text-[#f7f8f8] cursor-pointer"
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
                    setActiveView("settings");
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
          } fixed md:static inset-y-0 left-0 top-14 md:top-0 w-60 bg-[#0b0c0f] border-r border-[#202227] flex flex-col justify-between transition-all duration-200 z-40 shrink-0`}
        >
          <nav className="p-2.5 space-y-1 overflow-y-auto flex-1">
            {visibleSections.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection?.id === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setActiveView(sec.tabs[0].id);
                    setMobileDrawerOpen(false);
                  }}
                  title={sidebarCollapsed ? sec.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#fcfdff] text-[#010102] font-semibold shadow-sm"
                      : "text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519]"
                  } ${sidebarCollapsed ? "md:justify-center md:px-2" : ""}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className={sidebarCollapsed ? "md:hidden" : ""}>
                    {sec.label}
                  </span>
                </button>
              );
            })}

            <div className="pt-3 mt-3 border-t border-[#202227]">
              <button
                type="button"
                onClick={() => {
                  openApp("webmail");
                  setMobileDrawerOpen(false);
                }}
                title={sidebarCollapsed ? "Roundcube Webmail" : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141519] transition-colors cursor-pointer ${
                  sidebarCollapsed ? "md:justify-center md:px-2" : ""
                }`}
              >
                <ExternalLink className="w-4 h-4 shrink-0 text-[#3b9eff]" />
                <span className={sidebarCollapsed ? "md:hidden" : ""}>
                  Roundcube Inbox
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
                  <span>KumoMTA Core</span>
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
          {/* Section Header + Horizontal Sub-Tabs (hidden on Overview since Overview has its own hero header) */}
          {activeView !== "overview" && activeSection && (
            <div className="shrink-0 bg-[#0b0c0f] border-b border-[#202227] px-4 sm:px-6 pt-4">
              <div className="flex items-center justify-between gap-4 pb-3">
                <h1 className="font-display text-lg sm:text-xl text-[#fcfdff] tracking-wider">
                  {activeSection.label}
                </h1>
              </div>

              {activeSection.tabs.length > 1 && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px">
                  {activeSection.tabs.map((tab) => {
                    const isTabActive = activeView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveView(tab.id)}
                        className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                          isTabActive
                            ? "border-[#fcfdff] text-[#fcfdff]"
                            : "border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Active Page Content */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            {activeView === "overview" ? (
              <OverviewDashboard
                onOpenDoctor={() => {
                  setDoctorOpen(true);
                  runDoctorProbe();
                }}
              />
            ) : ActiveViewComponent ? (
              <div className="h-full min-h-[540px]">
                <ActiveViewComponent />
              </div>
            ) : null}
          </div>
        </main>
      </div>

      {/* DELIVERABILITY DOCTOR TOP-BAR MODAL */}
      {doctorOpen && (
        <div
          onClick={() => setDoctorOpen(false)}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-[#0e0f12] border border-[#23252a] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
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

              {doctorReport && (
                <>
                  <div className="p-3.5 rounded-xl bg-[#141518] border border-[#23252a] flex items-center justify-between gap-3">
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
                    <div className="p-3.5 rounded-xl bg-[#141518] border border-[#23252a] space-y-1.5">
                      <div className="text-[11px] text-[#8a8f98] font-medium">
                        Port 25 Outbound Egress
                      </div>
                      <div className="flex items-center gap-2 font-semibold text-[#f7f8f8]">
                        {doctorReport.port_25_status?.is_open ? (
                          <CheckCircle2 className="w-4 h-4 text-[#27a644]" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400" />
                        )}
                        <span>
                          {doctorReport.port_25_status?.is_open
                            ? "OPEN (Port 25 reachable)"
                            : "BLOCKED"}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#141518] border border-[#23252a] space-y-1.5">
                      <div className="text-[11px] text-[#8a8f98] font-medium">
                        Reverse DNS &amp; FCrDNS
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
                    <div className="p-3.5 rounded-xl bg-[#141518] border border-[#23252a] space-y-1.5">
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
