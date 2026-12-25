// World 1: surfing. The moon has thrown the sea back as one wave that never stops, and you ride along it.
import * as THREE from 'three';
import { Stage, nowhere } from './stage.js';
import { U, look } from './gfx.js';
import { Wave, waveMesh, Trail } from './wave.js';
import { shape, boardShape } from './surfkit.js';
import { POWERS, powerShapes, bubbleMat } from './powers.js';
import { KINDS } from './tokens.js';
import { model } from './kit.js';
import { Eel, Surfer } from './eel.js';
import { TAU, clamp, damp, lerp, smooth, rng, pick, wrapAngle } from './core.js';

const PI = Math.PI, D = PI / 180, V3 = () => new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), _a = V3(), _b = V3(), _c = V3(), _n = V3(), _p = V3(), _l = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
// The time of day on the wave. The sun stands behind it, so the light comes through the water.
const LIGHT = { sunAt: [2.45, .42], moonAt: [1.36, .15], moonR: .185, lightAt: [.45, .62, -.55], fillAt: [-.4, .5, .8], pull: 1 };
export const LOOKS = {
  day: () => look(0, { ...LIGHT, sunAt: [2.3, .75], sunI: 3.5, shal: '#2fe0cf', deep: '#035a86', fill: '#ffe2c0', fillI: .8, dusk: .10, moonR: .15 }),
  gold: () => look(1, { ...LIGHT, zen: '#2c78b8', mid: '#7fc0e0', hor: '#ffdca6', sunI: 3.4, shal: '#38d3c0', deep: '#07527a', fog: .0019, dusk: .34, fill: '#ffd2a0', fillI: .8 }),
  rose: () => look(1, { ...LIGHT, sunAt: [1.95, .16], moonAt: [1.12, .30], zen: '#38538f', mid: '#c98fa8', hor: '#ffc08a', sun: '#ffb27a', shal: '#4fc9b8', deep: '#1a3f6e', cloudL: '#ffd0b0', cloudD: '#8d6a8e', dusk: .5, fill: '#ffb4a0', fillI: 1 }),
  night: () => look(2, { ...LIGHT, moonAt: [1.35, .34], moonR: .24, zen: '#071c3d', mid: '#1d4a78', hor: '#4f86a8', sun: '#bcd8ff', sunI: 2.0, shal: '#0f8fae', deep: '#04203f', fog: .0017, exp: 1.18, cloudL: '#8fb0d0', cloudD: '#22405f', dusk: 1, lightAt: [.7, .55, -.25], fill: '#5f8fd0', fillI: .8 }),
  storm: () => look(1, { ...LIGHT, sunAt: [2.0, .25], zen: '#26343f', mid: '#50666f', hor: '#8b9c96', gnd: '#3a4a50', sun: '#cfe0d8', sunI: 1.7, amb: '#9fb8c0', ambG: '#56686a', ambI: 1.55, shal: '#3aa88e', deep: '#0c3a44', fog: .0042, cloudL: '#8a9a9c', cloudD: '#37474f', exp: 1.06, dusk: .55, day: .25, moonR: .20, fill: '#9fd0c8', fillI: .6 }),
};

// ---- laying things out along the wave ----
// d: metres from the start; a: how high up the wall, in degrees (0 at the foot, 90 where it stands upright)
export class Course {
  constructor(seed = 1) { this.L = []; this.r = rng(seed); }
  put(k, d, a = 0, o = {}) { this.L.push({ k, d, ph: a * D, h: 0, ...o }); return this; }
  // a line of shards from one height to another; `hop` makes it an arch you have to jump
  line(d, n, a, b = a, o = {}) { const gap = o.gap || 3.4; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; this.put('shard', d + i * gap, lerp(a, b, o.ease ? smooth(0, 1, u) : u) + (o.wave || 0) * Math.sin(u * PI * (o.turns || 2)), { h: .75 + (o.hop || 0) * Math.sin(u * PI) }); } return this; }
  gates(L, gap = 34, d = 60) { L.forEach((a, i) => this.put('gate', d + i * gap, a, { i })); return this; }
  rocks(d, L) { for (const a of L) this.put('rock', d + (this.r() - .5) * 5, a, { s: .85 + this.r() * .5, v: (this.r() * 3) | 0, yaw: this.r() * TAU }); return this; }
  // floats on a rope from one height to another
  boom(d, a, b) { return this.put('boom', d, (a + b) / 2, { a: a * D, b: b * D }); }
  sky(d, n = 1, up = 2.2) { for (let i = 0; i < n; i++) this.put('sky', d + i * 4.5, 90, { up: up + Math.sin((i + .5) / n * PI) * 1.2 }); return this; }
  done() { return this.L.sort((a, b) => a.d - b.d); }
}

const NAMES = [['Spin', 0, 1, 0], ['Backflip', -1, 0, 0], ['Front flip', 1, 0, 0], ['Barrel roll', 0, 0, 1]];
export class Surf extends Stage {
  constructor(g, L) {
    super(g); const C = this.C = { R: 7, T: 14, V: 15, look: 'gold', ...(L.surf || {}) }; this.ground = nowhere(-400); this.W = new Wave({ R: C.R, T: C.T, glow: C.glow, pipe: C.pipe }); this.cc = Course; this.look = LOOKS[C.look](); this.span = 30; this.bare = 1;
    this.x = 0; this.ph = 35 * D; this.w = 0; this.v = C.V; this.h = 0; this.hv = 0; this.air = false; this.vy = this.vz = 0; this.fuel = C.fuel || 0; this.boost = 0; this.stun = 0; this.tr = null; this.got = this.gates = this.tricks = this.airs = this.smashed = 0; this.tube = this.tubeT = this.bestTube = 0; this.tubes = 0; this.sc = 0; this.lean = 0; this.W.xc = -24; const cc = new Course(C.seed || 7); C.course?.(cc, C, this); this.course = cc.done(); this.next = 0; this.act = []; this.pop0 = 0; this.combo = 0; this.away = 0;
    this.q = new THREE.Quaternion(); this.up3 = V3(); this.fw = V3(); this.cp = V3(); this.cl = V3(); this.camOn = false; this.mid = V3();
    const p = g.player; this.ride = { kind: 'surf', pose: 'board', stay: 1, camD: 6, camH: 1.4, pos: p.pos, vel: p.vel, speed: 0, turn: 0, yaw: 0, extra: { q: new Float32Array(4), low: .2, face: -1, deck: .045 }, drive: (...a) => this.drive(...a), hurt: n => this.hit(n), update() { } };
  }
  get names() { return { hit: this.C.noBoost ? null : 'Boost', hook: null }; }
  ready() {
    const g = this.g, C = this.C, p = g.player; for (const m of waveMesh(this.W, g.q.water > .85 ? 1 : g.q.water > .75 ? .85 : .7)) this.root.add(m); this.trail = new Trail(this.root, this.W);
    this.board = this.mesh(boardShape(g.save.board || 0)); this.shade = this.mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#021a2a', transparent: true, opacity: .4, depthWrite: false }), { shadow: false, order: 9 }); this.shade.material.userData.own = 1;
    const P = this.P = {}, add = (k, geo, n, o) => (P[k] = this.pool(geo, n, o)); add('shard', shard(), 90, { shadow: false }); add('gate', ringGeo(), 14, { tint: 1, shadow: false }); for (const k of ['rock0', 'rock1', 'rock2', 'buoy', 'barrel', 'float', 'crate', 'chest', 'bow', 'mast', 'ribs', 'shark', 'jelly', 'finish']) add(k, shape(k), k === 'float' ? 60 : k === 'jelly' ? 24 : 12, { shadow: k !== 'jelly' }); add('stack', shape('stack'), 12); add('arch', shape('arch'), 4); for (const k in POWERS) add('p' + k, powerShapes()[k], 4, { shadow: false }); add('bubble', powerShapes().bubble, 10, { mat: bubbleMat(), shadow: false, order: 19, tint: 1 }); add('lamp', lampGeo(), 24, { shadow: false }); add('pad', padGeo(), 14, { shadow: false, mat: padMat(), order: 8 }); add('shell', shellGeo(), 2, { shadow: false }); add('spark', sparkGeo(), 14, { shadow: false }); add('foam', new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), 40, { mat: foamMat(), shadow: false, order: 8 });
    this.far = Array.from({ length: 11 }, (_, i) => { const r = rng(i * 7 + 3); return { x: i * 128 + r() * 60, z: 95 + r() * 330, s: 9 + r() * 24, y: r() * TAU, a: i % 5 === 3 }; });
    if (C.boss) this.boss = new Eel(this); if (C.rival) this.rival = new Surfer(this, C.rival);
    p.pos.set(0, 1, 0); p.vel.set(0, 0, 0); p.mount = this.ride; p.state = 'run'; p.onGround = true; this.seat(0); this.pose(0); g.rig.over = (dt, c) => this.cam(dt, c); g.audio.music(C.song || 'surf'); g.powers.clear(); this.camOn = false;
    if (C.hull) this.set = C.hull;
  }
  end() { const p = this.g.player; if (p.mount === this.ride) p.mount = null; this.g.audio.music(null); this.g.powers.clear(); this.boss?.dispose?.(); this.rival?.dispose?.(); this.g.post.fade = 0; }
  level() { return -1e4; }
  get on() { const R = this.g.levels.run; return !R || R.state === 'go'; }
  get s() { return this.x - this.W.xc; }
  get dist() { return Math.max(0, Math.floor(this.x)); }
  // how fast the break runs after you: a little quicker the further you get
  pace() { const C = this.C, H = this.g.levels.hard; return (C.V + (C.surge ? Math.sin(this.t * .55) * 1.6 : 0)) * (1 + (C.ramp || 0) * clamp(this.x / 1000, 0, C.cap || 1)) * (H.surf || 1); }

  // ---- the board ----
  drive(dt, mx, my, live, jump) {
    const g = this.g, W = this.W, p = g.player, I = g.input, go = this.on; W.t = U.uTime.value; if (!live) { mx = my = 0; jump = false; } if (this.stage0) { mx = my = 0; }
    if (W.pipe) W.xc = this.x - 23; else if (this.C.free) W.xc = Math.max(W.xc, this.x - 62); const V = this.pace(), giant = g.powers.has('giant'), fast = g.powers.has('speed'); if (!this.hold) W.xc += V * dt; this.stun = Math.max(0, this.stun - dt); this.away = Math.max(0, this.away - dt);
    if (live && go && I.took('hit') && this.fuel >= .25 && this.boost <= 0 && !this.C.noBoost) { this.boost = .6 + this.fuel * 2.6; g.audio.fling(); g.audio.boom(.35); g.rig.kick = 10; g.stat('boosts'); g.fx.ringPulse(p.pos.x, p.pos.y + .8, p.pos.z, '#ffe39a', 2.4, .5); } if (this.boost > 0) { this.boost -= dt; this.fuel = Math.max(0, this.fuel - dt / 2.8); }
    // where along the wave: forward to race ahead of the break, back to let it catch up and close over you
    let want = V + (my > .12 ? my * 6.5 : my < -.12 ? my * 8 : clamp((23 - this.s) * .3, -4.5, 4.5)); if (this.boost > 0) want = V + 12; if (fast) want += 8; if (this.s > 46 && !this.C.free) want = Math.min(want, V - (this.s - 46) * .6); want -= this.w * .20; if (this.ph < -.15 && !this.air) want -= 3; if (this.rival) want += clamp((this.rival.x - this.x) * .02, -.6, 1.2);
    this.v = damp(this.v, Math.max(want, V * .35), this.stun > 0 ? .7 : this.boost > 0 ? 5 : 2.3, dt); this.x += (go || this.x < 5 ? this.v : Math.max(this.v, V + 1)) * dt;
    const R = W.R(this.x), top = W.top(this.x);
    if (!this.air) {
      const climb = -mx; let to = climb * (9.6 + this.v * .10); if (W.pipe) to = climb * 15; else if (Math.abs(mx) < .14) to = clamp((36 * D - this.ph) * R * .8, -4.5, 4.5); this.w = damp(this.w, to, this.stun > 0 ? 3 : 7.5, dt); this.ph += this.w * dt / R; if (this.ph > 62 * D) this.hi = 1; if (this.ph < 17 * D && this.t > 1) this.lo = 1; if (this.ph < -1.1 && !W.pipe) { this.ph = -1.1; this.w = Math.max(0, this.w); }
      const lip = Math.min(top - .10, 1.98); if (this.ph > lip) { if (this.w > 4.4 && top < 2.0 && this.h <= .3 && !this.C.noAir) this.launch(top, R); else { this.ph = Math.max(this.ph - 3 * dt, lip); this.w = Math.min(this.w, 0); } }
      if (jump && this.h <= 0) { this.hv = 8.8; this.h = .01; g.audio.jump(); this.puff(6, 2.5); this.hopT = 0; g.stat('hops'); } else if (jump && this.h > .15) this.trick(mx, my);
      if (this.h > 0) { this.hopT = (this.hopT || 0) + dt; this.h += this.hv * dt; this.hv -= (I.held('jump') && this.hv > 0 ? 20 : 25) * dt; if (this.h <= 0) this.touch(-this.hv); }
    } else {
      this.airT += dt; this.vy -= 17.5 * dt; const P = p.pos; this.az += this.vz * dt; this.ay += this.vy * dt; if (jump && this.airT > .08) this.trick(mx, my); const ph = W.under(this.x, this.ay, this.az), out = this.az > 0 && ph < 0 ? this.ay <= 0 : ph < top - .02 && Math.hypot(this.az, R - this.ay) >= R - .02; if (out && this.vy < 0 || this.ay < -.1) { this.air = false; this.ph = clamp(ph, -1.1, top - .12); this.h = 0; this.w = -4; this.touch(9); g.stat('airs'); this.airs++; }
    }
    if (this.tr) { this.tr.t += dt; if (this.tr.t >= this.tr.T) this.landed(); }
    // the break
    if (go && !this.washed && !W.pipe) { if (this.s < 1.1) this.wash(); const inside = !this.air && this.s > 0 && top > 172 * D && this.ph > -.35; if (inside) { if (!this.tubeT) { g.audio.whale(.5); this.tubes++; } this.tubeT += dt; this.tube += dt; this.bestTube = Math.max(this.bestTube, this.tubeT); this.fuel = Math.min(1, this.fuel + dt * .13); if (this.tubeT > 1 && Math.floor(this.tubeT) > Math.floor(this.tubeT - dt)) { g.stat('tube'); this.score(10); } } else if (this.tubeT) { if (this.tubeT > 1.4) g.ui.pop('Tube ride', `${this.tubeT.toFixed(1)} seconds`); this.tubeT = 0; } }
    if (this.washed) this.washing(dt); this.seat(dt); if (!this.washed) this.meet(dt); this.ride.speed = this.v;
  }
  launch(top, R) { const g = this.g, W = this.W; W.at(this.x, this.ph, _a); this.air = true; this.airT = 0; this.ay = _a.y; this.az = _a.z; this.vy = clamp(this.w * .92 + (this.v - this.C.V) * .18, 5, 12.5) + (this.boost > 0 ? 1.5 : 0) + 1.2; this.vz = .95 + R * .03; this.h = 0; g.audio.fling(); g.audio.cape(1); this.puff(16, 5); g.rig.kick = 5; if (this.tr) this.landed(); }
  // land on the water again, tidily or not
  touch(v) { const g = this.g; this.h = 0; this.hv = 0; if (this.tr) { const u = this.tr.t / this.tr.T; if (u < .72) { this.tr = null; this.stun = .45; this.v *= .8; this.combo = 0; g.ui.pop('Wobble!'); g.audio.bonk(0); } else this.landed(); } if (this.combo > 1) { this.score(this.combo * 40); g.ui.pop(`${['', '', 'Double', 'Triple', 'Quadruple'][Math.min(this.combo, 4)]} trick`, `+${this.combo * 40}`); } this.combo = 0; this.puff(clamp(v * 1.4 | 0, 4, 18), 3.5); g.player.av.sq.x = clamp(1 - v * .03, .66, .95); if (v > 3) g.audio.splash(clamp(v / 14, .2, .8)); }
  trick(mx, my) { if (this.tr) { this.tr.more = Math.min(1, (this.tr.more || 0) + 1); return; } const i = my > .5 ? 2 : my < -.5 ? 1 : mx > .5 ? 3 : 0; this.tr = { t: 0, T: this.air ? .56 : .44, i, s: mx < -.2 ? -1 : 1 }; this.g.audio.swing(1); }
  landed() { const T = this.tr, g = this.g; this.tr = null; this.tricks++; this.combo++; this.fuel = Math.min(1, this.fuel + (this.air ? .24 : .15)); this.score(this.air ? 50 : 25); g.stat('tricks'); if (this.air) g.stat('skytricks'); g.ui.pop(NAMES[T.i][0], `+${this.air ? 50 : 25}`); g.audio.gate(this.combo + 1); if (T.more && (this.air && this.vy > -9)) this.trick(0, 0); }
  score(n) { this.sc += n; }
  puff(n, k) { const g = this.g, P = this.mid, N = this.up3; g.fx.burst(P.x - 1, P.y, P.z, n, { shape: Math.random() < .5 ? 'dot' : 'puff', color: ['#fff', '#dffcff'], size: .16, speed: k, lift: k * .5, g: 11, life: .6, a: .8, push: [this.v * .72, N.y * 1.5, N.z * 2] }); }

  // ---- hurt ----
  hit(n = 1, keep) { const g = this.g, p = g.player; if (!this.on || p.inv > 0 || this.boost > 0 || g.powers.has('giant') || g.mode !== 'play') return false; if (g.powers.block()) return false; p.inv = 1.7; p.calm = 0; p.hp = Math.max(0, p.hp - n); this.v *= .5; this.stun = .6; this.tr = null; p.av.play('hurt', .45); g.rig.bump(.9); g.post.hurt = .8; g.audio.hurt(); g.input.vibrate?.(80); g.fx.burst(p.pos.x, p.pos.y + .8, p.pos.z, 14, { shape: 'star', color: '#ff9a8a', size: .22, speed: 5, life: .5, glow: 1, push: [this.v, 0, 0] }); g.ui.hearts(); g.levels.hit(n); if (!keep) { this.w = -3; } if (p.hp <= 0) { this.over0 = 1; g.faint(); } return true; }
  // the break has caught you
  // Back on the board after an advert: the same rescue as after a wash, with room ahead of the wave
  revive() { this.over0 = 0; this.washed = .02; }
  wash() { const g = this.g, p = g.player; this.washed = 1.0; this.air = false; this.h = 0; this.tr = null; this.boost = 0; this.tubeT = 0; this.washes = (this.washes || 0) + 1; g.audio.crash(); g.rig.bump(1.3); g.input.vibrate?.(150); g.stat('wipeouts'); if (!g.powers.block()) { p.hp = Math.max(0, p.hp - 1); g.levels.hit(1); g.post.hurt = .7; } g.ui.hearts(); if (p.hp <= 0) g.faint(); else g.ui.pop('The wave got you'); }
  washing(dt) { const g = this.g, k = this.washed -= dt; this.x = this.W.xc + 1.5; this.v = this.pace(); this.ph = damp(this.ph, .5, 2, dt); this.w = 0; g.post.fade = Math.max(g.post.fade, smooth(1, .55, k)); g.post.white = 1; for (let i = 0; i < 2; i++) g.fx.add(this.mid.x + (Math.random() - .5) * 5, this.mid.y + Math.random() * 3, this.mid.z + (Math.random() - .5) * 5, { size: 1.1, grow: 2, life: .7, color: '#fff', a: .7, v: [this.v, 2, 0] }); if (k <= 0) { if (g.player.hp <= 0) { this.washed = 1e9; return; } this.washed = 0; this.x = this.W.xc + 27; this.ph = 32 * D; g.player.inv = 2.2; this.camOn = false; this.trail.clear(); this.act.forEach(o => { o.px = o.x; if (o.x < this.x + 14 && BAD.has(o.k)) o.gone = 1; }); } }

  // ---- where everything is ----
  // Seat something on the wave at (x, ph), `h` above the water; Y points out of the water, Z along the wave
  put(x, ph, h, pos, quat, yaw = 0, tilt = 0) { const W = this.W; W.at(x, ph, pos); W.frame(x, ph, _b, _n); pos.x += _n.x * h; pos.y += _n.y * h; pos.z += _n.z * h; if (quat) { _c.crossVectors(_n, X); _m.makeBasis(_c, _n, X); quat.setFromRotationMatrix(_m); if (yaw) quat.multiply(_q2.setFromAxisAngle(_y, yaw)); if (tilt) quat.multiply(_q2.setFromAxisAngle(_x, tilt)); } return pos; }
  seat(dt) {
    const g = this.g, p = g.player, P = p.pos, W = this.W; if (this.air) { P.set(this.x, this.ay, this.az); W.frame(this.x, clamp(W.under(this.x, this.ay, this.az), 0, 1.7), _b, _n); } else { this.put(this.x, this.ph, this.h, P); }
    const N = this.up3, F = this.fw, first = !dt, k = first ? 1 : 1 - Math.exp(-(this.air ? 4 : 13) * dt); const air = this.air ? smooth(0, .5, this.airT) : 0; _p.set(_n.x, _n.y + air * 1.2, _n.z).normalize(); N.lerp(_p, k).normalize(); const an = this.air ? clamp(this.vy * .035, -.4, .5) : clamp(Math.atan2(this.w, Math.max(this.v, 6)) * 1.25, -.9, .9); _p.copy(X).multiplyScalar(Math.cos(an)).addScaledVector(this.air ? _y : _b, Math.sin(an)); F.lerp(_p, first ? 1 : 1 - Math.exp(-9 * dt)); F.addScaledVector(N, -F.dot(N)).normalize();
    _c.crossVectors(N, F).normalize(); _m.makeBasis(_c, N, F); this.q.setFromRotationMatrix(_m); const T = this.tr; if (T) { const u = smooth(0, 1, T.t / T.T), a = u * TAU * T.s, [, ax, ay, az] = NAMES[T.i]; this.q.multiply(_q.setFromAxisAngle(_p.set(ax, ay, az), a)); }
    const t = this.g.time, bob = this.h > 0 || this.air ? 0 : Math.sin(t * 3.1) * .03; P.addScaledVector(N, .07 + bob); this.ride.vel.set(this.v, this.air ? this.vy : _b.y * this.w, this.air ? this.vz : _b.z * this.w); this.lean = damp(this.lean, clamp(this.w / 11, -1, 1), 7, dt); this.ride.turn = this.lean;
    const E = this.ride.extra; E.q[0] = this.q.x; E.q[1] = this.q.y; E.q[2] = this.q.z; E.q[3] = this.q.w; E.low = this.washed ? .2 : T ? .34 : this.air ? .26 : this.boost > 0 ? .33 : .17 + Math.abs(this.lean) * .12 + (this.tubeT > 0 ? .14 : 0) + (this.stun > 0 ? .1 : 0); E.air = this.air || this.h > .2; E.grab = T ? 1 : this.tubeT > .3 ? 0 : 0; E.wide = .36; p.yaw = -80 * D; this.mid.copy(P).addScaledVector(N, .85 * g.powers.k);
  }
  middle() { return this.mid; }
  pose() { const g = this.g, P = g.player.pos, B = this.board; B.position.copy(P); B.quaternion.copy(this.q); B.scale.setScalar(g.powers.k); B.visible = !this.washed && g.player.av.shown; if (this.air) { const ph = clamp(this.W.under(this.x, this.ay, this.az), -1, this.W.top(this.x) - .1); this.put(this.x, ph, .06, this.shade.position, _q); } else this.put(this.x, this.ph, .06, this.shade.position, _q); this.shade.quaternion.copy(_q).multiply(_q2.setFromAxisAngle(_x, -PI / 2)); const far = this.shade.position.distanceTo(P), k = clamp(1 - far / 7) * (this.washed ? 0 : 1); this.shade.scale.set(.42 + far * .05, .95 + far * .05, 1); this.shade.material.opacity = .42 * k; }

  // ---- things on the wave ----
  meet(dt) {
    const g = this.g, x = this.x, px = this.px ?? x, C = this.course; this.px = x; while (this.next < C.length && C[this.next].d < x + 215) { const o = C[this.next++]; if (o.d < x - 4) continue; this.act.push({ ...o, x: o.d, t: 0, y: 0 }); } if (this.C.more && !this.stopMore) this.C.more(this, dt);
    const W = this.W, R = W.R(x), P = this.mid, big = g.powers.k, mag = g.powers.has('magnet') ? 13 : this.boost > 0 ? 6 : 2.6;
    for (const o of this.act) {
      if (o.gone) continue; o.t += dt; const dx = o.x - x, f = STEP[o.k]; f?.(this, o, dt, dx);
      if (o.k === 'sky') { const s = this.lipAt(o.x); o.wy = s.y + o.up; o.wz = s.z + 1.1; if (Math.abs(dx) < 2.2 + big && Math.hypot(o.wy - P.y, o.wz - P.z) < 2.5 + big * .5) { o.gone = 1; this.skies = (this.skies || 0) + 1; g.stat('skies'); this.score(25); this.fuel = Math.min(1, this.fuel + .1); this.take(o, '#ffe39a', 16); } continue; }
      const arc = (W.pipe ? wrapAngle(this.ph - o.ph) : this.ph - o.ph) * R, h = this.air ? this.ay - this.W.at(o.x, o.ph, _a).y : this.h, near = Math.abs(dx) < (o.r || 1) + Math.abs(x - px) * .5;
      if (o.k === 'shard') { const d = Math.hypot(dx, arc, h - o.h + .6); if (d < mag && !this.washed && (!this.air || mag > 5)) { const k = Math.min(1, dt * (mag > 5 ? 9 : 6)); o.x += (x + this.v * dt - o.x) * k; o.ph += (this.ph - o.ph) * k; o.h += (h + .75 - o.h) * k; } if (Math.abs(dx) < 1.25 && Math.abs(arc) < 1.35 + big * .3 && Math.abs(h + .7 - o.h) < 1.5 + big * .3) { o.gone = 1; this.got += o.n || 1; g.stat('shards', o.n || 1); this.score(5); this.fuel = Math.min(1, this.fuel + .014 * (this.C.rich || 1)); this.take(o, '#c9f5ff', 5); this.streak = g.time - (this.lastS || 0) < .7 ? (this.streak || 0) + 1 : 0; this.lastS = g.time; g.audio.gate((this.streak % 8) + 1); } }
      else if (o.k === 'gate') { if (!o.done && Math.abs(dx) < .9 + Math.abs(x - px)) { o.done = 1; if (Math.hypot(arc, h + .8 - 1.7) < 2.55 + big * .3) { o.ok = 1; this.gates++; g.stat('gates'); this.score(20); this.fuel = Math.min(1, this.fuel + .06); this.take(o, '#ffe39a', 18, 1.7); g.audio.gate(this.gates % 6); g.rig.kick = 4; } else { this.missed = (this.missed || 0) + 1; g.audio.tone({ f: 260, f2: 200, v: .07, d: .16, type: 'triangle' }); } } }
      else if (o.k === 'pad') { if (near && Math.abs(arc) < 1.8 && h < .6 && !o.used) { o.used = 1; this.boost = Math.max(this.boost, 1.1); g.rig.kick = 9; g.audio.fling(); g.audio.gate(3); g.stat('pads'); } }
      else if (o.k === 'power') { if (Math.abs(dx) < 1.6 && Math.abs(arc) < 1.9 && Math.abs(h + .8 - 1.2) < 2) { o.gone = 1; g.powers.give(o.p); } }
      else if (o.k === 'chest') { if (Math.abs(dx) < 1.7 && Math.abs(arc) < 1.8 && h < 1.7) { o.gone = 1; this.got += 10; g.stat('shards', 10); g.stat('chests'); this.score(80); this.take(o, '#ffd96a', 26); g.audio.open(1); g.ui.pop('Treasure!', '+10 shards'); } }
      else if (o.k === 'shell') { if (Math.abs(dx) < 1.8 && Math.abs(arc) < 1.9 && Math.abs(h + .8 - o.h) < 1.9) { o.gone = 1; g.shell?.(this.name); this.take(o, '#ffe08a', 40); } }
      else if (BAD.has(o.k) && !this.washed) { const [rx, ra, rh] = o.box || BOX[o.k] || [1, 1, 1.3], s = o.s || 1; if (Math.abs(dx) < rx * s + .3 && this.bump(o, arc, R, ra * s + .3, h, rh * s)) { if (this.boost > 0 || big > 1.4) this.smash(o); else if (this.hit(1)) { o.hitme = 1; if (o.k !== 'rock' && o.k !== 'bow') o.gone = 1; } } }
      if (dx < -34) o.gone = 1;
    } this.act = this.act.filter(o => !o.gone); this.boss?.step(dt);
  }
  bump(o, arc, R, r, h, hh) { if (o.k === 'boom') { const a = this.ph; return a > o.a - .9 / R && a < o.b + .9 / R && h < .95; } if (this.boost > 0 && o.k !== 'bow') return Math.abs(arc) < r + .9 && h < hh + 1.5; if (o.k === 'shark' && o.up > .3) return Math.hypot(arc, 0) < r && Math.abs(h - o.up) < 1.3; return Math.abs(arc) < r && h < hh; }
  smash(o) { const g = this.g; if (o.k === 'bow') return; o.gone = 1; this.smashed++; g.stat('smashed'); g.stat(o.k + 's'); this.score(30); this.where(o, _p); g.fx.burst(_p.x, _p.y + .5, _p.z, 26, { shape: 'flake', color: o.k === 'rock' ? ['#5d7078', '#8fa39d', '#2c3b46'] : ['#c9a273', '#8f6846', '#fff1d6'], size: .22, speed: 8, lift: 5, g: 14, life: 1.1, spin: 7, push: [this.v * .9, 0, 0] }); g.audio.boom(.5); g.rig.bump(.35); g.ui.pop('Smash!', '+30'); }
  where(o, out) { return o.k === 'sky' ? out.set(o.x, o.wy ?? 9, o.wz ?? -6) : this.put(o.x, o.ph, o.h || 0, out); }
  take(o, c, n, h = 0) { this.where(o, _p); this.g.fx.burst(_p.x, _p.y + h, _p.z, n, { shape: 'star', color: c, size: .18, speed: 3, lift: 1.5, g: 3, life: .7, glow: 1, push: [this.v * .9, 0, 0] }); }
  lipAt(x) { const W = this.W, t = Math.min(W.top(x), 1.75); return W.at(x, t, _l); }
  // the next thing worth steering for, for the arrow on the screen
  aimAt(k) { let b = null; for (const o of this.act) if (o.k === k && !o.done && o.x > this.x + 1 && (!b || o.x < b.x)) b = o; if (!b) return null; const p = this.where(b, V3()); return { x: p.x, y: p.y + (k === 'gate' ? 1.7 : 1), z: p.z, near: 1 }; }

  // ---- the camera, looking down the line ----
  cam(dt, c) {
    if (this.W.pipe) return this.camPipe(dt, c);
    const W = this.W, P = this.mid, s = this.s, g = this.g, air = this.air ? 1 : 0, R = W.R(this.x); this.ca = damp(this.ca ?? 0, air, 3, dt); this.ct = damp(this.ct ?? 0, smooth(W.T * 1.0, W.T * .35, s), 3, dt); const fast = smooth(14, 32, this.v), tall = c.aspect > 2.4 ? .9 : 1, big = g.powers.k - 1, back = (4.7 + fast * 1.1 + this.ca * 1.6 + big * 2.6) * tall, o = _p.set(-back, lerp(lerp(1.55, .95, this.ct), 2.2, this.ca) + big, lerp(lerp(2.2, 1.15, this.ct), 3.7, this.ca) + big);
    if (this.C.eye) this.C.eye(this, o); if (!this.camOn) this.cp.copy(o); else { this.cp.x = damp(this.cp.x, o.x, 6, dt); this.cp.y = damp(this.cp.y, o.y, 5, dt); this.cp.z = damp(this.cp.z, o.z, 5, dt); } this.sy = this.camOn ? damp(this.sy, P.y, 9, dt) : P.y; this.sz = this.camOn ? damp(this.sz, P.z, 9, dt) : P.z;
    let x = P.x + this.cp.x, y = this.sy + this.cp.y, z = this.sz + this.cp.z; const RR = W.R(x), cy = RR * .92, lim = RR - 1.0, r = Math.hypot(z, y - cy), roof = W.top(x) > PI * .95 || x < W.xc; if (r > lim && (roof ? y > .5 && z < RR * .9 : z < 0 && y < RR * 1.02)) { z *= lim / r; y = cy + (y - cy) * lim / r; } y = Math.max(y, .75); c.position.set(x, y, z);
    _l.set(P.x + 7.5, lerp(this.sy + .55, this.sy * .85 + .5, .4), this.sz - .75 + (1 - this.ct) * -.2); if (!this.camOn) this.cl.copy(_l); this.cl.x = _l.x; this.cl.y = damp(this.cl.y, _l.y, 8, dt); this.cl.z = damp(this.cl.z, _l.z, 8, dt); this.camOn = true; const k = g.rig.shake * g.rig.shake * .5, tt = performance.now() * .03; _l.copy(this.cl); _l.y += Math.sin(tt * 1.9) * k; _l.z += Math.sin(tt * 1.3) * k; c.lookAt(_l); c.rotateZ(-.05 - this.lean * .035 + Math.sin(tt * 1.7) * k * .05); const rig = g.rig; rig.kick = damp(rig.kick, 0, 4, dt); rig.cur = 6; this.fv = damp(this.fv ?? 60, 60 + fast * 12 + (this.boost > 0 ? 8 : 0) + rig.kick, 5, dt); c.fov = this.fv; rig.yaw = PI / 2; rig.pitch = .2; g.post.speed = damp(g.post.speed, this.boost > 0 ? .75 : fast * .35, 4, dt);
  }

  // Inside the pipe the picture turns with you
  camPipe(dt, c) { const R = this.W.R0, P = this.mid, N = this.up3; if (!this.camOn) { this.cu = N.clone(); this.camOn = true; } this.cu.lerp(N, 1 - Math.exp(-5 * dt)).normalize(); const u = this.cu, d = R - 2.6; c.position.set(P.x - 6.4, R - u.y * d, -u.z * d); c.up.copy(u); _l.set(P.x + 14, R - u.y * (R - 1.6), -u.z * (R - 1.6)); c.lookAt(_l); c.up.set(0, 1, 0); g0(this, dt, c); }

  // ---- every frame ----
  update(dt) {
    super.update(dt); const g = this.g, W = this.W, u = W.u, P = this.P; this.pose(dt); g.powers.update(dt); if (!this.washed && g.post.white) { g.post.fade = damp(g.post.fade, 0, 4, dt); if (g.post.fade < .02) { g.post.fade = 0; g.post.white = 0; } }
    this.trail.update(dt, this.x - .7, this.ph, !this.air && this.h < .1 && !this.washed, .20 + Math.abs(this.w) * .035 + (this.boost > 0 ? .2 : 0)); for (const k in P) P[k].begin(); const t = g.time;
    for (const o of this.act) { const F = DRAW[o.k]; F && F(this, o, P, t); } this.scenery(); this.boss?.draw(dt, P); this.rival?.draw(dt, P); for (const k in P) P[k].end(); this.spray(dt); g.ui.meter(this.C.noBoost ? null : 'Boost', this.fuel, this.boost > 0 || this.fuel >= .25);
  }
  draw() { const W = this.W, u = W.u; u.uXc.value = W.xc; u.uX.value = this.x; u.uFlow.value = (U.uTime.value * 5.2) % 4000; u.uR0.value = W.R0; u.uTb.value = W.T; if (!this.g.levels.run || this.g.mode !== 'play') W.t = U.uTime.value; }
  scenery() { if (this.W.pipe) return; const P = this.P, x0 = this.x - 260, L = 11 * 128; for (const o of this.far) { const x = o.x + Math.ceil((x0 - o.x) / L) * L; (o.a ? P.arch : P.stack).put(x, o.a ? -2 : -o.s * .12, o.z, o.s * (o.a ? .8 : 1), o.y); } }
  spray(dt) {
    const g = this.g, W = this.W, fx = g.fx, r = Math.random, V = this.v; if (!dt) return; const n = dt * 60;
    // wind blowing the top of the wave back over it, in the light
    if (!W.pipe) for (let i = 0; i < n * .62; i++) { const x = W.xc + W.T * (.55 + r() * 3.6), t = W.top(x); W.at(x, t - .03, _a); fx.add(_a.x, _a.y, _a.z, { size: .35 + r() * .5, grow: 1.5, life: .5 + r() * .5, color: '#fff', a: .28, v: [V * .15 + 1, 2.4 + r() * 3.4, -3 - r() * 3], g: 5 }); }
    // where the lip lands
    if (!W.pipe) for (let i = 0; i < n * .5; i++) { const x = W.xc + (r() - .75) * 10, R = W.R(x); fx.add(x, r() * R * .5, R * (.9 + r() * .5), { size: 1 + r() * 1.2, grow: 3, life: .6 + r() * .6, color: '#fff', a: .5, v: [V * .5, 3 + r() * 6, 2 + r() * 4], g: 10 }); }
    if (!this.air && this.h < .1 && !this.washed && r() < n * (.35 + Math.abs(this.w) * .06)) { const N = this.up3, side = -Math.sign(this.w || 1); this.W.frame(this.x, this.ph, _b, _n); const P = g.player.pos; fx.add(P.x - .8, P.y + r() * .1, P.z, { shape: r() < .6 ? 'dot' : 'puff', size: .07 + r() * .16, grow: .5, life: .4 + r() * .3, color: '#f4feff', a: .85, g: 9, v: [V * .55 + r() * 2, _b.y * side * (2 + Math.abs(this.w) * .5) + N.y * 2.4, _b.z * side * (2 + Math.abs(this.w) * .5) + N.z * 2.4] }); }
    if (this.boost > 0 && r() < n * .8) { const P = this.mid; fx.add(P.x - 1 + r(), P.y + (r() - .5), P.z + (r() - .5), { shape: 'star', color: pick(['#ffe39a', '#fff', '#ff9f6a']), size: .26, life: .45, glow: 1, v: [V * .5, 0, 0] }); }
    if (this.C.wet && r() < n * .9) { const c = g.cam.position; fx.add(c.x + 6 + r() * 14, c.y + 5 + r() * 3, c.z + (r() - .5) * 16, { shape: 'streak', color: '#cfe8ea', size: .30, life: .35, a: .32, rot: .25, v: [V - 6, -26, 3] }); }
    if (this.C.wet) { this.zapT = (this.zapT ?? 3) - dt; if (this.zapT < 0) { this.zapT = 4 + r() * 7; this.zapA = 1; g.audio.boom(.3); } this.zapA = damp(this.zapA || 0, 0, 7, dt); U.uFlash.value = this.zapA * .35; }
  }
  backs() { return { ridewater: [this.air ? .02 : .15 + Math.min(.2, Math.abs(this.w) * .022), .86 + this.v * .011] }; }
  hear(a, set) { const s = this.s, V = this.v; set(a.surf.v.gain, .05, .2); set(a.wash.v.gain, .05 + Math.abs(this.w) * .012, .1); set(a.under.v.gain, this.tubeT > 0 ? .16 : 0, .2); set(a.wind.v.gain, .03 + (this.air ? .06 : 0), .2); set(a.rush.v.gain, clamp((V - 8) / 26) * .12 + (this.boost > 0 ? .06 : 0), .12); set(a.rush.F.frequency, 480 + V * 42, .15); set(a.roar.v.gain, .08 + .46 * Math.exp(-Math.max(s, 0) / 10), .2); set(a.roar.F.frequency, 210 + 620 * Math.exp(-Math.max(s, 0) / 12), .2); }
}
function g0(S, dt, c) { const g = S.g; S.fv = damp(S.fv ?? 70, 74, 4, dt); c.fov = S.fv; g.rig.cur = 6; g.rig.yaw = PI / 2; g.post.speed = damp(g.post.speed, .45, 3, dt); }
const _y = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);

// ---- what each thing does, and how it is drawn ----
const BAD = new Set(['rock', 'buoy', 'barrel', 'boom', 'crate', 'bow', 'mast', 'shark', 'jelly', 'orb']);
const BOX = { rock: [1.0, .95, 1.5], buoy: [.7, .7, 1.2], barrel: [.75, .8, 1.0], crate: [.8, .8, 1.1], bow: [4.2, 2.5, 4], mast: [.6, .55, 5], shark: [1.5, .9, 1.0], jelly: [.8, .85, 1.7], boom: [.5, 9, 1], orb: [.8, .8, 1.7] };
const STEP = {
  barrel(S, o, dt, dx) { if (o.roll && dx < (o.wake || 62)) { o.ph0 ??= S.W.top(o.x) - .2; o.rt = (o.rt || 0) + dt; o.ph = o.ph0 - (o.rt * o.rt * .55 + o.rt * .28); o.spin = o.rt * 7; if (o.ph < -.8) o.ph = -.8; } },
  // a shark holds level with you, winds up, then leaps across
  shark(S, o, dt, dx) {
    const g = S.g; o.up = o.up || 0; if (S.boost > 0 && dx > 0 && dx < 18 && !S.air && o.m !== 'gone') S.ph = damp(S.ph, o.ph, 2.6, dt); if (o.free) return; if (dx < 58 && !o.m) { o.m = 'hunt'; o.mt = 0; } if (!o.m) return; o.mt += dt;
    if (o.m === 'hunt') { o.x += S.pace() * dt * .55; o.ph = damp(o.ph, clamp(S.ph, .05, 1.35), 1.7, dt); if (dx < 21 || o.mt > 9) { o.m = 'wind'; o.mt = 0; g.audio.groan(1.7); } }
    else if (o.m === 'wind') { o.x += (S.pace() + 1) * dt; o.shake = Math.sin(o.mt * 50) * .12; if (o.mt > .62 / S.g.levels.hard.foe) { o.m = 'leap'; o.mt = 0; o.to = clamp(S.ph, 0, 1.4); o.from = o.ph; g.audio.splash(.8); S.where(o, _p); g.fx.splash(_p.x, _p.y, _p.z, 2); } }
    else if (o.m === 'leap') { o.shake = 0; const u = o.mt / .85; o.x += (S.v - 21) * dt; o.up = Math.sin(clamp(u) * PI) * 1.5; o.ph = lerp(o.from, o.to, smooth(0, .8, u)); if (u >= 1) { o.m = 'gone'; o.up = 0; S.where(o, _p); g.fx.splash(_p.x, _p.y, _p.z, 2); } }
    else { o.x += S.v * .2 * dt; o.sink = (o.sink || 0) + dt * 1.5; if (o.sink > 2) o.gone = 1; }
  },
  // a ball of sparks, thrown back at you
  orb(S, o, dt) { o.x += (S.v - o.v) * dt; o.ph = damp(o.ph, o.to, 1.9, dt); },
  jelly(S, o, dt) { o.ph0 ??= o.ph; if (o.sway) o.ph = o.ph0 + Math.sin(o.t * (o.sp || 1.3) + o.x) * o.sway * D; },
};
const DRAW = {
  shard(S, o, P, t) { S.put(o.x, o.ph, o.h, _p, _q, t * 2 + o.d); const s = Math.min(1, o.t * 3) * 1.15; P.shard.set(_p.x, _p.y, _p.z, _q, s * 1.45); },
  sky(S, o, P, t) { if (o.wy == null) { const s = S.lipAt(o.x); o.wy = s.y + o.up; o.wz = s.z + 1.1; } P.lamp.put(o.x, o.wy + Math.sin(t * 2 + o.d) * .12, o.wz, Math.min(1, o.t * 3), t * 1.4 + o.d); },
  gate(S, o, P, t) { S.put(o.x, o.ph, 1.7, _p, _q); const s = Math.min(1, o.t * 2.5) * (o.ok ? 1 + Math.min(1, (S.x - o.x) * .05) : 1); P.gate.set(_p.x, _p.y, _p.z, _q, s, s, s, o.done ? (o.ok ? '#fff6c8' : '#5a6a74') : '#ffffff'); },
  rock(S, o, P) { S.put(o.x, o.ph, -.1, _p, _q, o.yaw); const s = o.s * Math.min(1, o.t * 3); P['rock' + (o.v || 0)].set(_p.x, _p.y, _p.z, _q, s); foam(S, o, P, 1.9 * o.s); },
  buoy(S, o, P, t) { S.put(o.x, o.ph, .05 + Math.sin(t * 2 + o.d) * .08, _p, _q, 0, Math.sin(t * 1.7 + o.d) * .16); P.buoy.set(_p.x, _p.y, _p.z, _q, 1); foam(S, o, P, 1.1); },
  crate(S, o, P, t) { S.put(o.x, o.ph, .1 + Math.sin(t * 2 + o.d) * .08, _p, _q, o.d, Math.sin(t * 1.3 + o.d) * .2); P.crate.set(_p.x, _p.y, _p.z, _q, 1); foam(S, o, P, 1.2); },
  chest(S, o, P, t) { S.put(o.x, o.ph, .15 + Math.sin(t * 2 + o.d) * .1, _p, _q, PI, Math.sin(t * 1.6) * .15); P.chest.set(_p.x, _p.y, _p.z, _q, 1.35); if (Math.random() < .2) S.g.fx.add(_p.x + (Math.random() - .5) * 1.4, _p.y + .8, _p.z + (Math.random() - .5), { shape: 'star', color: '#ffe39a', size: .2, life: .7, glow: 1, v: [0, .8, 0] }); },
  barrel(S, o, P) { S.put(o.x, o.ph, .42, _p, _q, 0); _q.multiply(_q2.setFromAxisAngle(_y, PI / 2)).multiply(_q2.setFromAxisAngle(_x, 0)); _q.multiply(_q2.setFromAxisAngle(_z, 0)); const q = _q3.setFromAxisAngle(_y, 0); S.put(o.x, o.ph, .42, _p, _q); q.setFromAxisAngle(_z, -(o.spin || 0)); _q.multiply(q); P.barrel.set(_p.x, _p.y, _p.z, _q, 1.15); if (o.roll && o.rt > 0 && Math.random() < .5) S.g.fx.add(_p.x, _p.y, _p.z, { size: .5, grow: 1.4, life: .5, color: '#fff', a: .5, v: [2, 2, 1], g: 4 }); },
  boom(S, o, P, t) { const R = S.W.R(o.x), n = Math.max(2, Math.round((o.b - o.a) * R / 1.25)); let lx, ly, lz; for (let i = 0; i <= n; i++) { S.put(o.x + Math.sin(i * 1.3 + t * 1.5) * .12, lerp(o.a, o.b, i / n), .12 + Math.sin(t * 2.2 + i) * .06, _p, _q); P.float.set(_p.x, _p.y, _p.z, _q, i === 0 || i === n ? 1.25 : .95); if (i) S.g.limbs.put(lx, ly, lz, _p.x, _p.y, _p.z, .045, '#dcc592'); lx = _p.x; ly = _p.y; lz = _p.z; } },
  bow(S, o, P) { S.put(o.x, o.ph, 0, _p, _q, o.yaw ?? 2.6); P.bow.set(_p.x, _p.y, _p.z, _q, 1.1); foam(S, o, P, 4.4); },
  mast(S, o, P) { S.put(o.x, o.ph, 0, _p, _q, o.yaw || 0, o.tilt ?? -.35); P.mast.set(_p.x, _p.y, _p.z, _q, 1); foam(S, o, P, 1.2); },
  ribs(S, o, P) { S.put(o.x, .5, -1.6, _p, _q); P.ribs.set(_p.x, _p.y, _p.z, _q, 1.1); },
  shark(S, o, P, t) { S.put(o.x, o.ph, (o.up || 0) - (o.sink || 0) + (o.m === 'hunt' || !o.m ? -.28 : .05), _p, _q, (o.m === 'leap' ? (o.to > o.from ? .5 : -.5) + PI : 0) + Math.sin(t * 9 + o.d) * .10 + (o.shake || 0) + (o.yaw || 0), 0); P.shark.set(_p.x, _p.y, _p.z, _q, 1.25); if (o.m === 'wind') { S.g.glow.put(_p.x, _p.y + 1.7, _p.z, _p.x, _p.y + 2.5, _p.z, .10, '#ff5a3c'); S.g.glow.put(_p.x, _p.y + 1.35, _p.z, _p.x, _p.y + 1.42, _p.z, .11, '#ff5a3c'); } if (!o.up && Math.random() < .6) S.g.fx.add(_p.x - .6, _p.y + .3, _p.z, { shape: 'dot', size: .14, life: .4, color: '#fff', a: .8, g: 8, v: [S.v * .4, 2, (Math.random() - .5) * 3] }); foam(S, o, P, 1.5); },
  jelly(S, o, P, t) { const b = Math.sin(t * 2.4 + o.d); S.put(o.x, o.ph, 1.05 + b * .16, _p, _q, o.d); P.jelly.set(_p.x, _p.y, _p.z, _q, .95 + b * .06, .95 - b * .10, .95 + b * .06); },
  orb(S, o, P, t) { S.put(o.x, o.ph, .9, _p, _q); P.spark.put(_p.x, _p.y, _p.z, .62 + Math.sin(t * 30) * .08, t * 7, t * 5); for (let i = 0; i < 2; i++) S.g.glow.put(_p.x, _p.y, _p.z, _p.x + (Math.random() - .5) * 2.2, _p.y + (Math.random() - .5) * 2.2, _p.z + (Math.random() - .5) * 2.2, .03, '#fff6a0'); },
  pad(S, o, P) { S.put(o.x, o.ph, .16, _p, _q); P.pad.set(_p.x, _p.y, _p.z, _q, Math.min(1, o.t * 3)); },
  power(S, o, P, t) { S.put(o.x, o.ph, 1.25 + Math.sin(t * 2.2) * .12, _p, _q); const s = Math.min(1, o.t * 3); P['p' + o.p].put(_p.x, _p.y, _p.z, s * 1.05, t * 1.8); P.bubble.put(_p.x, _p.y, _p.z, s * .82, 0, 0, 0, POWERS[o.p].col); },
  shell(S, o, P, t) { S.put(o.x, o.ph, o.h, _p, _q); P.shell.put(_p.x, _p.y, _p.z, 1.1, t * 1.6, .3); if (Math.random() < .5) S.g.fx.add(_p.x + (Math.random() - .5) * 1.6, _p.y + (Math.random() - .5) * 1.6, _p.z + (Math.random() - .5) * 1.6, { shape: 'star', color: '#ffe08a', size: .22, life: .8, glow: 1 }); },
  finish(S, o, P) { P.finish.put(o.x, S.W.pipe ? -.5 : 0, S.W.pipe ? 0 : 3.5, S.W.pipe ? .8 : 1, PI / 2); },
};
const _z = new THREE.Vector3(0, 0, 1), _q3 = new THREE.Quaternion();
function foam(S, o, P, r) { S.put(o.x, o.ph, .10, _p, _q, o.d); P.foam.set(_p.x, _p.y, _p.z, _q, r); }

let gs = {}; const once = (k, f) => (gs[k] ||= (() => { const g = f(); if (g.isBufferGeometry) g.userData.shared = 1; return g; })());
export const shard = () => once('shard', () => model(k => { KINDS.shard.make(k); }));
export const ringGeo = () => once('ring', () => model(k => { k.torus(2.5, .15, 0, 0, 0, '#eab54e', { seg: 44, sides: 9, glow: .8 }); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; k.ball(.22, .22, .22, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0, '#ffe39a', { seg: 9, glow: 2 }); } }));
export const lampGeo = () => once('lamp', () => model(k => KINDS.light.make(k)));
export const shellGeo = () => once('shell', () => model(k => { const fan = (d, c) => k.surf((u, v) => { const a = (u - .5) * 2.5, r = .62 * Math.pow(v, .8) * (1 + .05 * Math.cos(u * PI * 14)), z = d * (.17 * Math.sin(PI * Math.pow(v, .75)) * (1 - Math.abs(u - .5) * .9) + (.5 + .5 * Math.cos(u * PI * 14)) * .045 * v); return [Math.sin(a) * r * d, Math.cos(a) * r - .32, z]; }, 56, 14, c, { glow: .55, j: 0 }); const col = (x, y, z, u, v) => (Math.cos(u * PI * 14) > .1 ? (v > .86 ? '#fff3c0' : '#ffd042') : '#e8a020'); fan(1, col); fan(-1, col); k.ball(.13, .09, .09, 0, -.33, 0, '#ffd042', { seg: 12, glow: .5 }); for (const s of [-1, 1]) k.ball(.10, .07, .05, s * .13, -.32, 0, '#e8a020', { seg: 10, glow: .4 }); }));
const sparkGeo = () => once('spark', () => model(k => { k.ball(.7, .7, .7, 0, 0, 0, '#fff8b0', { seg: 14, glow: 3 }); for (let i = 0; i < 7; i++) { const a = i * 2.4, e = Math.acos(1 - 2 * (i + .5) / 7); k.at(0, 0, 0, a, k => k.cone(.16, .75, 0, .55, 0, '#ffe95a', { seg: 5, glow: 2.4 }), 1, e); } }));
export const padGeo = () => once('pad', () => new THREE.PlaneGeometry(3.2, 5.4).rotateX(-PI / 2));
export const padMat = () => once('padm', () => new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uTime; varying vec2 q; void main(){ float x=abs(q.x-.5)*2.,y=1.-q.y; float a=fract((y+x*.38)*3.+uTime*1.8), w=fwidth((y+x*.38)*3.); float c=smoothstep(.42-w,.42+w,a)*(1.-smoothstep(.86-w,.86+w,a)); c*=smoothstep(1.,.82,x)*smoothstep(0.,.16,q.y)*smoothstep(1.,.84,q.y); gl_FragColor=vec4(mix(vec3(1.,.42,.12),vec3(1.,.85,.35),y)*c*1.5,1.); }' }));
const foamMat = () => once('foamm', () => new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNoi: U.uNoi, uLightCol: U.uLightCol, uMid: U.uMid, uHor: U.uHor }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 q; varying float s; void main(){ q=uv*2.-1.; s=instanceMatrix[3].x; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uTime; uniform sampler2D uNoi; uniform vec3 uLightCol,uMid,uHor; varying vec2 q; varying float s; void main(){ float r=length(q); float n=texture2D(uNoi,q*.23+s*.13+vec2(uTime*.05,0.)).g,m=texture2D(uNoi,q*.5+s*.31-uTime*.07).r; float a=smoothstep(.42,.72,(1.-abs(r-.58)*2.1)*.62+n*.5+(m-.5)*.4)*smoothstep(1.,.82,r); if(a<.02) discard; gl_FragColor=vec4(uLightCol*.60+uMid*.28+uHor*.36,a*.9); }' }));
