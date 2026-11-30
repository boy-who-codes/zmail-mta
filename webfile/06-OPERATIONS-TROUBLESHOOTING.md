# 06. Operational Runbook & Production Diagnostics

## Overview
This runbook serves as the master troubleshooting guide for systems administrators and support engineers operating a production MailOps deployment.

---

## 1. Essential Diagnostic Commands

Execute these commands directly from the VPS root terminal:

```bash
# 1. Check all container health statuses
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'

# 2. View live KumoMTA queue summary
docker exec mailops-mta /opt/kumomta/sbin/kcli queue-summary

# 3. Stream live structured delivery events (Deliveries, Bounces, Retries)
docker exec mailops-mta /opt/kumomta/sbin/kcli tail-log

# 4. Read raw JSON event logs from host mount
tail -n 50 /root/mailops/deploy/docker/logs/*.log 2>/dev/null

# 5. Check Go backend control plane logs
docker logs --tail 100 mailops-backend

# 6. Check Nginx gateway access & error logs
docker logs --tail 50 mailops-gateway
```

---

## 2. Diagnosing Delivery Issues (The 3 Failure Types)

KumoMTA outputs structured JSON logs to `/var/log/kumomta`. Every delivery attempt is classified into one of three categories:

### Case A: `TransientFailure` (4xx Soft Bounce / Network Retry)
* **Log Entry**:
  ```json
  {
    "type": "TransientFailure",
    "recipient": "user@gmail.com",
    "queue": "default@gmail.com",
    "response": {
      "code": 400,
      "content": "connect to 142.250.115.27:25 ... timeout after 60s"
    }
  }
  ```
* **Meaning**: The message could not be delivered on this attempt, but KumoMTA **did not drop it**. It scheduled the message in RocksDB to retry automatically.
* **Root Causes**:
  1. **Port 25 Outbound Firewalled**: If all destination IPs time out after 60s, your hosting provider (DartNode) has not unlocked outbound Port 25.
  2. **ISP Rate Limiting**: If Google returns `421 4.7.28 Speed of sending exceeded`, KumoMTA's TSA daemon will automatically slow down sending to that domain.

### Case B: `Bounce` (5xx Permanent Failure / Hard Bounce)
* **Log Entry**:
  ```json
  {
    "type": "Bounce",
    "recipient": "invalid-address@example.com",
    "response": {
      "code": 550,
      "content": "5.1.1 The email account that you tried to reach does not exist"
    }
  }
  ```
* **Action**: MailOps immediately adds this recipient to the **Suppression List** to prevent future dispatches that would harm your IP sender reputation.

### Case C: `AdminBounce` (Administrative Purge)
* Triggered when an administrator purges a stuck queue from the MailOps UI or via API (`POST /api/v1/kumo/admin/bounce`).

---

## 3. Emergency Queue Purge Procedure

If a bad campaign was accidentally dispatched or test messages are stuck in retry queues:

```bash
# Purge a specific domain queue for 10 minutes:
curl -s -X POST "http://localhost:8000/api/admin/bounce/v1" \
  -H "Content-Type: application/json" \
  -d '{"domain": "target-domain.com", "reason": "Administrative emergency purge", "duration": "10m"}'

# Delete the bounce rule once queue is clear:
# 1. List active bounce rules:
curl -s "http://localhost:8000/api/admin/bounce/v1"

# 2. Delete rule by ID:
curl -s -X DELETE "http://localhost:8000/api/admin/bounce/v1" \
  -H "Content-Type: application/json" \
  -d '{"id": "RULE_UUID_HERE"}'
```

---

## 4. Resetting & Wiping Database Messages Clean

To wipe all previous messages and inbound history without affecting domain configuration or DKIM keys:

```bash
# Clear all outbound history
curl -s -k -X DELETE "https://hawkmta.us.ci/api/v1/messages?id=all"

# Clear all inbound reception history
curl -s -k -X DELETE "https://hawkmta.us.ci/api/v1/inbound/messages?id=all"
```

---

## 5. SSL Certificate Renewal

Let's Encrypt certificates expire every 90 days. Certbot auto-renews them:

```bash
# Test dry-run renewal
certbot renew --dry-run

# Reload Nginx gateway to pick up renewed certificate
docker restart mailops-gateway
```
