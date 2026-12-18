import { create } from "zustand";

export type TabKind = "command" | "planner" | "deliverables" | "billing" | "task";

export interface TabState {
  goal: string;
  moves: string[];
  active: number;
  running: boolean;
  error: string | null;
  attachments: string[];
}

export interface Tab {
  id: string;
  kind: TabKind;
  title: string;
  pinned: boolean;
  state: TabState;
}

export interface Snapshot {
  version: 1;
  exportedAt: string;
  lang: "en" | "bn";
  activeId: string;
  tabs: Tab[];
}

const blank = (): TabState => ({ goal: "", moves: ["", "", "", ""], active: 0, running: false, error: null, attachments: [] });

const pinnedTab = (id: Exclude<TabKind, "task">, title: string): Tab => ({ id, kind: id, title, pinned: true, state: blank() });

const PINNED: Tab[] = [
  pinnedTab("command", "Command Center"),
  pinnedTab("planner", "Chess Planner"),
  pinnedTab("deliverables", "Client Deliverables"),
  pinnedTab("billing", "Billing & Team"),
];

interface WorkspaceStore {
  tabs: Tab[];
  activeId: string;
  history: string[];
  cursor: number;
  open: (goal?: string) => string;
  close: (id: string) => void;
  focus: (id: string, push?: boolean) => void;
  back: () => void;
  forward: () => void;
  patch: (id: string, p: Partial<TabState>) => void;
  appendToken: (id: string, move: number, t: string) => void;
  rename: (id: string, title: string) => void;
  snapshot: (lang: "en" | "bn") => Snapshot;
  restore: (s: Snapshot) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  tabs: PINNED,
  activeId: "command",
  history: ["command"],
  cursor: 0,

  open: (goal) => {
    const id = crypto.randomUUID();
    const n = get().tabs.filter((t) => !t.pinned).length + 1;
    const tab: Tab = { id, kind: "task", title: `Task ${n}`, pinned: false, state: { ...blank(), goal: goal ?? "" } };
    set((s) => ({ tabs: [...s.tabs, tab] }));
    get().focus(id);
    return id;
  },

  close: (id) =>
    set((s) => {
      const t = s.tabs.find((x) => x.id === id);
      if (!t || t.pinned) return s;
      const tabs = s.tabs.filter((x) => x.id !== id);
      const history = s.history.filter((h) => h !== id);
      const activeId = s.activeId === id ? (tabs[tabs.length - 1]?.id ?? "command") : s.activeId;
      return { tabs, history: history.length > 0 ? history : [activeId], cursor: Math.min(s.cursor, Math.max(0, history.length - 1)), activeId };
    }),

  focus: (id, push = true) =>
    set((s) => {
      if (!push) return { activeId: id };
      const history = [...s.history.slice(0, s.cursor + 1), id];
      return { activeId: id, history, cursor: history.length - 1 };
    }),

  back: () => {
    const s = get();
    if (s.cursor > 0) {
      const target = s.history[s.cursor - 1];
      if (target) set({ cursor: s.cursor - 1, activeId: target });
    }
  },

  forward: () => {
    const s = get();
    if (s.cursor < s.history.length - 1) {
      const target = s.history[s.cursor + 1];
      if (target) set({ cursor: s.cursor + 1, activeId: target });
    }
  },

  patch: (id, p) =>
    set((s) => ({ tabs: s.tabs.map((t) => (t.id === id ? { ...t, state: { ...t.state, ...p } } : t)) })),

  appendToken: (id, move, t) =>
    set((s) => ({
      tabs: s.tabs.map((x) => {
        if (x.id !== id) return x;
        const moves = [...x.state.moves];
        moves[move - 1] = (moves[move - 1] ?? "") + t;
        return { ...x, state: { ...x.state, moves } };
      }),
    })),

  rename: (id, title) => set((s) => ({ tabs: s.tabs.map((t) => (t.id === id && !t.pinned ? { ...t, title } : t)) })),

  snapshot: (lang) => {
    const s = get();
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      lang,
      activeId: s.activeId,
      tabs: s.tabs.map((t) => ({ ...t, state: { ...t.state, running: false } })),
    };
  },

  restore: (snap) => {
    const tabs = snap.tabs.map((t) => ({ ...t, state: { ...t.state, running: false } }));
    const have = new Set(tabs.map((t) => t.id));
    const merged = [...PINNED.filter((p) => !have.has(p.id)), ...tabs];
    const activeId = have.has(snap.activeId) ? snap.activeId : "command";
    set({ tabs: merged, activeId, history: [activeId], cursor: 0 });
  },
}));
