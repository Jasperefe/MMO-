// A stage you explore on foot: ground, props you can stand on, moving platforms, checkpoints and things to use.
import * as THREE from 'three';
import { Stage, Field, Pool } from './stage.js';
import { makeTerrain } from './terrain.js';
import { Kit } from './kit.js';
import { solidMat } from './flora.js';
import { TAU, clamp, damp, lerp, smooth } from './core.js';

const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();

export class Walk extends Stage {
  constructor(g, L, C) { super(g); this.C = C; this.L0 = L; this.water = C.water ?? null; this.batch = new Map(); this.movers = []; this.uses = []; this.stonesL = []; this.pads = []; this.P = {}; this.safe = null; this.dunks = 0; this.falls = 0; this.span = C.span || 30; this.lightsL = []; }
  field(size, n, fn, o) { const F = this.ground = new Field(size, n, fn, o); this.half = size / 2 - 3; return F; }
  bound(P, V) { const h = this.half || 1e4; if (Math.abs(P.x) > h) { P.x = Math.sign(P.x) * h; V.x = 0; } if (Math.abs(P.z) > h) { P.z = Math.sign(P.z) * h; V.z = 0; } }
  // ---- putting things down ----
  // Copies of one shape are drawn together. Solid parts of the shape become solid unless `ghost`.
  prop(geo, x, z, o = {}) {
    const y = o.y ?? this.ground.at(x, z) - (o.sink || 0), s = o.s || 1; _q.setFromEuler(_e.set(o.pitch || 0, o.yaw || 0, o.roll || 0)); if (o.lean) { this.ground.normal(x, z, _n); _q.premultiply(_q2.setFromUnitVectors(Y, _n.lerp(Y, 1 - o.lean).normalize())); } const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(s, s * (o.sy || 1), s)); const mat = o.mat || solidMat, key = geo.uuid + mat.uuid; let b = this.batch.get(key); if (!b) this.batch.set(key, b = { geo, mat, L: [], cast: o.shadow !== false }); b.L.push(M); const made = []; if (!o.ghost && geo.userData.hits) made.push(...this.solid(geo.userData.hits, M, s, o.tag)); return { M, b, i: b.L.length - 1, solids: made, x, y, z };
  }
  solid(hits, M, k, tag0) { const S = this.solids, out = []; const was = S.all.length; for (const [t, a, b, c, d, e] of hits) { const tag = tag0 || (t === 'dome' || t === 'box' ? e : t === 'bar' ? d : c); if (t === 'bar') S.bar(a.clone().applyMatrix4(M), b.clone().applyMatrix4(M), c * k, tag); else { _w.multiplyMatrices(M, a); t === 'cyl' ? S.cyl(_w, b, c, tag || d) : S[t](_w, b, c, d, tag); } } for (let i = was; i < S.all.length; i++) out.push(S.all[i]); return out; }
  // One thing built on the spot, solid where it is big enough
  build(fn, o = {}) { const k = new Kit(o.seed || 1, this.solids); k.auto = o.auto !== false; k.tag = o.tag || null; fn(k); const m = new THREE.Mesh(k.build(), o.mat || solidMat); m.castShadow = m.receiveShadow = true; this.root.add(m); return m; }
  // A see-through solid
  box(x, y, z, w, h, d, tag, ry = 0, rx = 0) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0)), _s.set(1, 1, 1)); return this.solids.box(_m, w, h, d, tag); }
  // A platform that goes from place to place: `at(t)` gives [x, y, z]; whoever stands on it comes along
  mover(mesh, w, h, d, at, o = {}) { const p = at(0), s = this.box(p[0], p[1], p[2], w, h, d, o.tag || 'move', o.yaw || 0); s.mover = 1; const M = { mesh, s, at, w, h, d, x: p[0], y: p[1], z: p[2], o, oy: o.oy || 0 }; this.root.add(mesh); mesh.position.set(p[0], p[1] + M.oy, p[2]); mesh.castShadow = mesh.receiveShadow = true; this.movers.push(M); return M; }
  // A moonstone to swing to. `land`: where the throw should put you down
  stone(x, y, z, land) { const a = { pos: new THREE.Vector3(x, y, z), kind: 'zip', label: 'Swing', r: 0, bias: -1, land, i: this.stonesL.length, get x() { return this.pos.x; }, get y() { return this.pos.y; }, get z() { return this.pos.z; } }; this.stonesL.push(a); return a; }
  useAt(x, y, z, r, label, fn, o = {}) { const u = { x, y, z, r, label, fn, on: true, ...o }; this.uses.push(u); return u; }
  use(P) { let b = null, d = 1e9; for (const u of this.uses) { if (!u.on) continue; const q = Math.hypot(u.x - P.x, u.z - P.z); if (q < u.r && Math.abs(u.y - P.y) < (u.h || 2.6) && q < d) { d = q; b = u; } } return b; }
  // Somebody to talk to
  talker(id, o, lines) { const n = { id, name: o.name, x: o.x, y: o.y ?? this.ground.at(o.x, o.z), z: o.z, size: o.size || 1, eye: o.eye }; return this.useAt(n.x, n.y, n.z, o.r || 3.2, 'Talk', () => { const g = this.g, T = g.levels.talk(id); g.folk.say(n, T ? T.say : typeof lines === 'function' ? lines() : lines, { done: () => T?.done() }); }, { npc: n }); }

  // ---- start ----
  ready() {
    const g = this.g, C = this.C, p = g.player; this.lay(); for (const { geo, mat, L, cast } of this.batch.values()) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((M, i) => m.setMatrixAt(i, M)); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m); for (const q of this.batch.values()) if (q.geo === geo && q.mat === mat) q.mesh = m; }
    g.hook.anch = this.stonesL.slice(0, g.hook.stones.instanceMatrix.count); g.hook.stones.count = g.hook.anch.length; const [x, z, yaw, y] = C.at || [0, 0, 0]; p.place(x, z, yaw, y ?? g.floorAt(x, z, 60)); g.rig.yaw = yaw; g.rig.pitch = C.pitch ?? .18; this.keepSafe(yaw); g.powers.clear(); g.audio.music(C.song || null); this.begun?.(); C.begin?.(this);
  }
  // overridden: put the ground and the props in place
  lay() { }
  land1(mat, o) { this.land = makeTerrain(this.ground, mat); this.root.add(this.land); return this.land; }
  end() { this.g.audio.music(null); this.g.powers.clear(); this.g.post.fade = 0; this.over1?.(); }

  // ---- every little step ----
  step(dt) { this.mt = (this.mt || 0) + dt; const p = this.g.player; for (const M of this.movers) { const q = M.at(this.mt, M), dx = q[0] - M.x, dy = q[1] - M.y, dz = q[2] - M.z; if (dx || dy || dz) this.shift(M, q[0], q[1], q[2]); if (p.on === M.s && p.onGround && !p.mount) { p.pos.x += dx; p.pos.y += dy; p.pos.z += dz; p.vel.y = Math.min(p.vel.y, 0); this.ridden = M; } } }
  shift(M, x, y, z) { const s = M.s, dx = x - M.x, dy = y - M.y, dz = z - M.z; if (Math.abs(dx) + Math.abs(dz) > 1e-6) { this.solids.remove(s); s.x += dx; s.z += dz; s.y += dy; this.solids.put(s, Math.hypot(s.hw || s.r, s.hd || 0)); } else s.y += dy; M.x = x; M.y = y; M.z = z; M.mesh.position.set(x, y + M.oy, z); }
  after() {
    const g = this.g, p = g.player, P = p.pos; if (this.away) return; const w = this.water;
    if (w != null && !this.swims && !p.mount && P.y < w - .15 && p.state !== 'zip') return this.dunk(); if (P.y < (this.C.floor ?? -60)) return this.fell();
    if (p.onGround && !p.mount && this.fine(P) && !(p.on?.mover) && !p.frozen) { this.st = (this.st || 0) + g.step1; if (this.st > .25) this.keepSafe(p.yaw); } else this.st = 0;
  }
  // a good place to be put back: nothing to fall into nearby, so there is room for a run-up
  fine(P) { const g = this.g; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, x = P.x + Math.sin(a) * 3.3, z = P.z + Math.cos(a) * 3.3; if (g.floorAt(x, z, P.y + 1.2) < P.y - 1.6) return false; } return true; }
  keepSafe(yaw) { const P = this.g.player.pos; (this.safe ||= {}).x = P.x; this.safe.y = P.y; this.safe.z = P.z; this.safe.yaw = yaw; }
  // Into the freezing water, or down a hole: lose a heart and be put back
  dunk() { const g = this.g, P = g.player.pos; this.dunks++; g.fx.splash(P.x, this.water, P.z, 2.2); g.audio.splash(1); g.stat('dunks'); this.oops(this.C.wet || 'Freezing!'); }
  fell() { this.falls++; this.g.stat('falls'); this.oops(this.C.fall || 'Careful!'); }
  oops(say, free) { const g = this.g, p = g.player, R = g.levels.run; g.hook.end(); if (!free && R?.state === 'go' && !(this.C.boss && p.hp <= 1)) { p.hp = Math.max(0, p.hp - 1); p.calm = 0; g.levels.hit(1); g.ui.hearts(); g.post.hurt = .5; } if (p.hp <= 0) { p.vel.set(0, 0, 0); this.away = 1; g.faint(); return; } g.ui.pop(say); this.lift(); }
  lift(to = this.spot?.() || this.safe) { const g = this.g, p = g.player, R = g.levels.run; this.away = 1; p.frozen = true; g.post.fade = .01; this.fadeUp = { t: 0, to: { ...to } }; }
  revive() { if (this.away) this.lift(); }
  lifting(dt) { const F = this.fadeUp, g = this.g, p = g.player; if (!F) return; F.t += dt; if (F.t < .28) g.post.fade = smooth(0, .26, F.t); else { if (!F.done) { F.done = 1; const T = F.to; p.place(T.x, T.z, T.yaw ?? p.yaw, T.y + .05); p.inv = 1.6; p.frozen = false; p.breath = 1; if (T.yaw != null) g.rig.yaw = T.yaw; g.rig.ready = false; this.away = 0; } g.post.fade = 1 - smooth(.30, .62, F.t); if (F.t > .64) { g.post.fade = 0; this.fadeUp = null; } } }
  update(dt) { super.update(dt); this.lifting(dt); this.shocks(dt); this.g.powers.update(dt); for (const k in this.P) this.P[k].begin(); this.C.tick?.(this, dt); this.live?.(dt); for (const k in this.P) this.P[k].end(); }
  // A ring that races out over the ground: jump it
  shock(x, z, o = {}) { const m = new THREE.Mesh(ringG(), ringM().clone()); m.position.set(x, this.ground.at(x, z) - .1, z); m.material.userData.own = 1; this.root.add(m); (this.rings ||= []).push({ m, x, z, r: 1, v: o.v || 12, max: o.max || 19, hit: false, h: o.h || .72 }); }
  shocks(dt) { const g = this.g, p = g.player.pos; if (!this.rings?.length) return; for (const w of this.rings) { w.r += w.v * dt; const a = clamp(1 - w.r / w.max); w.m.scale.set(w.r, .95 * (.5 + a * .5), w.r); w.m.material.uniforms.a.value = a; const q = Math.hypot(p.x - w.x, p.z - w.z); if (!w.hit && Math.abs(q - w.r) < .55 && p.y < g.floorAt(p.x, p.z, p.y + .5) + w.h && !g.player.mount) { w.hit = true; g.player.hurt(1, w.x, w.z, 8); } if (Math.random() < dt * 60) { const e = Math.random() * TAU; g.fx.dust(w.x + Math.cos(e) * w.r, w.m.position.y + .3, w.z + Math.sin(e) * w.r, 1, '#ffffff', .5); } if (w.r > w.max) { this.root.remove(w.m); w.m.material.dispose(); w.dead = 1; } } this.rings = this.rings.filter(w => !w.dead); }
  add2(k, geo, n, o) { return (this.P[k] = this.pool(geo, n, o)); }
  shield() { const w = this.g.powers; return w.has('giant') || w.block(); }
  far(x, z) { const P = this.g.player.pos; return Math.hypot(P.x - x, P.z - z); }
  hear(a, set) { const p = this.g.player, sp = p.vel.length(), C = this.C.sound || {}; set(a.surf.v.gain, C.sea || 0, .4); set(a.wash.v.gain, 0, .3); set(a.under.v.gain, C.deep || 0, .3); set(a.wind.v.gain, (C.wind ?? (this.wx ? .11 : .06)) + clamp((sp - 8) / 20) * .06, .4); set(a.wind.F.frequency, 320 + Math.sin(this.t * .4) * 90, .8); set(a.rush.v.gain, clamp((sp - 8) / 20) * .15, .12); set(a.rush.F.frequency, 500 + sp * 45, .15); set(a.roar.v.gain, C.roar || 0, .4); }
}
let rg, rm; const ringG = () => { if (!rg) { rg = new THREE.CylinderGeometry(1, 1.05, 1, 56, 1, true); rg.translate(0, .5, 0); rg.userData.shared = 1; } return rg; }, ringM = () => (rm ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 1 } }, vertexShader: 'varying float h; void main(){ h=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; uniform float a; void main(){ gl_FragColor=vec4(mix(vec3(1.5,1.5,1.5),vec3(.45,.85,1.1),h),(1.-h)*(1.-h)*a*.85); }' }));
export { THREE, Field, Pool, clamp, damp, lerp, smooth, TAU };
