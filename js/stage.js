// The worlds after the lighthouse. Each one is a stage of its own: its own ground, solid things, sky and water.
// While a stage is up the old islands are put away, and everything else (you, the hook, the camera, sparks) carries on.
import * as THREE from 'three';
import { Solids } from './solids.js';
import { U } from './gfx.js';
import { solidMat } from './flora.js';
import { shade } from './shade.js';
import { SIZE } from './world.js';
import { clamp, damp, smooth, TAU } from './core.js';

// A square of ground, `size` metres wide, read from a function of place
export class Field {
  constructor(size, n, fn, o = {}) {
    const step = size / (n - 1), half = size / 2, H = this.h = new Float32Array(n * n); this.dim = [n, step, half]; this.size = size; this.floor = o.floor ?? -1e8; this.nrm = new Uint8Array(n * n * 4); this.mask = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = fn(i * step - half, j * step - half); this.o = o; this.derive();
  }
  derive() {
    const [n, step, half] = this.dim, H = this.h, mk = this.o.mask, W = this.o.blur ?? 4, sum = new Float64Array((n + 1) * (n + 1)); for (let j = 0; j < n; j++) for (let i = 0, r = 0; i < n; i++) { r += H[j * n + i]; sum[(j + 1) * (n + 1) + i + 1] = sum[j * (n + 1) + i + 1] + r; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i, q = o * 4, h = H[o], l = H[j * n + Math.max(i - 1, 0)], r = H[j * n + Math.min(i + 1, n - 1)], u = H[Math.max(j - 1, 0) * n + i], d = H[Math.min(j + 1, n - 1) * n + i]; let nx = (l - r) / (2 * step), nz = (u - d) / (2 * step); const m = 1 / Math.hypot(nx, 1, nz); nx *= m; nz *= m;
      const a = Math.max(0, i - W), b = Math.min(n - 1, i + W) + 1, c = Math.max(0, j - W), e = Math.min(n - 1, j + W) + 1, av = (sum[e * (n + 1) + b] - sum[c * (n + 1) + b] - sum[e * (n + 1) + a] + sum[c * (n + 1) + a]) / ((b - a) * (e - c));
      this.nrm[q] = nx * 127.5 + 127.5; this.nrm[q + 1] = nz * 127.5 + 127.5; this.nrm[q + 2] = clamp(.62 + (h - av) * (this.o.ao ?? .22)) * 255; this.nrm[q + 3] = m * 255; if (mk) { const v = mk(i * step - half, j * step - half, h, m); for (let k = 0; k < 4; k++) this.mask[q + k] = clamp(v[k] || 0) * 255; }
    }
  }
  at(x, z) { const [n, step, half] = this.dim, fx = clamp((x + half) / step, 0, n - 1.001), fz = clamp((z + half) / step, 0, n - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = this.h, o = j * n + i, a = H[o], b = H[o + 1], c = H[o + n], d = H[o + n + 1]; return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  normal(x, z, out) { const e = Math.max(.5, this.dim[1] * .9), l = this.at(x - e, z), r = this.at(x + e, z), u = this.at(x, z - e), d = this.at(x, z + e); return out.set((l - r) / (2 * e), 1, (u - d) / (2 * e)).normalize(); }
  slope(x, z) { const e = Math.max(.5, this.dim[1] * .8), a = (this.at(x - e, z) - this.at(x + e, z)) / (2 * e), b = (this.at(x, z - e) - this.at(x, z + e)) / (2 * e); return 1 / Math.sqrt(1 + a * a + b * b); }
  maskAt(x, z, ch) { const [n, step, half] = this.dim, i = clamp(Math.round((x + half) / step), 0, n - 1), j = clamp(Math.round((z + half) / step), 0, n - 1); return this.mask[(j * n + i) * 4 + ch] / 255; }
  textures() {
    if (this.tx) return this.tx; const n = this.dim[0], T = (d, f, t, mip) => { const x = new THREE.DataTexture(d, n, n, f, t); x.magFilter = THREE.LinearFilter; x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.generateMipmaps = mip; x.needsUpdate = true; return x; }, hf = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) hf[i] = THREE.DataUtils.toHalfFloat(clamp(this.h[i], -6e4, 6e4));
    return (this.tx = { uHgt: T(hf, THREE.RedFormat, THREE.HalfFloatType, false), uNrm: T(this.nrm, THREE.RGBAFormat, THREE.UnsignedByteType, true), uMask: T(this.mask, THREE.RGBAFormat, THREE.UnsignedByteType, true) });
  }
  dispose() { for (const k in this.tx || {}) this.tx[k].dispose(); this.tx = null; }
}
// No ground at all: open water, or empty sky
export const nowhere = (y = -400) => new Field(2, 2, () => y);

// Many copies of one shape, put in place again each frame
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
export class Pool {
  constructor(root, geo, n, o = {}) { const m = this.m = new THREE.InstancedMesh(geo, o.mat || solidMat, n); m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = o.shadow !== false; m.count = 0; this.max = n; this.n = 0; this.tint = !!o.tint; if (o.tint) m.setColorAt(0, _c.set('#fff')); if (o.order) m.renderOrder = o.order; root.add(m); }
  begin() { this.n = 0; }
  put(x, y, z, s = 1, yaw = 0, pitch = 0, roll = 0, col) { return this.set(x, y, z, _q.setFromEuler(_e.set(pitch, yaw, roll)), s, s, s, col); }
  set(x, y, z, q, sx, sy, sz, col) { if (this.n >= this.max) return -1; this.m.setMatrixAt(this.n, _m.compose(_p.set(x, y, z), q, _s.set(sx, sy ?? sx, sz ?? sx))); if (this.tint) this.m.setColorAt(this.n, _c.set(col || '#fff')); return this.n++; }
  end() { const m = this.m; m.count = this.n; m.instanceMatrix.needsUpdate = true; if (this.tint && m.instanceColor) m.instanceColor.needsUpdate = true; }
}

export class Stage {
  constructor(g) { this.g = g; this.root = new THREE.Group(); this.solids = new Solids(); this.t = 0; this.vents = []; this.water = null; this.grav = 1; this.old = new THREE.Group(); this.old.visible = false; }
  // What stays on while the islands are away
  keep() { const g = this.g, a = g.player.av; return new Set([g.sky, g.water, g.air.sun, g.air.sun.target, g.air.hemi, g.air.fill, g.player.light, g.fx.m, shade.m, g.limbs.m, g.glow.m, g.glass.m, g.hook.head, g.hook.stones, g.guide?.m, a.mesh, a.orb, a.hookG, ...a.cl.map(c => c.m), ...Object.values(g.levels.tok.m), g.levels.guide.m, ...(this.also || [])]); }
  up() {
    const g = this.g, keep = this.keep(), F = this.ground; this.was = { ground: g.ground, solids: g.solids, anch: g.hook.anch, span: g.air.r, water: g.water.visible, tex: ['uHgt', 'uNrm', 'uMask', 'uWld'].map(k => [k, U[k].value]) };
    for (const o of g.scene.children.slice()) if (!keep.has(o)) this.old.add(o); g.scene.add(this.old, this.root); g.ground = g.sea.ground = F; g.solids = this.solids; const T = F.textures(); for (const k in T) U[k].value = T[k]; U.uWld.value = 1 / F.size; g.hook.anch = []; g.hook.target = null; g.hook.stones.count = 0;
    g.tide.fix = (x, z) => this.level(x, z); g.tide.set(2, 10); g.tide.held = true; g.water.visible = this.water != null; this.wet(); g.air.look = this.look; if (this.span) g.air.span(this.span); document.body.classList.add('stage'); document.body.dataset.world = this.name || ''; g.ui.names(this.names); this.ready?.();
  }
  wet() { U.uStg.value.set(1, this.water ?? -1e4, 0, 0); }
  level() { return this.water ?? -1e4; }
  down() {
    U.uWake.value = 0;
    const g = this.g, W = this.was; this.end?.(); for (const o of this.old.children.slice()) g.scene.add(o); g.scene.remove(this.old, this.root); g.ground = g.sea.ground = W.ground; g.solids = W.solids; g.hook.anch = W.anch; g.hook.stones.count = W.anch.length; for (const [k, v] of W.tex) U[k].value = v; g.tide.fix = null; U.uStg.value.set(0, -1e4, 0, 0); g.water.visible = W.water; g.air.look = null; g.air.span(W.span); g.rig.over = null; document.body.classList.remove('stage'); delete document.body.dataset.world; g.ui.names(null); g.ui.meter(null); this.free();
  }
  // Give the memory back; shapes that are shared between stages stay
  free() { this.ground.dispose(); this.root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); const m = o.material; if (m && m.userData?.own) m.dispose(); }); }
  add(...o) { this.root.add(...o); return o[0]; }
  pool(geo, n, o) { return new Pool(this.root, geo, n, o); }
  mesh(geo, mat = solidMat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = o.shadow !== false; m.receiveShadow = o.shadow !== false; if (o.order) m.renderOrder = o.order; if (o.at) m.position.set(...o.at); this.root.add(m); return m; }
  // `awake`: now and then the moon opens her eyes and has a look round
  update(dt) { this.t += dt; if (this.awake && !this.g.fxT) { const q = (this.t + 14) % 33; U.uWake.value = smooth(0, .5, q) * smooth(5.6, 5.1, q) * (Math.abs(q - 2.7) < .09 || Math.abs(q - 3.1) < .08 ? .08 : 1); } }
  hooks() { }
  use() { return null; }
  route(a, b) { return [[a.x, a.y, a.z], [b.x, b.y, b.z]]; }
}
export { clamp, damp, TAU, SIZE };
