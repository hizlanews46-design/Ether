import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { input, primary, ghost } from "@/lib/ui";

type Role = "owner" | "admin" | "member";
interface Member { user_id: string; email: string; role: Role; created_at: string }
interface Invite { id: string; email: string; role: Role; token: string; expires_at: string }
interface Sub { plan: string; currency: string; status: string; renews_at: string | null; monthly_credits: number }

const ERR: Record<string, string> = {
  SEAT_LIMIT: "Seat limit reached for your plan. Upgrade to add more teammates.",
  ALREADY_MEMBER: "That person is already a member.",
  INVALID_EMAIL: "Enter a valid email address.",
  FORBIDDEN: "You do not have permission to do that.",
};
const friendly = (m: string): string => Object.entries(ERR).find(([k]) => m.includes(k))?.[1] ?? m;

export default function Billing({ orgId, userId, onUpgrade }: { orgId: string; userId: string; onUpgrade: () => void }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");

  const load = useCallback(async () => {
    const [b, s, m, i] = await Promise.all([
      supabase.rpc("my_balance", { p_org: orgId }),
      supabase.from("subscriptions").select("plan,currency,status,renews_at,monthly_credits").eq("org_id", orgId).maybeSingle(),
      supabase.rpc("org_members", { p_org: orgId }),
      supabase.from("organization_invites").select("id,email,role,token,expires_at")
        .eq("org_id", orgId).is("accepted_at", null).gt("expires_at", new Date().toISOString()),
    ]);
    setBalance((b.data as number | null) ?? 0);
    setSub((s.data as Sub | null) ?? null);
    setMembers((m.data ?? []) as Member[]);
    setInvites((i.data ?? []) as Invite[]);
  }, [orgId]);

  useEffect(() => { void load(); }, [load]);

  const me = members.find((m) => m.user_id === userId);
  const canManage = me?.role === "owner" || me?.role === "admin";
  const isOwner = me?.role === "owner";

  const invite = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setMsg(""); setLink("");
    const r = await supabase.rpc("invite_member", { p_org: orgId, p_email: email.trim(), p_role: role });
    if (r.error) { setMsg(friendly(r.error.message)); return; }
    setLink(`${window.location.origin}/?invite=${r.data as string}`);
    setEmail("");
    await load();
  };

  const act = async (p: PromiseLike<{ error: { message: string } | null }>): Promise<void> => {
    const r = await p;
    setMsg(r.error ? friendly(r.error.message) : "");
    await load();
  };

  return (
    <section style={{ padding: 12, maxWidth: 900, margin: "0 auto", display: "grid", gap: 16 }}>
      <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 14, background: "var(--panel)" }}>
        <h2 style={{ marginTop: 0 }}>Billing</h2>
        <p style={{ margin: "4px 0" }}>Credits remaining: <b>{balance ?? "…"}</b></p>
        <p style={{ margin: "4px 0", color: "var(--mut)" }}>
          Plan: {sub?.plan ?? "free"} ({sub?.status ?? "active"}){sub?.renews_at ? ` · renews ${new Date(sub.renews_at).toLocaleDateString()}` : ""}
        </p>
        <button style={primary} onClick={onUpgrade}>Plans &amp; pricing</button>
      </div>

      <div style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 14, background: "var(--panel)", display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0 }}>Team</h2>
        {members.map((m) => (
          <div key={m.user_id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ flex: 1, minWidth: 160 }}>{m.email}</span>
            {isOwner && m.role !== "owner" ? (
              <select style={input} value={m.role} aria-label={`Role for ${m.email}`}
                onChange={(e) => void act(supabase.rpc("set_member_role", { p_org: orgId, p_user: m.user_id, p_role: e.target.value }))}>
                <option value="admin">admin</option><option value="member">member</option>
              </select>
            ) : <span style={{ color: "var(--mut)" }}>{m.role}</span>}
            {m.role !== "owner" && (canManage || m.user_id === userId) && (
              <button style={ghost} onClick={() => void act(supabase.rpc("remove_member", { p_org: orgId, p_user: m.user_id }))}>
                {m.user_id === userId ? "Leave" : "Remove"}
              </button>
            )}
          </div>
        ))}

        {canManage && (
          <form onSubmit={(e) => void invite(e)} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input style={{ ...input, flex: 1, minWidth: 200 }} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@company.com" />
            <select style={input} value={role} onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "member")} aria-label="Role">
              <option value="member">member</option>
              {isOwner && <option value="admin">admin</option>}
            </select>
            <button style={primary}>Create invite</button>
          </form>
        )}

        {link && (
          <div role="status" style={{ display: "grid", gap: 6 }}>
            <small style={{ color: "var(--mut)" }}>Share this single-use link with the invitee. It works only for the invited email and expires in 7 days.</small>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...input, flex: 1 }} readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
              <button style={ghost} onClick={() => void navigator.clipboard.writeText(link)}>Copy</button>
            </div>
          </div>
        )}

        {invites.length > 0 && (
          <div style={{ display: "grid", gap: 6 }}>
            <strong style={{ fontSize: 13 }}>Pending invites</strong>
            {invites.map((v) => (
              <div key={v.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ flex: 1 }}>{v.email} · {v.role}</span>
                <button style={ghost} onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/?invite=${v.token}`)}>Copy link</button>
                {canManage && <button style={ghost} onClick={() => void act(supabase.rpc("revoke_invite", { p_invite: v.id }))}>Revoke</button>}
              </div>
            ))}
          </div>
        )}
        {msg && <p role="alert" style={{ color: "#fb7185", margin: 0 }}>{msg}</p>}
      </div>
    </section>
  );
}
