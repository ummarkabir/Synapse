import "server-only";

import { createHmac, randomInt } from "node:crypto";

import type { Enquiry } from "./schema";

/**
 * Enquiry delivery.
 *
 * Providers (configure one or both):
 *  - Resend transactional email: RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL
 *  - Webhook (CRM, automation platform, Slack relay…): CONTACT_WEBHOOK_URL, optional
 *    CONTACT_WEBHOOK_SECRET for an HMAC-SHA256 signature header.
 *
 * An enquiry counts as delivered only if at least one provider accepts it. With no
 * provider configured the API reports "not configured" — it never pretends to succeed.
 */

export type DeliveryLabels = {
  enquiry: string;
  projectType: string;
  budget: string;
};

export type DeliveryResult =
  | { ok: true; providers: string[] }
  | { ok: false; reason: "not_configured" | "failed"; errors: string[] };

function resendConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_TO_EMAIL && process.env.CONTACT_FROM_EMAIL);
}

function webhookConfigured() {
  return Boolean(process.env.CONTACT_WEBHOOK_URL);
}

export function deliveryConfigured() {
  return resendConfigured() || webhookConfigured();
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Strip characters that could break an email header. */
const headerSafe = (s: string) => s.replace(/[\r\n]+/g, " ").slice(0, 150);

function rows(e: Enquiry, labels: DeliveryLabels, reference: string): [string, string][] {
  return [
    ["Reference", reference],
    ["Name", e.name],
    ["Company", e.company],
    ["Email", e.email],
    ["Phone", e.phone || "—"],
    ["Nature of enquiry", labels.enquiry],
    ["Project type", labels.projectType],
    ["Indicative budget", labels.budget || "—"],
  ];
}

async function sendResend(e: Enquiry, labels: DeliveryLabels, reference: string) {
  const r = rows(e, labels, reference);
  const text = `${r.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nProject description:\n${e.message}\n`;
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#101110">
<h2 style="font-size:18px;margin:0 0 16px">New enquiry — ${escapeHtml(reference)}</h2>
<table cellpadding="6" style="border-collapse:collapse">${r
    .map(([k, v]) => `<tr><td style="color:#5e635f;vertical-align:top">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table>
<h3 style="font-size:14px;margin:20px 0 8px">Project description</h3>
<p style="white-space:pre-wrap;margin:0">${escapeHtml(e.message)}</p></div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL,
      to: process.env.CONTACT_TO_EMAIL!.split(",").map((s) => s.trim()),
      reply_to: e.email,
      subject: headerSafe(`New enquiry from ${e.name} (${e.company}) — ${reference}`),
      text,
      html,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
}

async function sendWebhook(e: Enquiry, labels: DeliveryLabels, reference: string) {
  const body = JSON.stringify({
    type: "enquiry",
    reference,
    submittedAt: new Date().toISOString(),
    enquiry: { ...e, labels },
  });
  const headers: Record<string, string> = { "Content-Type": "application/json", "User-Agent": "Synapse-Website/1.0" };
  if (process.env.CONTACT_WEBHOOK_SECRET) {
    headers["X-Synapse-Signature"] = `sha256=${createHmac("sha256", process.env.CONTACT_WEBHOOK_SECRET).update(body).digest("hex")}`;
  }
  const res = await fetch(process.env.CONTACT_WEBHOOK_URL!, { method: "POST", headers, body, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
}

export async function deliverEnquiry(e: Enquiry, labels: DeliveryLabels, reference: string): Promise<DeliveryResult> {
  const tasks: [string, () => Promise<void>][] = [];
  if (resendConfigured()) tasks.push(["resend", () => sendResend(e, labels, reference)]);
  if (webhookConfigured()) tasks.push(["webhook", () => sendWebhook(e, labels, reference)]);
  if (!tasks.length) return { ok: false, reason: "not_configured", errors: [] };

  const results = await Promise.allSettled(tasks.map(([, run]) => run()));
  const providers = tasks.filter((_, i) => results[i]!.status === "fulfilled").map(([name]) => name);
  const errors = results.flatMap((r, i) => (r.status === "rejected" ? [`${tasks[i]![0]}: ${String(r.reason)}`] : []));
  if (providers.length) return { ok: true, providers };
  return { ok: false, reason: "failed", errors };
}

export function makeReference(now = new Date()) {
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let rand = "";
  for (let i = 0; i < 5; i++) rand += alphabet[randomInt(alphabet.length)];
  return `SYN-${d}-${rand}`;
}
