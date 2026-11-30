# MailOps Enterprise Email Operating System
### Universal Product Documentation & Architectural Specification

> **Design Ethos**: Built strictly in accordance with [`DESIGN-linear.app.md`](file:///home/rahul/Desktop/mailops/DESIGN-linear.app.md) — featuring near-black surfaces (`#010102`, `#0f1011`), hairline borders (`#23252a`), precision typography, and signature Linear lavender accents (`#5e6ad2`).

---

## 📑 Universal Product Manual Suite

This directory contains the universal, enterprise-grade architectural blueprints, source code manuals, deployment runbooks, and developer specifications for the **MailOps Product Suite**.

* 🌐 **Interactive Single-Page Web Documentation**: [**`webfile/index.html`**](file:///home/rahul/Desktop/mailops/webfile/index.html) *(Complete with sidebar navigation, live search, code copy buttons, and Linear styling)*.

| Document | Purpose & Core Content |
| :--- | :--- |
| [**01. System Architecture**](file:///home/rahul/Desktop/mailops/webfile/01-SYSTEM-ARCHITECTURE.md) | Universal dual-engine architecture: KumoMTA (C++/Rust), RocksDB spool, TSA traffic shaping daemon, Dovecot IMAP, Go Control Plane, Redis, and Next.js Desktop OS. |
| [**02. Universal Deployment Runbook**](file:///home/rahul/Desktop/mailops/webfile/02-SERVER-SETUP-DEPLOYMENT.md) | Step-by-step production host deployment runbook across any cloud provider (AWS, Hetzner, DigitalOcean, Linode, Bare-Metal), Docker Compose stack, and Port 25 unblocking SOP. |
| [**03. Cryptography & Deliverability**](file:///home/rahul/Desktop/mailops/webfile/03-DNS-DELIVERABILITY-CRYPTOGRAPHY.md) | Universal cryptographic specifications: 2048-bit RSA DKIM key generation, symmetric FCrDNS verification, SPF RFC 7208 syntax, and DMARC RFC 7489 policy lifecycle. |
| [**04. Backend Control Plane Codebase**](file:///home/rahul/Desktop/mailops/webfile/04-BACKEND-API-CODEBASE.md) | Deep audit of the Go backend: REST endpoints, atomic state persistence (`mailops-state.json`), KumoMTA HTTP admin client, injection pipelines, and rate limiting. |
| [**05. Frontend Web Desktop OS**](file:///home/rahul/Desktop/mailops/webfile/05-FRONTEND-OS-DESKTOP.md) | Frontend architecture: GNOME-style window manager, multi-app dock, keyboard shortcuts, API abstraction layer (`api.ts`), and the 14 integrated applications. |
| [**06. Operational Runbook & Troubleshooting**](file:///home/rahul/Desktop/mailops/webfile/06-OPERATIONS-TROUBLESHOOTING.md) | Production diagnostics: queue inspection, emergency queue purging, handling deferrals, investigating Port 25 timeouts, and log streaming. |
| [**07. Client Onboarding & AUP Legal Kit**](file:///home/rahul/Desktop/mailops/webfile/07-ENTERPRISE-CLIENT-ONBOARDING.md) | Universal onboarding playbook: tenant account provisioning, domain delegation, signing the Compliance & Anti-Spam Undertaking, and client handoff. |

---

## 🏛️ High-Level Architectural Flow

```mermaid
flowchart TD
    subgraph Client Space
        Browser["Enterprise Client Web Browser"]
        RemoteMTA["Remote Mailbox Providers (Google, Yahoo, Outlook)"]
    end

    subgraph Nginx Gateway (Ports 80 / 443)
        SSL["Automated TLS Termination (Let's Encrypt)"]
        ProxyWeb["Proxy to Next.js Web Desktop (:3000)"]
        ProxyAPI["Proxy to Go Backend API (:8080)"]
    end

    subgraph MailOps Next.js Desktop OS (:3000)
        Desktop["GNOME Desktop Window Manager"]
        Apps["14 Integrated MailOps Apps (Domains, Queues, Doctor, Inbound, etc.)"]
    end

    subgraph MailOps Go Control Plane (:8080)
        Router["Go Standard HTTP Mux Router"]
        Store["Atomic State Manager (mailops-state.json)"]
        AdminBridge["KumoMTA Native Admin Client"]
        DKIMEngine["crypto/rsa 2048-bit Key Generator"]
        Doctor["Outbound Deliverability Doctor Probe"]
    end

    subgraph KumoMTA Core Engine (:2525 / :8000)
        LuaPolicy["Custom MailOps init.lua Policy"]
        RocksSpool["RocksDB High-Speed Spool Storage"]
        KumoAdmin["Kumo Native HTTP Admin Listener (:8000)"]
        KumoTSA["Traffic Shaping Automation Daemon (:8008)"]
    end

    subgraph Dovecot IMAP (:143 / :993)
        Maildir["Local /var/mail Maildir Storage"]
    end

    Browser --> SSL
    SSL --> ProxyWeb --> Desktop
    SSL --> ProxyAPI --> Router

    Router --> Store
    Router --> DKIMEngine
    Router --> AdminBridge --> KumoAdmin
    Router --> Doctor --> RemoteMTA

    KumoMTA --> RocksSpool
    KumoMTA --> KumoTSA
    KumoMTA --> Maildir
    KumoMTA --> RemoteMTA
```
