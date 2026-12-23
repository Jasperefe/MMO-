// Moonfall. Every time the sea leaves, a piece of the moon is stuck in the sand somewhere. Hook a ring and pull on the beat.
// One stubborn person can get it out. Several can get it out before the drum has gone round twice.
import * as THREE from 'three';
import { model } from './kit.js';
import { solidMat, onPitch } from './flora.js';
import { PAL } from './props.js';
import { PLACES } from './world.js';
import { num } from './others.js';
import { TAU, clamp, damp, lerp, smooth, rng, Spring } from './core.js';

const NEED = 26, BEAT = 1.15, R = 1.7, AWAY = [['arena', 34], ['eye', 50], ['hole', 40], ['galleon', 24], ['wreck1', 20], ['wreck2', 22], ['bones', 26]];
const _v = new THREE.Vector3();
export class Haul {
  constructor(g) {
    this.g = g; this.k = -1; this.on = false; this.mine = 0; this.theirs = new Map(); this.open = 0; this.pull = -1; this.rise = 0; this.jolt = new Spring(0, 160, 9); this.cool = 0; this.good = 0; this.bp = 0;
    const m = (geo, c = 1) => { const q = new THREE.Mesh(geo, solidMat); q.castShadow = !!c; q.receiveShadow = true; return q; }; this.G = new THREE.Group(); this.M = new THREE.Group();
    this.M.add(m(model(k => { k.ball(R, R, R, 0, 0, 0, (x, y, z) => { const c = [[.5, .6, .62, .34], [-.7, .35, .62, .27], [.1, .95, -.2, .3], [-.35, .75, -.55, .24], [.8, .1, -.55, .32], [.9, .55, .1, .2], [-.95, .1, -.2, .26], [0, .3, .95, .22]]; for (const [a, b, d, r] of c) { const L = Math.hypot(a, b, d); if (Math.hypot(x / R - a / L, y / R - b / L, z / R - d / L) < r) return '#a98a55'; } return '#e6cf97'; }, { seg: 44, glow: .10, j: 0 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -.2 + (i % 4) * .3, q = Math.sqrt(1 - y * y); k.add(new THREE.OctahedronGeometry(1, 0), i % 3 ? '#c9f5ff' : '#8fe6ff', { glow: 1.1, j: .1 }, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * q * R, y * R, Math.sin(a) * q * R), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)), new THREE.Vector3(.16, .42, .16))); } for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4, c = Math.cos(a), s = Math.sin(a); k.ball(.17, .17, .17, c * R * .93, .62, s * R * .93, PAL.iron, { seg: 9 }); k.torus(.30, .055, c * R * 1.05, .42, s * R * 1.05, PAL.gold, { ry: -a, seg: 20, sides: 7, glow: .5 }); } })));
    this.sand = m(model(k => { k.ball(2.7, .62, 2.7, 0, -.10, 0, '#cdbd96', { seg: 24, half: 1 }); for (let i = 0; i < 12; i++) k.ball(.2 + (i % 3) * .08, .16, .2, Math.cos(i * 2.4) * 2.3, .18, Math.sin(i * 2.4) * 2.3, '#e8dcb8', { seg: 7 }); }), 0); this.G.add(this.M, this.sand); this.G.visible = false; g.scene.add(this.G);
    this.beam = new THREE.Mesh(g.race.beam.geometry, g.race.beam.material.clone()); this.beam.material.uniforms.c.value.set('#fff0c0'); this.beam.visible = false; g.scene.add(this.beam); const self = this;
    this.rings = [0, 1, 2, 3].map(i => { const a = i * TAU / 4 + .4; return { kind: 'yank', label: 'Grab a ring', h: 'haul', keep: 1, bias: -.5, get x() { return self.x + Math.cos(a + self.G.rotation.y * -1) * R * 1.05; }, get y() { return self.G.position.y + self.M.position.y + .42; }, get z() { return self.z + Math.sin(a + self.G.rotation.y * -1) * R * 1.05; }, hooked: () => { self.grab(i); return true; } }; });
    this.box = document.getElementById('haul'); this.bar = this.box.querySelector('.pr i'); this.dot = this.box.querySelector('.bt i'); this.txt = this.box.querySelector('b');
  }
  // The same place on every screen, worked out from the number of the tide
  spot(k) {
    const g = this.g, r = rng(k * 7919 + 17); for (let t = 0; t < 700; t++) { const a = r() * TAU, d = 62 + Math.sqrt(r()) * 185, x = Math.cos(a) * d, z = Math.sin(a) * d, y = g.ground.at(x, z); if (y < -15.6 || y > -4.5 || z > 108 || Math.hypot(x, z - 130) > 265 || onPitch(x, z, 9) || AWAY.some(([p, q]) => Math.hypot(x - PLACES[p].x, z - PLACES[p].z) < q)) continue; let ok = true; for (let i = 0; i < 8 && ok; i++) { const b = i * TAU / 8; for (const e of [2.4, 5]) { const X = x + Math.cos(b) * e, Z = z + Math.sin(b) * e, h = g.ground.at(X, Z); if (Math.abs(h - y) > .35 + e * .16 || g.solids.inside(X, h + .7, Z)) ok = false; } } if (ok) return [x, y, z]; } return null;
  }
  get clock() { const g = this.g; return g.net.on ? g.net.A : g.tide.abs; }
  total() { let t = this.mine; for (const q of this.theirs.values()) t += q.n; return t; }
  many() { let n = this.pull >= 0 ? 1 : 0; for (const q of this.theirs.values()) if (q.on) n++; return n; }
  drop(x, z) { this.seed(this.g.tide.k, [x, this.g.ground.at(x, z), z]); this.told = true; }
  seed(k, at) {
    this.k = k; this.mine = 0; this.theirs.clear(); this.open = 0; this.rise = 0; this.told = false; this.let(); const s = at || this.spot(k); this.on = !!s; if (!s) return; [this.x, this.y, this.z] = s; this.G.position.set(this.x, this.y, this.z); this.G.rotation.y = k * 1.7; this.G.visible = true; this.sand.visible = true; this.M.position.y = -.35; this.M.rotation.set(0, 0, 0); this.M.scale.setScalar(1); for (const o of this.g.net.peers.values()) if (o.data) this.take(o, o.data);
  }
  hide() { this.on = false; this.G.visible = this.beam.visible = false; this.let(); }

  grab(i) { const g = this.g, p = g.player; if (this.open) return g.hook.end(); this.pull = i; this.t = 0; p.frozen = true; p.vel.set(0, 0, 0); p.sit = false; p.av.emote = null; this.box.hidden = false; g.audio.clink(); g.tip('haul'); }
  let() { const g = this.g; if (this.pull < 0) return; this.pull = -1; g.player.frozen = false; this.box.hidden = true; g.hook.end(); g.input.end(); }
  heave() {
    const g = this.g, c = this.clock / BEAT, e = Math.abs(c - Math.round(c)) * BEAT, ok = e < .19, p = g.player; this.cool = .42; this.mine += ok ? 2.2 : .8; this.good = ok ? 1 : -1; p.av.play('tug', .38); g.audio.tug(); if (ok) { g.audio.pluck(60 + (Math.round(c) % 4) * 3, .16); g.rig.bump(.2); } else g.rig.bump(.06); this.shake(ok ? 1 : .4); this.g.net.acc = 9;
  }
  shake(k) { const g = this.g; this.jolt.v += 1.7 * k; for (let i = 0; i < 6 * k + 1; i++) { const a = Math.random() * TAU; g.fx.dust(this.x + Math.cos(a) * 2, this.y + .3, this.z + Math.sin(a) * 2, 1, '#e2d3ac', .55); } g.audio.lim('hd', .12) && g.audio.dig(1 + (this.total() / NEED * 4 | 0)); }
  free() {
    const g = this.g, near = Math.hypot(g.player.pos.x - this.x, g.player.pos.z - this.z), n = 1 + [...this.theirs.values()].filter(q => q.n > .5).length, me = this.mine > .5; this.open = .001; this.let(); if (near > 130) return; g.audio.boom(1.1); g.audio.item(); g.rig.bump(near < 30 ? 1 : .3); g.fx.burst(this.x, this.y + 1, this.z, 40, { shape: 'flake', color: ['#d9cba6', '#b9a87e', '#fff0c6'], size: .2, speed: 8, g: 13, lift: 3, life: 1.3, spin: 8 }); g.fx.ringPulse(this.x, this.y + .4, this.z, '#fff0c0', 5, 1); if (near < 45) g.glass.spill(this.x, this.y + 2.4, this.z, 26, { speed: 6 });
    if (me) { const pay = 40 + 15 * Math.min(4, n - 1); g.stat('hauls'); setTimeout(() => { g.gain(pay, true); g.ui.toast(n > 1 ? `${n} of you got it out. ${pay} moonglass each, straight to the jar.` : `You got it out alone. ${pay} moonglass sent to your jar.`, 'good', 'jar'); g.persist(); }, 1500); }
  }

  update(dt) {
    const g = this.g, T = g.tide, k = T.k, P = g.player.pos, I = g.input; if (T.phase === 2 && this.k !== k && g.save.step >= 5 && T.t > .5) this.seed(k); if (!this.on) return; if (T.phase === 0 || T.phase === 1 && this.k !== k) return this.hide(); if (T.phase === 3 && T.level(this.x, this.z) > this.y + 1 && !this.open) { this.let(); this.beam.visible = false; this.G.visible = false; return; }
    const d = Math.hypot(P.x - this.x, P.z - this.z), t = g.time; if (!this.told && T.phase === 2 && T.t > 5 && g.mode === 'play' && !g.race.on && !g.boss.fighting && !g.pearl.on) { this.told = true; if ((g.save.stats.hauls || 0) < 4) g.ui.toast('A piece of the moon has come down. Follow the light.', 'info'); }
    const c = this.clock / BEAT, b = Math.floor(c), hot = this.many() > 0; if (b !== this.bp) { this.bp = b; if (!this.open && hot && d < 45) { g.audio.drum(0); g.fx.ringPulse(this.x, this.y + .55, this.z, '#ffe6a6', 2.2, .5); } } // the drum everybody pulls to
    this.cool -= dt; this.good = damp(this.good, 0, 4, dt); const j = this.jolt.step(dt), part = clamp(this.total() / NEED);
    if (!this.open) {
      this.rise = damp(this.rise, part, 5, dt); this.M.position.y = -.35 + this.rise * 1.35 + Math.max(0, j) * .5; this.M.rotation.z = Math.sin(t * 23) * .02 * Math.min(1, Math.abs(j) * 6); this.sand.scale.setScalar(1 - this.rise * .35); if (this.total() >= NEED) this.free(); if (d < 60 && Math.random() < dt * 9) { const a = Math.random() * TAU; g.fx.add(this.x + Math.cos(a) * 1.9, this.y + Math.random() * 2, this.z + Math.sin(a) * 1.9, { shape: 'star', color: Math.random() < .5 ? '#fff3c4' : '#c9f5ff', size: .2, life: 1.2, glow: 1, v: [0, 1.1, 0], fade: 4 }); }
      if (this.pull >= 0) {
        const p = g.player, r = this.rings[this.pull], a = Math.atan2(r.x - P.x, r.z - P.z), [mx, my] = I.move(); this.t += dt; p.yaw = a; const D = Math.hypot(r.x - P.x, r.z - P.z), want = clamp(D, 4.2, 11); if (Math.abs(D - want) > .05) { const s = (D - want) * Math.min(1, dt * 5) / D, x = P.x + (r.x - P.x) * s, z = P.z + (r.z - P.z) * s, y = g.floorAt(x, z, P.y + 1); if (Math.abs(y - P.y) < .8 && !g.solids.inside(x, y + .7, z)) { P.x = x; P.z = z; P.y = y; } }
        if ((I.took('hook') || I.took('use') || I.took('hit')) && this.cool <= 0 && this.t > .2) this.heave(); if (I.took('jump') || I.took('dive') || (Math.hypot(mx, my) > .6 && this.t > .6) || p.calm < .2 || !p.onGround && this.t > .5 || g.mode !== 'play' && g.mode !== 'menu' || T.phase !== 2) return this.let();
        const u = c - b; this.bar.style.width = part * 100 + '%'; this.dot.style.transform = `scale(${lerp(2.1, 1, u).toFixed(3)})`; this.dot.style.opacity = (.25 + u * .75).toFixed(2); const n = this.many(), w = this.good > .35 ? 'Heave!' : this.good < -.35 ? 'Wait for the ring to close' : n > 1 ? `${n} pulling` : 'Pull when the ring closes'; if (this.txt.textContent !== w) this.txt.textContent = w; this.box.classList.toggle('hit', this.good > .35);
      }
    } else { // out it comes: up, a breath, and home to the moon
      this.open += dt; const o = this.open, up = smooth(0, .8, o) * 2.6 + Math.sin(o * 5) * .08 + Math.pow(Math.max(0, o - 2.4), 2.4) * 3; this.M.position.y = .7 + up; this.M.rotation.y += dt * (.6 + o * .5); this.M.rotation.z = 0; if (d < 160 && Math.random() < dt * 40) g.fx.add(this.x + (Math.random() - .5) * 2.6, this.y + .7 + up - 1, this.z + (Math.random() - .5) * 2.6, { shape: 'star', color: Math.random() < .5 ? '#fff3c4' : '#8fe6ff', size: .26, life: 1.3, glow: 1, v: [0, -1.2, 0], fade: 4 }); this.M.scale.setScalar(clamp(1.35 - o * .055, .2, 1)); if (o > 9.5) this.G.visible = false;
    }
    this.beam.visible = !this.open && d > 9; if (this.beam.visible) { this.beam.position.set(this.x, this.y, this.z); this.beam.scale.set(2.4 + Math.sin(t * 2) * .15, 70, 2.4); }
  }
  hooks(out) { if (this.on && !this.open && this.pull < 0 && this.g.tide.phase === 2 && Math.hypot(this.x - this.g.player.pos.x, this.z - this.g.player.pos.z) < 30 && !this.g.player.mount && this.g.player.onGround) for (const r of this.rings) out.push(r); }

  // ---- shared ----
  give(d) { d.h = this.on ? [this.k, Math.round(this.mine * 10) / 10, this.open ? 1 : 0, this.pull >= 0 ? 1 : 0] : null; this.g.net.hot = this.pull >= 0; }
  take(o, d) { const h = d.h; if (!this.on || !Array.isArray(h) || h[0] !== this.k || o.mute) { const q = this.theirs.get(o.id); if (q) q.on = false; return; } const n = num(h[1], 0, 200), q = this.theirs.get(o.id) || { n: 0 }; if (n > q.n + .3 && !this.open && this.g.time - (q.t || -1) > .1) { q.t = this.g.time; this.shake(n > q.n + 1.5 ? 1 : .4); } q.n = Math.max(q.n, n); q.on = !!h[3]; this.theirs.set(o.id, q); if (h[2] && !this.open) this.free(); }
  gone(o) { const q = this.theirs.get(o.id); if (q) q.on = false; }
  left() { for (const q of this.theirs.values()) q.on = false; }
}
