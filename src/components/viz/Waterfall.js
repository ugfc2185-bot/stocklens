import { money } from "@/lib/dp";

/**
 * Drawing-power waterfall: shows how physical stock is whittled down to DP,
 * then how book debts add back. Pure component (works on server and client).
 */
export default function Waterfall({ s, audit, compact = false }) {
  const stockMarginAmt = s.paidStock - s.stockDP;
  const creditorsApplied = Math.min(s.totalCreditors, s.eligibleStock);
  const rows = [
    { label: "Physical stock", type: "total", from: 0, to: s.physicalStock, value: s.physicalStock,
      tip: "Value of stock physically verified (physical qty × rate)." },
    { label: "Ineligible stock", op: "−", type: "neg", from: s.eligibleStock, to: s.physicalStock, value: -s.ineligibleStock,
      tip: `Slow-moving${audit.exclude_slow_moving ? "" : " (kept)"}, obsolete and damaged stock is excluded from DP.` },
    { label: "Trade creditors", op: "−", type: "neg", from: s.eligibleStock - creditorsApplied, to: s.eligibleStock, value: -s.totalCreditors,
      tip: "Unpaid suppliers: stock not yet paid for is the creditors' money, not the borrower's." },
    { label: `Margin ${audit.stock_margin}%`, op: "−", type: "neg", from: s.stockDP, to: s.paidStock, value: -stockMarginAmt,
      tip: "Bank's margin on paid stock as per sanction." },
    { label: "DP on stock", type: "sub", from: 0, to: s.stockDP, value: s.stockDP },
    { label: "DP on book debts", op: "+", type: "pos", from: s.stockDP, to: s.stockDP + s.debtorDP, value: s.debtorDP,
      tip: `Debtors up to ${audit.debtor_age_limit} days, less ${audit.debtor_margin}% margin.` },
    { label: "Drawing power", type: "final", from: 0, to: s.drawingPower, value: s.drawingPower,
      tip: s.computedDP > s.sanctionedLimit ? "Capped at the sanctioned limit." : "Computed DP is below the sanctioned limit." },
  ];
  const max = Math.max(s.physicalStock, s.computedDP, 1);
  const pct = (v) => `${(Math.max(0, v) / max) * 100}%`;
  const capped = s.computedDP > s.sanctionedLimit && s.sanctionedLimit > 0;

  return (
    <div className="wf" role="table" aria-label="Drawing power waterfall">
      {rows.map((r, i) => (
        <div key={r.label} role="row" className={`wf-row ${r.type === "sub" ? "sub" : ""} ${r.type === "final" ? "sub final" : ""}`}
          data-tip={compact ? undefined : r.tip}>
          <div className="wf-label" role="cell"><span className="wf-op">{r.op || ""}</span>{r.label}</div>
          <div className="wf-track" role="cell">
            <div className={`wf-bar ${r.type}`} style={{ left: pct(Math.min(r.from, r.to)), width: pct(Math.abs(r.to - r.from)), "--i": i }} />
            {r.type === "final" && capped && (
              <div className="wf-cap" style={{ left: pct(s.sanctionedLimit) }}><span>LIMIT</span></div>
            )}
          </div>
          <div className={`wf-val ${r.value < 0 ? "neg" : ""}`} role="cell">{money(r.value)}</div>
        </div>
      ))}
    </div>
  );
}
