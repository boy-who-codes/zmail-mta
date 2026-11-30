// Vercel Serverless Function: POST /api/waitlist
// Dispatches pre-launch waitlist enquiries to rahul@zekea.me via Resend REST API.

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "Server email configuration missing (RESEND_API_KEY).",
    });
  }

  let body = req.body;
  if (!body && req.on) {
    body = await new Promise((resolve) => {
      let raw = "";
      req.on("data", (chunk) => { raw += chunk; });
      req.on("end", () => resolve(raw));
      req.on("error", () => resolve(""));
    });
  }
  if (typeof body === "string" && body.trim() !== "") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }
  }

  const name = String(body?.name || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const volume = String(body?.volume || "1m-5m").trim();
  const includeMaintenance = Boolean(body?.includeMaintenance);

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Valid name and work email are required." });
  }

  const toRaw = process.env.WAITLIST_TO_EMAIL || "rahul@zekea.me,rahulsinhaoff@gmail.com";
  const toEmails = toRaw.split(",").map((e) => e.trim()).filter(Boolean);
  const fromEmail = process.env.RESEND_FROM_EMAIL || "HawkMTA Waitlist <waitlist@zekea.me>";
  const maintLabel = includeMaintenance ? "Yes (+$500/mo Managed Maintenance)" : "No (License Only)";
  const timestamp = new Date().toISOString();
  const sourceOrigin = (req.headers && (req.headers.origin || req.headers.referer)) || "Direct / Vercel";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #010102; color: #f7f8f8; padding: 32px; border-radius: 12px; border: 1px solid #23252a; max-width: 560px;">
      <div style="font-size: 12px; letter-spacing: 0.4px; text-transform: uppercase; color: #8a8f98; margin-bottom: 8px;">HawkMTA Pre-Launch Enquiry</div>
      <h2 style="margin: 0 0 20px; font-size: 20px; font-weight: 600; color: #f7f8f8;">New Waitlist Reservation</h2>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98; width: 160px;">Name</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #f7f8f8; font-weight: 500;">${escapeHtml(name)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98;">Work Email</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #828fff;">${escapeHtml(email)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98;">Target Volume</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #f7f8f8;">${escapeHtml(volume)} emails / month</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98;">License Tier</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #f7f8f8;">$4,999 Enterprise Perpetual (BYO-VPS)</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98;">Maintenance</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #27a644;">${escapeHtml(maintLabel)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98;">Source</td>
          <td style="padding: 10px 0; border-bottom: 1px solid #23252a; color: #8a8f98; font-size: 12px;">${escapeHtml(sourceOrigin)}</td>
        </tr>
        <tr>
          <td style="padding: 10px 0; color: #8a8f98;">Submitted At</td>
          <td style="padding: 10px 0; color: #8a8f98; font-family: monospace; font-size: 12px;">${timestamp}</td>
        </tr>
      </table>
    </div>
  `;

  const text = [
    "New HawkMTA Pre-Launch Waitlist Enquiry",
    "----------------------------------------",
    `Name: ${name}`,
    `Work Email: ${email}`,
    `Target Volume: ${volume} emails/month`,
    "License: $4,999 Enterprise Perpetual (BYO-VPS)",
    `Optional Maintenance: ${maintLabel}`,
    `Submitted At: ${timestamp}`,
  ].join("\n");

  try {
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: toEmails,
        reply_to: email,
        subject: `[HawkMTA Waitlist] ${name} (${volume})${includeMaintenance ? " + $500/mo Maint" : ""}`,
        html,
        text,
      }),
    });

    const data = await resendRes.json().catch(() => ({}));
    if (!resendRes.ok) {
      return res.status(resendRes.status || 502).json({
        error: data.message || "Resend API rejected the email request.",
      });
    }

    return res.status(200).json({ success: true, id: data.id });
  } catch (err) {
    return res.status(500).json({
      error: "Failed to reach Resend API.",
    });
  }
}
