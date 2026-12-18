import { useState, type ReactNode } from "react";
import { Home, PlusCircle, Bookmark, Menu, X } from "lucide-react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useLang, useT } from "@/lib/i18n";
import { tabTitle } from "@/lib/tabTitle";
import { ghost, primary } from "@/lib/ui";

interface Props { onPricing: () => void; onSecurity: () => void; onSignOut: () => void }

const sheet = { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, maxHeight: "70dvh", overflow: "auto", background: "var(--panel)", borderTop: "1px solid var(--line)", borderRadius: "16px 16px 0 0", padding: 16, paddingBottom: "calc(16px + env(safe-area-inset-bottom))" } as const;

export default function MobileDock({ onPricing, onSecurity, onSignOut }: Props) {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const { focus, open, close } = useWorkspaceStore.getState();
  const { lang, set } = useLang();
  const tr = useT();
  const [sheetKind, setSheetKind] = useState<"" | "tabs" | "menu">("");

  const item = (name: string, node: ReactNode, fn: () => void) => (
    <button key={name} onClick={fn} aria-label={name}
      style={{ background: "none", border: 0, padding: "8px 6px", minWidth: 56, minHeight: 52, display: "grid", placeItems: "center", gap: 2, fontSize: 10 }}>
      {node}{name}
    </button>
  );

  return (
    <>
      {sheetKind !== "" && (
        <div role="dialog" aria-modal="true" aria-label={sheetKind === "tabs" ? "Open tabs" : "Menu"} style={sheet}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <strong>{sheetKind === "tabs" ? `Open tabs (${tabs.length})` : "Menu"}</strong>
            <button aria-label="Close" onClick={() => setSheetKind("")} style={{ background: "none", border: 0 }}><X size={18} /></button>
          </div>
          {sheetKind === "tabs" && (
            <div style={{ display: "grid", gap: 8 }}>
              {tabs.map((t) => (
                <div key={t.id} style={{ display: "flex", gap: 8 }}>
                  <button style={{ ...ghost, flex: 1, justifyContent: "start", borderColor: t.id === activeId ? "var(--acc)" : "var(--line)" }}
                    onClick={() => { focus(t.id); setSheetKind(""); }}>{tabTitle(t, tr)}</button>
                  {!t.pinned && <button style={ghost} aria-label="Close tab" onClick={() => close(t.id)}><X size={14} /></button>}
                </div>
              ))}
            </div>
          )}
          {sheetKind === "menu" && (
            <div style={{ display: "grid", gap: 8 }} translate="no">
              <div style={{ display: "flex", gap: 8 }}>
                <button style={{ ...ghost, flex: 1, fontWeight: lang === "en" ? 700 : 400 }} onClick={() => set("en")}>EN</button>
                <button style={{ ...ghost, flex: 1, fontWeight: lang === "bn" ? 700 : 400 }} onClick={() => set("bn")}>বাংলা</button>
              </div>
              <button style={primary} onClick={() => { setSheetKind(""); onPricing(); }}>{tr("plans")}</button>
              <button style={ghost} onClick={() => { setSheetKind(""); focus("billing"); }}>{tr("bill")}</button>
              <button style={ghost} onClick={() => { setSheetKind(""); onSecurity(); }}>Security & recovery</button>
              <button style={ghost} onClick={onSignOut}>Sign out</button>
            </div>
          )}
        </div>
      )}
      <nav className="dock" aria-label="Primary">
        {item("Home", <Home size={20} />, () => focus("command"))}
        {item("New", <PlusCircle size={20} />, () => { open(); })}
        {item("Tabs", (
          <span style={{ border: "2px solid currentColor", borderRadius: 6, width: 22, height: 22, fontSize: 11, display: "grid", placeItems: "center" }}>{tabs.length}</span>
        ), () => setSheetKind("tabs"))}
        {item("Saved", <Bookmark size={20} />, () => focus("deliverables"))}
        {item("Menu", <Menu size={20} />, () => setSheetKind("menu"))}
      </nav>
    </>
  );
}
