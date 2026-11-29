import AuthForm from "@/components/AuthForm";
import { findInvite } from "@/lib/tokens";

export const metadata = { title: "Create account — StockLens" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }) {
  const { invite: token } = await searchParams;
  let invite = null;
  if (token) {
    const row = await findInvite(token);
    if (!row) {
      return (
        <div className="auth-pane" style={{ minHeight: "100vh" }}>
          <div className="card auth-card rise" style={{ padding: 30 }}>
            <div className="brand" style={{ justifyContent: "center" }}><img src="/icon.svg" alt="" width="30" height="30" style={{ borderRadius: 9 }} /> StockLens</div>
            <div className="error mt">This invite link is invalid or has expired. Ask your partner to send a new one.</div>
          </div>
        </div>
      );
    }
    invite = { token, firm: row.firm_name, role: row.role, email: row.email };
  }
  return <AuthForm mode="register" invite={invite} />;
}
