// Pearlball. The pitch only exists while the sea is out, and the returning wave blows the final whistle.
// Run into the pearl, kick it, or hook it out from under somebody. Two a side with the villagers, or as many friends as turn up.
import * as THREE from 'three';
import { model } from './kit.js';
import { solidMat, PITCH } from './flora.js';
import { PAL } from './props.js';
import { Avatar } from './avatar.js';
import { num, idx } from './others.js';
import { TAU, clamp, damp, lerp, dampAngle, wrapAngle, smooth } from './core.js';

const R = .60, GW = 3.25, GH = 3.3, WIN = 5, END = 16, P = PITCH, WAY = [-1, 1]; // Coral shoots towards the whale bones, Teal towards the village
export const TEAM = [{ name: 'Coral', col: '#ef6a52' }, { name: 'Teal', col: '#2fb5a8' }];
const CREW = [['Pip', { skin: 3, hood: 2, cape: 0, trim: 1, lure: 2 }], ['Juno', { skin: 4, hood: 4, cape: 6, trim: 2, lure: 1 }], ['Tor', { skin: 1, hair: 3, hood: 3, cape: 6, trim: 0, lure: 1 }]];
const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color(), r2 = v => Math.round(v * 100) / 100;

export class Pearl {
  constructor(g) {
    this.g = g; this.on = false; this.team = 0; this.score = [0, 0]; this.st = 0; this.tt = 0; this.seq = 0; this.mine = true; this.owner = ''; this.k = -1; this.crew = []; this.queue = []; this.last = null; this.goals = 0; this.cool = 0; this.heard = 0; this.t = 0; this.B = { x: P.x, y: 0, z: P.z, vx: 0, vy: 0, vz: 0 }; this.y0 = g.ground.at(P.x, P.z);
    const mesh = (geo, c = 1) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = !!c; m.receiveShadow = true; g.scene.add(m); return m; }, G = (x, z) => g.ground.at(x, z);
    mesh(model(k => {
      for (const s of [-1, 1]) { // an arch of whale rib, wrapped in the colours of whoever guards it
        const z = P.z + s * P.L, y = G(P.x, z), col = s < 0 ? PAL.teal : PAL.coral, arch = [[-GW - .22, -.8], [-GW - .38, 1.2], [-2.55, 2.85], [0, GH + .42], [2.55, 2.85], [GW + .38, 1.2], [GW + .22, -.8]]; k.tube(arch.map(([a, b]) => [P.x + a, y + b, z]), t => .15 + .07 * Math.abs(t - .5), (X, Y) => (Math.floor((Y - y) * 1.6 + Math.abs(X - P.x) * .55) % 2 ? col : PAL.cream), { seg: 46, sides: 9 }); k.ball(.24, .24, .24, P.x, y + GH + .78, z, s < 0 ? '#8ff5e2' : '#ffb08a', { seg: 12, glow: 2.2 });
        const top = x => GH + .2 - Math.pow(Math.abs(x) / GW, 2.4) * 2.1; for (let i = -5; i <= 5; i++) { const x = i * GW / 5.2, h = top(x); k.tube([[P.x + x, y + h, z], [P.x + x * .97, y + h * .52, z + s * 1.0], [P.x + x * .94, G(P.x + x, z + s * 1.75) + .05, z + s * 1.75]], .018, PAL.cream, { seg: 5, sides: 4 }); } for (let j = 1; j <= 5; j++) { const u = j / 6, pts = []; for (let i = -6; i <= 6; i++) { const x = i * GW / 6.2, h = top(x); pts.push([P.x + x * (1 - u * .05), y + lerp(h, .05, u) * (u < .5 ? 1 : 1), z + s * (u < .5 ? u * 2 : 1 + (u - .5) * 1.5)]); } k.tube(pts, .016, PAL.cream, { seg: 12, sides: 4 }); }
      }
      const dot = (x, z, r, c, glow = .4) => k.ball(r, r * .7, r, x, G(x, z) + r * .25, z, c, { seg: 9, glow }), half = z => (z < P.z ? PAL.teal : PAL.coral); for (let i = 0; i <= 14; i++) { const z = P.z - P.L + i * P.L / 7; for (const s of [-1, 1]) dot(P.x + s * P.W, z, i % 7 ? .17 : .28, half(z + .01)); } for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) if (Math.abs(i) > 1) dot(P.x + i * P.W / 4, P.z + s * P.L, .17, half(P.z + s)); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; dot(P.x + Math.cos(a) * 3.6, P.z + Math.sin(a) * 3.6, .11, PAL.cream, .25); } for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) dot(P.x + i * P.W / 7, P.z, .10, PAL.cream, .25);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = P.x + a * (P.W + .5), z = P.z + b * (P.L + .5), y = G(x, z); k.cyl(.05, .07, 2.3, x, y - .3, z, PAL.dark, { seg: 7 }); k.ball(.17, .2, .17, x, y + 2.12, z, '#ffe39a', { seg: 9, glow: 2.2 }); k.cone(.2, .16, x, y + 2.28, z, half(z), { seg: 8 }); }
    })); this.post = []; for (const s of [-1, 1]) for (const a of [-1, 1]) { const x = P.x + a * (GW + .3), z = P.z + s * P.L; this.post.push([x, z]); g.solids.cyl(_m.clone().makeTranslation(x, G(x, z) + 1.4, z), .2, 3.2, 'post'); }
    this.ball = mesh(model(k => { k.ball(R, R, R, 0, 0, 0, (x, y, z) => { const s = Math.sin((Math.atan2(z, x) + y * 1.7 / R) * 2) * Math.sqrt(Math.max(0, 1 - y * y / R / R)); return new THREE.Color('#fff1e6').lerp(new THREE.Color(s > 0 ? '#ec8fae' : '#8cc6e4'), smooth(.12, .8, Math.abs(s))); }, { seg: 64, glow: .16, j: 0 }); })); this.ball.visible = false;
    const ring = new THREE.RingGeometry(.40, .50, 30); ring.rotateX(-Math.PI / 2); this.rings = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 24); this.rings.frustumCulled = false; this.rings.count = 0; this.rings.setColorAt(0, _c.set('#fff')); g.scene.add(this.rings);
    const self = this, b = this.B; this.hook = { kind: 'yank', label: 'Pull the pearl', h: 'post', bias: -.35, get x() { return b.x; }, get y() { return b.y - .2; }, get z() { return b.z; }, hooked: () => self.reel() };
  }
  // ---- who is playing ----
  people() { const N = this.g.net, L = []; if (N.on) for (const o of N.peers.values()) if (o.pb && !o.mute && N.now() - o.heard < 3) L.push(o); return L; }
  inside(p, m = 0) { return Math.abs(p.x - P.x) < P.W + m && Math.abs(p.z - P.z) < P.L + m; }
  get win() { return this.g.levels.run?.D.sport ? 3 : WIN; }
  get live() { const T = this.g.tide; return this.k === T.k && T.phase === 2 && T.left > END; }
  fresh(k) { this.k = k; this.over = false; this.seq = 0; this.mine = true; this.owner = ''; this.score = [0, 0]; this.st = 0; this.tt = 0; this.last = null; this.kickoff(); for (const o of this.g.net.peers.values()) if (o.data) this.take(o, o.data, this.g.net.now()); }
  kickoff() { const b = this.B; b.x = P.x; b.z = P.z; b.y = this.y0 + R; b.vx = b.vy = b.vz = 0; this.fix = null; }
  restart() { this.score = [0, 0]; this.goals = 0; this.st = 0; this.tt = 0; this.paid = false; this.kickoff(); this.seq++; this.mine = true; }
  join() {
    const g = this.g, L = this.people(), n = [0, 0]; L.forEach(o => n[o.pb.team]++); this.team = n[0] <= n[1] ? 0 : 1; this.on = true; this.goals = 0; this.paid = false; this.out = 0; g.player.sit = false; for (const f of g.foes) f.dispose(); g.foes = []; g.audio.quest(); g.tip('pearl'); const t = TEAM[this.team].name; g.ui.title(`You are ${t}`, L.length ? `Shoot at the ${TEAM[1 - this.team].name.toLowerCase()} arch` : `You and Pip against Juno and Tor. Shoot at the ${TEAM[1 - this.team].name.toLowerCase()} arch.`, .1, 3); if (!L.length) { this.restart(); this.cast(); } this.show();
  }
  leave(msg) { const g = this.g; if (!this.on) return; this.on = false; this.dismiss(); g.ui.score(null); if (msg) g.ui.toast(msg, 'info'); }
  cast() { this.queue = [[0, this.team, 6.1, .8], [1, 1 - this.team, 4.7, .3], [2, 1 - this.team, 4.4, .8]]; }
  dismiss() { for (const a of this.crew) { this.g.fx.burst(a.x, a.y + .8, a.z, 10, { color: '#f3e6cc', size: .5, speed: 2, life: .6, a: .7, grow: .6 }); a.av.dispose(); } this.crew = []; this.queue = []; }
  hire() { const g = this.g, [i, team, top, role] = this.queue.shift(), s = -WAY[team], [name, look] = CREW[i], x = P.x + (i - 1) * 4.5, z = P.z + s * P.L * .55, lv = g.levels.run ? g.levels.hard.sport : clamp((g.save.stats.pearlwins || 0) / 6); this.crew.push({ name, team, role, x, z, y: g.ground.at(x, z), vx: 0, vz: 0, yaw: s > 0 ? Math.PI : 0, lv, top: top + lv * 2.4 * (team === this.team ? .25 : 1), err: team === this.team ? .22 : lerp(.60, .14, lv), cool: 0, think: 0, tx: x, tz: z, lane: (i - 1) * 4, wait: 1.4 + i * .1, av: new Avatar(g.scene, look, { who: name.toLowerCase(), beat: i, floor: (x, z, m) => g.floorAt(x, z, m) }) }); g.fx.burst(x, g.ground.at(x, z) + .8, z, 10, { color: '#f3e6cc', size: .5, speed: 2, life: .6, a: .7, grow: .6 }); }

  // ---- the pearl ----
  own(who) { this.last = who; if (!this.mine) { this.mine = true; this.owner = ''; this.fix = null; } this.seq++; this.g.net.acc = 9; }
  myself() { return { name: this.g.net.on && this.g.net.name || 'You', team: this.team, me: true }; }
  roll(h) {
    const g = this.g, b = this.B; b.vy -= 19 * h; const dr = Math.exp(-.12 * h); b.vx *= dr; b.vz *= dr; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; const gy = g.ground.at(b.x, b.z) + R;
    if (b.y < gy) { b.y = gy; if (b.vy < -1.8) { if (b.vy < -4) { g.audio.lim('pb', .08) && g.audio.drum(1); g.fx.dust(b.x, gy - R + .1, b.z, 4, '#e2d3ac', .3); } b.vy *= -.54; } else b.vy = Math.max(0, b.vy); const n = g.ground.normal(b.x, b.z, _n), f = Math.exp(-.62 * h); b.vx = b.vx * f + n.x * 6 * h; b.vz = b.vz * f + n.z * 6 * h; if (Math.hypot(b.vx, b.vz) < .25 && Math.abs(n.x) + Math.abs(n.z) < .2) { b.vx *= .9; b.vz *= .9; } }
    const dx = b.x - P.x, dz = b.z - P.z, X = P.W - R * .5, Z = P.L - R * .4, mouth = Math.abs(dx) < GW - R * .35 && b.y < this.y0 + GH + .8, hit = (x, z) => { if (g.audio.lim('pw', .1)) g.audio.pluck(74, .1); g.fx.ringPulse(x, b.y - R + .1, z, '#dff9ff', 1, .4); g.fx.sparkle(x, b.y, z, 5, '#dff9ff', 2); };
    if (Math.abs(dx) > X) { b.x = P.x + Math.sign(dx) * X; if (b.vx * dx > 0) { if (Math.abs(b.vx) > 2) hit(b.x, b.z); b.vx *= -.74; } } if (Math.abs(dz) > Z && !mouth && Math.abs(dz) < P.L + .7) { b.z = P.z + Math.sign(dz) * Z; if (b.vz * dz > 0) { if (Math.abs(b.vz) > 2) hit(b.x, b.z); b.vz *= -.74; } }
    for (const [x, z] of this.post) { const ex = b.x - x, ez = b.z - z, e = Math.hypot(ex, ez), m = R + .17; if (e < m && e > .001) { b.x = x + ex / e * m; b.z = z + ez / e * m; const v = b.vx * ex / e + b.vz * ez / e; if (v < 0) { b.vx -= ex / e * v * 1.7; b.vz -= ez / e * v * 1.7; if (v < -3) { g.audio.clank(.6); hit(x, z); } } } }
    if (Math.abs(b.z - P.z) > P.L + 1.35) { b.z = P.z + Math.sign(dz) * (P.L + 1.35); b.vz *= -.12; b.vx *= .8; } if (Math.abs(b.z - P.z) > P.L + .25 && this.st === 0 && this.mine && this.on && this.live) this.goal(b.z < P.z ? 0 : 1);
  }
  // somebody runs into it
  bump(p, who, k = 1) {
    const b = this.B, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), m = R + .34; if (d > m || b.y - R > p.y + 1.6 || b.y + R < p.y) return false; let nx = dx / (d || 1), nz = dz / (d || 1); const s = Math.hypot(p.vx, p.vz); if (s > 2) { nx = nx * .62 + p.vx / s * .38; nz = nz * .62 + p.vz / s * .38; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; } b.x = p.x + dx / (d || 1) * m; b.z = p.z + dz / (d || 1) * m;
    const go = Math.max(1.6, Math.max(0, p.vx * nx + p.vz * nz) * 1.16 + 1.1) * k, bn = b.vx * nx + b.vz * nz; if (bn >= go) return false; b.vx += nx * (go - bn); b.vz += nz * (go - bn); const sx = b.vx - nx * go, sz = b.vz - nz * go; b.vx -= sx * .35; b.vz -= sz * .35; b.vy = Math.max(b.vy, .6 + go * .13); return true;
  }
  near(r = 2.4) { const p = this.g.player, b = this.B; return this.ball.visible && this.live && this.st === 0 && !p.mount && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < r && b.y < p.pos.y + 2.6 && b.y > p.pos.y - 1; }
  // a proper kick goes where you are looking, and leans a little towards the arch
  shot(c) {
    if (!this.near(2.7)) return false; if (!this.on) this.join(); const g = this.g, p = g.player, b = this.B, tz = P.z + WAY[this.team] * P.L; let a = g.rig.yaw; const w = wrapAngle(Math.atan2(P.x - b.x, tz - b.z) - a); if (Math.abs(w) < .34) a += w * .6; const v = c === 2 ? 21 : 16.5; b.vx = Math.sin(a) * v + p.vel.x * .2; b.vz = Math.cos(a) * v + p.vel.z * .2; b.vy = c === 2 ? 6.2 : 3.7; this.own(this.myself()); g.audio.thud(); g.audio.drum(3); g.rig.bump(.2); g.hitstop(.035); g.fx.burst(b.x, b.y, b.z, 8, { shape: 'star', color: ['#fff', '#ffd9e2', TEAM[this.team].col], size: .22, speed: 4, life: .4, glow: 1 }); g.fx.dust(p.pos.x, p.pos.y + .1, p.pos.z, 5, '#e2d3ac', .35); return true;
  }
  reel() { const g = this.g, p = g.player, P0 = p.pos, b = this.B; if (!this.live || this.st) return; if (!this.on) this.join(); const F = g.rig.yaw, tx = P0.x + Math.sin(F) * 1.3, tz = P0.z + Math.cos(F) * 1.3, dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), T = clamp(d / 15, .3, .95); b.vx = dx / T; b.vz = dz / T; b.vy = (P0.y + R - b.y) / T + 9.2 * T; this.own(this.myself()); p.av.play('tug', .34); g.audio.tug(); }
  goal(team) { this.score[team]++; this.st = 1; this.tt = 0; this.seq++; this.g.net.acc = 9; this.cheer(team, this.last); }
  cheer(team, who) {
    const g = this.g, z = P.z + WAY[team] * P.L, own = who && who.team !== team, C = TEAM[team]; if (Math.hypot(g.player.pos.x - P.x, g.player.pos.z - P.z) > 70) return; if (this.on) { g.ui.title('Goal!', !who ? `One for ${C.name}` : own ? `${who.name} put it in the wrong one` : who.me ? `You score for ${C.name}` : `${who.name} scores for ${C.name}`, 0, 2.2); if (who?.me && !own) { this.goals++; g.stat('goals'); } g.audio.win(team === this.team ? 1 : 0); } g.audio.boom(.35);
    g.fx.burst(P.x, this.y0 + 3, z, 70, { shape: 'flake', color: [C.col, '#fff4df', C.col, '#ffe39a'], size: .18, speed: 9, lift: 5, g: 7, life: 2.4, spin: 6 }); g.fx.ringPulse(P.x, this.y0 + .3, z, C.col, 4, .8); this.show(); const p = g.player; if (this.on && team === this.team && p.onGround && Math.hypot(p.vel.x, p.vel.z) < 1.5 && !p.mount) g.emote('pump'); for (const a of this.crew) { a.av.feel(a.team === team ? 'cheer' : null); a.joy = 2.2; }
  }
  show() { const s = this.score; if (this.on) this.g.ui.score({ a: s[0], b: s[1], team: this.team }); }
  full() { // the whistle
    const g = this.g, s = this.score, me = s[this.team], they = s[1 - this.team], won = me > they, draw = me === they, pay = (won ? 35 : draw ? 22 : 12) + this.goals * 4; if (this.paid) return; this.paid = true; g.stat('pearls'); if (won) g.stat('pearlwins'); g.audio.win(won ? 2 : 0); g.gain(pay, true); g.ui.pearl({ won, draw, me, they, team: TEAM[this.team].name, goals: this.goals, pay }); g.persist(); if (won) g.fx.burst(g.player.pos.x, g.player.pos.y + 3, g.player.pos.z, 50, { shape: 'flake', color: [TEAM[this.team].col, '#fff4df', '#ffe39a'], size: .17, speed: 7, lift: 4, g: 6, life: 2.4, spin: 6 });
  }

  // ---- one frame ----
  update(dt) {
    const g = this.g, T = g.tide, p = g.player, me = p.pos, d = Math.hypot(me.x - P.x, me.z - P.z), b = this.B; this.t += dt; if (T.phase !== 2 || g.save.step < 5) { if (this.on) this.leave(); this.ball.visible = false; this.rings.count = 0; this.k = -1; return; } if (this.k !== T.k) this.fresh(T.k);
    if (d > 125 && !this.on) { this.ball.visible = false; this.rings.count = 0; return; } this.ball.visible = true; const L = this.people(); if (this.queue.length && !L.length) this.hire(); this.tt += dt; this.cool -= dt;
    if (this.on) {
      if (L.length && (this.crew.length || this.queue.length)) { this.dismiss(); if (this.mine) this.restart(); this.show(); g.ui.toast(`${L[0].name} is playing. The villagers make room.`, 'good'); } if (!L.length && !this.crew.length && !this.queue.length && this.live && this.st < 2) { this.cast(); g.ui.toast('Pip, Juno and Tor fill in', 'info'); }
      if (L.length && L.every(o => o.pb.team === this.team) && L.every(o => o.id < g.net.me) && (this.lone = (this.lone || 0) + dt) > 1) { this.lone = 0; this.team = 1 - this.team; g.ui.title(`You are ${TEAM[this.team].name}`, 'To make it fair', 0, 2.4); this.show(); }
      if (T.left <= END + .1) { this.full(); this.leave(); g.ui.toast('Full time! Now run, the sea is on its way.', 'bad'); return; } if (!this.inside(me, 13) || p.mount) { if ((this.out += dt) > 1.2) this.leave('You left the game'); } else this.out = 0;
    }
    if (this.mine) { if (this.on && this.st === 1 && this.tt > 2.8) { if (Math.max(...this.score) >= this.win) { this.st = 2; this.tt = 0; this.full(); } else { this.st = 0; this.kickoff(); } this.seq++; } else if (this.st === 2 && this.tt > 7) { if (T.left > 45 && this.on) { this.restart(); this.show(); } else if (this.on) this.leave(); } }
    else if (g.net.on && g.net.now() - this.heard > 1.4 && this.on && L.every(o => o.id > g.net.me)) { this.mine = true; this.seq++; } // whoever had it has gone
    if (this.fix) { const k = 1 - Math.exp(-13 * dt), f = this.fix; b.x += f.x * k; b.y += f.y * k; b.z += f.z * k; f.x *= 1 - k; f.y *= 1 - k; f.z *= 1 - k; }
    const n = Math.max(1, Math.ceil(dt / .0125)); for (let i = 0; i < n; i++) this.roll(dt / n);
    if (this.live && this.st === 0 && !p.mount && !p.frozen && g.mode === 'play' && ['idle', 'run', 'air', 'glide'].includes(p.state) && this.bump({ x: me.x, y: me.y, z: me.z, vx: p.vel.x, vz: p.vel.z }, 1)) { if (!this.on) this.join(); if (this.cool <= 0 || !this.mine) { this.cool = .16; g.audio.lim('pk', .14) && g.audio.drum(2); this.own(this.myself()); } }
    if (this.on) for (const a of this.crew) this.play(a, dt); const v = Math.hypot(b.vx, b.vz); if (v > .05) { _a.set(b.vz, 0, -b.vx).normalize(); _q.setFromAxisAngle(_a, v * dt / R); this.ball.quaternion.premultiply(_q); } this.ball.position.set(b.x, b.y, b.z); if (v > 11 && Math.random() < dt * 40) g.fx.add(b.x, b.y, b.z, { shape: 'star', color: '#ffe3ea', size: .2, life: .5, glow: 1, fade: 3 });
    let c = 0; const mark = (x, y, z, t) => { if (c >= 24) return; _m.makeTranslation(x, y + .05, z); this.rings.setMatrixAt(c, _m); this.rings.setColorAt(c++, _c.set(TEAM[t].col)); }; if (this.on) { mark(me.x, g.ground.at(me.x, me.z), me.z, this.team); for (const a of this.crew) mark(a.x, a.y, a.z, a.team); } for (const o of L) mark(o.pos.x, g.ground.at(o.pos.x, o.pos.z), o.pos.z, o.pb.team); this.rings.count = c; this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }
  // A villager who has read half the rules
  play(a, dt) {
    const g = this.g, b = this.B, w = WAY[a.team], gz = P.z + w * P.L, oz = P.z - w * P.L, me = g.player.pos; a.cool -= dt; a.wait -= dt; a.think -= dt; a.joy = Math.max(0, (a.joy || 0) - dt); const fx = b.x + b.vx * .28, fz = b.z + b.vz * .28, D = Math.hypot(b.x - a.x, b.z - a.z);
    if (a.think <= 0) {
      a.think = (a.team === this.team ? .2 : lerp(.42, .16, a.lv)) + Math.random() * .16; let near = true; for (const q of this.crew) if (q !== a && q.team === a.team && Math.hypot(b.x - q.x, b.z - q.z) < D - (a.chase ? 1.4 : 0)) near = false; const save = a.team === this.team && Math.abs(b.z - oz) < 11; if (a.team === this.team && !save && Math.hypot(b.x - me.x, b.z - me.z) < D + 1.5) near = false; /* your mate leaves it to you, except near his own arch */ a.chase = near;
      if (this.st || a.wait > 0) { a.tx = P.x + a.lane; a.tz = P.z - w * P.L * (.32 + a.role * .5); } else if (near) {
        const ax = P.x + Math.sin(this.t * .6 + a.lane) * 1.6 - fx, az = gz - fz, l = Math.hypot(ax, az) || 1, ux = ax / l, uz = az / l, ahead = (a.x - fx) * ux + (a.z - fz) * uz; if (ahead > -.35) { const s = Math.sign((a.x - fx) * -uz + (a.z - fz) * ux) || 1; a.tx = fx - ux * 1.1 - uz * s * 1.7; a.tz = fz - uz * 1.1 + ux * s * 1.7; } else { const off = Math.abs((a.x - fx) * -uz + (a.z - fz) * ux); a.tx = off < .5 ? fx + ux * .8 : fx - ux * 1.25; a.tz = off < .5 ? fz + uz * .8 : fz - uz * 1.25; }
      } else { a.tx = lerp(P.x + a.lane, fx, .4); a.tz = a.role > .5 ? lerp(oz, fz, .38) : lerp(oz, fz, .72) - w * 1.5; } a.tx = clamp(a.tx, P.x - P.W + .8, P.x + P.W - .8); a.tz = clamp(a.tz, P.z - P.L + .8, P.z + P.L - .8);
    }
    const dx = a.tx - a.x, dz = a.tz - a.z, l = Math.hypot(dx, dz), top = a.top * (a.chase ? 1 : .86) * clamp(l / 1.2); let vx = l > .15 ? dx / l * top : 0, vz = l > .15 ? dz / l * top : 0; for (const q of [...this.crew, { x: me.x, z: me.z }]) if (q !== a) { const ex = a.x - q.x, ez = a.z - q.z, e = Math.hypot(ex, ez); if (e < 1.1 && e > .01) { vx += ex / e * (1.1 - e) * 5; vz += ez / e * (1.1 - e) * 5; } } a.vx = damp(a.vx, vx, 6.5, dt); a.vz = damp(a.vz, vz, 6.5, dt); a.x += a.vx * dt; a.z += a.vz * dt; g.solids.push(a, .34, a.y + .3, a.y + 1.4); a.y = damp(a.y, g.ground.at(a.x, a.z), 18, dt); const s = Math.hypot(a.vx, a.vz); a.yaw = dampAngle(a.yaw, s > .8 ? Math.atan2(a.vx, a.vz) : Math.atan2(b.x - a.x, b.z - a.z), 9, dt);
    if (this.st === 0 && this.live) {
      const ax = P.x - b.x, az = gz - b.z, L = Math.hypot(ax, az), facing = ((b.x - a.x) * ax + (b.z - a.z) * az) / (L * (D || 1)); if (D < R + .85 && a.cool <= 0 && facing > .45 && b.y < a.y + 1.5) { const close = L < lerp(10.5, 14, a.lv); a.cool = close ? 1.1 : lerp(.95, .55, a.lv); const e = Math.atan2(ax, az) + (Math.random() - .5) * 2 * a.err * (close ? 1 : 1.3), k = close ? 12 + Math.random() * 3 : lerp(7.2, 9, a.lv) + Math.random() * 1.5; b.vx = Math.sin(e) * k; b.vz = Math.cos(e) * k; b.vy = close ? 2.4 + Math.random() * 1.8 : 1.6; a.av.play('kick', .42); g.audio.thud(); this.last = { name: a.name, team: a.team }; if (!this.mine) this.own(this.last); g.fx.dust(b.x, a.y + .1, b.z, 4, '#e2d3ac', .3); } else if (this.bump(a, 1, a.team === this.team ? .95 : lerp(.72, .92, a.lv))) { if (g.audio.lim('pk', .14)) g.audio.drum(2); this.last = { name: a.name, team: a.team }; }
    } if (a.joy <= 0 && a.av.emote) a.av.feel(null); a.av.lookAt = this.ball.position; a.av.update(dt, a.x, a.y, a.z, a.yaw, { state: s > .3 ? 'run' : 'idle', speed: s });
  }
  hooks(out) { if (this.live && this.st === 0 && this.ball.visible && this.inside(this.g.player.pos, 6) && !this.g.player.mount && Math.hypot(this.B.x - this.g.player.pos.x, this.B.z - this.g.player.pos.z) > 2.6) out.push(this.hook); }
  use(p) { return !this.on && this.live && this.inside(p, 1.5) && !this.g.race.on ? { label: 'Play Pearlball', fn: () => this.join() } : null; }

  // ---- shared ----
  give(d) { const b = this.B; d.g = this.on ? [this.k, this.team] : null; d.u = this.on && this.mine ? [this.k, this.seq, r2(b.x), r2(b.y), r2(b.z), r2(b.vx), r2(b.vy), r2(b.vz), this.score[0], this.score[1], this.st, r2(Math.min(this.tt, 99)), this.last ? this.last.team : -1] : null; if (this.on) this.g.net.hot = true; }
  take(o, d, now) {
    const a = d.g, u = d.u, b = this.B; o.pb = Array.isArray(a) && a[0] === this.k && this.k >= 0 ? { team: idx(a[1], 2) } : null; o.tag.classList.toggle('t0', o.pb?.team === 0); o.tag.classList.toggle('t1', o.pb?.team === 1); if (!Array.isArray(u) || u[0] !== this.k || this.k < 0 || o.mute || d === o.ub) return; o.ub = d; const q = num(u[1], 0, 1e7); if (q < this.seq || q === this.seq && (this.mine && this.on ? o.id > this.g.net.me : this.owner && this.owner !== o.id && o.id > this.owner)) return;
    this.seq = q; this.mine = false; this.owner = o.id; this.heard = now; const age = clamp(now - (o.aAt ?? now), 0, .4), vx = num(u[5], -40, 40), vy = num(u[6], -40, 40), vz = num(u[7], -40, 40), x = num(u[2], P.x - 20, P.x + 20, P.x) + vx * age, z = num(u[4], P.z - 28, P.z + 28, P.z) + vz * age, y = Math.max(num(u[3], -30, 30) + vy * age - 9.5 * age * age, this.g.ground.at(x, z) + R); const ex = x - b.x, ey = y - b.y, ez = z - b.z; if (Math.hypot(ex, ey, ez) > 4) { b.x = x; b.y = y; b.z = z; this.fix = null; } else this.fix = { x: ex, y: ey, z: ez }; b.vx = vx; b.vy = vy; b.vz = vz;
    const s = [idx(u[8], 100), idx(u[9], 100)], st = idx(u[10], 3), was = this.score, up = s[0] > was[0] ? 0 : s[1] > was[1] ? 1 : -1, fresh = this.st === 0 && st === 1; this.score = s; this.tt = num(u[11], 0, 99); if (fresh && up >= 0) this.cheer(up, { name: o.name, team: u[12] === 0 || u[12] === 1 ? u[12] : up }); if (st === 2 && this.st !== 2 && this.on) { this.st = st; this.full(); } if (this.st === 2 && st === 0) { this.goals = 0; this.paid = false; } this.st = st; this.show();
  }
  gone(o) { o.pb = null; }
  left() { if (this.on) this.leave(); }
}
