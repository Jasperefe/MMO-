// Things a level puts in the world to collect: moon shards, floating lights, pearls and rings in the sky.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { solidMat } from './flora.js';
import { TAU, clamp, damp } from './core.js';

export const KINDS = {
  shard: { r: 1.5, n: 60, make: k => { k.add(new THREE.OctahedronGeometry(1, 0), (x, y) => (y > 0 ? '#ffffff' : '#8fe6ff'), { glow: 1.2, j: 0 }, new THREE.Matrix4().makeScale(.20, .36, .20)); k.add(new THREE.OctahedronGeometry(1, 0), '#c9f5ff', { glow: 1, j: 0 }, new THREE.Matrix4().makeScale(.09, .16, .09).setPosition(.26, -.14, .06)); k.add(new THREE.OctahedronGeometry(1, 0), '#c9f5ff', { glow: 1, j: 0 }, new THREE.Matrix4().makeScale(.08, .13, .08).setPosition(-.23, -.1, -.1)); }, col: '#c9f5ff' },
  light: { r: 3.4, n: 40, make: k => { k.ball(.42, .42, .42, 0, 0, 0, '#ffe39a', { seg: 16, glow: 2.2 }); for (let i = 0; i < 3; i++) k.torus(.72, .045, 0, 0, 0, '#eab54e', { seg: 28, sides: 6, glow: .5, ry: i * TAU / 6, rx: .3 * i }); }, col: '#ffe39a' },
  pearl: { r: 1.7, n: 24, make: k => { k.ball(.30, .30, .30, 0, 0, 0, '#fff1f4', { seg: 18, glow: .9 }); k.ball(.52, .18, .46, 0, -.26, 0, '#f5a8a0', { seg: 14, half: 1, rx: Math.PI }); k.torus(.47, .035, 0, -.24, 0, '#ffd9c2', { rx: Math.PI / 2, seg: 20, sides: 5 }); }, col: '#ffe3ea' },
  ring: { r: 3.3, n: 24, make: k => { k.torus(2.5, .16, 0, 0, 0, '#eab54e', { seg: 44, sides: 9, glow: .75 }); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; k.ball(.24, .24, .24, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0, '#ffe39a', { seg: 9, glow: 2 }); } }, col: '#ffe39a' },
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export class Tokens {
  constructor(g) { this.g = g; this.list = []; this.m = {}; this.streak = 0; }
  mesh(k) { if (this.m[k]) return this.m[k]; const D = KINDS[k], q = new Kit(1); D.make(q); const m = new THREE.InstancedMesh(q.build(), solidMat, D.n); m.frustumCulled = false; m.castShadow = k !== 'light'; m.count = 0; m.setColorAt(0, _c.set('#fff')); this.g.scene.add(m); return (this.m[k] = m); }
  // A set of them. `order` means one after the other; `opt` ones are extra.
  put(kind, pts, o = {}) { const set = { kind, order: !!o.order, opt: !!o.opt, r: o.r || KINDS[kind].r, got: 0, n: pts.length, fn: o.fn }; pts.forEach((p, i) => { const a = pts[i - 1] || p, b = pts[i + 1] || p; this.list.push({ set, i, x: p[0], y: p[1], z: p[2], yaw: p[3] ?? Math.atan2(b[0] - a[0], b[2] - a[2]), s: 0, got: false, t: 0 }); }); this.mesh(kind); return set; }
  clear() { this.list = []; for (const k in this.m) this.m[k].count = 0; this.streak = 0; }
  drop(set) { this.list = this.list.filter(o => o.set !== set); }
  next(set) { return this.list.find(o => o.set === set && !o.got && (!set.order || o.i === set.got)); }
  // The nearest one still to get
  near(set, p) { let b = null, d = 1e9; for (const o of this.list) if (o.set === set && !o.got) { const q = Math.hypot(o.x - p.x, o.z - p.z) + Math.abs(o.y - p.y) * 1.5; if (q < d) { d = q; b = o; } } return b; }
  update(dt) {
    const g = this.g, t = g.time, p = g.player, M = p.mount, P = p.pos, n = {}; let py = P.y + .8; if (M && M.kind !== 'whale') py = M.pos.y + (M.off || 0) + 1.2; const wide = M ? (M.kind === 'whale' ? 5 : 1.5) : 0, mag = g.powers?.has('magnet') ? 15 : 4;
    for (const o of this.list) {
      const S = o.set, open = !S.order || o.i === S.got, soon = S.order && o.i === S.got + 1; if (o.got) { o.t += dt; if (o.t > .3) continue; }
      o.s = damp(o.s, o.got ? 0 : open ? 1 : soon ? .72 : .45, o.got ? 16 : 7, dt); if (open && !o.got && g.mode === 'play') {
        const dx = o.x - P.x, dz = o.z - P.z, dy = o.y - py, d = Math.hypot(dx, dz); if (S.kind === 'ring' ? Math.hypot(d, dy) < S.r + wide : d < S.r + wide && Math.abs(dy) < 1.9 + wide) { this.take(o); }
        else if (S.kind === 'shard' && d < mag && Math.abs(dy) < (mag > 4 ? 9 : 2.4)) { const k = Math.min(1, dt * 5 * (1 - d / (mag + .1))); o.x -= dx * k; o.z -= dz * k; o.y -= dy * k; } // shards lean towards you
      }
      const m = this.mesh(S.kind), i = n[S.kind] = (n[S.kind] ?? -1) + 1; if (i >= KINDS[S.kind].n) continue; const bob = S.kind === 'ring' ? 0 : Math.sin(t * 2.2 + o.i * 1.3) * .12, k = o.s * (open && S.kind !== 'shard' ? 1 + Math.sin(t * 5) * .05 : 1);
      _q.setFromEuler(_e.set(0, S.kind === 'ring' ? o.yaw : t * 1.6 + o.i, 0)); m.setMatrixAt(i, _m.compose(_p.set(o.x, o.y + bob, o.z), _q, _s.setScalar(Math.max(.001, k)))); m.setColorAt(i, _c.set(open || o.got ? '#ffffff' : soon ? '#b9c6cf' : '#7d8f9c'));
      if (open && !o.got && Math.random() < dt * (S.kind === 'shard' ? 1.6 : 5)) { const a = Math.random() * TAU, R = S.kind === 'ring' ? 2.5 : .4; g.fx.add(o.x + Math.cos(a) * R * Math.cos(o.yaw), o.y + Math.sin(a) * R, o.z - Math.cos(a) * R * Math.sin(o.yaw), { shape: 'star', color: KINDS[S.kind].col, size: .17, life: .9, glow: 1, v: [0, .5, 0], fade: 4 }); }
    }
    for (const k in this.m) { const m = this.m[k]; m.count = Math.min(KINDS[k].n, (n[k] ?? -1) + 1); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  // Some can be caught with the hook as they go by
  hooks(out) { const p = this.g.player.pos; for (const o of this.list) if (o.set.hook && !o.got && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 48) out.push(o.h ||= { kind: 'yank', label: 'Catch', r: 8, bias: -3, get x() { return o.x; }, get y() { return o.y; }, get z() { return o.z; }, hooked: () => { if (!o.got) this.take(o); } }); }
  take(o) { const g = this.g, S = o.set; o.got = true; o.t = 0; S.got++; this.streak++; g.audio.gate(S.order ? S.got : (this.streak % 8) + 1); g.fx.sparkle(o.x, o.y, o.z, S.kind === 'ring' ? 20 : 10, KINDS[S.kind].col, S.kind === 'ring' ? 6 : 3); if (S.kind !== 'shard') g.fx.ringPulse(o.x, o.y - .4, o.z, KINDS[S.kind].col, 1.6, .5); g.input.vibrate?.(12); if (g.player.mount || S.kind === 'ring') g.rig.kick = 4; S.fn?.(S.got, o); }
}
