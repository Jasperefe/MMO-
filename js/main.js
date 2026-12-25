// Starts the game, owns the save, and runs one frame after another.
import * as THREE from 'three';
import { Pace } from './pace.js';
import { Ground, N, PLACES, ISLES, regionName, isleAt } from './world.js';
import { Tide, HI, LO } from './tide.js';
import { U, Air, makeTextures } from './gfx.js';
import { makeSky } from './sky.js';
import { makeWater, makePool, Sea } from './water.js';
import { makeTerrain } from './terrain.js';
import { Flora, makeGrass } from './flora.js';
import { buildProps, PAL } from './props.js';
import { Solids } from './solids.js';
import { Post } from './post.js';
import { Fx, Limbs, Glass } from './fx.js';
import { shade } from './shade.js';
import { Input } from './input.js';
import { Rig } from './rig.js';
import { Player } from './player.js';
import { Hook } from './hook.js';
import { LOOK0, crescent, QF } from './avatar.js';
import { Levels, LEVELS } from './levels.js';
import { Portal } from './portal.js';
import './menus.js';
import './mend.js';
import { loadCast } from './cast.js';
import { Clatter, Urchin } from './crab.js';
import { Boss } from './boss.js';
import { Boat, Mount } from './vehicles.js';
import { Critters } from './life.js';
import { Digs, Chests, Fishing, Race, Places } from './activities.js';
import { Folk, LENSES, BAG } from './story.js';
import { RELICS } from './things.js';
import { Audio } from './audio.js';
import { UI, icon } from './ui.js';
import { Net } from './net.js';
import { Haul } from './haul.js';
import { Help } from './help.js';
import { Pearl, TEAM } from './pearl.js';
import { model } from './kit.js';
import { solidMat } from './flora.js';
import { WORLDS } from './worlds.js';
import { Powers } from './powers.js';
import { TAU, clamp, damp, lerp, smooth, wrapAngle, pick } from './core.js';

const KEY = 'wsts-1', OPT = 'wsts-options';
// saves made under the game's first name move over
try { for (const [n, o] of [[KEY, 'moonpull-1'], [OPT, 'moonpull-options']]) { const v = localStorage.getItem(o); if (v != null && localStorage.getItem(n) == null) localStorage.setItem(n, v); } } catch { /* no storage here */ }
const fresh = () => ({ v: 1, step: 0, lv: { at: 1, done: {}, v: 2 }, bag: 0, bank: 0, total: 0, tides: 0, look: { ...LOOK0, sail: 0 }, up: { rope: 0, bag: 0, boots: 0, hearts: 0, strength: 0, fins: 0, lungs: 0, lure: 0, boat: 0 }, flags: {}, relics: [], fish: {}, lenses: {}, best: {}, ghost: {}, chests: {}, build: [], lit: [], hats: [], sails: [], stats: {}, tips: {}, track: null, digN: 0 });
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
const QUAL = { low: { trees: -1e9, plants: .45, grass: 9000, grassSpan: 34, far: .62, shadow: 1024, msaa: 0, rays: false, px: 1, lod: .6, water: .72, light: false, folk: { near: 1, npcCloth: 8, max: 9, others: 5 } }, med: { trees: 22, plants: .8, grass: 30000, grassSpan: 42, far: .9, shadow: 2048, msaa: 2, rays: true, px: 1.25, lod: .85, water: .9, light: true, folk: { near: 0, npcCloth: 12, max: 14, others: 9 } }, high: { trees: 60, plants: 1, grass: 56000, grassSpan: 48, far: 1.15, shadow: 2048, msaa: 4, rays: true, px: 1.75, lod: 1.15, water: 1, light: true, folk: { near: 0, npcCloth: 18, max: 17, others: 14 } } };

// a phone screen needs fewer blades of grass for the same picture
const HAND = { high: { trees: 34, plants: .8, grass: 20000, grassSpan: 40, far: 1, light: false, folk: { near: 0, npcCloth: 13, max: 13, others: 9 } }, med: { trees: 16, plants: .8, grass: 15000, grassSpan: 40, light: false }, low: { plants: .8, grass: 9000, grassSpan: 40 } };
class Game {
  constructor(canvas) {
    this.canvas = canvas; this.mode = 'title'; this.time = 0; this.foes = []; this.heat = 0; this.jam = 0; this.opt = { sfx: .9, music: .7, sens: 1, q: 'auto', shake: 1, pull: 1, guide: 1, name: '', ...(store.get(OPT) || {}) }; const s = store.get(KEY) || window.claude?.hot?.data?.save; this.save = this.fill(s); this.had = !!s && (s.step > 0 || s.lv?.at > 1); this.stop = 0; this.slow = 0; this.region = ''; this.saveT = 0; this.shoreD = 20; this.spawnT = 4; this.fallT = 0; this.portal = new Portal(this); // first of all, so an advert is ready when somebody presses Play
   
  }
  fill(s) { const f = fresh(); if (!s || s.v !== 1) return f; const o = { ...f, ...s }; for (const k of ['look', 'up', 'flags', 'fish', 'lenses', 'best', 'ghost', 'chests', 'stats', 'tips']) o[k] = { ...f[k], ...(s[k] || {}) }; if (s.lv?.at > 0) { o.lv = { ...s.lv, at: Math.floor(s.lv.at), done: { ...(s.lv.done || {}) } }; if (!s.lv.v) { const d = {}; for (const k in o.lv.done) d[k > 24 ? +k + 976 : k] = o.lv.done[k]; o.lv.done = d; o.lv.tr = Math.max(1, o.lv.at - 24); o.lv.at = Math.min(25, o.lv.at); } o.lv.v = 2; } else { const st = s.step || 0; let at = 6; for (const [k, n] of [['race', 11], ['wind', 12], ['deep', 19], ['bells', 21], ['salt', 24]]) { if (!o.lenses[k]) break; at = n; } o.lv = { at: st >= 7 || o.flags.lamp ? 25 : st >= 5 ? at : Math.max(1, Math.min(3, st)), done: {}, v: 2 }; } return o; } // a save from before there were levels keeps what it had
  saveOpt() { store.set(OPT, this.opt); }
  persist() { this.dirty = true; }
  flush() { if (!this.dirty || this.mode === 'title') return; this.dirty = false; this.save.at = Date.now(); store.set(KEY, this.save); this.cloud?.(this.save); }
  // The device took the graphics away (another app wanted them, or the phone slept). Save, say so, and load again: the start screen carries on at the same level.
  gone() {
    if (this.lost) return; this.lost = true; this.dirty = true; this.flush(); this.wait('lost', true); let n = 0; try { const [k, at] = JSON.parse(sessionStorage.getItem('wsts-lost') || '[0,0]'); n = Date.now() - at < 180e3 ? k + 1 : 1; sessionStorage.setItem('wsts-lost', JSON.stringify([n, Date.now()])); } catch { n = 9; }
    if (n > 2) return this.panel('The picture is gone', 'Your device needs its graphics for something else. Close other apps or tabs, then start again.'); this.panel('The picture is gone for a moment', 'Your device needed its graphics for something else. The game is loading again.', true); const go = () => { if (!document.hidden) setTimeout(() => location.reload(), 1400); else document.addEventListener('visibilitychange', go, { once: true }); }; go();
  }
  panel(a, b, quiet) { const L = document.getElementById('lost'), [h, t, k] = L.children; h.textContent = a; t.textContent = b; k.hidden = !!quiet; k.onclick = () => location.reload(); L.hidden = false; if (!quiet) k.focus(); }
  wipe() { this.dirty = false; store.del(KEY); store.set(KEY + '-wiped', Date.now()); this.cloud?.(null); this.save = fresh(); this.dirty = false; location.reload(); }

  async boot(bar) {
    const tick = (v, t) => { bar(v, t); return new Promise(r => setTimeout(r, 0)); }; const coarse = matchMedia('(pointer: coarse)').matches; const cast = loadCast(); cast.catch(() => { }); this.coarse = coarse; delete this.opt.rung; this.pace = this.newPace(); const [qn, px] = this.pace.rung, q = this.q = this.qual(qn); this.qn = qn; this.px = px;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__test }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; this.canvas.addEventListener('webglcontextlost', () => this.gone());
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .12, 2400); await tick(.04, 'Looking under the islands');
    const G = this.ground = new Ground(); let p = 0; while (p < 1) { p = G.build(48); await tick(.04 + p * .40, 'Looking under the islands'); } makeTextures(G, Math.min(8, r.capabilities.getMaxAnisotropy())); await tick(.48, 'Asking the moon. The moon says nothing');
    this.tide = new Tide(); this.sea = new Sea(this.tide, G); this.air = new Air(this.scene); this.air.sun.shadow.mapSize.set(q.shadow, q.shadow); this.solids = new Solids(); this.sky = makeSky(); this.water = makeWater(q.water); this.land = makeTerrain(G); this.scene.add(this.sky, this.water, this.land, shade.m); await tick(.56, 'Checking behind the reef');
    this.live = buildProps(this.scene, G, this.solids); await tick(.68, 'Checking behind the reef'); this.flora = new Flora(this.scene, G, this.solids, q); this.grass = makeGrass(q); if (this.grass) this.scene.add(this.grass); await tick(.80, 'Questioning the crabs');
    const c = PLACES.crater, py = 28.35; this.scene.add(makePool(c.x, c.z, 9.4, py)); this.sea.pools.push({ x: c.x, z: c.z, r: 9.2, y: py });
    this.post = new Post(r, { msaa: q.msaa, rays: q.rays }); this.input = new Input(this.canvas); this.input.sens = this.opt.sens; this.fx = new Fx(this.scene); this.limbs = new Limbs(this.scene, 560); this.glow = new Limbs(this.scene, 360, 1.6); this.audio = new Audio(this); Object.assign(this.audio.vol, { sfx: this.opt.sfx, music: this.opt.music }); this.rig = new Rig(this);
    await tick(.82, 'Waking the villagers'); await cast; Object.assign(QF, q.folk); this.player = new Player(this); await tick(.84, 'Waking the villagers'); if (!q.light) this.scene.remove(this.player.light); this.glass = new Glass(this.scene, this); this.net = new Net(this); this.ui = new UI(this); document.getElementById('bagI').append(icon('glass', 22)); document.getElementById('jarI').append(icon('jar', 22)); await tick(.88, 'Questioning the crabs again');
    this.powers = new Powers(this); this.levels = new Levels(this); this.critters = new Critters(this); this.boat = new Boat(this); this.crab = new Mount(this); this.hook = new Hook(this); this.boss = new Boss(this); this.digs = new Digs(this); this.chests = new Chests(this); this.fishing = new Fishing(this); this.race = new Race(this); this.activities = this.places = new Places(this); this.haul = new Haul(this); this.help = new Help(this); this.pearl = new Pearl(this); this.net.parts.push(this.race, this.haul, this.help, this.pearl); this.folk = new Folk(this); this.makeLamp(); await this.folk.dress(v => tick(.88 + v * .09, 'Nobody has seen a thing')); await tick(.97, 'It is gone. All of it');
    this.applyUp(); this.player.hp = this.player.maxHp; this.ui.hearts(); this.ui.bag(); this.ui.bank(); this.ui.refresh(); U.uAurora.value = this.save.flags.lamp ? 1 : 0; addEventListener('resize', () => this.resize()); this.resize(); this.keysOn(); this.toTitle();
    r.compile(this.scene, this.cam); await tick(.99, 'It is gone. All of it'); if (!window.__test) await this.measure(); await tick(1, '');
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.flush(); this.audio.c?.suspend?.(); } else if (!this.halt) this.audio.c?.resume?.(); }); addEventListener('pagehide', () => { this.dirty = true; this.flush(); });
  }
  newPace() { return new Pace({ q: this.opt.q, d: devicePixelRatio || 1, start: this.first || 0 }); }
  qual(n) { return { ...QUAL[n], ...(this.coarse ? HAND[n] : {}) }; }
  setQuality() { this.first = 0; this.pace = this.newPace(); this.useRung(); }
  useRung() {
    const [n, px] = this.pace.rung; this.px = px; if (n === this.qn) return this.resize(); const q = this.qual(n), old = this.q; this.qn = n; this.q = Object.assign(this.flora.q, q, { plants: old.plants }); if (this.air.sun.shadow.mapSize.x !== q.shadow) { this.air.sun.shadow.mapSize.set(q.shadow, q.shadow); this.air.sun.shadow.map?.dispose(); this.air.sun.shadow.map = null; } if (this.grass) this.grass.geometry.instanceCount = Math.min(q.grass, this.grass.geometry.attributes.seed.count); this.post.opt = { msaa: q.msaa, rays: q.rays }; Object.assign(QF, q.folk); this.resize();
  }
  resize() { const d = devicePixelRatio || 1; if (Math.abs(d - this.pace.d) > .01) { this.pace = this.newPace(); return this.useRung(); } const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), px = this.px; this.renderer.setPixelRatio(px); this.renderer.setSize(w, h, false); this.post.size(Math.round(w * px), Math.round(h * px)); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  adapt(ms) { if (!document.hidden && this.pace.tick(ms)) this.useRung(); }
  // Draw the opening view a few times against the clock, so the game starts on the best picture this device can hold
  async measure() {
    const P = this.pace, gl = this.renderer.getContext(), one = new Uint8Array(4), time = n => { const t = performance.now(); for (let i = 0; i < n; i++) this.draw(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return (performance.now() - t) / n; }; this.bench = [];
    for (;;) { const a = time(1), b = a > 160 ? a : Math.min(time(3), time(3)); this.bench.push([...P.rung, Math.round(b * 10) / 10]); await new Promise(r => setTimeout(r, 0)); if (b < (P.i ? 21 : 17) || P.i >= P.L.floor) break; P.i = b > 90 ? P.L.floor : P.i + 1; this.useRung(); }
    const T = this.bench.map(b => b[2]), k = T.findIndex(t => t <= T[T.length - 1] * 1.18); if (k < T.length - 1) { P.i = P.L.findIndex(r => r[0] === this.bench[k][0] && r[1] === this.bench[k][1]); this.useRung(); } this.first = P.i; // when a plainer picture is hardly faster, keep the better one
  }

  // ---- title ----
  // The beach, the empty seabed, a crab who did not do it, and the moon
  toTitle() {
    const T = this.tide, p = this.player, c = this.crab; this.mode = 'title'; T.speed = 1; T.set(2, 40); T.held = true; p.place(10.15, 132.78, -.5); p.av.show(true); this.titleT = 0; document.getElementById('hud').hidden = true; c.b.first = true; c.b.show(true);
    const x = 13.44, z = 127.64; c.act = dt => { const t = this.titleT, q = t % 11; c.b.update(dt, x, this.ground.at(x, z), z, -.35 + Math.sin(t * .31) * .10, 0, 0, { raise: smooth(6, 6.3, q) * smooth(7.6, 7.2, q) * .8, snap: q > 6.4 && q < 7 ? Math.abs(Math.sin(q * 16)) : 0 }); c.pos.set(x, this.ground.at(x, z), z); };
  }
  offTitle() { const c = this.crab; c.act = null; c.pos.set(-22, this.ground.at(-22, 112), 112); c.b.first = true; this.cam.clearViewOffset(); this.tide.held = false; U.uWake.value = 0; this.resize(); }
  // Framed as the right part of a picture three times as wide as it is high, so it lines up with the still that shows while the game loads
  titleCam(dt) {
    const t = this.titleT += dt, c = this.cam, p = this.player, M = U.uMoonDir.value, a = Math.atan2(M.x, M.z) + .44, x = 10 + Math.sin(t * .12) * .34, y = 1.55 + Math.sin(t * .19) * .07, W = innerWidth, H = innerHeight; p.av.update(dt, p.pos.x, p.pos.y, p.pos.z, p.yaw, { state: 'idle', speed: 0 });
    c.position.set(x, y, 137.5); c.fov = 42; c.lookAt(x + Math.sin(a) * 50, y + Math.tan(.17) * 50, 137.5 + Math.cos(a) * 50); c.setViewOffset(3 * H, H, 2.13 * H - (W < H * 1.5 ? .77 : .71) * W, 0, W, H); if (this.levels.top > 24) { const q = (t + 3) % 17; U.uWake.value = smooth(0, .6, q) * smooth(4.6, 4.1, q) * (Math.abs(q - 2.2) < .09 ? .08 : 1); }
  }
  // From the title into the game: straight into a level, or just out into the world
  begin(n) {
    if (this.going) return; this.going = true; this.audio.start(); this.input.grab(true); this.ui.fade(1); const s = this.save;
    setTimeout(() => {
      const p = this.player, I = this.input; document.getElementById('title').classList.add('gone'); document.getElementById('hud').hidden = false; this.offTitle(); this.tide.speed = 1; this.tide.k = s.tides; this.mode = 'play'; I.on = true; I.end(); this.canvas.focus({ preventScroll: true }); this.ui.refresh(); this.ui.bank(); this.dirty = true;
      if (n) this.levels.play(n); else { this.tide.set(0, 30); this.levels.roam(); const l = this.places.lan.filter(q => s.lit.includes(q.id) && q.id !== 'eye').pop(); if (l) this.arrive(l, l.id === 'lantern' ? .1 : Math.atan2(-l.x, -l.z)); else { p.place(5, 137, 0); this.rig.yaw = .1; } this.ui.fade(0); }
      if (!I.touch) setTimeout(() => { if (!I.locked) this.ui.toast(I.noLock ? 'Drag with the mouse to look around' : 'Click to look around with the mouse', 'info'); }, 2600);
    }, 420);
  }

  // ---- shared helpers ----
  // Arrive beside a lantern: it stands just ahead, and the camera has room behind you
  arrive(l, want) { if (this.net.on || this.withNet) want += (Math.random() - .5) * 3; // friends do not all land on the same spot
    let best = null, bs = -1e9; for (let i = 0; i < 32; i++) { const a = want + (i >> 1) / 16 * TAU, sd = i & 1 ? 1.5 : -1.5, x = l.x - Math.sin(a) * 1.7 + Math.cos(a) * sd, z = l.z - Math.cos(a) * 1.7 - Math.sin(a) * sd, y = this.floorAt(x, z, (l.y ?? 0) + 2); if (Math.abs(y - (l.y ?? y)) > 1.1 || this.solids.inside(x, y + .7, z) || this.tide.level(x, z) > y + .1) continue; let d = 0; for (; d < 6.5; d += .5) { const X = x - Math.sin(a) * d, Z = z - Math.cos(a) * d, Y = y + 1.4 + d * .28; if (Y < this.ground.at(X, Z) + .45 || this.solids.inside(X, Y, Z)) break; } const q = d - Math.abs(wrapAngle(a - want)) * .9; if (q > bs) { bs = q; best = [x, z, a, y]; } } const [x, z, a, y] = best || [l.x + 1.6, l.z + 1.5, want]; this.player.place(x, z, a, y); this.rig.yaw = a; this.rig.pitch = .24; }
  floorAt(x, z, max = 99, big) { return Math.max(this.ground.at(x, z), this.solids.floor(x, z, max, 0, big)); } // `big`: for a crab, which steps over corals and bushes
  stat(k, n = 1) { this.save.stats[k] = (this.save.stats[k] || 0) + n; this.levels.ev(k, n); }
  tip(k) { this.ui.tip(k); }
  hitstop(t) { this.stop = Math.max(this.stop, t); }
  gain(n, direct) { const s = this.save; if (direct) { s.bank += n; s.total += n; this.ui.bank(); this.audio.coin(); this.dirty = true; return; } const cap = BAG[s.up.bag]; if (s.bag >= cap) { if (this.time - (this.fullT || -9) > 5) { this.fullT = this.time; this.ui.toast('Your bag is full. Bank it at a lit lantern or the moon jar.', 'info'); } return; } s.bag = Math.min(cap, s.bag + n); this.ui.bag(1); this.audio.coin(); this.dirty = true; }
  updraft(P) { for (const v of this.stage ? this.stage.vents : this.live.vents) if (v.on && P.y < v.y + v.h && Math.hypot(P.x - v.x, P.z - v.z) < v.r + 1.2) return v.k === 'steam' ? 11 : 9; return 0; }
  // everything that can be fought: what is after you, and what is after your friends
  mobs() { return this.net.on && this.help.puppets.length ? this.foes.concat(this.help.puppets) : this.foes; }
  hookables() { if (this.stage) { const o = []; for (const f of this.foes) if (f.kind !== 'none' && f.st !== 'dead' && f.st !== 'pull' && f.st !== 'thrown' && !f.dead && !(f.st === 'bury' && f.sink > .9)) o.push(f); this.stage.hooks(o); this.levels.tok.hooks(o); return o; } const p = this.player.pos, o = [], near = (x, z, r) => Math.abs(x - p.x) < r && Math.abs(z - p.z) < r; for (const d of this.digs.list) if (!d.open && near(d.x, d.z, 30) && this.tide.level(d.x, d.z) < d.y0 + .5) o.push(d); for (const c of this.chests.list) if (this.chests.ready(c) && near(c.x, c.z, 30)) o.push(c); for (const f of this.mobs()) if (f.kind !== 'none' && f.st !== 'dead' && f.st !== 'pull' && f.st !== 'thrown' && !f.dead && !(f.st === 'bury' && f.sink > .9)) o.push(f); const b = this.boss.target(); if (b) o.push(b); if (this.player.mount !== this.boat && Math.hypot(this.boat.pos.x - p.x, this.boat.pos.z - p.z) > 6) o.push(this.boat); if (!this.crab.tame && this.player.mount !== this.crab && this.tide.phase === 2 && this.save.step >= 3) o.push(this.crab); for (const w of this.critters.wd) if (w.y > 20 && near(w.x, w.z, 50)) o.push(w.hook); for (const q of this.places.bells) if (near(q.x, q.z, 30)) o.push(q); if (near(31, 217, 30) && p.y > this.live.gallery - 3 && !this.hush()) { const m = this.places.moon.position; o.push(this._mb ||= { kind: 'yank', label: 'Ring', h: 'tower', x: m.x, y: m.y, z: m.z, bias: .6, hooked: () => this.ringMoon() }); } this.haul.hooks(o); this.pearl.hooks(o); this.levels.tok.hooks(o); if (this.net.on) this.net.hooks(p, o); return o; }
  nearFoe(r) { const p = this.player.pos; let b = null, bd = r; const t = (o, x, y, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && Math.abs(y - p.y) < 3) { bd = d; b = { x, y, z, o }; } }; for (const f of this.mobs()) if (f.st !== 'dead' && f.st !== 'bury' && !f.dead) t(f, f.x, f.y, f.z); if (this.boss.fighting) { const f = this.boss.face(); t(this.boss, f.x, Math.min(f.y, p.y + 1), f.z); } return b; }
  aimFoe(u) { const F = this.rig.forward(new THREE.Vector3()), P = this.player.pos, a = Math.atan2(F.x, F.z); let b = null, bs = .62; for (const f of this.mobs()) { if (f === u || f.st === 'dead' || f.st === 'bury' || !f.b) continue; const dx = f.x - P.x, dz = f.z - P.z, d = Math.hypot(dx, dz), e = Math.abs(wrapAngle(Math.atan2(dx, dz) - a)); if (d < 24 && e < bs) { bs = e; b = f; } } return b; }
  strike(c) { if (!this.stage && this.pearl.shot(c)) return; const p = this.player, s = 1 + this.save.up.strength, big = this.stage ? this.powers.k : 1, dmg = (c === 2 ? 2 : 1) * (s > 1 ? 1 + (s - 1) * .5 : 1) * (big > 1.4 ? 3 : 1), R = (c === 2 ? 2.7 : 2.15) * big, S = Math.sin(p.yaw), C = Math.cos(p.yaw), x = p.pos.x + S * 1.0, z = p.pos.z + C * 1.0; let hit = false; for (const f of this.mobs()) if (!f.dead && Math.hypot(f.x - x, f.z - z) < R * .8 + (f.size || 1) * .4 && Math.abs(f.y - p.pos.y - .6) < 2) hit = f.struck(dmg, p.pos.x, p.pos.z, c === 2) || hit; if (this.boss.fighting) { const f = this.boss.face(); if (Math.hypot(f.x - x, f.z - z) < R + 1.2) hit = this.boss.struck(dmg, x, z, c === 2) || hit; } if (!hit) hit = this.stage ? this.stage.strike?.(x, z, p.pos.y + 1, dmg, c) : this.places.strike(x, z, p.pos.y + 1); if (c === 2) { this.fx.ringPulse(x, p.pos.y + .15, z, '#fff3cf', 1.2, .35); this.fx.dust(x, p.pos.y + .1, z, 7, p.dustC(), .35); } const a = this.fx; for (let i = 0; i < 5; i++) { const q = p.yaw + (i / 4 - .5) * 2 * (c === 1 ? -1 : 1); a.add(p.pos.x + Math.sin(q) * 1.5, p.pos.y + .8, p.pos.z + Math.cos(q) * 1.5, { shape: 'dot', color: '#fff6d8', size: .16 - i * .02, life: .16 + i * .02, a: .75, glow: 1 }); } }
  applyUp() { const p = this.player, m = 5 + this.save.up.hearts; if (p.maxHp !== m) { p.maxHp = m; p.hp = m; } this.ui.hearts(); this.ui.bag(); }
  ride(m) { this.rideT = this.time; this.player.mount = m; this.player.fish = null; this.player.stepOff = 0; this.rig.ready = this.rig.ready && Math.hypot(m.pos.x - this.rig.at.x, m.pos.z - this.rig.at.z) < 12; this.audio.thud(); if (m === this.boat) this.stat('sails'); }
  dismount(quiet) { const p = this.player, m = p.mount; if (!m) return; p.mount = null; if (m.kind === 'whale') return; const y = m.kind === 'boat' ? m.yaw : m.dir, s = m.kind === 'boat' ? -1 : 1; if (!quiet) { const px = m.pos.x + Math.cos(y) * 1.9 * s, pz = m.pos.z - Math.sin(y) * 1.9 * s; p.pos.x = px; p.pos.z = pz; p.pos.y = Math.max(p.pos.y, this.floorAt(px, pz, p.pos.y + .4)); p.vel.set(0, 3.5, 0); } p.state = 'air'; p.onGround = false; p.airT = 0; }
  fadeDo(f) { this.ui.fade(1); this.player.frozen = true; setTimeout(() => { this.player.frozen = false; f(); this.ui.fade(0); }, 380); }
  faint() { const p = this.player, s = this.save; if (this.levels.run) { p.frozen = true; this.hook.end(); this.stat('faints'); return this.levels.fail('faint'); } if (this.fainting) return; this.fainting = true; this.hook.end(); if (this.race.on) this.race.quit(); p.frozen = true; const lose = Math.floor(s.bag * .5); this.stat('faints'); setTimeout(() => { this.ui.fade(1); }, 700); setTimeout(() => { const l = this.home(); this.arrive(l, l.id === 'lantern' ? .1 : Math.atan2(-l.x, -l.z)); p.hp = p.maxHp; p.inv = 2; this.ui.hearts(); s.bag -= lose; this.ui.bag(-1); this.help.left1 = this.time; if (this.boss.pal || this.boss.guest) this.boss.quit(); else this.boss.reset(); this.foes.forEach(f => f.dispose()); this.foes = []; p.frozen = false; this.fainting = false; this.ui.fade(0); this.ui.toast(lose ? `You wake by a lantern, ${lose} moonglass lighter` : 'You wake by a lantern', 'info'); this.persist(); }, 1500); }
  home() { const p = this.player.pos, L = this.places.lan.filter(l => this.save.lit.includes(l.id) && (l.id !== 'eye' || this.tide.phase === 2)); return L.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || { x: 5, z: 139 }; }
  travel(l) { if (this.race.on || this.boss.fighting || this.levels.run) return this.ui.toast('Not right now', 'bad'); if (l.id === 'eye' && this.tide.phase !== 2) return this.ui.toast('The Eye is under water. Wait for the sea to go out.', 'bad'); this.ui.close(); this.fadeDo(() => { this.dismount(true); this.arrive(l, l.id === 'lantern' ? .1 : Math.atan2(-l.x, -l.z)); this.audio.light(); }); }
  // A mirror: the camera stands in front of you, on the nearest side with nothing in the way
  lookAtMe(near) {
    const p = this.player, P = p.pos, tall = innerWidth < 760 && innerWidth < innerHeight, eye = p.av.eye || 1.5, cam = this.cam; near = !!near;
    if (!this.looking) {
      const a0 = this.rig.yaw + Math.PI + .3, seen = a => { for (const [h, s] of [[1.4, 0], [.45, 0], [.9, .5], [.9, -.5]]) for (let i = 1; i <= 8; i++) { const u = i / 8, x = P.x + Math.sin(a) * 3.6 * u + Math.cos(a) * s, z = P.z + Math.cos(a) * 3.6 * u - Math.sin(a) * s, y = lerp(P.y + h, P.y + 1.2, u), q = this.solids.inside(x, y, z); if (q || this.ground.at(x, z) > y - .15) return false; } return true; };
      this.lookA = a0 + ([0, .4, -.4, .8, -.8, 1.2, -1.2, 1.7, -1.7, 2.2, -2.2, 2.7, -2.7, 3.1].find(k => seen(a0 + k)) || 0); p.yaw = this.lookA; p.vel.set(0, 0, 0);
    } else if (near === this.lookNear) return;
    const a = this.lookA, R = near ? (tall ? 1.9 : 1.25) : tall ? 5.0 : 3.5, o = tall ? 0 : near ? .30 : .80, fov = near ? 40 : tall ? 60 : 40, q = [P.x + Math.sin(a) * R, P.y + (near ? eye + .02 : 1.2), P.z + Math.cos(a) * R], l = [P.x + Math.cos(a) * o, P.y + (near ? eye - (tall ? .42 : .06) : tall ? -.55 : .84), P.z - Math.sin(a) * o];
    const from = this.looking ? { p: [cam.position.x, cam.position.y, cam.position.z], l: this.lookL, fov: cam.fov } : { p: q, l, fov }; this.rig.play([{ t: 0, ...from }, { t: this.looking ? .7 : .01, p: q, l, fov }], null, { hold: true }); this.looking = true; this.lookNear = near; this.lookL = l;
  }
  endLook() { if (!this.looking) return; this.looking = false; this.lookNear = null; this.rig.release(); }
  // Over the shoulder: the best spot where nothing hides the face of whoever is talking, your own hood included
  frameTalk(n) {
    this.back = null; if (this.player.mount) return; const p = this.player.pos, dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, s0 = Math.sin(this.rig.yaw) * uz - Math.cos(this.rig.yaw) * ux > 0 ? 1 : -1, c = this.cam.position, from = [c.x, c.y, c.z], L = this.rig.at, l0 = [L.x, L.y, L.z], big = (n.size || 1) > 2, h = (n.size || 1) * 1.05, near = 1.55, eye = n.eye || 1.5;
    const at = { x: p.x, y: p.y, z: p.z }; let D = d; // standing nose to nose: take a step back first
    if (!big && d < near) { const x = n.x - ux * near, z = n.z - uz * near, y = this.ground.at(x, z); if (Math.abs(y - p.y) < .45 && !this.solids.inside(x, y + .6, z)) { this.back = at; at.x = x; at.z = z; at.y = y; D = near; } }
    const lk = [n.x - ux * (big ? .5 : .16), n.y + (big ? h * .92 : eye - .15), n.z - uz * (big ? .5 : .16)], clear = to => { for (const e of [0, -.45]) for (let i = 0; i <= 8; i++) { const u = i / 9.5, x = lerp(to[0], lk[0], u), y = lerp(to[1], lk[1] + e, u), z = lerp(to[2], lk[2], u), q = this.solids.inside(x, y, z); if (q && q.tag !== 'folk') return false; } return true; };
    let best = null, bs = 1e9; const try1 = (bk, sd, s) => {
      const to = [at.x - ux * bk + uz * s * sd, at.y + (big ? 2.5 : lerp(1.54, n.y + eye - at.y, .55) + .13), at.z - uz * bk - ux * s * sd]; to[1] = Math.max(to[1], this.ground.at(to[0], to[2]) + .5); const face = Math.atan2(sd, D + bk), gap = Math.atan2(sd, bk) - face, need = Math.asin(Math.min(1, (big ? .62 : .36) / Math.hypot(sd, bk))) + (big ? .5 : .32) / Math.hypot(sd, D + bk), k = face * 1.2 + Math.max(0, need - gap) * 9 + (s === s0 ? 0 : .22) + Math.abs(Math.hypot(sd, D + bk) - (big ? 3.6 : 1.9)) * .25; if (k < bs && clear(to)) { bs = k; best = to; }
    };
    for (const s of [s0, -s0]) if (big) { try1(4.6, 3.4, s); try1(3, 5, s); } else for (const bk of [.9, .6, .35, .1]) for (const sd of [.6, .8, 1.05, 1.35]) try1(bk, sd, s);
    if (!best) return; this.talkCam = best; this.rig.play([{ t: 0, p: from, l: l0, fov: this.cam.fov }, { t: .7, p: best, l: lk, fov: big ? 56 : clamp(2 * Math.atan(.72 / Math.hypot(best[0] - lk[0], best[1] - lk[1], best[2] - lk[2])) * 57.3, 22, 38) }], null, { hold: true });
  }
  endTalk() { this.back = this.talkCam = null; if (this.rig.cine?.hold) this.rig.release(); }
  cine(keys, done, o = {}) { this.mode = 'cine'; document.body.classList.add('cine'); this.rig.play(keys, () => { this.mode = 'play'; this.skippable = null; document.body.classList.remove('cine'); this.input.end(); done?.(); }, o); }
  // Whatever film is running stops here, and what was to come after it does not come
  cut() { if (this.rig.cine) this.rig.release(); if (this.skippable || this.fxT) U.uWake.value = 0; this.skippable = this.fxT = this.scr = null; document.body.classList.remove('cine'); }
  // Hold something up for everybody to see
  hold(m, s, t, done) { const p = this.player; this.held && this.scene.remove(this.held.m); this.scene.add(m); m.scale.setScalar(s); this.held = { m, t: 0, T: t, s, done }; if (!p.mount) { p.frozen = true; p.av.play('hold', t); p.yaw = this.rig.yaw + Math.PI; } }

  // ---- the other worlds ----
  // Put the islands away and go somewhere else; `leave` brings them back
  enter(name, D) { this.leave(); const S = new WORLDS[name](this, D || {}); S.name = name; this.stage = S; S.up(); this.rig.ready = false; this.region = ''; return S; }
  leave() { const S = this.stage; if (!S) return; this.dismount(true); this.stage = null; S.down(); this.player.av.rider = null; this.rig.ready = false; this.region = ''; }

  // Things that happen at set moments: [[seconds, what], ...]
  script(L) { this.scr = { t: 0, L: L.slice() }; }
  scriptStep(dt) { const S = this.scr; if (S) { S.t += dt; while (S.L.length && S.L[0][0] <= S.t) { S.L.shift()[1](); if (this.scr !== S) return; } if (!S.L.length && !this.fxT) this.scr = null; } if (this.fxT) { this.fxA = (this.fxA || 0) + dt; this.fxT(this.fxA); } else this.fxA = 0; }
  // A golden shell opens the secret level of its world
  shell(w) { const s = this.save; (s.shells ||= {})[w] = 1; this.audio.item(); this.ui.pop('A golden shell!', 'A secret level is open'); this.persist(); }

  // ---- story ----
  setStep(n) { this.save.step = n; this.audio.quest(); this.persist(); this.ui.refresh(); }
  give(what, done) { if (what !== 'hook') return; const m = new THREE.Mesh(model(k => { k.cyl(.02, .025, .7, 0, -.45, 0, '#6b4a34', { seg: 7 }); k.at(0, .27, 0, 0, k => crescent(k, 1.1), 1, -Math.PI / 2); }), solidMat); this.audio.item(); this.hold(m, 1.5, 3.6, () => { this.save.flags.hook = true; this.ui.refresh(); this.persist(); done?.(); }); this.ui.item('Moonhook', this.input.touch ? 'Look at something that glows and press Hook.' : 'Look at something that glows and press F or click.', ''); }
  lensModel(k) { return new THREE.Mesh(model(q => { q.ball(.2, .2, .09, 0, 0, 0, LENSES[k].col, { seg: 20, glow: .55 }); q.torus(.21, .03, 0, 0, 0, PAL.brass, { seg: 26, sides: 7 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; q.ball(.028, .028, .028, Math.cos(a) * .24, Math.sin(a) * .24, 0, '#fff3cf', { seg: 6, glow: 1 }); } }), solidMat); }
  lens(k) { const s = this.save; if (s.lenses[k]) return; s.lenses[k] = true; const n = Object.keys(s.lenses).length; this.audio.item(); this.net.say('news', 0, 'lens', Object.keys(LENSES).indexOf(k)); this.hold(this.lensModel(k), 1.5, 3.4); this.ui.item(LENSES[k].name, `${n} of 5 lenses found.`, ''); this.showLenses(); if (s.track === k) s.track = null; this.persist(); this.fx.sparkle(this.player.pos.x, this.player.pos.y + 2, this.player.pos.z, 30, LENSES[k].col, 4); }
  foundRelic(id) { const s = this.save; if (s.relics.includes(id)) return; s.relics.push(id); this.net.say('news', 0, 'relic', id); const r = RELICS.find(q => q.id === id); this.audio.win(1); this.hold(new THREE.Mesh(model(k => r.fn(k)), solidMat), 1.6, 3.2); this.ui.item(r.name, r.text, '', null); this.gain(25, true); this.stat('relics'); this.persist(); }
  story(ev) {
    const s = this.save, say = (n, l, o) => this.folk.say(typeof n === 'string' ? this.folk.by(n) : n, l, o);
    const L = this.levels, first = L.goal()?.ev === ev;
    L.story(ev === 'boss' || ev === 'bells' ? '' : ev); if (ev === 'crab') this.ui.toast('Skitter likes you now. Hop on!', 'good'); if (ev === 'whale' && !s.flags.whale) { s.flags.whale = true; if (!L.run) this.ui.title('Sky whale', 'They follow the sea up when it leaves', .3, 3); }
    if (ev === 'boss') { s.flags.boss = true; this.persist(); const nb = { x: this.boss.x, z: this.boss.z, y: this.boss.gy, name: 'Old Anchorback', size: 2.6 }; if (L.run) L.run.safe = 1; setTimeout(() => say(nb, s.lenses.salt ? ['Best tub in the sea, and you had to go and knock it off again.', 'Fine. Take some glass. Same time next tide?'] : ['Do you have any idea how hard it is to find a galleon in my size?', 'I was keeping that shiny thing for a rainy day. It is always a rainy day down here. Take it.', 'I have found a bathtub. It has bubbles. I think I am happy now?'], { done: () => { L.story('boss'); } }), 1700); }
    if (ev === 'bells' && first) { L.run.safe = 1; this.openSpire(); }
  }
  openSpire() { const b = this.live; this.audio.templeBell(4); this.fx.sparkle(0, -9, 0, 40, '#c9b8f2', 7); this.rig.bump(.5); this.cine([{ t: 0, p: [0, -10, 17], l: [0, -8, 0], fov: 50 }, { t: 2.6, p: [6, -8.5, 13], l: [0, -4, 0], fov: 56 }], () => { this.levels.story('bells'); if (!this.save.relics.includes('temple')) { this.save.relics.push('temple'); this.stat('relics'); this.ui.toast('You found the temple\'s old moon stone. It is in your journal.', 'good'); } }); }
  foundLater(id) { const f = () => { if (this.held || this.mode !== 'play' || this.player.frozen) return setTimeout(f, 500); this.foundRelic(id); }; setTimeout(f, 1200); }
  canFinale() { return this.levels.goal()?.ev === 'lamp'; }
  makeLamp() { const L = this.live.lampPos; this.lampG = new THREE.Group(); this.lampG.position.copy(L); this.scene.add(this.lampG); this.lampL = {}; Object.keys(LENSES).forEach((k, i) => { const m = this.lensModel(k), a = i * TAU / 5; m.position.set(Math.sin(a) * .85, 0, Math.cos(a) * .85); m.rotation.y = a; m.scale.setScalar(1.7); m.visible = false; this.lampG.add(m); this.lampL[k] = m; }); this.core = new THREE.Mesh(model(k => { k.ball(.42, .55, .42, 0, 0, 0, '#fff0b8', { seg: 14, glow: 3.4 }); }), solidMat); this.lampG.add(this.core); this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, .16, 1, 28, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float h; varying vec3 n,v; void main(){ h=position.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*vec3(normal.x,0.,normal.z); v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying float h; varying vec3 n,v; uniform float a; void main(){ float d=length(v), f=abs(dot(normalize(n),v/d)); gl_FragColor=vec4(vec3(1.,.90,.62)*a*.62*f*f*(1.-h*.8)*mix(smoothstep(1.5,16.,d),smoothstep(10.,95.,d),smoothstep(.3,.8,a)),1.); }' })); this.beam.frustumCulled = false; this.beam.renderOrder = 17; this.beam.position.copy(L); this.scene.add(this.beam); this.showLenses(); }
  showLenses() { for (const k in this.lampL) this.lampL[k].visible = !!this.save.lenses[k]; this.core.visible = !!this.save.flags.lamp; }
  // The bell is only offered when a level asks for it, or when you are free to play with it
  hush() { return !!this.levels.run && !this.levels.goal()?.bell && !this.canFinale(); }
  ringMoon() {
    const T = this.tide, s = this.save; if (this.canFinale()) return this.finale(); this.places.moonS.v += 5; this.audio.moonBell(); this.rig.bump(.25); this.player.av.play('ring', .5); const b = this.live.bellPos; this.fx.ringPulse(b.x, b.y, b.z, '#fff3cf', 3, 1.1); if (this.race.on || this.mode !== 'play' || this.time - (this.rung || -99) < 6) return; if (this.net.on && s.step > 2 && [...this.net.peers.values()].some(o => o.has('race'))) return this.ui.toast('There is a race on. Let them finish.', 'info'); this.rung = this.time;
    if (this.levels.run) return this.levels.bell() ? this.firstTide() : undefined; if (T.phase === 1 || T.phase === 3) return this.ui.toast('The moon is already on it', 'info'); const out = T.phase === 0; T.set(out ? 1 : 3, 0); this.net.rang(); this.tideEvent(T.phase); const P = this.player.pos, a = [P.x + 4, P.y + 2.2, P.z + 5]; this.cine([{ t: 0, p: a, l: [0, 8, 40], fov: 58 }, { t: 5.2, p: [a[0] - 2, a[1] + 1.2, a[2] + 1], l: [0, 4, 0], fov: 64 }], null);
  }
  firstTide() { const T = this.tide; T.held = false; T.set(1, 0); this.audio.music(null); if (this.save.flags.tide1) { const P = this.player.pos; this.player.yaw = Math.PI; T.speed = 6; this.cine([{ t: 0, p: [P.x + 4.6, P.y + 1.3, P.z + 1.3], l: [P.x - 8, P.y + .2, 190], fov: 46 }, { t: 2.2, p: [P.x + 5.6, P.y + 2.6, P.z + 2.4], l: [4, 27, 60], fov: 58 }, { t: 4.4, p: [P.x + 1, P.y + 2.5, P.z + 5.5], l: [0, 10, 40], fov: 60 }], () => { T.speed = 1; T.set(2, 0); this.rig.yaw = Math.PI; this.rig.pitch = .12; }); this.ui.title('The sea is leaving', '', .4, 2.6); return; } this.save.flags.tide1 = true; const P = this.player.pos; this.player.yaw = Math.PI; T.speed = 2.35; this.cine([{ t: 0, p: [P.x + 4.6, P.y + 1.3, P.z + 1.3], l: [P.x - 8, P.y + .2, 190], fov: 46 }, { t: 3.4, p: [P.x + 5.6, P.y + 2.6, P.z + 2.4], l: [4, 27, 60], fov: 58 }, { t: 7.5, p: [26, 27, 170], l: [18, -2, 60], fov: 60 }, { t: 12.5, p: [16, 9, 124], l: [30, -7, 78], fov: 56 }, { t: 15.6, p: [P.x + 1, P.y + 2.5, P.z + 5.5], l: [0, 10, 40], fov: 60 }], () => { T.speed = 1; if (T.phase === 1) T.set(2, 0); this.rig.yaw = Math.PI; this.rig.pitch = .12; }); this.ui.title('The sea is leaving', 'You have a few minutes. Then it comes back.', 1.2, 5); this.digs.seed(); this.save.tides++; }
  finale() {
    const s = this.save, L = this.live.lampPos, P = this.player.pos, M = U.uMoonDir.value; this.audio.moonBell(); this.places.moonS.v += 6; this.player.yaw = Math.PI; this.party = true; const T = this.tide; T.held = true; T.set(2, 20); this.audio.music('end'); this.fin = 0; const up = t => [L.x + Math.sin(t * .16 + .6) * 17, L.y + 3 + t * .5, L.z + Math.cos(t * .16 + .6) * 17];
    this.cine([{ t: 0, p: [P.x + 3, P.y + 2, P.z + 4.4], l: [L.x, L.y - 1, L.z - 3], fov: 52 }, { t: 3, p: [L.x + 5, L.y - 1, L.z + 8.5], l: [L.x, L.y + .5, L.z], fov: 50 }, { t: 5, p: up, l: [L.x, L.y + 2, L.z], fov: 58 }, { t: 12, p: up, l: [L.x + M.x * 40, L.y + M.y * 40 + 2, L.z + M.z * 40], fov: 70 }, { t: 17, p: [-14, 12, 212], l: [16, 30, 170], fov: 62 }, { t: 23, p: [-10, 9.5, 207], l: [-13, 6.5, 194], fov: 52 }, { t: 25, p: [-6, 8.6, 206], l: [-14, 6.2, 194], fov: 50 }], () => { s.flags.lamp = true; T.held = false; this.party = false; this.levels.story('lamp'); this.audio.music(null); this.showLenses(); this.persist(); });
    this.ui.title('The lamp is lit', 'The moon still pulls the sea. Now it asks first.', 7.5, 6); setTimeout(() => this.ui.title('Quiet at last', 'The sea came home, and the whole beach slept.', 0, 5), 18000);
  }
  objective() { if (this.race.on) return null; if (this.pearl.on) { const q = this.pearl, z = 72 + (q.team ? 21 : -21); return { at: { x: -92, y: q.y0 + 4.7, z, near: 3 } }; } const at = this.levels.aim(); return at && { at }; }
  bellAt() { const b = this.live.bellPos; return { x: b.x, y: b.y + 1.5, z: b.z }; }
  nearDig() { const p = this.player.pos; let b = null, d = 1e9; for (const o of this.digs.list) if (!o.open) { const q = Math.hypot(o.x - p.x, o.z - p.z); if (q < d) { d = q; b = o; } } return b && { x: b.x, y: b.y0 + 1.6, z: b.z, near: 7 }; }

  // ---- things that happen on their own ----
  tideEvent(ph) {
    const s = this.save; if (ph === 1) { s.tides++; this.digs.seed(); this.ui.title('The sea is leaving', '', 0, 2.6); this.audio.moonBell(); this.ui.shown.reg = null; this.crabHome(); this.persist(); }
    if (ph === 3) { this.ui.title('Here it comes', 'Get to high ground', 0, 2.6); this.audio.warn(4); }
    if (ph === 0) this.stat('tides');
  }
  crabHome() { if (!this.crab.tame && this.player.mount !== this.crab) { const x = -22, z = 98; this.crab.pos.set(x, this.ground.at(x, z), z); this.crab.b.first = true; } }
  foesUpdate(dt) {
    const T = this.tide, p = this.player.pos, s = this.save; for (let i = this.foes.length - 1; i >= 0; i--) { const f = this.foes[i]; if (f.dead || !f.update(dt)) { f.dispose(); this.foes.splice(i, 1); } }
    this.spawnT -= dt; if (this.spawnT > 0) return; this.spawnT = 1.6; if (T.phase !== 2 || T.left < 14 || p.y > -2 || this.levels.run || this.mode !== 'play' || this.boss.fighting || this.race.on || this.pearl.on) return; const lens = clamp((this.levels.top - 4) / 4, 0, 5), max = Math.min(6, (s.tides < 2 ? 1 : 3) + lens * .6), n = this.foes.length; if (n >= max) return;
    const a = Math.random() * TAU, d = 17 + Math.random() * 20, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = this.ground.at(x, z), H = Math.hypot(x, z); if (y > -4 || y < -15.6 || H < 36 || z > 112 || this.ground.slope(x, z) < .8 || this.solids.inside(x, y + .6, z) || Math.hypot(x - PLACES.arena.x, z - PLACES.arena.z) < 27) return; const far = Math.hypot(x, z - 130); this.foes.push(s.tides > 1 && Math.random() < .28 ? new Urchin(this, x, z) : new Clatter(this, x, z, clamp(Math.floor(far / 130 + lens * .22 - .1), 0, 2)));
  }
  bankUpdate(dt) { const p = this.player, s = this.save, at = p.pos && this.places.bankAt(p.pos); if (!at || s.bag < 1 || this.mode !== 'play') { if (this.banking) { this.banking = false; if (this.banked >= 1) { this.ui.toast(`${Math.floor(this.banked)} moonglass banked`, 'good', 'jar'); this.persist(); this.story('bank'); } this.banked = 0; } return; } if (!this.banking) { this.banking = true; this.banked = 0; } const n = Math.min(s.bag, Math.max(26, this.banked * 1.6 + 20) * dt); s.bag -= n; s.bank += n; s.total += n; this.banked += n; if (s.bag < 1) { s.bank = Math.round(s.bank + s.bag); s.total = Math.round(s.total + s.bag); s.bag = 0; } this.ui.bag(); this.ui.bank(); this.audio.bank(); if (Math.random() < dt * 34) this.fx.add(p.pos.x + (Math.random() - .5) * .5, p.pos.y + .9, p.pos.z + (Math.random() - .5) * .5, { shape: 'star', color: pick(['#c9f5ff', '#8fe6ff', '#ffe39a']), size: .2, life: .85, glow: 1, to: { x: at.x, y: at.y + 1.6, z: at.z }, v: [0, 3, 0] }); }
  useUpdate() {
    const p = this.player, I = this.input; let o = null; if (this.stage) { if (this.mode === 'play' && !p.frozen) o = this.stage.use(p.pos); this.ui.prompt(o); if (o?.fn && I.took('use')) { this.audio.click(); o.fn(); } return; }
    if (this.mode === 'play' && !p.frozen && !p.fish && !this.race.on) {
      if (p.mount) o = p.mount.kind === 'whale' ? { label: 'Jump off', key: 'Space' } : { label: 'Get off', fn: () => this.dismount(), quiet: this.levels.run ? this.time - this.rideT < 4 || Math.abs(p.mount.speed) > 2 : this.time - this.rideT > 5 && Math.abs(p.mount.speed) > 3 };
      else if (p.onGround || p.state === 'swim') { const L = this.levels.run; o = this.folk.use(p.pos, L && (this.levels.goal()?.who || '-')) || this.chests.use(p.pos) || this.places.use(p.pos) || this.pearl.use(p.pos); if (!o || o.low) { const B = this.boat, C = this.crab, d = q => Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z); if ((!L || L.D.boat) && d(B) < 3.6 && Math.abs(B.pos.y - p.pos.y) < 3 && this.save.step >= 3) o = { label: B.afloat ? 'Sail' : 'Climb aboard', fn: () => this.ride(B) }; else if ((!L || L.D.crab) && d(C) < 3.8 && C.tame && this.sea.depth(p.pos.x, p.pos.z) < 1.4) o = { label: 'Ride Skitter', fn: () => this.ride(C) }; else if (this.boss.friend && Math.hypot(this.boss.x - p.pos.x, this.boss.z - p.pos.z) < 6 && this.tide.phase === 2) o = { label: 'Talk to Old Anchorback', fn: () => this.folk.say({ x: this.boss.x, y: this.boss.gy, z: this.boss.z, name: 'Old Anchorback', size: 2.6 }, ['The water is lovely. There is hardly any of it, but it is lovely.', 'I still have the old ship round the back, you know. For old times’ sake?'], { choices: [['Fight again', 1], ['Enjoy your bath', 0]], done: c => c && this.boss.rematch() }) }; } if (!o || o.low) { const w = this.net.on && this.net.rideable(p.pos); if (w) o = { label: `Ride with ${w.name}`, fn: () => this.net.board(w) }; } }
    } if (this.mode === 'play' && !p.frozen && (!o || o.quiet || o.low)) { const v = this.net.on && this.race.ask(); if (v) o = v; } this.ui.prompt(o?.quiet ? null : o); if (o?.fn && I.took('use')) { this.audio.click(); o.fn(); } }
  act(k) {
    const p = this.player; if (this.mode === 'menu' && this.ui.pan === k) return this.ui.close(); if (this.mode !== 'play' || p.frozen && k !== 'menu') return; if (k === 'levels' || k === 'help' && !this.levels.run) return this.ui.levels(); if (k === 'help') { this.audio.click(); return this.stage?.bare ? this.ui.toast(this.levels.run?.D.tip || 'Keep going!', 'info') : this.levels.guide.show(); } if (k === 'menu') return this.places.bm ? this.places.buildMode(false) : this.ui.menu(); if (this.stage) return; if (k === 'map') return this.ui.map(); if (k === 'journal') return this.ui.journal(); if (k === 'build') return this.places.buildMode(!this.places.bm); if (k === 'whistle') return this.whistle();
    if (k === 'emote') return this.ui.sayBar(); if (k === 'people' && this.net.live) return this.ui.people();
  }
  emote(k) { const p = this.player; if (this.mode !== 'play' || p.frozen || p.mount || !p.onGround) return; p.sit = k === 'sit'; p.av.feel(k === 'sit' ? null : k); if (k === 'flip' || k === 'pump') setTimeout(() => { if (p.av.emote === k) p.av.feel(null); }, k === 'flip' ? 2450 : 2300); }
  // A small present every day. It never starts over when a day is missed.
  gift() { const d = new Date(), k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, q = this.save.gift || { n: 0 }; return this.had && q.d !== k ? { k, day: q.n + 1, pay: this.giftPay(q.n), next: this.giftPay(q.n + 1) } : null; }
  giftPay(n) { return [20, 25, 30, 40, 50, 60, 100][n % 7]; }
  takeGift(o, times) { this.save.gift = { d: o.k, n: o.day }; this.earn(o.pay * times); }
  earn(n) { const s = this.save; s.bank += n; s.total += n; this.ui.bank(); this.audio.coin(); this.dirty = true; s.at = Date.now(); store.set(KEY, s); this.cloud?.(s); }
  whistle() { const f = this.save.flags; if (this.race.on || this.levels.run) return; if (!f.whistle && !f.crab) return this.ui.toast('Tansy in the village has a whistle for you', 'info'); this.audio.whistle(); this.player.av.play('ring', .4); const wet = this.tide.phase !== 2; if (wet && f.whistle && this.boat.call()) return this.ui.toast('Here she comes', 'info'); if (f.crab && this.player.mount !== this.crab && this.crab.call()) return; this.ui.toast(wet ? 'Stand near deep water to call the boat' : f.crab ? 'Skitter cannot get here' : 'Nobody comes. Make friends with a giant crab on the seabed first.', 'info'); }
  keysOn() { addEventListener('keydown', e => { if (e.repeat || e.target.closest?.('input')) return; if (e.code === 'KeyT') this.act('whistle'); if (e.code === 'Enter' && this.mode === 'play' && this.net.on) { e.preventDefault(); this.ui.chat(true); } }); this.input.unlocked = () => { if (this.mode === 'play' && !this.ui.typing) this.act('menu'); }; }

  // ---- one frame ----
  // Stand still while something else has the screen: an advert, or a phone held upright
  wait(k, v) { const W = this.why ||= new Set(); v ? W.add(k) : W.delete(k); const h = W.size > 0; if (h === !!this.halt) return; this.halt = h; const c = this.audio?.c; h ? c?.suspend?.() : c?.resume?.(); this.input?.end(); this.last = 0; }
  // Play a level, with a moment for the site that hosts the game first
  async play(n) { if (this.going || this.asked) return; this.asked = true; this.audio.start(); await this.portal.rest(); this.begin(n); }
  frame(ms) {
    if (this.halt) { this.last = 0; return; }
    const now = ms / 1000, real = Math.min(.1, now - (this.last || now)); this.last = now; if (this.mode !== 'title' && !document.hidden) this.adapt(real * 1000); this.step(Math.min(real, .05)); this.draw(real);
  }
  step(dt) {
    const I = this.input, p = this.player; this.limbs.n = this.glow.n = 0; shade.begin(); I.poll(dt); this.time += dt; U.uTime.value += dt; let sim = dt; if (this.stop > 0) { this.stop -= dt; sim *= .06; } const N = this.net.on ? this.net : null, pause = this.mode === 'menu' && !this.looking && !N; if (pause) sim = 0; if (N) N.before(dt); // with others about, the world does not wait for your menus
    if (this.skippable && this.mode === 'cine') { if (this.time - (this.cineAt ||= this.time) > 1 && ['jump', 'use', 'hook', 'hit', 'tap'].some(k => I.took(k))) { const f = this.skippable; this.skippable = null; this.mode = 'play'; document.body.classList.remove('cine'); this.rig.release(); this.ui.title('', '', 0, 0); f(); } } else this.cineAt = 0; this.scriptStep(dt);
    const T = this.tide, was = T.phase, frozen = this.mode === 'talk' || this.mode === 'menu' || this.held; if (N?.follow(N.last)) T.at(N.A); else T.update(!frozen || N ? dt : 0); if (T.phase !== was && this.mode !== 'title') { this.tideEvent(T.phase); if (T.phase === 2 && was !== 1) { this.digs.seed(); this.crabHome(); } } if (T.phase === 2 && this.mode === 'play' && !this.stage) { const l = T.left; for (const [k, m] of [[30, 'The sea comes back in 30 seconds'], [10, 'Ten seconds!']]) if (l < k && l + dt >= k) { this.audio.warn(k === 30 ? 3 : 2); if (p.pos.y < -1.5) this.ui.toast(m, 'bad'); } } this.sea.time = U.uTime.value;
    if (this.mode !== 'title') {
      if (this.mode === 'play' && !p.frozen) { for (const k of ['map', 'journal', 'levels', 'help', 'menu', 'build', 'emote']) if (I.took(k)) this.act(k); this.ui.sayKeys(I); this.useUpdate(); if (!this.stage) this.fishing.update(dt); } else this.ui.prompt(null);
      if (this.places.bm) { this.places.update(dt); } // reads the hook button before the hook does
      this.hook.update(sim || 0); const n = Math.max(1, Math.ceil(sim / .02)); this.step1 = sim / n; for (let i = 0; i < n && sim > 0; i++) { const h = sim / n; if (this.stage) { this.stage.step?.(h); p.update(h); this.stage.after?.(h); } else { p.update(h); this.boat.update(h); this.crab.update(h); } } if (this.stage) { if (sim > 0) { this.stage.update(sim); this.foesUpdate(sim); this.glass.update(sim); this.heldUpdate(sim); this.levels.update(sim); } else this.stillLife(dt); } else if (sim > 0) { this.boss.update(sim); this.foesUpdate(sim); this.digs.update(sim); this.chests.update(sim); this.glass.update(sim); this.folk.update(sim); this.bankUpdate(sim); if (!this.places.bm) this.places.update(sim); this.race.update(sim); this.haul.update(sim); this.pearl.update(sim); this.heldUpdate(sim); this.windLens(sim); this.powers.update(sim); this.levels.update(sim); } else this.stillLife(dt);
      if (N) N.after(dt); if (!this.stage) this.waveFx(sim);
    } else { this.titleCam(dt); this.places.update(dt); this.folk.update(dt); this.boat.update(dt); this.crab.update(dt); }
    if (!this.stage) this.critters.update(sim || dt * .3); this.fx.update(sim || dt * .3); if (this.mode !== 'title') this.rig.update(dt); this.post.hurt = damp(this.post.hurt, 0, 3, dt); this.audio.update(dt);
    if (this.mode !== 'title') { this.ui.update(dt); this.slowTick(dt); const o = this.mode === 'play' ? this.objective() : null; this.ui.marker(o?.at || null); this.ui.clock(); if (!this.opt.shake) this.rig.shake = 0; }
    this.lampUpdate(dt); if (this.net.on) this.net.labels(); this.ui.bubble(dt); I.end(); this.saveT += dt; if (this.saveT > 4) { this.saveT = 0; this.flush(); }
  }
  stillLife(dt) { const p = this.player, v = p.mount && this.stage ? p.view : null; p.av.update(dt, p.pos.x, p.pos.y, p.pos.z, p.yaw, v || { state: p.mount ? p.mount.pose : 'idle', speed: 0 }); }
  heldUpdate(dt) { const h = this.held; if (!h) return; const p = this.player; h.t += dt; const u = smooth(0, .3, h.t), P = p.pos, y = p.mount ? 2.5 : 2.25; h.m.position.set(P.x, P.y + y + Math.sin(h.t * 2.4) * .05 + (1 - u) * -.6, P.z); h.m.rotation.y = this.rig.yaw + Math.PI + Math.sin(h.t * 1.3) * .7; h.m.scale.setScalar(h.s * u * (1 + Math.sin(Math.min(h.t * 9, 6)) * .06)); if (Math.random() < dt * 12) this.fx.add(P.x + (Math.random() - .5) * 1.5, P.y + y + (Math.random() - .5) * 1.2, P.z + (Math.random() - .5) * 1.5, { shape: 'star', color: '#fff3c4', size: .2, life: .7, glow: 1, fade: 4 }); if (h.t > h.T) { this.scene.remove(h.m); this.held = null; p.frozen = false; h.done?.(); } }
  windLens(dt) { const s = this.save, L = this.live.windLens; if (!this.levels.wants('wind') || this.levels.run.state !== 'go') { if (this.wl) { this.scene.remove(this.wl); this.wl = null; } return; } if (!this.wl) { this.wl = this.lensModel('wind'); this.wl.scale.setScalar(2.2); this.scene.add(this.wl); } this.wl.position.set(L.x, L.y + .15 + Math.sin(this.time * 2) * .1, L.z); this.wl.rotation.y += dt * 1.4; const p = this.player.pos, d = Math.hypot(p.x - L.x, p.y + .8 - L.y, p.z - L.z); if (d < 2.3 && this.mode === 'play' && !p.mount && this.levels.goal()?.got) this.levels.bump(); }
  waveFx(dt) { const T = this.tide; if (T.phase !== 3 || !dt) return; const f = T.front, p = this.player.pos, r = Math.hypot(p.x, p.z), d = f - r; if (Math.abs(d) < 120 && f > 8) { const a0 = Math.atan2(p.x, p.z), k = smooth(120, 10, Math.abs(d)); this.rig.shake = Math.max(this.rig.shake, k * .38); for (let i = 0; i < 26 * dt * 60 * .25; i++) { const a = a0 + (Math.random() - .5) * clamp(170 / Math.max(f, 12), 0, 3), R = f + (Math.random() - .1) * 9 - 14, x = Math.sin(a) * R, z = Math.cos(a) * R, y = T.level(x, z); if (y < this.ground.at(x, z)) continue; this.fx.add(x, y + .4, z, { size: .5 + Math.random() * .8, grow: 1.7, life: .6 + Math.random() * .6, color: '#fff', a: .34, v: [-Math.sin(a) * 9, 3 + Math.random() * 5, -Math.cos(a) * 9], g: 9 }); } } if (this.boat && this.player.mount === this.boat && Math.abs(d) < 9 && !this.surfed) { this.surfed = true; this.stat('surfs'); this.ui.toast('You caught the wave!', 'good'); } if (f < 5) this.surfed = false; }
  lampUpdate(dt) { const on = this.save.flags.lamp, b = this.beam, M = U.uMoonDir.value; let a = 0; if (this.fin != null) { this.fin += dt; a = smooth(5.5, 8, this.fin) * (1 - smooth(21, 25, this.fin)); if (this.fin > 4 && !this.core.visible) { this.core.visible = true; this.audio.light(); this.fx.sparkle(this.beam.position.x, this.beam.position.y, this.beam.position.z, 50, '#ffe39a', 8); } if (this.fin > 5.5 && !this.fin1) { this.fin1 = true; this.audio.boom(.8); this.audio.item(); this.rig.bump(.7); } U.uFlash.value = smooth(8.2, 8.9, this.fin) * (1 - smooth(8.9, 10.6, this.fin)) * .4; U.uAurora.value = Math.max(U.uAurora.value, smooth(9, 14, this.fin)); if (this.fin > 10 && this.fin < 24 && Math.random() < dt * 5) { const x = this.cam.position.x + (Math.random() - .5) * 70, z = this.cam.position.z - 20 - Math.random() * 50, y = 34 + Math.random() * 22; this.fx.burst(x, y, z, 26, { shape: 'star', color: pick([['#ffe39a', '#fff'], ['#ff8a6a', '#ffd9b0'], ['#8ff5e2', '#fff'], ['#ffa9c8', '#fff']]), size: .8, speed: 11, up: 1, lift: 1, g: 5, life: 1.6, glow: 1, drag: 1.2 }); this.audio.lim('fw', .3) && this.audio.boom(.35); } if (this.fin > 27) this.fin = null; } else if (on) a = .22 * U.uDusk.value; this.lampG.rotation.y += dt * (on ? .5 : .15); b.visible = a > .005; if (b.visible) { b.material.uniforms.a.value = a; const d = this.fin != null ? M : _d.set(Math.sin(this.time * .35), -.02, Math.cos(this.time * .35)); b.quaternion.setFromUnitVectors(_u, d); b.scale.set(this.fin != null ? 26 : 13, this.fin != null ? 900 : 240, this.fin != null ? 26 : 13); } }
  slowTick(dt) { this.slow -= dt; if (this.slow > 0) return; this.slow = .5; if (this.stage) { this.shoreD = this.stage.shore ?? 40; this.ui.sb.build.hidden = true; return; } this.ui.sb.build.hidden = !this.ui.onCay(); const p = this.player.pos, T = this.tide; let d = 40; for (const r of [4, 10, 18, 28]) { for (let i = 0; i < 8; i++) { const x = p.x + Math.sin(i * .785) * r, z = p.z + Math.cos(i * .785) * r; if (T.level(x, z) > this.ground.at(x, z)) { d = r; break; } } if (d < 40) break; } this.shoreD = d; const n = regionName(p.x, p.z, p.y); if (n !== this.region && this.mode === 'play' && !this.race.on) { this.region = n; if (!(n === 'The Flats' || n === 'The Shelf Edge' && T.phase === 0) && this.save.step > 0 && p.y < 60) this.ui.regionT(n); } }
  draw(dt) {
    const c = this.cam; c.updateMatrixWorld(); U.uCamP.value.copy(c.position); U.uPlayer.value.copy(this.player.pos); const w = this.sea.surface(c.position.x, c.position.z); U.uUnder.value = c.position.y < w && !(this.sea.pools.some(q => Math.hypot(c.position.x - q.x, c.position.z - q.z) < q.r)) ? 1 : 0; this.water.position.set(c.position.x, 0, c.position.z); this.sky.position.copy(c.position); const P = this.mode === 'title' ? _f.set(11.5, 1.4, 131) : _f.copy(this.mode === 'cine' ? c.position : this.player.pos); if (this.mode === 'cine') this.rig.cineFocus?.(P); this.air.update(this.tide, P); if (this.stage) { this.stage.draw?.(dt); this.stage.land?.userData.update(c.position, this.q.lod); } else { this.flora.update(c.position); this.land.userData.update(c.position, this.q.lod); } this.limbs.flush(); this.glow.flush(); shade.flush(); this.renderer.info.reset(); this.post.render(this.scene, c, this.air, dt);
  }
}
const _d = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), _f = new THREE.Vector3();

// ---- start ----
const $ = id => document.getElementById(id), g = new Game($('c')); window.wsts = g; try { sessionStorage.removeItem('wsts-load'); } catch { /* the page keeps count of failed tries there */ }
// How to play, in one line, to read while the game loads
$('title').classList.toggle('had', g.had); $('keys').append(...(matchMedia('(pointer: coarse)').matches ? [['Left thumb', 'move'], ['Right thumb', 'look'], ['Buttons', 'jump and more']] : [['W A S D', 'move'], ['Mouse', 'look'], ['Space', 'jump']]).map(([k, t]) => { const s = document.createElement('span'), b = document.createElement('kbd'); b.textContent = k; s.append(b, t); return s; }));
// While the game loads, the sea runs out of its own name. For somebody who has been here before, what they won back stays in.
const load = $('load'), logo = document.querySelector('.logo'), back = () => clamp((Math.min(g.save.lv?.at || 1, LEVELS.length + 1) - 1) / LEVELS.length); let shown = 0, goal = 0;
const fill = v => { load.firstElementChild.textContent = Math.round(v * 100) + '%'; load.ariaValueNow = Math.round(v * 100); logo.style.setProperty('--sea', 1 + (back() - 1) * v); }, bar = (v, t) => { goal = v; shown = Math.max(shown, v); fill(shown); if (t) load.lastElementChild.textContent = t; };
const creep = setInterval(() => { if (shown < Math.min(.99, goal + .07)) fill(shown += .004); }, 160); // something always moves, also while a slow line brings the villagers
const oops = m => { clearInterval(creep); load.hidden = false; load.classList.add('bad'); load.lastElementChild.textContent = m; $('start').hidden = true; };
let started = false, back1 = false; try { const [n, at] = JSON.parse(sessionStorage.getItem('wsts-lost') || '[0,0]'); back1 = n > 0 && Date.now() - at < 60e3; } catch { }
// when a new version of the page arrives, keep what has been played so far
try { window.claude?.hot?.snapshot?.(() => { if (started) { g.dirty = true; g.flush(); } return { save: g.save }; }); } catch { }
try {
  await g.boot(bar); clearInterval(creep); load.hidden = true; $('start').hidden = false; $('title').classList.add('live'); for (const [id, ic, t] of [['lvls', 'levels', 'Levels'], ['free', 'compass', 'Explore'], ['opts', 'cog', 'Options'], ['gift', 'gift', 'Daily gift']]) $(id).append(icon(ic, 24), t);
  const L = g.levels, label = () => { const n = L.top, end = n > L.total; $('play').lastChild.textContent = !g.had ? '' : end ? 'Moon Trials' : `Level ${n}: ${L.def(n).name}`; $('lvls').hidden = !g.had; $('free').hidden = n < 4; $('gift').hidden = !g.gift(); const k = Math.floor(back() * 100); $('tag').textContent = back1 ? 'The picture is back. Carry on where you were.' : k >= 100 ? 'All of it is back. For now.' : k ? `${k}% of the sea is back.` : 'It was here yesterday.'; logo.style.setProperty('--sea', back()); }; label(); g.relabel = label;
  $('play').onclick = () => g.play(L.now); $('lvls').onclick = () => { g.audio.start(); g.ui.levels(); }; $('free').onclick = () => g.play(0); $('opts').onclick = () => { g.audio.start(); g.ui.menu(); }; $('gift').onclick = () => { g.audio.start(); g.ui.gift(); };
  // Sound may only begin after a touch: the first one anywhere starts it, later ones bring it back when the phone has put it away
  const wake = () => { const a = g.audio; if (g.halt || document.hidden) return; if (!a.ok) a.start(); else if (a.c.state !== 'running') a.c.resume?.(); }; for (const k of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, wake, { capture: true, passive: true }); g.audio.rec.warm('isles', 'fx');
  // Played sideways: upright, a phone is asked to turn and the game waits
  const up = matchMedia('(orientation: portrait) and (pointer: coarse)'), hand = () => { const v = up.matches && Math.min(innerWidth, innerHeight) < 700; $('turn').hidden = !v; g.wait('upright', v); }; up.addEventListener('change', hand); addEventListener('resize', hand); hand(); try { screen.orientation?.lock?.('landscape').catch(() => { }); } catch { }
  if (location.hash === '#stats') (await import('./stats.js')).stats(g);
  if (!window.__test) { let bad = 0; const loop = t => { requestAnimationFrame(loop); try { g.frame(t); bad = 0; } catch (e) { if (!bad++) console.error(e); if (bad === 45) { g.dirty = true; g.flush(); g.wait('lost', true); g.panel('Something got stuck', 'Start again and carry on at the same level.'); } } }; requestAnimationFrame(loop); }
  window.__ready = true;
} catch (e) { console.error(e); oops(/webgl/i.test(e.message || '') ? 'This browser or device could not start 3D graphics. Try another browser, or turn on hardware acceleration.' : 'Something went wrong while loading. Reload the page to try again.'); window.__err = e.stack || String(e); }

// Keep the save with the person, not just this browser, where the page is allowed to
(async () => {
  try {
    const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc(`data/users/${id}/moonpull`); let busy = false, next; const push = async v => { if (busy) { next = v; return; } busy = true; try { v ? await doc.set({ save: JSON.stringify(v), at: v.at || Date.now() }) : await doc.delete(); } catch { } busy = false; if (next !== undefined) { const n = next; next = undefined; push(n); } };
    let last = 0; g.cloud = v => { if (!v || Date.now() - last > 20000) { last = Date.now(); push(v); } }; const s = await doc.get(); if (s.exists) { const d = s.data(), v = JSON.parse(d.save); if ((v?.at || 0) <= (store.get(KEY + '-wiped') || 0)) return push(null); if (v?.v === 1 && (v.at || 0) > (g.save.at || 0) + 5000 && !started) { store.set(KEY, v); g.save = g.fill(v); g.had = v.step > 0 || v.lv?.at > 1; g.player?.av.setLook(g.save.look); if (g.ui) { g.applyUp(); g.ui.bank(); g.ui.refresh(); g.showLenses(); g.relabel?.(); } } }
  } catch { }
})();
