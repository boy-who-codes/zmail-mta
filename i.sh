#!/usr/bin/env bash
# ==============================================================================
# HawkMTA Fresh VPS Installer & Universal IP SSL Setup (2-Core / 2 GB RAM Safe)
# Usage:
#   git clone https://github.com/boy-who-codes/zmail-mta.git /opt/hawkMTA && sudo bash /opt/hawkMTA/i.sh
#   sudo bash /opt/hawkMTA/i.sh --ssl-only   # Refresh universal IP SSL certificate only
# ==============================================================================

set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "❌ Please run as root (e.g. sudo bash i.sh)"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "${SCRIPT_DIR}/rotate-credentials.sh" ]; then
  REPO_DIR="${SCRIPT_DIR}"
else
  REPO_DIR="/opt/hawkMTA"
fi

detect_public_ip() {
  curl -4fsS --max-time 5 https://api.ipify.org 2>/dev/null \
    || curl -4fsS --max-time 5 https://ifconfig.me 2>/dev/null \
    || hostname -I | awk '{print $1}'
}

generate_universal_ip_ssl() {
  local cert_dir="${REPO_DIR}/deploy/docker/policy"
  mkdir -p "${cert_dir}"
  local pub_ip
  pub_ip="$(detect_public_ip)"
  echo "🔐 Generating universal SAN TLS certificate for IP: ${pub_ip} ..."
  openssl req -x509 -nodes -days 825 -newkey rsa:2048 \
    -keyout "${cert_dir}/tls.key" \
    -out "${cert_dir}/tls.crt" \
    -subj "/CN=${pub_ip}" \
    -addext "subjectAltName=IP:${pub_ip},IP:127.0.0.1,DNS:localhost"
  chmod 600 "${cert_dir}/tls.key"
  chmod 644 "${cert_dir}/tls.crt"
  echo "✅ TLS certificate written to ${cert_dir}/tls.crt"
}

if [ "${1:-}" = "--ssl-only" ]; then
  generate_universal_ip_ssl
  if docker ps -a --format '{{.Names}}' | grep -q '^mailops-gateway$'; then
    docker restart mailops-gateway
  fi
  PUB_IP="$(detect_public_ip)"
  echo "✅ Universal IP SSL refreshed for https://${PUB_IP}"
  exit 0
fi

# 1. Ensure 2 GB swap on low-RAM (2 GB) VPS so Docker builds never OOM
if [ -z "$(swapon --show)" ]; then
  echo "💾 Creating 2 GB swapfile for safe Docker build on 2 GB RAM VPS..."
  fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Install base dependencies
echo "📦 Installing git, curl, openssl, ca-certificates..."
if command -v apt-get >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y git curl openssl ca-certificates
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y git curl openssl ca-certificates
elif command -v yum >/dev/null 2>&1; then
  yum install -y git curl openssl ca-certificates
fi

# 3. Install & start Docker if missing
if ! command -v docker >/dev/null 2>&1; then
  echo "🐳 Installing Docker..."
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker >/dev/null 2>&1 || true

# 4. Clone repo if invoked outside an existing clone
if [ ! -f "${REPO_DIR}/rotate-credentials.sh" ]; then
  echo "📥 Cloning HawkMTA into ${REPO_DIR}..."
  git clone https://github.com/boy-who-codes/zmail-mta.git "${REPO_DIR}"
fi

cd "${REPO_DIR}"

# 5. Configure Master Credentials (interactive if TTY, auto-generated if piped)
if [ -n "${ADMIN_USER:-}" ] && [ -n "${ADMIN_PASS:-}" ]; then
  ./rotate-credentials.sh "${ADMIN_USER}" "${ADMIN_PASS}"
elif [ -t 0 ]; then
  ./rotate-credentials.sh
else
  AUTO_PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9@#%^&*_-' | head -c 16)"
  ./rotate-credentials.sh "admin" "${AUTO_PASS}"
fi

# 6. Generate Universal IP SSL Certificate
generate_universal_ip_ssl

# 7. Configure UFW firewall rules (if UFW is installed)
if command -v ufw >/dev/null 2>&1; then
  echo "🛡️  Configuring UFW firewall rules (HTTP/HTTPS/SMTP/IMAP)..."
  for port in 22/tcp 80/tcp 443/tcp 25/tcp 587/tcp 2525/tcp 143/tcp 993/tcp; do
    ufw allow "$port" >/dev/null 2>&1 || true
  done
  if ufw status 2>/dev/null | grep -q "Status: active"; then
    ufw reload >/dev/null 2>&1 || true
  fi
fi

# 8. Build & launch containers
echo "🚀 Building and starting HawkMTA stack..."
cd "${REPO_DIR}/deploy/docker"
docker compose up -d --build
docker builder prune -af >/dev/null 2>&1 || true

PUB_IP="$(detect_public_ip)"
echo ""
echo "============================================================"
docker ps --format "table {{.Names}}\t{{.Status}}"
echo "============================================================"
echo "✅ HawkMTA is live!"
echo "   Web UI (HTTPS): https://${PUB_IP}"
echo "   Web UI (HTTP) : http://${PUB_IP}"
echo "   Credentials   : ${REPO_DIR}/cred.txt"
echo "   Refresh SSL   : sudo bash ${REPO_DIR}/i.sh --ssl-only"
echo "============================================================"
