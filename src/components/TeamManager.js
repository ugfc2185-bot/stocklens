"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { toast } from "@/lib/toast";

export default function TeamManager() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState({ email: "", role: "assistant" });
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState(null); // { name, link }

  const load = useCallback(async () => {
    try { setData(await api("/api/team")); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(fn) {
    setError("");
    setBusy(true);
    try { await fn(); await load(); } catch (e) { setError(e.message); toast(e.message, "err"); } finally { setBusy(false); }
  }

  if (!data) return <div className="muted">{error || "Loading team…"}</div>;
  const isPartner = data.me.role === "partner";

  return (
    <div>
      <header className="page-head rise">
        <div>
          <div className="eyebrow">{data.firm}</div>
          <h1 className="display">Your <em>team</em></h1>
          <div className="muted">{data.members.filter((m) => m.active).length} active members</div>
        </div>
      </header>
      {error && <div className="error mb">{error}</div>}

      {isPartner && (
        <div className="card mb rise" style={{ "--i": 1 }}>
          <div className="eyebrow">Invite</div>
          <h2>Add someone to the firm</h2>
          <p className="small muted" style={{ marginTop: 0 }}>
            <strong>Partners</strong> can finalise audits, assign work, delete audits and manage the team.{" "}
            <strong>Assistants</strong> can create audits and do the field work (stock, debtors, photos) but can&apos;t finalise.
          </p>
          <form className="row" onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await api("/api/team", { method: "POST", body: invite });
              setCreated(r);
              setInvite({ email: "", role: invite.role });
            });
          }}>
            <input className="grow" type="email" placeholder="Email (optional: leave blank for a shareable link)" value={invite.email}
              onChange={(e) => setInvite({ ...invite, email: e.target.value })} style={{ minWidth: 240 }} />
            <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })} style={{ width: 150 }}>
              <option value="assistant">Assistant</option>
              <option value="partner">Partner</option>
            </select>
            <button className="btn" disabled={busy}>Create invite</button>
          </form>
          {created && (
            <div className="ok mt">
              <div className="small">
                {created.delivered ? `Invite emailed to ${created.invite.email}. ` : ""}Share this link (valid 7 days, single use):
              </div>
              <div className="row mt" style={{ gap: 8 }}>
                <input readOnly value={created.link} onFocus={(e) => e.target.select()} className="grow" style={{ fontSize: 12 }} />
                <button type="button" className="btn sm" onClick={() => { navigator.clipboard?.writeText(created.link); toast("Invite link copied"); }}>Copy</button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="table-wrap mb">
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th className="num">Open audits</th><th>Status</th>{isPartner && <th></th>}</tr>
          </thead>
          <tbody>
            {data.members.map((m) => (
              <tr key={m.id} className={m.active ? "" : "dim"}>
                <td>
                  <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                    <span className="avatar" style={{ width: 28, height: 28, opacity: m.active ? 1 : 0.4 }}>{m.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
                    <span style={{ fontWeight: 600 }}>{m.name}{m.id === data.me.id && <span className="muted" style={{ fontWeight: 400 }}> (you)</span>}</span>
                  </div>
                </td>
                <td>
                  {m.email}{" "}
                  {!m.email_verified_at && <span className="badge amber">Unverified</span>}
                </td>
                <td>
                  {isPartner && m.id !== data.me.id && m.active ? (
                    <select value={m.role} disabled={busy} style={{ width: 130 }}
                      onChange={(e) => run(() => api(`/api/team/${m.id}`, { method: "PATCH", body: { role: e.target.value } }))}>
                      <option value="assistant">Assistant</option>
                      <option value="partner">Partner</option>
                    </select>
                  ) : (
                    <span className={`badge ${m.role === "partner" ? "blue" : "grey"}`}>{m.role === "partner" ? "Partner" : "Assistant"}</span>
                  )}
                </td>
                <td className="num">{m.open_audits}</td>
                <td>{m.active ? <span className="badge green">Active</span> : <span className="badge grey">Deactivated</span>}</td>
                {isPartner && (
                  <td className="right">
                    {m.id !== data.me.id && m.active && (
                      <button className="btn ghost sm" disabled={busy} style={{ marginRight: 6 }}
                        onClick={() => run(async () => setResetFor(await api(`/api/team/${m.id}/reset-link`, { method: "POST" })))}>
                        Reset link
                      </button>
                    )}
                    {m.id !== data.me.id && (
                      <button className={`btn sm ${m.active ? "danger" : "ghost"}`} disabled={busy}
                        onClick={() => {
                          if (m.active && !confirm(`Deactivate ${m.name}? They won't be able to log in.`)) return;
                          run(() => api(`/api/team/${m.id}`, { method: "PATCH", body: { active: !m.active } }));
                        }}>
                        {m.active ? "Deactivate" : "Reactivate"}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {resetFor && (
        <div className="card mb rise">
          <div className="eyebrow">Password reset</div>
          <h2>Send this link to {resetFor.name}</h2>
          <p className="small muted" style={{ marginTop: 0 }}>It works once and expires in 24 hours. Share it privately (for example on WhatsApp).</p>
          <div className="row" style={{ gap: 8 }}>
            <input readOnly value={resetFor.link} onFocus={(e) => e.target.select()} className="grow" style={{ fontSize: 12 }} />
            <button type="button" className="btn sm" onClick={() => { navigator.clipboard?.writeText(resetFor.link); toast("Reset link copied"); }}>Copy</button>
            <button type="button" className="btn ghost sm" onClick={() => setResetFor(null)}>Done</button>
          </div>
        </div>
      )}

      {isPartner && (
        <div className="card mb">
          <div className="eyebrow">Your data</div>
          <h2>Download a copy of all firm data</h2>
          <p className="small muted" style={{ marginTop: 0 }}>
            Every audit, stock line, debtor, creditor, checklist and photo for {data.firm}, as one JSON file. Keep it as your own backup.
          </p>
          <a className="btn light" href="/api/export" onClick={() => toast("Preparing your export…")}>Download all data</a>
        </div>
      )}

      {isPartner && data.invites.length > 0 && (
        <div className="card">
          <h2>Pending invites</h2>
          <table>
            <tbody>
              {data.invites.map((i) => (
                <tr key={i.id}>
                  <td>{i.email || <span className="muted">Shareable link</span>}</td>
                  <td>{i.role === "partner" ? "Partner" : "Assistant"}</td>
                  <td className="muted small">Expires {new Date(i.expires_at).toLocaleDateString("en-IN")}</td>
                  <td className="right">
                    <button className="btn danger sm" disabled={busy} onClick={() => run(() => api(`/api/team/invites/${i.id}`, { method: "DELETE" }))}>Revoke</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
