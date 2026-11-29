import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { loadAuditBundle } from "@/lib/bundle";
import { computeDrawingPower, fmt } from "@/lib/dp";
import TopBar from "@/components/TopBar";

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
      return { a, summary, high: flags.filter((f) => f.level === "high").length, photos: bundle.photos.length };
    })
  );

  const irregular = rows.filter((r) => r.summary.excessDrawing > 0).length;
  const drafts = rows.filter((r) => r.a.status === "draft").length;

  return (
    <>
      <TopBar user={user} />
      <main className="container">
        <div className="row between mb">
          <div>
            <h1>Stock audits</h1>
            <div className="muted small">{rows.length} audits · {drafts} in progress · {irregular} with DP shortfall</div>
            <div className="row small mt" style={{ gap: 6 }}>
              <Link href="/dashboard" className={`badge ${mine ? "grey" : "blue"}`}>All firm audits</Link>
              <Link href="/dashboard?mine=1" className={`badge ${mine ? "blue" : "grey"}`}>Assigned to me</Link>
            </div>
          </div>
          <Link href="/audits/new" className="btn">+ New audit</Link>
        </div>

        {rows.length === 0 ? (
          <div className="card empty">
            <h2>No audits yet</h2>
            <p>Create your first stock audit — add the borrower, record stock on-site, and the drawing power is worked out for you.</p>
            <Link href="/audits/new" className="btn">Start an audit</Link>
          </div>
        ) : (
          <div className="audit-list">
            {rows.map(({ a, summary, high, photos }) => (
              <Link key={a.id} href={`/audits/${a.id}`} className="card audit-item" style={{ color: "inherit", textDecoration: "none" }}>
                <div>
                  <div className="row" style={{ gap: 8 }}>
                    <strong>{a.borrower_name}</strong>
                    <span className={`badge ${a.status === "final" ? "green" : "grey"}`}>{a.status === "final" ? "Final" : "Draft"}</span>
                    {summary.excessDrawing > 0 && <span className="badge red">Shortfall ₹{fmt(summary.excessDrawing)}</span>}
                    {high > 0 && <span className="badge amber">{high} red flag{high > 1 ? "s" : ""}</span>}
                  </div>
                  <div className="meta">
                    {a.bank_name}{a.branch ? `, ${a.branch}` : ""} · Inspected {a.inspection_date} · {photos} photo{photos === 1 ? "" : "s"}
                    {a.assigned_name ? ` · 👤 ${a.assigned_name}` : ""}
                  </div>
                </div>
                <div className="right">
                  <div className="small muted">Drawing power</div>
                  <div style={{ fontWeight: 750, fontSize: "1.1rem" }}>₹{fmt(summary.drawingPower)}</div>
                  <div className="small muted">Limit ₹{fmt(a.sanctioned_limit)} · O/s ₹{fmt(a.outstanding)}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
