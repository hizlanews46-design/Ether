import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { input } from "@/lib/ui";

interface Row { id: string; title: string; version: number; created_at: string; body: string }

export default function Deliverables({ orgId }: { orgId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      void (async () => {
        let query = supabase.from("deliverables").select("id,title,version,created_at,body")
          .eq("org_id", orgId).order("created_at", { ascending: false }).limit(50);
        const term = q.replace(/[,()%*\\]/g, " ").trim();
        if (term) query = query.or(`title.ilike.%${term}%,body.ilike.%${term}%`);
        const { data } = await query;
        setRows((data ?? []) as Row[]);
      })();
    }, 250);
    return () => clearTimeout(timer);
  }, [q, orgId]);

  return (
    <section style={{ padding: 12, maxWidth: 900, margin: "0 auto", display: "grid", gap: 8 }}>
      <input style={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search deliverables…" aria-label="Search deliverables" />
      {rows.length === 0 && <p style={{ color: "var(--mut)" }}>No deliverables yet. Completed missions are saved here automatically.</p>}
      {rows.map((r) => (
        <details key={r.id} style={{ padding: 10, border: "1px solid var(--line)", borderRadius: 10 }}>
          <summary>{r.title} <small style={{ color: "var(--mut)" }}>v{r.version} · {new Date(r.created_at).toLocaleDateString()}</small></summary>
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{r.body}</pre>
        </details>
      ))}
    </section>
  );
}
