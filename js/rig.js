// The camera: orbits the player, keeps out of walls, and leans into speed.
import * as THREE from 'three';
import { clamp, damp, lerp, dampAngle, wrapAngle, smooth } from './core.js';
import { THIN } from './solids.js';

export class Rig {
  constructor(game) { this.g = game; this.yaw = Math.PI; this.pitch = .24; this.dist = 6; this.want = 6; this.zoom = 1; this.at = new THREE.Vector3(); this.shake = 0; this.fov = 58; this.cur = 6; this.cine = null; this.kick = 0; this.side = 0; this.ready = false; }
  bump(v) { this.shake = Math.min(1.4, Math.max(this.shake, v)); }
  // Fly the camera along keys [{t, p:[x,y,z], l:[x,y,z], fov}], then hand it back
  play(keys, done, o = {}) { this.cine = { keys, t: 0, done, ...o }; this.bl = null; }
  // Ease from wherever the camera is now back to the player
  release() { const c = this.g.cam; this.cine = null; this.bl = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, t: 0 }; }
  update(dt) {
    const g = this.g, c = g.cam, I = g.input, p = g.player; this.shake = damp(this.shake, 0, 3.6, dt);
    if (this.cine) {
      const q = this.cine, K = q.keys; q.t += dt; let i = 0; while (i < K.length - 2 && q.t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], u = q.ease === 'lin' ? clamp((q.t - a.t) / (b.t - a.t)) : smooth(a.t, b.t, q.t), A = typeof a.p === 'function' ? a.p(q.t) : a.p, B = typeof b.p === 'function' ? b.p(q.t) : b.p, La = typeof a.l === 'function' ? a.l(q.t) : a.l, Lb = typeof b.l === 'function' ? b.l(q.t) : b.l;
      c.position.set(lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u)); const s = this.shake * .12; _t.set(lerp(La[0], Lb[0], u) + (Math.random() - .5) * s, lerp(La[1], Lb[1], u) + (Math.random() - .5) * s, lerp(La[2], Lb[2], u)); c.lookAt(_t); c.fov = lerp(a.fov || 55, b.fov || 55, u); c.updateProjectionMatrix();
      if (q.t >= K[K.length - 1].t && !q.hold) { this.release(); this.ready = false; q.done?.(); } return;
    }
    if (this.over) { this.over(dt, c); this.blend(dt, c); return; }
    if (I.on) { this.yaw -= I.lx; this.pitch = clamp(this.pitch + I.ly, -1.15, 1.25); this.zoom = clamp(this.zoom + I.zoom * .12, .6, 1.8); }
    const st = p.state, sp = Math.hypot(p.vel.x, p.vel.z), idle = performance.now() - I.lastLook > 1400; let d = 4.5, h = 1.46, tp = null, k = 0;
    if (p.mount) { d = p.mount.camD; h = p.mount.camH; k = p.mount.kind === 'boat' ? 1.5 : 1.7; tp = p.mount.kind === 'boat' ? .27 : .24; } else if (st === 'glide') { d = 6.0; k = 1.4; tp = .33; } else if (st === 'dive') d = 4.8; else if (st === 'zip') d = 6.2; else if (sp > 1) k = I.touch ? 1.5 : .75;
    if (g.pearl?.on && !p.mount) { d = Math.max(d, 6.6); h = 1.95; } if (g.boss?.fighting) { d = Math.max(d, 9.5); h = 2.2; }
    const sc = g.stage?.cam; if (sc && !p.mount) { d = Math.max(d, sc.d); h = sc.h; }
    if (p.fish) { d = 6.4; h = 1.6; } const haul = g.haul?.pull >= 0; if (haul) { d = 7.4; h = 1.9; }
    // drift round behind the player when the mouse has been still for a while
    const B = p.mount ? null : g.stage ? (g.stage.boss?.fighting ? g.stage.boss : null) : g.boss?.fighting ? g.boss : null; if (B && idle) { const bx = B.x - p.pos.x, bz = B.z - p.pos.z, e = Math.hypot(bx, bz); if (e > 2) this.yaw = dampAngle(this.yaw, Math.atan2(bx, bz), 2.6 * smooth(2, 5, e), dt); this.pitch = damp(this.pitch, B.look ?? .16, .9, dt); }
    else if (idle && k && sp > 1.5) { const to = Math.atan2(p.vel.x, p.vel.z), df = Math.abs(wrapAngle(to - this.yaw)); this.yaw = dampAngle(this.yaw, to, k * smooth(2.75, 1.6, df) * smooth(.02, .5, df + .1), dt); if (tp != null) this.pitch = damp(this.pitch, tp, .9, dt); }
    // stand a little to one side so you can see what you are aiming at, and higher when looking up
    this.side = damp(this.side, p.mount || p.fish ? 0 : haul ? Math.min(2.1, 1.5 * c.aspect) : .46, 4, dt); h += smooth(0, .8, -this.pitch) * .55; const T = _t.set(p.pos.x - Math.cos(this.yaw) * this.side, p.pos.y + h + (p.lift || 0), p.pos.z + Math.sin(this.yaw) * this.side);
    if (!this.ready || this.at.distanceTo(T) > 14) { this.at.copy(T); this.cur = d; this.ready = true; this.fresh = 1; }
    const kk = p.mount ? 15 : 13; this.at.x = damp(this.at.x, T.x, kk, dt); this.at.z = damp(this.at.z, T.z, kk, dt); this.at.y = damp(this.at.y, T.y, p.onGround ? 8 : 11, dt);
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp; d *= this.zoom;
    // walk outwards until something is in the way
    let L = d; const n = 11; for (let i = 1; i <= n; i++) { const t = i / n * d + .25, x = this.at.x + dx * t, y = this.at.y + dy * t, z = this.at.z + dz * t; if (y < g.ground.at(x, z) + .32 || g.stage?.roof && y > g.stage.roof(x, z) - .5) { L = Math.max(.9, t - d / n); break; } const s = g.solids.inside(x, y, z); if (s && !THIN.has(s.tag)) { L = Math.max(.9, t - d / n); break; } }
    this.cur = this.fresh ? L : L < this.cur ? damp(this.cur, L, 22, dt) : damp(this.cur, L, 3.2, dt); this.fresh = 0;
    c.position.set(this.at.x + dx * this.cur, this.at.y + dy * this.cur, this.at.z + dz * this.cur); const gy = g.ground.at(c.position.x, c.position.z) + .3; if (c.position.y < gy) c.position.y = gy;
    // never let the waterline cut the lens in half
    const w = g.sea.surface(c.position.x, c.position.z), gap = c.position.y - w; if (Math.abs(gap) < .22 && w > gy - .2) c.position.y = w + (st === 'dive' ? -.22 : .22);
    const s = this.shake * this.shake * .5, tt = performance.now() * .03; _l.set(this.at.x + Math.sin(tt * 1.3) * s, this.at.y + Math.sin(tt * 1.9 + 2) * s + .1, this.at.z + Math.cos(tt * 1.1) * s); c.lookAt(_l); c.rotateZ(Math.sin(tt * 1.7) * s * .05);
    const v = clamp((Math.hypot(p.vel.x, p.vel.z) - 8) / 14); this.fov = damp(this.fov, 58 + v * 15 + this.kick, 5, dt); this.kick = damp(this.kick, 0, 5, dt); g.post.speed = damp(g.post.speed, st === 'zip' ? .8 : v * v * .7, 5, dt);
    const asp = c.aspect; c.fov = asp < 1 ? Math.min(82, this.fov * lerp(1.28, 1, asp)) : this.fov;
    this.blend(dt, c);
  }
  blend(dt, c) { if (this.bl) { const b = this.bl; b.t += dt / .7; const u = smooth(0, 1, b.t); c.position.lerpVectors(b.p, _t.copy(c.position), u); c.quaternion.slerpQuaternions(b.q, _q.copy(c.quaternion), u); c.fov = lerp(b.f, c.fov, u); if (b.t >= 1) this.bl = null; } c.updateProjectionMatrix(); }
  forward(out) { const cp = Math.cos(this.pitch); return out.set(Math.sin(this.yaw) * cp, -Math.sin(this.pitch), Math.cos(this.yaw) * cp); }
}
const _t = new THREE.Vector3(), _l = new THREE.Vector3(), _q = new THREE.Quaternion();
