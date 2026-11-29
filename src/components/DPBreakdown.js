import { fmt, money } from "@/lib/dp";

const R = ({ v }) => <td className="num">{money(v)}</td>;

/** Step-by-step DP computation table. Works in client and server components. */
export default function DPBreakdown({ s, audit }) {
  return (
    <table className="dp-calc">
      <tbody>
        <tr><td>Physical stock value (as verified)</td><R v={s.physicalStock} /></tr>
        <tr><td>Less: slow-moving / obsolete / damaged stock</td><R v={-s.ineligibleStock} /></tr>
        <tr className="sub"><td>Eligible stock</td><R v={s.eligibleStock} /></tr>
        <tr><td>Less: trade creditors</td><R v={-s.totalCreditors} /></tr>
        <tr className="sub"><td>Paid stock</td><R v={s.paidStock} /></tr>
        <tr><td>Less: margin @ {audit.stock_margin}%</td><R v={-(s.paidStock - s.stockDP)} /></tr>
        <tr className="sub"><td>(A) DP on stock</td><R v={s.stockDP} /></tr>
        <tr><td>Book debts — total</td><R v={s.totalDebtors} /></tr>
        <tr><td>Less: older than {audit.debtor_age_limit} days / undated</td><R v={-s.ineligibleDebtors} /></tr>
        <tr className="sub"><td>Eligible book debts</td><R v={s.eligibleDebtors} /></tr>
        <tr><td>Less: margin @ {audit.debtor_margin}%</td><R v={-(s.eligibleDebtors - s.debtorDP)} /></tr>
        <tr className="sub"><td>(B) DP on book debts</td><R v={s.debtorDP} /></tr>
        <tr className="sub"><td>Computed DP (A + B)</td><R v={s.computedDP} /></tr>
        <tr><td>Sanctioned limit</td><R v={s.sanctionedLimit} /></tr>
        <tr className="total"><td>Drawing power (lower of the two)</td><R v={s.drawingPower} /></tr>
        <tr><td>Outstanding balance</td><R v={s.outstanding} /></tr>
        <tr className="total">
          <td>{s.excessDrawing > 0 ? "Shortfall in DP (excess drawing)" : "Surplus DP available"}</td>
          <td className="num" style={{ color: s.excessDrawing > 0 ? "var(--red)" : "var(--brand)" }}>₹{fmt(Math.abs(s.excessDrawing))}</td>
        </tr>
        {s.declaredDP > 0 && (
          <>
            <tr><td>DP as per borrower&apos;s stock statement</td><R v={s.declaredDP} /></tr>
            <tr><td>Difference (audit − statement)</td><R v={s.dpVsDeclared} /></tr>
          </>
        )}
      </tbody>
    </table>
  );
}
