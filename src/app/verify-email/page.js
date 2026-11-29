import Link from "next/link";
import { one } from "@/lib/db";
import { consumeUserToken } from "@/lib/tokens";

export const metadata = { title: "Verify email — StockLens" };
export const dynamic = "force-dynamic";

export default async function VerifyEmail({ searchParams }) {
  const { token } = await searchParams;
  const userId = await consumeUserToken(token, "verify");
  if (userId) await one("UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = $1", [userId]);

  return (
    <div className="auth-pane" style={{ minHeight: "100vh" }}>
      <div className="card auth-card rise" style={{ textAlign: "center", padding: 30 }}>
        <div className="brand" style={{ justifyContent: "center" }}><img src="/icon.svg" alt="" width="30" height="30" style={{ borderRadius: 9 }} /> StockLens</div>
        {userId ? (
          <>
            <h2 style={{ marginTop: 16 }}>Email verified ✓</h2>
            <p className="muted">Thanks. Your email address is confirmed.</p>
          </>
        ) : (
          <>
            <h2 style={{ marginTop: 16 }}>Link not valid</h2>
            <p className="muted">This verification link has expired or was already used. Log in and send a new one from the banner at the top.</p>
          </>
        )}
        <Link href="/dashboard" className="btn">Go to StockLens</Link>
      </div>
    </div>
  );
}
