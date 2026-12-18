import { useRef, useState } from "react";
import { Copy, Download, Paperclip, Eraser, LayoutTemplate, Keyboard } from "lucide-react";
import { downloadText } from "@/lib/backup";
import { ghost } from "@/lib/ui";

const TEMPLATES = [
  "Market-entry proposal for a Dhaka-based SaaS",
  "Competitive audit with compliance checklist",
  "30-60-90 day operational action plan",
  "Client-ready research brief with sources",
];

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function printPdf(md: string): void {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(
    `<!doctype html><title>Deliverable</title><pre style="font:14px/1.6 Inter,'Hind Siliguri',sans-serif;white-space:pre-wrap;max-width:720px;margin:32px auto">${esc(md)}</pre>`,
  );
  w.document.close();
  w.print();
}

interface Props {
  output: string;
  onClear: () => void;
  onTemplate: (t: string) => void;
  onAttach: (file: File) => void;
  onToggleKeypad: () => void;
}

export default function Toolbar({ output, onClear, onTemplate, onAttach, onToggleKeypad }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState<"" | "t" | "e">("");
  const pop = { position: "absolute", top: 34, zIndex: 5, padding: 4, display: "grid", gap: 4, background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 8 } as const;
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", position: "relative", alignItems: "center" }}>
      <button type="button" style={ghost} onClick={() => void navigator.clipboard.writeText(output)}><Copy size={14} />Copy</button>
      <button type="button" style={ghost} onClick={() => setMenu(menu === "e" ? "" : "e")}><Download size={14} />Export</button>
      {menu === "e" && (
        <div style={{ ...pop, left: 60 }}>
          <button type="button" style={ghost} onClick={() => { downloadText("deliverable.md", output, "text/markdown"); setMenu(""); }}>.md</button>
          <button type="button" style={ghost} onClick={() => { downloadText("deliverable.txt", output, "text/plain"); setMenu(""); }}>.txt</button>
          <button type="button" style={ghost} onClick={() => { printPdf(output); setMenu(""); }}>Print-PDF</button>
        </div>
      )}
      <button type="button" style={ghost} onClick={() => file.current?.click()}><Paperclip size={14} />Attach</button>
      <input
        ref={file}
        type="file"
        accept="image/*,.txt,text/plain"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onAttach(f);
          e.target.value = "";
        }}
      />
      <button type="button" style={ghost} onClick={onClear}><Eraser size={14} />Clear</button>
      <button type="button" style={ghost} onClick={() => setMenu(menu === "t" ? "" : "t")}><LayoutTemplate size={14} />Templates</button>
      {menu === "t" && (
        <div style={{ ...pop, left: 180 }}>
          {TEMPLATES.map((t) => (
            <button key={t} type="button" style={{ ...ghost, textAlign: "left" }} onClick={() => { onTemplate(t); setMenu(""); }}>{t}</button>
          ))}
        </div>
      )}
      <button type="button" style={ghost} onClick={onToggleKeypad}><Keyboard size={14} />Keypad</button>
    </div>
  );
}
