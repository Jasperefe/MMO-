// Finds a way across the world on foot, by crab or by boat, a little each frame so the game never waits for it.
import { clamp } from './core.js';

// One place can have several floors (under a bridge and on it), so every spot is told apart by its height too
const BAND = y => clamp(Math.round((y + 24) / 3), 0, 31);
const S = 3, W = 396, N = W * 2 / S + 1, at = i => i * S - W, ix = v => clamp(Math.round((v + W) / S), 0, N - 1), D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Way {
  constructor(g) { this.g = g; this.memo = {}; }
  // What it is like to stand near (x, z) coming from height y: how high, how slow, or null when you cannot
  cell(k, y, mode) {
    const g = this.g, T = g.tide, key = mode + T.phase; if (this.key !== key + (g.places?.built.length || 0) || T.phase % 2) { if (this.key !== key + (g.places?.built.length || 0) || g.time - (this.at || 0) > 4) { this.memo = {}; this.at = g.time; this.key = key + (g.places?.built.length || 0); } }
    const mk = k * 256 + clamp(Math.round((y + 24) * 2), 0, 255), m = this.memo[mk]; if (m !== undefined) return m; const x = at(k % N), z = at((k / N) | 0), lv = T.level(x, z), big = mode === 'crab'; let r = null;
    if (Math.hypot(x, z) < 388) {
      const gy = g.ground.at(x, z); if (mode === 'boat') { if (lv - gy > 1.4 && !this.hit(x, z, 1.9, lv - .3, lv + 1, false)) r = { y: lv, c: 1 }; }
      else { const f = g.floorAt(x, z, y + 1.1, big), wet = lv - f; if (wet > (big ? 1.1 : .9)) { if (!big && !this.hit(x, z, .4, lv - .9, lv + .4, false)) r = { y: lv - .6, c: 2.3, w: 1 }; } else { const h = this.hit(x, z, big ? 1.1 : .42, f + (big ? 1 : .55), f + (big ? 2.1 : 1.5), big); if (h < .8) r = { y: f, c: 1 + (h > .05 ? .5 : 0) + (this.hit(x, z, 1.3, f + .6, f + 1.5, big) ? .45 : 0), s: f <= gy + .02 ? g.ground.slope(x, z) : 1 }; } }
    } return (this.memo[mk] = r);
  }
  // Between two spots a bank can be too steep even when both ends are fine: look at the middle of a climb too
  steep(x, z, X, Z, y, Y) { const G = this.g.ground, n = Math.ceil(Math.hypot(X - x, Z - z) / .8); for (let i = 1; i < n; i++) { const u = i / n, a = x + (X - x) * u, b = z + (Z - z) * u; if (G.slope(a, b) < .7 && G.at(a, b) > Math.min(y, Y) - .4) return true; } return false; }
  // Railings, posts and walls are thinner than a step of the search: feel along the way for them
  free(x, z, y, X, Z, mode) {
    const g = this.g, big = mode === 'crab', r = mode === 'boat' ? 1.2 : big ? 1.1 : .42, dx = X - x, dz = Z - z, L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / .7), seen = new Set(); let some = false;
    for (let i = 0; i <= n && !some; i += 6) { const a = g.solids.near(x + dx * i / n, z + dz * i / n); if (seen.has(a)) continue; seen.add(a); for (const s of a) { const R = (s.t === 0 ? Math.hypot(s.hw, s.hd) : s.r) + r, u = clamp(((s.x - x) * dx + (s.z - z) * dz) / (L * L)); if (s.on && Math.hypot(x + dx * u - s.x, z + dz * u - s.z) < R) { some = true; break; } } } if (!some) return true;
    let px = 0, pz = 0; for (let i = 0; i <= n; i++) {
      const u = i / n, q = { x: x + dx * u, z: z + dz * u }, a = q.x, b = q.z, lv = g.tide.level(a, b); let y0, y1; if (mode === 'boat') { y0 = lv - .3; y1 = lv + .9; } else { const f = g.floorAt(a, b, y + 1.1, big); if (f - y > .58 && (f - y > 1.05 || f > g.ground.at(a, b) + .05)) return false; if (lv - f > .9 && !big) { y = lv - .6; y0 = lv - .9; y1 = lv + .4; } else { y = f; y0 = f + (big ? 1 : .55); y1 = f + (big ? 2.1 : 1.5); } }
      g.solids.push(q, r, y0, y1, big); const ox = q.x - a, oz = q.z - b, m = Math.hypot(ox, oz); if (m > .02) { if (i > 0 && i < n && m > r * 1.25 || (ox * dx + oz * dz) / L < -r * .5 && i < n || ox * px + oz * pz < -.01) return false; px = ox; pz = oz; } else px = pz = 0;
    } return true;
  }
  hit(x, z, r, y0, y1, big) { const p = { x, z }; this.g.solids.push(p, r, y0, y1, big); return Math.hypot(p.x - x, p.z - z); }
  // Is the straight line open?
  line(a, b, mode) { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 2); let y = a.y; for (let i = 1; i <= n; i++) { const u = i / n, k = ix(a.z + (b.z - a.z) * u) * N + ix(a.x + (b.x - a.x) * u), c = this.cell(k, y, mode); if (!c || c.w || c.y - y > S * .8 || c.s < .7 && c.y > y) return false; y = c.y; } if (b.y != null && mode !== 'boat' && Math.abs(y - b.y) > 1.4) return false; return (mode === 'boat' || b.y != null && b.y - a.y < .6 || !this.steep(a.x, a.z, b.x, b.z, a.y, b.y ?? y)) && this.free(a.x, a.z, a.y, b.x, b.z, mode); }
  *search(a, b, mode) {
    if (this.line(a, b, mode)) return [[a.x, a.y, a.z], [b.x, b.y, b.z]];
    const st = (ix(a.z) * N + ix(a.x)) * 32 + BAND(a.y), en = ix(b.z) * N + ix(b.x), cost = new Map([[st, 0]]), from = new Map(), ys = new Map([[st, a.y]]), H = [[st, 0]], ex = at(en % N), ez = at((en / N) | 0); let best = st, bd = 1e9, n = 0;
    const push = (k, f) => { let i = H.length; H.push([k, f]); while (i) { const q = (i - 1) >> 1; if (H[q][1] <= H[i][1]) break; [H[q], H[i]] = [H[i], H[q]]; i = q; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][1] < H[c][1]) c++; if (H[i][1] <= H[c][1]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
    while (H.length && n < 24000) {
      const [k, f] = pop(), kc = k >> 5, i = kc % N, j = (kc / N) | 0, x = at(i), z = at(j), y = ys.get(k), g0 = cost.get(k), d = Math.hypot(x - ex, z - ez) + Math.abs(y - b.y) * .6; if (d < bd) { bd = d; best = k; } if (kc === en && Math.abs(y - b.y) < 1.8) { best = k; break; } if (++n % 60 === 0) yield null;
      for (const [p, q] of D8) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= N || J >= N) continue; const m = J * N + I, c = this.cell(m, y, mode); if (!c) continue; const L = Math.hypot(p, q) * S, dy = c.y - y; if (mode !== 'boat' && (dy > L * .95 || dy > .3 && c.s < .68)) continue; if (p && q && !(this.cell(j * N + I, y, mode) && this.cell(J * N + i, y, mode))) continue; if (dy > .5 && mode !== 'boat' && c.s < .97 && this.steep(x, z, at(I), at(J), y, c.y)) continue; let hop = 0; if (!this.free(x, z, y, at(I), at(J), mode)) { if (mode === 'foot' && c.s === 1 && dy > .35 && dy < 1.65) hop = 24; else continue; } // a hop up is fine when there is no way to walk
        const w = g0 + L * c.c + Math.abs(dy) * .7 + (dy < -4 ? 5 : 0) + hop, K = m * 32 + BAND(c.y); if (w < (cost.get(K) ?? 1e9) - .01) { cost.set(K, w); from.set(K, k); ys.set(K, c.y); push(K, w + Math.hypot(at(I) - ex, at(J) - ez) * 1.12); } }
    }
    const P = []; for (let k = best; k != null; k = from.get(k)) P.push([at((k >> 5) % N), ys.get(k), at(((k >> 5) / N) | 0)]); P.reverse(); P[0] = [a.x, a.y, a.z]; if (bd < 9) P.push([b.x, b.y, b.z]);
    // cut the corners that do not need to be there
    const out = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 14); for (; j > i + 1; j--) if (this.line({ x: P[i][0], y: P[i][1], z: P[i][2] }, { x: P[j][0], y: P[j][1], z: P[j][2] }, mode)) break; out.push(P[j]); i = j; } out.miss = bd; return out;
  }
  // All at once, for laying things out while the screen is dark
  now(a, b, mode = 'foot') { const s = this.search(a, b, mode); for (;;) { const r = s.next(); if (r.done) return r.value; } }
}
// A smooth line of points `step` apart along a path
export function stroll(P, step = 1.2) {
  if (P.length < 2) return P.slice(); let Q = P; for (let k = 0; k < 2; k++) { const R = [Q[0]]; for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), u = Math.min(.25, 2.4 / (L || 1)); if (i) R.push(a.map((v, n) => v + (b[n] - v) * u)); if (i < Q.length - 2) R.push(b.map((v, n) => v + (a[n] - v) * u)); } R.push(Q[Q.length - 1]); Q = R; }
  const out = [Q[0].slice()]; let rest = step; for (let i = 0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]); let d = rest; while (d <= L) { const u = d / (L || 1); out.push(a.map((v, n) => v + (b[n] - v) * u)); d += step; } rest = d - L; } return out;
}
