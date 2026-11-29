"use client";
import { useState } from "react";
import { CHECKLIST, formatFor } from "@/lib/formats";

const OPTIONS = [["yes", "Yes"], ["no", "No"], ["na", "N/A"]];

export default function Checklist({ audit, locked, onSave }) {
  const fmt = formatFor(audit.report_format);
  const [values, setValues] = useState(audit.checklist || {});
  const [status, setStatus] = useState("");

  async function save(next) {
    setValues(next);
    setStatus("Saving…");
    try {
      await onSave({ checklist: next });
      setStatus("Saved");
    } catch (e) {
      setStatus(e.message);
    }
  }
  const set = (k, patch) => ({ ...values, [k]: { answer: "", remark: "", ...values[k], ...patch } });
  const answered = fmt.checklist.filter((k) => values[k]?.answer).length;

  return (
    <div className="card">
      <div className="row between mb">
        <div>
          <div className="eyebrow">{fmt.name}</div>
          <h2 style={{ margin: 0 }}>{fmt.sections.checklist}</h2>
          <div className="small muted">{answered} of {fmt.checklist.length} answered</div>
        </div>
        <span className="small muted">{status}</span>
      </div>
      <div className="table-wrap">
        <table className="checklist">
          <thead><tr><th>#</th><th>Point</th><th>Answer</th><th>Remarks</th></tr></thead>
          <tbody>
            {fmt.checklist.map((k, i) => (
              <tr key={k}>
                <td className="muted">{i + 1}</td>
                <td>{CHECKLIST[k]}</td>
                <td>
                  <div className="seg">
                    {OPTIONS.map(([v, label]) => (
                      <button key={v} type="button" disabled={locked}
                        className={`${v} ${values[k]?.answer === v ? "on" : ""}`}
                        onClick={() => save(set(k, { answer: values[k]?.answer === v ? "" : v }))}>
                        {label}
                      </button>
                    ))}
                  </div>
                </td>
                <td>
                  <input disabled={locked} defaultValue={values[k]?.remark || ""} placeholder="Optional"
                    onBlur={(e) => e.target.value !== (values[k]?.remark || "") && save(set(k, { remark: e.target.value }))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
