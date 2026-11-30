#!/usr/bin/env bash
# ==============================================================================
# HawkMTA Master Credential & Signing Secret Rotation Script
# Generates a fresh random Master Admin ID, high-entropy Password, and
# HMAC-SHA256 session signing key. Locks cred.txt permissions to 0600.
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

CUSTOM_USER="${1:-}"

if [ -n "$CUSTOM_USER" ]; then
  NEW_USER="$CUSTOM_USER"
else
  RAND_SUFFIX=$(openssl rand -hex 3)
  NEW_USER="hawk_${RAND_SUFFIX}"
fi

# Generate 24-char cryptographically random password
NEW_PASS=$(openssl rand -base64 32 | tr -dc 'A-Za-z0-9@#%^&*_-' | head -c 24)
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

# Restart backend if running so new credentials & signing secret take effect
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^mailops-backend$'; then
  docker restart mailops-backend >/dev/null
  echo "✓ Restarted mailops-backend with rotated credentials and session secret."
fi

echo "=================================================="
echo "  ✓ New HawkMTA Master Credentials Generated"
echo "=================================================="
echo "  Master ID / Username : ${NEW_USER}"
echo "  Master Password      : ${NEW_PASS}"
echo "  Saved to             : cred.txt (chmod 600)"
echo "=================================================="
