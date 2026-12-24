// Plants, corals, rocks and grass.
import * as THREE from 'three';
import { model } from './kit.js';
import { patch } from './gfx.js';
import { ISLES, HALF, laneD } from './world.js';
import { TAU, rng, clamp, smooth, lerp } from './core.js';

const LV = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
// the dapple breaks up the smooth ball inside each puff of leaves
export const leafMat = patch(LV(), { aux: 1, leaf: 1, cut: 1, key: 'leaf', color: 'diffuseColor.rgb*=mix(.70,1.30,smoothstep(.12,.62,texture2D(uNoi,(vW.xz+vW.y*vec2(.73,.41))*.36).a));' });
export const solidMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { aux: 1, key: 'solid' });
const wildMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { aux: 1, cut: 1, key: 'solid' });
export const clothMat = patch(LV(), { aux: 1, key: 'cloth' });
// Seaweed stands up in the water and flops over when the sea has gone
export const kelpMat = patch(LV(), {
  aux: 1, leaf: 1, cut: 1, key: 'kelp', vert: /* glsl */`{
    #ifdef USE_INSTANCING
    vec3 b0=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
    #else
    vec3 b0=vec3(w.x,w.y,w.z);
    #endif
    float hh=w.y-b0.y, room=max(tideAt(b0.xz,0.)-b0.y,.22+.12*sin(b0.x*3.)), over=max(hh-room,0.);
    float a=b0.x*1.7+b0.z*2.3, k=hh*.055; vec2 g=vec2(sin(uTime*.9+hh*.55+a),cos(uTime*.7+hh*.5+a*1.3));
    w.xz+=g*k*(over>0.?.3:1.); w.y-=over*.97; w.xz+=vec2(cos(a),sin(a))*over*.8;
    vec2 pf=w.xz-uPlayer.xz; float pd=length(pf), pk=smoothstep(1.25,.2,pd)*smoothstep(2.2,1.1,abs(w.y-uPlayer.y-.75))*smoothstep(0.,.5,hh); w.xz+=pf/max(pd,.05)*pk*.75;
  }`,
});

const palm = (s, q = 1) => model(k => {
  const r = k.r, lean = r.range(.7, 1.9), H = r.range(5.4, 7.6), top = [lean, H, 0];
  k.tube([[0, -.4, 0], [lean * .12, H * .28, 0], [lean * .5, H * .64, .06], top], t => lerp(.30, .15, t) * (1 + .10 * (Math.floor(t * 17) % 2)), (x, y) => (Math.floor(y * 2.6) % 2 ? '#a8855a' : '#8a6a48'), { seg: 34, sides: 8, sway: (x, y) => y * .05 });
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r() * .3, L = r.range(2.6, 3.4), up = r.range(.5, 1.25), dr = r.range(1.7, 2.7), c = Math.cos(a), q = Math.sin(a), g = r();
    k.surf((u, v) => {
      const m = u * 2 - 1, saw = (Math.round(v * 16) % 2) ? 1 : .5, w = .66 * Math.sin(Math.PI * Math.min(1, v * .86 + .10)) * (m === 0 ? 0 : saw), d = L * v, y = up * Math.sin(v * 1.7) - dr * v * v - Math.abs(m) * w * .55, sl = Math.abs(m) * w * .3;
      return [top[0] + c * (d + sl) - q * m * w, H + .05 + y, top[2] + q * (d + sl) + c * m * w];
    }, 2, 16, (x, y, z, u, v) => (new THREE.Color('#3c7f34').lerp(new THREE.Color(g > .5 ? '#9cc84a' : '#79b545'), v * .8 + Math.abs(u - .5) * .3)), { sway: (x, y, z) => .3 + Math.hypot(x - top[0], z) * .32, j: .08 });
  }
  for (let i = 0; i < 3; i++) k.ball(.17, .19, .17, top[0] + Math.cos(i * 2.1) * .22, H - .16, Math.sin(i * 2.1) * .22, '#6b4a2e', { seg: 8 });
}, s, q);

const puff = (s, lo, hi, core, fl, q = 1) => model(k => {
  const r = k.r, H = r.range(2.6, 3.7), b = r.range(-.4, .4);
  k.tube([[0, -.4, 0], [b * .4, H * .5, .1], [b, H, 0]], t => lerp(.34, .17, t), '#7a5a48', { seg: 8, sides: 8, g: [.75, 1.05] });
  const n = 6 + (r() * 2 | 0);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r(), d = i ? r.range(.9, 1.55) : 0, y = i ? H + r.range(-.2, .8) : H + 1.3, R = i ? r.range(.85, 1.25) : 1.35, x = b + Math.cos(a) * d, z = Math.sin(a) * d;
    if (i) k.tube([[b * .7, H * .7, 0], [lerp(b, x, .5), H, z * .5], [x, y, z]], t => lerp(.13, .06, t), '#6e5142', { seg: 5, sides: 5 });
    k.ball(R * .88, R * .77, R * .88, x, y, z, core, { seg: 10, sway: .6, g: [.72, 1.25] });
    k.leaves(x, y, z, R, R * .86, R, 150, .33, lo, hi);
    if (fl) k.leaves(x, y, z, R * 1.05, R * .92, R * 1.05, 15, .26, fl, '#fff3e0', { thin: .9, cut: -.2 });
  }
}, s, q);

const jungle = (s, q = 1) => model(k => {
  const r = k.r, H = r.range(7, 9.5);
  k.tube([[0, -.5, 0], [.15, H * .5, .1], [0, H, 0]], t => lerp(.52, .26, Math.pow(t, .6)), '#7d6250', { seg: 10, sides: 9, g: [.7, 1.05] });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r(); k.tube([[Math.cos(a) * 1.5, -.35, Math.sin(a) * 1.5], [Math.cos(a) * .75, .25, Math.sin(a) * .75], [Math.cos(a) * .25, 1.6, Math.sin(a) * .25]], t => lerp(.13, .24, t), '#705646', { seg: 6, sides: 6 }); }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + r() * .5, d = i ? r.range(1.3, 2.5) : 0, y = H + (i ? r.range(-1.1, .4) : .9), x = Math.cos(a) * d, z = Math.sin(a) * d, R = r.range(1.2, 1.7);
    if (i) k.tube([[0, H * .72, 0], [x * .5, y - .5, z * .5], [x, y, z]], t => lerp(.16, .07, t), '#6e5444', { seg: 5, sides: 5 });
    k.ball(R * .9, R * .44, R * .9, x, y, z, '#2c6e3c', { seg: 10, sway: .7, g: [.7, 1.3] }); k.leaves(x, y, z, R, R * .52, R, 120, .46, '#2b7340', '#86c152');
    if (r() < .6) { const l = r.range(1.4, 3.4); k.tube([[x, y - .2, z], [x + .1, y - l * .5, z], [x + r.range(-.3, .3), y - l, z]], .025, '#4c8a3c', { seg: 5, sides: 4, sway: (a2, b2) => (y - b2) * .5 }); }
  }
}, s, q);

const dragon = (s, q = 1) => model(k => {
  const r = k.r, H = r.range(2.4, 3.6);
  k.tube([[0, -.4, 0], [0, H * .6, 0], [0, H, 0]], t => lerp(.34, .24, t), '#6a4c46', { seg: 6, sides: 8 });
  const n = 6; for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r() * .4, d = r.range(1.0, 1.7), x = Math.cos(a) * d, z = Math.sin(a) * d, y = H + r.range(.7, 1.1);
    k.tube([[0, H * .92, 0], [x * .55, H + .35, z * .55], [x, y, z]], t => lerp(.19, .09, t), '#75534a', { seg: 6, sides: 6 });
    for (let j = 0; j < 13; j++) { const b = j / 13 * TAU + r(), L = r.range(.75, 1.05), up = r.range(.15, .75), c = Math.cos(b), q = Math.sin(b); k.surf((u, v) => { const m = u * 2 - 1, w = .10 * (1 - v) + .012; return [x + c * L * v - q * m * w, y + Math.sin(v * 1.9) * up * L, z + q * L * v + c * m * w]; }, 1, 3, r() < .5 ? '#e0683a' : '#c9452f', { sway: .7, g: [.7, 1.15], j: .12 }); }
  }
}, s, q);

const pine = (s, q = 1) => model(k => {
  const r = k.r, H = r.range(4.6, 6.4), ln = r.range(.9, 1.7);
  k.tube([[0, -.4, 0], [ln * .2, H * .4, 0], [ln, H, 0]], t => lerp(.27, .08, t), '#86705e', { seg: 8, sides: 7 });
  for (let i = 0; i < 6; i++) { const t = .36 + i * .115, y = H * t, R = lerp(1.5, .5, i / 5), x = ln * t * t + R * .35; k.ball(R * .82, R * .28, R * .7, x, y, 0, '#2d6b5b', { seg: 9, sway: .5 }); k.leaves(x, y, 0, R, R * .4, R * .85, 74, .36, '#357a66', '#93cf9f'); }
}, s, q);

// Glasswood's trees are land corals: pale branches with lights at the tips
const glass = (s, stem, tip, q = 1) => model(k => {
  const r = k.r, a0 = new THREE.Color(stem), a1 = new THREE.Color(tip);
  const grow = (p, d, len, rad, lvl) => {
    const e = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], m = [(p[0] + e[0]) / 2 + r.range(-.12, .12) * len, (p[1] + e[1]) / 2, (p[2] + e[2]) / 2 + r.range(-.12, .12) * len];
    k.tube([p, m, e], t => lerp(rad, rad * .68, t), a0.clone().lerp(a1, lvl * .3), { seg: 4, sides: 6, glow: lvl * .16, sway: lvl * .12 });
    if (lvl >= 3) { k.ball(rad * 2.1, rad * 2.1, rad * 2.1, ...e, tip, { seg: 7, glow: 1.5, sway: lvl * .12 }); return; }
    const n = lvl === 0 ? 4 : 2 + (r() < .45 ? 1 : 0);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 1.1, sp = r.range(.5, .85), v = [d[0] * .75 + Math.cos(a) * sp, Math.max(.25, d[1] * .75 + .18), d[2] * .75 + Math.sin(a) * sp], q = Math.hypot(...v); grow(e, v.map(z => z / q), len * r.range(.62, .82), rad * .66, lvl + 1); }
  };
  grow([0, -.4, 0], [0, 1, 0], r.range(1.9, 2.6), .30, 0);
}, s, q);

const bush = s => model(k => { for (let i = 0; i < 3; i++) { const x = k.r.range(-.5, .5), z = k.r.range(-.5, .5), R = k.r.range(.45, .7); k.ball(R * .8, R * .6, R * .8, x, R * .55, z, '#3a6d38', { seg: 8, hit: 1, tag: 'bush' }); k.leaves(x, R * .6, z, R, R * .8, R, 44, .36, '#4b8a40', '#bfe07a', { cut: -.35 }); } }, s);
const flower = (s, col) => model(k => { for (let i = 0; i < 7; i++) { const x = k.r.range(-.5, .5), z = k.r.range(-.5, .5), h = k.r.range(.28, .6); k.tube([[x, 0, z], [x + .03, h, z]], .013, '#5d9a45', { seg: 2, sides: 3, sway: .3 }); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; k.surf((u, v) => { const m = (u - .5) * .1 * Math.sin(Math.PI * (v * .8 + .2)), c = Math.cos(a), q = Math.sin(a), d = v * .12; return [x + .03 + c * d - q * m, h + .02 + v * .035, z + q * d + c * m]; }, 1, 2, col, { sway: .3, j: .1 }); } k.ball(.032, .025, .032, x + .03, h + .03, z, '#ffd766', { seg: 5, sway: .3 }); } }, s);
const fern = s => model(k => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + k.r(), L = k.r.range(.7, 1.1), c = Math.cos(a), q = Math.sin(a); k.surf((u, v) => { const m = u * 2 - 1, w = .17 * Math.sin(Math.PI * Math.min(1, v * .9 + .1)) * (Math.round(v * 8) % 2 ? 1 : .55); return [c * L * v - q * m * w, Math.sin(v * 2.1) * .52 * L, q * L * v + c * m * w]; }, 2, 8, '#58a34a', { sway: .5, g: [.6, 1.25], j: .12 }); } }, s);
const shroom = (s, cap, gl) => model(k => { for (let i = 0; i < 4; i++) { const x = k.r.range(-.35, .35), z = k.r.range(-.35, .35), h = k.r.range(.18, .55), R = h * .55; k.cyl(R * .2, R * .28, h, x, 0, z, '#efe2d2', { seg: 7 }); k.ball(R, R * .75, R, x, h * .92, z, cap, { seg: 10, half: 1, glow: gl, g: [.8, 1.15], hit: h > .3, tag: 'bush' }); } }, s);
const rock = (s, a, b, moss) => { let K; const G = model(k => { K = k;
  const r = k.r, q = [r() * 9, r() * 9, r() * 9], g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, sx = r.range(.8, 1.25), sy = r.range(.75, 1.15), sz = r.range(.8, 1.2);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + .16 * Math.sin(x * 3.1 + q[0]) + .13 * Math.sin(y * 4.3 + q[1]) + .13 * Math.sin(z * 3.7 + q[2]), f = Math.max(-.35, y) * n; P.setXYZ(i, x * n * sx, f * sy, z * n * sz); }
  const NN = g.attributes.normal; for (let i = 0; i < P.count; i++) { const v = new THREE.Vector3(P.getX(i) / (sx * sx), P.getY(i) / (sy * sy) + .1, P.getZ(i) / (sz * sz)).normalize(); v.x += .22 * Math.sin(P.getY(i) * 6 + q[0]); v.z += .22 * Math.sin(P.getX(i) * 6 + q[1]); v.normalize(); NN.setXYZ(i, v.x, v.y, v.z); }
  const A = new THREE.Color(a), B = new THREE.Color(b), M = new THREE.Color(moss);
  k.wide = new Float32Array(16); k.tall = 0; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q2 = ((Math.atan2(z, x) / TAU + 1) % 1) * 16, d = Math.hypot(x, z); k.tall = Math.max(k.tall, y); if (y > 0) for (const j of [Math.floor(q2) % 16, Math.ceil(q2) % 16]) k.wide[j] = Math.max(k.wide[j], d); }
  k.add(g, (x, y, z) => { const c = A.clone().lerp(B, clamp(.5 + .5 * Math.sin(y * 9 + x * 2))); return y > .35 * sy ? c.lerp(M, smooth(.35 * sy, .75 * sy, y + Math.sin(x * 5 + z * 4) * .12)) : c; }, { j: 0 });
}, s); G.userData.wide = K.wide; G.userData.tall = K.tall; return G; };

// Patches of reef, each a little garden of several corals
const PINKS = ['#ff6f7d', '#ff9a5c', '#ffd15c', '#c46bd6', '#5fd6c8', '#f2f0e6', '#ff5f9e'];
const reef = (s, far) => model(k => {
  const r = k.r, sg = far ? 1 : 3, sd = far ? 3 : 5;
  for (let n = 0; n < 9; n++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 2.6, x = Math.cos(a) * d, z = Math.sin(a) * d, t = n % 5, c = r.pick(PINKS), sc = r.range(.7, 1.3);
    if (t === 0) { // brain coral
      const R = .5 * sc; k.ball(R, R * .72, R, x, -.05, z, (px, py, pz) => new THREE.Color(c).multiplyScalar(.72 + .38 * Math.abs(Math.sin(px * 9 + Math.sin(pz * 8) * 2))), { seg: far ? 7 : 16, glow: .1, hit: 1, tag: 'reef' });
    } else if (t === 1) { // tubes
      let tall = 0;
      for (let i = 0; i < 6; i++) { const b = r() * TAU, e = r() * .32 * sc, h = r.range(.45, 1.15) * sc, X = x + Math.cos(b) * e, Z = z + Math.sin(b) * e, R = r.range(.07, .12) * sc; tall = Math.max(tall, h); k.cyl(R * 1.15, R * .8, h, X, -.1, Z, c, { seg: far ? 4 : 8, open: 1, g: [.55, 1.15], glow: .12 }); if (!far) k.torus(R * 1.1, R * .25, X, h - .1, Z, '#fff0d8', { rx: Math.PI / 2, seg: 8, sides: 4, glow: .55 }); }
      k.cyl(.36 * sc, .36 * sc, tall, x, -.1, z, 0, { ghost: 1, hit: 1, tag: 'reef' });
    } else if (t === 2) { // sea fan
      const tilt = r() * TAU, H = 1.05 * sc; k.box(1.5 * H, .92 * H, .18, x, -.1, z, 0, { ghost: 1, hit: 1, tag: 'reef', ry: -tilt }); for (let i = 0; i < 9; i++) { const f = (i / 8 - .5) * 2, L = H * (1 - f * f * .35), ex = Math.sin(f * 1.15) * L, ey = Math.cos(f * 1.15) * L, ca = Math.cos(tilt), sa = Math.sin(tilt); k.tube([[x, -.1, z], [x + ex * .45 * ca, ey * .55, z + ex * .45 * sa], [x + ex * ca, ey, z + ex * sa]], q => lerp(.045, .014, q) * (far ? 1.7 : 1), c, { seg: sg, sides: 3, glow: .22, g: [.6, 1.2], sway: .12 }); for (let j = 1; j < 4 && !far; j++) { const u = j / 4, X = x + ex * u * ca, Y = ey * u, Z = z + ex * u * sa, g2 = f > 0 ? 1 : -1; k.tube([[X, Y, Z], [X + g2 * .18 * ca, Y + .14, Z + g2 * .18 * sa]], .014, c, { seg: 1, sides: 3, glow: .3, sway: .12 }); } }
    } else if (t === 3) { // staghorn
      for (let i = 0; i < 6; i++) { const b = i / 6 * TAU + r(), L = r.range(.5, .95) * sc, X = x + Math.cos(b) * L * .55, Z = z + Math.sin(b) * L * .55; k.tube([[x, -.1, z], [lerp(x, X, .5), L * .45, lerp(z, Z, .5)], [X, L, Z]], q => lerp(.075, .035, q) * sc, c, { seg: sg, sides: sd, g: [.6, 1.1], glow: .1 }); k.ball(.055 * sc, .055 * sc, .055 * sc, X, L, Z, '#fff4dc', { seg: far ? 3 : 6, glow: 1.1 }); }
      k.cyl(.40 * sc, .40 * sc, .82 * sc, x, -.1, z, 0, { ghost: 1, hit: 1, tag: 'reef' });
    } else { // anemone
      k.cyl(.2 * sc, .26 * sc, .28 * sc, x, -.05, z, '#8a3f6b', { seg: far ? 5 : 10 }); k.cyl(.24 * sc, .24 * sc, .5 * sc, x, -.05, z, 0, { ghost: 1, hit: 1, tag: 'reef' }); for (let i = 0; i < 16; i++) { if (far && i % 3) { continue; } const b = i * 2.4, e = Math.sqrt(i / 16) * .2 * sc, X = x + Math.cos(b) * e, Z = z + Math.sin(b) * e; k.tube([[X, .2 * sc, Z], [X + Math.cos(b) * .08, .42 * sc, Z + Math.sin(b) * .08], [X + Math.cos(b) * .2, .52 * sc, Z + Math.sin(b) * .2]], q => lerp(.034, .02, q) * (far ? 2 : 1), c, { seg: far ? 1 : 3, sides: 3, glow: .5, sway: .5 }); }
    }
  }
}, s);
const kelp = s => model(k => { for (let i = 0; i < 5; i++) { const x = k.r.range(-.8, .8), z = k.r.range(-.8, .8), H = k.r.range(5, 9.4), a = k.r() * TAU, c = Math.cos(a), q = Math.sin(a); k.surf((u, v) => { const m = u * 2 - 1, w = .15 * (1 - v * .5) * (1 + .35 * Math.sin(v * 40)); return [x + c * m * w + Math.sin(v * 9 + i) * .16, v * H, z + q * m * w + Math.cos(v * 8 + i) * .16]; }, 1, 22, (X, Y) => new THREE.Color('#3f5a24').lerp(new THREE.Color('#b9a83c'), clamp(Y / 9)), { j: .1 }); for (let j = 1; j < 9; j++) { const y = H * j / 9, b = j * 2.2 + i; k.surf((u, v) => { const m = u * 2 - 1, w = .10 * Math.sin(Math.PI * Math.min(1, v + .1)); return [x + Math.cos(b) * v * .75 - Math.sin(b) * m * w, y + v * .2, z + Math.sin(b) * v * .75 + Math.cos(b) * m * w]; }, 1, 3, '#8d9a3a', { j: .15 }); } } }, s);
const seagrass = s => model(k => { for (let i = 0; i < 16; i++) { const x = k.r.range(-.7, .7), z = k.r.range(-.7, .7), H = k.r.range(.5, 1.2), a = k.r() * TAU; k.surf((u, v) => [x + Math.cos(a) * (u - .5) * .07 * (1 - v * .7) + v * v * .15, v * H, z + Math.sin(a) * (u - .5) * .07 * (1 - v * .7)], 1, 4, '#5fa05a', { g: [.6, 1.3], j: .15 }); } }, s);
const star = (s, c) => model(k => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.tube([[0, .04, 0], [Math.cos(a) * .16, .05, Math.sin(a) * .16], [Math.cos(a) * .32, .02, Math.sin(a) * .32]], t => lerp(.075, .02, t), c, { seg: 4, sides: 6 }); } k.ball(.1, .06, .1, 0, .045, 0, c, { seg: 8 }); }, s);
const scallop = (s, c) => model(k => { k.surf((u, v) => { const a = (u - .5) * 2.5, d = v * .26, w = 1 + .06 * Math.cos(u * 44); return [Math.sin(a) * d * w, .03 + Math.sin(v * 2.4) * .07 + .012 * Math.cos(u * 44) * v, Math.cos(a) * d * w]; }, 22, 5, c, { g: [.75, 1.1] }); }, s);

const LQ = new THREE.Quaternion(), LN = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Flora {
  constructor(scene, ground, solids, q) {
    this.g = ground; this.scene = scene; this.sol = solids; this.q = q; this.sets = []; this.used = []; const r = this.r = rng(99);
    const dn = .8, part = Math.min(1, q.plants / dn); // everybody gets the same world; slower machines only draw part of it, so two players always see the same rocks
    // --- islands ---
    const spot = (isle, n, gap, ok) => { const I = ISLES[isle], out = []; for (let t = 0; t < n * 40 && out.length < n; t++) { const a = r() * TAU, d = Math.sqrt(r()) * I.R * 1.15, x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d, h = ground.at(x, z); if (!ok(h, ground.slope(x, z), x, z) || this.clash(x, z, gap)) continue; this.used.push([x, z, gap]); out.push([x, h, z]); } return out; };
    const land = (lo, hi = 99, sl = .82) => (h, s, x, z) => h > lo && h < hi && s > sl && ground.maskAt(x, z, 1) < .25 && !this.kept(x, z);
    const T = (isle, geos, n, gap, ok, o) => { const p = spot(isle, n, gap, ok); geos.forEach((g, i) => this.put(g, p.filter((_, j) => j % geos.length === i), o)); };
    const L = .34, two = (f, ...a) => [f(...a), f(...a, L)], palms = [two(palm, 1), two(palm, 2), two(palm, 3)], trunk = { mat: leafMat, solid: .34, cast: 1, s: [.85, 1.25] };
    T('lantern', palms, 26, 4, land(1.0, 2.9), trunk); T('drum', palms, 18, 4, land(1.0, 3.0), trunk); T('cay', palms.slice(0, 1), 3, 6, (h, s, x, z) => h > .8 && Math.hypot(x - 94, z - 166) > 10.5, trunk); T('glass', palms, 7, 6, land(.9, 2.2), trunk);
    const pA = ['#cf5f42', '#ffb873', '#c8623f'], pG = ['#4d8f45', '#b4d466', '#4c8a42'];
    T('lantern', [two(puff, 4, ...pA, '#ffe6b8'), two(puff, 5, ...pG, null), two(puff, 6, '#e08a4a', '#ffdb8c', '#d27f43', null), two(puff, 7, ...pG, '#fff')], 40, 5.4, land(3.0), trunk);
    T('drum', [two(jungle, 8), two(jungle, 9), two(jungle, 10)], 30, 5.6, land(3), { ...trunk, solid: .95 });
    T('ember', [two(dragon, 11), two(dragon, 12)], 34, 3.6, land(1.6, 99, .86), trunk);
    T('wind', [two(pine, 13), two(pine, 14), two(pine, 15)], 46, 3.4, land(1.8, 99, .84), { ...trunk, yaw: .5 });
    T('glass', [two(glass, 16, '#cfc6ff', '#7ff0e6'), two(glass, 17, '#ffd9e2', '#ff9fc0'), two(glass, 18, '#d6f3ff', '#ffe08a'), two(glass, 19, '#bfe9e2', '#8affc1')], 58, 4.0, land(1.7), { ...trunk, mat: wildMat, solid: .4 });
    const low = { mat: leafMat, s: [.7, 1.3], far: 95 };
    const bs = [bush(20), bush(21)]; for (const [i, n, c] of [['lantern', 60, ['#fff', '#ffd9b0']], ['drum', 50, ['#cfe8b0']], ['wind', 40, ['#d9ffe0']], ['glass', 24, ['#a8fff0', '#ffc6ea']]]) T(i, bs, n * dn | 0, 1.5, land(2.2), { ...low, tint: c, far: 150, part });
    const fl = ['#ff7a6b', '#ffd45e', '#ffffff', '#c98bff', '#ff9ccf'].map((c, i) => flower(30 + i, c));
    for (const [i, n] of [['lantern', 170], ['wind', 120], ['glass', 80], ['drum', 60], ['cay', 14]]) T(i, fl, n * dn | 0, .5, land(2), { ...low, part });
    T('drum', [fern(36), fern(37)], 130 * dn | 0, .9, land(2.4), { ...low, part }); T('glass', [fern(38)], 40 * dn | 0, .9, land(2), { ...low, tint: ['#9affea'], part });
    T('glass', [shroom(39, '#6ff0dc', 1.6), shroom(40, '#ff8fc8', 1.5)], 110 * dn | 0, .7, land(1.8), { ...low, mat: wildMat, part }); T('drum', [shroom(41, '#e2543d', .05)], 40 * dn | 0, .8, land(2.4), { ...low, mat: wildMat, part });
    const rk = [rock(42, '#a89f90', '#7d756e', '#8a9a55'), rock(43, '#b0a596', '#8a8078', '#94a860')], rkE = [rock(44, '#4f4145', '#3a3034', '#7a4a38'), rock(45, '#5c4a4c', '#40343a', '#8c5a3e')], rkS = [rock(46, '#6f6a5f', '#4f5a55', '#b0574e'), rock(47, '#7f7263', '#585a58', '#5f7a4e'), rock(48, '#67645f', '#474f52', '#c47a4a')];
    for (const [i, n, g] of [['lantern', 26, rk], ['drum', 22, rk], ['wind', 34, rk], ['glass', 18, rk], ['ember', 60, rkE]]) T(i, g, n, 2.6, (h, s, x, z) => h > .3 && !this.kept(x, z), { mat: solidMat, dome: .82, cast: 1, s: [.5, 1.7], sink: .3, lean: 1 });
    // --- seabed, sown in squares so far ones can be skipped ---
    const gA = [reef(50), reef(51), reef(52), reef(53)], gF = [reef(50, 1), reef(51, 1), reef(52, 1), reef(53, 1)], sea = (n, gap, ok) => { const out = []; for (let t = 0; t < n * 14 && out.length < n; t++) { const a = r() * TAU, d = Math.sqrt(r()) * 335, x = Math.cos(a) * d, z = Math.sin(a) * d, h = ground.at(x, z); if (h > -2.6 || h < -19 || !ok(ground.maskAt(x, z, 3), h, x, z) || this.clash(x, z, gap)) continue; this.used.push([x, z, gap]); out.push([x, h, z]); } return out; };
    const open = (x, z) => Math.hypot(x, z) > 60 && Math.hypot(x - 96, z + 58) > 30 && Math.hypot(x - 36, z - 84) > 13 && Math.hypot(x - 110, z - 4) > 17;
    this.sow(gA, sea(560 * dn | 0, 3.4, (m, h, x, z) => m > .5 && open(x, z)), { mat: wildMat, s: [.75, 1.35], far: 210, lod: gF, cell: 46, part });
    this.sow([kelp(54), kelp(55)], sea(230 * dn | 0, 2.2, (m, h, x, z) => open(x, z) && (Math.hypot(x + 104, z - 118) < 46 || Math.hypot(x - 158, z + 120) < 34 || Math.hypot(x + 120, z + 60) < 30)), { mat: kelpMat, s: [.8, 1.15], far: 190, part });
    this.sow([seagrass(56), seagrass(57)], sea(520 * dn | 0, 1, (m, h, x, z) => m < .4 && open(x, z)), { mat: kelpMat, s: [.8, 1.5], far: 90, part });
    this.sow(rkS, sea(330, 2.6, (m, h, x, z) => open(x, z)), { mat: solidMat, s: [.4, 2.2], dome: .8, cast: 1, far: 260, sink: .24, lean: 1 });
    this.sow([star(58, '#ff7a4f'), star(59, '#c65bd0'), scallop(60, '#ffd9c2'), scallop(61, '#f5a8a0')], sea(700 * dn | 0, .5, () => true), { mat: clothMat, s: [.8, 1.7], far: 60, part });
    if (q.plants > .9) { this.sow(gA, sea(110, 3.4, (m, h, x, z) => m > .5 && open(x, z)), { mat: wildMat, s: [.75, 1.35], far: 210, lod: gF, cell: 46 }); this.sow([seagrass(56), seagrass(57)], sea(100, 1, (m, h, x, z) => m < .4 && open(x, z)), { mat: kelpMat, s: [.8, 1.5], far: 90 }); for (const [i, n] of [['lantern', 34], ['wind', 24], ['glass', 16], ['drum', 12]]) T(i, fl, n, .5, land(2), low); }
  }
  kept(x, z) { return KEEP.some(([a, b, r]) => Math.hypot(x - a, z - b) < r); }
  clash(x, z, gap) { return this.used.some(([a, b, g]) => Math.abs(a - x) < 8 && Math.hypot(a - x, b - z) < Math.max(gap, g) * .5 + gap * .5); }
  put(geo, pts, o) {
    if (!pts.length) return; const pair = Array.isArray(geo) ? geo : null; if (pair) geo = pair[0]; const shown = o.part < 1 ? Math.max(1, Math.round(pts.length * o.part)) : pts.length, all = [], tone = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), r = this.r, c = new THREE.Color();
    pts.forEach(([x, y, z], i) => {
      const k = r.range(...(o.s || [1, 1])), ya = o.yaw != null ? o.yaw + r.range(-.35, .35) : r() * TAU; e.set(r.range(-.05, .05), ya, r.range(-.05, .05)); q.setFromEuler(e); if (o.lean) q.premultiply(LQ.setFromUnitVectors(UP, this.g.normal(x, z, LN))); M.compose(p.set(x, y - (o.sink || 0) * k, z), q, s.set(k, k * r.range(.92, 1.1), k)); const bare = y < -3 && (onPitch(x, z, 1.5 + k) || (o.dome || geo.userData.hits) && laneD(x, z) < 5 + k * (o.dome ? 1 : 2)) || Math.hypot(x + 35.2, z - 172.6) < 1.4; /* the pitch, the race course and Tansy's feet stay clear */ if (bare) M.scale(s.setScalar(0)); all.push(M.clone());
      if (o.tint) tone.push(r.pick(o.tint));
      if (bare) return; if (o.solid) this.sol.cyl(new THREE.Matrix4().makeTranslation(x, y + 2, z), o.solid * k, 5, 'tree');
      if (o.dome) this.sol.odd(geo, M, 'rock');
      if (geo.userData.hits && i < shown) for (const [t, a, b, c1, d, e1] of geo.userData.hits) { const tag = t === 'dome' || t === 'box' ? e1 : t === 'bar' ? d : c1; if (t === 'bar') this.sol.bar(a.clone().applyMatrix4(M), b.clone().applyMatrix4(M), c1 * k, tag); else { const W = new THREE.Matrix4().multiplyMatrices(M, a); t === 'cyl' ? this.sol.cyl(W, b, c1, d) : this.sol[t](W, b, c1, d, tag); } }
    });
    // trees are kept in groups that stand together, so the ones behind you cost nothing
    const near = {}, last = pts.map((_, i) => i).slice(0, shown); let m; if (pair && shown > 6) for (const i of last) (near[Math.floor(pts[i][0] / 34) + "," + Math.floor(pts[i][2] / 34)] ||= []).push(i); else near.all = last;
    for (const k in near) { const L = near[k]; m = new THREE.InstancedMesh(geo, o.mat, L.length); L.forEach((i, j) => { m.setMatrixAt(j, all[i]); if (o.tint) m.setColorAt(j, c.set(tone[i])); }); m.castShadow = !!o.cast; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.far = o.far || 1e9; if (pair) { m.userData.lod = pair; m.userData.tree = 1; } m.matrixAutoUpdate = false; this.scene.add(m); this.sets.push(m); } return m;
  }
  // One kind per square keeps the number of draw calls down; neighbouring squares get different kinds
  sow(geos, pts, o) {
    const cells = {}, S = o.cell || 72; for (const p of pts) (cells[Math.floor(p[0] / S) + ',' + Math.floor(p[2] / S)] ||= []).push(p);
    let n = 0; for (const k in cells) { const i = (n++ * 7 + 3) % geos.length, m = this.put(geos[i], cells[k], o); if (o.lod) m.userData.lod = [geos[i], o.lod[i]]; }
  }
  update(cam) { for (const m of this.sets) { const u = m.userData; if (u.far > 1e8 && !u.lod) continue; const b = m.boundingSphere, d = b.center.distanceTo(cam) - b.radius; if (u.far < 1e8) m.visible = d < u.far * this.q.far; if (u.lod) m.geometry = u.lod[d < (u.tree ? this.q.trees : 26) ? 0 : 1]; } }
}
// The Pearlball pitch lies along z on the flattest sand near the village
export const PITCH = { x: -92, z: 72, L: 21, W: 13.5 };
export const onPitch = (x, z, m = 0) => Math.abs(x - PITCH.x) < PITCH.W + m && Math.abs(z - PITCH.z) < PITCH.L + m;
// Places people built on: nothing grows here (x, z, radius)
export const KEEP = [[-14, 194, 17], [31, 224, 10], [94, 166, 10], [5, 138, 6], [200, 72, 11], [-136, -166, 13], [128, -166, 13], [-206, 64, 7], [-40, 144, 9], [64, 176, 5]];

export function makeGrass(q) {
  const n = q.grass; if (!n) return null; const S = q.grassSpan, g = new THREE.InstancedBufferGeometry(), r = rng(7);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.8, .36, 0, .8, .36, 0, -.5, .7, 0, .5, .7, 0, 0, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(7).fill([0, 1, 0]).flat(), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = r() * S; a[i * 4 + 1] = r() * S; a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'grass', leaf: 1, vhead: 'attribute vec4 seed; varying vec3 vCol; uniform vec3 uGA[5],uGB[5];', fhead: 'varying vec3 vCol;', color: 'diffuseColor.rgb=vCol;',
    uniforms: { uGA: { value: ['#b9d35c', '#86bd50', '#eda456', '#c3e096', '#84dcbf'].map(c => new THREE.Color(c)) }, uGB: { value: ['#588540', '#356a3b', '#94503a', '#5d9159', '#2e7476'].map(c => new THREE.Color(c)) } },
    vert: /* glsl */`{
      vec2 c=uCamP.xz+normalize(vec2(-viewMatrix[0][2],-viewMatrix[2][2])+1e-5)*${(S * .36).toFixed(1)};
      vec2 p=seed.xy+${S.toFixed(1)}*floor((c-seed.xy)/${S.toFixed(1)}+.5);
      vec4 mk=texture2D(uMask,W2UV(p)); int b=int(mk.b*5.+.5); vec4 no=texture2D(uNoi,p*.021);
      float keep=smoothstep(.30,.62,mk.r+(no.r-.5)*.5)*step(seed.z,.35+mk.r), ed=length(p-c)/${(S * .5).toFixed(1)}; keep*=1.-smoothstep(.72,1.,ed);
      float H=mix(.30,.74,seed.w*seed.w)*(.62+no.r*.95)*keep, wd=mix(.015,.027,seed.z)*(1.+ed*1.9);
      float an=seed.z*44., gust=texture2D(uNoi,p*.012+uTime*vec2(.035,.021)).r; vec2 f=vec2(cos(an),sin(an));
      vec2 bend=vec2(.8,.45)*(gust-.35)*1.35+vec2(sin(uTime*2.1+an),cos(uTime*1.7+an))*.07+(seed.xy/${S.toFixed(1)}-.5)*.5;
      vec2 off=p-uPlayer.xz; float pd=length(off), nearY=smoothstep(2.4,.6,abs(uPlayer.y-groundAt(p)));
      bend+=off/max(pd,.05)*smoothstep(1.15,.2,pd)*1.7*nearY; H*=1.-.45*smoothstep(.9,.2,pd)*nearY;
      float t=position.y; w.xyz=vec3(p.x,groundAt(p)-.03,p.y); w.xz+=f*position.x*wd*step(.001,keep)+bend*t*t*H; w.y+=H*t*(1.-.22*dot(bend,bend)*t);
      if(keep<.02) w.y-=50.;
      vCol=mix(uGB[b]*.62,mix(uGB[b],uGA[b],clamp(no.r*1.1+seed.w*.35-.1,0.,1.))*1.18,t)*(1.+gust*t*.35);
      if(seed.w>.975&&t>.8) vCol=mix(vCol,vec3(1.,.90,.55),.55);
    }`,
  }));
  m.frustumCulled = false; m.receiveShadow = true; m.name = 'grass'; return m;
}
