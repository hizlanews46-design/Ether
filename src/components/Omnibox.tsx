import { useState } from "react";
import { ArrowLeft, ArrowRight, Search, Languages, Gem, ShieldCheck } from "lucide-react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useLang, useT } from "@/lib/i18n";
import { tabTitle } from "@/lib/tabTitle";
import { useImeGuard } from "@/hooks/useImeGuard";
import { Logo } from "./Logo";

interface Props { onPricing: () => void; onSecurity: () => void }

export default function Omnibox({ onPricing, onSecurity }: Props) {
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeId = useWorkspaceStore((s) => s.activeId);
  const { back, forward, focus, open } = useWorkspaceStore.getState();
  const { lang, set } = useLang();
  const tr = useT();
  const ime = useImeGuard();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);

  const active = tabs.find((t) => t.id === activeId);
  const needle = q.trim().toLowerCase();
  const results = needle ? tabs.filter((t) => tabTitle(t, tr).toLowerCase().includes(needle)) : [];

  const go = (): void => {
    const first = results[0];
    if (first) focus(first.id);
    else if (q.trim()) open(q.trim());
    setQ("");
    setFocused(false);
  };

  const iconBtn = { background: "none", border: 0, padding: 4, display: "grid", placeItems: "center" } as const;

  return (
    <div className="omni">
      <Logo />
      <button style={iconBtn} aria-label="Back" onClick={back}><ArrowLeft size={16} /></button>
      <button style={iconBtn} aria-label="Forward" onClick={forward}><ArrowRight size={16} /></button>
      <div className="pill" style={{ borderRadius: 9999 }}>
        <Search size={14} />
        <span className="hide-m" style={{ fontSize: 11, color: "var(--acc)", whiteSpace: "nowrap" }}>{active ? tabTitle(active, tr) : ""}</span>
        <input
          value={q}
          placeholder={tr("search")}
          aria-label="Search"
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          {...ime.handlers}
          onKeyDown={(e) => { if (ime.isSubmitKey(e)) { e.preventDefault(); go(); } }}
        />
      </div>
      {focused && needle && (
        <ul role="listbox" style={{ position: "absolute", top: 46, left: 80, right: 120, zIndex: 20, listStyle: "none", margin: 0, padding: 4, background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 12 }}>
          {results.map((t) => (
            <li key={t.id}>
              <button style={{ ...iconBtn, width: "100%", justifyContent: "start", padding: 8 }} onMouseDown={() => focus(t.id)}>{tabTitle(t, tr)}</button>
            </li>
          ))}
          <li>
            <button style={{ ...iconBtn, width: "100%", justifyContent: "start", padding: 8, color: "var(--acc)" }} onMouseDown={() => open(q.trim())}>
              New mission: {q.trim()}
            </button>
          </li>
        </ul>
      )}
      <button className="hide-m" style={iconBtn} aria-label={tr("plans")} onClick={onPricing}><Gem size={16} /></button>
      <button className="hide-m" style={iconBtn} aria-label="Security & recovery" onClick={onSecurity}><ShieldCheck size={16} /></button>
      <div translate="no" style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12 }}>
        <Languages size={14} />
        <button style={{ ...iconBtn, fontWeight: lang === "en" ? 700 : 400 }} onClick={() => set("en")}>EN</button>
        <span aria-hidden>|</span>
        <button style={{ ...iconBtn, fontWeight: lang === "bn" ? 700 : 400 }} onClick={() => set("bn")}>বাংলা</button>
      </div>
    </div>
  );
}
