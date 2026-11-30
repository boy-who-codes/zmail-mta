# 01. System Architecture & Dual-Engine Mechanics

## Executive Summary
MailOps is designed as an ultra-high performance, dual-engine email delivery and reception platform. It merges the wire-speed sending velocity of KumoMTA (written in Rust/C++) with an enterprise control plane written in Go and a web-based operating system UI built with Next.js and Tailwind CSS (styled using the Linear Design System).

---

## 1. Core Platform Components

The system runs across 7 containerized microservices managed via Docker Compose:

| Container Name | Service Role | Underlying Technology | Ports Exposed / Bound |
| :--- | :--- | :--- | :--- |
| `mailops-gateway` | Reverse Proxy & TLS Termination | Nginx Alpine + Certbot | `80:80`, `443:443` |
| `mailops-web` | GNOME-style Web Desktop OS | Next.js 15, React 19, Tailwind CSS | `3000:3000` |
| `mailops-backend` | Control Plane & REST APIs | Go 1.23, Native HTTP Mux | `8080:8080` |
| `mailops-mta` | Core ESMTP MTA & Spooling Engine | KumoMTA (Rust/C++) | `25:2525`, `2525:2525`, `587:2525`, `8000:8000` |
| `mailops-tsa` | Traffic Shaping Automation Daemon | Kumo TSA Daemon | `8008:8008` (Internal network) |
| `mailops-dovecot` | Local Mailbox Delivery & IMAP Server | Dovecot 2.3+ Alpine | `143:143`, `993:993` |
| `mailops-redis` | In-memory Cache & Rate Counting | Redis 7 Alpine | `6379:6379` |

---

## 2. Detailed Component Breakdown

### 2.1 KumoMTA Core (`mailops-mta`)
KumoMTA is modern mail server software engineered for enterprise volume. Unlike Postfix or Exim which spawn separate operating system processes per connection, KumoMTA uses an asynchronous Tokio-driven event loop in Rust:
* **Wire-Speed Injection**: Ingestion reaches up to 10,000+ messages per second per host.
* **RocksDB Spooling**: Instead of storing every message as an individual inode file on disk (which chokes standard filesystems), KumoMTA uses RocksDB (LSM-tree database) for message data (`/var/spool/kumomta/data`) and metadata (`/var/spool/kumomta/meta`).
* **Lua Policy Hook Engine (`init.lua`)**: Every stage of email processing—connection acceptance, authentication, DKIM signing, MX routing, suppression check, and bounce processing—is intercepted by custom Lua hooks in `/opt/kumomta/etc/policy/init.lua`.

### 2.2 Traffic Shaping Automation (`mailops-tsa`)
ISP destination throttling is dynamic:
* The TSA daemon listens to destination responses across all outgoing connections.
* If Google returns `421 4.7.28 Speed of sending exceeded`, TSA dynamically throttles concurrency to `1` and rates to `2/sec` for that domain.
* Once the cooldown period expires, TSA ramps back up smoothly without requiring manual operator intervention or MTA restarts.

### 2.3 Go Control Plane (`mailops-backend`)
The backend provides zero-latency orchestration between the MTA and the UI:
* **State Management**: Uses atomic read/write synchronization with an on-disk serialized state file (`mailops-state.json`).
* **Cryptographic Generation**: Standard `crypto/rsa` generates genuine 2048-bit RSA keys and formats valid RFC 6376 DKIM TXT records.
* **MTA Administration Bridge**: Talks directly to KumoMTA's HTTP API (`:8000`) for queue querying, queue suspending, and administrative bouncing.
* **Live Preflight Doctor**: Concurrently tests TCP handshakes to Google Workspace, Yahoo, and Apple iCloud MX servers to determine real-world egress reachability.

### 2.4 Dovecot IMAP (`mailops-dovecot`)
Provides complete two-way mailbox capabilities:
* Inbound emails addressed to local domains are routed by KumoMTA's `maildir` queue hook directly into `/var/mail/{{local_part}}@{{domain_part}}/Maildir`.
* Dovecot exposes standard IMAP (`143`) and IMAPS (`993`) so users can connect Thunderbird, Microsoft Outlook, or Apple Mail to view incoming mail.

### 2.5 Nginx Gateway (`mailops-gateway`)
* Terminate external HTTPS with automated Let's Encrypt certificates.
* Routes `/api/v1/*` traffic directly to the Go backend (`:8080`).
* Routes all UI traffic to the Next.js Web Desktop (`:3000`).
* Enforces HTTP-to-HTTPS redirection and strict TLS security headers.

---

## 3. Data Flow Pipelines

### 3.1 Outbound Sending Pipeline
```
[Client / API Caller] 
       │ 
       ▼ POST /api/v1/inject
[Go Backend Control Plane] ──► Authenticates API Key & Pre-checks Suppression
       │
       ▼ SMTP Injection (localhost:2525)
[KumoMTA ESMTP Listener]
       │
       ├─► [Lua Hook: smtp_server_message_received]
       │       ├─ Checks suppression list
       │       ├─ Attaches Pool / Tenant routing tag
       │       ├─ Resolves MX Rollup (.google.com -> gmail.com)
       │       └─ Signs message with 2048-bit RSA DKIM key
       │
       ▼ [RocksDB Spool Storage]
[Scheduled Outbound Queue]
       │
       ├─► [TSA Shaper Engine: Enforces rate limits & concurrency limits]
       │
       ▼ TCP Port 25 Outbound
[Destination MX Server (e.g., aspmx.l.google.com:25)]
       │
       ├─► 250 OK: Logged to /var/log/kumomta as "Delivery"
       └─► 4xx/5xx: Logged as "TransientFailure" or "Bounce" -> TSA auto-adjusts
```

### 3.2 Inbound Receiving Pipeline
```
[External Sender (e.g., sender@gmail.com)]
       │
       ▼ TCP Port 25 Inbound
[KumoMTA Public ESMTP Listener (hawkmta.us.ci:25)]
       │
       ▼ [smtp_server_message_received]
       ├─ Checks if destination domain is registered locally in MailOps
       │
       ├─► [If Local Mailbox]:
       │       └─ Writes to /var/mail/user@domain/Maildir for Dovecot IMAP
       │
       └─► [HTTP Webhook Forwarder]:
               └─ Dispatches POST /api/v1/inbound to Control Plane for live dashboard capture
```
