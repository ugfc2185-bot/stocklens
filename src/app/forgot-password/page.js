"use client";
import { useState } from "react";
import Link from "next/link";

export default function ForgotPassword() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: new FormData(e.currentTarget).get("email") }),
    });
    setState(await res.json().catch(() => ({ error: "Something went wrong" })));
    setBusy(false);
  }

  return (
    <div className="auth-pane" style={{ minHeight: "100vh" }}>
      <div className="card auth-card rise" style={{ padding: 30 }}>
        <div className="brand"><img src="/icon.svg" alt="" width="30" height="30" style={{ borderRadius: 9 }} /> StockLens</div>
        <h1 className="display" style={{ fontSize: "2.2rem" }}>Reset your <em>password</em></h1>
        {state?.ok ? (
          <>
            <p className="ok">If an account exists for that email, a reset link is on its way. It works for 1 hour.</p>
            {!state.mailConfigured && (
              <p className="small muted">
                {state.hosted
                  ? "Email sending isn't switched on yet during testing, so no email will arrive. Please contact the person who invited you to StockLens."
                  : "Email sending isn't set up on this computer, so the link was printed in the StockLens window (the black window running the app). Copy it from there into your browser."}
              </p>
            )}
          </>
        ) : (
          <form onSubmit={submit}>
            <p className="muted small" style={{ marginTop: 0 }}>Enter your email and we&apos;ll send you a link to choose a new password.</p>
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" />
            {state?.error && <div className="error mt">{state.error}</div>}
            <button className="btn mt"  disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="small" style={{ textAlign: "center", marginBottom: 0 }}><Link href="/login">Back to log in</Link></p>
      </div>
    </div>
  );
}
