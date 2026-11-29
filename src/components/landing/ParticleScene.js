"use client";
import { useEffect, useRef } from "react";

/*
  Particle story. ~2,500 particles morph between four shapes that act out the product:
    S0 godown + GPS pin → S1 stock rack being scanned → S2 drawing-power chart → S3 bank report + stamp
  Scroll progress p (0..1) through the story section drives the morphs.
  Particles flee the cursor and spring back; the whole field parallaxes with the mouse.
*/

const C = {
  toffee: [214, 167, 118],
  toffeeHi: [240, 200, 152],
  deep: [160, 112, 72],
  coral: [236, 133, 118],
  slate: [138, 152, 170],
  sage: [134, 191, 162],
  cream: [239, 226, 206],
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/* ---------- shape builders: return arrays of [x, y, colour] in unit space (y down) ---------- */
function makeBuilders(r) {
  const line = (out, x1, y1, x2, y2, n, col) => {
    for (let i = 0; i < n; i++) { const t = r(); out.push([lerp(x1, x2, t), lerp(y1, y2, t), col]); }
  };
  const rect = (out, x, y, w, h, n, col) => {
    const per = 2 * (w + h);
    line(out, x, y, x + w, y, Math.round((n * w) / per), col);
    line(out, x, y + h, x + w, y + h, Math.round((n * w) / per), col);
    line(out, x, y, x, y + h, Math.round((n * h) / per), col);
    line(out, x + w, y, x + w, y + h, Math.round((n * h) / per), col);
  };
  const fill = (out, x, y, w, h, n, col) => {
    for (let i = 0; i < n; i++) out.push([x + r() * w, y + r() * h, col]);
  };
  const ring = (out, cx, cy, rad, n, col, jitter = 0) => {
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, rr = rad + (r() - 0.5) * jitter; out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, col]); }
  };
  return { line, rect, fill, ring };
}

function godown(r) {
  const o = [];
  const { line, rect, fill, ring } = makeBuilders(r);
  // isometric-ish building: front face, side face, gable roof
  const fx = -0.62, fy = -0.05, fw = 0.78, fh = 0.55, dx = 0.42, dy = -0.2;
  rect(o, fx, fy, fw, fh, 260, C.toffee);
  line(o, fx + fw, fy, fx + fw + dx, fy + dy, 50, C.toffee);
  line(o, fx + fw, fy + fh, fx + fw + dx, fy + fh + dy, 50, C.deep);
  line(o, fx + fw + dx, fy + dy, fx + fw + dx, fy + fh + dy, 70, C.deep);
  // roof
  const peak = [fx + fw / 2, fy - 0.3];
  line(o, fx - 0.04, fy, peak[0], peak[1], 90, C.toffeeHi);
  line(o, peak[0], peak[1], fx + fw + 0.04, fy, 90, C.toffeeHi);
  line(o, peak[0], peak[1], peak[0] + dx, peak[1] + dy, 70, C.toffeeHi);
  line(o, peak[0] + dx, peak[1] + dy, fx + fw + dx + 0.04, fy + dy, 70, C.toffeeHi);
  line(o, fx + fw + 0.04, fy, fx + fw + dx + 0.04, fy + dy, 50, C.toffee);
  // shutter door with slats
  const sx = fx + 0.24, sw = 0.3, sy = fy + 0.18, sh = fh - 0.18;
  rect(o, sx, sy, sw, sh, 110, C.cream);
  for (let k = 1; k < 7; k++) line(o, sx, sy + (sh * k) / 7, sx + sw, sy + (sh * k) / 7, 22, C.deep);
  // stacked cartons outside
  for (const [bx, by] of [[0.72, 0.36], [0.86, 0.36], [0.79, 0.24], [0.6, 0.38]]) {
    fill(o, bx - 0.05, by - 0.05, 0.1, 0.1, 40, C.toffee);
    rect(o, bx - 0.055, by - 0.055, 0.11, 0.11, 30, C.toffeeHi);
  }
  // ground line
  line(o, -0.95, fy + fh + 0.005, 1.0, fy + fh + 0.005, 160, C.deep);
  // GPS pin above
  ring(o, 0.28, -0.62, 0.08, 90, C.coral, 0.01);
  line(o, 0.22, -0.57, 0.28, -0.44, 30, C.coral);
  line(o, 0.34, -0.57, 0.28, -0.44, 30, C.coral);
  fill(o, 0.265, -0.635, 0.03, 0.03, 20, C.cream);
  return o;
}

function rack(r) {
  const o = [];
  const { line, rect, fill } = makeBuilders(r);
  const cols = 7, rows = 4, w = 0.24, h = 0.24, gx = 0.05, gy = 0.07;
  const x0 = -((cols * w + (cols - 1) * gx) / 2), y0 = -((rows * h + (rows - 1) * gy) / 2);
  for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
    const x = x0 + c * (w + gx), y = y0 + rr * (h + gy);
    rect(o, x, y, w, h, 62, C.toffee);
    fill(o, x + 0.03, y + 0.03, w - 0.06, h - 0.06, 5, C.deep);
    // barcode label
    for (let k = 0; k < 6; k++) { const bx = x + 0.05 + k * 0.022 + (k % 2) * 0.004; line(o, bx, y + h - 0.085, bx, y + h - 0.035, 4, C.cream); }
  }
  // shelves and uprights
  for (let rr = 0; rr <= rows; rr++) line(o, x0 - 0.06, y0 + rr * (h + gy) - gy / 2, -x0 + 0.06, y0 + rr * (h + gy) - gy / 2, 90, C.slate);
  line(o, x0 - 0.06, y0 - 0.06, x0 - 0.06, -y0 + 0.06, 60, C.slate);
  line(o, -x0 + 0.06, y0 - 0.06, -x0 + 0.06, -y0 + 0.06, 60, C.slate);
  return o;
}

function chart(r) {
  const o = [];
  const { line, fill } = makeBuilders(r);
  // vertical waterfall: physical → −ineligible → −creditors → −margin → DP stock → +debts → DP
  const base = 0.5, scale = 1.05, bw = 0.17, gap = 0.08;
  const v = { phys: 1, inel: 0.163, cred: 0.257, marg: 0.145, dps: 0.435, debt: 0.171, dp: 0.606 };
  const bars = [
    [0, v.phys, C.slate], [v.phys - v.inel, v.phys, C.coral], [v.phys - v.inel - v.cred, v.phys - v.inel, C.coral],
    [v.dps, v.dps + v.marg, C.coral], [0, v.dps, C.toffee], [v.dps, v.dp, C.sage], [0, v.dp, C.toffeeHi],
  ];
  const x0 = -((bars.length * bw + (bars.length - 1) * gap) / 2);
  bars.forEach(([lo, hi, col], i) => {
    const x = x0 + i * (bw + gap), y1 = base - hi * scale, y2 = base - lo * scale;
    const n = Math.round(60 + (hi - lo) * 420);
    fill(o, x, y1, bw, y2 - y1, n, col);
    line(o, x, y1, x + bw, y1, 24, C.cream);
    if (i < bars.length - 1) line(o, x + bw, y1, x + bw + gap, y1, 8, C.slate); // connector
  });
  line(o, x0 - 0.1, base + 0.01, -x0 + 0.1, base + 0.01, 160, C.slate); // axis
  // outstanding marker line (dashed) above DP
  const os = base - 0.9 * scale;
  for (let k = 0; k < 18; k++) { const xa = x0 - 0.1 + k * 0.12; line(o, xa, os, xa + 0.06, os, 7, C.coral); }
  return o;
}

function report(r) {
  const o = [];
  const { line, rect, fill, ring } = makeBuilders(r);
  const x = -0.42, y = -0.72, w = 0.84, h = 1.38;
  rect(o, x, y, w, h, 360, C.cream);
  // folded corner
  line(o, x + w - 0.12, y, x + w, y + 0.12, 30, C.cream);
  // title
  line(o, x + 0.12, y + 0.12, x + w - 0.12, y + 0.12, 70, C.toffeeHi);
  line(o, x + 0.24, y + 0.18, x + w - 0.24, y + 0.18, 40, C.toffee);
  // paragraphs
  for (let k = 0; k < 5; k++) { const len = [0.6, 0.55, 0.62, 0.4, 0.58][k]; line(o, x + 0.08, y + 0.29 + k * 0.055, x + 0.08 + len, y + 0.29 + k * 0.055, 34, C.toffee); }
  // DP table
  const ty = y + 0.62;
  rect(o, x + 0.08, ty, w - 0.16, 0.3, 120, C.toffee);
  for (let k = 1; k < 5; k++) line(o, x + 0.08, ty + k * 0.06, x + w - 0.08, ty + k * 0.06, 34, C.deep);
  line(o, x + 0.48, ty, x + 0.48, ty + 0.3, 22, C.deep);
  fill(o, x + 0.5, ty + 0.245, 0.24, 0.05, 40, C.toffeeHi); // highlighted DP row
  // signature squiggle
  for (let i = 0; i < 70; i++) { const t = r(); o.push([x + 0.1 + t * 0.3, y + 1.15 + Math.sin(t * 14) * 0.025 - t * 0.03, C.cream]); }
  line(o, x + 0.08, y + 1.2, x + 0.44, y + 1.2, 30, C.deep);
  // stamp
  const scx = x + w - 0.16, scy = y + 1.12;
  ring(o, scx, scy, 0.16, 150, C.sage, 0.012);
  ring(o, scx, scy, 0.12, 90, C.sage, 0.008);
  line(o, scx - 0.06, scy, scx - 0.015, scy + 0.045, 30, C.sage);
  line(o, scx - 0.015, scy + 0.045, scx + 0.07, scy - 0.05, 46, C.sage);
  return o;
}

/** Resample a shape to exactly n points (shuffled so morphs spread evenly). */
function resample(pts, n, r) {
  // Shuffle first so thinning (or padding) is spread evenly over the whole shape
  const src = pts.slice();
  for (let i = src.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [src[i], src[j]] = [src[j], src[i]]; }
  const out = src.slice(0, n);
  while (out.length < n) out.push(src[Math.floor(r() * src.length)]);
  return out;
}

export default function ParticleScene({ storyRef, onProgress }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    const g = cv.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, Hh = 0, dpr = 1, S = 1, mobile = false, N = 0;
    let p = 0, raf = 0;
    let P = null; // particle arrays
    const mouse = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0 };

    const build = () => {
      const r = rng(11);
      N = mobile ? 1300 : 2500;
      const shapes = [godown(r), rack(r), chart(r), report(r)].map((s) => resample(s, N, r));
      P = {
        sx: shapes.map((s) => Float32Array.from(s, (q) => q[0])),
        sy: shapes.map((s) => Float32Array.from(s, (q) => q[1])),
        col: shapes.map((s) => s.map((q) => q[2])),
        d: Float32Array.from({ length: N }, () => r()),          // stagger
        z: Float32Array.from({ length: N }, () => r()),          // depth for parallax / size
        ph: Float32Array.from({ length: N }, () => r() * 6.283), // idle phase
        sw: Float32Array.from({ length: N }, () => (r() - 0.5) * 2), // swirl amount
        ox: new Float32Array(N), oy: new Float32Array(N),         // cursor displacement
      };
    };

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = window.innerWidth; Hh = window.innerHeight;
      const wasMobile = mobile;
      mobile = W < 760;
      cv.width = W * dpr; cv.height = Hh * dpr;
      cv.style.width = W + "px"; cv.style.height = Hh + "px";
      S = Math.min(W * (mobile ? 0.4 : 0.3), Hh * (mobile ? 0.3 : 0.4));
      if (!P || wasMobile !== mobile) build();
    };
    const onScroll = () => {
      const el = storyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      p = clamp(-rect.top / total);
      const after = clamp((-rect.top - total) / (window.innerHeight * 0.9));
      cv.style.opacity = String(1 - after * 0.86);
      onProgress?.(p);
    };
    const onMove = (e) => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      mouse.nx = (e.clientX / W) * 2 - 1; mouse.ny = (e.clientY / Hh) * 2 - 1;
    };
    const onLeave = () => { mouse.x = mouse.y = -9999; };

    const W01 = [0.06, 0.28], W12 = [0.4, 0.58], W23 = [0.68, 0.86];
    const stage = (w, d) => ease(clamp((p - w[0] - d * 0.07) / (w[1] - w[0] - 0.07)));

    const draw = (t) => {
      mouse.sx += (mouse.nx - mouse.sx) * 0.05;
      mouse.sy += (mouse.ny - mouse.sy) * 0.05;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, Hh);

      const A0 = stage(W01, 0.5), B0 = stage(W12, 0.5), C0 = stage(W23, 0.5);
      const cx = mobile ? W / 2 : W * lerp(0.66, 0.67, A0);
      const cy = mobile ? Hh * lerp(0.66, 0.32, A0) : Hh * 0.52;
      const tiltX = mouse.sx * 0.08, tiltY = mouse.sy * 0.05;
      const R = mobile ? 0 : 110, R2 = R * R;
      const time = reduce ? 0 : t;

      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < N; i++) {
        const d = P.d[i];
        const a = stage(W01, d), b = stage(W12, d), c = stage(W23, d);
        // position along the chain S0→S1→S2→S3
        let x = P.sx[0][i], y = P.sy[0][i];
        x = lerp(x, P.sx[1][i], a); y = lerp(y, P.sy[1][i], a);
        x = lerp(x, P.sx[2][i], b); y = lerp(y, P.sy[2][i], b);
        x = lerp(x, P.sx[3][i], c); y = lerp(y, P.sy[3][i], c);
        // swirl while in flight (peaks mid-transition)
        const fly = Math.sin(a * Math.PI) + Math.sin(b * Math.PI) + Math.sin(c * Math.PI);
        const sw = P.sw[i];
        x += Math.cos(P.ph[i] + time * 0.6) * 0.16 * fly * sw;
        y += Math.sin(P.ph[i] + time * 0.6) * 0.12 * fly * sw;
        // idle shimmer
        x += Math.sin(time * 0.9 + P.ph[i]) * 0.004;
        y += Math.cos(time * 0.8 + P.ph[i] * 1.3) * 0.004;

        const z = P.z[i];
        let px = cx + x * S * (1 + tiltX * y * 0.5) + mouse.sx * (z - 0.5) * 26;
        let py = cy + y * S * (1 + tiltY * x * 0.3) + mouse.sy * (z - 0.5) * 18;

        // cursor repulsion with spring back
        let tx = 0, ty = 0;
        if (R) {
          const ddx = px - mouse.x, ddy = py - mouse.y, dd = ddx * ddx + ddy * ddy;
          if (dd < R2) { const dist = Math.sqrt(dd) || 1, f = (1 - dist / R) ** 2 * 38; tx = (ddx / dist) * f; ty = (ddy / dist) * f; }
        }
        P.ox[i] += (tx - P.ox[i]) * 0.12; P.oy[i] += (ty - P.oy[i]) * 0.12;
        px += P.ox[i]; py += P.oy[i];

        // colour blend between stages
        const c0 = P.col[0][i], c1 = P.col[1][i], c2 = P.col[2][i], c3 = P.col[3][i];
        let rr = lerp(lerp(lerp(c0[0], c1[0], a), c2[0], b), c3[0], c);
        let gg = lerp(lerp(lerp(c0[1], c1[1], a), c2[1], b), c3[1], c);
        let bb = lerp(lerp(lerp(c0[2], c1[2], a), c2[2], b), c3[2], c);

        // scanner glow in the rack stage
        let boost = 0;
        if (a > 0.95 && b < 0.05) {
          const scanX = lerp(-1.05, 1.05, clamp((p - 0.29) / 0.1));
          const k = 1 - clamp(Math.abs(P.sx[1][i] - scanX) / 0.1);
          boost = k * 0.9;
        }
        const alpha = clamp(0.38 + z * 0.45 + boost * 0.5 + fly * 0.1);
        const sz = (mobile ? 1.5 : 1.7) + z * 1.3 + boost * 1.4;
        g.fillStyle = `rgba(${rr | 0},${gg | 0},${bb | 0},${alpha.toFixed(3)})`;
        g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }

      // Overlays tied to the stages
      const pulse = reduce ? 0.5 : (Math.sin(t * 2.2) + 1) / 2;
      // GPS ping on the godown
      const hero = 1 - A0;
      if (hero > 0.02) {
        const gx = cx + 0.28 * S + mouse.sx * 6, gy = cy - 0.62 * S + mouse.sy * 4;
        g.strokeStyle = `rgba(236,133,118,${(0.6 * (1 - pulse)) * hero})`;
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(gx, gy, 0.08 * S + pulse * 0.16 * S, 0, Math.PI * 2); g.stroke();
      }
      // scanner beam over the rack
      const scanVis = A0 * (1 - B0) * Math.sin(clamp((p - 0.27) / 0.14) * Math.PI);
      if (scanVis > 0.01) {
        const sxp = cx + lerp(-1.05, 1.05, clamp((p - 0.29) / 0.1)) * S;
        const grd = g.createLinearGradient(sxp - 40, 0, sxp + 40, 0);
        grd.addColorStop(0, "rgba(240,200,152,0)"); grd.addColorStop(0.5, `rgba(240,200,152,${0.28 * scanVis})`); grd.addColorStop(1, "rgba(240,200,152,0)");
        g.fillStyle = grd; g.fillRect(sxp - 40, cy - 0.66 * S, 80, 1.32 * S);
        g.fillStyle = `rgba(255,236,210,${0.9 * scanVis})`; g.fillRect(sxp - 0.75, cy - 0.66 * S, 1.5, 1.32 * S);
      }
      // stamp halo on the report
      if (C0 > 0.6) {
        const k = (C0 - 0.6) / 0.4;
        const sxp = cx + (0.42 - 0.16) * S, syp = cy + (-0.72 + 1.12) * S;
        const rad = 0.16 * S * (1 + pulse * 0.25);
        const grd = g.createRadialGradient(sxp, syp, 0, sxp, syp, rad * 1.8);
        grd.addColorStop(0, `rgba(134,191,162,${0.22 * k})`); grd.addColorStop(1, "rgba(134,191,162,0)");
        g.fillStyle = grd; g.beginPath(); g.arc(sxp, syp, rad * 1.8, 0, Math.PI * 2); g.fill();
      }
      g.globalCompositeOperation = "source-over";
    };

    size(); onScroll();
    window.addEventListener("resize", size);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    const t0 = performance.now();
    let visible = true;
    const loop = (now) => { if (!visible) return; draw((now - t0) / 1000); raf = requestAnimationFrame(loop); };
    const onVis = () => { visible = !document.hidden; if (visible) raf = requestAnimationFrame(loop); };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [storyRef, onProgress]);

  return <canvas ref={canvasRef} className="lp-canvas" aria-hidden />;
}
