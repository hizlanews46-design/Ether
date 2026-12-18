import { admin, allow, authenticate, clientIp, env, json } from "./_lib/common";
import { SYSTEMS, localeRule } from "./_lib/prompts";
import { validateBody } from "./_lib/validate";
import { frame, parseUpstreamLine, sseHeaders } from "./_lib/sse";

export const config = { runtime: "edge" };

const MISSION_COST = 5;
const MAX_BODY_BYTES = 6 * 1024 * 1024;

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  // 1. Cheap pre-auth abuse guard (per IP)
  if (!(await allow(`gw:ip:${clientIp(req)}`, 120, 60))) {
    return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
  }
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);

  // 2. Zero-trust identity: verified against Supabase Auth on every request
  const user = await authenticate(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  if (!(await allow(`gw:u:${user.id}`, 40, 60))) {
    return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
  }

  // 3. Strict body validation
  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const b = validateBody(raw);
  if (!b) return json({ error: "bad_request" }, 400);

  let model: string;
  let upstreamBase: string;
  let upstreamKey: string;
  try {
    model = env({ text: "MODEL_TEXT", vision: "MODEL_VISION", voice: "MODEL_VOICE" }[b.mode]);
    upstreamBase = env("UPSTREAM_BASE_URL");
    upstreamKey = env("UPSTREAM_API_KEY");
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }

  // 4. Active organization membership
  const { data: member, error: memberErr } = await admin()
    .from("organization_members").select("role")
    .eq("org_id", b.orgId).eq("user_id", user.id).maybeSingle();
  if (memberErr) return json({ error: "service_unavailable" }, 503);
  if (!member) return json({ error: "forbidden" }, 403);

  // 5. Credit hold: reserve on move 1, reuse on moves 2-4
  const key = `mission:${b.missionId}`;
  let group: string;
  if (b.move === 1) {
    if (!(await allow(`gw:m:${user.id}`, 6, 60))) {
      return json({ error: "rate_limited" }, 429, { "retry-after": "60" });
    }
    const r = await admin().rpc("reserve_credits", { p_org: b.orgId, p_amount: MISSION_COST, p_key: key });
    if (r.error) {
      const insufficient = r.error.message.includes("INSUFFICIENT_CREDITS");
      return json({ error: insufficient ? "insufficient_credits" : "ledger_error" }, insufficient ? 402 : 500);
    }
    group = r.data as string;
  } else {
    const r = await admin().rpc("get_hold", { p_org: b.orgId, p_key: key });
    if (r.error || !r.data) return json({ error: "no_active_hold" }, 409);
    group = r.data as string;
  }

  let finished = false;
  const finish = async (ok: boolean): Promise<void> => {
    if (finished) return;
    finished = true;
    try {
      if (!ok) await admin().rpc("void_credits", { p_group: group, p_org: b.orgId });
      else if (b.move === 4) await admin().rpc("commit_credits", { p_group: group, p_org: b.orgId });
    } catch (e) {
      console.error("ledger_finish_failed", e instanceof Error ? e.message : "unknown");
    }
  };

  // 6. Upstream call (provider identity never leaves this function)
  const ac = new AbortController();
  req.signal.addEventListener("abort", () => ac.abort(), { once: true });
  let up: Response;
  try {
    up = await fetch(`${upstreamBase}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${upstreamKey}` },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.4,
        max_tokens: 4096,
        messages: [{ role: "system", content: `${SYSTEMS[b.move]} ${localeRule(b.lang)}` }, ...b.messages],
      }),
      signal: ac.signal,
    });
  } catch {
    await finish(false);
    return json({ error: "service_unavailable" }, 503);
  }
  if (!up.ok || !up.body) {
    await finish(false);
    return json({ error: "service_unavailable" }, 502);
  }

  // 7. Pull-based stream => natural backpressure; cancel => abort upstream + release hold
  const reader = up.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let gotToken = false;

  const stream = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) {
              if (gotToken) {
                await finish(true);
              } else {
                await finish(false);
                controller.enqueue(frame("error", { error: "empty_response" }));
              }
              controller.enqueue(frame("done", {}));
              controller.close();
              return;
            }
            buffer += decoder.decode(value, { stream: true });
            let emitted = false;
            let nl = buffer.indexOf("\n");
            while (nl >= 0) {
              const line = buffer.slice(0, nl);
              buffer = buffer.slice(nl + 1);
              const parsed = parseUpstreamLine(line);
              if (parsed.token) {
                gotToken = true;
                emitted = true;
                controller.enqueue(frame(null, { t: parsed.token }));
              }
              nl = buffer.indexOf("\n");
            }
            if (emitted) return; // yield to the consumer; next pull happens when it is ready
          }
        } catch {
          await finish(false);
          try {
            controller.enqueue(frame("error", { error: "stream_failed" }));
            controller.close();
          } catch { /* already closed */ }
          ac.abort();
        }
      },
      async cancel() {
        await finish(false);
        ac.abort();
        await reader.cancel().catch(() => undefined);
      },
    },
    new CountQueuingStrategy({ highWaterMark: 4 }),
  );

  // Whitelist-only headers: nothing from the upstream response is forwarded.
  return new Response(stream, { headers: sseHeaders() });
}
