// Everybody else in the world. Each other player is drawn a moment in the past, between two updates that have already arrived,
// so they move smoothly whatever the connection does.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { CrabBody } from './crab.js';
import { saddle, dressBoat, BENCH, HELM, SAILS } from './vehicles.js';
import { SKIN, HAIR, CLOTH, LURE, HATS, HAIRS, BODIES } from './wardrobe.js';
import { el } from './ui.js';
import { clamp, lerp, damp, wrapAngle, smooth } from './core.js';

export const STATES = ['idle', 'run', 'air', 'glide', 'swim', 'dive', 'zip', 'ride', 'sail', 'fish', 'swept', 'sit', 'bench'];
export const ACTS = ['throw', 'tug', 'hit0', 'hit1', 'hit2', 'hurt', 'hold', 'pick', 'ring', 'kick'];
export const EMO = ['', 'wave', 'dance', 'cheer', 'flip', 'pump'];
export const FLAG = { hook: 1, joy: 2, tide: 4, busy: 8, race: 16, isle: 32 };
const CRABS = ['#e8764f', '#4f93a8', '#c98a3a', '#9a5fa8', '#5f9b57', '#c9566f'];

// ---- nothing that arrives is trusted ----
const real = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const num = (v, lo, hi, d = 0) => clamp(real(v, d), lo, hi);
export const idx = (v, n) => clamp(Math.round(real(v)), 0, n - 1);
const marks = s => s.replace(/(\p{M}{2})\p{M}+/gu, '$1');
export const cleanName = s => [...marks(String(s ?? '').normalize('NFC')).replace(/[^\p{L}\p{M}\p{N} '’_.-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
export const cleanText = s => [...marks(String(s ?? '').normalize('NFC')).replace(/[\p{C}\p{Z}]+/gu, ' ').trim()].slice(0, 80).join('');
const HK = Object.keys(HATS), CK = Object.keys(HAIRS);
export const packLook = l => [l.skin, l.hair, l.hood, l.cape, l.trim, l.lure, HK.indexOf(l.hat), BODIES.indexOf(l.body), CK.indexOf(l.cut), l.sail || 0];
export const openLook = a => { const i = (k, n) => idx(a?.[k], n); return { skin: i(0, SKIN.length), hair: i(1, HAIR.length), hood: i(2, CLOTH.length), cape: i(3, CLOTH.length), trim: i(4, CLOTH.length), lure: i(5, LURE.length), hat: HK[i(6, HK.length)], body: BODIES[i(7, BODIES.length)], cut: CK[i(8, CK.length)], sail: i(9, SAILS.length) }; };
export const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

const _q = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _h = new THREE.Vector3(), _t = new THREE.Vector3(), _v = new THREE.Vector3();
// Where somebody sits: i = -1 is whoever steers
export function boatSeat(p, rot, i, out) { return out.set(...(i < 0 ? HELM : BENCH[i])).applyEuler(rot).add(p); }
export function crabSeat(x, top, z, dir, i, out) { const b = i < 0 ? 0 : .86; return out.set(x - Math.sin(dir) * b, top - (i < 0 ? 0 : .16), z - Math.cos(dir) * b); }

export class Other {
  constructor(net, id) {
    const g = this.g = net.g, me = this; this.net = net; this.id = id; this.h = hash(id); this.name = 'Somebody'; this.buf = []; this.off = null; this.lag = .17; this.heard = net.now(); this.seen = -1; this.A = null; this.pos = new THREE.Vector3(0, -99, 0); this.vel = new THREE.Vector3(); this.yaw = 0; this.S = null; this.look = null; this.key = ''; this.acc = 0; this.fr = this.h % 8; this.tip = new THREE.Vector3(); this.rot = new THREE.Euler(0, 0, 0, 'YXZ'); this.mv = null; this.at = new THREE.Vector3(); this.top = 1.6; this.tx = this.tz = 0; this.said = -9; this.foes = new Map();
    this.tag = el('div', 'tag', null, [this.bub = el('p', ''), this.nm = el('b', '')]); this.tag.hidden = this.bub.hidden = true; document.getElementById('tags').append(this.tag);
    this.hook = { kind: 'yank', bias: 1.1, get label() { return `Pull ${me.name}`; }, get x() { return me.pos.x; }, get y() { return me.pos.y + .9; }, get z() { return me.pos.z; }, hooked() { net.pull(me); } };
  }
  get flags() { return this.S?.fl || 0; }
  has(f) { return !!(this.flags & FLAG[f]); }
  get away() { return this.net.now() - this.heard > 6; }

  // ---- one update from them ----
  take(d, now) {
    const g = this.g, first = this.off == null, t = num(d.t, 0, 1e13) / 1000, o = now - t; this.off = first || Math.abs(o - this.off) > 5 ? o : Math.min(this.off + (now - this.heard) * .003, o); this.heard = now;
    const n = cleanName(d.n) || 'Somebody'; if (n !== this.name || first) { this.name = n; this.nm.textContent = n; }
    const k = JSON.stringify(d.k) || ''; if (k !== this.key) { this.key = k; this.look = openLook(d.k); this.tag.style.setProperty('--c', CLOTH[this.look.cape]); if (this.av?.mesh) this.av.setLook(this.look); if (this.boat) dressBoat(this.boat.root, this.boat.sail, this.look.sail); }
    const at = t + this.off, last = this.buf[this.buf.length - 1], p = d.p, s = d.s; if (Array.isArray(p) && Array.isArray(s) && (!last || at > last.at)) {
      const S = { at, x: num(p[0], -420, 420), y: num(p[1], -80, 320), z: num(p[2], -420, 420), yaw: num(p[3], -1e5, 1e5), st: STATES[idx(s[0], STATES.length)], sp: num(s[1], 0, 60), vy: num(s[2], -60, 60), turn: num(s[3], -2, 2), pitch: num(s[4], -2, 2), emo: EMO[idx(s[5], EMO.length)], fl: idx(s[6], 256), tug: num(s[7], 0, 2), reel: num(s[8], 0, 1), m: this.mount(d.m), r: Array.isArray(d.r) ? [num(d.r[0], -420, 420), num(d.r[1], -80, 320), num(d.r[2], -420, 420)] : null, a: Array.isArray(d.a) ? [real(d.a[0]), idx(d.a[1], ACTS.length), num(d.a[2], .05, 3)] : null };
      if (S.st === 'swim') S.y += g.sea.surface(S.x, S.z); // waves differ a little from screen to screen, so swimmers are placed on ours
      if (last) { const gap = at - last.at, want = clamp(gap + (now - at) + .04, .12, .45); if (gap < .2) this.lag = lerp(this.lag, want, want > this.lag ? .3 : .02); } this.buf.push(S); if (this.buf.length > 40) this.buf.shift();
    }
    this.A = typeof d.w === 'number' && d.w >= 0 && d.w < 1e8 ? d.w : null; this.aAt = at; this.data = d;
    const q = Array.isArray(d.q) ? d.q.slice(0, 12).filter(m => Array.isArray(m) && real(m[0], -1) > this.seen) : []; if (!q.length) return; this.seen = q.reduce((a, m) => Math.max(a, m[0]), this.seen); if (first) return; // what was said before we met is not for us
    for (const m of q) if (!this.mute && (m[2] === 0 || m[2] === this.net.me)) this.net.hear(this, m[1], m.slice(3));
  }
  mount(m) {
    if (!Array.isArray(m)) return null; const g = this.g, n = (i, lo, hi) => num(m[i], lo, hi), k = m[0], x = n(1, -420, 420), z = n(3, -420, 420);
    if (k === 1) return { k, v: [x, n(2, -40, 60) + (m[9] ? g.sea.surface(x, z) : g.ground.at(x, z)), z, n(4, -1e5, 1e5), n(5, -2, 2), n(6, -2, 2), n(7, -2, 2), n(8, -30, 40)] }; if (k === 2) return { k, v: [x, n(2, -80, 320), z, n(4, -1e5, 1e5), n(5, -1e5, 1e5), n(6, -40, 40), n(7, -40, 40), n(8, -2, 2)] };
    if (k === 3) return { k, i: idx(m[1], 3) }; if (k === 4 && typeof m[1] === 'string') return { k, of: m[1].slice(0, 64), i: idx(m[2], 2) }; return null;
  }

  // ---- where they are now ----
  move(dt, now) {
    const B = this.buf; if (!B.length) return; const T = now - this.lag; while (B.length > 2 && B[1].at <= T) B.shift(); const a = B[0], b = B[1] || a, L = b.at - a.at; let u = b === a ? 1 : clamp((T - a.at) / L); const jump = b !== a && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 14; if (jump) u = u < 1 ? 0 : 1; const S = this.S = u < 1 ? a : b, late = T - b.at, run = u === 1 && b !== a && !jump && late > 0 ? Math.min(late, .22) / L : 0, w = u + run, mix = (p, q) => p + (q - p) * w, ang = (p, q) => p + wrapAngle(q - p) * w;
    const x = mix(a.x, b.x), y = lerp(a.y, b.y, u), z = mix(a.z, b.z); if (dt > 0) { const k = 1 - Math.exp(-12 * dt); if (jump || this.pos.y < -98) this.vel.set(0, 0, 0); else { this.vel.x += ((x - this.pos.x) / dt - this.vel.x) * k; this.vel.y += ((y - this.pos.y) / dt - this.vel.y) * k; this.vel.z += ((z - this.pos.z) / dt - this.vel.z) * k; } } if (jump && this.pos.distanceTo(_v.set(x, y, z)) > 10) this.g.fx.sparkle(x, y + 1, z, 14, '#dff9ff', 3); this.pos.set(x, y, z); this.yaw = ang(a.yaw, b.yaw);
    this.still = late > .6; this.sp = this.still ? 0 : lerp(a.sp, b.sp, u); this.vy = lerp(a.vy, b.vy, u); this.turn = lerp(a.turn, b.turn, u); this.pitch = lerp(a.pitch, b.pitch, u);
    const m = S.m; if (m?.v) { const n = (a.m?.k === m.k ? a : S).m.v, q = (b.m?.k === m.k ? b : S).m.v; this.mv = { k: m.k, v: n.map((v, i) => (i === 3 || m.k === 2 && i === 4 ? ang(v, q[i]) : mix(v, q[i]))) }; } else this.mv = null;
    this.steer(dt);
  }
  // Their boat or their crab
  steer(dt) {
    const g = this.g, M = this.mv, k = M?.k, v = M?.v; if (this.boat) this.boat.root.visible = k === 1; if (this.crab && k !== 2) this.crab.show(false); if (!M) return;
    if (k === 1) {
      if (!this.boat) { const root = new THREE.Group(), sail = new THREE.Group(); root.rotation.order = 'YXZ'; sail.position.set(0, 0, .55); dressBoat(root, sail, this.look.sail); g.scene.add(root); this.boat = { root, sail }; } const { root, sail } = this.boat; root.position.set(v[0], v[1], v[2]); root.rotation.set(v[4], v[3], v[5]); sail.rotation.y = v[6]; sail.scale.x = 1 + clamp(v[7] / 15) * .6; this.rot.copy(root.rotation); this.at.copy(root.position);
      if (v[7] > 4 && Math.random() < dt * 20) { const S = Math.sin(v[3]), C = Math.cos(v[3]), w = g.sea.surface(v[0], v[2]); if (Math.abs(w - v[1]) < 1) g.fx.add(v[0] - S * 2, w + .05, v[2] - C * 2, { shape: 'puff', flat: 1, size: .4, grow: 1, life: 1.3, color: '#fff', a: .4 }); }
    } else { if (!this.crab) { this.crab = new CrabBody(g, { size: 2.25, color: CRABS[this.h % CRABS.length], belly: '#ffe0b5', stand: .60 }); saddle(this.crab); } const c = this.crab; c.show(true); c.update(dt, v[0], v[1], v[2], v[3], v[5], v[6], { roll: clamp(Math.hypot(v[5], v[6]) * .012, 0, .16) + v[7] * .1 }); this.at.set(v[0], v[1], v[2]); this.top1 = v[1] + (c.hgt + c.bob.x) * c.s + .76; }
  }
  // A place to sit with them, or null when they are not on anything
  seat(i, out) { const M = this.mv; if (!M) return null; return M.k === 1 ? boatSeat(this.at, this.rot, i, out) : crabSeat(this.at.x, this.top1, this.at.z, M.v[4], i, out); }

  // ---- drawing them ----
  draw(dt) {
    const g = this.g, S = this.S; if (!S) return; const m = S.m, p = this.pos; let st = S.st, y = p.y, yaw = this.yaw, sp = this.sp, turn = this.turn;
    if (m) { const M = this.mv; let q = null; if (M) { q = this.seat(-1, _q); yaw = M.k === 1 ? M.v[3] : M.v[4]; sp = M.k === 1 ? M.v[7] : Math.hypot(M.v[5], M.v[6]); turn = M.k === 2 ? M.v[7] : turn; } else if (m.k === 3) { const w = g.critters.wd[m.i]; q = _q.set(0, 3.05 * w.s, 1.4 * w.s).applyEuler(_e.set(w.pitch || 0, w.yaw, 0)).add(_v.set(w.x, w.y, w.z)); yaw = w.yaw; } else if (m.k === 4) { const o = this.net.peers.get(m.of), H = m.of === this.net.me ? this.net.mine() : null; if (H) { q = H.k === 1 ? boatSeat(H.p, H.rot, m.i, _q) : crabSeat(H.p.x, H.top, H.p.z, H.yaw, m.i, _q); yaw = H.yaw; sp = H.sp; } else if (o?.mv) { q = o.seat(m.i, _q); yaw = o.mv.k === 1 ? o.mv.v[3] : o.mv.v[4]; sp = 6; } } if (q) p.copy(q); y = p.y; }
    else if (this.still && !['idle', 'sit', 'swim', 'fish'].includes(st)) { st = 'idle'; sp = 0; y = Math.max(y, g.floorAt(p.x, p.z, y + 1)); }
    const C = g.cam.position, d = Math.hypot(p.x - C.x, p.y - C.y, p.z - C.z); this.d = d; const see = d < 125 && !this.mute; if (see && !this.av && this.net.mayBuild(d)) { this.av = new Avatar(g.scene, this.look, { staff: 1, beat: this.h, clock: () => this.net.A, floor: (x, z, m) => g.floorAt(x, z, m) }); this.av.show(false); this.vis = false; } const av = this.av; if (!av) return; if (d > 160) return this.strip();
    if (see !== this.vis) { this.vis = see; av.show(see); } this.acc += dt; this.fr++; if (!see) { if (this.head) this.head.visible = false; return; }
    if (S.a && S.a[0] !== this.actN) { if (this.actN !== undefined && this.actN !== null) av.play(ACTS[S.a[1]], S.a[2]); this.actN = S.a[0]; } if (d > 30 && !(m && d < 70) && this.fr % (d > 60 ? 4 : 2)) return;
    const w = g.sea.surface(p.x, p.z); av.feel(S.emo || null); av.mood = this.has('joy') ? 'joy' : null; av.under = !m && w > y + 1.15 && st !== 'swim'; if (st === 'swim') av.wet = 1; const near = g.player.pos.distanceTo(p) < 5 && (st === 'idle' || st === 'sit'); av.lookAt = near ? _t.copy(g.player.pos).setY(g.player.pos.y + 1.45) : null; av.talk = this.net.now() - this.said < 1.6;
    if (S.r) this.tip.lerp(_v.set(...S.r), S.st === 'fish' ? 1 : this.roped ? 1 - Math.exp(-30 * this.acc) : 1); this.roped = !!S.r; const fishing = st === 'fish'; av.update(Math.min(this.acc, .1), p.x, y, p.z, yaw, { state: st, speed: sp, vy: this.vy, turn, pitch: this.pitch, tug: S.tug, reel: S.reel, rope: S.r && !fishing ? this.tip : null }); this.acc = 0; const hd = av.headPos(_h), f = 1 - Math.exp(-7 * dt); this.tx = lerp(this.tx, hd.x - p.x, f); this.tz = lerp(this.tz, hd.z - p.z, f); this.top = lerp(this.top, hd.y - p.y, f);
    const has = this.has('hook'); av.hookG.visible = has; av.crescent.visible = !(S.r && !fishing); if (!this.head) { this.head = new THREE.Mesh(g.hook.head.geometry, g.hook.head.material); g.scene.add(this.head); } this.head.visible = !!S.r && !fishing;
    if (S.r) { const a = av.ropePos(_h), b = this.tip, n = 6, sag = fishing ? .8 : .04; let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= n; i++) { const u = i / n, X = lerp(a.x, b.x, u), Y = lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * sag, Z = lerp(a.z, b.z, u); g.glow.put(px, py, pz, X, Y, Z, fishing ? .010 : .022, fishing ? '#fff3cf' : '#ffeebb'); px = X; py = Y; pz = Z; } if (!fishing) { this.head.position.copy(b); this.head.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0); } }
  }
  strip() { this.av?.dispose(); this.av = null; if (this.head) this.head.visible = false; }
  // Their name, and what they just said, over their head
  label(W, H) {
    const c = this.g.cam, d = this.d ?? 1e9, t = this.tag, talk = this.net.now() - this.said < 5.5; if (!talk && !this.bub.hidden) this.bub.hidden = true; const far = talk ? 90 : 60; if (!this.S || d > far || this.mute) { if (!t.hidden) t.hidden = true; return; }
    const v = _v.set(this.pos.x + this.tx, this.pos.y + this.top + .42 + d * .012, this.pos.z + this.tz).project(c); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { if (!t.hidden) t.hidden = true; return; } t.hidden = false; const bw = talk ? Math.min(119, W * .28 + 4) : 0; t.style.transform = `translate(${clamp((v.x * .5 + .5) * W, bw, W - bw).toFixed(1)}px,${((-v.y * .5 + .5) * H).toFixed(1)}px)`; t.style.opacity = (talk ? 1 : smooth(60, 34, d) * (this.away ? .5 : 1)).toFixed(2); t.classList.toggle('busy', this.has('busy')); t.classList.toggle('away', this.away); t.classList.toggle('bare', !this.av);
  }
  say(text) { this.said = this.net.now(); this.bub.textContent = text; this.bub.hidden = false; }
  drop() { this.av?.dispose(); this.av = null; if (this.boat) this.g.scene.remove(this.boat.root); this.crab?.dispose(); if (this.head) this.g.scene.remove(this.head); this.tag.remove(); for (const f of this.foes.values()) f.drop(); this.foes.clear(); }
}
