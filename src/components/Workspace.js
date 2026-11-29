"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { computeDrawingPower, fmt, money, AGE_BUCKETS } from "@/lib/dp";
import { CATEGORIES } from "@/lib/fields";
import AuditForm from "./AuditForm";
import ItemTable from "./ItemTable";
import Photos from "./Photos";
import DPBreakdown from "./DPBreakdown";
import Checklist from "./Checklist";
import { formatFor } from "@/lib/formats";

const CONDITION_OPTS = [
  { value: "good", label: "Good" },
  { value: "slow", label: "Slow-moving" },
  { value: "obsolete", label: "Obsolete" },
  { value: "damaged", label: "Damaged" },
];

const STOCK_COLS = [
  { key: "description", label: "Item", required: true, placeholder: "e.g. TMT bars 12mm" },
  { key: "category", label: "Category", type: "select", options: CATEGORIES },
  { key: "unit", label: "Unit", placeholder: "MT / Nos / Kg" },
  { key: "book_qty", label: "Book qty", type: "number" },
  { key: "physical_qty", label: "Physical qty", type: "number" },
  { key: "rate", label: "Rate (₹)", type: "number" },
  { key: "last_movement_date", label: "Last movement", type: "date" },
  { key: "condition", label: "Condition", type: "select", options: CONDITION_OPTS, render: (r) => condBadge(r) },
  { key: "location", label: "Location", placeholder: "Godown / rack" },
];
const DEBTOR_COLS = [
  { key: "party", label: "Party", required: true },
  { key: "amount", label: "Amount (₹)", type: "number" },
  { key: "invoice_date", label: "Invoice date", type: "date" },
];
const CREDITOR_COLS = [
  { key: "party", label: "Supplier", required: true },
  { key: "amount", label: "Amount (₹)", type: "number" },
];

const condBadge = (r) => {
  const map = { good: "green", slow: "amber", obsolete: "red", damaged: "red" };
  const label = CONDITION_OPTS.find((o) => o.value === r.effectiveCondition)?.label;
  return <span className={`badge ${map[r.effectiveCondition]}`}>{label}{r.autoSlow ? " (auto)" : ""}</span>;
};

export default function Workspace({ id }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");

  const load = useCallback(async () => {
    try {
      setData(await api(`/api/audits/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const result = useMemo(() => (data ? computeDrawingPower(data.audit, data) : null), [data]);

  if (error) return <div className="error">{error} — <Link href="/dashboard">back to audits</Link></div>;
  if (!data) return <div className="muted">Loading audit…</div>;

  const { audit, members = [], me = {} } = data;
  const { summary: s, flags } = result;
  const locked = audit.status === "final";
  const partner = me.role === "partner";

  async function saveAudit(values) {
    const { audit: updated } = await api(`/api/audits/${id}`, { method: "PATCH", body: values });
    setData((d) => ({ ...d, audit: updated }));
  }
  // The details form only saves its own fields (not status / assignee / checklist).
  const saveDetails = (values) => {
    const { status, assigned_to, checklist, finalised_by, finalised_at, ...rest } = values;
    return saveAudit(rest);
  };
  async function toggleFinal() {
    if (!locked && !audit.udin && !confirm("UDIN is empty. Finalise anyway?")) return;
    await saveAudit({ status: locked ? "draft" : "final" });
  }
  async function del() {
    if (!confirm(`Delete the audit for ${audit.borrower_name}? This cannot be undone.`)) return;
    await api(`/api/audits/${id}`, { method: "DELETE" });
    router.push("/dashboard");
    router.refresh();
  }

  const tabs = [
    ["overview", "Drawing power"],
    ["stock", "Stock", data.stock.length],
    ["debtors", "Book debts", data.debtors.length],
    ["creditors", "Creditors", data.creditors.length],
    ["photos", "Photos", data.photos.length],
    ["checklist", "Checklist"],
    ["details", "Audit details"],
  ];

  return (
    <div>
      <div className="row between mb">
        <div>
          <div className="small"><Link href="/dashboard">← All audits</Link></div>
          <h1 style={{ marginTop: 6 }}>{audit.borrower_name}</h1>
          <div className="muted small">
            {audit.bank_name}{audit.branch ? `, ${audit.branch}` : ""} · {audit.facility} · A/c {audit.account_no || "—"} · Inspection {audit.inspection_date} · {formatFor(audit.report_format).name} format
          </div>
          <div className="row small mt" style={{ gap: 8 }}>
            <span className="muted">Assigned to</span>
            {partner && !locked ? (
              <select value={audit.assigned_to ?? ""} style={{ width: "auto", padding: "3px 8px" }}
                onChange={(e) => saveAudit({ assigned_to: e.target.value }).catch((err) => alert(err.message))}>
                {!audit.assigned_to && <option value="">Unassigned</option>}
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            ) : (
              <strong>{members.find((m) => m.id === audit.assigned_to)?.name || "Unassigned"}</strong>
            )}
          </div>
        </div>
        <div className="row">
          <span className={`badge ${locked ? "green" : "grey"}`}>{locked ? "Finalised" : "Draft"}</span>
          {partner ? (
            <button className="btn light" onClick={toggleFinal}>{locked ? "Reopen" : "Finalise"}</button>
          ) : (
            !locked && <span className="small muted" title="Only a partner can finalise">Partner finalises</span>
          )}
          <a className="btn light" href={`/api/audits/${id}/export`}>Excel</a>
          <Link className="btn" href={`/audits/${id}/report`} target="_blank">Report / PDF</Link>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {tabs.map(([k, label, count]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
            {label}{count !== undefined && <span className="count">{count}</span>}
          </button>
        ))}
      </div>

      {locked && tab !== "overview" && <div className="ok mb small">This audit is finalised. Reopen it to make changes.</div>}

      {tab === "overview" && (
        <div>
          <div className="stats mb">
            <div className="stat hero"><div className="k">Drawing power</div><div className="v">₹{fmt(s.drawingPower)}</div></div>
            <div className="stat"><div className="k">Outstanding</div><div className="v">₹{fmt(s.outstanding)}</div></div>
            <div className={`stat ${s.excessDrawing > 0 ? "bad" : "good"}`}>
              <div className="k">{s.excessDrawing > 0 ? "Shortfall" : "Surplus"}</div>
              <div className="v">₹{fmt(Math.abs(s.excessDrawing))}</div>
            </div>
            <div className="stat"><div className="k">Physical stock</div><div className="v">₹{fmt(s.physicalStock)}</div></div>
            <div className={`stat ${s.stockVariance < 0 ? "bad" : ""}`}><div className="k">Stock vs book</div><div className="v">{money(s.stockVariance)}</div></div>
            <div className="stat"><div className="k">Eligible debtors</div><div className="v">₹{fmt(s.eligibleDebtors)}</div></div>
          </div>

          <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
            <div className="card grow" style={{ minWidth: 320 }}>
              <h2>DP computation</h2>
              <DPBreakdown s={s} audit={audit} />
            </div>
            <div className="grow" style={{ minWidth: 300, display: "grid", gap: 16 }}>
              <div className="card">
                <h2>Red flags & observations</h2>
                {flags.length ? (
                  <ul className="flags">{flags.map((f, i) => <li key={i} className={f.level}>{f.text}</li>)}</ul>
                ) : (
                  <div className="ok">No exceptions found.</div>
                )}
              </div>
              <div className="card">
                <h2>Debtors ageing</h2>
                <table>
                  <tbody>
                    {[...AGE_BUCKETS.map((b) => b.key), "Undated"].map((k) => (
                      <tr key={k} className={s.ageing[k] ? "" : "dim"}>
                        <td>{k === "Undated" ? k : `${k} days`}</td>
                        <td className="num">₹{fmt(s.ageing[k])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "stock" && (
        <ItemTable
          auditId={id} kind="stock" rows={result.stock} columns={STOCK_COLS} locked={locked} onChange={load}
          defaults={{ category: "Finished Goods", condition: "good", unit: "Nos" }}
          csvExample={"description,category,unit,book_qty,physical_qty,rate,last_movement_date,condition,location\nTMT bars 12mm,Finished Goods,MT,40,38.5,52000,15-11-2026,good,Godown 1"}
          extra={[
            { label: "Value (₹)", num: true, render: (r) => fmt(r.physicalValue) },
            { label: "Variance (₹)", num: true, render: (r) => <span style={{ color: r.valueVariance < 0 ? "var(--red)" : undefined }}>{fmt(r.valueVariance)}</span> },
            { label: "Age", num: true, render: (r) => (r.ageDays === null ? "—" : `${r.ageDays}d`) },
          ]}
          footer={
            <tr className="total">
              <td colSpan={STOCK_COLS.length + 1}>Total — book ₹{fmt(s.bookStock)} · eligible ₹{fmt(s.eligibleStock)}</td>
              <td className="num">{fmt(s.physicalStock)}</td>
              <td className="num">{fmt(s.stockVariance)}</td>
              <td colSpan={locked ? 1 : 2}></td>
            </tr>
          }
        />
      )}

      {tab === "debtors" && (
        <ItemTable
          auditId={id} kind="debtors" rows={result.debtors} columns={DEBTOR_COLS} locked={locked} onChange={load}
          csvExample={"party,amount,invoice_date\nSharma Traders,125000,02-10-2026"}
          extra={[
            { label: "Age", num: true, render: (r) => (r.ageDays === null ? "—" : `${r.ageDays}d`) },
            { label: "Status", render: (r) => <span className={`badge ${r.eligible ? "green" : "red"}`}>{r.eligible ? "Eligible" : "Excluded"}</span> },
          ]}
          footer={
            <tr className="total">
              <td colSpan={2}>Total · eligible ₹{fmt(s.eligibleDebtors)}</td>
              <td className="num">{fmt(s.totalDebtors)}</td>
              <td colSpan={locked ? 3 : 4}></td>
            </tr>
          }
        />
      )}

      {tab === "creditors" && (
        <ItemTable
          auditId={id} kind="creditors" rows={data.creditors} columns={CREDITOR_COLS} locked={locked} onChange={load}
          csvExample={"party,amount\nJindal Steel Ltd,300000"}
          footer={
            <tr className="total">
              <td colSpan={2}>Total trade creditors</td>
              <td className="num">{fmt(s.totalCreditors)}</td>
              {!locked && <td></td>}
            </tr>
          }
        />
      )}

      {tab === "photos" && <Photos auditId={id} photos={data.photos} locked={locked} onChange={load} />}

      {tab === "checklist" && <Checklist key={audit.report_format} audit={audit} locked={locked} onSave={saveAudit} />}

      {tab === "details" && (
        <div className="card">
          <AuditForm key={audit.updated_at} initial={audit} onSubmit={saveDetails} submitLabel="Save details" disabled={locked} />
          {partner && (
            <>
              <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "24px 0 16px" }} />
              <button className="btn danger" onClick={del}>Delete this audit</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
