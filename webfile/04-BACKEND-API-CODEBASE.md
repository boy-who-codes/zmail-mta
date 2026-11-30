# 04. Backend Control Plane Codebase Specification

## Overview
The MailOps Control Plane (`mailops-backend`) is implemented in pure Go (1.23+), utilizing standard library primitives for maximum concurrency, memory safety, and near-zero latency execution.

---

## 1. Directory Structure

```
backend/
├── cmd/
│   └── server/
│       └── main.go                  # Application entry point & signal handling
├── data/
│   └── mailops-state.json           # Atomic JSON state persistence
└── internal/
    ├── api/                         # REST & Admin HTTP Handlers
    │   ├── router.go                # HTTP mux, routes, middleware, and request dispatch
    │   ├── cloudflare_handler.go    # Cloudflare API automated DNS sync
    │   ├── kumo_admin_handler.go    # Proxy to KumoMTA administration endpoints
    │   ├── mailboxes_handler.go     # Mailbox rotation and IMAP accounts CRUD
    │   └── auth_handler.go          # GNOME Desktop session authentication & RBAC
    ├── dkim/
    │   └── dkim.go                  # 2048-bit RSA key generation & PEM encoders
    ├── kumomta/
    │   └── admin.go                 # Native client for KumoMTA HTTP admin listener (:8000)
    ├── store/
    │   ├── store.go                 # Central in-memory state engine with sync.RWMutex
    │   ├── deliverability_doctor.go # Concurrent TCP port 25 egress probe
    │   ├── mailboxes.go             # Mailbox round-robin and least-utilized rotators
    │   └── warmup_daemon.go         # AI warmup schedule engine
    ├── models/
    │   └── models.go                # Strongly typed domain, queue, and message entities
    └── ipmanager/
        ├── sources_sync.go          # Multi-IP sources.toml synchronization
        └── telemetry.go             # High-speed log parser for /var/log/kumomta
```

---

## 2. State Persistence Engine (`store.go`)

### The `saveLocked()` Mechanism:
Unlike traditional microservices that require complex external SQL migrations for simple configs, MailOps implements an atomic snapshot persistence model:
* All state (domains, DKIM keys, IP pools, suppression entries, warmup schedules, and campaigns) is held in memory behind a thread-safe `sync.RWMutex`.
* Whenever a mutation occurs (`UpdateDomainDKIM`, `AddDomain`, `AddSuppression`, etc.), the store serializes the entire state snapshot to disk at `s.filePath` (`/app/data/mailops-state.json`).
* When the container starts or restarts, `NewStore()` reads `mailops-state.json` and repopulates the in-memory maps in microseconds.
* **Why DKIM Never Changes Randomly**: Because the domain's private and public keys are serialized to disk, a container reboot or service restart simply reloads the exact same cryptographic keys.

---

## 3. Key REST API Endpoints

### 3.1 Message Submission & Injection
* **Route**: `POST /api/v1/inject`
* **Request Payload**:
```json
{
  "from": "admin@hawkmta.us.ci",
  "to": "client@example.com",
  "subject": "Operational Notification",
  "text": "Plain text message content",
  "html": "<p>HTML formatted content</p>",
  "pool": "default"
}
```
* **Behavior**:
  1. Validates recipient and sender format.
  2. Pre-checks suppression circuit breaker.
  3. Directs message to KumoMTA's ESMTP listener on `localhost:2525`.
  4. Returns `{ "success": true, "message_id": "...", "queue": "example.com" }`.

### 3.2 Live Queue Management (KumoMTA Bridge)
* **Route**: `GET /api/v1/kumo/admin/queues`
  * Queries KumoMTA's `:8000/metrics` endpoint, parses `scheduled_count{queue="..."}`, and returns live message counts grouped by destination domain.
* **Route**: `POST /api/v1/kumo/admin/bounce`
  * Temporarily purges a destination queue in KumoMTA if a destination ISP is temporarily down or rejecting traffic.
* **Route**: `POST /api/v1/kumo/admin/resume`
  * Lifts administrative suspensions for a destination domain.

### 3.3 Cryptographic DKIM Key Endpoint
* **Route**: `GET /api/v1/dkim/key?domain=<domain>`
  * Called internally by KumoMTA's Lua policy hook on every outgoing message.
  * Returns the selector and the PEM-encoded private key for native wire-speed signing.

### 3.4 Deliverability Doctor (Preflight Probe)
* **Route**: `GET /api/v1/deliverability/preflight`
  * Concurrently dials:
    * `aspmx.l.google.com:25` (Google Workspace)
    * `mta5.am0.yahoodns.net:25` (Yahoo Mail)
    * `mx1.mail.icloud.com:25` (Apple iCloud)
  * Measures latency, inspects the 220 banner, verifies FCrDNS, queries Spamhaus/SpamCop RBLs, and outputs the overall transmission status (`ready` vs `blocked`).

---

## 4. Multi-IP Traffic Shaping & Sync (`sources.toml` & `shaping.toml`)

When IP pools or rate limits are updated via the UI, the Go backend automatically compiles and updates KumoMTA's policy configuration files:
* `/opt/kumomta/etc/policy/sources.toml`: Defines the dedicated IP addresses, their egress pools, and weights.
* `/opt/kumomta/etc/policy/shaping.toml`: Defines per-domain concurrency limits, message rates, and connection limits.
* KumoMTA's native `config_epoch_task` detects the file modification and reloads the rules **live in memory with zero connection drops and zero service restarts**.
