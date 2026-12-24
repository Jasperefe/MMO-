// The Storm Eel: swims ahead of you, throws lightning, and has to be rammed when she runs out of it.
import * as THREE from 'three';
import { model } from './kit.js';
import { solidMat } from './flora.js';
import { Avatar } from './avatar.js';
import { boardShape } from './surfkit.js';
import { TAU, clamp, damp, lerp, smooth, pick } from './core.js';

const D = Math.PI / 180, N = 30, _p = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
const C1 = new THREE.Color('#2b2f6e'), C2 = new THREE.Color('#dfe6ff'), C3 = new THREE.Color('#4a55b8'), tc = new THREE.Color();
const seg = model(k => { k.ball(1, 1, .86, 0, 0, 0, (x, y, z) => tc.copy(C1).lerp(C3, clamp(.5 + Math.sin(z * 5) * .5) * .6).lerp(C2, smooth(-.25, -.62, y)), { seg: 18, j: 0 }); for (const s of [-1, 1]) k.ball(.14, .20, .20, s * .90, .22, 0, '#ffe95a', { seg: 9, glow: 1.8 }); k.slab([[-.55, 0], [.35, 0], [-.25, .72], [-.62, .86]], .12, -.06, .86, 0, '#7fe3ff', { ry: -Math.PI / 2, bevel: .02, glow: .7, j: 0 }); });
const head = model(k => {
  k.ball(1.12, .92, 1.5, 0, .12, .45, (x, y, z) => tc.copy(C1).lerp(C3, clamp(.4 + y * .5)).lerp(C2, smooth(-.30, -.62, y)), { seg: 26, j: 0 }); k.ball(.92, .30, 1.1, 0, -.62, .62, '#dfe6ff', { seg: 20, rx: .22 }); k.ball(.78, .18, .92, 0, -.42, .86, '#a43d62', { seg: 16, rx: .12 });
  for (const s of [-1, 1]) { k.ball(.30, .34, .20, s * .70, .52, 1.24, '#fdfdf0', { seg: 16, ry: s * .45, glow: .4 }); k.ball(.15, .20, .10, s * .74, .53, 1.41, '#1b1436', { seg: 12, ry: s * .45 }); k.ball(.05, .06, .04, s * .70, .60, 1.50, '#fff', { seg: 8, glow: 1 }); k.slab([[-.30, 0], [.28, .10], [.26, .20], [-.30, .13]], .10, s * .70 - .05, .86, 1.24, '#232656', { ry: -Math.PI / 2 + s * .4, rx: 0 }); k.tube([[s * .5, .8, 0], [s * 1.0, 1.35, -.5], [s * 1.25, 1.5, -1.3], [s * 1.35, 1.4, -2.1]], t => .13 * (1 - t * .75), '#7fe3ff', { seg: 14, sides: 6, glow: .9 }); k.tube([[s * .8, -.35, 1.3], [s * 1.35, -.75, 1.6], [s * 1.8, -.8, 1.2], [s * 2.2, -.5, .7]], t => .07 * (1 - t * .7), '#ffe95a', { seg: 12, sides: 5, glow: 1.2 }); }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 1.9; k.cone(.07, .22, Math.sin(a) * .72, -.30, .75 + Math.cos(a) * .92, '#ffffff', { rx: Math.PI, seg: 6 }); } for (const s of [-1, 1]) k.ball(.09, .07, .06, s * .26, .30, 1.88, '#14162e', { seg: 8 });
});
seg.userData.shared = head.userData.shared = 1;
const LANES = [4, 30, 57, 84];

export class Eel {
  constructor(S) { this.S = S; const g = S.g; this.x = 40; this.ph = .7; this.h = -4; this.T = []; this.st = 'intro'; this.t = 0; this.max = this.hp = S.C.boss.hp || 3; this.k = 0; this.wk = 0; this.n = 0; this.body = S.pool(seg, N, {}); this.head = S.mesh(head); this.lanes = []; this.flash = 0; this.big = 1.0; g.ui.boss(1, 'The Storm Eel'); }
  dispose() { this.S.g.ui.boss(null); }
  set(s) { this.st = s; this.t = 0; this.did = 0; }
  get rage() { return 1 - this.hp / this.max; }
  // what the levels ask to point at
  spot() { return { x: this.wx, y: this.wy + 2.4, z: this.wz, near: 2 }; }
  step(dt) {
    const S = this.S, g = S.g, R = S.W.R(S.x), hard = g.levels.hard; if (!S.on && this.st !== 'calm') return; this.t += dt; const t = this.t, st = this.st, V = S.v, sx = this.x - S.x; let gap = 31, ph = .72 + Math.sin(g.time * 1.15) * .42, h = .15 + Math.sin(g.time * 1.9) * .75;
    if (st === 'intro') { gap = 20; h = 1.4; if (t > .2 && !this.did) { this.did = 1; g.audio.groan(.8); g.audio.boom(.7); g.rig.bump(.6); } if (t > 2.6) this.set('swim'); }
    else if (st === 'swim') { if (t > 1.0 - this.rage * .3) { if (this.n >= 2 + Math.round(this.rage * 1.4)) { this.n = 0; this.set('tired'); this.pads(); } else { const L = ['lanes', 'orbs', 'wall'].filter(k => k !== this.last); const k = pick(L); this.last = k; this.n++; this.set(k); } } }
    else if (st === 'lanes') { // bolts along the wave at two of four heights; stand in one of the others
      const W = lerp(1.25, .85, this.rage) / hard.foe, one = W + .75, k = Math.floor(t / one), n = 2 + Math.round(this.rage * 1.5); gap = 24; h = 1.5; ph = .8; if (k >= n) { this.lanes = []; this.set('swim'); } else if (this.did !== k + 1) { this.did = k + 1; const near = LANES.reduce((b, a) => (Math.abs(a * D - S.ph) < Math.abs(b * D - S.ph) ? a : b)), other = pick(LANES.filter(a => a !== near)); this.lanes = [near, other]; g.audio.tone({ f: 900, f2: 1500, v: .06, d: W, type: 'sawtooth', lp: 2400 }); }
      const u = t - k * one; this.hot = u > W ? 1 : 0; this.warm = clamp(u / W); if (this.hot && !this.crack) { this.crack = 1; g.audio.snap(); g.audio.boom(.45); this.flash = 1; } if (!this.hot) this.crack = 0; if (this.hot && !S.air) for (const a of this.lanes) if (Math.abs(a * D - S.ph) * R < 1.15 && S.h < 1.6) S.hit(1);
    } else if (st === 'orbs') { gap = 30; h = 1.7; const every = lerp(.62, .42, this.rage), n = 4 + Math.round(this.rage * 4); if (t > .7 + this.did * every && this.did < n) { this.did++; const a = clamp(S.ph + (this.did % 3 - 1) * .34, 0, 1.45); S.act.push({ k: 'orb', x: this.x - 3, ph: this.ph, to: a, d: 0, h: .8, t: 0, v: 9 + this.rage * 4 }); g.audio.pop(); g.audio.tone({ f: 1300, f2: 500, v: .07, d: .14, type: 'square', lp: 2600 }); } if (t > 1.6 + n * every) this.set('swim'); }
    else if (st === 'wall') { // she lies across the wave and leaves one way past
      if (!this.did) { this.did = 1; this.X0 = S.x + 62 + V * .4; this.gapA = pick(S.ph > .75 ? [[-.9, 58], [-.9, 52]] : [[26, 100], [32, 100]]); g.audio.groan(1.3); } this.wk = damp(this.wk, 1, 4, dt); this.x = damp(this.x, this.X0, 4, dt); const [a, b] = this.gapA; if (Math.abs(S.x - this.X0) < .9 && !S.air && S.ph > a * D - .06 && S.ph < b * D + .06 && S.h < 1.25) S.hit(1); if (S.x > this.X0 + 9) { this.wk = 0; this.x = S.x + 46; this.h = -4; this.T = []; this.set('swim'); } this.place(dt); return;
    } else if (st === 'tired') { gap = S.boost > 0 ? -5 : 15; ph = .62 + Math.sin(g.time * .8) * .12; h = .75; if (!this.did) { this.did = 1; g.ui.pop('She is out of sparks!', g.input.touch ? 'Press Boost and ram her' : 'Press Q and ram her'); g.audio.warn(1); } if (S.boost > 0 && sx > 0) { S.ph = damp(S.ph, this.ph, 4, dt); S.v = Math.max(S.v, V); } if (S.boost > 0 && Math.abs(sx) < 3.6) return this.rammed(); if (t > 9 - this.rage * 1.5) this.set('swim'); }
    else if (st === 'hurt') { gap = 44; h = 2.4 * Math.sin(clamp(t / 1.2) * Math.PI); ph = .75 + Math.sin(t * 9) * .5; this.big = 1 + Math.sin(t * 24) * .06 * clamp(1.4 - t); if (t > 2.0) this.set(this.hp > 0 ? 'swim' : 'calm'); }
    else if (st === 'calm') { gap = 13; ph = .9 + Math.sin(g.time * 1.2) * .2; h = .8 + Math.sin(g.time * 2.4) * .4; }
    this.wk = damp(this.wk, 0, 5, dt); this.x += V * dt; this.x = damp(this.x, S.x + gap, st === 'hurt' ? 2.6 : 1.8, dt); this.ph = damp(this.ph, ph, 2.6, dt); this.h = damp(this.h, h, 2.6, dt); this.place(dt);
  }
  place(dt) { const S = this.S; S.put(this.x, clamp(this.ph, 0, S.W.top(this.x) - .15), this.h, _p); this.wx = _p.x; this.wy = _p.y; this.wz = _p.z; this.T.unshift([_p.x, _p.y, _p.z, dt]); if (this.T.length > 260) this.T.pop(); }
  // a run of boost pads, so there is always a way to reach her
  pads() { const S = this.S; for (let i = 0; i < 3; i++) S.act.push({ k: 'pad', x: S.x + 46 + i * 34, ph: (i % 2 ? .3 : .85), d: i, t: 0 }); if (S.g.player.hp < 4) S.act.push({ k: 'power', p: 'heart', x: S.x + 60, ph: .6, d: 3, t: 0 }); }
  rammed() { const S = this.S, g = S.g; this.hp--; this.set('hurt'); S.boost = Math.min(S.boost, .25); S.v *= .8; g.player.inv = Math.max(g.player.inv, 1.6); g.audio.boom(1); g.audio.bonk(1); g.audio.groan(1.8); g.rig.bump(1.1); g.hitstop(.09); g.fx.burst(this.wx, this.wy, this.wz, 40, { shape: 'star', color: ['#ffe95a', '#7fe3ff', '#fff'], size: .4, speed: 11, lift: 5, g: 8, life: 1, glow: 1, push: [S.v, 0, 0] }); g.fx.ringPulse(this.wx, this.wy, this.wz, '#ffe95a', 4, .6); g.ui.boss(Math.max(0, this.hp / this.max)); g.ui.pop(this.hp ? 'Rammed!' : 'She gives up!'); g.stat('rams'); S.score(100); if (!this.hp) { S.act = S.act.filter(o => o.k !== 'orb'); g.ui.boss(null); } }
  draw(dt) {
    const S = this.S, g = S.g, W = S.W, B = this.body, t = g.time, T = this.T; B.begin(); this.flash = damp(this.flash, 0, 6, dt); if (!T.length) return; let i0 = 0, acc = 0; const at = lag => { while (i0 < T.length - 1 && acc < lag) { acc += T[i0][3]; i0++; } return T[Math.min(i0, T.length - 1)]; };
    let px = this.wx, py = this.wy, pz = this.wz, first = true; for (let i = 0; i < N; i++) {
      const q = at((i + 1) * .040), u = i / N, r = (i < 3 ? lerp(.92, 1.10, i / 3) : lerp(1.10, .16, Math.pow((i - 3) / (N - 3), 1.35))) * this.big; let x = q[0], y = q[1] + Math.sin(t * 5 - i * .55) * .18 * u, z = q[2]; if (this.wk > .01 && this.gapA) { const [a, b] = this.gapA, f = clamp((i + 1) / N), A = lerp(b, a, f) * D; S.put(this.X0 + Math.sin(i * .9 + t * 2) * .5, clamp(A, -1, W.top(this.X0) - .1), .55 + Math.sin(i * 1.3 + t * 3) * .25, _v); const k = smooth(0, 1, this.wk); x = lerp(x, _v.x, k); y = lerp(y, _v.y, k); z = lerp(z, _v.z, k); }
      _v.set(px - x, py - y, pz - z); if (_v.lengthSq() < 1e-4) _v.set(1, 0, 0); _v.normalize(); _q.setFromRotationMatrix(_m.lookAt(_v, _w.set(0, 0, 0), _y.set(0, 1, 0))); B.set(x, y, z, _q, r); if (first) { first = false; this.hq = (this.hq ||= new THREE.Quaternion()).copy(_q); } px = x; py = y; pz = z;
      if (Math.random() < dt * 2.2 && this.st !== 'tired') { const e = 1.6; g.glow.put(x, y, z, x + (Math.random() - .5) * e * 2, y + Math.random() * e, z + (Math.random() - .5) * e * 2, .035, '#fff6a0'); }
    } let hx = this.wx, hy = this.wy, hz = this.wz; if (this.wk > .01 && this.gapA) { S.put(this.X0 - .6, clamp(this.gapA[1] * D, 0, W.top(this.X0) - .1), 1.4, _v); hx = lerp(hx, _v.x, this.wk); hy = lerp(hy, _v.y, this.wk); hz = lerp(hz, _v.z, this.wk); }
    // she looks back at you when she has something to throw
    const back = ['lanes', 'orbs', 'tired', 'intro', 'wall', 'calm'].includes(this.st) ? 1 : 0; this.bk = damp(this.bk || 0, back, 5, dt); _p.copy(S.mid).sub(_x.set(hx, hy, hz)).normalize(); _m.lookAt(_p, _w.set(0, 0, 0), _y.set(0, 1, 0)); const q2 = (this.q2 ||= new THREE.Quaternion()).setFromRotationMatrix(_m); _q.copy(this.hq).slerp(q2, this.bk); this.head.position.set(hx, hy + (this.st === 'tired' ? Math.sin(t * 3) * .12 : 0), hz); this.head.quaternion.copy(_q); this.head.scale.setScalar(1.12 * this.big); B.end();
    if (this.st === 'tired') { const a = t * 4; for (let i = 0; i < 4; i++) g.fx.add(hx + Math.cos(a + i * TAU / 4) * 1.7, hy + 2.0, hz + Math.sin(a + i * TAU / 4) * 1.7, { shape: 'star', color: '#ffe39a', size: .30, life: .12, glow: 1 }); }
    // lightning
    if (this.st === 'lanes') for (const a of this.lanes) { const hot = this.hot, n = 20; let q = null; for (let i = 0; i <= n; i++) { const x = lerp(S.x - 1.5, hx, i / n); S.put(x, clamp(a * D, -.2, W.top(x) - .12), .5, _v); const j = hot ? .55 : .06 + this.warm * .10; const P = [_v.x, _v.y + (Math.random() - .5) * j, _v.z + (Math.random() - .5) * j]; if (q && (hot || Math.random() < .35 + this.warm * .5)) g.glow.put(...q, ...P, hot ? .10 : .022 + this.warm * .02, hot ? (Math.random() < .5 ? '#ffffff' : '#ffe95a') : '#ffd84a'); q = P; } }
    if (this.st === 'orbs' || this.st === 'lanes') for (let i = 0; i < 3; i++) g.glow.put(hx, hy, hz, hx + (Math.random() - .5) * 4, hy + (Math.random() - .3) * 3, hz + (Math.random() - .5) * 4, .04, '#fff6a0');
  }
}

// Somebody else on the wave
export class Surfer {
  constructor(S, o = {}) { const g = S.g; this.S = S; this.o = o; this.x = 9; this.ph = .9; this.v = S.C.V; this.h = 0; this.hv = 0; this.w = 0; this.av = new Avatar(g.scene, o.look || {}, { who: o.who || 'juno' }); this.b = S.mesh(boardShape(o.board ?? 2)); this.q = new THREE.Quaternion(); this.e = new Float32Array(4); this.t = 0; }
  dispose() { this.av.dispose(); }
  draw(dt) {
    if (!dt) return; const S = this.S, g = S.g, H = g.levels.hard; this.t += dt; const go = S.on, o = this.o; const V = S.pace(), lead = this.x - S.x; let want = V + (o.fast ?? 1.0) * H.rival + clamp(-lead * .07, -1.5, 2.6) + (this.push > 0 ? 7 : 0); this.push = (this.push || 0) - dt; if (!go) want = V; this.v = damp(this.v, want, 1.4, dt); this.x += this.v * dt;
    let to = .62 + Math.sin(this.t * .9 + 1) * .45, near = 1e9; for (const q of S.act) { const d = q.x - this.x; if (d > 0 && d < 24 && /rock|buoy|bow|crate|boom|barrel/.test(q.k)) { if (d < near) { near = d; const m = q.k === 'boom' ? (q.a + q.b) / 2 : q.ph; if (q.k === 'boom') { if (d < 7 && this.h <= 0) this.hv = 9; } else if (Math.abs(this.ph - m) < .42) to = this.ph + (this.ph > m || m < .25 ? .5 : -.5); } } if (q.k === 'pad' && !q.r2 && d > 0 && d < 30 && near > 24) to = q.ph; if (q.k === 'pad' && !q.r2 && Math.abs(d) < 1.6 && Math.abs(q.ph - this.ph) < .3) { q.r2 = 1; this.push = 1.0; } }
    this.w = damp(this.w, clamp((to - this.ph) * 9, -8, 8), 5, dt); this.ph = clamp(this.ph + this.w * dt / S.W.R(this.x), .02, S.W.top(this.x) - .2); if (this.hv || this.h > 0) { this.h += this.hv * dt; this.hv -= 24 * dt; if (this.h <= 0) { this.h = 0; this.hv = 0; } }
    // two boards cannot share one place
    if (Math.abs(this.x - S.x) < 1.9 && Math.abs(this.ph - S.ph) * S.W.R0 < 1.3 && !S.air && S.h < .5) { const k = Math.sign(this.ph - S.ph || 1); this.ph += k * dt * 1.6; S.ph -= k * dt * .9; }
    S.put(this.x, this.ph, this.h + .07, _p, _q); const an = clamp(Math.atan2(this.w, 9), -.7, .7); _q.multiply(this.q.setFromAxisAngle(_x.set(1, 0, 0), -an)); this.b.position.copy(_p); this.b.quaternion.copy(_q); this.e[0] = _q.x; this.e[1] = _q.y; this.e[2] = _q.z; this.e[3] = _q.w; const see = Math.abs(lead) < 90; this.av.show(see); this.b.visible = see; if (see) this.av.update(Math.min(dt, .05), _p.x, _p.y, _p.z, -80 * D, { state: 'board', speed: this.v, turn: clamp(this.w / 9, -1, 1), q: this.e, low: .2, face: -1, deck: .045, air: this.h > .2 }); if (Math.random() < dt * 24 && see) g.fx.add(_p.x - .8, _p.y, _p.z, { shape: 'dot', size: .12, life: .4, color: '#fff', a: .7, g: 8, v: [this.v * .55, 2, 1] }); this.wx = _p.x; this.wy = _p.y; this.wz = _p.z;
  }
}
