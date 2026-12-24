// The places you visit on foot in the frozen sea: how the ground lies and what stands on it.
import * as THREE from 'three';
import { makeNoise, rng, lerp, clamp, smooth, TAU, pick } from './core.js';
import { shape, iceMat, puffinShape, waveBack, waveWall } from './icekit.js';
import { solidMat, clothMat } from './flora.js';
import { hull, lamp, PAL, Duo } from './props.js';
import { model } from './kit.js';

const PI = Math.PI, N = makeNoise(4171), hyp = Math.hypot, S0 = Math.sin, C0 = Math.cos;
const dune = (x, z) => N.fbm(x * .018, z * .018, 4) * 2.2 + N.fbm(x * .085, z * .085, 3) * .30, ripple = (x, z) => N.fbm(x * .11, z * .11, 3) * .16;
// keep the player inside a circle, or inside a winding lane
export const circle = R => (S, P, V) => { const r = hyp(P.x, P.z); if (r > R) { const x = P.x / r, z = P.z / r, u = V.x * x + V.z * z; P.x = x * R; P.z = z * R; if (u > 0) { V.x -= x * u; V.z -= z * u; } } };
export const lane = (cx, w, z0, z1) => (S, P, V) => { const c = cx(P.z), W = typeof w === 'function' ? w(P.z) : w, d = P.x - c; if (Math.abs(d) > W) { P.x = c + Math.sign(d) * W; if (V.x * d > 0) V.x = 0; } if (P.z < z0) { P.z = z0; V.z = Math.max(0, V.z); } if (P.z > z1) { P.z = z1; V.z = Math.min(0, V.z); } };
// the frozen waves that caught the ship: which one, where, turned how, how big, how high
const CAUGHT = [[0, -6.5, 2, -PI / 2, .72, -.5], [0, 6.5, 2, PI / 2, .72, -.5], [2, 0, 33, PI, .8, -1]];
const wave = (S, k, x, z, yaw, s = 1, sink = 1.4) => S.prop(shape('wave' + k), x, z, { yaw, s, sink, mat: iceMat, ghost: 1 });
// frozen breakers and icebergs all the way round, with giants behind them
function around(S, R, n, seed, o = {}) {
  const r = rng(seed); for (let i = 0; i < n; i++) { const a = (i + r() * .5) / n * TAU; if (o.skip?.(a)) continue; const d = R + r() * 5; if (r() < .72) wave(S, (r() * 3) | 0, S0(a) * d, C0(a) * d, a + PI + (r() - .5) * .3, .85 + r() * .55, 1.6); else S.prop(shape('berg'), S0(a) * d, C0(a) * d, { yaw: r() * TAU, s: 3 + r() * 3, sink: 1, mat: iceMat, ghost: 1 }); }
  for (let i = 0; i < (o.big ?? 9); i++) { const a = (i + r() * .6) / (o.big ?? 9) * TAU + .3; if (o.skip2?.(a)) continue; const d = R * 1.9 + 26 + r() * 20; wave(S, i % 2 ? 2 : 0, S0(a) * d, C0(a) * d, a + PI + (r() - .5) * .5, 2.6 + r() * 1.4, 6); }
}
const spikes = (S, x, z, r, s = 1) => S.prop(shape(r() < .5 ? 'spikes0' : 'spikes1'), x, z, { yaw: r() * TAU, s: s * (.8 + r() * .5), mat: iceMat });
// a round arena of `R` metres with banks of snow about it
const bowl = (R, o = {}) => (x, z) => { const r = hyp(x, z), k = smooth(R - 1, R + 8, r); return (o.h ? o.h(x, z, r) : ripple(x, z) * .5) * (1 - k) + k * (4.6 + dune(x, z) * 1.1) + smooth(R + 14, R + 60, r) * 15; };
export const captainShape = model(k => { k.at(0, 0, 0, 0, k => { for (const f of [k => k.ball(.27, .33, .25, 0, .34, 0, (x, y, z) => (z > .06 && Math.abs(x) < .19 && y < .22 ? '#ffffff' : '#1d2733'), { seg: 24, j: 0 }), k => k.ball(.20, .19, .19, 0, .74, .03, (x, y, z) => (z > .05 && y < .08 ? '#ffffff' : '#1d2733'), { seg: 22, j: 0 }), k => k.ball(.058, .09, .155, 0, .72, .24, (x, y, z) => (z > .05 ? '#ffb23e' : '#ff8a2a'), { seg: 14, j: 0 })]) f(k); for (const s of [-1, 1]) { k.ball(.040, .045, .03, s * .125, .80, .155, '#fff', { seg: 12 }); k.ball(.024, .028, .02, s * .130, .80, .178, '#10161d', { seg: 10 }); k.ball(.07, .22, .13, s * .27, .36, -.02, '#1d2733', { seg: 14, rz: s * .25 }); k.ball(.085, .03, .12, s * .11, .025, .08, '#ff8a2a', { seg: 12 }); } k.torus(.175, .055, 0, .585, .02, '#e8604c', { rx: PI / 2, seg: 22 }); k.box(.09, .26, .035, .10, .36, .21, '#e8604c', { rz: -.15, b: .015 }); k.cyl(.23, .18, .11, 0, .915, 0, '#24355c', { seg: 22 }); k.ball(.235, .06, .235, 0, 1.02, 0, '#24355c', { seg: 22, half: 1 }); k.torus(.185, .018, 0, .935, 0, '#eab54e', { rx: PI / 2, seg: 24, sides: 6 }); k.ball(.13, .018, .11, 0, .915, .17, '#141f36', { seg: 14 }); k.ball(.045, .045, .02, 0, .975, .20, '#ffd34d', { seg: 10, glow: .4 }); k.ball(.10, .06, .14, 0, .14, -.24, '#1d2733', { seg: 10, rx: .4 }); }); }, 7); captainShape.userData.shared = 1;
export const captain = (S, x, z, yaw, s = 2.1) => { const m = new THREE.Mesh(captainShape, solidMat); m.position.set(x, S.ground.at(x, z), z); m.rotation.y = yaw; m.scale.setScalar(s); m.castShadow = true; S.root.add(m); S.box(x, m.position.y + .8, z, .9, 1.7, .9, 'rail'); const t0 = S.bobs ||= []; t0.push([m, m.position.y, yaw]); return m; };

// ---- sliding rooms: # is ice you cannot pass, . is ice you slide on. S is where you come in, E where you go out (top row is the far side) ----
export const ROOMS = [];

export const MAPS = {
  // 37: the beach where it all stopped. A frozen river, cracks to jump, a hill to slide down.
  shore: {
    cx: z => 7.5 * S0(z * .036 + .5) * smooth(-92, -60, z), gaps: [[-7, 2.5], [3.5, 3.0], [14.5, 3.5]],
    ground(S) {
      const cx = this.cx, G = this.gaps; S.water = -.8; S.field(250, 401, (x, z) => { const d = Math.abs(x - cx(z)), w = z < -56 ? lerp(17, 9, smooth(-84, -56, z)) : z > 86 ? lerp(9, 17, smooth(86, 100, z)) : 9; let h = z < -52 ? lerp(1.3, 0, smooth(-60, -52, z)) : z < 22 ? 0 : z < 46 ? lerp(0, 9, smooth(21, 47, z)) : z < 53 ? 9 : lerp(9, 0, clamp((z - 53) / 36)); h += ripple(x, z) * (z < -54 || z > 92 || z > 22 && z < 50 ? 1 : .12); for (const [c, q] of G) if (Math.abs(z - c - S0(x * .5 + c) * .35) < q / 2 && d < 13) h = -5; const k = smooth(w, w + 7, d); return h * (1 - k * .5) + k * (4.4 + dune(x, z)) + smooth(26, 70, d) * 14 + smooth(108, 124, Math.abs(z + 2)) * 9; },
        { mask: (x, z, h, ny) => { const d = Math.abs(x - cx(z)); let s = 1; if (z > -54 && z < 20) s = smooth(5.8, 8.4, d + N.n2(x * .2, z * .2) * 1.2); if (z > 47 && z < 94) s = smooth(4.4, 6.6, d + N.n2(x * .2, z * .2)); return [s, 0, 0, 0]; } }); this.bound = lane(cx, z => (z < -60 || z > 90 ? 15 : 10.5), -96, 112);
    },
    lay(S) {
      const cx = this.cx, r = rng(12); for (let i = 0; i < 9; i++) { const z = -86 + i * 24, s = i % 2 ? 1 : -1; wave(S, i % 3, cx(z) + s * (21 + r() * 5), z, -s * PI / 2 + (r() - .5) * .3, .9 + r() * .4); wave(S, (i + 1) % 3, cx(z) - s * (29 + r() * 9), z + 9, s * PI / 2 + (r() - .5) * .4, 1.2 + r() * .5); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) wave(S, 2, s * (86 + r() * 20), -90 + i * 62, -s * PI / 2, 2.8 + r(), 7); wave(S, 2, 6, 176, PI, 3.4, 9); wave(S, 0, -52, 150, PI - .5, 2.6, 7);
      for (let i = 0; i < 26; i++) { const z = -50 + r() * 150, s = r() < .5 ? -1 : 1; if (z > 20 && z < 52) continue; const x = cx(z) + s * (8.8 + r() * 1.6); spikes(S, x, z, r, .75); } for (const [x, z] of [[-9, -82], [10, -74]]) S.prop(shape('kelp'), x, z, { yaw: x }); S.prop(shape('snowman'), 6.5, -84, { yaw: 2.6 }); S.prop(shape('igloo'), cx(103) - 4, 104, { yaw: PI - .35, s: 1.15 }); S.prop(shape('lampost'), cx(98) + 3.4, 98.5, { yaw: 1.2, tag: 'rail' }); S.prop(shape('flag'), cx(53) - 6, 51, { mat: clothMat, ghost: 1 }); S.prop(shape('flagB'), cx(53) + 5, 51, { mat: clothMat, ghost: 1, yaw: .3 });
      captain(S, cx(98), 100, PI); for (const [x, z] of [[-3, 104], [3.4, 105], [5.4, 102.5]]) S.bird(cx(100) + x, z, { free: 1 });
      S.talker('cap', { name: 'Captain Pok', x: cx(98), z: 100, eye: 1.9, size: 1.2, r: 3.6 }, () => ['Mind the ice, landlubber. And the crabs. And the walrus.']);
    },
  },
  // 39: a lake with a skin of ice
  pond: {
    ground(S, C) { const R = C.R || 21, isl = C.isles || [[0, 0, 3.6]]; S.water = -.62; const b = bowl(R + 7); S.field(230, 384, (x, z) => { const r = hyp(x, z); let h = b(x, z) + .1; const e = R + N.n2(S0(Math.atan2(x, z)) * 2 + 4, C0(Math.atan2(x, z)) * 2) * 1.1; h = lerp(-4, h, smooth(e - .8, e + .5, r)); for (const [a, c, q] of isl) { const d = hyp(x - a, z - c); h = Math.max(h, lerp(.35, -4, smooth(q - .5, q + .9, d))); } return h; }, { mask: () => [1, 0, 0, 0] }); this.bound = circle(R + 7.5); },
    lay(S, C) { const R = C.R || 21, r = rng(5); around(S, R + 16, 13, 31); for (let i = 0; i < 22; i++) { const a = r() * TAU, d = R + 2.5 + r() * 5; if (Math.abs(((a + PI) % TAU) - PI) < .35) continue; r() < .6 ? spikes(S, S0(a) * d, C0(a) * d, r, .7) : S.prop(shape('kelp'), S0(a) * d, C0(a) * d, { yaw: r() * 6, s: .8 }); } S.prop(shape('lampost'), .4, 1.6, { tag: 'rail' }); },
  },
  // 40: walls of snow and a clear field of fire
  forts: {
    FORTS: [[-6.5, -13, 0, 1], [6.5, -13, 0, 1], [-14, 3, 0], [0, 7, 0], [14, 3, 0], [-8, 16, 0], [8, 16, 0]],
    ground(S) { S.field(210, 300, bowl(27, { h: (x, z) => ripple(x, z) }), { mask: (x, z) => [smooth(.05, .5, N.fbm(x * .06 + 3, z * .06, 3) + .42) * .4 + .6, 0, 0, 0] }); this.bound = circle(26); },
    lay(S) { const r = rng(8); around(S, 36, 12, 5); for (const [x, z, yaw, mine] of this.FORTS) { S.prop(shape('fort'), x, z, { yaw }); if (!mine) { const s = S.build(k => k.box(4.6, .62, 1.7, 0, 0, 0, '#eef6fb', { b: .2, hit: 1, tag: 'fortstep' })); s.position.set(0, 0, 0); s.geometry.translate(x, S.ground.at(x, z) - .02, z + 1.3); S.solids.remove(S.solids.all.at(-1)); S.box(x, S.ground.at(x, z) + .29, z + 1.3, 4.6, .62, 1.7, 'fortstep'); } } for (const [x, z] of [[-19, -9], [19, -12], [-21, 12], [21, 11], [0, 22]]) S.prop(shape('snowman'), x, z, { yaw: Math.atan2(-x, -z) }); for (let i = 0; i < 12; i++) { const a = r() * TAU; spikes(S, S0(a) * 25, C0(a) * 25, r, .8); } for (const x of [-9, 9]) S.prop(shape('flag'), x, 19, { mat: clothMat, ghost: 1 }); for (const x of [-10.5, 10.5]) S.prop(shape('flagB'), x, -14, { mat: clothMat, ghost: 1 }); },
  },
  // 42: puffins, a pen, and a lot of room to run the wrong way
  pen: {
    P: { x: 0, z: 18, r: 5.4 },
    ground(S) { S.field(220, 320, bowl(29, { h: (x, z) => ripple(x, z) }), { mask: (x, z) => { const a = smooth(5, 7.5, hyp(x + 10, z + 4) + N.n2(x * .3, z * .3)), b = smooth(4, 6.5, hyp(x - 12, z - 2) + N.n2(x * .3 + 4, z * .3)); return [Math.min(a, b), 0, 0, 0]; } }); this.bound = circle(28); },
    lay(S, C) {
      const r = rng(3), Q = this.P; around(S, 38, 12, 9); S.pen = { ...Q, gx: Q.x, gz: Q.z - Q.r - .6 }; const y = S.ground.at(Q.x, Q.z);
      S.build(k => { const n = 17, a0 = PI + .46, a1 = PI + TAU - .46; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), x = Q.x + S0(a) * Q.r, z = Q.z + C0(a) * Q.r, h = S.ground.at(x, z); k.cyl(.11, .13, 1.25, x, h - .15, z, '#7a5a40', { seg: 9, hit: 0 }); k.ball(.17, .08, .17, x, h + 1.10, z, '#ffffff', { seg: 10, half: 1 }); if (i < n) { const b = lerp(a0, a1, (i + 1) / n), X = Q.x + S0(b) * Q.r, Z = Q.z + C0(b) * Q.r, L = hyp(X - x, Z - z), yaw = Math.atan2(X - x, Z - z); for (const q of [.42, .82]) k.box(.07, .13, L + .1, (x + X) / 2, h + q, (z + Z) / 2, '#a9815a', { ry: yaw, b: .02, hit: 0 }); S.box((x + X) / 2, h + .55, (z + Z) / 2, .24, 1.3, L + .2, 'rail', yaw); } } for (const s of [-1, 1]) { const a = PI + s * .46, x = Q.x + S0(a) * Q.r, z = Q.z + C0(a) * Q.r; k.cyl(.15, .17, 2.6, x, y - .1, z, '#7a5a40', { seg: 10 }); lamp(k, x, y + 2.3, z, 1.2); } k.tube([[Q.x - 2.4, y + 2.5, Q.z - Q.r + .5], [Q.x, y + 2.05, Q.z - Q.r + .5], [Q.x + 2.4, y + 2.5, Q.z - Q.r + .5]], .035, PAL.rope, { seg: 12, sides: 5 }); });
      for (const [x, z] of [[-14, 10], [16, -8], [-4, -15], [19, 9]]) S.prop(shape('snowman'), x, z, { yaw: x }); for (const [x, z, yaw] of [[-18, -6, .5], [9, 10, 1.3], [8, -13, -.4]]) S.prop(shape('log'), x, z, { yaw, y: S.ground.at(x, z) + .4 }); for (let i = 0; i < 14; i++) { const a = r() * TAU; spikes(S, S0(a) * 27.5, C0(a) * 27.5, r, .7); } captain(S, Q.x + 7.4, Q.z - 4.6, PI + .7);
      const B = [[-12, -2], [-14, 1], [-9.5, -4], [13, 0], [11, -4], [4, -12], [-3, -9]]; for (const [x, z] of B) S.bird(x, z); if (C.gold) S.bird(-21, -9, { gold: 1, s: 1.6 });
    },
  },
  // 43: three rooms of clear ice. Once you start sliding you do not stop.
  maze: {
    cell: 2.5,
    ground(S, C) {
      const c = this.cell; let z = -30; S.rooms = C.rooms.map((R, i) => { const h = R.length, w = R[0].length, o = { R, w, h, x0: 0, z0: z, i }; const si = R[h - 1].indexOf('S'), ei = R[0].indexOf('E'); if (i) o.x0 = S.rooms0.x1 - (si + .5 - w / 2) * c; o.sx = o.x0 + (si + .5 - w / 2) * c; o.ex = o.x0 + (ei + .5 - w / 2) * c; o.z1 = z + h * c; S.rooms0 = { x1: o.ex }; z = o.z1 + 7.5; return o; }); S.exitZ = z; const L = S.rooms, last = L.at(-1), mid = L.reduce((a, o) => a + o.x0, 0) / L.length; S.midX = mid;
      const inside = (x, z) => { for (const o of L) if (Math.abs(x - o.x0) < o.w * c / 2 + .1 && z > o.z0 - .1 && z < o.z1 + .1) return o; return null; }; const near = (x, z) => { let d = 1e9; for (const o of L) { d = Math.min(d, Math.max(Math.abs(x - o.x0) - o.w * c / 2, Math.max(o.z0 - z, z - o.z1))); } d = Math.min(d, Math.max(Math.abs(x - L[0].sx) - 5, Math.max(-44 - z, z - L[0].z0))); d = Math.min(d, Math.max(Math.abs(x - last.ex) - 7, Math.max(last.z1 - z, z - last.z1 - 16))); for (const o of L) d = Math.min(d, Math.max(Math.abs(x - o.ex) - 3.2, Math.max(o.z1 - z, z - o.z1 - 7.6))); return d; }; S.nearRoom = near;
      S.field(230, 420, (x, z) => { const d = near(x, z), k = smooth(.6, 6.5, d); return (inside(x, z) ? 0 : .06 + ripple(x, z) * .5 * smooth(.4, 2, d < 0 ? -d : 0)) * (1 - k) + k * (3.8 + dune(x, z)) + smooth(20, 70, d) * 14; }, { mask: (x, z) => { const o = inside(x, z); return [o ? 0 : 1, o ? 1 : 0, o && (Math.floor((x - o.x0) / c + o.w / 2 + 50) + Math.floor((z - o.z0) / c + 50)) & 1 ? 1 : 0, 0]; } }); this.bound = (S, P, V) => { if (near(P.x, P.z) > 2.2) { const x0 = clamp(P.x, -200, 200), e = .4; const gx = near(x0 + e, P.z) - near(x0 - e, P.z), gz = near(x0, P.z + e) - near(x0, P.z - e), l = hyp(gx, gz) || 1, o = near(P.x, P.z) - 2.2; P.x -= gx / l * o; P.z -= gz / l * o; } };
    },
    lay(S) {
      const c = this.cell, r = rng(6); for (const o of S.rooms) { const cell = (i, j) => [o.x0 + (i + .5 - o.w / 2) * c, o.z1 - (j + .5) * c]; o.cell = cell; for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) if (o.R[j][i] === '#') { const [x, z] = cell(i, j); S.prop(shape('block'), x, z, { mat: iceMat, yaw: ((i * 7 + j * 3) % 4) * PI / 2, s: 1.22, y: -.12, sy: 1 + ((i * 5 + j) % 3) * .12, tag: 'iceblock' }); S.prop(shape('cap'), x, z, { y: 1.70 * (1 + ((i * 5 + j) % 3) * .12) , yaw: ((i * 7 + j * 3) % 4) * PI / 2, s: 1.22, ghost: 1 }); if ((i + j * 3) % 4 === 0) S.prop(shape('chunk'), x + .3, z - .2, { mat: iceMat, y: 1.8, yaw: i, s: .8, ghost: 1 }); }
        // the rim of the room
        S.build(k => { const W = o.w * c / 2, H = o.h * c, put = (x, z, L, yaw) => { const n = Math.max(1, Math.round(L / 1.9)), R = Math.min(1.25, L / 2 + .3); for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, X = x + S0(yaw) * t * L, Z = z + C0(yaw) * t * L; k.ball(R, .95 + r() * .25, R, X, -.25, Z, '#f6fafd', { seg: 12, half: 1, hit: 0 }); } S.box(x, .45, z, 1.4, 1.7, L + .3, 'rail', yaw); }; put(o.x0 - W - .7, o.z0 + H / 2, H + 1, 0); put(o.x0 + W + .7, o.z0 + H / 2, H + 1, 0); for (const [gx, z] of [[o.sx, o.z0 - .7], [o.ex, o.z1 + .7]]) { const a = o.x0 - W - .7, b = o.x0 + W + .7, g0 = gx - c / 2 - .1, g1 = gx + c / 2 + .1; if (g0 - a > .3) put((a + g0) / 2, z, g0 - a, PI / 2); if (b - g1 > .3) put((b + g1) / 2, z, b - g1, PI / 2); } }, { auto: false }); S.prop(shape('flag'), o.ex + 2.1, o.z1 + 1.8, { mat: clothMat, ghost: 1 }); S.prop(shape('flagB'), o.ex - 2.1, o.z1 + 1.8, { mat: clothMat, ghost: 1 }); }
      const n = 20; for (let i = 0; i < n; i++) { const z = -44 + i * (S.exitZ + 60) / n, s = i % 2 ? 1 : -1; let x = S.midX + s * 10; while (S.nearRoom(x, z) < 8) x += s * 2; r() < .6 ? wave(S, i % 3, x + s * 3, z, -s * PI / 2 + (r() - .5) * .4, .8 + r() * .4) : S.prop(shape('berg'), x, z, { mat: iceMat, s: 2 + r() * 2, yaw: r() * 6, ghost: 1 }); } const e = S.rooms.at(-1); S.prop(shape('igloo'), e.ex - 3.4, e.z1 + 12, { yaw: PI - .5 }); wave(S, 2, e.ex, e.z1 + 40, PI, 2.4, 6); S.prop(shape('lampost'), e.ex + 2.6, e.z1 + 9, { tag: 'rail', yaw: 1 }); captain(S, e.ex + 1, e.z1 + 11, PI);
      S.talker('cap', { name: 'Captain Pok', x: e.ex + 1, z: e.z1 + 11, eye: 1.9, size: 1.2, r: 3.4 }, () => ['Took you long enough.']);
    },
  },
  // 45: a race track for something with six legs
  loop: {
    pts: [[0, -70], [34, -66], [58, -40], [50, -10], [66, 18], [56, 50], [24, 62], [4, 40], [-18, 52], [-50, 58], [-66, 26], [-46, 4], [-60, -26], [-40, -56]],
    ground(S) {
      const V = this.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), cv = this.cv = new THREE.CatmullRomCurve3(V, true, 'catmullrom', .5), n = 420, L = this.L = cv.getSpacedPoints(n); const cell = 6, gr = new Map(); L.forEach(p => { for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const k = (Math.floor(p.x / cell) + a) * 1000 + Math.floor(p.z / cell) + b; if (!gr.has(k)) gr.set(k, []); gr.get(k).push(p); } }); const dist = this.dist = (x, z) => { const q = gr.get(Math.floor(x / cell) * 1000 + Math.floor(z / cell)); let d = 32; if (q) for (const p of q) d = Math.min(d, hyp(p.x - x, p.z - z)); return d; };
      const hill = (x, z) => 3.2 * smooth(26, 0, hyp(x - 58, z - 20)) + 2.6 * smooth(24, 0, hyp(x + 58, z - 30)) + 2.4 * smooth(20, 0, hyp(x + 54, z + 20)); S.field(270, 450, (x, z) => { const d = dist(x, z), k = smooth(8.5, 15, d); return hill(x, z) + ripple(x, z) * .5 * (1 - k) + k * (3.4 + dune(x, z) * .8) + smooth(96, 130, hyp(x, z)) * 16; }, { mask: (x, z) => { const d = dist(x, z) + N.n2(x * .15, z * .15) * 1.8, a = N.fbm(x * .03, z * .03, 2); return [Math.max(smooth(4.5, 7.5, d), smooth(.12, .3, a)), 0, 0, 0]; } });
      this.bound = (S, P, V) => { const r = hyp(P.x, P.z); if (r > 92) { P.x *= 92 / r; P.z *= 92 / r; } };
    },
    lay(S) { const r = rng(44), L = this.L; for (let i = 0; i < 40; i++) { const p = L[(i * 10.5) | 0], q = L[((i * 10.5) | 0) + 1] || L[0], a = Math.atan2(q.x - p.x, q.z - p.z), s = i % 2 ? 1 : -1, d = 14 + r() * 4, x = p.x + C0(a) * d * s, z = p.z - S0(a) * d * s; if (this.dist(x, z) < 12) continue; const f = a + (s > 0 ? -PI / 2 : PI / 2); r() < .45 ? wave(S, (r() * 3) | 0, x + C0(a) * s * 3, z - S0(a) * s * 3, f, .7 + r() * .4) : r() < .6 ? S.prop(shape('berg'), x, z, { mat: iceMat, s: 1.6 + r() * 1.6, yaw: r() * 6 }) : S.prop(shape('kelp'), x, z, { yaw: r() * 6 }); } around(S, 112, 14, 17, { big: 7 }); S.men = []; },
  },
  // 46: somebody's treasure, frozen solid
  field: {
    ground(S) { S.field(220, 320, bowl(31, { h: (x, z) => ripple(x, z) }), { mask: (x, z) => [smooth(-.02, .22, N.fbm(x * .055 + 9, z * .055, 3)), 0, 0, 0] }); this.bound = circle(30); },
    lay(S, C) { const r = rng(15); around(S, 40, 13, 14); for (const [x, z] of C.blocks) S.block(x, z); for (let i = 0; i < 18; i++) { const a = r() * TAU, d = 8 + r() * 20, x = S0(a) * d, z = C0(a) * d; if (C.blocks.some(b => hyp(b[0] - x, b[1] - z) < 3.4) || hyp(x, z + 24) < 6) continue; spikes(S, x, z, r, .8); } for (const [x, z, y, s] of [[-7, 12, .6, 1.1], [15, 9, 2.4, .9]]) S.prop(shape('bow'), x, z, { yaw: y, s, sink: 1.2, tag: 'wreck' }); for (const [x, z] of [[-20, 4], [6, -8]]) S.prop(shape('mast'), x, z, { yaw: x, roll: .3, s: .8 }); },
  },
  // 47: she was sailing when the wave stopped
  ship: {
    ground(S) { const B = CAUGHT.map(w => waveBack(...w)); S.field(230, 420, (x, z) => { const r = hyp(x, z - 6), k = smooth(36, 52, r), y = ripple(x, z) * .7 * (1 - k) + 1.4 * smooth(14, 4, hyp(x * 1.6, z - 6)) + k * (4 + dune(x, z)) + smooth(56, 104, r) * 15; return Math.max(y, B[0](x, z), B[1](x, z), B[2](x, z)); }, { mask: (x, z) => [smooth(-.05, .2, N.fbm(x * .05 + 2, z * .05, 3)), 0, 0, 0] }); this.bound = (S, P, V) => { const x = P.x, z = P.z - 6, r = hyp(x, z); if (r > 40) { P.x = x * 40 / r; P.z = 6 + z * 40 / r; } }; },
    lay(S) {
      const r = rng(21); around(S, 56, 15, 23); const B = 1.4, cols = ['#6d4f3a', '#7f6048', '#583f30'], W = 5.0, L = 32; S.tag = 'dock';
      const d = new Duo(77, S.solids); d.s.auto = d.c.auto = false; const wood = '#8a6a4c', dk = 7.0, tag = 'dock';
      d.at(0, dk + .55, 6, 0, d => {
        hull(d.c, { L, W, D: 5.6, sheer: 2.3, s0: -1, s1: 1, transom: .72, cols, nu: 24, nv: 30, stripe: PAL.gold }); const K = d.s; K.tag = tag;
        for (let i = 0; i < 30; i++) { const z = -14.6 + i * .96, t = Math.abs(z) / 16, w = W * .94 * Math.sqrt(clamp(1 - Math.pow(Math.max(0, z / 16), 2.6))) * (z < -10 ? .86 : 1); K.box(w * 2, .16, .93, 0, -.62, z, i % 3 ? wood : '#9b7a58', { j: .1, b: .015 }); }
        K.box(9.2, .3, 26, 0, -.76, -1.8, '#000', { ghost: 1, hit: 1 }); K.box(5, .3, 5, 0, -.76, 12.2, '#000', { ghost: 1, hit: 1 });
        for (const s of [-1, 1]) K.box(.34, 1.3, 25, s * 4.9, -.2, -2.4, '#000', { ghost: 1, hit: 1 });
        // cabin at the stern, and a deck on top of it
        K.box(7.2, 3.0, 5.6, 0, -.5, -12.2, '#6d4f3a', { hit: 1, b: .06 }); K.box(7.0, 2.2, .4, 0, -2.6, -14.9, '#5d4433', { b: .08 }); K.box(5.0, 1.8, .4, 0, -4.3, -14.8, '#5d4433', { b: .08 }); for (const s of [-1, 1]) K.box(.9, .9, .14, s * 1.7, -1.9, -15.14, '#ffcf7a', { glow: 1.1, hit: 0 }); K.box(7.9, .22, 6.2, 0, 2.5, -12.2, wood, { hit: 1 }); for (const x of [-2.2, 0, 2.2]) K.box(.95, 1.15, .1, x, .5, -9.36, '#ffcf7a', { glow: 1.2, hit: 0 }); for (let i = 0; i < 6; i++) K.box(1.4, .16, .5, 3.1, -.35 + i * .5, -6.6 - i * .46, '#9b7a58', { hit: 1 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) K.cyl(.05, .06, .9, s * 3.8, 2.7, -9.6 - i * 1.3, PAL.gold, { seg: 7, hit: 0 }); 
        // masts, yards you can stand on, and nests
        const mast = (z, h, Y) => { K.cyl(.26, .40, h + 1, 0, -1, z, '#5b4433', { seg: 12, hit: 1, tag }); for (const [y, l] of Y) { K.cyl(.15, .15, l, 0, y, z + .42, '#74583f', { seg: 9, rz: PI / 2, c: 1, hit: 0 }); K.box(l, .26, .62, 0, y - .02, z + .42, '#000', { ghost: 1, hit: 1, c: 1 }); K.ball(l / 2, .10, .22, 0, y + .13, z + .42, '#ffffff', { seg: 16, half: 1, hit: 0 }); for (let i = 0; i < l * 1.4; i++) K.cone(.05 + r() * .06, .4 + r() * 1.1, (r() - .5) * l * .92, y - .1, z + .42, '#d8f4ff', { rx: PI, seg: 5, hit: 0 }); d.c.surf((u, v) => [(u - .5) * l * .9 * (1 - v * .1), y - .2 - v * (l > 8 ? 4.4 : 3.2) * (.62 + .38 * Math.abs(S0(u * 6 + z))), z + .5 + S0(v * 2.4) * 1.0], 12, 8, (x, y, z, u, v) => (Math.floor(u * 4.99) % 2 ? '#e9e2d2' : '#c9d9e6'), { sway: (x, Y) => 0 }); } };
        const nest = (z, y) => { K.lathe([[.95, 0], [1.25, .85], [1.18, .85], [.92, .06], [0, .06]], 0, y, z, '#74583f', { seg: 18 }); K.cyl(1.2, 1.2, .3, 0, y - .2, z, '#000', { ghost: 1, hit: 1, seg: 12 }); K.torus(1.2, .07, 0, y + .85, z, '#ffffff', { rx: PI / 2, seg: 24, sides: 6 }); };
        mast(-6.2, 13, [[7.6, 7.5]]); nest(-6.2, 11.6); mast(1.6, 25, [[8.2, 10], [15.4, 8]]); nest(1.6, 21.6); mast(9.2, 16, [[7.2, 7.5], [12.4, 5.6]]);
        K.cyl(.12, .30, 7.5, 0, 1.2, 15.4, '#5b4433', { rx: 1.22, seg: 9 }); K.cyl(.07, .07, 3.6, 0, 22.2, 1.6, '#5b4433', { seg: 7 }); d.c.surf((u, v) => [u * 2.6, 25.2 - v * 1.2 - u * .2, 1.6 + S0(u * 5) * .22], 12, 4, (x, y, z, u, v) => (hyp(u - .4, (v - .5) * .6) < .16 ? '#fff1d6' : '#b8433a'), { sway: x => x * .4 }); for (const s of [-1, 1]) for (const [z, y] of [[-6.2, 11.4], [1.6, 21.4], [9.2, 12.4]]) for (let i = 0; i < 3; i++) K.tube([[s * 4.9, .4, z - 1 + i], [s * 2.4, y * .5, z - .5 + i * .5], [0, y, z]], .035, '#3f3228', { seg: 5, sides: 4 });
        for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, z = -13 + r() * 25; K.cone(.10 + r() * .12, .8 + r() * 2.2, s * (4.7 - r() * .3), -.4 - r() * .8, z, '#d8f4ff', { rx: PI, seg: 6 }); } for (const s of [-1, 1]) K.ball(.55, .28, 12.5, s * 4.9, .95, -2, '#ffffff', { seg: 20, half: 1 }); K.ball(3.5, .14, 2.8, 0, 2.70, -12.2, '#ffffff', { seg: 20, half: 1 });
      }, 1, -.06, 0); for (const [k, m] of [[d.s, solidMat], [d.c, clothMat]]) { const q = new THREE.Mesh(k.build(), m); q.castShadow = q.receiveShadow = true; S.root.add(q); }
      // the wave that caught her
      for (const w of CAUGHT) { S.prop(shape('wave' + w[0]), w[1], w[2], { yaw: w[3], s: w[4], y: w[5], mat: iceMat, ghost: 1 }); waveWall(S, ...w); } S.box(0, 2.6, 5, 7.4, 6.4, 30, 'wreck'); for (let i = 0; i < 18; i++) { const a = r() * TAU, D = 27 + r() * 10, x = S0(a) * D, z = 6 + C0(a) * D; if (hyp(x + 13, z + 23) > 11) spikes(S, x, z, r); }
      // stones to climb by
      const t = z => dk + .55 + (z - 6) * .06; S.stone(-7.5, 11.2, -4, [-2.6, 7.7, 1]); S.stone(4.4, 18.6, 3.5, [3.0, 16.6, 7.5]); S.stone(-3.6, 25.8, 4.3, [-2.2, 23.8, 7.1]); S.stone(3.2, 21.6, -3.6, [0, 19.5, -.9]); S.stone(.2, 32.4, 3.4, [0, 29.95, 6.3]);
    },
  },
  // 48: a valley in a storm, from lamp to lamp
  bliz: {
    cx: z => 17 * S0(z * .030) + 6 * S0(z * .071 + 1), LAMPS: [-62, -38, -13, 11, 36, 60, 84],
    ground(S) { const cx = this.cx; S.water = -3; S.field(260, 420, (x, z) => { const d = Math.abs(x - cx(z)), k = smooth(9, 17, d); let h = ripple(x, z) + 1.2 * S0(z * .11) + 1.2; for (const [c, w] of [[-25, 5.2], [48, 6.2]]) if (Math.abs(z - c - S0(x * .4) * .5) < w / 2 && d < 15) h = -7; return h * (1 - k) + k * (5 + dune(x, z) * 1.2) + smooth(22, 70, d) * 12 + smooth(104, 126, Math.abs(z)) * 9; }, { mask: (x, z) => [smooth(-.12, .12, N.fbm(x * .05 + 7, z * .05, 3) + smooth(5, 9, Math.abs(x - cx(z))) * .3), 0, 0, 0] }); this.bound = lane(cx, 12, -94, 104); },
    lay(S) {
      const cx = this.cx, r = rng(33); for (const z of this.LAMPS) S.lamp(cx(z) + (z % 2 ? 2.2 : -2.6), z); for (const z of [-25, 48]) { const x = cx(z), a = Math.atan2(cx(z + 4) - cx(z - 4), 8), q = 4.5, y0 = S.ground.at(x - S0(a) * q, z - C0(a) * q), y1 = S.ground.at(x + S0(a) * q, z + C0(a) * q), y = (y0 + y1) / 2 + .1, rx = -Math.atan2(y1 - y0, q * 2); S.prop(shape('bridge'), x, z, { yaw: a, pitch: rx, y: y + .02, ghost: 1, s: 1.22 }); S.box(x, y - .10, z, 3.8, .3, 10, 'dock', a, rx); }
      for (let i = 0; i < 34; i++) { const z = -88 + i * 5.6, s = i % 2 ? 1 : -1, x = cx(z) + s * (11 + r() * 4); r() < .3 ? wave(S, (r() * 3) | 0, x + s * 9, z, -s * PI / 2, .8 + r() * .4) : r() < .6 ? S.prop(shape('kelp'), x, z, { yaw: r() * 6 }) : S.prop(shape('berg'), x, z, { mat: iceMat, s: 1 + r() * 1.3, yaw: r() * 6 }); } for (const [z, s] of [[-52, 1], [0, -1], [24, 1], [70, -1]]) S.prop(shape('snowman'), cx(z) + s * 4, z, { yaw: r() * 6 }); const e = 98; S.prop(shape('igloo'), cx(e), e + 2.5, { yaw: PI, s: 1.3 });
    },
  },
  // 49: his front room
  den: {
    ground(S) { S.water = -.62; const b = bowl(30); S.field(230, 384, (x, z) => { const r = hyp(x, z); return lerp(-5, b(x, z) + .2, smooth(23.2, 24.6, r + N.n2(x * .2, z * .2) * .5)); }, { mask: () => [1, 0, 0, 0] }); this.bound = circle(29); },
    lay(S) { const r = rng(49); around(S, 37, 14, 61); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + r() * .2, d = 26 + r() * 2; spikes(S, S0(a) * d, C0(a) * d, r, 1.3); } },
  },
};
export { wave, around, spikes, bowl, dune, ripple, N };
