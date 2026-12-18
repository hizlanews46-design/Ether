import { useCallback, useEffect, useRef, useState } from "react";

interface SRAlternative { transcript: string }
interface SRResult { isFinal: boolean; 0: SRAlternative }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
interface SRInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SREvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SRCtor = new () => SRInstance;

function getCtor(): SRCtor | null {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const norm = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Web Speech API wrapper (en-US / bn-BD).
 * Dedup: only FINAL results are emitted; each is keyed by index+text, and an identical final
 * arriving within 1.5s of the previous one (a known mobile-Chrome replay) is dropped.
 */
export function useSpeech(lang: "en" | "bn", onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef<SRInstance | null>(null);
  const seen = useRef(new Set<string>());
  const last = useRef({ text: "", at: 0 });
  const cb = useRef(onFinal);
  cb.current = onFinal;

  const supported = getCtor() !== null;

  const stop = useCallback(() => { rec.current?.stop(); }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = lang === "bn" ? "bn-BD" : "en-US";
    r.interimResults = true;
    r.continuous = true;
    seen.current.clear();
    last.current = { text: "", at: 0 };
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        const alt = res[0];
        if (res.isFinal) {
          const n = norm(alt.transcript);
          const id = `${i}:${n}`;
          const now = Date.now();
          if (!n || seen.current.has(id) || (n === last.current.text && now - last.current.at < 1500)) continue;
          seen.current.add(id);
          last.current = { text: n, at: now };
          cb.current(`${alt.transcript.trim()} `);
        } else {
          live += alt.transcript;
        }
      }
      setInterim(live);
    };
    r.onend = () => { setListening(false); setInterim(""); };
    r.onerror = () => { setListening(false); setInterim(""); };
    r.start();
    rec.current = r;
    setListening(true);
  }, [lang]);

  useEffect(() => () => { rec.current?.abort(); }, []);

  return { supported, listening, interim, start, stop };
}
