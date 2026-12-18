import { useState, type ReactNode } from "react";
import { Delete, CornerDownLeft, ArrowBigUp } from "lucide-react";
import { avroConvert } from "@/lib/avro";

export { useImeGuard } from "@/hooks/useImeGuard";

type Layout = "en" | "avro" | "probhat";
type Pair = readonly [string, string];

const EN_ROWS: ReadonlyArray<ReadonlyArray<Pair>> = [
  [["1", "!"], ["2", "@"], ["3", "#"], ["4", "$"], ["5", "%"], ["6", "^"], ["7", "&"], ["8", "*"], ["9", "("], ["0", ")"]],
  "qwertyuiop".split("").map((c): Pair => [c, c.toUpperCase()]),
  "asdfghjkl".split("").map((c): Pair => [c, c.toUpperCase()]),
  [..."zxcvbnm".split("").map((c): Pair => [c, c.toUpperCase()]), [",", "<"], [".", ">"], ["?", "?"]],
];

// Avro Phonetic: physical Latin keys; Shift yields the capital used by Avro (T, D, N, S, R, O ...)
const AVRO_ROWS: ReadonlyArray<ReadonlyArray<Pair>> = [
  [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["0", "0"]],
  "qwertyuiop".split("").map((c): Pair => [c, c.toUpperCase()]),
  "asdfghjkl".split("").map((c): Pair => [c, c.toUpperCase()]),
  "zxcvbnm".split("").map((c): Pair => [c, c.toUpperCase()]),
];

// Probhat layout. Source: Probhat keyboard layout table (bn.wikipedia.org) and the Probhat key map used by open-source IMEs.
const PROBHAT_ROWS: ReadonlyArray<ReadonlyArray<Pair>> = [
  [["১", "!"], ["২", "@"], ["৩", "#"], ["৪", "৳"], ["৫", "%"], ["৬", "^"], ["৭", "ঞ"], ["৮", "ৎ"], ["৯", "("], ["০", ")"]],
  [["দ", "ধ"], ["ূ", "ঊ"], ["ী", "ঈ"], ["র", "ড়"], ["ট", "ঠ"], ["এ", "ঐ"], ["ু", "উ"], ["ি", "ই"], ["ও", "ঔ"], ["প", "ফ"], ["ে", "ৈ"], ["ো", "ৌ"]],
  [["া", "অ"], ["স", "ষ"], ["ড", "ঢ"], ["ত", "থ"], ["গ", "ঘ"], ["হ", "ঃ"], ["জ", "ঝ"], ["ক", "খ"], ["ল", "ং"]],
  [["য়", "য"], ["শ", "ঢ়"], ["চ", "ছ"], ["আ", "ঋ"], ["ব", "ভ"], ["ন", "ণ"], ["ম", "ঙ"], [",", "ৃ"], ["।", "ঁ"], ["্", "?"]],
];

// Avro helpers: hasanta / separator / chandrabindu / visarga / khanda-ta
const AVRO_EXTRA: ReadonlyArray<Pair> = [[",,", ",,"], ["``", "``"], ["^", "^"], [":", ":"], ["t``", "t``"]];
const AVRO_LABEL: Record<string, string> = { ",,": "্ (,,)", "``": "` sep", "^": "ঁ", ":": "ঃ", "t``": "ৎ" };

const BUFFERED = /^[A-Za-z`,^:]+$/;
const label = (s: string): string => (/^\p{M}/u.test(s) ? `\u25CC${s}` : s);

const keyStyle = {
  flex: "1 1 0", minWidth: 0, maxWidth: 44, height: 42, borderRadius: 8,
  border: "1px solid var(--line)", background: "var(--panel)", fontSize: 16,
} as const;

interface KeyProps { onPress: () => void; children: ReactNode; wide?: number; accent?: boolean; label?: string; pressed?: boolean }

/** onPointerDown + preventDefault keeps focus (and the caret) in the text field; keyboard activation uses click with detail 0. */
function Key({ onPress, children, wide, accent, label: aria, pressed }: KeyProps) {
  return (
    <button
      type="button"
      aria-label={aria}
      aria-pressed={pressed}
      onPointerDown={(e) => { e.preventDefault(); onPress(); }}
      onClick={(e) => { if (e.detail === 0) onPress(); }}
      style={{ ...keyStyle, ...(wide ? { flex: `${wide} 1 0`, maxWidth: wide * 44 } : {}), ...(accent ? { background: "var(--acc)", color: "#062", fontWeight: 600 } : {}), ...(pressed ? { borderColor: "var(--acc)" } : {}) }}
    >
      {children}
    </button>
  );
}

interface Props { value: string; onChange: (v: string) => void; onSubmit: () => void }

export default function VirtualKeypad({ value, onChange, onSubmit }: Props) {
  const [layout, setLayout] = useState<Layout>("en");
  const [shift, setShift] = useState(false);
  const [buf, setBuf] = useState("");
  const [base, setBase] = useState("");

  const composing = buf.length > 0 && value === base + avroConvert(buf);
  const activeBuf = composing ? buf : "";
  const activeBase = composing ? base : value;

  const commit = (): void => { setBuf(""); setBase(""); };

  const typeAvro = (k: string): void => {
    const nextBuf = activeBuf + k;
    setBase(activeBase);
    setBuf(nextBuf);
    onChange(activeBase + avroConvert(nextBuf));
  };

  const press = (pair: Pair): void => {
    const ch = shift ? pair[1] : pair[0];
    if (layout === "avro") {
      if (BUFFERED.test(ch)) typeAvro(ch);
      else { commit(); onChange(value + avroConvert(ch)); }
    } else {
      onChange(value + ch);
    }
    if (shift) setShift(false);
  };

  const backspace = (): void => {
    if (activeBuf) {
      const nb = activeBuf.slice(0, -1);
      setBuf(nb);
      onChange(activeBase + avroConvert(nb));
    } else {
      onChange(Array.from(value).slice(0, -1).join(""));
    }
  };

  const space = (): void => { commit(); onChange(`${value} `); };
  const enter = (): void => {
    // IME-style: first Enter confirms the pending phonetic word, second Enter submits
    if (activeBuf) { commit(); return; }
    onSubmit();
  };

  const rows = layout === "en" ? EN_ROWS : layout === "avro" ? AVRO_ROWS : PROBHAT_ROWS;
  const tabs: ReadonlyArray<readonly [Layout, string]> = [["en", "English"], ["avro", "বাংলা Avro Phonetic"], ["probhat", "বাংলা Probhat"]];

  return (
    <div role="group" aria-label="Virtual keypad" style={{ background: "#0a1224", padding: 8, borderTop: "1px solid var(--line)", borderRadius: 12 }}>
      <div style={{ display: "flex", gap: 6, marginBottom: 6, fontSize: 12, alignItems: "center", flexWrap: "wrap" }}>
        {tabs.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={layout === id}
            onClick={() => { commit(); setShift(false); setLayout(id); }}
            style={{ padding: "4px 10px", borderRadius: 9999, border: "1px solid var(--line)", background: layout === id ? "var(--acc)" : "none", color: layout === id ? "#062" : "inherit" }}
          >
            {name}
          </button>
        ))}
        {activeBuf && <span aria-live="polite" style={{ marginLeft: "auto", color: "var(--acc)", textDecoration: "underline" }}>{activeBuf}</span>}
      </div>

      {rows.map((row, ri) => (
        <div key={ri} style={{ display: "flex", justifyContent: "center", gap: 4, marginBottom: 4 }}>
          {row.map((pair) => {
            const ch = shift ? pair[1] : pair[0];
            return <Key key={pair[0] + pair[1]} onPress={() => press(pair)}>{layout === "probhat" ? label(ch) : ch}</Key>;
          })}
        </div>
      ))}

      {layout === "avro" && (
        <div style={{ display: "flex", justifyContent: "center", gap: 4, marginBottom: 4 }}>
          {AVRO_EXTRA.map((p) => (
            <Key key={p[0]} wide={1.4} onPress={() => typeAvro(p[0])}>{AVRO_LABEL[p[0]] ?? p[0]}</Key>
          ))}
        </div>
      )}

      {layout === "probhat" && (
        <div style={{ display: "flex", justifyContent: "center", gap: 4, marginBottom: 4 }}>
          <Key wide={1.6} onPress={() => onChange(`${value}\u200C`)} label="Zero width non-joiner">ZWNJ</Key>
          <Key wide={1.6} onPress={() => onChange(`${value}\u200D`)} label="Zero width joiner">ZWJ</Key>
        </div>
      )}

      <div style={{ display: "flex", gap: 4 }}>
        <Key wide={1.5} onPress={() => setShift((s) => !s)} label="Shift" pressed={shift}><ArrowBigUp size={18} /></Key>
        <Key wide={5} onPress={space} label="Space">space</Key>
        <Key wide={1.5} onPress={backspace} label="Backspace"><Delete size={18} /></Key>
        <Key wide={1.5} accent onPress={enter} label="Enter"><CornerDownLeft size={18} /></Key>
      </div>
    </div>
  );
}
