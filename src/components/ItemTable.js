"use client";
import { useState } from "react";
import { api, parseCSV, normaliseDate } from "@/lib/client";
import { toast } from "@/lib/toast";

/**
 * Generic editable table for stock / debtors / creditors.
 * columns: [{ key, label, type: 'text'|'number'|'date'|'select', options, num }]
 * extra:   [{ label, render(row), num }]  — computed, read-only columns
 */
export default function ItemTable({ auditId, kind, rows, columns, extra = [], defaults = {}, footer, locked, onChange, csvExample }) {
  const blank = () => Object.fromEntries(columns.map((c) => [c.key, defaults[c.key] ?? ""]));
  const [draft, setDraft] = useState(blank);
  const [editing, setEditing] = useState(null); // { id, values }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [csv, setCsv] = useState("");
  const [fresh, setFresh] = useState(new Set());
  const base = `/api/audits/${auditId}/${kind}`;

  async function run(fn, msg) {
    setError("");
    setBusy(true);
    try {
      const out = await fn();
      await onChange();
      if (out?.rows) setFresh(new Set(out.rows.map((r) => r.id)));
      if (msg) toast(typeof msg === "function" ? msg(out) : msg);
    } catch (e) {
      setError(e.message);
      toast(e.message, "err");
    } finally {
      setBusy(false);
    }
  }

  const add = (e) => {
    e.preventDefault();
    run(async () => {
      const out = await api(base, { method: "POST", body: draft });
      setDraft(blank());
      return out;
    }, "Row added");
  };

  const save = () => run(async () => {
    await api(`${base}/${editing.id}`, { method: "PATCH", body: editing.values });
    setFresh(new Set([editing.id]));
    setEditing(null);
  }, "Changes saved");

  const remove = (id) => {
    if (!confirm("Delete this row?")) return;
    run(() => api(`${base}/${id}`, { method: "DELETE" }), "Row deleted");
  };

  const importCsv = () => run(async () => {
    const parsed = parseCSV(csv).map((r) => {
      const out = { ...defaults };
      for (const c of columns) {
        if (r[c.key] !== undefined && r[c.key] !== "") out[c.key] = c.type === "date" ? normaliseDate(r[c.key]) : r[c.key];
      }
      return out;
    });
    if (!parsed.length) throw new Error("No rows found. First line must be the header row.");
    const out = await api(base, { method: "POST", body: { rows: parsed } });
    setCsv("");
    setShowImport(false);
    return out;
  }, (out) => `Imported ${out.rows.length} rows`);

  async function readFile(e) {
    const f = e.target.files?.[0];
    if (f) setCsv(await f.text());
  }

  const input = (c, value, onVal) => {
    if (c.type === "select") {
      return (
        <select value={value ?? ""} onChange={(e) => onVal(e.target.value)}>
          {c.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
        </select>
      );
    }
    return (
      <input type={c.type || "text"} step={c.type === "number" ? "any" : undefined} min={c.type === "number" ? 0 : undefined}
        value={value ?? ""} placeholder={c.placeholder} required={c.required} onChange={(e) => onVal(e.target.value)} />
    );
  };

  const display = (c, row) => {
    if (c.render) return c.render(row);
    const v = row[c.key];
    if (c.type === "select") return (c.options.find((o) => (o.value ?? o) === v)?.label ?? v) || "—";
    if (c.type === "number") return v === null || v === undefined ? "—" : Number(v).toLocaleString("en-IN");
    return v || "—";
  };

  return (
    <div>
      {!locked && (
        <form onSubmit={add} className="card mb">
          <div className="row between mb">
            <div><div className="eyebrow">New entry</div><h2 style={{ margin: 0 }}>Add a row</h2></div>
            <button type="button" className="btn ghost sm" onClick={() => setShowImport((s) => !s)}>
              {showImport ? "Close import" : "Import CSV / Excel paste"}
            </button>
          </div>
          {showImport ? (
            <div className="drop">
              <p className="small" style={{ marginTop: 0 }}>
                Paste rows from Excel (with a header row) or upload a .csv. Column names: <code>{columns.map((c) => c.key).join(", ")}</code>
              </p>
              <input type="file" accept=".csv,text/csv" onChange={readFile} className="mb" />
              <textarea value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={csvExample} style={{ fontFamily: "monospace", fontSize: 12 }} />
              <div className="row mt">
                <button type="button" className="btn" disabled={busy || !csv.trim()} onClick={importCsv}>Import rows</button>
                <span className="small muted">{csv.trim() ? `${parseCSV(csv).length} row(s) detected` : ""}</span>
              </div>
            </div>
          ) : (
            <div className="form-grid">
              {columns.map((c) => (
                <div key={c.key}>
                  <label>{c.label}</label>
                  {input(c, draft[c.key], (v) => setDraft((d) => ({ ...d, [c.key]: v })))}
                </div>
              ))}
              <div style={{ alignSelf: "end" }}>
                <button className="btn" disabled={busy}>+ Add</button>
              </div>
            </div>
          )}
        </form>
      )}

      {error && <div className="error mb">{error}</div>}

      {rows.length === 0 ? (
        <div className="card empty"><div className="display">Nothing here yet</div><div className="small">Add a row above, or import from Excel / CSV.</div></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {columns.map((c) => <th key={c.key} className={c.type === "number" ? "num" : ""}>{c.label}</th>)}
                {extra.map((x) => <th key={x.label} className={x.num ? "num" : ""}>{x.label}</th>)}
                {!locked && <th></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const isEdit = editing?.id === row.id;
                return (
                  <tr key={row.id} className={fresh.has(row.id) ? "flash" : ""}>
                    <td className="muted">{i + 1}</td>
                    {columns.map((c) => (
                      <td key={c.key} className={c.type === "number" ? "num" : c.type === "date" ? "nowrap" : ""} style={c.key === "description" || c.key === "party" ? { minWidth: 170 } : undefined}>
                        {isEdit
                          ? input(c, editing.values[c.key], (v) => setEditing((s) => ({ ...s, values: { ...s.values, [c.key]: v } })))
                          : display(c, row)}
                      </td>
                    ))}
                    {extra.map((x) => <td key={x.label} className={x.num ? "num" : ""}>{x.render(row)}</td>)}
                    {!locked && (
                      <td className="right" style={{ whiteSpace: "nowrap" }}>
                        {isEdit ? (
                          <>
                            <button className="btn sm" disabled={busy} onClick={save}>Save</button>{" "}
                            <button className="btn light sm" onClick={() => setEditing(null)}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <button className="btn ghost sm"
                              onClick={() => setEditing({ id: row.id, values: Object.fromEntries(columns.map((c) => [c.key, row[c.key] ?? ""])) })}>
                              Edit
                            </button>
                            <button className="btn danger sm" onClick={() => remove(row.id)} aria-label="Delete">✕</button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {footer}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
