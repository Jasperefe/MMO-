// The moonhook. Throw it at a moonstone and it pulls you; throw it at anything loose and you pull that.
import * as THREE from 'three';
import { clamp, lerp, damp } from './core.js';
import { Kit } from './kit.js';
import { solidMat } from './flora.js';
import { crescent } from './avatar.js';
import { THIN } from './solids.js';

export class Hook {
  constructor(g) {
    this.g = g; this.target = null; this.fly = null; this.cool = 0; this.head = new THREE.Mesh((() => { const k = new Kit(1); crescent(k, 1.25); return k.build(); })(), solidMat); this.head.visible = false; g.scene.add(this.head); this.hand = new THREE.Vector3(); this.tip = new THREE.Vector3(); this.scan = 0;
    // moonstones: every anchor you can swing to
    const n = g.live.anchors.length, geo = (() => { const k = new Kit(2); k.add(new THREE.OctahedronGeometry(1, 0), (x, y) => (y > 0 ? '#ffffff' : '#8fe9ff'), { glow: 1.3, j: 0 }, new THREE.Matrix4().makeScale(.34, .56, .34)); k.torus(.62, .045, 0, 0, 0, '#ffe7a8', { rx: Math.PI / 2, seg: 26, sides: 6, glow: 1 }); return k.build(); })();
    this.stones = new THREE.InstancedMesh(geo, solidMat, n); this.stones.frustumCulled = false; g.scene.add(this.stones); this.anch = g.live.anchors.map((a, i) => ({ ...a, i, kind: 'zip', label: 'Swing', r: a.big ? 3 : 0, get x() { return a.pos.x; }, get y() { return a.pos.y; }, get z() { return a.pos.z; } }));
  }
  get range() { return 21 + this.g.save.up.rope * 5; }
  get rope() { const f = this.fly; return f && (f.mode === 'held' || f.mode === 'out' && f.t > .13) ? this.tip : null; }
  get has() { return this.g.save.flags.hook; }
  update(dt) {
    const g = this.g, p = g.player, I = g.input; this.cool -= dt; this.scan -= dt; const t = g.time, M = _M; for (const a of this.anch) { _q.setFromAxisAngle(_u, t * .9 + a.i); _s.setScalar(this.target === a ? 1.35 + Math.sin(t * 9) * .08 : 1); M.compose(a.pos, _q, _s); this.stones.setMatrixAt(a.i, M); } this.stones.instanceMatrix.needsUpdate = true;
    const can = this.has && !g.stage?.bare && g.mode === 'play' && !p.frozen && p.state !== 'swept' && !p.fish;
    if (this.scan <= 0) { this.scan = .05; this.target = can && !this.fly ? this.find() : null; } g.ui.reticle(can && !this.fly ? this.target : null);
    if (can && !this.fly && this.cool <= 0 && I.took('hook')) this.throw();
    const f = this.fly; p.av.crescent && (p.av.crescent.visible = !f && !!this.has); if (p.av.hookG) p.av.hookG.visible = !!this.has && !g.looking && !g.stage?.bare; this.head.visible = !!f; if (!f) return;
    f.t += dt; p.av.ropePos(this.hand); if (f.mode === 'out') { if (f.o) f.to.set(f.o.x, f.o.y, f.o.z); const L = this.hand.distanceTo(f.to), d = Math.max(.07, L / 62); f.u += dt / d; if (f.t > .1) this.tip.lerpVectors(this.hand, f.to, clamp(f.u - .1 / d * 0)); else this.tip.copy(this.hand); if (f.u >= 1) this.land(); }
    else if (f.mode === 'held') { f.h = (f.h || 0) + dt; if (f.o?.kind === 'zip' ? p.state !== 'zip' : f.h > .7 && !f.o?.keep) return this.end(); if (f.o) this.tip.set(f.o.x, f.o.y, f.o.z); else this.tip.copy(f.to); }
    else { f.u += dt / .16; this.tip.lerpVectors(f.from, this.hand, clamp(f.u)); if (f.u >= 1) { this.fly = null; this.cool = .05; } }
    // rope, with a little slack that snaps tight
    const n = 9, sl = f.mode === 'out' ? .55 * Math.sin(clamp(f.u) * Math.PI) : f.mode === 'held' ? .02 : .3, a = this.hand, b = this.tip; let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= n; i++) { const u = i / n, w = Math.sin(u * Math.PI), wob = Math.sin(u * 15 - f.t * 40) * w * sl * .35, x = lerp(a.x, b.x, u) + wob, y = lerp(a.y, b.y, u) - w * sl + wob, z = lerp(a.z, b.z, u) - wob; g.glow.put(px, py, pz, x, y, z, .022, '#ffeebb'); px = x; py = y; pz = z; }
    this.head.position.copy(b); this.head.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), f.t * 24); if (f.mode === 'held') this.head.rotation.z = 0;
  }
  find() {
    const g = this.g, p = g.player, C = g.cam.position, F = g.rig.forward(_f), R = this.range, touch = g.input.touch; let best = null, bs = 1e9;
    const test = (o, bias = 0) => {
      const dx = o.x - p.pos.x, dy = o.y - p.pos.y - .8, dz = o.z - p.pos.z, d = Math.hypot(dx, dy, dz), rr = o.kind === 'zip' ? R * 1.25 : R; if (d > rr + (o.r || 0) || d < (o.kind === 'zip' ? 3 : .8)) return;
      const cx = o.x - C.x, cy = o.y - C.y, cz = o.z - C.z, cd = Math.hypot(cx, cy, cz), dot = (cx * F.x + cy * F.y + cz * F.z) / cd, lim = touch ? .74 : .86; if (dot < lim) return; const s = (1 - dot) * 34 + d * .035 + bias; if (s < bs && this.clear(o, d)) { bs = s; best = o; }
    };
    if (this.has) { for (const a of this.anch) if (Math.abs(a.x - p.pos.x) < 40 && Math.abs(a.z - p.pos.z) < 40) test(a, p.airborne ? -1.2 : .4); for (const o of g.hookables()) test(o, o.bias || 0); }
    return best;
  }
  clear(o, d) { const g = this.g, p = g.player.pos, n = Math.ceil(d / 2.2); for (let i = 1; i < n; i++) { const u = i / n, x = lerp(p.x, o.x, u), y = lerp(p.y + 1, o.y + .25, u), z = lerp(p.z, o.z, u); if (y < g.ground.at(x, z) - .35) return false; const s = g.solids.inside(x, y, z); if (s && s !== o.solid && (!THIN.has(s.tag) || s.tag === 'dock') && s.tag !== o.h) return false; } return true; }
  throw() {
    const g = this.g, p = g.player, o = this.target; this.fly = { mode: 'out', u: 0, t: 0, o, to: new THREE.Vector3(), from: new THREE.Vector3() }; p.av.play('throw', .42); g.audio.throw();
    if (o) { const a = Math.atan2(o.x - p.pos.x, o.z - p.pos.z); if (!p.mount && p.state !== 'glide') p.yaw = a; o.aim?.(); }
    else { const w = g.fishing.spot(); if (w) { this.fly.cast = w; this.fly.to.set(w.x, w.y, w.z); if (!p.mount) p.yaw = Math.atan2(w.x - p.pos.x, w.z - p.pos.z); } else { const F = g.rig.forward(_f), P = p.pos; this.fly.to.set(P.x + F.x * 12, P.y + 1.2 + F.y * 12, P.z + F.z * 12); if (!p.mount && p.state !== 'glide') p.yaw = Math.atan2(F.x, F.z); this.fly.to.y = Math.max(this.fly.to.y, g.ground.at(this.fly.to.x, this.fly.to.z) + .2); } }
  }
  land() {
    const g = this.g, f = this.fly, o = f.o; if (f.cast) { this.fly = null; g.fishing.start(f.cast); return; }
    if (!o) { f.from.copy(this.tip); f.mode = 'back'; f.u = 0; return; }
    g.audio.clink(); g.fx.sparkle(o.x, o.y, o.z, 5, '#dff9ff', 2.4); f.mode = 'held'; f.u = 0;
    if (o.kind === 'zip') { g.player.zip(o.pos, () => o.used?.(), o.land); g.stat('swings'); if (o.i != null) o.last = g.time; return; }
    const keep = o.hooked?.(); if (!keep) this.end();
  }
  end() { const f = this.fly; if (f && f.mode !== 'back') { f.from.copy(this.tip); f.mode = 'back'; f.u = 0; f.o = null; } }
}
const _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), _f = new THREE.Vector3();
