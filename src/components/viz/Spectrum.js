"use client";
import { useState } from "react";
import { compactINR } from "@/lib/format";

/** Proportional segmented bar with a linked legend (hovering either highlights both). */
export default function Spectrum({ segments, note }) {
  const [hl, setHl] = useState(null);
  const total = segments.reduce((t, s) => t + s.value, 0);
  if (!total) return <div className="muted small">Nothing recorded yet.</div>;
  return (
    <div onMouseLeave={() => setHl(null)}>
      <div className="spectrum" style={hl ? { "--dim": 1 } : undefined}>
        {segments.filter((s) => s.value > 0).map((s, i) => (
          <i key={s.key} className={hl === s.key ? "hl" : ""} onMouseEnter={() => setHl(s.key)}
            style={{ flexGrow: s.value, background: s.color, "--i": i, opacity: hl && hl !== s.key ? 0.4 : undefined }}
            title={`${s.label}: ${compactINR(s.value)}`} />
        ))}
      </div>
      <div className="spectrum-legend">
        {segments.map((s) => (
          <div key={s.key} className={hl === s.key ? "hl" : ""} onMouseEnter={() => setHl(s.key)}>
            <span className="k"><i style={{ background: s.color }} />{s.label}</span>
            <span className={`v ${s.excluded ? "x" : ""}`}>{compactINR(s.value)}</span>
          </div>
        ))}
      </div>
      {note && <div className="cutoff-note">{note}</div>}
    </div>
  );
}
