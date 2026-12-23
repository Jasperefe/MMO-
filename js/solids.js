// What you can stand on and bump into: turned boxes, pillars and domes in a grid of buckets.
import { clamp } from './core.js';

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
  // A box lying on its side: fall back to the upright box around it
  bounds(M, w, h, d, tag) {
    const e = M.elements, X = (Math.abs(e[0]) * w + Math.abs(e[4]) * h + Math.abs(e[8]) * d) / 2, Y = (Math.abs(e[1]) * w + Math.abs(e[5]) * h + Math.abs(e[9]) * d) / 2, Z = (Math.abs(e[2]) * w + Math.abs(e[6]) * h + Math.abs(e[10]) * d) / 2;
    return this.put({ t: 0, x: e[12], z: e[14], hw: X, hd: Z, c: 1, s: 0, y: e[13] + Y, px: 0, pz: 0, th: 2 * Y, tag }, Math.hypot(X, Z));
  }
  cyl(M, r, h, tag) { const e = M.elements, s = Math.hypot(e[4], e[5], e[6]), k = Math.hypot(e[0], e[1], e[2]); return this.put({ t: 1, x: e[12], z: e[14], r: r * k, y: e[13] + h * s / 2, th: h * s, tag }, r * k); }
  dome(M, rx, ry, rz, tag) { const e = M.elements, k = Math.hypot(e[0], e[1], e[2]), r = (rx + rz) / 2 * k; return this.put({ t: 2, x: e[12], z: e[14], r, ry: ry * k, cy: e[13], y: e[13] + ry * k, th: 2 * ry * k, tag }, r); }
  near(x, z) { return this.grid.get(key(Math.floor(x / CELL) + 2000, Math.floor(z / CELL) + 2000)) || []; }
  // Height of this solid's top at a point, or -Infinity when the point is outside it
  top(s, x, z, pad = 0) {
    const dx = x - s.x, dz = z - s.z;
    if (s.t === 0) { const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw + pad || Math.abs(lz) > s.hd + pad) return -Infinity; return s.y + dx * s.px + dz * s.pz; }
    const d2 = dx * dx + dz * dz; if (d2 > (s.r + pad) ** 2) return -Infinity;
    return s.t === 1 ? s.y : s.cy + s.ry * Math.sqrt(Math.max(0, 1 - d2 / (s.r * s.r)));
  }
  // Highest thing to stand on that is no higher than `max`
  floor(x, z, max, pad = 0) { let best = -Infinity, who = null; for (const s of this.near(x, z)) { if (!s.on) continue; const t = this.top(s, x, z, pad); if (t <= max && t > best) { best = t; who = s; } } this.hit = who; return best; }
  // Lowest underside above `min`
  roof(x, z, min) { let best = Infinity; for (const s of this.near(x, z)) { if (!s.on || s.t === 2) continue; const t = this.top(s, x, z) - s.th; if (t >= min && t < best) best = t; } return best; }
  // Push an upright pill (feet y0, head y1, radius r) out of anything it overlaps
  push(p, r, y0, y1) {
    let hit = null;
    for (const s of this.near(p.x, p.z)) {
      if (!s.on) continue; const dx = p.x - s.x, dz = p.z - s.z;
      if (s.t === 0) {
        const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw + r || Math.abs(lz) > s.hd + r) continue;
        const cx = clamp(lx, -s.hw, s.hw), cz = clamp(lz, -s.hd, s.hd), ty = s.y + (cx * s.c + cz * s.s) * s.px + (-cx * s.s + cz * s.c) * s.pz;
        if (ty <= y0 || ty - s.th >= y1) continue;
        let ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
        if (d > r) continue;
        if (d > 1e-5) { const k = (r - d) / d; ox *= k; oz *= k; } else { const a = s.hw - Math.abs(lx), b = s.hd - Math.abs(lz); if (a < b) { ox = Math.sign(lx || 1) * (a + r); oz = 0; } else { oz = Math.sign(lz || 1) * (b + r); ox = 0; } }
        p.x += ox * s.c + oz * s.s; p.z += -ox * s.s + oz * s.c; hit = s;
      } else {
        const d = Math.hypot(dx, dz); let R = s.r; if (s.t === 2) { const q = clamp(((y0 + .35) - s.cy) / s.ry, 0, 1); R = s.r * Math.sqrt(1 - q * q); }
        if (d >= R + r || s.y <= y0 || s.y - s.th >= y1) continue; const k = (R + r - d) / (d || 1); p.x += (dx || 1) * k; p.z += dz * k; hit = s;
      }
    }
    return hit;
  }
  // Is this point inside something solid? For the camera and thrown hooks.
  inside(x, y, z) { for (const s of this.near(x, z)) { if (!s.on) continue; const t = this.top(s, x, z); if (y < t && y > t - s.th) return s; } return null; }
}
