import Link from "next/link";
import LogoutButton from "./LogoutButton";
import VerifyBanner from "./VerifyBanner";

export default function TopBar({ user }) {
  return (
    <>
      <header className="topbar">
        <div className="row" style={{ gap: 22 }}>
          <Link href="/dashboard" className="logo">
            <img src="/icon.svg" alt="" width="26" height="26" /> StockLens
          </Link>
          {user && (
            <nav className="row nav" style={{ gap: 16 }}>
              <Link href="/dashboard">Audits</Link>
              <Link href="/team">Team</Link>
            </nav>
          )}
        </div>
        {user && (
          <div className="who">
            <span className="name">{user.name} · {user.role === "partner" ? "Partner" : "Assistant"}</span>
            <LogoutButton />
          </div>
        )}
      </header>
      {user && !user.email_verified_at && <VerifyBanner email={user.email} />}
    </>
  );
}
