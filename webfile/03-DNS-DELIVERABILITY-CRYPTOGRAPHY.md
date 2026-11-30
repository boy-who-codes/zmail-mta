# 03. DNS, Cryptography & Deliverability Mastery

## Overview
Achieving consistent inbox placement at Google Workspace, Microsoft 365, and Yahoo Mail requires mathematical cryptographic alignment across four distinct layers: **FCrDNS (Reverse DNS)**, **SPF**, **DKIM (RFC 6376)**, and **DMARC (RFC 7489)**.

---

## 1. Forward-Confirmed Reverse DNS (FCrDNS)

FCrDNS is the mandatory foundation of email deliverability. When your server connects to Google's MX server on Port 25:
1. Google takes the connecting IP (`108.165.121.61`) and performs a reverse DNS PTR query.
2. The PTR lookup must resolve to a valid hostname (e.g. `hawkmta.us.ci`).
3. Google then immediately does a forward `A` record query for `hawkmta.us.ci`.
4. If the forward `A` record matches the original connecting IP (`108.165.121.61`), FCrDNS is **VALID**. If it does not match or times out, Google will reject or spam-box the email.

### Verification Command:
```bash
# Check PTR:
dig +short -x 108.165.121.61 @1.1.1.1
# Expected output: hawkmta.us.ci.

# Check Forward A:
dig +short A hawkmta.us.ci @1.1.1.1
# Expected output: 108.165.121.61
```

> [!IMPORTANT]
> If your domain is proxied through Cloudflare (Orange Cloud ☁️), Cloudflare returns its own reverse proxy IPs (`104.21.x.x`), which breaks FCrDNS! The mail hostname A record (`hawkmta.us.ci` or `mail.hawkmta.us.ci`) must always be **DNS Only (Grey Cloud ⚪)** in Cloudflare.

---

## 2. Cryptographic DKIM 2048-bit RSA Signing (RFC 6376)

DKIM uses asymmetric cryptography to verify that an email was genuinely sent by the domain owner and was not altered in transit.

### How It Works in MailOps:
1. **Key Generation**: The Go backend (`backend/internal/dkim/dkim.go`) generates a 2048-bit RSA private/public keypair using Go's cryptographically secure pseudo-random number generator (`crypto/rand`).
2. **Private Key Storage**: The private key is saved in `/app/data/mailops-state.json`.
3. **KumoMTA Signing**: When an outbound email is dispatched, KumoMTA's `smtp_server_message_received` Lua hook fetches the private key from `http://mailops-backend:8080/api/v1/dkim/key?domain=<domain>` and applies a `kumo.dkim.rsa_sha256_signer` signature over headers:
   `From, To, Subject, Date, Message-ID, MIME-Version, Content-Type`
4. **Public Key Verification**: The destination mail server fetches the public key from DNS at `<selector>._domainkey.<domain>`.

### Standard DNS Record Format:
* **Record Type**: `TXT`
* **Host / Name**: `k202611._domainkey` (or `k202611._domainkey.hawkmta.us.ci`)
* **Value**:
```text
v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyrbASkkwJRvA3TNX9rUcS0JJD5wGp0rC/or0rOhbHtJQQBEBGeGhNIVqmAbnxY+ZbQ4iFOI8DuF/9vMUU/MA3SLT+/9wPNEra8xbT2gFMRAKjzTkP9M3Rb5tPG1r0D7rRDIyc5zgHqzcXdB4DBag1S8MYAUW2rBUXb0xVk1FARbxdGfDHTgIO9UH+dISkCyfwvPgq3wE1Zh0B4j+5Ph2SMsOsF5un3TCqjj2uzTmxM96Hb4O5Bi+0e5F1BUSzxOhCXrqskz55FZh30sILFvTc8gvKbcXJDk/vIDtbKtB2yGp8cNr1OVWahMutJL6D8V5i6iVsbUCUPzXXsB7hcRcRQIDAQAB
```

---

## 3. Sender Policy Framework (SPF - RFC 7208)

SPF designates which IP addresses are authorized to send email on behalf of your domain.

### Recommended Production SPF Record:
* **Record Type**: `TXT`
* **Host / Name**: `@` (apex domain: `hawkmta.us.ci`)
* **Value**:
```text
v=spf1 ip4:108.165.121.61 ~all
```

* `ip4:108.165.121.61`: Explicitly authorizes your VPS egress IP.
* `~all`: Soft-fail qualifier (recommended by Google & Yahoo to allow DMARC evaluation).

---

## 4. DMARC Policy Lifecycle (RFC 7489)

DMARC tells receiving mail servers what to do if SPF or DKIM fails alignment.

### Recommended 3-Stage Rollout:

#### Phase 1: Monitoring / Preflight (Current Setup)
```text
v=DMARC1; p=none; pct=100; rua=mailto:dmarc-reports@hawkmta.us.ci
```
* `p=none`: Ensures that if DNS propagation takes time or a key is being updated, destination servers **do not drop or reject your emails**.

#### Phase 2: Quarantine (After 14 Days of Clean Delivery)
```text
v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@hawkmta.us.ci
```
* Suspicious or unaligned emails go to the spam folder instead of outright rejection.

#### Phase 3: Full Strict Enforcement (Production Fortress)
```text
v=DMARC1; p=reject; pct=100; rua=mailto:dmarc-reports@hawkmta.us.ci
```
* Outright rejects spoofed messages. Only use this when DKIM in DNS is 100% stable and verified!

---

## 5. Mail-Tester 10/10 Score Verification Walkthrough

To demonstrate 10/10 deliverability to your clients:

1. Open [mail-tester.com](https://www.mail-tester.com/) in a browser tab.
2. Copy the generated test email address (e.g. `test-xxxx@mail-tester.com`).
3. Send a test email from MailOps Web Desktop or via curl:
```bash
curl -s -k -X POST "https://hawkmta.us.ci/api/v1/inject" \
  -H "Content-Type: application/json" \
  -d '{
    "from": "admin@hawkmta.us.ci",
    "to": "test-xxxx@mail-tester.com",
    "subject": "MailOps Production Deliverability Verification",
    "html": "<html><body><h2>MailOps Verified Email</h2><p>This message was dispatched with 2048-bit RSA DKIM signing and FCrDNS alignment.</p></body></html>",
    "text": "MailOps Verified Email\n\nThis message was dispatched with 2048-bit RSA DKIM signing and FCrDNS alignment."
  }'
```
4. Click **"Then check your score"** on mail-tester.com.
5. The result should show **10/10**:
   * SPF valid ✅
   * DKIM valid ✅
   * DMARC valid ✅
   * Reverse DNS valid ✅
   * No SpamAssassin penalties ✅
