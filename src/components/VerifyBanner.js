"use client";
import { useState } from "react";

export default function VerifyBanner({ email }) {
  const [msg, setMsg] = useState("");
  async function resend() {
    const res = await fetch("/api/auth/verify", { method: "POST" });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? (d.mailConfigured ? "Sent! Check your inbox." : d.hosted ? "Email isn't switched on yet during testing. You can keep using StockLens." : "Link printed in the StockLens window (email isn't set up on this computer).") : d.error || "Failed");
  }
  return (
    <div className="verify-banner no-print">
      Please verify your email <strong>{email}</strong>.{" "}
      {msg ? <span>{msg}</span> : <button className="btn ghost sm" onClick={resend}>Resend link</button>}
    </div>
  );
}
