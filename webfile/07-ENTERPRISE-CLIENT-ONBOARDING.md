# 07. Universal Client Onboarding & Compliance Playbook

## Overview
This playbook defines the standardized commercial and technical Operating Procedure for onboarding any corporate client onto the MailOps platform, ensuring high deliverability, domain isolation, and legal anti-spam protection.

---

## 1. Client Onboarding Checklist

| Step | Phase | Action Item | Responsible |
| :---: | :--- | :--- | :---: |
| **1** | Legal & Risk | Execute the **Anti-Spam & Acceptable Use Declaration (AUP)** | Client Authorized Signatory |
| **2** | Infrastructure | Provision Dedicated VPS / Egress IP and configure FCrDNS | Operations Lead |
| **3** | DNS Delegation | Add client sending domain in MailOps Domains App | Operations Lead |
| **4** | Cryptography | Hand over generated 2048-bit DKIM, SPF, and DMARC TXT records | Operations Lead |
| **5** | Verification | Verify DNS alignment in MailOps Web Desktop | Operations Lead |
| **6** | Subaccount | Generate Client Tenant Account & API Keys with daily rate limits | Operations Lead |
| **7** | Live Canary | Dispatch live test email to client inbox & mail-tester.com (10/10) | Operations Lead |
| **8** | Handover | Provide client dashboard access and API documentation | Operations Lead |

---

## 2. Technical Step-by-Step Execution

### Step 1: Connect Client Domain in MailOps
1. Open MailOps Web Desktop.
2. Launch the **Domains & Records App**.
3. Click **"+ Connect Domain"**.
4. Enter the client's sending domain (e.g. `<client-domain.com>` or `<send.client-domain.com>`).
5. MailOps automatically generates a genuine 2048-bit RSA keypair and outputs the DNS records.

### Step 2: Hand Over DNS Records to Client IT Team
Provide the client with these exact records to add to their DNS manager (Cloudflare, AWS Route53, GoDaddy):

#### 1. DKIM Record (Critical for Signatures)
* **Type**: `TXT`
* **Name**: `<selector>._domainkey` (default: `k202611._domainkey`)
* **TTL**: `Auto` / `300`
* **Value**:
  ```text
  v=DKIM1; k=rsa; p=<PUBLIC_KEY_COPIED_FROM_MAILOPS>
  ```

#### 2. SPF Record
* **Type**: `TXT`
* **Name**: `@` (or sending subdomain)
* **Value**:
  ```text
  v=spf1 ip4:<YOUR_SERVER_IP> ~all
  ```
  *(If client also uses Google Workspace, merge SPF: `v=spf1 ip4:<YOUR_SERVER_IP> include:_spf.google.com ~all`)*

#### 3. DMARC Policy
* **Type**: `TXT`
* **Name**: `_dmarc`
* **Value**:
  ```text
  v=DMARC1; p=none; pct=100; rua=mailto:dmarc-reports@<client-domain.com>
  ```

---

## 3. Subaccount & API Key Provisioning

To keep client sending isolated from other tenants:
1. Open the **Subaccounts App**.
2. Click **"+ Create Subaccount"**.
3. Name: `<Client Company Name> Sending Account`.
4. Allowed Domains: `<client-domain.com>`.
5. Daily Quota: Set according to contracted volume (e.g. `50,000` messages/day).
6. Generate an **API Key** with permission `mail:send`.
7. Share the API key with the client's engineering team along with the REST code snippets from the **SMTP & API Connect App**.

---

## 4. Universal Anti-Spam Compliance Declaration (AUP)

Execute this agreement on the client's corporate letterhead prior to provisioning:

```text
================================================================================
ACCEPTABLE USE POLICY (AUP) & ANTI-SPAM COMPLIANCE UNDERTAKING
================================================================================

Date: ________________________
To: Technology & Infrastructure Operations
From: <CLIENT_COMPANY_NAME> (<CLIENT_DOMAIN>)
Authorized Signatory: ________________________
Designation: ________________________

1. COMPLIANCE & CONSENT UNDERTAKING
The Customer (<CLIENT_COMPANY_NAME>) hereby declares and confirms that:
a) All email communications dispatched through the deployed MailOps infrastructure 
   will strictly comply with global anti-spam regulations, including the US CAN-SPAM Act, 
   EU GDPR, CASL, and applicable corporate data governance laws.
b) All recipient lists utilized by our organization consist exclusively of:
   - Explicitly opted-in business contacts, subscribers, or 
   - Legitimate B2B prospects reached via verified corporate domains with 
     proper professional identification and a valid physical business address.

2. PROHIBITED USES
The infrastructure will NOT be used for:
- Phishing, malware distribution, financial fraud, or credential harvesting.
- Purchasing, scraping, or sending to unverified, third-party spam lists.
- Forging email headers, misleading Subject lines, or obscuring the true sender.

3. OPT-OUT & UNSUBSCRIBE MECHANISMS
Every outbound commercial email sent by our organization will include a clear, 
conspicuous, and functional one-click unsubscribe mechanism. Any opt-out or 
suppression request will be honored immediately and permanently.

4. INDEMNIFICATION & LIABILITY
The Customer accepts full operational, civil, and legal responsibility for the content, 
audiences, and dispatch operations conducted under their sending domain (<CLIENT_DOMAIN>). 
The Customer agrees to indemnify, hold harmless, and defend the technology provider 
and upstream hosting networks from any third-party claims, ISP fines, or regulatory 
penalties arising from any breach of this undertaking.

--------------------------------------------------------------------------------
Authorized Signature: _____________________________________________

Full Name:            _____________________________________________

Company Stamp / Seal: _____________________________________________

Date:                 _____________________________________________
================================================================================
```
