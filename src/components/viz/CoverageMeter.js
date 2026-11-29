import { compactINR, pct } from "@/lib/format";

/** DP vs outstanding vs limit on one track. The shortfall is hatched. */
export default function CoverageMeter({ s }) {
  const max = Math.max(s.sanctionedLimit, s.outstanding, s.drawingPower, 1) * 1.04;
  const x = (v) => `${(Math.max(0, v) / max) * 100}%`;
  const short = s.outstanding > s.drawingPower;
  const edge = (v) => { const r = v / max; return r > 0.82 ? "edge-r" : r < 0.12 ? "edge-l" : ""; };
  return (
    <div className="meter">
      <div className="meter-track" role="img"
        aria-label={`Drawing power ${compactINR(s.drawingPower)} against outstanding ${compactINR(s.outstanding)}`}>
        <div className="meter-fill" style={{ width: x(s.drawingPower) }} />
        {short && <div className="meter-gap" style={{ left: x(s.drawingPower), width: `calc(${x(s.outstanding)} - ${x(s.drawingPower)})` }} />}
        <div className={`meter-mark ${edge(s.outstanding)}`} style={{ left: x(s.outstanding) }}><span>OUTSTANDING</span></div>
        {s.sanctionedLimit > 0 && <div className={`meter-mark limit ${edge(s.sanctionedLimit)}`} style={{ left: x(s.sanctionedLimit) }}><span>LIMIT {compactINR(s.sanctionedLimit)}</span></div>}
      </div>
      <div className="meter-legend">
        <span>DP {compactINR(s.drawingPower)}</span>
        <span>{short ? `${pct(s.drawingPower, s.outstanding)}% of outstanding covered` : "Outstanding fully covered"}</span>
      </div>
    </div>
  );
}
