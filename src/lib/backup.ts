import type { Snapshot, Tab, TabKind } from "@/store/useWorkspaceStore";

const KINDS: TabKind[] = ["command", "planner", "deliverables", "billing", "task"];

function isTab(v: unknown): v is Tab {
  if (typeof v !== "object" || v === null) return false;
  const t = v as Record<string, unknown>;
  const s = t.state as Record<string, unknown> | undefined;
  return (
    typeof t.id === "string" && typeof t.title === "string" && typeof t.pinned === "boolean" &&
    typeof t.kind === "string" && KINDS.includes(t.kind as TabKind) &&
    typeof s === "object" && s !== null &&
    typeof s.goal === "string" && Array.isArray(s.moves) && s.moves.every((m) => typeof m === "string") &&
    typeof s.active === "number" && Array.isArray(s.attachments) && s.attachments.every((a) => typeof a === "string")
  );
}

/** Strictly validates a backup file before it is allowed anywhere near the store. */
export function parseBackup(text: string): Snapshot | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (typeof raw !== "object" || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (o.version !== 1 || (o.lang !== "en" && o.lang !== "bn")) return null;
  if (typeof o.activeId !== "string" || typeof o.exportedAt !== "string") return null;
  if (!Array.isArray(o.tabs) || o.tabs.length === 0 || o.tabs.length > 100 || !o.tabs.every(isTab)) return null;
  return {
    version: 1,
    exportedAt: o.exportedAt,
    lang: o.lang,
    activeId: o.activeId,
    tabs: (o.tabs as Tab[]).map((t) => ({
      ...t,
      state: { ...t.state, moves: [0, 1, 2, 3].map((i) => t.state.moves[i] ?? ""), running: false, error: null },
    })),
  };
}

export function downloadText(name: string, text: string, mime: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
