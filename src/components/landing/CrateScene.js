"use client";
import { useEffect, useRef } from "react";

/*
  3D crate story, drawn on a 2D canvas with a hand-rolled perspective camera.
  Scroll progress p (0..1) through the story section drives 4 states:
    S0 drift  → S1 rack (count) → S2 sift (exclusions) → S3 prove (DP column)
*/

const STOCK = 120;
const DEBT = 20;
const G = 1.12; // grid pitch
const H = 0.45; // crate half-size

const COL = {
  toffee: [185, 135, 88],
  toffeeHi: [214, 167, 118],
  coral: [236, 133, 118],
  slate: [93, 103, 115],
  deep: [120, 84, 55],
  sage: [134, 191, 162],
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const lerp3 = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function buildCrates() {
  const r = rng(7);
  // Role per rack slot, shuffled so exclusions are scattered through the rack
  const roles = [
    ...Array(20).fill("inel"), ...Array(31).fill("cred"), ...Array(17).fill("margin"), ...Array(52).fill("dp"),
  ];
  for (let i = roles.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [roles[i], roles[j]] = [roles[j], roles[i]]; }

  const crates = [];
  const counters = { inel: 0, cred: 0, margin: 0, dp: 0 };
  for (let i = 0; i < STOCK; i++) {
    const role = roles[i];
    const k = counters[role]++;
    const c = i % 15, row = Math.floor(i / 15);
    const th = r() * Math.PI * 2, ph = (r() - 0.5) * Math.PI, rad = 6 + r() * 10;
    const s0 = { x: Math.cos(th) * Math.cos(ph) * rad * 1.5, y: Math.sin(ph) * rad * 0.7, z: Math.sin(th) * Math.cos(ph) * rad };
    const s1 = { x: (c - 7) * G, y: (row - 3.5) * G, z: 0 };
    let s2, s3, a2 = 1, a3 = 1;
    if (role === "dp") {
      s2 = { x: ((k % 8) - 3.5) * G - 1.5, y: (Math.floor(k / 8) - 3) * G, z: 0 };
      const layer = Math.floor(k / 12), w = k % 12;
      s3 = { x: ((w % 4) - 1.5) * G, y: -4 + layer * G, z: (Math.floor(w / 4) - 1) * G };
    } else if (role === "inel") {
      s2 = { x: (k - 9.5) * 1.3, y: -9 - r() * 2, z: -4 + r() * 2 }; a2 = 0.55;
      s3 = { x: s2.x * 1.4, y: -16, z: -6 }; a3 = 0;
    } else if (role === "cred") {
      s2 = { x: -11.5 + (k % 4) * G, y: (Math.floor(k / 4) - 3.5) * G, z: 2 }; a2 = 0.85;
      s3 = { x: -26 + (k % 4) * G, y: s2.y, z: 4 }; a3 = 0.08;
    } else {
      s2 = { x: 8.5 + (k % 3) * G, y: (Math.floor(k / 3) - 3) * G, z: 2 }; a2 = 0.6;
      s3 = { x: 24 + (k % 3) * G, y: s2.y, z: 4 }; a3 = 0.06;
    }
    crates.push({
      role, s0, s1, s2, s3, a2, a3,
      rot0: { x: r() * 6.28, y: r() * 6.28, z: r() * 6.28 },
      spin: { x: (r() - 0.5) * 0.5, y: (r() - 0.5) * 0.6 },
      tumble: { x: (r() - 0.5) * 3, z: (r() - 0.5) * 3 },
      d: r(), bob: r() * 6.28, rackX: s1.x,
    });
  }
  // Book-debt crates arrive from the right in the last chapter and sit on top of the stock DP
  for (let k = 0; k < DEBT; k++) {
    const layer = Math.floor((52 + k) / 12), w = (52 + k) % 12;
    const far = { x: 26 + (k % 4) * G, y: (Math.floor(k / 4) - 2) * G, z: 6 };
    crates.push({
      role: "debt", s0: far, s1: far, s2: far, a2: 0, a3: 1,
      s3: { x: ((w % 4) - 1.5) * G, y: -4 + layer * G, z: (Math.floor(w / 4) - 1) * G },
      rot0: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0 }, tumble: { x: 0, z: 0 }, d: k / DEBT, bob: 0, rackX: 99,
    });
  }
  return crates;
}

// Camera per state: yaw, pitch, distance, look-at y
const CAMS = [
  { yaw: 0.1, pitch: 0.08, dist: 27, ty: 0 },
  { yaw: -0.34, pitch: 0.06, dist: 20.5, ty: 0 },
  { yaw: -0.16, pitch: 0.12, dist: 25, ty: -0.5 },
  { yaw: 0.62, pitch: 0.3, dist: 17.5, ty: 1.2 },
];

function rotate(v, rx, ry, rz) {
  let { x, y, z } = v;
  let c = Math.cos(ry), s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx); s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(rz); s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  return { x, y, z };
}

const FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
const LIGHT = (() => { const l = { x: -0.45, y: 0.75, z: -0.5 }; const m = Math.hypot(l.x, l.y, l.z); return { x: l.x / m, y: l.y / m, z: l.z / m }; })();

export default function CrateScene({ storyRef, onProgress }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    const g = cv.getContext("2d");
    const crates = buildCrates();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, Hh = 0, dpr = 1, F = 1, mobile = false;
    let p = 0, after = 0, raf = 0;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = window.innerWidth; Hh = window.innerHeight;
      mobile = W < 760;
      cv.width = W * dpr; cv.height = Hh * dpr;
      cv.style.width = W + "px"; cv.style.height = Hh + "px";
      F = Math.min(W, Hh * 1.25) * (mobile ? 1.05 : 0.95);
    };
    const onScroll = () => {
      const el = storyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      p = clamp(-rect.top / total);
      after = clamp((-rect.top - total) / (window.innerHeight * 0.9));
      cv.style.opacity = String(1 - after * 0.88);
      onProgress?.(p);
    };
    const onMove = (e) => {
      mouse.x = (e.clientX / W) * 2 - 1;
      mouse.y = (e.clientY / Hh) * 2 - 1;
    };

    const draw = (t) => {
      // Smooth (spring-ish) mouse follow for the camera
      mouse.sx += (mouse.x - mouse.sx) * 0.06;
      mouse.sy += (mouse.y - mouse.sy) * 0.06;

      const w01 = [0.06, 0.28], w12 = [0.4, 0.58], w23 = [0.68, 0.86];
      const win = (w, d = 0) => ease(clamp((p - w[0] - d * 0.08) / (w[1] - w[0] - 0.08)));
      const A = win(w01), B = win(w12), C = win(w23);
      const cam = [CAMS[0], CAMS[1], CAMS[2], CAMS[3]].reduce((acc, c, i) => {
        const k = i === 1 ? A : i === 2 ? B : i === 3 ? C : 1;
        return i === 0 ? { ...c } : { yaw: lerp(acc.yaw, c.yaw, k), pitch: lerp(acc.pitch, c.pitch, k), dist: lerp(acc.dist, c.dist, k), ty: lerp(acc.ty, c.ty, k) };
      }, null);
      const yaw = cam.yaw + mouse.sx * 0.14 + (reduce ? 0 : Math.sin(t * 0.12) * 0.03 * (1 - A));
      const pitch = cam.pitch + mouse.sy * 0.08;
      const dist = cam.dist + (mobile ? lerp(8, 2.5, A) : 0);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cxs = W / 2 + (mobile ? 0 : W * lerp(0.16, 0.17, A));
      const cys = mobile ? Hh * lerp(0.66, 0.3, A) : Hh / 2;

      const toCam = (v) => {
        let x = v.x, y = v.y - cam.ty, z = v.z;
        [x, z] = [x * cy + z * sy, -x * sy + z * cy];
        [y, z] = [y * cp - z * sp, y * sp + z * cp];
        return { x, y, z: z + dist };
      };
      const proj = (v) => [cxs + (v.x * F) / v.z / 1.6, cys - (v.y * F) / v.z / 1.6];

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, Hh);

      // Count sweep (between rack and sift)
      const sweep = clamp((p - 0.29) / 0.1);
      const sweepX = lerp(-10, 10, sweep);
      const beamOn = sweep > 0 && sweep < 1 ? Math.sin(sweep * Math.PI) : 0;

      // Rack shelves
      const shelfA = A * (1 - B);
      if (shelfA > 0.01) {
        g.lineWidth = 1;
        for (let r = 0; r <= 8; r++) {
          const y = (r - 3.5) * G - G / 2;
          const a = toCam({ x: -8.4 * G, y, z: -0.6 }), b = toCam({ x: 8.4 * G, y, z: -0.6 });
          const pa = proj(a), pb = proj(b);
          g.strokeStyle = `rgba(214,167,118,${0.16 * shelfA})`;
          g.beginPath(); g.moveTo(pa[0], pa[1]); g.lineTo(pb[0], pb[1]); g.stroke();
        }
      }

      // Build drawable crates
      const list = [];
      for (let i = 0; i < crates.length; i++) {
        const c = crates[i];
        const a = win(w01, c.d), b = win(w12, c.d), cc = win(w23, c.d);
        let pos = lerp3(lerp3(lerp3(c.s0, c.s1, a), c.s2, b), c.s3, cc);
        if (!reduce) pos.y += Math.sin(t * 0.7 + c.bob) * 0.35 * (1 - a);
        const spinK = reduce ? 0 : t;
        const rx = (c.rot0.x + c.spin.x * spinK) * (1 - a) + (c.role === "inel" ? c.tumble.x * b : 0);
        const ry = (c.rot0.y + c.spin.y * spinK) * (1 - a);
        const rz = c.rot0.z * (1 - a) + (c.role === "inel" ? c.tumble.z * b : 0);
        let alpha = c.role === "debt" ? cc : lerp(lerp(1, c.a2, b), c.a3, cc);
        if (alpha < 0.02) continue;

        let col = COL.toffee;
        if (c.role === "inel") col = mix(col, COL.coral, b);
        if (c.role === "cred") col = mix(col, COL.slate, b);
        if (c.role === "margin") col = mix(col, COL.deep, b);
        if (c.role === "dp") col = mix(col, COL.toffeeHi, cc * 0.6);
        if (c.role === "debt") col = COL.sage;

        const counted = c.rackX < sweepX ? 1 : 0;
        const glow = counted * (1 - B) * A + (c.role === "dp" || c.role === "debt" ? cc * 0.5 : 0);

        const center = toCam(pos);
        if (center.z < 1) continue;
        list.push({ pos, rx, ry, rz, alpha, col, glow, depth: center.z, role: c.role, cc });
      }
      list.sort((u, v) => v.depth - u.depth);

      for (const it of list) {
        const verts = [];
        for (let k = 0; k < 8; k++) {
          const lv = rotate({ x: k & 1 ? H : -H, y: k & 2 ? H : -H, z: k & 4 ? H : -H }, it.rx, it.ry, it.rz);
          verts.push(toCam({ x: it.pos.x + lv.x, y: it.pos.y + lv.y, z: it.pos.z + lv.z }));
        }
        const cen = toCam(it.pos);
        const fog = clamp(1.35 - it.depth / (dist * 1.9));
        g.globalAlpha = it.alpha * fog;
        for (const f of FACES) {
          const v0 = verts[f[0]], v1 = verts[f[1]], v2 = verts[f[2]], v3 = verts[f[3]];
          const e1 = { x: v1.x - v0.x, y: v1.y - v0.y, z: v1.z - v0.z };
          const e2 = { x: v3.x - v0.x, y: v3.y - v0.y, z: v3.z - v0.z };
          let n = { x: e1.y * e2.z - e1.z * e2.y, y: e1.z * e2.x - e1.x * e2.z, z: e1.x * e2.y - e1.y * e2.x };
          const fc = { x: (v0.x + v2.x) / 2, y: (v0.y + v2.y) / 2, z: (v0.z + v2.z) / 2 };
          if (n.x * (fc.x - cen.x) + n.y * (fc.y - cen.y) + n.z * (fc.z - cen.z) < 0) n = { x: -n.x, y: -n.y, z: -n.z };
          if (n.x * fc.x + n.y * fc.y + n.z * fc.z >= 0) continue; // back face
          const m = Math.hypot(n.x, n.y, n.z) || 1;
          const lit = 0.3 + 0.7 * Math.max(0, (n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z) / m);
          const P = [v0, v1, v2, v3].map(proj);
          const [r, gg, b] = it.col;
          g.fillStyle = `rgb(${(r * lit) | 0},${(gg * lit) | 0},${(b * lit) | 0})`;
          g.beginPath(); g.moveTo(P[0][0], P[0][1]); g.lineTo(P[1][0], P[1][1]); g.lineTo(P[2][0], P[2][1]); g.lineTo(P[3][0], P[3][1]); g.closePath();
          g.fill();
          g.lineWidth = 1;
          g.strokeStyle = `rgba(255,236,210,${0.1 + it.glow * 0.55})`;
          g.stroke();
          // crate slat
          g.strokeStyle = `rgba(0,0,0,${0.18})`;
          g.beginPath();
          g.moveTo((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2);
          g.lineTo((P[3][0] + P[2][0]) / 2, (P[3][1] + P[2][1]) / 2);
          g.stroke();
        }
      }
      g.globalAlpha = 1;

      // Count beam
      if (beamOn > 0.01) {
        const top = proj(toCam({ x: sweepX, y: 5.2, z: -0.7 })), bot = proj(toCam({ x: sweepX, y: -5.2, z: -0.7 }));
        const grd = g.createLinearGradient(top[0] - 30, 0, top[0] + 30, 0);
        grd.addColorStop(0, "rgba(233,195,154,0)"); grd.addColorStop(0.5, `rgba(233,195,154,${0.5 * beamOn})`); grd.addColorStop(1, "rgba(233,195,154,0)");
        g.fillStyle = grd;
        g.fillRect(Math.min(top[0], bot[0]) - 30, top[1], 60, bot[1] - top[1]);
        g.strokeStyle = `rgba(255,236,210,${0.9 * beamOn})`; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(bot[0], bot[1]); g.stroke();
      }

      // Outstanding wireframe + shortfall in the last chapter
      if (C > 0.02) {
        const x0 = -2 * G + 0.02, x1 = 2 * G - 0.02, z0 = -1.5 * G, z1 = 1.5 * G;
        const yb = -4 - G / 2, ydp = yb + 6 * G, yo = yb + 9 * G * lerp(0.7, 1, C);
        const box = (ya, yb2) => [
          [x0, ya, z0], [x1, ya, z0], [x1, ya, z1], [x0, ya, z1],
          [x0, yb2, z0], [x1, yb2, z0], [x1, yb2, z1], [x0, yb2, z1],
        ].map(([x, y, z]) => proj(toCam({ x, y, z })));
        const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
        const gap = box(ydp, yo);
        // gap fill (front + side faces)
        g.fillStyle = `rgba(236,133,118,${0.1 * C})`;
        for (const q of [[0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7]]) {
          g.beginPath(); g.moveTo(gap[q[0]][0], gap[q[0]][1]);
          for (let k = 1; k < 4; k++) g.lineTo(gap[q[k]][0], gap[q[k]][1]);
          g.closePath(); g.fill();
        }
        g.setLineDash([5, 5]); g.lineWidth = 1.3;
        g.strokeStyle = `rgba(236,133,118,${0.85 * C})`;
        for (const [a, b] of edges) { g.beginPath(); g.moveTo(gap[a][0], gap[a][1]); g.lineTo(gap[b][0], gap[b][1]); g.stroke(); }
        const low = box(yb, ydp);
        g.strokeStyle = `rgba(239,233,224,${0.16 * C})`;
        for (const [a, b] of edges.slice(8)) { g.beginPath(); g.moveTo(low[a][0], low[a][1]); g.lineTo(low[b][0], low[b][1]); g.stroke(); }
        g.setLineDash([]);
        // labels, placed just right of the box's right-most corner at each height
        const rightAt = (y) => {
          const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => proj(toCam({ x, y, z })));
          return pts.reduce((m, q) => (q[0] > m[0] ? q : m));
        };
        g.font = `600 ${mobile ? 10 : 11}px ui-monospace, "SFMono-Regular", monospace`;
        const label = (y, text, color, dy) => { const q = rightAt(y); g.fillStyle = color; g.fillText(text, q[0] + 12, q[1] + dy); };
        label(yo, "OUTSTANDING", `rgba(236,133,118,${C})`, 4);
        label(ydp, "DRAWING POWER", `rgba(233,195,154,${C})`, 4);
        if (!mobile) label((ydp + yo) / 2, "SHORTFALL ₹15.18 L", `rgba(236,133,118,${0.75 * C})`, 4);
      }
    };

    size(); onScroll();
    window.addEventListener("resize", size);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    const t0 = performance.now();
    let visible = true;
    const onVis = () => { visible = !document.hidden; if (visible) loop(performance.now()); };
    document.addEventListener("visibilitychange", onVis);
    function loop(now) {
      if (!visible) return;
      draw((now - t0) / 1000);
      raf = requestAnimationFrame(loop);
    }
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
