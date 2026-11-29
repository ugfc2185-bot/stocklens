"use client";
import { useEffect, useRef } from "react";

/*
  Liquid toffee flow (WebGL fragment shader).
  Silk-like ribbons of molten toffee on carbon. Scroll progress drives the story:
    hero: tangled molten ribbons → count: ribbons straighten → compute: coral strands peel off, stream narrows
    → report: everything settles into one glowing horizon line.
  The ribbons bend towards the cursor.
*/

const VERT = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uStage;   // A: straighten, B: peel/narrow, C: settle to horizon
uniform float uShift;
uniform float uMobile;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  uv.x -= uShift;
  uv.y -= uMobile * mix(-0.12, 0.2, uStage.x);
  float t = uTime;
  float A = uStage.x, B = uStage.y, C = uStage.z;

  // Cursor gravity: ribbons bend towards the pointer
  vec2 m = uMouse;
  float md = length(uv - m);
  float pull = exp(-md * md * 7.0) * (0.42 - 0.3 * C);
  uv.y -= (uv.y - m.y) * pull;

  // Domain-warped field; "chaos" fades as the audit brings order
  float chaos = mix(1.0, 0.07, A) * mix(1.0, 0.5, C);
  vec2 q = vec2(fbm(uv * 1.15 + vec2(t * 0.045, 0.0)), fbm(uv * 1.15 + vec2(5.2, 1.3) - vec2(0.0, t * 0.04)));
  vec2 r = vec2(fbm(uv * 1.6 + 3.0 * q + vec2(1.7, 9.2) + t * 0.03), fbm(uv * 1.6 + 3.0 * q + vec2(8.3, 2.8) - t * 0.025));
  float f = uv.y
    + chaos * 0.62 * (r.x - 0.5)
    + chaos * 0.22 * sin(uv.x * 2.2 + t * 0.32 + q.y * 3.0)
    + (1.0 - chaos) * 0.025 * sin(uv.x * 3.0 + t * 0.6);

  // Stream envelope narrows, then collapses to a single line
  float width = mix(mix(0.62, 0.34, A), 0.13, B);
  width = mix(width, 0.012, C);
  float env = exp(-(f * f) / (width * width));
  env = env * sqrt(env);

  // Fine silk ribbons inside the stream
  float dens = mix(11.0, 30.0, A);
  float k = f * dens + t * 0.06;
  float ribbon = abs(fract(k) - 0.5);
  float line = smoothstep(0.2, 0.0, ribbon);
  float core = smoothstep(0.045, 0.0, ribbon);
  float sheen = 0.5 + 0.5 * sin(uv.x * 1.6 + r.y * 6.0 + t * 0.4);

  vec3 deep = vec3(0.42, 0.27, 0.16);
  vec3 toffee = vec3(0.84, 0.65, 0.46);
  vec3 cream = vec3(0.99, 0.9, 0.78);
  vec3 col = mix(deep, toffee, sheen);
  float gold = (line * 0.55 + core * 0.6) * env * (1.0 - C * 0.85);
  vec3 c = col * gold + cream * core * env * 0.25 * (1.0 - C);
  float alpha = gold;

  // Coral strands peel away from the edges during "compute"
  float peel = B * (1.0 - C);
  float off = mix(0.1, 0.42, B) + 0.03 * sin(uv.x * 2.5 + t * 0.7);
  float side = abs(f) - off;
  float s1 = abs(f) - off, s2 = abs(f) - off * 0.78, s3 = abs(f) - off * 1.18;
  float strand = exp(-s1 * s1 / 0.000025) + 0.75 * exp(-s2 * s2 / 0.000018) + 0.55 * exp(-s3 * s3 / 0.000018)
               + 0.07 * exp(-s1 * s1 / 0.0015);
  float drift = smoothstep(-1.4, 0.4, uv.x) * smoothstep(1.9, 0.6, uv.x);
  float coralA = strand * peel * drift * (0.75 + 0.25 * sin(uv.x * 4.0 + t)) * 0.9;
  c += vec3(0.93, 0.52, 0.46) * coralA;
  alpha += coralA;

  // The settled horizon line, with a slow shimmer travelling along it
  float hz = C;
  float lineCore = exp(-abs(f) * 260.0);
  float bloom = exp(-abs(f) * 22.0) * 0.35 + exp(-abs(f) * 6.0) * 0.12;
  float shimmer = 0.75 + 0.25 * sin(uv.x * 3.0 - t * 1.2) + 0.35 * exp(-pow(fract(uv.x * 0.18 - t * 0.06) - 0.5, 2.0) * 60.0);
  float fadeX = smoothstep(1.6, 0.2, abs(uv.x));
  float h = (lineCore * 1.2 + bloom) * hz * shimmer * fadeX;
  c += mix(toffee, cream, lineCore) * h;
  alpha += h;

  // Keep the left side calm on desktop so the copy stays readable
  float leftMask = mix(0.18, 1.0, smoothstep(-0.95, -0.05, uv.x));
  float maskAmt = (1.0 - C) * (1.0 - uMobile);
  float mk = mix(1.0, leftMask, maskAmt);
  // Phones: calm the flow behind the hero headline (top of the screen)
  float fy = gl_FragCoord.y / uRes.y;
  mk *= mix(1.0, mix(0.14, 1.0, smoothstep(0.6, 0.36, fy)), (1.0 - A) * uMobile);
  c *= mk; alpha *= mk;

  // Soft vignette + grain to avoid banding
  float vig = smoothstep(1.4, 0.3, length(uv * vec2(0.8, 1.0)));
  float grain = (hash(gl_FragCoord.xy + t) - 0.5) * 0.03;
  alpha = clamp(alpha * vig + grain * alpha, 0.0, 1.0);
  gl_FragColor = vec4(c * vig, alpha);
}
`;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function FlowScene({ storyRef, onProgress }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) { cv.classList.add("lp-canvas-fallback"); return; }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = Object.fromEntries(["uRes", "uTime", "uMouse", "uStage", "uShift", "uMobile"].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let W = 0, H = 0, dpr = 1, mobile = false, p = 0, raf = 0;
    const mouse = { x: 0, y: -0.6, sx: 0, sy: -0.6 };

    const size = () => {
      W = window.innerWidth; H = window.innerHeight;
      mobile = W < 760;
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      gl.viewport(0, 0, cv.width, cv.height);
    };
    const shift = () => (mobile ? 0 : (W / H) * 0.16);
    const onScroll = () => {
      const el = storyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      p = clamp(-rect.top / total);
      const after = clamp((-rect.top - total) / (window.innerHeight * 0.9));
      cv.style.opacity = String(1 - after * 0.75);
      onProgress?.(p);
    };
    const onMove = (e) => {
      mouse.x = (e.clientX - W / 2) / H - shift();
      mouse.y = -(e.clientY - H / 2) / H;
    };

    const stage = (a, b) => ease(clamp((p - a) / (b - a)));
    const t0 = performance.now();
    const draw = (now) => {
      const t = reduce ? 8 : (now - t0) / 1000 + 8;
      mouse.sx += (mouse.x - mouse.sx) * 0.06;
      mouse.sy += (mouse.y - mouse.sy) * 0.06;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, cv.width, cv.height);
      gl.uniform1f(U.uTime, t);
      gl.uniform2f(U.uMouse, mouse.sx, mouse.sy);
      gl.uniform3f(U.uStage, stage(0.08, 0.3), stage(0.42, 0.6), stage(0.7, 0.88));
      gl.uniform1f(U.uShift, shift());
      gl.uniform1f(U.uMobile, mobile ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    size(); onScroll();
    window.addEventListener("resize", size);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    let visible = true;
    const loop = (now) => { if (!visible) return; draw(now); raf = requestAnimationFrame(loop); };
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
