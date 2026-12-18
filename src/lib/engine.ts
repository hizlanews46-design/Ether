import { streamGateway } from "./stream";

export const MOVES = [
  { n: 1, title: "Deconstruct & Strategize" },
  { n: 2, title: "Deep Research & Fact Verification" },
  { n: 3, title: "Stress-Test & Refine" },
  { n: 4, title: "Executive Deliverable" },
] as const;

export interface MissionOptions {
  orgId: string;
  goal: string;
  lang: "en" | "bn";
  images: string[];
  onMoveStart: (move: number) => void;
  onToken: (move: number, t: string) => void;
  signal?: AbortSignal;
}

/** Runs the 4 moves sequentially; each move receives the previous outputs as context. Returns all four outputs. */
export async function runMission(o: MissionOptions): Promise<string[]> {
  const missionId = crypto.randomUUID();
  const outs: string[] = [];
  const mode = o.images.length > 0 ? "vision" : "text";
  for (const m of MOVES) {
    o.onMoveStart(m.n);
    let acc = "";
    const context = outs.map((x, i) => `# Move ${i + 1} output\n${x}`).join("\n\n");
    const text = `GOAL: ${o.goal}${context ? `\n\n${context}` : ""}`;
    const content: string | unknown[] =
      m.n === 1 && o.images.length > 0
        ? [{ type: "text", text }, ...o.images.map((url) => ({ type: "image_url", image_url: { url } }))]
        : text;
    await streamGateway(
      { orgId: o.orgId, missionId, move: m.n, mode, lang: o.lang, messages: [{ role: "user", content }] },
      (t) => { acc += t; o.onToken(m.n, t); },
      o.signal,
    );
    outs.push(acc);
  }
  return outs;
}
