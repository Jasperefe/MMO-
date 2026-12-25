// The player: running, jumping, gliding, swimming, diving, being hit and being swept away.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { clamp, damp, lerp, dampAngle, wrapAngle, smooth, TAU, Spring } from './core.js';

const STEP = .62, R = .34, H = 1.5;
export class Player {
  constructor(g) {
    this.g = g; this.trail = []; this.pos = new THREE.Vector3(5, 1, 137); this.vel = new THREE.Vector3(); this.yaw = Math.PI; this.state = 'idle'; this.onGround = true; this.coyote = 0; this.buf = 0; this.airT = 0; this.runT = 0; this.hp = 5; this.maxHp = 5; this.calm = 9; this.breath = 1; this.inv = 0; this.lift = 0; this.stepOff = 0; this.turn = 0; this.mount = null; this.fish = null; this.frozen = false; this.t = 0; this.fallV = 0; this.stepD = 0; this.surf = 'sand'; this.combo = 0; this.comboT = 0; this.atk = 0; this.safe = { x: 5, y: 1, z: 137 }; this.busy = 0; this.glideT = 0;
    this.av = new Avatar(g.scene, g.save.look, { hook: 1, clock: () => (g.net?.on ? g.net.A : g.time), floor: (x, z, m) => g.floorAt(x, z, m), riding: () => !!this.mount }); this.light = new THREE.PointLight('#ffe39a', 0, 12, 1.35); g.scene.add(this.light); this.nrm = new THREE.Vector3();
  }
  get away() { return this.g.mode !== 'play' && this.g.mode !== 'cine'; }
  get airborne() { return this.state === 'air' || this.state === 'glide'; }
  // places where walking went well, for whoever gets stuck later
  mark() { const P = this.pos, T = this.trail, l = T[T.length - 1]; if (l && Math.hypot(P.x - l.x, P.z - l.z) < 5) return; T.push({ x: P.x, y: P.y, z: P.z, yaw: this.yaw }); if (T.length > 12) T.shift(); }
  place(x, z, yaw, y) { this.trail = []; this.pos.set(x, y ?? this.g.floorAt(x, z, 99), z); this.vel.set(0, 0, 0); if (yaw != null) this.yaw = yaw; this.state = 'idle'; this.onGround = true; this.mount = null; this.fish = null; this.stepOff = 0; this.g.rig.ready = false; }
  floor(pad = 0) { const g = this.g, t = g.ground.at(this.pos.x, this.pos.z), s = g.solids.floor(this.pos.x, this.pos.z, this.pos.y + STEP, pad); this.on = s > t ? g.solids.hit : null; return Math.max(t, s); }
  hurt(n, x, z, k = 7) {
    if (this.inv > 0 || this.state === 'swept' || this.g.mode !== 'play') return false; const g = this.g; if (g.stage ? g.stage.shield?.(x, z) : g.powers.block()) return false; if (this.mount?.hurt) return this.mount.hurt(n, x, z); this.inv = g.time - (this.hurtAt ?? -9) < 3.4 ? 2.2 : 1.15; this.hurtAt = g.time; /* two knocks in a row: time to get out of there */ this.calm = 0; this.hp = Math.max(0, this.hp - n); const a = Math.atan2(this.pos.x - x, this.pos.z - z); if (this.mount) g.dismount(); if (this.fish) g.fishing.stop(); this.vel.set(Math.sin(a) * k, 5, Math.cos(a) * k); this.onGround = false; this.state = 'air'; this.av.play('hurt', .45); this.av.sq.v = 5; g.rig.bump(.7); g.post.hurt = .8; g.audio.hurt(); g.fx.burst(this.pos.x, this.pos.y + .8, this.pos.z, 9, { shape: 'star', color: '#ff9a8a', size: .2, speed: 4, life: .4, glow: 1 }); g.ui.hearts();
    g.levels.hit(n); if (this.hp <= 0) g.faint(); return true;
  }
  update(dt) {
    const g = this.g, I = g.input, P = this.pos, V = this.vel; this.t += dt; this.inv = Math.max(0, this.inv - dt); this.busy = Math.max(0, this.busy - dt); this.calm += dt; if (this.calm > 6 && this.hp < this.maxHp) { this.calm = g.stage ? -1 : 3; this.hp++; g.ui.hearts(); }
    const live = g.mode === 'play' && !this.frozen, [mx, my] = live ? I.move() : [0, 0], cy = g.rig.yaw, fx = Math.sin(cy), fz = Math.cos(cy), wx = fx * my - fz * mx, wz = fz * my + fx * mx, wl = Math.min(1, Math.hypot(wx, wz));
    if (live && I.took('jump')) this.buf = .14; this.buf -= dt; const jump = this.buf > 0;
    if (this.mount) { this.mount.drive(dt, mx, my, live, jump, wx, wz); if (jump) this.buf = 0; this.after(dt); return; }
    const w = g.sea.surface(P.x, P.z); let st = this.state;
    if (g.tide.phase === 3 && st !== 'swept' && st !== 'zip' && g.tide.rise(P.x, P.z) > 2.4 && w > P.y + .55 && P.y < -1.2 && !(g.time - this.sweptAt < 9)) { this.sweep(); st = this.state; }
    if (st === 'swept') this.doSwept(dt, w); else if (st === 'zip') this.doZip(dt, jump); else if (st === 'dive') this.doDive(dt, mx, my, live, w); else if (st === 'swim') this.doSwim(dt, wx, wz, wl, jump, live, w); else if (g.stage?.move?.(this, dt, wx, wz, wl, live)) { /* the stage moved you */ } else this.doLand(dt, wx, wz, wl, jump, live, w, my);
    // walls
    if (this.state !== 'zip') { const bx = P.x, bz = P.z, h = g.solids.push(P, R, P.y + (this.onGround ? STEP * .95 : .25), P.y + H); if (h) { const nx = P.x - bx, nz = P.z - bz, l = Math.hypot(nx, nz); if (l > 1e-4) { const d = (V.x * nx + V.z * nz) / l; if (d < 0) { V.x -= nx / l * d; V.z -= nz / l * d; } } } if (V.y > 0) { const rf = g.solids.roof(P.x, P.z, P.y + H * .6); if (P.y + H > rf) { P.y = rf - H; V.y = Math.min(V.y, 0); } } }
    if (g.stage) g.stage.bound?.(P, V); else { const r = Math.hypot(P.x, P.z); if (r > 392) { P.x *= 392 / r; P.z *= 392 / r; } }
    if (live) this.actions(dt);
    this.after(dt);
  }
  // Something that moves (a villager, a crab, a boat) will not let you stand inside it
  shove(x, z, r, y0, y1) { const P = this.pos; if (this.mount || this.frozen || this.state === 'zip' || P.y > y1 || P.y + H < y0) return; const dx = P.x - x, dz = P.z - z, d = Math.hypot(dx, dz), R2 = r + R; if (d >= R2) return; const k = (R2 - d) / (d || 1); P.x += (dx || .01) * k; P.z += dz * k; const V = this.vel, n = (V.x * dx + V.z * dz) / (d * d || 1); if (n < 0) { V.x -= dx * n; V.z -= dz * n; } }
  doLand(dt, wx, wz, wl, jump, live, w, my) {
    const g = this.g, P = this.pos, V = this.vel, up = g.save.up, wade = clamp((w - P.y) / .95); let f = this.floor(this.onGround ? .12 : .04);
    if (w - P.y > .98 && w - f > .9) { this.toSwim(); return; }
    // speed builds up the longer you run in a straight line
    const sp = Math.hypot(V.x, V.z), head = sp > .5 ? Math.abs(wrapAngle(Math.atan2(wx, wz) - Math.atan2(V.x, V.z))) : 0; if (wl > .85 && head < .7 && this.onGround && this.atk <= 0) this.runT += dt; else if (this.onGround) this.runT = Math.max(0, this.runT - dt * 4);
    const top = (lerp(7.0, 10.4, smooth(.7, 2.2, this.runT)) + up.boots * .7) * lerp(1, .55, wade) * (this.atk > 0 ? .35 : 1);
    const gliding = this.state === 'glide';
    if (this.onGround) {
      const ice = g.stage?.slip?.(P) || 0, fast = g.powers?.has('speed') ? 1.45 : 1, k = lerp(wl > .05 ? 11 : 13, wl > .05 ? 1.75 : .38, ice), tp = top * (1 + .22 * ice) * fast; V.x = damp(V.x, wx * tp, k, dt); V.z = damp(V.z, wz * tp, k, dt); if (ice > .3 && !this.on) { g.ground.normal(P.x, P.z, this.nrm); V.x += this.nrm.x * 26 * ice * dt; V.z += this.nrm.z * 26 * ice * dt; } this.coyote = .11; this.airT = 0; this.ice = ice; this.wl = wl;
      if (!this.on) { g.ground.normal(P.x, P.z, this.nrm); if (this.nrm.y < .66) { const s = (0.70 - this.nrm.y) * 60; V.x += this.nrm.x * s * dt * 6; V.z += this.nrm.z * s * dt * 6; const u = V.x * this.nrm.x + V.z * this.nrm.z; if (u < 0) { const l = this.nrm.x ** 2 + this.nrm.z ** 2; V.x -= this.nrm.x * u / l; V.z -= this.nrm.z * u / l; } } }
    } else if (gliding) {
      this.glideT += dt; const dive = clamp(my), flare = clamp(-my), to = wl > .1 && flare < .5 ? Math.atan2(wx, wz) : this.yaw, was = this.yaw; this.yaw = dampAngle(this.yaw, to, 2.3, dt); this.turn = damp(this.turn, clamp(wrapAngle(this.yaw - was) / dt * .55, -1.4, 1.4), 6, dt);
      const u = g.updraft(P), s = lerp(lerp(9.6, 13.4, dive * .8), 5.8, flare) * (u ? .42 : 1); V.x = damp(V.x, Math.sin(this.yaw) * s, 1.9, dt); V.z = damp(V.z, Math.cos(this.yaw) * s, 1.9, dt); let vy = lerp(lerp(-1.9, -3.4, dive * .8), -1.25, flare); if (u) vy = u; V.y = damp(V.y, vy, u ? 2.6 : 3.4, dt);
      if (Math.random() < dt * 14) g.fx.add(P.x + (Math.random() - .5) * 2, P.y + .6 + Math.random(), P.z + (Math.random() - .5) * 2, { shape: 'streak', color: '#fff', size: .5, life: .3, a: .22, glow: .5, v: [-V.x * .4, -V.y * .3, -V.z * .4], rot: Math.PI / 2 });
    } else {
      const k = wl > .05 ? 3.4 : .7; V.x = damp(V.x, wl > .05 ? wx * Math.max(top, sp * .92) : V.x, k, dt); V.z = damp(V.z, wl > .05 ? wz * Math.max(top, sp * .92) : V.z, k, dt); V.y -= (V.y > 0 ? (g.input.held('jump') || this.flung > 0 ? 22 : 40) : 27) * (g.stage?.grav ?? 1) * dt; V.y = Math.max(V.y, -30); this.airT += dt; this.coyote -= dt;
    }
    this.flung = Math.max(0, (this.flung || 0) - dt);
    if (jump) {
      if (this.onGround || this.coyote > 0) { V.y = 9.7; this.onGround = false; this.coyote = 0; this.buf = 0; this.state = 'air'; this.av.sq.x = .80; g.audio.jump(); g.fx.dust(P.x, P.y + .1, P.z, 4, this.dustC()); }
      else if (gliding) { this.state = 'air'; this.buf = 0; g.audio.cape(0); } else if (this.airT > .12) { this.state = 'glide'; this.glideT = 0; this.buf = 0; if (V.y < -4) V.y *= .5; g.audio.cape(1); this.av.sq.x = 1.14; this.yaw = Math.hypot(V.x, V.z) > 2 ? Math.atan2(V.x, V.z) : this.yaw; g.stat('glides'); }
    }
    const x0 = P.x, z0 = P.z; P.x += V.x * dt; P.z += V.z * dt; this.cliff(x0, z0); f = this.floor(this.onGround ? .12 : .04);
    if (!this.onGround || V.y > 0) { P.y += V.y * dt; if (V.y > 0 && P.y < f) P.y = f; }
    const snap = this.onGround && V.y <= 0 ? .55 : .02;
    if (V.y <= 0 && P.y <= f + snap) { const d = f - P.y; if (!this.onGround) this.land(-V.y); else { this.stepOff -= d; this.stepOff = clamp(this.stepOff, -.7, .7); } if (this.onGround !== null) { P.y = f; if (this.bounced) this.bounced = false; else { V.y = 0; this.onGround = true; } } }
    else { if (this.onGround) { this.coyote = .11; V.y = Math.min(V.y, 0); } this.onGround = false; }
    if (this.onGround) this.state = Math.hypot(V.x, V.z) > .6 ? 'run' : 'idle'; else if (this.state !== 'glide') this.state = 'air';
    if (!gliding) { const s2 = Math.hypot(V.x, V.z), was = this.yaw; if (wl > .1 && this.atk <= 0) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), this.onGround ? 13 : 6, dt); this.turn = damp(this.turn, clamp(wrapAngle(this.yaw - was) / dt * .12 * clamp(s2 / 7), -1, 1), 9, dt); }
    this.stepOff = damp(this.stepOff, 0, 14, dt);
    // feet: sound, dust, splashes
    if (this.onGround) { this.stepD += Math.hypot(V.x, V.z) * dt; if (this.ice > .4) { if (this.stepD > 3.1) { this.stepD = 0; g.audio.skate(wl); } if (wl > .1 && Math.random() < dt * 16) g.fx.add(P.x, P.y + .06, P.z, { shape: 'dot', size: .07, life: .4, color: '#eafcff', a: .9, g: 7, v: [-V.x * .1 + (Math.random() - .5) * 2, 1.4, -V.z * .1 + (Math.random() - .5) * 2] }); } else if (this.stepD > (Math.hypot(V.x, V.z) > 8.6 ? 2.15 : 1.6)) { this.stepD = 0; this.surf = this.ground(w); g.audio.step(this.surf); if (wade > .04) g.fx.splash(P.x, w, P.z, .35); else if (this.runT > .8) g.fx.dust(P.x, P.y + .06, P.z, 2, this.dustC(), .22); } }
    if (this.onGround && !this.on?.mover && Math.hypot(V.x, V.z) > 3) this.mark(); if (this.onGround && this.on == null && P.y > .3) { this.safe.x = P.x; this.safe.y = P.y; this.safe.z = P.z; }
  }
  // Steep ground is a wall: you slide along it, you do not end up inside it or on top of it
  cliff(x0, z0) {
    const G = this.g.ground, P = this.pos, V = this.vel, n = this.nrm; if (G.at(P.x, P.z) - P.y < (this.onGround ? .42 : .3)) return; G.normal(P.x, P.z, n); const l = Math.hypot(n.x, n.z); if (n.y > .72 || l < .1) return; const nx = n.x / l, nz = n.z / l; let o = .08;
    while (o < 1.5 && G.at(P.x + nx * o, P.z + nz * o) > P.y + .25) o += .1; if (o < 1.5) { P.x += nx * o; P.z += nz * o; } else { P.x = x0; P.z = z0; } const u = V.x * nx + V.z * nz; if (u < 0) { V.x -= nx * u; V.z -= nz * u; }
  }
  land(v) {
    const g = this.g, P = this.pos; this.bounced = false; this.av.sq.x = clamp(1 - v * .022, .62, .95); if (v > 7) { g.fx.dust(P.x, P.y + .1, P.z, Math.min(14, v | 0), this.dustC(), .34); if (v > 16) g.rig.bump(.35); }
    const pad = (g.stage ? g.stage.pads || [] : g.live.bounce).find(b => Math.hypot(P.x - b.x, P.z - b.z) < b.r && Math.abs(this.floor() - b.y) < 1.2 || (Math.hypot(P.x - b.x, P.z - b.z) < b.r && Math.abs(P.y - b.y) < .7));
    if (pad) { this.vel.y = 17.5 + g.save.up.boots * .4; this.flung = .8; this.airT = .2; this.state = 'air'; this.onGround = false; this.bounced = true; pad.s = 1; g.audio.drum(pad.n); g.fx.ringPulse(P.x, pad.y + .1, P.z, '#ffe9c4', 1.2); g.stat('bounces'); return; }
    const d = !g.stage && this.on && this.on.tag?.startsWith?.('pad') ? g.live.drums[+this.on.tag.slice(3)] : null; if (d) g.activities.drum(d, v); else g.audio.land(this.ground(g.sea.surface(P.x, P.z)), v);
    this.runT *= .7;
  }
  ground(w) { const P = this.pos; if (this.g.stage?.feel) return this.g.stage.feel(P, this.on); if (w - P.y > .05) return 'water'; if (this.on) return /dock|wreck|house/.test(this.on.tag || '') ? 'wood' : this.on.tag === 'pad' ? 'wood' : 'stone'; if (P.y < .4) return P.y < -1 ? 'wet' : 'sand'; return this.g.ground.maskAt(P.x, P.z, 0) > .4 ? 'grass' : 'sand'; }
  dustC() { const s = this.surf; return s === 'grass' ? '#b9cf86' : s === 'wood' ? '#d8bd92' : s === 'wet' ? '#a9b3a8' : s === 'stone' ? '#cfc8ba' : s === 'snow' ? '#ffffff' : '#ecd9ab'; }
  toSwim() { const g = this.g, P = this.pos; if (this.state !== 'dive') { g.fx.splash(P.x, g.sea.surface(P.x, P.z), P.z, clamp(-this.vel.y * .12, .6, 1.8)); g.audio.splash(clamp(-this.vel.y / 14, .25, 1)); } this.state = 'swim'; this.onGround = false; this.vel.y = clamp(this.vel.y * .35, -5, 1); this.runT = 0; }
  doSwim(dt, wx, wz, wl, jump, live, w) {
    const g = this.g, P = this.pos, V = this.vel, sp = 5.0 + g.save.up.fins * .9; V.x = damp(V.x, wx * sp, 3.4, dt); V.z = damp(V.z, wz * sp, 3.4, dt); this.slide(dt, 4);
    const to = w - .95; V.y += (to - P.y) * 34 * dt; V.y *= Math.exp(-6.5 * dt); this.breath = Math.min(1, this.breath + dt * .8);
    P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt; const f = this.floor(.05);
    if (f > w - .92) { if (P.y <= f + .3) { P.y = Math.max(P.y, f); this.onGround = true; this.state = 'run'; V.y = 0; return; } } if (P.y < f) P.y = f;
    if (w - P.y < .25) { this.state = 'air'; this.airT = 0; return; }
    if (jump) { V.y = 8.4; P.y += .1; this.state = 'air'; this.airT = 0; this.onGround = false; this.coyote = 0; this.buf = 0; g.fx.splash(P.x, w, P.z, .8); g.audio.splash(.3); return; }
    // haul yourself out when the bank ahead is low enough to reach
    if (live && wl > .4) { const ax = wx / wl, az = wz / wl; for (const d of [.9, 1.4, 1.9, 2.4]) { const X = P.x + ax * d, Z = P.z + az * d, h = g.floorAt(X, Z, w + 1.6); if (h > w + 1.5) break; if (h > w - .55 && (g.ground.at(X, Z) < h - .05 || g.ground.slope(X, Z) > .7)) { V.y = lerp(6.8, 9.6, clamp((h - w + .5) / 1.6)); const q = clamp(d / .5, 2.6, 5); V.x = ax * q; V.z = az * q; P.y += .1; this.state = 'air'; this.airT = 0; this.flung = .45; this.onGround = false; this.coyote = 0; g.fx.splash(P.x, w, P.z, .8); g.audio.splash(.3); return; } } }
    if (live && g.input.held('dive') && w - f > 1.6) { this.state = 'dive'; V.y = -4; g.fx.splash(P.x, w, P.z, .8); g.audio.splash(.35); }
    this.arm = (this.arm || 0) + Math.hypot(V.x, V.z) * dt; if (this.arm > 3.3) { this.arm = 0; g.audio.stroke(); }
    if (wl > .1) this.yaw = dampAngle(this.yaw, Math.atan2(wx, wz), 6, dt); if (Math.hypot(V.x, V.z) > 1.5 && Math.random() < dt * 9) g.fx.add(P.x, w + .04, P.z, { shape: 'ring', flat: 1, size: .2, grow: 1.4, life: .9, color: '#fff', a: .4 });
  }
  slide(dt, k) { const g = this.g, P = this.pos, e = 1.1, s = (x, z) => g.sea.surface(x, z); this.vel.x -= (s(P.x + e, P.z) - s(P.x - e, P.z)) / (2 * e) * 9.8 * k * dt * .25; this.vel.z -= (s(P.x, P.z + e) - s(P.x, P.z - e)) / (2 * e) * 9.8 * k * dt * .25; }
  doDive(dt, mx, my, live, w) {
    const g = this.g, P = this.pos, V = this.vel, I = g.input, f3 = g.rig.forward(_f), rx = -Math.cos(g.rig.yaw), rz = Math.sin(g.rig.yaw), sp = 5.8 + g.save.up.fins * 1.1; let ax = f3.x * my + rx * mx, ay = f3.y * my, az = f3.z * my + rz * mx; if (live && I.held('jump')) ay += .9; if (live && I.held('dive')) ay -= .8;
    this.breath -= dt / (26 + g.save.up.lungs * 14); const out = this.breath <= 0; if (out) { ay = 1.2; ax *= .4; az *= .4; } const l = Math.hypot(ax, ay, az); if (l > 1) { ax /= l; ay /= l; az /= l; }
    V.x = damp(V.x, ax * sp, 2.8, dt); V.y = damp(V.y, ay * sp + .12, 2.8, dt); V.z = damp(V.z, az * sp, 2.8, dt); P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt; const f = this.floor(.05); if (P.y < f + .12) { P.y = f + .12; V.y = Math.max(V.y, 0); }
    this.arm = (this.arm || 0) + V.length() * dt; if (this.arm > 4.4) { this.arm = 0; g.audio.stroke(.5); }
    const h = Math.hypot(V.x, V.z); if (h > .4) { const was = this.yaw; this.yaw = dampAngle(this.yaw, Math.atan2(V.x, V.z), 6, dt); this.turn = damp(this.turn, clamp(wrapAngle(this.yaw - was) / dt * .3, -1, 1), 5, dt); } this.pitch = damp(this.pitch || 0, Math.atan2(V.y, Math.max(h, .5)), 5, dt);
    if (Math.random() < dt * 5) g.fx.add(P.x + Math.sin(this.yaw) * .4, P.y + 1.0, P.z + Math.cos(this.yaw) * .4, { shape: 'ring', size: .05 + Math.random() * .06, life: 1.6, color: '#dffcff', a: .8, glow: .6, v: [(Math.random() - .5) * .4, 1.6, (Math.random() - .5) * .4] });
    if (P.y > w - 1.0 && !(live && I.held('dive')) && V.y > -.5) { this.state = 'swim'; g.fx.splash(P.x, w, P.z, .7); g.audio.gasp(this.breath < .35); } if (w - f < 1.0) { this.state = 'air'; this.airT = 0; }
  }
  sweep() {
    const g = this.g, P = this.pos; if (this.mount) g.dismount(true); if (this.fish) g.fishing.stop(); this.state = 'swept'; this.sweptT = 0; this.sweptAt = g.time; this.onGround = false; const r = Math.hypot(P.x, P.z) || 1; this.vel.set(-P.x / r * 13, 7, -P.z / r * 13); g.rig.bump(1.3); g.audio.crash(); g.fx.splash(P.x, P.y + 1, P.z, 3.4); g.input.vibrate?.(200);
    const lose = Math.floor(g.save.bag * (g.save.up.bag >= 3 ? .2 : .4)); if (lose > 0) { g.save.bag -= lose; g.ui.bag(-lose); g.ui.toast(`The sea took ${lose} moonglass from your bag`, 'bad'); } g.stat('swept');
  }
  doSwept(dt, w) { const g = this.g, P = this.pos, V = this.vel; this.sweptT += dt; const r = Math.hypot(P.x, P.z) || 1; V.x = damp(V.x, -P.x / r * 8, 1, dt); V.z = damp(V.z, -P.z / r * 8, 1, dt); V.y += ((w - 1.1 - P.y) * 22 - V.y * 4) * dt; P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt; const f = this.floor(); if (P.y < f) P.y = f; this.yaw += dt * 4; if (Math.random() < dt * 30) g.fx.splash(P.x + (Math.random() - .5) * 2, w, P.z + (Math.random() - .5) * 2, .8); if (this.sweptT > 2.0) this.state = 'swim'; }
  zip(to, done, land) { this.zipLand = land; this.state = 'zip'; this.zipTo = to; this.zipT = 0; this.zipDone = done; this.onGround = false; this.buf = 0; this.zipV = 9; if (this.mount) this.g.dismount(true); this.g.audio.zip(); }
  doZip(dt, jump) {
    const g = this.g, P = this.pos, V = this.vel, T = this.zipTo, T0 = T; this.zipT += dt; this.zipV = Math.min(31 + g.save.up.rope * 3, this.zipV + dt * 95); const dx = T.x - P.x, dy = T.y - 1.1 - P.y, dz = T.z - P.z, d = Math.hypot(dx, dy, dz), s = this.zipV * dt;
    if (Math.hypot(dx, dz) > .6) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 16, dt);
    if (d < s + .9 || this.zipT > 2.6 || (jump && this.zipT > .1)) { const h = Math.hypot(dx, dz) || 1, near = d < s + 2; V.set(near ? Math.sin(this.yaw) * 8.6 : dx / d * 15, near ? 11.6 : dy / d * 15 + 5, near ? Math.cos(this.yaw) * 8.6 : dz / d * 15); if (near && this.zipLand) { const L = this.zipLand, T = .62; P.set(lerp(P.x, T0.x, .7), Math.max(T0.y - .9, L[1] + .5), lerp(P.z, T0.z, .7)); V.set((L[0] - P.x) / T, (L[1] - P.y + 11 * T * T) / T, (L[2] - P.z) / T); } this.state = 'air'; this.airT = .2; this.flung = .7; this.runT = 2; this.buf = 0; this.av.sq.x = 1.2; g.rig.kick = 9; g.hook.end(); this.zipDone?.(); g.audio.fling(); g.fx.ringPulse(P.x, P.y + .8, P.z, '#d8f9ff', 1); return; }
    P.x += dx / d * s; P.y += dy / d * s; P.z += dz / d * s; V.set(dx / d * this.zipV, dy / d * this.zipV, dz / d * this.zipV); const f = g.ground.at(P.x, P.z); if (P.y < f) P.y = f;
  }
  actions(dt) {
    const g = this.g, I = g.input; this.atk = Math.max(0, this.atk - dt); this.comboT -= dt; if (this.fish || this.state === 'swept') return;
    if (I.took('hit') && this.state !== 'zip' && this.state !== 'dive' && this.state !== 'swim') this.swing();
    if (this.pend != null) { this.pend -= dt; if (this.pend <= 0) { this.pend = null; g.strike(this.combo); } }
  }
  swing() {
    if (this.atk > .10) return; const g = this.g; if (g.stage?.swing?.()) return; this.combo = this.comboT > 0 ? (this.combo + 1) % 3 : 0; const L = this.combo === 2 ? .52 : .34; this.atk = L; this.comboT = L + .38; this.pend = this.combo === 2 ? .2 : .11; g.audio.swing(this.combo); if (g.pearl.near()) { this.av.play('kick', .40); this.yaw = g.rig.yaw; this.pend = .14; if (Math.hypot(this.vel.x, this.vel.z) > 8.4) this.combo = 2; return; } this.av.play('hit' + this.combo, L);
    const t = g.nearFoe(3.6), a = t ? Math.atan2(t.x - this.pos.x, t.z - this.pos.z) : this.yaw; this.yaw = a; const k = this.combo === 2 ? 8.5 : 6; if (!t || Math.hypot(t.x - this.pos.x, t.z - this.pos.z) > 1.5) { this.vel.x = Math.sin(a) * k; this.vel.z = Math.cos(a) * k; } if (this.state === 'glide') this.state = 'air';
  }
  after(dt) {
    const g = this.g, P = this.pos, V = this.vel, sp = Math.hypot(V.x, V.z), m = this.mount; this.lift = 0;
    let st = m ? m.pose : this.state, x = P.x, y = P.y + this.stepOff, z = P.z, yaw = this.yaw; if (this.fish) st = 'fish'; else if (!m && this.ice > .4 && this.onGround && (st === 'run' || sp > .5) && this.atk <= 0) st = 'skate'; else if (this.sit && this.state === 'idle') st = 'sit'; if (this.state !== 'idle' || m) this.sit = false; if (sp > 1 || this.state !== 'idle') this.av.feel(null);
    const w = g.sea.surface(P.x, P.z); this.av.under = !m && w > P.y + 1.15 && this.state !== 'swim'; if (this.state === 'swim') this.av.wet = 1; this.av.mood = g.held || g.party ? 'joy' : null;
    this.view = { x, y, z, yaw, state: st, speed: m ? m.speed : this.state === 'dive' ? V.length() : sp, vy: V.y, turn: m ? m.turn : this.turn, pitch: this.pitch, tug: this.fish?.tug || 0, reel: this.fish?.reel || 0, rope: this.fish ? null : g.hook.rope }; if (st === 'skate') this.view.push = this.wl || 0; if (m?.extra) Object.assign(this.view, m.extra); this.av.update(dt, x, y, z, yaw, this.view);
    this.av.show(!(this.inv > 0 && Math.floor(this.t * 16) % 2) && (g.rig.cur > 1.6 || !!g.rig.cine));
    // the light in front of your face beats faster near buried treasure
    const o = this.av.orbAt, h = g.heat || 0; this.beat = (this.beat || 0) + dt * lerp(1.2, 13, h * h); const b = h > .03 ? .5 + .5 * Math.sin(this.beat * 2) : .5; this.av.orb.scale.setScalar(1 + h * b * .85); this.light.position.set(o.x + Math.sin(yaw) * .75, o.y + .75, o.z + Math.cos(yaw) * .75); this.light.color.copy(this.av.lureCol); this.light.intensity = (g.held ? .22 : 1) * (g.tide.dusk * 5 + (this.state === 'dive' ? 4.5 : 0)) * (.8 + b * .5 * (1 + h)); if (h > .55 && b > .97 && !this.pinged) { this.pinged = true; g.audio.ping(h); } if (b < .5) this.pinged = false;
  }
}
const _f = new THREE.Vector3();
