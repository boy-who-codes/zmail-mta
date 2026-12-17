"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  fetchTemplates,
  fetchIPPools,
  fetchDomains,
  fetchContacts,
  importContactsCSV,
  injectMessage,
  fetchWorkflows,
  saveWorkflow,
  deleteWorkflow,
  executeWorkflow,
  triggerWorkflowEvent,
  testWorkflowStep,
  WorkflowExecutionLogResult,
} from "../../lib/api";
import { Template } from "../../types/os";
import { useWindowManager } from "../../context/WindowManagerContext";
import { SelectAddButton } from "../ui/SelectAddButton";
import {
  GitBranch,
  Folder,
  FolderPlus,
  Plus,
  Play,
  Pause,
  Trash2,
  Copy,
  ChevronRight,
  Clock,
  Mail,
  Zap,
  Split,
  Tag,
  Settings2,
  ArrowLeft,
  CheckCircle2,
  Search,
  ExternalLink,
  Edit2,
  X,
  FileText,
  Sliders,
  Layers,
  ChevronDown,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Activity,
  Terminal,
  ShieldAlert,
  Inbox,
  Send,
  HelpCircle,
  Eye,
  Check,
  FileCode2,
  Undo2,
  Redo2,
  Upload,
} from "lucide-react";

export interface N8nNode {
  id: string;
  type: "trigger" | "email" | "delay" | "condition" | "action" | "end";
  category: string;
  title: string;
  subtitle: string;
  icon: string;
  x: number;
  y: number;
  status?: "success" | "running" | "idle" | "error";
  runsCount: number;
  config: {
    sender?: string;
    subject?: string;
    template?: string;
    waitHours?: number;
    waitDays?: number;
    businessWindowOnly?: boolean;
    conditionType?: string;
    timeoutHours?: number;
    tag?: string;
    stopOnReply?: boolean;
    trackOpens?: boolean;
    trackClicks?: boolean;
    [key: string]: any;
  };
}

export interface N8nConnection {
  id: string;
  from: string;
  to: string;
  fromOutput?: "main" | "true" | "false";
}

export interface WorkflowItem {
  id: string;
  name: string;
  folderId: string;
  folderName: string;
  status: "active" | "paused" | "draft";
  version: string;
  trigger: string;
  stepCount: number;
  lastEdited: string;
  activeExecutions: number;
  nodes: N8nNode[];
  connections: N8nConnection[];
}

export interface WorkflowFolder {
  id: string;
  name: string;
  count: number;
}

const INITIAL_FOLDERS: WorkflowFolder[] = [
  { id: "all", name: "All Workflows", count: 4 },
  { id: "onboarding", name: "Onboarding Sequences", count: 2 },
  { id: "drip", name: "Product Nurture & Drips", count: 1 },
  { id: "transactional", name: "Transactional Lifecycle", count: 1 },
];

const INITIAL_WORKFLOWS: WorkflowItem[] = [
  {
    id: "wf-1",
    name: "VIP Enterprise Onboarding Sequence",
    folderId: "onboarding",
    folderName: "Onboarding Sequences",
    status: "draft",
    version: "v2.4",
    trigger: "New Enterprise Account Registered",
    stepCount: 5,
    lastEdited: "Pre-made Template",
    activeExecutions: 0,
    nodes: [
      {
        id: "node-1",
        type: "trigger",
        category: "Triggers",
        title: "Contact Enrolled",
        subtitle: "When Tier == 'Enterprise'",
        icon: "Zap",
        x: 60,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { triggerEvent: "account.created", filter: "tier == 'enterprise'" },
      },
      {
        id: "node-2",
        type: "email",
        category: "Email",
        title: "Send Welcome Brief",
        subtitle: "Dedicated IP Architecture",
        icon: "Mail",
        x: 320,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "alex@yourdomain.com (DKIM✓)",
          subject: "Welcome to HawkMTA Enterprise — Architecture Setup",
          template: "enterprise_welcome_v2",
          stopOnReply: true,
          trackOpens: true,
          trackClicks: true,
        },
      },
      {
        id: "node-3",
        type: "delay",
        category: "Timing",
        title: "Durable Delay",
        subtitle: "Wait 48 Hours",
        icon: "Clock",
        x: 580,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { waitHours: 48, businessWindowOnly: true },
      },
      {
        id: "node-4",
        type: "condition",
        category: "Logic",
        title: "Has Recipient Opened?",
        subtitle: "Evaluates read receipts",
        icon: "Split",
        x: 840,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { conditionType: "has_opened", timeoutHours: 48 },
      },
      {
        id: "node-5a",
        type: "email",
        category: "Email",
        title: "Book Technical Review",
        subtitle: "True Branch: High Engagement",
        icon: "Mail",
        x: 1140,
        y: 90,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "solutions@yourdomain.com",
          subject: "Schedule 1:1 KumoMTA shaping review with CTO",
          template: "onboarding_schedule_call",
          stopOnReply: true,
        },
      },
      {
        id: "node-5b",
        type: "email",
        category: "Email",
        title: "Gentle Reminder",
        subtitle: "False Branch: Unopened",
        icon: "Mail",
        x: 1140,
        y: 280,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "alex@yourdomain.com",
          subject: "Quick reminder: Complete your reverse DNS setup",
          template: "onboarding_followup_reminder",
          stopOnReply: true,
        },
      },
    ],
    connections: [
      { id: "c1", from: "node-1", to: "node-2" },
      { id: "c2", from: "node-2", to: "node-3" },
      { id: "c3", from: "node-3", to: "node-4" },
      { id: "c4", from: "node-4", to: "node-5a", fromOutput: "true" },
      { id: "c5", from: "node-4", to: "node-5b", fromOutput: "false" },
    ],
  },
  {
    id: "wf-2",
    name: "Self-Serve Developer Welcome & API Key",
    folderId: "onboarding",
    folderName: "Onboarding Sequences",
    status: "draft",
    version: "v1.8",
    trigger: "New Developer Signup",
    stepCount: 3,
    lastEdited: "Pre-made Template",
    activeExecutions: 0,
    nodes: [
      {
        id: "node-1",
        type: "trigger",
        category: "Triggers",
        title: "Developer Registered",
        subtitle: "Upon Email Verification",
        icon: "Zap",
        x: 80,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { triggerEvent: "user.verified" },
      },
      {
        id: "node-2",
        type: "email",
        category: "Email",
        title: "API Credentials Delivery",
        subtitle: "First request in 60s",
        icon: "Mail",
        x: 360,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "dev-rel@yourdomain.com",
          subject: "Your HawkMTA API Key & Node.js / Go quickstart",
          template: "dev_quickstart",
          stopOnReply: false,
        },
      },
      {
        id: "node-3",
        type: "delay",
        category: "Timing",
        title: "Wait 3 Days",
        subtitle: "Check relay activity",
        icon: "Clock",
        x: 640,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { waitDays: 3 },
      },
    ],
    connections: [
      { id: "c1", from: "node-1", to: "node-2" },
      { id: "c2", from: "node-2", to: "node-3" },
    ],
  },
  {
    id: "wf-3",
    name: "Inactive Sender 7-Day Warmup Reminder",
    folderId: "drip",
    folderName: "Product Nurture & Drips",
    status: "draft",
    version: "v1.1",
    trigger: "IP Warmup Target < 50%",
    stepCount: 3,
    lastEdited: "Pre-made Template",
    activeExecutions: 0,
    nodes: [
      {
        id: "node-1",
        type: "trigger",
        category: "Triggers",
        title: "Low Warmup Volume",
        subtitle: "Daily Target < 50%",
        icon: "Zap",
        x: 80,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {},
      },
      {
        id: "node-2",
        type: "delay",
        category: "Timing",
        title: "Durable Delay",
        subtitle: "Wait 24 Hours",
        icon: "Clock",
        x: 360,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: { waitHours: 24 },
      },
      {
        id: "node-3",
        type: "email",
        category: "Email",
        title: "Automated Ramp Alert",
        subtitle: "Prevent ISP reputation drop",
        icon: "Mail",
        x: 640,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "postmaster@yourdomain.com",
          subject: "Keep your dedicated IP warmup schedule active",
          template: "warmup_alert",
        },
      },
    ],
    connections: [
      { id: "c1", from: "node-1", to: "node-2" },
      { id: "c2", from: "node-2", to: "node-3" },
    ],
  },
  {
    id: "wf-4",
    name: "DMARC Alignment Failure Instant Alert",
    folderId: "transactional",
    folderName: "Transactional Lifecycle",
    status: "draft",
    version: "v3.0",
    trigger: "DMARC Failure Rate > 2%",
    stepCount: 2,
    lastEdited: "Pre-made Template",
    activeExecutions: 0,
    nodes: [
      {
        id: "node-1",
        type: "trigger",
        category: "Triggers",
        title: "DMARC Alignment Fault",
        subtitle: "Inbound DMARC failure",
        icon: "Zap",
        x: 100,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {},
      },
      {
        id: "node-2",
        type: "email",
        category: "Email",
        title: "Security Admin Alert",
        subtitle: "High Priority Security Dispatch",
        icon: "Mail",
        x: 420,
        y: 180,
        status: "idle",
        runsCount: 0,
        config: {
          sender: "security@yourdomain.com",
          subject: "CRITICAL: DMARC Alignment Failure Detected",
          template: "security_alert",
        },
      },
    ],
    connections: [{ id: "c1", from: "node-1", to: "node-2" }],
  },
];

// Node Library catalog matching screen-design.md
const NODE_LIBRARY = [
  {
    category: "Triggers",
    items: [
      { type: "trigger", title: "Contact Enrolled", subtitle: "When contact joins segment", icon: "Zap" },
      { type: "trigger", title: "Inbound Reply Captured", subtitle: "When contact replies via IMAP", icon: "Inbox" },
      { type: "trigger", title: "Webhook Ingest", subtitle: "Incoming HTTP POST from CRM", icon: "Activity" },
    ],
  },
  {
    category: "Email Actions",
    items: [
      { type: "email", title: "Send Sequence Email", subtitle: "Automated template dispatch", icon: "Mail" },
      { type: "email", title: "Direct 1:1 Personal Email", subtitle: "High-touch outbound copy", icon: "Send" },
    ],
  },
  {
    category: "Timing & Delays",
    items: [
      { type: "delay", title: "Durable Delay", subtitle: "Wait minutes, hours, or days", icon: "Clock" },
      { type: "delay", title: "Business Hours Only", subtitle: "Pause until 09:00 - 17:00", icon: "Clock" },
    ],
  },
  {
    category: "Logic & Branches",
    items: [
      { type: "condition", title: "If / Else Opened?", subtitle: "Branch on email open activity", icon: "Split" },
      { type: "condition", title: "If / Else Clicked?", subtitle: "Branch on specific URL click", icon: "Split" },
      { type: "condition", title: "Has Replied?", subtitle: "Branch on conversational response", icon: "Split" },
    ],
  },
  {
    category: "Audience Actions",
    items: [
      { type: "action", title: "Add Tag to Contact", subtitle: "Append 'High-Intent' tag", icon: "Tag" },
      { type: "action", title: "Update Lifecycle Stage", subtitle: "Promote to 'Demo Booked'", icon: "CheckCircle2" },
      { type: "end", title: "Suppress Contact", subtitle: "Add to Global Unsubscribe", icon: "ShieldAlert" },
    ],
  },
];

export const WorkflowsApp: React.FC = () => {
  const { openApp } = useWindowManager();
  const [folders, setFolders] = useState<WorkflowFolder[]>(INITIAL_FOLDERS);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("all");
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(INITIAL_WORKFLOWS);
  const [searchQuery, setSearchQuery] = useState("");

  // VIEW MODE: Default to Canvas so user immediately sees the visual designer!
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowItem | null>(INITIAL_WORKFLOWS[0]);

  // External Connected Stores
  const [templates, setTemplates] = useState<Template[]>([]);
  const [ipPools, setIPPools] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [testEmailRecipient, setTestEmailRecipient] = useState("operator@your-domain.com");
  const [isTestSending, setIsTestSending] = useState(false);
  const [testSendResult, setTestSendResult] = useState<string | null>(null);

  // Real backend workflow execution state
  const [isExecutingWorkflow, setIsExecutingWorkflow] = useState(false);
  const [executionResult, setExecutionResult] = useState<WorkflowExecutionLogResult | null>(null);

  // Canvas selection & interactive dragging state
  const canvasRef = useRef<HTMLDivElement>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>(["node-2"]);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const selectedNodeId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;
  const setSelectedNodeId = (id: string | null) => {
    setSelectedNodeIds(id ? [id] : []);
  };

  useEffect(() => {
    Promise.all([
      fetchWorkflows().catch(() => []),
      fetchTemplates().catch(() => []),
      fetchIPPools().catch(() => []),
      fetchDomains().catch(() => []),
      fetchContacts().catch(() => []),
    ]).then(([wfs, t, p, d, c]) => {
      if (wfs && wfs.length > 0) {
        setWorkflows(wfs);
        setActiveWorkflow(wfs[0]);
        if (wfs[0].nodes && wfs[0].nodes.length > 0) {
          setSelectedNodeIds([wfs[0].nodes[0].id]);
        }
      }
      setTemplates(t || []);
      setIPPools(p || []);
      setDomains(d || []);
      setContacts(c || []);
    });
  }, []);

  // n8n Canvas State
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isExecutionHistoryOpen, setIsExecutionHistoryOpen] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Undo / Redo History Stack (up to 50 steps)
  const [history, setHistory] = useState<{ nodes: N8nNode[]; connections: N8nConnection[] }[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const isHistoryNavigating = useRef(false);

  const pushSnapshot = (nodes: N8nNode[], conns: N8nConnection[]) => {
    if (isHistoryNavigating.current) {
      isHistoryNavigating.current = false;
      return;
    }
    const snap = {
      nodes: JSON.parse(JSON.stringify(nodes)),
      connections: JSON.parse(JSON.stringify(conns)),
    };
    setHistory((prev) => {
      const upToCurrent = prev.slice(0, historyIndex + 1);
      const updated = [...upToCurrent, snap];
      if (updated.length > 50) return updated.slice(updated.length - 50);
      return updated;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
  };

  const handleUndo = () => {
    if (historyIndex <= 0 || !activeWorkflow) return;
    const targetIdx = historyIndex - 1;
    const snap = history[targetIdx];
    if (!snap) return;

    isHistoryNavigating.current = true;
    const restoredNodes = JSON.parse(JSON.stringify(snap.nodes));
    const restoredConns = JSON.parse(JSON.stringify(snap.connections));
    setActiveWorkflow((prev) =>
      prev ? { ...prev, nodes: restoredNodes, connections: restoredConns, stepCount: restoredNodes.length } : null
    );
    setHistoryIndex(targetIdx);
    setSaveToast("Undo (Ctrl+Z)");
    setTimeout(() => setSaveToast(null), 1500);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1 || !activeWorkflow) return;
    const targetIdx = historyIndex + 1;
    const snap = history[targetIdx];
    if (!snap) return;

    isHistoryNavigating.current = true;
    const restoredNodes = JSON.parse(JSON.stringify(snap.nodes));
    const restoredConns = JSON.parse(JSON.stringify(snap.connections));
    setActiveWorkflow((prev) =>
      prev ? { ...prev, nodes: restoredNodes, connections: restoredConns, stepCount: restoredNodes.length } : null
    );
    setHistoryIndex(targetIdx);
    setSaveToast("Redo (Ctrl+Y)");
    setTimeout(() => setSaveToast(null), 1500);
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  // Initialize history when activeWorkflow is first set or changed
  useEffect(() => {
    if (activeWorkflow && history.length === 0) {
      setHistory([
        {
          nodes: JSON.parse(JSON.stringify(activeWorkflow.nodes)),
          connections: JSON.parse(JSON.stringify(activeWorkflow.connections)),
        },
      ]);
      setHistoryIndex(0);
    }
  }, [activeWorkflow?.id]);

  // New Workflow Creation Screen (in-window full screen, NO dialog box!)
  const [isCreatingNewScreen, setIsCreatingNewScreen] = useState(false);
  const [newWfName, setNewWfName] = useState("");
  const [newWfFolder, setNewWfFolder] = useState("onboarding");
  const [selectedPresetTemplate, setSelectedPresetTemplate] = useState("blank");

  // Inline folder creation (in sidebar, NO dialog box!)
  const [isAddingFolderInline, setIsAddingFolderInline] = useState(false);
  const [inlineFolderName, setInlineFolderName] = useState("");

  const selectedNode = activeWorkflow?.nodes.find((n) => n.id === selectedNodeId) || null;

  // Filter workflows by folder and search query
  const displayedWorkflows = workflows.filter((w) => {
    const matchesFolder = selectedFolderId === "all" || w.folderId === selectedFolderId;
    const matchesSearch =
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.trigger.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFolder && matchesSearch;
  });

  const currentFolder = folders.find((f) => f.id === selectedFolderId) || folders[0];

  // CREATE WORKFLOW FROM SCREEN (NO DIALOG)
  const handleCreateWorkflowFromScreen = () => {
    if (!newWfName.trim()) return;
    const targetFolder = folders.find((f) => f.id === newWfFolder) || folders[1];

    let initialNodes: N8nNode[] = [];
    let initialConns: N8nConnection[] = [];

    if (selectedPresetTemplate === "onboarding") {
      initialNodes = [
        {
          id: "node-1",
          type: "trigger",
          category: "Triggers",
          title: "Contact Subscribed",
          subtitle: "When enters segment",
          icon: "Zap",
          x: 80,
          y: 180,
          status: "success",
          runsCount: 0,
          config: { triggerEvent: "segment.joined" },
        },
        {
          id: "node-2",
          type: "email",
          category: "Email",
          title: "Send Welcome Guide",
          subtitle: "Intro & quickstart",
          icon: "Mail",
          x: 360,
          y: 180,
          status: "idle",
          runsCount: 0,
          config: {
            sender: "welcome@your-domain.com",
            subject: "Welcome aboard! Let's get you set up",
            template: "welcome_guide",
            stopOnReply: true,
          },
        },
        {
          id: "node-3",
          type: "delay",
          category: "Timing",
          title: "Wait 24 Hours",
          subtitle: "Cool-off period",
          icon: "Clock",
          x: 640,
          y: 180,
          status: "idle",
          runsCount: 0,
          config: { waitHours: 24 },
        },
      ];
      initialConns = [
        { id: "c1", from: "node-1", to: "node-2" },
        { id: "c2", from: "node-2", to: "node-3" },
      ];
    } else {
      // Blank
      initialNodes = [
        {
          id: "node-1",
          type: "trigger",
          category: "Triggers",
          title: "Trigger Event",
          subtitle: "Define enrollment condition",
          icon: "Zap",
          x: 80,
          y: 180,
          status: "idle",
          runsCount: 0,
          config: {},
        },
        {
          id: "node-2",
          type: "email",
          category: "Email",
          title: "First Email Action",
          subtitle: "Dispatch template",
          icon: "Mail",
          x: 360,
          y: 180,
          status: "idle",
          runsCount: 0,
          config: {
            sender: "team@yourdomain.com",
            subject: "Hello from HawkMTA",
            template: "default_template",
          },
        },
      ];
      initialConns = [{ id: "c1", from: "node-1", to: "node-2" }];
    }

    const newWf: WorkflowItem = {
      id: `wf-${Date.now()}`,
      name: newWfName.trim(),
      folderId: targetFolder.id,
      folderName: targetFolder.name,
      status: "draft",
      version: "v1.0 (Draft)",
      trigger: "Custom Enrollment",
      stepCount: initialNodes.length,
      lastEdited: "Just now",
      activeExecutions: 0,
      nodes: initialNodes,
      connections: initialConns,
    };

    setWorkflows([newWf, ...workflows]);
    setFolders((prev) =>
      prev.map((f) => (f.id === targetFolder.id || f.id === "all" ? { ...f, count: f.count + 1 } : f))
    );

    setIsCreatingNewScreen(false);
    setNewWfName("");
    // Instantly launch into the n8n visual canvas!
    setActiveWorkflow(newWf);
    setSelectedNodeId(initialNodes[0].id);
  };

  // ADD NODE FROM N8N LIBRARY
  const handleAddNodeFromLibrary = (item: (typeof NODE_LIBRARY)[0]["items"][0]) => {
    if (!activeWorkflow) return;
    const maxX = Math.max(...activeWorkflow.nodes.map((n) => n.x), 200);
    const newId = `node-${Date.now()}`;

    const newNode: N8nNode = {
      id: newId,
      type: item.type as any,
      category: item.title,
      title: item.title,
      subtitle: item.subtitle,
      icon: item.icon,
      x: maxX + 260,
      y: 180 + (activeWorkflow.nodes.length % 2 === 0 ? 0 : 40),
      status: "idle",
      runsCount: 0,
      config:
        item.type === "email"
          ? {
              sender: "outbound@yourdomain.com",
              subject: "Important update for {first_name}",
              template: "general_template",
              stopOnReply: true,
              trackOpens: true,
            }
          : item.type === "delay"
          ? { waitHours: 24, businessWindowOnly: true }
          : item.type === "condition"
          ? { conditionType: "has_opened", timeoutHours: 24 }
          : {},
    };

    // Auto-connect to the last node
    const lastNode = activeWorkflow.nodes[activeWorkflow.nodes.length - 1];
    const newConn: N8nConnection = {
      id: `c-${Date.now()}`,
      from: lastNode.id,
      to: newId,
      fromOutput: lastNode.type === "condition" ? "true" : "main",
    };

    const updatedNodes = [...activeWorkflow.nodes, newNode];
    const updatedConns = [...activeWorkflow.connections, newConn];
    const updated = {
      ...activeWorkflow,
      nodes: updatedNodes,
      connections: updatedConns,
      stepCount: updatedNodes.length,
    };

    pushSnapshot(updatedNodes, updatedConns);
    setActiveWorkflow(updated);
    setSelectedNodeId(newId);
    setWorkflows((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
  };

  // DELETE NODE
  const handleDeleteNode = (nodeId: string) => {
    if (!activeWorkflow) return;
    if (activeWorkflow.nodes.length <= 1) {
      alert("A workflow must contain at least one node.");
      return;
    }
    const updatedNodes = activeWorkflow.nodes.filter((n) => n.id !== nodeId);
    const updatedConns = activeWorkflow.connections.filter((c) => c.from !== nodeId && c.to !== nodeId);
    const updatedWf = {
      ...activeWorkflow,
      nodes: updatedNodes,
      connections: updatedConns,
      stepCount: updatedNodes.length,
    };
    pushSnapshot(updatedNodes, updatedConns);
    setActiveWorkflow(updatedWf);
    setSelectedNodeId(updatedNodes[0].id);
    setWorkflows((prev) => prev.map((w) => (w.id === updatedWf.id ? updatedWf : w)));
  };

  // DUPLICATE NODE (Ctrl+D)
  const handleDuplicateNode = (nodeId: string) => {
    if (!activeWorkflow) return;
    const sourceNode = activeWorkflow.nodes.find((n) => n.id === nodeId);
    if (!sourceNode) return;

    const newId = `node-${Date.now()}`;
    const duplicatedNode: N8nNode = {
      ...sourceNode,
      id: newId,
      title: `${sourceNode.title} (Copy)`,
      x: sourceNode.x + 40,
      y: sourceNode.y + 40,
      runsCount: 0,
      status: "idle",
    };

    const updatedNodes = [...activeWorkflow.nodes, duplicatedNode];
    const updatedWf = {
      ...activeWorkflow,
      nodes: updatedNodes,
      stepCount: updatedNodes.length,
    };

    pushSnapshot(updatedNodes, updatedWf.connections);
    setActiveWorkflow(updatedWf);
    setSelectedNodeIds([newId]);
    setWorkflows((prev) => prev.map((w) => (w.id === updatedWf.id ? updatedWf : w)));
    setSaveToast("Node duplicated (Ctrl+D)");
    setTimeout(() => setSaveToast(null), 2000);
  };

  // DELETE SELECTED NODES (Delete / Backspace)
  const handleDeleteSelectedNodes = () => {
    if (!activeWorkflow || selectedNodeIds.length === 0) return;
    if (activeWorkflow.nodes.length <= selectedNodeIds.length) {
      alert("A workflow must contain at least one node.");
      return;
    }
    const updatedNodes = activeWorkflow.nodes.filter((n) => !selectedNodeIds.includes(n.id));
    const updatedConns = activeWorkflow.connections.filter(
      (c) => !selectedNodeIds.includes(c.from) && !selectedNodeIds.includes(c.to)
    );
    const updatedWf = {
      ...activeWorkflow,
      nodes: updatedNodes,
      connections: updatedConns,
      stepCount: updatedNodes.length,
    };
    pushSnapshot(updatedNodes, updatedConns);
    setActiveWorkflow(updatedWf);
    setSelectedNodeIds(updatedNodes.length > 0 ? [updatedNodes[0].id] : []);
    setWorkflows((prev) => prev.map((w) => (w.id === updatedWf.id ? updatedWf : w)));
    setSaveToast(`Deleted ${selectedNodeIds.length} node(s)`);
    setTimeout(() => setSaveToast(null), 2000);
  };

  // REAL PERSISTENT SAVE & PUBLISH (Calls Go Backend /api/v1/workflows)
  const handleSaveWorkflow = async (activate = false) => {
    if (!activeWorkflow) return;
    setIsSaving(true);
    try {
      const updatedWf: WorkflowItem = {
        ...activeWorkflow,
        status: activate ? ("active" as const) : activeWorkflow.status,
        version: activate ? "v2.5 (Published)" : activeWorkflow.version,
        lastEdited: "Just now",
      };
      const saved = await saveWorkflow(updatedWf);
      setActiveWorkflow(saved);
      setWorkflows((prev) => prev.map((w) => (w.id === saved.id ? saved : w)));
      setSaveToast(
        activate
          ? "Workflow compiled & persisted to backend database!"
          : "Draft definition saved to backend."
      );
    } catch (err: any) {
      setSaveToast(`Save error: ${err.message || "Failed to persist"}`);
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveToast(null), 3000);
    }
  };

  // REAL WORKFLOW EXECUTION ENGINE (POST /api/v1/workflows/execute)
  const handleTriggerRealExecution = async () => {
    if (!activeWorkflow) return;
    setIsExecutingWorkflow(true);
    setSaveToast("Triggering backend execution engine...");
    try {
      const res = await executeWorkflow(activeWorkflow.id, testEmailRecipient);
      setExecutionResult(res);
      const updatedNodes = activeWorkflow.nodes.map((n) => {
        if (res.executed_nodes.includes(n.id)) {
          return {
            ...n,
            runsCount: n.runsCount + 1,
            status: "success" as const,
          };
        }
        return n;
      });
      const updatedWf = {
        ...activeWorkflow,
        nodes: updatedNodes,
        activeExecutions: activeWorkflow.activeExecutions + 1,
        lastEdited: "Executed Just now",
      };
      setActiveWorkflow(updatedWf);
      setWorkflows((prev) => prev.map((w) => (w.id === updatedWf.id ? updatedWf : w)));
      setSaveToast(`Workflow executed! Dispatched ${res.messages_sent} email(s)`);
    } catch (err: any) {
      setSaveToast(`Execution failed: ${err.message || "Error running workflow"}`);
    } finally {
      setIsExecutingWorkflow(false);
      setTimeout(() => setSaveToast(null), 4000);
    }
  };

  // INTERACTIVE NODE DRAGGING (Live Canvas Update & Bezier Recalculation)
  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string) => {
    if ((e.target as HTMLElement).closest("button, input, select, textarea, a")) return;

    e.preventDefault();
    e.stopPropagation();

    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      setSelectedNodeIds((prev) =>
        prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
      );
    } else {
      if (!selectedNodeIds.includes(nodeId)) {
        setSelectedNodeIds([nodeId]);
      }
    }

    setDraggingNodeId(nodeId);

    const targetNode = activeWorkflow?.nodes.find((n) => n.id === nodeId);
    if (!targetNode || !canvasRef.current) return;

    const scale = zoomLevel / 100;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left) / scale;
    const mouseY = (e.clientY - rect.top) / scale;

    setDragOffset({
      x: mouseX - targetNode.x,
      y: mouseY - targetNode.y,
    });
  };

  // Window listeners for smooth canvas dragging
  useEffect(() => {
    if (!draggingNodeId) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const scale = zoomLevel / 100;
      const rect = canvasRef.current.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left) / scale;
      const mouseY = (e.clientY - rect.top) / scale;

      const targetNode = activeWorkflow?.nodes.find((n) => n.id === draggingNodeId);
      if (!targetNode) return;

      const newX = Math.max(20, Math.round(mouseX - dragOffset.x));
      const newY = Math.max(20, Math.round(mouseY - dragOffset.y));
      const deltaX = newX - targetNode.x;
      const deltaY = newY - targetNode.y;

      setActiveWorkflow((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          nodes: prev.nodes.map((n) => {
            if (selectedNodeIds.includes(n.id)) {
              return {
                ...n,
                x: Math.max(20, Math.round(n.x + deltaX)),
                y: Math.max(20, Math.round(n.y + deltaY)),
              };
            }
            if (n.id === draggingNodeId) {
              return { ...n, x: newX, y: newY };
            }
            return n;
          }),
        };
      });
    };

    const handleMouseUp = () => {
      if (draggingNodeId && activeWorkflow) {
        pushSnapshot(activeWorkflow.nodes, activeWorkflow.connections);
      }
      setDraggingNodeId(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [draggingNodeId, dragOffset, zoomLevel, selectedNodeIds, activeWorkflow]);

  // UNIVERSAL CRUD SHORTCUTS (Undo, Redo, Delete, Duplicate, Save, Select All, Deselect)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          (activeEl as HTMLElement).isContentEditable);

      if (isInput) return;

      // Undo: Ctrl+Z or Cmd+Z (without shift)
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z") && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Redo: Ctrl+Y or Cmd+Y OR Ctrl+Shift+Z or Cmd+Shift+Z
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "y" || e.key === "Y" || ((e.key === "z" || e.key === "Z") && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Delete / Backspace -> Delete selected nodes
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedNodeIds.length > 0) {
          e.preventDefault();
          handleDeleteSelectedNodes();
        }
        return;
      }

      // Ctrl+D or Cmd+D -> Duplicate node
      if ((e.ctrlKey || e.metaKey) && (e.key === "d" || e.key === "D")) {
        e.preventDefault();
        if (selectedNodeIds.length > 0) {
          handleDuplicateNode(selectedNodeIds[0]);
        }
        return;
      }

      // Ctrl+S or Cmd+S -> Save workflow
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        handleSaveWorkflow(false);
        return;
      }

      // Ctrl+A or Cmd+A -> Select all nodes
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        if (activeWorkflow && activeWorkflow.nodes.length > 0) {
          setSelectedNodeIds(activeWorkflow.nodes.map((n) => n.id));
        }
        return;
      }

      // Escape -> Deselect all nodes
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedNodeIds([]);
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedNodeIds, activeWorkflow]);

  // Helper to draw smooth cubic bezier SVG curve between nodes (n8n style)
  const renderConnectionCurve = (conn: N8nConnection) => {
    if (!activeWorkflow) return null;
    const fromNode = activeWorkflow.nodes.find((n) => n.id === conn.from);
    const toNode = activeWorkflow.nodes.find((n) => n.id === conn.to);
    if (!fromNode || !toNode) return null;

    // Node dimensions: 220px wide, 80px high
    const nodeW = 210;
    const nodeH = 76;

    let startX = fromNode.x + nodeW;
    let startY = fromNode.y + nodeH / 2;

    // Condition nodes have 2 output ports
    if (fromNode.type === "condition") {
      if (conn.fromOutput === "true") {
        startY = fromNode.y + nodeH * 0.35;
      } else if (conn.fromOutput === "false") {
        startY = fromNode.y + nodeH * 0.65;
      }
    }

    const endX = toNode.x;
    const endY = toNode.y + nodeH / 2;

    const dx = Math.max(40, (endX - startX) * 0.5);
    const pathData = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

    const isTrueBranch = conn.fromOutput === "true";
    const isFalseBranch = conn.fromOutput === "false";

    return (
      <g key={conn.id}>
        {/* Glow backdrop wire */}
        <path
          d={pathData}
          fill="none"
          stroke={isTrueBranch ? "#27a644" : isFalseBranch ? "#f59e0b" : "#fcfdff"}
          strokeWidth="3"
          strokeOpacity="0.2"
        />
        {/* Main sharp wire */}
        <path
          d={pathData}
          fill="none"
          stroke={isTrueBranch ? "#27a644" : isFalseBranch ? "#f59e0b" : "#4f5565"}
          strokeWidth="2"
          strokeDasharray={isFalseBranch ? "4 4" : "none"}
          className="transition-all"
        />
        {/* Connection Arrow indicator */}
        <circle cx={endX} cy={endY} r="3" fill={isTrueBranch ? "#27a644" : "#fcfdff"} />
      </g>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#08090c] text-xs select-none">
      {/* Toast Notification */}
      {saveToast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-lg bg-[#14161d] border border-white/[0.35] shadow-2xl shadow-black text-[#f7f8f8] flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-[#fcfdff]" />
          <span className="font-medium text-xs">{saveToast}</span>
        </div>
      )}

      {/* ========================================================
          SCREEN VIEW A: CREATE NEW WORKFLOW (FULL IN-WINDOW SCREEN, NO DIALOG)
          ======================================================== */}
      {isCreatingNewScreen ? (
        <div className="flex-1 flex flex-col bg-[#0a0b0e] overflow-auto">
          {/* Top Breadcrumb Header */}
          <div className="flex items-center justify-between px-6 py-3.5 bg-[#0e1015] border-b border-[#20242e] shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsCreatingNewScreen(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141720] hover:bg-[#1a1e2a] border border-[#262c3b] text-[#d0d6e0] hover:text-[#f7f8f8] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sequences</span>
              </button>
              <div className="h-4 w-px bg-[#262c3b]" />
              <div className="flex items-center gap-2">
                <span className="text-[#8a8f98]">HawkMTA Workflows</span>
                <span className="text-[#62666d]">/</span>
                <span className="font-semibold text-[#f7f8f8]">New Sequence Studio</span>
              </div>
            </div>

            {/* Launch Studio Action (Black text on pink, never white on pink) */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsCreatingNewScreen(false)}
                className="px-3 py-1.5 rounded-lg text-[#8a8f98] hover:text-[#f7f8f8] hover:bg-[#141720]"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateWorkflowFromScreen}
                disabled={!newWfName.trim()}
                className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white disabled:opacity-50 text-[#0a0a0c] font-bold shadow-lg shadow-black/80 transition-all cursor-pointer"
              >
                <GitBranch className="w-4 h-4" />
                <span>Launch n8n Canvas</span>
              </button>
            </div>
          </div>

          {/* Creation Content Body */}
          <div className="max-w-4xl w-full mx-auto p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#f7f8f8] tracking-tight">Create Automation Sequence</h2>
              <p className="text-sm text-[#8a8f98] mt-1">
                Design multi-step email journeys with durable time delays, conditional if/else branches, and automatic stop-on-reply logic.
              </p>
            </div>

            {/* Step 1: Details */}
            <div className="p-6 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-4">
              <h3 className="font-semibold text-sm text-[#f7f8f8] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#181d27] border border-[#2b3342] flex items-center justify-center text-[11px] font-mono text-[#fcfdff]">
                  1
                </span>
                Sequence Identity & Folder
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="text-[11px] font-medium text-[#8a8f98] block mb-1.5">
                    Workflow Sequence Name *
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder="e.g. VIP Enterprise Customer Drip v3"
                    value={newWfName}
                    onChange={(e) => setNewWfName(e.target.value)}
                    className="w-full bg-[#141720] border border-[#262c3b] rounded-xl px-3.5 py-2 text-sm text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#8a8f98] block mb-1.5">
                    Destination Folder
                  </label>
                  <select
                    value={newWfFolder}
                    onChange={(e) => setNewWfFolder(e.target.value)}
                    className="w-full bg-[#141720] border border-[#262c3b] rounded-xl px-3.5 py-2 text-sm text-[#f7f8f8] focus:border-white/40/60 focus:outline-none"
                  >
                    {folders
                      .filter((f) => f.id !== "all")
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          📁 {f.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Choose Starting Architecture */}
            <div className="p-6 rounded-2xl bg-[#0e1015] border border-[#20242e] space-y-4">
              <h3 className="font-semibold text-sm text-[#f7f8f8] flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-[#181d27] border border-[#2b3342] flex items-center justify-center text-[11px] font-mono text-[#fcfdff]">
                  2
                </span>
                Choose Canvas Starting Template
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Option 1: Onboarding Flow */}
                <div
                  onClick={() => setSelectedPresetTemplate("onboarding")}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedPresetTemplate === "onboarding"
                      ? "bg-[#161a25] border-white/40 ring-1 ring-white/30 shadow-lg shadow-black"
                      : "bg-[#11141c] border-[#222735] hover:border-[#32394c]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#f7f8f8]">Multi-Step Onboarding DAG</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#27a644]/15 text-[#27a644]">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-[#8a8f98] mt-1.5">
                    Pre-wired with Trigger &rarr; Welcome Email &rarr; 48h Delay &rarr; Conditional Open Evaluation.
                  </p>
                </div>

                {/* Option 2: Blank Canvas */}
                <div
                  onClick={() => setSelectedPresetTemplate("blank")}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedPresetTemplate === "blank"
                      ? "bg-[#161a25] border-white/40 ring-1 ring-white/30 shadow-lg shadow-black"
                      : "bg-[#11141c] border-[#222735] hover:border-[#32394c]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#f7f8f8]">Blank n8n Canvas</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#18191f] text-[#8a8f98]">
                      Custom
                    </span>
                  </div>
                  <p className="text-xs text-[#8a8f98] mt-1.5">
                    Start with a bare Trigger and Action node. Assemble custom branches and delays freely.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : activeWorkflow ? (
        /* ========================================================
           SCREEN VIEW B: FULL-PAGE n8n WORKFLOW STUDIO
           (Inspired directly by n8n architecture from screen-design.md)
           ======================================================== */
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* 1. TOP TOOLBAR */}
          <div className="h-12 bg-[#0c0d12] border-b border-[#1f232d] px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {/* Tab Switcher: Canvas vs Directory */}
              <div className="flex items-center bg-[#14161f] p-0.5 rounded-lg border border-[#262c3b]">
                <button
                  type="button"
                  className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#fcfdff] text-black shadow-sm"
                >
                  Visual DAG Studio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkflow(null);
                    setSelectedNodeId(null);
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium text-zinc-400 hover:text-white"
                >
                  Sequences & Folders ({workflows.length})
                </button>
              </div>

              <div className="h-4 w-px bg-[#262c3b]" />

              {/* Workflow Switcher Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-mono text-[#8a8f98]">Workflow:</span>
                <select
                  value={activeWorkflow.id}
                  onChange={(e) => {
                    const found = workflows.find((w) => w.id === e.target.value);
                    if (found) {
                      setActiveWorkflow(found);
                      setSelectedNodeId(found.nodes[0]?.id || null);
                    }
                  }}
                  className="bg-[#141620] border border-[#2b3042] rounded-lg px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus:border-white/40"
                >
                  {workflows.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.status})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setNewWfName("");
                    setNewWfFolder("onboarding");
                    setIsCreatingNewScreen(true);
                  }}
                  className="p-1 px-2 rounded-lg bg-[#181d28] hover:bg-[#202738] border border-[#262c3b] text-[#fcfdff] text-[11px] font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> New
                </button>
              </div>
            </div>

            {/* Canvas View Controls (Undo, Redo, Zoom, History, Pulse) */}
            <div className="flex items-center gap-2">
              {/* Undo & Redo History Controls */}
              <div className="flex items-center bg-[#13151d] rounded-lg border border-[#232733] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  title="Undo last change (Ctrl+Z)"
                  className="p-1 hover:text-[#f7f8f8] text-[#8a8f98] disabled:opacity-30 disabled:hover:text-[#8a8f98] transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <div className="w-[1px] h-3 bg-white/10 mx-0.5" />
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
                  className="p-1 hover:text-[#f7f8f8] text-[#8a8f98] disabled:opacity-30 disabled:hover:text-[#8a8f98] transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Zoom Controls */}
              <div className="flex items-center bg-[#13151d] rounded-lg border border-[#232733] p-0.5 text-[11px]">
                <button
                  onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
                  title="Zoom Out"
                  className="p-1 hover:text-[#f7f8f8] text-[#8a8f98]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 font-mono text-[10px] text-[#8a8f98]">{zoomLevel}%</span>
                <button
                  onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
                  title="Zoom In"
                  className="p-1 hover:text-[#f7f8f8] text-[#8a8f98]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setZoomLevel(100)}
                  title="Reset Zoom"
                  className="p-1 hover:text-[#f7f8f8] text-[#8a8f98]"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
              </div>

              {/* Execution History Toggle */}
              <button
                onClick={() => setIsExecutionHistoryOpen(!isExecutionHistoryOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                  isExecutionHistoryOpen
                    ? "bg-[#181d28] border-white/[0.35] text-[#fcfdff]"
                    : "bg-[#13151d] border-[#232733] text-[#8a8f98] hover:text-[#d0d6e0]"
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Runs History</span>
              </button>

              {/* Subtle Founder Luxury Pink Accent Pulse Badge */}
              <div
                title="Workflow Precision Engine Active"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ff2e88]/10 border border-[#ff2e88]/30 text-[#ff2e88] text-[10px] font-mono shadow-[0_0_12px_rgba(255,46,136,0.18)] select-none"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff2e88] animate-pulse" />
                <span className="font-semibold tracking-wide">PRECISION PULSE</span>
              </div>

              {/* Selected Nodes Count Badge & Delete Shortcut Hint */}
              {selectedNodeIds.length > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#161a24] border border-[#232838] text-[10px] text-[#8a8f98]">
                  <span className="font-semibold text-[#f7f8f8]">{selectedNodeIds.length}</span>
                  <span>selected</span>
                  <span className="text-[#555a66]">(Del / Ctrl+D)</span>
                </div>
              )}

              {/* Import CSV Leads with Custom {{variables}} */}
              <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141720] hover:bg-[#1a1f2b] border border-[#262c3b] text-[#d0d6e0] font-medium text-[11px] transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#3b9eff]" />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const res = await importContactsCSV(file);
                      const varsList = Array.isArray(res.variables)
                        ? res.variables.map((v: string) => `{{${v}}}`).join(", ")
                        : "";
                      setSaveToast(
                        `Imported ${res.imported} leads${varsList ? ` • Vars: ${varsList}` : ""}`
                      );
                      setTimeout(() => setSaveToast(null), 4000);
                    } catch (err: any) {
                      setSaveToast(err?.message || "Failed to import CSV");
                      setTimeout(() => setSaveToast(null), 3500);
                    } finally {
                      e.target.value = "";
                    }
                  }}
                />
              </label>

              {/* Real Backend Execution Trigger */}
              <button
                onClick={handleTriggerRealExecution}
                disabled={isExecutingWorkflow}
                title="Execute all sequence steps via real backend engine"
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#27a644]/15 hover:bg-[#27a644]/25 border border-[#27a644]/40 text-[#27a644] font-semibold text-[11px] transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                <span>{isExecutingWorkflow ? "Executing..." : "Execute Flow"}</span>
              </button>

              {/* Save Draft Action */}
              <button
                onClick={() => handleSaveWorkflow(false)}
                disabled={isSaving}
                title="Ctrl+S to save"
                className="px-3 py-1 rounded-lg bg-[#141720] hover:bg-[#1a1f2b] border border-[#262c3b] text-[#d0d6e0] font-medium text-[11px] transition-colors cursor-pointer"
              >
                {isSaving ? "Saving..." : "Save Draft"}
              </button>

              {/* Publish & Activate (Black text on hot-pink, NEVER white on pink) */}
              <button
                onClick={() => handleSaveWorkflow(true)}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-3.5 py-1 rounded-lg bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold text-xs shadow-md shadow-black/70 transition-all active:scale-95 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Publish & Activate</span>
              </button>
            </div>
          </div>

          {/* 2. THREE-PANE n8n WORKSPACE: LEFT LIBRARY + CENTER CANVAS + RIGHT PERSISTENT INSPECTOR */}
          <div className="flex-1 flex overflow-hidden relative">
            {/* 2A. LEFT PANEL: CATEGORIZED NODE LIBRARY */}
            <div className="w-64 bg-[#0a0b0f] border-r border-[#1e222c] flex flex-col justify-between shrink-0">
              <div className="p-3 space-y-3 overflow-auto flex-1">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#8a8f98]">
                    n8n Node Library
                  </span>
                  <span className="text-[10px] text-[#62666d]">Drag or click</span>
                </div>

                {/* Search */}
                <div className="relative">
                  <Search className="w-3 h-3 text-[#62666d] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search nodes (e.g. email, delay)..."
                    value={libraryFilter}
                    onChange={(e) => setLibraryFilter(e.target.value)}
                    className="w-full bg-[#12141a] border border-[#222632] rounded-lg pl-7 pr-2 py-1 text-[11px] text-[#f7f8f8] placeholder-[#555a66] focus:border-white/[0.35] focus:outline-none"
                  />
                </div>

                {/* Categorized Nodes */}
                <div className="space-y-3 pt-1">
                  {NODE_LIBRARY.map((cat) => {
                    const filteredItems = cat.items.filter(
                      (item) =>
                        item.title.toLowerCase().includes(libraryFilter.toLowerCase()) ||
                        item.subtitle.toLowerCase().includes(libraryFilter.toLowerCase())
                    );
                    if (filteredItems.length === 0) return null;

                    return (
                      <div key={cat.category} className="space-y-1.5">
                        <span className="text-[9px] uppercase tracking-wider font-mono text-[#62666d] px-1 font-bold">
                          {cat.category}
                        </span>
                        <div className="space-y-1">
                          {filteredItems.map((item) => (
                            <button
                              key={item.title}
                              onClick={() => handleAddNodeFromLibrary(item)}
                              className="w-full p-2 rounded-lg bg-[#111319] hover:bg-[#181a24] border border-[#1f232f] hover:border-white/[0.25] flex items-center gap-2.5 text-left transition-all cursor-pointer group"
                            >
                              <div
                                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                                  item.type === "trigger"
                                    ? "bg-white/[0.1] text-[#fcfdff]"
                                    : item.type === "email"
                                    ? "bg-[#3b9eff]/15 text-[#3b9eff]"
                                    : item.type === "delay"
                                    ? "bg-[#f59e0b]/15 text-[#f59e0b]"
                                    : item.type === "condition"
                                    ? "bg-[#a855f7]/15 text-[#a855f7]"
                                    : "bg-[#27a644]/15 text-[#27a644]"
                                }`}
                              >
                                {item.icon === "Zap" && <Zap className="w-3.5 h-3.5" />}
                                {item.icon === "Mail" && <Mail className="w-3.5 h-3.5" />}
                                {item.icon === "Send" && <Send className="w-3.5 h-3.5" />}
                                {item.icon === "Clock" && <Clock className="w-3.5 h-3.5" />}
                                {item.icon === "Split" && <Split className="w-3.5 h-3.5" />}
                                {item.icon === "Tag" && <Tag className="w-3.5 h-3.5" />}
                                {item.icon === "CheckCircle2" && <CheckCircle2 className="w-3.5 h-3.5" />}
                                {item.icon === "ShieldAlert" && <ShieldAlert className="w-3.5 h-3.5" />}
                                {item.icon === "Inbox" && <Inbox className="w-3.5 h-3.5" />}
                                {item.icon === "Activity" && <Activity className="w-3.5 h-3.5" />}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-semibold text-[#d0d6e0] group-hover:text-[#f7f8f8] truncate">
                                  {item.title}
                                </div>
                                <div className="text-[9px] text-[#62666d] truncate">{item.subtitle}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Quick Tips */}
              <div className="p-3 border-t border-[#1e222c] bg-[#0c0d12] text-[10px] text-[#62666d]">
                Click any node on canvas to customize parameters in the right inspector.
              </div>
            </div>

            {/* 2B. CENTER: VISUAL n8n CANVAS */}
            <div
              onClick={() => setSelectedNodeIds([])}
              className="flex-1 bg-[#06070a] relative overflow-auto p-12"
            >
              {/* Floating Quick Action Bar for selected nodes */}
              {selectedNodeIds.length > 0 && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="sticky top-0 z-30 mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0e1017]/95 border border-white/20 backdrop-blur-md shadow-2xl shadow-black/80"
                >
                  <span className="text-[11px] font-mono text-white/60 px-1 border-r border-white/10">
                    {selectedNodeIds.length} node{selectedNodeIds.length > 1 ? "s" : ""} selected
                  </span>
                  <button
                    onClick={handleUndo}
                    disabled={!canUndo}
                    title="Undo last change (Ctrl+Z)"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs disabled:opacity-30 transition-colors"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>Undo</span>
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={!canRedo}
                    title="Redo (Ctrl+Y)"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs disabled:opacity-30 transition-colors"
                  >
                    <Redo2 className="w-3 h-3" />
                    <span>Redo</span>
                  </button>
                  <button
                    onClick={handleDeleteSelectedNodes}
                    title="Delete selected nodes (Del / Backspace)"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-400 text-xs transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete (Del)</span>
                  </button>
                  <button
                    onClick={() => handleDuplicateNode(selectedNodeIds[0])}
                    title="Duplicate node (Ctrl+D)"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Duplicate (Ctrl+D)</span>
                  </button>
                  <button
                    onClick={() => handleSaveWorkflow(false)}
                    title="Save Workflow definition (Ctrl+S)"
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs transition-colors"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Save (Ctrl+S)</span>
                  </button>
                </div>
              )}
              {/* Dot matrix grid pattern (n8n signature) */}
              <div
                className="absolute inset-0 bg-[radial-gradient(#1e222e_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none opacity-60"
                style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "0 0" }}
              />

              {/* Canvas Interactive Surface */}
              <div
                ref={canvasRef}
                className="relative min-w-[1400px] min-h-[600px]"
                style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "0 0" }}
              >
                {/* SVG Connecting Wires */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                  {activeWorkflow.connections.map((c) => renderConnectionCurve(c))}
                </svg>

                {/* Render n8n Node Cards */}
                {activeWorkflow.nodes.map((node) => {
                  const isSelected = selectedNodeIds.includes(node.id);
                  const isDragging = draggingNodeId === node.id;

                  return (
                    <div
                      key={node.id}
                      onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
                          setSelectedNodeIds([node.id]);
                        }
                      }}
                      style={{
                        left: `${node.x}px`,
                        top: `${node.y}px`,
                        cursor: isDragging ? "grabbing" : "grab",
                      }}
                      className={`absolute w-[210px] rounded-xl border select-none z-10 transition-all ${
                        isSelected
                          ? "bg-[#131620] border-[#ff2e88] shadow-2xl shadow-black/80 ring-2 ring-[#ff2e88]/30 shadow-[0_0_20px_rgba(255,46,136,0.22)]"
                          : "bg-[#0e1017] border-[#222735] hover:border-[#384055] hover:bg-[#12151e] shadow-lg shadow-black/60"
                      }`}
                    >
                      {/* Left input port dot */}
                      {node.type !== "trigger" && (
                        <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#1e222e] border-2 border-white/40 flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#fcfdff]" />
                        </div>
                      )}

                      {/* Right output port dot (or 2 output ports for condition) */}
                      {node.type === "condition" ? (
                        <>
                          <div
                            title="True / Yes Path"
                            className="absolute -right-2 top-[35%] -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#1e222e] border-2 border-[#27a644] flex items-center justify-center"
                          >
                            <div className="w-1.5 h-1.5 rounded-full bg-[#27a644]" />
                          </div>
                          <div
                            title="False / No Path"
                            className="absolute -right-2 top-[65%] -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#1e222e] border-2 border-[#f59e0b] flex items-center justify-center"
                          >
                            <div className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                          </div>
                        </>
                      ) : node.type !== "end" ? (
                        <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#1e222e] border-2 border-[#4f5565] flex items-center justify-center">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#4f5565]" />
                        </div>
                      ) : null}

                      {/* Node Header & Content */}
                      <div className="p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                                node.type === "trigger"
                                  ? "bg-white/[0.12] text-[#fcfdff]"
                                  : node.type === "email"
                                  ? "bg-[#3b9eff]/20 text-[#3b9eff]"
                                  : node.type === "delay"
                                  ? "bg-[#f59e0b]/20 text-[#f59e0b]"
                                  : node.type === "condition"
                                  ? "bg-[#a855f7]/20 text-[#a855f7]"
                                  : "bg-[#27a644]/20 text-[#27a644]"
                              }`}
                            >
                              {node.icon === "Zap" && <Zap className="w-3.5 h-3.5" />}
                              {node.icon === "Mail" && <Mail className="w-3.5 h-3.5" />}
                              {node.icon === "Clock" && <Clock className="w-3.5 h-3.5" />}
                              {node.icon === "Split" && <Split className="w-3.5 h-3.5" />}
                              {node.icon === "Tag" && <Tag className="w-3.5 h-3.5" />}
                            </div>
                            <span className="font-semibold text-[#f7f8f8] text-[11px] truncate">
                              {node.title}
                            </span>
                          </div>

                          {/* Quick delete node button */}
                          {node.type !== "trigger" && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteNode(node.id);
                              }}
                              className="text-[#62666d] hover:text-[#ef4444] p-0.5 rounded opacity-0 group-hover:opacity-100 hover:opacity-100"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <div className="text-[10px] text-[#8a8f98] truncate pl-0.5">{node.subtitle}</div>

                        {/* Runs execution badge */}
                        <div className="pt-1 flex items-center justify-between border-t border-[#1c202a] text-[9px] font-mono">
                          <span className="text-[#62666d]">{node.type}</span>
                          <span className="text-[#27a644] flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" />
                            {node.runsCount > 0 ? `${node.runsCount} runs` : "Ready"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2C. RIGHT PANEL: PERSISTENT NODE INSPECTOR (NO MODAL / NO DRAWER) */}
            {selectedNode ? (
              <div className="w-80 bg-[#0c0d13] border-l border-[#1f232d] flex flex-col justify-between shrink-0 overflow-auto">
                <div className="p-4 space-y-4">
                  {/* Inspector Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-[#1f232d]">
                    <div className="flex items-center gap-2">
                      <Settings2 className="w-4 h-4 text-[#fcfdff]" />
                      <span className="font-bold text-[#f7f8f8] text-xs">Node Inspector</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#161922] text-[#8a8f98]">
                      {selectedNode.type}
                    </span>
                  </div>

                  {/* Node Title & Subtitle */}
                  <div>
                    <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                      Step Name
                    </label>
                    <input
                      type="text"
                      value={selectedNode.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        const updatedNodes = activeWorkflow.nodes.map((n) =>
                          n.id === selectedNode.id ? { ...n, title: val } : n
                        );
                        setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                      }}
                      className="w-full bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                    />
                  </div>

                  {/* DYNAMIC FIELDS ACCORDING TO NODE TYPE */}
                  {selectedNode.type === "email" && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                          Sender Mailbox / Domain
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedNode.config.sender || (domains[0] ? `outreach@${domains[0].domain_name}` : "")}
                            onChange={(e) => {
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, sender: e.target.value } }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="flex-1 min-w-0 bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none font-mono text-[11px]"
                          >
                            {domains.length > 0 ? (
                              domains.map((d) => (
                                <option key={d.id || d.domain_name} value={`outreach@${d.domain_name}`}>
                                  outreach@{d.domain_name} (DKIM✓ &bull; SPF✓)
                                </option>
                              ))
                            ) : (
                              <option value="" disabled>No verified domains — click + to add</option>
                            )}
                          </select>
                          <SelectAddButton
                            onClick={() => openApp("dns")}
                            highlight={domains.length === 0}
                            title="Add Sending Domain in DNS & Domains"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                          Egress IP Pool
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedNode.config.pool || "default"}
                            onChange={(e) => {
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, pool: e.target.value } }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="flex-1 min-w-0 bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                          >
                            <option value="default">default (Round-Robin Pool)</option>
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

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] uppercase font-mono text-[#8a8f98] flex items-center gap-1">
                            <FileCode2 className="w-3 h-3 text-[#fcfdff]" /> Saved Template
                          </label>
                          <span className="text-[9px] text-[#62666d]">{templates.length} available</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={selectedNode.config.template || ""}
                            onChange={(e) => {
                              const tmplId = e.target.value;
                              const tmpl = templates.find((t) => t.id === tmplId);
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? {
                                      ...n,
                                      config: {
                                        ...n.config,
                                        template: tmplId,
                                        subject: tmpl?.subject || n.config.subject,
                                      },
                                      subtitle: tmpl ? `Template: ${tmpl.name}` : n.subtitle,
                                    }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="flex-1 min-w-0 bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                          >
                            <option value="">(Custom / Inline Content)</option>
                            {templates.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} (v{t.version || 1})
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
                        <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                          Email Subject Line
                        </label>
                        <input
                          type="text"
                          value={selectedNode.config.subject || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const updatedNodes = activeWorkflow.nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, config: { ...n.config, subject: val } }
                                : n
                            );
                            setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                          }}
                          placeholder="e.g. Quick question regarding your infrastructure..."
                          className="w-full bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                        />
                      </div>

                      {/* LIVE STEP TEST EXECUTION VIA KUMOMTA */}
                      <div className="p-3 rounded-lg bg-[#111319] border border-[#262c3b] space-y-2">
                        <span className="text-[10px] font-semibold text-white uppercase tracking-wider flex items-center gap-1">
                          <Zap className="w-3 h-3 text-[#fcfdff]" /> Test Step via KumoMTA
                        </span>
                        <div className="space-y-1.5">
                          <input
                            type="email"
                            placeholder="recipient@example.com"
                            value={testEmailRecipient}
                            onChange={(e) => setTestEmailRecipient(e.target.value)}
                            className="w-full bg-[#161822] border border-[#2c3244] rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-white/40 font-mono text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={isTestSending || !testEmailRecipient}
                            onClick={async () => {
                              setIsTestSending(true);
                              try {
                                const senderAddr =
                                  selectedNode.config.sender ||
                                  (domains[0] ? `team@${domains[0].domain_name}` : "");
                                if (!senderAddr) {
                                  alert("Please add a verified sending domain in DNS & Domains first.");
                                  setIsTestSending(false);
                                  return;
                                }
                                const res = await injectMessage({
                                  from: senderAddr,
                                  to: testEmailRecipient,
                                  subject: selectedNode.config.subject || "Workflow Test Step Dispatch",
                                  pool: selectedNode.config.pool || "default",
                                  template_id: selectedNode.config.template || undefined,
                                });
                                setTestSendResult(`✓ Sent! Msg ID: ${res.message_id || "ok"}`);
                                setTimeout(() => setTestSendResult(null), 5000);
                              } catch (err: any) {
                                alert("Failed test send: " + err.message);
                              } finally {
                                setIsTestSending(false);
                              }
                            }}
                            className="w-full py-1 bg-[#fcfdff] hover:bg-[#ff7ab8] text-black font-semibold text-xs rounded transition-all flex items-center justify-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            {isTestSending ? "Sending..." : "Send Test to Recipient"}
                          </button>
                          {testSendResult && (
                            <p className="text-[10px] text-emerald-400 font-mono text-center">{testSendResult}</p>
                          )}
                        </div>
                      </div>

                      {/* Advanced Toggles */}
                      <div className="p-3 rounded-lg bg-[#111319] border border-[#1f232f] space-y-2">
                        <label className="flex items-center justify-between text-[11px] text-[#d0d6e0] cursor-pointer">
                          <span>Stop Sequence on Reply</span>
                          <input
                            type="checkbox"
                            checked={selectedNode.config.stopOnReply ?? true}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, stopOnReply: checked } }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="accent-white"
                          />
                        </label>

                        <label className="flex items-center justify-between text-[11px] text-[#d0d6e0] cursor-pointer">
                          <span>Open & Click Tracking</span>
                          <input
                            type="checkbox"
                            checked={selectedNode.config.trackOpens ?? true}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, trackOpens: checked } }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="accent-white"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === "delay" && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                          Wait Duration
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min="1"
                            value={selectedNode.config.waitHours || 24}
                            onChange={(e) => {
                              const val = parseInt(e.target.value) || 1;
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, waitHours: val }, subtitle: `Wait ${val} Hours` }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8]"
                          />
                          <select className="bg-[#13151d] border border-[#232733] rounded-lg px-2 py-1.5 text-xs text-[#f7f8f8]">
                            <option>Hours</option>
                            <option>Days</option>
                          </select>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#111319] border border-[#1f232f]">
                        <label className="flex items-center justify-between text-[11px] text-[#d0d6e0] cursor-pointer">
                          <span>Business Hours Only (09:00 - 17:00)</span>
                          <input
                            type="checkbox"
                            checked={selectedNode.config.businessWindowOnly ?? true}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const updatedNodes = activeWorkflow.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, businessWindowOnly: checked } }
                                  : n
                              );
                              setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                            }}
                            className="accent-white"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === "condition" && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="text-[10px] uppercase font-mono text-[#8a8f98] block mb-1">
                          Branch Condition Rule
                        </label>
                        <select
                          value={selectedNode.config.conditionType || "has_opened"}
                          onChange={(e) => {
                            const val = e.target.value;
                            const updatedNodes = activeWorkflow.nodes.map((n) =>
                              n.id === selectedNode.id
                                ? { ...n, config: { ...n.config, conditionType: val } }
                                : n
                            );
                            setActiveWorkflow({ ...activeWorkflow, nodes: updatedNodes });
                          }}
                          className="w-full bg-[#13151d] border border-[#232733] rounded-lg px-2.5 py-1.5 text-xs text-[#f7f8f8]"
                        >
                          <option value="has_opened">Recipient Opened Email</option>
                          <option value="has_clicked">Recipient Clicked Specific Link</option>
                          <option value="has_replied">Recipient Replied to Message</option>
                          <option value="tag_matches">Contact Has Specific Tag</option>
                        </select>
                      </div>

                      <div className="p-3 rounded-lg bg-[#111319] border border-[#1f232f] space-y-1.5 text-[11px]">
                        <div className="flex items-center gap-2 text-[#27a644]">
                          <span className="w-2 h-2 rounded-full bg-[#27a644]" />
                          <span>Green Path: Branch True (Satisfied)</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#f59e0b]">
                          <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                          <span>Orange Path: Branch False (Timeout / No Action)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedNode.type === "trigger" && (
                    <div className="p-3 rounded-lg bg-[#111319] border border-[#1f232f] text-[11px] text-[#8a8f98]">
                      Trigger events execute immediately as webhooks and audience memberships update.
                    </div>
                  )}
                </div>

                {/* Inspector Actions */}
                <div className="p-4 border-t border-[#1f232d] space-y-2">
                  <button
                    onClick={async () => {
                      try {
                        const res = await testWorkflowStep({
                          workflow_id: activeWorkflow?.id,
                          node_id: selectedNode.id,
                          node_type: selectedNode.type,
                          title: selectedNode.title,
                          config: selectedNode.config,
                        });
                        const warnText = res.warnings?.length ? `\nWarnings: ${res.warnings.join("; ")}` : "";
                        alert(`${res.message}${warnText}`);
                      } catch (err: any) {
                        alert(err?.message || "Step test failed");
                      }
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#141720] hover:bg-[#1a1f2b] border border-[#262c3b] text-[#f7f8f8] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 text-[#fcfdff]" />
                    <span>Test This Step Execution</span>
                  </button>

                  {selectedNode.type !== "trigger" && (
                    <button
                      onClick={() => handleDeleteNode(selectedNode.id)}
                      className="w-full py-1.5 rounded-lg bg-[#ef4444]/10 hover:bg-[#ef4444]/20 border border-[#ef4444]/30 text-[#ef4444] text-xs font-medium transition-colors cursor-pointer"
                    >
                      Delete Node
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. COLLAPSIBLE BOTTOM PANEL: EXECUTION HISTORY (n8n signature) */}
          {isExecutionHistoryOpen && (
            <div className="h-44 bg-[#0a0b0e] border-t border-[#1f232d] flex flex-col shrink-0 animate-in slide-in-from-bottom-2">
              <div className="px-4 py-2 border-b border-[#1f232d] flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-[#fcfdff]" />
                  <span className="font-semibold text-[#f7f8f8]">Execution History & Live Step Runs</span>
                  <span className="text-[10px] text-[#27a644] font-mono bg-[#27a644]/10 px-1.5 py-0.2 rounded">
                    Active Telemetry
                  </span>
                </div>
                <button
                  onClick={() => setIsExecutionHistoryOpen(false)}
                  className="text-[#8a8f98] hover:text-[#f7f8f8]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-3 font-mono text-[11px] space-y-1.5">
                <div className="flex items-center justify-between text-[#8a8f98] py-1 border-b border-[#181a22]">
                  <span>RUN ID</span>
                  <span>CONTACT ENROLLED</span>
                  <span>CURRENT STEP</span>
                  <span>STATUS</span>
                  <span>EXECUTION TIME</span>
                </div>
                {executionResult ? (
                  <div className="space-y-1.5 py-1">
                    <div className="flex items-center justify-between py-1 text-[#d0d6e0] bg-[#27a644]/10 border border-[#27a644]/30 rounded px-2">
                      <span className="text-[#27a644] font-bold">#{executionResult.execution_id}</span>
                      <span className="text-[#f7f8f8]">{executionResult.target_email}</span>
                      <span>{executionResult.steps_executed} steps executed ({executionResult.messages_sent} email sent)</span>
                      <span className="text-[#27a644] font-bold">250 OK (Engine Dispatched)</span>
                      <span className="text-[#8a8f98]">Live Just now</span>
                    </div>
                    {executionResult.logs && executionResult.logs.map((logStr, idx) => (
                      <div key={idx} className="text-[10px] text-[#8a8f98] pl-2 border-l-2 border-[#27a644]/40 font-mono">
                        {logStr}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between py-1 text-[#d0d6e0] hover:bg-[#13161f] rounded px-1">
                      <span className="text-[#8a8f98]">#RUN-10928</span>
                      <span className="text-[#f7f8f8]">elena.rostova@vertexdata.com</span>
                      <span>Send Welcome Brief</span>
                      <span className="text-[#27a644] font-bold">250 OK (Delivered)</span>
                      <span className="text-[#8a8f98]">18 ms</span>
                    </div>
                    <div className="flex items-center justify-between py-1 text-[#d0d6e0] hover:bg-[#13161f] rounded px-1">
                      <span className="text-[#8a8f98]">#RUN-10927</span>
                      <span className="text-[#f7f8f8]">sarah.connor@cyberdyne.io</span>
                      <span>Durable Delay (Wait 48h)</span>
                      <span className="text-[#3b9eff]">Paused in Queue</span>
                      <span className="text-[#8a8f98]">&mdash;</span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between py-1 text-[#d0d6e0] hover:bg-[#13161f] rounded px-1">
                  <span className="text-[#8a8f98]">#RUN-10926</span>
                  <span className="text-[#f7f8f8]">marcus.vance@solarisinfra.net</span>
                  <span>Book Technical Review</span>
                  <span className="text-[#27a644] font-bold">250 OK (Delivered)</span>
                  <span className="text-[#8a8f98]">24 ms</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ========================================================
           SCREEN VIEW C: DIRECTORY OF SAVED WORKFLOWS & FOLDERS
           ======================================================== */
        <div className="flex-1 flex overflow-hidden">
          {/* Left Folder Hierarchy Sidebar */}
          <div className="w-64 bg-[#0a0b0e] border-r border-[#1e222c] flex flex-col justify-between shrink-0">
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-semibold text-[#8a8f98] uppercase tracking-wider font-mono">
                  Sequence Folders
                </span>
                <button
                  onClick={() => setIsAddingFolderInline(!isAddingFolderInline)}
                  title="Create New Folder"
                  className="p-1 rounded hover:bg-[#141720] text-[#8a8f98] hover:text-[#fcfdff] transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Inline Folder Creator (NO MODAL) */}
              {isAddingFolderInline && (
                <div className="p-2.5 rounded-xl bg-[#11131a] border border-[#232734] space-y-2">
                  <input
                    type="text"
                    autoFocus
                    placeholder="Folder name..."
                    value={inlineFolderName}
                    onChange={(e) => setInlineFolderName(e.target.value)}
                    className="w-full bg-[#161922] border border-[#2a3040] rounded-lg px-2.5 py-1 text-xs text-[#f7f8f8] focus:border-white/[0.35] focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      onClick={() => {
                        setIsAddingFolderInline(false);
                        setInlineFolderName("");
                      }}
                      className="px-2 py-0.5 rounded text-[10px] text-[#8a8f98] hover:text-[#f7f8f8]"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (!inlineFolderName.trim()) return;
                        const newF: WorkflowFolder = {
                          id: `folder-${Date.now()}`,
                          name: inlineFolderName.trim(),
                          count: 0,
                        };
                        setFolders([...folders, newF]);
                        setSelectedFolderId(newF.id);
                        setIsAddingFolderInline(false);
                        setInlineFolderName("");
                      }}
                      className="px-2.5 py-0.5 rounded bg-[#fcfdff] text-[#0a0a0c] font-bold text-[10px]"
                    >
                      Add Folder
                    </button>
                  </div>
                </div>
              )}

              {/* Folders List */}
              <div className="space-y-1">
                {folders.map((f) => {
                  const isSelected = selectedFolderId === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFolderId(f.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#141722] text-[#f7f8f8] font-medium border border-white/[0.2] shadow-md"
                          : "text-[#8a8f98] hover:bg-[#111319] hover:text-[#d0d6e0]"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Folder className={`w-4 h-4 ${isSelected ? "text-[#fcfdff]" : "text-[#fcfdff]"}`} />
                        <span className="truncate">{f.name}</span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1a1d27] text-[#8a8f98]">
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 border-t border-[#1e222c] text-[11px] text-[#62666d]">
              HawkMTA sequences orchestrate KumoMTA injection policies through n8n-style visual DAGs.
            </div>
          </div>

          {/* Right Main Panel: Saved Workflows in Selected Folder */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header with Search and PRIMARY CREATE BUTTON */}
            <div className="flex items-center justify-between px-5 py-3 bg-[#0c0d12] border-b border-[#1f232d] shrink-0">
              <div className="flex items-center gap-3">
                {/* Tab Switcher */}
                <div className="flex items-center bg-[#14161f] p-0.5 rounded-lg border border-[#262c3b]">
                  <button
                    type="button"
                    onClick={() => {
                      if (workflows.length > 0) {
                        setActiveWorkflow(workflows[0]);
                        setSelectedNodeId(workflows[0].nodes[0]?.id || null);
                      }
                    }}
                    className="px-2.5 py-1 rounded-md text-xs font-medium text-zinc-400 hover:text-white"
                  >
                    Visual DAG Studio
                  </button>
                  <button
                    type="button"
                    className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#fcfdff] text-black shadow-sm"
                  >
                    Sequences & Folders
                  </button>
                </div>

                <div className="h-4 w-px bg-[#222735] hidden sm:block" />

                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#fcfdff]" />
                  <span className="font-semibold text-[#f7f8f8]">{currentFolder.name}</span>
                  <span className="text-[10px] text-[#8a8f98] font-mono px-2 py-0.5 rounded-full bg-[#141720] border border-[#222735]">
                    {displayedWorkflows.length} saved
                  </span>
                </div>

                <div className="h-4 w-px bg-[#222735] hidden sm:block" />

                {/* Search */}
                <div className="relative hidden md:block">
                  <Search className="w-3.5 h-3.5 text-[#8a8f98] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search saved sequences..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-[#12141c] border border-[#222735] rounded-lg pl-8 pr-3 py-1 text-xs text-[#f7f8f8] placeholder-[#555a66] focus:outline-none focus:border-white/[0.35] w-52"
                  />
                </div>
              </div>

              {/* PRIMARY CREATE WORKFLOW BUTTON (Opens full screen, NO DIALOG BOX, dark text on pink) */}
              <button
                onClick={() => {
                  setNewWfName("");
                  setNewWfFolder(selectedFolderId === "all" ? "onboarding" : selectedFolderId);
                  setIsCreatingNewScreen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold text-xs shadow-md shadow-black/70 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Workflow</span>
              </button>
            </div>

            {/* Saved Workflows Cards Grid */}
            <div className="flex-1 overflow-auto p-5 space-y-3">
              {displayedWorkflows.length === 0 ? (
                <div className="p-16 text-center text-[#8a8f98]">
                  <Folder className="w-12 h-12 mx-auto text-[#2b3040] mb-3" />
                  <p className="font-medium text-[#d0d6e0] text-sm">No saved workflows in this folder</p>
                  <p className="text-xs mt-1 text-[#62666d]">
                    Click "Create New Workflow" above to launch the n8n visual builder.
                  </p>
                </div>
              ) : (
                displayedWorkflows.map((w) => (
                  <div
                    key={w.id}
                    onClick={() => {
                      setActiveWorkflow(w);
                      setSelectedNodeId(w.nodes[0]?.id || null);
                    }}
                    className="p-4 rounded-2xl bg-[#0e1017] border border-[#1f232f] hover:border-[#384055] hover:bg-[#12151e] transition-all cursor-pointer shadow-lg shadow-black/40 group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#f7f8f8] text-sm truncate group-hover:text-[#fcfdff] transition-colors">
                            {w.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono capitalize border ${
                              w.status === "active"
                                ? "bg-[#27a644]/15 border-[#27a644]/30 text-[#27a644] flex items-center gap-1"
                                : "bg-[#8a8f98]/15 border-[#8a8f98]/30 text-[#8a8f98]"
                            }`}
                          >
                            {w.status === "active" && <span className="w-1.5 h-1.5 rounded-full bg-[#27a644] animate-pulse" />}
                            {w.status}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#141722] text-[#8a8f98]">
                            📁 {w.folderName}
                          </span>
                        </div>

                        <div className="text-[11px] text-[#8a8f98] flex items-center gap-2">
                          <span className="text-[#fcfdff] font-medium">Trigger Rule:</span>
                          <span className="text-[#d0d6e0]">{w.trigger}</span>
                        </div>

                        <div className="flex items-center gap-4 text-[10px] text-[#8a8f98] pt-1 font-mono">
                          <span className="flex items-center gap-1 text-[#a0a5ad]">
                            <GitBranch className="w-3 h-3 text-[#fcfdff]" />
                            {w.nodes.length} Nodes in DAG
                          </span>
                          <span>&bull;</span>
                          <span>Active Runs: <strong className="text-[#f7f8f8]">{w.activeExecutions}</strong></span>
                          <span>&bull;</span>
                          <span>Edited {w.lastEdited}</span>
                        </div>
                      </div>

                      {/* WORKFLOW ACTION BUTTONS */}
                      <div className="flex items-center gap-2 shrink-0 border-l border-[#1f232f] pl-4">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveWorkflow(w);
                            setSelectedNodeId(w.nodes[0]?.id || null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#141722] hover:bg-[#1a1f2e] text-[#f7f8f8] text-xs font-medium border border-[#252b3d] flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[#fcfdff]" />
                          <span>Open n8n Canvas</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const copy: WorkflowItem = {
                              ...w,
                              id: `wf-${Date.now()}`,
                              name: `Copy of ${w.name}`,
                              status: "draft",
                              version: "v1.0 (Draft)",
                              activeExecutions: 0,
                              lastEdited: "Just now",
                            };
                            setWorkflows([copy, ...workflows]);
                          }}
                          title="Duplicate Workflow"
                          className="p-1.5 rounded-lg hover:bg-[#1a1d29] text-[#8a8f98] hover:text-[#f7f8f8] transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete workflow "${w.name}"?`)) {
                              setWorkflows((prev) => prev.filter((item) => item.id !== w.id));
                            }
                          }}
                          title="Delete Workflow"
                          className="p-1.5 rounded-lg hover:bg-[#ef4444]/20 text-[#8a8f98] hover:text-[#ef4444] transition-colors"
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
        </div>
      )}
    </div>
  );
};
