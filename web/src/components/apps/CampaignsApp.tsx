"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  fetchCampaigns,
  fetchCampaignAnalytics,
  CampaignAnalytics,
  addCampaign,
  updateCampaign,
  deleteCampaign,
  dispatchCampaign,
  fetchDomains,
  fetchIPPools,
  fetchTemplates,
  fetchContacts,
  importContactsCSV,
  injectMessage,
  fetchMailboxes,
  fetchMailboxPools,
  fetchPlaybooks,
  fetchSystemSettings,
  Mailbox,
  MailboxPool,
  AutomationPlaybook,
  CampaignStep,
  SystemSettings,
  SequenceLead,
  SequenceEngineStats,
  fetchSequenceLeads,
  fetchSequenceStats,
  enrollSequenceLeads,
  recordSequenceReply,
  tickSequenceCadence,
  fetchComplianceConfig,
  updateComplianceConfig,
  ComplianceConfig,
  fetchBusinessConfig,
} from "../../lib/api";
import {
  parseSpintax,
  countSpintaxVariations,
  SPINTAX_PRESETS,
  replaceVariables,
} from "../../lib/spintax";
import { Template } from "../../types/os";
import { WorkflowsApp } from "./WorkflowsApp";
import { useWindowManager } from "../../context/WindowManagerContext";
import { SelectAddButton } from "../ui/SelectAddButton";
import { AreaLineChart, DonutPieChart } from "../ui/ModernCharts";

import {
  Send,
  Plus,
  Search,
  Filter,
  Play,
  Pause,
  Copy,
  Trash2,
  Edit3,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  MoreVertical,
  Dices,
  Shuffle,
  Calendar,
  Users,
  Mail,
  ArrowUpRight,
  ArrowLeft,
  X,
  Sparkles,
  Smartphone,
  Monitor,
  ShieldCheck,
  Check,
  Activity,
  FileText,
  FileCode2,
  Tag,
  Layers,
  AtSign,
  UserCheck,
  Zap,
  Lock,
  BookOpen,
  Sliders,
  Shield,
  CornerDownRight,
  MessageSquare,
  HelpCircle,
  GitCommit,
  Building,
  MailCheck,
  Upload,
  StopCircle,
  FileSpreadsheet,
  ArrowRight,
  Download,
  BarChart3,
  MousePointerClick,
  RefreshCw,
  Maximize2,
  Code,
  Type,
} from "lucide-react";

export interface CampaignItem {
  id: string;
  name: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  audience: string;
  recipientCount: number;
  status: "draft" | "scheduled" | "sending" | "completed" | "paused";
  sentCount: number;
  openRate: number;
  clickRate: number;
  scheduledAt?: string;
  createdAt: string;
  bodyPreview: string;
  bodyHtml?: string;
  ipPool?: string;
  recipients?: string[];
  templateId?: string;
  steps?: any[];
}

export const CampaignsApp: React.FC<{
  initialMode?: "campaigns" | "cadence" | "workflows";
  initialCampaignId?: string;
}> = ({
  initialMode = "campaigns",
  initialCampaignId,
}) => {
  const router = useRouter();
  const { openApp } = useWindowManager();
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // External dependency stores
  const [domains, setDomains] = useState<any[]>([]);
  const [ipPools, setIPPools] = useState<any[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  };

  const loadCampaignAnalytics = useCallback(async (campaignId: string) => {
    if (!campaignId) return;
    setAnalyticsLoading(true);
    try {
      const data = await fetchCampaignAnalytics(campaignId);
      setAnalytics(data);
    } catch {
      setAnalytics(null);
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const exportAnalyticsCSV = () => {
    if (!analytics) return;
    const sanitizeCSV = (val: unknown) => {
      const str = String(val ?? "");
      const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const headers = [
      "Email",
      "Sender",
      "Status",
      "Opened",
      "Open Count",
      "Click Count",
      "Sent At",
      "Opened At",
      "SMTP Response",
    ];
    const rows = analytics.recipients.map((r) => [
      sanitizeCSV(r.email),
      sanitizeCSV(r.sender),
      sanitizeCSV(r.status),
      sanitizeCSV(r.is_opened ? "Yes" : "No"),
      sanitizeCSV(r.open_count),
      sanitizeCSV(r.click_count),
      sanitizeCSV(r.sent_at),
      sanitizeCSV(r.opened_at || ""),
      sanitizeCSV(r.response || ""),
    ]);
    const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(analytics.campaign_name || analytics.campaign_id).replace(/[^a-zA-Z0-9_-]+/g, "_")}_analytics.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (initialCampaignId && campaigns.length > 0) {
      const match = campaigns.find((c) => c.id === initialCampaignId);
      if (match) {
        setActiveCampaign(match);
        setScreenView("inspect");
        loadCampaignAnalytics(match.id);
      }
    }
  }, [initialCampaignId, campaigns, loadCampaignAnalytics]);

  const loadDependencies = async () => {
    try {
      const [domList, poolList, tmplList, ctList, mbList, mbPoolList, pbList, sysSet] = await Promise.all([
        fetchDomains().catch(() => []),
        fetchIPPools().catch(() => []),
        fetchTemplates().catch(() => []),
        fetchContacts().catch(() => []),
        fetchMailboxes().catch(() => []),
        fetchMailboxPools().catch(() => []),
        fetchPlaybooks().catch(() => []),
        fetchSystemSettings().catch(() => null),
      ]);
      setDomains(domList || []);
      setIPPools(poolList || []);
      setTemplates(tmplList || []);
      setContacts(ctList || []);
      setMailboxes(mbList || []);
      setMailboxPools(mbPoolList || []);
      setPlaybooks(pbList || []);
      if (sysSet) {
        setSystemSettings(sysSet);
        if (sysSet.company_address) setFormCompanyAddress(sysSet.company_address);
      }
      fetchBusinessConfig()
        .then((cfg) => {
          if (cfg) {
            if (cfg.business_name) setBusinessName(cfg.business_name);
            const allowLabel = Boolean(cfg.include_mta_label);
            setIncludeMTALabel(allowLabel);
            setFormEnableBranding(allowLabel);
          }
        })
        .catch(() => {});
      if (mbPoolList && mbPoolList.length > 0 && !selectedPoolId) {
        setSelectedPoolId(mbPoolList[0].id);
        setSelectedStrategy(mbPoolList[0].strategy);
      } else if (!mbPoolList || mbPoolList.length === 0) {
        setSenderMode("single");
      }
    } catch (err) {
      console.error("Failed loading campaign dependencies:", err);
    }
  };

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await fetchCampaigns();
      if (Array.isArray(data)) {
        const mapped: CampaignItem[] = data.map((d: any) => ({
          id: d.id,
          name: d.name,
          subject: d.subject,
          fromName: d.from_name || "Marketing Team",
          fromEmail: d.from_email || "",
          replyTo: d.reply_to || "",
          audience: d.audience || "General Audience",
          recipientCount: d.recipient_count || (d.recipients?.length || 0),
          status: d.status || "draft",
          sentCount: d.sent_count || 0,
          openRate: d.open_rate || 0,
          clickRate: d.click_rate || 0,
          scheduledAt: d.scheduled_at,
          createdAt: d.created_at
            ? new Date(d.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : "Today",
          bodyPreview: d.body_preview || d.body_html || "",
          bodyHtml: d.body_html || d.body_preview || "",
          ipPool: d.ip_pool || "default",
          recipients: d.recipients || [],
          templateId: d.template_id || "",
          steps: d.steps || [],
        }));
        setCampaigns(mapped);
        if (mapped.length > 0) {
          setSelectedSequenceCampaignId((prev) => {
            if (prev && mapped.some((c) => c.id === prev)) return prev;
            const withSteps = mapped.find((c) => (c.steps?.length || 0) > 0);
            return (withSteps || mapped[0]).id;
          });
        }
      }
    } catch {
      // Offline fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    loadDependencies();
    loadCadenceData();
  }, [loadData]);

  // SCREEN VIEW STATE: "list" | "create" | "edit" | "inspect"
  const [screenView, setScreenView] = useState<"list" | "create" | "edit" | "inspect">("list");
  const [activeCampaign, setActiveCampaign] = useState<CampaignItem | null>(null);

  // Form State for Create / Edit Screen
  const [formName, setFormName] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formFromName, setFormFromName] = useState("Operations Desk");
  const [formFromEmail, setFormFromEmail] = useState("outreach@your-domain.com");
  const [formReplyTo, setFormReplyTo] = useState("");
  const [formIPPool, setFormIPPool] = useState("default");
  const [formTemplateId, setFormTemplateId] = useState("");

  // Recipient Selection Mode: "custom" | "contacts" | "tags"
  const [recipientMode, setRecipientMode] = useState<"custom" | "contacts" | "tags">("custom");
  const [customEmailsText, setCustomEmailsText] = useState("");
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState("all");

  // Phase 3: Mailbox Pools & Rotation Engine State
  const [mailboxPools, setMailboxPools] = useState<MailboxPool[]>([]);
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [playbooks, setPlaybooks] = useState<AutomationPlaybook[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [senderMode, setSenderMode] = useState<"single" | "pool">("pool");
  const [selectedPoolId, setSelectedPoolId] = useState("");
  const [selectedStrategy, setSelectedStrategy] = useState<string>("least_utilized");
  const [timelineSteps, setTimelineSteps] = useState<CampaignStep[]>([]);
  const [showPlaybookModal, setShowPlaybookModal] = useState(false);
  const [previewStepNumber, setPreviewStepNumber] = useState(1);

  // Advanced Enterprise Campaign Fields
  const [formCategoryTag, setFormCategoryTag] = useState("[Q4-Outbound]");
  const [formPriority, setFormPriority] = useState<"high" | "normal" | "bulk">("normal");
  const [formReturnPath, setFormReturnPath] = useState("");
  const [formSendWindowStart, setFormSendWindowStart] = useState("09:00");
  const [formSendWindowEnd, setFormSendWindowEnd] = useState("17:00");
  const [formSendDays, setFormSendDays] = useState<"business_days" | "all_days">("business_days");
  const [formJitterMin, setFormJitterMin] = useState(30);
  const [formJitterMax, setFormJitterMax] = useState(90);
  const [formDailyCap, setFormDailyCap] = useState(1500);
  const [formCustomHeaders, setFormCustomHeaders] = useState("X-Entity-Ref: Enterprise-Core");
  const [formCustomFooter, setFormCustomFooter] = useState("");
  const [formUnsubURL, setFormUnsubURL] = useState("");
  const [formUnsubText, setFormUnsubText] = useState("Click here to unsubscribe or update preferences");
  const [formTrackOpens, setFormTrackOpens] = useState(true);
  const [formTrackClicks, setFormTrackClicks] = useState(true);
  const [formTrackingDomain, setFormTrackingDomain] = useState("");

  // Campaign Analytics Detail State
  const [analytics, setAnalytics] = useState<CampaignAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsFilter, setAnalyticsFilter] = useState<"all" | "opened" | "delivered" | "failed">("all");

  // HTML / Rendered / Text Editor + Big Modal State
  const [bodyEditorMode, setBodyEditorMode] = useState<"html" | "rendered" | "text">("html");
  const [isEditorExpanded, setIsEditorExpanded] = useState(false);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertTokenAtCursor = (token: string) => {
    const snippet = `{{${token}}}`;
    const el = bodyTextareaRef.current;
    if (el && (bodyEditorMode === "html" || bodyEditorMode === "text")) {
      const start = el.selectionStart ?? formBody.length;
      const end = el.selectionEnd ?? formBody.length;
      const next = formBody.slice(0, start) + snippet + formBody.slice(end);
      setFormBody(next);
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      setFormBody((prev) => `${prev}${prev && !prev.endsWith(" ") && !prev.endsWith("\n") ? " " : ""}${snippet}`);
    }
  };
  const [formCompanyAddress, setFormCompanyAddress] = useState("100 Enterprise Way, Suite 400, San Francisco, CA 94107");
  const [formEnableOneClick, setFormEnableOneClick] = useState(true);
  const [formEnableBranding, setFormEnableBranding] = useState(false);
  const [includeMTALabel, setIncludeMTALabel] = useState(false);
  const [businessName, setBusinessName] = useState("ZEVARG");
  const [showAdvancedControls, setShowAdvancedControls] = useState(false);
  const [showComplianceStudio, setShowComplianceStudio] = useState(false);
  const [complianceCfg, setComplianceCfg] = useState<ComplianceConfig | null>(null);
  const [isSavingCompliance, setIsSavingCompliance] = useState(false);
  const [complianceSavedMsg, setComplianceSavedMsg] = useState<string | null>(null);
  const [newRuleReg, setNewRuleReg] = useState("");
  const [newRuleLabel, setNewRuleLabel] = useState("");

  useEffect(() => {
    fetchComplianceConfig().then(setComplianceCfg).catch(() => {});
  }, []);

  const handleSaveCompliancePolicy = async () => {
    if (!complianceCfg) return;
    try {
      setIsSavingCompliance(true);
      const saved = await updateComplianceConfig(complianceCfg);
      setComplianceCfg(saved);
      setComplianceSavedMsg("Compliance policy updated & persisted");
      setTimeout(() => setComplianceSavedMsg(null), 3000);
    } catch (err: any) {
      alert(err.message || "Failed to save compliance policy");
    } finally {
      setIsSavingCompliance(false);
    }
  };
  const [contactSearch, setContactSearch] = useState("");

  const [formBody, setFormBody] = useState("");
  const [bodyMode, setBodyMode] = useState<"html" | "text">("html");
  const [csvImportVars, setCsvImportVars] = useState<string[]>([]);
  const [isImportingCampaignCSV, setIsImportingCampaignCSV] = useState(false);
  const [formSchedule, setFormSchedule] = useState<"immediate" | "scheduled">("immediate");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  // Top App Mode Switcher: "campaigns" | "cadence" | "workflows"
  const [appMode, setAppMode] = useState<"campaigns" | "cadence" | "workflows">(initialMode);
  useEffect(() => {
    setAppMode(initialMode);
  }, [initialMode]);

  // Drip Sequence Cadence State
  const [selectedSequenceCampaignId, setSelectedSequenceCampaignId] = useState<string>("");
  const [isEditingSequence, setIsEditingSequence] = useState(false);
  const [editingSequenceSteps, setEditingSequenceSteps] = useState<CampaignStep[]>([]);
  const [savingSequenceSteps, setSavingSequenceSteps] = useState(false);
  const [sequenceLeadsList, setSequenceLeadsList] = useState<SequenceLead[]>([]);
  const [sequenceStats, setSequenceStats] = useState<SequenceEngineStats | null>(null);
  const [loadingCadence, setLoadingCadence] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [enrollingLeads, setEnrollingLeads] = useState(false);
  const [tickingCadence, setTickingCadence] = useState(false);

  const activeSequenceCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedSequenceCampaignId) || campaigns[0] || null,
    [campaigns, selectedSequenceCampaignId]
  );

  const openSequenceEditor = () => {
    if (!activeSequenceCampaign) return;
    const current: CampaignStep[] = (activeSequenceCampaign.steps || []).map((s: any, idx: number) => {
      const days = typeof s.delay_days === "number" ? s.delay_days : 3;
      return {
        step_number: s.step_number || idx + 2,
        delay_days: days,
        delay_hours: typeof s.delay_hours === "number" ? s.delay_hours : days * 24,
        send_days: s.send_days || "business_days",
        trigger_condition: s.trigger_condition || "no_reply",
        is_threaded_reply: s.is_threaded_reply ?? true,
        subject: s.subject || `Re: ${activeSequenceCampaign.subject}`,
        body_html: s.body_html || "",
      };
    });
    setEditingSequenceSteps(current);
    setIsEditingSequence(true);
  };

  const handleAddInlineSequenceStep = () => {
    const base = isEditingSequence
      ? editingSequenceSteps
      : ((activeSequenceCampaign?.steps || []) as CampaignStep[]);
    const nextNum = base.length + 2;
    const nextStep: CampaignStep = {
      step_number: nextNum,
      delay_days: 3,
      delay_hours: 72,
      send_days: "business_days",
      trigger_condition: "no_reply",
      is_threaded_reply: true,
      subject: activeSequenceCampaign ? `Re: ${activeSequenceCampaign.subject}` : "Follow-up",
      body_html: "<p>Hi {{first_name}},<br/><br/>Following up on my previous note.<br/><br/>Best regards,</p>",
    };
    setEditingSequenceSteps([...base, nextStep]);
    setIsEditingSequence(true);
  };

  const handleSaveSequenceSteps = async () => {
    if (!activeSequenceCampaign) return;
    try {
      setSavingSequenceSteps(true);
      const normalized = editingSequenceSteps.map((s, idx) => ({
        ...s,
        step_number: idx + 2,
        delay_hours: (Number(s.delay_days) || 0) * 24,
      }));
      await updateCampaign({
        id: activeSequenceCampaign.id,
        name: activeSequenceCampaign.name,
        subject: activeSequenceCampaign.subject,
        from_name: activeSequenceCampaign.fromName,
        from_email: activeSequenceCampaign.fromEmail,
        reply_to: activeSequenceCampaign.replyTo || undefined,
        audience: activeSequenceCampaign.audience,
        recipient_count: activeSequenceCampaign.recipientCount,
        body_html: activeSequenceCampaign.bodyHtml || "",
        body_preview: activeSequenceCampaign.bodyPreview || "",
        ip_pool: activeSequenceCampaign.ipPool,
        recipients: activeSequenceCampaign.recipients,
        template_id: activeSequenceCampaign.templateId || undefined,
        steps: normalized,
      });
      await loadData();
      setIsEditingSequence(false);
      showNotice(`Saved ${normalized.length} follow-up step(s) for "${activeSequenceCampaign.name}".`);
    } catch (err: any) {
      showNotice("Failed to save sequence steps: " + (err?.message || "Unknown error"));
    } finally {
      setSavingSequenceSteps(false);
    }
  };

  const loadCadenceData = async () => {
    try {
      setLoadingCadence(true);
      const [leads, stats] = await Promise.all([
        fetchSequenceLeads().catch(() => []),
        fetchSequenceStats().catch(() => null),
      ]);
      setSequenceLeadsList(leads);
      setSequenceStats(stats);
    } catch (e: any) {
      // quiet
    } finally {
      setLoadingCadence(false);
    }
  };

  const handleEnrollCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;
    try {
      setEnrollingLeads(true);
      const lines = csvText.trim().split("\n");
      const parsedLeads: Array<{ email: string; first_name?: string; company?: string }> = [];

      for (const line of lines) {
        const parts = line.split(",").map((p) => p.trim());
        if (parts[0] && parts[0].includes("@")) {
          parsedLeads.push({
            email: parts[0],
            first_name: parts[1] || "",
            company: parts[2] || "",
          });
        }
      }

      const targetCampId = activeSequenceCampaign?.id || selectedSequenceCampaignId;
      if (!targetCampId) {
        showNotice("Please create or select a campaign sequence first.");
        return;
      }
      const res = await enrollSequenceLeads(targetCampId, parsedLeads);
      showNotice(`Enrolled ${res.enrolled} verified leads into cadence (${res.skipped} skipped/duplicate).`);
      setShowCsvModal(false);
      await loadCadenceData();
    } catch (err: any) {
      showNotice("Failed to enroll leads: " + err.message);
    } finally {
      setEnrollingLeads(false);
    }
  };

  const handleTickCadence = async () => {
    try {
      setTickingCadence(true);
      const res = await tickSequenceCadence();
      showNotice(`Cadence Evaluated: ${res.dispatched_followups} follow-ups scheduled/advanced.`);
      await loadCadenceData();
    } catch (err: any) {
      showNotice("Error advancing cadence: " + err.message);
    } finally {
      setTickingCadence(false);
    }
  };

  const handleSimulateReply = async (email: string) => {
    try {
      const res = await recordSequenceReply(email);
      showNotice(res.message);
      await loadCadenceData();
    } catch (err: any) {
      showNotice("Error recording reply: " + err.message);
    }
  };

  // 1-to-1 Quick Compose State
  const [composeTo, setComposeTo] = useState("");
  const [composeFromName, setComposeFromName] = useState("ZEVARG Support");
  const [composeFromEmail, setComposeFromEmail] = useState("");
  const [composeReplyTo, setComposeReplyTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("Hi {{first_name | 'there'}},\n\nI wanted to follow up directly with you on your email delivery setup.\n\nBest regards,\nOperations Team");
  const [composeIPPool, setComposeIPPool] = useState("default");
  const [composeTemplateId, setComposeTemplateId] = useState("");
  const [composeFormat, setComposeFormat] = useState<"html" | "text">("html");
  const [isSendingCompose, setIsSendingCompose] = useState(false);
  const [composeReceipt, setComposeReceipt] = useState<{
    success: boolean;
    message_id?: string;
    queue?: string;
    timestamp?: string;
    details?: string;
  } | null>(null);
  const [composePreviewDevice, setComposePreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [spintaxSeed, setSpintaxSeed] = useState<number>(0);
  const handleRerollSpintax = () => setSpintaxSeed((prev) => prev + 1);

  // Dynamic tags available across all contacts
  const allTags = useMemo(() => {
    const set = new Set<string>();
    contacts.forEach((c) => {
      if (Array.isArray(c.tags)) {
        c.tags.forEach((t: string) => set.add(t));
      }
    });
    return Array.from(set);
  }, [contacts]);

  // Available template tokens (built-in + CSV headers + contact custom_fields)
  const availableTokens = useMemo(() => {
    const set = new Set<string>([
      "first_name",
      "company",
      "email",
      "sender_name",
      "unsubscribe_url",
    ]);
    csvImportVars.forEach((v) => {
      if (v) set.add(v);
    });
    contacts.forEach((c: any) => {
      if (c?.custom_fields && typeof c.custom_fields === "object") {
        Object.keys(c.custom_fields).forEach((k) => {
          if (k) set.add(k);
        });
      }
    });
    return Array.from(set);
  }, [csvImportVars, contacts]);

  // Compute final recipients array based on mode
  const finalRecipients = useMemo(() => {
    if (recipientMode === "custom") {
      const raw = customEmailsText
        .split(/[\n,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 3 && s.includes("@"));
      return Array.from(new Set(raw));
    }
    if (recipientMode === "contacts") {
      return contacts
        .filter((c) => selectedContactIds.includes(c.id || c.ID))
        .map((c) => c.email.toLowerCase().trim());
    }
    if (recipientMode === "tags") {
      if (selectedTag === "all") {
        return contacts.map((c) => c.email.toLowerCase().trim());
      }
      return contacts
        .filter((c) => Array.isArray(c.tags) && c.tags.includes(selectedTag))
        .map((c) => c.email.toLowerCase().trim());
    }
    return [];
  }, [recipientMode, customEmailsText, selectedContactIds, selectedTag, contacts]);

  const filteredCampaigns = campaigns.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.audience.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "all" || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // NAVIGATE TO CREATE SCREEN
  const handleOpenCreateScreen = () => {
    setFormName("");
    setFormSubject("");
    setFormFromName("ZEVARG Team");
    const primaryDomain = domains.find((d) => d.is_primary)?.domain_name || (typeof window !== "undefined" && window.location.hostname !== "localhost" && !window.location.hostname.match(/^\d+\.\d+\.\d+\.\d+$/) ? window.location.hostname : "your-domain.com");
    setFormFromEmail(`team@${primaryDomain}`);
    setFormReplyTo(`replies@${primaryDomain}`);
    setFormIPPool("default");
    setFormTemplateId("");
    setRecipientMode("custom");
    setCustomEmailsText("");
    setSelectedContactIds([]);
    setSelectedTag("all");
    setFormBody(
      "<h2>Hello {{first_name | 'Operator'}},</h2>\n<p>We are delighted to share our infrastructure benchmark update from {{company | 'ZEVARG'}}.</p>\n<p><a href=\"#\">Confirm Delivery Pipeline &rarr;</a></p>"
    );
    setFormCustomFooter("");
    setFormUnsubText("Click here to unsubscribe or update preferences");
    setFormUnsubURL("");
    setFormCompanyAddress("");
    setFormTrackOpens(true);
    setFormTrackClicks(true);
    setFormTrackingDomain(primaryDomain !== "your-domain.com" ? primaryDomain : "");
    setFormSchedule("immediate");
    setScreenView("create");
  };

  // NAVIGATE TO EDIT SCREEN
  const handleOpenEditScreen = (c: CampaignItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveCampaign(c);
    setFormName(c.name);
    setFormSubject(c.subject);
    setFormFromName(c.fromName);
    setFormFromEmail(c.fromEmail);
    setFormReplyTo(c.replyTo || "");
    setFormIPPool(c.ipPool || "default");
    setFormTemplateId(c.templateId || "");

    if (c.recipients && c.recipients.length > 0) {
      setRecipientMode("custom");
      setCustomEmailsText(c.recipients.join("\n"));
    } else {
      setRecipientMode("custom");
      setCustomEmailsText("");
    }

    setFormBody(c.bodyHtml || c.bodyPreview);
    const rawC = c as any;
    setFormCustomFooter(rawC.custom_footer_html || "");
    setFormUnsubText(rawC.unsubscribe_text || "Click here to unsubscribe or update preferences");
    setFormUnsubURL(rawC.unsubscribe_url || "");
    setFormCompanyAddress(rawC.company_address || "");
    if (typeof rawC.enable_branding === "boolean") setFormEnableBranding(rawC.enable_branding);
    if (typeof rawC.enable_one_click === "boolean") setFormEnableOneClick(rawC.enable_one_click);
    setFormTrackOpens(rawC.track_opens !== false);
    setFormTrackClicks(rawC.track_clicks !== false);
    setFormTrackingDomain(rawC.tracking_domain || "");
    setTimelineSteps(c.steps || []);
    setFormSchedule(c.status === "scheduled" ? "scheduled" : "immediate");
    setScreenView("edit");
  };

  // Select a template from library
  const handleSelectTemplate = (templateId: string) => {
    setFormTemplateId(templateId);
    if (!templateId) return;
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) {
      if (tmpl.subject) setFormSubject(tmpl.subject);
      if (tmpl.html) setFormBody(tmpl.html);
      else if (tmpl.text) setFormBody(tmpl.text);
      showNotice(`Template "${tmpl.name}" loaded into campaign composer.`);
    }
  };

  // 1-to-1 Compose Template Selection
  const handleSelectComposeTemplate = (templateId: string) => {
    setComposeTemplateId(templateId);
    if (!templateId) return;
    const tmpl = templates.find((t) => t.id === templateId);
    if (tmpl) {
      if (tmpl.subject) setComposeSubject(tmpl.subject);
      if (tmpl.html) {
        setComposeBody(tmpl.html);
        setComposeFormat("html");
      } else if (tmpl.text) {
        setComposeBody(tmpl.text);
        setComposeFormat("text");
      }
      showNotice(`Template "${tmpl.name}" loaded into Compose.`);
    }
  };

  // 1-to-1 Quick Compose Send Handler (Instant MTA Dispatch)
  const handleSendQuickCompose = async () => {
    if (!composeTo.trim() || !composeTo.includes("@")) {
      alert("Please provide a valid recipient email address.");
      return;
    }
    if (!composeSubject.trim()) {
      alert("Please provide an email subject.");
      return;
    }
    if (!composeBody.trim()) {
      alert("Email body cannot be empty.");
      return;
    }

    try {
      setIsSendingCompose(true);
      const res = await injectMessage({
        from: `${composeFromName.trim()} <${composeFromEmail.trim()}>`,
        to: composeTo.trim(),
        subject: composeSubject.trim(),
        html: composeFormat === "html" ? composeBody : undefined,
        text: composeFormat === "text" ? composeBody : undefined,
        pool: composeIPPool,
        template_id: composeTemplateId || undefined,
      });

      setComposeReceipt({
        success: true,
        message_id: res.message_id || "msg-" + Math.random().toString(16).slice(2, 8),
        queue: res.queue || composeTo.split("@")[1] || "default",
        timestamp: new Date().toLocaleTimeString(),
        details: res.details || `Message dispatched via MTA to ${composeTo.trim()}`,
      });
      showNotice(`Dispatched email directly to ${composeTo.trim()} via MTA!`);
    } catch (err: any) {
      alert(err.message || "Failed to dispatch email via MTA");
    } finally {
      setIsSendingCompose(false);
    }
  };

  // SAVE CAMPAIGN (CREATE)
  const handleSaveCreate = async () => {
    if (!formName.trim() || !formSubject.trim()) {
      alert("Campaign Name and Subject Line are required.");
      return;
    }

    const audienceLabel =
      recipientMode === "custom"
        ? `Custom List (${finalRecipients.length} recipients)`
        : recipientMode === "contacts"
        ? `Directory Selection (${finalRecipients.length} contacts)`
        : `Tag: ${selectedTag} (${finalRecipients.length} contacts)`;

    try {
      const created = await addCampaign({
        name: formName.trim(),
        subject: formSubject.trim(),
        from_name: formFromName.trim() || "Operations Desk",
        from_email: formFromEmail.trim() || (domains[0] ? `outreach@${domains[0].domain_name}` : ""),
        reply_to: formReplyTo.trim() || undefined,
        return_path_domain: formReturnPath.trim() || undefined,
        category_tag: formCategoryTag.trim() || undefined,
        priority: formPriority,
        audience: audienceLabel,
        recipient_count: finalRecipients.length,
        status: formSchedule === "immediate" ? "sending" : "scheduled",
        body_html: formBody,
        body_preview: formBody.slice(0, 160) + "...",
        ip_pool: formIPPool,
        recipients: finalRecipients,
        template_id: formTemplateId || undefined,
        sender_mode: senderMode,
        mailbox_pool_id: senderMode === "pool" ? selectedPoolId : undefined,
        rotation_strategy: senderMode === "pool" ? (selectedStrategy as any) : undefined,
        steps: timelineSteps,
        send_window_start: formSendWindowStart,
        send_window_end: formSendWindowEnd,
        send_window_days: formSendDays,
        jitter_min_seconds: formJitterMin,
        jitter_max_seconds: formJitterMax,
        daily_cap: formDailyCap,
        custom_footer_html: formCustomFooter,
        unsubscribe_url: formUnsubURL,
        unsubscribe_text: formUnsubText,
        company_address: formCompanyAddress,
        enable_one_click: formEnableOneClick,
        enable_branding: formEnableBranding,
        track_opens: formTrackOpens,
        track_clicks: formTrackClicks,
        tracking_domain: formTrackingDomain.trim() || undefined,
      });

      if (formSchedule === "immediate" && created.id) {
        await dispatchCampaign(created.id, finalRecipients);
        showNotice(`Campaign "${created.name}" dispatched to ${finalRecipients.length} recipients via ZEVARG High-Velocity MTA!`);
      } else {
        showNotice(`Campaign "${created.name}" created successfully with ${timelineSteps.length > 0 ? timelineSteps.length + " automated steps" : "broadcast mode"}!`);
      }
      setScreenView("list");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to create campaign");
    }
  };

  // SAVE CAMPAIGN (EDIT)
  const handleSaveEdit = async () => {
    if (!activeCampaign) return;
    const audienceLabel =
      recipientMode === "custom"
        ? `Custom List (${finalRecipients.length} recipients)`
        : recipientMode === "contacts"
        ? `Directory Selection (${finalRecipients.length} contacts)`
        : `Tag: ${selectedTag} (${finalRecipients.length} contacts)`;

    try {
      await updateCampaign({
        id: activeCampaign.id,
        name: formName.trim(),
        subject: formSubject.trim(),
        from_name: formFromName.trim(),
        from_email: formFromEmail.trim(),
        reply_to: formReplyTo.trim() || undefined,
        audience: audienceLabel,
        recipient_count: finalRecipients.length,
        body_html: formBody,
        body_preview: formBody.slice(0, 160) + "...",
        ip_pool: formIPPool,
        recipients: finalRecipients,
        template_id: formTemplateId || undefined,
        steps: timelineSteps,
        custom_footer_html: formCustomFooter,
        unsubscribe_url: formUnsubURL,
        unsubscribe_text: formUnsubText,
        company_address: formCompanyAddress,
        enable_one_click: formEnableOneClick,
        enable_branding: formEnableBranding,
        track_opens: formTrackOpens,
        track_clicks: formTrackClicks,
        tracking_domain: formTrackingDomain.trim() || undefined,
      });
      showNotice(`Campaign "${formName}" updated successfully!`);
      setScreenView("list");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to update campaign");
    }
  };

  // DISPATCH CAMPAIGN IMMEDIATELY (REAL BULK SEND)
  const handleDispatch = async (campaign: CampaignItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const res = await dispatchCampaign(campaign.id, campaign.recipients);
      showNotice(`✓ ${res.message || "Broadcast dispatched to MTA Engine!"}`);
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to dispatch campaign");
    }
  };

  // Filter contacts in Directory mode
  const filteredContacts = contacts.filter((c) => {
    const q = contactSearch.toLowerCase();
    return (
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q)) ||
      (c.company && c.company.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex flex-col h-full bg-[#08090b] text-xs select-none font-sans">
      {/* Toast Notice */}
      {actionNotice && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-lg bg-[#14161d] border border-white/[0.35] shadow-2xl shadow-black text-[#f7f8f8] flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#fcfdff]" />
          <span className="font-medium text-xs">{actionNotice}</span>
        </div>
      )}

      {/* SCREEN VIEW 1: CREATE / EDIT CAMPAIGN (FULL IN-WINDOW SCREEN) */}
      {screenView === "create" || screenView === "edit" ? (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#08090b]">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-6 py-3.5 bg-[#0e0f12] border-b border-[#23252a] shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setScreenView("list")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1e2a] border border-[#23252a] text-[#d0d6e0] hover:text-[#f7f8f8] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Campaigns</span>
              </button>
              <div className="h-4 w-px bg-[#23252a]" />
              <div className="flex items-center gap-2">
                <span className="text-[#8a8f98]">Campaign Operations</span>
                <span className="text-[#62666d]">/</span>
                <span className="font-semibold text-[#f7f8f8]">
                  {screenView === "create" ? "New Broadcast Mission" : `Edit: ${formName}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPlaybookModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#23252a] border border-[#23252a] text-xs text-[#fcfdff] font-semibold transition-all shadow-sm cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Sequence Playbooks ({playbooks.length})</span>
              </button>
              <button
                onClick={() => setScreenView("list")}
                className="px-3 py-1.5 rounded-lg text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141518]"
              >
                Cancel
              </button>
              <button
                onClick={screenView === "create" ? handleSaveCreate : handleSaveEdit}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold shadow-lg shadow-black/80 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {formSchedule === "immediate"
                    ? `Dispatch ${timelineSteps.length > 0 ? "Timeline Sequence" : "Broadcast"}`
                    : "Save Scheduled Campaign"}
                </span>
              </button>
            </div>
          </div>

          {/* Unified Timeline Studio Status Header */}
          <div className="flex items-center justify-between px-6 py-2 bg-[#0b0c0f] border-b border-[#1b1e26] text-xs">
            <div className="flex items-center gap-2 text-[#a0a6b5]">
              <span className="w-2 h-2 rounded-full bg-[#27a644]" />
              <span className="font-semibold text-white">Unified Timeline Studio</span>
              <span className="text-[#62666d]">&bull;</span>
              <span>Step 1 initial broadcast with optional threaded follow-up cadences</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="text-[#8a8f98]">Sender Mode:</span>
              <span className={senderMode === "pool" ? "text-[#fcfdff] font-bold" : "text-white"}>
                {senderMode === "pool" ? "Auto-Rotating Mailbox Pool" : "Single Static Sender"}
              </span>
            </div>
          </div>

          {/* Form + Preview 2-Column Grid */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Column: Configuration Controls */}
            <div className="w-1/2 p-6 overflow-y-auto space-y-5 border-r border-[#23252a]">
              {/* CARD 1: SENDER IDENTITY & ROTATION ENGINE */}
              <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-[#f7f8f8] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#181d27] border border-[#2b3342] flex items-center justify-center text-[11px] font-mono text-[#fcfdff]">
                      1
                    </span>
                    Campaign Identity &amp; Sender Selection
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> SPF &amp; DKIM Enforced
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                      Campaign Mission Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Q4 Enterprise Security Benchmark Report"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                      Category Tag
                    </label>
                    <input
                      type="text"
                      placeholder="[Q4-Outbound]"
                      value={formCategoryTag}
                      onChange={(e) => setFormCategoryTag(e.target.value)}
                      className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none"
                    />
                  </div>
                </div>

                {/* SENDER MODE TOGGLE: SINGLE SENDER vs MAILBOX POOL */}
                <div className="pt-2">
                  <label className="text-[11px] font-semibold text-[#8a8f98] block mb-2 uppercase tracking-wider font-mono">
                    Sender Selection Mode
                  </label>
                  <div className="grid grid-cols-2 gap-3 p-1 rounded-xl bg-[#141518] border border-[#23252a]">
                    <button
                      type="button"
                      onClick={() => setSenderMode("pool")}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        senderMode === "pool"
                          ? "bg-[#fcfdff] text-black shadow-md shadow-black/70"
                          : "text-[#8a8f98] hover:text-white"
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Mailbox Pool (Auto-Rotate)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSenderMode("single")}
                      className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        senderMode === "single"
                          ? "bg-[#fcfdff] text-black shadow-md shadow-black/70"
                          : "text-[#8a8f98] hover:text-white"
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Single Static Sender</span>
                    </button>
                  </div>
                </div>

                {/* MODE A: MAILBOX POOL (AUTO-ROTATE) */}
                {senderMode === "pool" ? (
                  <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#222736] space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-white block mb-1">
                          Select Mailbox Pool *
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedPoolId}
                            onChange={(e) => setSelectedPoolId(e.target.value)}
                            className="flex-1 min-w-0 bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40 focus:outline-none"
                          >
                            {mailboxPools.length === 0 && (
                              <option value="" disabled>No mailbox pools — click + to add</option>
                            )}
                            {mailboxPools.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.daily_capacity || 1500} msgs/day)
                              </option>
                            ))}
                          </select>
                          <SelectAddButton
                            onClick={() => openApp("mailboxes")}
                            highlight={mailboxPools.length === 0}
                            title="Create Mailbox Pool in Mailboxes"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-white block mb-1">
                          Rotation Algorithm
                        </label>
                        <select
                          value={selectedStrategy}
                          onChange={(e) => setSelectedStrategy(e.target.value)}
                          className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-white/40 focus:outline-none"
                        >
                          <option value="least_utilized">Least Utilized (% of Daily Quota)</option>
                          <option value="round_robin">Pure Round Robin</option>
                          <option value="weighted_round_robin">Weighted Round Robin</option>
                          <option value="least_recently_used">Least Recently Used (LRU)</option>
                        </select>
                      </div>
                    </div>

                    {/* Active pool members preview */}
                    <div className="pt-2">
                      <div className="flex items-center justify-between text-[10px] text-[#8a8f98] font-mono mb-1.5">
                        <span>Active Senders in this Pool:</span>
                        <span className="text-[#27a644]">Quotas &amp; Limits Active</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {mailboxes.slice(0, 4).map((mb) => (
                          <span
                            key={mb.id}
                            className="px-2 py-0.5 rounded-md bg-[#161a24] border border-[#252a38] text-[10px] font-mono text-[#d0d6e0] flex items-center gap-1"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                            {mb.email} ({mb.daily_limit}/day)
                          </span>
                        ))}
                      </div>
                    </div>

                    <p className="text-[10px] text-white/90 bg-white/[0.04] border border-white/[0.15] p-2 rounded-lg leading-relaxed">
                      <strong>Deliverability Protection:</strong> Mailbox rotation automatically distributes Step 1 across this pool. Follow-up steps will strictly lock to the assigned origin sender to preserve thread context and prevent spam penalties.
                    </p>
                  </div>
                ) : (
                  /* MODE B: SINGLE SENDER */
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                          From Sender Name *
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Acme Ops"
                          value={formFromName}
                          onChange={(e) => setFormFromName(e.target.value)}
                          className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                          From Email Address *
                        </label>
                        <input
                          type="email"
                          placeholder="e.g. news@yourdomain.com"
                          value={formFromEmail}
                          onChange={(e) => setFormFromEmail(e.target.value)}
                          className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                          Verified Sending Domain
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            onChange={(e) => {
                              const dom = e.target.value;
                              if (dom) {
                                const local = formFromEmail.split("@")[0] || "outreach";
                                setFormFromEmail(`${local}@${dom}`);
                                setFormReplyTo(`replies@${dom}`);
                              }
                            }}
                            className="flex-1 min-w-0 bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                          >
                            <option value="">{domains.length === 0 ? "No domains — click + to add" : "Choose Domain..."}</option>
                            {domains.map((d) => (
                              <option key={d.id || d.domain_name} value={d.domain_name}>
                                {d.domain_name} {d.is_primary ? "(Primary)" : ""}
                              </option>
                            ))}
                          </select>
                          <SelectAddButton
                            onClick={() => openApp("dns")}
                            highlight={domains.length === 0}
                            title="Add Sending Domain in DNS & Domains"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                          Egress IP Pool
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={formIPPool}
                            onChange={(e) => setFormIPPool(e.target.value)}
                            className="flex-1 min-w-0 bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                          >
                            <option value="default">Default Pool (Round-Robin)</option>
                            {ipPools.map((p) => (
                              <option key={p.id} value={p.name || p.id}>
                                {p.name} ({p.type || "active"})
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
                    </div>
                  </div>
                )}

                {/* COLLAPSIBLE ADVANCED CONTROLS */}
                <div className="pt-2 border-t border-[#1b1e26]">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedControls(!showAdvancedControls)}
                    className="flex items-center justify-between w-full text-xs font-semibold text-[#8a8f98] hover:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-[#fcfdff]" />
                      Advanced Delivery Controls &amp; Jitter Scheduling
                    </span>
                    <span>{showAdvancedControls ? "▲ Hide" : "▼ Expand"}</span>
                  </button>

                  {showAdvancedControls && (
                    <div className="mt-3 p-3.5 rounded-xl bg-[#0e0f12] border border-[#202533] space-y-3 animate-fadeIn">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Custom Reply-To Email</label>
                          <input
                            type="email"
                            value={formReplyTo}
                            onChange={(e) => setFormReplyTo(e.target.value)}
                            placeholder="replies@growth.company.com"
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Return-Path (Bounce Domain)</label>
                          <input
                            type="text"
                            value={formReturnPath}
                            onChange={(e) => setFormReturnPath(e.target.value)}
                            placeholder="bounces.company.com"
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Send Window Start</label>
                          <input
                            type="time"
                            value={formSendWindowStart}
                            onChange={(e) => setFormSendWindowStart(e.target.value)}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Send Window End</label>
                          <input
                            type="time"
                            value={formSendWindowEnd}
                            onChange={(e) => setFormSendWindowEnd(e.target.value)}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Send Days</label>
                          <select
                            value={formSendDays}
                            onChange={(e: any) => setFormSendDays(e.target.value)}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          >
                            <option value="business_days">Mon - Fri Only</option>
                            <option value="all_days">All 7 Days</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Jitter Min Delay (s)</label>
                          <input
                            type="number"
                            value={formJitterMin}
                            onChange={(e) => setFormJitterMin(Number(e.target.value))}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Jitter Max Delay (s)</label>
                          <input
                            type="number"
                            value={formJitterMax}
                            onChange={(e) => setFormJitterMax(Number(e.target.value))}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-[#8a8f98]">Daily Velocity Cap</label>
                          <input
                            type="number"
                            value={formDailyCap}
                            onChange={(e) => setFormDailyCap(Number(e.target.value))}
                            className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* CARD 2: AUDIENCE & RECIPIENTS TARGET (3 MODES) */}
              <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-[#f7f8f8] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#181d27] border border-[#2b3342] flex items-center justify-center text-[11px] font-mono text-[#fcfdff]">
                      2
                    </span>
                    Audience & Recipient Selection
                  </h3>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-white/[0.08] text-[#fcfdff] border border-white/[0.2]">
                    {finalRecipients.length} Recipient{finalRecipients.length === 1 ? "" : "s"} Selected
                  </span>
                </div>

                {/* Upload CSV with Custom {{variables}} */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#10131b] border border-[#23252a]">
                  <div className="text-[11px] text-[#8a8f98]">
                    Upload a CSV to import leads &amp; use any column header as <code className="text-[#fcfdff] font-mono">{"{{column_name}}"}</code>
                  </div>
                  <label className="px-2.5 py-1.5 rounded-lg bg-[#141518] hover:bg-[#232836] border border-[#2d3344] text-[11px] font-medium text-[#fcfdff] flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#3b9eff]" />
                    <span>{isImportingCampaignCSV ? "Importing..." : "Import CSV"}</span>
                    <input
                      type="file"
                      accept=".csv"
                      className="hidden"
                      disabled={isImportingCampaignCSV}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          setIsImportingCampaignCSV(true);
                          const rawText = await file.text();
                          const firstLine = rawText.split(/\r?\n/)[0] || "";
                          const clientHeaders = firstLine
                            .replace(/^\uFEFF/, "")
                            .split(",")
                            .map((h) =>
                              h
                                .trim()
                                .replace(/^"|"$/g, "")
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "_")
                                .replace(/^_+|_+$/g, "")
                            )
                            .filter(Boolean);

                          const res = await importContactsCSV(file);
                          if (Array.isArray(res.emails) && res.emails.length > 0) {
                            setRecipientMode("custom");
                            setCustomEmailsText(res.emails.join(", "));
                          }
                          const mergedVars = Array.from(
                            new Set([
                              ...(Array.isArray(res.variables) ? res.variables : []),
                              ...clientHeaders,
                            ])
                          );
                          if (mergedVars.length > 0) {
                            setCsvImportVars(mergedVars);
                          }
                          const latestContacts = await fetchContacts().catch(() => []);
                          setContacts(latestContacts);
                          showNotice(`Imported ${res.imported} leads from CSV (${mergedVars.length} variables)`);
                        } catch (err: any) {
                          showNotice(err?.message || "CSV import failed");
                        } finally {
                          setIsImportingCampaignCSV(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>

                {csvImportVars.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[10px] text-[#8a8f98]">Click to insert variable:</span>
                    {csvImportVars.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setFormBody((prev) => `${prev}${prev ? " " : ""}{{${v}}}`)}
                        className="px-2 py-0.5 rounded bg-[#141518] hover:bg-[#23252a] border border-[#2d3344] text-[10px] font-mono text-[#3b9eff] cursor-pointer"
                      >
                        {`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                )}

                {/* Recipient Mode Tabs */}
                <div className="flex items-center gap-1 bg-[#141518] p-1 rounded-xl border border-[#23252a]">
                  <button
                    type="button"
                    onClick={() => setRecipientMode("custom")}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                      recipientMode === "custom"
                        ? "bg-[#fcfdff] text-black font-semibold shadow-sm"
                        : "text-[#8a8f98] hover:text-white"
                    }`}
                  >
                    Custom Email List
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipientMode("contacts")}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                      recipientMode === "contacts"
                        ? "bg-[#fcfdff] text-black font-semibold shadow-sm"
                        : "text-[#8a8f98] hover:text-white"
                    }`}
                  >
                    Contacts Directory ({contacts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecipientMode("tags")}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium transition-all ${
                      recipientMode === "tags"
                        ? "bg-[#fcfdff] text-black font-semibold shadow-sm"
                        : "text-[#8a8f98] hover:text-white"
                    }`}
                  >
                    Filter by Tag / Segment
                  </button>
                </div>

                {/* MODE A: CUSTOM EMAIL TEXTAREA */}
                {recipientMode === "custom" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                      <span>Paste or type recipient email addresses (comma, space, or newline separated):</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomEmailsText(
                            (prev) => (prev ? prev + "\n" : "") + "operator-test@your-domain.com"
                          )
                        }
                        className="text-[#fcfdff] hover:underline"
                      >
                        + Add Test Address
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={customEmailsText}
                      onChange={(e) => setCustomEmailsText(e.target.value)}
                      placeholder="lead1@acme.com&#10;cto@enterprise.io&#10;sarah.connor@cloudscale.net"
                      className="w-full bg-[#141518] border border-[#23252a] rounded-xl p-3 text-xs font-mono text-[#f7f8f8] focus:border-white/40/60 focus:outline-none leading-relaxed"
                    />
                  </div>
                )}

                {/* MODE B: SELECT CONTACTS DIRECTORY */}
                {recipientMode === "contacts" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#8a8f98]" />
                        <input
                          type="text"
                          placeholder="Search contacts by name, email, or company..."
                          value={contactSearch}
                          onChange={(e) => setContactSearch(e.target.value)}
                          className="w-full bg-[#141518] border border-[#23252a] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-[#62666d] focus:outline-none focus:border-white/40"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedContactIds.length === contacts.length) {
                            setSelectedContactIds([]);
                          } else {
                            setSelectedContactIds(contacts.map((c) => c.id || c.ID));
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#191d29] hover:bg-[#222838] border border-[#282f42] text-[11px] text-[#d0d6e0]"
                      >
                        {selectedContactIds.length === contacts.length ? "Deselect All" : "Select All"}
                      </button>
                    </div>

                    <div className="max-h-48 overflow-y-auto divide-y divide-[#141518] border border-[#23252a] rounded-xl bg-[#0e0f12]">
                      {filteredContacts.length === 0 ? (
                        <div className="p-4 text-center text-xs text-[#62666d]">No contacts found</div>
                      ) : (
                        filteredContacts.map((ct) => {
                          const id = ct.id || ct.ID;
                          const isChecked = selectedContactIds.includes(id);
                          return (
                            <label
                              key={id}
                              className="flex items-center gap-3 p-2.5 hover:bg-[#141518] cursor-pointer text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  if (isChecked) {
                                    setSelectedContactIds(selectedContactIds.filter((x) => x !== id));
                                  } else {
                                    setSelectedContactIds([...selectedContactIds, id]);
                                  }
                                }}
                                className="accent-white rounded"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-white truncate">{ct.name || "Unnamed Contact"}</div>
                                <div className="text-[10px] text-[#8a8f98] font-mono truncate">{ct.email}</div>
                              </div>
                              {ct.company && (
                                <span className="text-[10px] text-[#62666d] truncate">{ct.company}</span>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* MODE C: TAG / SEGMENT FILTER */}
                {recipientMode === "tags" && (
                  <div className="space-y-3">
                    <label className="text-[11px] text-[#8a8f98] block">
                      Select Contact Tag to Broadcast:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTag("all")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          selectedTag === "all"
                            ? "bg-[#fcfdff] text-black border-white/40 font-semibold"
                            : "bg-[#141518] text-[#8a8f98] border-[#23252a] hover:text-white"
                        }`}
                      >
                        All Subscribed ({contacts.length})
                      </button>
                      {allTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(tag)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            selectedTag === tag
                              ? "bg-[#fcfdff] text-black border-white/40 font-semibold"
                              : "bg-[#141518] text-[#8a8f98] border-[#23252a] hover:text-white"
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 3: TEMPLATES, EMAIL CONTENT & COMPLIANCE */}
              <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-[#f7f8f8] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#181d27] border border-[#2b3342] flex items-center justify-center text-[11px] font-mono text-[#fcfdff]">
                      3
                    </span>
                    Step 1: Initial Email &amp; Compliance Studio
                  </h3>
                  <span className="text-[10px] text-[#8a8f98]">Handlebars &amp; Liquid variables supported</span>
                </div>

                {/* Template Selector Dropdown */}
                <div className="bg-[#141518] p-3 rounded-xl border border-[#252a39] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                      <FileCode2 className="w-3.5 h-3.5 text-[#fcfdff]" />
                      Choose from Saved Templates:
                    </label>
                    <span className="text-[10px] text-[#8a8f98] font-mono">{templates.length} templates available</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={formTemplateId}
                      onChange={(e) => handleSelectTemplate(e.target.value)}
                      className="flex-1 min-w-0 bg-[#0d0e14] border border-[#23252a] rounded-lg px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                    >
                      <option value="">(None - Custom Blank Email)</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (v{t.version || 1} &bull; {t.variables?.length || 0} variables)
                        </option>
                      ))}
                    </select>
                    <SelectAddButton
                      onClick={() => openApp("templates")}
                      highlight={templates.length === 0}
                      title="Create Template in Templates"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#8a8f98] block mb-1">
                    Email Subject Line *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2026 Deliverability Index for {{company}}"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full bg-[#141518] border border-[#23252a] rounded-xl px-3 py-2 text-xs text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-medium text-[#8a8f98]">
                        Message Body
                      </label>
                      <div className="flex items-center bg-[#0e0f12] p-0.5 rounded-lg border border-[#23252a] text-[10px]">
                        <button
                          type="button"
                          onClick={() => setBodyEditorMode("html")}
                          className={`px-2 py-0.5 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                            bodyEditorMode === "html" ? "bg-[#23252a] text-[#fcfdff]" : "text-[#8a8f98] hover:text-[#fcfdff]"
                          }`}
                        >
                          <Code className="w-3 h-3" />
                          <span>HTML</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBodyEditorMode("rendered")}
                          className={`px-2 py-0.5 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                            bodyEditorMode === "rendered" ? "bg-[#23252a] text-[#fcfdff]" : "text-[#8a8f98] hover:text-[#fcfdff]"
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>Rendered</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBodyEditorMode("text")}
                          className={`px-2 py-0.5 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                            bodyEditorMode === "text" ? "bg-[#23252a] text-[#fcfdff]" : "text-[#8a8f98] hover:text-[#fcfdff]"
                          }`}
                        >
                          <Type className="w-3 h-3" />
                          <span>Text</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className="text-[10px] text-[#62666d] whitespace-nowrap">Tokens:</span>
                      {availableTokens.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => insertTokenAtCursor(tag)}
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 cursor-pointer ${
                            csvImportVars.includes(tag)
                              ? "bg-[#162033] text-[#3b9eff] border border-[#2b4269] hover:bg-[#1e2c45]"
                              : "bg-[#141518] text-[#fcfdff] hover:bg-[#202532]"
                          }`}
                        >
                          {`{{${tag}}}`}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setIsEditorExpanded(true)}
                        className="px-2 py-0.5 rounded bg-[#141518] hover:bg-[#23293a] border border-[#2d3344] text-[10px] text-[#fcfdff] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        title="Open Big HTML & Live Render Modal"
                      >
                        <Maximize2 className="w-3 h-3 text-[#3b9eff]" />
                        <span>Expand</span>
                      </button>
                    </div>
                  </div>

                  {/* Spintax Controls in Broadcast Modal */}
                  <div className="p-2.5 rounded-lg bg-[#0e0f12] border border-[#1d222e] mb-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] text-[#8a8f98] font-semibold flex items-center gap-1">
                          <Shuffle className="w-3 h-3 text-[#fcfdff]" />
                          Anti-Spam Spintax Permutations:
                        </span>
                        {countSpintaxVariations(formSubject + " " + formBody) > 1 ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-white/[0.1] text-[#fcfdff] border border-white/[0.2] font-mono font-bold flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            {countSpintaxVariations(formSubject + " " + formBody).toLocaleString()} unique combinations
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#62666d] font-mono">
                            Wrap {"{Option 1|Option 2}"} to spin
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleRerollSpintax}
                        className="px-2 py-0.5 rounded bg-[#181d29] hover:bg-[#232b3c] border border-[#2b354b] text-[#d0d6e0] hover:text-white text-[10px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Dices className="w-3 h-3 text-[#fcfdff]" />
                        <span>Spin Variant</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-[10px] text-[#62666d]">Insert Spintax:</span>
                      {SPINTAX_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setFormBody((prev) => prev + (prev.endsWith("\n") || prev === "" ? "" : " ") + p.snippet)}
                          className="px-1.5 py-0.5 rounded bg-[#141518] hover:bg-[#1a202d] border border-[#23293a] text-[10px] text-[#fcfdff] font-mono cursor-pointer"
                        >
                          + {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {bodyEditorMode === "html" ? (
                    <textarea
                      ref={bodyTextareaRef}
                      rows={8}
                      value={formBody}
                      onChange={(e) => setFormBody(e.target.value)}
                      placeholder="Compose HTML body with {Spintax|Phrasing} and {{variables}}..."
                      className="w-full bg-[#141518] border border-[#23252a] rounded-xl p-3 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none resize-y leading-relaxed"
                    />
                  ) : bodyEditorMode === "rendered" ? (
                    <div className="w-full min-h-[200px] max-h-[360px] overflow-y-auto bg-white text-[#111827] border border-[#23252a] rounded-xl p-4 text-xs leading-relaxed">
                      <div
                        dangerouslySetInnerHTML={{
                          __html: replaceVariables(
                            parseSpintax(formBody, String(spintaxSeed)),
                            (() => {
                              const firstEmail = finalRecipients[0];
                              const matched = contacts.find((c: any) =>
                                firstEmail ? c.email?.toLowerCase() === firstEmail.toLowerCase() : true
                              );
                              return {
                                first_name: matched?.name || "Alex",
                                name: matched?.name || "Alex",
                                email: matched?.email || firstEmail || "recipient@example.com",
                                company: matched?.company || "Acme Corp",
                                sender_name: formFromName || "Sender Team",
                                unsubscribe_url: formUnsubURL || "https://example.com/unsubscribe",
                                ...(matched?.custom_fields || {}),
                              };
                            })()
                          ),
                        }}
                      />
                    </div>
                  ) : (
                    <textarea
                      ref={bodyTextareaRef}
                      rows={8}
                      value={formBody.replace(/<[^>]+>/g, "")}
                      onChange={(e) => setFormBody(e.target.value)}
                      placeholder="Compose plain text body with {{variables}}..."
                      className="w-full bg-[#141518] border border-[#23252a] rounded-xl p-3 text-xs text-[#f7f8f8] font-sans focus:border-white/40/60 focus:outline-none resize-y leading-relaxed"
                    />
                  )}
                </div>

                {/* TRACKING & ANALYTICS SETTINGS */}
                <div className="p-3.5 rounded-xl bg-[#101218] border border-[#23252a] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-[#fcfdff] uppercase tracking-wider font-mono">
                        Tracking &amp; Attribution
                      </span>
                      <p className="text-[10px] text-[#8a8f98] mt-0.5">
                        Enable open pixel and verified link click tracking via your custom tracking domain.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#141518] border border-[#23252a] cursor-pointer">
                      <span className="text-xs text-[#d0d6e0]">Track Email Opens</span>
                      <input
                        type="checkbox"
                        checked={formTrackOpens}
                        onChange={(e) => setFormTrackOpens(e.target.checked)}
                        className="accent-[#27a644] w-4 h-4 cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#141518] border border-[#23252a] cursor-pointer">
                      <span className="text-xs text-[#d0d6e0]">Track Link Clicks</span>
                      <input
                        type="checkbox"
                        checked={formTrackClicks}
                        onChange={(e) => setFormTrackClicks(e.target.checked)}
                        className="accent-[#27a644] w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-[#8a8f98]">
                      Tracking Domain (e.g. track.yourdomain.com — leave blank to use primary domain)
                    </label>
                    <input
                      type="text"
                      value={formTrackingDomain}
                      onChange={(e) => setFormTrackingDomain(e.target.value)}
                      placeholder="track.yourdomain.com"
                      className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>
                </div>

                {/* DEDICATED CAMPAIGN FOOTER EDITOR */}
                <div className="p-3.5 rounded-xl bg-[#101218] border border-[#23252a] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-[#fcfdff] uppercase tracking-wider font-mono">
                        Email Footer Editor
                      </span>
                      <p className="text-[10px] text-[#8a8f98] mt-0.5">
                        Customize the footer appended to every email in this campaign.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormCustomFooter(
                            "<p>Sent by {{sender_name}} · Reply anytime or manage preferences below.</p>"
                          )
                        }
                        className="px-2 py-1 rounded-md bg-[#141518] hover:bg-[#23252a] border border-[#23252a] text-[10px] text-[#d0d6e0] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        + Outreach Preset
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormCustomFooter("")}
                        className="px-2 py-1 rounded-md bg-[#141518] hover:bg-[#23252a] border border-[#23252a] text-[10px] text-[#8a8f98] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-[#8a8f98]">Custom Footer HTML</label>
                    <textarea
                      rows={2}
                      value={formCustomFooter}
                      onChange={(e) => setFormCustomFooter(e.target.value)}
                      placeholder="<p>Thanks, {{sender_name}} — You received this because we thought it was relevant.</p>"
                      className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg p-2.5 text-xs text-white font-mono focus:outline-none resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono text-[#8a8f98]">Unsubscribe Link Text</label>
                      <input
                        type="text"
                        value={formUnsubText}
                        onChange={(e) => setFormUnsubText(e.target.value)}
                        placeholder="Click here to unsubscribe or update preferences"
                        className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono text-[#8a8f98]">Custom Unsubscribe URL (Optional)</label>
                      <input
                        type="text"
                        value={formUnsubURL}
                        onChange={(e) => setFormUnsubURL(e.target.value)}
                        placeholder="https://yourdomain.com/unsubscribe"
                        className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-[#8a8f98]">
                      Physical Postal Address (CAN-SPAM)
                    </label>
                    <input
                      type="text"
                      value={formCompanyAddress}
                      onChange={(e) => setFormCompanyAddress(e.target.value)}
                      placeholder="100 Enterprise Way, Suite 400, San Francisco, CA 94107"
                      className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>

                  {includeMTALabel && (
                    <label className="flex items-center gap-2 cursor-pointer text-[11px] text-[#d0d6e0]">
                      <input
                        type="checkbox"
                        checked={formEnableBranding}
                        onChange={(e) => setFormEnableBranding(e.target.checked)}
                        className="accent-white"
                      />
                      <span>Show &quot;Delivered via {businessName}&quot; attribution</span>
                    </label>
                  )}

                  {(formCustomFooter || formUnsubText || formCompanyAddress || (includeMTALabel && formEnableBranding)) && (
                    <div className="p-2.5 rounded-lg bg-[#0a0b0f] border border-[#1d2029] text-[11px] text-[#8a8f98] space-y-1">
                      <div className="text-[9px] font-mono uppercase text-[#62666d]">Footer Preview</div>
                      {formCustomFooter && (
                        <div className="text-[#d0d6e0]" dangerouslySetInnerHTML={{ __html: formCustomFooter }} />
                      )}
                      <div>
                        <span className="underline text-[#fcfdff]">{formUnsubText || "Unsubscribe"}</span>
                      </div>
                      {formCompanyAddress && <div className="text-[10px] text-[#62666d]">{formCompanyAddress}</div>}
                      {includeMTALabel && formEnableBranding && (
                        <div className="text-[10px] text-[#62666d]">Delivered via {businessName}</div>
                      )}
                    </div>
                  )}
                </div>

                {/* COLLAPSIBLE COMPLIANCE & LEGAL FOOTER STUDIO */}
                <div className="pt-2 border-t border-[#1b1e26]">
                  <button
                    type="button"
                    onClick={() => setShowComplianceStudio(!showComplianceStudio)}
                    className="flex items-center justify-between w-full text-xs font-semibold text-[#8a8f98] hover:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#27a644]" />
                      Compulsory Compliance Studio (CAN-SPAM · GDPR · CCPA · DPDP 2023)
                    </span>
                    <span>{showComplianceStudio ? "▲ Hide" : "▼ Expand"}</span>
                  </button>

                  {showComplianceStudio && (
                    <div className="mt-3 p-3.5 rounded-xl bg-[#0e0f12] border border-[#202533] space-y-3 animate-fadeIn">
                      {/* Updatable Global Regulations Engine */}
                      <div className="p-3 rounded-lg bg-[#0a0b10] border border-[#23252a] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-white">
                            Updatable Compliance Rules &amp; Footer Links
                          </span>
                          <div className="flex items-center gap-2">
                            {complianceSavedMsg && (
                              <span className="text-[10px] font-mono text-[#27a644]">{complianceSavedMsg}</span>
                            )}
                            <button
                              type="button"
                              onClick={handleSaveCompliancePolicy}
                              disabled={isSavingCompliance || !complianceCfg}
                              className="px-2.5 py-1 rounded bg-[#fcfdff] hover:bg-white text-black font-semibold text-[10px] cursor-pointer disabled:opacity-50"
                            >
                              {isSavingCompliance ? "Saving..." : "Save Policy"}
                            </button>
                          </div>
                        </div>

                        {complianceCfg && (
                          <>
                            <div className="grid grid-cols-2 gap-2 text-[10px]">
                              <label className="flex items-center justify-between p-2 rounded bg-[#0e0f12] border border-[#23252a] cursor-pointer">
                                <span className="text-[#d0d6e0]">Auto-Inject Footer Links</span>
                                <input
                                  type="checkbox"
                                  checked={complianceCfg.enforce_footer}
                                  onChange={(e) => setComplianceCfg({ ...complianceCfg, enforce_footer: e.target.checked })}
                                  className="accent-[#27a644]"
                                />
                              </label>
                              <label className="flex items-center justify-between p-2 rounded bg-[#0e0f12] border border-[#23252a] cursor-pointer">
                                <span className="text-[#d0d6e0]">Enforce RFC 8058 One-Click</span>
                                <input
                                  type="checkbox"
                                  checked={complianceCfg.enforce_one_click_rfc8058}
                                  onChange={(e) => setComplianceCfg({ ...complianceCfg, enforce_one_click_rfc8058: e.target.checked })}
                                  className="accent-[#27a644]"
                                />
                              </label>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[9px] font-mono text-[#8a8f98]">Subscribe Link Label (/subscribe)</label>
                                <input
                                  type="text"
                                  value={complianceCfg.subscribe_label}
                                  onChange={(e) => setComplianceCfg({ ...complianceCfg, subscribe_label: e.target.value })}
                                  className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded px-2 py-1 text-[11px] text-white focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-mono text-[#8a8f98]">CCPA / DPDP Label (/privacy-preferences)</label>
                                <input
                                  type="text"
                                  value={complianceCfg.privacy_portal_label}
                                  onChange={(e) => setComplianceCfg({ ...complianceCfg, privacy_portal_label: e.target.value })}
                                  className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded px-2 py-1 text-[11px] text-white focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] font-mono text-[#8a8f98]">Grievance / DPO Email</label>
                                <input
                                  type="email"
                                  value={complianceCfg.grievance_officer_email}
                                  onChange={(e) => setComplianceCfg({ ...complianceCfg, grievance_officer_email: e.target.value })}
                                  className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded px-2 py-1 text-[11px] text-white font-mono focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              {complianceCfg.rules.map((rule, idx) => (
                                <div key={rule.id} className="flex items-center justify-between gap-2 p-2 rounded bg-[#0e0f12] border border-[#23252a] text-[10px]">
                                  <div className="min-w-0 flex-1">
                                    <span className="font-mono text-[#ff2e88] mr-1.5">[{rule.regulation}]</span>
                                    <span className="text-[#f7f8f8] font-medium">{rule.label}</span>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <label className="flex items-center gap-1 text-[#8a8f98] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={rule.compulsory}
                                        onChange={(e) => {
                                          const next = [...complianceCfg.rules];
                                          next[idx] = { ...rule, compulsory: e.target.checked };
                                          setComplianceCfg({ ...complianceCfg, rules: next });
                                        }}
                                      />
                                      <span>Compulsory</span>
                                    </label>
                                    <label className="flex items-center gap-1 text-[#27a644] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={rule.enabled}
                                        onChange={(e) => {
                                          const next = [...complianceCfg.rules];
                                          next[idx] = { ...rule, enabled: e.target.checked };
                                          setComplianceCfg({ ...complianceCfg, rules: next });
                                        }}
                                      />
                                      <span>Active</span>
                                    </label>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={newRuleReg}
                                onChange={(e) => setNewRuleReg(e.target.value)}
                                placeholder="Regulation (e.g. UK PECR)"
                                className="w-36 bg-[#141518] border border-[#23252a] rounded px-2 py-1 text-[10px] text-white focus:outline-none"
                              />
                              <input
                                type="text"
                                value={newRuleLabel}
                                onChange={(e) => setNewRuleLabel(e.target.value)}
                                placeholder="New compliance rule requirement..."
                                className="flex-1 bg-[#141518] border border-[#23252a] rounded px-2 py-1 text-[10px] text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!newRuleReg.trim() || !newRuleLabel.trim()) return;
                                  setComplianceCfg({
                                    ...complianceCfg,
                                    rules: [
                                      ...complianceCfg.rules,
                                      {
                                        id: `rule-${Date.now()}`,
                                        regulation: newRuleReg.trim(),
                                        label: newRuleLabel.trim(),
                                        description: "Custom regulatory rule",
                                        compulsory: true,
                                        enabled: true,
                                      },
                                    ],
                                  });
                                  setNewRuleReg("");
                                  setNewRuleLabel("");
                                }}
                                className="px-2.5 py-1 rounded bg-[#23252a] hover:bg-[#2a3145] border border-[#343b52] text-white text-[10px] font-medium cursor-pointer"
                              >
                                + Add Rule
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#0e0f12] border border-[#1b1f2b]">
                        <div>
                          <div className="text-xs font-semibold text-white">One-Click Unsubscribe Support</div>
                          <div className="text-[11px] text-[#8a8f98]">Required by Gmail &amp; Yahoo for primary inbox delivery.</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={formEnableOneClick}
                          onChange={(e) => setFormEnableOneClick(e.target.checked)}
                          className="accent-[#27a644] w-4 h-4 cursor-pointer"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* TIMELINE CONNECTOR & AUTOMATED FOLLOW-UP STEPS */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-px h-6 bg-gradient-to-b from-[#23252a] to-white/40 ml-6" />
                  <span className="text-[10px] font-mono text-[#fcfdff] uppercase tracking-wider font-semibold">
                    &darr; Automated Cadence Timeline
                  </span>
                </div>

                {timelineSteps.map((step, idx) => (
                  <div
                    key={step.id || idx}
                    className="p-5 rounded-xl bg-[#0e0f12] border border-white/[0.2] space-y-4 relative shadow-lg shadow-black/40 animate-fadeIn"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-white/[0.12] border border-white/40 flex items-center justify-center text-[10px] font-mono text-[#fcfdff] font-bold">
                          {idx + 2}
                        </span>
                        <h4 className="font-bold text-sm text-white">
                          Step {idx + 2}: {step.title || "Automated Context Bump"}
                        </h4>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const updated = timelineSteps.filter((_, sIdx) => sIdx !== idx);
                          setTimelineSteps(updated);
                        }}
                        className="p-1 rounded-lg bg-[#141518] hover:bg-rose-950/40 text-[#8a8f98] hover:text-rose-400 transition-colors text-xs"
                        title="Remove Step"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* SENDER STICKINESS LOCK BADGE */}
                    <div className="p-2.5 rounded-xl bg-[#0a1410] border border-[#27a644]/40 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs">
                        <Lock className="w-3.5 h-3.5 text-[#27a644]" />
                        <span className="font-semibold text-[#27a644]">Sender Locked to Step 1 Origin (Thread Continuity Enforced)</span>
                      </div>
                      <span className="text-[10px] text-[#8a8f98] font-mono">Rotation Restricted</span>
                    </div>

                    {/* DELAY & TRIGGER SETTINGS */}
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] font-mono text-[#8a8f98]">Delay Wait Window</label>
                        <div className="flex items-center gap-1.5 mt-1">
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={step.delay_days}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              const updated = [...timelineSteps];
                              updated[idx].delay_days = val;
                              setTimelineSteps(updated);
                            }}
                            className="w-16 bg-[#141518] border border-[#23252a] rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                          />
                          <span className="text-xs text-[#d0d6e0]">Days later</span>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-mono text-[#8a8f98]">Send Days Filter</label>
                        <select
                          value={step.send_days || "business_days"}
                          onChange={(e: any) => {
                            const updated = [...timelineSteps];
                            updated[idx].send_days = e.target.value;
                            setTimelineSteps(updated);
                          }}
                          className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                        >
                          <option value="business_days">Business Days Only (Mon-Fri)</option>
                          <option value="all_days">All 7 Days</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-mono text-[#8a8f98]">Trigger Condition</label>
                        <select
                          value={step.trigger_condition}
                          onChange={(e: any) => {
                            const updated = [...timelineSteps];
                            updated[idx].trigger_condition = e.target.value;
                            setTimelineSteps(updated);
                          }}
                          className="w-full mt-1 bg-[#141518] border border-[#23252a] rounded-lg px-2 py-1.5 text-xs text-white font-mono focus:outline-none"
                        >
                          <option value="no_reply">If No Reply Received (Cold Outreach)</option>
                          <option value="no_open">If Not Opened</option>
                          <option value="opened_no_click">If Opened But No Click</option>
                          <option value="always">Always Send</option>
                        </select>
                      </div>
                    </div>

                    {/* THREADING TOGGLE */}
                    <div className="flex items-center justify-between p-2 rounded-lg bg-[#141518] border border-[#222736]">
                      <label className="flex items-center gap-2 text-xs text-[#d0d6e0] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={step.is_threaded_reply}
                          onChange={(e) => {
                            const updated = [...timelineSteps];
                            updated[idx].is_threaded_reply = e.target.checked;
                            setTimelineSteps(updated);
                          }}
                          className="accent-white"
                        />
                        <span>Send as Threaded Reply in same conversation (In-Reply-To / References)</span>
                      </label>
                      <span className="text-[10px] font-mono text-[#3b9eff]">Re: {formSubject || "Step 1 Subject"}</span>
                    </div>

                    {/* STEP BODY */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium text-[#8a8f98]">
                          Follow-up Message Body
                        </label>
                        <div className="flex items-center gap-1.5">
                          {["first_name", "company", "sender_name"].map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => {
                                const updated = [...timelineSteps];
                                updated[idx].body_html += ` {{${tag}}}`;
                                setTimelineSteps(updated);
                              }}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#141518] text-[#fcfdff] hover:bg-[#202532] cursor-pointer"
                            >
                              {`{{${tag}}}`}
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        rows={4}
                        value={step.body_html}
                        onChange={(e) => {
                          const updated = [...timelineSteps];
                          updated[idx].body_html = e.target.value;
                          setTimelineSteps(updated);
                        }}
                        className="w-full bg-[#141518] border border-[#23252a] rounded-xl p-3 text-xs text-[#f7f8f8] font-mono focus:border-white/40/60 focus:outline-none resize-none leading-relaxed"
                      />
                    </div>
                  </div>
                ))}

                {/* ADD STEP BUTTON */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const newStepNum = timelineSteps.length + 2;
                      const newStep: CampaignStep = {
                        id: `step-${newStepNum}`,
                        step_number: newStepNum,
                        title: `Automated Context Bump #${newStepNum - 1}`,
                        subject: `Re: ${formSubject || "Follow-up"}`,
                        body_html: "<p>Hi {{first_name}},</p><p>Quick follow-up on my note from earlier this week. Would you like to connect briefly?</p><p>Best,<br>{{sender_name}}</p>",
                        body_preview: "Quick follow-up on my note from earlier this week...",
                        delay_days: 3,
                        delay_hours: 0,
                        send_days: "business_days",
                        trigger_condition: "no_reply",
                        is_threaded_reply: true,
                        created_at: new Date().toISOString() as any,
                      };
                      setTimelineSteps([...timelineSteps, newStep]);
                      setPreviewStepNumber(newStepNum);
                    }}
                    className="w-full py-3 rounded-xl border-2 border-dashed border-[#23252a] hover:border-white/40/60 bg-[#0e0f12]/60 hover:bg-[#141518] text-xs font-semibold text-[#fcfdff] flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add Automated Follow-up Step (Timeline Step {timelineSteps.length + 2})</span>
                  </button>
                </div>
              </div>

              {/* CARD 4: DISPATCH SCHEDULE */}
              <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
                <span className="text-[11px] font-semibold text-[#8a8f98] uppercase tracking-wider font-mono">
                  Dispatch Schedule
                </span>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs text-[#d0d6e0] cursor-pointer">
                    <input
                      type="radio"
                      name="sched"
                      checked={formSchedule === "immediate"}
                      onChange={() => setFormSchedule("immediate")}
                      className="accent-white"
                    />
                    <span>Send Immediately via ZEVARG High-Speed Spool</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#d0d6e0] cursor-pointer">
                    <input
                      type="radio"
                      name="sched"
                      checked={formSchedule === "scheduled"}
                      onChange={() => setFormSchedule("scheduled")}
                      className="accent-white"
                    />
                    <span>Schedule for Specific Time</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right Column: Live Recipient Email Preview */}
            <div className="w-1/2 p-6 flex flex-col bg-[#07080b]">
              <div className="flex items-center justify-between pb-3 border-b border-[#23252a] mb-4">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#fcfdff]" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#8a8f98]">
                    Live Recipient Simulation Preview
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Step Selector for Preview */}
                  <div className="flex items-center bg-[#141518] rounded-lg p-0.5 border border-[#23252a] text-[10px] font-mono">
                    <button
                      type="button"
                      onClick={() => setPreviewStepNumber(1)}
                      className={`px-2 py-0.5 rounded transition-colors ${
                        previewStepNumber === 1
                          ? "bg-[#fcfdff] text-black font-bold"
                          : "text-[#8a8f98] hover:text-white"
                      }`}
                    >
                      Step 1 (Broadcast)
                    </button>
                    {timelineSteps.map((s, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => setPreviewStepNumber(sIdx + 2)}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          previewStepNumber === sIdx + 2
                            ? "bg-[#fcfdff] text-black font-bold"
                            : "text-[#8a8f98] hover:text-white"
                        }`}
                      >
                        Step {sIdx + 2} (Reply)
                      </button>
                    ))}
                  </div>

                  {/* Device Switcher */}
                  <div className="flex items-center bg-[#141518] rounded-lg p-0.5 border border-[#23252a] text-[11px]">
                    <button
                      onClick={() => setPreviewDevice("desktop")}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                        previewDevice === "desktop"
                          ? "bg-[#23252a] text-[#f7f8f8] font-medium"
                          : "text-[#8a8f98] hover:text-[#f7f8f8]"
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>Desktop</span>
                    </button>
                    <button
                      onClick={() => setPreviewDevice("mobile")}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                        previewDevice === "mobile"
                          ? "bg-[#23252a] text-[#f7f8f8] font-medium"
                          : "text-[#8a8f98] hover:text-[#f7f8f8]"
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Mobile</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Recipient Rotation Simulation Ticker */}
              {senderMode === "pool" && previewStepNumber === 1 && (
                <div className="mb-3 p-2.5 rounded-xl bg-[#10131c] border border-[#202738] text-[10px] font-mono flex items-center justify-between text-[#d0d6e0]">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#fcfdff]" />
                    <span>Live Rotation Simulator: Recipient 1 receives from <strong>Sarah Jenkins</strong> &bull; Recipient 2 receives from <strong>Alex Rivera</strong></span>
                  </span>
                  <span className="text-[#27a644]">Least Utilized Algorithm</span>
                </div>
              )}

              {previewStepNumber > 1 && (
                <div className="mb-3 p-2.5 rounded-xl bg-[#0d1612] border border-[#27a644]/40 text-[10px] font-mono flex items-center justify-between text-[#27a644]">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-[#27a644]" />
                    <span>Thread Continuity Enforced: Step {previewStepNumber} sends strictly from the original Step 1 mailbox</span>
                  </span>
                  <span>In-Reply-To Attached</span>
                </div>
              )}

              {/* Email Simulated Frame */}
              <div
                className={`mx-auto rounded-xl bg-[#0e0f12] border border-[#23252a] shadow-2xl overflow-hidden flex flex-col flex-1 ${
                  previewDevice === "mobile" ? "max-w-sm w-full" : "w-full"
                }`}
              >
                {/* Simulated Header */}
                <div className="p-4 border-b border-[#23252a] bg-[#141518] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#f7f8f8] truncate max-w-[320px]">
                      {previewStepNumber === 1
                        ? (formSubject || "Untitled Subject Line")
                        : `Re: ${formSubject || "Untitled Subject Line"}`}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                      SPF &amp; DKIM Valid
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#fcfdff] flex items-center justify-center font-bold text-[#0a0a0c] text-xs">
                        {senderMode === "pool" ? "S" : (formFromName[0] || "M")}
                      </div>
                      <div>
                        <div className="font-semibold text-xs text-[#f7f8f8]">
                          {senderMode === "pool" ? "Sarah Jenkins (Pool Sender)" : formFromName}
                        </div>
                        <div className="text-[10px] text-[#8a8f98] font-mono">
                          {senderMode === "pool" ? "sender@your-domain.com" : formFromEmail}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono text-[#8a8f98] block">To:</span>
                      <span className="text-[11px] text-white font-mono">
                        {finalRecipients.length > 0
                          ? `${finalRecipients[0]}${
                              finalRecipients.length > 1
                                ? ` (+${finalRecipients.length - 1} others)`
                                : ""
                            }`
                          : "No recipients chosen yet"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Simulated Body: Step 1 or Nested Reply */}
                <div className="p-5 flex-1 overflow-auto text-xs text-[#d0d6e0] leading-relaxed whitespace-pre-wrap font-sans space-y-4">
                  {previewStepNumber === 1 ? (
                    formBody ? (
                      <div
                        dangerouslySetInnerHTML={{
                          __html: replaceVariables(
                            parseSpintax(formBody, String(spintaxSeed)),
                            (() => {
                              const firstEmail = finalRecipients[0];
                              const matched = contacts.find((c: any) =>
                                firstEmail ? c.email?.toLowerCase() === firstEmail.toLowerCase() : true
                              );
                              return {
                                first_name: matched?.name || "Alex",
                                name: matched?.name || "Alex",
                                email: matched?.email || firstEmail || "recipient@example.com",
                                company: matched?.company || "Acme Corp",
                                sender_name: formFromName || "Sender Team",
                                unsubscribe_url: formUnsubURL || "https://example.com/unsubscribe",
                                ...(matched?.custom_fields || {}),
                              };
                            })()
                          ),
                        }}
                      />
                    ) : (
                      "Select a template or start typing message body to see preview..."
                    )
                  ) : (
                    /* Threaded Reply Simulation */
                    <div className="space-y-4">
                      {/* Active Reply Body */}
                      <div className="p-3.5 rounded-xl bg-[#141518] border border-white/[0.2] space-y-2">
                        <div className="text-[10px] font-mono text-[#fcfdff] font-semibold flex items-center gap-1">
                          <CornerDownRight className="w-3 h-3" /> Step {previewStepNumber} Threaded Reply Body:
                        </div>
                        <div
                          dangerouslySetInnerHTML={{
                            __html: timelineSteps[previewStepNumber - 2]?.body_html || "<p>Quick follow-up bump...</p>",
                          }}
                        />
                      </div>

                      {/* Quoted Previous Conversation */}
                      <div className="border-l-2 border-[#333a4c] pl-3 py-1 text-[#8a8f98] text-[11px] space-y-1">
                        <div className="font-mono text-[10px]">On Tue, Nov 17, Sarah Jenkins wrote:</div>
                        <div className="opacity-70 line-clamp-3" dangerouslySetInnerHTML={{ __html: formBody }} />
                      </div>
                    </div>
                  )}

                  {/* Custom Footer & Legal Postal Address Rendering */}
                  <div className="pt-4 border-t border-[#222736] space-y-2 text-[10px] text-[#8a8f98]">
                    {formCustomFooter && (
                      <div className="text-[#a0a6b5]" dangerouslySetInnerHTML={{ __html: formCustomFooter }} />
                    )}
                    <p className="text-[#fcfdff] underline cursor-pointer">{formUnsubText}</p>
                    {formCompanyAddress && <p className="text-[#62666d]">{formCompanyAddress}</p>}
                  </div>
                </div>

                {/* Simulated Footer (Only shown when MTA attribution is enabled) */}
                {formEnableBranding && (
                  <div className="p-3 border-t border-[#23252a] bg-[#0e0f12] text-[11px] text-[#8a8f98] flex items-center justify-between">
                    <span>Delivered via ZEVARG</span>
                    <span className="underline cursor-pointer">One-Click Unsubscribe</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : screenView === "inspect" && activeCampaign ? (
        <div className="flex-1 min-h-0 h-full flex flex-col overflow-hidden bg-[#08090b]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-[#0e0f12] border-b border-[#23252a] shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setScreenView("list");
                  router.push("/campaigns");
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1e2a] border border-[#23252a] text-[#d0d6e0] hover:text-[#f7f8f8] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="h-4 w-px bg-[#23252a]" />
              <div>
                <h2 className="font-bold text-sm text-[#f7f8f8]">{activeCampaign.name}</h2>
                <p className="text-[10px] text-[#8a8f98] font-mono">ID: {activeCampaign.id}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadCampaignAnalytics(activeCampaign.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1e2a] border border-[#23252a] text-xs font-medium text-[#d0d6e0] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={exportAnalyticsCSV}
                disabled={!analytics || analytics.recipients.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1a1e2a] border border-[#23252a] text-xs font-medium text-[#fcfdff] whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#3b9eff]" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={async (e) => {
                  await handleDispatch(activeCampaign, e);
                  await loadCampaignAnalytics(activeCampaign.id);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Dispatch Broadcast Now</span>
              </button>
            </div>
          </div>

          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6 max-w-6xl mx-auto w-full">
            {/* KPI Analytics Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                  <span>Dispatched</span>
                  <Send className="w-3.5 h-3.5 text-[#d0d6e0]" />
                </div>
                <p className="font-display text-2xl text-[#fcfdff] mt-1.5 font-mono tabular-nums">
                  {analytics?.sent ?? activeCampaign.sentCount ?? 0}
                </p>
                <p className="text-[10px] text-[#62666d] mt-0.5">
                  of {analytics?.total_recipients ?? activeCampaign.recipientCount} target(s)
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                  <span>Delivered</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#27a644]" />
                </div>
                <p className="font-display text-2xl text-[#27a644] mt-1.5 font-mono tabular-nums">
                  {analytics?.delivered ?? 0}
                </p>
                <p className="text-[10px] text-[#8a8f98] mt-0.5 font-mono">
                  {(analytics?.delivery_rate ?? 0).toFixed(1)}% rate
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                  <span>Opened</span>
                  <Eye className="w-3.5 h-3.5 text-[#3b9eff]" />
                </div>
                <p className="font-display text-2xl text-[#3b9eff] mt-1.5 font-mono tabular-nums">
                  {analytics?.opened ?? 0}
                </p>
                <p className="text-[10px] text-[#8a8f98] mt-0.5 font-mono">
                  {(analytics?.open_rate ?? 0).toFixed(1)}% open rate
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                  <span>Clicked</span>
                  <MousePointerClick className="w-3.5 h-3.5 text-[#ffc53d]" />
                </div>
                <p className="font-display text-2xl text-[#ffc53d] mt-1.5 font-mono tabular-nums">
                  {analytics?.clicked ?? 0}
                </p>
                <p className="text-[10px] text-[#8a8f98] mt-0.5 font-mono">
                  {(analytics?.click_rate ?? 0).toFixed(1)}% CTR
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a]">
                <div className="flex items-center justify-between text-[11px] text-[#8a8f98]">
                  <span>Failed / Bounced</span>
                  <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                </div>
                <p className="font-display text-2xl text-red-400 mt-1.5 font-mono tabular-nums">
                  {analytics?.failed ?? 0}
                </p>
                <p className="text-[10px] text-[#8a8f98] mt-0.5 font-mono">
                  {(analytics?.bounce_rate ?? 0).toFixed(1)}% bounce
                </p>
              </div>
            </div>

            {/* Graphs: Donut Breakdown + Gradient Area Line Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#fcfdff] flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-[#d0d6e0]" />
                    Delivery &amp; Engagement Breakdown
                  </span>
                  <span className="text-[11px] font-mono text-[#8a8f98]">
                    {activeCampaign.fromEmail}
                  </span>
                </div>
                <DonutPieChart
                  centerValue={`${(analytics?.open_rate ?? 0).toFixed(0)}%`}
                  centerLabel="Open Rate"
                  slices={[
                    { label: "Opened", value: analytics?.opened ?? 0, color: "#3b9eff" },
                    {
                      label: "Delivered (Unopened)",
                      value: Math.max(0, (analytics?.delivered ?? 0) - (analytics?.opened ?? 0)),
                      color: "#27a644",
                    },
                    { label: "Failed / Bounced", value: analytics?.failed ?? 0, color: "#eb5757" },
                  ]}
                />
              </div>

              <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#fcfdff] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-[#27a644]" />
                    Delivery &amp; Open Trend
                  </span>
                  <span className="text-[11px] font-mono text-[#8a8f98]">UTC</span>
                </div>
                <AreaLineChart
                  data={
                    analytics && analytics.timeline.length > 0
                      ? analytics.timeline.map((b) => ({
                          label: b.label,
                          primary: b.delivered,
                          secondary: b.opened,
                        }))
                      : [
                          { label: "Start", primary: 0, secondary: 0 },
                          { label: "Now", primary: analytics?.delivered ?? 0, secondary: analytics?.opened ?? 0 },
                        ]
                  }
                  primaryLabel="Delivered"
                  secondaryLabel="Opened"
                  primaryColor="#27a644"
                  secondaryColor="#3b9eff"
                  yAxisLabel="Messages"
                  xAxisLabel="Time (UTC)"
                  height={128}
                />
              </div>
            </div>

            {/* Per-Recipient Status & Engagement Table */}
            <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#23252a] flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold text-xs text-[#fcfdff]">
                  Recipient Delivery &amp; Open Log ({analytics?.recipients.length ?? 0})
                </h4>
                <div className="flex items-center gap-1">
                  {(["all", "opened", "delivered", "failed"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setAnalyticsFilter(f)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                        analyticsFilter === f
                          ? "bg-[#fcfdff] text-[#010102]"
                          : "bg-[#141518] text-[#8a8f98] hover:text-[#fcfdff]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#1d1f24] text-[10px] font-mono uppercase text-[#8a8f98] bg-[#111318]">
                      <th className="py-2.5 px-4">Recipient</th>
                      <th className="py-2.5 px-4">Sender</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Opens</th>
                      <th className="py-2.5 px-4">Clicks</th>
                      <th className="py-2.5 px-4">SMTP Response</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1a1c22]">
                    {(analytics?.recipients || [])
                      .filter((r) => {
                        if (analyticsFilter === "opened") return r.is_opened;
                        if (analyticsFilter === "delivered") return r.status === "delivered" || r.status === "waiting_to_send";
                        if (analyticsFilter === "failed") return r.status === "bounced" || r.status === "failed";
                        return true;
                      })
                      .map((r) => (
                        <tr key={r.message_id} className="hover:bg-[#14161c]">
                          <td className="py-2.5 px-4 font-mono text-[#fcfdff]">{r.email}</td>
                          <td className="py-2.5 px-4 font-mono text-[#8a8f98]">{r.sender}</td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-mono uppercase ${
                                r.is_opened
                                  ? "bg-[#3b9eff]/15 text-[#3b9eff]"
                                  : r.status === "bounced" || r.status === "failed"
                                  ? "bg-red-500/15 text-red-400"
                                  : "bg-[#27a644]/15 text-[#27a644]"
                              }`}
                            >
                              {r.is_opened ? "opened" : r.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[#d0d6e0]">{r.open_count}</td>
                          <td className="py-2.5 px-4 font-mono text-[#d0d6e0]">{r.click_count}</td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-[#8a8f98] max-w-xs truncate">
                            {r.response || "—"}
                          </td>
                        </tr>
                      ))}
                    {(!analytics || analytics.recipients.length === 0) && (
                      <tr>
                        <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#62666d]">
                          No dispatch events recorded for this campaign yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Content Preview */}
            <div className="p-5 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-2">
              <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Subject Line</span>
              <p className="text-sm font-semibold text-white">{activeCampaign.subject}</p>
              <div className="mt-3 p-4 rounded-lg bg-[#0b0c0f] border border-[#23252a] text-xs text-zinc-300 font-mono whitespace-pre-wrap">
                {activeCampaign.bodyPreview}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Universal Mode Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-[#08090b] border-b border-[#23252a] shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#06070a] border border-[#23252a] overflow-x-auto scrollbar-none max-w-full">
              <button
                type="button"
                onClick={() => setAppMode("campaigns")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  appMode === "campaigns"
                    ? "bg-[#fcfdff] text-[#0a0a0c]"
                    : "text-[#8a8f98] hover:text-[#f7f8f8]"
                }`}
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>Mass Broadcast Campaigns</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAppMode("cadence");
                  loadCadenceData();
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  appMode === "cadence"
                    ? "bg-[#fcfdff] text-[#0a0a0c]"
                    : "text-[#8a8f98] hover:text-[#f7f8f8]"
                }`}
              >
                <GitCommit className="w-3.5 h-3.5 shrink-0" />
                <span>Multi-Step Drip Cadence</span>
              </button>

              <button
                type="button"
                onClick={() => setAppMode("workflows")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  appMode === "workflows"
                    ? "bg-[#fcfdff] text-[#0a0a0c]"
                    : "text-[#8a8f98] hover:text-[#f7f8f8]"
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Sequence Workflows (Studio)</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0e0f12] border border-[#202532] text-[#8a8f98] whitespace-nowrap shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#27a644] shrink-0" />
                <span>MTA Status: ONLINE</span>
              </span>
            </div>
          </div>

          {/* VIEW A: AUTOMATED SEQUENCE WORKFLOWS */}
          {appMode === "workflows" ? (
            <div className="flex-1 flex flex-col overflow-hidden">
              <WorkflowsApp />
            </div>
          ) : appMode === "cadence" ? (
            /* VIEW: MULTI-STEP DRIP CADENCE STUDIO */
            <div className="flex-1 flex flex-col overflow-hidden bg-[#08090b]">
              {/* Top Header & Actions Strip */}
              <div className="flex items-center justify-between px-6 py-3.5 bg-[#0e0f12] border-b border-[#23252a] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
                      <GitCommit className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#f7f8f8]">Multi-Step Drip Cadence Engine</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1a0e1c] text-[#fcfdff] border border-white/[0.2] font-semibold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#fcfdff] animate-pulse" />
                          Auto-Stop On Reply Active
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8a8f98]">
                        Automated multi-touch outreach with thread-locked follow-ups that automatically halt when a lead responds.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCsvModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141518] hover:bg-[#1c2130] border border-[#2a3142] text-xs font-semibold text-[#f7f8f8] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#fcfdff]" />
                    <span>Import Leads (CSV)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTickCadence}
                    disabled={tickingCadence}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white disabled:opacity-50 text-[#0a0a0c] font-bold text-xs shadow-md shadow-black/70 transition-all cursor-pointer"
                  >
                    <Zap className={`w-3.5 h-3.5 ${tickingCadence ? "animate-spin" : ""}`} />
                    <span>{tickingCadence ? "Evaluating Schedule..." : "Advance Cadence (+1 Day)"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={loadCadenceData}
                    disabled={loadingCadence}
                    className="p-1.5 rounded-lg bg-[#141518] hover:bg-[#23252a] border border-[#242936] text-[#8a8f98] hover:text-[#f7f8f8] transition-colors cursor-pointer"
                    title="Refresh Cadence"
                  >
                    <Activity className={`w-3.5 h-3.5 ${loadingCadence ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>

              {/* Main Cadence Content Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Metrics Row */}
                <div className="grid grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Total Leads Enrolled</span>
                      <p className="text-xl font-bold text-white mt-1">
                        {sequenceStats ? sequenceStats.total_leads : sequenceLeadsList.length}
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-[#141518] border border-[#23252a] flex items-center justify-center text-[#fcfdff]">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Active in Cadence</span>
                      <p className="text-xl font-bold text-[#27a644] mt-1">
                        {sequenceStats ? sequenceStats.active_in_sequence : sequenceLeadsList.filter((l) => l.status === "active").length}
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-[#0d1f14] border border-[#27a644]/30 flex items-center justify-center text-[#27a644]">
                      <Play className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Replies Caught</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08] text-[#fcfdff] border border-white/[0.15]">Auto-Stopped</span>
                      </div>
                      <p className="text-xl font-bold text-[#fcfdff] mt-1">
                        {sequenceStats ? sequenceStats.replied_count : sequenceLeadsList.filter((l) => l.status === "replied").length}
                        <span className="text-xs text-[#8a8f98] font-normal ml-1.5">
                          ({sequenceStats ? sequenceStats.reply_rate.toFixed(1) : "0.0"}%)
                        </span>
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-[#26101f] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
                      <StopCircle className="w-4 h-4" />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[#8a8f98]">Completed Journey</span>
                      <p className="text-xl font-bold text-[#3b9eff] mt-1">
                        {sequenceStats ? sequenceStats.completed_count : sequenceLeadsList.filter((l) => l.status === "completed").length}
                      </p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-[#0d1726] border border-[#3b9eff]/30 flex items-center justify-center text-[#3b9eff]">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Dynamic Sequence Pipeline Cards & Editor */}
                <div className="p-5 rounded-xl bg-[#0d0f15] border border-[#1e2330] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <Layers className="w-4 h-4 text-[#fcfdff]" />
                      <h3 className="font-bold text-xs uppercase tracking-wider text-white">Active Sequence Workflow:</h3>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={activeSequenceCampaign?.id || ""}
                          onChange={(e) => {
                            setSelectedSequenceCampaignId(e.target.value);
                            setIsEditingSequence(false);
                          }}
                          className="bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus:border-white/40"
                        >
                          {campaigns.length === 0 && (
                            <option value="" disabled>No campaigns — click + to create</option>
                          )}
                          {campaigns.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({1 + (c.steps?.length || 0)} steps)
                            </option>
                          ))}
                        </select>
                        <SelectAddButton
                          onClick={() => {
                            setAppMode("campaigns");
                            handleOpenCreateScreen();
                          }}
                          highlight={campaigns.length === 0}
                          title="Create New Campaign / Drip Sequence"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {activeSequenceCampaign && (
                        <>
                          <span className="text-[11px] font-mono text-[#8a8f98]">
                            {1 + ((isEditingSequence ? editingSequenceSteps : activeSequenceCampaign.steps || []).length)} Total Steps &bull;{" "}
                            {(isEditingSequence ? editingSequenceSteps : activeSequenceCampaign.steps || []).reduce(
                              (acc: number, s: any) => acc + (Number(s.delay_days) || 0),
                              0
                            )}{" "}
                            Days Timeline
                          </span>
                          <button
                            type="button"
                            onClick={handleAddInlineSequenceStep}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161a24] hover:bg-[#ff2e88] border border-[#2a3142] hover:border-[#ff2e88] text-[11px] font-semibold text-white transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Step</span>
                          </button>
                          {!isEditingSequence ? (
                            <button
                              type="button"
                              onClick={openSequenceEditor}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141518] hover:bg-[#1c2130] border border-[#23252a] text-[11px] font-semibold text-[#d0d6e0] transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit Steps</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleSaveSequenceSteps}
                              disabled={savingSequenceSteps}
                              className="flex items-center gap-1 px-3 py-1 rounded-lg bg-[#27a644] hover:bg-[#2ec450] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              <span>{savingSequenceSteps ? "Saving..." : "Save Sequence"}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {!activeSequenceCampaign ? (
                    <div className="p-8 rounded-xl bg-[#0e0f12] border border-dashed border-[#23252a] text-center space-y-2">
                      <p className="text-xs text-[#8a8f98]">No campaigns or drip sequences configured yet.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setAppMode("campaigns");
                          handleOpenCreateScreen();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff2e88] hover:bg-[#ff52a8] text-white text-xs font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create First Drip Sequence</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Live Pipeline Flow */}
                      <div className="flex items-stretch gap-3 overflow-x-auto pb-2 pt-1">
                        {/* Step 1: Initial Campaign Touch */}
                        <div className="min-w-[230px] flex-1 p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.08] text-[#fcfdff] font-bold">STEP 1</span>
                            <span className="text-[10px] text-[#8a8f98] font-mono">Day 0 (Initial)</span>
                          </div>
                          <h4 className="font-semibold text-xs text-white truncate" title={activeSequenceCampaign.subject}>
                            {activeSequenceCampaign.subject || activeSequenceCampaign.name}
                          </h4>
                          <p className="text-[11px] text-[#8a8f98] line-clamp-2">
                            {activeSequenceCampaign.bodyPreview || "Initial outreach message"}
                          </p>
                          <div className="pt-1 flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                            <span className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                              {activeSequenceCampaign.fromEmail || "Configured Sender"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setAppMode("campaigns");
                                handleOpenEditScreen(activeSequenceCampaign);
                              }}
                              className="text-[#3b9eff] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>

                        {(isEditingSequence ? editingSequenceSteps : activeSequenceCampaign.steps || []).map(
                          (step: any, idx: number) => {
                            const cumDays = (isEditingSequence ? editingSequenceSteps : activeSequenceCampaign.steps || [])
                              .slice(0, idx + 1)
                              .reduce((acc: number, s: any) => acc + (Number(s.delay_days) || 0), 0);
                            return (
                              <React.Fragment key={idx}>
                                <div className="min-w-[125px] flex flex-col items-center justify-center text-center p-2.5 rounded-lg bg-[#0e0f12] border border-dashed border-[#23252a] shrink-0">
                                  <Clock className="w-4 h-4 text-[#8a8f98] mb-1" />
                                  <span className="text-[10px] font-mono text-zinc-300 font-semibold">
                                    Wait {step.delay_days || 0} Day{Number(step.delay_days) === 1 ? "" : "s"}
                                  </span>
                                  <span className="text-[9px] text-[#fcfdff] font-medium leading-tight mt-0.5">
                                    {step.trigger_condition === "no_reply"
                                      ? "Auto-halts if replied"
                                      : step.trigger_condition === "no_open"
                                      ? "If not opened"
                                      : step.trigger_condition === "opened_no_click"
                                      ? "Opened, no click"
                                      : "Always send"}
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5 text-[#8a8f98] mt-1" />
                                </div>

                                <div className="min-w-[230px] flex-1 p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#3b9eff]/10 text-[#3b9eff] font-bold">
                                      STEP {idx + 2}
                                    </span>
                                    <span className="text-[10px] text-[#8a8f98] font-mono">
                                      Day {cumDays}
                                    </span>
                                  </div>
                                  <h4 className="font-semibold text-xs text-white truncate" title={step.subject}>
                                    {step.subject || `Follow-up Step ${idx + 2}`}
                                  </h4>
                                  <p className="text-[11px] text-[#8a8f98] line-clamp-2">
                                    {(step.body_html || "").replace(/<[^>]*>/g, " ").trim() || "Threaded follow-up content"}
                                  </p>
                                  <div className="pt-1 flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                                    <span className="flex items-center gap-1">
                                      <Lock className="w-3 h-3 text-[#3b9eff]" />
                                      {step.send_days === "all_days" ? "All 7 Days" : "Mon–Fri"}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={openSequenceEditor}
                                      className="text-[#3b9eff] hover:underline cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                  </div>
                                </div>
                              </React.Fragment>
                            );
                          }
                        )}
                      </div>

                      {/* Inline Drip Step Editor */}
                      {isEditingSequence && (
                        <div className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                              Configure Follow-Up Steps ({editingSequenceSteps.length})
                            </h4>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setIsEditingSequence(false)}
                                className="px-2.5 py-1 rounded bg-[#141518] text-[#8a8f98] hover:text-white text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveSequenceSteps}
                                disabled={savingSequenceSteps}
                                className="px-3 py-1 rounded bg-[#27a644] hover:bg-[#2ec450] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                {savingSequenceSteps ? "Saving..." : "Save Steps"}
                              </button>
                            </div>
                          </div>

                          {editingSequenceSteps.length === 0 ? (
                            <p className="text-xs text-[#8a8f98]">
                              No follow-up steps yet. Click <strong className="text-white">+ Add Step</strong> above to add one.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {editingSequenceSteps.map((step, idx) => (
                                <div key={idx} className="p-3.5 rounded-xl bg-[#0c0e14] border border-[#232734] space-y-2.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-mono font-bold text-[#3b9eff]">
                                      FOLLOW-UP STEP {idx + 2}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingSequenceSteps(editingSequenceSteps.filter((_, sIdx) => sIdx !== idx))
                                      }
                                      className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" /> Remove
                                    </button>
                                  </div>

                                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                                    <div>
                                      <label className="text-[10px] font-mono text-[#8a8f98] block mb-1">Delay (Days)</label>
                                      <input
                                        type="number"
                                        min={1}
                                        max={90}
                                        value={step.delay_days}
                                        onChange={(e) => {
                                          const next = [...editingSequenceSteps];
                                          next[idx] = { ...next[idx], delay_days: Number(e.target.value) || 1 };
                                          setEditingSequenceSteps(next);
                                        }}
                                        className="w-full bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[10px] font-mono text-[#8a8f98] block mb-1">Trigger Condition</label>
                                      <select
                                        value={step.trigger_condition}
                                        onChange={(e) => {
                                          const next = [...editingSequenceSteps];
                                          next[idx] = { ...next[idx], trigger_condition: e.target.value as any };
                                          setEditingSequenceSteps(next);
                                        }}
                                        className="w-full bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                                      >
                                        <option value="no_reply">If No Reply (Auto-Halt)</option>
                                        <option value="no_open">If Not Opened</option>
                                        <option value="opened_no_click">If Opened, No Click</option>
                                        <option value="always">Always Send</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="text-[10px] font-mono text-[#8a8f98] block mb-1">Send Days</label>
                                      <select
                                        value={step.send_days || "business_days"}
                                        onChange={(e) => {
                                          const next = [...editingSequenceSteps];
                                          next[idx] = { ...next[idx], send_days: e.target.value as any };
                                          setEditingSequenceSteps(next);
                                        }}
                                        className="w-full bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                                      >
                                        <option value="business_days">Mon–Fri Only</option>
                                        <option value="all_days">All 7 Days</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="text-[10px] font-mono text-[#8a8f98] block mb-1">Subject Line</label>
                                      <input
                                        type="text"
                                        value={step.subject}
                                        onChange={(e) => {
                                          const next = [...editingSequenceSteps];
                                          next[idx] = { ...next[idx], subject: e.target.value };
                                          setEditingSequenceSteps(next);
                                        }}
                                        className="w-full bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                                      />
                                    </div>
                                  </div>

                                  <div>
                                    <label className="text-[10px] font-mono text-[#8a8f98] block mb-1">Body HTML / Text</label>
                                    <textarea
                                      rows={3}
                                      value={step.body_html}
                                      onChange={(e) => {
                                        const next = [...editingSequenceSteps];
                                        next[idx] = { ...next[idx], body_html: e.target.value };
                                        setEditingSequenceSteps(next);
                                      }}
                                      className="w-full bg-[#141518] border border-[#23252a] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Live Sequence Leads Table */}
                <div className="rounded-xl bg-[#0e0f12] border border-[#23252a] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#23252a] flex items-center justify-between bg-[#0e0f12]">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#fcfdff]" />
                      <h4 className="font-bold text-xs uppercase tracking-wider text-white">Live Enrolled Leads Progression</h4>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181d28] text-[#8a8f98] border border-[#23252a]">
                        {sequenceLeadsList.length} Leads Tracked
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-[11px] text-[#8a8f98]">
                        Tip: Click <strong className="text-[#fcfdff]">"Simulate Reply"</strong> on any active lead to test instant auto-halt!
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#23252a] bg-[#0b0c0f] text-[#8a8f98] font-mono text-[11px]">
                          <th className="py-3 px-4">Lead Email / Contact</th>
                          <th className="py-3 px-4">Company</th>
                          <th className="py-3 px-4">Current Step</th>
                          <th className="py-3 px-4">Pinned Mailbox</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Next Due Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#141518]">
                        {sequenceLeadsList.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-10 text-[#8a8f98]">
                              No leads currently enrolled in this cadence. Click "Import Leads (CSV)" above to add prospects.
                            </td>
                          </tr>
                        ) : (
                          sequenceLeadsList.map((lead) => (
                            <tr key={lead.id} className="hover:bg-[#141518]/80 transition-colors">
                              <td className="py-3 px-4">
                                <div className="font-medium text-white">{lead.first_name ? `${lead.first_name} (${lead.email})` : lead.email}</div>
                                <div className="text-[10px] text-[#8a8f98] font-mono">Enrolled {new Date(lead.created_at).toLocaleDateString()}</div>
                              </td>
                              <td className="py-3 px-4 text-zinc-300 font-medium">
                                {lead.company || "Enterprise Corp"}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs text-white font-semibold">Step {lead.current_step} of {lead.total_steps}</span>
                                  <div className="w-16 h-1.5 rounded-full bg-[#1e2330] overflow-hidden">
                                    <div
                                      className={`h-full ${lead.status === "replied" ? "bg-[#fcfdff]" : lead.status === "completed" ? "bg-[#3b9eff]" : "bg-[#27a644]"}`}
                                      style={{ width: `${(lead.current_step / lead.total_steps) * 100}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-zinc-400 font-mono text-[11px]">
                                {lead.pinned_sender_email || "sarah.connor@acme-corp.com"}
                              </td>
                              <td className="py-3 px-4">
                                {lead.status === "active" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0d1f14] text-[#27a644] border border-[#27a644]/30 font-semibold text-[10px]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#27a644] animate-pulse" />
                                    Active Cadence
                                  </span>
                                ) : lead.status === "replied" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#26101f] text-[#fcfdff] border border-white/[0.2] font-semibold text-[10px]">
                                    <StopCircle className="w-3 h-3 text-[#fcfdff]" />
                                    Replied & Auto-Halted
                                  </span>
                                ) : lead.status === "completed" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0d1726] text-[#3b9eff] border border-[#3b9eff]/30 font-semibold text-[10px]">
                                    <CheckCircle2 className="w-3 h-3 text-[#3b9eff]" />
                                    Completed
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141518] text-[#8a8f98] border border-[#23252a] font-semibold text-[10px]">
                                    {lead.status}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-zinc-400 font-mono text-[11px]">
                                {lead.status === "replied" ? (
                                  <span className="text-[#8a8f98] line-through">Stopped</span>
                                ) : lead.status === "completed" ? (
                                  <span className="text-[#8a8f98]">End of Flow</span>
                                ) : (
                                  new Date(lead.next_step_due_at).toLocaleDateString() + " " + new Date(lead.next_step_due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {lead.status === "active" ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSimulateReply(lead.email)}
                                    className="px-2.5 py-1 rounded bg-[#1f1523] hover:bg-white/[0.12] border border-white/[0.2] text-[#fcfdff] font-semibold text-[10px] transition-all cursor-pointer"
                                  >
                                    Simulate Reply
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-[#62666d] font-mono">No action</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* VIEW C: CAMPAIGNS DIRECTORY LIST */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* List Header */}
              <div className="flex items-center justify-between px-5 py-3.5 bg-[#0b0c0f] border-b border-[#1f232d] shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-[#fcfdff]" />
                <span className="font-semibold text-sm text-[#f7f8f8]">Campaign Broadcast Operations</span>
                <span className="text-[10px] text-[#8a8f98] font-mono px-2 py-0.5 rounded-full bg-[#141518] border border-[#23252a]">
                  {campaigns.length} total
                </span>
              </div>

              <div className="h-4 w-px bg-[#23252a] hidden sm:block" />

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8a8f98] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search campaigns, audience..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[#0e0f12] border border-[#23252a] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#f7f8f8] placeholder-[#555a66] focus:outline-none focus:border-white/[0.35] w-60"
                />
              </div>
            </div>

            <button
              onClick={handleOpenCreateScreen}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold text-xs shadow-md shadow-black/70 transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Campaign</span>
            </button>
          </div>

          {/* Table / Cards */}
          <div className="flex-1 overflow-auto p-5 space-y-3">
            {filteredCampaigns.length === 0 ? (
              <div className="p-16 text-center text-[#8a8f98]">
                <Send className="w-12 h-12 mx-auto text-[#2b3040] mb-3" />
                <p className="font-medium text-[#d0d6e0] text-sm">No campaigns match your search</p>
                <p className="text-xs mt-1 text-[#62666d]">
                  Click "Create Campaign" to compose your first broadcast.
                </p>
              </div>
            ) : (
              filteredCampaigns.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    setActiveCampaign(c);
                    setScreenView("inspect");
                    loadCampaignAnalytics(c.id);
                    router.push(`/campaigns/${encodeURIComponent(c.id)}`);
                  }}
                  className="p-4 rounded-xl bg-[#0e0f12] border border-[#23252a] hover:border-[#384055] hover:bg-[#141518] transition-all cursor-pointer shadow-lg shadow-black/40 group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#f7f8f8] text-sm truncate group-hover:text-[#fcfdff] transition-colors">
                          {c.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono capitalize border ${
                            c.status === "sending"
                              ? "bg-amber-500/15 border-amber-500/30 text-amber-400"
                              : c.status === "completed"
                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                              : "bg-zinc-700/20 border-zinc-600/30 text-zinc-400"
                          }`}
                        >
                          {c.status}
                        </span>
                        {c.templateId && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181d2a] text-[#fcfdff] border border-[#2b334a]">
                            Template Linked
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#8a8f98] truncate">{c.subject}</div>

                      <div className="flex items-center gap-3 text-[11px] text-[#62666d] pt-1">
                        <span>From: <strong className="text-zinc-300">{c.fromEmail}</strong></span>
                        <span>•</span>
                        <span>Audience: <strong className="text-zinc-300">{c.audience}</strong></span>
                        <span>•</span>
                        <span>Recipients: <strong className="text-[#fcfdff]">{c.recipientCount}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 border-l border-[#23252a] pl-4">
                      <button
                        onClick={(e) => handleDispatch(c, e)}
                        title="Dispatch Campaign"
                        className="p-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-[#fcfdff] border border-white/[0.2] transition-all"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => handleOpenEditScreen(c, e)}
                        title="Edit Campaign"
                        className="p-2 rounded-lg bg-[#141518] hover:bg-[#1c2130] text-zinc-300 hover:text-white border border-[#242938] transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (confirm(`Delete campaign "${c.name}"?`)) {
                            await deleteCampaign(c.id);
                            await loadData();
                          }
                        }}
                        title="Delete Campaign"
                        className="p-2 rounded-lg hover:bg-rose-500/10 text-zinc-500 hover:text-rose-400 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )}

      {/* PLAYBOOK DIRECTORY MODAL */}
      {showPlaybookModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-[#0f1117] border border-[#23252a] shadow-2xl p-6 space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#23252a]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Sequence Playbooks Directory</h3>
                  <p className="text-[11px] text-[#8a8f98]">
                    Pre-made battle-tested outreach and lifecycle templates with pre-configured timeline steps.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPlaybookModal(false)}
                className="text-[#8a8f98] hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {playbooks.map((pb) => (
                <div
                  key={pb.id}
                  className="p-4 rounded-xl bg-[#0e0f12] border border-[#222736] hover:border-white/[0.25] transition-all flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-xs text-white">{pb.name}</h4>
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#181d28] text-[#3b9eff] border border-[#3b9eff]/30 font-semibold uppercase">
                        {pb.category.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8a8f98]">{pb.description}</p>
                    <div className="flex items-center gap-3 pt-1 text-[10px] font-mono text-[#62666d]">
                      <span>{pb.steps.length} Timeline Steps</span>
                      <span>&bull;</span>
                      <span>Target: {pb.target_audience}</span>
                      <span>&bull;</span>
                      <span>~{pb.estimated_days} Day Cadence</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (pb.steps && pb.steps.length > 0) {
                        setFormName(pb.name);
                        setFormSubject(pb.steps[0].subject);
                        setFormBody(pb.steps[0].body_html);
                        if (pb.steps.length > 1) {
                          setTimelineSteps(pb.steps.slice(1));
                        } else {
                          setTimelineSteps([]);
                        }
                      }
                      setShowPlaybookModal(false);
                      showNotice(`Loaded sequence playbook: "${pb.name}"`);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-black font-semibold text-xs transition-all shadow-md shadow-black/70 shrink-0 cursor-pointer"
                  >
                    Load Sequence
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CSV / PASTE IMPORT MODAL */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl bg-[#0f1117] border border-[#23252a] shadow-2xl p-6 space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#23252a]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Import & Enroll Leads</h3>
                  <p className="text-[11px] text-[#8a8f98]">
                    Paste CSV or comma-separated leads (Email, First Name, Company) to start cadence.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCsvModal(false)}
                className="text-[#8a8f98] hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEnrollCsv} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#8a8f98]">
                    CSV Data <span className="font-mono text-[10px] text-[#62666d]">(Any column headers: email, first_name, company, ...)</span>
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-[#141518] hover:bg-[#232836] border border-[#2d3344] text-[11px] font-medium text-[#fcfdff] flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3 h-3 text-[#3b9eff]" />
                    <span>Upload .csv</span>
                    <input
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const text = await file.text();
                          setCsvText(text);
                          await importContactsCSV(file).catch(() => null);
                        } finally {
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="elena.rostova@cloudscale.io,Elena,CloudScale"
                  className="w-full bg-[#141518] border border-[#23252a] rounded-xl p-3 text-xs text-[#f7f8f8] font-mono leading-relaxed focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#23252a]">
                <span className="text-[11px] text-[#8a8f98] font-mono">
                  Auto-deduplicated & syntax validated
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCsvModal(false)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#23252a] text-xs text-[#8a8f98] hover:text-[#f7f8f8] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={enrollingLeads}
                    className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white disabled:opacity-50 text-black font-bold text-xs shadow-md shadow-black/70 transition-all cursor-pointer"
                  >
                    {enrollingLeads ? (
                      <>
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        <span>Enrolling...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Enroll Leads Now</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BIG EXPANDED HTML & RENDER MODAL */}
      {isEditorExpanded && (
        <div
          onClick={() => setIsEditorExpanded(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl h-[88vh] rounded-xl bg-[#0e0f12] border border-[#23252a] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#23252a] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3">
                <Code className="w-4 h-4 text-[#3b9eff]" />
                <span className="font-display text-sm text-[#fcfdff] tracking-wider">
                  HTML &amp; LIVE RENDER COMPOSER
                </span>
                <div className="flex items-center bg-[#141519] p-0.5 rounded-lg border border-[#23252a] text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBodyEditorMode("html")}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      bodyEditorMode === "html" ? "bg-[#23252a] text-[#fcfdff]" : "text-[#8a8f98]"
                    }`}
                  >
                    HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodyEditorMode("text")}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      bodyEditorMode === "text" ? "bg-[#23252a] text-[#fcfdff]" : "text-[#8a8f98]"
                    }`}
                  >
                    Text
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditorExpanded(false)}
                className="px-3 py-1.5 rounded-lg bg-[#fcfdff] text-[#010102] text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>

            <div className="px-5 py-2 border-b border-[#1d1f24] bg-[#111216] flex items-center gap-1.5 flex-wrap shrink-0">
              <span className="text-[10px] text-[#8a8f98] font-mono">Insert Token:</span>
              {availableTokens.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => insertTokenAtCursor(tag)}
                  className={`text-[10px] font-mono px-2 py-0.5 rounded cursor-pointer ${
                    csvImportVars.includes(tag)
                      ? "bg-[#162033] text-[#3b9eff] border border-[#2b4269]"
                      : "bg-[#141518] text-[#fcfdff]"
                  }`}
                >
                  {`{{${tag}}}`}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#23252a]">
              <div className="flex flex-col min-h-0 p-4 bg-[#0b0c0f]">
                <div className="text-[10px] font-mono uppercase text-[#8a8f98] mb-2">
                  {bodyEditorMode === "text" ? "Plain Text Editor" : "HTML Source Editor"}
                </div>
                <textarea
                  ref={bodyTextareaRef}
                  value={bodyEditorMode === "text" ? formBody.replace(/<[^>]+>/g, "") : formBody}
                  onChange={(e) => setFormBody(e.target.value)}
                  className="flex-1 w-full bg-[#121318] border border-[#23252a] rounded-lg p-3 text-xs text-[#fcfdff] font-mono focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="flex flex-col min-h-0 p-4 bg-[#0e0f12]">
                <div className="text-[10px] font-mono uppercase text-[#8a8f98] mb-2">
                  Live Rendered Email (with Variable Injection)
                </div>
                <div className="flex-1 overflow-y-auto rounded-lg bg-white text-[#111827] p-5 text-xs leading-relaxed">
                  <div
                    dangerouslySetInnerHTML={{
                      __html: replaceVariables(
                        parseSpintax(formBody, String(spintaxSeed)),
                        (() => {
                          const firstEmail = finalRecipients[0];
                          const matched = contacts.find((c: any) =>
                            firstEmail ? c.email?.toLowerCase() === firstEmail.toLowerCase() : true
                          );
                          return {
                            first_name: matched?.name || "Alex",
                            name: matched?.name || "Alex",
                            email: matched?.email || firstEmail || "recipient@example.com",
                            company: matched?.company || "Acme Corp",
                            sender_name: formFromName || "Sender Team",
                            unsubscribe_url: formUnsubURL || "https://example.com/unsubscribe",
                            ...(matched?.custom_fields || {}),
                          };
                        })()
                      ),
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

</div>
);
};
