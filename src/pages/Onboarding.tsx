import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";
import { input, primary } from "@/lib/ui";

export default function Onboarding({ onDone }: { onDone: (orgId: string) => void }) {
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const lang = useLang((s) => s.lang);

  const create = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "org";
    const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase.rpc("create_org", { p_name: name.trim(), p_slug: slug, p_locale: lang });
    if (error) setErr(error.message);
    else onDone(data as string);
  };

  return (
    <main style={{ height: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <form onSubmit={(e) => void create(e)} style={{ width: "min(420px,100%)", display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>Create your workspace</h1>
        <p style={{ color: "var(--mut)", margin: 0 }}>You start on Free Starter with 50 credits.</p>
        <input style={input} required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Organization name" />
        <button style={primary}>Create workspace</button>
        {err && <p role="alert" style={{ color: "#fb7185", margin: 0 }}>{err}</p>}
      </form>
    </main>
  );
}
