// Things you meet on the giant wave, and the boards you ride.
import * as THREE from 'three';
import { model, Kit } from './kit.js';
import { hull, barrel, lamp, PAL } from './props.js';
import { TAU, rng, lerp, clamp, smooth } from './core.js';

// Rounded, knobbly rock: a ball pushed in and out by a few waves
export function rock(k, seed, h = 1.5, cols = ['#2c3b46', '#5d7078', '#8fa39d'], o = {}) {
  const r = rng(seed), g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position, e2 = seed * 1.7, W = Array.from({ length: 7 }, () => [(r() - .5) * 5, (r() - .5) * 5, (r() - .5) * 5, r() * TAU]), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); let n = 0; for (const [a, b, c, e] of W) n += Math.sin(q.x * a + q.y * b + q.z * c + e); const m = 1 + n * .10 + Math.abs(Math.sin(q.x * 7.3 + q.z * 5.1 + e2) * Math.sin(q.y * 6.1 + q.x * 4.7)) * .10, u = q.y > 0 ? 1 - q.y * .30 : 1; p.setXYZ(i, q.x * m * u, q.y * m * h, q.z * m * u); } g.computeVertexNormals();
  // the seam of a ball has two sets of corners: give both the same direction
  const N = g.attributes.normal; for (let j = 0; j <= 14; j++) { const a = j * 21, b = a + 20, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  const C = cols.map(c => new THREE.Color(c)), t = new THREE.Color(); return k.add(g, (x, y, z) => { const u = clamp(y / h * .5 + .5 + Math.sin(x * 9 + z * 7 + y * 5) * .10); return u < .5 ? t.copy(C[0]).lerp(C[1], u * 2) : t.copy(C[1]).lerp(C[2], u * 2 - 1); }, { j: 0, ...o }, new THREE.Matrix4().makeTranslation(0, o.y || 0, 0));
}

// ---- boards ----
export const BOARDS = [
  ['#fff1d6', '#e8604c', '#2a9d95'], ['#1d3f63', '#ffd34d', '#fff1d6'], ['#2a9d95', '#fff1d6', '#eab54e'], ['#8b6bc0', '#ffd9ec', '#fff1d6'], ['#ffb64a', '#c93f3f', '#fff1d6'], ['#16243a', '#7fe3ff', '#c9f5ff'],
];
export function board(k, i = 0) {
  const [a, b, c] = BOARDS[i % BOARDS.length], A = new THREE.Color(a), B = new THREE.Color(b), D = new THREE.Color(c), t = new THREE.Color(), L = 1.02, half = v => .285 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, .002, .998), .86)), .56), rock2 = v => .22 * Math.pow(clamp((v - .62) / .38), 2.2) + .05 * Math.pow(clamp((.25 - v) / .25), 2);
  k.surf((u, v) => { const q = u * TAU, w = half(v), e = Math.sin(q); return [Math.cos(q) * w, rock2(v) + (e > 0 ? e * .045 : e * .030) * Math.min(1, w * 8), lerp(-L, L, v)]; }, 22, 34, (x, y, z, u, v) => {
    const w = half(v) || 1, s = Math.abs(x) / w, m = Math.hypot(x, z - .40), cres = m < .17 && Math.hypot(x - .07, z - .45) > .145; if (Math.sin(u * TAU) < -.05) return b; if (cres) return c; if (s < .10 && z < .12) return b; if (z > .72) return t.copy(B).lerp(A, .0); if (z > .64 && z < .69) return c; if (z < -.70 && z > -.78) return c; if (z <= -.78) return b; return t.copy(A).lerp(D, s > .86 ? .55 : 0);
  }, { j: 0, glow: i === 5 ? .35 : 0 });
  for (const [x, z, s] of [[0, -.80, 1], [-.12, -.62, .75], [.12, -.62, .75]]) k.slab([[-.09 * s, 0], [.09 * s, 0], [-.05 * s, -.19 * s], [-.11 * s, -.20 * s]], .016, x + .008, .0, z, b, { ry: Math.PI / 2, j: 0 });
}

// ---- in the way ----
const Cc = h => new THREE.Color(h);
export const SHAPES = {
  rock0: k => rock(k, 3, 1.55), rock1: k => { rock(k, 8, 2.1); k.at(.75, -.25, .3, 1, k => rock(k, 5, 1.0), .6); }, rock2: k => { rock(k, 12, 1.15); k.at(-.7, -.1, -.2, 2, k => rock(k, 21, 1.6), .62); },
  buoy: k => { k.lathe([[0, -.35], [.42, -.30], [.62, 0], [.55, .28], [.30, .42], [.16, 1.15], [.14, 1.35], [0, 1.35]], 0, 0, 0, (x, y) => (y > .42 ? (y > .8 ? '#fff1d6' : '#e8503f') : y > .12 ? '#fff1d6' : '#e8503f'), { seg: 16, j: 0 }); k.torus(.60, .05, 0, .02, 0, PAL.rope, { rx: Math.PI / 2, seg: 18 }); k.ball(.15, .18, .15, 0, 1.52, 0, '#ffd98a', { seg: 10, glow: 2.4 }); },
  barrel: k => k.at(0, 0, -.42, 0, k => barrel(k, 0, 0, 0, 1.25), 1, Math.PI / 2),
  float: k => { k.ball(.36, .36, .36, 0, .05, 0, '#e8604c', { seg: 14 }); k.torus(.36, .045, 0, .05, 0, '#fff1d6', { seg: 18, rx: Math.PI / 2 }); k.torus(.10, .03, 0, .42, 0, PAL.iron, { seg: 10 }); },
  crate: k => { k.box(.95, .95, .95, 0, -.1, 0, PAL.plank, { j: .1 }); for (const y of [-.12, .74]) k.box(1.0, .13, 1.0, 0, y, 0, PAL.wood, { b: .01 }); for (const s of [-1, 1]) k.box(.12, .9, 1.0, s * .44, -.08, 0, PAL.wood, { b: .01 }); },
  chest: k => { k.box(1.1, .56, .72, 0, 0, 0, '#7a4a3a', { b: .04 }); for (const x of [-.36, .36]) k.box(.13, .60, .77, x, -.01, 0, PAL.gold, { b: .02 }); k.at(0, .56, 0, 0, k => { k.add(new THREE.CylinderGeometry(.37, .37, 1.1, 14, 1, false, 0, Math.PI), '#8a5542', {}, new THREE.Matrix4().makeRotationZ(Math.PI / 2)); for (const x of [-.36, .36]) k.add(new THREE.CylinderGeometry(.395, .395, .13, 14, 1, false, 0, Math.PI), PAL.gold, {}, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, 0, 0)); }); k.box(.2, .24, .08, 0, .42, .37, '#ffe39a', { glow: 1 }); },
  // half a ship, bow up out of the wave
  bow: k => { k.at(0, .4, 0, 0, k => { hull(k, { L: 11, W: 2.3, D: 2.0, sheer: 1.4, s0: -.05, s1: 1, nu: 16, nv: 14, cols: ['#5d4636', '#74583f', '#4a382c'], stripe: '#b8433a' }); for (let i = 0; i < 5; i++) { const s = -.4 + i * .1; k.tube([[-2.25, .2, s], [-1.9, -1.0, s], [0, -1.9, s], [1.9, -1.0, s], [2.25, .2, s]].map(([x, y]) => [x * .98, y, -.25 + i * .9]), .09, '#3c2d24', { seg: 14, sides: 5 }); } k.box(3.6, .14, 3.4, 0, -.35, 1.6, '#8a6c4e', { b: .02 }); k.cyl(.13, .19, 4.6, 0, -.3, 1.4, '#4a382c', { rx: -.22, seg: 9 }); k.tube([[-1.7, 3.0, .75], [0, 3.1, .7], [1.6, 2.7, .75]], .07, '#4a382c', { seg: 6, sides: 5 }); }, 1, -.55); for (let i = 0; i < 5; i++) { const t = i / 5, z = 4.7 * t, w = 2.1 * Math.sqrt(1 - Math.pow(t, 2.6)), y0 = .4 + 2.9 * t - 1.8 * (1 - t * .6), y1 = 1.0 + 2.9 * t + 1.1 * t * t; for (const s of [-1, 1]) k.cyl(w * .56, w * .56, y1 - y0, s * w * .42, y0, z, '#000', { ghost: 1, hit: 1, seg: 6 }); } },
  mast: k => { k.cyl(.16, .24, 7.5, 0, -1.0, 0, '#5d4636', { seg: 10 }); k.cyl(.07, .10, 4.0, 0, 4.4, 0, '#74583f', { seg: 8, rz: Math.PI / 2, c: 1 }); k.lathe([[.45, 0], [.62, .5], [.60, .55], [.42, .05]], 0, 5.3, 0, '#74583f', { seg: 12 }); },
  ribs: k => { for (let i = 0; i < 6; i++) k.tube([[-4.6, -1.5, 0], [-4.5, 1.8, 0], [-3.0, 4.6, 0], [0, 5.8, 0], [3.0, 4.6, 0], [4.5, 1.8, 0], [4.6, -1.5, 0]].map(([x, y]) => [x, y + (i % 2 ? .1 : 0), (i - 2.5) * 2.2]), t => .23 - .05 * Math.sin(t * Math.PI), i % 2 ? '#cdbf9e' : '#b3a37f', { seg: 26, sides: 7 }); k.tube([[0, 5.9, -6.4], [0, 6.05, 0], [0, 5.9, 6.4]], .28, '#a8987a', { seg: 14, sides: 7 }); },
  shark: k => { const b = '#4f6f8c', w = '#e7edf0', C = Cc(b), Q = Cc(w), t = new THREE.Color(); k.lathe([[0, -1.55], [.10, -1.4], [.26, -.9], [.46, -.2], [.50, .3], [.40, .9], [.22, 1.35], [0, 1.6]].map(([r, y]) => [r, y]), 0, 0, 0, (x, y, z) => t.copy(C).lerp(Q, smooth(.02, .18, z)), { seg: 18, rx: Math.PI / 2, s: [.86, 1, 1], j: 0 });
    k.slab([[-.42, 0], [.32, 0], [-.10, .34], [-.38, .72], [-.52, .74]], .07, -.035, .40, 0, b, { ry: -Math.PI / 2, bevel: .015, j: 0 }); for (const s of [-1, 1]) k.at(s * .34, -.12, .28, 0, k => k.slab([[-.24, 0], [.22, 0], [-.12, .60], [-.34, .72]], .05, 0, 0, 0, b, { rx: 0, ry: -Math.PI / 2, rz: 0, bevel: .01, j: 0 }), 1, 0, -s * 1.95); k.slab([[-.10, -.05], [.22, -.05], [-.06, .30], [-.34, .78], [-.30, .28], [-.30, -.32], [-.40, -.55], [-.10, -.24]], .05, -.025, 0, -1.40, b, { ry: -Math.PI / 2, bevel: .01, j: 0 });
    for (const s of [-1, 1]) { k.ball(.095, .11, .10, s * .245, .15, .92, '#f8fbfc', { seg: 14, glow: .2 }); k.ball(.055, .068, .06, s * .295, .155, .965, '#17222c', { seg: 10 }); k.slab([[-.13, .0], [.12, -.05], [.12, .0], [-.13, .055]], .07, s * .25 - .035, .245, .93, '#2d4356', { ry: -Math.PI / 2 }); }
    for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.1; k.cone(.034, .10, Math.sin(a) * .25, -.115, 1.05 + Math.cos(a) * .24, '#ffffff', { rx: Math.PI, seg: 5 }); } k.ball(.23, .05, .24, 0, -.135, 1.06, '#a2404a', { seg: 12 }); },
  jelly: k => { k.ball(.62, .52, .62, 0, 0, 0, (x, y) => (y > .5 ? '#ffd2f2' : '#ff7fd0'), { seg: 20, half: 1, glow: .9, j: 0 }); k.torus(.60, .06, 0, .01, 0, '#ffe3f7', { rx: Math.PI / 2, seg: 26, sides: 6, glow: 1.6 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? .46 : .24; k.tube([[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 1.2, -.5, Math.sin(a) * r * 1.1], [Math.cos(a + .5) * r * .9, -1.0, Math.sin(a + .5) * r], [Math.cos(a + .2) * r * 1.1, -1.5 - (i % 3) * .2, Math.sin(a + .2) * r]], t => .035 * (1 - t * .8), '#ffa8e2', { seg: 10, sides: 5, glow: 1.4 }); } },
  finish: k => { for (const s of [-1, 1]) { k.cyl(.30, .46, 11, s * 9.5, -1.5, 0, '#fff1d6', { seg: 12 }); for (let i = 0; i < 5; i++) k.torus(.40 - i * .02, .09, s * 9.5, .6 + i * 2, 0, '#e8604c', { rx: Math.PI / 2, seg: 16, sides: 6 }); lamp(k, s * 9.5, 9.6, 0, 3.4); } k.tube([[-9.5, 9.2, 0], [-5, 8.4, 0], [0, 8.1, 0], [5, 8.4, 0], [9.5, 9.2, 0]], .10, PAL.rope, { seg: 20, sides: 6 }); },
  stack: k => { rock(k, 31, 2.3, ['#2c3b46', '#6d6a66', '#a99f8c']); k.at(.9, -.5, .4, 0, k => rock(k, 32, 1.6, ['#2c3b46', '#6d6a66', '#93b34c']), .55); k.at(-.9, -.6, -.5, 1, k => rock(k, 33, 1.3, ['#2c3b46', '#5f5a58', '#8b8274']), .5); k.ball(.52, .16, .52, 0, 1.62, 0, '#7fa845', { seg: 14 }); for (let i = 0; i < 3; i++) k.at(Math.sin(i * 2.2) * .26, 1.70, Math.cos(i * 2.2) * .26, i, k => { k.tube([[0, 0, 0], [.03, .25, 0], [.10, .48, 0]], .022, '#7a5a40', { seg: 5, sides: 5 }); k.leaves(.10, .52, 0, .20, .10, .20, 22, .16, '#4d7f3a', '#9cc95a'); }); },
  arch: k => { k.tube([[-1.4, -1, 0], [-1.35, .9, .1], [-.7, 2.0, .1], [.4, 2.15, 0], [1.2, 1.5, -.1], [1.5, .3, 0], [1.6, -1, 0]], t => .62 - .30 * Math.sin(t * Math.PI), (x, y) => (y > 1.9 ? '#8fb04a' : y > .3 ? '#8b8274' : '#4a5258'), { seg: 34, sides: 11 }); },
};
const made = {}; export const shape = k => { if (!made[k]) { made[k] = model(SHAPES[k], 7); made[k].userData.shared = 1; } return made[k]; };
export const boardShape = i => { const k = 'board' + i; if (!made[k]) { made[k] = model(q => board(q, i), 2); made[k].userData.shared = 1; } return made[k]; };
export { Kit };
