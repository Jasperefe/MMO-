// Crabs, and the things that fight you on the seabed when the sea has gone.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { solidMat, clothMat } from './flora.js';
import { patch } from './gfx.js';
import { TAU, clamp, damp, lerp, dampAngle, wrapAngle, smooth, Spring, rng, pick } from './core.js';

const beast = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { aux: 1, rim: .45, key: 'beast' });
const shd = (c, k) => new THREE.Color(c).multiplyScalar(k);
export const make = (fn, seed = 1, mat = beast) => { const k = new Kit(seed); fn(k, k.r); const m = new THREE.Mesh(k.build(), mat); m.castShadow = m.receiveShadow = true; return m; };

// A walking crab of any size. Feet plant on the ground and step when they fall behind.
export class CrabBody {
  constructor(g, o) {
    this.g = g; this.o = o; const s = this.s = o.size || 1, c = this.c = o.color || '#d9634a', c2 = o.belly || '#f3c9a0'; this.root = new THREE.Group(); g.scene.add(this.root); this.leg = shd(c, .82).getHexString(); this.leg = '#' + this.leg; this.leg2 = '#' + shd(c, 1.1).getHexString();
    this.body = make(k => {
      k.ball(.56, .27, .44, 0, 0, 0, (x, y, z) => (y < -.25 ? c2 : shd(c, .9 + .25 * Math.max(0, Math.sin(x * 9) * Math.cos(z * 8)))), { seg: 22 }); k.ball(.50, .16, .38, 0, .13, -.02, shd(c, 1.12), { seg: 18 }); for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; k.cone(.05, .10, Math.sin(a) * .53, .05, Math.cos(a) * .41, c2, { rx: Math.PI / 2 * Math.cos(a), rz: -Math.PI / 2 * Math.sin(a), seg: 6 }); }
      for (const q of [-1, 1]) k.tube([[q * .045, -.05, .43], [q * .08, -.13, .46], [q * .05, -.17, .43]], .02, c2, { seg: 4, sides: 5 });
    }); this.root.add(this.body); this.eyes = [];
    for (const q of [-1, 1]) { const e = new THREE.Group(); e.position.set(q * .16, .12, .34); e.add(make(k => { k.tube([[0, 0, 0], [q * .02, .12, .02], [q * .02, .20, .05]], .032, shd(c, .95), { seg: 4, sides: 6 }); k.ball(.082, .092, .078, q * .02, .26, .06, '#fbf6e8', { seg: 12 }); k.ball(.045, .056, .03, q * .015, .262, .118, '#1c262d', { seg: 10 }); k.ball(.014, .018, .01, q * .03, .285, .142, '#fff', { seg: 5, glow: 1 }); if (o.angry) k.ball(.09, .035, .085, q * .02, .325, .065, shd(c, .8), { seg: 9, rz: q * -.42 }); })); this.body.add(e); this.eyes.push(e); }
    this.claw = []; for (const q of [-1, 1]) { const big = q > 0 ? 1.18 : .95, G = new THREE.Group(), up = make(k => { k.ball(.15 * big, .115 * big, .20 * big, 0, 0, .08, shd(c, 1.05), { seg: 14 }); k.tube([[.01 * q, .04, .20], [.02 * q, .09, .34], [-.03 * q, .03, .44]].map(p => p.map(v => v * big)), t => lerp(.075, .012, t) * big, c2, { seg: 7, sides: 7 }); }), lo = make(k => k.tube([[0, -.02, .16], [.02 * q, -.10, .30], [-.02 * q, -.03, .41]].map(p => p.map(v => v * big)), t => lerp(.055, .010, t) * big, shd(c2, .9), { seg: 6, sides: 6 })); G.add(up, lo); g.scene.add(G); this.claw.push({ G, lo, q }); }
    this.root.scale.setScalar(s); this.claw.forEach(k => k.G.scale.setScalar(s));
    this.feet = []; for (const q of [-1, 1]) for (let i = 0; i < 3; i++) this.feet.push({ q, i, grp: (i + (q > 0 ? 1 : 0)) % 2, x: 0, y: 0, z: 0, t: 1, hx: q * (1.02 - Math.abs(i - 1) * .10), hz: (1 - i) * .52, bx: q * .47, bz: (1 - i) * .24 }); this.first = true; this.bob = new Spring(0, 130, 9); this.raise = 0; this.snap = 0; this.t = Math.random() * 9; this.hgt = o.stand || .52; this.look = 0;
  }
  // yaw is where its eyes point; it can walk any way it likes
  update(dt, x, y, z, yaw, vx, vz, o = {}) {
    const g = this.g, s = this.s, C = Math.cos(yaw), S = Math.sin(yaw), sp = Math.hypot(vx, vz); this.t += dt; this.raise = damp(this.raise, o.raise || 0, 14, dt); this.bob.t = 0; const bob = this.bob.step(dt), sink = o.sink || 0, by = y + (this.hgt + bob) * s - sink * s + Math.sin(this.t * (sp > .5 ? 21 : 2.4)) * .022 * s;
    this.root.position.set(x, by, z); this.root.rotation.set((o.pitch || 0) + this.raise * -.12, yaw, (o.roll || 0) + Math.sin(this.t * 14) * .03 * clamp(sp / 6), 'YXZ'); this.root.scale.set(s * (o.fat || 1), s * (o.squash || 1), s * (o.fat || 1)); this.eyes.forEach((e, i) => { e.rotation.x = Math.sin(this.t * 1.7 + i * 2) * .10 + (o.dizzy ? Math.sin(this.t * 13 + i * 3) * .5 : 0); e.rotation.z = Math.cos(this.t * 1.3 + i) * .08; });
    const L = o.limbs || g.limbs, hide = o.hide;
    let busy = [0, 0]; for (const f of this.feet) if (f.t < 1) busy[f.grp]++;
    for (const f of this.feet) {
      const hx = x + (f.hx * C + f.hz * S) * s + vx * .09, hz = z + (-f.hx * S + f.hz * C) * s + vz * .09;
      if (this.first) { f.x = hx; f.z = hz; f.y = g.floorAt(hx, hz, y + 1.2 * s); }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / (sp > 7 ? .09 : .14)); const u = smooth(0, 1, f.t); f.x = lerp(f.ax, hx, u); f.z = lerp(f.az, hz, u); f.y = lerp(f.ay, f.ty, u) + Math.sin(f.t * Math.PI) * .30 * s; if (f.t >= 1) { f.y = f.ty; if (s > 1.4 && sp > 3) { g.fx.dust(f.x, f.y + .05, f.z, 1, '#cfc3a4', .16 * s); if (o.sound && Math.random() < .5) g.audio.tick(); } } }
      else if (Math.hypot(hx - f.x, hz - f.z) > .30 * s && !busy[1 - f.grp]) { f.t = 0; f.ax = f.x; f.ay = f.y; f.az = f.z; f.ty = g.floorAt(hx, hz, y + 1.2 * s); busy[f.grp]++; }
      if (!hide) { const bx = x + (f.bx * C + f.bz * S) * s, bz = z + (-f.bx * S + f.bz * C) * s, ox = f.q * C, oz = -f.q * S; L.leg(bx, by - .02 * s, bz, f.x, f.y + .03 * s, f.z, .50 * s, .66 * s, .072 * s, this.leg, ox * .5, 1.1, oz * .5, this.leg2); }
    } this.first = false;
    const r = this.raise; this.snap = damp(this.snap, o.snap || 0, 20, dt); for (const k of this.claw) { const q = k.q, sw = Math.sin(this.t * 3 + q) * .05, lx = q * lerp(.50, .46, r), ly = lerp(.02 + sw, .62 + sw, r), lz = lerp(.56, .42, r) + (o.reach || 0) * .35, wx = x + (lx * C + lz * S) * s, wy = by + ly * s, wz = z + (-lx * S + lz * C) * s; k.G.position.set(wx, wy, wz); k.G.rotation.set(-r * .9 + sw, yaw - q * lerp(.45, .15, r), q * .2, 'YXZ'); k.lo.rotation.x = .10 + .28 * Math.abs(Math.sin(this.t * (2 + r * 14))) * (.35 + r) - this.snap * .1; k.G.visible = !hide; if (!hide) { const bx = x + (q * .36 * C + .30 * S) * s, bz = z + (-q * .36 * S + .30 * C) * s; L.leg(bx, by, bz, wx - S * .04 * s, wy, wz - C * .04 * s, .28 * s, .28 * s, .066 * s, this.leg, q * C, .4, -q * S, this.leg2); } }
  }
  show(v) { this.root.visible = v; this.claw.forEach(k => (k.G.visible = v)); }
  dispose() { this.g.scene.remove(this.root); this.claw.forEach(k => this.g.scene.remove(k.G)); }
}

const SHELL = [[k => { k.ball(.66, .52, .56, 0, .12, -.06, '#7f7a86', { seg: 18, g: [.7, 1.15] }); for (let i = 0; i < 15; i++) { const a = i * 2.4, e = Math.sqrt(i / 15) * 1.25, x = Math.sin(a) * Math.sin(e) * .64, z = Math.cos(a) * Math.sin(e) * .54 - .06, y = .12 + Math.cos(e) * .5; k.cyl(.045, .10, .13, x, y - .03, z, '#cfc8ba', { rx: Math.cos(a) * e, rz: -Math.sin(a) * e, seg: 7 }); k.cyl(.03, .03, .02, x + Math.sin(a) * Math.sin(e) * .10, y + Math.cos(e) * .10, z + Math.cos(a) * Math.sin(e) * .10, '#3a3a40', { rx: Math.cos(a) * e, rz: -Math.sin(a) * e, seg: 6 }); } }], [k => { k.lathe([[.0, .74], [.30, .72], [.50, .56], [.62, .22], [.64, .0], [.56, -.04]], 0, .02, -.04, '#8b5f42', { seg: 14 }); for (const y of [.14, .46]) k.torus(.63 - y * .16, .03, 0, y, -.04, '#59626b', { rx: Math.PI / 2, seg: 18, sides: 5 }); k.box(.28, .06, .28, 0, .73, -.04, '#6d4a35'); }], [k => { k.lathe([[0, .60], [.18, .58], [.44, .42], [.60, .15], [.63, -.02], [.5, -.02]], 0, .06, -.04, '#c98f3e', { seg: 16, g: [.7, 1.2] }); k.torus(.08, .03, 0, .68, -.04, '#c98f3e', { seg: 12 }); k.torus(.60, .035, 0, .10, -.04, '#e8bd62', { rx: Math.PI / 2, seg: 20, sides: 5 }); }]];
const CRABC = ['#d9634a', '#4f93a8', '#c98a3a', '#9a5fa8'];

// Clatterclaw: hard shell, soft inside. Pull the shell off, then hit it.
export class Clatter {
  constructor(g, x, z, tier = 0) {
    this.g = g; this.foe = true; this.kind = 'yank'; this.x = x; this.z = z; this.gy = g.ground.at(x, z); this.tier = tier; this.size = 1.0 + tier * .18; this.hp = 3 + tier; this.armour = true; this.st = 'bury'; this.t = 0; this.yaw = Math.random() * TAU; this.vx = this.vz = 0; this.vy = 0; this.off = 0; this.sink = 1.1; this.side = Math.random() < .5 ? 1 : -1; this.cool = 1 + Math.random(); this.hit = 0; this.home = { x, z }; this.bias = -.3;
    this.ci = (Math.random() * 4) | 0; this.si = (Math.random() * SHELL.length) | 0; this.b = new CrabBody(g, { size: this.size, color: CRABC[this.ci], angry: 1 }); this.shell = make(SHELL[this.si][0], 3); this.b.body.add(this.shell); this.fl = null;
  }
  get y() { return this.gy + this.off + .7 * this.size; }
  get label() { return this.armour ? 'Rip shell' : 'Yank'; }
  hooked(by) {
    const g = this.g, p = by || g.player.pos, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1; if (this.st === 'dead') return; if (this.st === 'bury') this.st = 'wake';
    if (this.armour) { this.armour = false; this.b.body.remove(this.shell); g.scene.add(this.shell); this.shell.position.set(this.x, this.y, this.z); this.shell.scale.setScalar(this.size); this.fl = { vx: dx / d * 9 + (Math.random() - .5) * 3, vy: 8, vz: dz / d * 9 + (Math.random() - .5) * 3, t: 0 }; this.set('stun'); this.stunL = 1.7; g.audio.rip(); if (!by) g.rig.bump(.3); g.fx.burst(this.x, this.y, this.z, 12, { color: ['#cfc8ba', '#8b8792'], shape: 'flake', size: .1, speed: 4, g: 12, life: .8 }); if (!by) { g.player.av.play('tug', .34); g.stat('shells'); g.tip('bonk'); } }
    else { this.vx = dx / d * 9; this.vz = dz / d * 9; this.vy = 7; this.set('stun'); this.stunL = 1.4; this.yanked = d; if (!by) g.player.av.play('tug', .34); g.audio.tug(); }
  }
  set(s) { this.st = s; this.t = 0; }
  struck(n, x, z, heavy, by) {
    const g = this.g; if (this.st === 'dead' || this.st === 'bury') return false; const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || 1;
    if (this.armour && n < 3) { g.audio.clank(); g.fx.sparkle(this.x - dx / d * .5, this.y, this.z - dz / d * .5, 6, '#fff', 3); this.vx = dx / d * 4; this.vz = dz / d * 4; if (!by) { g.player.vel.x -= dx / d * 5; g.player.vel.z -= dz / d * 5; this.clanks = (this.clanks || 0) + 1; g.tip('shell'); } return true; }
    this.hp -= n; this.hit = .16; this.vx = dx / d * (heavy ? 12 : 7); this.vz = dz / d * (heavy ? 12 : 7); this.vy = heavy ? 6 : 3; this.set('stun'); this.stunL = .7; this.b.bob.v = -4; if (!by) { g.hitstop(heavy ? .09 : .05); g.rig.bump(heavy ? .5 : .25); } g.audio.bonk(heavy); g.fx.burst(this.x, this.y + .2, this.z, heavy ? 12 : 7, { shape: 'star', color: ['#fff', '#ffe08a', '#ffb07a'], size: .24, speed: 5, life: .4, glow: 1 }); g.fx.ringPulse(this.x, this.y - .3, this.z, '#fff', .8, .3); if (this.hp <= 0) this.beat(); return true;
  }
  flee() { if (this.st !== 'dead') this.set('bury'); }
  beat() { const g = this.g; if (this.bombed) g.stat('bowled'); this.set('dead'); g.audio.pop(); g.fx.burst(this.x, this.y, this.z, 14, { color: '#f3e6cc', size: .45, speed: 3, life: .6, a: .8, grow: .5 }); g.glass.spill(this.x, this.y, this.z, 9 + this.tier * 6 + (Math.random() * 5 | 0)); this.b.show(false); g.stat('crabs'); g.critters.tiny(this.x, this.gy, this.z, this.b.c); }
  update(dt) {
    const g = this.g, H = g.levels.hard, p = g.player.pos, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); this.t += dt; this.cool -= dt; this.hit -= dt; let ax = 0, az = 0, raise = 0, reach = 0, tgt = g.mode === 'play' && !g.player.mount || d < 6; const foe = tgt && Math.abs(p.y - this.gy) < 4;
    if (this.fl) { const f = this.fl, q = this.shell; f.t += dt; f.vy -= 20 * dt; q.position.x += f.vx * dt; q.position.y += f.vy * dt; q.position.z += f.vz * dt; q.rotation.x += dt * 7; q.rotation.z += dt * 5; const h = g.ground.at(q.position.x, q.position.z) + .1; if (q.position.y < h) { q.position.y = h; f.vy *= -.4; f.vx *= .6; f.vz *= .6; if (Math.abs(f.vy) > 1.5) g.audio.clank(.3); } if (f.t > 4) { g.scene.remove(q); this.fl = null; } else if (f.t > 3) q.scale.setScalar(this.size * (4 - f.t)); }
    if (this.st === 'dead') return this.t < 4.2 || !!this.fl;
    if (this.st === 'bury') { this.sink = damp(this.sink, 1.02, 6, dt); if (d < 13 && foe) { this.set('wake'); g.audio.burrow(); } }
    else if (this.st === 'wake') { this.sink = damp(this.sink, 0, 7, dt); this.yaw = dampAngle(this.yaw, to, 6, dt); if (Math.random() < dt * 40) g.fx.dust(this.x + (Math.random() - .5), this.gy + .1, this.z + (Math.random() - .5), 1, '#d9cba6', .3); if (this.t > .7) this.set('stalk'); }
    else if (this.st === 'stalk') {
      this.yaw = dampAngle(this.yaw, to, 7, dt); const R = this.gun ? 10.5 : 4.4 + this.tier, s = this.side, rad = clamp((d - R) * .8, -1, 1), w = H.foe; ax = (dx / d * rad * 3.6 + dz / d * s * 3.4) * w; az = (dz / d * rad * 3.6 - dx / d * s * 3.4) * w; if (d > (this.gun ? 16 : 9)) { ax = dx / d * 5.4 * w; az = dz / d * 5.4 * w; } if (Math.random() < dt * .4) this.side *= -1;
      if (d < (this.gun ? 18 : 6.6) && this.cool < 0 && foe) { this.set('wind'); g.audio.rattle(); } if ((d > 26 || !foe) && this.t > 3 && !this.keep) this.set('home');
    } else if (this.st === 'wind') { this.yaw = dampAngle(this.yaw, to, 9, dt); raise = 1; ax = -dx / d * 1.2; az = -dz / d * 1.2; if (this.t > H.wind + (this.gun ? .2 : 0)) { if (this.gun) { this.fire(); this.set('rest'); } else { this.set('charge'); this.dir = [dx / d, dz / d]; g.audio.scuttle(); } } }
    else if (this.st === 'charge') { ax = this.dir[0] * (11.5 + this.tier) * H.foe; az = this.dir[1] * (11.5 + this.tier) * H.foe; raise = .35; reach = 1; if (d < 1.15 * this.size + .3 && p.y < this.gy + 1.3) { if (g.player.hurt(1, this.x, this.z)) { this.set('rest'); this.vx *= -.4; this.vz *= -.4; } } if (this.t > .62) this.set('rest'); }
    else if (this.st === 'rest') { if (this.t > .3 + H.cool * .5) { this.set('stalk'); this.cool = H.cool * (.7 + Math.random() * .9); } }
    else if (this.st === 'stun') { if (this.t > this.stunL && this.off <= 0) { this.set('stalk'); this.cool = .7 + Math.random(); } }
    else if (this.st === 'home') { const hx = this.home.x - this.x, hz = this.home.z - this.z, h = Math.hypot(hx, hz); if (h > 1.5) { ax = hx / h * 4; az = hz / h * 4; this.yaw = dampAngle(this.yaw, Math.atan2(hx, hz) + 1.57, 5, dt); } else { this.set('bury'); } if (d < 11 && foe) this.set('stalk'); }
    if (g.tide.phase === 3 || g.tide.phase === 0) { if (this.st !== 'bury') this.set('bury'); if (this.sink > .95 || g.tide.level(this.x, this.z) > this.gy + 2) return false; }
    const k = this.st === 'stun' ? 3 : this.st === 'charge' ? 12 : 7; this.vx = damp(this.vx, ax, k, dt); this.vz = damp(this.vz, az, k, dt); this.vy -= 24 * dt; this.off += this.vy * dt; if (this.off < 0) { this.off = 0; this.vy = 0; } const q = { x: this.x + this.vx * dt, z: this.z + this.vz * dt };
    if (this.st === 'stun' && this.yanked && d < 1.9) { this.vx *= .2; this.vz *= .2; } g.solids.push(q, .5 * this.size, this.gy + .3, this.gy + 1); for (const o of g.foes) if (o !== this && o.b) { const ex = q.x - o.x, ez = q.z - o.z, e = Math.hypot(ex, ez), m = (this.size + (o.size || 1)) * .62; if (e < m && e > .01) { q.x += ex / e * (m - e) * .5; q.z += ez / e * (m - e) * .5; } }
    if (g.ground.slope(q.x, q.z) > .6) { this.x = q.x; this.z = q.z; } this.gy = damp(this.gy, Math.max(this.flat ?? -1e9, g.ground.at(this.x, this.z)), 16, dt); const sq = this.hit > 0 ? .7 : 1;
    this.b.update(dt, this.x, this.gy + this.off, this.z, this.yaw, this.vx, this.vz, { raise, reach, sink: this.sink, dizzy: this.st === 'stun', squash: sq, fat: this.hit > 0 ? 1.15 : 1, hide: this.sink > .8, roll: this.st === 'stun' ? Math.sin(this.t * 17) * .16 : 0 }); if (this.st === 'stun' && Math.random() < dt * 8) g.fx.add(this.x + Math.sin(this.t * 7) * .5, this.y + .75, this.z + Math.cos(this.t * 7) * .5, { shape: 'star', color: '#ffe08a', size: .15, life: .4, glow: 1 });
    return this.keep || Math.hypot(dx, dz) < 95;
  }
  dispose() { this.b.dispose(); this.g.scene.remove(this.shell); }
}

// Cannonclaw: found a cannon and moved in. Keeps away from you and lobs iron at where you are going. Rip the cannon off and it is only a crab.
const GUN = k => { k.lathe([[0, .10], [.30, .10], [.34, .34], [.27, .62], [.24, 1.08], [.30, 1.14], [.30, 1.24], [.17, 1.24], [.16, .70], [0, .66]], 0, .16, -.34, '#4c5560', { seg: 16, rx: .72, g: [.75, 1.2] }); for (const y of [.42, .86]) k.torus(.30 - y * .04, .035, 0, .16 + y * .75, -.34 + y * .66, '#c99a4a', { rx: Math.PI / 2 + .72, seg: 18, sides: 5 }); k.box(.62, .16, .5, 0, .10, -.12, '#6a4b36', { b: .04 }); };
export class Cannon extends Clatter {
  constructor(g, x, z, tier = 0) { super(g, x, z, tier); this.gun = true; this.b.body.remove(this.shell); this.shell = make(GUN, 3); this.b.body.add(this.shell); this.cool = 1.4 + Math.random(); }
  get label() { return this.armour ? 'Rip cannon' : 'Yank'; }
  hooked(by) { if (this.armour) this.gun = false; super.hooked(by); }
  fire() { const g = this.g, p = g.player, S = Math.sin(this.yaw), C = Math.cos(this.yaw), L = .55 + Math.random() * .2, x = p.pos.x + p.vel.x * L + (Math.random() - .5) * 2, z = p.pos.z + p.vel.z * L + (Math.random() - .5) * 2; g.audio.cannon(); this.b.bob.v = -4; g.fx.burst(this.x + S * .6, this.y + .9, this.z + C * .6, 9, { color: '#e9e2d4', size: .5, speed: 3, life: .6, a: .7, grow: .8 }); g.foes.push(new Shot(g, this.x + S * .5, this.y + 1, this.z + C * .5, x, z)); if (this.tier > 0) g.foes.push(new Shot(g, this.x + S * .5, this.y + 1, this.z + C * .5, x + C * 3.2 * this.side, z - S * 3.2 * this.side, .22)); }
}
let SG = null;
class Shot {
  constructor(g, x, y, z, tx, tz, late = 0) { SG ||= (() => { const k = new Kit(3); k.ball(.25, .25, .25, 0, 0, 0, '#3a424c', { seg: 12 }); return k.build(); })(); this.g = g; this.st = 'dead'; this.kind = 'none'; this.dead = false; this.size = .3; this.x = x; this.y0 = y; this.z = z; this.tx = tx; this.tz = tz; this.ty = Math.max(g.ground.at(tx, tz), g.solids.floor(tx, tz, y + 3)); this.T = 1.15 + late; this.t = 0; this.vx = (tx - x) / this.T; this.vz = (tz - z) / this.T; this.vy = (this.ty - y) / this.T + 9 * this.T; this.yy = y; this.m = new THREE.Mesh(SG, beast); this.m.castShadow = true; g.scene.add(this.m); this.rt = 0; }
  get y() { return this.yy; }
  struck() { return false; }
  update(dt) {
    const g = this.g, p = g.player.pos; this.t += dt; this.x += this.vx * dt; this.z += this.vz * dt; this.yy = this.y0 + this.vy * this.t - 9 * this.t * this.t; this.m.position.set(this.x, this.yy, this.z); this.rt -= dt; if (this.rt <= 0) { this.rt = .06; g.fx.add(this.tx, this.ty + .12, this.tz, { shape: 'ring', flat: 1, size: 1.45, life: .13, color: '#ff5a3c', a: .95, glow: .5 }); g.fx.add(this.tx, this.ty + .11, this.tz, { shape: 'ring', flat: 1, size: 1.45 * (1 - this.t / this.T) + .05, life: .1, color: '#ffd0a0', a: .8, glow: .4 }); }
    if (this.t < this.T) return true; g.audio.thud(); g.audio.lim('sh', .1) && g.audio.boom(.35); g.fx.burst(this.tx, this.ty + .2, this.tz, 12, { color: ['#e9d8b5', '#cbb893'], size: .5, speed: 4, life: .6, a: .7, grow: .7 }); g.fx.ringPulse(this.tx, this.ty + .1, this.tz, '#ffd0a0', 1.7, .3); if (Math.hypot(p.x - this.tx, p.z - this.tz) < 1.5 && Math.abs(p.y - this.ty) < 1.5 && !g.player.mount) g.player.hurt(1, this.tx, this.tz); return false;
  }
  dispose() { this.g.scene.remove(this.m); }
}

const urchinGeo = () => { const k = new Kit(5); k.ball(.42, .40, .42, 0, 0, 0, '#3f2d5c', { seg: 14 }); for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + .5) / 46, a = i * 2.4, q = Math.sqrt(1 - y * y), x = Math.cos(a) * q, z = Math.sin(a) * q; k.tube([[x * .36, y * .36, z * .36], [x * .78, y * .78, z * .78]], t => lerp(.034, .006, t), (px, py, pz) => (Math.hypot(px, py, pz) > .7 ? '#ffb3d9' : '#7b4fb0'), { seg: 1, sides: 4, glow: .35 }); } for (const s of [-1, 1]) { k.ball(.09, .11, .05, s * .15, .06, .39, '#fff6df', { seg: 9 }); k.ball(.04, .055, .03, s * .15, .06, .435, '#20202a', { seg: 7 }); } return k.build(); };
let UG = null;
// Urchin: rolls at you and bursts. Hook it and you throw it instead.
export class Urchin {
  constructor(g, x, z, o = {}) { this.g = g; this.foe = true; this.kind = 'fling'; this.label = 'Throw'; UG ||= urchinGeo(); this.m = new THREE.Mesh(UG, beast); this.m.castShadow = true; g.scene.add(this.m); this.x = x; this.z = z; this.yy = o.y ?? g.ground.at(x, z) + .4; this.vx = o.vx || 0; this.vy = o.vy || 0; this.vz = o.vz || 0; this.st = o.shot ? 'shot' : 'sit'; this.t = 0; this.fuse = 0; this.size = .8; this.sp = Math.random() * 9; this.from = o.from; this.bias = .1; }
  get y() { return this.yy; }
  hooked() { this.st = 'pull'; this.t = 0; this.sx = this.x; this.sy = this.yy; this.sz = this.z; this.g.audio.tug(); return true; }
  struck(n, x, z, heavy, by) { if (this.st === 'thrown') return false; const dx = this.x - x, dz = this.z - z, d = Math.hypot(dx, dz) || 1; this.st = 'thrown'; this.t = 0; this.vx = dx / d * 19; this.vz = dz / d * 19; this.vy = 5; this.g.audio.bonk(1); if (!by) this.g.hitstop(.05); return true; }
  boom() {
    const g = this.g; this.dead = true; g.audio.boom(); g.rig.bump(.55); g.fx.burst(this.x, this.yy, this.z, 24, { shape: 'streak', color: ['#ffb3d9', '#b48aff', '#fff'], size: .4, speed: 9, life: .45, glow: 1 }); g.fx.ringPulse(this.x, this.yy - .2, this.z, '#ffb3d9', 2.4, .4); g.fx.burst(this.x, this.yy, this.z, 8, { color: '#6b4b8f', size: .6, speed: 2, life: .7, a: .5, grow: 1 });
    const mine = this.st === 'thrown', R = 3.3; let n = 0; for (const f of g.mobs()) if (f !== this && f.struck && Math.hypot(f.x - this.x, f.z - this.z) < R + (f.size || 1) * .4) { if (f instanceof Urchin) { if (!f.dead && f.st !== 'thrown') f.fuse = Math.max(f.fuse, .01); } else { const a = f.st; if (mine) f.bombed = true; f.struck(3 + (f.tier || 0), this.x, this.z, true); if (f.st === 'dead' && a !== 'dead') n++; f.bombed = false; } } if (mine && n && g.levels.run) g.levels.run.best = Math.max(g.levels.run.best || 0, n); if (mine && g.boss) g.boss.blasted(this.x, this.yy, this.z);
    const p = g.player.pos; if (!mine && Math.hypot(p.x - this.x, p.y + .7 - this.yy, p.z - this.z) < 2.3) g.player.hurt(1, this.x, this.z, 9);
  }
  update(dt) {
    const g = this.g, p = g.player.pos; this.t += dt; const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), gy = Math.max(g.ground.at(this.x, this.z), g.solids.floor(this.x, this.z, this.yy + .2)) + .42;
    if (this.fuse > 0) { this.fuse += dt; if (this.fuse > .75) { this.boom(); return false; } }
    if (this.st === 'pull') { const u = clamp(this.t / .22), tx = p.x, ty = p.y + 2.1, tz = p.z; this.x = lerp(this.sx, tx, u); this.yy = lerp(this.sy, ty, u) + Math.sin(u * Math.PI) * .8; this.z = lerp(this.sz, tz, u); if (u >= 1) { g.hook.end(); const F = g.rig.forward(_f), t = g.aimFoe(this) || (g.boss?.fighting ? g.boss.face() : null); let ax = F.x, az = F.z, ay = F.y + .16; if (t) { const lead = Math.hypot(t.x - this.x, t.z - this.z) / 25; ax = t.x + (t.vx || 0) * lead - this.x; az = t.z + (t.vz || 0) * lead - this.z; const l = Math.hypot(ax, az); ax /= l; az /= l; ay = clamp((t.y - this.yy) / l + l * .011, -.6, .8); } const l = Math.hypot(ax, az) || 1, s = 25; this.vx = ax / l * s; this.vz = az / l * s; this.vy = ay * s; this.st = 'thrown'; this.t = 0; g.player.yaw = Math.atan2(ax, az); g.player.av.play('hit2', .4); g.audio.throw(); g.stat('urchins'); } }
    else if (this.st === 'thrown' || this.st === 'shot') { this.vy -= (this.st === 'shot' ? 15 : 14) * dt; this.x += this.vx * dt; this.yy += this.vy * dt; this.z += this.vz * dt; if (this.st === 'thrown') { for (const f of g.mobs()) if (f !== this && f.b && f.st !== 'bury' && Math.hypot(f.x - this.x, (f.y - this.yy) * .7, f.z - this.z) < 1.3) { this.boom(); return false; } if (g.boss?.fighting && g.boss.touches(this.x, this.yy, this.z)) { this.boom(); return false; } } if (this.yy < gy) { if (this.st === 'shot' && !this.hot) { this.yy = gy; this.st = 'sit'; this.t = 0; this.fused = 2.6; this.vx = this.vz = this.vy = 0; g.audio.thud(); g.fx.dust(this.x, gy - .3, this.z, 6); if (d < 1.6) g.player.hurt(1, this.x, this.z); } else { this.boom(); return false; } } if (this.t > 5) return false; }
    else { if (this.fused) { if (this.t > this.fused) this.fuse ||= .01; } else if (d < 9 && Math.abs(p.y - this.yy) < 3 && g.mode === 'play') { const s = 3.7; this.vx = damp(this.vx, dx / d * s, 3, dt); this.vz = damp(this.vz, dz / d * s, 3, dt); if (d < 1.7) this.fuse ||= .01; } else { this.vx *= .95; this.vz *= .95; } this.x += this.vx * dt; this.z += this.vz * dt; this.yy = damp(this.yy, gy, 18, dt); if (g.tide.phase === 3 && g.tide.level(this.x, this.z) > this.yy) return false; }
    const k = this.fuse > 0 ? 1 + Math.sin(this.fuse * 40) * .12 + this.fuse * .3 : 1; this.m.position.set(this.x, this.yy, this.z); this.m.scale.setScalar(k); const v = Math.hypot(this.vx, this.vz); if (this.st === 'sit' && v < .4) { this.m.rotation.set(Math.sin(this.t * 3 + this.sp) * .06, Math.atan2(dx, dz), 0); } else { _a.set(this.vz, 0, -this.vx).normalize(); _q.setFromAxisAngle(_a, v * dt * 2.1); this.m.quaternion.premultiply(_q); } return this.keep || d < 95;
  }
  dispose() { this.g.scene.remove(this.m); }
}
// Somebody else's monster, seen from here. It is only after them, but you can rip, throw and hit it for them.
export const FST = ['bury', 'wake', 'stalk', 'wind', 'charge', 'rest', 'stun', 'home', 'dead', 'sit', 'shot', 'thrown', 'pull'];
export class Puppet {
  constructor(g, o, f) {
    this.g = g; this.o = o; this.id = f.id; this.far = true; this.t = Math.random() * 9; this.hitT = -9; this.flash = 0; this.sink = 0; this.vx = this.vz = 0; this.off = 0; if (f.k) { UG ||= urchinGeo(); this.m = new THREE.Mesh(UG, beast); this.m.castShadow = true; g.scene.add(this.m); this.size = .8; this.kind = 'none'; }
    else { this.kind = 'yank'; this.bias = -.3; this.size = 1.0 + f.tier * .18; this.tier = f.tier; this.b = new CrabBody(g, { size: this.size, color: CRABC[f.ci], angry: 1 }); this.shell = make(SHELL[f.si][0], 3); this.b.body.add(this.shell); this.armour = true; } this.set(f, 0);
  }
  get y() { return this.b ? this.gy + .7 * this.size : this.gy; }
  get label() { return this.armour ? 'Rip shell' : 'Yank'; }
  set(f, dt) {
    const g = this.g; this.t += dt; this.flash -= dt; const was = this.st; this.st = f.st; this.x = f.x; this.z = f.z; this.gy = f.y; this.vx = f.vx; this.vz = f.vz; if (this.m) { this.m.position.set(f.x, f.y, f.z); const v = Math.hypot(f.vx, f.vz); if (v > .4) { _a.set(f.vz, 0, -f.vx).normalize(); _q.setFromAxisAngle(_a, v * dt * 2.1); this.m.quaternion.premultiply(_q); } return; }
    if (this.armour && !f.arm) { this.armour = false; this.b.body.remove(this.shell); g.fx.burst(this.x, this.y, this.z, 12, { color: ['#cfc8ba', '#8b8792'], shape: 'flake', size: .1, speed: 4, g: 12, life: .8 }); } if (f.hp < this.hp) { this.flash = .16; g.fx.burst(this.x, this.y + .2, this.z, 7, { shape: 'star', color: ['#fff', '#ffe08a', '#ffb07a'], size: .24, speed: 5, life: .4, glow: 1 }); } this.hp = f.hp;
    if (f.st === 'dead') { if (was !== 'dead' && was) { this.b.show(false); g.audio.pop(); g.fx.burst(this.x, this.y, this.z, 14, { color: '#f3e6cc', size: .45, speed: 3, life: .6, a: .8, grow: .5 }); if (g.time - this.hitT < 7) { g.glass.spill(this.x, this.y, this.z, 7 + this.tier * 5); g.stat('crabs'); } } this.dead = true; return; }
    const st = f.st, hot = this.flash > 0; this.b.update(dt, f.x, f.y, f.z, f.yaw, f.vx, f.vz, { raise: st === 'wind' ? 1 : st === 'charge' ? .35 : 0, reach: st === 'charge' ? 1 : 0, dizzy: st === 'stun', squash: hot ? .7 : 1, fat: hot ? 1.15 : 1, roll: st === 'stun' ? Math.sin(this.t * 17) * .16 : 0 }); if (st === 'stun' && Math.random() < dt * 8) g.fx.add(f.x + Math.sin(this.t * 7) * .5, this.y + .75, f.z + Math.cos(this.t * 7) * .5, { shape: 'star', color: '#ffe08a', size: .15, life: .4, glow: 1 });
  }
  hooked() { const g = this.g, p = g.player.pos, r = v => Math.round(v * 10) / 10; this.hitT = g.time; g.player.av.play('tug', .34); this.armour ? g.audio.rip() : g.audio.tug(); if (this.armour) g.stat('shells'); g.net.say('foe', this.o.id, this.id, 0, r(p.x), r(p.z)); }
  struck(n, x, z, heavy) { const g = this.g, r = v => Math.round(v * 10) / 10; if (this.dead || !this.b) return false; this.hitT = g.time; if (this.armour && n < 3) { g.audio.clank(); g.fx.sparkle(this.x, this.y, this.z, 6, '#fff', 3); g.tip('shell'); } else { this.flash = .16; g.hitstop(heavy ? .09 : .05); g.audio.bonk(heavy); g.rig.bump(heavy ? .5 : .25); } g.net.say('foe', this.o.id, this.id, 1, r(x), r(z), Math.round(n * 10) / 10, heavy ? 1 : 0); return true; }
  drop() { this.dead = true; if (this.m) this.g.scene.remove(this.m); if (this.b) { this.b.dispose(); this.g.scene.remove(this.shell); } }
}
const _f = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion();
