import { supabase } from "./supabase";

export interface GatewayReq {
  orgId: string;
  missionId: string;
  move: 1 | 2 | 3 | 4;
  mode: "text" | "vision" | "voice";
  lang: "en" | "bn";
  messages: { role: "user"; content: string | unknown[] }[];
}

/** POST + SSE over fetch (EventSource cannot POST or send auth headers). */
export async function streamGateway(req: GatewayReq, onToken: (t: string) => void, signal?: AbortSignal): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/gateway", {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(req),
  });
  if (!res.ok || !res.body) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(j.error ?? "failed");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const frames = buf.split("\n\n");
    buf = frames.pop() ?? "";
    for (const f of frames) {
      if (f.startsWith("event: error")) throw new Error("stream_failed");
      const line = f.split("\n").find((l) => l.startsWith("data:"));
      if (!line) continue;
      const j = JSON.parse(line.slice(5)) as { t?: string };
      if (j.t) onToken(j.t);
    }
  }
}
