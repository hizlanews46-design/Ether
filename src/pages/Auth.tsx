import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { Logo } from "@/components/Logo";
import { input, primary } from "@/lib/ui";

export default function Auth() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setErr("");
    const invite = new URLSearchParams(window.location.search).get("invite");
    if (invite) localStorage.setItem("pending_invite", invite);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    if (error) setErr(error.message);
    else setSent(true);
  };

  return (
    <main style={{ height: "100dvh", display: "grid", placeItems: "center", padding: 16 }}>
      <form onSubmit={(e) => void submit(e)} style={{ width: "min(380px,100%)", display: "grid", gap: 12 }}>
        <Logo size={40} />
        <h1 style={{ margin: 0 }}>Aether Desk</h1>
        {sent ? (
          <p>Check your inbox for a sign-in link.</p>
        ) : (
          <>
            <input style={input} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
            <button style={primary}>Send magic link</button>
            {err && <p role="alert" style={{ color: "#fb7185", margin: 0 }}>{err}</p>}
          </>
        )}
      </form>
    </main>
  );
}
