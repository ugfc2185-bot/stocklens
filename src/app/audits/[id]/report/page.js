import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { ownedAudit } from "@/lib/api";
import { loadAuditBundle } from "@/lib/bundle";
import { computeDrawingPower, fmt } from "@/lib/dp";
import DPBreakdown from "@/components/DPBreakdown";
import PrintButton from "./PrintButton";
import { formatFor, CHECKLIST } from "@/lib/formats";
import { one } from "@/lib/db";

export const metadata = { title: "Stock Audit Report — StockLens" };
export const dynamic = "force-dynamic";

const CONDITION = { good: "Good", slow: "Slow-moving", obsolete: "Obsolete", damaged: "Damaged" };
const d = (v) => (v ? new Date(v + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");

export default async function Report({ params }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const audit = await ownedAudit(id, user);
  if (!audit) notFound();
  const bundle = await loadAuditBundle(audit.id);
  const { stock, debtors, summary: s, flags } = computeDrawingPower(audit, bundle);
  const categories = Object.entries(s.byCategory);
  const fmtx = formatFor(audit.report_format);
  const answers = audit.checklist || {};
  const ANS = { yes: "Yes", no: "No", na: "N/A" };
  const finaliser = audit.finalised_by ? await one("SELECT name FROM users WHERE id = $1", [audit.finalised_by]) : null;

  return (
    <>
      <div className="print-bar no-print">
        <Link href={`/audits/${audit.id}`} className="btn light">← Back to audit</Link>
        <PrintButton />
      </div>
      <article className="report">
        {audit.status !== "final" && (
          <p className="no-print" style={{ background: "#fff4e0", padding: 8, borderRadius: 6 }}>
            Draft report — finalise the audit before issuing it to the bank.
          </p>
        )}
        <h1>{fmtx.title}</h1>
        <p style={{ textAlign: "center", marginTop: 0, fontSize: 11 }}>{fmtx.name} format</p>
        <p>To,<br />{fmtx.addressee(audit)}</p>
        <p>{fmtx.intro({ ...audit, inspection_date: d(audit.inspection_date) })}</p>

        <h2>1. {fmtx.sections.particulars}</h2>
        <table className="kv">
          <tbody>
            <tr><td>Name of borrower</td><td>{audit.borrower_name}</td></tr>
            <tr><td>Address of godown / unit inspected</td><td>{audit.borrower_address || "—"}</td></tr>
            <tr><td>Account number</td><td>{audit.account_no || "—"}</td></tr>
            <tr><td>Nature of facility</td><td>{audit.facility}</td></tr>
            <tr><td>Sanctioned limit</td><td>₹{fmt(audit.sanctioned_limit)}</td></tr>
            <tr><td>Outstanding as on date of inspection</td><td>₹{fmt(audit.outstanding)}</td></tr>
            <tr><td>Date of inspection</td><td>{d(audit.inspection_date)}</td></tr>
            <tr><td>Stock statement considered (date)</td><td>{d(audit.stock_statement_date)}</td></tr>
            <tr><td>Margin stipulated</td><td>Stock {audit.stock_margin}% · Book debts {audit.debtor_margin}% (up to {audit.debtor_age_limit} days)</td></tr>
          </tbody>
        </table>

        <h2>2. Summary of physical verification</h2>
        <table>
          <thead>
            <tr><th>Category</th><th className="num">Book value (₹)</th><th className="num">Physical value (₹)</th><th className="num">Eligible for DP (₹)</th></tr>
          </thead>
          <tbody>
            {categories.map(([c, v]) => (
              <tr key={c}><td>{c}</td><td className="num">{fmt(v.book)}</td><td className="num">{fmt(v.physical)}</td><td className="num">{fmt(v.eligible)}</td></tr>
            ))}
            <tr className="total"><td>Total</td><td className="num">{fmt(s.bookStock)}</td><td className="num">{fmt(s.physicalStock)}</td><td className="num">{fmt(s.eligibleStock)}</td></tr>
            {audit.declared_stock > 0 && (
              <tr><td>As per borrower&apos;s stock statement</td><td className="num" colSpan={3}>{fmt(audit.declared_stock)}</td></tr>
            )}
          </tbody>
        </table>

        <h2>3. Item-wise stock verification</h2>
        <table>
          <thead>
            <tr>
              <th>#</th><th>Description</th><th>Unit</th><th className="num">Book qty</th><th className="num">Physical qty</th>
              <th className="num">Rate</th><th className="num">Value (₹)</th><th>Condition</th><th>Location</th>
            </tr>
          </thead>
          <tbody>
            {stock.length === 0 && <tr><td colSpan={9}>No stock items recorded.</td></tr>}
            {stock.map((r, i) => (
              <tr key={r.id}>
                <td>{i + 1}</td><td>{r.description}</td><td>{r.unit}</td>
                <td className="num">{r.book_qty}</td><td className="num">{r.physical_qty}</td>
                <td className="num">{fmt(r.rate)}</td><td className="num">{fmt(r.physicalValue)}</td>
                <td>{CONDITION[r.effectiveCondition]}{r.autoSlow ? "*" : ""}</td><td>{r.location || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {stock.some((r) => r.autoSlow) && <p style={{ fontSize: 11 }}>* No movement for more than {audit.slow_moving_days} days.</p>}

        <h2>4. Book debts — ageing</h2>
        <table>
          <thead><tr><th>Age</th>{Object.keys(s.ageing).map((k) => <th key={k} className="num">{k}</th>)}<th className="num">Total</th></tr></thead>
          <tbody>
            <tr><td>Amount (₹)</td>{Object.values(s.ageing).map((v, i) => <td key={i} className="num">{fmt(v)}</td>)}<td className="num">{fmt(s.totalDebtors)}</td></tr>
          </tbody>
        </table>
        {debtors.length > 0 && (
          <table>
            <thead><tr><th>#</th><th>Party</th><th>Invoice date</th><th className="num">Age (days)</th><th className="num">Amount (₹)</th><th>Eligible</th></tr></thead>
            <tbody>
              {debtors.map((r, i) => (
                <tr key={r.id}>
                  <td>{i + 1}</td><td>{r.party}</td><td>{d(r.invoice_date)}</td>
                  <td className="num">{r.ageDays ?? "—"}</td><td className="num">{fmt(r.amount)}</td><td>{r.eligible ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h2>5. Trade creditors</h2>
        <table>
          <thead><tr><th>#</th><th>Supplier</th><th className="num">Amount (₹)</th></tr></thead>
          <tbody>
            {bundle.creditors.length === 0 && <tr><td colSpan={3}>Nil.</td></tr>}
            {bundle.creditors.map((r, i) => <tr key={r.id}><td>{i + 1}</td><td>{r.party}</td><td className="num">{fmt(r.amount)}</td></tr>)}
            <tr className="total"><td colSpan={2}>Total</td><td className="num">{fmt(s.totalCreditors)}</td></tr>
          </tbody>
        </table>

        <h2>6. Drawing power computation</h2>
        <DPBreakdown s={s} audit={audit} />

        <h2>7. Insurance</h2>
        <table className="kv">
          <tbody>
            <tr><td>Stock insurance cover</td><td>₹{fmt(audit.insurance_amount)}</td></tr>
            <tr><td>Policy valid up to</td><td>{d(audit.insurance_expiry)}</td></tr>
            <tr><td>Adequacy vs physical stock</td><td>{audit.insurance_amount >= s.physicalStock ? "Adequate" : "Inadequate"}</td></tr>
          </tbody>
        </table>

        <h2>8. Exceptions noted</h2>
        {flags.length ? (
          <ol>{flags.map((f, i) => <li key={i}>{f.text}</li>)}</ol>
        ) : (
          <p>No exceptions noted.</p>
        )}

        <h2>9. {fmtx.sections.checklist}</h2>
        <table>
          <thead><tr><th style={{ width: 28 }}>#</th><th>Point</th><th style={{ width: 60 }}>Reply</th><th>Remarks</th></tr></thead>
          <tbody>
            {fmtx.checklist.map((k, i) => (
              <tr key={k}>
                <td>{i + 1}</td><td>{CHECKLIST[k]}</td>
                <td>{ANS[answers[k]?.answer] || "—"}</td><td>{answers[k]?.remark || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>10. {fmtx.sections.observations}</h2>
        <div className="obs">{audit.observations || "—"}</div>

        <h2>11. Certificate</h2>
        <p>{fmtx.certificate}</p>

        {bundle.photos.length > 0 && (
          <>
            <h2>12. Photographic evidence</h2>
            <div className="photos">
              {bundle.photos.map((p) => (
                <figure key={p.id}>
                  <img src={p.image_data} alt={p.caption || "Audit photo"} />
                  <figcaption>
                    <strong>{p.caption}</strong><br />
                    {new Date(p.taken_at).toLocaleString("en-IN")}
                    {p.lat != null && <><br />GPS {p.lat.toFixed(5)}, {p.lng.toFixed(5)}</>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </>
        )}

        <div className="sign">
          <div>
            Place: ____________<br />
            Date: {d(audit.inspection_date)}
          </div>
          <div style={{ textAlign: "right" }}>
            <br /><br />
            ______________________<br />
            {audit.auditor_name || user.name}<br />
            UDIN: {audit.udin || "____________________"}
            {finaliser && <><br /><span style={{ fontSize: 10 }}>Finalised by {finaliser.name} on {new Date(audit.finalised_at).toLocaleDateString("en-IN")}</span></>}
          </div>
        </div>
      </article>
    </>
  );
}
