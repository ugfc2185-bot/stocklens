import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { loadAuditBundle } from "@/lib/bundle";
import { computeDrawingPower, fmt } from "@/lib/dp";
import TopBar from "@/components/TopBar";
import { compactINR, pct } from "@/lib/format";

export const metadata = { title: "Audits — StockLens" };
export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }) {
  const { mine } = await searchParams;
  const user = await getUser();
  if (!user) redirect("/login");

  const audits = await query(
    `SELECT a.*, u.name AS assigned_name FROM audits a LEFT JOIN users u ON u.id = a.assigned_to
      WHERE a.firm_id = $1 ${mine ? "AND a.assigned_to = $2" : ""} ORDER BY a.updated_at DESC`,
    mine ? [user.firm_id, user.id] : [user.firm_id]
  );
  const rows = await Promise.all(
    audits.map(async (a) => {
      const bundle = await loadAuditBundle(a.id, { withImages: false });
      const { summary, flags } = computeDrawingPower(a, bundle);
      return { a, summary, high: flags.filter((f) => f.level === "high").length, photos: bundle.photos.length, items: bundle.stock.length };
    })
  );

  const irregular = rows.filter((r) => r.summary.excessDrawing > 0).length;
  const drafts = rows.filter((r) => r.a.status === "draft").length;
  const totalDP = rows.reduce((t, r) => t + r.summary.drawingPower, 0);
  const totalShort = rows.reduce((t, r) => t + Math.max(0, r.summary.excessDrawing), 0);
  const totalHigh = rows.reduce((t, r) => t + r.high, 0);
  const hour = new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" });
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <TopBar user={user} />
      <main className="container">
        <header className="page-head rise">
          <div>
            <div className="eyebrow">{user.firm}</div>
            <h1 className="display">{greet}, <em>{user.name.split(" ")[0]}</em>.</h1>
            <div className="muted">{drafts ? `${drafts} audit${drafts > 1 ? "s" : ""} in progress` : "Nothing in progress"}{irregular ? ` · ${irregular} with a DP shortfall` : ""}</div>
          </div>
          <Link href="/audits/new" className="btn" style={{ height: 42, padding: "0 18px" }}>+ New audit</Link>
        </header>

        {rows.length > 0 && (
          <section className="portfolio rise" style={{ "--i": 1 }}>
            <div><div className="eyebrow">Audits</div><div className="v">{rows.length}<small>{drafts} open</small></div></div>
            <div><div className="eyebrow">Drawing power assessed</div><div className="v">{compactINR(totalDP)}</div></div>
            <div><div className="eyebrow">Shortfall across accounts</div><div className={`v ${totalShort > 0 ? "bad" : ""}`}>{compactINR(totalShort)}</div></div>
            <div><div className="eyebrow">Critical exceptions</div><div className={`v ${totalHigh ? "bad" : ""}`}>{totalHigh}</div></div>
          </section>
        )}

        <div className="row between mb rise" style={{ "--i": 2 }}>
          <div className="filters">
            <Link href="/dashboard" className={mine ? "" : "on"}>All firm audits</Link>
            <Link href="/dashboard?mine=1" className={mine ? "on" : ""}>Assigned to me</Link>
          </div>
          <span className="small muted">Sorted by last activity</span>
        </div>

        {rows.length === 0 ? (
          <div className="card empty rise" style={{ "--i": 2 }}>
            <div className="display">{mine ? "Nothing assigned to you" : "Your first audit starts here"}</div>
            <p>Add the borrower, record stock on-site, and StockLens works out the drawing power as you go.</p>
            <Link href="/audits/new" className="btn">Start an audit</Link>
          </div>
        ) : (
          <div className="audit-list">
            {rows.map(({ a, summary: s, high, photos, items }, i) => {
              const max = Math.max(s.outstanding, s.drawingPower, 1);
              return (
                <Link key={a.id} href={`/audits/${a.id}`} className="audit-row rise" style={{ "--i": i + 3 }}>
                  <div>
                    <div className="name">
                      {a.borrower_name}
                      <span className={`badge ${a.status === "final" ? "green" : "grey"}`}>{a.status === "final" ? "Final" : "Draft"}</span>
                      {high > 0 && <span className="badge red">{high} critical</span>}
                    </div>
                    <div className="meta">
                      {a.bank_name}{a.branch ? `, ${a.branch}` : ""} · {new Date(a.inspection_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {items} items · {photos} photos{a.assigned_name ? ` · ${a.assigned_name}` : ""}
                    </div>
                  </div>
                  <div>
                    <div className="mini" style={{ "--i": i }}>
                      <div className="f" style={{ width: `${(s.drawingPower / max) * 100}%` }} />
                      {s.excessDrawing > 0 && <div className="g" style={{ left: `${(s.drawingPower / max) * 100}%`, width: `${(s.excessDrawing / max) * 100}%` }} />}
                      <div className="m" style={{ left: `calc(${(s.outstanding / max) * 100}% - 1px)` }} />
                    </div>
                    <div className="mini-cap">
                      <span>Covers <b>{pct(s.drawingPower, s.outstanding) > 999 ? "999+" : pct(s.drawingPower, s.outstanding)}%</b> of O/s</span>
                      {s.excessDrawing > 0 ? <span className="bad">−{compactINR(s.excessDrawing)}</span> : <span>+{compactINR(-s.excessDrawing)}</span>}
                    </div>
                  </div>
                  <div className="dp">
                    <div className="eyebrow">Drawing power</div>
                    <b>₹{fmt(s.drawingPower)}</b>
                  </div>
                  <span className="chev" aria-hidden>→</span>
                </Link>
              );
            })}
          </div>
        )}
        <div className="legal-links" style={{ marginTop: 60 }}><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div>
      </main>
    </>
  );
}
