# HawkMTA Enterprise Command Center (Redesigned HTML Prototype)

This directory contains a complete, interactive HTML/CSS/JS prototype of the redesigned **HawkMTA Enterprise Command Center**. 

It is completely decoupled from the production app (`web/` and `backend/`) and does not alter any existing application code.

## Files
- **`index.html`**: The full-width, single-page application prototype. Double-click to open in any web browser (`file:///...`), or serve locally.
- **`preview.png`**: High-resolution 1920x1080 rendered screenshot.

## Interactive Features Included in `index.html`
1. **Persistent Left Sidebar Navigation**:
   - **Command Center**: 4 hero KPI metric cards, live ESMTP handshake area chart, connected domains overview, and live circuit breaker stream.
   - **Domains & Cloudflare**: 1-Click Cloudflare Domain Connect trigger (`dash.cloudflare.com/...`), BIND zone export (`.txt`), and DNS record table (SPF, DKIM, DMARC, MX, A).
   - **Live ESMTP Queues**: Ready queue, scheduled queue, suspended domains, and raw `shaping.toml` rate-limits.
   - **Mailboxes (Dovecot)**: Sovereign inbox list, IMAP credentials reveal, and direct 1-click **Launch Webmail (Roundcube)** trigger.
   - **Campaign Sequences**: Lead enrollment, reply rate tracking, and automated RFC 8058 1-click unsubscribe enforcement.
2. **Top Status Bar**:
   - Live fluctuating throughput counter (`2,840 msgs/s`).
   - Deliverability Doctor status pill (`All Systems Ready`). Click to open the **Outbound Deliverability Doctor** modal.
3. **Quick Jump Palette**:
   - Press `⌘K` or click the search box to trigger quick navigation.

## How to View
Double-click `index.html` in your file manager, or open directly in your browser:
```bash
google-chrome /home/rahul/Desktop/hawkMTA/newui-html/index.html
```
Or serve locally via Python:
```bash
cd /home/rahul/Desktop/hawkMTA/newui-html && python3 -m http.server 4000
```
