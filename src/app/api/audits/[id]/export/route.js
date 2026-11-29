import ExcelJS from "exceljs";
import { withUser, fail, ownedAudit } from "@/lib/api";
import { loadAuditBundle } from "@/lib/bundle";
import { computeDrawingPower } from "@/lib/dp";
import { formatFor, CHECKLIST } from "@/lib/formats";

export const runtime = "nodejs";

// Indian digit grouping (12,34,567.00)
const INR = "[>=10000000]##\\,##\\,##\\,##0.00;[>=100000]##\\,##\\,##0.00;##,##0.00";
const HEAD = { font: { bold: true, color: { argb: "FFFFFFFF" } }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F1B2D" } } };

function header(ws, cols) {
  ws.columns = cols.map(([header, key, width, numFmt]) => ({ header, key, width, style: numFmt ? { numFmt } : {} }));
  const row = ws.getRow(1);
  row.eachCell((c) => Object.assign(c, HEAD));
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

export const GET = withUser(async (_req, { params }, user) => {
  const { id } = await params;
  const audit = await ownedAudit(id, user);
  if (!audit) return fail("Audit not found", 404);
  const bundle = await loadAuditBundle(audit.id, { withImages: false });
  const { stock, debtors, summary: s, flags } = computeDrawingPower(audit, bundle);
  const fmt = formatFor(audit.report_format);

  const wb = new ExcelJS.Workbook();
  wb.creator = "StockLens";
  wb.created = new Date();

  const dp = wb.addWorksheet("Drawing power"); // first tab; filled in below once totals rows are known

  // ---- Stock (formulas for value / variance / eligible) ----
  const st = wb.addWorksheet("Stock");
  header(st, [
    ["#", "n", 5], ["Description", "description", 32], ["Category", "category", 16], ["Unit", "unit", 8],
    ["Book qty", "book_qty", 11], ["Physical qty", "physical_qty", 12], ["Rate", "rate", 12, INR],
    ["Book value", "bv", 15, INR], ["Physical value", "pv", 15, INR], ["Variance", "var", 14, INR],
    ["Last movement", "lm", 14], ["Age (days)", "age", 10], ["Condition", "cond", 13], ["Eligible for DP", "elig", 15, INR],
    ["Location", "location", 14],
  ]);
  stock.forEach((r, i) => {
    const n = i + 2;
    st.addRow({
      n: i + 1, description: r.description, category: r.category, unit: r.unit,
      book_qty: Number(r.book_qty), physical_qty: Number(r.physical_qty), rate: Number(r.rate),
      bv: { formula: `E${n}*G${n}`, result: r.bookValue },
      pv: { formula: `F${n}*G${n}`, result: r.physicalValue },
      var: { formula: `I${n}-H${n}`, result: r.valueVariance },
      lm: r.last_movement_date || "", age: r.ageDays ?? "",
      cond: r.effectiveCondition + (r.autoSlow ? " (auto)" : ""),
      // Eligible = physical value unless the line is excluded
      elig: { formula: r.eligible ? `I${n}` : "0", result: r.eligibleValue },
      location: r.location || "",
    });
  });
  const stEnd = stock.length + 1;
  const stTot = st.addRow({ description: "TOTAL" });
  for (const col of ["H", "I", "J", "N"]) {
    stTot.getCell(col).value = { formula: stock.length ? `SUM(${col}2:${col}${stEnd})` : "0" };
    stTot.getCell(col).numFmt = INR;
  }
  stTot.font = { bold: true };
  const stockTotalRow = stTot.number;

  // ---- Debtors ----
  const dt = wb.addWorksheet("Book debts");
  header(dt, [["#", "n", 5], ["Party", "party", 34], ["Invoice date", "date", 14], ["Age (days)", "age", 11],
    ["Amount", "amount", 15, INR], ["Eligible", "eligible", 10], ["Eligible amount", "ea", 16, INR]]);
  debtors.forEach((r, i) => {
    const n = i + 2;
    dt.addRow({
      n: i + 1, party: r.party, date: r.invoice_date || "", age: r.ageDays ?? "", amount: r.amount,
      eligible: r.eligible ? "Yes" : "No",
      ea: { formula: `IF(F${n}="Yes",E${n},0)`, result: r.eligibleAmount },
    });
  });
  const dtTot = dt.addRow({ party: "TOTAL" });
  for (const col of ["E", "G"]) {
    dtTot.getCell(col).value = { formula: debtors.length ? `SUM(${col}2:${col}${debtors.length + 1})` : "0" };
    dtTot.getCell(col).numFmt = INR;
  }
  dtTot.font = { bold: true };
  const debtorTotalRow = dtTot.number;

  // ---- Creditors ----
  const cr = wb.addWorksheet("Creditors");
  header(cr, [["#", "n", 5], ["Supplier", "party", 36], ["Amount", "amount", 16, INR]]);
  bundle.creditors.forEach((r, i) => cr.addRow({ n: i + 1, party: r.party, amount: Number(r.amount) }));
  const crTot = cr.addRow({ party: "TOTAL" });
  crTot.getCell("C").value = { formula: bundle.creditors.length ? `SUM(C2:C${bundle.creditors.length + 1})` : "0" };
  crTot.getCell("C").numFmt = INR;
  crTot.font = { bold: true };
  const creditorTotalRow = crTot.number;

  // ---- DP computation (linked to the other sheets; change a number and it recalculates) ----
  dp.columns = [{ width: 46 }, { width: 20, style: { numFmt: INR } }];
  const lines = [
    ["Borrower", audit.borrower_name],
    ["Bank / branch", `${audit.bank_name}${audit.branch ? `, ${audit.branch}` : ""}`],
    ["Inspection date", audit.inspection_date],
    ["Report format", fmt.name],
    [],
    ["Stock margin %", Number(audit.stock_margin)], // row 6
    ["Debtor margin %", Number(audit.debtor_margin)], // row 7
    ["Sanctioned limit", Number(audit.sanctioned_limit)], // row 8
    ["Outstanding", Number(audit.outstanding)], // row 9
    [],
    ["Physical stock", { formula: `Stock!I${stockTotalRow}`, result: s.physicalStock }], // 11
    ["Eligible stock", { formula: `Stock!N${stockTotalRow}`, result: s.eligibleStock }], // 12
    ["Less: trade creditors", { formula: `Creditors!C${creditorTotalRow}`, result: s.totalCreditors }], // 13
    ["Paid stock", { formula: "MAX(0,B12-B13)", result: s.paidStock }], // 14
    ["(A) DP on stock", { formula: "B14*(1-B6/100)", result: s.stockDP }], // 15
    ["Total book debts", { formula: `'Book debts'!E${debtorTotalRow}`, result: s.totalDebtors }], // 16
    ["Eligible book debts", { formula: `'Book debts'!G${debtorTotalRow}`, result: s.eligibleDebtors }], // 17
    ["(B) DP on book debts", { formula: "B17*(1-B7/100)", result: s.debtorDP }], // 18
    ["Computed DP (A+B)", { formula: "B15+B18", result: s.computedDP }], // 19
    ["DRAWING POWER (lower of computed DP and limit)", { formula: "MIN(B19,B8)", result: s.drawingPower }], // 20
    ["Shortfall (+) / surplus (−)", { formula: "B9-B20", result: s.excessDrawing }], // 21
  ];
  lines.forEach((l) => dp.addRow(l));
  for (const r of [6, 7]) dp.getCell(`B${r}`).numFmt = "0.00";
  for (const r of [15, 18, 20, 21]) dp.getRow(r).font = { bold: true };
  dp.getRow(20).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3F3EF" } };

  // ---- Checklist ----
  const ck = wb.addWorksheet("Checklist");
  header(ck, [["#", "n", 5], ["Point", "q", 80], ["Reply", "a", 10], ["Remarks", "r", 40]]);
  const ans = audit.checklist || {};
  fmt.checklist.forEach((k, i) => ck.addRow({ n: i + 1, q: CHECKLIST[k], a: { yes: "Yes", no: "No", na: "N/A" }[ans[k]?.answer] || "", r: ans[k]?.remark || "" }));
  ck.getColumn("q").alignment = { wrapText: true };

  // ---- Exceptions ----
  const ex = wb.addWorksheet("Exceptions");
  header(ex, [["Severity", "l", 10], ["Exception", "t", 110]]);
  flags.forEach((f) => ex.addRow({ l: f.level.toUpperCase(), t: f.text }));

  wb.views = [{ activeTab: 0 }];

  const buf = await wb.xlsx.writeBuffer();
  const safe = audit.borrower_name.replace(/[^a-z0-9]+/gi, "_").slice(0, 40);
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="StockAudit_${safe}_${audit.inspection_date}.xlsx"`,
    },
  });
});
