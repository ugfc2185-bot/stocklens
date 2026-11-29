// Report formats. Each bank has its own stock audit report layout; these follow common
// bank/ICAI practice. Adjust the wording, section titles or checklist here to match the
// latest format circulated by the bank.

export const CHECKLIST = {
  unit_working: "Was the unit / business found functioning at the time of visit?",
  hyp_board: "Is the bank's hypothecation board displayed prominently at the premises/godown?",
  stock_register: "Is a proper stock register maintained and updated up to date?",
  stock_statement_tally: "Do the stock statements submitted to the bank agree with the books of account?",
  own_stock: "Is the entire stock owned by the borrower (no third-party, consignment or job-work stock)?",
  other_bank_charge: "Is any part of the stock charged to any other bank / lender?",
  valuation_basis: "Is stock valued at cost or market price, whichever is lower?",
  storage: "Is the stock stored properly and protected from damage, deterioration and pilferage?",
  security_arrangements: "Are adequate security / watch-and-ward arrangements in place?",
  obsolete_identified: "Has slow-moving / obsolete / damaged stock been identified and segregated?",
  insurance_bank_clause: "Is the insurance policy in the joint names of the borrower and the bank (bank clause)?",
  insurance_risks: "Does the policy cover fire, burglary, flood and other relevant risks at all locations?",
  debtors_verified: "Have the major debtors been verified with invoices / ledger confirmations?",
  related_party_debtors: "Are there debtors that are associate / sister concerns? (excluded from DP)",
  creditors_lc: "Are creditors for purchases under bank LC / bills appropriately treated?",
  gst_returns: "Is the turnover / stock movement broadly in line with GST returns?",
  dp_marked_cbs: "Is the DP marked in the bank's system as per the latest stock statement?",
  previous_irregularities: "Have irregularities reported in the previous stock audit been rectified?",
};

const ALL = Object.keys(CHECKLIST);

export const FORMATS = {
  general: {
    id: "general",
    name: "General (ICAI illustrative)",
    title: "Stock Audit Report",
    addressee: (a) => `The Branch Manager, ${a.bank_name}${a.branch ? `, ${a.branch} Branch` : ""}`,
    intro: (a) =>
      `As per the assignment given by the bank, we have conducted the stock audit of ${a.borrower_name} on ${a.inspection_date}. Our report is as under:`,
    checklist: ALL.filter((k) => k !== "dp_marked_cbs"),
    certificate:
      "We certify that the stock was physically verified on a test-check basis in the presence of the borrower's representative, and that the drawing power has been computed as per the terms of sanction to the best of our knowledge and the information and explanations given to us.",
    sections: { particulars: "Account particulars", checklist: "Questionnaire", observations: "Auditor's observations" },
  },
  sbi: {
    id: "sbi",
    name: "State Bank of India",
    title: "Stock & Receivables Audit Report",
    addressee: (a) => `The Branch Manager / Relationship Manager, State Bank of India${a.branch ? `, ${a.branch}` : ""}`,
    intro: (a) =>
      `In terms of the bank's letter of appointment, we have carried out the stock and receivables audit of M/s ${a.borrower_name} (A/c ${a.account_no || "—"}) on ${a.inspection_date}. Our findings are given below.`,
    checklist: ALL,
    certificate:
      "We certify that we have physically inspected the stocks, verified the receivables with the books of account and computed the drawing power in accordance with the sanction terms. The deviations observed are reported above.",
    sections: { particulars: "Borrower & facility details", checklist: "Compliance checklist", observations: "Specific observations & recommendations" },
  },
  pnb: {
    id: "pnb",
    name: "Punjab National Bank",
    title: "Stock Audit Report",
    addressee: (a) => `The Branch Head, Punjab National Bank${a.branch ? `, ${a.branch} Branch` : ""}`,
    intro: (a) =>
      `Pursuant to the assignment of stock audit allotted to us, we visited the premises of M/s ${a.borrower_name} on ${a.inspection_date} and report as follows:`,
    checklist: [
      "unit_working", "hyp_board", "stock_register", "stock_statement_tally", "own_stock", "other_bank_charge",
      "valuation_basis", "storage", "obsolete_identified", "insurance_bank_clause", "insurance_risks",
      "debtors_verified", "related_party_debtors", "previous_irregularities",
    ],
    certificate:
      "We certify that the information furnished in this report is true to the best of our knowledge and belief, based on physical verification on a test-check basis and records produced before us.",
    sections: { particulars: "General information", checklist: "Verification of security & compliance", observations: "Adverse features / remarks" },
  },
  bob: {
    id: "bob",
    name: "Bank of Baroda",
    title: "Stock Audit Report",
    addressee: (a) => `The Branch Manager, Bank of Baroda${a.branch ? `, ${a.branch} Branch` : ""}`,
    intro: (a) =>
      `As mandated by the bank, we have conducted the stock audit of M/s ${a.borrower_name} as on ${a.inspection_date}. The report covering physical verification, valuation and drawing power is submitted below.`,
    checklist: [
      "unit_working", "hyp_board", "stock_register", "stock_statement_tally", "own_stock", "valuation_basis",
      "storage", "security_arrangements", "obsolete_identified", "insurance_bank_clause", "insurance_risks",
      "debtors_verified", "related_party_debtors", "creditors_lc", "gst_returns", "previous_irregularities",
    ],
    certificate:
      "We certify that the stock has been physically verified, valued and the drawing power arrived at as per the bank's guidelines and sanction terms. Exceptions have been reported in this report.",
    sections: { particulars: "Particulars of the borrower", checklist: "Checklist on stocks & receivables", observations: "Observations / suggestions" },
  },
};

export const FORMAT_IDS = Object.keys(FORMATS);

export function formatFor(id) {
  return FORMATS[id] || FORMATS.general;
}

/** Suggests a format from the bank name typed in. */
export function guessFormat(bankName = "") {
  const b = bankName.toLowerCase();
  if (b.includes("state bank") || /\bsbi\b/.test(b)) return "sbi";
  if (b.includes("punjab national") || /\bpnb\b/.test(b)) return "pnb";
  if (b.includes("baroda") || /\bbob\b/.test(b)) return "bob";
  return "general";
}
