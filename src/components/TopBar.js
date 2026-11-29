import Link from "next/link";
import LogoutButton from "./LogoutButton";

export default function TopBar({ user }) {
  return (
    <header className="topbar">
      <Link href="/dashboard" className="logo">
        <img src="/icon.svg" alt="" width="26" height="26" /> StockLens
      </Link>
      {user && (
        <div className="who">
          <span className="name">{user.name}{user.firm ? ` · ${user.firm}` : ""}</span>
          <LogoutButton />
        </div>
      )}
    </header>
  );
}
