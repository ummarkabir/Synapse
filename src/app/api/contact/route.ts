import { NextResponse } from "next/server";

import { getContactPage } from "@/lib/content";
import { deliverEnquiry, deliveryConfigured, makeReference } from "@/lib/contact/deliver";
import { clientIp, rateLimit } from "@/lib/contact/rate-limit";
import { buildEnquirySchema, fieldErrors } from "@/lib/contact/schema";
import { issueFormToken, verifyFormToken } from "@/lib/contact/token";
import { verifyTurnstile } from "@/lib/contact/turnstile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;

type ErrorCode =
  | "invalid_request"
  | "validation"
  | "rate_limited"
  | "spam_check"
  | "verification"
  | "not_configured"
  | "delivery_failed";

function json(status: number, body: Record<string, unknown>, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function fail(status: number, error: ErrorCode, extra?: Record<string, unknown>, headers?: Record<string, string>) {
  return json(status, { ok: false, error, ...extra }, headers);
}

/** Issues a fresh form timing token. */
export function GET() {
  return json(200, { token: issueFormToken(), deliveryConfigured: deliveryConfigured() });
}

/** Receives an enquiry, validates it, checks for abuse and delivers it. */
export async function POST(request: Request) {
  // Same-origin only: reject cross-site form posts.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return fail(403, "invalid_request");

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return fail(413, "invalid_request");

  const ip = clientIp(request.headers);
  const limited = rateLimit(ip);
  if (!limited.ok) return fail(429, "rate_limited", { retryAfter: limited.retryAfter }, { "Retry-After": String(limited.retryAfter) });

  let raw: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, "invalid_request");
    raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not an object");
  } catch {
    return fail(400, "invalid_request");
  }

  // Honeypot: a field people never see. Anything in it means automation.
  if (typeof raw.website === "string" && raw.website.trim() !== "") return fail(422, "spam_check");

  const token = verifyFormToken(raw.token);
  // The reason is logged, not returned, so automated senders learn nothing from the response.
  if (!token.ok) {
    console.warn(`[contact] Rejected submission: form token ${token.reason}.`);
    return fail(422, "spam_check");
  }

  if (!(await verifyTurnstile(raw.turnstileToken, ip))) return fail(422, "verification");

  const content = getContactPage();
  const schema = buildEnquirySchema({
    enquiryTypes: content.enquiryTypes.map((o) => o.value),
    projectTypes: content.projectTypes.map((o) => o.value),
    budgets: content.budgets.map((o) => o.value),
  });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return fail(400, "validation", { fields: fieldErrors(parsed.error) });

  const enquiry = parsed.data;
  const label = (list: { value: string; label: string }[], value: string) => list.find((o) => o.value === value)?.label ?? value;
  const reference = makeReference();

  const result = await deliverEnquiry(
    enquiry,
    {
      enquiry: label(content.enquiryTypes, enquiry.enquiry),
      projectType: label(content.projectTypes, enquiry.projectType),
      budget: enquiry.budget ? label(content.budgets, enquiry.budget) : "",
    },
    reference,
  );

  if (!result.ok) {
    if (result.reason === "not_configured") {
      console.error("[contact] Enquiry received but no delivery provider is configured. See README › Contact form.");
      return fail(503, "not_configured");
    }
    console.error(`[contact] Delivery failed for ${reference}:`, result.errors.join("; "));
    return fail(502, "delivery_failed");
  }

  return json(200, { ok: true, reference });
}
