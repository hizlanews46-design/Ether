import type { Tab } from "@/store/useWorkspaceStore";
import type { Key } from "./i18n";

const keyOf: Record<string, Key> = { command: "cmd", planner: "plan", deliverables: "del", billing: "bill" };

export const tabTitle = (t: Tab, tr: (k: Key) => string): string =>
  t.pinned && keyOf[t.kind] ? tr(keyOf[t.kind] as Key) : t.title;
