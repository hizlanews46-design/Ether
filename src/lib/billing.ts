import { supabase } from "./supabase";
import type { Currency } from "./plans";

export async function startCheckout(a: {
  orgId: string; plan: "pro" | "business"; currency: Currency; name?: string; phone?: string;
}): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const r = await fetch("/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(a),
  });
  const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!r.ok || !j.url) throw new Error(j.error ?? "checkout_failed");
  return j.url;
}
