# 02. Universal Server Setup & Deployment Runbook

## Overview
This runbook guides a Systems Engineer or DevOps Lead through deploying the MailOps platform on any cloud VPS or bare-metal server (AWS EC2, Hetzner, DigitalOcean, Linode, OVH, DartNode, etc.) running Ubuntu 22.04 LTS or Ubuntu 24.04 LTS.

---

## 1. System Requirements & Host Sizing

| Workload Tier | Daily Volume | Minimum vCPU | Minimum RAM | Storage Recommendation |
| :--- | :--- | :---: | :---: | :--- |
| **Starter / Warmup** | 10k – 100k msgs/day | 2 Cores | 4 GB | 40 GB NVMe / SSD |
| **Growth / Enterprise** | 100k – 1M msgs/day | 4 Cores | 8 GB | 80 GB NVMe / SSD |
| **High-Velocity Tier** | >1M msgs/day | 8 Cores | 16 GB | 200 GB NVMe + Dedicated Egress IPs |

---

## 2. Host Provisioning & Base Packages

Run these commands on a fresh Ubuntu installation:

```bash
# 1. Update repositories and upgrade system packages
apt update && apt upgrade -y

# 2. Install essential dependencies and tools
apt install -y curl wget git ufw jq dnsutils certbot zstd rsync build-essential net-tools

# 3. Install Docker Engine & Docker Compose Plugin
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 4. Enable and start Docker daemon
systemctl enable --now docker
```

---

## 3. Host Firewall Configuration (UFW)

```bash
# Allow SSH management
ufw allow 22/tcp

# Allow Web Gateway (HTTP / HTTPS)
ufw allow 80/tcp
ufw allow 443/tcp

# Allow Public Mail Reception & Submission Ports
ufw allow 25/tcp    # Standard Inbound SMTP
ufw allow 2525/tcp  # Alternate unprivileged SMTP
ufw allow 587/tcp   # Authenticated Mail Submission

# Allow Dovecot IMAP
ufw allow 143/tcp   # Standard IMAP
ufw allow 993/tcp   # Secure IMAP (SSL)

# Enable UFW
ufw --force enable
ufw status verbose
```

---

## 4. Let's Encrypt TLS Certificate Issuance

Issue a genuine Let's Encrypt certificate for your server's fully qualified hostname (e.g. `<mta.your-domain.com>`):

```bash
# Stop any temporary web servers running on port 80
systemctl stop nginx 2>/dev/null || true

# Run standalone certbot challenge
certbot certonly --standalone \
  -d <your-hostname.com> \
  --non-interactive \
  --agree-tos \
  -m admin@<your-hostname.com> \
  --preferred-challenges http

# Verify certificate files exist
ls -la /etc/letsencrypt/live/<your-hostname.com>/
```

---

## 5. Storage Directory Permissions (Critical for RocksDB)

KumoMTA runs as an unprivileged user (`kumod`). Ensure directories are writable:

```bash
cd deploy/docker

# Create required persistent storage mounts
mkdir -p spool/data spool/meta spool/mail logs policy dovecot/users ../../backend/data

# Grant full read/write permissions
chmod -R 777 spool logs policy ../../backend/data
```

---

## 6. Starting the Stack & Verification

```bash
cd deploy/docker

# Boot the stack
docker compose up -d

# Verify all 7 containers are healthy and running
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

---

## 7. Universal Outbound Port 25 Unblocking SOP

Global hosting providers block outbound TCP Port 25 by default. Submit this standard support ticket to your cloud provider:

```text
Subject: Request to unblock outbound TCP Port 25 for Dedicated Mail Server

Dear Support Team,

Please unblock outbound TCP Port 25 for our VPS instance:
- Instance IP: <YOUR_SERVER_IP>
- Reverse DNS (PTR): <your-mta-hostname.com> (Forward Confirmed)

We run a dedicated, RFC-compliant enterprise mail server using KumoMTA. 
All our sending domains are authenticated with SPF, 2048-bit DKIM, and DMARC records, 
and our platform enforces automated hard-bounce suppressions.

Please enable outbound Port 25 so we can deliver transactional communications 
to destination mail exchangers.

Thank you!
```

### Verification:
```bash
nc -zv -w 5 aspmx.l.google.com 25
# Connection succeeded! confirms unblock.
```
