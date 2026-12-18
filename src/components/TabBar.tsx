import { X, Plus, Command, Swords, FileText, CreditCard, ListChecks, type LucideIcon } from "lucide-react";
import { useWorkspaceStore, type TabKind } from "@/store/useWorkspaceStore";
import { useT } from "@/lib/i18n";
import { tabTitle } from "@/lib/tabTitle";

const ICONS: Record<TabKind, LucideIcon> = {
  command: Command, planner: Swords, deliverables: FileText, billing: CreditCard, task: ListChecks,
};

export default function TabBar() {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const focus = useWorkspaceStore((s) => s.focus);
  const close = useWorkspaceStore((s) => s.close);
  const open = useWorkspaceStore((s) => s.open);
  const tr = useT();
  return (
    <div className="tabs" role="tablist" aria-label="Workspace tabs">
      {tabs.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === activeId}
            className="tab"
            onClick={() => focus(t.id)}
            onAuxClick={(e) => { if (e.button === 1) close(t.id); }}
          >
            <Icon size={14} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{tabTitle(t, tr)}</span>
            {t.state.running && <span className="dot" aria-label="Running" />}
            {!t.pinned && (
              <X size={12} aria-label="Close tab" onClick={(e) => { e.stopPropagation(); close(t.id); }} />
            )}
          </button>
        );
      })}
      <button className="tab" style={{ minWidth: 36 }} aria-label="New task tab" onClick={() => open()}>
        <Plus size={14} />
      </button>
    </div>
  );
}
