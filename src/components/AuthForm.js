"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AuthForm({ mode }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Something went wrong");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div className="brand">StockLens</div>
        <p className="muted small" style={{ marginTop: 0 }}>
          Bank stock audits — verification, drawing power and report in one place.
        </p>
        <form onSubmit={submit}>
          {isRegister && (
            <>
              <div><label htmlFor="name">Your name</label><input id="name" name="name" required autoComplete="name" /></div>
              <div><label htmlFor="firm">CA firm (optional)</label><input id="firm" name="firm" /></div>
            </>
          )}
          <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
          <div>
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required minLength={isRegister ? 8 : undefined}
              autoComplete={isRegister ? "new-password" : "current-password"} />
            {isRegister && <div className="hint">At least 8 characters</div>}
          </div>
          {error && <div className="error">{error}</div>}
          <button className="btn" style={{ width: "100%", justifyContent: "center" }} disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
          </button>
        </form>
        <p className="small muted" style={{ textAlign: "center", marginBottom: 0 }}>
          {isRegister ? <>Have an account? <Link href="/login">Log in</Link></> : <>New here? <Link href="/register">Create an account</Link></>}
        </p>
      </div>
    </div>
  );
}
