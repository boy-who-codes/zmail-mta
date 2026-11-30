#!/usr/bin/env bash
# ==============================================================================
# HawkMTA Master Credential & Signing Secret Setup / Rotation Script
# Prompts the sysadmin to set their chosen Master ID & Password (or accepts
# <username> <password> arguments), locks cred.txt (0600), and updates
# AUTH_HMAC_SECRET + mailops-backend.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

NEW_USER="${1:-}"
NEW_PASS="${2:-}"

if [ -z "$NEW_USER" ]; then
  read -r -p "Enter new Master ID / Username [admin]: " input_user
  NEW_USER="${input_user:-admin}"
fi

if [ -z "$NEW_PASS" ]; then
  while true; do
    read -r -s -p "Enter new Master Password (min 8 chars, or leave blank to auto-generate): " input_pass
    echo ""
    if [ -z "$input_pass" ]; then
      NEW_PASS=$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9@#%^&*_-' | head -c 16)
      echo "Auto-generated password: ${NEW_PASS}"
      break
    fi
    if [ "${#input_pass}" -lt 8 ]; then
      echo "❌ Password must be at least 8 characters. Try again."
      continue
    fi
    read -r -s -p "Confirm Master Password: " confirm_pass
    echo ""
    if [ "$input_pass" != "$confirm_pass" ]; then
      echo "❌ Passwords do not match. Try again."
      continue
    fi
    NEW_PASS="$input_pass"
    break
  done
fi

NEW_HMAC=$(openssl rand -hex 32)

# Write cred.txt with strict 0600 permissions
umask 077
cat > cred.txt <<EOF
==================================================
        HAWKMTA ENTERPRISE MASTER CREDENTIALS
==================================================

Master Email / Username: ${NEW_USER}
Master Password:         ${NEW_PASS}
Role:                    master_admin
Authority:               Full System Control & Cluster Admin

==================================================
Dashboard URL: http://localhost:3000
API Endpoint:  POST http://localhost:8080/api/v1/auth/login
==================================================
EOF
chmod 600 cred.txt

# Persist AUTH_HMAC_SECRET for backend
mkdir -p backend/data
echo -n "$NEW_HMAC" > backend/data/.auth_secret
chmod 600 backend/data/.auth_secret

# Update deploy/docker/.env if it exists
ENV_FILE="deploy/docker/.env"
if [ -f "$ENV_FILE" ]; then
  grep -vE '^(MASTER_ADMIN_USER|MASTER_ADMIN_PASSWORD|AUTH_HMAC_SECRET)=' "$ENV_FILE" > "${ENV_FILE}.tmp" || true
  {
    cat "${ENV_FILE}.tmp"
    echo "MASTER_ADMIN_USER=${NEW_USER}"
    echo "MASTER_ADMIN_PASSWORD=${NEW_PASS}"
    echo "AUTH_HMAC_SECRET=${NEW_HMAC}"
  } > "$ENV_FILE"
  rm -f "${ENV_FILE}.tmp"
  chmod 600 "$ENV_FILE"
fi

# Restart backend (and gateway so Nginx refreshes backend's container IP)
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^mailops-backend$'; then
  docker restart mailops-backend >/dev/null
  docker restart mailops-gateway >/dev/null 2>&1 || true
  echo "✓ Restarted mailops-backend and mailops-gateway with updated credentials."
fi

echo "=================================================="
echo "  ✓ HawkMTA Master Credentials Saved"
echo "=================================================="
echo "  Master ID / Username : ${NEW_USER}"
echo "  Saved to             : cred.txt (chmod 600)"
echo "=================================================="
