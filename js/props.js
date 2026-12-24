// Everything people made: the village of upturned boats, the lighthouse, docks, wrecks, the temple.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { solidMat, clothMat } from './flora.js';
import { PLACES as P, STACKS } from './world.js';
import { TAU, lerp, clamp, smooth, rng } from './core.js';
import { patch } from './gfx.js';

export const PAL = { wood: '#8f6846', wood2: '#a9815a', dark: '#6a4b36', plank: '#c9a273', plaster: '#f4e8d0', stone: '#bcb2a2', stone2: '#918a7c', old: '#8e9a90', old2: '#6f7f7a', coral: '#e8604c', teal: '#2a9d95', gold: '#eab54e', navy: '#2d4d70', rope: '#dcc592', moon: '#c9f5ff', cream: '#fff1d6', iron: '#4c5560', brass: '#c99a4a', bone: '#ece2cc' };
const Cc = h => new THREE.Color(h);

// Solid and thin (two-sided) shapes side by side in one space
class Duo {
  constructor(seed, solids) { this.s = new Kit(seed, solids); this.s.auto = !!solids; this.c = new Kit(seed + 1, solids); this.r = this.s.r; }
  at(x, y, z, ry, fn, sc = 1, rx = 0, rz = 0) { this.s.at(x, y, z, ry, () => this.c.at(x, y, z, ry, () => fn(this), sc, rx, rz), sc, rx, rz); return this; }
  done(scene, o = {}) {
    const out = []; for (const [k, m] of [[this.s, solidMat], [this.c, clothMat]]) if (k.V) { const q = new THREE.Mesh(k.build(), m); q.castShadow = o.cast !== false; q.receiveShadow = true; out.push(q); scene.add(q); }
    return out;
  }
}
export { Duo };

// Boat hull as a sheet: s runs stern (-1) to bow (1), t from one rail over the keel to the other
export function hull(k, o) {
  const { L, W, D, sheer = .5, s0 = -1, s1 = 1, nu = 14, nv = 22, transom = 0, stripe, cols = [PAL.wood, PAL.wood2, PAL.dark], up = 1 } = o;
  const wid = s => s > 0 || !transom ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.5)), .72) : lerp(1, transom, s * s);
  const pt = (s, t) => { const a = t * Math.PI, w = wid(s), rail = sheer * Math.pow(Math.abs(s), 2.2), keel = -D * (1 - .32 * Math.pow(Math.abs(s), 5)); return [-Math.cos(a) * W * w, (lerp(rail, keel, Math.pow(Math.sin(a), .62))) * up, s * L / 2 * (1 + .06 * (1 - Math.sin(a)) * Math.abs(s))]; };
  const c = cols.map(Cc), st = stripe && Cc(stripe);
  if (k.solids && L > 9) for (let i = 0; i < 12; i++) for (const e of [0, 1]) for (let j = 0; j < 3; j++) { const a = lerp(s0, s1, i / 12), b = lerp(s0, s1, (i + 1) / 12), f = q => (e ? 1 - q : q), t0 = f(j * .1), t1 = f(j * .1 + .1), P = [pt(a, t0), pt(b, t0), pt(a, t1), pt(b, t1)].map(q => k.point(...q)), A = P[1].clone().sub(P[0]).add(P[3]).sub(P[2]).multiplyScalar(.5), B = P[2].clone().sub(P[0]).add(P[3]).sub(P[1]).multiplyScalar(.5), C = A.clone().cross(B).normalize().multiplyScalar(.22), m = P[0].clone().add(P[1]).add(P[2]).add(P[3]).multiplyScalar(.25); k.solids.bounds(new THREE.Matrix4().makeBasis(A, B, C).setPosition(m), 1, 1, 1, 'wreck'); }
  k.surf((u, v) => pt(lerp(s0, s1, v), u), nu, nv, (x, y, z, u, v) => { const i = Math.round(u * nu); if (st && (i <= 1 || i >= nu - 1)) return st; return c[(i * 2 + Math.floor(v * 3 + i * .7)) % c.length]; }, { j: .02, ...(o.o || {}) });
  return pt;
}

export const lamp = (k, x, y, z, s = 1, c = '#ffd98a') => { k.cyl(.13 * s, .16 * s, .05 * s, x, y, z, PAL.iron, { seg: 6 }); k.ball(.13 * s, .16 * s, .13 * s, x, y + .2 * s, z, c, { seg: 8, glow: 2.6 }); k.cone(.19 * s, .13 * s, x, y + .33 * s, z, PAL.iron, { seg: 6 }); };
const lampPost = (d, x, y, z, ry = 0) => d.at(x, y, z, ry, d => { d.s.cyl(.055, .085, 2.5, 0, -.3, 0, PAL.dark, { seg: 7, hit: 1 }); d.s.tube([[0, 2.1, 0], [.18, 2.42, 0], [.5, 2.4, 0]], .035, PAL.dark, { seg: 6, sides: 5 }); lamp(d.s, .5, 1.9, 0, 1.15); });
export const barrel = (k, x, y, z, s = 1) => { k.lathe([[0, 0], [.26, 0], [.33, .22], [.34, .42], [.33, .62], [.26, .84], [0, .84]].map(p => [p[0] * s, p[1] * s]), x, y, z, PAL.wood2, { seg: 11, g: [.8, 1.05] }); for (const h of [.16, .66]) k.torus(.32 * s, .02 * s, x, y + h * s, z, PAL.iron, { rx: Math.PI / 2, seg: 12, sides: 4 }); k.cyl(.33 * s, .33 * s, .84 * s, x, y, z, '#000', { ghost: 1, hit: 1 }); };
export const crate = (k, x, y, z, s = .7, ry = 0) => { k.box(s, s, s, x, y, z, PAL.plank, { ry, hit: 1, j: .1 }); for (const a of [-1, 1]) { k.box(s * 1.04, s * .13, s * 1.04, x, y + (a > 0 ? s * .86 : 0), z, PAL.wood, { ry, b: .01 }); } };
const rail = (k, a, b, h = .85, n = 0) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), m = n || Math.max(1, Math.round(L / 1.7)); for (let i = 0; i <= m; i++) { const t = i / m; k.box(.11, h, .11, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), PAL.wood, { b: .02 }); } for (const f of [.95, .5]) k.tube([[a[0], a[1] + h * f, a[2]], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h * f - .05, (a[2] + b[2]) / 2], [b[0], b[1] + h * f, b[2]]], .03, PAL.rope, { seg: 6, sides: 5 }); };
const bunting = (d, a, b, sag = .9, cols = [PAL.coral, PAL.gold, PAL.teal, PAL.cream]) => {
  const f = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L / .62), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L;
  d.s.tube([0, .25, .5, .75, 1].map(f), .016, PAL.rope, { seg: 12, sides: 4 });
  for (let i = 1; i < n; i++) { const p = f(i / n), w = .19; d.c.surf((u, v) => [p[0] + dx * (u - .5) * 2 * w * (1 - v), p[1] - v * .4, p[2] + dz * (u - .5) * 2 * w * (1 - v)], 1, 1, cols[i % cols.length], { sway: (x, y) => (p[1] - y) * 1.6 }); }
};
const chimney = (k, x, y, z) => { k.cyl(.17, .2, 1.0, x, y, z, PAL.stone2, { seg: 8 }); k.cyl(.23, .23, .12, x, y + .95, z, PAL.stone, { seg: 8 }); };

// A house whose roof is somebody's old boat
function house(d, o) {
  const { w = 4.2, l = 5.4, h = 2.5, col = PAL.coral, wall = PAL.plaster } = o, k = d.s, X = w / 2, Z = l / 2;
  k.box(w + .5, .5, l + .5, 0, -.38, 0, PAL.stone2, { hit: 1, b: .08 }); k.box(w, h, l, 0, .1, 0, wall, { b: .12, hit: 1, g: [.82, 1.04] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.24, h + .12, .24, x * (X - .02), .08, z * (Z - .02), PAL.wood, { b: .04 });
  for (const z of [-1, 1]) k.box(w + .1, .2, .2, 0, h - .05, z * (Z + .01), PAL.wood); for (const x of [-1, 1]) k.box(.2, .2, l + .1, x * (X + .01), h - .05, 0, PAL.wood);
  // roof: hull upside down
  d.at(0, h + .06, 0, 0, d => {
    hull(d.c, { L: l + 2.5, W: X + .62, D: 1.9, sheer: .35, up: -1, cols: [col, Cc(col).multiplyScalar(.86), Cc(col).multiplyScalar(1.12)], stripe: PAL.cream });
    d.s.tube([[0, 1.36, -Z - 1.12], [0, 1.95, -Z * .4], [0, 1.95, Z * .4], [0, 1.36, Z + 1.12]], .10, PAL.dark, { seg: 12, sides: 6 });
    for (const s of [-1, 1]) d.s.tube([-1, -.8, -.4, 0, .4, .8, 1].map(t => [s * (X + .62) * Math.pow(Math.max(.0, 1 - Math.pow(Math.abs(t) * .97, 2.5)), .72), -.35 * Math.pow(Math.abs(t), 2.2), t * (l + 2.5) / 2 * 1.05]), .075, PAL.cream, { seg: 18, sides: 6 });
    for (const s of [-1, 1]) d.s.box((X + .7) * 1.12, .2, l + .8, s * (X + .5) * .5, .92, 0, '#000', { ghost: 1, hit: 1, c: 1, rz: -s * .72 });
  });
  // round-topped door, portholes, window boxes
  d.at(0, .1, Z, 0, d => { d.s.slab([[-.55, 0], [.55, 0], [.55, 1.35], [.38, 1.72], [0, 1.9], [-.38, 1.72], [-.55, 1.35]], .09, 0, .06, 0, o.door || PAL.teal, { bevel: .03 }); d.s.torus(.0, .0, 0, 0, 0, PAL.dark); d.s.ball(.06, .06, .06, .36, .95, .15, PAL.brass, { seg: 6 }); d.s.box(1.6, .16, .8, 0, -.2, .5, PAL.stone, { hit: 1 }); d.s.torus(.2, .025, 0, 1.45, .13, PAL.brass, { seg: 14 }); d.s.ball(.17, .17, .04, 0, 1.45, .12, '#ffe2a0', { seg: 10, glow: 1.6 }); });
  const port = (x, y, z, ry) => d.at(x, y, z, ry, d => { d.s.torus(.36, .075, 0, 0, .03, PAL.wood, { seg: 18 }); d.s.ball(.34, .34, .06, 0, 0, 0, '#ffd992', { seg: 14, glow: 1.9 }); d.s.box(.05, .66, .05, 0, 0, .06, PAL.wood, { c: 1 }); d.s.box(.66, .05, .05, 0, 0, .06, PAL.wood, { c: 1 }); if (d.r() < .8) { d.s.box(.86, .2, .26, 0, -.62, .14, PAL.dark); d.c.leaves(0, -.36, .15, .42, .16, .14, 22, .2, '#5c9444', '#a8cf60'); d.c.leaves(0, -.3, .17, .42, .17, .15, 10, .15, PAL.coral, '#ffd0c0', { thin: .9 }); } });
  port(X, 1.45, l * .22, Math.PI / 2); port(X, 1.45, -l * .22, Math.PI / 2); port(-X, 1.45, 0, -Math.PI / 2); port(0, 1.45, -Z, Math.PI); if (w > 4) for (const s of [-1, 1]) port(s * 1.35, 1.5, Z, 0);
  chimney(k, X * .45, h + 1.05, -Z * .45);
}
function stall(d, col, col2, goods) {
  const k = d.s; for (const x of [-1.25, 1.25]) for (const z of [-.8, .8]) k.cyl(.05, .06, z > 0 ? 2.15 : 2.6, x, -.1, z, PAL.dark, { seg: 6 });
  k.box(2.7, .12, .95, 0, .86, .45, PAL.plank, { hit: 1 }); k.box(2.6, .82, .1, 0, .04, .85, PAL.wood2, { hit: 1 }); k.box(2.5, .9, .4, 0, 0, -.7, PAL.wood);
  d.c.surf((u, v) => [(u - .5) * 3.0, 2.62 - v * .52 - Math.sin(v * Math.PI) * .10, lerp(-.95, 1.25, v)], 10, 5, (x, y, z, u) => (Math.floor(u * 9.99) % 2 ? col : col2), { j: 0 });
  d.c.surf((u, v) => [(u - .5) * 3.0, 2.1 - v * .26 * (.7 + .3 * Math.abs(Math.sin(u * Math.PI * 5))), 1.26], 20, 1, (x, y, z, u) => (Math.floor(u * 9.99) % 2 ? col : col2), { sway: (x, y) => (2.1 - y) * .8, j: 0 });
  goods(d);
}

// ---------------------------------------------------------------- places
export function buildProps(scene, ground, solids, sea) {
  const live = { bells: [], mills: [], anchors: [], sway: [], drums: [], bounce: [], lanterns: [], vents: [], chests: [], relics: [], props: {} };
  const G = (x, z) => ground.at(x, z), anchor = (x, y, z, o = {}) => live.anchors.push({ pos: new THREE.Vector3(x, y, z), ...o });
  village(); lighthouse(); dock(); bridge(); cay(); plover(); marigold(); bones(); temple(); windmere(); ember(); drumtop(); glasswood(); stacks(); shelf();
  return live;

  function village() {
    const d = new Duo(100, solids), c = P.plaza, y0 = 4.6; d.s.tag = d.c.tag = 'house';
    // the plaza's moon mosaic
    d.at(c.x, y0, c.z, 0, d => {
      d.s.cyl(5.2, 5.4, .16, 0, -.06, 0, PAL.stone, { seg: 40, hit: 1 }); d.s.cyl(4.6, 4.6, .05, 0, .10, 0, (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + .5) * 24) % 2 ? '#e8d5ad' : '#d7bd90'), { seg: 48, hs: 1, j: 0 });
      d.s.cyl(3.4, 3.4, .04, 0, .15, 0, '#2f6f7c', { seg: 40, j: 0 }); d.s.cyl(1.5, 1.5, .04, 0, .19, 0, PAL.cream, { seg: 30, glow: .4 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, R = 2.45; d.s.cyl(.42, .42, .03, Math.sin(a) * R, .19, Math.cos(a) * R, '#fff0c8', { seg: 18, glow: .3 }); const ph = Math.abs(i - 4) / 4; if (ph > .05) d.s.cyl(.43, .43, .032, Math.sin(a) * R + Math.cos(a) * (.05 + (1 - ph) * .5), .192, Math.cos(a) * R - Math.sin(a) * (.05 + (1 - ph) * .5), '#2f6f7c', { seg: 18, j: 0 }); }
    });
    const H = [[-27, 187, 1.15, PAL.coral, 4.2, 5.4], [-29.5, 199, 1.75, PAL.gold, 3.8, 4.8], [-21, 208.5, 2.7, PAL.teal, 4.6, 5.8], [-7, 210.5, 3.4, '#d98a5b', 4.2, 5.2], [3.5, 201, -1.9, '#5a86b0', 4.0, 5.0], [-22, 178, .35, '#b7c46a', 3.6, 4.6]];
    H.forEach(([x, z, ry, col, w, l], i) => d.at(x, Math.max(y0 - .1, G(x, z) - .05), z, ry, d => house(d, { col, w, l, door: [PAL.navy, PAL.coral, PAL.gold, PAL.teal, PAL.coral, PAL.navy][i] })));
    // market
    const stalls = [[-5.5, 188, -.75, PAL.coral, PAL.cream, d => { for (let i = 0; i < 4; i++) { d.s.cone(.2, .34, -.95 + i * .62, .98, .45, [PAL.teal, PAL.gold, PAL.navy, PAL.coral][i], { seg: 10 }); d.s.torus(.2, .04, -.95 + i * .62, 1.0, .45, PAL.cream, { rx: Math.PI / 2, seg: 12, sides: 5 }); } }], [-15.5, 181.5, .1, PAL.teal, PAL.cream, d => { for (let i = 0; i < 9; i++) d.s.ball(.12, .12, .12, -.95 + (i % 5) * .42, 1.08 + (i > 4 ? .16 : 0), .45 + (i % 2) * .12, ['#f28a3b', '#e6473c', '#f2c43b'][i % 3], { seg: 8 }); }], [-1.5, 194.5, -1.5, PAL.gold, PAL.cream, d => { for (let i = 0; i < 5; i++) { d.s.ball(.09, .13, .3, -.9 + i * .45, 1.08, .45, ['#6fb8c9', '#e58a72', '#9fc27a'][i % 3], { seg: 8 }); d.s.cone(.12, .16, -.9 + i * .45, 1.08, .78, '#cfd9d6', { rx: -Math.PI / 2, seg: 4 }); } }]];
    for (const [x, z, ry, a, b, g] of stalls) d.at(x, G(x, z), z, ry, d => stall(d, a, b, g));
    for (const [x, z, s] of [[-3.4, 186.3, 1], [-2.7, 187, .85], [-13, 179.6, 1], [-24, 192.5, .9], [-11, 207, 1], [-17, 205, .8]]) barrel(d.s, x, G(x, z), z, s);
    for (const [x, z, s, r] of [[-18.2, 180.6, .75, .4], [-18.4, 181.4, .55, 1.1], [1.6, 192.5, .7, .2], [-25, 203.6, .8, .7], [-3.2, 206.4, .7, .1]]) crate(d.s, x, G(x, z), z, s, r);
    const poles = [[-23, 183.5], [-7.2, 183], [.6, 197], [-9.5, 206], [-24.5, 203], [-25.8, 193]].map(([x, z]) => { const y = G(x, z); d.s.cyl(.07, .1, 4.6, x, y - .3, z, PAL.dark, { seg: 7, hit: 1 }); d.s.ball(.13, .13, .13, x, y + 4.35, z, PAL.gold, { seg: 8 }); return [x, y + 4.2, z]; });
    for (let i = 0; i < poles.length; i++) bunting(d, poles[i], poles[(i + 1) % poles.length], 1.1); bunting(d, poles[0], poles[3], 1.6); bunting(d, poles[1], poles[4], 1.6);
    for (const [x, z, r] of [[2.4, 160, 2.6], [-7.5, 172.5, 0], [-20.5, 196.5, 1.2], [-7, 200, 3.6], [6, 207.5, .8], [17, 214.8, 2.5], [-24.5, 170, 0], [-34, 157, 0], [22, 190, 1.4], [44, 180.6, 1.4], [58, 175.6, 1.4]]) lampPost(d, x, G(x, z), z, r);
    // a boat being mended, nets drying, benches
    d.at(-37, G(-37, 176) + .9, 176, .5, d => { hull(d.c, { L: 5.2, W: 1.1, D: .95, sheer: .5, cols: [PAL.plank, PAL.wood2] }); for (let i = -2; i <= 2; i++) d.s.box(1.6, .07, .22, 0, -.2, i * .8, PAL.plank); for (const z of [-1.3, 1.3]) { d.s.box(1.9, .14, .16, 0, -1.0, z, PAL.dark); for (const s of [-1, 1]) d.s.box(.13, .95, .13, s * .8, -1.05, z, PAL.dark, { rz: s * .3 }); } d.s.box(1.9, 1.3, 4.6, 0, -.9, 0, '#000', { ghost: 1, hit: 1 }); });
    for (const [x, z, ry] of [[-14, 184.4, 0], [-22.8, 189.6, 1.3], [-5.6, 198.6, -1.1]]) d.at(x, G(x, z), z, ry, d => { d.s.box(1.8, .1, .5, 0, .42, 0, PAL.plank, { hit: 1 }); d.s.box(1.8, .5, .09, 0, .5, -.26, PAL.plank, { rx: -.15 }); for (const s of [-.7, .7]) d.s.box(.12, .45, .42, s, 0, 0, PAL.dark); });
    d.done(scene);
  }

  function lighthouse() {
    const d = new Duo(200, solids), L = P.lighthouse, y0 = 15.6, H = 21; d.s.tag = 'tower';
    const R = y => lerp(3.9, 2.5, Math.pow(clamp(y / H), .8));
    d.at(L.x, y0, L.z, 0, d => {
      d.s.cyl(6.9, 7.3, .5, 0, -.42, 0, PAL.stone, { seg: 30, hit: 1 }); d.s.cyl(4.35, 4.8, 1.5, 0, 0, 0, PAL.stone2, { seg: 22, g: [.75, 1.05], hit: 0 }); d.s.cyl(4.6, 4.6, 1.5, 0, 0, 0, 0, { ghost: 1, hit: 1 });
      // the painted spiral: columns of the mesh lean with the stripe, so its edge is clean
      { const nu = 40, nv = 26, pos = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu * 2; i++) { const y = 1.2 + j / nv * (H - 1.2), c = i >> 1, a = ((i & 1 ? c + 1 : c) / nu - y / 9.6) * TAU; pos.push(Math.cos(a) * R(y), y, Math.sin(a) * R(y)); uv.push((c % nu) / nu, 0); }
        for (let j = 0; j < nv; j++) for (let c = 0; c < nu; c++) { const p = j * (nu * 2 + 1) + c * 2, q = p + nu * 2 + 1; ix.push(p, q, p + 1, p + 1, q, q + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
        const n = pos.slice(); for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 2]); n[i] /= l; n[i + 1] = .07; n[i + 2] /= l; } g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        d.s.add(g, (x, y, z, u) => (u < .42 ? PAL.coral : '#fbf3e2'), { j: 0 }); }
      d.s.cyl(3.6, 4.1, H, 0, 0, 0, '#000', { ghost: 1, hit: 1 });
      // spiral stair outside
      const n = 78, turns = 2.72, a0 = -1.9, SW = t => 2.75 * smooth(.80, .90, t); for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turns * TAU, y = .05 + t * (H - .12), r = R(y) + 1.22 + SW(t), c = Math.cos(a), s = Math.sin(a); d.s.box(2.15, .16, lerp(1.36, 1.95, SW(t) / 2.75), c * r, y, s * r, i % 3 ? PAL.plank : PAL.wood2, { ry: -a, hit: 1, b: .03, j: .1 }); if (i % 2 === 0) { const e = r + 1.0; d.s.cyl(.04, .04, 1.05, c * e, y + .1, s * e, PAL.dark, { seg: 5 }); } if (i % 4 === 0) d.s.tube([[c * R(y), y - .75, s * R(y)], [c * (r + .5), y, s * (r + .5)]], .06, PAL.dark, { seg: 1, sides: 5 }); }
      const rp = []; for (let i = 0; i <= n; i += 2) { const t = i / n, a = a0 + t * turns * TAU, y = 1.12 + t * (H - .12), r = R(y) + 2.22 + SW(t); rp.push([Math.cos(a) * r, y, Math.sin(a) * r]); } d.s.tube(rp, .045, PAL.rope, { seg: 150, sides: 5 }); for (let i = 2; i < n - 2; i++) { const t = (i + .5) / n, a = a0 + t * turns * TAU, y = .05 + t * (H - .12), r = R(y) + 2.26 + SW(t); d.s.box(.12, 1.05, r * turns * TAU / n + .08, Math.cos(a) * r, y, Math.sin(a) * r, 0, { ry: -a, ghost: 1, hit: 1, tag: 'rail' }); }
      // gallery
      d.s.cyl(5.5, 4.4, .34, 0, H - .32, 0, PAL.wood, { seg: 30, hit: 1 }); d.s.cyl(5.4, 5.4, .06, 0, H + .02, 0, (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + .5) * 40) % 2 ? PAL.plank : PAL.wood2), { seg: 40, j: 0 });
      const gate = a0 + turns * TAU; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, e = Math.abs(((a - gate) % TAU + TAU + Math.PI) % TAU - Math.PI); if (e < .36) continue; d.s.cyl(.045, .045, 1.0, Math.cos(a) * 5.2, H, Math.sin(a) * 5.2, PAL.cream, { seg: 5 }); const b = a + TAU / 30, m = a + TAU / 60; d.s.box(.12, 1.0, 1.12, Math.cos(m) * 5.18, H + .05, Math.sin(m) * 5.18, '#000', { ry: -m, ghost: 1, hit: 1, tag: 'rail' }); d.s.tube([[Math.cos(a) * 5.2, H + 1, Math.sin(a) * 5.2], [Math.cos(b) * 5.2, H + 1, Math.sin(b) * 5.2]], .05, PAL.coral, { seg: 1, sides: 5 }); }
      // lamp room, five sockets and the copper cap
      d.s.cyl(1.9, 2.1, .9, 0, H, 0, PAL.cream, { seg: 20, hit: 1 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; d.s.box(.11, 2.5, .11, Math.cos(a) * 1.78, H + .9, Math.sin(a) * 1.78, PAL.iron, { ry: -a }); } d.s.torus(1.8, .09, 0, H + .95, 0, PAL.brass, { rx: Math.PI / 2, seg: 30 }); d.s.torus(1.8, .09, 0, H + 3.4, 0, PAL.brass, { rx: Math.PI / 2, seg: 30 });
      d.s.lathe([[2.35, 0], [2.3, .22], [1.75, .9], [1.0, 1.5], [.3, 1.85], [.12, 2.3], [0, 2.3]], 0, H + 3.4, 0, PAL.teal, { seg: 24, g: [.8, 1.1] }); d.s.cyl(1.9, 1.9, 2.5, 0, H + .9, 0, '#000', { ghost: 1, hit: 1 }); d.s.cyl(2.2, 2.2, 1, 0, H + 3.4, 0, '#000', { ghost: 1, hit: 1 });
      d.s.torus(.55, .1, 0, H + 6.15, 0, PAL.gold, { arc: 4.4, rz: .9, seg: 20, glow: .5 });
      // door
      d.at(Math.cos(2.2) * 4.35, .06, Math.sin(2.2) * 4.35, -2.2 + Math.PI / 2, d => { d.s.slab([[-.7, 0], [.7, 0], [.7, 1.6], [.45, 2.1], [0, 2.3], [-.45, 2.1], [-.7, 1.6]], .12, 0, 0, -.1, PAL.navy, { bevel: .04 }); d.s.torus(.24, .03, 0, 1.6, .1, PAL.brass, { seg: 14 }); d.s.ball(.21, .21, .05, 0, 1.6, .06, '#ffe2a0', { glow: 1.8, seg: 10 }); });
      for (const [a, y] of [[-1.35, 6], [.9, 10.4], [3.3, 14.4], [-1.55, 17.4]]) d.at(Math.cos(a) * (R(y) - .02), y, Math.sin(a) * (R(y) - .02), -a + Math.PI / 2, d => { d.s.torus(.42, .09, 0, 0, .04, PAL.wood, { seg: 18 }); d.s.ball(.4, .4, .07, 0, 0, 0, '#ffd992', { glow: 2, seg: 14 }); });
      // bracket for the moon bell, on the side that faces the sea
      for (const x of [-1.05, 1.05]) { d.s.box(.2, 3.5, .2, x, H, -5.2, PAL.dark, { hit: 1 }); d.s.box(.18, .18, 2.7, x, H + 3.3, -6.3, PAL.dark); d.s.tube([[x, H + 2.0, -5.25], [x, H + 2.8, -5.8], [x, H + 3.32, -6.7]], .07, PAL.dark, { seg: 6, sides: 5 }); } d.s.box(2.5, .2, .2, 0, H + 3.42, -6.9, PAL.dark); d.s.cyl(.05, .05, .75, 0, H + 2.7, -6.9, PAL.iron, { seg: 6 });
      lamp(d.s, -5.2, 2.3, 3.4, 1.6); d.s.cyl(.07, .09, 2.35, -5.2, 0, 3.4, PAL.dark, { seg: 6 }); barrel(d.s, 4.9, .08, 3.3, 1); crate(d.s, 5.3, .08, 2.2, .7, .3);
    });
    d.done(scene);
    live.lampPos = new THREE.Vector3(L.x, y0 + H + 2.1, L.z); live.gallery = y0 + H + .08; live.bellPos = new THREE.Vector3(L.x, y0 + H + 1.95, L.z - 6.9);
    anchor(L.x - 4.6, y0 + 8.2, L.z - 1.4, { h: 'tower', land: [L.x - 4.45, y0 + 6.5, L.z - 1.25] }); anchor(L.x - 2.6, y0 + H + 1.7, L.z - 5.0, { h: 'tower', land: [L.x - 2.6, y0 + H + .1, L.z - 3.1] });
  }

  function dock() {
    const d = new Duo(300, solids), k = d.s; k.tag = 'dock'; const a = [-33, 152], b = [-52, 117], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.round(L / .52), y = 1.15;
    const post = (x, z, h) => { const g = G(x, z); k.cyl(.15, .19, y + h - g + .8, x, g - .8, z, PAL.dark, { seg: 8, hit: 1 }); k.torus(.19, .045, x, y + .1, z, PAL.rope, { rx: Math.PI / 2, seg: 10, sides: 5 }); };
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); k.box(2.9, .12, .47, x, y - .12, z, i % 4 ? PAL.plank : PAL.wood2, { ry, b: .02, j: .13 }); }
    k.box(2.9, .3, L + .5, (a[0] + b[0]) / 2, y - .30, (a[1] + b[1]) / 2, '#000', { ry, ghost: 1, hit: 1 });
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), c = Math.cos(ry) * 1.42, s = -Math.sin(ry) * 1.42; post(x + c, z + s, i % 2 ? .25 : .9); post(x - c, z - s, i % 2 ? .9 : .25); }
    const e = [b[0] + Math.sin(ry) * 2.4, b[1] + Math.cos(ry) * 2.4]; k.box(7.4, .14, 4.6, e[0], y - .12, e[1], PAL.plank, { ry, hit: 1, b: .03 }); for (let i = -7; i <= 7; i++) k.box(.44, .05, 4.6, e[0] + Math.cos(ry) * i * .49, y + .01, e[1] - Math.sin(ry) * i * .49, i % 3 ? PAL.plank : PAL.wood2, { ry, b: .01, j: .12 });
    for (const sx of [-3.5, 3.5]) for (const sz of [-2, 2]) post(e[0] + Math.cos(ry) * sx + Math.sin(ry) * sz, e[1] - Math.sin(ry) * sx + Math.cos(ry) * sz, .9);
    const lx = e[0] + Math.cos(ry) * -3.2, lz = e[1] + Math.sin(ry) * 3.2; lampPost(d, lx, y + .3, lz, ry); lampPost(d, a[0] + 1.6, y, a[1] + .5, 2.4); barrel(k, e[0] + 2.4, y + .04, e[1] + 1.2, .9); crate(k, e[0] + 1.3, y + .04, e[1] + 2.0, .7, .5); crate(k, e[0] + 1.25, y + .74, e[1] + 1.95, .5, .9);
    d.done(scene); anchor(lx, y + 3.2, lz); live.dockEnd = { x: e[0], z: e[1], y: y + .06, ry }; live.boatHome = { x: b[0] - Math.cos(ry) * 4.4 - 1, z: b[1] + Math.sin(ry) * 4.4 - 5, ry: ry };
  }

  function bridge() {
    const d = new Duo(320, solids), k = d.s, a = [64, 176.8], b = [84.5, 169], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), n = 34, ya = G(...a) + .05, yb = G(...b) + .05;
    const f = t => lerp(ya, yb, t) + Math.sin(t * Math.PI) * 1.25;
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), sl = Math.atan2(f(Math.min(1, t + .02)) - f(Math.max(0, t - .02)), L * .04); k.box(2.2, .13, L / n * .9, x, f(t) - .1, z, i % 3 ? PAL.plank : PAL.wood2, { ry, rx: -sl, hit: 1, b: .02, j: .12 }); if (i % 4 === 0) for (const s of [-1, 1]) { const px = x + Math.cos(ry) * s * 1.1, pz = z - Math.sin(ry) * s * 1.1, g = Math.min(G(px, pz), f(t) - .3); k.cyl(.08, .1, f(t) + 1.05 - g, px, g - .3, pz, PAL.dark, { seg: 6 }); } }
    for (const s of [-1, 1]) { const r = []; for (let i = 0; i <= 16; i++) { const t = i / 16; r.push([lerp(a[0], b[0], t) + Math.cos(ry) * s * 1.1, f(t) + .72 - (i % 2) * .06, lerp(a[1], b[1], t) - Math.sin(ry) * s * 1.1]); if (i < 16) { const u = t + 1 / 32; k.box(.14, 1, L / 16 + .1, lerp(a[0], b[0], u) + Math.cos(ry) * s * 1.13, f(u), lerp(a[1], b[1], u) - Math.sin(ry) * s * 1.13, 0, { ry, ghost: 1, hit: 1, tag: 'rail' }); } } k.tube(r, .04, PAL.rope, { seg: 48, sides: 5 }); }
    d.done(scene);
  }

  function cay() {
    const d = new Duo(330, solids), c = P.cay, y = 2.3; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = c.x + Math.cos(a) * 10.6, z = c.z + Math.sin(a) * 10.6; if (Math.hypot(x - 84.5, z - 169) < 2.6) continue; d.s.ball(.24, .16, .24, x, G(x, z) + .02, z, i % 2 ? '#f3e2cf' : '#e9a99b', { seg: 8, half: 1 }); }
    d.at(85.8, G(85.8, 166.2), 166.2, -1.3, d => { d.s.cyl(.06, .08, 1.5, 0, -.2, 0, PAL.dark, { seg: 6 }); d.s.box(1.15, .55, .08, 0, .85, 0, PAL.plank, { rz: -.05 }); d.s.torus(.13, .035, -.25, 1.12, .06, PAL.coral, { seg: 12 }); d.s.box(.42, .05, .02, .2, 1.17, .05, PAL.dark); d.s.box(.3, .05, .02, .14, 1.03, .05, PAL.dark); });
    d.done(scene);
  }

  // Wreck by the beach: small, easy, the first place you search
  function plover() {
    const d = new Duo(400, solids), c = P.wreck1, y = G(c.x, c.z); d.s.tag = 'wreck';
    const cols = ['#6f6656', '#847a64', '#5a5548', '#7a6a58'];
    d.at(c.x, y + 2.3, c.z, .55, d => {
      hull(d.c, { L: 15, W: 2.9, D: 2.7, sheer: 1.3, s0: .12, s1: 1, cols, nv: 14, nu: 16, stripe: '#8c4a40' }); ribs(d, 15, 2.9, 2.7, 1.3, [-.02, .06, .2, .36, .52, .68, .82]);
      d.s.tube([[0, -2.7, .5], [0, -2.6, 4], [0, -1.6, 6.6], [0, 1.9, 8.2]], .16, PAL.dark, { seg: 14, sides: 6 });
      for (const s of [-1, 1]) { d.s.box(.35, 3.6, 5.2, s * 2.35, -2.6, 3.2, '#000', { ghost: 1, hit: 1 }); d.s.box(.35, 4, 2.6, s * 1.2, -2.2, 6.2, '#000', { ghost: 1, hit: 1, ry: s * -.55 }); }
      for (let i = 0; i < 9; i++) if (i !== 3 && i !== 4) d.s.box(3.6 - Math.max(0, i - 5) * .75, .1, .44, 0, -.35, 2.6 + i * .5, cols[i % 4], { j: .1 }); d.s.box(4, .2, 4, 0, -.45, 4.9, '#000', { ghost: 1, hit: 1 });
    }, 1, .05, .16);
    d.at(c.x - 3.4, y + 1.5, c.z - 5.8, .95, d => { hull(d.c, { L: 15, W: 2.9, D: 2.7, sheer: 1.3, s0: -1, s1: -.12, transom: .66, cols, nv: 12, nu: 16, stripe: '#8c4a40' }); ribs(d, 15, 2.9, 2.7, 1.3, [-.9, -.72, -.54, -.36, -.18, -.06]); d.s.box(3.6, 2.6, .16, 0, -1.6, -7.4, cols[1], { j: .1 }); for (const s of [-1, 1]) d.s.box(.35, 3.6, 6.2, s * 2.3, -2.6, -4.1, '#000', { ghost: 1, hit: 1 }); d.s.box(3.8, 3, .4, 0, -2.2, -7.4, '#000', { ghost: 1, hit: 1 }); }, 1, .10, -.22);
    d.s.tube([[c.x - 1, y + .3, c.z - 1.5], [c.x + 3, y + 3.6, c.z - 4.5], [c.x + 7.5, y + 6.8, c.z - 7.4]], t => lerp(.24, .12, t), '#6a5a48', { seg: 8, sides: 7 }); d.c.surf((u, v) => { const t = lerp(.45, .92, u); return [c.x + lerp(-1, 7.5, t) + v * .7, y + lerp(.3, 6.8, t) - v * (2.6 - u * 1.2) - (Math.floor(u * 8) % 2) * v * .5, c.z + lerp(-1.5, -7.4, t) + v * .3]; }, 8, 4, '#d8cdb4', { sway: (x, yy) => clamp((y + 5.5 - yy) * .22), g: [.7, 1] });
    crate(d.s, c.x + 3.6, y - .1, c.z + 1, .8, .3); crate(d.s, c.x - 5.2, y - .15, c.z + 1.5, .7, .9); barrel(d.s, c.x + 2.2, y - .15, c.z - 3.4, 1);
    d.done(scene); live.chests.push({ x: c.x + 1.8, z: c.z + 3.2, big: 1, id: 'plover' }); anchor(c.x + 6.6, y + 6.3, c.z - 6.8);
  }
  function ribs(d, L, W, D, sh, list) { for (const s of list) { const w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.5)), .72) * .96, p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; p.push([-Math.cos(a) * W * w, lerp(sh * Math.pow(Math.abs(s), 2.2) + .25, -D * .97, Math.pow(Math.sin(a), .62)), s * L / 2]); } d.s.tube(p, .095, PAL.dark, { seg: 14, sides: 5 }); } }

  // The big wreck, snapped in half. The race runs through the gap.
  function marigold() {
    const d = new Duo(500, solids), c = P.galleon, y = G(c.x, c.z), cols = ['#7a5f48', '#8d7053', '#614a3a', '#a07a4c']; d.s.tag = 'wreck'; const L = 38, W = 5.6, D = 5.4, sh = 2.6, ry = 1.15;
    const mast = (d, z, h, yd) => { d.s.cyl(.22, .42, h, 0, -3.5, z, '#6a5442', { seg: 9 }); d.s.cyl(.4, .4, h, 0, -3.5, z, '#000', { ghost: 1, hit: 1 }); for (const [f, w] of yd) { d.s.tube([[-w, -3.5 + h * f - .3, z], [0, -3.5 + h * f, z], [w, -3.5 + h * f + .25, z]], t => .13 - Math.abs(t - .5) * .12, '#5f4a3a', { seg: 8, sides: 6 }); d.c.surf((u, v) => [(u - .5) * 1.8 * w, -3.5 + h * f - v * 3.4 * (.55 + .45 * Math.sin(u * 9 + z)), z + Math.sin(v * 2.5) * .8 + Math.sin(u * 5) * .2], 9, 5, '#cfc3a6', { sway: (a, b) => clamp((-3.5 + h * f - b) * .2), g: [.65, 1] }); } d.s.cyl(.75, .6, .5, 0, -3.5 + h * .8, z, PAL.dark, { seg: 10 }); };
    d.at(c.x + 8.5, y + 4.3, c.z - 4.0, ry, d => {
      hull(d.c, { L, W, D, sheer: sh, s0: .16, s1: 1, cols, nu: 20, nv: 18, stripe: PAL.gold }); ribs(d, L, W, D, sh, [.04, .1, .2, .32, .44, .56, .68, .8, .9]);
      for (let i = 0; i < 22; i++) { const z = 3.6 + i * .56, s = z / (L / 2), w = 2 * W * Math.pow(Math.max(0, 1 - Math.pow(s, 2.5)), .72) * .95; if (i === 6 || i === 7 || i === 13) continue; d.s.box(w, .13, .5, 0, -.6, z, cols[i % 4], { j: .1 }); } d.s.box(W * 1.7, .3, 9.5, 0, -.78, 8.4, '#000', { ghost: 1, hit: 1 }); d.s.box(W * 1.0, .3, 3.6, 0, -.78, 14.4, '#000', { ghost: 1, hit: 1 });
      for (const s of [-1, 1]) { d.s.box(.5, 6.6, 9, s * (W - .55), -5.2, 7.5, '#000', { ghost: 1, hit: 1, ry: s * -.07 }); d.s.box(.5, 7.6, 7.2, s * 2.9, -4.6, 14.8, '#000', { ghost: 1, hit: 1, ry: s * -.62 }); }
      mast(d, 8, 21, [[.55, 4.4], [.78, 3.2]]); d.s.tube([[0, 1.5, 18.4], [0, 3.4, 22], [0, 5.2, 25.6]], t => lerp(.3, .1, t), '#6a5442', { seg: 6, sides: 7 });
      // figurehead: a gold marigold
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; d.s.ball(.42, .2, .12, Math.cos(a) * .72, 1.3 + Math.sin(a) * .72, 20.0, PAL.gold, { rz: a, seg: 8, glow: .25 }); } d.s.ball(.42, .42, .3, 0, 1.3, 20.05, '#d9822f', { seg: 10 });
    }, 1, .03, .10);
    d.at(c.x - 7.5, y + 3.9, c.z + 3.4, ry - .16, d => {
      hull(d.c, { L, W, D, sheer: sh, s0: -1, s1: -.17, transom: .7, cols, nu: 20, nv: 16, stripe: PAL.gold }); ribs(d, L, W, D, sh, [-.94, -.8, -.66, -.52, -.4, -.28, -.18, -.1]);
      d.s.box(W * 1.44, 5.2, .22, 0, -2.6, -18.9, cols[1]); for (let i = -2; i <= 2; i++) { d.s.box(.95, 1.1, .1, i * 1.35, .4, -19.05, '#ffcf7a', { glow: .8 }); d.s.box(1.1, .1, .14, i * 1.35, .35, -19.08, PAL.gold); d.s.box(1.1, .1, .14, i * 1.35, 1.45, -19.08, PAL.gold); } d.s.box(W * 1.5, .3, 5.5, 0, 2.3, -16.4, cols[0], { hit: 1 }); d.s.box(W * 1.44, 2.9, .2, 0, -.6, -13.7, cols[2]); d.s.box(1.4, 2, .24, 0, -.6, -13.68, '#2a2420');
      for (let i = 0; i < 16; i++) { if (i === 5 || i === 9) continue; d.s.box(W * 1.86, .13, .5, 0, -.6, -12.9 + i * .56, cols[(i + 1) % 4], { j: .1 }); } d.s.box(W * 1.8, .3, 9.4, 0, -.78, -8.6, '#000', { ghost: 1, hit: 1 });
      for (const s of [-1, 1]) { d.s.box(.5, 7, 9.6, s * (W - .5), -5.2, -8.2, '#000', { ghost: 1, hit: 1 }); d.s.box(.5, 9, 6, s * (W * .82), -5, -15.6, '#000', { ghost: 1, hit: 1, ry: s * .1 }); rail(d.s, [s * W * .72, 2.6, -18.8], [s * W * .78, 2.6, -13.8], .9); } d.s.box(W * 1.4, 7, .5, 0, -5, -18.9, '#000', { ghost: 1, hit: 1 });
      mast(d, -7, 17, [[.62, 3.8]]); lamp(d.s, 0, 2.7, -18.6, 3);
    }, 1, -.05, -.13);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3 + i * .8, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (i % 3) d.s.box(.35, .12, 2.6, x, G(x, z), z, cols[i % 4], { ry: a, rz: .1 }); else barrel(d.s, x, G(x, z) - .1, z, 1.1); }
    for (let i = 0; i < 4; i++) d.at(c.x + 15 - i * 5, G(c.x + 15 - i * 5, c.z + 11 + i) + .25, c.z + 11 + i, i * 1.3, d => { d.s.cyl(.2, .27, 2, 0, 0, 0, PAL.iron, { rz: Math.PI / 2 - .12, seg: 10, c: 1 }); d.s.torus(.2, .05, -1, .1, 0, PAL.iron, { ry: Math.PI / 2, seg: 10 }); });
    d.done(scene); anchor(c.x + 8.5 + Math.sin(ry) * 8, y + 4.3 + 14.6, c.z - 4 + Math.cos(ry) * 8); anchor(c.x - 7.5 - Math.sin(ry - .16) * 7, y + 3.9 + 11.2, c.z + 3.4 - Math.cos(ry - .16) * 7);
    live.chests.push({ x: c.x + 8.5 + Math.sin(ry) * 11, z: c.z - 4 + Math.cos(ry) * 11, y: y + 3.75, big: 1, id: 'marigold' }, { x: c.x - 7.5 - Math.sin(ry) * 10, z: c.z + 3.4 - Math.cos(ry) * 10, big: 1, id: 'hold' });
  }

  function bones() {
    const d = new Duo(600, solids), c = P.bones, r = rng(6); d.s.tag = 'bone'; const B = (x, y, z) => Cc(PAL.bone).lerp(Cc('#a9b7a4'), clamp(.4 - y * .08) * .8), ry = 2.3, C = Math.cos(ry), S = Math.sin(ry), W = (lx, lz) => [c.x + lx * C + lz * S, c.z - lx * S + lz * C];
    for (let i = 0; i < 11; i++) { const z = -15 + i * 3, k = Math.sin((i + 1.4) / 12.5 * Math.PI), H = 7.6 * k + .8, wd = 5 * k + .5; for (const s of [-1, 1]) { const f = (lx, y, lz) => { const [x, zz] = W(lx * s, lz); return [x, G(x, zz) + y, zz]; }; d.s.tube([f(wd * .9, -.8, z + .6), f(wd * 1.12, H * .42, z + .2), f(wd * .72, H * .86, z), f(.2, H, z - .2)], t => .30 - Math.abs(t - .45) * .26, B, { seg: 14, sides: 7, glow: .1 }); const [hx, hz] = W(wd * 1.02 * s, z + .4); d.s.cyl(.4, .4, 4.4, hx, G(hx, hz) - .5, hz, '#000', { ghost: 1, hit: 1 }); } const [sx, sz] = W(0, z); d.s.ball(.55, .6, .8, sx, G(sx, sz) + H + .1, sz, B, { ry, seg: 9 }); d.s.box(.2, 1, .5, sx, G(sx, sz) + H + .4, sz, PAL.bone, { ry, rx: .3 }); d.s.box(1.4, 1, 3.1, sx, G(sx, sz) + H - .3, sz, '#000', { ghost: 1, hit: 1, ry }); if (i === 5) anchor(sx, G(sx, sz) + H + 1.4, sz); }
    const [hx, hz] = W(0, 22), y = G(hx, hz); d.at(hx, y, hz, ry, d => { d.s.ball(3.1, 2.5, 4.4, 0, 1.4, 0, B, { seg: 20, g: [.75, 1.05] }); d.s.ball(1.7, .9, 4.6, 0, .9, 5.2, B, { seg: 14 }); for (const s of [-1, 1]) { d.s.ball(.85, .8, .9, s * 2.35, 1.9, 1.2, '#3a4246', { seg: 12 }); d.s.torus(.85, .2, s * 2.55, 1.9, 1.2, PAL.bone, { ry: Math.PI / 2 + s * .25, seg: 16 }); d.s.tube([[s * 2.6, .5, -1], [s * 3.4, -.1, 4], [s * 1.6, .1, 10.4]], t => lerp(.5, .2, t), B, { seg: 10, sides: 7 }); d.s.ball(.3, .3, .3, s * 2.6, 1.9, 1.35, '#8ff3e6', { seg: 8, glow: 2 }); } d.s.ball(3.0, 2.4, 4.3, 0, 1.4, 0, '#fff', { hit: 1, seg: 3 }); });
    d.done(scene); const [cx, cz] = W(0, -2); live.chests.push({ x: cx, z: cz, big: 1, id: 'bones' });
  }

  function temple() {
    const d = new Duo(700, solids), y = -13.2, k = d.s, r = rng(12); k.tag = 'temple'; const o1 = PAL.old, o2 = PAL.old2, st = (x, yy, z) => Cc(o2).lerp(Cc('#c9d0bd'), clamp(yy * .06 + .45));
    // floor: rings of tiles and the phases of the moon
    for (const [ra, rb, a, b, n] of [[31, 24, '#7d8d86', '#93a196', 48], [24, 16.5, '#a9b09c', '#8c9a90', 40], [16.5, 9.5, '#5f8587', '#6f9694', 32]]) k.add(ring(ra, rb, n), (x, yy, z) => (Math.floor((Math.atan2(z, x) / TAU + .5) * n + (Math.hypot(x, z) > (ra + rb) / 2 ? .5 : 0)) % 2 ? a : b), { j: 0 }, new THREE.Matrix4().makeTranslation(0, y + .05, 0));
    k.cyl(31, 31, .3, 0, y - .25, 0, '#000', { ghost: 1, hit: 1 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = Math.cos(a) * 20.2, z = Math.sin(a) * 20.2; k.cyl(1.1, 1.1, .05, x, y + .05, z, '#e9e4c9', { seg: 22, glow: .35 }); const p = (i % 8 - 4) / 4; if (Math.abs(p) > .1) k.cyl(1.12, 1.12, .055, x - Math.sin(a) * p * 1.5, y + .052, z + Math.cos(a) * p * 1.5, '#8c9a90', { seg: 22, j: 0 }); }
    // colonnade, partly fallen
    for (let i = 0; i < 20; i++) {
      const a = (i + .5) / 20 * TAU, x = Math.cos(a) * 28, z = Math.sin(a) * 28, h = [8.2, 8.2, 3.1, 8.2, 8.2, 5.4, 1.6, 8.2, 8.2, 8.2][i % 10], h2 = [8.2, 8.2, 3.1, 8.2, 8.2, 5.4, 1.6, 8.2, 8.2, 8.2][(i + 1) % 10];
      k.cyl(1.05, 1.15, .5, x, y, z, st, { seg: 14 }); k.cyl(.62, .74, h - .9, x, y + .5, z, st, { seg: 12, hs: 3 }); for (let j = 0; j < 8; j++) { const b = j / 8 * TAU; k.cyl(.07, .08, h - 1, x + Math.cos(b) * .68, y + .5, z + Math.sin(b) * .68, o2, { seg: 4 }); } k.cyl(.8, .8, h, x, y, z, '#000', { ghost: 1, hit: 1 });
      if (h > 8) { k.cyl(1.05, .72, .5, x, y + h - .45, z, o1, { seg: 14 }); if (h2 > 8) { const m = a + TAU / 40, X = Math.cos(m) * 28, Z = Math.sin(m) * 28; k.box(9.4, .9, 1.7, X, y + h, Z, st, { ry: -m + Math.PI / 2, hit: 1, b: .08 }); k.box(9.7, .3, 2.1, X, y + h + .9, Z, o1, { ry: -m + Math.PI / 2, b: .06 }); } } else { for (let j = 0; j < 2; j++) { const X = x + r.range(-3.4, -1.6) * Math.cos(a) + r.range(-1.5, 1.5), Z = z + r.range(-3.4, -1.6) * Math.sin(a) + r.range(-1.5, 1.5); k.cyl(.66, .66, 1.9, X, y + .62, Z, st, { seg: 12, rz: Math.PI / 2, ry: r() * 6, c: 1 }); k.cyl(1, 1, 1.2, X, y, Z, '#000', { ghost: 1, hit: 1 }); } }
    }
    // the spire: its tip stays above water at high tide
    for (const [R, h, yy] of [[9.2, .55, 0], [7.6, .55, .55], [6.0, .55, 1.1]]) k.cyl(R, R + .15, h, 0, y + yy, 0, st, { seg: 8, hit: 1, ry: TAU / 16 });
    const T = y + 1.65; k.cyl(1.35, 3.3, 14.6, 0, T, 0, st, { seg: 8, ry: TAU / 16, hs: 6 }); k.cyl(2.9, 2.9, 7, 0, T, 0, '#000', { ghost: 1, hit: 1 }); k.cyl(2.0, 2.0, 7.6, 0, T + 7, 0, '#000', { ghost: 1, hit: 1 });
    for (const [h, R] of [[2.6, 3.1], [6.2, 2.65], [9.8, 2.15], [13.4, 1.65]]) { k.cyl(R + .12, R + .2, .32, 0, T + h, 0, o1, { seg: 8, ry: TAU / 16 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.ball(.2, .2, .2, Math.cos(a) * (R + .16), T + h + .16, Math.sin(a) * (R + .16), '#9ff4ea', { seg: 7, glow: 1.4 }); } }
    k.cyl(1.9, 1.5, .5, 0, T + 14.4, 0, o1, { seg: 8, hit: 1, ry: TAU / 16 });
    for (const s of [0, 1]) { d.at(0, T, s ? -3.12 : 3.12, s ? Math.PI : 0, d => { d.s.slab([[-1.2, 0], [1.2, 0], [1.2, 2.2], [.75, 3], [0, 3.3], [-.75, 3], [-1.2, 2.2]], .3, 0, 0, -.2, '#4e6f72', { bevel: .06 }); d.s.torus(.62, .1, 0, 1.75, .18, '#cfe9d8', { seg: 24, glow: .9 }); d.s.torus(.62, .1, .26, 1.75, .19, '#4e6f72', { seg: 24 }); }, 1, -.1); }
    anchor(0, T + 16.8, 0, { big: 1 }); live.spireTop = new THREE.Vector3(0, T + 14.9, 0);
    // five arches for the bells
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + Math.PI / 2, x = Math.cos(a) * 14.4, z = Math.sin(a) * 14.4, s = 1.18 - i * .13; d.at(x, y + .1, z, -a + Math.PI / 2, d => { for (const q of [-1, 1]) { d.s.box(.7, 4.0, .8, q * 1.75, 0, 0, st, { hit: 1, b: .09 }); d.s.box(1, .4, 1.1, q * 1.75, 0, 0, o2, { b: .06 }); } d.s.box(4.9, .7, 1.0, 0, 4, 0, st, { b: .1, hit: 1 }); d.s.box(5.4, .28, 1.3, 0, 4.7, 0, o1, { b: .06 }); d.s.cyl(.06, .06, .55, 0, 3.5, 0, PAL.iron, { seg: 6 }); d.s.cyl(1.2, 1.35, .25, 0, 0, 0, o1, { seg: 18 }); }); live.bells.push({ x, y: y + 3.6, z, ry: -a + Math.PI / 2, s, i }); }
    // toppled giant heads watching from the steps
    for (const [a, R, t] of [[.5, 41, .35], [2.5, 43, -.3], [4.4, 40, .2]]) { const x = Math.cos(a) * R, z = Math.sin(a) * R; d.at(x, G(x, z) - .4, z, -a - Math.PI / 2, d => { d.s.box(3.4, 4.6, 3.2, 0, 0, 0, st, { b: .5, hit: 1 }); d.s.box(3.7, .8, 3.5, 0, 3.7, 0, o2, { b: .15 }); d.s.box(.7, 1.7, .7, 0, 1.6, 1.7, o1, { b: .12 }); for (const s of [-1, 1]) { d.s.ball(.42, .26, .2, s * .85, 2.95, 1.58, '#26383c', { seg: 9 }); d.s.ball(.13, .13, .08, s * .85, 2.95, 1.76, '#8ff3e6', { seg: 7, glow: 2 }); d.s.box(.35, 1.9, 1.1, s * 1.8, 1.6, 0, o2, { b: .1 }); } d.s.box(1.7, .22, .2, 0, 1.0, 1.6, '#4c5c5a'); d.c.leaves(.8, 4.5, 0, 1.3, .35, 1.2, 30, .4, '#4a6b3c', '#8fae58'); }, 1, t * .4, t); }
    d.done(scene);
  }
  function ring(ra, rb, n) { const g = new THREE.RingGeometry(rb, ra, n * 2, 2).toNonIndexed(); g.rotateX(-Math.PI / 2); return tri(g); }
  // give each triangle's three corners the same position when choosing colours, so tiles have crisp edges
  function tri(g) { return g; }

  function windmere() {
    const d = new Duo(800, solids), c = P.windTop, k = d.s; k.tag = 'stone';
    const mill = (x, z, ry, col, s = 1) => { const y = G(x, z); d.at(x, y - .3, z, ry, d => { d.s.cyl(1.7, 2.5, 7.4, 0, 0, 0, PAL.plaster, { seg: 14, hs: 2, g: [.82, 1.03] }); d.s.cyl(2.3, 2.6, .9, 0, 0, 0, PAL.stone2, { seg: 14 }); d.s.cyl(2.6, 3.0, 3.4, 0, -3.3, 0, PAL.stone2, { seg: 14 }); d.s.cyl(2.2, 2.2, 7.4, 0, 0, 0, '#000', { ghost: 1, hit: 1 }); d.s.lathe([[2.15, 0], [2.0, .3], [1.3, 1.5], [.4, 2.3], [0, 2.45]], 0, 7.4, 0, col, { seg: 14 }); d.s.cyl(.2, .2, 1.6, 0, 7.6, 1.5, PAL.dark, { rx: Math.PI / 2, seg: 8, c: 1 }); d.at(0, .3, 2.35, 0, d => d.s.slab([[-.5, 0], [.5, 0], [.5, 1.3], [0, 1.8], [-.5, 1.3]], .1, 0, 0, -.12, col, { bevel: .03 }), 1, -.1); for (const [a, h] of [[.9, 3.4], [-1.1, 4.8], [2.6, 3.9]]) d.s.ball(.34, .34, .12, Math.sin(a) * 2.0, h, Math.cos(a) * 2.0, '#ffd992', { ry: a, seg: 12, glow: 1.9 }); }, s);
      const m = new Kit(9), w = new Kit(10); for (let i = 0; i < 4; i++) m.at(0, 0, 0, 0, m => { m.box(.16, 4.3, .12, 0, .2, 0, PAL.dark); for (let j = 0; j < 7; j++) m.box(1.0, .05, .05, .5, .9 + j * .54, .02, PAL.wood); }, 1, 0, i * Math.PI / 2), w.at(0, 0, 0, 0, w => w.surf((u, v) => [.08 + u * .95, .8 + v * 3.6, .06 + Math.sin(u * Math.PI) * .14], 3, 5, i % 2 ? PAL.cream : col, {}), 1, 0, i * Math.PI / 2); m.ball(.3, .3, .3, 0, 0, .1, PAL.brass, { seg: 9 });
      const g = new THREE.Group(); for (const [q, mt] of [[m, solidMat], [w, clothMat]]) { const e = new THREE.Mesh(q.build(), mt); e.castShadow = true; g.add(e); } g.position.set(x + Math.sin(ry) * 2.45 * s, y - .3 + 7.6 * s, z + Math.cos(ry) * 2.45 * s); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g); live.mills.push(g); live.vents.push({ x: x + Math.sin(ry) * 6.5, z: z + Math.cos(ry) * 6.5, y, r: 3.4, h: 27, k: 'wind' }); };
    mill(c.x + 33, c.z + 34, .5, PAL.coral); mill(c.x - 43.6, c.z + 15.2, -1.2, PAL.teal, .95); mill(c.x + 30.8, c.z - 35.4, 2.4, PAL.gold, .9);
    // the wind temple on the summit
    const y = G(c.x, c.z); d.at(c.x, y, c.z, 0, d => {
      d.s.cyl(7.4, 7.9, .7, 0, -.4, 0, PAL.stone, { seg: 24, hit: 1 }); d.s.cyl(5.6, 5.6, .3, 0, .3, 0, '#e3d5b8', { seg: 24, hit: 1 }); d.s.cyl(1.0, 1.25, 1.0, 0, .6, 0, PAL.stone, { seg: 10, hit: 1 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .26, x = Math.cos(a) * 6.3, z = Math.sin(a) * 6.3; d.s.cyl(.42, .52, 5.2, x, .3, z, PAL.plaster, { seg: 10 }); d.s.cyl(.55, .55, 5.4, x, .3, z, '#000', { ghost: 1, hit: 1 }); d.s.cyl(.72, .5, .4, x, 5.4, z, PAL.stone, { seg: 10 }); const b = a + TAU / 6, X = Math.cos(b) * 6.3, Z = Math.sin(b) * 6.3, n = []; for (let j = 0; j <= 8; j++) { const t = j / 8; n.push([lerp(x, X, t), 5.9 + Math.sin(t * Math.PI) * 1.5, lerp(z, Z, t)]); } if (i !== 1) d.s.tube(n, .24, PAL.stone, { seg: 14, sides: 6 }); d.c.surf((u, v) => [x + (u - .5) * .1 + v * v * 1.6 * Math.cos(a + 1.2), 5.2 - v * 1.4 + u * .7 - .7, z + v * 1.9 * Math.sin(a + 1.2) * .8 + v * .4], 2, 7, [PAL.coral, PAL.gold, PAL.teal][i % 3], { sway: (px, py, pz) => Math.hypot(px - x, pz - z) * 1.1 }); }
    }); live.windLens = new THREE.Vector3(c.x, y + 2.4, c.z);
    // flag lines and cairns along the path up, and moonstones for climbing the short way
    for (let i = 0; i < 9; i++) { const a = -.4 + i * 1.32, R = 61 - i * 3.6, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R, g = G(x, z); if (g < 1) continue; d.s.cyl(.05, .07, 3.2, x, g - .2, z, PAL.dark, { seg: 6 }); d.c.surf((u, v) => [x + v * 1.7, g + 2.9 - u * .8 - v * .25, z + Math.sin(v * 3) * .2], 2, 6, [PAL.coral, PAL.gold, PAL.teal, PAL.cream][i % 4], { sway: (px) => Math.abs(px - x) * 1.1 }); d.s.ball(.55, .35, .5, x + .9, g + .1, z + .5, PAL.stone2, { seg: 8 }); d.s.ball(.38, .26, .36, x + .9, g + .55, z + .5, PAL.stone, { seg: 8 }); d.s.ball(.24, .18, .22, x + .9, g + .88, z + .5, PAL.stone2, { seg: 7 }); }
    d.done(scene);
    for (const [a, R, up] of [[1.05, 57, 9], [1.0, 45, 10], [1.12, 34, 10], [2.7, 56, 9], [2.75, 43, 9], [2.6, 33, 9], [-.6, 56, 9], [-.55, 42, 9]]) { const x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R; anchorPost(x, z, up); }
  }
  // A tall post with a moonstone on top: something to swing to
  function anchorPost(x, z, h) { const g = G(x, z), k = new Kit(1, solids); k.cyl(.11, .2, h, x, g - .4, z, PAL.dark, { seg: 7, hit: 1 }); k.tube([[x, g + h - 1.6, z], [x + .5, g + h - .7, z], [x + .35, g + h - .1, z]], .06, PAL.dark, { seg: 5, sides: 5 }); const m = new THREE.Mesh(k.build(), solidMat); m.castShadow = true; scene.add(m); anchor(x, g + h + .1, z); }

  function ember() {
    const d = new Duo(900, solids), c = P.crater, r = rng(31), k = d.s; k.tag = 'rock';
    const col = (x, z, R, h, n) => { const g = G(x, z); for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i) * R * 1.72, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, H = h * (1 - i / n * .75) * r.range(.8, 1.1) + g - G(X, Z); if (H < .4) continue; k.cyl(R, R * 1.02, H + 1, X, G(X, Z) - 1, Z, i % 3 ? '#5a4a4e' : '#6a5759', { seg: 6, hit: 1, ry: .3, g: [.6, 1.1], j: .1 }); k.cyl(R * .82, R * .86, .06, X, G(X, Z) + H, Z, '#7d686a', { seg: 6, ry: .3 }); } };
    for (const [a, R, s, h, n] of [[.3, 57, 1.1, 7, 13], [1.5, 62, 1.3, 8, 15], [2.45, 64, 1.0, 6, 11], [3.62, 68, 1.2, 9, 14], [4.75, 66, 1.1, 7, 12], [5.6, 59, 1.3, 8, 13], [2.0, 27.5, .8, 5, 6], [4.2, 25, .8, 5, 6]]) col(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R, s, h, n);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4, x = c.x + Math.cos(a) * 13.4, z = c.z + Math.sin(a) * 13.4, g = G(x, z); d.at(x, g - .2, z, -a, d => { d.s.box(.9, 1.5, .9, 0, 0, 0, '#6a5759', { b: .12, hit: 1 }); d.s.box(1.2, .25, 1.2, 0, 1.5, 0, '#7d686a', { b: .06 }); d.s.ball(.3, .36, .3, 0, 2.05, 0, '#ff9a4a', { seg: 9, glow: 2.4 }); }); }
    d.done(scene);
    for (const [a, R] of [[.9, 38], [2.9, 40], [5.2, 38], [0, 0]]) { const x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R; live.vents.push({ x, z, y: G(x, z), r: 2.6, h: R ? 26 : 34, k: 'steam' }); }
    for (const [a, R, h] of [[1.9, 52, 9], [1.75, 38, 10], [4.0, 50, 9], [4.1, 36, 9]]) anchorPost(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R, h);
  }

  function drumtop() {
    const d = new Duo(1000, solids), c = P.drumTop, k = d.s, y = G(c.x, c.z);
    // bouncing drum mushrooms, laid out as a way up
    const M = [[-3.05, 52, 1.7], [-2.9, 44, 1.5], [-2.72, 36, 1.7], [-2.95, 27, 1.5], [.4, 50, 1.7], [.55, 41, 1.5], [.42, 32, 1.7], [1.9, 49, 1.8], [1.75, 38, 1.6], [-1.3, 47, 1.7], [-1.45, 36, 1.6]];
    M.forEach(([a, R, s], i) => { const x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R, g = G(x, z), kk = new Kit(20 + i); kk.lathe([[0, 0], [.55, 0], [.42, .5], [.4, 1.0], [.6, 1.25]].map(p => [p[0] * s, p[1] * s]), 0, 0, 0, '#f1e2c8', { seg: 14, g: [.75, 1.05] }); kk.lathe([[.5, 1.12], [1.15, 1.0], [1.38, 1.14], [1.36, 1.38], [1.12, 1.52], [1.05, 1.55]].map(p => [p[0] * s, p[1] * s]), 0, 0, 0, i % 2 ? '#d9553c' : '#c9443f', { seg: 20 }); kk.cyl(1.08 * s, 1.08 * s, .05 * s, 0, 1.52 * s, 0, '#ffe9c4', { seg: 20 }); kk.torus(1.1 * s, .06 * s, 0, 1.55 * s, 0, PAL.rope, { rx: Math.PI / 2, seg: 22, sides: 5 }); for (let j = 0; j < 9; j++) { const b = j / 9 * TAU; kk.ball(.13 * s, .10 * s, .06 * s, Math.cos(b) * 1.37 * s, 1.24 * s, Math.sin(b) * 1.37 * s, '#fff0d8', { ry: -b + Math.PI / 2, seg: 7 }); }
      const m = new THREE.Mesh(kk.build(), solidMat); m.position.set(x, g - .1, z); m.castShadow = m.receiveShadow = true; scene.add(m); live.bounce.push({ x, z, y: g - .1 + 1.57 * s, r: 1.2 * s, m, s: 0, n: i }); solids.cyl(new THREE.Matrix4().makeTranslation(x, g + .55 * s, z), .55 * s, 1.1 * s, 'drum'); solids.cyl(new THREE.Matrix4().makeTranslation(x, g - .1 + 1.30 * s, z), 1.3 * s, .5 * s, 'drum'); });
    // the drum circle on the summit: eight shell drums that play when you land on them
    d.at(c.x, y, c.z, 0, d => { d.s.cyl(10.4, 10.8, .4, 0, -.28, 0, '#b48a5e', { seg: 30, hit: 1 }); d.s.cyl(9.7, 9.7, .05, 0, .12, 0, (x, yy, z) => (Math.floor(Math.hypot(x, z) * .9) % 2 ? '#c9a06f' : '#bd9263'), { seg: 36 }); d.s.cyl(1.5, 1.7, .5, 0, .1, 0, PAL.stone2, { seg: 12, hit: 1 }); for (let i = 0; i < 5; i++) d.s.cyl(.09, .11, 1.1, Math.cos(i * 1.26) * .5, .5, Math.sin(i * 1.26) * .5, PAL.dark, { rx: Math.sin(i * 1.26) * -.5, rz: Math.cos(i * 1.26) * .5, seg: 6 }); d.s.cone(.5, 1.2, 0, .75, 0, '#ffb14a', { seg: 7, glow: 2.6, sway: .3 });
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; d.at(Math.cos(a) * 12.6, G(c.x + Math.cos(a) * 12.6, c.z + Math.sin(a) * 12.6) - y, Math.sin(a) * 12.6, -a - Math.PI / 2, d => { d.s.cyl(.55, .7, 3.6, 0, -.3, 0, '#8d5f3f', { seg: 9, hit: 1 }); for (const [yy, cc] of [[.7, PAL.coral], [1.7, PAL.gold], [2.7, PAL.teal]]) d.s.cyl(.62, .66, .18, 0, yy, 0, cc, { seg: 9 }); for (const s of [-1, 1]) { d.s.ball(.17, .22, .1, s * .26, 2.3, .58, '#fff3d6', { seg: 8 }); d.s.ball(.08, .1, .06, s * .26, 2.28, .68, '#2b2420', { seg: 6 }); d.s.surf((u, v) => [s * (.55 + v * .8), 2.4 + (u - .5) * .7 * (1 - v) + v * .5, 0], 1, 3, PAL.coral); d.s.surf((u, v) => [s * (.55 + v * .8), 2.4 + (.5 - u) * .7 * (1 - v) + v * .5, 0], 1, 3, PAL.coral); } d.s.box(.7, .22, .2, 0, 1.35, .58, '#fff3d6'); d.s.cone(.7, .6, 0, 3.3, 0, '#8a9a4a', { seg: 9 }); }); } });
    d.done(scene);
    const dc = ['#ff7a6b', '#ffa95c', '#ffd45e', '#b9d85c', '#5fd0a8', '#5bb8e0', '#8f8fe8', '#e08fd0']; for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * .62, R = 6.6, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R, s = 1.35 - i * .055, kk = new Kit(40 + i); kk.lathe([[.0, 0], [.8, 0], [.98, .22], [.92, .5], [.86, .52]].map(p => [p[0] * s, p[1] * s]), 0, 0, 0, PAL.wood2, { seg: 20 }); kk.cyl(.88 * s, .88 * s, .05, 0, .5 * s, 0, dc[i], { seg: 22, glow: .25 }); kk.torus(.9 * s, .05, 0, .52 * s, 0, PAL.cream, { rx: Math.PI / 2, seg: 24, sides: 5 }); const m = new THREE.Mesh(kk.build(), solidMat); m.position.set(x, y + .12, z); m.castShadow = m.receiveShadow = true; scene.add(m); live.drums.push({ x, z, y: y + .12 + .54 * s, r: .95 * s, m, i, s: 0, col: dc[i] }); solids.cyl(new THREE.Matrix4().makeTranslation(x, y + .12 + .27 * s, z), .92 * s, .54 * s, 'pad' + i); }
    for (const [a, R, h] of [[2.9, 56, 8], [2.95, 38, 8]]) anchorPost(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R, h);
  }

  function glasswood() {
    const d = new Duo(1100, solids), c = P.glassHeart, y = G(c.x, c.z), k = d.s, r = rng(77); k.tag = 'tree';
    // the heart tree
    const A = Cc('#cdbcff'), B = Cc('#8ff5ea'); const grow = (p, dir, len, rad, l) => { const e = p.map((v, i) => v + dir[i] * len), m = p.map((v, i) => (v + e[i]) / 2 + (i === 1 ? 0 : r.range(-.1, .1) * len)); k.tube([p, m, e], t => lerp(rad, rad * .7, t), A.clone().lerp(B, l * .22), { seg: 6, sides: 8, glow: l * .16, sway: l * .05 }); if (l >= 4) { k.ball(rad * 2, rad * 2, rad * 2, ...e, l % 2 ? '#ff9fd0' : '#9ffcf0', { seg: 7, glow: 1.6, sway: .25 }); return; } const n = l === 0 ? 5 : l === 3 ? 2 : 2 + (r() < .5 ? 1 : 0); for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .9, sp = r.range(.55, .95), v = [dir[0] * .7 + Math.cos(a) * sp, Math.max(.18, dir[1] * .7 + .1), dir[2] * .7 + Math.sin(a) * sp], q = Math.hypot(...v); grow(e, v.map(z => z / q), len * r.range(.62, .8), rad * .62, l + 1); } };
    grow([c.x, y - .6, c.z], [0, 1, 0], 6.4, 1.25, 0); k.cyl(1.4, 1.4, 7, c.x, y - .5, c.z, '#000', { ghost: 1, hit: 1 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * .3, L = r.range(3, 5.4), f = t => { const x = c.x + Math.cos(a + t * .5) * L * t, z = c.z + Math.sin(a + t * .5) * L * t; return [x, G(x, z) + (1 - t) * 1.6 - .1, z]; }; k.tube([f(.08), f(.4), f(.75), f(1)], t => lerp(.6, .1, t), '#a99ad8', { seg: 10, sides: 7, hit: 1 }); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = c.x + Math.cos(a) * 9, z = c.z + Math.sin(a) * 9; d.s.ball(.35, .5, .35, x, G(x, z) + .3, z, '#d8d0ee', { seg: 8 }); d.s.ball(.13, .13, .13, x, G(x, z) + .95, z, '#ffd2ea', { seg: 7, glow: 2.4 }); }
    d.done(scene); anchor(c.x + 1.2, y + 8.6, c.z + 1.0);
    for (const [a, R, h] of [[-.4, 52, 8], [-.5, 34, 8], [2.4, 50, 8]]) anchorPost(c.x + Math.cos(a) * R, c.z + Math.sin(a) * R, h);
  }

  function stacks() { for (const s of STACKS) anchor(s.x, s.top + 2.6, s.z, { stack: 1 }); }

  function shelf() { // buoys that mark the end of the shelf, and the arches people sail through
    const d = new Duo(1200, solids), k = d.s; k.tag = 'rock';
    for (const [x, z, ry, s] of [[-66, 78, .4, 1], [150, -104, 1.3, 1.25], [-160, -40, 2.2, 1.1], [60, 44, .9, .8]]) { const y = G(x, z), W = 8 * s, H = 13 * s, C = Math.cos(ry), S = Math.sin(ry), p = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * Math.PI; p.push([x + -Math.cos(a) * W * C, y - 2 + Math.pow(Math.sin(a), .7) * H, z + Math.cos(a) * W * S]); } k.tube(p, t => (2.5 - Math.sin(t * Math.PI) * 1.05) * s * (1 + .1 * Math.sin(t * 31)), (px, py, pz) => Cc('#7f776a').lerp(Cc('#a69a84'), clamp(.5 + .5 * Math.sin(py * 2.1 + px * .6))).lerp(Cc('#a5574e'), clamp((-3 - py) * .12) * .6), { seg: 30, sides: 12, j: 0 }); for (const q of [-1, 1]) k.cyl(2.7 * s, 2.7 * s, H * .72, x + q * W * .93 * C, y - 2, z - q * W * .93 * S, '#000', { ghost: 1, hit: 1 }); k.box(W * 1.1, 2.4 * s, 2.2 * s, x, y - 2 + H - 1.3 * s, z, '#000', { ghost: 1, hit: 1, ry }); anchor(x, y - 2 + H - 3.4 * s, z); }
    d.done(scene);
  }
}
