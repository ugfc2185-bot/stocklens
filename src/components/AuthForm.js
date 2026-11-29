"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Waterfall from "./viz/Waterfall";

// Illustrative figures for the specimen panel
const SAMPLE = {
  physicalStock: 5168690, ineligibleStock: 843200, eligibleStock: 4325490, totalCreditors: 1330000, paidStock: 2995490,
  stockDP: 2246617.5, debtorDP: 885000, computedDP: 3131617.5, sanctionedLimit: 5000000, drawingPower: 3131617.5,
};
const SAMPLE_AUDIT = { stock_margin: 25, debtor_margin: 40, debtor_age_limit: 90, exclude_slow_moving: true };

export default function AuthForm({ mode, invite }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    if (invite) body.invite = invite.token;
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); return setError(data.error || "Something went wrong"); }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="auth-split">
      <div className="auth-pane">
        <div className="auth-card rise">
          <div className="brand"><img src="/icon.svg" alt="" width="30" height="30" style={{ borderRadius: 9 }} /> StockLens</div>
          <h1 className="display">{isRegister ? (invite ? <>Join <em>{invite.firm}</em></> : <>Set up your <em>firm</em></>) : <>Welcome <em>back</em>.</>}</h1>
          <p className="muted" style={{ marginTop: 0, marginBottom: 26 }}>
            {invite
              ? `You've been invited as ${invite.role === "partner" ? "a partner" : "an assistant"}.`
              : isRegister ? "Create your account. You'll be the partner for your firm." : "Log in to continue your stock audits."}
          </p>
          <form onSubmit={submit}>
            {isRegister && (
              <>
                <div><label htmlFor="name">Your name</label><input id="name" name="name" required autoComplete="name" /></div>
                {!invite && <div><label htmlFor="firm">CA firm name</label><input id="firm" name="firm" placeholder="Sharma & Co., Chartered Accountants" /></div>}
              </>
            )}
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" defaultValue={invite?.email || ""} readOnly={!!invite?.email} />
            </div>
            <div>
              <div className="row between" style={{ marginBottom: 6 }}>
                <label htmlFor="password" style={{ margin: 0 }}>Password</label>
                {!isRegister && <Link href="/forgot-password" className="small">Forgot?</Link>}
              </div>
              <input id="password" name="password" type="password" required minLength={isRegister ? 8 : undefined}
                autoComplete={isRegister ? "new-password" : "current-password"} />
              {isRegister && <div className="hint">At least 8 characters</div>}
            </div>
            {isRegister && (
              <label className="consent">
                <input type="checkbox" name="accept" required />
                <span>I agree to the <Link href="/terms" target="_blank">Terms of Use</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>.</span>
              </label>
            )}
            {error && <div className="error">{error}</div>}
            <button className="btn" disabled={busy}>
              {busy ? "One moment…" : isRegister ? (invite ? "Join firm" : "Create account") : "Log in"}
            </button>
          </form>
          <p className="small muted" style={{ marginTop: 22 }}>
            {isRegister ? <>Have an account? <Link href="/login">Log in</Link></> : <>New to StockLens? <Link href="/register">Create an account</Link></>}
          </p>
          <div className="legal-links" style={{ justifyContent: "flex-start" }}><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div>
        </div>
      </div>
      <aside className="auth-art" aria-hidden>
        <div className="quote">Count it once. <em>Prove it</em> to the bank.</div>
        <div className="specimen">
          <div className="row between" style={{ marginBottom: 12 }}>
            <span className="eyebrow" style={{ color: "rgba(233,241,237,.55)" }}>Drawing power · sample audit</span>
            <span className="mono" style={{ color: "var(--accent-3)", fontSize: "0.9rem" }}>₹31,31,617.50</span>
          </div>
          <Waterfall s={SAMPLE} audit={SAMPLE_AUDIT} compact />
        </div>
        <div className="points"><span>Geotagged evidence</span><span>Bank-format reports</span><span>Live Excel working</span></div>
      </aside>
    </div>
  );
}
