import { lazy, Suspense, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import TabBar from "@/components/TabBar";
import Omnibox from "@/components/Omnibox";
import MobileDock from "@/components/MobileDock";

const Auth = lazy(() => import("@/pages/Auth"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const Command = lazy(() => import("@/pages/Command"));
const ChessPlanner = lazy(() => import("@/pages/ChessPlanner"));
const Deliverables = lazy(() => import("@/pages/Deliverables"));
const Billing = lazy(() => import("@/pages/Billing"));
const PricingModal = lazy(() => import("@/components/PricingModal"));
const SecurityRecoveryModal = lazy(() => import("@/components/SecurityRecoveryModal"));

const Loading = () => (
  <div style={{ padding: 24 }} aria-label="Loading">
    <span className="dot" /><span className="dot" /><span className="dot" />
  </div>
);

const BILLING_NOTICE: Record<string, string> = {
  success: "Payment received. Your plan and credits update within a few seconds.",
  failed: "Payment failed. You were not charged.",
  cancelled: "Checkout cancelled.",
};

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [orgId, setOrgId] = useState<string | null | undefined>(undefined);
  const [pricing, setPricing] = useState(false);
  const [security, setSecurity] = useState(false);
  const [notice, setNotice] = useState(() => BILLING_NOTICE[new URLSearchParams(window.location.search).get("billing") ?? ""] ?? "");
  const tabs = useWorkspaceStore((s) => s.tabs);
  const activeId = useWorkspaceStore((s) => s.activeId);

  useEffect(() => {
    void supabase.auth.getSession().then((r) => setSession(r.data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setOrgId(undefined); return; }
    let live = true;
    void (async () => {
      const qs = new URLSearchParams(window.location.search);
      const invite = qs.get("invite") ?? localStorage.getItem("pending_invite");
      if (qs.has("invite") || qs.has("billing")) window.history.replaceState(null, "", window.location.pathname);
      if (invite) {
        const r = await supabase.rpc("accept_invite", { p_token: invite });
        localStorage.removeItem("pending_invite");
        if (!r.error) { if (live) setOrgId(r.data as string); return; }
        if (live) setNotice(r.error.message.includes("EMAIL_MISMATCH") ? "This invite was sent to a different email address." : "This invite is invalid or expired.");
      }
      const m = await supabase.from("organization_members").select("org_id").eq("user_id", session.user.id)
        .order("created_at").limit(1).maybeSingle();
      if (live) setOrgId((m.data?.org_id as string | undefined) ?? null);
    })();
    return () => { live = false; };
  }, [session]);

  if (session === undefined) return <Loading />;
  if (!session) return <Suspense fallback={<Loading />}><Auth /></Suspense>;
  if (orgId === undefined) return <Loading />;
  if (orgId === null) return <Suspense fallback={<Loading />}><Onboarding onDone={setOrgId} /></Suspense>;

  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!tab) return <Loading />;
  const signOut = (): void => { void supabase.auth.signOut(); };

  return (
    <div className="shell">
      <TabBar />
      <Omnibox onPricing={() => setPricing(true)} onSecurity={() => setSecurity(true)} />
      {notice && (
        <div role="status" style={{ padding: "8px 12px", background: "#0b1530", borderBottom: "1px solid var(--line)", display: "flex", justifyContent: "space-between" }}>
          <span>{notice}</span>
          <button style={{ background: "none", border: 0 }} aria-label="Dismiss" onClick={() => setNotice("")}>✕</button>
        </div>
      )}
      <main style={{ flex: 1, overflow: "auto" }}>
        <Suspense fallback={<Loading />}>
          {tab.kind === "command" && <Command />}
          {(tab.kind === "planner" || tab.kind === "task") && <ChessPlanner key={tab.id} tab={tab} orgId={orgId} userId={session.user.id} />}
          {tab.kind === "deliverables" && <Deliverables orgId={orgId} />}
          {tab.kind === "billing" && <Billing orgId={orgId} userId={session.user.id} onUpgrade={() => setPricing(true)} />}
        </Suspense>
      </main>
      <Suspense fallback={null}>
        {pricing && <PricingModal orgId={orgId} onClose={() => setPricing(false)} />}
        {security && <SecurityRecoveryModal onClose={() => setSecurity(false)} />}
      </Suspense>
      <MobileDock onPricing={() => setPricing(true)} onSecurity={() => setSecurity(true)} onSignOut={signOut} />
    </div>
  );
}
