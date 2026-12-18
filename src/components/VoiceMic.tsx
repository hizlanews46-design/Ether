import { Mic, MicOff } from "lucide-react";
import { useSpeech } from "@/hooks/useSpeech";
import { ghost } from "@/lib/ui";

/** Deduplicated bilingual microphone (en-US / bn-BD) with live pulse and interim transcript. */
export default function VoiceMic({ lang, onText }: { lang: "en" | "bn"; onText: (t: string) => void }) {
  const { supported, listening, interim, start, stop } = useSpeech(lang, onText);
  if (!supported) {
    return (
      <button style={{ ...ghost, opacity: 0.5 }} disabled title="Voice input is not supported in this browser">
        <MicOff size={14} />Mic
      </button>
    );
  }
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <button
        type="button"
        aria-pressed={listening}
        aria-label={listening ? "Stop voice input" : "Start voice input"}
        onClick={listening ? stop : start}
        style={{ ...ghost, ...(listening ? { animation: "pulse 1.2s infinite", borderColor: "#f43f5e" } : {}) }}
      >
        <Mic size={14} />{listening ? (lang === "bn" ? "শুনছি…" : "Listening…") : "Mic"}
      </button>
      {interim && <span aria-live="polite" style={{ color: "var(--mut)", fontSize: 12 }}>🎙 {interim}</span>}
    </span>
  );
}
