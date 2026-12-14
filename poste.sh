#!/usr/bin/env bash
set -euo pipefail

# Temporary Poste.io Benchmark/Test Installer & Remover for HawkMTA VPS
# Usage:
#   ./poste.sh install [mail.yourdomain.com]
#   ./poste.sh remove
#   ./poste.sh status
#   ./poste.sh          (interactive menu)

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

install_poste() {
  require_docker
  local mail_host="${1:-}"
  if [[ -z "$mail_host" ]]; then
    local default_host
    default_host=$(hostname -f 2>/dev/null || echo "mail.example.com")
    read -r -p "Enter mail hostname for Poste.io [${default_host}]: " mail_host
    mail_host="${mail_host:-$default_host}"
  fi

  echo ""
  echo "==> Stopping HawkMTA containers temporarily (data/volumes are preserved)..."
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

  echo "==> Starting Poste.io (${mail_host}) with ClamAV disabled (2GB RAM friendly)..."
  docker run -d \
    --name "$CONTAINER_NAME" \
    --restart unless-stopped \
    -p 25:25 \
    -p 80:80 \
    -p 443:443 \
    -p 587:587 \
    -p 143:143 \
    -p 993:993 \
    -e TZ=UTC \
    -e DISABLE_CLAMAV=TRUE \
    -e HTTPS=OFF \
    -h "$mail_host" \
    -v "${DATA_DIR}:/data" \
    analogic/poste.io

  local vps_ip
  vps_ip=$(get_public_ip)

  echo ""
  echo "=================================================="
  echo " Poste.io test container is starting!"
  echo "=================================================="
  echo " Container : ${CONTAINER_NAME}"
  echo " Hostname  : ${mail_host}"
  echo " Admin UI  : http://${vps_ip}/admin/install/server"
  echo " Webmail   : http://${vps_ip}/"
  echo ""
  echo " Note: Give it ~20-30s to initialize."
  echo " When finished testing, run: ./poste.sh remove"
  echo "=================================================="
}

remove_poste() {
  require_docker
  echo ""
  if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
    echo "==> Stopping and removing ${CONTAINER_NAME}..."
    docker rm -f "$CONTAINER_NAME" >/dev/null
  else
    echo "==> ${CONTAINER_NAME} is not present."
  fi

  if [[ -d "$DATA_DIR" ]]; then
    echo "==> Cleaning up ${DATA_DIR}..."
    rm -rf "$DATA_DIR"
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
  echo "=== Container Status ==="
  docker ps -a --format "table {{.Names}}\t{{.Image}}\t{{.Status}}" | grep -E "NAMES|${CONTAINER_NAME}|mailops-" || echo "No Poste.io or HawkMTA containers found."
}

ACTION="${1:-}"
if [[ -z "$ACTION" ]]; then
  echo "========================================="
  echo " Poste.io Temporary Server Test Utility"
  echo "========================================="
  echo " 1) Install & start Poste.io (pauses HawkMTA)"
  echo " 2) Remove Poste.io & restore HawkMTA"
  echo " 3) Show status"
  echo " 4) Exit"
  echo "========================================="
  read -r -p "Choose an option [1-4]: " choice
  case "$choice" in
    1) install_poste ;;
    2) remove_poste ;;
    3) show_status ;;
    4) exit 0 ;;
    *) echo "Invalid option."; exit 1 ;;
  esac
else
  case "$ACTION" in
    install|up|start)
      install_poste "${2:-}"
      ;;
    remove|down|uninstall|clean)
      remove_poste
      ;;
    status)
      show_status
      ;;
    -h|--help|help)
      echo "Usage:"
      echo "  ./poste.sh install [mail.yourdomain.com]"
      echo "  ./poste.sh remove"
      echo "  ./poste.sh status"
      ;;
    *)
      echo "Unknown command: $ACTION"
      echo "Run './poste.sh --help' for usage."
      exit 1
      ;;
  esac
fi
