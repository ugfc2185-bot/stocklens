"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import CrateScene from "./CrateScene";
import Waterfall from "../viz/Waterfall";
import CoverageMeter from "../viz/CoverageMeter";
import { compactINR } from "@/lib/format";

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const inr = (n) => (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Chapter visibility windows on story progress p
const CHAPTERS = [
  { id: "hero", in: -1, out: 0.1 },
  { id: "count", in: 0.2, out: 0.4 },
  { id: "sift", in: 0.5, out: 0.66 },
  { id: "prove", in: 0.8, out: 2 },
];
const fade = (p, c) => {
  const up = c.in < 0 ? 1 : clamp((p - c.in) / 0.06);
  const down = c.out > 1 ? 1 : 1 - clamp((p - c.out) / 0.05);
  return Math.min(up, down);
};

function Nav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`lp-nav ${solid ? "solid" : ""}`}>
      <Link href="/" className="logo"><img src="/icon.svg" alt="" width="28" height="28" className="mark" /> StockLens</Link>
      <nav className="lp-links">
        <a href="#demo">Live demo</a>
        <a href="#features">Features</a>
        <a href="#pricing">Pricing</a>
        <a href="#faq">FAQ</a>
      </nav>
      <div className="row" style={{ gap: 8 }}>
        <Link href="/login" className="btn ghost sm">Log in</Link>
        <Link href="/register" className="btn sm">Start free</Link>
      </div>
    </header>
  );
}

function Reveal({ children, as: Tag = "div", delay = 0, className = "", ...rest }) {
  const ref = useRef(null);
  const [inView, setIn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect(); } }, { rootMargin: "0px 0px -12% 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${inView ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</Tag>;
}

function Slider({ label, value, min, max, step, onChange, fmt }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="lp-slider">
      <span className="row between"><span>{label}</span><b className="mono">{fmt(value)}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ "--fill": `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function LiveDemo() {
  const [v, setV] = useState({ stock: 5200000, inel: 16, cred: 1330000, sm: 25, debt: 1475000, dm: 40, os: 4650000, limit: 5000000 });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const s = useMemo(() => {
    const ineligibleStock = (v.stock * v.inel) / 100;
    const eligibleStock = v.stock - ineligibleStock;
    const paidStock = Math.max(0, eligibleStock - v.cred);
    const stockDP = paidStock * (1 - v.sm / 100);
    const debtorDP = v.debt * (1 - v.dm / 100);
    const computedDP = stockDP + debtorDP;
    const drawingPower = Math.min(computedDP, v.limit);
    return {
      physicalStock: v.stock, ineligibleStock, eligibleStock, totalCreditors: v.cred, paidStock, stockDP, debtorDP, computedDP,
      sanctionedLimit: v.limit, drawingPower, outstanding: v.os, excessDrawing: v.os - drawingPower,
    };
  }, [v]);
  const L = (n) => compactINR(n);
  return (
    <div className="lp-demo">
      <div className="lp-demo-controls">
        <Slider label="Physical stock" value={v.stock} min={1000000} max={10000000} step={50000} onChange={set("stock")} fmt={L} />
        <Slider label="Slow / obsolete / damaged" value={v.inel} min={0} max={50} step={1} onChange={set("inel")} fmt={(x) => `${x}%`} />
        <Slider label="Trade creditors" value={v.cred} min={0} max={5000000} step={50000} onChange={set("cred")} fmt={L} />
        <Slider label="Margin on stock" value={v.sm} min={10} max={40} step={1} onChange={set("sm")} fmt={(x) => `${x}%`} />
        <Slider label="Eligible book debts" value={v.debt} min={0} max={5000000} step={50000} onChange={set("debt")} fmt={L} />
        <Slider label="Outstanding balance" value={v.os} min={500000} max={8000000} step={50000} onChange={set("os")} fmt={L} />
      </div>
      <div className="lp-demo-out">
        <div className="hero lp-demo-hero">
          <div className="row between">
            <div className="eyebrow">Drawing power</div>
            <span className={`badge ${s.excessDrawing > 0 ? "red" : "green"}`}>{s.excessDrawing > 0 ? `Shortfall ${L(s.excessDrawing)}` : "Within DP"}</span>
          </div>
          <div className="hero-figure" style={{ fontSize: "clamp(2.2rem,4vw,3.2rem)" }}><span className="cur">₹</span>{inr(s.drawingPower)}</div>
          <div style={{ marginTop: 30 }}><CoverageMeter s={s} /></div>
        </div>
        <div className="card" style={{ marginTop: 14 }}>
          <Waterfall s={s} audit={{ stock_margin: v.sm, debtor_margin: v.dm, debtor_age_limit: 90, exclude_slow_moving: true }} compact />
        </div>
      </div>
    </div>
  );
}

const FAQS = [
  ["Is my clients' data safe?", "Each firm only sees its own audits, and every permission is checked on the server. Passwords are hashed, and reset links are single-use and expire. You can also run StockLens on your own computer, so the data never leaves your office."],
  ["Which banks' report formats are included?", "State Bank of India, Punjab National Bank, Bank of Baroda, and a general ICAI-style format. Each has its own wording, checklist and certificate. Formats follow common bank practice; check them against your bank's latest circular."],
  ["Can my article assistants use it?", "Yes. Partners invite assistants, assign audits and finalise. Assistants do the field work (stock, debtors, photos) but can't finalise or delete."],
  ["Does it work at the godown on a phone?", "Yes. It works in the phone browser and can be added to the home screen. Photos use the camera and are stamped with GPS and time."],
  ["Can I still work in Excel?", "Yes. Import stock, debtors and creditors from Excel or CSV, and export the full working back to Excel with live formulas."],
  ["What does it cost?", "It's free during early access. Firm plans will follow. Early users keep their pricing."],
];

export default function Landing() {
  const storyRef = useRef(null);
  const chapterRefs = useRef({});
  const counterRef = useRef(null);
  const cueRef = useRef(null);

  const onProgress = useCallback((p) => {
    for (const c of CHAPTERS) {
      const el = chapterRefs.current[c.id];
      if (!el) continue;
      const o = fade(p, c);
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translate3d(0, ${((1 - o) * (p > c.out ? -30 : 30)).toFixed(1)}px, 0)`;
      el.style.filter = o < 0.98 ? `blur(${((1 - o) * 8).toFixed(1)}px)` : "none";
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
    }
    if (counterRef.current) counterRef.current.textContent = inr(3131617.5 * clamp((p - 0.8) / 0.12));
    if (cueRef.current) cueRef.current.style.opacity = String(1 - clamp(p / 0.04));
  }, []);

  const ref = (id) => (el) => (chapterRefs.current[id] = el);

  return (
    <div className="lp">
      <CrateScene storyRef={storyRef} onProgress={onProgress} />
      <Nav />

      {/* ---------- Scroll story ---------- */}
      <section ref={storyRef} className="lp-story">
        <div className="lp-sticky">
          <div ref={ref("hero")} className="lp-chapter lp-hero">
            <div className="eyebrow lp-eyebrow">Bank stock audits, rebuilt</div>
            <h1 className="display">Count it once.<br /><em>Prove it</em> to the bank.</h1>
            <p className="lp-lede">
              Stock verification, drawing power and bank-format reports in one place, built for CA firms that do bank stock audits.
            </p>
            <div className="row" style={{ gap: 10, marginTop: 28 }}>
              <Link href="/register" className="btn lp-cta">Start free</Link>
              <a href="#demo" className="btn ghost lp-cta">Try the live demo</a>
            </div>
          </div>

          <div ref={ref("count")} className="lp-chapter lp-side">
            <div className="lp-num">01 · Count</div>
            <h2 className="display">Every carton,<br />on the record.</h2>
            <p>Book quantity against physical, item by item, on your phone in the godown. Every photo is stamped with GPS and time.</p>
          </div>

          <div ref={ref("sift")} className="lp-chapter lp-side">
            <div className="lp-num">02 · Sift</div>
            <h2 className="display">What doesn&apos;t count<br /><em>falls away.</em></h2>
            <p>Slow-moving, obsolete and damaged stock is excluded automatically. Then trade creditors and the bank&apos;s margin come off.</p>
            <div className="lp-legend">
              <span><i style={{ background: "#ec8576" }} />Ineligible</span>
              <span><i style={{ background: "#5d6773" }} />Creditors</span>
              <span><i style={{ background: "#785437" }} />Margin</span>
            </div>
          </div>

          <div ref={ref("prove")} className="lp-chapter lp-side">
            <div className="lp-num">03 · Prove</div>
            <h2 className="display">Drawing power,<br /><em>settled.</em></h2>
            <div className="lp-counter"><span className="cur">₹</span><span ref={counterRef}>0.00</span></div>
            <p>Stock plus eligible book debts, capped at the limit, set against ₹46.50 L outstanding. The ₹15.18 L shortfall is flagged before the bank finds it.</p>
            <div className="lp-legend">
              <span><i style={{ background: "#d6a776" }} />Stock DP</span>
              <span><i style={{ background: "#86bfa2" }} />Book debts</span>
              <span><i style={{ border: "1.5px dashed #ec8576" }} />Shortfall</span>
            </div>
          </div>

          <div ref={cueRef} className="lp-cue"><span />Scroll</div>
        </div>
      </section>

      {/* ---------- Content ---------- */}
      <main className="lp-content">
        <section id="demo" className="lp-section">
          <Reveal className="lp-head">
            <div className="eyebrow">Live demo</div>
            <h2 className="display">Move a slider.<br />Watch the DP <em>move with it.</em></h2>
            <p className="lp-sub">This is the same drawing-power engine the app uses, running in your browser.</p>
          </Reveal>
          <Reveal delay={120}><LiveDemo /></Reveal>
        </section>

        <section id="features" className="lp-section">
          <Reveal className="lp-head">
            <div className="eyebrow">Everything in the audit</div>
            <h2 className="display">From the godown floor<br />to the <em>bank&apos;s desk.</em></h2>
          </Reveal>
          <div className="bento">
            <Reveal className="tile t-wide" delay={0}>
              <div className="eyebrow">Red flags</div>
              <h3>Exceptions, found for you</h3>
              <ul className="flags" style={{ marginTop: 12 }}>
                <li className="high"><span className="dot">!</span><span>Outstanding exceeds drawing power by ₹15,18,382.50</span></li>
                <li className="high"><span className="dot">!</span><span>Stock statement is 104 days old (over 3 months)</span></li>
                <li className="medium"><span className="dot">•</span><span>3 items physically short versus book quantity</span></li>
              </ul>
            </Reveal>
            <Reveal className="tile" delay={80}>
              <div className="eyebrow">Excel</div>
              <h3>Live-formula export</h3>
              <div className="sheet">
                {[["Paid stock", "=MAX(0,B12-B13)"], ["DP on stock", "=B14*(1-B6/100)"], ["Drawing power", "=MIN(B19,B8)"]].map(([k, f]) => (
                  <div key={k}><span>{k}</span><code>{f}</code></div>
                ))}
              </div>
            </Reveal>
            <Reveal className="tile" delay={160}>
              <div className="eyebrow">Evidence</div>
              <h3>Geotagged photos</h3>
              <div className="pin"><span className="ping" /><span className="dot" /></div>
              <div className="mono small muted" style={{ textAlign: "center" }}>26.72710, 88.39530 · 29 Nov, 1:49 pm</div>
            </Reveal>
            <Reveal className="tile" delay={0}>
              <div className="eyebrow">Team</div>
              <h3>Partners and assistants</h3>
              <div className="avatars">
                {["DA", "RA", "NK", "SM"].map((a, i) => <span key={a} className="avatar" style={{ zIndex: 4 - i }}>{a}</span>)}
              </div>
              <p className="small muted">Assistants do the field work. Partners review, finalise and sign.</p>
            </Reveal>
            <Reveal className="tile t-wide" delay={80}>
              <div className="eyebrow">Bank formats</div>
              <h3>The report your bank expects</h3>
              <div className="formats">
                {["State Bank of India", "Punjab National Bank", "Bank of Baroda", "General (ICAI)"].map((f, i) => (
                  <span key={f} style={{ "--i": i }}>{f}</span>
                ))}
              </div>
              <p className="small muted" style={{ marginTop: 14 }}>Own title, addressee, checklist and certificate for each bank, picked automatically from the bank name.</p>
            </Reveal>
          </div>
        </section>

        <section className="lp-section">
          <Reveal className="lp-quote">
            <div className="eyebrow">Why it exists</div>
            <blockquote className="display">
              &ldquo;Built by a practising auditor who does <em>bank stock audits</em>, to replace the paper sheets, the Excel and the WhatsApp photos.&rdquo;
            </blockquote>
          </Reveal>
        </section>

        <section id="pricing" className="lp-section">
          <Reveal className="lp-head">
            <div className="eyebrow">Pricing</div>
            <h2 className="display">Free while we&apos;re in <em>early access.</em></h2>
          </Reveal>
          <div className="prices">
            <Reveal className="price" delay={0}>
              <div className="eyebrow">Early access</div>
              <div className="amt display">Free</div>
              <ul>
                <li>Unlimited audits</li><li>All bank formats</li><li>Excel export and PDF reports</li><li>Your whole team</li>
              </ul>
              <Link href="/register" className="btn">Start free</Link>
            </Reveal>
            <Reveal className="price muted-card" delay={120}>
              <div className="eyebrow">Firm plan</div>
              <div className="amt display">Coming soon</div>
              <ul>
                <li>Everything in early access</li><li>Offline mode for godowns</li><li>More bank formats</li><li>Priority support</li>
              </ul>
              <span className="small muted">Early users keep their pricing.</span>
            </Reveal>
          </div>
        </section>

        <section id="faq" className="lp-section lp-narrow">
          <Reveal className="lp-head">
            <div className="eyebrow">FAQ</div>
            <h2 className="display">Questions, <em>answered.</em></h2>
          </Reveal>
          <div className="faq">
            {FAQS.map(([q, a], i) => (
              <Reveal as="details" key={q} delay={i * 50}>
                <summary>{q}<span className="plus" aria-hidden /></summary>
                <div className="ans"><p>{a}</p></div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="lp-section lp-final">
          <Reveal>
            <h2 className="display">Your next stock audit,<br /><em>done properly.</em></h2>
            <div className="row" style={{ justifyContent: "center", gap: 10, marginTop: 28 }}>
              <Link href="/register" className="btn lp-cta">Start free</Link>
              <Link href="/login" className="btn ghost lp-cta">Log in</Link>
            </div>
          </Reveal>
        </section>

        <footer className="lp-foot">
          <span className="row" style={{ gap: 8 }}><img src="/icon.svg" alt="" width="20" height="20" style={{ borderRadius: 6 }} /> StockLens</span>
          <span className="row" style={{ gap: 16 }}>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <span>© {new Date().getFullYear()} Ledgerline Labs · Built in India</span>
          </span>
        </footer>
      </main>
    </div>
  );
}
