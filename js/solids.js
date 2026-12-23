// What you can stand on and bump into: turned boxes, pillars and domes in a grid of buckets.
import { clamp, TAU } from './core.js';

// Things that stop you but should not pull the camera in or block a throw of the hook
export const THIN = new Set(['tree', 'dock', 'rail', 'reef', 'bush']);

const CELL = 8, key = (i, j) => i * 4096 + j;
export class Solids {
  constructor() { this.grid = new Map(); this.all = []; }
  put(s, R) {
    this.all.push(s); s.on = true; s.cells = [];
    for (let i = Math.floor((s.x - R) / CELL); i <= Math.floor((s.x + R) / CELL); i++) for (let j = Math.floor((s.z - R) / CELL); j <= Math.floor((s.z + R) / CELL); j++) { const k = key(i + 2000, j + 2000); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(s); s.cells.push(k); }
    return s;
  }
  remove(s) { s.on = false; for (const k of s.cells) { const a = this.grid.get(k), i = a.indexOf(s); if (i >= 0) a.splice(i, 1); } this.all.splice(this.all.indexOf(s), 1); }
  // From a model matrix whose origin is the box centre. Tilted boxes become ramps.
  box(M, w, h, d, tag) {
    const e = M.elements, sx = Math.hypot(e[0], e[1], e[2]), sy = Math.hypot(e[4], e[5], e[6]), sz = Math.hypot(e[8], e[9], e[10]);
    const nx = e[4] / sy, ny = e[5] / sy, nz = e[6] / sy, yaw = Math.atan2(-e[2], e[0]), hw = w * sx / 2 * Math.hypot(e[0], e[2]) / sx, hd = d * sz / 2 * Math.hypot(e[8], e[10]) / sz;
    const H = h * sy / 2; if (Math.abs(ny) < .35) return this.bounds(M, w, h, d, tag);
    const s = { t: 0, x: e[12], z: e[14], hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), y: e[13] + H / ny, px: -nx / ny, pz: -nz / ny, th: 2 * H / ny, tag };
    return this.put(s, Math.hypot(hw, hd));
  }
  // A box lying on its side: the smallest upright box turned along its longest side
  bounds(M, w, h, d, tag) {
    const e = M.elements, A = [[e[0] * w, e[1] * w, e[2] * w], [e[4] * h, e[5] * h, e[6] * h], [e[8] * d, e[9] * d, e[10] * d]]; let ux = 1, uz = 0, L = 1e-6; for (const a of A) { const l = Math.hypot(a[0], a[2]); if (l > L) { L = l; ux = a[0] / l; uz = a[2] / l; } }
    let hw = 0, hd = 0, hy = 0; for (const a of A) { hw += Math.abs(a[0] * ux + a[2] * uz) / 2; hd += Math.abs(a[0] * uz - a[2] * ux) / 2; hy += Math.abs(a[1]) / 2; }
    return this.put({ t: 0, x: e[12], z: e[14], hw, hd, c: ux, s: -uz, y: e[13] + hy, px: 0, pz: 0, th: 2 * hy, tag }, Math.hypot(hw, hd));
  }
  // A round bar between two points, cut into short upright pieces when it slopes
  bar(a, b, r, tag) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.min(24, Math.max(1, Math.ceil(L / Math.max(.3, r * 2)))); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = a.y + dy * t0, y1 = a.y + dy * t1, m = (t0 + t1) / 2; this.put({ t: 1, x: a.x + dx * m, z: a.z + dz * m, r: Math.max(r, L / n / 2), y: Math.max(y0, y1) + r, th: Math.abs(y1 - y0) + r * 2, tag }, Math.max(r, L / n / 2)); } }
  // A rock: a dome that is wider one way than another. `f` holds its width in 16 directions.
  rock(x, y, z, f, h, yaw, tag) { let r = 0; for (const v of f) r = Math.max(r, v); return this.put({ t: 2, x, z, r, f, a: yaw, ry: h, cy: y, y: y + h, th: 2 * h, tag }, r); }
  wide(s, dx, dz) { if (!s.f) return s.r; const n = s.f.length, u = ((Math.atan2(dz, dx) + s.a) / TAU % 1 + 1) % 1 * n, i = u | 0, k = u - i; return s.f[i % n] * (1 - k) + s.f[(i + 1) % n] * k; }
  cyl(M, r, h, tag) { const e = M.elements, s = Math.hypot(e[4], e[5], e[6]), k = Math.hypot(e[0], e[1], e[2]); return this.put({ t: 1, x: e[12], z: e[14], r: r * k, y: e[13] + h * s / 2, th: h * s, tag }, r * k); }
  dome(M, rx, ry, rz, tag) { const e = M.elements, k = Math.hypot(e[0], e[1], e[2]), r = (rx + rz) / 2 * k; if (Math.max(rx, rz) > Math.min(rx, rz) * 1.25) { const f = new Float32Array(16); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; f[i] = rx * rz / Math.hypot(rz * Math.cos(a), rx * Math.sin(a)) * k; } return this.rock(e[12], e[13], e[14], f, ry * k, Math.atan2(-e[2], e[0]), tag); } return this.put({ t: 2, x: e[12], z: e[14], r, ry: ry * k, cy: e[13], y: e[13] + ry * k, th: 2 * ry * k, tag }, r); }
  near(x, z) { return this.grid.get(key(Math.floor(x / CELL) + 2000, Math.floor(z / CELL) + 2000)) || []; }
  // Height of this solid's top at a point, or -Infinity when the point is outside it
  top(s, x, z, pad = 0) {
    const dx = x - s.x, dz = z - s.z;
    if (s.t === 0) { const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw + pad || Math.abs(lz) > s.hd + pad) return -Infinity; return s.y + dx * s.px + dz * s.pz; }
    const d2 = dx * dx + dz * dz; if (d2 > (s.r + pad) ** 2) return -Infinity; if (s.t === 1) return s.y;
    const R = this.wide(s, dx, dz); if (d2 > (R + pad) ** 2) return -Infinity; return s.cy + s.ry * Math.sqrt(Math.max(0, 1 - d2 / (R * R)));
  }
  // Highest thing to stand on that is no higher than `max`
  floor(x, z, max, pad = 0, big = false) { let best = -Infinity, who = null; for (const s of this.near(x, z)) { if (!s.on || big && (s.tag === 'reef' || s.tag === 'bush')) continue; const t = this.top(s, x, z, pad); if (t <= max && t > best) { best = t; who = s; } } this.hit = who; return best; }
  // Lowest underside above `min`
  roof(x, z, min) { let best = Infinity; for (const s of this.near(x, z)) { if (!s.on || s.t === 2) continue; const t = this.top(s, x, z) - s.th; if (t >= min && t < best) best = t; } return best; }
  // Push an upright pill (feet y0, head y1, radius r) out of anything it overlaps
  push(p, r, y0, y1, big = false) {
    let hit = null;
    for (const s of this.near(p.x, p.z)) {
      if (!s.on || big && (s.tag === 'reef' || s.tag === 'bush') && s.y < y0 + .7) continue; const dx = p.x - s.x, dz = p.z - s.z;
      if (s.t === 0) {
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw + r || Math.abs(lz) > s.hd + r) continue;
        const cx = clamp(lx, -s.hw, s.hw), cz = clamp(lz, -s.hd, s.hd), ty = s.y + (cx * s.c + cz * s.s) * s.px + (-cx * s.s + cz * s.c) * s.pz;
        if (ty <= y0 || ty - s.th >= y1) continue;
        let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
        if (d > r) continue;
        if (d > 1e-5) { const k = (r - d) / d; ox *= k; oz *= k; } else { const a = s.hw - Math.abs(lx), b = s.hd - Math.abs(lz); if (a < b) { ox = Math.sign(lx || 1) * (a + r); oz = 0; } else { oz = Math.sign(lz || 1) * (b + r); ox = 0; } }
        p.x += ox * s.c + oz * s.s; p.z += -ox * s.s + oz * s.c; hit = s;
      } else {
        const d = Math.hypot(dx, dz); if (d >= s.r + r) continue; let R = s.r; if (s.t === 2) { const q = clamp(((y0 + .35) - s.cy) / s.ry, 0, 1); R = this.wide(s, dx, dz) * Math.sqrt(1 - q * q); }
        if (d >= R + r || s.y <= y0 || s.y - s.th >= y1) continue; const k = (R + r - d) / (d || 1); p.x += (dx || 1) * k; p.z += dz * k; hit = s;
      }
    }
    return hit;
  }
  // Is this point inside something solid? For the camera and thrown hooks.
  inside(x, y, z) { for (const s of this.near(x, z)) { if (!s.on) continue; const t = this.top(s, x, z); if (y < t && y > t - s.th) return s; } return null; }
}
