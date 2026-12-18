import { admin, env, json } from "../_lib/common";
import { UUID_RE } from "../_lib/validate";
import { PLANS, type PlanId } from "../../src/lib/plans";

export const config = { runtime: "edge" };

const enc = new TextEncoder();

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const toHex = (buf: ArrayBuffer): string =>
  Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, "0")).join("");

/** Stripe: HMAC-SHA256 over `${timestamp}.${rawBody}` with the endpoint secret, 5-minute tolerance. */
async function verifyStripe(raw: string, header: string, secret: string): Promise<boolean> {
  let t = "";
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === "t") t = v;
    if (k === "v1") v1.push(v);
  }
  if (!t || v1.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = toHex(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${raw}`)));
  return v1.some((c) => timingSafeEqual(c, sig));
}

async function applyPlan(a: {
  orgId: string; plan: PlanId; currency: "USD" | "BDT"; provider: string; eventId: string; periodEnd: Date; extRef: string;
}): Promise<Response> {
  const plan = PLANS.find((p) => p.id === a.plan);
  if (!plan || plan.id === "free" || !UUID_RE.test(a.orgId)) return json({ ignored: true });
  const { error } = await admin().rpc("apply_subscription", {
    p_org: a.orgId, p_plan: plan.id, p_currency: a.currency, p_provider: a.provider, p_event_id: a.eventId,
    p_price_minor: plan.price[a.currency] * 100, p_credits: plan.credits,
    p_period_end: a.periodEnd.toISOString(), p_ext_ref: a.extRef,
  });
  return error ? json({ error: "apply_failed" }, 500) : json({ received: true });
}

interface StripeMeta { org_id?: string; plan?: string }
interface StripeObject {
  id?: string;
  currency?: string;
  amount_paid?: number;
  subscription?: string | null;
  metadata?: StripeMeta;
  subscription_details?: { metadata?: StripeMeta };
  parent?: { subscription_details?: { subscription?: string; metadata?: StripeMeta } };
  lines?: { data?: Array<{ metadata?: StripeMeta; period?: { end?: number } }> };
}
interface StripeEvent { id: string; type: string; data: { object: StripeObject } }

async function stripe(req: Request): Promise<Response> {
  const raw = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";
  if (!(await verifyStripe(raw, sig, env("STRIPE_WEBHOOK_SECRET")))) return json({ error: "bad_signature" }, 400);
  const ev = JSON.parse(raw) as StripeEvent;
  const o = ev.data.object;

  if (ev.type === "invoice.paid") {
    if (!o.amount_paid || o.amount_paid <= 0) return json({ ignored: true });
    const line = o.lines?.data?.[0];
    const meta: StripeMeta = o.subscription_details?.metadata ?? o.parent?.subscription_details?.metadata ?? line?.metadata ?? {};
    const end = line?.period?.end ? new Date(line.period.end * 1000) : new Date(Date.now() + 30 * 864e5);
    return applyPlan({
      orgId: meta.org_id ?? "", plan: (meta.plan ?? "free") as PlanId, currency: "USD",
      provider: "stripe", eventId: ev.id, periodEnd: end,
      extRef: o.subscription ?? o.parent?.subscription_details?.subscription ?? o.id ?? "",
    });
  }

  if (ev.type === "customer.subscription.deleted") {
    const orgId = o.metadata?.org_id ?? "";
    if (!UUID_RE.test(orgId)) return json({ ignored: true });
    const { error } = await admin().rpc("cancel_subscription", { p_org: orgId, p_provider: "stripe", p_event_id: ev.id });
    return error ? json({ error: "apply_failed" }, 500) : json({ received: true });
  }
  return json({ ignored: true });
}

/** SSLCommerz IPN: never trust the POST body; re-validate val_id with the validation API. bKash is a channel on the SSLCommerz page. */
async function sslcommerz(req: Request): Promise<Response> {
  const f = await req.formData();
  const valId = String(f.get("val_id") ?? "");
  const status = String(f.get("status") ?? "");
  if (!valId) return json({ error: "bad_request" }, 400);
  if (status !== "VALID" && status !== "VALIDATED") return json({ ignored: true });

  const base = env("SSLCOMMERZ_SANDBOX") === "true" ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
  const q = new URLSearchParams({
    val_id: valId, store_id: env("SSLCOMMERZ_STORE_ID"), store_passwd: env("SSLCOMMERZ_STORE_PASSWD"), v: "1", format: "json",
  });
  const vr = await fetch(`${base}/validator/api/validationserverAPI.php?${q.toString()}`);
  if (!vr.ok) return json({ error: "validation_unavailable" }, 502);
  const v = (await vr.json()) as Record<string, string | undefined>;

  if (v.status !== "VALID" && v.status !== "VALIDATED") return json({ ignored: true });
  const plan = PLANS.find((p) => p.id === v.value_b);
  if (!plan || plan.id === "free") return json({ ignored: true });
  const paid = Number(v.currency_amount ?? v.amount ?? "0");
  const cur = v.currency_type ?? v.currency;
  if (cur !== "BDT" || !(paid >= plan.price.BDT)) return json({ error: "amount_mismatch" }, 400);

  return applyPlan({
    orgId: v.value_a ?? "", plan: plan.id, currency: "BDT", provider: "sslcommerz",
    eventId: v.tran_id ?? valId, periodEnd: new Date(Date.now() + 30 * 864e5), extRef: v.bank_tran_id ?? valId,
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const ret = url.searchParams.get("return");
  if (ret) return Response.redirect(`${env("APP_URL")}/?billing=${encodeURIComponent(ret)}`, 303);
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    return req.headers.has("stripe-signature") ? await stripe(req) : await sslcommerz(req);
  } catch {
    return json({ error: "webhook_failed" }, 500);
  }
}
