#!/usr/bin/env bash
set -euo pipefail

# HawkMTA Quick Test Email Sender
# Usage:
#   ./send-test.sh to@gmail.com from@yourdomain.com
#   ./send-test.sh --to to@gmail.com --from from@yourdomain.com [--subject "..."] [--body "..."] [--user ... --pass ...] [--host 127.0.0.1] [--port 2525]

HOST="${SMTP_HOST:-127.0.0.1}"
PORT="${SMTP_PORT:-2525}"
TO=""
FROM=""
SUBJECT=""
BODY=""
SMTP_USER=""
SMTP_PASS=""
DEBUG=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --to)      TO="$2"; shift 2 ;;
    --from)    FROM="$2"; shift 2 ;;
    --subject) SUBJECT="$2"; shift 2 ;;
    --body)    BODY="$2"; shift 2 ;;
    --host)    HOST="$2"; shift 2 ;;
    --port)    PORT="$2"; shift 2 ;;
    --user)    SMTP_USER="$2"; shift 2 ;;
    --pass)    SMTP_PASS="$2"; shift 2 ;;
    --debug|-v) DEBUG=1; shift ;;
    -h|--help)
      echo "Usage:"
      echo "  ./send-test.sh <to_email> <from_email> [subject]"
      echo "  ./send-test.sh --to <to_email> --from <from_email> [--subject <text>] [--body <text>] [--user <user> --pass <pass>] [--host 127.0.0.1] [--port 2525] [--debug]"
      exit 0
      ;;
    *)
      if [[ -z "$TO" ]]; then
        TO="$1"
      elif [[ -z "$FROM" ]]; then
        FROM="$1"
      elif [[ -z "$SUBJECT" ]]; then
        SUBJECT="$1"
      fi
      shift
      ;;
  esac
done

if [[ -z "$TO" ]]; then
  read -r -p "Recipient email (To): " TO
fi
if [[ -z "$FROM" ]]; then
  read -r -p "Sender email (From, on your verified domain): " FROM
fi
if [[ -z "$TO" || -z "$FROM" ]]; then
  echo "Error: Both recipient (--to) and sender (--from) email addresses are required."
  exit 1
fi

if [[ -z "$SUBJECT" ]]; then
  SUBJECT="HawkMTA Test Email ($(date -u '+%Y-%m-%d %H:%M:%S UTC'))"
fi
if [[ -z "$BODY" ]]; then
  BODY="Hello,

This is a live test email sent from HawkMTA via KumoMTA (${HOST}:${PORT}).
From: ${FROM}
To: ${TO}
Time: $(date -u '+%Y-%m-%d %H:%M:%S UTC')

If you received this, outbound SMTP, DNS, and DKIM routing are working."
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required to run send-test.sh."
  exit 1
fi

echo "=================================================="
echo " HawkMTA Test Email"
echo "=================================================="
echo " SMTP Target : ${HOST}:${PORT}"
echo " From        : ${FROM}"
echo " To          : ${TO}"
echo " Subject     : ${SUBJECT}"
if [[ -n "$SMTP_USER" ]]; then
  echo " Auth User   : ${SMTP_USER} (STARTTLS + AUTH)"
else
  echo " Auth        : Trusted relay (no auth)"
fi
echo "=================================================="

python3 - "$HOST" "$PORT" "$FROM" "$TO" "$SUBJECT" "$BODY" "$SMTP_USER" "$SMTP_PASS" "$DEBUG" <<'PYEOF'
import sys
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

host, port, sender, recipient, subject, body, user, password, debug = sys.argv[1:10]
port = int(port)
debug = int(debug)

msg = EmailMessage()
msg["From"] = sender
msg["To"] = recipient
msg["Subject"] = subject
msg["Date"] = formatdate(localtime=True)
domain = sender.split("@", 1)[1] if "@" in sender else "localhost"
msg["Message-ID"] = make_msgid(domain=domain)
msg.set_content(body)

try:
    with smtplib.SMTP(host, port, timeout=20) as server:
        if debug:
            server.set_debuglevel(1)
        server.ehlo()
        if server.has_extn("STARTTLS"):
            ctx = ssl.create_default_context()
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
            server.starttls(context=ctx)
            server.ehlo()
        if user and password:
            server.login(user, password)
        refused = server.send_message(msg)
        if refused:
            print(f"REJECTED: {refused}")
            sys.exit(1)
    print("\nOK: Message accepted by KumoMTA queue!")
except Exception as e:
    print(f"\nFAILED: {e}")
    sys.exit(1)
PYEOF

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^hawkmta-mta$'; then
  echo ""
  echo "Waiting 3s for KumoMTA delivery log..."
  sleep 3
  echo "--- Recent KumoMTA logs (hawkmta-mta) ---"
  docker logs --tail 15 hawkmta-mta 2>&1 | tail -n 15
fi
