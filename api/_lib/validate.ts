export type Part =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface GatewayBody {
  orgId: string;
  missionId: string;
  move: 1 | 2 | 3 | 4;
  mode: "text" | "vision" | "voice";
  lang: "en" | "bn";
  messages: { role: "user"; content: string | Part[] }[];
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_TEXT_CHARS = 40000;
export const MAX_IMAGES = 4;

export function validateBody(raw: unknown): GatewayBody | null {
  if (typeof raw !== "object" || raw === null) return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.orgId !== "string" || !UUID_RE.test(b.orgId)) return null;
  if (typeof b.missionId !== "string" || !UUID_RE.test(b.missionId)) return null;
  if (b.move !== 1 && b.move !== 2 && b.move !== 3 && b.move !== 4) return null;
  if (b.mode !== "text" && b.mode !== "vision" && b.mode !== "voice") return null;
  if (b.lang !== "en" && b.lang !== "bn") return null;
  if (!Array.isArray(b.messages) || b.messages.length !== 1) return null;

  const first = b.messages[0] as { content?: unknown } | null;
  const content = first?.content;
  let chars = 0;
  let images = 0;
  if (typeof content === "string") {
    chars = content.length;
  } else if (Array.isArray(content)) {
    for (const p of content as Array<Record<string, unknown>>) {
      if (p && p.type === "text" && typeof p.text === "string") {
        chars += p.text.length;
      } else if (
        p && p.type === "image_url" && typeof p.image_url === "object" && p.image_url !== null &&
        typeof (p.image_url as { url?: unknown }).url === "string" &&
        ((p.image_url as { url: string }).url).startsWith("data:image/")
      ) {
        images += 1;
      } else {
        return null;
      }
    }
  } else {
    return null;
  }
  if (chars === 0 || chars > MAX_TEXT_CHARS || images > MAX_IMAGES) return null;

  return {
    orgId: b.orgId,
    missionId: b.missionId,
    move: b.move,
    mode: b.mode,
    lang: b.lang,
    messages: [{ role: "user", content: content as string | Part[] }],
  };
}
