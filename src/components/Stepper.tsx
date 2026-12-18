import { Check, Loader2 } from "lucide-react";
import { MOVES } from "@/lib/engine";

export default function Stepper({ moves, active, running }: { moves: string[]; active: number; running: boolean }) {
  return (
    <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
      {MOVES.map((m, i) => {
        const text = moves[i] ?? "";
        const current = running && i === active;
        const done = text.length > 0 && !current;
        return (
          <li key={m.n} style={{ border: `1px solid ${current ? "var(--acc)" : "var(--line)"}`, borderRadius: 12, padding: 12, background: "var(--panel)" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600, fontSize: 13 }}>
              {done ? <Check size={16} color="#6ee7d8" /> : current ? <Loader2 size={16} /> : <span style={{ width: 16, textAlign: "center" }}>{m.n}</span>}
              Move {m.n} — {m.title}
            </div>
            {current && text.length === 0 && (
              <div aria-live="polite" aria-label="Thinking" style={{ padding: 8 }}>
                <span className="dot" /><span className="dot" /><span className="dot" />
              </div>
            )}
            {text.length > 0 && (
              <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, margin: "8px 0 0", maxHeight: i === 3 ? "none" : 160, overflow: "auto" }}>{text}</pre>
            )}
          </li>
        );
      })}
    </ol>
  );
}
