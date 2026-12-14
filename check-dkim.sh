#!/usr/bin/env bash
set -euo pipefail

# Quick DKIM & FCrDNS diagnostic for HawkMTA (no copy-paste needed)
# Usage: ./check-dkim.sh ztri.us.ci

DOMAIN="${1:-}"
if [[ -z "$DOMAIN" ]]; then
  read -r -p "Domain to check (e.g. ztri.us.ci): " DOMAIN
fi
DOMAIN="$(echo "$DOMAIN" | tr '[:upper:]' '[:lower:]' | xargs)"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DKIM_FILE="${SCRIPT_DIR}/deploy/docker/policy/dkim_keys.json"
ENV_FILE="${SCRIPT_DIR}/deploy/docker/.env"

echo "=================================================="
echo " HawkMTA DKIM & FCrDNS Check: ${DOMAIN}"
echo "=================================================="

if [[ ! -f "$DKIM_FILE" ]]; then
  echo "ERROR: ${DKIM_FILE} not found. Run ./i.sh --update first."
  exit 1
fi

python3 - "$DOMAIN" "$DKIM_FILE" <<'PYEOF'
import sys, json, subprocess, base64, re

domain, path = sys.argv[1], sys.argv[2]
data = json.load(open(path))
if domain not in data:
    print(f"ERROR: Domain '{domain}' not found in {path}")
    print("Available domains:", ", ".join(data.keys()) or "(none)")
    sys.exit(1)

entry = data[domain]
selector = entry["selector"]
pem = entry["private_key_pem"]

pub_der = subprocess.check_output(
    ["openssl", "rsa", "-pubout", "-outform", "DER"],
    input=pem.encode(),
    stderr=subprocess.DEVNULL,
)
expected_p = base64.b64encode(pub_der).decode()
fqdn = f"{selector}._domainkey.{domain}"

print(f"Selector    : {selector}")
print(f"DNS Record  : {fqdn}")
print(f"Expected p= : {expected_p[:48]}...{expected_p[-16:]}")

try:
    raw_txt = subprocess.check_output(
        ["dig", "+short", "TXT", fqdn, "@1.1.1.1"],
        text=True,
        stderr=subprocess.DEVNULL,
    ).strip()
except Exception:
    raw_txt = ""

if not raw_txt:
    print("DNS Lookup  : NOT FOUND in public DNS (@1.1.1.1)")
    sys.exit(1)

# Join multi-chunk quoted TXT strings and strip quotes/whitespace
joined = "".join(re.findall(r'"([^"]*)"', raw_txt)) or raw_txt.replace('"', '')
joined_clean = re.sub(r'\s+', '', joined)
m = re.search(r'p=([A-Za-z0-9+/=]+)', joined_clean)
dns_p = m.group(1) if m else ""

print(f"DNS p=      : {dns_p[:48]}...{dns_p[-16:]}" if dns_p else f"DNS Raw     : {raw_txt}")
if dns_p == expected_p:
    print("DKIM Status : MATCH (Private key and DNS public key are identical!)")
else:
    print("DKIM Status : MISMATCH! Update Cloudflare TXT with:")
    print(f"  Name  : {selector}._domainkey")
    print(f"  Value : v=DKIM1; k=rsa; p={expected_p}")
PYEOF

if [[ -f "$ENV_FILE" ]]; then
  echo ""
  SMTP_HOST=$(grep '^SMTP_HOSTNAME=' "$ENV_FILE" | head -n1 | cut -d= -f2- || true)
  PUB_IP=$(grep '^PUBLIC_IP=' "$ENV_FILE" | head -n1 | cut -d= -f2- || true)
  echo "EHLO (SMTP_HOSTNAME) : ${SMTP_HOST:-unset}"
  echo "Public IP            : ${PUB_IP:-unset}"
  if [[ -n "$SMTP_HOST" ]]; then
    A_REC=$(dig +short A "$SMTP_HOST" @1.1.1.1 | head -n1 || true)
    echo "A(${SMTP_HOST})      : ${A_REC:-MISSING}"
  fi
  if [[ -n "$PUB_IP" ]]; then
    PTR_REC=$(dig +short -x "$PUB_IP" @1.1.1.1 | head -n1 | sed 's/\.$//' || true)
    echo "PTR(${PUB_IP})       : ${PTR_REC:-MISSING}"
  fi
fi
echo "=================================================="
