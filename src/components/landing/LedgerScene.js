"use client";
import { useEffect, useRef } from "react";

/*
  3D ledger story. Paper stock-register sheets drawn in true perspective on a 2D canvas.
    S0 float  → S1 neat stack, rows ticked → S2 totals rise as DP bars → S3 folds into one report, stamp slams
*/

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

function rotate(v, rx, ry, rz) {
  let { x, y, z } = v;
  let c = Math.cos(rz), s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(rx); s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry); s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  return { x, y, z };
}

const SW = 2.0, SH = 2.83, ROWS = 13;
const BARS = [ // waterfall in sheet-heights: [low, high, colour]
  [0, 1.0, "138,152,170"], [0.837, 1.0, "236,133,118"], [0.58, 0.837, "236,133,118"],
  [0.435, 0.58, "236,133,118"], [0, 0.435, "214,167,118"], [0.435, 0.606, "134,191,162"], [0, 0.606, "240,200,152"],
];

export default function LedgerScene({ storyRef, onProgress }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    const g = cv.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, Hh = 0, dpr = 1, F = 1, mobile = false, raf = 0, p = 0;
    let sheets = [];
    const mouse = { nx: 0, ny: 0, sx: 0, sy: 0 };

    const build = () => {
      const r = rng(5);
      const n = mobile ? 16 : 26;
      sheets = Array.from({ length: n }, (_, i) => {
        const th = r() * Math.PI * 2, rad = 5 + r() * 6;
        return {
          i,
          s0: { x: 1.2 + Math.cos(th) * rad * 1.1, y: (r() - 0.5) * 8.5, z: Math.sin(th) * rad * 0.8 + 2 },
          r0: { x: (r() - 0.5) * 1.6, y: (r() - 0.5) * 2.4, z: (r() - 0.5) * 1.2 },
          spin: { x: (r() - 0.5) * 0.25, y: (r() - 0.5) * 0.35 },
          jit: { x: (r() - 0.5) * 0.12, z: (r() - 0.5) * 0.12, rz: (r() - 0.5) * 0.09 },
          nums: Array.from({ length: ROWS }, () => [0.4 + r() * 0.6, 0.3 + r() * 0.7, r() > 0.15]),
          d: r(), ph: r() * 6.28,
        };
      });
    };

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = window.innerWidth; Hh = window.innerHeight;
      const was = mobile;
      mobile = W < 760;
      cv.width = W * dpr; cv.height = Hh * dpr;
      cv.style.width = W + "px"; cv.style.height = Hh + "px";
      F = Math.min(W, Hh * 1.3) * (mobile ? 0.95 : 0.78);
      if (!sheets.length || was !== mobile) build();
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
    const onMove = (e) => { mouse.nx = (e.clientX / W) * 2 - 1; mouse.ny = (e.clientY / Hh) * 2 - 1; };

    const W01 = [0.06, 0.28], W12 = [0.4, 0.58], W23 = [0.68, 0.84];
    const stage = (w, d = 0) => ease(clamp((p - w[0] - d * 0.06) / (w[1] - w[0] - 0.06)));

    const draw = (t) => {
      const time = reduce ? 0 : t;
      mouse.sx += (mouse.nx - mouse.sx) * 0.05;
      mouse.sy += (mouse.ny - mouse.sy) * 0.05;
      const A = stage(W01, 0.5), B = stage(W12, 0.5), C = stage(W23, 0.5);
      const stampK = clamp((p - 0.85) / 0.05);

      // camera
      const yaw = lerp(lerp(lerp(0.12, -0.28, A), -0.38, B), -0.1, C) + mouse.sx * 0.12 + Math.sin(time * 0.15) * 0.03 * (1 - A);
      const pitch = lerp(lerp(lerp(0.05, 0.34, A), 0.3, B), 0.06, C) + mouse.sy * 0.07;
      const dist = lerp(lerp(lerp(18, 7.6, A), 11, B), 6.6, C) + (mobile ? lerp(3, 0.4, A) : 0);
      const ty = lerp(lerp(lerp(0, -0.2, A), 0.9, B), 0.05, C);
      const cxs = mobile ? W / 2 - B * (1 - C) * W * 0.08 : W * 0.66;
      const cys = mobile ? Hh * lerp(0.62, 0.3, A) : Hh * 0.5;
      // impact shake when the stamp lands
      const shake = stampK > 0.55 && stampK < 0.8 && !reduce ? Math.sin(time * 90) * 3 * (0.8 - stampK) * 4 : 0;
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const toCam = (v) => {
        let x = v.x, y = v.y - ty, z = v.z;
        [x, z] = [x * cyw + z * syw, -x * syw + z * cyw];
        [y, z] = [y * cp - z * sp, y * sp + z * cp];
        return { x, y, z: z + dist };
      };
      const proj = (v) => [cxs + (v.x * F) / v.z + shake, cys - (v.y * F) / v.z];

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, Hh);

      const n = sheets.length;
      const stackBase = { x: lerp(0, -1.7, B), y: lerp(-0.9, -1.5, B), z: 0 };
      const items = [];
      for (const s of sheets) {
        const a = stage(W01, s.d), b = stage(W12, s.d), c = stage(W23, s.d);
        const bob = Math.sin(time * 0.6 + s.ph) * 0.25 * (1 - a);
        const s1 = { x: stackBase.x + s.jit.x, y: stackBase.y + s.i * 0.045, z: s.jit.z };
        const s3 = { x: 0, y: 0.15, z: (n - 1 - s.i) * 0.012 };
        let pos = L3(L3({ ...s.s0, y: s.s0.y + bob }, s1, a), s3, c);
        // S2 keeps the stack (its base moves), so blend the stack position by b too
        if (b > 0 && c < 1) pos = L3(pos, { x: stackBase.x + s.jit.x, y: stackBase.y + s.i * 0.045, z: s.jit.z }, b * (1 - c));
        const rx = lerp(lerp(s.r0.x + s.spin.x * time, -0.98, a), 0, c);
        const ry = lerp(lerp(s.r0.y + s.spin.y * time, 0, a), -0.08, c);
        const rz = lerp(lerp(s.r0.z, s.jit.rz, a), 0, c);
        const corners = [[-SW / 2, SH / 2], [SW / 2, SH / 2], [SW / 2, -SH / 2], [-SW / 2, -SH / 2]].map(([x, y]) => {
          const v = rotate({ x, y, z: 0 }, rx, ry, rz);
          return toCam({ x: pos.x + v.x, y: pos.y + v.y, z: pos.z + v.z });
        });
        const cen = toCam(pos);
        if (corners.some((q) => q.z < 0.8)) continue;
        items.push({ s, corners, depth: cen.z, cen, a, b, c });
      }
      // painter's order: far first; in the stack, lower sheets first
      items.sort((u, v) => (u.a > 0.98 && v.a > 0.98 ? u.s.i - v.s.i : v.depth - u.depth));

      const top = n - 1;
      const tickP = clamp((p - 0.27) / 0.12);
      for (const it of items) {
        const [c0, c1, c2, c3] = it.corners;
        const P = it.corners.map(proj);
        const e1 = { x: c1.x - c0.x, y: c1.y - c0.y, z: c1.z - c0.z }, e2 = { x: c3.x - c0.x, y: c3.y - c0.y, z: c3.z - c0.z };
        const nn = { x: e1.y * e2.z - e1.z * e2.y, y: e1.z * e2.x - e1.x * e2.z, z: e1.x * e2.y - e1.y * e2.x };
        const front = nn.x * it.cen.x + nn.y * it.cen.y + nn.z * it.cen.z < 0;
        const m = Math.hypot(nn.x, nn.y, nn.z) || 1;
        const lit = 0.5 + 0.5 * Math.abs((nn.x * -0.3 + nn.y * 0.8 + nn.z * -0.5) / m);
        const fog = clamp(1.3 - it.depth / (dist * 2.2));
        const isTop = it.s.i === top;
        const hideBelow = it.c > 0.98 && !isTop; // in the final report only the top sheet shows content
        g.globalAlpha = fog * (it.c > 0.5 && !isTop ? lerp(1, 0.0, (it.c - 0.5) * 2) * 0.9 + 0.1 : 1);

        // paper
        const base = front ? [239, 230, 216] : [190, 180, 165];
        if (!mobile && it.a < 0.99) { g.shadowColor = "rgba(0,0,0,0.45)"; g.shadowBlur = 24; g.shadowOffsetY = 10; }
        g.fillStyle = `rgb(${(base[0] * lit) | 0},${(base[1] * lit) | 0},${(base[2] * lit) | 0})`;
        g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let k = 1; k < 4; k++) g.lineTo(P[k][0], P[k][1]); g.closePath(); g.fill();
        g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 0.8; g.stroke();
        if (!front || hideBelow) continue;

        // bilinear map from sheet (u,v) to screen
        const at = (u, v) => [
          lerp(lerp(P[0][0], P[1][0], u), lerp(P[3][0], P[2][0], u), v),
          lerp(lerp(P[0][1], P[1][1], u), lerp(P[3][1], P[2][1], u), v),
        ];
        const seg = (u1, v1, u2, v2) => { const a1 = at(u1, v1), a2 = at(u2, v2); g.moveTo(a1[0], a1[1]); g.lineTo(a2[0], a2[1]); };
        const widthPx = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
        const rep = isTop ? clamp((it.c - 0.4) / 0.6) : 0;
        const ledger = 1 - rep;

        if (ledger > 0.01) {
          g.globalAlpha *= 1;
          // header band
          const hb = [at(0.06, 0.05), at(0.94, 0.05), at(0.94, 0.1), at(0.06, 0.1)];
          g.fillStyle = `rgba(185,135,88,${0.85 * ledger})`;
          g.beginPath(); g.moveTo(hb[0][0], hb[0][1]); for (let k = 1; k < 4; k++) g.lineTo(hb[k][0], hb[k][1]); g.fill();
          // ruled lines + red margin
          g.lineWidth = Math.max(0.5, widthPx / 260);
          g.strokeStyle = `rgba(110,125,145,${0.45 * ledger})`;
          g.beginPath();
          for (let k = 0; k <= ROWS; k++) { const v = 0.15 + (k * 0.8) / ROWS; seg(0.04, v, 0.96, v); }
          seg(0.62, 0.13, 0.62, 0.95); seg(0.8, 0.13, 0.8, 0.95);
          g.stroke();
          g.strokeStyle = `rgba(200,80,70,${0.55 * ledger})`;
          g.beginPath(); seg(0.13, 0.03, 0.13, 0.97); g.stroke();
          // figures
          if (widthPx > 50) {
            g.strokeStyle = `rgba(40,36,30,${0.6 * ledger})`;
            g.lineWidth = Math.max(0.6, widthPx / 150);
            g.beginPath();
            it.s.nums.forEach(([w1, w2, on], k) => {
              const v = 0.15 + ((k + 0.55) * 0.8) / ROWS;
              seg(0.17, v, 0.17 + 0.4 * w1, v);
              if (on) { seg(0.78 - 0.14 * w2, v, 0.78, v); seg(0.94 - 0.12 * w1, v, 0.94, v); }
            });
            g.stroke();
          }
          // red-pen ticks on the top sheet as you scroll through "Count"
          if (isTop && it.a > 0.9) {
            const shown = Math.floor(tickP * ROWS + 0.0001);
            g.strokeStyle = `rgba(196,62,48,${0.95 * ledger})`;
            g.lineWidth = Math.max(1.2, widthPx / 110);
            g.lineCap = "round";
            for (let k = 0; k < Math.min(ROWS, shown + 1); k++) {
              const v = 0.15 + ((k + 0.55) * 0.8) / ROWS;
              const prog = k < shown ? 1 : (tickP * ROWS) % 1;
              const pts = [at(0.955, v - 0.004), at(0.97, v + 0.018), at(1.005, v - 0.03)];
              g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
              if (prog < 0.4) { const q = prog / 0.4; g.lineTo(lerp(pts[0][0], pts[1][0], q), lerp(pts[0][1], pts[1][1], q)); }
              else { g.lineTo(pts[1][0], pts[1][1]); const q = (prog - 0.4) / 0.6; g.lineTo(lerp(pts[1][0], pts[2][0], q), lerp(pts[1][1], pts[2][1], q)); }
              g.stroke();
            }
            g.lineCap = "butt";
          }
        }

        if (rep > 0.01) {
          // report layout fades in on the top sheet
          g.globalAlpha = rep;
          g.lineWidth = Math.max(1, widthPx / 120);
          g.strokeStyle = "rgba(30,28,24,0.85)";
          g.beginPath(); seg(0.22, 0.08, 0.78, 0.08); g.stroke();
          g.lineWidth = Math.max(0.7, widthPx / 200);
          g.strokeStyle = "rgba(60,55,48,0.55)";
          g.beginPath(); seg(0.32, 0.12, 0.68, 0.12);
          for (let k = 0; k < 5; k++) seg(0.1, 0.19 + k * 0.035, 0.1 + [0.78, 0.7, 0.8, 0.5, 0.74][k], 0.19 + k * 0.035);
          g.stroke();
          // DP table
          g.strokeStyle = "rgba(60,55,48,0.6)";
          g.beginPath();
          for (let k = 0; k <= 6; k++) seg(0.1, 0.4 + k * 0.045, 0.9, 0.4 + k * 0.045);
          seg(0.1, 0.4, 0.1, 0.67); seg(0.62, 0.4, 0.62, 0.67); seg(0.9, 0.4, 0.9, 0.67);
          g.stroke();
          const hl = [at(0.62, 0.625), at(0.9, 0.625), at(0.9, 0.67), at(0.62, 0.67)];
          g.fillStyle = "rgba(185,135,88,0.55)";
          g.beginPath(); g.moveTo(hl[0][0], hl[0][1]); for (let k = 1; k < 4; k++) g.lineTo(hl[k][0], hl[k][1]); g.fill();
          // signature
          g.strokeStyle = "rgba(30,40,90,0.75)";
          g.lineWidth = Math.max(1, widthPx / 140);
          g.beginPath();
          for (let k = 0; k <= 24; k++) { const u = 0.12 + k * 0.012; const v = 0.86 + Math.sin(k * 0.9) * 0.012 - k * 0.0008; const q = at(u, v); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }
          g.stroke();
          g.strokeStyle = "rgba(60,55,48,0.45)"; g.lineWidth = Math.max(0.6, widthPx / 240);
          g.beginPath(); seg(0.1, 0.9, 0.48, 0.9); g.stroke();
          g.globalAlpha = 1;
        }

        // the stamp
        if (isTop && stampK > 0) {
          const k = stampK;
          const sc = k < 0.6 ? lerp(2.6, 1, easeOutBack(k / 0.6) ) : 1;
          const al = k < 0.6 ? k / 0.6 : 1;
          const c = at(0.72, 0.8);
          const rad = widthPx * 0.15 * sc;
          g.save();
          g.translate(c[0], c[1]); g.rotate(-0.22);
          g.globalAlpha = al * 0.92;
          g.strokeStyle = "rgba(190,52,40,0.95)";
          g.lineWidth = Math.max(2, rad * 0.09);
          g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.stroke();
          g.lineWidth = Math.max(1, rad * 0.04);
          g.beginPath(); g.arc(0, 0, rad * 0.8, 0, Math.PI * 2); g.stroke();
          g.fillStyle = "rgba(190,52,40,0.95)";
          g.font = `800 ${Math.max(8, rad * 0.36)}px ui-sans-serif, system-ui, sans-serif`;
          g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText("VERIFIED", 0, 0);
          g.font = `600 ${Math.max(5, rad * 0.14)}px ui-monospace, monospace`;
          g.fillText("DP CERTIFIED", 0, rad * 0.5);
          g.restore();
          // impact ring
          if (k > 0.55 && k < 1) {
            const q = (k - 0.55) / 0.45;
            g.globalAlpha = (1 - q) * 0.6;
            g.strokeStyle = "rgba(240,200,152,1)"; g.lineWidth = 2;
            g.beginPath(); g.arc(c[0], c[1], rad * (1 + q * 1.6), 0, Math.PI * 2); g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
      g.globalAlpha = 1;

      // Totals rising off the stack as glowing DP bars
      const barK = B * (1 - C);
      if (barK > 0.01) {
        const topY = stackBase.y + (n - 1) * 0.045;
        const unit = 3.4;
        BARS.forEach(([lo, hi, rgb], k) => {
          const kk = ease(clamp(barK * 1.6 - k * 0.09));
          if (kk <= 0) return;
          const x0 = stackBase.x + 1.8 + k * 0.7, x1 = x0 + 0.5, z = 0.6;
          const y0 = topY + 0.25 + lo * unit, y1 = topY + 0.25 + lerp(lo, hi, kk) * unit;
          const q = [toCam({ x: x0, y: y1, z }), toCam({ x: x1, y: y1, z }), toCam({ x: x1, y: y0, z }), toCam({ x: x0, y: y0, z })].map(proj);
          const grd = g.createLinearGradient(0, q[0][1], 0, q[3][1]);
          grd.addColorStop(0, `rgba(${rgb},${0.95 * barK})`); grd.addColorStop(1, `rgba(${rgb},${0.45 * barK})`);
          g.fillStyle = grd;
          g.shadowColor = `rgba(${rgb},0.6)`; g.shadowBlur = mobile ? 0 : 22;
          g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) g.lineTo(q[i][0], q[i][1]); g.closePath(); g.fill();
          g.shadowBlur = 0;
          // rising trail from the stack
          const src = proj(toCam({ x: stackBase.x + 0.2, y: topY, z: 0 }));
          g.strokeStyle = `rgba(${rgb},${0.18 * barK * (1 - kk * 0.6)})`; g.lineWidth = 1;
          g.beginPath(); g.moveTo(src[0], src[1]); g.quadraticCurveTo((src[0] + q[3][0]) / 2, q[3][1] + 30, q[3][0] + (q[2][0] - q[3][0]) / 2, q[3][1]); g.stroke();
        });
        // outstanding line
        const yo = topY + 0.25 + 0.9 * unit;
        const l1 = proj(toCam({ x: stackBase.x + 1.5, y: yo, z: 0.6 })), l2 = proj(toCam({ x: stackBase.x + 1.8 + 7 * 0.7, y: yo, z: 0.6 }));
        g.setLineDash([6, 6]); g.strokeStyle = `rgba(236,133,118,${0.8 * barK})`; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(l1[0], l1[1]); g.lineTo(l2[0], l2[1]); g.stroke(); g.setLineDash([]);
        g.font = "600 11px ui-monospace, monospace"; g.fillStyle = `rgba(236,133,118,${barK})`;
        g.fillText("OUTSTANDING", l2[0] + 8, l2[1] + 4);
      }
    };

    size(); onScroll();
    window.addEventListener("resize", size);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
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
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [storyRef, onProgress]);

  return <canvas ref={canvasRef} className="lp-canvas" aria-hidden />;
}
