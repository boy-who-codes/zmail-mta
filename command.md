# HawkMTA Server & Deployment Commands

All installation, update, wipe/rebuild, credential rotation, and SSL commands are handled via [`i.sh`](./i.sh) and [`rotate-credentials.sh`](./rotate-credentials.sh).

---

## 0. Interactive Universal Operations Menu (Recommended)

Run `i.sh` with no flags (or `--menu`) to open the interactive multi-client CLI manager (Install, Fresh Wipe, Update, Fix, Domain/SSL Switch, Cloudflare Wildcard, Credential Rotation, Live Status):

```bash
sudo bash /opt/hawkMTA/i.sh
```

### Auto-Configure Server from a Client Config File (`--config` / `--wizard`)
Copy [`hawkmta.conf.example`](./hawkmta.conf.example) to `hawkmta.conf`, fill in the client's domain, SSL mode, credentials, and hardware tier, then run:
```bash
sudo bash /opt/hawkMTA/i.sh --config /opt/hawkMTA/hawkmta.conf
```
Or launch the guided wizard:
```bash
sudo bash /opt/hawkMTA/i.sh --wizard
```

---

## 1. Fresh VPS Install (2-Core / 2 GB RAM Safe)

Clones the repository, creates a 2 GB swapfile (if none exists), installs Docker & dependencies, configures admin credentials, generates a universal IP SSL certificate, configures UFW ports (`80, 443, 25, 587, 2525, 143, 993`), and builds/starts all containers:

```bash
git clone https://github.com/boy-who-codes/zmail-mta.git /opt/hawkMTA && sudo bash /opt/hawkMTA/i.sh --install
```

Non-interactive (pass admin username & password via env):

```bash
git clone https://github.com/boy-who-codes/zmail-mta.git /opt/hawkMTA && sudo ADMIN_USER=admin ADMIN_PASS='YourStrongPass123' bash /opt/hawkMTA/i.sh
```

---

## 2. Clean Wipe & Rebuild (`--fresh`)

Stops and deletes all old containers, volumes, and Docker build cache, resets the repo to `origin/main`, re-configures credentials & SSL, and rebuilds from scratch:

```bash
cd /opt/hawkMTA && git pull origin main && sudo bash /opt/hawkMTA/i.sh --fresh
```

---

## 3. Update Code & Rebuild (`--update`)

Pulls the latest `origin/main` and rebuilds containers while **preserving** `cred.txt`, database volumes, and SSL certificates:

```bash
sudo bash /opt/hawkMTA/i.sh --update
```

---

## 3b. Repair All Container Permissions & Restart (`--fix` / `--fix-kumo`)

Fixes all bind-mount directories/files (`spool`, `logs` `999:999` for KumoMTA, `dovecot/users` file, `roundcube/entrypoint-custom.sh`, `.env`, UFW, SSL) and restarts all containers without rebuilding images:

```bash
sudo bash /opt/hawkMTA/i.sh --fix
```

Fix only KumoMTA (`mailops-mta` & `mailops-tsa`):
```bash
sudo bash /opt/hawkMTA/i.sh --fix-kumo
```

### Cleanup & Uninstall
Safe cleanup (prunes unused Docker images, build cache & oversized logs without touching DB/creds/SSL):
```bash
sudo bash /opt/hawkMTA/i.sh --cleanup
```

Full uninstall (stops and removes all HawkMTA containers, DB volumes & images):
```bash
sudo bash /opt/hawkMTA/i.sh --uninstall
```

---

## 3c. Backup, Restore, Doctor, Logs & ML Mode

```bash
# Backup Postgres, DKIM keys, SSL, .env & cred.txt
sudo bash /opt/hawkMTA/i.sh --backup

# Restore onto a new or wiped VPS
sudo bash /opt/hawkMTA/i.sh --restore /opt/hawkmta-backups/hawkmta-backup-YYYYMMDD-HHMMSS.tar.gz

# Pre-flight Port 25, PTR/FCrDNS & service health check
sudo bash /opt/hawkMTA/i.sh --doctor

# Import Cloudflare 15-year Origin Cert or commercial SSL
sudo bash /opt/hawkMTA/i.sh --ssl-import /path/to/origin.crt /path/to/origin.key

# Tail container logs (mailops-mta, mailops-backend, mailops-gateway, mailops-dovecot)
sudo bash /opt/hawkMTA/i.sh --logs mailops-mta

# Toggle Deep-Learning ML Transformers (4+ Core / 8GB+ vs 2 Core / 2-4GB)
sudo bash /opt/hawkMTA/i.sh --ml-on
sudo bash /opt/hawkMTA/i.sh --ml-off
```

---

## 4. SSL Certificate Commands

All certificates are installed to `deploy/docker/policy/tls.crt` and `deploy/docker/policy/tls.key`, and `mailops-gateway` + `mailops-dovecot` are restarted automatically.

### A. Cloudflare Wildcard SSL (`*.domain` — Recommended for Multi-Client Subdomains)
Issues a single browser-trusted Let's Encrypt **Wildcard** certificate (`*.hawkmta.us.ci` + `hawkmta.us.ci`) via Cloudflare DNS-01 with automatic renewal hook:

```bash
sudo bash /opt/hawkMTA/i.sh --ssl-cf hawkmta.us.ci YOUR_CLOUDFLARE_DNS_API_TOKEN
```

Optional custom email:
```bash
sudo bash /opt/hawkMTA/i.sh --ssl-cf hawkmta.us.ci YOUR_CLOUDFLARE_DNS_API_TOKEN admin@hawkmta.us.ci
```

### B. Let's Encrypt SSL for Specific Subdomain(s) (`--ssl`)
Use when Cloudflare Proxy (orange cloud) is **OFF** (grey-clouded) and the subdomain `A` record points to your VPS IP:

```bash
sudo bash /opt/hawkMTA/i.sh --ssl metainsyt.hawkmta.us.ci
```

Multiple subdomains (comma-separated):
```bash
sudo bash /opt/hawkMTA/i.sh --ssl metainsyt.hawkmta.us.ci,client2.hawkmta.us.ci
```

### C. Add Another Subdomain Without Breaking Existing Clients (`--ssl-add`)
Appends a new subdomain to `deploy/docker/policy/ssl-domains.txt` and expands the existing Let's Encrypt SAN certificate:

```bash
sudo bash /opt/hawkMTA/i.sh --ssl-add client2.hawkmta.us.ci
```

### D. Switch Server to a New Client Domain (`--set-domain`)
Updates `PRIMARY_DOMAIN`, `SMTP_HOSTNAME`, and `IMAP_HOSTNAME` in `deploy/docker/.env`, issues a fresh Let's Encrypt SSL cert for the new domain, and restarts the containers (freeing your staging domain like `hawkmta.us.ci` for future testing):

```bash
sudo bash /opt/hawkMTA/i.sh --set-domain mail.clientbrand.com
```

### E. Universal IP Self-Signed SAN SSL (`--ssl-only`)
Regenerates a self-signed SAN certificate for the server's current public IPv4 (useful for IP-only access or Cloudflare **Full** SSL mode):

```bash
sudo bash /opt/hawkMTA/i.sh --ssl-only
```

---

## 5. Rotate Admin Credentials & Signing Secret

Interactive prompt:
```bash
sudo bash /opt/hawkMTA/rotate-credentials.sh
```

Non-interactive:
```bash
sudo bash /opt/hawkMTA/rotate-credentials.sh admin 'NewStrongPassword123'
```

*(Credentials are stored in `/opt/hawkMTA/cred.txt` with `0600` permissions.)*

---

## 6. Access URLs & Stealth Gate

- **Unlock Admin Web UI (required once per browser):**
  - `https://<YOUR_DOMAIN_OR_IP>/boss`
- **Lock Admin Web UI (revoke gate cookie):**
  - `https://<YOUR_DOMAIN_OR_IP>/boss/lock`
- **Roundcube Webmail:**
  - `https://<YOUR_DOMAIN_OR_IP>/roundcube/`
- **Gateway Health Check:**
  - `https://<YOUR_DOMAIN_OR_IP>/healthz`

---

## 7. Useful Container Commands

```bash
# Check running containers
docker ps --format "table {{.Names}}\t{{.Status}}"

# View gateway or backend logs
docker logs -f mailops-gateway
docker logs -f mailops-backend

# Restart gateway after manual config/cert edits
docker restart mailops-gateway
```
