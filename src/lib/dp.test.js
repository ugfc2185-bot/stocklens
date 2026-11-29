import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDrawingPower, evaluateStockItem, evaluateDebtor, daysBetween } from "./dp.js";

const audit = {
  sanctioned_limit: 1_000_000,
  outstanding: 900_000,
  stock_margin: 25,
  debtor_margin: 40,
  debtor_age_limit: 90,
  slow_moving_days: 180,
  exclude_slow_moving: true,
  inspection_date: "2026-11-30",
  stock_statement_date: "2026-10-31",
  insurance_amount: 2_000_000,
};

test("daysBetween counts whole days", () => {
  assert.equal(daysBetween("2026-11-01", "2026-11-30"), 29);
  assert.equal(daysBetween(null, "2026-11-30"), null);
});

test("stock item valued at physical qty and flagged when idle past threshold", () => {
  const r = evaluateStockItem({ book_qty: 100, physical_qty: 90, rate: 50, last_movement_date: "2026-01-01", condition: "good" }, audit);
  assert.equal(r.physicalValue, 4500);
  assert.equal(r.qtyVariance, -10);
  assert.equal(r.autoSlow, true);
  assert.equal(r.eligible, false);
});

test("obsolete and damaged stock is never eligible", () => {
  for (const condition of ["obsolete", "damaged"]) {
    const r = evaluateStockItem({ book_qty: 1, physical_qty: 1, rate: 100, condition }, { ...audit, exclude_slow_moving: false });
    assert.equal(r.eligible, false);
  }
});

test("slow-moving stock counts when exclusion is off", () => {
  const r = evaluateStockItem({ physical_qty: 1, rate: 100, condition: "slow" }, { ...audit, exclude_slow_moving: false });
  assert.equal(r.eligible, true);
});

test("debtor eligibility by age, undated excluded", () => {
  assert.equal(evaluateDebtor({ amount: 100, invoice_date: "2026-10-15" }, audit).eligible, true);
  assert.equal(evaluateDebtor({ amount: 100, invoice_date: "2026-07-01" }, audit).eligible, false);
  assert.equal(evaluateDebtor({ amount: 100 }, audit).eligible, false);
});

test("full DP: (stock − creditors) × 75% + debtors × 60%, capped at limit", () => {
  const { summary } = computeDrawingPower(audit, {
    stock: [{ book_qty: 1000, physical_qty: 1000, rate: 1000, condition: "good", last_movement_date: "2026-11-01" }], // 10,00,000
    creditors: [{ amount: 200_000 }],
    debtors: [{ amount: 300_000, invoice_date: "2026-11-01" }, { amount: 50_000, invoice_date: "2026-05-01" }],
  });
  assert.equal(summary.paidStock, 800_000);
  assert.equal(summary.stockDP, 600_000);
  assert.equal(summary.eligibleDebtors, 300_000);
  assert.equal(summary.debtorDP, 180_000);
  assert.equal(summary.computedDP, 780_000);
  assert.equal(summary.drawingPower, 780_000);
  assert.equal(summary.excessDrawing, 120_000);
});

test("DP capped at sanctioned limit", () => {
  const { summary } = computeDrawingPower({ ...audit, outstanding: 0 }, {
    stock: [{ physical_qty: 10_000, rate: 1000, condition: "good" }],
  });
  assert.equal(summary.drawingPower, 1_000_000);
});

test("creditors above stock give zero stock DP, never negative", () => {
  const { summary, flags } = computeDrawingPower(audit, {
    stock: [{ physical_qty: 1, rate: 1000, condition: "good" }],
    creditors: [{ amount: 5000 }],
  });
  assert.equal(summary.stockDP, 0);
  assert.ok(flags.some((f) => f.text.includes("creditors exceed")));
});

test("flags stale stock statement and under-insurance", () => {
  const { flags } = computeDrawingPower(
    { ...audit, stock_statement_date: "2026-06-01", insurance_amount: 100 },
    { stock: [{ physical_qty: 10, rate: 100, condition: "good" }] }
  );
  assert.ok(flags.some((f) => f.text.includes("over 3 months")));
  assert.ok(flags.some((f) => f.text.includes("under-insured")));
});
