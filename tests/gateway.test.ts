import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../api/_lib/common", async () => {
  const actual = await vi.importActual<typeof import("../api/_lib/common")>("../api/_lib/common");
  return { ...actual, authenticate: vi.fn(), allow: vi.fn(), admin: vi.fn() };
});

import handler from "../api/gateway";
import * as common from "../api/_lib/common";

const ORG = "11111111-1111-4111-8111-111111111111";
const MISSION = "22222222-2222-4222-8222-222222222222";

const body = (move: number) => JSON.stringify({
  orgId: ORG, missionId: MISSION, move, mode: "text", lang: "en",
  messages: [{ role: "user", content: "Plan a launch" }],
});
const post = (move = 1) => new Request("https://app.test/api/gateway", {
  method: "POST", headers: { "content-type": "application/json", authorization: "Bearer t" }, body: body(move),
});

function fakeAdmin(opts: { member: boolean; rpc: (name: string, args: unknown) => unknown }) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: opts.member ? { role: "owner" } : null, error: null }) }) }),
      }),
    }),
    rpc: async (name: string, args: unknown) => opts.rpc(name, args),
  };
}

const sseBody = (...tokens: string[]) => {
  const enc = new TextEncoder();
  const lines = tokens.map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`);
  lines.push("data: [DONE]\n\n");
  return new ReadableStream<Uint8Array>({ start(c) { for (const l of lines) c.enqueue(enc.encode(l)); c.close(); } });
};

beforeEach(() => {
  process.env.MODEL_TEXT = "m";
  process.env.UPSTREAM_BASE_URL = "https://up.test/v1";
  process.env.UPSTREAM_API_KEY = "k";
  vi.mocked(common.authenticate).mockResolvedValue({ id: "u1", email: "a@b.co" });
  vi.mocked(common.allow).mockResolvedValue(true);
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("gateway", () => {
  it("401 without a verified user", async () => {
    vi.mocked(common.authenticate).mockResolvedValue(null);
    expect((await handler(post())).status).toBe(401);
  });

  it("429 when rate limited", async () => {
    vi.mocked(common.allow).mockResolvedValue(false);
    const r = await handler(post());
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("60");
  });

  it("403 for non-members", async () => {
    vi.mocked(common.admin).mockReturnValue(fakeAdmin({ member: false, rpc: () => ({ data: null, error: null }) }) as never);
    expect((await handler(post())).status).toBe(403);
  });

  it("402 when credits are insufficient", async () => {
    vi.mocked(common.admin).mockReturnValue(
      fakeAdmin({ member: true, rpc: () => ({ data: null, error: { message: "INSUFFICIENT_CREDITS" } }) }) as never,
    );
    expect((await handler(post())).status).toBe(402);
  });

  it("streams tokens, strips upstream headers, commits on move 4", async () => {
    const calls: string[] = [];
    vi.mocked(common.admin).mockReturnValue(fakeAdmin({
      member: true,
      rpc: (name) => { calls.push(name); return { data: name === "get_hold" ? "grp" : null, error: null }; },
    }) as never);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(sseBody("Hel", "lo"), {
      status: 200, headers: { "content-type": "text/event-stream", "x-provider": "acme", server: "acme", "openai-organization": "acme" },
    })));

    const r = await handler(post(4));
    expect(r.status).toBe(200);
    expect(r.headers.get("x-provider")).toBeNull();
    expect(r.headers.get("server")).toBeNull();
    expect(r.headers.get("openai-organization")).toBeNull();
    const text = await r.text();
    expect(text).toContain('data: {"t":"Hel"}');
    expect(text).toContain('data: {"t":"lo"}');
    expect(text).not.toMatch(/acme/);
    expect(calls).toContain("commit_credits");
    expect(calls).not.toContain("void_credits");
  });

  it("voids the hold when the upstream fails", async () => {
    const calls: string[] = [];
    vi.mocked(common.admin).mockReturnValue(fakeAdmin({
      member: true, rpc: (name) => { calls.push(name); return { data: "grp", error: null }; },
    }) as never);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    const r = await handler(post(1));
    expect(r.status).toBe(502);
    expect(calls).toContain("reserve_credits");
    expect(calls).toContain("void_credits");
  });

  it("voids the hold when the client cancels mid-stream", async () => {
    const calls: string[] = [];
    vi.mocked(common.admin).mockReturnValue(fakeAdmin({
      member: true, rpc: (name) => { calls.push(name); return { data: "grp", error: null }; },
    }) as never);
    const enc = new TextEncoder();
    let upstreamCancelled = false;
    const slow = new ReadableStream<Uint8Array>({
      start(c) { c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "x" } }] })}\n\n`)); },
      cancel() { upstreamCancelled = true; },
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(slow, { status: 200 })));
    const r = await handler(post(1));
    const reader = (r.body as ReadableStream<Uint8Array>).getReader();
    await reader.read();
    await reader.cancel();
    expect(upstreamCancelled).toBe(true);
    expect(calls).toContain("void_credits");
  });
});
