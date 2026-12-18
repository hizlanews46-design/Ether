import { useCallback, useState } from "react";
import { Play, Square } from "lucide-react";
import { useWorkspaceStore, type Tab } from "@/store/useWorkspaceStore";
import { useLang } from "@/lib/i18n";
import { runMission } from "@/lib/engine";
import { compressImage, readAsDataUrl } from "@/lib/image";
import { supabase } from "@/lib/supabase";
import Stepper from "@/components/Stepper";
import Toolbar from "@/components/Toolbar";
import VoiceMic from "@/components/VoiceMic";
import VirtualKeypad, { useImeGuard } from "@/components/VirtualKeypad";
import { input, primary } from "@/lib/ui";

// Abort controllers live outside React so a running mission survives tab switches (component unmounts).
const controllers = new Map<string, AbortController>();

const ERRORS: Record<string, string> = {
  insufficient_credits: "Not enough credits. Upgrade your plan to continue.",
  rate_limited: "Too many requests. Please wait a minute and try again.",
  forbidden: "You are not an active member of this organization.",
  unauthorized: "Your session expired. Please sign in again.",
};

function decodeTextDataUrl(url: string): string {
  const comma = url.indexOf(",");
  const b64 = url.slice(comma + 1);
  return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
}

export default function ChessPlanner({ tab, orgId, userId }: { tab: Tab; orgId: string; userId: string }) {
  const patch = useWorkspaceStore((s) => s.patch);
  const appendToken = useWorkspaceStore((s) => s.appendToken);
  const rename = useWorkspaceStore((s) => s.rename);
  const lang = useLang((s) => s.lang);
  const ime = useImeGuard();
  const [keypad, setKeypad] = useState(false);
  const id = tab.id;
  const { goal, running, attachments, moves, active, error } = tab.state;

  const setGoal = useCallback((v: string) => patch(id, { goal: v }), [patch, id]);
  const appendGoal = useCallback((s: string) => {
    const cur = useWorkspaceStore.getState().tabs.find((t) => t.id === id)?.state.goal ?? "";
    patch(id, { goal: cur + s });
  }, [patch, id]);

  const attach = async (file: File): Promise<void> => {
    try {
      if (file.type.startsWith("image/")) {
        const small = await compressImage(await readAsDataUrl(file));
        const cur = useWorkspaceStore.getState().tabs.find((t) => t.id === id)?.state.attachments ?? [];
        if (cur.length >= 4) { patch(id, { error: "You can attach up to 4 images." }); return; }
        patch(id, { attachments: [...cur, small], error: null });
      } else if (file.type === "text/plain" || file.name.endsWith(".txt")) {
        appendGoal(`\n\n${decodeTextDataUrl(await readAsDataUrl(file))}`);
      } else {
        patch(id, { error: "Attach an image or a .txt file." });
      }
    } catch {
      patch(id, { error: "Could not read that file." });
    }
  };

  const run = async (): Promise<void> => {
    if (!goal.trim() || running) return;
    const ac = new AbortController();
    controllers.set(id, ac);
    patch(id, { running: true, error: null, moves: ["", "", "", ""], active: 0 });
    rename(id, goal.trim().slice(0, 24));
    let outs: string[] = [];
    try {
      outs = await runMission({
        orgId, goal, lang, images: attachments, signal: ac.signal,
        onMoveStart: (n) => patch(id, { active: n - 1 }),
        onToken: (n, t) => appendToken(id, n, t),
      });
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === "AbortError";
      patch(id, {
        running: false,
        error: aborted ? null : (ERRORS[e instanceof Error ? e.message : ""] ?? "Something went wrong. You were not charged."),
      });
      controllers.delete(id);
      return;
    }
    controllers.delete(id);
    const { error: saveErr } = await supabase.from("deliverables").insert({
      org_id: orgId, created_by: userId, series_id: crypto.randomUUID(), version: 1,
      title: goal.trim().slice(0, 80), locale: lang, goal, moves: outs.slice(0, 3), body: outs[3] ?? "",
    });
    patch(id, { running: false, active: 4, error: saveErr ? "Generated, but saving to Client Deliverables failed. Use Export to keep it." : null });
  };

  return (
    <section style={{ padding: 12, display: "grid", gap: 10, maxWidth: 900, margin: "0 auto", width: "100%" }}>
      <textarea
        value={goal}
        rows={4}
        placeholder={lang === "bn" ? "আপনার লক্ষ্য লিখুন…" : "Describe your goal…"}
        aria-label="Mission goal"
        style={{ ...input, fontSize: 15, resize: "vertical" }}
        onChange={(e) => setGoal(e.target.value)}
        {...ime.handlers}
        onKeyDown={(e) => {
          if (ime.isSubmitKey(e)) { e.preventDefault(); void run(); }
        }}
      />
      <Toolbar
        output={moves[3] ?? ""}
        onClear={() => patch(id, { goal: "", moves: ["", "", "", ""], active: 0, error: null, attachments: [] })}
        onTemplate={setGoal}
        onAttach={(f) => void attach(f)}
        onToggleKeypad={() => setKeypad((k) => !k)}
      />
      <div><VoiceMic lang={lang} onText={appendGoal} /></div>
      {attachments.length > 0 && <small style={{ color: "var(--acc)" }}>{attachments.length} image(s) attached - a vision-capable model will be used.</small>}
      {running ? (
        <button style={{ ...primary, display: "flex", gap: 6, justifyContent: "center" }} onClick={() => controllers.get(id)?.abort()}>
          <Square size={16} />Stop
        </button>
      ) : (
        <button style={{ ...primary, display: "flex", gap: 6, justifyContent: "center" }} onClick={() => void run()}>
          <Play size={16} />{lang === "bn" ? "মিশন চালান" : "Run mission"}
        </button>
      )}
      {error && <p role="alert" style={{ color: "#fb7185", margin: 0 }}>{error}</p>}
      <Stepper moves={moves} active={active} running={running} />
      {keypad && <VirtualKeypad value={goal} onChange={setGoal} onSubmit={() => void run()} />}
    </section>
  );
}
