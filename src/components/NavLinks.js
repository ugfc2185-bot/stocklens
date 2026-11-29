"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLinks() {
  const path = usePathname();
  const on = (p) => (path === p || path.startsWith(p + "/") || (p === "/dashboard" && path.startsWith("/audits")) ? "page" : undefined);
  return (
    <nav className="nav">
      <Link href="/dashboard" aria-current={on("/dashboard")}>Audits</Link>
      <Link href="/team" aria-current={on("/team")}>Team</Link>
    </nav>
  );
}
