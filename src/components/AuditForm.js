"use client";
import { useState } from "react";
import { FORMATS } from "@/lib/formats";

const FORMAT_OPTS = Object.values(FORMATS).map((f) => ({ value: f.id, label: f.name }));

const today = () => new Date().toISOString().slice(0, 10);

const GROUPS = [
  {
    title: "Borrower & bank",
    fields: [
      ["borrower_name", "Borrower name *", "text", { required: true }],
      ["bank_name", "Bank *", "text", { required: true, placeholder: "e.g. State Bank of India" }],
      ["branch", "Branch", "text"],
      ["account_no", "Account no.", "text"],
      ["facility", "Facility", "text", { placeholder: "Cash Credit" }],
      ["borrower_address", "Godown / unit address", "text", { span: "span2" }],
      ["report_format", "Report format", "select", { options: FORMAT_OPTS, hint: "Auto-picked from the bank name; change if needed" }],
    ],
  },
  {
    title: "Limit & margins",
    fields: [
      ["sanctioned_limit", "Sanctioned limit (₹)", "number"],
      ["outstanding", "Outstanding balance (₹)", "number"],
      ["stock_margin", "Margin on stock (%)", "number", { hint: "Usually 20–30%" }],
      ["debtor_margin", "Margin on book debts (%)", "number", { hint: "Usually 40–50%" }],
      ["debtor_age_limit", "Debtors eligible up to (days)", "number", { hint: "Usually 90 days" }],
      ["slow_moving_days", "Slow-moving after (days)", "number", { hint: "No movement for this long → flagged" }],
      ["exclude_slow_moving", "Exclude slow-moving stock from DP", "checkbox"],
    ],
  },
  {
    title: "Dates & borrower's stock statement",
    fields: [
      ["inspection_date", "Inspection date", "date"],
      ["stock_statement_date", "Stock statement date", "date"],
      ["declared_stock", "Stock as per statement (₹)", "number"],
      ["declared_debtors", "Debtors as per statement (₹)", "number"],
      ["declared_creditors", "Creditors as per statement (₹)", "number"],
    ],
  },
  {
    title: "Insurance",
    fields: [
      ["insurance_amount", "Stock insurance cover (₹)", "number"],
      ["insurance_expiry", "Policy expiry", "date"],
    ],
  },
  {
    title: "Sign-off",
    fields: [
      ["auditor_name", "Auditor / firm", "text"],
      ["udin", "UDIN", "text", { placeholder: "18-digit UDIN" }],
      ["observations", "Observations & comments", "textarea", { span: "full" }],
    ],
  },
];

export const AUDIT_DEFAULTS = {
  facility: "Cash Credit",
  stock_margin: 25,
  debtor_margin: 40,
  debtor_age_limit: 90,
  slow_moving_days: 180,
  exclude_slow_moving: true,
  inspection_date: today(),
};

export default function AuditForm({ initial = AUDIT_DEFAULTS, onSubmit, submitLabel = "Save", groups, disabled }) {
  const [values, setValues] = useState(() => ({ ...AUDIT_DEFAULTS, ...initial }));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => {
    setSaved(false);
    setValues((s) => ({ ...s, [k]: v }));
  };

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSubmit(values);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const shown = groups ? GROUPS.filter((g) => groups.includes(g.title)) : GROUPS;

  return (
    <form onSubmit={submit}>
      {shown.map((g) => (
        <fieldset key={g.title} disabled={disabled}>
          <legend>{g.title}</legend>
          <div className="form-grid">
            {g.fields.map(([key, label, type, opt = {}]) => (
              <div key={key} className={opt.span || ""}>
                {type === "checkbox" ? (
                  <label className="row" style={{ gap: 8, marginTop: 24, fontWeight: 600 }}>
                    <input type="checkbox" checked={!!values[key]} onChange={(e) => set(key, e.target.checked)} />
                    {label}
                  </label>
                ) : (
                  <>
                    <label htmlFor={key}>{label}</label>
                    {type === "select" ? (
                      <select id={key} value={values[key] ?? ""} onChange={(e) => set(key, e.target.value)}>
                        {!values[key] && <option value="">Auto (from bank name)</option>}
                        {opt.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : type === "textarea" ? (
                      <textarea id={key} value={values[key] ?? ""} onChange={(e) => set(key, e.target.value)}
                        placeholder="e.g. Stock found stored in a dry godown, hypothecation board displayed…" />
                    ) : (
                      <input id={key} type={type} step={type === "number" ? "any" : undefined} min={type === "number" ? 0 : undefined}
                        value={values[key] ?? ""} required={opt.required} placeholder={opt.placeholder}
                        onChange={(e) => set(key, e.target.value)} />
                    )}
                    {opt.hint && <div className="hint">{opt.hint}</div>}
                  </>
                )}
              </div>
            ))}
          </div>
        </fieldset>
      ))}
      {error && <div className="error mb">{error}</div>}
      {!disabled && (
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
          {saved && <span className="ok small">Saved</span>}
        </div>
      )}
    </form>
  );
}
