// Fighting side by side. Everyone's monsters are their own, but friends can see them and lend a hand.
import { Clatter, Puppet, FST } from './crab.js';
import { num, idx } from './others.js';
import { PLACES } from './world.js';
import { lerp, wrapAngle } from './core.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const BST = ['wake', 'idle', 'slam', 'stuck', 'sweep', 'shoot', 'charge', 'topple', 'end'], A = PLACES.arena, HALL = 48;
export class Help {
  constructor(g) { this.g = g; this.n = 0; this.puppets = []; }
  // What is after me, for others to draw
  give(d) {
    const g = this.g, L = []; for (const f of g.foes) { if (L.length >= 7) break; if (f.dead || f.st === 'bury' || f.st === 'dead' && f.t > 1.2) continue; f.id ||= ++this.n; const crab = f instanceof Clatter; L.push(crab ? [f.id, 0, r1(f.x), r1(f.gy + f.off - f.sink * f.size), r1(f.z), r2(wrapAngle(f.yaw)), Math.max(0, FST.indexOf(f.st)), f.armour ? 1 : 0, r1(f.hp), f.tier, f.ci, f.si, r1(f.vx), r1(f.vz)] : [f.id, 1, r1(f.x), r1(f.yy), r1(f.z), 0, Math.max(0, FST.indexOf(f.st)), 0, 1, 0, 0, 0, r1(f.vx), r1(f.vz)]); } d.f = L.length ? L : null; if (L.length) g.net.hot = true;
    const B = g.boss, run = B.fighting || B.st === 'end'; d.b = run && !B.guest && this.close(g.player.pos) ? [BST.indexOf(B.st), r2(B.t), r2(B.x), r2(B.z), r2(wrapAngle(B.yaw)), r1(B.hp), B.max, B.cleats, B.aim ? r1(B.aim.x) : 0, B.aim ? r1(B.aim.z) : 0, B.n || 0, B.tg || 0] : null; if (run) g.net.hot = true;
  }
  close(p) { return Math.hypot(p.x - A.x, p.z - A.z) < HALL; }
  // How many friends are in the hollow, and which of us he goes for next
  around() { const N = this.g.net; let n = 0; if (N.on) for (const o of N.peers.values()) if (o.S && !o.still && !o.mute && this.close(o.pos)) n++; return n; }
  prey(x, z) { const N = this.g.net, L = [0]; if (N.on) for (const o of N.peers.values()) if (o.S && !o.S.m && !o.still && !o.mute && Math.hypot(o.pos.x - x, o.pos.z - z) < 30) L.push(o.id); return L[Math.floor(Math.random() * L.length)]; }
  // Old Anchorback: the lowest name among those running the fight is right, and if they leave, somebody else is
  fight(dt, now) {
    const g = this.g, B = g.boss, N = g.net; let o = null; for (const q of N.peers.values()) if (q.S?.b && !q.mute && now - q.heard < 1.6 && (!o || q.id < o.id)) o = q; const here = this.close(g.player.pos) && g.tide.phase === 2; if (!here) { if (B.guest || B.fighting && (B.pal || this.around())) B.quit(); return; }
    if (!o) { B.guest = null; return; } const a = o.buf[0], b = o.buf[1] || a, T = now - o.lag, u = b === a ? 1 : Math.min(1, Math.max(0, (T - a.at) / (b.at - a.at))), p = a.b || b.b, q = b.b || a.b; if (!p) return; const s = u < 1 ? p : q, h = { ...s, t: s.t + Math.max(0, T - (u < 1 ? a.at : b.at)), x: lerp(p.x, q.x, u), z: lerp(p.z, q.z, u), yaw: p.yaw + wrapAngle(q.yaw - p.yaw) * u };
    if (!B.fighting && B.st !== 'end') { if (h.st !== 'end' && g.time - (this.left1 || -9) > 6) B.join(o, h); return; } if (B.st === 'end') return; if (!B.guest && o.id > N.me) return; B.guest = o; B.obey(h, dt);
  }
  take(o, d) {
    const S = o.buf[o.buf.length - 1]; if (!S || S.f) return; const b = d.b; S.b = Array.isArray(b) ? { st: BST[idx(b[0], BST.length)], t: num(b[1], 0, 60), x: num(b[2], A.x - 40, A.x + 40, A.x), z: num(b[3], A.z - 40, A.z + 40, A.z), yaw: num(b[4], -7, 7), hp: num(b[5], -20, 140), max: num(b[6], 30, 120, 30), cl: idx(b[7], 4), ax: b[8] ? num(b[8], -420, 420) : null, az: num(b[9], -420, 420), n: idx(b[10], 9), tg: typeof b[11] === 'string' ? b[11].slice(0, 64) : 0 } : null; S.f = (Array.isArray(d.f) ? d.f.slice(0, 7) : []).filter(Array.isArray).map(f => ({ id: idx(f[0], 1e9), k: idx(f[1], 2), x: num(f[2], -420, 420), y: num(f[3], -80, 200), z: num(f[4], -420, 420), yaw: num(f[5], -7, 7), st: FST[idx(f[6], FST.length)], arm: !!f[7], hp: num(f[8], -20, 20), tier: idx(f[9], 3), ci: idx(f[10], 4), si: idx(f[11], 3), vx: num(f[12], -40, 40), vz: num(f[13], -40, 40) }));
  }
  before(dt, now) {
    const g = this.g; this.fight(dt, now); this.puppets.length = 0; for (const o of g.net.peers.values()) {
      const B = o.buf, a = B[0], b = B[1] || a, T = now - o.lag, u = b === a ? 1 : Math.min(1, Math.max(0, (T - a.at) / (b.at - a.at))), L = (u < 1 ? a : b)?.f, near = o.S && !o.mute && !o.still && Math.hypot(o.pos.x - g.player.pos.x, o.pos.z - g.player.pos.z) < 110; const seen = new Set(); if (L && near) for (const f of L) { const p = a.f?.find(q => q.id === f.id) || f, q = b.f?.find(q => q.id === f.id) || f, m = { ...f, x: lerp(p.x, q.x, u), y: lerp(p.y, q.y, u), z: lerp(p.z, q.z, u), yaw: p.yaw + wrapAngle(q.yaw - p.yaw) * u }; seen.add(f.id); let P = o.foes.get(f.id); if (!P) { if (f.st === 'dead') continue; o.foes.set(f.id, (P = new Puppet(g, o, m))); } P.set(m, dt); if (!P.dead) this.puppets.push(P); } for (const [id, P] of o.foes) if (!seen.has(id)) { P.drop(); o.foes.delete(id); }
    }
  }
  gone(o) { this.puppets = this.puppets.filter(p => p.o !== o); }
  left() { this.puppets.length = 0; const B = this.g.boss; if (B.guest) B.guest = null; }
  // A friend pulled or hit something of mine
  hear(o, kind, a) {
    const g = this.g, B = g.boss; if (kind === 'boss') { if (B.guest || !B.fighting || !this.close(o.pos)) return true; if (a[0] === 0) { if (B.st === 'topple') B.damage(num(a[1], 0, 3), true); } else if (a[0] === 1) { if (B.st === 'stuck' || B.open > 0 || g.time - (B.stuckT || -9) < 1.3 && B.st !== 'topple') { B.shed(o.pos); B.topple(); } } else if (a[0] === 2) B.blasted(true); return true; } if (kind !== 'foe') return false; const f = g.foes.find(f => f.id === a[0]); if (!f || f.dead || Math.hypot(f.x - o.pos.x, f.z - o.pos.z) > 45) return true; const x = num(a[2], -420, 420), z = num(a[3], -420, 420); if (a[1] === 0) { if (f instanceof Clatter) f.hooked({ x, z }); } else f.struck(num(a[4], 0, 3), x, z, !!a[5], true); return true;
  }
}
