"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { computeDrawingPower, fmt, money, AGE_BUCKETS } from "@/lib/dp";
import { CATEGORIES } from "@/lib/fields";
import AuditForm from "./AuditForm";
import ItemTable from "./ItemTable";
import Photos from "./Photos";
import DPBreakdown from "./DPBreakdown";
import Tabs from "./Tabs";
import Waterfall from "./viz/Waterfall";
import CoverageMeter from "./viz/CoverageMeter";
import Spectrum from "./viz/Spectrum";
import Ring from "./viz/Ring";
import AnimatedNumber from "./viz/AnimatedNumber";
import { compactINR, pct } from "@/lib/format";
import { toast } from "@/lib/toast";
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
  const [tab, setTabRaw] = useState("overview");
  const [dir, setDir] = useState("right");
  const order = ["overview", "stock", "debtors", "creditors", "photos", "checklist", "details"];
  const setTab = (k) => { setDir(order.indexOf(k) < order.indexOf(tab) ? "left" : "right"); setTabRaw(k); };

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
  if (!data) return (
    <div>
      <div className="skeleton" style={{ height: 22, width: 160, marginBottom: 14 }} />
      <div className="skeleton" style={{ height: 52, width: "45%", marginBottom: 26 }} />
      <div className="skeleton" style={{ height: 260, borderRadius: 22 }} />
    </div>
  );

  const { audit, members = [], me = {} } = data;
  const { summary: s, flags } = result;
  const locked = audit.status === "final";
  const partner = me.role === "partner";

  async function saveAudit(values, msg) {
    const { audit: updated } = await api(`/api/audits/${id}`, { method: "PATCH", body: values });
    setData((d) => ({ ...d, audit: updated }));
    if (msg) toast(msg);
  }
  // The details form only saves its own fields (not status / assignee / checklist).
  const saveDetails = (values) => {
    const { status, assigned_to, checklist, finalised_by, finalised_at, ...rest } = values;
    return saveAudit(rest, "Audit details saved");
  };
  async function toggleFinal() {
    if (!locked && !audit.udin && !confirm("UDIN is empty. Finalise anyway?")) return;
    try {
      await saveAudit({ status: locked ? "draft" : "final" }, locked ? "Audit reopened" : "Audit finalised and locked");
    } catch (e) { toast(e.message, "err"); }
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

  const highFlags = flags.filter((f) => f.level === "high").length;
  const medFlags = flags.filter((f) => f.level !== "high").length;
  const fmtName = formatFor(audit.report_format).name;
  const ck = audit.checklist || {};
  const ckIds = formatFor(audit.report_format).checklist;
  const ckCount = (v) => ckIds.filter((k) => ck[k]?.answer === v).length;

  return (
    <div>
      <header className="page-head rise">
        <div>
          <div className="crumbs"><Link href="/dashboard">Audits</Link><span>/</span><span>{audit.bank_name}</span></div>
          <h1 className="display">{audit.borrower_name}</h1>
          <div className="meta-line">
            <span><span className="k">Facility</span>{audit.facility}</span>
            <span><span className="k">A/c</span><span className="mono">{audit.account_no || "—"}</span></span>
            <span><span className="k">Inspected</span>{new Date(audit.inspection_date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
            <span><span className="k">Format</span>{fmtName}</span>
            <span>
              <span className="k">Assigned</span>
              {partner && !locked ? (
                <select value={audit.assigned_to ?? ""} style={{ width: "auto", height: 28, fontSize: "0.82rem" }}
                  onChange={(e) => saveAudit({ assigned_to: e.target.value }, "Audit reassigned").catch((err) => toast(err.message, "err"))}>
                  {!audit.assigned_to && <option value="">Unassigned</option>}
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              ) : (
                <strong style={{ fontWeight: 600, color: "var(--ink-2)" }}>{members.find((m) => m.id === audit.assigned_to)?.name || "Unassigned"}</strong>
              )}
            </span>
          </div>
        </div>
        <div className="row">
          <span className={`badge ${locked ? "green" : "grey"}`}>{locked ? "Finalised" : "Draft"}</span>
          {partner ? (
            <button className="btn light" onClick={toggleFinal}>{locked ? "Reopen" : "Finalise"}</button>
          ) : (
            !locked && <span className="small muted" data-tip="Only a partner can finalise an audit">Partner finalises</span>
          )}
          <a className="btn light" href={`/api/audits/${id}/export`} onClick={() => toast("Preparing Excel workbook…")}>Excel</a>
          <Link className="btn" href={`/audits/${id}/report`} target="_blank">Report / PDF ↗</Link>
        </div>
      </header>

      <Tabs tabs={tabs} value={tab} onChange={setTab} />

      {locked && tab !== "overview" && <div className="ok mb small">This audit is finalised. Reopen it to make changes.</div>}

      {tab === "overview" && (
        <div className="panel" data-dir={dir} key="overview">
          <section className="hero">
            <div className="hero-grid">
              <div>
                <div className="eyebrow">Drawing power</div>
                <div className="hero-figure"><span className="cur">₹</span><AnimatedNumber value={s.drawingPower} /></div>
                <div className="hero-sub">
                  Lower of computed DP <span className="mono">{compactINR(s.computedDP)}</span> and limit <span className="mono">{compactINR(s.sanctionedLimit)}</span>
                </div>
              </div>
              <div>
                <div className="row between" style={{ marginBottom: 36 }}>
                  <div className="eyebrow">Coverage against outstanding</div>
                  <span className={`badge ${s.excessDrawing > 0 ? "red" : "green"}`}>
                    {s.excessDrawing > 0 ? "Irregular" : "Within DP"}
                  </span>
                </div>
                <CoverageMeter s={s} />
              </div>
            </div>
            <div className="hero-kpis">
              <div><div className="eyebrow">Outstanding</div><div className="v"><AnimatedNumber value={s.outstanding} prefix="₹" /></div></div>
              <div>
                <div className="eyebrow">{s.excessDrawing > 0 ? "Shortfall" : "Headroom"}</div>
                <div className={`v ${s.excessDrawing > 0 ? "bad" : "good"}`}><AnimatedNumber value={Math.abs(s.excessDrawing)} prefix="₹" /></div>
              </div>
              <div>
                <div className="eyebrow">vs borrower&apos;s statement</div>
                <div className={`v ${s.dpVsDeclared < 0 ? "bad" : ""}`}>{s.declaredDP > 0 ? <AnimatedNumber value={s.dpVsDeclared} prefix="₹" /> : "—"}</div>
              </div>
            </div>
          </section>

          <div className="ov-grid">
            <div className="stack">
              <section className="card rise" style={{ "--i": 1 }}>
                <div className="panel-title">
                  <div><div className="eyebrow">Computation</div><h2>How the drawing power is built</h2></div>
                  <span className="small muted">Hover a step for detail</span>
                </div>
                <Waterfall s={s} audit={audit} />
              </section>
              <section className="card rise" style={{ "--i": 3 }}>
                <div className="panel-title">
                  <div><div className="eyebrow">Stock</div><h2>Condition of verified stock</h2></div>
                  <span className="small muted mono">{compactINR(s.physicalStock)} · {pct(s.eligibleStock, s.physicalStock)}% eligible</span>
                </div>
                <Spectrum segments={(() => {
                  const by = { good: 0, slow: 0, obsolete: 0, damaged: 0 };
                  for (const r of result.stock) by[r.effectiveCondition] += r.physicalValue;
                  return [
                    { key: "good", label: "Good", value: by.good, color: "#2b9479" },
                    { key: "slow", label: "Slow-moving", value: by.slow, color: "#d39a3a", excluded: audit.exclude_slow_moving },
                    { key: "obsolete", label: "Obsolete", value: by.obsolete, color: "#b8564d", excluded: true },
                    { key: "damaged", label: "Damaged", value: by.damaged, color: "#8f2d26", excluded: true },
                  ];
                })()} />
              </section>
              <section className="card rise" style={{ "--i": 4 }}>
                <div className="panel-title">
                  <div><div className="eyebrow">Book debts</div><h2>Ageing</h2></div>
                  <span className="small muted mono">{compactINR(s.eligibleDebtors)} eligible</span>
                </div>
                <Spectrum
                  note={`Debts older than ${audit.debtor_age_limit} days and undated debts are excluded from DP`}
                  segments={[
                    { key: "0-30", label: "0–30 days", color: "#2b9479" },
                    { key: "31-60", label: "31–60 days", color: "#58b394" },
                    { key: "61-90", label: "61–90 days", color: "#a7cf8e" },
                    { key: "91-180", label: "91–180 days", color: "#d39a3a" },
                    { key: ">180", label: "Over 180 days", color: "#b8564d" },
                    { key: "Undated", label: "Undated", color: "#9a958a" },
                  ].map((b) => ({
                    ...b, value: s.ageing[b.key] || 0,
                    excluded: b.key === "Undated" || ({ "0-30": 30, "31-60": 60, "61-90": 90, "91-180": 180, ">180": 1e9 }[b.key] > audit.debtor_age_limit),
                  }))} />
              </section>
            </div>

            <div className="stack">
              <section className="card rise" style={{ "--i": 2 }}>
                <div className="panel-title">
                  <div><div className="eyebrow">Review</div><h2>Exceptions</h2></div>
                  <div className="flag-tally">
                    {highFlags > 0 && <span className="badge red">{highFlags} critical</span>}
                    {medFlags > 0 && <span className="badge amber">{medFlags} to note</span>}
                  </div>
                </div>
                {flags.length ? (
                  <ul className="flags">
                    {flags.map((f, i) => (
                      <li key={i} className={f.level}><span className="dot">{f.level === "high" ? "!" : f.level === "medium" ? "•" : "i"}</span><span>{f.text}</span></li>
                    ))}
                  </ul>
                ) : <div className="ok">No exceptions. Clean audit.</div>}
              </section>
              <section className="card rise" style={{ "--i": 5, display: "flex", gap: 20, alignItems: "center", cursor: "pointer" }} onClick={() => setTab("checklist")}>
                <Ring total={ckIds.length} label={`${ckCount("yes") + ckCount("no") + ckCount("na")}`} sub={`of ${ckIds.length}`}
                  parts={[
                    { key: "yes", value: ckCount("yes"), color: "#2b9479" },
                    { key: "no", value: ckCount("no"), color: "#b3261e" },
                    { key: "na", value: ckCount("na"), color: "#b9b4a8" },
                  ]} />
                <div>
                  <div className="eyebrow">Checklist</div>
                  <h2 style={{ margin: "2px 0 4px" }}>{fmtName} points</h2>
                  <div className="small muted">{ckCount("yes")} yes · {ckCount("no")} no · {ckCount("na")} n/a. Open checklist →</div>
                </div>
              </section>
              <details className="card flat">
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>Full DP computation table</summary>
                <div className="mt"><DPBreakdown s={s} audit={audit} /></div>
              </details>
            </div>
          </div>
        </div>
      )}

      {tab === "stock" && (
        <div className="panel" data-dir={dir} key="stock"><ItemTable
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
        /></div>
      )}

      {tab === "debtors" && (
        <div className="panel" data-dir={dir} key="debtors"><ItemTable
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
        /></div>
      )}

      {tab === "creditors" && (
        <div className="panel" data-dir={dir} key="creditors"><ItemTable
          auditId={id} kind="creditors" rows={data.creditors} columns={CREDITOR_COLS} locked={locked} onChange={load}
          csvExample={"party,amount\nJindal Steel Ltd,300000"}
          footer={
            <tr className="total">
              <td colSpan={2}>Total trade creditors</td>
              <td className="num">{fmt(s.totalCreditors)}</td>
              {!locked && <td></td>}
            </tr>
          }
        /></div>
      )}

      {tab === "photos" && <div className="panel" data-dir={dir} key="photos"><Photos auditId={id} photos={data.photos} locked={locked} onChange={load} /></div>}

      {tab === "checklist" && <div className="panel" data-dir={dir} key="checklist"><Checklist key={audit.report_format} audit={audit} locked={locked} onSave={saveAudit} /></div>}

      {tab === "details" && (
        <div className="card panel" data-dir={dir} key="details">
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
