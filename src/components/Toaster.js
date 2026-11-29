"use client";
import { useEffect, useRef, useState } from "react";

export default function Toaster() {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());

  useEffect(() => {
    const dismiss = (id) => {
      setItems((xs) => xs.map((t) => (t.id === id ? { ...t, out: true } : t)));
      setTimeout(() => setItems((xs) => xs.filter((t) => t.id !== id)), 220);
    };
    const onToast = (e) => {
      const id = Math.random().toString(36).slice(2);
      setItems((xs) => [...xs.slice(-2), { id, ...e.detail }]);
      timers.current.set(id, { left: 2600, start: Date.now(), t: setTimeout(() => dismiss(id), 2600) });
    };
    // Pause timers while the tab is hidden, so toasts aren't missed.
    const onVis = () => {
      for (const [id, v] of timers.current) {
        if (document.hidden) { clearTimeout(v.t); v.left -= Date.now() - v.start; }
        else { v.start = Date.now(); v.t = setTimeout(() => dismiss(id), Math.max(600, v.left)); }
      }
    };
    window.addEventListener("stocklens:toast", onToast);
    document.addEventListener("visibilitychange", onVis);
    return () => { window.removeEventListener("stocklens:toast", onToast); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  return (
    <div className="toaster" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind === "err" ? "err" : ""} ${t.out ? "out" : ""}`}>
          <span className="ic">{t.kind === "err" ? "!" : "✓"}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}
