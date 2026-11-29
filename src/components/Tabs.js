"use client";
import { useLayoutEffect, useRef, useState } from "react";

/** Segmented tabs with a sliding indicator that follows the active tab. */
export default function Tabs({ tabs, value, onChange }) {
  const refs = useRef({});
  const [box, setBox] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[value];
      if (el) setBox({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [value, tabs]);

  return (
    <div className="tabs" role="tablist">
      {box && <span className="indicator" style={{ width: box.w, transform: `translateX(${box.x}px)` }} />}
      {tabs.map(([k, label, count]) => (
        <button key={k} ref={(el) => (refs.current[k] = el)} role="tab" aria-selected={value === k}
          className={`tab ${value === k ? "active" : ""}`} onClick={() => onChange(k)}>
          {label}
          {count !== undefined && <span className="count">{count}</span>}
        </button>
      ))}
    </div>
  );
}
