# 05. Frontend Web Desktop OS & Linear Design System

## Overview
The MailOps user interface is engineered as an enterprise-grade Web Operating System inspired by GNOME and styled with the **Linear Design System** (defined in [`DESIGN-linear.app.md`](file:///home/rahul/Desktop/mailops/DESIGN-linear.app.md)). 

It provides an ultra-low latency desktop environment capable of opening, minimizing, dragging, and resizing multiple application windows simultaneously.

---

## 1. Linear Design Token Implementation

The interface strictly adopts the near-black craft aesthetic:

| Token Name | Hex Value | Application in MailOps UI |
| :--- | :--- | :--- |
| `canvas` | `#010102` | Deepest background surface of the desktop viewport |
| `surface-1` | `#0f1011` | Primary window containers, dock background, top menubar |
| `surface-2` | `#141516` | Card backgrounds, table headers, and form inputs |
| `surface-3` | `#18191a` | Hover states, active tabs, and secondary buttons |
| `hairline` | `#23252a` | Window borders, horizontal dividers, and modal outlines |
| `primary` | `#5e6ad2` | Signature Linear lavender-blue used for active indicators and primary CTAs |
| `ink` | `#f7f8f8` | Primary text and high-contrast titles |
| `ink-muted` | `#d0d6e0` | Secondary descriptions and body text |
| `ink-subtle` | `#8a8f98` | Helper labels, timestamps, and placeholder text |
| `semantic-success`| `#27a644` | Valid DKIM, active connections, and clean RBL badges |
| `semantic-danger` | `#ff2047` | Blocked egress, hard bounces, and firewall warnings |

---

## 2. Desktop OS Architecture

```
web/src/
├── app/
│   ├── layout.tsx                   # Root HTML wrapper with dark theme & system fonts
│   └── page.tsx                     # Main Desktop entry point mounting Desktop OS
├── components/
│   ├── os/
│   │   ├── Desktop.tsx              # Viewport canvas, background grid, and window renderer
│   │   ├── WindowFrame.tsx          # Draggable, resizable window shell with macOS/GNOME controls
│   │   ├── TopMenuBar.tsx           # Global status bar, active clock, and system tray
│   │   ├── Dock.tsx                 # Floating application launcher dock with tooltip hover states
│   │   ├── CommandPalette.tsx       # Spotlight/Linear-style CMD+K command palette
│   │   └── NotificationCenter.tsx   # Live delivery notifications slide-out panel
│   └── apps/                        # 14 Integrated MailOps Applications
│       ├── DnsDomainsApp.tsx        # Domain authentication & Cloudflare sync
│       ├── KumoMtaApp.tsx           # Live RocksDB scheduled queue manager & logs
│       ├── InboundApp.tsx           # Inbound message receiver & RFC 5965 ARF loop
│       ├── IpPoolsApp.tsx           # Dedicated IP allocation & sources.toml binding
│       ├── SuppressionApp.tsx       # RFC 3463 hard-bounce & complaint suppression list
│       ├── CampaignsApp.tsx         # Multi-step automated cold outreach sequences
│       ├── MailboxesApp.tsx         # Mailbox creation, pool assignment & rotation
│       ├── WebmailApp.tsx           # Integrated webmail client for reading inbox mail
│       ├── SubaccountsApp.tsx       # Multi-tenant API key management & quotas
│       ├── SystemSettingsApp.tsx    # Global MTA parameters & legal footer config
│       ├── AnalyticsApp.tsx         # Delivery rate, bounce percentage, and open-tracking charts
│       ├── SmtpConnectApp.tsx       # Code snippets for Node.js, Python, Go, and PHP
│       ├── TemplatesApp.tsx         # Liquid template editor with live variable preview
│       └── TerminalApp.tsx          # In-browser interactive CLI terminal
└── context/
    └── WindowManagerContext.tsx     # Window state management (z-index, minimize, maximize)
```

---

## 3. Window Management State Machine (`WindowManagerContext.tsx`)

Every window in MailOps is managed through an atomic React Context state engine:
* **Focus & Layering**: Clicking a window elevates its `zIndex` to the top of the stack.
* **State Persistence**: Position (`x`, `y`), dimensions (`width`, `height`), and state (`minimized`, `maximized`) are retained even when switching apps.
* **Keyboard Shortcuts**:
  * `CMD + K` or `CTRL + K`: Opens the Global Command Palette.
  * `ESC`: Closes top modal or command palette.

---

## 4. Unified Webmail OS & Admin Access Control Engine (`WebmailApp.tsx`)

The Webmail Application features a dual-mode architectural split:

### Mode A: User Inbox & High-Velocity Mailbox Client
* **Linear Craft Design**: Strict adherence to `#010102` deep canvas, `#0f1011` surfaces, `#23252a` hairline borders, and `#5e6ad2` Linear signature lavender.
* **MIME Transport Header Sanitization**: Automatically strips raw network transmission headers (`Received: from ...`) from incoming messages, displaying pristine message bodies in the viewer while preserving security telemetry.
* **Cryptographic Verification Strip**: Displays live SPF authentication, 2048-bit RSA DKIM signature validity, and TLS 1.3 STARTTLS encryption badges.
* **Threaded Continuity Reply Drawer**: Preserves standard `In-Reply-To` and `References` RFC headers to ensure multi-turn conversation threading.
* **Universal Compose**: Direct ESMTP Port 587 submission with automatic 2048-bit DKIM signing.

### Mode B: Admin Access & SSO Security Control Panel
* **Individual Login Toggle Switch**: Admin can toggle webmail access `[ENABLED / LOCKED]` per user/mailbox with a single click.
* **1-Click SSO Magic Link Generator**: Generates instant cryptographic auto-login tokens (`?auth_sso=...`), eliminating password prompts for authorized team members.
* **Storage Quota & Role Assignment**: Visual progress meters tracking Maildir disk utilization against allocated caps (e.g. 250 MB / 2048 MB) and role definitions (`Admin`, `Sender`, `Read-Only`).
* **Zero Seat Licensing Overhead**: Host and manage unlimited accounts without per-user SaaS fees.

---

## 5. API Client Abstraction Layer (`api.ts`)

All user actions and telemetry calls interact directly with the Go backend:
* **Host Auto-Discovery**: Automatically determines whether to hit `https://hawkmta.us.ci/api/v1` or local dev ports based on the active browser origin.
* **Zero Mocking**: Every single function performs live HTTP fetch requests against production endpoints.
