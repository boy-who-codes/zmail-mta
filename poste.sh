#!/usr/bin/env bash
set -euo pipefail

# Interactive Poste.io Benchmark/Test Installer & Manager for HawkMTA VPS
# Usage: ./poste.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_FILE="${SCRIPT_DIR}/deploy/docker/docker-compose.yml"
CONTAINER_NAME="poste-test"
DATA_DIR="/tmp/poste-test-data"

require_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "Error: docker is not installed or not in PATH."
    exit 1
  fi
}

compose_cmd() {
  if docker compose version >/dev/null 2>&1; then
    docker compose -f "$COMPOSE_FILE" "$@"
  elif command -v docker-compose >/dev/null 2>&1; then
    docker-compose -f "$COMPOSE_FILE" "$@"
  else
    echo "Error: neither 'docker compose' nor 'docker-compose' is available."
    exit 1
  fi
}

get_public_ip() {
  local ip
  ip=$(curl -4 -fsS --max-time 3 https://ifconfig.me 2>/dev/null || true)
  if [[ -z "$ip" ]]; then
    ip=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "YOUR_VPS_IP")
  fi
  echo "$ip"
}

ask_yes_no() {
  local prompt="$1"
  local default="${2:-y}"
  local reply
  local hint="[Y/n]"
  [[ "$default" == "n" ]] && hint="[y/N]"
  read -r -p "${prompt} ${hint}: " reply
  reply="${reply:-$default}"
  [[ "$reply" =~ ^[Yy]$ ]]
}

install_poste() {
  require_docker
  local vps_ip
  vps_ip=$(get_public_ip)
  local default_host
  default_host=$(hostname -f 2>/dev/null || echo "mail.example.com")

  echo ""
  echo "=================================================="
  echo " Poste.io Interactive Setup"
  echo "=================================================="
  echo " Detected VPS IP : ${vps_ip}"
  echo ""

  # 1. Mail Hostname
  local mail_host
  read -r -p "1. Mail Hostname (FQDN, e.g. mail.yourdomain.com) [${default_host}]: " mail_host
  mail_host="${mail_host:-$default_host}"

  # 2. Timezone
  local sys_tz
  sys_tz=$(cat /etc/timezone 2>/dev/null || echo "UTC")
  local tz
  read -r -p "2. Timezone [${sys_tz}]: " tz
  tz="${tz:-$sys_tz}"

  # 3. SSL / HTTPS Mode
  echo ""
  echo "3. SSL / HTTPS Mode:"
  echo "   1) HTTPS ON (Let's Encrypt ready + self-signed fallback) [Recommended]"
  echo "      -> Best if '${mail_host}' DNS A record points to ${vps_ip} & ports 80/443 are open."
  echo "   2) HTTPS OFF (HTTP only on port 80)"
  echo "      -> Best for quick IP-only testing or if behind Cloudflare proxy."
  local ssl_choice https_env="ON" proto="https"
  read -r -p "   Choose SSL mode [1-2, default 1]: " ssl_choice
  if [[ "${ssl_choice:-1}" == "2" ]]; then
    https_env="OFF"
    proto="http"
  fi

  # 4. RAM Optimization (2GB VPS)
  echo ""
  echo "4. Resource Options (for 2GB/2-core VPS):"
  local disable_clamav="TRUE"
  local disable_rspamd="FALSE"
  if ! ask_yes_no "   Disable ClamAV antivirus to save ~1GB RAM? (Recommended)" "y"; then
    disable_clamav="FALSE"
  fi
  if ask_yes_no "   Disable Rspamd spam filter to save extra RAM?" "n"; then
    disable_rspamd="TRUE"
  fi

  # 5. Web Ports
  echo ""
  local http_port="80"
  local https_port="443"
  if ! ask_yes_no "5. Use standard web ports 80 & 443 (required for Let's Encrypt)?" "y"; then
    read -r -p "   Custom HTTP port [8081]: " http_port
    http_port="${http_port:-8081}"
    read -r -p "   Custom HTTPS port [8443]: " https_port
    https_port="${https_port:-8443}"
  fi

  # Summary
  echo ""
  echo "=================================================="
  echo " Ready to Deploy Poste.io"
  echo "=================================================="
  echo " Hostname       : ${mail_host}"
  echo " Timezone       : ${tz}"
  echo " HTTPS / SSL    : ${https_env}"
  echo " Web Ports      : HTTP ${http_port}, HTTPS ${https_port}"
  echo " Mail Ports     : 25 (SMTP), 465 (SMTPS), 587 (Submission), 110/995 (POP3), 143/993 (IMAP)"
  echo " Disable ClamAV : ${disable_clamav}"
  echo " Disable Rspamd : ${disable_rspamd}"
  echo " Data Directory : ${DATA_DIR}"
  echo "=================================================="
  echo " Note: HawkMTA containers will be paused (data/volumes preserved)."
  echo ""

  if ! ask_yes_no "Proceed with installation?" "y"; then
    echo "Cancelled."
    return 0
  fi

  # Open UFW ports if ufw is active
  if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
    echo "==> Ensuring firewall ports are open (25, 80, 443, 465, 587, 110, 143, 993, 995)..."
    for p in 25 80 443 465 587 110 143 993 995; do
      ufw allow "${p}/tcp" >/dev/null 2>&1 || true
    done
  fi

  echo "==> Stopping HawkMTA containers temporarily..."
  if [[ -f "$COMPOSE_FILE" ]]; then
    compose_cmd down || true
  else
    echo "Warning: $COMPOSE_FILE not found, skipping HawkMTA stop."
  fi

  if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "==> Removing existing ${CONTAINER_NAME} container..."
    docker rm -f "$CONTAINER_NAME" >/dev/null
  fi

  mkdir -p "$DATA_DIR"

  echo "==> Pulling & starting analogic/poste.io..."
  local env_args=(
    -e "TZ=${tz}"
    -e "DISABLE_CLAMAV=${disable_clamav}"
    -e "DISABLE_RSPAMD=${disable_rspamd}"
  )
  if [[ "$https_env" == "OFF" ]]; then
    env_args+=(-e "HTTPS=OFF")
  fi

  docker run -d \
    --name "$CONTAINER_NAME" \
    --restart unless-stopped \
    -p 25:25 \
    -p "${http_port}:80" \
    -p "${https_port}:443" \
    -p 465:465 \
    -p 587:587 \
    -p 110:110 \
    -p 143:143 \
    -p 993:993 \
    -p 995:995 \
    "${env_args[@]}" \
    -h "$mail_host" \
    -v "${DATA_DIR}:/data" \
    analogic/poste.io

  local url_host="$mail_host"
  [[ "$https_env" == "OFF" ]] && url_host="$vps_ip"

  echo ""
  echo "=================================================="
  echo " Poste.io is starting! (wait ~20-30s)"
  echo "=================================================="
  echo " Admin Setup : ${proto}://${url_host}/admin/install/server"
  echo " Webmail     : ${proto}://${url_host}/"
  echo " IP Fallback : ${proto}://${vps_ip}/admin/install/server"
  if [[ "$https_env" == "ON" ]]; then
    echo ""
    echo " SSL Tip: After logging into Admin UI, go to:"
    echo "   System settings -> TLS certificate -> Issue free Let's Encrypt certificate"
  fi
  echo "=================================================="
}

remove_poste() {
  require_docker
  echo ""
  if ! ask_yes_no "Stop & remove Poste.io and restore HawkMTA?" "y"; then
    echo "Cancelled."
    return 0
  fi

  if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "==> Stopping and removing ${CONTAINER_NAME}..."
    docker rm -f "$CONTAINER_NAME" >/dev/null
  else
    echo "==> ${CONTAINER_NAME} is not present."
  fi

  if [[ -d "$DATA_DIR" ]]; then
    if ask_yes_no "Delete temporary Poste.io data (${DATA_DIR})?" "y"; then
      rm -rf "$DATA_DIR"
      echo "==> Deleted ${DATA_DIR}."
    else
      echo "==> Kept ${DATA_DIR}."
    fi
  fi

  if [[ -f "$COMPOSE_FILE" ]]; then
    echo "==> Restoring HawkMTA containers..."
    compose_cmd up -d
    echo ""
    echo "==> Running containers:"
    docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
  else
    echo "Warning: $COMPOSE_FILE not found. Start HawkMTA manually."
  fi
  echo ""
  echo "Done: Poste.io removed and HawkMTA restored."
}

show_status() {
  require_docker
  echo ""
  echo "=== Container Status ==="
  docker ps -a --format "table {{.Names}}\t{{.Image}}\t{{.Status}}" | grep -E "NAMES|${CONTAINER_NAME}|mailops-" || echo "No Poste.io or HawkMTA containers found."
  echo ""
  echo "=== Memory Usage ==="
  free -h || true
}

view_logs() {
  require_docker
  if ! docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "Error: ${CONTAINER_NAME} is not running."
    return 1
  fi
  echo "Press Ctrl+C to exit logs..."
  docker logs -f --tail 50 "$CONTAINER_NAME"
}

restart_poste() {
  require_docker
  if ! docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "Error: ${CONTAINER_NAME} does not exist."
    return 1
  fi
  docker restart "$CONTAINER_NAME"
  echo "Restarted ${CONTAINER_NAME}."
}

# Direct CLI shortcut support + interactive menu
ACTION="${1:-}"
if [[ -n "$ACTION" ]]; then
  case "$ACTION" in
    install|up|start) install_poste ;;
    remove|down|uninstall|clean) remove_poste ;;
    status) show_status ;;
    logs) view_logs ;;
    restart) restart_poste ;;
    -h|--help|help)
      echo "Usage: ./poste.sh [install|remove|status|logs|restart]"
      echo "Run without arguments for the interactive menu."
      exit 0
      ;;
    *)
      echo "Unknown command: $ACTION"
      exit 1
      ;;
  esac
  exit 0
fi

while true; do
  echo ""
  echo "========================================="
  echo " Poste.io Interactive Test Manager"
  echo "========================================="
  echo " 1) Install & Start Poste.io (SSL, Ports, RAM options)"
  echo " 2) Remove Poste.io & Restore HawkMTA"
  echo " 3) Show Container & Memory Status"
  echo " 4) View Live Poste.io Logs"
  echo " 5) Restart Poste.io"
  echo " 6) Exit"
  echo "========================================="
  read -r -p "Choose an option [1-6]: " choice
  case "$choice" in
    1) install_poste ;;
    2) remove_poste ;;
    3) show_status ;;
    4) view_logs ;;
    5) restart_poste ;;
    6) exit 0 ;;
    *) echo "Invalid option. Choose 1-6." ;;
  esac
done
