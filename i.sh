#!/usr/bin/env bash
# ==============================================================================
# HawkMTA Fresh VPS Installer & Universal SSL Setup (2-Core / 2 GB RAM Safe)
# Usage:
#   git clone https://github.com/boy-who-codes/zmail-mta.git /opt/hawkMTA && sudo bash /opt/hawkMTA/i.sh
#   sudo bash /opt/hawkMTA/i.sh --fresh                                     # Wipe old containers/volumes/cache, pull latest, rebuild from scratch
#   sudo bash /opt/hawkMTA/i.sh --update                                    # Pull latest code & rebuild containers (keeps DB, creds & SSL)
#   sudo bash /opt/hawkMTA/i.sh --fix-kumo                                  # Fix KumoMTA spool/logs permissions & restart mailops-mta
#   sudo bash /opt/hawkMTA/i.sh --ssl-only                                  # Universal IP self-signed SAN cert
#   sudo bash /opt/hawkMTA/i.sh --ssl meta-insyt.hawkmta.us.ci              # Let's Encrypt SSL for subdomain(s)
#   sudo bash /opt/hawkMTA/i.sh --ssl-add client2.hawkmta.us.ci             # Add another subdomain to existing SAN cert
#   sudo bash /opt/hawkMTA/i.sh --ssl-cf hawkmta.us.ci <CF_API_TOKEN>       # Let's Encrypt Wildcard (*.domain) via Cloudflare DNS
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

CERT_DIR="${REPO_DIR}/deploy/docker/policy"

detect_public_ip() {
  curl -4fsS --max-time 5 https://api.ipify.org 2>/dev/null \
    || curl -4fsS --max-time 5 https://ifconfig.me 2>/dev/null \
    || hostname -I | awk '{print $1}'
}

reload_tls_containers() {
  for c in mailops-gateway mailops-dovecot; do
    if docker ps -a --format '{{.Names}}' | grep -q "^${c}$"; then
      docker restart "$c" >/dev/null 2>&1 || true
    fi
  done
}

install_certbot() {
  if ! command -v certbot >/dev/null 2>&1; then
    echo "📦 Installing certbot..."
    if command -v apt-get >/dev/null 2>&1; then
      apt-get update -y && apt-get install -y certbot
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y certbot
    elif command -v yum >/dev/null 2>&1; then
      yum install -y certbot
    fi
  fi
}

install_le_deploy_hook() {
  local primary_domain="$1"
  mkdir -p /etc/letsencrypt/renewal-hooks/deploy
  cat >/etc/letsencrypt/renewal-hooks/deploy/hawkmta-reload.sh <<EOF
#!/usr/bin/env bash
set -e
if [ -f "/etc/letsencrypt/live/${primary_domain}/fullchain.pem" ]; then
  cp "/etc/letsencrypt/live/${primary_domain}/fullchain.pem" "${CERT_DIR}/tls.crt"
  cp "/etc/letsencrypt/live/${primary_domain}/privkey.pem" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chmod 600 "${CERT_DIR}/tls.key"
  docker restart mailops-gateway mailops-dovecot >/dev/null 2>&1 || true
fi
EOF
  chmod +x /etc/letsencrypt/renewal-hooks/deploy/hawkmta-reload.sh
}

generate_universal_ip_ssl() {
  mkdir -p "${CERT_DIR}"
  local pub_ip
  pub_ip="$(detect_public_ip)"
  echo "🔐 Generating universal SAN TLS certificate for IP: ${pub_ip} ..."
  openssl req -x509 -nodes -days 825 -newkey rsa:2048 \
    -keyout "${CERT_DIR}/tls.key" \
    -out "${CERT_DIR}/tls.crt" \
    -subj "/CN=${pub_ip}" \
    -addext "subjectAltName=IP:${pub_ip},IP:127.0.0.1,DNS:localhost"
  chmod 600 "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  echo "✅ TLS certificate written to ${CERT_DIR}/tls.crt"
}

issue_letsencrypt_domains() {
  local domains_csv="$1"
  local email="${2:-admin@${domains_csv%%,*}}"
  mkdir -p "${CERT_DIR}"
  install_certbot

  IFS=',' read -r -a dom_arr <<< "$domains_csv"
  local primary="${dom_arr[0]}"
  local certbot_args=()
  for d in "${dom_arr[@]}"; do
    d="$(echo "$d" | xargs)"
    [ -n "$d" ] && certbot_args+=(-d "$d")
  done

  echo "🔐 Issuing Let's Encrypt SAN certificate for: ${domains_csv} ..."
  if docker ps --format '{{.Names}}' | grep -q '^mailops-gateway$'; then
    docker stop mailops-gateway >/dev/null
  fi
  trap 'docker start mailops-gateway >/dev/null 2>&1 || true' EXIT

  certbot certonly --standalone --expand --non-interactive --agree-tos \
    -m "$email" --cert-name hawkmta-san "${certbot_args[@]}"

  cp "/etc/letsencrypt/live/hawkmta-san/fullchain.pem" "${CERT_DIR}/tls.crt"
  cp "/etc/letsencrypt/live/hawkmta-san/privkey.pem" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chmod 600 "${CERT_DIR}/tls.key"
  echo "$domains_csv" > "${CERT_DIR}/ssl-domains.txt"
  install_le_deploy_hook "hawkmta-san"

  trap - EXIT
  docker start mailops-gateway >/dev/null 2>&1 || true
  reload_tls_containers
  echo "✅ Trusted SSL active for: ${domains_csv}"
}

issue_cloudflare_wildcard_ssl() {
  local root_domain="$1"
  local cf_token="$2"
  local email="${3:-admin@${root_domain}}"
  mkdir -p "${CERT_DIR}"
  install_certbot

  if command -v apt-get >/dev/null 2>&1; then
    apt-get install -y python3-certbot-dns-cloudflare >/dev/null 2>&1 || pip3 install certbot-dns-cloudflare >/dev/null 2>&1
  else
    pip3 install certbot-dns-cloudflare >/dev/null 2>&1 || true
  fi

  local cf_ini="/etc/letsencrypt/cloudflare-hawkmta.ini"
  mkdir -p /etc/letsencrypt
  cat >"$cf_ini" <<EOF
dns_cloudflare_api_token = ${cf_token}
EOF
  chmod 600 "$cf_ini"

  echo "☁️  Issuing Let's Encrypt Wildcard SSL (*.${root_domain} + ${root_domain}) via Cloudflare DNS..."
  certbot certonly --dns-cloudflare --dns-cloudflare-credentials "$cf_ini" \
    --dns-cloudflare-propagation-seconds 20 \
    --non-interactive --agree-tos -m "$email" \
    --cert-name "hawkmta-wildcard" \
    -d "${root_domain}" -d "*.${root_domain}"

  cp "/etc/letsencrypt/live/hawkmta-wildcard/fullchain.pem" "${CERT_DIR}/tls.crt"
  cp "/etc/letsencrypt/live/hawkmta-wildcard/privkey.pem" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chmod 600 "${CERT_DIR}/tls.key"
  install_le_deploy_hook "hawkmta-wildcard"
  reload_tls_containers
  echo "✅ Wildcard SSL active for https://*.${root_domain} (covers every client subdomain automatically!)"
}

FRESH_MODE=0
case "${1:-}" in
  --fresh)
    FRESH_MODE=1
    ;;
  --update)
    echo "🔄 Pulling latest code from origin/main and rebuilding containers..."
    cd "${REPO_DIR}"
    git fetch origin main
    git reset --hard origin/main
    chmod +x "${REPO_DIR}/i.sh" "${REPO_DIR}/rotate-credentials.sh"
    cd "${REPO_DIR}/deploy/docker"
    mkdir -p "${REPO_DIR}/deploy/docker/spool/mail" "${REPO_DIR}/deploy/docker/logs" "${REPO_DIR}/backend/data"
    chown -R 999:999 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"
    chmod -R 775 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"
    docker compose up -d --build
    docker builder prune -af >/dev/null 2>&1 || true
    docker ps --format "table {{.Names}}\t{{.Status}}"
    echo "✅ Update complete!"
    exit 0
    ;;
  --fix-kumo)
    echo "🔧 Fixing KumoMTA spool/logs permissions (uid 999:999) and restarting mailops-mta..."
    mkdir -p "${REPO_DIR}/deploy/docker/spool/mail" "${REPO_DIR}/deploy/docker/logs" "${REPO_DIR}/backend/data"
    chown -R 999:999 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"
    chmod -R 775 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"
    docker restart mailops-mta mailops-tsa >/dev/null 2>&1 || true
    docker ps --filter "name=mailops-mta" --format "table {{.Names}}\t{{.Status}}"
    exit 0
    ;;
  --ssl-only)
    generate_universal_ip_ssl
    reload_tls_containers
    PUB_IP="$(detect_public_ip)"
    echo "✅ Universal IP SSL refreshed for https://${PUB_IP}"
    exit 0
    ;;
  --ssl)
    if [ -z "${2:-}" ]; then
      echo "Usage: sudo bash $0 --ssl sub1.domain.com,sub2.domain.com [email]"
      exit 1
    fi
    issue_letsencrypt_domains "$2" "${3:-}"
    exit 0
    ;;
  --ssl-add)
    if [ -z "${2:-}" ]; then
      echo "Usage: sudo bash $0 --ssl-add new-client.domain.com [email]"
      exit 1
    fi
    EXISTING=""
    [ -f "${CERT_DIR}/ssl-domains.txt" ] && EXISTING="$(cat "${CERT_DIR}/ssl-domains.txt")"
    if [ -n "$EXISTING" ] && ! echo ",${EXISTING}," | grep -q ",$2,"; then
      MERGED="${EXISTING},$2"
    elif [ -n "$EXISTING" ]; then
      MERGED="${EXISTING}"
    else
      MERGED="$2"
    fi
    issue_letsencrypt_domains "$MERGED" "${3:-}"
    exit 0
    ;;
  --ssl-cf)
    if [ -z "${2:-}" ] || [ -z "${3:-}" ]; then
      echo "Usage: sudo bash $0 --ssl-cf hawkmta.us.ci <CLOUDFLARE_DNS_API_TOKEN> [email]"
      exit 1
    fi
    issue_cloudflare_wildcard_ssl "$2" "$3" "${4:-}"
    exit 0
    ;;
esac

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

if [ "${FRESH_MODE}" -eq 1 ]; then
  echo "🧹 --fresh enabled: deleting old containers, volumes, images, and resetting repo..."
  if [ -d "${REPO_DIR}/deploy/docker" ]; then
    (cd "${REPO_DIR}/deploy/docker" && docker compose down -v --remove-orphans >/dev/null 2>&1 || true)
  fi
  docker system prune -af --volumes >/dev/null 2>&1 || true
  git fetch origin main
  git reset --hard origin/main
  chmod +x "${REPO_DIR}/i.sh" "${REPO_DIR}/rotate-credentials.sh"
fi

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
  for port in 80/tcp 443/tcp 25/tcp 587/tcp 2525/tcp 143/tcp 993/tcp; do
    ufw allow "$port" >/dev/null 2>&1 || true
  done
  if ufw status 2>/dev/null | grep -q "Status: active"; then
    ufw reload >/dev/null 2>&1 || true
  fi
fi

# 8. Ensure KumoMTA spool/logs directories are writable by kumod (uid 999)
mkdir -p "${REPO_DIR}/deploy/docker/spool/mail" "${REPO_DIR}/deploy/docker/logs" "${REPO_DIR}/backend/data"
chown -R 999:999 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"
chmod -R 775 "${REPO_DIR}/deploy/docker/spool" "${REPO_DIR}/deploy/docker/logs"

# 9. Build & launch containers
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
