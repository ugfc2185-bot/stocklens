// Drawing Power engine — pure functions, no I/O. Shared by the UI and the report.
//
// DP (stock)   = (eligible stock − trade creditors) × (1 − stock margin)
// DP (debtors) = debtors within age limit × (1 − debtor margin)
// Drawing Power = min(DP stock + DP debtors, sanctioned limit)

const DAY = 86_400_000;

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);

export function daysBetween(from, to) {
  if (!from || !to) return null;
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.floor((b - a) / DAY);
}

export const AGE_BUCKETS = [
  { key: "0-30", min: 0, max: 30 },
  { key: "31-60", min: 31, max: 60 },
  { key: "61-90", min: 61, max: 90 },
  { key: "91-180", min: 91, max: 180 },
  { key: ">180", min: 181, max: Infinity },
];

function bucketFor(age) {
  if (age === null) return "Undated";
  const b = AGE_BUCKETS.find((x) => age >= x.min && age <= x.max);
  return b ? b.key : AGE_BUCKETS[0].key; // future-dated invoices count as current
}

/** Value one stock line and decide whether it counts towards DP. */
export function evaluateStockItem(item, audit) {
  const bookQty = num(item.book_qty);
  const physicalQty = num(item.physical_qty);
  const rate = num(item.rate);
  const bookValue = round2(bookQty * rate);
  const physicalValue = round2(physicalQty * rate);
  const ageDays = daysBetween(item.last_movement_date, audit.inspection_date);

  let condition = item.condition || "good";
  let autoSlow = false;
  if (condition === "good" && ageDays !== null && ageDays > num(audit.slow_moving_days || 180)) {
    condition = "slow";
    autoSlow = true;
  }

  let eligible = true;
  let reason = null;
  if (condition === "obsolete" || condition === "damaged") {
    eligible = false;
    reason = condition === "obsolete" ? "Obsolete" : "Damaged";
  } else if (condition === "slow" && audit.exclude_slow_moving) {
    eligible = false;
    reason = autoSlow ? `No movement for ${ageDays} days` : "Slow-moving";
  }

  return {
    ...item,
    bookValue,
    physicalValue,
    qtyVariance: round2(physicalQty - bookQty),
    valueVariance: round2(physicalValue - bookValue),
    ageDays,
    effectiveCondition: condition,
    autoSlow,
    eligible,
    reason,
    eligibleValue: eligible ? physicalValue : 0,
  };
}

export function evaluateDebtor(d, audit) {
  const amount = round2(num(d.amount));
  const ageDays = daysBetween(d.invoice_date, audit.inspection_date);
  const limit = num(audit.debtor_age_limit || 90);
  // Undated debtors are treated as ineligible: the auditor can't verify their age.
  const eligible = ageDays !== null && ageDays <= limit;
  return { ...d, amount, ageDays, bucket: bucketFor(ageDays), eligible, eligibleAmount: eligible ? amount : 0 };
}

/** Full drawing power computation for one audit. */
export function computeDrawingPower(audit, { stock = [], debtors = [], creditors = [] } = {}) {
  const a = {
    ...audit,
    sanctioned_limit: num(audit.sanctioned_limit),
    outstanding: num(audit.outstanding),
    stock_margin: num(audit.stock_margin),
    debtor_margin: num(audit.debtor_margin),
  };

  const stockRows = stock.map((s) => evaluateStockItem(s, a));
  const debtorRows = debtors.map((d) => evaluateDebtor(d, a));

  const sum = (rows, f) => round2(rows.reduce((t, r) => t + num(f(r)), 0));

  const bookStock = sum(stockRows, (r) => r.bookValue);
  const physicalStock = sum(stockRows, (r) => r.physicalValue);
  const eligibleStock = sum(stockRows, (r) => r.eligibleValue);
  const ineligibleStock = round2(physicalStock - eligibleStock);
  const totalCreditors = sum(creditors, (c) => c.amount);
  const paidStock = round2(Math.max(0, eligibleStock - totalCreditors));
  const stockDP = round2(paidStock * (1 - a.stock_margin / 100));

  const totalDebtors = sum(debtorRows, (r) => r.amount);
  const eligibleDebtors = sum(debtorRows, (r) => r.eligibleAmount);
  const debtorDP = round2(eligibleDebtors * (1 - a.debtor_margin / 100));

  const computedDP = round2(stockDP + debtorDP);
  const drawingPower = round2(Math.min(computedDP, a.sanctioned_limit));
  const excessDrawing = round2(a.outstanding - drawingPower); // > 0 means account is overdrawn vs DP

  // DP as per borrower's own stock statement, for comparison
  const declaredPaid = Math.max(0, num(audit.declared_stock) - num(audit.declared_creditors));
  const declaredDP = round2(
    Math.min(
      declaredPaid * (1 - a.stock_margin / 100) + num(audit.declared_debtors) * (1 - a.debtor_margin / 100),
      a.sanctioned_limit
    )
  );

  const ageing = {};
  for (const b of [...AGE_BUCKETS.map((x) => x.key), "Undated"]) ageing[b] = 0;
  for (const r of debtorRows) ageing[r.bucket] = round2(ageing[r.bucket] + r.amount);

  const byCategory = {};
  for (const r of stockRows) {
    const c = r.category || "Other";
    byCategory[c] ??= { book: 0, physical: 0, eligible: 0 };
    byCategory[c].book = round2(byCategory[c].book + r.bookValue);
    byCategory[c].physical = round2(byCategory[c].physical + r.physicalValue);
    byCategory[c].eligible = round2(byCategory[c].eligible + r.eligibleValue);
  }

  const summary = {
    bookStock,
    physicalStock,
    stockVariance: round2(physicalStock - bookStock),
    eligibleStock,
    ineligibleStock,
    totalCreditors,
    paidStock,
    stockDP,
    totalDebtors,
    eligibleDebtors,
    ineligibleDebtors: round2(totalDebtors - eligibleDebtors),
    debtorDP,
    computedDP,
    drawingPower,
    sanctionedLimit: a.sanctioned_limit,
    outstanding: a.outstanding,
    excessDrawing,
    declaredDP,
    dpVsDeclared: round2(drawingPower - declaredDP),
    ageing,
    byCategory,
  };

  return { stock: stockRows, debtors: debtorRows, summary, flags: buildFlags(audit, summary, stockRows, debtorRows) };
}

export function buildFlags(audit, s, stockRows, debtorRows) {
  const flags = [];
  const add = (level, text) => flags.push({ level, text });
  const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

  if (s.excessDrawing > 0) {
    add("high", `Outstanding exceeds drawing power by ₹${fmt(s.excessDrawing)} — account is irregular to that extent.`);
  }
  if (s.computedDP < s.sanctionedLimit && s.computedDP > 0) {
    add("info", `Computed DP (₹${fmt(s.computedDP)}) is below sanctioned limit; DP restricted to computed value.`);
  }
  if (num(audit.declared_stock) > 0) {
    const diff = s.physicalStock - num(audit.declared_stock);
    const p = pct(Math.abs(diff), num(audit.declared_stock));
    if (p >= 5) {
      add(diff < 0 ? "high" : "medium",
        `Physical stock differs from stock statement by ${p}% (₹${fmt(Math.abs(diff))} ${diff < 0 ? "short" : "excess"}).`);
    }
  }
  if (s.dpVsDeclared < 0 && s.declaredDP > 0) {
    add("high", `DP as per audit is ₹${fmt(-s.dpVsDeclared)} lower than DP claimed in stock statement.`);
  }
  const ssAge = daysBetween(audit.stock_statement_date, audit.inspection_date);
  if (ssAge !== null && ssAge > 90) {
    add("high", `Stock statement is ${ssAge} days old (over 3 months) — DP based on it is treated as irregular.`);
  } else if (!audit.stock_statement_date) {
    add("medium", "Stock statement date not recorded.");
  }
  if (s.ineligibleStock > 0) {
    add("medium", `₹${fmt(s.ineligibleStock)} of stock (${pct(s.ineligibleStock, s.physicalStock)}%) excluded as slow-moving/obsolete/damaged.`);
  }
  const autoSlow = stockRows.filter((r) => r.autoSlow).length;
  if (autoSlow) add("medium", `${autoSlow} item(s) auto-flagged slow-moving based on last movement date.`);
  const shortItems = stockRows.filter((r) => r.qtyVariance < 0).length;
  if (shortItems) add("medium", `${shortItems} item(s) physically short versus book quantity.`);
  if (s.ineligibleDebtors > 0) {
    add("medium", `₹${fmt(s.ineligibleDebtors)} of book debts older than ${audit.debtor_age_limit || 90} days or undated — excluded.`);
  }
  if (s.totalCreditors > s.eligibleStock && s.eligibleStock > 0) {
    add("high", "Trade creditors exceed eligible stock — no paid stock available for DP.");
  }
  const ins = num(audit.insurance_amount);
  if (s.physicalStock > 0) {
    if (!ins) add("high", "Stock insurance details not recorded.");
    else if (ins < s.physicalStock) add("high", `Stock under-insured: cover ₹${fmt(ins)} vs stock ₹${fmt(s.physicalStock)}.`);
  }
  if (audit.insurance_expiry && audit.inspection_date && audit.insurance_expiry < audit.inspection_date) {
    add("high", `Insurance policy expired on ${audit.insurance_expiry}.`);
  }
  if (!stockRows.length) add("medium", "No stock items recorded yet.");
  return flags;
}

/** ₹ with the sign in front: −₹1,200.00 */
export function money(n) {
  const v = Number(n) || 0;
  return `${v < 0 ? "−" : ""}₹${fmt(Math.abs(v))}`;
}

export function fmt(n) {
  return (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
