const encoder = new TextEncoder();

export function frame(event: string | null, data: unknown): Uint8Array {
  return encoder.encode(`${event ? `event: ${event}\n` : ""}data: ${JSON.stringify(data)}\n\n`);
}

export interface UpstreamLine { done: boolean; token: string | null }

/** Parses one line of an OpenAI-compatible SSE stream into a token (or the end marker). */
export function parseUpstreamLine(line: string): UpstreamLine {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return { done: false, token: null };
  const payload = trimmed.slice(5).trim();
  if (payload === "[DONE]") return { done: true, token: null };
  try {
    const j = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: unknown } }> };
    const t = j.choices?.[0]?.delta?.content;
    return { done: false, token: typeof t === "string" && t.length > 0 ? t : null };
  } catch {
    return { done: false, token: null };
  }
}

/** The ONLY headers the client ever sees. Nothing from the upstream response is forwarded. */
export const sseHeaders = (): Record<string, string> => ({
  "content-type": "text/event-stream; charset=utf-8",
  "cache-control": "no-store, no-transform",
  "x-accel-buffering": "no",
  "x-powered-by": "Aether Desk",
});
