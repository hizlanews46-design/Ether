import { useEffect, useState } from "react";
import { X, Check } from "lucide-react";
import { PLANS, fmt, type Currency } from "@/lib/plans";
import { startCheckout } from "@/lib/billing";
import { input, primary } from "@/lib/ui";

const errorText: Record<string, string> = {
  forbidden: "Only an owner or admin can change the plan.",
  invalid_phone: "Enter a valid Bangladesh mobile number (e.g. 01XXXXXXXXX).",
  rate_limited: "Too many attempts. Please wait a minute.",
};

export default function PricingModal({ orgId, onClose }: { orgId: string; onClose: () => void }) {
  const [currency, setCurrency] = useState<Currency>(
    Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Dhaka" ? "BDT" : "USD",
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = async (plan: "pro" | "business"): Promise<void> => {
    setErr("");
    setBusy(plan);
    try {
      const url = await startCheckout({ orgId, plan, currency, name: name.trim() || undefined, phone: phone.trim() || undefined });
      window.location.assign(url);
    } catch (e) {
      setErr(errorText[e instanceof Error ? e.message : ""] ?? "Checkout is unavailable right now. Please try again.");
      setBusy("");
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Plans and pricing" onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "#000a", display: "grid", placeItems: "center", zIndex: 50, padding: 12 }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 16, padding: 20, width: "min(920px,100%)", maxHeight: "92dvh", overflow: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>Plans &amp; pricing</h2>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div role="group" aria-label="Currency" style={{ display: "flex", border: "1px solid var(--line)", borderRadius: 9999 }}>
              {(["USD", "BDT"] as Currency[]).map((c) => (
                <button key={c} aria-pressed={currency === c} onClick={() => setCurrency(c)}
                  style={{ padding: "4px 14px", borderRadius: 9999, border: 0, background: currency === c ? "var(--acc)" : "none", color: currency === c ? "#062" : "inherit" }}>
                  {c === "USD" ? "$ USD" : "৳ BDT"}
                </button>
              ))}
            </div>
            <button aria-label="Close" onClick={onClose} style={{ background: "none", border: 0 }}><X /></button>
          </div>
        </div>

        {currency === "BDT" && (
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", marginTop: 12 }}>
            <input style={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" />
            <input style={input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="bKash / mobile number" inputMode="tel" autoComplete="tel" />
            <small style={{ gridColumn: "1 / -1", color: "var(--mut)" }}>
              BDT plans are paid via SSLCommerz (cards, bKash, Nagad and bank channels) and cover 30 days per payment.
            </small>
          </div>
        )}

        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", marginTop: 16 }}>
          {PLANS.map((p) => (
            <div key={p.id} style={{ border: `1px solid ${p.featured ? "var(--acc)" : "var(--line)"}`, borderRadius: 14, padding: 16, background: "var(--panel)" }}>
              <h3 style={{ margin: 0 }}>{p.name}</h3>
              <div style={{ fontSize: 28, fontWeight: 600, margin: "8px 0" }}>
                {p.price[currency] === 0 ? (currency === "USD" ? "$0" : "৳0") : fmt(currency, p.price[currency])}
                <span style={{ fontSize: 13, color: "var(--mut)" }}>/mo</span>
              </div>
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: 6, fontSize: 13 }}>
                {p.perks.map((k) => <li key={k}><Check size={13} color="#6ee7d8" /> {k}</li>)}
              </ul>
              {p.id === "free" ? (
                <button disabled style={{ ...primary, width: "100%", opacity: 0.5 }}>Included</button>
              ) : (
                <button style={{ ...primary, width: "100%" }} disabled={busy !== ""} onClick={() => void pick(p.id as "pro" | "business")}>
                  {busy === p.id ? "Redirecting…" : "Upgrade"}
                </button>
              )}
            </div>
          ))}
        </div>
        {err && <p role="alert" style={{ color: "#fb7185" }}>{err}</p>}
      </div>
    </div>
  );
}
