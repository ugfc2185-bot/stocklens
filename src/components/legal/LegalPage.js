import Link from "next/link";
import { SITE } from "@/lib/site";

export default function LegalPage({ title, intro, children }) {
  return (
    <div className="legal-wrap">
      <header className="legal-top">
        <Link href="/" className="logo"><img src="/icon.svg" alt="" width="26" height="26" style={{ borderRadius: 8 }} /> {SITE.product}</Link>
        <nav className="row small" style={{ gap: 16 }}>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/login">Log in</Link>
        </nav>
      </header>
      <article className="legal">
        <div className="eyebrow">{SITE.product} by {SITE.operator}</div>
        <h1 className="display">{title}</h1>
        <p className="muted small">Last updated {SITE.lastUpdated}</p>
        {intro && <p className="lead">{intro}</p>}
        {children}
        <hr />
        <p className="small muted">
          Questions about this page: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
        </p>
      </article>
    </div>
  );
}
