// Small shared helpers: maths, random numbers, noise, events.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const hyp = Math.hypot;
export const wrapAngle = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a, b, max) => a + clamp(wrapAngle(b - a), -max, max);
export const pick = (arr, r = Math.random()) => arr[Math.floor(r * arr.length) % arr.length];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < .5 ? -1 : 1);
  return f;
}

// 2D gradient noise in about [-1, 1]
export function makeNoise(seed) {
  const r = rng(seed), P = new Uint8Array(512), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const GX = new Float32Array(256), GY = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
  const n2 = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = P[xi] + yi, b = P[xi + 1] + yi;
    const g = (h, dx, dy) => GX[h] * dx + GY[h] * dy;
    const x0 = g(P[a], fx, fy) * (1 - u) + g(P[b], fx - 1, fy) * u;
    const x1 = g(P[a + 1], fx, fy - 1) * (1 - u) + g(P[b + 1], fx - 1, fy - 1) * u;
    return (x0 * (1 - v) + x1 * v) * 1.5;
  };
  const fbm = (x, y, oct = 4, gain = .5) => {
    let s = 0, a = 1, t = 0;
    for (let i = 0; i < oct; i++) { s += n2(x, y) * a; t += a; a *= gain; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; }
    return s / t;
  };
  return { n2, fbm };
}

export class Bus {
  constructor() { this.h = {}; }
  on(k, f) { (this.h[k] ||= []).push(f); return () => { this.h[k] = this.h[k].filter(g => g !== f); }; }
  emit(k, a) { (this.h[k] || []).slice().forEach(f => f(a)); }
}

// A value on a spring, for anything that should wobble into place
export class Spring {
  constructor(v = 0, k = 120, c = 12) { this.x = v; this.v = 0; this.t = v; this.k = k; this.c = c; }
  step(dt) { dt = Math.min(dt, .033); this.v += ((this.t - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x; }
}
