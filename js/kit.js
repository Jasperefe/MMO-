// A small modelling kit. Everything in the world is built from these shapes, coloured per corner
// and merged into a few big meshes. Shapes can also leave a solid behind for the player to stand on.
import * as THREE from 'three';
import { TAU, rng, clamp, lerp } from './core.js';

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
const cache = new Map();
const memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };

// Box whose edges are bevelled by sharing corners between faces, so they catch the light like rounded wood
function bevelBox(w, h, d, b) {
  const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * .9, Y * .9, Z * .9);
  const F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], pos = [], nor = [], idx = [], at = {};
  F.forEach((n, f) => {
    const a = n[0] ? 2 : 0, c = n[1] ? 2 : 1, ax = n.findIndex(q => q), s = n[ax], L = [X, Y, Z], u = [0, 1, 2].filter(q => q !== ax);
    const quad = [];
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const v = [0, 0, 0]; v[ax] = s * L[ax]; v[u[0]] = p * (L[u[0]] - b); v[u[1]] = q * (L[u[1]] - b);
      quad.push(pos.length / 3); pos.push(...v); nor.push(...n); const sg = [0, 0, 0]; sg[ax] = s; sg[u[0]] = p; sg[u[1]] = q; at[f + ':' + sg] = pos.length / 3 - 1;
    }
    const [i, j, k, l] = quad; tri(i, j, k); tri(i, k, l);
  });
  function tri(i, j, k) { // wind outwards
    const A = pos.slice(i * 3, i * 3 + 3), B = pos.slice(j * 3, j * 3 + 3), D = pos.slice(k * 3, k * 3 + 3);
    const x = [(B[1] - A[1]) * (D[2] - A[2]) - (B[2] - A[2]) * (D[1] - A[1]), (B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2]), (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0])];
    (x[0] * (A[0] + B[0] + D[0]) + x[1] * (A[1] + B[1] + D[1]) + x[2] * (A[2] + B[2] + D[2]) > 0) ? idx.push(i, j, k) : idx.push(i, k, j);
  }
  const face = (ax, s) => F.findIndex(n => n[ax] === s);
  for (let ax = 0; ax < 3; ax++) for (const p of [-1, 1]) for (const q of [-1, 1]) {
    const [u, v] = [0, 1, 2].filter(k => k !== ax), g = t => { const s = [0, 0, 0]; s[ax] = t; s[u] = p; s[v] = q; return s; };
    const f = face(u, p), h2 = face(v, q), a = at[f + ':' + g(-1)], b2 = at[f + ':' + g(1)], c = at[h2 + ':' + g(-1)], e = at[h2 + ':' + g(1)]; tri(a, b2, e); tri(a, e, c);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at[face(0, x) + ':' + [x, y, z]], at[face(1, y) + ':' + [x, y, z]], at[face(2, z) + ':' + [x, y, z]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

class Grow { constructor(T, n = 4096) { this.T = T; this.a = new T(n); this.n = 0; } room(k) { if (this.n + k > this.a.length) { const b = new this.T(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } } cut() { return this.a.slice(0, this.n); } }

export class Kit {
  constructor(seed = 1, solids = null) {
    this.P = new Grow(Float32Array); this.N = new Grow(Float32Array); this.C = new Grow(Float32Array); this.A = new Grow(Float32Array); this.I = new Grow(Uint32Array); this.V = 0;
    this.m = new THREE.Matrix4(); this.st = []; this.r = rng(seed); this.solids = solids; this.tag = null; this.lod = 1; this.auto = false;
  }
  // Work inside a moved and turned space
  at(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) {
    this.st.push(this.m.clone()); _e.set(rx, ry, rz, 'YXZ'); this.m.multiply(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(s, s, s)));
    fn(this); this.m.copy(this.st.pop()); return this;
  }
  point(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  // colour: a hex string, or a function of the corner's own position
  add(geo, color, o = {}, M = null) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index, W = _m.copy(this.m); if (M) W.multiply(M);
    _n3.getNormalMatrix(W); const c = p.count, base = this.V, j = 1 + (this.r() - .5) * 2 * (o.j ?? .05), fn = typeof color === 'function';
    for (const g of [this.P, this.N, this.C]) g.room(c * 3); this.A.room(c * 2);
    let lo = 1e9, hi = -1e9; if (o.g) for (let i = 0; i < c; i++) { const y = p.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (!fn) _c.set(color); const R = _c.r, G = _c.g, B = _c.b;
    for (let i = 0; i < c; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); _v.set(x, y, z).applyMatrix4(W); _n.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(_n3).normalize();
      this.P.a.set([_v.x, _v.y, _v.z], this.P.n); this.P.n += 3; this.N.a.set([_n.x, _n.y, _n.z], this.N.n); this.N.n += 3;
      let r = R, g = G, b = B; if (fn) { const q = color(x, y, z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); _c.set(q); r = _c.r; g = _c.g; b = _c.b; }
      const k = j * (o.g ? lerp(o.g[0], o.g[1], (y - lo) / (hi - lo || 1)) : 1);
      this.C.a.set([r * k, g * k, b * k], this.C.n); this.C.n += 3;
      this.A.a[this.A.n++] = o.glow || 0; this.A.a[this.A.n++] = typeof o.sway === 'function' ? o.sway(x, y, z) : o.sway || 0;
    }
    const flip = W.determinant() < 0; const cnt = ix ? ix.count : c; this.I.room(cnt);
    for (let i = 0; i < cnt; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2; this.I.a[this.I.n++] = base + a; this.I.a[this.I.n++] = base + (flip ? d : b); this.I.a[this.I.n++] = base + (flip ? b : d); }
    this.V += c; return this;
  }
  _M(x, y, z, o) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); const s = o.s ?? 1; return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); }
  // Anything big enough to bump into is solid, unless it is told not to be or it moves in the wind
  firm(o, M, w, h, d) { if (!this.solids) return false; if (o.hit != null) return !!o.hit; if (!this.auto || o.ghost || o.sway || o.glow > 1.5) return false; const e = this.m.elements, k = Math.hypot(e[0], e[1], e[2]) * (typeof o.s === 'number' ? o.s : 1), q = [w * k, h * k, d * k].sort((a, b) => a - b); return q[0] > .09 && q[1] > .16 && q[2] > .4; }
  // Boxes and cylinders stand on (x, y, z) unless o.c is set, which centres them
  box(w, h, d, x, y, z, color, o = {}) {
    const M = this._M(x, y, z, o); if (!o.c) M.multiply(_m.makeTranslation(0, h / 2, 0)); const b = o.b ?? Math.min(.05, Math.min(w, h, d) * .2);
    if (this.firm(o, M, w, h, d)) this.solids.box(new THREE.Matrix4().multiplyMatrices(this.m, M), w, h, d, o.tag || this.tag);
    if (o.ghost) return this;
    return this.add(memo(`b${w},${h},${d},${b}`, () => bevelBox(w, h, d, b)), color, o, M);
  }
  cyl(rt, rb, h, x, y, z, color, o = {}) {
    const M = this._M(x, y, z, o); if (!o.c) M.multiply(_m.makeTranslation(0, h / 2, 0)); const s = o.seg || 12;
    if (this.firm(o, M, Math.max(rt, rb) * 2, h, Math.max(rt, rb) * 2)) { const W = new THREE.Matrix4().multiplyMatrices(this.m, M), e = W.elements, q = Math.max(rt, rb); if (Math.abs(e[5]) / Math.hypot(e[4], e[5], e[6]) > .93) this.solids.cyl(W, q, h, o.tag || this.tag); else this.solids.bar(new THREE.Vector3(0, -h / 2, 0).applyMatrix4(W), new THREE.Vector3(0, h / 2, 0).applyMatrix4(W), q * Math.hypot(e[0], e[1], e[2]), o.tag || this.tag); }
    if (o.ghost) return this;
    return this.add(memo(`c${rt},${rb},${h},${s},${o.open},${o.hs || 1}`, () => new THREE.CylinderGeometry(rt, rb, h, s, o.hs || 1, !!o.open)), color, o, M);
  }
  cone(r, h, x, y, z, color, o = {}) { return this.cyl(0, r, h, x, y, z, color, o); }
  ball(rx, ry, rz, x, y, z, color, o = {}) {
    const s = this.lod < 1 ? Math.max(5, Math.round((o.seg || 14) * .6)) : o.seg || 14, half = o.half, M = this._M(x, y, z, o).multiply(new THREE.Matrix4().makeScale(rx, ry, rz));
    if (this.firm(o, M, rx * 2, ry * 2, rz * 2)) this.solids.dome(new THREE.Matrix4().multiplyMatrices(this.m, this._M(x, y, z, o)), rx, ry, rz, o.tag || this.tag);
    return this.add(memo(`s${s},${half}`, () => new THREE.SphereGeometry(1, s, Math.max(6, Math.round(s * .65)), 0, TAU, 0, half ? Math.PI / 2 : Math.PI)), color, o, M);
  }
  torus(R, r, x, y, z, color, o = {}) { return this.add(memo(`t${R},${r},${o.arc || 0},${o.seg || 20}`, () => new THREE.TorusGeometry(R, r, o.sides || 8, o.seg || 20, o.arc || TAU)), color, o, this._M(x, y, z, o)); }
  lathe(pts, x, y, z, color, o = {}) { let a = 0; for (let i = 1; i < pts.length; i++) a += (pts[i][0] + pts[i - 1][0]) * (pts[i][1] - pts[i - 1][1]); if (a < 0) pts = pts.slice().reverse(); /* faces must point outwards */ return this.add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg || 16, 0, o.arc || TAU), color, o, this._M(x, y, z, o)); }
  // A tube through points; radius may be a function of how far along it is
  tube(pts, rad, color, o = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed), lw = this.lod < 1 && !o.closed, seg = lw ? Math.max(2, Math.round((o.seg || pts.length * 4) * .45)) : o.seg || pts.length * 4, sd = lw ? Math.max(3, Math.round((o.sides || 7) * .62)) : o.sides || 7, g = new THREE.TubeGeometry(cv, seg, 1, sd, !!o.closed), P = g.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, q); const r = typeof rad === 'function' ? rad(i / seg) : rad; for (let j = 0; j <= sd; j++) { const k = i * (sd + 1) + j; P.setXYZ(k, q.x + (P.getX(k) - q.x) * r, q.y + (P.getY(k) - q.y) * r, q.z + (P.getZ(k) - q.z) * r); } }
    if (this.solids && (o.hit || this.auto && !o.sway && o.hit == null)) { const e = this.m.elements, ks = Math.hypot(e[0], e[1], e[2]), N = Math.max(2, Math.ceil(cv.getLength() / .8)), W = []; for (let i = 0; i <= N; i++) W.push(cv.getPointAt(i / N).applyMatrix4(this.m)); for (let i = 0; i < N; i++) { const r = (typeof rad === 'function' ? rad((i + .5) / N) : rad) * ks; if (r > .075 || o.hit) this.solids.bar(W[i], W[i + 1], r, o.tag || this.tag); } }
    return this.add(g, color, o, null);
  }
  // A curved sheet from a function of (u, v): sails, banners, leaves
  surf(fn, nu, nv, color, o = {}) {
    if (this.lod < 1 && nv > 4) nv = Math.round(nv * .5);
    const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return this.add(g, color, o, null);
  }
  // Flat outline pushed out to a thickness
  slab(pts, h, x, y, z, color, o = {}) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 1, curveSegments: 6 }); return this.add(g, color, o, this._M(x, y, z, o)); }
  // A puff of leaves: many small cards facing outwards from a ball
  leaves(x, y, z, rx, ry, rz, count, size, lo, hi, o = {}) {
    const p = [], n = [], ix = [], cl = [], a = new THREE.Color(lo), b = new THREE.Color(hi), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), r = rng((this.r() * 1e9) | 0), thin = o.thin || .55; if (this.lod < 1) { count = Math.max(6, Math.round(count * this.lod)); size *= Math.pow(this.lod, -.46); }
    for (let i = 0; i < count; i++) {
      const yy = 1 - 2 * (i + .5) / count, ph = i * 2.39996 + r() * .7, q = Math.sqrt(1 - yy * yy); if (yy < (o.cut ?? -.75)) continue;
      d.set(Math.cos(ph) * q, yy, Math.sin(ph) * q); const k = .80 + r() * .28;
      u.set(r() - .5, r() - .3, r() - .5).cross(d).normalize(); v.crossVectors(d, u).addScaledVector(d, (r() - .4) * .9).normalize();
      const s = size * (.7 + r() * .6), cx = x + d.x * rx * k, cy = y + d.y * ry * k, cz = z + d.z * rz * k, B = p.length / 3;
      for (const [e, f] of [[0, -.5], [thin * .5, 0], [0, .62], [-thin * .5, 0]]) { p.push(cx + (u.x * e + v.x * f) * s, cy + (u.y * e + v.y * f) * s, cz + (u.z * e + v.z * f) * s); n.push(d.x, d.y * .8 + .35, d.z); }
      ix.push(B, B + 1, B + 2, B, B + 2, B + 3); _c.copy(a).lerp(b, clamp(yy * .5 + .5 + (r() - .5) * .5)); for (let k2 = 0; k2 < 4; k2++) cl.push(_c.r, _c.g, _c.b);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    let q = 0; const tint = () => { _c.setRGB(cl[q], cl[q + 1], cl[q + 2]); q += 3; return _c; };
    return this.add(g, tint, { sway: 1, j: 0, ...o }, null);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P.cut(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.cut(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.cut(), 3)); g.setAttribute('aux', new THREE.BufferAttribute(this.A.cut(), 2)); g.setIndex(new THREE.BufferAttribute(this.V > 65535 ? this.I.cut() : Uint16Array.from(this.I.cut()), 1));
    g.computeBoundingSphere(); return g;
  }
}

// Quick one-off model
// remembers which of its parts are solid, so every copy of it can be solid too
class Shape { constructor() { this.l = []; } bounds() { } box(M, w, h, d, t) { this.l.push(['box', M, w, h, d, t]); } cyl(M, r, h, t) { this.l.push(['cyl', M, r, h, t]); } dome(M, a, b, c, t) { this.l.push(['dome', M, a, b, c, t]); } bar(a, b, r, t) { this.l.push(['bar', a, b, r, t]); } }
// A shape made of odd pieces (crystals, a rock) is solid as a round pillar, as wide as it is at the height of a person
export const firm = (g, on = true) => {
  if (!on || g.userData.hits) return g; const p = g.attributes.position, L = []; let top = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i); top = Math.max(top, y); if (y > .15 && y < 1.5) L.push(Math.hypot(p.getX(i), p.getZ(i))); } if (L.length < 6 || top < .7) return g; L.sort((a, b) => a - b); const r = L[L.length * .82 | 0]; if (r < .12 || r > 3) return g;
  g.userData.hits = [['cyl', new THREE.Matrix4().makeTranslation(0, top * .45, 0), r, top * .9, 'rock']]; return g;
};
export const model = (fn, seed = 1, lod = 1) => { const q = new Shape(), k = new Kit(seed, q); k.lod = lod; fn(k); const g = k.build(); if (q.l.length) g.userData.hits = q.l; return g; };
