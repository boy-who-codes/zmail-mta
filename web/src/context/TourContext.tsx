"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { AppId } from "../types/os";

export interface TourStep {
  title: string;
  tagline?: string;
  description: string;
  target?: string; // CSS selector or description
  badge?: string;
  highlights?: string[];
}

export interface AppTourConfig {
  appId: AppId;
  appName: string;
  iconName: string;
  category: string;
  steps: TourStep[];
}

export const SYSTEM_ONBOARDING_TOUR: TourStep[] = [
  {
    title: "Welcome to HawkMTA OS",
    tagline: "Self-Hosted High-Throughput Email Operating System",
    description:
      "HawkMTA pairs the KumoMTA Rust delivery engine with Dovecot/Roundcube mailboxes, visual automation, and live compliance controls. Everything runs on your own server with zero per-email markup.",
    badge: "1. Overview",
    highlights: [
      "Master Admins see all 20 apps (infra, DNS, IPs, tenants, terminal, and sending)",
      "Tenants see only their sending workspace (Campaigns, Contacts, Analytics, Webmail)",
      "Click the (?) icon in any window titlebar anytime to replay that app's guide",
    ],
  },
  {
    title: "Top Bar & Command Palette (⌘K)",
    tagline: "Live Server Telemetry & Instant App Search",
    description:
      "The top bar shows your active node IP, CPU/RAM usage, queue depth, and role badge. Press ⌘K (or Ctrl+K) anywhere to jump straight to any app without hunting through icons.",
    badge: "2. Navigation",
    highlights: [
      "Filter desktop icons by category or switch between Sections and Compact Grid",
      "Watch live KumoMTA, Redis, TSA, and Dovecot service health at a glance",
      "Use the Notifications bell for real-time bounce, RBL, and delivery alerts",
    ],
  },
  {
    title: "Bottom Dock & Window Manager",
    tagline: "Multitask Like a Real Desktop",
    description:
      "Open multiple apps side by side, drag them by the titlebar, resize from any edge, or minimize to the bottom dock. Illuminated dots under dock icons show which apps are currently open.",
    badge: "3. Workspace",
    highlights: [
      "Hover any dock icon to preview its name and purpose",
      "Click the bottom-right (i) button anytime to restart this system walkthrough",
      "Lock Screen or Sign Out from the dock or top-right user menu",
    ],
  },
  {
    title: "Exact 5-Step Setup Order (Start Here)",
    tagline: "Follow This Order to Avoid Deliverability Issues",
    description:
      "If this is a fresh server, complete these 5 apps in order before blasting campaigns. Skipping DNS or rDNS is the #1 reason emails land in spam.",
    badge: "4. Launch Order",
    highlights: [
      "Step 1 — DNS & Domains: Add your domain, generate 2048-bit DKIM, publish SPF/DMARC, and issue SSL",
      "Step 2 — IP Pools: Verify your public IPv4, set PTR/rDNS at your host, and enable a warmup schedule",
      "Step 3 — Mailbox Pools: Create sender addresses (e.g. hello@yourdomain.com) with IMAP/SMTP logins",
      "Step 4 — Campaigns (Compliance Studio): Review your legal footer & opt-out links",
      "Step 5 — Campaigns / SMTP Connect / Webhooks: Send via UI, external app SMTP, or REST API",
    ],
  },
  {
    title: "Built-In Legal Compliance (Updatable)",
    tagline: "CAN-SPAM, GDPR, CCPA/CPRA, India DPDP 2023 & RFC 8058",
    description:
      "Outbound campaigns automatically attach RFC 8058 One-Click Unsubscribe headers plus live /unsubscribe, /subscribe, and /privacy-preferences links. Rules are fully editable when laws change.",
    badge: "5. Compliance",
    highlights: [
      "Open Campaigns → Compliance Studio to toggle compulsory rules or add new ones",
      "Recipients clicking Unsubscribe or Privacy Opt-Out are auto-added to Suppression",
      "Edit footer link labels and your Grievance / DPO email without redeploying",
    ],
  },
];

export const APP_TOURS: Record<string, AppTourConfig> = {
  campaigns: {
    appId: "campaigns",
    appName: "Campaigns",
    iconName: "Send",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Create & Dispatch Email Campaigns",
        tagline: "Step-by-Step Broadcast & Sequence Sending",
        description:
          "Use Campaigns to send one-off broadcasts or multi-step outreach. Always pick a verified sending domain and active mailbox pool so KumoMTA signs every message with DKIM.",
        badge: "1. Dispatch",
        highlights: [
          "Click + New Campaign, choose a template or write HTML/text, and pick your target list",
          "Use Send Test first to verify inbox rendering and DKIM pass before launching",
          "Pause, duplicate, or inspect delivery counts (Sent, Delivered, Opened, Bounced) live",
        ],
      },
      {
        title: "Sender Rotation & Drip Cadence",
        tagline: "Stay Below ISP Per-Inbox Rate Limits",
        description:
          "Instead of blasting 10,000 emails from one address, rotate automatically across your Mailbox Pool and enroll leads in multi-step follow-ups that auto-stop when a prospect replies.",
        badge: "2. Rotation",
        highlights: [
          "Mailbox rotation spreads volume evenly across all healthy inboxes on your domain",
          "Auto-stop checks Inbound replies and pauses future follow-up steps immediately",
          "Sequence leads and stats are persisted on disk across server restarts",
        ],
      },
      {
        title: "Updatable Compliance Studio",
        tagline: "Mandatory Opt-In, Opt-Out & Privacy Rights",
        description:
          "Open the Compliance Studio panel inside Campaigns to customize your compulsory CAN-SPAM, GDPR, CCPA, and DPDP 2023 rules, footer labels, and grievance contact.",
        badge: "3. Compliance",
        highlights: [
          "Toggle any rule Active or Compulsory, or click + Add Rule for new regulations",
          "Every campaign auto-injects /unsubscribe, /subscribe, and /privacy-preferences links",
          "RFC 8058 List-Unsubscribe-Post headers are added automatically for Gmail & Yahoo",
        ],
      },
    ],
  },
  mailboxes: {
    appId: "mailboxes",
    appName: "Mailbox Pools",
    iconName: "Mailbox",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Create Sender Mailboxes & Pools",
        tagline: "Real Dovecot IMAP + KumoMTA SMTP Accounts",
        description:
          "Each mailbox here is a real two-way email account backed by Dovecot IMAP and KumoMTA SMTP. Group mailboxes into Pools so Campaigns can rotate senders automatically.",
        badge: "1. Mailboxes",
        highlights: [
          "Use Bulk Create to spin up multiple addresses (e.g. alex@, sarah@, team@) in seconds",
          "Set per-mailbox daily send caps and hourly limits to protect sender reputation",
          "Copy IMAP/SMTP credentials to connect Outlook, Apple Mail, or external outreach tools",
        ],
      },
      {
        title: "Rotation Simulator & AI Warmup",
        tagline: "Test Pool Distribution & Ramp Volume Safely",
        description:
          "Use Simulate Rotation to preview which mailbox sends next under Round-Robin or Least-Utilized mode, and enable AI Warmup to build domain trust gradually.",
        badge: "2. Warmup & Rotation",
        highlights: [
          "Warmup starts low and ramps daily volume automatically while monitoring bounces",
          "Auto-pauses if bounce rate spikes or inbox placement drops",
          "All AI warmup threads and settings persist on disk across restarts",
        ],
      },
    ],
  },
  webmail: {
    appId: "webmail",
    appName: "Roundcube Webmail",
    iconName: "Mail",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Read & Reply in Roundcube",
        tagline: "Full IMAP Webmail Client for Your Mailboxes",
        description:
          "Roundcube connects directly to your local Dovecot IMAP server so you can read replies, send manual emails, organize folders, and manage signatures in a dedicated tab.",
        badge: "1. Webmail",
        highlights: [
          "Log in using any mailbox email + password created in Mailbox Pools",
          "Replies sent from Roundcube go out through KumoMTA with full DKIM signing",
          "Great for checking prospect replies and testing two-way mailbox delivery",
        ],
      },
    ],
  },
  workflows: {
    appId: "workflows",
    appName: "Workflows",
    iconName: "GitBranch",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Visual Automation Canvas",
        tagline: "Build Trigger → Delay → Condition → Email Flows",
        description:
          "Drag and connect nodes on the canvas to automate follow-ups, webhook triggers, and branching logic based on opens, replies, or contact stages.",
        badge: "1. Canvas",
        highlights: [
          "Organize automations into folders and start from built-in playbooks or a blank graph",
          "Click any node to edit its subject, template, delay, or condition in the right Inspector",
          "Use Undo/Redo and Save Workflow before running",
        ],
      },
      {
        title: "Test Step & Live Execution",
        tagline: "Validate Every Node Before Going Live",
        description:
          "Select any node and click Test This Step Execution to run a real backend dry-run check (sender readiness, webhook URL validity, subject check) before executing the full workflow.",
        badge: "2. Testing",
        highlights: [
          "Test This Step Execution validates the node against live backend state (250 OK)",
          "Execute Workflow runs the graph end-to-end against a target contact",
          "Check execution logs right inside the workflow panel",
        ],
      },
    ],
  },
  templates: {
    appId: "templates",
    appName: "Templates & Radar",
    iconName: "FileCode2",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Reusable Email Templates & Variables",
        tagline: "HTML + Plain Text with Personalization Tags",
        description:
          "Create reusable email templates with personalization variables like {{first_name}}, {{company}}, and spintax variations so every recipient gets unique, natural copy.",
        badge: "1. Editor",
        highlights: [
          "Start from built-in starters or write custom HTML and plain-text fallbacks",
          "Click any variable tag to copy it straight to your clipboard",
          "Preview desktop/mobile rendering before attaching to a Campaign",
        ],
      },
      {
        title: "Spam & Deliverability Radar",
        tagline: "Catch Spam Triggers Before You Send",
        description:
          "Templates & Radar scans your subject line and body for spam trigger words, missing plain-text parts, excessive links, or broken personalization tags.",
        badge: "2. Radar",
        highlights: [
          "Fix high-risk phrases flagged by the Radar before launching bulk sends",
          "Always include a clean plain-text version alongside HTML",
          "Leave footer opt-out links to Compliance Studio so they stay legally accurate",
        ],
      },
    ],
  },
  contacts: {
    appId: "contacts",
    appName: "Contacts",
    iconName: "Users",
    category: "Outreach & Sending",
    steps: [
      {
        title: "Audience Directory & CSV Import",
        tagline: "Manage Leads, Stages & Lists in One Place",
        description:
          "Add contacts manually or upload a CSV file. Segment contacts by List and Stage (Lead, Demo Booked, Customer, Churned) and export clean lists anytime.",
        badge: "1. Directory",
        highlights: [
          "Use Import CSV to bulk-load prospects with automatic deduplication",
          "Filter by stage/list or select multiple rows for bulk actions",
          "Export CSV downloads your current contact directory with auth token support",
        ],
      },
      {
        title: "Built-In Bulk Email Hygiene Verifier",
        tagline: "Remove Disposable & Dead Domains Before Sending",
        description:
          "Paste raw emails or run bulk verification to check syntax, disposable domains, and MX records — then click Import Clean Leads so bad addresses never hurt your bounce rate.",
        badge: "2. Verification",
        highlights: [
          "Flags invalid syntax, throwaway domains, and domains with no MX record",
          "Keeps your hard bounce rate well below the 2% ISP danger threshold",
          "Only verified clean leads are imported into your sending lists",
        ],
      },
    ],
  },
  sandbox: {
    appId: "sandbox",
    appName: "MailSandbox",
    iconName: "FlaskConical",
    category: "Deliverability & Reputation",
    steps: [
      {
        title: "Pre-Flight Inbox Placement & Seed Testing",
        tagline: "Test Before Blasting Your Whole List",
        description:
          "MailSandbox lets you run pre-flight deliverability checks and live seed probes to verify SPF, DKIM, DMARC, and inbox vs. spam placement before a campaign goes out.",
        badge: "1. Pre-Flight",
        highlights: [
          "Select a sender mailbox, paste your subject/body, and run a Pre-Flight Check",
          "Inspect live Seed Mesh results across major providers",
          "Catch authentication or content issues on 1 test message instead of 10,000",
        ],
      },
    ],
  },
  suppressions: {
    appId: "suppressions",
    appName: "Suppressions",
    iconName: "ShieldOff",
    category: "Deliverability & Reputation",
    steps: [
      {
        title: "Global Do-Not-Email Shield",
        tagline: "Hard Bounces, Complaints & Opt-Outs Blocked Automatically",
        description:
          "Any address in Suppressions is automatically blocked at the KumoMTA/API ingestion layer so you never accidentally re-email someone who bounced, complained, or unsubscribed.",
        badge: "1. Shield",
        highlights: [
          "Unsubscribes (/unsubscribe) and Privacy Opt-Outs auto-insert entries here",
          "Import or export suppression lists via CSV (supports exact emails or @domain.com)",
          "Use the Bounce Classifier simulator to test how SMTP 5xx codes are categorized",
        ],
      },
    ],
  },
  inbound: {
    appId: "inbound",
    appName: "Inbound & ARF",
    iconName: "Inbox",
    category: "Deliverability & Reputation",
    steps: [
      {
        title: "Inbound MX Capture & Reply Attribution",
        tagline: "Two-Way Replies & Automatic Sequence Stop",
        description:
          "View incoming replies captured by your server, inspect raw RFC 5322 headers/SPF/DKIM results, and configure inbound routing rules to forward events to webhooks.",
        badge: "1. Inbound",
        highlights: [
          "Prospect replies automatically stop active drip sequences for that lead",
          "Create Inbound Routes to match recipient patterns and forward payloads",
          "Inspect full raw MIME message bodies and authentication verdicts",
        ],
      },
      {
        title: "RFC 5965 Abuse Feedback Loop (ARF)",
        tagline: "Auto-Suppress ISP Spam Complaints",
        description:
          "When an ISP sends a Feedback Loop (ARF) complaint report, HawkMTA parses the complaining recipient and adds them to Suppressions immediately.",
        badge: "2. ARF Loop",
        highlights: [
          "Click Simulate ARF Report to test how abuse feedback auto-suppresses recipients",
          "Protects domain reputation by never emailing complainers a second time",
        ],
      },
    ],
  },
  dns: {
    appId: "dns",
    appName: "DNS & Domains",
    iconName: "Globe",
    category: "Domains & Network",
    steps: [
      {
        title: "Add Domain & Generate SPF / DKIM / DMARC",
        tagline: "Step 1 for Every New Sending Server",
        description:
          "Add your sending domain (e.g. mail.yourdomain.com) to generate a 2048-bit RSA DKIM keypair, SPF record, and DMARC policy. Green checkmarks mean DNS is live and verified.",
        badge: "1. Domain Auth",
        highlights: [
          "Click + Add Domain (or Batch Add) to register your domain",
          "Use Verify DNS to run live authoritative DNS lookups for MX, SPF, DKIM, and DMARC",
          "Download a BIND Zone file or copy individual TXT/MX records",
        ],
      },
      {
        title: "Cloudflare 1-Click Sync & SSL Certificates",
        tagline: "Publish DNS Records & Provision HTTPS in Seconds",
        description:
          "Paste a Cloudflare API token to push all required DNS records automatically, and provision/renew Let's Encrypt SSL certificates for your mail hostname.",
        badge: "2. Cloudflare & SSL",
        highlights: [
          "1-Click Cloudflare Sync discovers your Zone ID automatically",
          "SSL Manager provisions and renews TLS certificates for HTTPS & STARTTLS",
        ],
      },
      {
        title: "rDNS (PTR) & FCrDNS Audit",
        tagline: "Mandatory for Gmail, Yahoo & Microsoft Delivery",
        description:
          "Verify that your server's public IPv4 resolves via PTR to your mail hostname, and that hostname resolves back to the same IP (FCrDNS).",
        badge: "3. rDNS Check",
        highlights: [
          "Run the built-in rDNS Checker before sending bulk traffic",
          "Follow the host-specific PTR instructions (AWS, Hetzner, DO, OVH, Contabo) if unconfigured",
        ],
      },
    ],
  },
  ippools: {
    appId: "ippools",
    appName: "IP Pools & Warmup",
    iconName: "Network",
    category: "Domains & Network",
    steps: [
      {
        title: "Manage Sending IPs & Egress Pools",
        tagline: "Separate Transactional, Outreach & Warmup Traffic",
        description:
          "Assign your server's public IPv4 addresses to named IP Pools (e.g. default, transactional, marketing) and sync them straight into KumoMTA's sources.toml.",
        badge: "1. Pools",
        highlights: [
          "Keep high-priority transactional mail in a separate pool from cold outreach",
          "Click Sync to KumoMTA after editing pools or IPs so Lua/TOML configs update live",
          "Assign a Dedicated Pool per Tenant in Subaccounts for strict reputation isolation",
        ],
      },
      {
        title: "IP Warmup Schedules",
        tagline: "Ramp New IPs Without Triggering 421/Spam Blocks",
        description:
          "Attach a daily warmup schedule to any new IP or pool. Track daily progress, pause/resume anytime, or advance days manually as your IP builds trust.",
        badge: "2. IP Warmup",
        highlights: [
          "Never blast 100k emails on Day 1 from a cold IP — start with a warmup schedule",
          "Monitor daily target vs. actual sent right in the Warmup tab",
        ],
      },
    ],
  },
  smtp_connect: {
    appId: "smtp_connect",
    appName: "SMTP Connect",
    iconName: "Plug",
    category: "Domains & Network",
    steps: [
      {
        title: "Connect External Apps via SMTP Relay",
        tagline: "WordPress, CRM, Node.js, Python, Postfix & More",
        description:
          "Create dedicated SMTP credentials (username + password) so any external app can relay mail through HawkMTA on port 587/2525 with full DKIM signing and tracking.",
        badge: "1. SMTP Auth",
        highlights: [
          "Create separate SMTP credentials per app so you can toggle or revoke them anytime",
          "Copy ready-to-paste host, port, TLS, and auth snippets",
          "Use Test Connection to verify live SMTP handshake and auth",
        ],
      },
      {
        title: "IP Whitelist & Live Connection Logs",
        tagline: "Optional IP-Based Relay & Real-Time Handshake Audit",
        description:
          "Allow trusted server IPs to relay without per-message auth if needed, and inspect incoming SMTP connection attempts in real time.",
        badge: "2. Security",
        highlights: [
          "Prefer strong SMTP credentials over open IP whitelists on public networks",
          "Check Live Connection Logs to debug failed auth or TLS issues instantly",
        ],
      },
    ],
  },
  analytics: {
    appId: "analytics",
    appName: "Analytics",
    iconName: "BarChart3",
    category: "Monitoring & Queues",
    steps: [
      {
        title: "Live Delivery & Engagement Telemetry",
        tagline: "100% Observed Data — Zero Fake Numbers",
        description:
          "Track real-time Sent, Delivered, Opened, Bounced, and Queued counts across 24h, 7d, 30d, or custom calendar ranges, plus a live ISP breakdown.",
        badge: "1. Metrics",
        highlights: [
          "Switch 24h / 7d / 30d or pick a custom date range to query live backend windows",
          "Toggle chart series (Volume, Delivered, Opened) and inspect hover tooltips",
          "Export a CSV or print a White-Label Client Audit report backed by live metrics",
        ],
      },
    ],
  },
  kumomta: {
    appId: "kumomta",
    appName: "KumoMTA Engine",
    iconName: "Cpu",
    category: "Monitoring & Queues",
    steps: [
      {
        title: "Live Queue Control & Traffic Shaping",
        tagline: "Inspect, Suspend, Resume, or Bounce Queues",
        description:
          "Monitor KumoMTA's live RocksDB spool, active destination queues, and per-ISP rate limits (Gmail, Outlook, Yahoo, iCloud).",
        badge: "1. Queues",
        highlights: [
          "Suspend a destination queue if an ISP is throttling, or Resume when ready",
          "Bounce/purge stuck test domains (e.g. accidental @target.com test emails) cleanly",
          "Edit per-domain connection limits and message rates in Traffic Shaping",
        ],
      },
    ],
  },
  webhooks: {
    appId: "webhooks",
    appName: "Webhooks",
    iconName: "Webhook",
    category: "Monitoring & Queues",
    steps: [
      {
        title: "HMAC-Signed Real-Time Event Streaming",
        tagline: "Push Delivered, Bounced, Opened & Unsubscribe Events",
        description:
          "Subscribe your external backend or CRM to real-time HawkMTA events. Every payload is signed with HMAC-SHA256 so your receiver can verify authenticity.",
        badge: "1. Event Bus",
        highlights: [
          "Add a webhook URL, pick event types, and copy the signing secret",
          "Click Trigger Test Event to verify your endpoint receives and acknowledges 200 OK",
          "Toggle subscriptions on/off or run throughput benchmarks anytime",
        ],
      },
    ],
  },
  subaccounts: {
    appId: "subaccounts",
    appName: "Subaccounts & Tenants",
    iconName: "Building2",
    category: "System & Administration",
    steps: [
      {
        title: "Multi-Tenant Customer Isolation (Admin Only)",
        tagline: "Provision Client Accounts, Quotas & Dedicated IP Pools",
        description:
          "Create isolated Tenant accounts with their own login credentials, daily send quotas, allowed sender domains, and dedicated egress IP pools. Tenants cannot see or open this app.",
        badge: "1. Tenants",
        highlights: [
          "Only Master Admins can access Subaccounts; tenants get a restricted workspace",
          "Bind each tenant to specific Allowed Domains and a Dedicated IP Pool",
          "Suspend or adjust daily quotas anytime without affecting other tenants",
        ],
      },
      {
        title: "Scoped API Keys",
        tagline: "Bearer / X-API-Key Integration for External Apps",
        description:
          "Generate scoped API keys (mail:send, analytics:read) tied to a specific tenant or global admin for programmatic sending via /api/v1/inject or /api/v1/ingest/bulk.",
        badge: "2. API Keys",
        highlights: [
          "Requests using a tenant API key automatically enforce that tenant's quota & pool",
          "Revoke or delete compromised keys in one click",
        ],
      },
    ],
  },
  infrastructure: {
    appId: "infrastructure",
    appName: "Infrastructure",
    iconName: "Server",
    category: "System & Administration",
    steps: [
      {
        title: "Container & Port 25 Health Monitor",
        tagline: "Verify Every Service in the Cluster",
        description:
          "Inspect live CPU, RAM, disk spool usage, and container health across Gateway (Nginx), Go Backend, KumoMTA, TSA, Redis, Dovecot, and Roundcube.",
        badge: "1. Cluster Health",
        highlights: [
          "Confirm all 8 core services are green and reachable",
          "Spot CPU, memory, or spool spikes before they impact queue throughput",
        ],
      },
    ],
  },
  terminal: {
    appId: "terminal",
    appName: "Terminal",
    iconName: "Terminal",
    category: "System & Administration",
    steps: [
      {
        title: "Live Diagnostic Console (Master Admin Only)",
        tagline: "Built-In HawkMTA CLI & Linux Utilities",
        description:
          "Run built-in HawkMTA commands (help, status, queues, servers, mailboxes) or standard Linux diagnostics (uptime, df -h, free -m, ps aux) directly from the browser.",
        badge: "1. CLI",
        highlights: [
          "Type 'help' first to see all supported diagnostic subcommands",
          "Restricted strictly to Master Administrators (403 Forbidden for tenants)",
        ],
      },
    ],
  },
  settings: {
    appId: "settings",
    appName: "System Settings",
    iconName: "Settings",
    category: "System & Administration",
    steps: [
      {
        title: "Appearance, Accessibility & Cluster Policies",
        tagline: "Customize Workspace & Global Sending Rules",
        description:
          "Switch desktop wallpapers, toggle high-contrast/reduced-motion accessibility options, and configure cluster-wide rotation and legal address policies.",
        badge: "1. Preferences",
        highlights: [
          "Wallpaper & Accessibility settings apply immediately to your desktop",
          "Sending Policies control default rotation strategy and CAN-SPAM postal address",
        ],
      },
      {
        title: "System Admins Management",
        tagline: "Create Additional Master Administrator Accounts",
        description:
          "Open the System Admins tab to view the primary root admin and create or remove additional Master Administrator logins safely.",
        badge: "2. Admins",
        highlights: [
          "Passwords are salted & SHA-256 hashed on disk in admins.json",
          "Only existing Master Admins can view, add, or remove System Admins",
        ],
      },
    ],
  },
  docs: {
    appId: "docs",
    appName: "Documentation",
    iconName: "BookOpen",
    category: "System & Administration",
    steps: [
      {
        title: "Interactive Blueprints & API Reference",
        tagline: "Architecture Guides & Copy-Paste Examples",
        description:
          "Browse step-by-step setup guides, architecture blueprints, and REST/SMTP integration examples for every module in HawkMTA.",
        badge: "1. Docs",
        highlights: [
          "Use the left sidebar to jump straight to DNS, KumoMTA, Webhooks, or API guides",
          "Copy curl/code snippets directly into your terminal or application",
        ],
      },
    ],
  },
};

interface TourContextType {
  // System Tour
  isSystemTourOpen: boolean;
  systemTourStep: number;
  startSystemTour: () => void;
  nextSystemTourStep: () => void;
  prevSystemTourStep: () => void;
  closeSystemTour: () => void;

  // App-specific Tour
  activeAppTour: AppTourConfig | null;
  appTourStep: number;
  startAppTour: (appId: AppId) => void;
  nextAppTourStep: () => void;
  prevAppTourStep: () => void;
  closeAppTour: () => void;

  // Persistence helpers
  hasSeenSystemTour: boolean;
  hasSeenAppTour: (appId: AppId) => boolean;
  markAppTourSeen: (appId: AppId) => void;
}

const TourContext = createContext<TourContextType | null>(null);

export const TourProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isSystemTourOpen, setIsSystemTourOpen] = useState(false);
  const [systemTourStep, setSystemTourStep] = useState(0);

  const [activeAppTour, setActiveAppTour] = useState<AppTourConfig | null>(null);
  const [appTourStep, setAppTourStep] = useState(0);

  const [hasSeenSystemTour, setHasSeenSystemTour] = useState(true); // default true until checked
  const [seenAppTours, setSeenAppTours] = useState<Record<string, boolean>>({});

  // Check initial tour status on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const systemTourSeen = localStorage.getItem("mailops_seen_system_tour") === "true";
      setHasSeenSystemTour(systemTourSeen);

      const seenAppsRaw = localStorage.getItem("mailops_seen_app_tours");
      if (seenAppsRaw) {
        setSeenAppTours(JSON.parse(seenAppsRaw));
      }

      // If first time landing, trigger system onboarding tour automatically
      if (!systemTourSeen) {
        // Small delay for smooth entry animation
        const timer = setTimeout(() => {
          setIsSystemTourOpen(true);
          setSystemTourStep(0);
        }, 800);
        return () => clearTimeout(timer);
      }
    } catch {
      // localStorage fallback
    }
  }, []);

  const startSystemTour = useCallback(() => {
    setSystemTourStep(0);
    setIsSystemTourOpen(true);
  }, []);

  const closeSystemTour = useCallback(() => {
    setIsSystemTourOpen(false);
    try {
      localStorage.setItem("mailops_seen_system_tour", "true");
      setHasSeenSystemTour(true);
    } catch {}
  }, []);

  const nextSystemTourStep = useCallback(() => {
    setSystemTourStep((curr) => {
      if (curr < SYSTEM_ONBOARDING_TOUR.length - 1) {
        return curr + 1;
      }
      closeSystemTour();
      return curr;
    });
  }, [closeSystemTour]);

  const prevSystemTourStep = useCallback(() => {
    setSystemTourStep((curr) => Math.max(0, curr - 1));
  }, []);

  const hasSeenAppTour = useCallback(
    (appId: AppId) => {
      return !!seenAppTours[appId];
    },
    [seenAppTours]
  );

  const markAppTourSeen = useCallback((appId: AppId) => {
    setSeenAppTours((prev) => {
      const updated = { ...prev, [appId]: true };
      try {
        localStorage.setItem("mailops_seen_app_tours", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const startAppTour = useCallback(
    (appId: AppId) => {
      const config = APP_TOURS[appId];
      if (config) {
        setActiveAppTour(config);
        setAppTourStep(0);
      }
    },
    []
  );

  const closeAppTour = useCallback(() => {
    if (activeAppTour) {
      markAppTourSeen(activeAppTour.appId);
    }
    setActiveAppTour(null);
  }, [activeAppTour, markAppTourSeen]);

  const nextAppTourStep = useCallback(() => {
    if (!activeAppTour) return;
    setAppTourStep((curr) => {
      if (curr < activeAppTour.steps.length - 1) {
        return curr + 1;
      }
      closeAppTour();
      return curr;
    });
  }, [activeAppTour, closeAppTour]);

  const prevAppTourStep = useCallback(() => {
    setAppTourStep((curr) => Math.max(0, curr - 1));
  }, []);

  return (
    <TourContext.Provider
      value={{
        isSystemTourOpen,
        systemTourStep,
        startSystemTour,
        nextSystemTourStep,
        prevSystemTourStep,
        closeSystemTour,
        activeAppTour,
        appTourStep,
        startAppTour,
        nextAppTourStep,
        prevAppTourStep,
        closeAppTour,
        hasSeenSystemTour,
        hasSeenAppTour,
        markAppTourSeen,
      }}
    >
      {children}
    </TourContext.Provider>
  );
};

export const useTour = () => {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return context;
};
