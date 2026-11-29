"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get("password") !== f.get("confirm")) return setError("Passwords don't match");
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password: f.get("password") }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error || "Something went wrong");
    router.push("/dashboard");
    router.refresh();
  }

  if (!token) return <div className="error">Missing reset token. <Link href="/forgot-password">Request a new link</Link>.</div>;
  return (
    <form onSubmit={submit}>
      <label htmlFor="password">New password</label>
      <input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
      <label htmlFor="confirm" className="mt">Confirm new password</label>
      <input id="confirm" name="confirm" type="password" minLength={8} required autoComplete="new-password" />
      {error && <div className="error mt">{error}</div>}
      <button className="btn mt"  disabled={busy}>
        {busy ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}

export default function ResetPassword() {
  return (
    <div className="auth-pane" style={{ minHeight: "100vh" }}>
      <div className="card auth-card rise" style={{ padding: 30 }}>
        <div className="brand"><img src="/icon.svg" alt="" width="30" height="30" style={{ borderRadius: 9 }} /> StockLens</div>
        <h1 className="display" style={{ fontSize: "2.2rem" }}>Choose a new <em>password</em></h1>
        <Suspense fallback={null}><ResetForm /></Suspense>
        <p className="small" style={{ textAlign: "center", marginBottom: 0 }}><Link href="/login">Back to log in</Link></p>
      </div>
    </div>
  );
}
