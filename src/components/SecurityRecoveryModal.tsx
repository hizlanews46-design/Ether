import { useRef, useState } from "react";
import { X, Download, Upload, LogOut, ShieldAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { parseBackup, downloadText } from "@/lib/backup";
import { ghost, primary } from "@/lib/ui";

export default function SecurityRecoveryModal({ onClose }: { onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const say = (m: string, isErr = false): void => { setMsg(m); setBad(isErr); };

  const backup = (): void => {
    const { lang } = useLang.getState();
    const snap = useWorkspaceStore.getState().snapshot(lang);
    downloadText(`aether-desk-backup-${snap.exportedAt.slice(0, 10)}.json`, JSON.stringify(snap, null, 2), "application/json");
    say("Backup downloaded. It contains your task tabs, prompts and outputs - store it safely.");
  };

  const restore = async (f: File): Promise<void> => {
    if (f.size > 20 * 1024 * 1024) { say("File is too large (max 20 MB).", true); return; }
    const snap = parseBackup(await f.text());
    if (!snap) { say("This is not a valid Aether Desk backup.", true); return; }
    useWorkspaceStore.getState().restore(snap);
    useLang.getState().set(snap.lang);
    say(`Restored ${snap.tabs.length} tabs from ${snap.exportedAt.slice(0, 10)}.`);
  };

  const revokeAll = async (): Promise<void> => {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) say("Could not revoke sessions. Please try again.", true);
    else onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Security and recovery" onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "#000a", display: "grid", placeItems: "center", zIndex: 50, padding: 12 }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, width: "min(520px,100%)", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>Security &amp; recovery</h2>
          <button aria-label="Close" onClick={onClose} style={{ background: "none", border: 0 }}><X /></button>
        </div>

        <section style={{ display: "grid", gap: 8 }}>
          <strong>Workspace backup</strong>
          <small style={{ color: "var(--mut)" }}>Export or restore your open tabs, prompts and generated outputs as a JSON file.</small>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={ghost} onClick={backup}><Download size={14} />Backup (.json)</button>
            <button style={ghost} onClick={() => file.current?.click()}><Upload size={14} />Restore</button>
            <input ref={file} type="file" accept="application/json,.json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void restore(f); e.target.value = ""; }} />
          </div>
        </section>

        <section style={{ display: "grid", gap: 8 }}>
          <strong>Sessions</strong>
          <small style={{ color: "var(--mut)" }}>Lost a device or shared a computer? Sign out everywhere to revoke every active session.</small>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={ghost} onClick={() => void supabase.auth.signOut({ scope: "local" })}><LogOut size={14} />Sign out this device</button>
            {!confirmRevoke ? (
              <button style={ghost} onClick={() => setConfirmRevoke(true)}><ShieldAlert size={14} />Revoke all sessions</button>
            ) : (
              <button style={{ ...primary, background: "#fb7185", color: "#200" }} onClick={() => void revokeAll()}>Confirm: sign out everywhere</button>
            )}
          </div>
        </section>

        {msg && <p role={bad ? "alert" : "status"} style={{ margin: 0, color: bad ? "#fb7185" : "var(--acc)" }}>{msg}</p>}
      </div>
    </div>
  );
}
