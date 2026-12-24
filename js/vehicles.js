// Two ways to travel: a skiff for when the sea is in, a giant crab for when it is out.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { solidMat, clothMat } from './flora.js';
import { hull, Duo, PAL } from './props.js';
import { CrabBody, make } from './crab.js';
import { TAU, clamp, damp, lerp, dampAngle, wrapAngle, smooth, Spring } from './core.js';

export const SAILS = [['#e8604c', '#fff1d6'], ['#2a9d95', '#fff1d6'], ['#eab54e', '#35598a'], ['#8b6bc0', '#ffd9ec'], ['#fff1d6', '#e8604c'], ['#2d3a4c', '#ffe39a']];
export function boatModel(k, c, sail = 0) {
  const d = { s: k, c, r: k.r }; hull(c, { L: 4.6, W: .92, D: .78, sheer: .55, cols: ['#b5814f', '#c8955f', '#a8754a'], stripe: SAILS[sail][0], nu: 12, nv: 16 });
  const side = s => [-1, -.75, -.4, 0, .4, .75, 1].map(t => [s * .92 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t) * .985, 2.5)), .72), .55 * Math.pow(Math.abs(t), 2.2) + .02, t * 2.42]); for (const s of [-1, 1]) k.tube(side(s), .05, '#7a5236', { seg: 20, sides: 6 });
  for (const z of [-1.35, -.35, .85]) k.box(1.5 - Math.abs(z) * .25, .07, .32, 0, -.14, z, PAL.plank); k.box(1.1, .05, 3.0, 0, -.52, 0, '#8d6543', { b: .02 });
  k.tube([[0, -.6, 2.1], [0, .35, 2.42], [0, .95, 2.52], [0, 1.12, 2.36]], t => lerp(.07, .045, t), '#7a5236', { seg: 10, sides: 6 }); k.ball(.085, .1, .085, 0, .93, 2.28, '#ffe39a', { seg: 9, glow: 2.4 }); k.cone(.1, .08, 0, 1.02, 2.28, PAL.brass, { seg: 7 });
  k.cyl(.045, .065, 3.5, 0, -.5, .55, '#7a5236', { seg: 8 }); k.ball(.07, .07, .07, 0, 3.02, .55, PAL.gold, { seg: 8 });
  // outrigger
  for (const z of [-.7, .7]) k.tube([[0, .06, z], [1.1, .26, z], [2.0, -.12, z]], .035, '#7a5236', { seg: 8, sides: 5 }); k.tube([[2.0, -.06, -1.5], [2.0, -.24, -1.0], [2.0, -.26, 1.0], [2.0, -.02, 1.65]], t => .05 + .07 * Math.sin(t * Math.PI), '#c8955f', { seg: 14, sides: 7 }); k.box(.06, .5, .28, 0, -.55, -2.2, '#7a5236'); k.tube([[0, .08, -2.2], [0, .14, -1.5]], .025, '#7a5236', { seg: 2, sides: 5 });
}
export function sailModel(c, k, sail = 0) {
  const [a, b] = SAILS[sail]; c.surf((u, v) => { const w = lerp(1.9, .25, Math.pow(v, 1.3)), x = -u * w, bel = Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.15) * Math.PI) * .42; return [bel, .32 + v * 2.55 + u * .22 * (1 - v), x]; }, 9, 11, (x, y, z, u, v) => (Math.floor(v * 5.5) % 2 ? b : a), { j: 0 });
  c.surf((u, v) => { const R = .34 * v, t = u * TAU, cx = -.62, cy = 1.45; return [Math.sin(.33 * Math.PI) * .40 + .03, cy + Math.sin(t) * R, cx + Math.cos(t) * R]; }, 18, 1, a === '#fff1d6' ? '#ffe39a' : '#fff3c9', { j: 0 }); k.tube([[0, .28, 0], [0, .52, -1.92]], .032, '#7a5236', { seg: 2, sides: 6 });
}

export class Boat {
  constructor(g) {
    this.g = g; this.kind = 'boat'; this.label = 'Pull'; this.camD = 9.4; this.camH = 2.0; this.pose = 'sail'; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.speed = 0; this.turn = 0; this.vy = 0; this.pitch = 0; this.roll = 0; this.trim = 0; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.sail = new THREE.Group(); this.sail.position.set(0, 0, .55); g.scene.add(this.root); this.dress(); this.home(); this.wake = 0; this.air = 0; this.lapT = 0;
  }
  get x() { return this.pos.x; } get y() { return this.pos.y + .8; } get z() { return this.pos.z; }
  dress() { dressBoat(this.root, this.sail, this.g.save.look.sail || 0); }
  home() { const h = this.g.live.boatHome; this.pos.set(h.x, Math.max(this.g.sea.surface(h.x, h.z), this.g.ground.at(h.x, h.z) + .7), h.z); this.yaw = h.ry; this.vel.set(0, 0, 0); this.speed = 0; }
  // Bring it to the nearest water deep enough to float in
  call() { const g = this.g, p = g.player.pos; for (let r = 5; r < 46; r += 3) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + r, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (g.sea.depth(x, z) > 1.6 && g.ground.at(x, z) > -40 && !g.solids.inside(x, g.sea.surface(x, z), z)) { this.pos.set(x, g.sea.surface(x, z) + .2, z); this.yaw = Math.atan2(p.x - x, p.z - z) + Math.PI / 2; this.vel.set(0, 0, 0); g.fx.splash(x, this.pos.y, z, 2); g.audio.splash(.6); return true; } } return false; }
  hooked() { const g = this.g, p = g.player.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.vel.x += dx / d * 9; this.vel.z += dz / d * 9; g.player.av.play('tug', .34); g.audio.tug(); }
  drive(dt, mx, my, live, jump) {
    const g = this.g, p = g.player; if (jump && this.air <= 0 && this.afloat && !this.wasUp) { this.vy = 6.2; this.air = .3; g.audio.jump(); g.fx.splash(this.pos.x, this.pos.y, this.pos.z, 1.6); }
    this.input = live ? [mx, my] : [0, 0]; const S = Math.sin(this.yaw), C = Math.cos(this.yaw), q = _v.set(...HELM).applyEuler(this.root.rotation); p.pos.set(this.pos.x + q.x, this.pos.y + q.y, this.pos.z + q.z); p.vel.copy(this.vel); p.yaw = this.yaw; p.onGround = true; p.breath = 1;
    if (!this.afloat && live && (Math.abs(mx) + Math.abs(my) > .3)) g.tip('beached');
  }
  update(dt) {
    const g = this.g, P = this.pos, V = this.vel, on = g.player.mount === this, [mx, my] = on ? this.input || [0, 0] : [0, 0]; this.input = null; const S = Math.sin(this.yaw), C = Math.cos(this.yaw), sea = (x, z) => g.sea.surface(x, z);
    const wf = sea(P.x + S * 2, P.z + C * 2), wb = sea(P.x - S * 2, P.z - C * 2), wl = sea(P.x - C * .9, P.z + S * .9), wr = sea(P.x + C * 1.2, P.z - S * 1.2), w = (wf + wb + wl + wr) / 4, gy = g.ground.at(P.x, P.z), depth = w - gy; this.afloat = depth > .62; this.air -= dt;
    let pt = 0, rt = 0, fwd = V.x * S + V.z * C, lat = V.x * C - V.z * S;
    if (this.afloat) {
      const top = (g.gust || 1) * (15.5 + (g.race?.grp ? 1 : g.save.up.boat) * 2.2) /* friends race with the same sail */, thr = my > 0 ? my : my * .45; const slope = (wb - wf) / 4; fwd += (thr * top - fwd) * (1 - Math.exp(-(my > 0 ? .85 : my < 0 ? 1.6 : .6) * dt)); fwd += clamp(slope, -1.2, 1.2) * 24 * dt; lat *= Math.exp(-3.6 * dt); lat += (wl - wr) / 2.1 * 9 * dt; // running down a wave face is free speed
      const st = -mx * (.55 + .75 * smooth(0, 7, Math.abs(fwd))) * (fwd < -1 ? -1 : 1); this.turn = damp(this.turn, st, 4.2, dt); this.yaw += this.turn * dt; const inS = P.y < w + .35; if (inS) { this.vy += ((w + .16 - P.y) * 52 - this.vy * 6.5) * dt; } else this.vy -= 15 * dt; if (this.wasUp && inS && this.vy < -3) { g.fx.splash(P.x, w, P.z, 2.4); g.audio.splash(.6); g.rig.bump(.2); } this.wasUp = !inS;
      pt = -Math.atan2(wf - wb, 4) - clamp(fwd * .008, 0, .12); rt = Math.atan2(wr - wl, 2.1) + this.turn * .16 * clamp(fwd / 10);
      // wake and spray
      if (Math.abs(fwd) > 3 && inS) { this.wake += dt * Math.abs(fwd); while (this.wake > .55) { this.wake -= .55; for (const s of [-1, 1]) g.fx.add(P.x - S * 1.9 + C * s * .5, w + .05, P.z - C * 1.9 - S * s * .5, { shape: 'puff', flat: 1, size: .5, grow: .95, life: 1.5, color: '#fff', a: .34, v: [C * s * 1.1, 0, -S * s * 1.1] }); if (fwd > 9) g.fx.burst(P.x + S * 2.1, w + .1, P.z + C * 2.1, 2, { shape: 'dot', color: '#eafcff', size: .06, speed: 1.8, lift: 2.4, g: 10, life: .5, push: [S * fwd * .5, 0, C * fwd * .5] }); } }
    } else { fwd *= Math.exp(-3.5 * dt); lat *= Math.exp(-4 * dt); this.turn = damp(this.turn, 0, 6, dt); const n = g.ground.normal(P.x, P.z, _n); this.vy -= 20 * dt; if (P.y < gy + .5) { P.y = gy + .5; this.vy = Math.max(0, this.vy); } pt = Math.atan2(-(n.x * S + n.z * C), n.y) * -1; rt = .30 + Math.atan2(n.x * C - n.z * S, n.y) * -1; }
    V.x = S * fwd + C * lat; V.z = C * fwd - S * lat; this.speed = fwd; const ox = P.x, oz = P.z; P.x += V.x * dt; P.z += V.z * dt; P.y += this.vy * dt;
    // run aground gently
    const nx = P.x + S * 2.0, nz = P.z + C * 2.0; if (this.afloat && sea(P.x, P.z) - g.ground.at(nx, nz) < .5 && fwd > 0) { P.x = ox; P.z = oz; V.multiplyScalar(-.15); if (fwd > 5) { g.audio.thud(); g.rig.bump(.3); } } if (g.solids.push(P, .95, P.y - .3, P.y + .9)) { const h = (P.x - ox) * V.x + (P.z - oz) * V.z; if (h < 0) V.multiplyScalar(.5); }
    const r = Math.hypot(P.x, P.z); if (r > 388) { P.x *= 388 / r; P.z *= 388 / r; }
    const k = this.afloat ? 6 : 4; this.pitch = damp(this.pitch, pt, k, dt); this.roll = damp(this.roll, rt, k, dt); this.root.position.copy(P); this.root.rotation.set(this.pitch, this.yaw, this.roll); this.trim = damp(this.trim, clamp(this.turn * .5, -.6, .6) + Math.sin(g.time * .8) * .05 + (on && my > 0 ? 0 : .45), 3, dt); this.sail.rotation.y = this.trim; this.sail.scale.set(1 + clamp(fwd / 15) * .6, 1, 1);
    // jump in from above and you are aboard; walk or swim into the side and it stops you
    if (!on) { const p = g.player, dx = p.pos.x - P.x, dz = p.pos.z - P.z; if (Math.abs(dx) < 4 && Math.abs(dz) < 4) { if (Math.abs(dx * C - dz * S) < 1.1 && Math.abs(dx * S + dz * C) < 2.4 && !p.mount && !p.frozen && g.mode === 'play' && !p.onGround && p.vel.y < -1 && p.pos.y > P.y + .1 && p.pos.y < P.y + 1.3 && g.time - (g.rideT || -9) > 1.2) g.ride(this); else for (const k of [-1.3, 0, 1.3]) p.shove(P.x + S * k, P.z + C * k, .62, P.y - .7, P.y + .75); } }
    if (!on && g.tide.phase === 0 && r > 30) { const p = g.player.pos, d = Math.hypot(p.x - P.x, p.z - P.z); if (d > 130) this.home(); }
  }
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3();

// Where passengers sit in a boat: beside the mast on the dry side, then in the bow
export const BENCH = [[-.44, .06, -.12], [0, .10, 1.42]];
export const HELM = [0, -.10, -1.32];
// Build the hull and sail of a boat into two groups
export function dressBoat(root, sail, look) { root.clear(); sail.clear(); const a = new Kit(1), b = new Kit(2), c = new Kit(3), e = new Kit(4); boatModel(a, b, look); sailModel(c, e, look); for (const [k, m, p] of [[a, solidMat, root], [b, clothMat, root], [c, clothMat, sail], [e, solidMat, sail]]) { const q = new THREE.Mesh(k.build(), m); q.castShadow = q.receiveShadow = true; p.add(q); } root.add(sail); }

// The saddle, with its lantern and flag
export function saddle(b) {
  b.body.add(make(k => {
    k.lathe([[0, .20], [.26, .185], [.36, .13], [.40, .04]], 0, .13, -.02, '#7b4a36', { seg: 18 }); k.torus(.38, .035, 0, .20, -.02, '#eab54e', { rx: Math.PI / 2, seg: 24, sides: 6 }); k.box(.30, .07, .26, 0, .30, -.02, '#35598a', { b: .03 }); for (const s of [-1, 1]) { k.box(.17, .19, .06, s * .39, .07, -.18, '#8f6846', { b: .02, ry: s * .5 }); k.box(.17, .19, .06, s * .39, .07, .14, '#8f6846', { b: .02, ry: -s * .5 }); } k.cyl(.012, .015, .72, -.02, .26, -.33, '#7a5236', { seg: 5 }); k.ball(.04, .045, .04, -.02, 1.0, -.33, '#ffe39a', { seg: 8, glow: 2.4 });
  })); b.body.add(make(k => k.surf((u, v) => [-.02 + v * .34, .93 - u * .20 - v * .05 * u, -.33 + Math.sin(v * 5) * .03], 2, 5, '#2a9d95', { sway: (x) => Math.abs(x + .02) * .6 }), 2, clothMat));
}

// Skitter: a crab the size of a pony. She runs sideways, so you ride her sideways.
export class Mount {
  constructor(g) {
    this.g = g; this.kind = 'crab'; this.camD = 7.4; this.camH = 2.5; this.pose = 'ride'; this.b = new CrabBody(g, { size: 2.25, color: '#e8764f', belly: '#ffe0b5', stand: .60 }); saddle(this.b);
    this.pos = new THREE.Vector3(-22, 0, 112); this.pos.y = g.ground.at(-22, 112); this.vel = new THREE.Vector3(); this.yaw = 1; this.dir = 0; this.speed = 0; this.turn = 0; this.off = 0; this.vy = 0; this.mood = 0; this.t = 0; this.label = 'Make friends';
  }
  get tame() { return !!(this.g.save.flags.crab) && !this.wild; }
  get x() { return this.pos.x; } get y() { return this.pos.y + 1.6; } get z() { return this.pos.z; }
  hooked() { const g = this.g; if (this.tame) { this.come = 6; g.audio.chirp(); return; } this.wild = false; g.save.flags.crab = true; g.audio.chirp(); g.fx.burst(this.pos.x, this.pos.y + 3, this.pos.z, 12, { shape: 'star', color: ['#ff9fb5', '#ffe08a'], size: .28, speed: 2, life: 1, glow: 1 }); this.mood = 1; this.come = 6; this.b.bob.v = 7; g.story('crab'); g.persist(); }
  call() { const g = this.g, p = g.player.pos; for (let i = 0; i < 24; i++) { const a = Math.random() * TAU, r = 9 + i * .5, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = g.ground.at(x, z); if (g.sea.surface(x, z) - y < .7 && g.ground.slope(x, z) > .8 && Math.abs(y - p.y) < 5) { this.pos.set(x, y, z); this.off = 0; this.b.first = true; this.come = 8; g.audio.chirp(); g.fx.dust(x, y + .3, z, 12, '#e2d3ac', .6); return true; } } return false; }
  drive(dt, mx, my, live, jump, wx, wz) { this.w = live ? [wx, wz] : [0, 0]; if (jump && this.off <= .01) { this.vy = 12.2; this.b.bob.v = -5; this.g.audio.jump(); this.g.fx.dust(this.pos.x, this.pos.y + .2, this.pos.z, 9, '#e2d3ac', .5); } }
  update(dt) {
    if (this.act) return this.act(dt); const g = this.g, P = this.pos, V = this.vel, p = g.player, on = p.mount === this, surf = g.sea.surface(P.x, P.z), gy = g.floorAt(P.x, P.z, P.y + 1.4, true), depth = surf - gy; this.t += dt; let [wx, wz] = on ? this.w || [0, 0] : [0, 0]; this.w = null; const l = Math.hypot(wx, wz); this.come = Math.max(0, (this.come || 0) - dt);
    if (!on) { const dx = p.pos.x - P.x, dz = p.pos.z - P.z, d = Math.hypot(dx, dz); if (this.tame && this.come > 0 && d > 3.4) { wx = dx / d; wz = dz / d; } else if (depth > .8) { const I = P.z > 0 ? [P.x * .02, 1] : [P.x, P.z], q = Math.hypot(...I) || 1; wx = I[0] / q; wz = I[1] / q; } else if (!this.tame && d < 6 && Math.sin(this.t * .7) > 0) { wx = -dx / d * .4; wz = -dz / d * .4; } if (g.tide.phase === 0 && depth > 1.4) { P.set(-14, g.ground.at(-14, 139), 139); this.b.first = true; } }
    const slow = depth > .5 ? .5 : 1, top = 16.2 * (g.gust || 1) * slow * (g.powers?.has('speed') ? 1.4 : 1), s = Math.hypot(V.x, V.z), gr = on ? g.stage?.grip ?? 1 : 1; V.x = damp(V.x, wx * top, (l > .1 || !on ? 2.3 : 3.2) * gr, dt); V.z = damp(V.z, wz * top, (l > .1 || !on ? 2.3 : 3.2) * gr, dt); const ox = P.x, oz = P.z; P.x += V.x * dt; P.z += V.z * dt; g.solids.push(P, 1.0, P.y + this.off + .9, P.y + this.off + 2, true);
    const ny = g.floorAt(P.x, P.z, P.y + 1.4 + this.off, true); if (ny - P.y > .55 * s * dt * 3 + .35 && this.off < .1 && g.ground.slope(P.x, P.z) < .62) { P.x = ox; P.z = oz; V.multiplyScalar(.6); } this.vy -= 27 * dt; const wy = P.y + this.off; P.y = damp(P.y, ny, 16, dt); this.off = Math.max(0, wy + this.vy * dt - P.y); if (this.off <= 0) { if (this.vy < -7) { this.b.bob.v = this.vy * .7; g.fx.dust(P.x, P.y + .2, P.z, 10, '#e2d3ac', .5); g.audio.thud(); } this.vy = Math.max(this.vy, -2); }
    if (on && (depth > 1.5)) { g.dismount(); g.tip('crabwet'); }
    if (s > .8) { const to = Math.atan2(V.x, V.z), was = this.dir; this.dir = dampAngle(this.dir, to, 7, dt); this.turn = damp(this.turn, clamp(wrapAngle(this.dir - was) / dt * .25, -1, 1), 6, dt); } else this.turn = damp(this.turn, 0, 6, dt); this.speed = s; this.yaw = dampAngle(this.yaw, s > 1.5 ? this.dir - Math.PI / 2 : on ? this.dir - Math.PI / 2 : Math.atan2(p.pos.x - P.x, p.pos.z - P.z), 8, dt);
    this.b.update(dt, P.x, P.y + this.off, P.z, this.yaw, V.x, V.z, { sound: on, pitch: 0, roll: clamp(s * .012, 0, .16) + this.turn * .1, raise: this.mood > 0 ? .8 : 0 }); this.mood -= dt; if (!on) p.shove(P.x, P.z, 1.15, P.y - .5, P.y + 2.2);
    if (on) { const h = P.y + this.off + (this.b.hgt + this.b.bob.x) * this.b.s + .76; p.pos.set(P.x, h, P.z); p.vel.set(V.x, 0, V.z); p.yaw = this.dir; p.onGround = this.off < .1; if (this.off > .1) p.vel.y = this.vy; }
  }
}
