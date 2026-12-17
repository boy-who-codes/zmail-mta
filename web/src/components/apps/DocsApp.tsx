"use client";

import React, { useState, useEffect } from "react";
import { useWindowManager } from "../../context/WindowManagerContext";
import { fetchDocs } from "../../lib/api";
import {
  BookOpen,
  Send,
  GitCommit,
  Mail,
  Zap,
  ShieldCheck,
  Globe,
  Mailbox,
  Layers,
  ShieldAlert,
  BarChart3,
  Terminal,
  Server,
  ArrowRight,
  ExternalLink,
  Search,
  CheckCircle2,
  Clock,
  Sparkles,
  KeyRound,
  FileCode2,
  Activity,
  Check,
  Copy,
  Lock,
} from "lucide-react";

interface GuideSection {
  id: string;
  appId?: string;
  title: string;
  shortDesc: string;
  icon: React.ElementType;
  category: "Core" | "Outreach" | "Deliverability" | "Infra";
  badge?: string;
  overview: string;
  architecture?: string[];
  howToUse: string[];
  apiOrConfig?: { label: string; value: string }[];
  troubleshooting?: { issue: string; fix: string }[];
  proTips: string[];
  sampleCommand?: string;
  screenshot?: string;
  uiMockup: {
    header: string;
    sub: string;
    stats: { label: string; value: string; color: string }[];
    previewType: string;
  };
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "quickstart",
    screenshot: "/docs-screenshots/overview.png",
    title: "Quick Start & Operational Flow",
    shortDesc: "End-to-end operational roadmap from initial domain hookup to sending at scale",
    icon: Sparkles,
    category: "Core",
    badge: "Start Here",
    overview:
      "HawkMTA is an enterprise-grade self-hosted email delivery platform. It combines a Rust-based KumoMTA core engine with automated DNS, mailbox pool rotation, P2P warmup, and multi-step drip cadence studios.",
    architecture: [
      "Nginx Gateway (80/443): Terminates TLS, enforces the stealth 404 gate, and proxies public compliance links (/unsubscribe, /subscribe, /privacy-preferences) + API/UI.",
      "Next.js Desktop OS (3000): Cold monochrome multi-window workspace with role-based app filtering (Master Admin vs. Tenant).",
      "Go Control Plane (8080): Manages RBAC, campaigns, contacts, compliance-config.json, 32+ Redis ingestion workers, and KumoMTA policy generation.",
      "KumoMTA + TSA (2525/8000): Rust MTA with RocksDB persistent spool, RFC 6376 DKIM signing, and automated ISP rate shaping.",
      "Dovecot (143/993) + Roundcube (8085) + Redis (6379): Full two-way IMAP mailboxes, webmail UI, and high-speed bulk stream queue.",
    ],
    apiOrConfig: [
      { label: "Setup Order", value: "1. DNS & SSL → 2. IP Pools & rDNS → 3. Mailboxes → 4. Compliance → 5. Campaigns/SMTP" },
      { label: "Master Credentials", value: "MASTER_ADMIN_USER / MASTER_ADMIN_PASSWORD or cred.txt" },
      { label: "Health Check", value: "GET /health → 200 OK" },
    ],
    troubleshooting: [
      { issue: "Emails land in spam on a fresh VPS", fix: "Verify PTR/rDNS in DNS & Domains, confirm SPF/DKIM/DMARC are green, and start with an IP Warmup schedule instead of blasting cold IPs." },
      { issue: "Tenant user cannot see Terminal or Subaccounts", fix: "Expected RBAC behavior: admin-only apps are hidden from tenant sessions and return 403 Forbidden on the backend." },
    ],
    howToUse: [
      "1. Navigate to 'DNS & Domains' and click 'Sync with Cloudflare' to auto-provision SPF, DKIM (2048-bit), DMARC, and MX records in 3 seconds.",
      "2. Create Mailboxes in 'Mailbox Pools' with daily sending caps (e.g., 50 emails/day per sender).",
      "3. Enable the 'AI Warmup Peer Network' on your mailboxes so autonomous agents exchange realistic multi-turn conversations and rescue emails from spam.",
      "4. Run your leads through the 'Lead Hygiene & MX Verifier' to purge invalid emails and spam traps before dispatching.",
      "5. Build your outreach in 'Multi-Step Drip Cadence' with thread-locked follow-ups that automatically halt when prospects reply.",
    ],
    proTips: [
      "Always verify DKIM and SPF green status before ramping broadcast volume.",
      "Keep warmup active at 25-40% volume even after campaigns launch to maintain mailbox trust score.",
      "Rotate through a Mailbox Pool rather than blasting from a single inbox.",
    ],
    uiMockup: {
      header: "HawkMTA Operational Flywheel",
      sub: "Fully autonomous loop: DNS Auth → Verification → Warmup → Cadence → Auto-Stop",
      stats: [
        { label: "Infrastructure State", value: "Online (Healthy)", color: "text-[#27a644]" },
        { label: "Inbox Placement Rate", value: "99.8%", color: "text-[#fcfdff]" },
        { label: "Auto-Stop Efficiency", value: "100%", color: "text-[#3b9eff]" },
      ],
      previewType: "flow",
    },
  },
  {
    id: "campaigns",
    screenshot: "/docs-screenshots/campaigns.png",
    appId: "campaigns",
    title: "Campaign Broadcasts & 1-to-1 Quick Compose",
    shortDesc: "High-velocity mass broadcasts and direct test dispatches with RFC-8058 compliance",
    icon: Send,
    category: "Outreach",
    overview:
      "The Campaigns App allows you to create, draft, schedule, dispatch, and monitor bulk broadcasts across IP pools with full unsubscribe compliance, personalization tokens, anti-spam Spintax variations, and live recipient previews.",
    howToUse: [
      "Click 'Create Campaign' in the top right to start a new broadcast.",
      "Choose your sender identity: single mailbox or an automated Mailbox Pool for round-robin rotation.",
      "Use Spintax syntax like {Hi|Hello|Hey} and {I saw your work at|Noticed your company} to generate thousands of unique content variations, defeating spam hash filters.",
      "Click 'Spin Variant' to live-preview random variations and check the exact permutation count.",
      "Select your audience via custom pasted emails, existing audience contacts, or tag-based segments.",
      "Switch to '1-to-1 Quick Compose' tab to test individual mailbox dispatches directly through the MTA.",
    ],
    proTips: [
      "Each recipient gets their own deterministic spun variation so follow-up steps maintain identical tone.",
      "HawkMTA automatically attaches RFC-8058 'List-Unsubscribe=One-Click' headers to eliminate spam complaints.",
      "Toggle preview between Desktop and Mobile views to verify responsive layout before broadcast.",
    ],
    uiMockup: {
      header: "Campaign Broadcast Studio",
      sub: "Active Campaign: Q4 Enterprise Outreach • IP Pool: default",
      stats: [
        { label: "Audience Size", value: "12,450 Leads", color: "text-white" },
        { label: "MTA Queue", value: "0 Spooled (Instant)", color: "text-[#27a644]" },
        { label: "DKIM Signature", value: "Ed25519 / RSA-2048", color: "text-[#3b9eff]" },
      ],
      previewType: "campaign",
    },
  },
  {
    id: "cadence",
    screenshot: "/docs-screenshots/drip_sequences.png",
    appId: "campaigns",
    title: "Multi-Step Drip Cadence (Auto-Stop on Reply)",
    shortDesc: "Automated follow-up drip sequences that automatically halt when prospects respond",
    icon: GitCommit,
    category: "Outreach",
    badge: "Moat Feature",
    overview:
      "Never embarrass yourself by sending an automated follow-up to a lead who already replied. The Cadence Engine locks Step 2 and Step 3 into the original RFC-822 email thread (In-Reply-To header) from the same pinned sender mailbox, and halts instantly upon receiving a reply.",
    howToUse: [
      "Open Campaigns App and click the 'Multi-Step Drip Cadence' mode button in the top bar.",
      "Click 'Import Leads (CSV)' to paste leads with email, first name, and company.",
      "Review the visual 3-step timeline: Step 1 (Day 0) → Wait 3 Days → Step 2 (Follow-up) → Wait 4 Days → Step 3 (Break-up).",
      "Click 'Advance Cadence (+1 Day)' to evaluate due follow-up delays.",
      "Test auto-stop anytime: Click 'Simulate Reply' on any active lead to see their status flip to 'Replied & Auto-Halted' immediately!",
    ],
    proTips: [
      "Because the Inbound IMAP hook monitors replies in real time, when a prospect writes back, all subsequent follow-ups are cancelled with zero manual intervention.",
      "Pinned sender addresses guarantee that follow-ups originate from the exact same mailbox the lead received Step 1 from.",
    ],
    uiMockup: {
      header: "Visual Sequence Pipeline",
      sub: "Step 1 (Day 0) ──[⏱️ 3d Delay]──> Step 2 (Threaded) ──[⏱️ 4d Delay]──> Step 3 (Breakup)",
      stats: [
        { label: "Enrolled Leads", value: "1,250", color: "text-white" },
        { label: "Auto-Stopped on Reply", value: "318 (25.4%)", color: "text-[#fcfdff]" },
        { label: "RFC-822 Threading", value: "Active", color: "text-[#27a644]" },
      ],
      previewType: "cadence",
    },
  },
  {
    id: "webmail",
    screenshot: "/docs-screenshots/mailboxes.png",
    appId: "webmail",
    title: "Unified Webmail Client (Self-Hosted IMAP)",
    shortDesc: "Standalone webmail client to read, filter, search, and reply across all your mailboxes",
    icon: Mail,
    category: "Outreach",
    overview:
      "You don't need to configure Outlook, Thunderbird, or pay Google Workspace fees for every single cold email sender. The Unified Webmail App connects directly to your Dovecot IMAP and spool to let you manage all client conversations in one place.",
    howToUse: [
      "Launch 'Webmail' from the dock or menu.",
      "Use the left account switcher to view 'All Mailboxes (Unified)' or filter to an individual sender.",
      "Switch between folders: Inbox, Starred, Sent, and Warmup.",
      "Click any thread to inspect security badges (SPF Pass, DKIM Signed, TLS 1.3).",
      "Type a quick reply at the bottom: it automatically maintains RFC-822 thread headers (In-Reply-To and References).",
    ],
    proTips: [
      "Warmup emails are cleanly segregated into the 'Warmup' folder so your primary inbox stays focused on real customer replies.",
      "Search works in real-time across subject lines, sender names, and body text.",
    ],
    uiMockup: {
      header: "Unified Mailbox View",
      sub: "Viewing 6 Connected Inboxes • 100% In-House Dovecot IMAP",
      stats: [
        { label: "Active Inboxes", value: "6 Mailboxes", color: "text-white" },
        { label: "Unread Leads", value: "14 Inquiries", color: "text-[#27a644]" },
        { label: "TLS Encryption", value: "TLS 1.3 Strict", color: "text-[#3b9eff]" },
      ],
      previewType: "webmail",
    },
  },
  {
    id: "warmup",
    appId: "mailboxes",
    title: "Autonomous AI Warmup Peer Network",
    shortDesc: "P2P simulated conversational engine that automatically rescues emails from spam",
    icon: Zap,
    category: "Deliverability",
    badge: "Moat Feature",
    overview:
      "Cold email deliverability lives and dies by mailbox reputation. The AI Warmup engine runs autonomous peer-to-peer simulated B2B email threads between your mailboxes, opens them, marks them as important, stars them, and replies with multi-turn realistic engineering and business dialogue.",
    howToUse: [
      "Open 'Mailbox Pools' and click Tab 4: 'AI Warmup Peer Network'.",
      "Review the live Inbox Placement Rate gauge (typically 99.5% - 99.8%).",
      "Configure your daily warmup ramp: set daily increment (e.g. +3 emails/day) and max warmup volume (e.g. 35/day).",
      "Enable 'Auto-Star & Mark Important' and 'Auto-Spam Rescue' in Settings.",
      "Click 'Trigger AI Warmup Round' to immediately dispatch a conversational exchange round.",
    ],
    proTips: [
      "The background worker runs automatically every 30 minutes with randomized jitter so email providers see natural human conversational patterns.",
      "Realistic topics include API rate limiting, Kubernetes clusters, Redis caching, and SaaS partnership proposals.",
    ],
    uiMockup: {
      header: "Warmup Peer Dialogue Stream",
      sub: "Active P2P Threads: alex@yourdomain.com ⇄ sarah@yourdomain.com",
      stats: [
        { label: "Inbox Placement", value: "99.8%", color: "text-[#27a644]" },
        { label: "Spam Rescues", value: "100%", color: "text-[#fcfdff]" },
        { label: "Peer Conversations", value: "24 Active", color: "text-[#3b9eff]" },
      ],
      previewType: "warmup",
    },
  },
  {
    id: "verifier",
    screenshot: "/docs-screenshots/contacts.png",
    appId: "contacts",
    title: "Lead Hygiene & Syntax/MX Verifier (ZeroBounce Killer)",
    shortDesc: "Built-in MX lookup, disposable burner detection, and syntax validation with zero fees",
    icon: ShieldCheck,
    category: "Deliverability",
    badge: "Built-in",
    overview:
      "Avoid paying ZeroBounce or NeverBounce $0.005 per email. The Lead Verifier checks RFC-5322 syntax, queries authoritative DNS nameservers for live MX records, detects disposable burner domains (e.g., mailinator), and flags generic role accounts before you send.",
    howToUse: [
      "Open 'Audience Contacts' and click the 'Lead Hygiene & Syntax/MX Verifier' tab at the top.",
      "Paste your lead list (one email per line or comma-separated CSV rows).",
      "Click 'Run Real-Time Hygiene Audit'.",
      "Review the color-coded breakdown: Deliverable (Green), Risky Role (Amber), Invalid/No MX (Red).",
      "Click 'Import Clean Leads' to instantly add only deliverable emails into your audience with a 100/100 score.",
    ],
    proTips: [
      "Direct fast public DNS queries (1.1.1.1 & 8.8.8.8) ensure instant validation with zero timeout delays.",
      "Filtering out invalid MX records before broadcasting protects your IP from immediate hard bounce blacklists.",
    ],
    uiMockup: {
      header: "Hygiene Audit Results",
      sub: "Analyzed 1,000 Prospect Leads • ZeroBounce / NeverBounce Alternative",
      stats: [
        { label: "Clean & Deliverable", value: "924 (92.4%)", color: "text-[#27a644]" },
        { label: "Role / Generic", value: "52 (5.2%)", color: "text-[#f59e0b]" },
        { label: "Dead MX / Disposable", value: "24 (2.4%)", color: "text-[#ef4444]" },
      ],
      previewType: "verifier",
    },
  },
  {
    id: "dns",
    screenshot: "/docs-screenshots/dns.png",
    appId: "dns",
    title: "DNS, SPF, DKIM, RBL Watchdog & Cloudflare Sync",
    shortDesc: "Automated cryptographic DNS records, live RBL blacklist monitoring & Cloudflare API sync",
    icon: Globe,
    category: "Deliverability",
    overview:
      "Achieve 10/10 mail-tester deliverability. HawkMTA automatically generates 2048-bit RSA DKIM keys, SPF includes, DMARC quarantine/reject policies, and reverse DNS (PTR) alignment. Plus, monitor your egress IPs and domains in real time against Spamhaus, Barracuda, and SpamCop DNSBL blacklists.",
    howToUse: [
      "Open 'DNS & Domains' and click 'Add Domain' to register your sending domain.",
      "Click 'Generate DKIM Key' to produce high-security 2048-bit keys.",
      "Click the 'RBL Blacklist Watchdog' tab to audit your IPs and domains across Spamhaus ZEN, Barracuda BRBL, and SpamCop BL in real time.",
      "To auto-configure DNS: Enter your Cloudflare API Token and Zone ID, then click 'Sync with Cloudflare'.",
      "Click 'Verify DNS Now' to run live checks across SPF, DKIM, DMARC, and MX records.",
    ],
    proTips: [
      "The RBL Watchdog queries authoritative root zones with < 25ms latency; maintain a 100% clean score for inbox placement.",
      "Never send cold emails from an unverified domain; ensure all 4 shields (SPF, DKIM, DMARC, PTR) show green.",
      "HawkMTA signs outgoing emails via KumoMTA Lua hooks with the exact matching DKIM private key.",
    ],
    uiMockup: {
      header: "Cryptographic Domain Authentication & RBL Shield",
      sub: "Domain: yourdomain.com • Reputation Score: 100% Clean",
      stats: [
        { label: "SPF & DKIM", value: "2048-bit PASS", color: "text-[#27a644]" },
        { label: "DMARC Policy", value: "p=quarantine (ALIGN)", color: "text-[#27a644]" },
        { label: "RBL Blacklists", value: "0 Listed (CLEAN)", color: "text-[#27a644]" },
      ],
      previewType: "dns",
    },
  },
  {
    id: "mailboxes",
    appId: "mailboxes",
    title: "Mailbox Rotation & Quota Pools",
    shortDesc: "Distribute outgoing volume across multiple inboxes with warm ramp-up curves",
    icon: Mailbox,
    category: "Deliverability",
    overview:
      "Avoid triggering spam filters by overloading a single email address. Mailbox Pools round-robin rotate sending across dozens of accounts while respecting daily/hourly caps and keeping thread conversations locked to their original sender.",
    howToUse: [
      "Open 'Mailbox Pools' app.",
      "In Tab 1 ('Mailbox Accounts'), create or import your sender mailboxes.",
      "In Tab 2 ('Pools & Rotation'), bundle mailboxes into pools (e.g. 'Enterprise Outbound Pool').",
      "Configure daily caps (e.g., 40 emails/day per mailbox) and rotation strategy ('Round-Robin' or 'Least-Used').",
      "Assign campaigns to the pool: HawkMTA automatically routes outgoing messages through available mailboxes.",
    ],
    proTips: [
      "New mailboxes should start with a 15-20 email/day cap and increase by 2-3 daily until reaching 50/day.",
      "The 'Thread Consistency Lock' ensures that any follow-up to a lead always uses the exact same sender address.",
    ],
    uiMockup: {
      header: "Mailbox Pool Engine",
      sub: "Pool: High-Growth Outbound (12 Active Senders • Round-Robin)",
      stats: [
        { label: "Total Pool Capacity", value: "600 emails/day", color: "text-white" },
        { label: "Utilized Today", value: "184 / 600", color: "text-[#3b9eff]" },
        { label: "Health Score", value: "100% Healthy", color: "text-[#27a644]" },
      ],
      previewType: "mailboxes",
    },
  },
  {
    id: "ippools",
    screenshot: "/docs-screenshots/ippools.png",
    appId: "ippools",
    title: "IP Pools & Egress Traffic Shaping",
    shortDesc: "Multi-IP rotation and ISP-specific rate limiting via KumoMTA shaping policy",
    icon: Layers,
    category: "Infra",
    overview:
      "Direct your high-reputation transactional emails through clean IPs, and warm new egress IPs with controlled traffic shaping. HawkMTA automatically compiles your shaping rules into KumoMTA's `shaping.toml` configuration.",
    howToUse: [
      "Open 'IP Pools & Shaping' app.",
      "Create IP pools (e.g., 'warm-pool-1', 'trans-pool').",
      "Assign dedicated egress IP addresses to each pool.",
      "Configure provider shaping rules: Max connections, messages per hour to Gmail, Yahoo, and Outlook.",
      "Click 'Apply Shaping Policy' to hot-reload KumoMTA instantly without dropping connections.",
    ],
    proTips: [
      "Google Workspace limits unauthenticated or new IPs to conservative burst rates; keep Gmail egress under 100/hr during week 1.",
    ],
    uiMockup: {
      header: "IP Pool Architecture",
      sub: "Pool: Pool-Alpha (3 IPv4 Addresses • Gmail / Microsoft Tuned)",
      stats: [
        { label: "Egress IPs", value: "3 Dedicated", color: "text-white" },
        { label: "Gmail Throttle", value: "150 msg/hr (Safe)", color: "text-[#27a644]" },
        { label: "Kumo Hot Reload", value: "Zero Downtime", color: "text-[#fcfdff]" },
      ],
      previewType: "ippools",
    },
  },
  {
    id: "analytics",
    screenshot: "/docs-screenshots/analytics.png",
    appId: "analytics",
    title: "Delivery Reports & White-Label Client Audit Exporter",
    shortDesc: "Real-time delivery throughput graphs, ISP breakdown & 1-click branded PDF/CSV exporter",
    icon: BarChart3,
    category: "Infra",
    overview:
      "Visualize your sending funnel in real time. Inspect throughput, delivered volume, opens, clicks, unsubscribes, and ISP breakdown. Export executive-ready White-Label Deliverability Audit reports in PDF or CSV with customizable agency and client branding.",
    howToUse: [
      "Open 'Reports & Analytics' from the dock.",
      "Review the top KPI cards: Delivered rate, Bounce rate, Open rate, and Active Throughput.",
      "Inspect the 24-hour line chart showing hourly sending velocity and deliveries.",
      "Click 'Client Audit Report' in the top bar to generate a white-labeled executive deliverability audit.",
      "Enter your Agency / Practice Name and Client Name, then click 'Print / Save PDF' or 'Export CSV'.",
    ],
    proTips: [
      "The Client Audit Report includes cryptographic proof of SPF, DKIM, DMARC, TLS 1.3, and RBL cleanliness.",
      "If bounce rate exceeds 2%, immediately run the 'Lead Hygiene Verifier' on upcoming lead batches.",
    ],
    uiMockup: {
      header: "Deliverability Audit & Analytics Dashboard",
      sub: "Prepared for Enterprise Client • 99.8% Verified Delivery",
      stats: [
        { label: "Emails Delivered", value: "47,960", color: "text-[#27a644]" },
        { label: "Spam Complaints", value: "0.00% (PASS)", color: "text-[#27a644]" },
        { label: "White-Label Export", value: "PDF & CSV Ready", color: "text-[#fcfdff]" },
      ],
      previewType: "analytics",
    },
  },
  {
    id: "terminal",
    screenshot: "/docs-screenshots/terminal.png",
    appId: "terminal",
    title: "System Diagnostics & Developer Terminal",
    shortDesc: "Interactive web terminal with live log feeds, queue management, and CLI utilities",
    icon: Terminal,
    category: "Infra",
    overview:
      "Direct command-line control of your mail server. Run diagnostic checks, flush KumoMTA queues, inspect IMAP mailboxes, and test SMTP authentication right from your browser.",
    howToUse: [
      "Open 'Terminal' app from the dock or top menu.",
      "Type `help` to list available built-in commands (`status`, `queue`, `warmup`, `flush`, `domains`, `ping`).",
      "Type `queue list` to inspect currently spooled messages.",
      "Type `status` to view container memory and daemon uptime.",
    ],
    proTips: [
      "Terminal runs directly inside the isolated web console and communicates with the backend REST and CLI interfaces.",
    ],
    uiMockup: {
      header: "HawkMTA Developer Terminal",
      sub: "Session: admin@yourdomain.com • Connected to KumoMTA & Go Core",
      stats: [
        { label: "MTA Socket", value: "kumomta:2525 (OK)", color: "text-[#27a644]" },
        { label: "CLI Engine", value: "Active", color: "text-white" },
        { label: "Dovecot IMAP", value: "dovecot:993 (OK)", color: "text-[#3b9eff]" },
      ],
      previewType: "terminal",
    },
  },
  {
    id: "compliance",
    appId: "campaigns",
    title: "Updatable Compliance Studio (CAN-SPAM, GDPR, CCPA, DPDP 2023)",
    shortDesc: "Mandatory opt-in, one-click unsubscribe, and privacy rights portals editable at runtime",
    icon: ShieldCheck,
    category: "Deliverability",
    badge: "Mandatory",
    overview:
      "Every outbound campaign automatically injects RFC 8058 List-Unsubscribe-Post headers and footer links for Unsubscribe (/unsubscribe), Subscribe (/subscribe), and Privacy Rights (/privacy-preferences). Rules and labels are stored in compliance-config.json so you can update them whenever laws change.",
    architecture: [
      "Persistence: Stored in data/compliance-config.json via internal/store/compliance.go so updates survive container restarts without rebuilding.",
      "MIME & Header Injection: store.go reads GetComplianceConfig() at dispatch time and injects List-Unsubscribe + List-Unsubscribe-Post: List-Unsubscribe=One-Click plus the HTML/plain-text footer.",
      "Public Portals: Nginx proxies /unsubscribe, /subscribe, and /privacy-preferences directly to Go handlers, bypassing the admin auth and stealth 404 gate.",
    ],
    apiOrConfig: [
      { label: "Read / Update Policy", value: "GET / PUT /api/v1/compliance/config (Master Admin)" },
      { label: "One-Click Opt-Out", value: "GET / POST /unsubscribe?id=<email>" },
      { label: "Public Opt-In", value: "GET / POST /subscribe" },
      { label: "CCPA / DPDP Portal", value: "GET / POST /privacy-preferences" },
    ],
    troubleshooting: [
      { issue: "Unsubscribe link returns 404 on custom domain", fix: "Ensure Nginx gateway config includes location ~ ^/(unsubscribe|subscribe|privacy-preferences)$ before location /." },
      { issue: "Tenant gets 403 when saving Compliance Studio", fix: "Only Master Admins can modify global compliance policy rules." },
    ],
    howToUse: [
      "1. Open 'Campaigns' and expand the 'Compliance Studio' section.",
      "2. Toggle any built-in rule (CAN-SPAM, GDPR, CCPA/CPRA, India DPDP Act 2023, RFC 8058) Active or Compulsory.",
      "3. Click '+ Add Rule' to define custom regional rules as regulations evolve.",
      "4. Customize Unsubscribe, Subscribe, and Privacy Portal labels plus your Grievance / DPO Email, then click Save.",
    ],
    proTips: [
      "Recipients clicking /unsubscribe or submitting /privacy-preferences are automatically added to Suppressions.",
      "Public routes (/unsubscribe, /subscribe, /privacy-preferences) bypass the stealth 404 gate in Nginx automatically.",
    ],
    sampleCommand: "curl -s https://your-domain/subscribe",
    uiMockup: {
      header: "Compliance Compulsion Engine",
      sub: "5 Active Rules • RFC 8058 + DPDP 2023 + CCPA Enabled",
      stats: [
        { label: "RFC 8058", value: "Enforced", color: "text-[#27a644]" },
        { label: "Public Portals", value: "3 Live", color: "text-[#3b9eff]" },
        { label: "Auto-Suppress", value: "Active", color: "text-[#ff2e88]" },
      ],
      previewType: "compliance",
    },
  },
  {
    id: "workflows",
    screenshot: "/docs-screenshots/workflows.png",
    appId: "workflows",
    title: "Visual Workflow Sequences & DAG Automations",
    shortDesc: "Drag-and-drop Trigger → Delay → Condition → Email automation builder",
    icon: GitCommit,
    category: "Outreach",
    overview:
      "Build visual multi-branch email automations triggered by contact imports, webhooks, opens, or replies. Validate individual nodes with backend dry-run checks before running live.",
    howToUse: [
      "1. Open 'Workflows' and choose a folder or starter playbook.",
      "2. Drag or add Trigger, Delay, Condition, Email, or Webhook nodes onto the canvas.",
      "3. Click any node to edit its subject, template, wait duration, or webhook URL in the Inspector.",
      "4. Click 'Test This Step Execution' to run a real backend 250 OK validation before saving and executing.",
    ],
    proTips: [
      "Use 'Save Workflow' before clicking 'Execute Workflow' so the backend runs your latest graph.",
    ],
    uiMockup: {
      header: "Visual Automation DAG",
      sub: "Trigger → 2d Delay → Condition → Follow-Up",
      stats: [
        { label: "Step Test", value: "250 OK", color: "text-[#27a644]" },
        { label: "Auto-Stop", value: "Enabled", color: "text-white" },
        { label: "Persistence", value: "Disk JSON", color: "text-[#3b9eff]" },
      ],
      previewType: "workflows",
    },
  },
  {
    id: "templates",
    screenshot: "/docs-screenshots/templates.png",
    appId: "templates",
    title: "Templates & Deliverability Radar",
    shortDesc: "HTML + plain-text templates with variable tags and spam-trigger scanning",
    icon: FileCode2,
    category: "Outreach",
    overview:
      "Author reusable HTML and plain-text email templates with {{first_name}}, {{company}}, and spintax personalization while scanning for spam trigger phrases in real time.",
    howToUse: [
      "1. Open 'Templates & Radar' and click a starter template or '+ New Template'.",
      "2. Click personalization tags to copy them into your subject or body.",
      "3. Review the Deliverability Radar score and replace any flagged spam phrases.",
      "4. Save the template and select it inside Campaigns.",
    ],
    proTips: [
      "Always keep a clean plain-text fallback alongside HTML for higher primary inbox placement.",
    ],
    uiMockup: {
      header: "Template Engine & Radar",
      sub: "Spintax + Variable Tag Validation",
      stats: [
        { label: "Spam Score", value: "Low Risk", color: "text-[#27a644]" },
        { label: "Plain Text", value: "Included", color: "text-white" },
        { label: "Variables", value: "Valid", color: "text-[#3b9eff]" },
      ],
      previewType: "templates",
    },
  },
  {
    id: "sandbox",
    screenshot: "/docs-screenshots/sandbox.png",
    appId: "sandbox",
    title: "MailSandbox Seed & Pre-Flight Tester",
    shortDesc: "Test inbox placement and SPF/DKIM/DMARC verdicts before bulk campaigns",
    icon: Sparkles,
    category: "Deliverability",
    overview:
      "Run pre-flight content audits and live seed probes across major providers before dispatching a campaign to thousands of recipients.",
    howToUse: [
      "1. Open 'MailSandbox' and select a verified sender mailbox.",
      "2. Paste your campaign subject and HTML/text body.",
      "3. Run Pre-Flight Check or Live Seed Dispatch to inspect SPF, DKIM, and inbox placement.",
    ],
    proTips: [
      "Never launch a 50k+ campaign without running a 1-message MailSandbox check first.",
    ],
    uiMockup: {
      header: "MailSandbox Pre-Flight",
      sub: "Live Seed Mesh & Auth Audit",
      stats: [
        { label: "SPF", value: "PASS", color: "text-[#27a644]" },
        { label: "DKIM 2048", value: "PASS", color: "text-[#27a644]" },
        { label: "DMARC", value: "PASS", color: "text-[#27a644]" },
      ],
      previewType: "sandbox",
    },
  },
  {
    id: "suppressions",
    screenshot: "/docs-screenshots/suppressions.png",
    appId: "suppressions",
    title: "Global Suppressions & Bounce Shield",
    shortDesc: "Automatic blocking for hard bounces, ARF complaints, and opt-outs",
    icon: ShieldAlert,
    category: "Deliverability",
    overview:
      "Every hard bounce, ARF abuse complaint, /unsubscribe click, and privacy opt-out is stored here and automatically blocked at ingestion and KumoMTA dispatch.",
    howToUse: [
      "1. Open 'Suppressions' to view blocked addresses or domains.",
      "2. Use 'Import CSV' to migrate an existing Do-Not-Email list from another ESP.",
      "3. Use the Bounce Classifier simulator to test how SMTP 5xx responses are categorized.",
    ],
    proTips: [
      "You can suppress an entire domain (e.g. @competitor.com) as well as individual emails.",
    ],
    uiMockup: {
      header: "Global Suppression Shield",
      sub: "Zero-Leak Opt-Out & Hard Bounce Enforcement",
      stats: [
        { label: "Ingestion Guard", value: "Active", color: "text-[#27a644]" },
        { label: "RFC 5965 ARF", value: "Auto-Block", color: "text-[#ff2e88]" },
        { label: "CSV Sync", value: "Ready", color: "text-[#3b9eff]" },
      ],
      previewType: "suppressions",
    },
  },
  {
    id: "smtp_connect",
    screenshot: "/docs-screenshots/smtp_connect.png",
    appId: "smtp_connect",
    title: "SMTP Connect & External App Relay",
    shortDesc: "Relay mail from WordPress, CRMs, Node.js, or Python via port 587 / 2525",
    icon: KeyRound,
    category: "Infra",
    overview:
      "Generate per-application SMTP credentials or whitelist trusted server IPs so external software can send through HawkMTA with full DKIM signing and suppression protection.",
    howToUse: [
      "1. Open 'SMTP Connect' and click '+ Create SMTP Credential'.",
      "2. Copy the generated host, port (587 or 2525), username, and password into your app.",
      "3. Click 'Test Connection' to verify live ESMTP handshake and authentication.",
    ],
    proTips: [
      "Create one SMTP credential per external app so you can revoke or toggle one without breaking others.",
    ],
    uiMockup: {
      header: "ESMTP Relay Gateway",
      sub: "Port 587 STARTTLS / 2525 • Live Connection Logs",
      stats: [
        { label: "STARTTLS", value: "Enabled", color: "text-[#27a644]" },
        { label: "DKIM Signing", value: "Auto", color: "text-white" },
        { label: "Auth Logs", value: "Live", color: "text-[#3b9eff]" },
      ],
      previewType: "smtp_connect",
    },
  },
  {
    id: "kumomta",
    screenshot: "/docs-screenshots/kumomta.png",
    appId: "kumomta",
    title: "KumoMTA Engine, Queue Control & Million-Scale Bus",
    shortDesc: "Inspect live RocksDB queues, suspend/purge domains, and tune ISP shaping",
    icon: Zap,
    category: "Infra",
    badge: "1M+ Scale",
    overview:
      "Manage KumoMTA's live RocksDB spool, destination queues, and per-ISP shaping rules. Paired with HawkMTA's 32+ worker pipelined Redis Stream bus (/api/v1/ingest/bulk), the stack handles 100k–1M+ emails/day.",
    architecture: [
      "Pipelined Bulk Ingestion: POST /api/v1/ingest/bulk chunks messages into 500-item Redis XADD pipelines in a single TCP flush.",
      "Coordinated Worker Pool: A single Redis stream reader feeds a 4,096-slot channel across 32+ parallel Go workers (tunable via INGEST_WORKERS env var).",
      "Non-Blocking State: High-frequency queue writes mark state dirty and flush asynchronously every 2s, while s.messages stays capped at 2,000 entries to prevent JSON/RAM bloat.",
      "KumoMTA Spool: RocksDB persists spooled mail safely across restarts while TSA auto-throttles on remote 421 deferrals.",
    ],
    apiOrConfig: [
      { label: "Bulk Ingest API", value: "POST /api/v1/ingest/bulk" },
      { label: "Ingest Telemetry", value: "GET /api/v1/ingest/stats" },
      { label: "Queue Admin", value: "GET /api/v1/kumo/admin/queues | POST /api/v1/kumo/admin/suspend | bounce" },
      { label: "Worker Tuning", value: "INGEST_WORKERS=64 (default 32, max 256)" },
    ],
    troubleshooting: [
      { issue: "Unknown/old test domain (e.g. target.com) stuck in queue", fix: "Use KumoMTA Engine → Bounce/Purge on that destination queue to clear stale spooled test messages." },
      { issue: "High 421/450 deferrals from Gmail/Yahoo", fix: "Lower connection_limit / max_message_rate in Traffic Shaping and verify IP warmup + FCrDNS." },
    ],
    howToUse: [
      "1. Open 'KumoMTA Engine' to inspect active destination queues and delivery rates.",
      "2. Use Suspend / Resume if an ISP returns 421 rate-limits, or Bounce/Purge to clear unwanted test domains.",
      "3. Tune per-ISP connection limits and max message rates under Traffic Shaping.",
    ],
    proTips: [
      "Use POST /api/v1/ingest/bulk for large bursts; set INGEST_WORKERS=64 in docker-compose if scaling beyond 1M/day.",
    ],
    uiMockup: {
      header: "KumoMTA Core & Redis Bus",
      sub: "RocksDB Spool • 32+ Pipelined Ingest Workers",
      stats: [
        { label: "Ingest Workers", value: "32+", color: "text-[#27a644]" },
        { label: "Spool", value: "RocksDB", color: "text-white" },
        { label: "Shaping", value: "TSA Active", color: "text-[#3b9eff]" },
      ],
      previewType: "kumomta",
    },
  },
  {
    id: "webhooks",
    screenshot: "/docs-screenshots/webhooks.png",
    appId: "webhooks",
    title: "Real-Time HMAC Event Webhooks",
    shortDesc: "Stream delivery, bounce, open, and unsubscribe events to your backend",
    icon: Activity,
    category: "Infra",
    overview:
      "Subscribe external endpoints to real-time HawkMTA events. Every webhook request includes an HMAC-SHA256 signature so your server can verify authenticity.",
    howToUse: [
      "1. Open 'Webhooks' and click '+ Add Subscription' with your HTTPS receiver URL.",
      "2. Select events (delivered, bounced, opened, unsubscribed) and copy the signing secret.",
      "3. Click 'Trigger Test Event' to verify a 200 OK response from your endpoint.",
    ],
    proTips: [
      "Always verify the HMAC-SHA256 signature header before processing webhook payloads.",
    ],
    uiMockup: {
      header: "Event Webhook Streamer",
      sub: "HMAC-SHA256 Signed Delivery Bus",
      stats: [
        { label: "Signing", value: "HMAC-SHA256", color: "text-[#27a644]" },
        { label: "Retries", value: "Automatic", color: "text-white" },
        { label: "Test Probe", value: "1-Click", color: "text-[#3b9eff]" },
      ],
      previewType: "webhooks",
    },
  },
  {
    id: "subaccounts",
    screenshot: "/docs-screenshots/subaccounts.png",
    appId: "subaccounts",
    title: "Multi-Tenant Subaccounts & Scoped API Keys",
    shortDesc: "Isolate client accounts, daily quotas, allowed domains, and dedicated IP pools",
    icon: Lock,
    category: "Core",
    badge: "Admin Only",
    overview:
      "Create isolated Tenant accounts for clients or teams. Tenants log into a restricted workspace (admin-only apps like Terminal, Subaccounts, DNS, and KumoMTA are hidden and 403-blocked) and send through their assigned IP pool.",
    architecture: [
      "Role Enforcement (UI): WindowManagerContext, Desktop, Dock, and CommandPalette filter out subaccounts, terminal, settings, infrastructure, kumomta, ippools, and dns for tenant logins.",
      "Role Enforcement (Backend): requireMasterAdmin blocks tenant access (403 Forbidden) on /api/v1/subaccounts, /api/v1/admins, /api/v1/terminal/exec, /api/v1/settings/system, and /api/v1/compliance/config.",
      "Scoped API Keys: Tenants can only list/create API keys for their own TenantID, and sending enforces their DailyQuota, AllowedDomains, and DedicatedPool.",
    ],
    apiOrConfig: [
      { label: "Manage Tenants", value: "GET / POST / PUT / DELETE /api/v1/subaccounts (Master Admin)" },
      { label: "Tenant API Keys", value: "GET / POST /api/v1/apikeys (Bearer mops_... or X-API-Key)" },
      { label: "Master Admins", value: "GET / POST / DELETE /api/v1/admins (System Settings → System Admins)" },
    ],
    troubleshooting: [
      { issue: "API key send rejected with 403", fix: "Check that the From domain is listed in the tenant's AllowedDomains and daily quota has not been exceeded." },
    ],
    howToUse: [
      "1. Open 'Subaccounts' (Master Admin only) and click '+ Create Subaccount'.",
      "2. Set tenant email, password, daily quota, Allowed Domains, and Dedicated IP Pool.",
      "3. Generate scoped API keys (mail:send, analytics:read) for programmatic tenant integration.",
    ],
    proTips: [
      "Tenants cannot view other tenants, run terminal commands, or change global system/compliance settings.",
    ],
    uiMockup: {
      header: "Multi-Tenant RBAC Control",
      sub: "Strict Role Isolation • Dedicated Pools",
      stats: [
        { label: "Tenant RBAC", value: "Enforced", color: "text-[#27a644]" },
        { label: "Admin Apps", value: "Hidden (403)", color: "text-[#ff2e88]" },
        { label: "API Keys", value: "Scoped", color: "text-[#3b9eff]" },
      ],
      previewType: "subaccounts",
    },
  },
  {
    id: "infrastructure",
    screenshot: "/docs-screenshots/infrastructure.png",
    appId: "infrastructure",
    title: "Cluster Infrastructure & Service Health",
    shortDesc: "Live CPU, RAM, spool disk, and 8-container daemon status",
    icon: Server,
    category: "Infra",
    badge: "Admin Only",
    overview:
      "Monitor live hardware utilization and daemon health across Nginx Gateway, Go Control Plane, KumoMTA, TSA, Redis, Dovecot, Roundcube, and Next.js.",
    howToUse: [
      "1. Open 'Infrastructure' to verify all 8 containers report healthy/online.",
      "2. Watch CPU, RAM, and spool capacity before launching high-volume bursts.",
    ],
    proTips: [
      "Keep at least 20% free disk space so KumoMTA's RocksDB spool never stalls during ISP deferrals.",
    ],
    uiMockup: {
      header: "8-Container Cluster Telemetry",
      sub: "Gateway • Backend • KumoMTA • TSA • Redis • Dovecot • Roundcube • Web",
      stats: [
        { label: "Services", value: "8 / 8 Up", color: "text-[#27a644]" },
        { label: "TSA Daemon", value: "Healthy", color: "text-[#27a644]" },
        { label: "Redis Bus", value: "Connected", color: "text-[#3b9eff]" },
      ],
      previewType: "infrastructure",
    },
  },
  {
    id: "settings",
    screenshot: "/docs-screenshots/settings.png",
    appId: "settings",
    title: "System Settings & Master Admin Management",
    shortDesc: "Customize desktop appearance, cluster policies, and create additional Master Admins",
    icon: ShieldCheck,
    category: "Core",
    badge: "Admin Only",
    overview:
      "Configure desktop wallpapers, accessibility options, cluster-wide mailbox rotation defaults, CAN-SPAM postal address, and secondary Master Administrator accounts.",
    howToUse: [
      "1. Open 'System Settings' to switch wallpapers or toggle High Contrast / Reduced Motion.",
      "2. Open 'Mailbox Rotation & Policies' to set your default CAN-SPAM physical address.",
      "3. Open 'System Admins' to add or remove additional Master Administrator logins.",
    ],
    proTips: [
      "Secondary admin passwords are salted and SHA-256 hashed in admins.json and never stored in plaintext.",
    ],
    uiMockup: {
      header: "System Settings & Admins",
      sub: "Policies • Appearance • Master Admin RBAC",
      stats: [
        { label: "Admin Auth", value: "SHA-256 + Salt", color: "text-[#27a644]" },
        { label: "Policies", value: "Persisted", color: "text-white" },
        { label: "Access", value: "Master Admin", color: "text-[#ff2e88]" },
      ],
      previewType: "settings",
    },
  },
];

export const DocsApp: React.FC = () => {
  const { openApp } = useWindowManager();
  const [selectedSectionId, setSelectedSectionId] = useState<string>("quickstart");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string>("");
  const [liveDocs, setLiveDocs] = useState<any[]>([]);

  useEffect(() => {
    fetchDocs().then((docs) => setLiveDocs(docs || [])).catch(() => {});
  }, []);

  const selectedSection =
    GUIDE_SECTIONS.find((s) => s.id === selectedSectionId) || GUIDE_SECTIONS[0];

  const filteredSections = GUIDE_SECTIONS.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.title.toLowerCase().includes(q) ||
      s.shortDesc.toLowerCase().includes(q) ||
      s.overview.toLowerCase().includes(q)
    );
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  return (
    <div className="flex h-full bg-[#08090c] text-xs text-[#d0d6e0] select-none">
      {/* Sidebar: Navigation & Guide Index */}
      <div className="w-72 bg-[#0c0d12] border-r border-[#1e222c] flex flex-col shrink-0">
        {/* Header */}
        <div className="p-4 border-b border-[#1e222c] space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-[#f7f8f8]">HawkMTA Documentation</h2>
              <p className="text-[10px] text-[#8a8f98] font-mono">Platform Guide & Architecture</p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8a8f98] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search guides, apps, features..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#141720] border border-[#242938] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#f7f8f8] placeholder-[#555a66] focus:outline-none focus:border-white/40"
            />
          </div>
        </div>

        {/* Guide List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredSections.map((section) => {
            const Icon = section.icon;
            const isSelected = section.id === selectedSection.id;

            return (
              <button
                key={section.id}
                onClick={() => setSelectedSectionId(section.id)}
                className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? "bg-[#181c28] border border-white/[0.25] text-[#f7f8f8] shadow-md shadow-black/50"
                    : "hover:bg-[#12141c] border border-transparent text-[#8a8f98] hover:text-[#d0d6e0]"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected
                      ? "bg-white/[0.12] text-[#fcfdff]"
                      : "bg-[#161822] text-[#8a8f98]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-xs truncate text-white">
                      {section.title.split("(")[0]}
                    </span>
                    {section.badge && (
                      <span className="text-[8px] font-mono px-1.5 py-0.2 rounded bg-white/[0.1] text-[#fcfdff] border border-white/[0.2] shrink-0 font-bold">
                        {section.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#8a8f98] line-clamp-1 mt-0.5">
                    {section.shortDesc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#1e222c] bg-[#090a0d] flex items-center justify-between text-[10px] text-[#62666d]">
          <span>HawkMTA Docs Engine</span>
          <span className="font-mono text-[#27a644]">v2.4.0 Live</span>
        </div>
      </div>

      {/* Main Content Area: Detailed Guide & UI Mockup */}
      <div className="flex-1 flex flex-col overflow-y-auto bg-[#08090c]">
        {/* Top Header Strip */}
        <div className="px-8 py-5 border-b border-[#1e222c] bg-[#0d0f15] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-white/[0.2] flex items-center justify-center text-[#fcfdff]">
              {React.createElement(selectedSection.icon, { className: "w-5 h-5" })}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-base font-bold text-white">{selectedSection.title}</h1>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#181d28] text-[#3b9eff] border border-[#3b9eff]/30 font-semibold uppercase">
                  {selectedSection.category}
                </span>
              </div>
              <p className="text-xs text-[#8a8f98] mt-0.5">{selectedSection.shortDesc}</p>
            </div>
          </div>

          {selectedSection.appId && (
            <button
              onClick={() => openApp(selectedSection.appId as any)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#fcfdff] hover:bg-white text-[#0a0a0c] font-bold text-xs shadow-md shadow-black/70 transition-all cursor-pointer"
            >
              <span>Launch App Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Guide Content Body */}
        <div className="p-8 max-w-4xl space-y-6">
          {/* Interactive UI Preview Card */}
          <div className="rounded-lg bg-[#0e1017] border border-[#242938] overflow-hidden shadow-2xl space-y-3">
            <div className="px-5 py-3 border-b border-[#202532] bg-[#121520] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#ef4444]/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#27a644]/60" />
                </div>
                <span className="text-[11px] font-mono text-[#8a8f98] ml-2">
                  {selectedSection.uiMockup.header}
                </span>
              </div>
              <span className="text-[10px] text-[#27a644] font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#27a644] animate-pulse" />
                Live Interface Architecture
              </span>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-300 font-medium">
                {selectedSection.uiMockup.sub}
              </p>

              {selectedSection.screenshot && (
                <div className="rounded-lg border border-[#23252a] overflow-hidden bg-[#07080a]">
                  <img
                    src={selectedSection.screenshot}
                    alt={selectedSection.title}
                    className="w-full h-auto object-cover block"
                  />
                </div>
              )}

              {/* Stats Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {selectedSection.uiMockup.stats.map((st, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#141724] border border-[#202538]">
                    <span className="text-[10px] font-mono uppercase text-[#8a8f98]">{st.label}</span>
                    <p className={`text-sm font-bold mt-0.5 ${st.color}`}>{st.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 1: Overview & Moat */}
          <div className="p-6 rounded-lg bg-[#0c0d12] border border-[#1e222c] space-y-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#fcfdff]">
              Overview & Commercial Advantage
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {selectedSection.overview}
            </p>
          </div>

          {/* Architecture / How It Works */}
          {selectedSection.architecture && selectedSection.architecture.length > 0 && (
            <div className="p-6 rounded-lg bg-[#0c0d12] border border-[#1e222c] space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#ff2e88] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#ff2e88]" />
                <span>Architecture &amp; How It Works</span>
              </h3>
              <ul className="space-y-2 pt-1">
                {selectedSection.architecture.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-zinc-300 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff2e88] shrink-0 mt-1.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Section 2: Step-by-Step Instructions */}
          <div className="p-6 rounded-lg bg-[#0c0d12] border border-[#1e222c] space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#27a644]" />
              <span>Operational Walkthrough</span>
            </h3>
            <ul className="space-y-2.5 pt-1">
              {selectedSection.howToUse.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-zinc-300 leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#161a25] border border-[#262f44] text-[#fcfdff] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{step.replace(/^\d+\.\s*/, "")}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* API / Config Reference */}
          {selectedSection.apiOrConfig && selectedSection.apiOrConfig.length > 0 && (
            <div className="p-6 rounded-lg bg-[#0c0d12] border border-[#1e222c] space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#fcfdff] flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[#fcfdff]" />
                <span>API &amp; Configuration Reference</span>
              </h3>
              <div className="divide-y divide-[#1a1d26] rounded-xl border border-[#1e222c] overflow-hidden">
                {selectedSection.apiOrConfig.map((row, idx) => (
                  <div key={idx} className="px-4 py-2.5 bg-[#0a0b0f] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <span className="text-[#8a8f98] font-medium">{row.label}</span>
                    <code className="font-mono text-[#d0d6e0] text-[11px]">{row.value}</code>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Copyable Sample Command */}
          {selectedSection.sampleCommand && (
            <div className="p-4 rounded-lg bg-[#090a0e] border border-[#1e222c] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase text-[#8a8f98] mb-1">Example Command</div>
                <pre className="text-[11px] font-mono text-[#e4e4e7] overflow-x-auto">{selectedSection.sampleCommand}</pre>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(selectedSection.sampleCommand || "", selectedSection.id)}
                className="px-3 py-1.5 rounded-lg bg-[#161922] hover:bg-[#1f2432] border border-[#2a3040] text-xs text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedId === selectedSection.id ? <Check className="w-3.5 h-3.5 text-[#27a644]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === selectedSection.id ? "Copied" : "Copy"}</span>
              </button>
            </div>
          )}

          {/* Troubleshooting & Common Pitfalls */}
          {selectedSection.troubleshooting && selectedSection.troubleshooting.length > 0 && (
            <div className="p-6 rounded-lg bg-[#110e12] border border-[#2d1e26] space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#f59e0b] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#f59e0b]" />
                <span>Troubleshooting &amp; Common Pitfalls</span>
              </h3>
              <div className="space-y-2.5">
                {selectedSection.troubleshooting.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#0b090c] border border-[#261a20] space-y-1 text-xs">
                    <div className="font-semibold text-white">Issue: {item.issue}</div>
                    <div className="text-zinc-300">Fix: {item.fix}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Pro Tips & Best Practices */}
          <div className="p-6 rounded-lg bg-[#0f1420] border border-[#232f48] space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#3b9eff] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3b9eff]" />
              <span>Deliverability Pro-Tips & Deliverability Rules</span>
            </h3>
            <ul className="space-y-2 pt-1">
              {selectedSection.proTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-zinc-300">
                  <Check className="w-3.5 h-3.5 text-[#3b9eff] shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Live Backend Blueprints */}
          {liveDocs.length > 0 && (
            <div className="p-6 rounded-lg bg-[#0c0d12] border border-[#1e222c] space-y-3">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#8a8f98]">
                Live Backend API Blueprints (/api/v1/docs)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveDocs.map((doc: any) => (
                  <div key={doc.id} className="p-3.5 rounded-xl bg-[#090a0e] border border-[#1c202b] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{doc.title}</span>
                      <span className="text-[10px] font-mono text-[#3b9eff]">{doc.read_time}</span>
                    </div>
                    <p className="text-[11px] text-[#8a8f98]">{doc.description}</p>
                    {Array.isArray(doc.endpoints) && doc.endpoints.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1">
                        {doc.endpoints.map((ep: string) => (
                          <code key={ep} className="px-1.5 py-0.5 rounded bg-[#141720] text-[10px] font-mono text-[#d0d6e0]">
                            {ep}
                          </code>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
