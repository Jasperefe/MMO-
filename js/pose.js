// Skeletons and moves: blends motion clips, bends arms and legs to reach things, and works out where every bone ends up.
import { C } from './cast.js';
const hyp = (x, y, z = 0, w = 0) => Math.sqrt(x * x + y * y + z * z + w * w);

const T4 = new Float32Array(4), U4 = new Float32Array(4), V3 = new Float32Array(3);
export function qmul(o, i, a, j, b, k) { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = w * X + x * W + y * Z - z * Y; o[i + 1] = w * Y - x * Z + y * W + z * X; o[i + 2] = w * Z + x * Y - y * X + z * W; o[i + 3] = w * W - x * X - y * Y - z * Z; }
export function qrot(o, i, q, j, x, y, z) { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); o[i] = x + w * u + b * t - c * v; o[i + 1] = y + w * v + c * u - a * t; o[i + 2] = z + w * t + a * v - b * u; }
export function qaxis(o, i, x, y, z, a) { const s = Math.sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = Math.cos(a / 2); }
export function qarc(o, i, ax, ay, az, bx, by, bz) { // the shortest turn from one direction to another
  const la = 1 / (hyp(ax, ay, az) || 1), lb = 1 / (hyp(bx, by, bz) || 1); ax *= la; ay *= la; az *= la; bx *= lb; by *= lb; bz *= lb; let w = 1 + ax * bx + ay * by + az * bz, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; if (w < 1e-5) { x = -ay; y = ax; z = 0; if (hyp(x, y) < 1e-4) { x = 0; y = -az; z = ay; } w = 0; } const l = 1 / hyp(x, y, z, w); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l;
}
const norm4 = (a, i) => { const l = 1 / (hyp(a[i], a[i + 1], a[i + 2], a[i + 3]) || 1); a[i] *= l; a[i + 1] *= l; a[i + 2] *= l; a[i + 3] *= l; };

const clips = {}; const clip = n => clips[n] ||= { ...C.clips[n], q: C.get('c.' + n), f: C.get('f.' + n), o: C.get('o.' + n) };
export const clipLen = n => C.clips[n].len, clipSpeed = n => C.clips[n].speed;

export class Pose {
  constructor(J, extra = []) { // extra: more bones, for hair, scarf and lantern: { p: parent, at: [x, y, z] }
    const nb = this.nb = C.bones.length + extra.length, base = C.bones.length; this.base = base; this.par = new Int16Array(nb); this.par.set(C.par); this.J = new Float32Array(nb * 3); this.J.set(J.subarray(0, base * 3)); extra.forEach((e, i) => { this.par[base + i] = e.p; this.J.set(e.at, (base + i) * 3); });
    this.Q = new Float32Array(nb * 4); this.G = new Float32Array(nb * 4); this.W = new Float32Array(nb * 3); this.M = new Float32Array(nb * 16); this.ov = new Uint8Array(nb); for (let k = 0; k < nb; k++) { this.Q[k * 4 + 3] = 1; this.M[k * 16 + 15] = 1; } this.off = new Float32Array(3); this.acc = new Float32Array(base * 4); this.hip = J[C.id.thigh_l * 3 + 1]; this.s = 1; this.root = new Float32Array(3); this.R = new Float32Array([0, 0, 0, 1]);
  }
  begin() { this.acc.fill(0); this.off.fill(0); this.wsum = 0; }
  // add a clip at u (0 to 1 through it), with weight w; `mask` gives a weight for each bone
  add(name, u, w, mask) {
    if (w < .002) return; const c = clip(name), A = this.acc, big = C.big, fin = C.fing; u = Math.min(Math.max(u, 0), 1);
    const put = (L, D, n) => { const f = u * (n - 1), a = Math.min(f | 0, n - 2), t = f - a, m = L.length, p = a * m * 4, q = p + m * 4; for (let i = 0; i < m; i++) { const k = L[i] * 4, W = mask ? w * mask[L[i]] : w; if (W < .001) continue; let x = 0, y = 0, z = 0, r = 0, s = 1; const i4 = i * 4, x0 = D[p + i4], y0 = D[p + i4 + 1], z0 = D[p + i4 + 2], r0 = D[p + i4 + 3], x1 = D[q + i4], y1 = D[q + i4 + 1], z1 = D[q + i4 + 2], r1 = D[q + i4 + 3]; if (x0 * x1 + y0 * y1 + z0 * z1 + r0 * r1 < 0) s = -1; const v = t * s, h = 1 - t; x = x0 * h + x1 * v; y = y0 * h + y1 * v; z = z0 * h + z1 * v; r = r0 * h + r1 * v; const l = W / (hyp(x, y, z, r) || 1) * (A[k] * x + A[k + 1] * y + A[k + 2] * z + A[k + 3] * r < 0 ? -1 : 1); A[k] += x * l; A[k + 1] += y * l; A[k + 2] += z * l; A[k + 3] += r * l; } };
    put(big, c.q, c.n); put(fin, c.f, c.nf); const f = u * (c.n - 1), a = Math.min(f | 0, c.n - 2), t = f - a, W = mask ? w * mask[0] : w; for (let d = 0; d < 3; d++) this.off[d] += (c.o[a * 3 + d] * (1 - t) + c.o[a * 3 + 3 + d] * t) / 16000 * W; this.wsum += W;
  }
  end() { const A = this.acc, Q = this.Q; for (let k = 0; k < this.base; k++) { const i = k * 4; if (A[i] || A[i + 3]) { norm4(A, i); Q[i] = A[i]; Q[i + 1] = A[i + 1]; Q[i + 2] = A[i + 2]; Q[i + 3] = A[i + 3]; } } if (this.wsum > 0) for (let d = 0; d < 3; d++) this.off[d] /= this.wsum; }
  // lay one clip over the pose, for the bones in the mask
  over(name, u, w, mask) { if (w < .002) return; const c = clip(name), Q = this.Q; u = Math.min(Math.max(u, 0), 1); const put = (L, D, n) => { const f = u * (n - 1), a = Math.min(f | 0, n - 2), t = f - a, m = L.length; for (let i = 0; i < m; i++) { const k = L[i] * 4, W = w * (mask ? mask[L[i]] : 1); if (W < .001) continue; const p = (a * m + i) * 4, q = p + m * 4; let s = D[p] * D[q] + D[p + 1] * D[q + 1] + D[p + 2] * D[q + 2] + D[p + 3] * D[q + 3] < 0 ? -1 : 1; for (let d = 0; d < 4; d++) T4[d] = D[p + d] * (1 - t) + D[q + d] * t * s; norm4(T4, 0); s = Q[k] * T4[0] + Q[k + 1] * T4[1] + Q[k + 2] * T4[2] + Q[k + 3] * T4[3] < 0 ? -1 : 1; for (let d = 0; d < 4; d++) Q[k + d] = Q[k + d] * (1 - W) + T4[d] * s * W; norm4(Q, k); } }; put(C.big, c.q, c.n); put(C.fing, c.f, c.nf); const W = w * (mask ? mask[0] : 1); if (W > .001) { const f = u * (c.n - 1), a = Math.min(f | 0, c.n - 2), t = f - a; for (let d = 0; d < 3; d++) this.off[d] += ((c.o[a * 3 + d] * (1 - t) + c.o[a * 3 + 3 + d] * t) / 16000 - this.off[d]) * W; } }
  turn(b, x, y, z, a) { const k = b * 4; qaxis(U4, 0, x, y, z, a); qmul(T4, 0, U4, 0, this.Q, k); this.Q.set(T4, k); } // turn a bone about an axis of its parent
  fk() { // rest directions, local turns -> world places
    const { nb, par, J, Q, G, W, ov, s, R, root, off, hip, base } = this, id = C.id;
    for (const S of ['l', 'r']) { // half of a wrist's twist runs up the forearm, half of a shoulder's is left behind
      const u = id['upperarm_' + S], e = id['lowerarm_' + S], h = id['hand_' + S], a = id['armtop_' + S], t = id['armtwist_' + S]; half(Q, u, J, e, u, T4); T4[0] *= -1; T4[1] *= -1; T4[2] *= -1; qmul(U4, 0, Q, u * 4, T4, 0); Q.set(U4, a * 4); half(Q, h, J, h, e, T4); Q.set(T4, t * 4);
    }
    for (let k = 0; k < nb; k++) { const p = par[k], g = k * 4, w = k * 3; if (p < 0) { if (!ov[k]) qmul(G, g, R, 0, Q, g); qrot(V3, 0, R, 0, (J[w] + off[0] * hip) * s, (off[1] * hip) * s, (J[w + 2] + off[2] * hip) * s); W[w] = root[0] + V3[0]; W[w + 1] = root[1] + J[w + 1] * s + V3[1]; W[w + 2] = root[2] + V3[2]; } else { const pg = p * 4, pw = p * 3; if (!ov[k]) qmul(G, g, G, pg, Q, g); qrot(V3, 0, G, pg, (J[w] - J[pw]) * s, (J[w + 1] - J[pw + 1]) * s, (J[w + 2] - J[pw + 2]) * s); W[w] = W[pw] + V3[0]; W[w + 1] = W[pw + 1] + V3[1]; W[w + 2] = W[pw + 2] + V3[2]; } }
  }
  matrices(from = 0) { const { nb, J, G, W, M, s } = this; for (let k = from; k < nb; k++) { const g = k * 4, w = k * 3, m = k * 16, x = G[g], y = G[g + 1], z = G[g + 2], q = G[g + 3], a = (1 - 2 * (y * y + z * z)) * s, b = 2 * (x * y + z * q) * s, c = 2 * (x * z - y * q) * s, d = 2 * (x * y - z * q) * s, e = (1 - 2 * (x * x + z * z)) * s, f = 2 * (y * z + x * q) * s, h = 2 * (x * z + y * q) * s, i = 2 * (y * z - x * q) * s, j = (1 - 2 * (x * x + y * y)) * s, X = J[w], Y = J[w + 1], Z = J[w + 2]; M[m] = a; M[m + 1] = b; M[m + 2] = c; M[m + 4] = d; M[m + 5] = e; M[m + 6] = f; M[m + 8] = h; M[m + 9] = i; M[m + 10] = j; M[m + 12] = W[w] - a * X - d * Y - h * Z; M[m + 13] = W[w + 1] - b * X - e * Y - i * Z; M[m + 14] = W[w + 2] - c * X - f * Y - j * Z; } }
  place(o, i, k, x, y, z) { const m = k * 16, M = this.M; o[i] = M[m] * x + M[m + 4] * y + M[m + 8] * z + M[m + 12]; o[i + 1] = M[m + 1] * x + M[m + 5] * y + M[m + 9] * z + M[m + 13]; o[i + 2] = M[m + 2] * x + M[m + 6] * y + M[m + 10] * z + M[m + 14]; } // a rest-pose point carried by bone k
  // bend two bones (a then b) so that c lands on a target; the joint swings towards the pole. Runs after fk(); call fk() again afterwards.
  reach(a, b, c, tx, ty, tz, px, py, pz, w = 1) {
    const { W, G } = this, A = a * 3, B = b * 3, D = c * 3; const ax = W[A], ay = W[A + 1], az = W[A + 2]; tx = W[D] + (tx - W[D]) * w; ty = W[D + 1] + (ty - W[D + 1]) * w; tz = W[D + 2] + (tz - W[D + 2]) * w; const l1 = hyp(W[B] - ax, W[B + 1] - ay, W[B + 2] - az), l2 = hyp(W[D] - W[B], W[D + 1] - W[B + 1], W[D + 2] - W[B + 2]); let dx = tx - ax, dy = ty - ay, dz = tz - az, d = hyp(dx, dy, dz) || 1e-5; const m = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), (l1 + l2) * .998); dx /= d; dy /= d; dz /= d;
    const h = px * dx + py * dy + pz * dz; px -= dx * h; py -= dy * h; pz -= dz * h; const pl = hyp(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl; const ca = Math.min(1, Math.max(-1, (l1 * l1 + m * m - l2 * l2) / (2 * l1 * m))), sa = Math.sqrt(1 - ca * ca), ex = ax + (dx * ca + px * sa) * l1, ey = ay + (dy * ca + py * sa) * l1, ez = az + (dz * ca + pz * sa) * l1, gx = ax + dx * m, gy = ay + dy * m, gz = az + dz * m;
    // turn the two bones from where they point now to where they should point, keeping their roll towards the pole
    qarc(T4, 0, W[B] - ax, W[B + 1] - ay, W[B + 2] - az, ex - ax, ey - ay, ez - az); qmul(U4, 0, T4, 0, G, a * 4); G.set(U4, a * 4); qarc(T4, 0, W[D] - W[B], W[D + 1] - W[B + 1], W[D + 2] - W[B + 2], gx - ex, gy - ey, gz - ez); qmul(U4, 0, T4, 0, G, b * 4); G.set(U4, b * 4); this.ov[a] = this.ov[b] = 1;
  }
  hold(k) { this.ov[k] = 1; } // keep a bone's world turn as it is, whatever its parents do
}
function half(Q, k, J, a, b, o) { // half of the turn that bone k makes about the line from joint b to joint a
  let x = J[a * 3] - J[b * 3], y = J[a * 3 + 1] - J[b * 3 + 1], z = J[a * 3 + 2] - J[b * 3 + 2]; const l = 1 / (hyp(x, y, z) || 1); x *= l; y *= l; z *= l; const i = k * 4, d = Q[i] * x + Q[i + 1] * y + Q[i + 2] * z; let w = Q[i + 3], h = d; if (w < 0) { w = -w; h = -h; } const n = hyp(h, w) || 1; h /= n; w = w / n + 1; const m = hyp(h, w); h /= m; o[0] = x * h; o[1] = y * h; o[2] = z * h; o[3] = w / m;
}
