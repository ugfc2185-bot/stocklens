"use client";
import { useEffect, useRef, useState } from "react";

const formatINR = (n, digits = 2) =>
  (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Tweens to new values with a strong ease-out. Counts up once on mount. */
export default function AnimatedNumber({ value, digits = 2, duration = 750, prefix = "", signed = false }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    const target = Number(value) || 0;
    if (reduce || start === target) { from.current = target; setShown(target); return; }
    const t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    cancelAnimationFrame(raf.current);
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const v = start + (target - start) * ease(p);
      setShown(v);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf.current); from.current = target; };
  }, [value, duration]);

  const sign = shown < 0 ? "−" : signed && shown > 0 ? "+" : "";
  return <>{sign}{prefix}{formatINR(Math.abs(shown), digits)}</>;
}

