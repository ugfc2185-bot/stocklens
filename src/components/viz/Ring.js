/** Segmented progress ring (e.g. checklist yes / no / n/a). */
export default function Ring({ size = 92, stroke = 9, parts, total, label, sub }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.08)" strokeWidth={stroke} />
        {parts.filter((p) => p.value > 0).map((p) => {
          const len = (p.value / Math.max(total, 1)) * c;
          const el = (
            <circle key={p.key} className="arc" cx={size / 2} cy={size / 2} r={r} stroke={p.color} strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-offset} />
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="label"><b>{label}</b><span className="small muted">{sub}</span></div>
    </div>
  );
}
