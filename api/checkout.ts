import { admin, allow, authenticate, env, json } from "./_lib/common";
import { UUID_RE } from "./_lib/validate";
import { PLANS, type Currency } from "../src/lib/plans";

export const config = { runtime: "edge" };

const PHONE_RE = /^(\+?88)?01[3-9]\d{8}$/;

interface CheckoutBody { orgId: string; plan: "pro" | "business"; currency: Currency; name?: string; phone?: string }

function parse(raw: unknown): CheckoutBody | null {
  if (typeof raw !== "object" || raw === null) return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.orgId !== "string" || !UUID_RE.test(b.orgId)) return null;
  if (b.plan !== "pro" && b.plan !== "business") return null;
  if (b.currency !== "USD" && b.currency !== "BDT") return null;
  return {
    orgId: b.orgId, plan: b.plan, currency: b.currency,
    name: typeof b.name === "string" ? b.name.slice(0, 80) : undefined,
    phone: typeof b.phone === "string" ? b.phone.trim() : undefined,
  };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await authenticate(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!(await allow(`co:${user.id}`, 10, 60))) return json({ error: "rate_limited" }, 429, { "retry-after": "60" });

  const raw: unknown = await req.json().catch(() => null);
  const b = parse(raw);
  if (!b) return json({ error: "bad_request" }, 400);

  const { data: m } = await admin().from("organization_members").select("role")
    .eq("org_id", b.orgId).eq("user_id", user.id).maybeSingle();
  if (!m || m.role === "member") return json({ error: "forbidden" }, 403);

  const plan = PLANS.find((p) => p.id === b.plan);
  if (!plan) return json({ error: "bad_request" }, 400);
  const app = env("APP_URL");

  if (b.currency === "USD") {
    const form = new URLSearchParams({
      mode: "subscription",
      success_url: `${app}/?billing=success`,
      cancel_url: `${app}/?billing=cancelled`,
      client_reference_id: b.orgId,
      customer_email: user.email,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(plan.price.USD * 100),
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": `Aether Desk ${plan.name}`,
      "metadata[org_id]": b.orgId,
      "metadata[plan]": plan.id,
      "subscription_data[metadata][org_id]": b.orgId,
      "subscription_data[metadata][plan]": plan.id,
    });
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`, "content-type": "application/x-www-form-urlencoded" },
      body: form,
    });
    const j = (await r.json().catch(() => ({}))) as { url?: string };
    if (!r.ok || !j.url) return json({ error: "checkout_failed" }, 502);
    return json({ url: j.url });
  }

  if (!b.phone || !PHONE_RE.test(b.phone)) return json({ error: "invalid_phone" }, 400);
  const base = env("SSLCOMMERZ_SANDBOX") === "true" ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
  const tranId = `AD${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.slice(0, 30);
  const form = new URLSearchParams({
    store_id: env("SSLCOMMERZ_STORE_ID"),
    store_passwd: env("SSLCOMMERZ_STORE_PASSWD"),
    total_amount: String(plan.price.BDT),
    currency: "BDT",
    tran_id: tranId,
    success_url: `${app}/api/webhooks/billing?return=success`,
    fail_url: `${app}/api/webhooks/billing?return=failed`,
    cancel_url: `${app}/api/webhooks/billing?return=cancelled`,
    ipn_url: `${app}/api/webhooks/billing`,
    shipping_method: "NO",
    product_name: `Aether Desk ${plan.name} (30 days)`,
    product_category: "software",
    product_profile: "non-physical-goods",
    cus_name: b.name && b.name.length > 0 ? b.name : user.email,
    cus_email: user.email,
    cus_add1: "Bangladesh",
    cus_city: "Dhaka",
    cus_country: "Bangladesh",
    cus_phone: b.phone,
    value_a: b.orgId,
    value_b: plan.id,
  });
  const r = await fetch(`${base}/gwprocess/v4/api.php`, { method: "POST", body: form });
  const j = (await r.json().catch(() => ({}))) as { status?: string; GatewayPageURL?: string };
  if (!r.ok || j.status !== "SUCCESS" || !j.GatewayPageURL) return json({ error: "checkout_failed" }, 502);
  return json({ url: j.GatewayPageURL });
}
