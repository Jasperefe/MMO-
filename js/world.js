// The shape of the world: where the islands are, how high the ground is, what grows there.
import { clamp, lerp, smooth, makeNoise, TAU } from './core.js';

export const SIZE = 900, N = 768, STEP = SIZE / (N - 1), HALF = SIZE / 2;

export const ISLES = {
  lantern: { x: 0, z: 205, R: 80, name: 'Lantern Isle', biome: 0 },
  drum: { x: 200, z: 72, R: 64, name: 'Drumtop', biome: 1 },
  ember: { x: 128, z: -166, R: 62, name: 'Ember Stack', biome: 2 },
  wind: { x: -136, z: -166, R: 68, name: 'Windmere', biome: 3 },
  glass: { x: -206, z: 64, R: 68, name: 'Glasswood', biome: 4 },
  cay: { x: 94, z: 166, R: 21, name: 'Your Cay', biome: 0 },
};

export const PLACES = {
  spawn: { x: 5, z: 137 }, plaza: { x: -14, z: 194 }, lighthouse: { x: 31, z: 224 }, dock: { x: -40, z: 142 },
  cay: { x: 94, z: 166 }, eye: { x: 0, z: 0 }, arena: { x: 96, z: -58 }, wreck1: { x: 36, z: 84 }, wreck2: { x: -96, z: 104 },
  galleon: { x: 110, z: 4 }, bones: { x: -92, z: -22 }, hole: { x: -80, z: -92 }, windTop: { x: -136, z: -166 },
  crater: { x: 128, z: -166 }, drumTop: { x: 200, z: 72 }, glassHeart: { x: -206, z: 64 }, raceStart: { x: -26, z: 104 },
};

// Rock pillars that stand in the sea, and tower over the seabed when it is gone
export const STACKS = [
  [140, 196, 5.5, 13], [158, 158, 4, 7], [206, -34, 6, 17], [176, -66, 4.5, 10], [222, -76, 4, 8], [24, -196, 5.5, 14],
  [-10, -222, 6.5, 22], [-38, -186, 4, 9], [-204, -40, 6, 16], [-184, -78, 4.5, 24], [-226, -84, 4, 9], [-124, 170, 5.5, 12],
  [-98, 190, 4, 7], [-146, 138, 4, 18], [58, 22, 3.6, 6], [-56, 34, 3.6, 7], [52, -44, 3.4, 5], [-46, -46, 3.4, 5],
].map(([x, z, r, top]) => ({ x, z, r, top }));

const HOLES = [[58, -128, 13, 11], [-146, 6, 11, 10], [150, 118, 12, 11], [-30, 62, 8, 8]];

const A = makeNoise(77), B = makeNoise(4021);
const flat = (h, x, z, cx, cz, r0, r1, y) => lerp(y, h, smooth(r0, r1, Math.hypot(x - cx, z - cz)));

// A path that winds up a hill: level across its width, steep between the turns
function spiral(q, ang, turns, path) {
  const a = ang / TAU + .5, s = q * turns - a, n = Math.floor(s), u = s - n;
  return clamp((n + a + smooth(path, 1, u)) / turns, 0, 1);
}

function interior(k, d, x, z, ang, n) {
  switch (k) {
    case 'lantern': {
      let h = 3.1 * smooth(.88, .35, d) + n * 1.5 * smooth(.9, .5, d);
      h += 4.5 * smooth(34, 6, Math.hypot(x + 44, z - 236)) + 3.5 * smooth(26, 4, Math.hypot(x - 2, z - 252));
      h = lerp(h, 13.5, smooth(27, 8.5, Math.hypot(x - 31, z - 224)));
      return h;
    }
    case 'drum': { const q = clamp((.86 - d) / .62) * 3, f = Math.floor(q); return (Math.min(f + smooth(.5, 1, q - f), 3)) * 5.2 + n * .7; }
    case 'ember': {
      const q = clamp((.9 - d) / .72), h = spiral(q, ang, 2.5, .46) * 31;
      return lerp(h, 25.5, smooth(.165, .1, d)) + n * .4;
    }
    case 'wind': return lerp(spiral(clamp((.93 - d) / .5), ang, 2, .5) * 41, 41, smooth(.40, .29, d)) + n * .5 * smooth(.5, .3, d);
    case 'glass': return 2.0 * smooth(.95, .5, d) + 4.4 * A.fbm(x * .034, z * .034, 2) * smooth(.95, .6, d) + 5.5 * smooth(.34, .08, d);
    default: return 1.0 * smooth(.9, .5, d);
  }
}

export function heightRaw(x, z) {
  const r = Math.hypot(x, z);
  const n1 = A.fbm(x * .0062, z * .0062, 4), n2 = A.fbm(x * .023 + 40, z * .023, 3), n3 = B.n2(x * .11, z * .11);
  let h = -10.2 + n1 * 3.6 + n2 * 1.5 + n3 * .16;
  const ridge = 1 - Math.abs(B.n2(x * .0085 + 3, z * .0085));
  h -= 2.6 * Math.pow(ridge, 9);                                        // old river beds
  h += .32 * Math.sin((x * .55 + z * .83) * .24 + n1 * 7) * smooth(.2, -.3, n2); // long sand waves
  for (const [hx, hz, hr, dep] of HOLES) h -= dep * smooth(hr * 1.75, hr * .3, Math.hypot(x - hx, z - hz) + n3 * 1.2); // tidal pools you can walk out of
  h = Math.min(h, -4.4 + n2);
  // the Blue Hole: an easy bowl, a ledge to fish from, then a long way down
  const bh = Math.hypot(x + 80, z + 92) + n3 * 1.1 + n2 * 1.6;
  if (bh < 40) { h = lerp(h, -16.2, smooth(37, 21.5, bh)); h -= 15 * smooth(18, 7.5, bh); }
  // the middle of the world: broad steps down to a sunken plaza
  if (r < 74) {
    const s = clamp((r - 33) / 24) * 4, f = Math.floor(s);
    const st = -13.2 + (f + smooth(.62, 1, s - f)) * .85;
    h = lerp(st, h, smooth(56, 72, r));
  }
  h = flat(h, x, z, 96, -58, 22, 36, -11.8);
  h = flat(h, x, z, 36, 84, 11, 20, -8.4);
  h = flat(h, x, z, 110, 4, 13, 26, -10.6);
  h = lerp(h, -47, smooth(322, 372, r + n2 * 9 + n1 * 34));                        // the edge of the shelf
  for (const k in ISLES) {
    const I = ISLES[k], dx = x - I.x, dz = z - I.z, dist = Math.hypot(dx, dz);
    if (dist > I.R * 2.1) continue;
    const ang = Math.atan2(dz, dx), ca = Math.cos(ang), sa = Math.sin(ang), w = I.biome * 7.3 + I.R * .1;
    const rr = I.R * (1 + .27 * A.n2(ca * 1.25 + w, sa * 1.25 - w) + .1 * A.n2(ca * 3.1 - w, sa * 3.1 + w));
    const d = dist / rr, skirt = smooth(k === 'cay' ? 2.0 : 1.62, .98, d);
    h = lerp(h, -.55, skirt * skirt * (1.6 - .6 * skirt));
    if (d < 1.04) h += 2.15 * smooth(1.04, .84, d) + interior(k, d, x, z, ang, n2);
  }
  for (const s of STACKS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r + 7) h = lerp(h, s.top + n3 * .5, smooth(s.r + 3.2, s.r - .4, d + n3 * 1.5 + n2 * 1.2));
  }
  // places that need level ground
  h = flat(h, x, z, -14, 194, 19, 30, 4.6);
  h = flat(h, x, z, 31, 224, 7.5, 11, 15.6);
  h = flat(h, x, z, 94, 166, 11.5, 17, 2.3);
  h = flat(h, x, z, 5, 140, 5, 14, 1.0);
  return h;
}

// Trodden paths on Lantern Isle, for the ground colour
const PATHS = [[5, 138, -4, 168], [-4, 168, -14, 194], [-14, 194, 10, 214], [10, 214, 26, 219], [-14, 194, -30, 168], [-30, 168, -39, 148], [-14, 194, 40, 184], [40, 184, 66, 176]];
const segDist = (x, z, [ax, az, bx, bz]) => { const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)); return Math.hypot(x - ax - vx * t, z - az - vz * t); };

export class Ground {
  constructor() {
    this.h = new Float32Array(N * N); this.nrm = new Uint8Array(N * N * 4); this.mask = new Uint8Array(N * N * 4); this.row = 0;
  }
  // Fill some rows; returns progress 0..1 so a loading bar can show it
  build(rows) {
    const H = this.h, end = Math.min(N, this.row + rows);
    for (let j = this.row; j < end; j++) for (let i = 0; i < N; i++) H[j * N + i] = heightRaw(i * STEP - HALF, j * STEP - HALF);
    this.row = end;
    if (end === N) this.derive();
    return end / N;
  }
  derive() {
    const H = this.h, blur = new Float32Array(N * N), tmp = new Float32Array(N * N), W = 5;
    const box = (src, dst, sx, sy) => {
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0; for (let k = -W; k <= W; k++) s += src[clamp(j + k * sy, 0, N - 1) * N + clamp(i + k * sx, 0, N - 1)];
        dst[j * N + i] = s / (2 * W + 1);
      }
    };
    box(H, tmp, 1, 0); box(tmp, blur, 0, 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = j * N + i, q = o * 4, h = H[o], x = i * STEP - HALF, z = j * STEP - HALF;
      const l = H[j * N + Math.max(i - 1, 0)], r = H[j * N + Math.min(i + 1, N - 1)], u = H[Math.max(j - 1, 0) * N + i], d = H[Math.min(j + 1, N - 1) * N + i];
      let nx = (l - r) / (2 * STEP), nz = (u - d) / (2 * STEP); const m = 1 / Math.hypot(nx, 1, nz); nx *= m; nz *= m;
      this.nrm[q] = nx * 127.5 + 127.5; this.nrm[q + 1] = nz * 127.5 + 127.5;
      this.nrm[q + 2] = clamp(.62 + (h - blur[o]) * .16, 0, 1) * 255; this.nrm[q + 3] = m * 255;
      // which island are we on, and how lush is it here
      let biome = 0, near = 1e9;
      for (const k in ISLES) { const I = ISLES[k], dd = Math.hypot(x - I.x, z - I.z) / I.R; if (dd < near) { near = dd; biome = I.biome; } } if (near > 1.3) biome = 0;
      let path = 1e9; for (const p of PATHS) path = Math.min(path, segDist(x, z, p));
      const nn = B.n2(x * .06, z * .06), pm = Math.max(smooth(2.6, 1.1, path + nn * .7), smooth(17, 13.5, Math.hypot(x + 14, z - 194) + nn));
      let g = smooth(1.7, 3.0, h + nn * .8) * smooth(.74, .86, m) * (1 - pm);
      if (biome === 2) g *= smooth(.1, .5, nn + .25);
      if (Math.hypot(x - 94, z - 166) < 11) g *= .55;
      if (Math.hypot(x - 31, z - 224) < 8.6) g = 0;
      const reef = h < -1.5 ? smooth(.12, .5, A.n2(x * .016 + 9, z * .016) + B.n2(x * .07, z * .07) * .3) * smooth(-1.6, -3.5, h) * smooth(.6, .8, m) * (Math.hypot(x, z) > 40 ? 1 : 0) : 0;
      this.mask[q] = g * 255; this.mask[q + 1] = pm * 255; this.mask[q + 2] = biome * 51; this.mask[q + 3] = reef * 255;
    }
  }
  at(x, z) {
    const fx = clamp((x + HALF) / STEP, 0, N - 1.001), fz = clamp((z + HALF) / STEP, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, H = this.h, o = j * N + i;
    // two triangles per cell, the same split the mesh uses, so feet touch what you see
    const a = H[o], b = H[o + 1], c = H[o + N], d = H[o + N + 1];
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  normal(x, z, out) {
    const e = 1.1, l = this.at(x - e, z), r = this.at(x + e, z), u = this.at(x, z - e), d = this.at(x, z + e);
    return out.set((l - r) / (2 * e), 1, (u - d) / (2 * e)).normalize();
  }
  slope(x, z) { const e = .9, a = (this.at(x - e, z) - this.at(x + e, z)) / (2 * e), b = (this.at(x, z - e) - this.at(x, z + e)) / (2 * e); return 1 / Math.sqrt(1 + a * a + b * b); }
  maskAt(x, z, ch) { const i = clamp(Math.round((x + HALF) / STEP), 0, N - 1), j = clamp(Math.round((z + HALF) / STEP), 0, N - 1); return this.mask[(j * N + i) * 4 + ch] / 255; }
}

export function isleAt(x, z) {
  for (const k in ISLES) { const I = ISLES[k]; if (Math.hypot(x - I.x, z - I.z) < I.R * 1.12) return k; }
  return null;
}
export function regionName(x, z, h) {
  const k = isleAt(x, z);
  if (k && h > -2.5) return ISLES[k].name;
  const r = Math.hypot(x, z), P = PLACES, near = (p, d) => Math.hypot(x - P[p].x, z - P[p].z) < d;
  if (r < 58) return 'The Eye';
  if (near('arena', 34)) return 'Anchor Hollow';
  if (near('hole', 30)) return 'The Blue Hole';
  if (near('bones', 30)) return 'The Long Bones';
  if (near('galleon', 32)) return 'Wreck of the Marigold';
  if (near('wreck1', 24)) return 'The Little Plover';
  if (Math.abs(x + 92) < 17 && Math.abs(z - 72) < 25) return 'The Pearl Pitch';
  if (near('wreck2', 26)) return 'Kelp Stand';
  if (r > 330) return 'The Shelf Edge';
  return 'The Flats';
}

// The race course: sixteen gates round the reef
export const GATES = [[-26, 106], [-76, 92], [-116, 50], [-126, 2], [-112, -40], [-76, -54], [-36, -92], [6, -122], [48, -104], [88, -95], [134, -74], [140, -30], [110, 4], [92, 50], [66, 100], [18, 109]];
let lane = null; // how far a spot is from the racing line, up to 12 m
export function laneD(x, z) {
  if (!lane) { const n = GATES.length; lane = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => GATES[(i + k + n) % n]); for (let j = 0; j < 12; j++) { const t = j / 12, q = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); lane.push([q(0), q(1)]); } } }
  let m = 12; for (const [a, b] of lane) if (Math.abs(a - x) < m && Math.abs(b - z) < m) m = Math.min(m, Math.hypot(a - x, b - z)); return m;
}
