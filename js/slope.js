// Riding downhill: a long valley between waves that froze as they broke. Also the road made of northern lights.
import * as THREE from 'three';
import { Stage, nowhere } from './stage.js';
import { U, patch, COMMON } from './gfx.js';
import { clothMat, solidMat } from './flora.js';
import { boardShape } from './surfkit.js';
import { shape, iceMat, SKIES, SNOWG, ICY, aurora } from './icekit.js';
import { POWERS, powerShapes, bubbleMat } from './powers.js';
import { shard, shellGeo, ringGeo, padGeo, padMat, lampGeo } from './surf.js';
import { TAU, clamp, damp, lerp, smooth, rng, pick } from './core.js';

const PI = Math.PI, V3 = () => new THREE.Vector3(), _a = V3(), _b = V3(), _n = V3(), _c = V3(), _p = V3(), _l = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _y = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0), _z = new THREE.Vector3(0, 0, 1);

// ---- the road: a line through the world, one point for every metre ----
export class Track {
  constructor(o = {}) { this.o = o; this.r = rng(o.seed || 5); this.X = [0]; this.Y = [0]; this.Z = [0]; this.H = [0]; this.S = [o.slope ?? .30]; this.K = [0]; this.W = [o.W || 13]; this.parts = o.parts ? o.parts.slice() : null; this.cur = null; this.at0 = 0; }
  // parts: [length, turn in degrees, slope, width]
  part() { if (this.parts?.length) return this.parts.shift(); const r = this.r, o = this.o, w = o.W || 13; return [50 + r() * 60, (r() < .5 ? -1 : 1) * (10 + r() * (o.bend || 38)), (o.slope ?? .30) + (r() - .5) * .20, w * (.85 + r() * .4)]; }
  need(d) {
    while (this.X.length <= d + 2) { if (!this.cur || this.X.length - this.at0 >= this.cur[0]) { this.cur = this.part(); this.at0 = this.X.length; } const [L, T, s, w] = this.cur, i = this.X.length - 1, u = clamp((i - this.at0) / L), k = T * PI / 180 / L * 2 * Math.pow(Math.sin(u * PI), 2); const K = lerp(this.K[i], k, .15), H = this.H[i] + K, S = lerp(this.S[i], s, this.o.ks || .03); this.K.push(K); this.H.push(H); this.S.push(S); this.W.push(lerp(this.W[i], w || 13, .03)); this.X.push(this.X[i] + Math.sin(H) * Math.cos(S)); this.Z.push(this.Z[i] + Math.cos(H) * Math.cos(S)); this.Y.push(this.Y[i] - Math.sin(S)); }
  }
  get(A, d) { d = Math.max(0, d); this.need(d); const i = d | 0, u = d - i; return A[i] + (A[i + 1] - A[i]) * u; }
  head(d) { return this.get(this.H, d); }
}
// how the valley goes up at the sides: flat, then round like the inside of a wave
const RW = 8, MAXA = 2.2;

export class Slope extends Stage {
  constructor(g, L) {
    super(g); const C = this.C = { sky: 'morning', V0: 13, W: 13, ...(L.slope || {}) }; this.L0 = L; this.ground = nowhere(-1e5); this.look = SKIES[C.sky](); this.span = 34; this.bare = 1; this.T = new Track({ seed: C.seed || 5, slope: C.slope, W: C.W, bend: C.bend, parts: C.parts }); this.feat = [];
    this.d = 6; this.a = 0; this.v = C.V0; this.ps = 0; this.wa = 0; this.e = 0; this.ve = 0; this.air = false; this.airT = 0; this.boost = 0; this.fuel = C.fuel || 0; this.stun = 0; this.tr = null; this.got = this.gates = this.missed = this.tricks = this.airs = this.smashed = 0; this.sc = 0; this.combo = 0; this.lean = 0; this.best = 0; this.act = []; this.next = 0; this.cc = Run; const R = new Run(C.seed || 5); C.course?.(R, this); this.course = R.done(); this.feats(this.course);
    this.q = new THREE.Quaternion(); this.up3 = V3(); this.mid = V3(); this.cp = V3(); this.cl = V3(); this.safeD = 6; this.chase = C.chase ? -38 : null; this.tiles = new Map(); this.trail = [];
    const p = g.player; this.ride = { kind: 'surf', pose: 'board', stay: 1, camD: 6, camH: 1.4, pos: p.pos, vel: p.vel, speed: 0, turn: 0, yaw: 0, extra: { q: new Float32Array(4), low: .2, face: -1, deck: .045 }, drive: (...a) => this.drive(...a), hurt: n => this.hit(n), update() { } };
  }
  get names() { return { hit: this.C.noBoost ? null : 'Boost', hook: null }; }
  feats(L) { for (const o of L) if (o.k === 'ramp' || o.k === 'roller' || o.k === 'gap') this.feat.push(o); }
  // ---- shape ----
  // height added to the bare valley at (d, a): rollers and ramps
  bump(d, a) { let h = 0; for (const f of this.feat) { const x = d - f.d; if (f.k === 'ramp') { if (x > -8 && x <= 0 && Math.abs(a - f.a) < 2.9) { const u = 1 + x / 8; h = Math.max(h, 2.1 * u * u); } } else if (f.k === 'roller') { const w = f.w || 9; if (Math.abs(x) < w) h += (f.h || 1.2) * (.5 + .5 * Math.cos(x / w * PI)); } } return h; }
  gapAt(d) { for (const f of this.feat) if (f.k === 'gap' && d > f.d && d < f.d + f.len) return f; return null; }
  // the bare valley: place, up out of the ground, and along
  cross(d, a, o, n) {
    const T = this.T, H = T.head(d), s = T.get(T.S, d), W = T.get(T.W, d), A = Math.abs(a), sg = Math.sign(a) || 1; let x = a, y = 0, ph = 0; if (this.C.ribbon) { ph = 0; } else if (A > W) { ph = (A - W) / RW; if (ph > MAXA) { const over = (ph - MAXA) * RW; x = sg * (W + RW * Math.sin(MAXA) + over * Math.cos(MAXA)); y = RW * (1 - Math.cos(MAXA)) + over * Math.sin(MAXA); ph = MAXA; } else { x = sg * (W + RW * Math.sin(ph)); y = RW * (1 - Math.cos(ph)); } }
    const sh = Math.sin(H), ch = Math.cos(H), ss = Math.sin(s), cs = Math.cos(s); const ux = sh * ss, uy = cs, uz = ch * ss; // `u` stands straight up out of the road, the side axis points to the right
    if (o) { o.set(T.get(T.X, d) - ch * x + ux * y, T.get(T.Y, d) + uy * y, T.get(T.Z, d) + sh * x + uz * y); } if (n) { const cp = Math.cos(ph), sp = -sg * Math.sin(ph); n.set(ux * cp - ch * sp, uy * cp, uz * cp + sh * sp); } this.ph = ph; return o;
  }
  // a place on the snow: position, normal, and the turn that stands something up there facing down the road
  put(d, a, h, pos, quat, yaw = 0, tilt = 0) { this.cross(d, a, pos, _n); const b = this.bump(d, a) + h; pos.addScaledVector(_n, b); if (quat) { this.fwd(d, a, _b); _c.crossVectors(_n, _b).normalize(); _b.crossVectors(_c, _n); _m.makeBasis(_c, _n, _b); quat.setFromRotationMatrix(_m); if (yaw) quat.multiply(_q2.setFromAxisAngle(_y, yaw)); if (tilt) quat.multiply(_q2.setFromAxisAngle(_x, tilt)); } return pos; }
  fwd(d, a, o) { const T = this.T, H = T.head(d), s = T.get(T.S, d); return o.set(Math.sin(H) * Math.cos(s), -Math.sin(s), Math.cos(H) * Math.cos(s)); }
  level() { return -1e5; }
  get on() { const R = this.g.levels.run; return !R || R.state === 'go'; }
  get x() { return this.d; } get dist() { return Math.max(0, Math.floor(this.d)); }

  ready() {
    const g = this.g, p = g.player; const mat = this.gmat = this.C.ribbon ? ribbonMat() : valleyMat(); this.board = this.mesh(boardShape(g.save.board || 0)); const P = this.P = {}, add = (k, geo, n, o) => (P[k] = this.pool(geo, n, o));
    add('shard', shard(), 90, { shadow: false }); add('gate', ringGeo(), 12, { tint: 1, shadow: false }); for (const k of ['spikes0', 'spikes1', 'kelp', 'snowman', 'log', 'chest', 'flag', 'flagB', 'finish', 'berg', 'wave0', 'wave1', 'bow', 'lampost', 'fort']) add(k, shape(k), /flag/.test(k) ? 26 : /kelp|spikes/.test(k) ? 44 : 14, { mat: ICY.has(k) ? iceMat : /flag|finish/.test(k) ? clothMat : solidMat }); add('ramp', shape('ramp'), 6, { mat: clothMat }); for (const k in POWERS) add('p' + k, powerShapes()[k], 4, { shadow: false }); add('bubble', powerShapes().bubble, 10, { mat: bubbleMat(), shadow: false, order: 19, tint: 1 }); add('lamp', lampGeo(), 24, { shadow: false }); add('pad', padGeo(), 12, { shadow: false, mat: padMat(), order: 8 }); add('shell', shellGeo(), 2, { shadow: false }); add('ball', new THREE.SphereGeometry(1, 20, 14), 10, { mat: snowMat() });
    if (this.chase != null) { this.av = this.mesh(rollGeo(), rollMat(), { shadow: false }); this.av.frustumCulled = false; } this.lines = trailMesh(); this.root.add(this.lines); if (this.C.sky === 'aurora') this.root.add(aurora());
    p.vel.set(0, 0, 0); p.mount = this.ride; p.state = 'run'; p.onGround = true; this.build(); this.seat(0); this.pose(); g.rig.over = (dt, c) => this.cam(dt, c); g.audio.music(this.C.song || 'ice'); g.powers.clear(); this.camOn = false;
  }
  end() { const p = this.g.player; if (p.mount === this.ride) p.mount = null; this.g.audio.music(null); this.g.powers.clear(); this.g.post.fade = 0; }

  // ---- ground, laid in pieces as you go ----
  build() {
    const L = 32, i0 = Math.floor((this.d - 34) / L), n = 9, keep = new Set(); let made = 0; for (let i = Math.max(0, i0); i <= i0 + n; i++) { keep.add(i); if (!this.tiles.has(i) && (made < 1 || !this.built)) { this.tiles.set(i, this.tile(i, L)); made++; } } for (const [i, m] of this.tiles) if (!keep.has(i)) { this.root.remove(m); m.geometry.dispose(); this.tiles.delete(i); } this.built = 1;
  }
  tile(i, L) {
    const nd = 20, W = this.C.ribbon ? 0 : 1, cols = []; const w = this.T.get(this.T.W, i * L + L / 2); if (this.C.ribbon) for (let k = 0; k <= 10; k++) cols.push((k / 10 - .5) * 2 * w); else { for (let k = 0; k <= 12; k++) cols.push(['f', k / 12 * 2 - 1]); }
    const P = [], N = [], Q = [], I = [], list = this.C.ribbon ? cols.map(c => [c, 0]) : [...Array.from({ length: 5 }, (_, k) => [-1, 1 + (4 - k) * .34, 1]), ...Array.from({ length: 12 }, (_, k) => [-1, 1 - k / 12]), ...cols.map(c => [0, c[1]]), ...Array.from({ length: 12 }, (_, k) => [1, (k + 1) / 12]), ...Array.from({ length: 5 }, (_, k) => [1, 1 + (k + 1) * .34 - .34, 1])], nc = list.length;
    for (let j = 0; j <= nd; j++) { const d = (i + j / nd) * L, Wd = this.T.get(this.T.W, d), top = MAXA * (.82 + .13 * Math.sin(d * .045 + 1) + .05 * Math.sin(d * .13)); for (const [s, u, back] of list) { let a, h = 0; if (this.C.ribbon) { a = s / w * Wd; } else if (!s) a = u * Wd; else a = s * (Wd + RW * top * Math.min(u, 1)); this.cross(d, a, _p, _n); const b = this.bump(d, a); _p.addScaledVector(_n, b); if (back) { const k = u - 1, y = _p.y; this.T; const H = this.T.head(d); _p.x += -Math.cos(H) * s * k * 26; _p.z += Math.sin(H) * s * k * 26; _p.y = y + Math.sin(Math.min(k * 5, 1) * PI) * .6 - k * k * 9 + Math.sin(d * .07 + s) * k * 2; _n.set(0, 1, 0); }
        P.push(_p.x, _p.y, _p.z); N.push(_n.x, _n.y, _n.z); Q.push(d, a, s && !this.C.ribbon ? Math.min(u, 1) * (back ? 1 : 1) : 0, back ? 1 : 0); } }
    for (let j = 0; j < nd; j++) for (let k = 0; k < nc - 1; k++) { const a = j * nc + k, b = a + 1, c = a + nc, e = c + 1; I.push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); // tilt the light where there are rollers and ramps
    { const p = g.attributes.position, n = g.attributes.normal; for (let j = 0; j <= nd; j++) for (let k = 0; k < nc; k++) { const v = j * nc + k, l = j * nc + Math.max(k - 1, 0), r = j * nc + Math.min(k + 1, nc - 1), u = Math.max(j - 1, 0) * nc + k, dn = Math.min(j + 1, nd) * nc + k; _a.set(p.getX(r) - p.getX(l), p.getY(r) - p.getY(l), p.getZ(r) - p.getZ(l)); _b.set(p.getX(dn) - p.getX(u), p.getY(dn) - p.getY(u), p.getZ(dn) - p.getZ(u)); _n.crossVectors(_b, _a).normalize(); if (_n.x * n.getX(v) + _n.y * n.getY(v) + _n.z * n.getZ(v) < 0) _n.negate(); n.setXYZ(v, _n.x, _n.y, _n.z); } }
    const m = new THREE.Mesh(g, this.gmat); m.receiveShadow = !this.C.ribbon; m.castShadow = false; m.frustumCulled = false; if (this.C.ribbon) m.renderOrder = 7; this.root.add(m); return m;
  }

  // ---- the board ----
  drive(dt, mx, my, live, jump) {
    const g = this.g, p = g.player, I = g.input, go = this.on, T = this.T, C = this.C; if (!live) { mx = my = 0; jump = false; } const giant = g.powers.has('giant'), fast = g.powers.has('speed'); this.stun = Math.max(0, this.stun - dt);
    if (live && go && I.took('hit') && this.fuel >= .25 && this.boost <= 0 && !C.noBoost) { this.boost = .6 + this.fuel * 2.6; g.audio.fling(); g.audio.boom(.35); g.rig.kick = 10; g.stat('boosts'); g.fx.ringPulse(p.pos.x, p.pos.y + .8, p.pos.z, '#ffe39a', 2.4, .5); } if (this.boost > 0) { this.boost -= dt; this.fuel = Math.max(0, this.fuel - dt / 2.8); }
    if (this.lost) return this.falling(dt); const s = T.get(T.S, this.d), W = T.get(T.W, this.d), k = T.get(T.K, this.d), A = Math.abs(this.a), sg = Math.sign(this.a) || 1, ph = C.ribbon ? 0 : clamp((A - W) / RW, 0, 1.6), G = C.grav || 23;
    this.ps = damp(this.ps, mx * (this.air ? .5 : .92), this.air ? 2 : this.stun > 0 ? 2.5 : 5.2, dt); const cs = Math.cos(this.ps), sn = Math.sin(this.ps);
    let acc = G * Math.sin(s) * cs - (my > .1 ? .0085 : .0112) * this.v * this.v - Math.abs(this.ps) * (this.air ? 0 : 2.6) + (my > .1 ? 1.4 * my : 0) + (my < -.1 ? my * 10 : 0); if (ph > 0) acc -= G * Math.sin(ph) * sn * sg * .55; if (this.boost > 0) acc += 26; if (fast) acc += 12; if (!go) acc -= this.v * .3; const lim = (C.max || 26) + (this.boost > 0 ? 12 : 0) + (fast ? 7 : 0); this.v = clamp(this.v + acc * dt, this.stun > 0 ? 5 : 8, Math.max(lim, this.v - 14 * dt));
    this.wa += (-G * Math.sin(ph) * sg * .85 + (this.air ? 0 : k * this.v * this.v * .42)) * dt; this.wa = damp(this.wa, 0, 2.4, dt); const was = this.d; this.d += this.v * cs * dt; this.a += (this.v * sn + this.wa) * dt;
    if (C.ribbon) { if (Math.abs(this.a) > W + .3 && !this.air) return this.fall(); } else { const m = W + RW * 1.28; if (Math.abs(this.a) > m) { this.a = sg * m; if (this.wa * sg > 0) this.wa = 0; this.ps = Math.min(this.ps * sg, .1) * sg; } }
    // up and down
    const b0 = this.b ?? this.bump(was, this.a), b = this.bump(this.d, this.a), rise = (b - b0) / Math.max(dt, .001); this.b = b; const gap = this.gapAt(this.d);
    if (!this.air) { const r0 = this.rise || 0; if (r0 > 2.5 && rise < r0 - 5 || r0 > -1 && rise < r0 - 13) { this.air = true; this.airT = 0; this.e = b0 + r0 * dt; this.ve = Math.max(r0, 0) * 1.02 + (b0 > 1.5 ? 2.2 : 1.0) + this.v * .05; this.fly = 1; g.audio.fling(); g.audio.cape(1); g.rig.kick = 4; } else if (jump) { this.air = true; this.airT = 0; this.e = b + .01; this.ve = 8.6 + Math.max(0, rise) * .7; this.fly = 0; g.audio.jump(); this.puff(6, 2); g.stat('hops'); } else { this.e = b; if (gap) return this.fall(); } this.rise = this.air ? 0 : rise; }
    else { this.airT += dt; this.ve -= (I.held('jump') && this.ve > 0 ? 17 : 21) * (C.lift || 1) * dt; this.e += this.ve * dt; if (jump && this.airT > .08) this.trick(mx, my); if (this.e <= b) { if (gap || C.ribbon && Math.abs(this.a) > W + .4) { if (this.e < b - 2.5) return this.fall(); } else this.touch(-this.ve); } }
    if (this.tr) { this.tr.t += dt; if (this.tr.t >= this.tr.T) this.landed(); } if (!this.air && !gap && this.d > this.safeD + 12) this.safeD = this.d; this.best = Math.max(this.best, this.v);
    if (this.chase != null && go) { const slow = this.d < 60 ? .7 : 1; this.chase += this.roll() * slow * dt; if (this.d - this.chase > (C.lead || 62)) this.chase = this.d - (C.lead || 62); if (this.d - this.chase < 1.5) this.buried(); }
    this.seat(dt); this.meet(dt, was); this.ride.speed = this.v; this.build();
  }
  // the avalanche is a bit quicker than you when you dawdle
  roll() { const C = this.C, H = this.g.levels.hard; return C.chase * (1 + (C.ramp || 0) * clamp(this.d / 1000, 0, 3)) * (H.surf || 1); }
  touch(v) { const g = this.g; this.air = false; this.e = this.b; this.rise = 0; if (this.airT > .75 && this.fly) { this.airs++; g.stat('airs'); this.long = Math.max(this.long || 0, this.airT); } if (this.tr) { const u = this.tr.t / this.tr.T; if (u < .72) { this.tr = null; this.stun = .5; this.v *= .75; this.combo = 0; g.ui.pop('Wobble!'); g.audio.bonk(0); } else this.landed(); } if (this.combo > 1) { this.score(this.combo * 40); g.ui.pop(`${['', '', 'Double', 'Triple', 'Quadruple'][Math.min(this.combo, 4)]} trick`, `+${this.combo * 40}`); } this.combo = 0; this.puff(clamp(v * 1.5 | 0, 4, 22), 3); g.player.av.sq.x = clamp(1 - v * .028, .66, .95); if (v > 3) g.audio.land('sand', v); }
  trick(mx, my) { if (this.tr) { this.tr.more = 1; return; } const i = my > .5 ? 2 : my < -.5 ? 1 : mx > .5 ? 3 : 0; this.tr = { t: 0, T: .52, i, s: mx < -.2 ? -1 : 1 }; this.g.audio.swing(1); }
  landed() { const T = this.tr, g = this.g, n = this.fly ? 50 : 25; this.tr = null; this.tricks++; this.combo++; this.fuel = Math.min(1, this.fuel + (this.fly ? .24 : .15)); this.score(n); g.stat('tricks'); g.ui.pop(['Spin', 'Backflip', 'Front flip', 'Barrel roll'][T.i], `+${n}`); g.audio.gate(this.combo + 1); if (T.more && this.ve > -9) this.trick(0, 0); }
  score(n) { this.sc += n; }
  puff(n, k) { const g = this.g, P = g.player.pos, N = this.up3, V = this.ride.vel; g.fx.burst(P.x, P.y + .1, P.z, n, { color: ['#fff', '#eaf5ff'], size: .24, speed: k, lift: k * .5, g: 6, life: .6, a: .75, grow: .8, push: [V.x * .6 + N.x, V.y * .6 + 1, V.z * .6 + N.z] }); }
  hit(n = 1) { const g = this.g, p = g.player; if (!this.on || p.inv > 0 || this.boost > 0 || g.powers.has('giant') || g.mode !== 'play') return false; if (g.powers.block()) { this.v *= .7; return false; } p.inv = 1.7; p.calm = 0; p.hp = Math.max(0, p.hp - n); this.v *= .42; this.stun = .7; this.tr = null; p.av.play('hurt', .45); g.rig.bump(.9); g.post.hurt = .8; g.audio.hurt(); g.input.vibrate?.(80); this.puff(16, 5); g.ui.hearts(); g.levels.hit(n); if (p.hp <= 0) g.faint(); return true; }
  // over the edge, or down a hole
  revive() { this.lost = 0; this.back(); if (this.chase != null) this.chase = Math.min(this.chase, this.d - 60); }
  fall() { this.lost = .9; this.fv = this.ride.vel.clone(); this.g.audio.whale(.4); this.g.stat('falls'); }
  falling(dt) { const g = this.g, p = g.player; this.lost -= dt; this.fv.y -= 24 * dt; p.pos.addScaledVector(this.fv, dt); this.mid.copy(p.pos); if (this.lost < .3) g.post.fade = Math.max(g.post.fade, smooth(.3, .05, this.lost)); if (this.lost > 0) return; this.lost = 0; if (this.on) { p.hp = Math.max(0, p.hp - 1); g.levels.hit(1); g.ui.hearts(); } if (p.hp <= 0) { this.lost = 1e9; g.faint(); return; } this.back(); }
  back() { const g = this.g; this.d = Math.max(4, this.safeD - 6); while (this.gapAt(this.d) || this.gapAt(this.d + 14)) this.d -= 4; this.a = 0; this.v = 10; this.ps = this.wa = 0; this.air = false; this.b = this.e = this.bump(this.d, 0); this.rise = 0; g.player.inv = 2.2; this.camOn = false; this.trail.length = 0; if (this.chase != null) this.chase = Math.min(this.chase, this.d - 40); for (const o of this.act) if (Math.abs(o.d - this.d) < 16 && BAD.has(o.k)) o.gone = 1; this.px = this.d; }
  buried() { const g = this.g, p = g.player; if (p.inv > 0) { this.chase = this.d - 1.6; return; } g.audio.crash(); g.rig.bump(1.3); g.post.fade = 1; g.post.white = 1; g.stat('wipeouts'); if (!g.powers.block()) { p.hp = Math.max(0, p.hp - 1); g.levels.hit(1); } g.ui.hearts(); if (p.hp <= 0) return g.faint(); g.ui.pop('The snow got you'); this.chase = this.d - 44; this.v = 17; p.inv = 2.4; }

  seat(dt) {
    const g = this.g, p = g.player, P = p.pos, N = this.up3, first = !dt; this.cross(this.d, this.a, P, _n); this.fwd(this.d, this.a, _b); P.addScaledVector(_n, this.e); _c.crossVectors(_b, _n).normalize(); // to the right
    const an = this.ps, F = _p.copy(_b).multiplyScalar(Math.cos(an)).addScaledVector(_c, Math.sin(an)); const sl = this.air ? clamp(this.ve * .03, -.35, .35) : clamp(Math.atan2(this.rise || 0, this.v), -.5, .6); F.addScaledVector(_n, Math.sin(sl)).normalize(); N.lerp(_n, first ? 1 : 1 - Math.exp(-(this.air ? 4 : 14) * dt)).normalize(); this.ride.vel.copy(F).multiplyScalar(this.v); this.lean = damp(this.lean, clamp(mxOf(this) * 1.0, -1, 1), 7, dt || 1);
    _l.crossVectors(N, F).normalize(); _a.crossVectors(_l, N).normalize(); _m.makeBasis(_l, N, _a); _q.setFromRotationMatrix(_m); if (first) this.q.copy(_q); else this.q.slerp(_q, 1 - Math.exp(-16 * dt)); this.qq = (this.qq ||= new THREE.Quaternion()).copy(this.q); if (!this.air) this.qq.multiply(_q2.setFromAxisAngle(_z, this.lean * .42)); const T = this.tr; if (T) { const u = smooth(0, 1, T.t / T.T), a = u * TAU * T.s; this.qq.multiply(_q2.setFromAxisAngle([_y, _x, _x, _z][T.i], T.i === 1 ? -a : a)); }
    P.addScaledVector(N, .05); this.ride.turn = -this.lean; const E = this.ride.extra; E.q[0] = this.qq.x; E.q[1] = this.qq.y; E.q[2] = this.qq.z; E.q[3] = this.qq.w; E.low = T ? .34 : this.air ? .26 : this.boost > 0 ? .33 : .23 + Math.abs(this.lean) * .13 + (this.stun > 0 ? .1 : 0); E.air = this.air; E.grab = T ? 1 : 0; E.wide = .36; p.yaw = -80 * PI / 180; this.mid.copy(P).addScaledVector(N, .85 * g.powers.k);
  }
  middle() { return this.mid; }
  pose() { const B = this.board, P = this.g.player.pos; B.position.copy(P); B.quaternion.copy(this.qq || this.q); B.scale.setScalar(this.g.powers.k); B.visible = !this.lost && this.g.player.av.shown; }

  // ---- things on the way ----
  meet(dt, px) {
    const g = this.g, d = this.d, C = this.course; while (this.next < C.length && C[this.next].d < d + 200) { const o = C[this.next++]; if (o.d < d - 4) continue; this.act.push({ ...o, t: 0 }); } if (this.C.more) this.C.more(this, dt);
    const P = this.mid, big = g.powers.k, mag = g.powers.has('magnet') ? 13 : this.boost > 0 ? 6 : 2.8, h = this.e - (this.b || 0);
    for (const o of this.act) {
      if (o.gone) continue; o.t += dt; const dx = o.d - d, side = o.a - this.a; STEP[o.k]?.(this, o, dt, dx); if (dx < -30) { o.gone = 1; continue; }
      if (o.k === 'shard') { const oh = (o.h || 0) - h; const r = Math.hypot(dx, side, oh); if (r < mag) { const k = Math.min(1, dt * (mag > 5 ? 9 : 6)); o.d += (d + this.v * dt - o.d) * k; o.a += (this.a - o.a) * k; o.h += (h + .7 - o.h) * k; } if (Math.abs(dx) < 1.3 && Math.abs(side) < 1.5 + big * .3 && Math.abs(h + .7 - o.h) < 1.6 + big * .3) { o.gone = 1; this.got++; g.stat('shards'); this.score(5); this.fuel = Math.min(1, this.fuel + .014 * (this.C.rich || 1)); this.take(o, '#c9f5ff', 5); this.streak = g.time - (this.lastS || 0) < .7 ? (this.streak || 0) + 1 : 0; this.lastS = g.time; g.audio.gate((this.streak % 8) + 1); } }
      else if (o.k === 'gate') { if (!o.done && dx <= 0) { o.done = 1; if (Math.abs(side) < (o.w || 2.7) && Math.abs(h) < 5 + (o.h || 0)) { o.ok = 1; this.gates++; g.stat('gates'); this.score(20); this.fuel = Math.min(1, this.fuel + .06); this.take(o, '#ffe39a', 16, 1); g.audio.gate(this.gates % 6); g.rig.kick = 4; } else { this.missed++; g.audio.tone({ f: 260, f2: 200, v: .07, d: .16, type: 'triangle' }); } } }
      else if (o.k === 'sky') { if (Math.abs(dx) < 1.9 && Math.abs(side) < 2.6 && Math.abs(h + this.b + .8 - o.h) < 2.4) { o.gone = 1; this.skies = (this.skies || 0) + 1; g.stat('skies'); this.score(25); this.fuel = Math.min(1, this.fuel + .1); this.take(o, '#ffe39a', 16); g.audio.gate(5); } }
      else if (o.k === 'pad') { if (Math.abs(dx) < 1.6 && Math.abs(side) < 1.8 && h < .6 && !o.used) { o.used = 1; this.boost = Math.max(this.boost, 1.1); g.rig.kick = 9; g.audio.fling(); g.audio.gate(3); g.stat('pads'); } }
      else if (o.k === 'power') { if (Math.abs(dx) < 1.7 && Math.abs(side) < 2 && h < 2.4) { o.gone = 1; g.powers.give(o.p); } }
      else if (o.k === 'chest') { if (Math.abs(dx) < 1.7 && Math.abs(side) < 1.9 && h < 1.7) { o.gone = 1; this.got += 10; g.stat('shards', 10); g.stat('chests'); this.score(80); this.take(o, '#ffd96a', 26); g.audio.open(1); g.ui.pop('Treasure!', '+10 shards'); } }
      else if (o.k === 'shell') { if (Math.abs(dx) < 1.8 && Math.abs(side) < 2 && Math.abs(h + .8 - (o.h || 1)) < 2) { o.gone = 1; g.shell?.(this.name === 'slope' ? 'ice' : this.name); this.take(o, '#ffe08a', 40); } }
      else if (BAD.has(o.k) && !this.lost) { const [rx, ra, rh] = BOX[o.k], s = o.s || 1; if (Math.abs(dx) < rx * s + .25 && Math.abs(side) < ra * s + .3 && h < rh * s) { if (this.boost > 0 || big > 1.4) this.smash(o); else if (this.hit(1)) { if (/ball|snowman|fort/.test(o.k)) this.smash(o, 1); else o.hitme = 1; } } }
    } this.act = this.act.filter(o => !o.gone); this.feat = this.feat.filter(f => f.d > d - 60);
  }
  smash(o, quiet) { const g = this.g; o.gone = 1; this.where(o, _p); if (!quiet) { this.smashed++; g.stat('smashed'); g.stat(o.k.replace(/\d/, '') + 's'); this.score(30); g.ui.pop('Smash!', '+30'); g.rig.bump(.35); } const V = this.ride.vel; g.fx.burst(_p.x, _p.y + 1, _p.z, 26, { shape: 'flake', color: /kelp|log/.test(o.k) ? ['#5fae8a', '#7a5a40', '#dff6f4'] : ['#fff', '#cfeefa', '#8fd8ee'], size: .22, speed: 8, lift: 5, g: 14, life: 1.1, spin: 7, push: [V.x * .8, 0, V.z * .8] }); g.audio.boom(.5); }
  where(o, out) { this.put(o.d, o.a, (o.h || 0) + (o.k === 'sky' ? -this.bump(o.d, o.a) : 0), out); return out; }
  take(o, c, n, h = 0) { this.where(o, _p); const V = this.ride.vel; this.g.fx.burst(_p.x, _p.y + h, _p.z, n, { shape: 'star', color: c, size: .18, speed: 3, lift: 1.5, g: 3, life: .7, glow: 1, push: [V.x * .9, V.y * .9, V.z * .9] }); }
  aimAt(k) { let b = null; for (const o of this.act) if (o.k === k && !o.done && o.d > this.d + 1 && (!b || o.d < b.d)) b = o; if (!b) return null; const p = this.where(b, V3()); return { x: p.x, y: p.y + 1.6, z: p.z, near: 1 }; }

  // ---- the camera ----
  cam(dt, c) {
    const g = this.g, P = this.mid; const fast = smooth(14, 34, this.v), big = g.powers.k - 1, back = 5.0 + fast * 1.2 + (this.air ? 1.0 : 0) + big * 2.6; this.bk = this.camOn ? damp(this.bk, back, 4, dt) : back; const d0 = Math.max(0, this.d - this.bk); this.cross(d0, this.a * .86 - this.lean * .3, _a, _n); const cl = (this.air ? this.e * .8 : this.bump(d0, this.a)) ; _a.addScaledVector(_y, 0).addScaledVector(_n, 2.1 + cl + big * 1.4 + (this.ph > .3 ? .4 : 0)); if (this.lost) { _a.copy(c.position); }
    this.cross(this.d + 9, this.a * .8, _l, _n); _l.addScaledVector(_n, .7 + (this.air ? this.e * .45 : this.e * .5)); if (this.lost) _l.copy(P); if (!this.camOn) { this.cp.copy(_a); this.cl.copy(_l); this.camOn = true; } // follow along the road, so speed does not leave the camera behind
    const k = 1 - Math.exp(-14 * dt); this.cp.lerp(_a, k); this.cl.lerp(_l, k); c.position.copy(this.cp); const s = g.rig.shake * g.rig.shake * .5, t = performance.now() * .03; _l.copy(this.cl); _l.y += Math.sin(t * 1.9) * s; _l.x += Math.sin(t * 1.3) * s; c.lookAt(_l); c.rotateZ(this.lean * .05 + Math.sin(t * 1.7) * s * .05); const rig = g.rig; rig.kick = damp(rig.kick, 0, 4, dt); rig.cur = 6; this.fvw = damp(this.fvw ?? 62, 62 + fast * 14 + (this.boost > 0 ? 8 : 0) + rig.kick, 5, dt); c.fov = this.fvw; rig.yaw = this.T.head(this.d); rig.pitch = .2; g.post.speed = damp(g.post.speed, this.boost > 0 ? .75 : fast * .4, 4, dt);
  }

  // ---- every frame ----
  update(dt) {
    super.update(dt); const g = this.g, P = this.P, t = g.time; this.pose(); g.powers.update(dt); if (!this.lost && g.post.fade > 0) { g.post.fade = damp(g.post.fade, 0, 4, dt); if (g.post.fade < .02) { g.post.fade = 0; g.post.white = 0; } } for (const k in P) P[k].begin(); for (const o of this.act) DRAW[o.k]?.(this, o, P, t); this.scenery(P); for (const k in P) P[k].end(); this.weather(dt); this.tracks(dt); g.ui.meter(this.C.noBoost ? null : 'Boost', this.fuel, this.boost > 0 || this.fuel >= .25);
    if (this.av) { const u = this.av.material.uniforms; u.uD.value = this.chase; this.put(Math.max(1, this.chase), 0, 0, this.av.position, this.av.quaternion); this.av.visible = this.d - this.chase < 90; const near = smooth(34, 4, this.d - this.chase); if (near > .3) g.rig.shake = Math.max(g.rig.shake, near * .32); }
  }
  // things beside the way: frozen waves, bergs and lamps past the top of the walls
  scenery(P) { if (this.C.ribbon) return; const D = 46, i0 = Math.floor((this.d - 40) / D); for (let i = Math.max(1, i0); i < i0 + 8; i++) { const r = rng(i * 31 + (this.C.seed || 5)), s = i % 2 ? 1 : -1, d = i * D, W = this.T.get(this.T.W, d), k = ['wave1', 'berg', 'wave0', 'berg', 'wave1'][(r() * 5) | 0], H = this.T.head(d), off = W + 24 + r() * 14, sc = k === 'berg' ? 6 + r() * 8 : 1.1 + r() * .5; this.cross(d, 0, _p); _p.x -= Math.cos(H) * s * off; _p.z += Math.sin(H) * s * off; _p.y += k === 'berg' ? 2 : 3 - r() * 2; P[k].put(_p.x, _p.y, _p.z, sc, k === 'berg' ? r() * 6 : H - s * PI / 2 + PI); } }
  weather(dt) { const g = this.g, r = Math.random, c = g.cam.position, V = this.ride.vel, n = dt * 60 * (this.C.sky === 'storm' ? 2.6 : 1.0); for (let i = 0; i < n; i++) if (r() < .8) { const f = 4 + r() * 22; _p.set(0, 0, -1).applyQuaternion(g.cam.quaternion); g.fx.add(c.x + _p.x * f + (r() - .5) * 20, c.y + _p.y * f + 2 + r() * 7, c.z + _p.z * f + (r() - .5) * 20, { shape: 'dot', color: '#fff', size: .035 + r() * .05, life: 1.6, a: .85, v: [(r() - .5) * 1.5 + 1, -1.8 - r() * 1.5, (r() - .5) * 1.5], fade: 5 }); }
    if (!this.air && !this.lost && !this.C.ribbon && r() < dt * (16 + Math.abs(this.lean) * 60)) { const P = g.player.pos, N = this.up3, s = -Math.sign(this.lean || 1); g.fx.add(P.x - V.x * .03, P.y + .08, P.z - V.z * .03, { size: .16 + r() * .22, grow: 1.3, life: .5 + r() * .3, color: '#fff', a: .7, g: 5, v: [V.x * .45 + N.x * 2 + (r() - .5) * 3, 1.8 + r() * 2.4 + V.y * .4, V.z * .45 + N.z * 2 + (r() - .5) * 3] }); }
    if (this.boost > 0 && r() < dt * 48) { const P = this.mid; g.fx.add(P.x, P.y + (r() - .5), P.z, { shape: 'star', color: pick(['#ffe39a', '#fff', '#ff9f6a']), size: .26, life: .45, glow: 1, v: [V.x * .5, V.y * .5, V.z * .5] }); } }
  // two thin lines the board cuts
  tracks(dt) { const L = this.trail, P = this.g.player.pos; this.tt = (this.tt || 0) + dt; if (this.tt > .05 && !this.lost) { this.tt = 0; this.cross(this.d, this.a, _p, _n); _p.addScaledVector(_n, (this.b || 0) + .045); _c.crossVectors(this.ride.vel, _n).normalize(); L.unshift({ x: _p.x, y: _p.y, z: _p.z, rx: _c.x * .19, ry: _c.y * .19, rz: _c.z * .19, on: this.air ? 0 : 1 }); if (L.length > 60) L.pop(); } const a = this.lines.geometry.attributes.position.array, q = this.lines.geometry.attributes.k.array; for (let i = 0; i < 60; i++) { const o = L[Math.min(i, L.length - 1)]; if (!o) break; const f = o.on * clamp(1 - i / 58) * (i < L.length ? 1 : 0); for (let s = 0; s < 2; s++) { const j = i * 2 + s, m = s ? 1 : -1; a[j * 3] = o.x + o.rx * m; a[j * 3 + 1] = o.y + o.ry * m; a[j * 3 + 2] = o.z + o.rz * m; q[j * 2] = f; q[j * 2 + 1] = m; } } this.lines.geometry.attributes.position.needsUpdate = this.lines.geometry.attributes.k.needsUpdate = true; }
  get wx() { return 'snow'; }
  backs() { return { ridesnow: [this.air ? 0 : .20 + clamp(this.v / 26) * .10 + Math.abs(this.lean) * .18, .82 + this.v * .012] }; }
  hear(a, set) { const V = this.v; set(a.surf.v.gain, .0, .2); set(a.wash.v.gain, this.air ? 0 : .07 + Math.abs(this.lean) * .15, .08); set(a.under.v.gain, 0, .2); set(a.wind.v.gain, .04 + (this.air ? .06 : 0), .2); set(a.rush.v.gain, clamp((V - 7) / 26) * .13, .12); set(a.rush.F.frequency, 500 + V * 45, .15); const s = this.chase != null ? this.d - this.chase : 99; set(a.roar.v.gain, .62 * Math.exp(-Math.max(s, 0) / 18), .2); set(a.roar.F.frequency, 160 + 380 * Math.exp(-Math.max(s, 0) / 14), .2); }
}
const mxOf = S => S.ps;

// ---- what is put along the way ----
export class Run {
  constructor(seed = 1) { this.L = []; this.r = rng(seed); }
  put(k, d, a = 0, o = {}) { this.L.push({ k, d, a, h: 0, ...o }); return this; }
  line(d, n, a, b = a, o = {}) { const gap = o.gap || 3.6; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0; this.put('shard', d + i * gap, lerp(a, b, smooth(0, 1, u)) + (o.wave || 0) * Math.sin(u * PI * (o.turns || 2)), { h: .75 + (o.hop || 0) * Math.sin(u * PI) }); } return this; }
  gates(L, gap = 40, d = 70) { L.forEach((a, i) => this.put('gate', d + i * gap, a, { i })); return this; }
  trees(d, L, k) { for (const a of L) this.put(k || (this.r() < .55 ? 'kelp' : this.r() < .5 ? 'spikes0' : 'spikes1'), d + (this.r() - .5) * 7, a, { s: .85 + this.r() * .4, yaw: this.r() * TAU }); return this; }
  ramp(d, a = 0, sky = 3) { this.put('ramp', d, a); for (let i = 0; i < sky; i++) this.put('sky', d + 9 + i * 6, a, { h: 4.2 + Math.sin((i + .6) / sky * PI) * 1.6 }); return this; }
  done() { return this.L.sort((a, b) => a.d - b.d); }
}
const BAD = new Set(['kelp', 'spikes0', 'spikes1', 'snowman', 'log', 'ball', 'bow', 'fort']), BOX = { kelp: [.6, .55, 5], spikes0: [.9, .95, 3], spikes1: [.8, .9, 2.2], snowman: [.6, .65, 2], log: [.55, 3.3, .85], ball: [.95, .95, 1.8], bow: [3, 2.4, 4], fort: [.6, 2.4, 1.3] };
const STEP = {
  ball(S, o, dt, dx) { if (dx > 70) return; o.vd ??= o.v0 ?? 7; o.d += o.vd * dt; o.a += (o.va || 0) * dt; o.rot = (o.rot || 0) + dt * 6; const W = S.T.get(S.T.W, o.d); if (Math.abs(o.a) > W + 3) o.va = -(o.va || 0); },
};
const DRAW = {
  shard(S, o, P, t) { S.put(o.d, o.a, o.h, _p, _q, t * 2 + o.d); P.shard.set(_p.x, _p.y, _p.z, _q, Math.min(1, o.t * 3) * 1.5); },
  sky(S, o, P, t) { S.where(o, _p); P.lamp.put(_p.x, _p.y + Math.sin(t * 2 + o.d) * .12, _p.z, Math.min(1, o.t * 3), t * 1.4 + o.d); },
  gate(S, o, P) { const k = o.i % 2 ? 'flagB' : 'flag'; for (const s of [-1, 1]) { S.put(o.d, o.a + s * (o.w || 2.7), 0, _p, _q, s > 0 ? 0 : PI); P[k].set(_p.x, _p.y, _p.z, _q, 1.15); } if (!o.done || o.ok) { S.put(o.d, o.a, 2.0, _p, _q); const s = Math.min(1, o.t * 2.5) * (o.ok ? 1 + Math.min(1, (S.d - o.d) * .05) : .92); P.gate.set(_p.x, _p.y, _p.z, _q, s, s, s, o.done ? '#fff6c8' : '#ffffff'); } },
  kelp(S, o, P) { tree(S, o, P); }, spikes0(S, o, P) { tree(S, o, P); }, spikes1(S, o, P) { tree(S, o, P); }, bow(S, o, P) { tree(S, o, P); }, fort(S, o, P) { tree(S, o, P); },
  snowman(S, o, P) { S.put(o.d, o.a, 0, _p, _q, PI + (o.yaw || 0) * .1); P.snowman.set(_p.x, _p.y, _p.z, _q, 1.1); },
  log(S, o, P) { S.put(o.d, o.a, .38, _p, _q); P.log.set(_p.x, _p.y, _p.z, _q, 1); },
  ball(S, o, P) { S.put(o.d, o.a, .95, _p, _q, 0, o.rot || 0); P.ball.set(_p.x, _p.y, _p.z, _q, .98); if (Math.random() < .3) S.g.fx.add(_p.x, _p.y - .7, _p.z, { size: .3, grow: 1, life: .5, color: '#fff', a: .6 }); },
  chest(S, o, P, t) { S.put(o.d, o.a, .05, _p, _q, PI, 0); P.chest.set(_p.x, _p.y, _p.z, _q, 1.25); if (Math.random() < .2) S.g.fx.add(_p.x + (Math.random() - .5) * 1.4, _p.y + .8, _p.z + (Math.random() - .5), { shape: 'star', color: '#ffe39a', size: .2, life: .7, glow: 1, v: [0, .8, 0] }); },
  ramp(S, o, P) { S.cross(o.d, o.a, _p, _n); S.put(o.d, o.a, -S.bump(o.d, o.a), _p, _q); P.ramp.set(_p.x, _p.y, _p.z, _q, 1.06, 1.05, 1.06); },
  pad(S, o, P) { S.put(o.d, o.a, .10, _p, _q); P.pad.set(_p.x, _p.y, _p.z, _q, Math.min(1, o.t * 3)); },
  power(S, o, P, t) { S.put(o.d, o.a, 1.2 + Math.sin(t * 2.2) * .12, _p, _q); const s = Math.min(1, o.t * 3); P['p' + o.p].put(_p.x, _p.y, _p.z, s * 1.05, t * 1.8); P.bubble.put(_p.x, _p.y, _p.z, s * .82, 0, 0, 0, POWERS[o.p].col); },
  shell(S, o, P, t) { S.put(o.d, o.a, o.h || 1, _p, _q); P.shell.put(_p.x, _p.y, _p.z, 1.1, t * 1.6); if (Math.random() < .5) S.g.fx.add(_p.x + (Math.random() - .5) * 1.6, _p.y + (Math.random() - .5) * 1.6, _p.z + (Math.random() - .5) * 1.6, { shape: 'star', color: '#ffe08a', size: .22, life: .8, glow: 1 }); },
  finish(S, o, P) { S.put(o.d, 0, 0, _p, _q); P.finish.set(_p.x, _p.y, _p.z, _q, 1.25); },
};
function tree(S, o, P) { S.put(o.d, o.a, -.05, _p, _q); const N = _n; _q.setFromUnitVectors(_y, _l.copy(N).lerp(_y, .65).normalize()); _q.multiply(_q2.setFromAxisAngle(_y, o.yaw || 0)); const s = (o.s || 1) * (o.k === 'bow' ? 1.05 : 1); P[o.k].set(_p.x, _p.y, _p.z, _q, s); }

// ---- how it looks ----
let vm; const valleyMat = () => (vm ||= patch(new THREE.MeshLambertMaterial({ color: '#fff', side: THREE.DoubleSide }), {
  key: 'valley', nosea: 1, vhead: 'attribute vec4 q; varying vec4 vQ;', vert: 'vQ=q;', fhead: `varying vec4 vQ;\n${SNOWG}\nfloat gSnow,gLine; vec3 gN2;`,
  color: `vec3 Vv=normalize(uCamP-vW); vec3 nV=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)); float a1=texture2D(uNoi,vW.xz*.13).r,a2=texture2D(uNoi,vW.xz*.52).b,a0=texture2D(uNoi,vQ.xy*vec2(.012,.035)).r; float up=vQ.z;
    float sn=mix(smoothstep(.36,.50,a0+.06),1.-smoothstep(.02,.26,up),step(.001,up)); sn=max(sn,smoothstep(.86,.97,up+(a1-.5)*.16)); sn=max(sn,vQ.w); sn=smoothstep(.25,.75,sn+(a1-.5)*.6+(a2-.5)*.25); gSnow=sn;
    vec3 ic=iceAt(vW,Vv,gLine); if(up>.02){ // the wall is a wave that stopped: threads of froth drawn up it, light coming through near the top
      float ln=texture2D(uNoi,vec2(vQ.x*.115,vQ.y*.021)).r, lc=texture2D(uNoi,vec2(vQ.x*.10,vQ.y*.055)+ln*.1).g; vec3 wl=mix(uDeep*1.1,uShal,smoothstep(.05,.9,up)*.85+(ln-.45)*.35); wl+=uShal*uLightCol*pow(clamp(dot(-Vv,uLightDir)*.5+.55,0.,1.),2.)*up*up*.35; float fo=smoothstep(.50,.72,ln*.55+lc*.36+up*.16); ic=mix(ic,mix(wl,vec3(.92,.98,1.),fo*.9),smoothstep(.02,.20,up)); }
    vec3 sw=mix(vec3(.80,.88,.98),vec3(1.),smoothstep(.25,.75,a1*.6+a2*.4)); float gr=smoothstep(.62,.80,texture2D(uNoi,vec2(vQ.x*.03,vQ.y*.5)).b)*(1.-step(.001,up)); sw=mix(sw,vec3(.74,.84,.96),gr*.35*exp(-length(vW-uCamP)*.02)); diffuseColor.rgb=mix(ic,sw,sn);`,
  normal: `{ vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix)); vec2 d=(texture2D(uWatN,vW.xz*.11).xy-.5)*.55+(texture2D(uWatN,vW.xz*.41).xy-.5)*.35; wn.xz+=d*mix(.12,.60,gSnow)*exp(-length(vW-uCamP)*.012); gN2=normalize(wn); normal=normalize((viewMatrix*vec4(gN2,0.)).xyz); }`,
  late: `{ vec3 V=normalize(uCamP-vW); vec3 R=reflect(-V,gN2); R.y=abs(R.y)+.01; R=normalize(R); float F=.03+.97*pow(1.-max(dot(V,gN2),0.),4.); vec3 rf=skyAt(R); vec4 mo=moonAt(R); rf=mix(rf,mo.yzw,mo.x*.8); float gl=pow(max(dot(R,uLightDir),0.),180.); rf+=uLightCol*gl*2.; outgoingLight=mix(outgoingLight,rf,clamp(F*1.1+.05,0.,1.)*(1.-gSnow)*.9); outgoingLight+=uLightCol*glint(vW,V)*gSnow*1.6; }`,
}));
// a road of light, high up
let rm; const ribbonMat = () => (rm ||= new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: `${COMMON} attribute vec4 q; varying vec4 vQ; varying vec3 vW; void main(){ vQ=q; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `${COMMON} varying vec4 vQ; varying vec3 vW; void main(){ float x=vQ.y/5.4, e=smoothstep(.80,1.02,abs(x)); float n=texture2D(uNoi,vec2(vQ.x*.010,vQ.y*.06+uTime*.02)).r,m=texture2D(uNoi,vec2(vQ.x*.05,vQ.y*.16)-uTime*.03).b; vec3 a=vec3(.05,.95,.65),b=vec3(.25,.45,1.),c=vec3(.95,.30,.80); float h=fract(vQ.x*.0045+n*.45+x*.10); vec3 col=h<.33?mix(a,b,h*3.):h<.66?mix(b,c,h*3.-1.):mix(c,a,h*3.-2.); float rays=.45+.75*smoothstep(.35,.75,n*.6+m*.5); float ln=smoothstep(.93,.99,abs(fract(vQ.x/9.)*2.-1.)); vec3 o=col*rays*(.62+.5*e)+vec3(1.)*e*.75+vec3(.8,1.,.95)*ln*.30*(1.-e); float al=.72+.28*e; float dist=length(vW-uCamP); gl_FragColor=vec4(mix(o,skyAt(normalize(vW-uCamP)),smoothstep(120.,280.,dist)),al*smoothstep(290.,220.,dist)); }` }));
let bm; const snowMat = () => (bm ||= patch(new THREE.MeshLambertMaterial({ color: '#f6fafd' }), { key: 'snowb', nosea: 1, color: 'float q1=texture2D(uNoi,vW.xy*.5+vW.z*.3).r; diffuseColor.rgb*=.86+.2*q1;' }));
// the avalanche: a tumbling front as wide as the valley
let rg, rom; const rollGeo = () => { if (rg) return rg; const P = [], I = [], a = 40, b = 18; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) P.push(i / a * 2 - 1, j / b, 0); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1); } rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); rg.setIndex(I); rg.userData.shared = 1; return rg; };
const rollMat = () => (rom ||= new THREE.ShaderMaterial({ uniforms: { ...U, uD: { value: 0 } }, side: THREE.DoubleSide, vertexShader: `${COMMON} uniform float uD; varying vec3 vW; varying float vN; void main(){ float x=position.x,b=position.y*3.14159; float n=texture2D(uNoi,vec2(x*.8,b*.22-uTime*.55+uD*.01)).r,n2=texture2D(uNoi,vec2(x*2.1+.3,b*.7-uTime*.9)).a; float H=(6.5+7.*(n-.35)-2.5*(n2-.4))*(1.-.35*x*x); vec3 p=vec3(x*27.,sin(b)*H+3.6*x*x*x*x,cos(b)*H*.95-3.); vN=n; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `${COMMON} varying vec3 vW; varying float vN; void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,uCamP-vW)<0.) N=-N; float c=texture2D(uNoi,vW.xy*.10+uTime*.1).r; float l=.66+.42*max(dot(N,uLightDir),0.); vec3 w=whiteLit(); w=mix(w,vec3(dot(w,vec3(.3,.5,.2))),.3); gl_FragColor=vec4(fogged(w*l*(.80+.34*c)*mix(vec3(.74,.84,.98),vec3(1.),smoothstep(.2,.6,vN+c*.3)),vW),1.); }` }));
function trailMesh() { const n = 60, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const I = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'attribute vec2 k; varying vec2 q; void main(){ q=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${COMMON} varying vec2 q; void main(){ float e=abs(q.y); float a=smoothstep(.25,.75,e)*smoothstep(1.,.86,e)*q.x*.42; if(a<.01) discard; gl_FragColor=vec4(uMid*.35+uDeep*.35,a); }` })); m.material.userData.own = 1; m.frustumCulled = false; m.renderOrder = 7; return m; }
export { damp };
