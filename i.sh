#!/usr/bin/env bash
# ==============================================================================
# HawkMTA Universal All-In-One Installer, Repair & SSL Manager (2GB RAM Safe)
#
# Usage:
#   Interactive CLI Menu (default when run with no flags in a terminal):
#     sudo bash /opt/hawkMTA/i.sh
#     sudo bash /opt/hawkMTA/i.sh --menu
#
#   Direct CLI Flags (for automation / headless use):
#     sudo bash /opt/hawkMTA/i.sh --install                                   # Full fresh install
#     sudo bash /opt/hawkMTA/i.sh --fresh                                     # Wipe old containers/volumes/cache, pull latest, rebuild from scratch
#
#   Update code & rebuild (keeps DB, cred.txt & SSL):
#     sudo bash /opt/hawkMTA/i.sh --update
#
#   Fix all container permissions, bind-mounts & restart stack (no rebuild):
#     sudo bash /opt/hawkMTA/i.sh --fix
#     sudo bash /opt/hawkMTA/i.sh --fix-kumo
#
#   SSL & Domain Switching Modes (works for any domain/subdomain/IP):
#     sudo bash /opt/hawkMTA/i.sh --ssl-cf yourdomain.com <CF_DNS_API_TOKEN> [email]
#     sudo bash /opt/hawkMTA/i.sh --ssl mail.yourdomain.com [email]
#     sudo bash /opt/hawkMTA/i.sh --ssl-add client2.yourdomain.com [email]
#     sudo bash /opt/hawkMTA/i.sh --set-domain clientbrand.com [email]         # Switch server domain + SSL cleanly
#     sudo bash /opt/hawkMTA/i.sh --ssl-only
# ==============================================================================

set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "❌ Please run as root (e.g. sudo bash i.sh)"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SELF_SCRIPT="${SCRIPT_DIR}/$(basename "${BASH_SOURCE[0]}")"
if [ -f "${SCRIPT_DIR}/rotate-credentials.sh" ]; then
  REPO_DIR="${SCRIPT_DIR}"
else
  REPO_DIR="/opt/hawkMTA"
fi

CERT_DIR="${REPO_DIR}/deploy/docker/policy"
COMPOSE_DIR="${REPO_DIR}/deploy/docker"

detect_public_ip() {
  curl -4fsS --max-time 5 https://api.ipify.org 2>/dev/null \
    || curl -4fsS --max-time 5 https://ifconfig.me 2>/dev/null \
    || hostname -I | awk '{print $1}'
}

ensure_swap() {
  if [ -z "$(swapon --show)" ]; then
    echo "💾 Creating 2 GB swapfile for safe Docker builds on 2 GB RAM VPS..."
    fallocate -l 2G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
    grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
}

install_deps() {
  echo "📦 Checking base dependencies (git, curl, openssl, ca-certificates)..."
  if command -v apt-get >/dev/null 2>&1; then
    apt-get update -y >/dev/null
    apt-get install -y git curl openssl ca-certificates >/dev/null
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y git curl openssl ca-certificates >/dev/null
  elif command -v yum >/dev/null 2>&1; then
    yum install -y git curl openssl ca-certificates >/dev/null
  fi

  if ! command -v docker >/dev/null 2>&1; then
    echo "🐳 Installing Docker..."
    curl -fsSL https://get.docker.com | sh
  fi
  systemctl enable --now docker >/dev/null 2>&1 || true
}

configure_ufw() {
  if command -v ufw >/dev/null 2>&1; then
    echo "🛡️  Configuring UFW firewall rules (80, 443, 25, 587, 2525, 143, 993)..."
    for port in 80/tcp 443/tcp 25/tcp 587/tcp 2525/tcp 143/tcp 993/tcp; do
      ufw allow "$port" >/dev/null 2>&1 || true
    done
    if ufw status 2>/dev/null | grep -q "Status: active"; then
      ufw reload >/dev/null 2>&1 || true
    fi
  fi
}

prepare_runtime_files() {
  echo "🔧 Preparing directories, bind-mounts, and container permissions..."
  mkdir -p \
    "${REPO_DIR}/backend/data" \
    "${COMPOSE_DIR}/policy" \
    "${COMPOSE_DIR}/spool/mail" \
    "${COMPOSE_DIR}/logs" \
    "${COMPOSE_DIR}/dovecot" \
    "${COMPOSE_DIR}/roundcube"

  # Prevent Docker from auto-creating file bind-mounts as directories
  if [ -d "${COMPOSE_DIR}/dovecot/users" ]; then
    rm -rf "${COMPOSE_DIR}/dovecot/users"
  fi
  [ -f "${COMPOSE_DIR}/dovecot/users" ] || touch "${COMPOSE_DIR}/dovecot/users"
  chmod 644 "${COMPOSE_DIR}/dovecot/users"

  if [ -d "${REPO_DIR}/cred.txt" ]; then
    rm -rf "${REPO_DIR}/cred.txt"
  fi

  # KumoMTA (kumod) runs as uid 999:999; Dovecot (vmail) runs as uid 5000:5000
  chown -R 999:999 "${COMPOSE_DIR}/spool" "${COMPOSE_DIR}/logs"
  chmod -R 775 "${COMPOSE_DIR}/spool" "${COMPOSE_DIR}/logs"
  chown -R 5000:5000 "${COMPOSE_DIR}/spool/mail"
  chmod -R 777 "${COMPOSE_DIR}/spool/mail"
  chmod -R 775 "${REPO_DIR}/backend/data"

  # Initialize empty runtime policy files if missing (untracked in git)
  [ -f "${CERT_DIR}/dkim_keys.json" ] || echo '{}' > "${CERT_DIR}/dkim_keys.json"
  [ -f "${CERT_DIR}/local_domains.json" ] || echo '{}' > "${CERT_DIR}/local_domains.json"
  [ -f "${CERT_DIR}/relay_hosts.json" ] || echo '["127.0.0.1/32"]' > "${CERT_DIR}/relay_hosts.json"
  [ -f "${CERT_DIR}/suppressions.json" ] || echo '[]' > "${CERT_DIR}/suppressions.json"
  [ -f "${CERT_DIR}/sources.toml" ] || touch "${CERT_DIR}/sources.toml"

  # Ensure Roundcube post-setup hook is executable
  if [ -f "${COMPOSE_DIR}/roundcube/entrypoint-custom.sh" ]; then
    chmod +x "${COMPOSE_DIR}/roundcube/entrypoint-custom.sh"
  fi

  # Ensure tls.key is readable by both root (nginx/dovecot) and kumod (gid 999)
  if [ -f "${CERT_DIR}/tls.key" ]; then
    chown root:999 "${CERT_DIR}/tls.key"
    chmod 640 "${CERT_DIR}/tls.key"
  fi
  if [ -f "${CERT_DIR}/tls.crt" ]; then
    chmod 644 "${CERT_DIR}/tls.crt"
  fi

  # Populate deploy/docker/.env with PUBLIC_IP, system SMTP_HOSTNAME & low-RAM safe ML default
  local pub_ip sys_host
  pub_ip="$(detect_public_ip)"
  sys_host="$(hostname -f 2>/dev/null || hostname 2>/dev/null || true)"
  touch "${COMPOSE_DIR}/.env"
  if ! grep -q '^PUBLIC_IP=' "${COMPOSE_DIR}/.env"; then
    echo "PUBLIC_IP=${pub_ip}" >> "${COMPOSE_DIR}/.env"
  fi
  if [ -n "$sys_host" ] && ! grep -q '^SMTP_HOSTNAME=' "${COMPOSE_DIR}/.env"; then
    echo "SMTP_HOSTNAME=${sys_host}" >> "${COMPOSE_DIR}/.env"
  fi
  # Heal any accidental double mail.mail. prefix from earlier installs
  sed -i 's/^SMTP_HOSTNAME=mail\.mail\./SMTP_HOSTNAME=mail./' "${COMPOSE_DIR}/.env" 2>/dev/null || true
  if ! grep -q '^ML_ENABLE_TRANSFORMERS=' "${COMPOSE_DIR}/.env"; then
    echo "ML_ENABLE_TRANSFORMERS=false" >> "${COMPOSE_DIR}/.env"
  fi
}

write_domain_env() {
  local dom="$1"
  local smtp_host imap_host root_dom
  root_dom="${dom#mail.}"
  root_dom="${root_dom#smtp.}"
  root_dom="${root_dom#mta.}"
  case "$dom" in
    mail.*|smtp.*|mta.*)
      smtp_host="$dom"
      imap_host="imap.${root_dom}"
      ;;
    *)
      smtp_host="mail.${dom}"
      imap_host="imap.${dom}"
      ;;
  esac
  touch "${COMPOSE_DIR}/.env"
  sed -i '/^PRIMARY_DOMAIN=/d;/^SMTP_HOSTNAME=/d;/^IMAP_HOSTNAME=/d' "${COMPOSE_DIR}/.env"
  {
    echo "PRIMARY_DOMAIN=${dom}"
    echo "SMTP_HOSTNAME=${smtp_host}"
    echo "IMAP_HOSTNAME=${imap_host}"
  } >> "${COMPOSE_DIR}/.env"
}

ensure_credentials() {
  cd "${REPO_DIR}"
  if [ -f "${REPO_DIR}/cred.txt" ] && [ "${1:-}" != "force" ]; then
    return 0
  fi
  if [ -n "${ADMIN_USER:-}" ] && [ -n "${ADMIN_PASS:-}" ]; then
    ./rotate-credentials.sh "${ADMIN_USER}" "${ADMIN_PASS}"
  elif [ -t 0 ]; then
    ./rotate-credentials.sh
  else
    AUTO_PASS="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9@#%^&*_-' | head -c 16)"
    ./rotate-credentials.sh "admin" "${AUTO_PASS}"
  fi
}

reload_tls_containers() {
  for c in zevarg-gateway zevarg-dovecot; do
    if docker ps -a --format '{{.Names}}' | grep -q "^${c}$"; then
      docker restart "$c" >/dev/null 2>&1 || true
    fi
  done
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
  chmod 644 "${CERT_DIR}/tls.crt"
  chown root:999 "${CERT_DIR}/tls.key"
  chmod 640 "${CERT_DIR}/tls.key"
  echo "✅ TLS certificate written to ${CERT_DIR}/tls.crt"
}

install_certbot() {
  if ! command -v certbot >/dev/null 2>&1; then
    echo "📦 Installing certbot..."
    if command -v apt-get >/dev/null 2>&1; then
      apt-get update -y >/dev/null && apt-get install -y certbot >/dev/null
    elif command -v dnf >/dev/null 2>&1; then
      dnf install -y certbot >/dev/null
    elif command -v yum >/dev/null 2>&1; then
      yum install -y certbot >/dev/null
    fi
  fi
}

install_le_deploy_hook() {
  local cert_name="$1"
  mkdir -p /etc/letsencrypt/renewal-hooks/deploy
  cat >/etc/letsencrypt/renewal-hooks/deploy/hawkmta-reload.sh <<EOF
#!/usr/bin/env bash
set -e
if [ -f "/etc/letsencrypt/live/${cert_name}/fullchain.pem" ]; then
  cp "/etc/letsencrypt/live/${cert_name}/fullchain.pem" "${CERT_DIR}/tls.crt"
  cp "/etc/letsencrypt/live/${cert_name}/privkey.pem" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chown root:999 "${CERT_DIR}/tls.key"
  chmod 640 "${CERT_DIR}/tls.key"
  docker restart zevarg-gateway zevarg-dovecot >/dev/null 2>&1 || true
fi
EOF
  chmod +x /etc/letsencrypt/renewal-hooks/deploy/hawkmta-reload.sh
}

issue_letsencrypt_domains() {
  local domains_csv="$1"
  local email="${2:-admin@${domains_csv%%,*}}"
  mkdir -p "${CERT_DIR}"
  install_certbot

  IFS=',' read -r -a dom_arr <<< "$domains_csv"
  local certbot_args=()
  for d in "${dom_arr[@]}"; do
    d="$(echo "$d" | xargs)"
    [ -n "$d" ] && certbot_args+=(-d "$d")
  done

  echo "🔐 Issuing Let's Encrypt SAN certificate for: ${domains_csv} ..."
  if docker ps --format '{{.Names}}' | grep -q '^zevarg-gateway$'; then
    docker stop zevarg-gateway >/dev/null
  fi
  trap 'docker start zevarg-gateway >/dev/null 2>&1 || true' EXIT

  certbot certonly --standalone --expand --non-interactive --agree-tos \
    -m "$email" --cert-name hawkmta-san "${certbot_args[@]}"

  cp "/etc/letsencrypt/live/hawkmta-san/fullchain.pem" "${CERT_DIR}/tls.crt"
  cp "/etc/letsencrypt/live/hawkmta-san/privkey.pem" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chown root:999 "${CERT_DIR}/tls.key"
  chmod 640 "${CERT_DIR}/tls.key"
  echo "$domains_csv" > "${CERT_DIR}/ssl-domains.txt"
  install_le_deploy_hook "hawkmta-san"

  trap - EXIT
  docker start zevarg-gateway >/dev/null 2>&1 || true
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
  chown root:999 "${CERT_DIR}/tls.key"
  chmod 640 "${CERT_DIR}/tls.key"
  install_le_deploy_hook "hawkmta-wildcard"
  reload_tls_containers
  echo "✅ Wildcard SSL active for https://*.${root_domain} (covers every client subdomain!)"
}

print_summary() {
  local pub_ip
  pub_ip="$(detect_public_ip)"
  echo ""
  echo "============================================================"
  docker ps --format "table {{.Names}}\t{{.Status}}"
  echo "============================================================"
  echo "✅ HawkMTA is live!"
  echo "   Unlock Web UI : https://${pub_ip}/boss"
  echo "   Webmail       : https://${pub_ip}/roundcube/"
  echo "   Credentials   : ${REPO_DIR}/cred.txt"
  echo "   Wildcard SSL  : sudo bash ${REPO_DIR}/i.sh --ssl-cf <domain> <CF_TOKEN>"
  echo "   Subdomain SSL : sudo bash ${REPO_DIR}/i.sh --ssl <sub.domain.com>"
  echo "============================================================"
}

show_status_and_health() {
  local pub_ip
  pub_ip="$(detect_public_ip)"
  echo ""
  echo "============================================================"
  echo "  HawkMTA Container Status (Public IP: ${pub_ip})"
  echo "============================================================"
  docker ps -a --filter "name=zevarg-" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
  echo "------------------------------------------------------------"
  echo -n "  Gateway HTTPS /healthz : "
  curl -sk --max-time 3 https://127.0.0.1/healthz || echo "unreachable"
  if [ -f "${CERT_DIR}/tls.crt" ]; then
    echo "  Active SSL Cert        : $(openssl x509 -in "${CERT_DIR}/tls.crt" -noout -subject -enddate 2>/dev/null | tr '\n' ' ')"
  fi
  echo "============================================================"
}

run_full_install() {
  local fresh_mode="${1:-0}"
  ensure_swap
  install_deps

  if [ ! -f "${REPO_DIR}/rotate-credentials.sh" ]; then
    echo "📥 Cloning HawkMTA into ${REPO_DIR}..."
    git clone https://github.com/boy-who-codes/zmail-mta.git "${REPO_DIR}"
  fi

  cd "${REPO_DIR}"

  if [ "${fresh_mode}" -eq 1 ]; then
    echo "🧹 --fresh: wiping old containers, volumes, images, and resetting repo..."
    if [ -d "${COMPOSE_DIR}" ]; then
      (cd "${COMPOSE_DIR}" && docker compose down -v --remove-orphans >/dev/null 2>&1 || true)
    fi
    docker system prune -af --volumes >/dev/null 2>&1 || true
    git fetch origin main
    git reset --hard origin/main
    chmod +x "${REPO_DIR}/i.sh" "${REPO_DIR}/rotate-credentials.sh"
  fi

  prepare_runtime_files
  ensure_credentials "$([ "${fresh_mode}" -eq 1 ] && echo force || echo keep)"

  if [ ! -f "${CERT_DIR}/tls.crt" ] || [ ! -f "${CERT_DIR}/tls.key" ] || [ "${fresh_mode}" -eq 1 ]; then
    generate_universal_ip_ssl
  fi

  configure_ufw

  echo "🚀 Building and starting all HawkMTA containers..."
  cd "${COMPOSE_DIR}"
  docker compose up -d --build
  docker builder prune -af >/dev/null 2>&1 || true

  print_summary
}

run_cleanup() {
  echo "🧹 Pruning unused Docker images, build cache, networks, and old KumoMTA logs..."
  docker image prune -af >/dev/null 2>&1 || true
  docker builder prune -af >/dev/null 2>&1 || true
  docker network prune -f >/dev/null 2>&1 || true
  if [ -d "${COMPOSE_DIR}/logs" ]; then
    find "${COMPOSE_DIR}/logs" -type f -size +50M -exec truncate -s 0 {} \; 2>/dev/null || true
  fi
  echo "✅ Cleanup complete! Disk usage:"
  df -h / | awk 'NR==2 {print "   Root Disk: " $3 " used / " $2 " total (" $5 " used, " $4 " free)"}'
}

run_uninstall() {
  echo "🗑️  Stopping and removing all HawkMTA containers, volumes, and images..."
  if [ -d "${COMPOSE_DIR}" ]; then
    (cd "${COMPOSE_DIR}" && docker compose down -v --remove-orphans >/dev/null 2>&1 || true)
  fi
  docker system prune -af --volumes >/dev/null 2>&1 || true
  echo "✅ All HawkMTA containers, volumes, and Docker images removed."
}

run_backup() {
  local out_dir="${1:-/opt/hawkmta-backups}"
  mkdir -p "${out_dir}"
  local ts
  ts="$(date +%Y%m%d-%H%M%S)"
  local tmp_dir
  tmp_dir="$(mktemp -d)"
  local archive="${out_dir}/hawkmta-backup-${ts}.tar.gz"

  echo "💾 Creating HawkMTA backup..."
  if docker ps --format '{{.Names}}' | grep -q '^zevarg-postgres$'; then
    local pg_user pg_db
    pg_user="$(grep -E '^POSTGRES_USER=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || true)"
    pg_db="$(grep -E '^POSTGRES_DB=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || true)"
    pg_user="${pg_user:-hawkmta}"
    pg_db="${pg_db:-hawkmta}"
    docker exec zevarg-postgres pg_dump -U "${pg_user}" "${pg_db}" > "${tmp_dir}/postgres.sql" 2>/dev/null || true
  fi

  mkdir -p "${tmp_dir}/files"
  [ -d "${REPO_DIR}/backend/data" ] && cp -a "${REPO_DIR}/backend/data" "${tmp_dir}/files/backend-data"
  [ -d "${CERT_DIR}" ] && cp -a "${CERT_DIR}" "${tmp_dir}/files/policy"
  [ -f "${COMPOSE_DIR}/dovecot/users" ] && cp -a "${COMPOSE_DIR}/dovecot/users" "${tmp_dir}/files/dovecot-users"
  [ -f "${COMPOSE_DIR}/.env" ] && cp -a "${COMPOSE_DIR}/.env" "${tmp_dir}/files/docker.env"
  [ -f "${REPO_DIR}/cred.txt" ] && cp -a "${REPO_DIR}/cred.txt" "${tmp_dir}/files/cred.txt"

  tar -czf "${archive}" -C "${tmp_dir}" .
  rm -rf "${tmp_dir}"
  chmod 600 "${archive}"
  echo "✅ Backup saved: ${archive}"
}

run_restore() {
  local archive="${1:-}"
  if [ -z "${archive}" ] || [ ! -f "${archive}" ]; then
    echo "❌ Usage: sudo bash $0 --restore /path/to/hawkmta-backup.tar.gz"
    exit 1
  fi
  local tmp_dir
  tmp_dir="$(mktemp -d)"
  tar -xzf "${archive}" -C "${tmp_dir}"

  echo "♻️  Restoring config, DKIM/SSL, credentials, and state..."
  [ -d "${tmp_dir}/files/backend-data" ] && rm -rf "${REPO_DIR}/backend/data" && cp -a "${tmp_dir}/files/backend-data" "${REPO_DIR}/backend/data"
  [ -d "${tmp_dir}/files/policy" ] && rm -rf "${CERT_DIR}" && cp -a "${tmp_dir}/files/policy" "${CERT_DIR}"
  [ -f "${tmp_dir}/files/dovecot-users" ] && cp -a "${tmp_dir}/files/dovecot-users" "${COMPOSE_DIR}/dovecot/users"
  [ -f "${tmp_dir}/files/docker.env" ] && cp -a "${tmp_dir}/files/docker.env" "${COMPOSE_DIR}/.env"
  [ -f "${tmp_dir}/files/cred.txt" ] && cp -a "${tmp_dir}/files/cred.txt" "${REPO_DIR}/cred.txt"

  prepare_runtime_files
  cd "${COMPOSE_DIR}"
  docker compose up -d postgres
  sleep 4

  if [ -f "${tmp_dir}/postgres.sql" ] && [ -s "${tmp_dir}/postgres.sql" ]; then
    local pg_user pg_db
    pg_user="$(grep -E '^POSTGRES_USER=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || true)"
    pg_db="$(grep -E '^POSTGRES_DB=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || true)"
    pg_user="${pg_user:-hawkmta}"
    pg_db="${pg_db:-hawkmta}"
    echo "🗄️  Restoring Postgres database..."
    docker exec -i zevarg-postgres psql -U "${pg_user}" -d "${pg_db}" < "${tmp_dir}/postgres.sql" >/dev/null
  fi

  rm -rf "${tmp_dir}"
  docker compose up -d --remove-orphans
  docker restart zevarg-backend zevarg-mta zevarg-dovecot zevarg-gateway zevarg-web >/dev/null 2>&1 || true
  echo "✅ Restore complete!"
}

run_doctor() {
  local pub_ip ptr fwd
  pub_ip="$(detect_public_ip)"
  echo ""
  echo "============================================================"
  echo "   HawkMTA Pre-Flight Deliverability & Network Doctor"
  echo "============================================================"
  echo "   Public IP : ${pub_ip}"

  if command -v dig >/dev/null 2>&1; then
    ptr="$(dig +short -x "${pub_ip}" @1.1.1.1 | sed 's/\.$//' | head -n 1 || true)"
    fwd="$( [ -n "$ptr" ] && dig +short A "$ptr" @1.1.1.1 | head -n 1 || true )"
  else
    ptr="$(getent hosts "${pub_ip}" | awk '{print $2}' | head -n 1 || true)"
    fwd="$( [ -n "$ptr" ] && getent ahostsv4 "$ptr" | awk '{print $1; exit}' || true )"
  fi
  echo "   PTR (rDNS): ${ptr:-NONE}"
  if [ -n "$ptr" ] && [ "$fwd" = "$pub_ip" ]; then
    echo "   FCrDNS    : ✅ MATCHED (${ptr} -> ${fwd})"
  else
    echo "   FCrDNS    : ⚠️  UNMATCHED (set PTR in VPS panel + grey-cloud A record)"
  fi

  echo "------------------------------------------------------------"
  echo "   Outbound Port 25 Egress (Live MX Lookup):"
  for target in "gmail.com|gmail-smtp-in.l.google.com|Gmail MX" "yahoo.com|mta5.am0.yahoodns.net|Yahoo MX" "icloud.com|mx01.mail.icloud.com|Apple iCloud MX"; do
    local dom="${target%%|*}"
    local rest="${target#*|}"
    local fallback="${rest%%|*}"
    local label="${rest##*|}"
    local h="$fallback"
    if command -v dig >/dev/null 2>&1; then
      local live_mx
      live_mx="$(dig +short MX "$dom" 2>/dev/null | sort -n | head -n 1 | awk '{print $2}' | sed 's/\.$//')"
      [ -n "$live_mx" ] && h="$live_mx"
    fi
    if timeout 4 bash -c "</dev/tcp/${h}/25" 2>/dev/null; then
      echo "     ✅ ${label} (${h}:25) : OPEN"
    else
      echo "     ❌ ${label} (${h}:25) : BLOCKED / TIMED OUT"
    fi
  done

  echo "------------------------------------------------------------"
  echo "   Core Services:"
  echo -n "     Gateway /healthz : "
  curl -sk --max-time 3 https://127.0.0.1/healthz || echo "UNREACHABLE"
  echo -n "     Redis PING       : "
  docker exec zevarg-redis redis-cli PING 2>/dev/null || echo "UNREACHABLE"
  echo -n "     Postgres         : "
  docker exec zevarg-postgres pg_isready -U hawkmta 2>/dev/null || echo "UNREACHABLE"
  echo "============================================================"
}

import_custom_ssl() {
  local crt_path="${1:-}"
  local key_path="${2:-}"
  if [ -z "$crt_path" ] || [ -z "$key_path" ] || [ ! -f "$crt_path" ] || [ ! -f "$key_path" ]; then
    echo "❌ Usage: sudo bash $0 --ssl-import /path/to/origin.crt /path/to/origin.key"
    exit 1
  fi
  openssl x509 -in "$crt_path" -noout >/dev/null
  openssl pkey -in "$key_path" -noout >/dev/null
  mkdir -p "${CERT_DIR}"
  cp "$crt_path" "${CERT_DIR}/tls.crt"
  cp "$key_path" "${CERT_DIR}/tls.key"
  chmod 644 "${CERT_DIR}/tls.crt"
  chown root:999 "${CERT_DIR}/tls.key"
  chmod 640 "${CERT_DIR}/tls.key"
  reload_tls_containers
  docker restart zevarg-mta >/dev/null 2>&1 || true
  echo "✅ Custom SSL certificate installed and services reloaded."
}

toggle_ml_transformers() {
  local mode="$1"
  touch "${COMPOSE_DIR}/.env"
  sed -i '/^ML_ENABLE_TRANSFORMERS=/d' "${COMPOSE_DIR}/.env"
  echo "ML_ENABLE_TRANSFORMERS=${mode}" >> "${COMPOSE_DIR}/.env"
  cd "${COMPOSE_DIR}"
  docker compose up -d ml
  echo "✅ ML_ENABLE_TRANSFORMERS set to ${mode} (zevarg-ml recreated)."
}

show_service_logs() {
  local svc="${1:-}"
  if [ -z "$svc" ]; then
    echo "Services: 1) zevarg-mta  2) zevarg-backend  3) zevarg-gateway  4) zevarg-dovecot  5) zevarg-roundcube  6) zevarg-web"
    read -r -p "Pick [1-6]: " sidx
    case "$sidx" in
      1) svc="zevarg-mta" ;;
      2) svc="zevarg-backend" ;;
      3) svc="zevarg-gateway" ;;
      4) svc="zevarg-dovecot" ;;
      5) svc="zevarg-roundcube" ;;
      6) svc="zevarg-web" ;;
      *) echo "Invalid selection."; return ;;
    esac
  fi
  docker logs --tail 50 "$svc" 2>&1 || true
}

run_auto_config() {
  local cfg_file="${1:-${REPO_DIR}/hawkmta.conf}"
  if [ ! -f "$cfg_file" ]; then
    echo "❌ Config file not found: $cfg_file"
    echo "   Copy ${REPO_DIR}/hawkmta.conf.example to ${REPO_DIR}/hawkmta.conf and edit it, or use Option 19 (Wizard)."
    exit 1
  fi

  echo "⚙️  Loading deployment profile from: $cfg_file"
  # shellcheck disable=SC1090
  source "$cfg_file"

  local admin_user="${ADMIN_USER:-admin}"
  local admin_pass="${ADMIN_PASS:-}"
  local client_dom="${CLIENT_DOMAIN:-}"
  local ssl_mode="${SSL_MODE:-selfsigned}"
  local ssl_email="${SSL_EMAIL:-admin@${client_dom:-example.com}}"
  local cf_root="${CLOUDFLARE_ROOT_DOMAIN:-}"
  local cf_token="${CLOUDFLARE_API_TOKEN:-}"
  local crt_path="${CUSTOM_SSL_CRT:-}"
  local key_path="${CUSTOM_SSL_KEY:-}"
  local ml_tf="${ENABLE_ML_TRANSFORMERS:-false}"
  local swap_gb="${SWAP_SIZE_GB:-2}"
  local open_ufw="${OPEN_UFW_PORTS:-true}"
  local fresh_wipe="${FRESH_WIPE:-false}"

  if [ "${swap_gb}" != "0" ] && [ -z "$(swapon --show)" ]; then
    echo "💾 Creating ${swap_gb} GB swapfile..."
    fallocate -l "${swap_gb}G" /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count="$((swap_gb * 1024))" status=none
    chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
    grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi

  install_deps
  cd "${REPO_DIR}"

  if [ "$fresh_wipe" = "true" ]; then
    echo "🧹 FRESH_WIPE=true: wiping old containers, volumes, and cache..."
    (cd "${COMPOSE_DIR}" && docker compose down -v --remove-orphans >/dev/null 2>&1 || true)
    docker system prune -af --volumes >/dev/null 2>&1 || true
    git fetch origin main && git reset --hard origin/main
    chmod +x "${REPO_DIR}/i.sh" "${REPO_DIR}/rotate-credentials.sh"
  fi

  prepare_runtime_files

  # Apply domain + ML config to deploy/docker/.env
  touch "${COMPOSE_DIR}/.env"
  sed -i '/^ML_ENABLE_TRANSFORMERS=/d' "${COMPOSE_DIR}/.env"
  echo "ML_ENABLE_TRANSFORMERS=${ml_tf}" >> "${COMPOSE_DIR}/.env"
  if [ -n "$client_dom" ]; then
    write_domain_env "$client_dom"
  fi

  if [ -n "$admin_pass" ]; then
    ./rotate-credentials.sh "$admin_user" "$admin_pass"
  elif [ ! -f "${REPO_DIR}/cred.txt" ] || [ "$fresh_wipe" = "true" ]; then
    local gen_pass
    gen_pass="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9@#%^&*_-' | head -c 16)"
    ./rotate-credentials.sh "$admin_user" "$gen_pass"
  fi

  # Ensure valid cert exists before starting containers
  if [ ! -f "${CERT_DIR}/tls.crt" ] || [ ! -f "${CERT_DIR}/tls.key" ] || [ "$fresh_wipe" = "true" ]; then
    generate_universal_ip_ssl
  fi

  [ "$open_ufw" = "true" ] && configure_ufw

  echo "🚀 Building & launching HawkMTA stack..."
  cd "${COMPOSE_DIR}"
  docker compose up -d --build
  docker builder prune -af >/dev/null 2>&1 || true

  case "$ssl_mode" in
    cloudflare)
      if [ -n "$cf_root" ] && [ -n "$cf_token" ]; then
        issue_cloudflare_wildcard_ssl "$cf_root" "$cf_token" "$ssl_email"
      else
        echo "⚠️  SSL_MODE=cloudflare set but CLOUDFLARE_ROOT_DOMAIN or CLOUDFLARE_API_TOKEN is empty; keeping universal IP SSL."
      fi
      ;;
    letsencrypt)
      if [ -n "$client_dom" ]; then
        issue_letsencrypt_domains "$client_dom" "$ssl_email"
      else
        echo "⚠️  SSL_MODE=letsencrypt set but CLIENT_DOMAIN is empty; keeping universal IP SSL."
      fi
      ;;
    custom)
      if [ -n "$crt_path" ] && [ -n "$key_path" ]; then
        import_custom_ssl "$crt_path" "$key_path"
      fi
      ;;
    selfsigned|auto|*)
      generate_universal_ip_ssl
      reload_tls_containers
      ;;
  esac

  print_summary
  run_doctor
}

run_config_wizard() {
  local cfg_out="${REPO_DIR}/hawkmta.conf"
  echo ""
  echo "============================================================"
  echo "   HawkMTA Guided Client Deployment Wizard"
  echo "============================================================"
  read -r -p "Admin Username [admin]: " w_user
  w_user="${w_user:-admin}"
  read -r -s -p "Admin Password (leave blank to auto-generate): " w_pass
  echo ""
  read -r -p "Client Domain/Subdomain (blank for IP-only): " w_dom
  echo "SSL Mode: 1) selfsigned  2) letsencrypt  3) cloudflare (wildcard)  4) custom"
  read -r -p "Choose SSL Mode [1]: " w_ssl_idx
  local w_ssl="selfsigned" w_cf_root="" w_cf_tok="" w_crt="" w_key="" w_email=""
  case "$w_ssl_idx" in
    2) w_ssl="letsencrypt" ;;
    3)
      w_ssl="cloudflare"
      read -r -p "Cloudflare Root Domain (e.g. yourdomain.com): " w_cf_root
      read -r -s -p "Cloudflare DNS API Token: " w_cf_tok
      echo ""
      ;;
    4)
      w_ssl="custom"
      read -r -p "Certificate Path (.crt): " w_crt
      read -r -p "Private Key Path (.key): " w_key
      ;;
  esac
  if [ "$w_ssl" = "letsencrypt" ] || [ "$w_ssl" = "cloudflare" ]; then
    read -r -p "SSL Notification Email [admin@${w_dom:-${w_cf_root:-example.com}}]: " w_email
  fi
  read -r -p "Enable Heavy ML Transformers? (only for 4+ Core / 8GB+ RAM) [y/N]: " w_ml_ans
  local w_ml="false"
  [[ "$w_ml_ans" =~ ^[Yy]$ ]] && w_ml="true"
  read -r -p "Wipe existing containers/DB first (FRESH_WIPE)? [y/N]: " w_fresh_ans
  local w_fresh="false"
  [[ "$w_fresh_ans" =~ ^[Yy]$ ]] && w_fresh="true"

  cat >"$cfg_out" <<EOF
ADMIN_USER="${w_user}"
ADMIN_PASS="${w_pass}"
CLIENT_DOMAIN="${w_dom}"
SSL_MODE="${w_ssl}"
SSL_EMAIL="${w_email}"
CLOUDFLARE_ROOT_DOMAIN="${w_cf_root}"
CLOUDFLARE_API_TOKEN="${w_cf_tok}"
CUSTOM_SSL_CRT="${w_crt}"
CUSTOM_SSL_KEY="${w_key}"
ENABLE_ML_TRANSFORMERS="${w_ml}"
SWAP_SIZE_GB="2"
OPEN_UFW_PORTS="true"
FRESH_WIPE="${w_fresh}"
EOF
  chmod 600 "$cfg_out"
  echo "✅ Saved profile to ${cfg_out}. Starting auto-configuration..."
  run_auto_config "$cfg_out"
}

show_menu() {
  while true; do
    local pub_ip cpu_cores mem_info disk_info up_count primary_dom ssl_sub
    pub_ip="$(detect_public_ip || echo 'unknown')"
    cpu_cores="$(nproc 2>/dev/null || echo '?')"
    mem_info="$(free -h 2>/dev/null | awk '/^Mem:/ {print $3 "/" $2}' || echo '?')"
    disk_info="$(df -h / 2>/dev/null | awk 'NR==2 {print $4 " free (" $5 " used)"}' || echo '?')"
    up_count="$(command -v docker >/dev/null 2>&1 && docker ps --filter "name=zevarg-" --format '{{.Names}}' 2>/dev/null | wc -l | tr -d ' ' || echo '0')"
    primary_dom="$(grep -E '^PRIMARY_DOMAIN=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || true)"
    [ -z "$primary_dom" ] && primary_dom="IP-only (${pub_ip})"
    ssl_sub="$(command -v openssl >/dev/null 2>&1 && [ -f "${CERT_DIR}/tls.crt" ] && openssl x509 -in "${CERT_DIR}/tls.crt" -noout -subject 2>/dev/null | sed 's/subject=//' || echo 'none')"

    echo ""
    echo "============================================================"
    echo "   HawkMTA Universal Installation & Operations Dashboard"
    echo "============================================================"
    echo "   Public IP  : ${pub_ip}   |   Domain: ${primary_dom}"
    echo "   Resources  : ${cpu_cores} Cores  |  RAM: ${mem_info}  |  Disk: ${disk_info}"
    echo "   Containers : ${up_count} running   |  SSL: ${ssl_sub}"
    echo "------------------------------------------------------------"
    echo "   1) Fresh Install (--install: Stack + 2GB Swap + UFW + SSL)"
    echo "   2) Clean Wipe & Rebuild (--fresh: deletes DB/volumes/cache)"
    echo "   3) Update Code & Rebuild (--update: keeps DB, creds & SSL)"
    echo "   4) Repair Containers & Permissions (--fix: fast restart)"
    echo "   5) Set / Switch Client Domain + SSL (--set-domain)"
    echo "   6) Issue Cloudflare Wildcard SSL (*.domain) (--ssl-cf)"
    echo "   7) Issue / Add Subdomain SSL (--ssl / --ssl-add)"
    echo "   8) Refresh Universal IP Self-Signed SSL (--ssl-only)"
    echo "   9) Rotate Admin Credentials (rotate-credentials.sh)"
    echo "  10) Live Container Status & SSL Health"
    echo "  11) Cleanup Docker Cache & Old Logs (--cleanup: safe prune)"
    echo "  12) Backup DB, Creds, DKIM & SSL (--backup)"
    echo "  13) Restore from Backup (--restore)"
    echo "  14) Pre-Flight Port 25 & rDNS Doctor (--doctor)"
    echo "  15) Import Custom / Cloudflare Origin SSL (--ssl-import)"
    echo "  16) View Container Logs (--logs)"
    echo "  17) Toggle ML Transformers ON/OFF (--ml-on / --ml-off)"
    echo "  18) Full Uninstall / Wipe Containers & Data (--uninstall)"
  echo "  19) Guided Client Config Wizard & Auto-Deploy (--wizard / --config)"
  echo "  20) Set Business Name, MTA Label & Tenant Mode (--set-business)"
  echo "   0) Exit"
  echo "============================================================"
  read -r -p "Select an option [0-20]: " choice
    case "$choice" in
      1)
        run_full_install 0
        ;;
      2)
        read -r -p "⚠️  This deletes all containers, DB volumes, and cache. Continue? [y/N]: " confirm
        if [[ "$confirm" =~ ^[Yy]$ ]]; then
          run_full_install 1
        else
          echo "Cancelled."
        fi
        ;;
      3)
        bash "${SELF_SCRIPT}" --update
        ;;
      4)
        bash "${SELF_SCRIPT}" --fix
        ;;
      5)
        read -r -p "Enter client domain/subdomain (e.g. mail.client.com): " dom
        read -r -p "Admin email for Let's Encrypt [admin@${dom}]: " em
        [ -n "$dom" ] && bash "${SELF_SCRIPT}" --set-domain "$dom" "${em:-admin@${dom}}"
        ;;
      6)
        read -r -p "Enter root domain (e.g. yourdomain.com): " rdom
        read -r -s -p "Enter Cloudflare DNS API Token: " cftok
        echo ""
        read -r -p "Admin email [admin@${rdom}]: " em
        [ -n "$rdom" ] && [ -n "$cftok" ] && bash "${SELF_SCRIPT}" --ssl-cf "$rdom" "$cftok" "${em:-admin@${rdom}}"
        ;;
      7)
        read -r -p "Mode: [1] New SAN cert (--ssl)  [2] Add to existing (--ssl-add): " smode
        read -r -p "Enter subdomain(s) (comma-separated): " sdoms
        if [ "$smode" = "2" ]; then
          [ -n "$sdoms" ] && bash "${SELF_SCRIPT}" --ssl-add "$sdoms"
        else
          [ -n "$sdoms" ] && bash "${SELF_SCRIPT}" --ssl "$sdoms"
        fi
        ;;
      8)
        bash "${SELF_SCRIPT}" --ssl-only
        ;;
      9)
        (cd "${REPO_DIR}" && ./rotate-credentials.sh)
        ;;
      10)
        show_status_and_health
        ;;
      11)
        run_cleanup
        ;;
      12)
        read -r -p "Backup directory [/opt/hawkmta-backups]: " bdir
        run_backup "${bdir:-/opt/hawkmta-backups}"
        ;;
      13)
        read -r -p "Path to backup .tar.gz: " bfile
        [ -n "$bfile" ] && run_restore "$bfile"
        ;;
      14)
        run_doctor
        ;;
      15)
        read -r -p "Path to certificate (.crt/.pem): " cpath
        read -r -p "Path to private key (.key): " kpath
        [ -n "$cpath" ] && [ -n "$kpath" ] && import_custom_ssl "$cpath" "$kpath"
        ;;
      16)
        show_service_logs
        ;;
      17)
        read -r -p "Deep-Learning ML Transformers [1] ON (4+ Core / 8GB+)  [2] OFF (2 Core / 2-4GB): " mlc
        if [ "$mlc" = "1" ]; then
          toggle_ml_transformers "true"
        else
          toggle_ml_transformers "false"
        fi
        ;;
      18)
        read -r -p "⚠️  This stops and deletes ALL HawkMTA containers, DB volumes, and images. Type YES to confirm: " uconfirm
        if [ "$uconfirm" = "YES" ]; then
          run_uninstall
        else
          echo "Cancelled."
        fi
        ;;
      19)
        run_config_wizard
        ;;
      20)
        set_business_config
        ;;
      0)
        echo "Bye!"
        exit 0
        ;;
      *)
        echo "Invalid option. Enter 0-20."
        ;;
    esac
  done
}

set_business_config() {
  echo ""
  echo "============================================================"
  echo "   Business Profile, MTA Footer Label & Tenant Access"
  echo "============================================================"
  local cur_biz cur_mta cur_ten
  cur_biz="$(grep -E '^BUSINESS_NAME=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || echo "ZEVARG")"
  cur_mta="$(grep -E '^INCLUDE_MTA_LABEL=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || echo "false")"
  cur_ten="$(grep -E '^ENABLE_TENANTS=' "${COMPOSE_DIR}/.env" 2>/dev/null | cut -d= -f2- || echo "false")"

  read -r -p "Business Name (used in sender defaults & compliance pages) [${cur_biz:-ZEVARG}]: " b_name
  b_name="${b_name:-${cur_biz:-ZEVARG}}"

  read -r -p "Include MTA attribution label in email footers? [y/N] (current: ${cur_mta}): " b_mta
  local mta_val="false"
  if [[ "$b_mta" =~ ^[Yy]$ ]]; then
    mta_val="true"
  elif [ -z "$b_mta" ]; then
    mta_val="${cur_mta:-false}"
  fi

  read -r -p "Enable Multi-Tenant Sub-Account creation? [y/N] (current: ${cur_ten}): " b_ten
  local ten_val="false"
  if [[ "$b_ten" =~ ^[Yy]$ ]]; then
    ten_val="true"
  elif [ -z "$b_ten" ]; then
    ten_val="${cur_ten:-false}"
  fi

  touch "${COMPOSE_DIR}/.env"
  sed -i '/^BUSINESS_NAME=/d;/^INCLUDE_MTA_LABEL=/d;/^ENABLE_TENANTS=/d' "${COMPOSE_DIR}/.env"
  {
    echo "BUSINESS_NAME=${b_name}"
    echo "INCLUDE_MTA_LABEL=${mta_val}"
    echo "ENABLE_TENANTS=${ten_val}"
  } >> "${COMPOSE_DIR}/.env"

  echo "✅ Saved: BUSINESS_NAME=${b_name}, INCLUDE_MTA_LABEL=${mta_val}, ENABLE_TENANTS=${ten_val}"
  if command -v docker >/dev/null 2>&1 && docker compose -f "${COMPOSE_DIR}/docker-compose.yml" ps --quiet backend >/dev/null 2>&1; then
    docker compose -f "${COMPOSE_DIR}/docker-compose.yml" up -d backend
    echo "✅ Backend container updated."
  fi
}

# ==============================================================================
# Command Dispatch
# ==============================================================================
if [ $# -eq 0 ]; then
  if [ -t 0 ]; then
    show_menu
    exit 0
  else
    run_full_install 0
    exit 0
  fi
fi

case "${1:-}" in
  --menu)
    show_menu
    exit 0
    ;;
  --config)
    run_auto_config "${2:-${REPO_DIR}/hawkmta.conf}"
    exit 0
    ;;
  --set-business)
    set_business_config
    exit 0
    ;;
  --wizard)
    run_config_wizard
    exit 0
    ;;
  --install)
    run_full_install 0
    exit 0
    ;;
  --fresh)
    run_full_install 1
    exit 0
    ;;
  --cleanup)
    run_cleanup
    exit 0
    ;;
  --uninstall)
    run_uninstall
    exit 0
    ;;
  --backup)
    run_backup "${2:-/opt/hawkmta-backups}"
    exit 0
    ;;
  --restore)
    run_restore "${2:-}"
    exit 0
    ;;
  --doctor)
    run_doctor
    exit 0
    ;;
  --ssl-import)
    import_custom_ssl "${2:-}" "${3:-}"
    exit 0
    ;;
  --logs)
    show_service_logs "${2:-}"
    exit 0
    ;;
  --ml-on)
    toggle_ml_transformers "true"
    exit 0
    ;;
  --ml-off)
    toggle_ml_transformers "false"
    exit 0
    ;;
  --update)
    echo "🔄 Updating HawkMTA from origin/main and rebuilding..."
    cd "${REPO_DIR}"
    git fetch origin main
    git reset --hard origin/main
    chmod +x "${REPO_DIR}/i.sh" "${REPO_DIR}/rotate-credentials.sh"
    prepare_runtime_files
    cd "${COMPOSE_DIR}"
    docker rm -f mailops-gateway mailops-mta mailops-tsa mailops-redis mailops-backend mailops-web mailops-dovecot mailops-roundcube mailops-ml mailops-postgres >/dev/null 2>&1 || true
    docker compose up -d --build
    docker restart zevarg-roundcube zevarg-gateway zevarg-dovecot zevarg-mta >/dev/null 2>&1 || true
    docker builder prune -af >/dev/null 2>&1 || true
    print_summary
    exit 0
    ;;
  --fix)
    echo "🔧 Repairing all container permissions, bind-mounts, SSL & restarting stack..."
    prepare_runtime_files
    ensure_credentials
    if [ ! -f "${CERT_DIR}/tls.crt" ] || [ ! -f "${CERT_DIR}/tls.key" ]; then
      generate_universal_ip_ssl
    fi
    configure_ufw
    cd "${COMPOSE_DIR}"
    docker rm -f mailops-gateway mailops-mta mailops-tsa mailops-redis mailops-backend mailops-web mailops-dovecot mailops-roundcube mailops-ml mailops-postgres >/dev/null 2>&1 || true
    docker compose up -d --remove-orphans
    docker restart zevarg-mta zevarg-tsa zevarg-dovecot zevarg-gateway zevarg-backend zevarg-web >/dev/null 2>&1 || true
    print_summary
    exit 0
    ;;
  --fix-kumo)
    echo "🔧 Fixing KumoMTA spool/logs permissions (uid 999:999) and restarting..."
    prepare_runtime_files
    docker restart zevarg-tsa zevarg-mta >/dev/null 2>&1 || true
    docker ps --filter "name=zevarg-" --format "table {{.Names}}\t{{.Status}}"
    exit 0
    ;;
  --ssl-only)
    generate_universal_ip_ssl
    reload_tls_containers
    echo "✅ Universal IP SSL refreshed for https://$(detect_public_ip)"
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
  --set-domain)
    if [ -z "${2:-}" ]; then
      echo "Usage: sudo bash $0 --set-domain clientbrand.com [email]"
      exit 1
    fi
    NEW_DOM="$2"
    echo "🌐 Switching primary server domain to: ${NEW_DOM}..."
    write_domain_env "${NEW_DOM}"
    issue_letsencrypt_domains "${NEW_DOM}" "${3:-}"
    cd "${COMPOSE_DIR}"
    docker compose up -d --remove-orphans
    echo "✅ Server switched to ${NEW_DOM}. Old staging domain is now free."
    exit 0
    ;;
  --ssl-cf)
    if [ -z "${2:-}" ] || [ -z "${3:-}" ]; then
      echo "Usage: sudo bash $0 --ssl-cf yourdomain.com <CLOUDFLARE_DNS_API_TOKEN> [email]"
      exit 1
    fi
    issue_cloudflare_wildcard_ssl "$2" "$3" "${4:-}"
    exit 0
    ;;
esac
