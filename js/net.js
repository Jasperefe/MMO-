// Playing together. Each player shares one small object about themselves a dozen times a second and reads everybody else's:
// where they stand, what they ride, and the last few things they said or did. No server decides anything.
import * as THREE from 'three';
import { CYCLE, LEN } from './tide.js';
import { Other, STATES, ACTS, EMO, FLAG, num, idx, packLook, cleanName, cleanText } from './others.js';
import { QF } from './avatar.js';
import { FISH, RELICS } from './things.js';
import { LENSES } from './story.js';
import { clamp, damp } from './core.js';

export const PHRASES = ['Over here!', 'Nice one!', 'Race me?', 'The sea is coming!', 'Thank you!'];
const c2 = v => Math.round(v * 100) / 100, _v = new THREE.Vector3();
const LK = Object.keys(LENSES);

export class Net {
  constructor(g) { this.g = g; this.room = null; this.live = false; this.on = false; this.me = ''; this.peers = new Map(); this.A = 0; this.synced = false; this.seq = 0; this.out = []; this.acc = 0; this.name = cleanName(g.opt.name); this.drawn = 0; this.parts = []; this.sent = ''; }
  now() { return performance.now() / 1000; }

  // The game is whole without this. It lights up for people who may join the others here.
  async light() {
    let r = null; try { r = await window.claude?.use?.('room'); } catch { } if (!r) return; this.room = r; const ui = () => this.g.ui?.withMe?.(), end = () => { this.live = false; this.room = null; if (this.on) this.leave(true); ui(); };
    try { r.onConnection(v => { this.live = !!v; this.lost = v ? 0 : this.now(); if (v && this.told) { this.told = false; if (this.on) this.g.ui.toast('Connected again', 'good'); } ui(); }, end); r.onPeers(() => { if (this.g.mode === 'title') ui(); }, () => { }); } catch { }
  }
  // Names of the people playing right now, whether or not we have joined them
  here() { if (this.on) return [...this.peers.values()].filter(o => !o.away).map(o => o.name); const L = this.room?.peers?.() || []; return L.filter(p => !p.sameTab && p.kind === 'viewer' && p.presence?.v === 1 && Date.now() - p.updatedAt < 60000).map(p => cleanName(p.presence.n) || 'Somebody'); }

  join() { const g = this.g; if (!this.room || this.on) return false; this.on = true; this.t0 = this.last = this.now(); this.synced = false; this.held = 0; this.was = false; this.A = g.tide.abs; this.greet = this.t0 + 2.5; this.read(this.t0); this.clock(0, this.t0); g.ui.withMe(); return true; }
  leave(cut) { const g = this.g; if (!this.on) return; this.on = false; if (g.player.mount?.kind === 'seat') g.dismount(); if (!cut && this.room) { const d = {}; for (const k of Object.keys(this.keys || {})) d[k] = null; this.room.presence(d).catch(() => { }); } for (const o of this.peers.values()) o.drop(); this.peers.clear(); this.drawn = 0; this.out = []; for (const p of this.parts) p.left?.(); g.ui.withMe(); if (cut) g.ui.toast('The connection closed. You are playing alone again.', 'info'); }

  // ---- the sea is the same for everybody ----
  // A counts seconds since the first tide and only moves forward. Whoever is furthest ahead is right, so ringing the bell is just a jump ahead.
  clock(dt, now) {
    const g = this.g, quick = g.mode === 'cine' && g.tide.speed > 1 ? g.tide.speed : 1; this.A += dt * quick; let top = -1, lead = this.me || '~', la = null; for (const o of this.peers.values()) { if (o.A == null || o.mute || now - o.heard > 3) continue; const a = o.A + now - o.aAt; if (a > top) top = a; if (Math.abs(a - this.A) < .7 && o.id < lead) { lead = o.id; la = a; } }
    if (!this.synced) { if (top >= 0) { this.A = top; this.synced = true; } else if (now - this.t0 > 1.2) this.synced = true; return; }
    const e = top - this.A; if (e > 8) this.A = top; else if (e > .5) this.A += clamp(e * 2, .5, 3) * dt; else if (la != null) this.A += clamp((la - this.A) * .6, -.25, .25) * dt;
  }
  // Story moments happen in your own time; everything else follows the shared sea
  follow(now) {
    const g = this.g, T = g.tide, ok = this.synced && g.save.step >= 3 && !T.held && g.fin == null && !g.party && !(g.mode === 'cine' && T.speed !== 1); if (ok && !this.was) { const t = this.A % CYCLE, p = t < LEN[0] ? 0 : t < LEN[0] + LEN[1] ? 1 : t < CYCLE - LEN[3] ? 2 : 3; if (p !== T.phase && now - this.t0 > 1) { if (!this.held) { this.held = now + .4; g.ui.fade(1); setTimeout(() => g.ui.fade(0), 520); } if (now < this.held) return false; } } this.held = 0; this.was = ok; return ok;
  }
  rang(first) {
    if (!this.on) return; const T = this.g.tide, k = Math.floor(this.A / CYCLE), t = this.A - k * CYCLE; if (!first) this.A = Math.max(this.A, k * CYCLE + (T.phase === 1 ? LEN[0] : LEN[0] + LEN[1] + LEN[2]));
    else if (t < LEN[0]) this.A = k * CYCLE + LEN[0]; else if (t > CYCLE - LEN[3] - 60) this.A = (k + 1) * CYCLE + LEN[0]; else return; this.synced = true; this.say('bell', 0, first ? 1 : 0);
  }

  // ---- reading and sending ----
  read(now) {
    const g = this.g; for (const o of this.peers.values()) o.here = false; for (const p of this.room?.peers?.() || []) {
      if (p.sameTab) { this.me = p.peer; continue; } const d = p.presence; if (p.kind !== 'viewer' || !d || d.v !== 1) continue; let o = this.peers.get(p.peer); if (!o) { if (this.peers.size >= 40 || Date.now() - p.updatedAt > 120000) continue; o = new Other(this, p.peer); this.peers.set(p.peer, o); } o.here = true; o.gone = 0; if (d !== o.data) { const first = !o.data; o.take(d, now); if (first && now > this.greet) { g.ui.toast(`${o.name} is here`, 'good'); g.audio.chirp?.(1.2); } if (first) g.ui.withMe(); for (const q of this.parts) q.take?.(o, d, now); }
    }
    for (const [id, o] of this.peers) { if (o.here && now - o.heard < 150) continue; if (!o.gone) o.gone = now; else if (now - o.gone > 2.5) { this.peers.delete(id); o.drop(); for (const q of this.parts) q.gone?.(o); if (!this.lost) g.ui.toast(`${o.name} went home`, 'info'); g.ui.withMe(); } }
  }
  say(kind, to, ...a) { if (!this.on) return; this.out.push({ t: this.now() + 1.7, m: [++this.seq, kind, to || 0, ...a] }); if (this.out.length > 10) this.out.shift(); this.acc = 9; }
  mount() {
    const g = this.g, m = g.player.mount; if (!m) return null; if (m.kind === 'boat') { const p = m.pos, r = m.root.rotation; return [1, c2(p.x), c2(p.y - (m.afloat ? g.sea.surface(p.x, p.z) : g.ground.at(p.x, p.z))), c2(p.z), c2(m.yaw), c2(r.x), c2(r.z), c2(m.trim), c2(m.speed), m.afloat ? 1 : 0]; }
    if (m.kind === 'crab') { const p = m.pos; return [2, c2(p.x), c2(p.y + m.off), c2(p.z), c2(m.yaw), c2(m.dir), c2(m.vel.x), c2(m.vel.z), c2(m.turn)]; } if (m.kind === 'whale') return [3, m.i || 0]; if (m.kind === 'seat') return [4, m.of, m.i]; return null;
  }
  mine() { const g = this.g, m = g.player.mount; if (m?.kind === 'boat') return { k: 1, p: m.root.position, rot: m.root.rotation, yaw: m.yaw, sp: m.speed }; if (m?.kind === 'crab') return { k: 2, p: m.pos, top: m.pos.y + m.off + (m.b.hgt + m.b.bob.x) * m.b.s + .76, yaw: m.dir, sp: m.speed }; return null; }
  send(now) {
    const g = this.g, p = g.player, w = p.view; if (!w || !this.room) return; const st = w.state, y = st === 'swim' ? w.y - g.sea.surface(w.x, w.z) : w.y, rope = g.fishing.on ? g.fishing.bob.position : w.rope, fl = (g.save.flags.hook ? FLAG.hook : 0) | (g.held || g.party ? FLAG.joy : 0) | (this.was ? FLAG.tide : 0) | (g.mode === 'menu' || g.mode === 'talk' ? FLAG.busy : 0) | (g.race.on ? FLAG.race : 0) | (g.save.flags.build ? FLAG.isle : 0); this.out = this.out.filter(o => o.t > now);
    const d = { v: 1, n: this.name || 'Somebody', k: packLook(g.save.look), t: Math.round(now * 1000), p: [c2(w.x), c2(y), c2(w.z), c2(w.yaw)], s: [STATES.indexOf(st), c2(w.speed), c2(w.vy), c2(clamp(w.turn || 0, -2, 2)), c2(w.pitch || 0), Math.max(0, EMO.indexOf(p.av.emote || '')), fl, c2(w.tug), c2(w.reel)], m: this.mount(), r: rope ? [c2(rope.x), c2(rope.y), c2(rope.z)] : null, a: p.av.played ? [p.av.played[0], ACTS.indexOf(p.av.played[1]), c2(p.av.played[2])] : null, w: this.synced ? c2(this.A) : null, q: this.out.length ? this.out.map(o => o.m) : null };
    for (const q of this.parts) q.give?.(d, now); while (this.out.length && JSON.stringify(d).length > 3800) { this.out.shift(); d.q = this.out.length ? this.out.map(o => o.m) : null; } this.keys = d; /* the room takes 4 KiB at most */ this.room.presence(d).catch(e => { this.err = e; });
  }

  // ---- every frame: read and move before the player moves, draw and send after ----
  before(dt) {
    const now = this.now(), real = clamp(now - this.last, 0, 3600); this.last = now; if (this.lost && !this.told && now - this.lost > 3) { this.told = true; this.g.ui.toast('Lost touch with the others. You can keep playing.', 'info'); } this.read(now); this.clock(real, now); for (const o of this.peers.values()) o.move(dt, now); for (const q of this.parts) q.before?.(dt, now);
  }
  after(dt) {
    const g = this.g, now = this.now(), P = g.player.pos, p = g.player; this.built = 0; let n = 0; const L = [...this.peers.values()]; for (const o of L) { o.draw(dt); if (o.av) n++; } this.drawn = n; this.swapT = (this.swapT || 0) - dt;
    if (n >= (QF.others || 10) && this.swapT <= 0) { let far = null, near = null; for (const o of L) if (o.S && !o.mute) { if (o.av) { if (!far || o.d > far.d) far = o; } else if (!near || o.d < near.d) near = o; } if (near && far && near.d * 1.3 + 3 < far.d) { far.strip(); this.drawn--; this.swapT = 1; } } /* a crowd: whoever is nearest gets a body, the rest are a light with a name */
    // People do not stand inside each other. Whoever is walking steps round; of two who stand still, only one moves, or they would chase each other's shadow.
    const walk = Math.hypot(p.vel.x, p.vel.z) > .6; if (!p.mount && !p.frozen && p.onGround && g.mode === 'play') for (const o of L) if (o.S && !o.S.m && !o.mute && (walk || this.me > o.id && o.sp < .3)) { const dx = P.x - o.pos.x, dz = P.z - o.pos.z, d = Math.hypot(dx, dz); if (d < .55 && Math.abs(P.y - o.pos.y) < 1) { const k = (.56 - d) * Math.min(1, dt * 12), a = d > .02 ? Math.atan2(dx, dz) : o.h; const nx = P.x + Math.sin(a) * k, nz = P.z + Math.cos(a) * k, ok = (x, z) => g.floorAt(x, z, P.y + .6) > P.y - .5; if (ok(nx, nz) && ok(nx + Math.sin(a) * .35, nz + Math.cos(a) * .35)) { P.x = nx; P.z = nz; } /* never over an edge */ } }
    for (const q of this.parts) q.after?.(dt, now); const w = p.view, key = w ? `${c2(w.x)},${c2(w.y)},${c2(w.z)},${c2(w.yaw)},${w.state},${g.mode},${p.av.emote}` : ''; this.acc += dt; if (this.acc >= (key !== this.sent || this.out.length || w?.rope || this.hot ? .07 : .25)) { this.acc = 0; this.sent = key; this.send(now); }
  }
  labels() { const W = innerWidth, H = innerHeight; for (const o of this.peers.values()) o.label(W, H); }
  // Dress one newcomer a frame, and never more people than this computer can carry
  mayBuild(d) { if (this.built || d > 95) return false; if (this.drawn >= (QF.others || 10)) return false; this.built = 1; this.drawn++; return true; }

  // ---- what others tell us ----
  hear(o, kind, a) {
    const g = this.g, now = this.now(), P = g.player.pos, S = o.name; for (const q of this.parts) if (q.hear?.(o, kind, a, now)) return; const talk = t => { if (now - (o.talk1 || -9) < .4 || !t) return; o.talk1 = now; o.say(t); g.ui.log(S, t); g.audio.voice(o.h % 9); g.audio.blip(); };
    if (kind === 'say') talk(PHRASES[idx(a[0], PHRASES.length)]); else if (kind === 'chat') talk(cleanText(a[0])); else if (kind === 'bell') { if (!this.was && now - this.t0 < 1) return; g.audio.moonBell(); g.places.moonS.v += 5; g.ui.toast(a[0] ? `${S} rang the Moon Bell for the first time` : `${S} rang the bell`, 'info'); }
    else if (kind === 'pull') this.pulled(o, num(a[0], -420, 420), num(a[1], -80, 320), num(a[2], -420, 420), now);
    else if (kind === 'isle?') { if (now - (o.isleT || -9) > 2) { o.isleT = now; this.say('isle', o.id, g.places.pack()); } } else if (kind === 'isle') { if (g.mode === 'play' || g.mode === 'menu') g.places.visit(a[0], o); }
    else if (kind === 'news') { const k = a[0], v = a[1]; let t = ''; if (k === 'fish') { const f = FISH.find(f => f.id === v); if (f) t = `${S} caught a ${f.name}`; } else if (k === 'relic') { const r = RELICS.find(r => r.id === v); if (r) t = `${S} found ${r.name}`; } else if (k === 'lens') { const l = LENSES[LK[idx(v, LK.length)]]; t = `${S} has the ${l.name}`; } else if (k === 'lamp') t = `${S} lit the lamp`; else if (k === 'swept') t = `The sea got ${S}`; if (t) g.ui.toast(t, 'info'); }
  }
  // Hook a friend and they come to you
  pull(o) { const g = this.g, P = g.player.pos; g.player.av.play('tug', .36); g.audio.tug(); this.say('pull', o.id, c2(P.x), c2(P.y), c2(P.z)); }
  pulled(o, x, y, z, now) {
    const g = this.g, p = g.player, P = p.pos; if (g.opt.pull === 0 || g.mode !== 'play' || p.frozen || p.mount || p.fish || g.race.on || ['zip', 'swept', 'dive'].includes(p.state) || now - (this.pullT || -9) < 1.1) return; let dx = x - P.x, dz = z - P.z; const d = Math.hypot(dx, dz); if (d > 45 || d < 1.6) return; this.pullT = now; const k = (d - 1.4) / d; dx *= k; dz *= k;
    const T = clamp(d / 17, .42, 1.15), dy = clamp(y + .3 - P.y, -30, 22); p.sit = false; p.vel.set(dx / T, dy / T + 12.2 * T, dz / T); p.flung = T; p.state = 'air'; p.onGround = false; p.airT = .2; p.coyote = 0; p.yaw = Math.atan2(dx, dz); p.av.sq.x = 1.2; g.audio.fling(); g.fx.ringPulse(P.x, P.y + .3, P.z, '#d8f9ff', 1); g.ui.toast(`${o.name} pulled you over`, 'info');
  }
  hooks(P, out) { for (const o of this.peers.values()) { const s = o.S; if (!s || s.m || o.mute || o.still || o.has('race') || Math.abs(o.pos.x - P.x) > 30 || Math.abs(o.pos.z - P.z) > 30 || o.pos.distanceTo(P) < 5 || ['dive', 'swept', 'zip'].includes(s.st)) continue; out.push(o.hook); } }

  // ---- riding along ----
  free(o) { const n = o.mv.k === 1 ? 2 : 1, used = new Set(); for (const q of this.peers.values()) if (q.S?.m?.k === 4 && q.S.m.of === o.id) used.add(q.S.m.i); for (let i = 0; i < n; i++) if (!used.has(i)) return i; return -1; }
  rideable(P) { let b = null, bd = 4.4; for (const o of this.peers.values()) { if (!o.mv || o.mute || o.has('race')) continue; const d = Math.hypot(o.at.x - P.x, o.at.z - P.z); if (d < bd && Math.abs(o.at.y - P.y) < 4.5 && this.free(o) >= 0) { bd = d; b = o; } } return b; }
  board(o) {
    const g = this.g, net = this, i = this.free(o); if (i < 0) return; const boat = o.mv.k === 1, m = { kind: 'seat', of: o.id, i, pose: boat ? 'bench' : 'ride', camD: boat ? 9.4 : 7.6, camH: 2.2, speed: 0, turn: 0, yaw: 0, dir: 0, pos: o.at.clone(), vel: new THREE.Vector3(), drive(dt, mx, my, live, jump) {
      const p = g.player, q = net.peers.get(o.id) === o && o.mv ? o.seat(i, _v) : null; if (!q) { g.dismount(true); p.vel.set(0, 4, 0); return; } const M = o.mv.v; p.pos.copy(q); m.pos.copy(o.at); m.yaw = m.dir = boat ? M[3] : M[4]; m.vel.copy(o.vel); m.speed = Math.hypot(o.vel.x, o.vel.z); m.turn = boat ? 0 : M[7]; p.vel.copy(o.vel); p.yaw = m.yaw; p.onGround = true; p.breath = 1; if (jump) { g.dismount(true); p.vel.y = 9; p.flung = .4; g.audio.jump(); }
    } }; g.ride(m); g.stat('rides');
  }
  // Stand beside a friend, or sit down with them
  goTo(o) {
    const g = this.g; if (g.race.on || g.boss.fighting) return g.ui.toast('Not right now', 'bad'); if (!o.S || o.away) return g.ui.toast(`${o.name} is not answering`, 'info'); g.ui.close(); g.fadeDo(() => { g.dismount(true); if (o.mv && this.free(o) >= 0) return this.board(o); const Q = o.pos; for (let i = 0; i < 24; i++) { const a = i * 2.4 + o.yaw, r = 1.3 + i * .12, x = Q.x + Math.sin(a) * r, z = Q.z + Math.cos(a) * r, y = g.floorAt(x, z, Q.y + 1.2); if (Math.abs(y - Q.y) < 1.4 && !g.solids.inside(x, y + .7, z)) { g.player.place(x, z, Math.atan2(Q.x - x, Q.z - z), y); break; } if (i === 23) g.player.place(Q.x, Q.z, o.yaw, Q.y + .2); } g.rig.yaw = g.player.yaw; g.audio.light(); });
  }
}
