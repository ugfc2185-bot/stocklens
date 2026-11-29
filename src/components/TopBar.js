import Link from "next/link";
import LogoutButton from "./LogoutButton";
import VerifyBanner from "./VerifyBanner";
import NavLinks from "./NavLinks";
import { initials } from "@/lib/format";

export default function TopBar({ user }) {
  return (
    <>
      <header className="topbar">
        <div className="row" style={{ gap: 26 }}>
          <Link href="/dashboard" className="logo">
            <img src="/icon.svg" alt="" width="28" height="28" className="mark" /> StockLens
          </Link>
          {user && <NavLinks />}
        </div>
        {user && (
          <div className="who">
            <div className="name" style={{ textAlign: "right", lineHeight: 1.25 }}>
              <div style={{ color: "var(--ink)", fontWeight: 600 }}>{user.name}</div>
              <div className="role-chip">{user.role === "partner" ? "Partner" : "Assistant"} · {user.firm}</div>
            </div>
            <span className="avatar" aria-hidden>{initials(user.name)}</span>
            <LogoutButton />
          </div>
        )}
      </header>
      {user && !user.email_verified_at && <VerifyBanner email={user.email} />}
    </>
  );
}
