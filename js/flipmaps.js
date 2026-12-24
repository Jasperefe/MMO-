// The rooms of the temple under the lighthouse, and what stands in them.
import * as THREE from 'three';
import { makeNoise, rng, lerp, clamp, smooth, TAU } from './core.js';
import { ST, shape3, stoneMat } from './flipkit.js';
import { clothMat } from './flora.js';
import { circle } from './icemaps.js';
import { nowhere } from './stage.js';

const PI = Math.PI, N = makeNoise(90210), hyp = Math.hypot, S0 = Math.sin, C0 = Math.cos;
export const FL = -6, TOP = .45;
const dune = (x, z) => N.fbm(x * .02, z * .02, 4) * 3 + N.fbm(x * .09, z * .09, 3) * .5;
// open land around a place: `d` = how far outside of it. Low by the walls, then banks, then cliffs.
const around = (d, x, z, o = {}) => { const k = smooth(0, 13, d); return lerp(-7.7, -1.5 + dune(x, z), k) + smooth(9, 26, d) * (6.5 + N.fbm(x * .03, z * .03, 2) * 4) + smooth(34, 58, d) * (13 + N.fbm(x * .05, z * .05, 3) * 9) * (o.cliff ?? 1); };
// plants, rocks and ruins outside the walls
function wild(S, A, dist, half, n, r) { for (let i = 0; i < n; i++) { const x = (r() - .5) * half * 2, z = (r() - .5) * half * 2, d = dist(x, z); if (d < 2.5 || d > 36) continue; const y = S.ground.at(x, z), q = r(); if (y > .5) { q < .55 ? A.bush(x, y - .1, z, .8 + r() * 1.3) : q < .8 ? A.rock(x, y - .2, z, .8 + r() * 1.8) : A.col(x, z, y - .3, 5 + r() * 4, { broken: r() < .6, r: .5 }); } else q < .5 ? A.coral(x, y, z, .8 + r() * .9) : q < .75 ? A.weed(x, y - .1, z, 1.6 + r() * 2) : A.rock(x, y - .3, z, .7 + r() * 1.5); } }
const lilies = (S, pts, r) => { for (const [x, z, k] of pts) { const m = new THREE.Mesh(shape3(k ? 'lotus' : 'lily'), clothMat); m.position.set(x, 0, z); m.rotation.y = r() * 6; m.receiveShadow = true; const s = .8 + r() * .5; m.scale.setScalar(s); S.root.add(m); S.lil.push({ m, y0: S.ground.at(x, z) > FL ? FL + .05 : FL + .05, k: r() * 9 }); } };
const spout = (S, A, x, y, z, yaw, w = 1.5, h) => { A.k.at(x, y, z, yaw, k => { k.box(w + .7, .9, .7, 0, -.1, -.1, ST.w, { b: .1 }); k.ball(.32, .32, .2, 0, .75, .1, ST.gold, { sway: 1, seg: 14, glow: .2 }); }); S.falls.push({ x: x + S0(yaw) * .32, y: y + .15, z: z + C0(yaw) * .32, yaw, w, h: h ?? y + 7.2 }); };

// ---- a hall made of pieces, one after the other, from low z to high z ----
const HW = 6;
const LEN = { ledge: m => m.L || 7, pit: m => m.L || 15, door: () => 10, over: () => 9, tunnel: () => 10, floor: m => m.L || 8, stones: m => m.p.length * (m.gap || 5) + 2.2 - (m.gap || 5) + 3.2 };
function hall(S, A, C) {
  const r = rng(C.seed || 3), M = S.path; for (const m of M) { const z = m.z0, L = m.L, c = z + L / 2; if (m.k === 'ledge') { A.slab(0, c, HW * 2, L, TOP, { h: 7.2, trim: 1 }); if (m.deco !== 0) for (const s of [-1, 1]) { A.col(s * 5.0, c, TOP, 5.2, { broken: r() < .25, r: .42 }); if (L > 6) A.urn(s * 5.1, TOP, c + (r() < .5 ? -2 : 2), .9 + r() * .4); } }
    else { A.slab(0, c, HW * 2 + .4, L + .4, FL, { h: 1.2 }); const n = m.k === 'stones' ? L * .8 : L * .35; for (let i = 0; i < n; i++) { const s = r() < .5 ? -1 : 1, x = s * (m.k === 'stones' ? r() * 5.4 : 4.9 + r() * .7), Z = z + .8 + r() * (L - 1.6); r() < .6 ? A.coral(x, FL, Z, .6 + r() * .6) : A.weed(x, FL, Z, 1.4 + r() * 2.4); } }
    if (m.k === 'pit') { if (m.stairs !== 0) A.steps(-4.5, z + 4.7, 2.4, FL, TOP, 2, 9.4); if (m.raft !== 0) S.raft(m.rx ?? 1.2, z + L * .6); if (m.up) A.steps(4.5, z + L - 4.7, 2.4, FL, TOP, 0, 9.4); lilies(S, [[4.2, z + 4], [-3, z + L - 3], [3.4, z + L - 2.4, 1]], r); }
    if (m.k === 'door' || m.k === 'tunnel' || m.k === 'over') { const top = m.k === 'over' ? -.72 : 4.4, w = 3.6, a = m.k === 'door' ? [FL, FL + 3.9] : m.k === 'tunnel' ? [-3.3, -.95] : null; if (!a) A.wall(0, c, HW * 2, 1.1, FL - .4, top, {}); else { const sx = (HW - w / 2) / 2 + w / 2; for (const s of [-1, 1]) A.wall(s * sx, c, HW - w / 2, 1.1, FL - .4, top, {}); A.wall(0, c, w + .1, 1.1, a[1], top, {}); if (m.k === 'tunnel') { A.wall(0, c, w + .1, 1.1, FL - .4, a[0] - .3, {}); A.k.torus(1.5, .14, 0, (a[0] + a[1]) / 2, c - .62, ST.gold, { sway: 1, seg: 34, sides: 8, glow: .4, s: [1.15, .85, 1] }); } else S.gate(0, c, { when: m.when || 'lo' }); for (const s of [-1, 1]) A.banner(s * 3.9, 3.6, c - .62, 1.5, 3.2, PI, s > 0 ? ST.teal : ST.red); } }
    if (m.k === 'stones') { const gap = m.gap || 5, x = i => (m.x ? m.x[i] : (i % 2 ? 1 : -1) * (m.sway ?? 1.5)); m.at = [...m.p].map((q, i) => [q, x(i), z + 1.6 + gap / 2 - .4 + i * gap]); m.at.forEach(([q, X, Z], i) => { if (q === 'r') S.raft(X, Z, { s: m.s || 1 }); else if (q === 'b') S.basket(X, Z); else if (q === 'm') S.raft(X, Z, { s: m.s || 1, go: t => [X + S0(t * 1.1 + i) * 2.4, Z] }); else { A.slab(X, Z, 2.6, 2.6, TOP, { h: 7, trim: 1 }); } }); S.zap(0, c, HW * 2, L - .1); for (let i = 0; i < L * .75; i++) S.jelly((r() - .5) * 10.5, z + 1 + r() * (L - 2), { d: .85 + r() * .8, s: .6 + r() * .45, R: .5 + r() }); }
  }
  // the long side walls, with gaps where they fell down
  const z0 = M[0].z0, z1 = M.at(-1).z0 + M.at(-1).L, n = Math.round((z1 - z0) / 7); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const L = (z1 - z0) / n, z = z0 + (i + .5) * L, q = r(), h = q < .22 ? 1.6 + r() : 4 + r() * 1.6; A.wall(s * (HW + .7), z, 1.4, L + .02, FL - .6, h, { cap: h > 3 ? 1 : 0 }); if (h > 3) { if (r() < .6) for (let k = 0; k < 3; k++) A.vine(s * (HW - .06), h + .1, z + (r() - .5) * L * .8, 1.5 + r() * 3.4); if (r() < .4) A.bush(s * (HW + .8), h, z, .7 + r() * .6); if (r() < .3 && M.some(m => m.k !== 'ledge' && z > m.z0 + 1 && z < m.z0 + m.L - 1)) spout(S, A, s * (HW - .1), h - 1.3, z, -s * PI / 2, 1.3); } }
  A.wall(0, z0 - .7, HW * 2 + 2.8, 1.4, FL - .6, 5, {}); if (C.open !== 1) { const w = 5; for (const s of [-1, 1]) A.wall(s * (w / 2 + (HW + 1.4 - w / 2) / 2), z1 + .5, HW + 1.4 - w / 2, 1.2, FL - .6, 5, {}); A.arch(0, z1 + .5, 4, TOP, 2.4, { top: 1, d: 1.3 }); A.slab(0, z1 + 5, 12, 9, TOP, { h: 7, trim: 1 }); A.idol(-3.9, TOP, z1 + 6, PI - .5); A.idol(3.9, TOP, z1 + 6, PI + .5); }
}

export const MAPS3 = {
  hall: {
    ground(S, C) { let z = -((C.mods.reduce((a, m) => a + LEN[m.k](m), 0)) / 2); S.path = C.mods.map(m => { const q = { ...m, z0: z, L: LEN[m.k](m) }; z += q.L; return q; }); const z0 = S.path[0].z0, z1 = z, d = this.d = (x, z) => Math.max(Math.abs(x) - HW - 1.6, z0 - 1.6 - z, z - z1 - 10); S.z0 = z0; S.z1 = z1; const size = Math.max(200, z1 - z0 + 150); S.field(size, 360, (x, z) => around(d(x, z), x, z), { ao: .1 }); S.C.at ||= [0, z0 + 2.4, 0]; this.bound = (S, P, V) => { if (P.x < -HW + .4) P.x = -HW + .4; if (P.x > HW - .4) P.x = HW - .4; if (P.z < z0 + .4) P.z = z0 + .4; if (P.z > z1 + 9) P.z = z1 + 9; }; },
    // put back on the last ledge you stood on
    live(S) { const p = S.g.player, P = p.pos; if (p.onGround && P.y > 0 && !S.away) S.reach = Math.max(S.reach ?? -1e9, P.z); },
    lay(S, C, A) { S.spot = () => { const m = S.path.filter(m => m.k === 'ledge' && m.z0 < (S.reach ?? -1e9) - .2).at(-1) || S.path[0]; return { x: 0, y: TOP, z: m.z0 + Math.min(2.4, m.L / 2), yaw: 0 }; }; hall(S, A, C); wild(S, A, this.d, (S.z1 - S.z0) / 2 + 40, 150, rng((C.seed || 3) + 50)); },
  },
  // a round tower that fills up floor by floor
  tower: {
    ground(S) { S.field(180, 260, (x, z) => around(hyp(x, z) - 12.5, x, z), { ao: .1 }); this.bound = circle(10.4); },
    lay(S, C, A) {
      const r = rng(31), H = 7, n = C.floors || 4, R = 11.4; A.slab(0, 0, 26, 26, FL, { h: 1.4, ghost: 0 }); S.floors = [];
      // the wall, in twenty-four flat pieces, open at the top
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, x = S0(a) * (R + .6), z = C0(a) * (R + .6), h = FL + H * n + 5 + (i % 3 === 0 ? r() * 2.4 : 0); A.wall(x, z, 3.36, 1.2, FL - .5, h, { ry: a }); if (i % 2) for (let k = 0; k < n; k++) if (r() < .6) A.vine(S0(a) * (R - .08), FL + H * (k + 1) + 3 + r() * 2, C0(a) * (R - .08), 1.6 + r() * 2.6); if (i % 4 === 2) A.banner(S0(a) * (R - .1), FL + H * 2 + 2.5 + (i % 8 === 2 ? H : 0), C0(a) * (R - .1), 1.6, 3.6, a + PI, i % 8 === 2 ? ST.red : ST.teal); }
      // floors: a ledge along part of the wall, a wheel on each
      for (let f = 1; f <= n; f++) { const y = FL + H * f - .35, a0 = f * 2.2; for (let i = 0; i < 5; i++) { const a = a0 + i * .30, x = S0(a) * 8.8, z = C0(a) * 8.8; A.slab(x, z, 3.0, 4.4, y, { h: .7, ry: a, trim: i % 2 ? 0 : 1 }); A.k.tube([[S0(a) * 10.9, y - 2.4, C0(a) * 10.9], [S0(a) * 9.6, y - 1.6, C0(a) * 9.6], [S0(a) * 8.0, y - .6, C0(a) * 8.0]], .16, ST.w, { sway: 1, seg: 8, sides: 6 }); } S.floors.push({ y, a0, a1: a0 + 1.2 }); if (f < n) { const a = a0 + 1.32, x = S0(a) * 10.5, z = C0(a) * 10.5; S.wheel(x, y, z, a + PI, 'Turn', w => { w.u.on = false; S.baseTo = H * f; S.g.audio.crash(); S.g.stat('valves'); S.g.ui.pop('The tower fills up'); }); S.wheels.at(-1).f = f; } }
      S.raft(S0(1.2) * 4, C0(1.2) * 4, { y0: -5.6 }); for (let k = 0; k < 3; k++) spout(S, A, S0(k * 2.1 + .7) * (R - .1), FL + H * n - 3 - k * 5, C0(k * 2.1 + .7) * (R - .1), k * 2.1 + .7 + PI, 1.7, 40); for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 5 + r() * 5; r() < .6 ? A.coral(S0(a) * d, FL, C0(a) * d, .7 + r() * .7) : A.weed(S0(a) * d, FL, C0(a) * d, 2 + r() * 2); } const top = S.floors.at(-1); S.topY = top.y;
      if (C.jelly) for (let k = 0; k < C.jelly; k++) { const a = r() * TAU, d = 1 + r() * 6; if (hyp(S0(a) * d, C0(a) * d + 3) < 4.4) continue; S.jelly(S0(a) * d, C0(a) * d, { d: 1.2 + r() * 3, R: 2 + r() * 2, sp: .35 + r() * .3 }); } wild(S, A, (x, z) => hyp(x, z) - 14, 60, 60, r);
    },
  },
  // the crab wash: a square with a drain in every corner
  wash: {
    ground(S) { S.field(180, 260, (x, z) => around(Math.max(Math.abs(x), Math.abs(z)) - 17.5, x, z), { ao: .1 }); this.bound = (S, P) => { P.x = clamp(P.x, -15.4, 15.4); P.z = clamp(P.z, -15.4, 15.4); }; },
    lay(S, C, A) {
      const r = rng(8), R = 16; A.slab(0, 0, 32, 32, FL, { h: 1.2 }); for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) S.drain(x, z); A.slab(0, 0, 5.4, 5.4, FL + 2.2, { h: 2.4, trim: 1 }); A.steps(0, 4.6, 2.6, FL, FL + 2.2, 2, 3.8); A.steps(0, -4.6, 2.6, FL, FL + 2.2, 0, 3.8); const b = new THREE.Mesh(shape3('bell'), stoneMat); b.position.set(0, FL + 5.4, 0); b.castShadow = true; S.root.add(b); for (const s of [-1, 1]) A.k.tube([[s * 2.2, FL + 2.2, 0], [s * 2.1, FL + 6, 0], [s * 1.2, FL + 7.9, 0], [0, FL + 8.1, 0]], .15, ST.w, { sway: 1, seg: 14, sides: 8 }), S.solids.cyl(new THREE.Matrix4().makeTranslation(s * 2.2, FL + 4, 0), .2, 3.6, 'rail');
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; for (let k = 0; k < 4; k++) { const t = (k - 1.5) * 8.2, x = S0(a) * (R + .8) + C0(a) * t, z = C0(a) * (R + .8) - S0(a) * t, h = 3.4 + r() * 2.4; A.wall(x, z, 8.24, 1.4, FL - .5, h, { ry: a }); if (r() < .7) for (let q = 0; q < 3; q++) A.vine(x - S0(a) * .78 + C0(a) * (r() - .5) * 7, h, z - C0(a) * .78 - S0(a) * (r() - .5) * 7, 2 + r() * 3); } spout(S, A, S0(a) * R, 1.2, C0(a) * R, a + PI, 2.2); for (const t of [-5.4, 5.4]) A.col(S0(a) * 14.4 + C0(a) * t, C0(a) * 14.4 - S0(a) * t, FL, 9, { r: .5, broken: r() < .4 }); }
      for (let i = 0; i < 18; i++) { const a = r() * TAU, d = 13 + r() * 2.2; A.coral(clamp(S0(a) * d * 1.2, -15, 15), FL, clamp(C0(a) * d * 1.2, -15, 15), .7 + r() * .7); } wild(S, A, (x, z) => Math.max(Math.abs(x), Math.abs(z)) - 18, 60, 60, r);
    },
  },
  // three heavy stones and three places for them
  stones: {
    ground(S) { S.field(190, 280, (x, z) => around(Math.max(Math.abs(x) - 14.6, Math.abs(z) - 17.6), x, z), { ao: .1 }); this.bound = (S, P) => { P.x = clamp(P.x, -13.4, 13.4); P.z = clamp(P.z, -16.4, 25); if (P.z > 16.2) P.x = clamp(P.x, -2.4, 2.4); }; },
    lay(S, C, A) {
      const r = rng(17); A.slab(0, 0, 29, 34, FL, { h: 1.2 }); const W = (x, z, w, d, h, o) => A.wall(x, z, w, d, FL - .5, h, o);
      W(-14.4, 0, 1.4, 34, 4.6); W(14.4, 0, 1.4, 34, 4.2); W(0, -17.2, 30, 1.4, 4.8); for (const s of [-1, 1]) W(s * 8.6, 17.2, 13, 1.4, 4.8); A.wall(0, 17.2, 4.3, 1.4, -1.9, 4.8); S.gate(0, 17.2, { when: () => S.plates.every(p => p.c), w: 4.2 }); A.slab(0, 22.4, 6.4, 9, FL, { h: 1 }); for (const s of [-1, 1]) W(s * 3.7, 22.4, 1, 9, 3.4); W(0, 27.4, 8.4, 1, 4.4);
      // low walls: the stones float over them, and so do you
      W(-4.6, -1, .9, 19, -2.2, { cap: 1 }); W(5.2, 5, .9, 17, -2.0, { cap: 1 }); W(-9.4, 3, 8.6, .9, -2.4, { cap: 1 }); W(9.8, -4.4, 8.2, .9, -2.2, { cap: 1 }); A.slab(0, -14, 10, 4.6, FL + 1.1, { h: 1.3, trim: 1 }); A.steps(0, -10.8, 4, FL, FL + 1.1, 2, 1.8);
      S.plate(-9.8, 11); S.plate(10.0, 11.4); S.plate(0.3, 9.6); S.cube(-9.6, -9.6); S.cube(9.8, -11); S.cube(.4, -5);
      for (const [x, z] of [[-13, -8], [-13, 8], [13, -1], [13, 12]]) { A.col(x, z, FL, 9.6, { r: .5 }); } for (let i = 0; i < 26; i++) { const s = r() < .5 ? -1 : 1, x = s * (12.4 + r() * 1.1), z = (r() - .5) * 31; r() < .6 ? A.coral(x, FL, z, .7 + r() * .7) : A.weed(x, FL, z, 2 + r() * 2.4); } for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1; A.vine(s * 13.66, 4.4, -15 + i * 2.3, 2 + r() * 3.5); } spout(S, A, -13.6, 2.4, -4, PI / 2, 1.8); spout(S, A, 13.6, 2.2, 6, -PI / 2, 1.8); lilies(S, [[-2, 3], [8, 0], [-11, -4, 1], [2.5, 14], [11, 6, 1]], r); A.idol(-3.6, FL, 14.4, PI - .4, .8); A.idol(3.9, FL, 14.4, PI + .4, .8); wild(S, A, (x, z) => Math.max(Math.abs(x) - 15, Math.abs(z) - 18), 64, 70, r);
    },
  },
  // a court with holes in the floor: when the tide comes in underneath, it comes up through them
  blow: {
    JETS: [[0, -12], [-11, -3], [11, -3], [-8, 10], [8, 10], [0, 2]],
    ground(S) { S.field(200, 300, (x, z) => { const d = Math.max(hyp(x, z) - 23, 0); return d <= 0 ? -5.4 : around(d, x, z) + 1.2 * smooth(0, 6, d); }, { ao: .1 }); this.bound = circle(21.4); },
    lay(S, C, A) {
      const r = rng(12), Y = .6; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = i * 5, z = j * 5; if (hyp(x, z) > 22.5) continue; A.slab(x, z, 5.02, 5.02, Y, { h: 1.2, c: (i + j) & 1 ? ST.a : ST.w }); } for (const [x, z] of this.JETS) S.jet(x, z, Y, { h: 13, v: 21 });
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, h = 5 + r() * 3; A.wall(S0(a) * 23, C0(a) * 23, 7.4, 1.4, -2, i % 5 === 2 ? 2.2 : h, { ry: a }); if (i % 5 !== 2 && r() < .8) for (let k = 0; k < 3; k++) A.vine(S0(a + (r() - .5) * .24) * 22.2, h - .1, C0(a + (r() - .5) * .24) * 22.2, 1.6 + r() * 3); } for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; A.col(S0(a) * 18.6, C0(a) * 18.6, Y, 7.4, { broken: i % 3 === 1, r: .6 }); }
      for (const [x, z, h, y] of C.posts || []) { A.slab(x, z, 4.4, 4.4, h, { h: h + .4, trim: 1, c: ST.w }); } for (let i = 0; i < 9; i++) { const a = r() * TAU; A.urn(S0(a) * 20.4, Y, C0(a) * 20.4, 1); } wild(S, A, (x, z) => hyp(x, z) - 24, 60, 70, r);
    },
  },
  // six fires: three the sea can reach, three it cannot
  fires: {
    LOW: [[-10, -4], [10, -2], [0, 10]], HIGH: [[-11, 9], [11.5, 9.5], [0, -11.5]],
    ground(S) { S.field(180, 260, (x, z) => around(hyp(x, z) - 19, x, z), { ao: .1 }); this.bound = circle(17); },
    lay(S, C, A) {
      const r = rng(23); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (hyp(i, j) < 4.9) A.slab(i * 4.4, j * 4.4, 4.42, 4.42, FL, { h: 1.2, c: (i + j) & 1 ? ST.a : ST.b }); for (const [x, z] of this.LOW) { A.slab(x, z, 3.2, 3.2, FL + .5, { h: .7, trim: 1 }); S.fire(x, z, FL + .5, { burn: C.burn1 }); } for (const [x, z] of this.HIGH) { A.slab(x, z, 4.6, 4.6, TOP, { h: 7, trim: 1 }); S.fire(x, z, TOP, { burn: C.burn }); for (const [a, b] of [[-1, -1], [1, 1]]) A.vine(x + a * 2.34, TOP, z + b * 1.4, 2.4); }
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, h = 3.6 + r() * 2.6; A.wall(S0(a) * 18.7, C0(a) * 18.7, 6.7, 1.4, FL - .5, h, { ry: a }); if (r() < .7) for (let k = 0; k < 3; k++) A.vine(S0(a + (r() - .5) * .26) * 17.9, h - .1, C0(a + (r() - .5) * .26) * 17.9, 2 + r() * 4); if (i % 6 === 1) spout(S, A, S0(a) * 17.9, 1.6, C0(a) * 17.9, a + PI, 2); } for (let i = 0; i < 8; i++) { const a = (i + .3) / 8 * TAU; A.col(S0(a) * 15, C0(a) * 15, FL, 10, { r: .5, broken: i % 3 === 0 }); } A.slab(0, 0, 4, 4, FL + .35, { h: .5, trim: 1 }); A.idol(0, FL + .35, 0, PI, 1.1); for (let i = 0; i < 20; i++) { const a = r() * TAU, d = 15.6 + r() * 1.6; A.coral(S0(a) * d, FL, C0(a) * d, .7 + r() * .6); } lilies(S, [[-4, 5], [5, 5, 1], [-6, -9], [6, -7], [-13, 2, 1]], r); if (C.jelly) for (let i = 0; i < C.jelly; i++) { const a = r() * TAU, d = 3 + r() * 10; if (hyp(S0(a) * d, C0(a) * d + 5) < 5.2) continue; S.jelly(S0(a) * d, C0(a) * d, { R: 2.4, sp: .45, d: 1.1 + r() * 1.4 }); } wild(S, A, (x, z) => hyp(x, z) - 20, 60, 60, r);
    },
  },
  // the well: climb faster than the water
  well: {
    ground(S) { S.field(160, 220, (x, z) => around(hyp(x, z) - 13.5, x, z), { ao: .1 }); this.bound = circle(11.4); },
    lay(S, C, A) {
      const r = rng(60), n = C.steps || 34, R = 12.4; S.steps1 = []; A.slab(0, 0, 28, 28, FL, { h: 1.4 }); const H = FL + 3 + n * 1.62; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; A.wall(S0(a) * (R + .6), C0(a) * (R + .6), 3.32, 1.2, FL - .5, H + 4 + r() * 2, { ry: a }); for (let k = 0; k < 7; k++) if (r() < .30) A.vine(S0(a) * (R - .08), FL + 6 + k * 8 + r() * 3, C0(a) * (R - .08), 1.6 + r() * 3); if (i % 5 === 1) for (let k = 0; k < 4; k++) A.banner(S0(a) * (R - .1), FL + 9 + k * 14, C0(a) * (R - .1), 1.6, 4, a + PI, k % 2 ? ST.red : ST.teal); }
      A.k.lathe([[1.5, 0], [1.3, H + 6]], 0, FL, 0, ST.a, { seg: 24 }); S.solids.cyl(new THREE.Matrix4().makeTranslation(0, FL + (H + 6) / 2, 0), 1.45, H + 6, 'stone'); for (let k = 0; k < H / 7; k++) A.k.torus(1.52, .12, 0, FL + 3 + k * 7, 0, ST.gold, { sway: 1, rx: PI / 2, seg: 30, sides: 8, glow: .2 });
      let a = 0, y = FL; for (let i = 0; i < n; i++) { const big = i % 9 === 8; a += big ? .62 : .60 + r() * .06; y += 1.62; const d = 7.6, x = S0(a) * d, z = C0(a) * d; const k = big ? 's' : i > 6 && i % 9 === 4 ? 'j' : i > 14 && i % 9 === 6 ? 'c' : 's'; const q = { a, y, x, z, k, i }; S.steps1.push(q); if (k === 'c') { const m = new THREE.Mesh(shape3('basket'), stoneMat); m.scale.set(1, .5, 1); q.M = S.mover(m, 2.9, .4, 2.9, () => [x, q.y - .2 - (q.fall || 0), z], { tag: 'raft', oy: .2 }); q.fall = 0; } else A.slab(x, z, big ? 5 : 3.2, big ? 5 : 3.2, y, { h: .6, ry: a, trim: 1, c: big ? ST.w : ST.a }); if (k === 'j') S.put(['shield', 'speed', 'heart'][(i / 9 | 0) % 3], x, z, y - .2); if (!big || i > n - 3) continue; }
      S.topY = y; const e = S.steps1.at(-1); A.arch(S0(e.a) * 10.6, C0(e.a) * 10.6, 3, y, 2.6, { ry: e.a, top: 1 }); for (let i = 0; i < 26; i++) { const q = r() * TAU, d = 2.6 + r() * 8.6; S.jelly(S0(q) * d, C0(q) * d, { d: .7 + r() * 1.4, R: 1.4, sp: .5, fl: -90 }); } for (let k = 0; k < 4; k++) spout(S, A, S0(k * 1.6 + .2) * (R - .1), H - 4 - k * 11, C0(k * 1.6 + .2) * (R - .1), k * 1.6 + .2 + PI, 1.8, 60);
    },
  },
  // islands in the sky, and rain that falls up
  rain: {
    sky: 1,
    ground(S) { S.ground = nowhere(-90); S.swims = 0; S.half = 400; const r = rng(7); S.isl = []; let a = 0, y = 2; for (let i = 0; i < 10; i++) { S.isl.push({ x: S0(a) * 15, y, z: C0(a) * 15, r: i === 9 ? 5.4 : 3.6 + r() * .5 }); a += .92; y += i < 2 ? 5.4 : 6.6; } S.lights = []; S.isl.forEach((q, i) => { if (i) S.lights.push([q.x, q.y + 1.5, q.z]); if (i < 9) { const n = S.isl[i + 1]; S.lights.push([lerp(q.x, n.x, .12), q.y + 9.6, lerp(q.z, n.z, .12)]); } }); S.lights.push([S.isl[9].x, S.isl[9].y + 4.6, S.isl[9].z]); S.C.at = [S.isl[0].x, S.isl[0].z - 1.6, .92 / 2 + PI / 2, S.isl[0].y]; this.bound = (S, P, V) => { const d = hyp(P.x, P.z); if (d > 60) { P.x *= 60 / d; P.z *= 60 / d; } }; },
    lay(S, C, A) {
      const r = rng(19); S.isl.forEach((q, i) => { const R = q.r, big = i === 9; A.k.lathe([[0, 0], [R - .1, 0], [R + .16, -.22], [R + .1, -.7], [R * .92, -1.0], [R * .72, -2.4], [R * .42, -4.2 - r()], [.3, -6 - r() * 2], [0, -6.4 - r() * 2]].reverse(), q.x, q.y, q.z, (x, y, z) => (y > -.24 ? (hyp(x, z) > R - .5 ? ST.w : ST.a) : y > -1 ? ST.w : ['#a89a80', '#8b8272'][(S0(x * 3 + z * 2) + 1.2) | 0] || '#a89a80'), { seg: 30, sway: 1, j: .06 }); S.solids.cyl(new THREE.Matrix4().makeTranslation(q.x, q.y - 1.5, q.z), R, 3, 'stone'); const n = S.isl[i + 1]; if (!big) S.jet(q.x, q.z, q.y, { h: 12, v: 22, L: .9 }); for (let k = 0; k < 7; k++) { const a = r() * TAU; A.vine(q.x + S0(a) * (R + .1), q.y - .1, q.z + C0(a) * (R + .1), 1.4 + r() * 3.6); } const back = n ? Math.atan2(q.x - n.x, q.z - n.z) : 0; for (let k = 0; k < 3; k++) { const a = back + (k - 1) * .7, d = R - .75; k === 1 && i % 3 === 1 ? A.col(q.x + S0(a) * d, q.z + C0(a) * d, q.y, 3.2, { r: .34, broken: 1 }) : A.bush(q.x + S0(a) * d, q.y, q.z + C0(a) * d, .7 + r() * .4); } if (big) { A.idol(q.x + 2.6, q.y, q.z + 2.6, Math.atan2(-2.6, -2.6), 1.1); A.idol(q.x - 2.6, q.y, q.z + 2.6, Math.atan2(2.6, -2.6), 1.1); const b = new THREE.Mesh(shape3('bell'), stoneMat); b.position.set(q.x, q.y + 5.2, q.z); b.castShadow = true; S.root.add(b); for (const s of [-1, 1]) A.k.tube([[q.x + s * 2.0, q.y, q.z], [q.x + s * 2.0, q.y + 5.4, q.z], [q.x + s * 1.1, q.y + 7.6, q.z], [q.x, q.y + 7.9, q.z]], .15, ST.w, { sway: 1, seg: 14, sides: 8 }); } });
      for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 34 + r() * 46, y = -2 + r() * 62, s = 1.2 + r() * 2.6; A.k.lathe([[0, 0], [s, 0], [s * 1.05, -.3], [s * .8, -1.2], [s * .3, -2.6 * s * .5], [0, -3 * s * .6]].reverse(), S0(a) * d, y, C0(a) * d, (x, y) => (y > -.2 ? '#7fae5c' : '#a89a80'), { seg: 14, sway: 1, j: .06 }); if (r() < .6) A.bush(S0(a) * d, y, C0(a) * d, s * .7); }
    },
    live(S, dt) { const g = S.g, c = g.cam.position, r = Math.random; for (let k = 0; k < 4; k++) if (r() < dt * 40) { const x = c.x + (r() - .5) * 44, z = c.z + (r() - .5) * 44; g.fx.add(x, c.y - 14 + r() * 14, z, { shape: 'dot', size: .05 + r() * .05, life: 1.6, color: '#d8f6ff', glow: .5, a: .85, v: [0, 13 + r() * 5, 0], g: 0, fade: 3 }); } },
  },
  // where the Tide Keeper stands
  court: {
    ground(S) { S.field(190, 280, (x, z) => around(hyp(x, z) - 25, x, z), { ao: .1 }); this.bound = circle(23); },
    lay(S, C, A) {
      const r = rng(61); for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (hyp(i, j) < 5.6) A.slab(i * 4.8, j * 4.8, 4.82, 4.82, FL, { h: 1.2, c: (i + j) & 1 ? ST.a : ST.w }); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, h = 4 + r() * 3; A.wall(S0(a) * 24.8, C0(a) * 24.8, 6.7, 1.4, FL - .5, h, { ry: a }); if (r() < .6) for (let k = 0; k < 3; k++) A.vine(S0(a + (r() - .5) * .22) * 24, h - .1, C0(a + (r() - .5) * .22) * 24, 2 + r() * 4); if (i % 6 === 3) spout(S, A, S0(a) * 24, 2, C0(a) * 24, a + PI, 2.4); if (i % 6 === 0) A.banner(S0(a) * 24, h - .4, C0(a) * 24, 2, 5, a + PI, ST.red); } for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, x = S0(a) * 16, z = C0(a) * 16; A.slab(x, z, 4.2, 4.2, TOP, { h: 7, trim: 1, ry: a }); A.col(S0(a) * 23.2, C0(a) * 23.2, FL, 12, { r: .6, broken: i % 2 }); for (const s of [-1, 1]) A.vine(x + C0(a) * s * 1.6 - S0(a) * 2.16, TOP, z - S0(a) * s * 1.6 - C0(a) * 2.16, 2.6); } for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 21.6 + r() * 1.6; A.coral(S0(a) * d, FL, C0(a) * d, .8 + r() * .8); } wild(S, A, (x, z) => hyp(x, z) - 26, 64, 60, r);
    },
  },
};
export { hall, wild, around, lilies, spout };
