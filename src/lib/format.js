/** Compact Indian notation: ₹31.32 L, ₹2.40 Cr */
export function compactINR(n) {
  const v = Math.abs(Number(n) || 0);
  const s = n < 0 ? "−" : "";
  if (v >= 1e7) return `${s}₹${(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `${s}₹${(v / 1e5).toFixed(2)} L`;
  if (v >= 1e3) return `${s}₹${(v / 1e3).toFixed(1)} K`;
  return `${s}₹${v.toFixed(0)}`;
}
export const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
