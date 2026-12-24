// All sound is made here as it plays: the sea, the wind, every hit and splash, and the music.
import { clamp, lerp, damp, smooth, pick } from './core.js';
import { SONGS } from './songs.js';

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
export class Audio {
  constructor(g) { this.g = g; this.ok = false; this.vol = { sfx: .9, music: .7 }; this.song = null; this.last = {}; }
  start() {
    if (this.ok) { this.c.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.c = new AC(); } catch { return; } this.ok = true; const G = v => { const q = c.createGain(); q.gain.value = v; return q; };
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; { const cap = c.createDynamicsCompressor(); cap.threshold.value = -5; cap.knee.value = 3; cap.ratio.value = 20; cap.attack.value = .001; cap.release.value = .12; const trim = G(.86); this.out.connect(cap); cap.connect(trim); trim.connect(c.destination); this.end = trim; } this.master = G(1.15); this.master.connect(this.out); this.sfx = G(this.vol.sfx); this.mus = G(this.vol.music); this.amb = G(this.vol.sfx * .9); for (const b of [this.sfx, this.mus, this.amb]) b.connect(this.master);
    const n = c.sampleRate * 2, nb = this.nb = c.createBuffer(1, n, c.sampleRate), d = nb.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .03; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; d[i] = (b0 + b1 + b2 + w * .05) * 1.4; }
    const L = c.sampleRate * 2.6, ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * lerp(.7, .12, t); q[i] = lp * Math.pow(1 - t, 2.6) * (i < 200 ? i / 200 : 1); } } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = G(.9); this.rev.connect(rg); rg.connect(this.master); this.wet = G(.35); this.wet.connect(this.rev); this.mwet = G(.5); this.mwet.connect(this.rev);
    // beds of noise that never stop, only change
    const bed = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = .8 + Math.random() * .4; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q || .5; const v = G(0); s.connect(F); F.connect(v); v.connect(this.amb); s.start(0, Math.random()); return { F, v }; }; this.surf = bed('lowpass', 700); this.wash = bed('bandpass', 1800, .6); this.wind = bed('bandpass', 420, 1.2); this.rush = bed('bandpass', 900, .8); this.under = bed('lowpass', 160); this.roar = bed('lowpass', 240);
    this.next = c.currentTime + .1; this.step16 = 0; this.pad = null; this.gullT = 3;
  }
  setVol(k, v) { this.vol[k] = v; if (!this.ok) return; if (k === 'music') this.mus.gain.value = v; else { this.sfx.gain.value = v; this.amb.gain.value = v * .9; } }
  // one voice: f slides to f2, a = attack, d = decay
  tone(o) { if (!this.ok) return; const c = this.c, t = o.t ?? c.currentTime, s = c.createOscillator(), v = c.createGain(), a = o.a ?? .004, d = o.d ?? .2; s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + (o.sl ?? d)); if (o.det) s.detune.value = o.det; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(o.v ?? .2, t + a); v.gain.exponentialRampToValueAtTime(.0006, t + a + d); let x = s; if (o.lp) { const F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.setValueAtTime(o.lp, t); if (o.lp2) F.frequency.exponentialRampToValueAtTime(o.lp2, t + d); F.Q.value = o.q || .7; s.connect(F); x = F; } x.connect(v); v.connect(o.bus || this.sfx); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; v.connect(w); w.connect(o.bus === this.mus ? this.mwet : this.wet); } s.start(t); s.stop(t + a + d + .05); }
  noise(o) { if (!this.ok) return; const c = this.c, t = o.t ?? c.currentTime, s = c.createBufferSource(), F = c.createBiquadFilter(), v = c.createGain(), a = o.a ?? .003, d = o.d ?? .15; s.buffer = this.nb; s.playbackRate.value = o.r || 1; F.type = o.type || 'bandpass'; F.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) F.frequency.exponentialRampToValueAtTime(o.f2, t + d); F.Q.value = o.q ?? .8; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(o.v ?? .3, t + a); v.gain.exponentialRampToValueAtTime(.0006, t + a + d); s.connect(F); F.connect(v); v.connect(o.bus || this.sfx); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; v.connect(w); w.connect(this.wet); } s.start(t, Math.random() * 1.5); s.stop(t + a + d + .05); }
  pluck(m, v = .2, t, bus, wet = .4) { const f = hz(m), b = bus || this.sfx; this.tone({ f, v, a: .003, d: 1.1, t, bus: b, wet }); this.tone({ f: f * 3.0, v: v * .28, a: .002, d: .22, t, bus: b }); this.tone({ f: f * 6.7, v: v * .10, a: .001, d: .07, t, bus: b }); }
  bell(m, v = .2, len = 3, t, bus) { const f = hz(m); [[1, 1, 1], [2.0, .55, .8], [2.76, .38, .55], [4.07, .22, .35], [5.4, .16, .28], [8.2, .07, .15]].forEach(([r, a, l]) => this.tone({ f: f * r, v: v * a, a: .003, d: len * l, t, bus, wet: .6 })); this.tone({ f: f * 1.004, v: v * .5, d: len * .9, t, bus }); }
  // no more than one of a kind in a short time
  lim(k, s) { const t = this.c?.currentTime || 0; if (t - (this.last[k] || -9) < s) return false; this.last[k] = t; return this.ok; }
  chord(ms, v = .14, gap = .07) { if (!this.ok) return; const t = this.c.currentTime; ms.forEach((m, i) => this.pluck(m, v, t + i * gap)); }

  step(s) { const k = .8 + Math.random() * .4; if (s === 'water') this.noise({ f: 900 * k, f2: 400, v: .22, d: .16, q: .7 }); else if (s === 'wet') { this.noise({ f: 520 * k, f2: 260, v: .26, d: .11, q: 1 }); this.noise({ f: 2600 * k, v: .06, d: .05 }); } else if (s === 'wood') { this.tone({ f: 170 * k, f2: 110, v: .13, d: .07, type: 'triangle' }); this.noise({ f: 900 * k, v: .08, d: .04 }); } else if (s === 'snow') { this.noise({ f: 1500 * k, f2: 620, v: .17, d: .11, q: .8 }); this.noise({ f: 4300 * k, v: .045, d: .05 }); } else if (s === 'stone') this.noise({ f: 2100 * k, v: .12, d: .045, q: 1.6 }); else if (s === 'grass') this.noise({ f: 3300 * k, v: .09, d: .09, q: .5 }); else this.noise({ f: 1400 * k, f2: 700, v: .13, d: .1, q: .6 }); }
  jump() { this.tone({ f: 250, f2: 470, v: .09, d: .14, type: 'triangle' }); this.noise({ f: 900, f2: 2200, v: .06, d: .12 }); }
  skate(p) { this.noise({ f: 3100, f2: 1500, v: .05 + .06 * p, d: .20, q: 1.3 }); }
  land(s, v) { this.step(s); if (v > 8) this.tone({ f: 110, f2: 55, v: clamp(v * .012, .05, .3), d: .16 }); }
  splash(k = .5) { if (!this.lim('sp', .06)) return; this.noise({ f: 1500, f2: 500, v: .4 * k + .08, d: .35 + k * .4, q: .5, wet: .3 }); this.noise({ f: 4200, f2: 2400, v: .14 * k, d: .5, q: .4 }); this.tone({ f: 160, f2: 70, v: .16 * k, d: .2 }); }
  plop(k = 1) { this.tone({ f: 420, f2: 900, v: .13 * k, d: .08 }); this.noise({ f: 1200, v: .1 * k, d: .1 }); }
  gasp(hard) { this.noise({ f: 900, f2: 2400, v: hard ? .2 : .08, d: .25, a: .05, q: 2 }); }
  cape(o) { this.noise({ f: o ? 500 : 1400, f2: o ? 1500 : 400, v: .22, d: .24, a: .03, q: .6 }); if (o) this.tone({ f: 330, f2: 500, v: .05, d: .2, type: 'triangle' }); }
  throw() { this.noise({ f: 700, f2: 3000, v: .18, d: .16, a: .02, q: 1.4 }); this.tone({ f: 620, f2: 1240, v: .05, d: .14, type: 'triangle' }); }
  clink() { this.tone({ f: 2100, v: .11, d: .28, wet: .4 }); this.tone({ f: 3170, v: .07, d: .2 }); this.tone({ f: 1260, v: .07, d: .12, type: 'triangle' }); }
  zip() { this.tone({ f: 190, f2: 720, v: .10, d: .42, type: 'sawtooth', lp: 1300, sl: .4 }); this.noise({ f: 600, f2: 2600, v: .2, d: .45, a: .06, q: .9 }); }
  fling() { this.noise({ f: 2600, f2: 600, v: .2, d: .3, q: .7 }); this.tone({ f: 520, f2: 880, v: .08, d: .18, type: 'triangle' }); }
  swing(n) { this.noise({ f: 900 + n * 200, f2: 2600 - n * 500, v: .2 + n * .05, d: .14 + n * .05, a: .015, q: 1.1 }); }
  bonk(h) { this.tone({ f: h ? 210 : 280, f2: h ? 60 : 110, v: h ? .4 : .28, d: h ? .22 : .13, type: 'triangle' }); this.noise({ f: 1800, f2: 500, v: .26, d: .09, q: .7 }); this.tone({ f: h ? 520 : 700, v: .08, d: .06, type: 'square', lp: 1800 }); }
  clank(k = 1) { if (!this.lim('ck', .05)) return; for (const f of [820, 1370, 2210, 3140]) this.tone({ f: f * (.96 + Math.random() * .08), v: .08 * k, d: .22, type: 'triangle', wet: .3 }); this.noise({ f: 3800, v: .12 * k, d: .04 }); }
  rip(big) { this.noise({ f: 600, f2: 2600, v: .4, d: big ? .5 : .24, q: .7 }); for (let i = 0; i < (big ? 9 : 4); i++) this.noise({ t: this.c?.currentTime + i * .04 + Math.random() * .03, f: 900 + Math.random() * 1800, v: .22, d: .05, q: 2 }); this.tone({ f: 200, f2: 90, v: .25, d: .2, type: 'triangle' }); }
  tug() { this.tone({ f: 140, f2: 300, v: .16, d: .14, type: 'triangle' }); this.noise({ f: 700, f2: 1500, v: .12, d: .12 }); }
  dig(n) { this.noise({ f: 420, f2: 900, v: .32, d: .2, q: .7 }); this.tone({ f: 120 + n * 35, f2: 180 + n * 60, v: .22, d: .16, type: 'triangle' }); }
  open(big) { this.chord(big ? [62, 66, 69, 74, 78, 81] : [66, 69, 74, 78], .15, big ? .075 : .06); this.noise({ f: 300, f2: 800, v: .16, d: .22 }); }
  pop() { this.tone({ f: 340, f2: 980, v: .22, d: .09 }); this.noise({ f: 1600, v: .18, d: .09 }); }
  burrow() { this.noise({ f: 300, f2: 700, v: .3, d: .5, a: .08, q: .7 }); }
  rattle(big) { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < (big ? 10 : 6); i++) this.noise({ t: t + i * .045, f: (big ? 700 : 1700) + (i % 2) * 500, v: big ? .28 : .15, d: .035, q: 3 }); }
  scuttle() { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < 9; i++) this.noise({ t: t + i * .055, f: 2200 + Math.random() * 900, v: .08, d: .025, q: 2 }); }
  tick() { if (this.lim('tk', .045)) this.noise({ f: 1500 + Math.random() * 900, v: .06, d: .03, q: 2.2 }); }
  thud() { this.tone({ f: 120, f2: 48, v: .32, d: .22 }); this.noise({ f: 340, v: .18, d: .14 }); }
  boom(k = 1) { this.tone({ f: 130, f2: 32, v: .5 * Math.min(k, 1.2), d: .55, wet: .3 }); this.noise({ f: 700, f2: 120, v: .5 * Math.min(k, 1.2), d: .5, type: 'lowpass', wet: .4 }); this.noise({ f: 2600, f2: 800, v: .16, d: .2 }); }
  cannon() { this.tone({ f: 170, f2: 44, v: .42, d: .32 }); this.noise({ f: 900, f2: 200, v: .36, d: .28, type: 'lowpass', wet: .3 }); }
  groan(k = 1) { this.tone({ f: 74 * k, f2: 46, v: .32, d: 1.2, a: .1, type: 'sawtooth', lp: 420, lp2: 160, sl: 1.2, wet: .5 }); this.tone({ f: 111 * k, f2: 62, v: .16, d: 1.0, a: .12, type: 'square', lp: 300, sl: 1 }); this.noise({ f: 240, f2: 120, v: .3, d: 1.1, a: .1, q: 1.4 }); }
  hurt() { this.tone({ f: 420, f2: 170, v: .22, d: .22, type: 'triangle' }); this.noise({ f: 1100, f2: 400, v: .24, d: .13 }); }
  crash() { this.noise({ f: 900, f2: 200, v: .8, d: 1.6, type: 'lowpass', wet: .5 }); this.noise({ f: 3000, f2: 900, v: .35, d: 1.1, q: .4 }); this.tone({ f: 90, f2: 30, v: .5, d: .9 }); }
  chirp(k = 1) { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < 3; i++) this.tone({ t: t + i * .09, f: 900 * k, f2: 1500 * k, v: .09, d: .07, type: 'triangle' }); }
  ping(h) { if (this.lim('ping', .12)) this.tone({ f: lerp(620, 1180, h), v: .035 + h * .045, d: .12, wet: .3 }); }
  drum(n) { this.tone({ f: 96 + (n % 5) * 13, f2: 52, v: .5, d: .38, wet: .25 }); this.noise({ f: 700, v: .16, d: .06 }); this.pluck(50 + [0, 3, 5, 7, 10][n % 5], .1); }
  note(i) { const m = [62, 64, 66, 69, 71, 74, 76, 78][i]; this.pluck(m, .3); this.pluck(m - 12, .16); this.tone({ f: 120, f2: 60, v: .2, d: .16 }); }
  templeBell(i) { this.bell([57, 60, 62, 64, 67][i], .26, 3.4); }
  // the pocket bell, and all that water on its way
  tideFlip(up) { if (!this.ok) return; const t = this.c.currentTime; this.bell(up ? 81 : 76, .20, 1.8, t); this.bell(up ? 88 : 69, .10, 1.4, t + .05); this.noise({ t: t + .04, f: up ? 260 : 1500, f2: up ? 1700 : 240, v: .42, d: 1.05, a: .12, type: 'lowpass', wet: .3 }); this.noise({ t: t + .1, f: up ? 1800 : 3200, f2: up ? 3600 : 900, v: .12, d: .8, a: .15, q: .7 }); }
  moonBell() { if (!this.ok) return; const t = this.c.currentTime; this.bell(45, .5, 7, t); this.bell(52, .22, 5, t + .02); this.tone({ f: 55, v: .35, d: 4, t, wet: .5 }); }
  warn(n) { if (!this.ok) return; const t = this.c.currentTime; for (let i = 0; i < n; i++) { this.bell(69, .16, 1.6, t + i * .55); this.bell(64, .12, 1.6, t + i * .55 + .27); } }
  whale(k) { if (!this.ok) return; const t = this.c.currentTime, b = pick([130, 147, 165]); this.tone({ t, f: b, f2: b * 1.9, v: .16 * k, a: .7, d: 1.9, sl: 1.6, wet: 1.1 }); this.tone({ t: t + 1.7, f: b * 1.9, f2: b * 1.2, v: .13 * k, a: .5, d: 2.4, sl: 2.2, wet: 1.1 }); this.tone({ t, f: b * .5, f2: b * .95, v: .10 * k, a: .7, d: 2.4, sl: 1.8, wet: .8 }); }
  bite() { this.tone({ f: 880, v: .16, d: .09, type: 'triangle' }); if (this.ok) this.tone({ t: this.c.currentTime + .1, f: 1320, v: .18, d: .16, type: 'triangle' }); this.splash(.4); }
  reelStart() { this.tone({ f: 300, f2: 620, v: .12, d: .16, type: 'triangle' }); }
  reel(dt, ten) { this.rt = (this.rt || 0) - dt; if (this.rt < 0) { this.rt = lerp(.085, .05, ten); this.noise({ f: 2400 + ten * 1800, v: .07 + ten * .05, d: .018, q: 4 }); } }
  snap() { this.noise({ f: 3600, v: .3, d: .05 }); this.tone({ f: 900, f2: 180, v: .16, d: .28, type: 'triangle' }); }
  coin(n = 1) { if (!this.lim('coin', .045)) return; this.ci = (this.c.currentTime - (this.ct || 0) < .5 ? Math.min((this.ci || 0) + 1, 9) : 0); this.ct = this.c.currentTime; this.pluck([74, 76, 78, 81, 83, 86, 88, 90, 93, 95][this.ci], .10, undefined, null, .25); }
  bank() { if (this.lim('bk', .05)) this.pluck(pick([78, 81, 83, 86, 90]), .07); }
  win(k = 0) { this.chord([[69, 74, 78], [62, 66, 69, 74, 78, 81, 86], [62, 69, 74, 78, 81, 86, 90, 93]][k], .17, .085); }
  quest() { this.chord([66, 69, 74], .13, .1); } lose() { this.tone({ f: 300, f2: 200, v: .12, d: .2, type: 'triangle' }); if (this.ok) this.tone({ t: this.c.currentTime + .15, f: 230, f2: 140, v: .13, d: .3, type: 'triangle' }); }
  item() { this.chord([62, 66, 69, 74, 76, 78, 81, 86, 90], .16, .07); this.bell(74, .08, 2.4); }
  light() { this.noise({ f: 500, f2: 1800, v: .2, d: .4, a: .05 }); this.chord([69, 74, 78, 81], .13, .09); }
  gate(n) { this.pluck(69 + [0, 2, 5, 7, 9, 12][n % 6], .2); this.pluck(81 + [0, 2, 5, 7, 9, 12][n % 6], .1); } count(go) { this.tone({ f: go ? 880 : 440, v: .2, d: go ? .5 : .16, type: 'triangle' }); if (go) this.tone({ f: 1320, v: .1, d: .5, type: 'triangle' }); }
  place() { this.tone({ f: 190, f2: 120, v: .28, d: .12, type: 'triangle' }); this.noise({ f: 1100, v: .14, d: .07 }); this.pluck(74, .08); }
  click() { this.tone({ f: 720, f2: 900, v: .07, d: .05, type: 'triangle' }); } openUI() { this.noise({ f: 700, f2: 1700, v: .08, d: .12 }); this.tone({ f: 420, f2: 640, v: .06, d: .1, type: 'triangle' }); }
  voice(k) { this.vk = k || 0; } blip() { if (this.lim('bl', .05)) this.tone({ f: hz(58 + (this.vk || 0) * 1.7 + Math.random() * 5), f2: hz(60 + (this.vk || 0) * 1.7 + Math.random() * 6), v: .05, d: .055, type: 'triangle', lp: 1900 }); }
  music(s) { this.song = s; }

  update(dt) {
    if (!this.ok) return; const g = this.g, c = this.c, T = g.tide, p = g.player.pos, cam = g.cam.position, t = c.currentTime, set = (q, v, k = .25) => q.setTargetAtTime(v, t, k), lvl = T.level(cam.x, cam.z), dep = lvl - g.ground.at(p.x, p.z), un = cam.y < g.sea.surface(cam.x, cam.z), alt = clamp((cam.y - lvl) / 40), near = dep > .3 ? 1 : smooth(26, 2, g.shoreD || 30), sp = g.player.vel.length();
    if (g.stage?.hear) { g.stage.hear(this, set, dt); this.mwetV = T.dusk; this.play(); return; }
    const wv = .55 + .45 * Math.sin(t * .8) * Math.sin(t * .31 + 1); set(this.surf.v.gain, un ? .02 : .19 * near * wv * (1 - alt * .8), .5); set(this.wash.v.gain, un ? 0 : .055 * near * (.4 + .6 * Math.max(0, Math.sin(t * .8 - .6))) * (1 - alt), .5); set(this.under.v.gain, un ? .5 : 0, .1); set(this.wind.v.gain, un ? 0 : .02 + alt * .15 + T.dusk * .025, .6); set(this.wind.F.frequency, 340 + alt * 380 + Math.sin(t * .4) * 90, .8); set(this.rush.v.gain, un ? 0 : clamp((sp - 8) / 20) * .32, .12); set(this.rush.F.frequency, 500 + sp * 45, .15);
    const w = T.phase === 3 ? smooth(150, 6, Math.abs(Math.hypot(p.x, p.z) - T.front)) * (T.front > 2 ? 1 : .2) : T.phase === 1 ? .16 * smooth(0, 4, T.t) * smooth(34, 20, T.t) : 0; set(this.roar.v.gain, w * 1.5 * (un ? .5 : 1), .3); set(this.roar.F.frequency, 180 + w * 700, .3);
    this.gullT -= dt; if (this.gullT < 0) { this.gullT = 4 + Math.random() * 9; if (!un && T.dusk < .4 && p.y > -3) { const f = 1150 + Math.random() * 350, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.tone({ t: t + i * .24, f: f * 1.15, f2: f * .74, v: .022, a: .03, d: .19, type: 'sawtooth', lp: 2600, wet: .8, bus: this.amb }); } }
    this.mwetV = T.dusk; this.play();
  }
  // ---- music ----
  // The Ring's tune, in D. By day it is a kalimba walk; at dusk the same tune slows down and turns to B minor.
  play() {
    const c = this.c, g = this.g, S = this.song || (g.jam > .3 ? 'jam' : 'walk'), dusk = g.tide.dusk, own = SONGS[S], bpm = own ? own.bpm : S === 'boss' ? 140 : S === 'race' ? 148 : S === 'jam' ? 116 : S === 'end' ? 80 : lerp(92, 74, smooth(.3, .8, dusk)), s16 = 60 / bpm / 4; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .16) { own ? own.beat(this, this.step16, this.next, s16) : this.beat(S, this.step16, this.next, s16, dusk); this.next += s16; this.step16 = (this.step16 + 1) % 512; }
  }
  beat(S, n, t, s, dusk) {
    const b = this.mus, i = n % 16, bar = (n >> 4), P = (m, v, q = 0) => this.pluck(m, v, t + q, b, .55), kick = v => this.tone({ t, f: 120, f2: 45, v, d: .2, bus: b }), hat = v => this.noise({ t, f: 7000, v, d: .03, q: .6, bus: b }), tom = (f, v) => { this.tone({ t, f, f2: f * .55, v, d: .24, bus: b, wet: .3 }); };
    if (S === 'walk' || S === 'end') {
      // eight bars: a question, an answer, and a rest long enough to hear the sea
      const low = dusk > .5, A = [[74, 0, 0, 69, 0, 0, 71, 0, 66, 0, 0, 0, 69, 0, 0, 0], [69, 0, 0, 0, 64, 0, 66, 0, 69, 0, 0, 0, 0, 0, 0, 0], [71, 0, 0, 74, 0, 0, 76, 0, 74, 0, 0, 0, 71, 0, 69, 0], [69, 0, 0, 0, 0, 0, 0, 0, 0, 0, 66, 0, 64, 0, 0, 0], [74, 0, 0, 69, 0, 0, 71, 0, 78, 0, 0, 0, 76, 0, 0, 0], [74, 0, 71, 0, 0, 0, 69, 0, 71, 0, 0, 0, 0, 0, 0, 0], [66, 0, 0, 69, 0, 0, 71, 0, 69, 0, 0, 66, 0, 0, 64, 0], [62, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]], sec = bar % 16, on = S === 'end' || sec < 8, m = A[sec % 8][i];
      const C = low ? [[47, 54, 59, 62], [43, 50, 59, 62], [40, 47, 55, 59], [42, 49, 57, 61]] : [[50, 57, 62, 66], [47, 54, 62, 66], [43, 50, 59, 62], [45, 52, 57, 61]], ch = C[(bar >> 1) % 4];
      if (m && on) P(low ? m - 3 : m, low ? .12 : .15); if (m && on && S === 'end') this.tone({ t, f: hz(m + 12), v: .05, a: .02, d: .8, bus: b, wet: .7 });
      if (i === 0 && bar % 2 === 0) for (const q of ch) for (const d of [-5, 5]) this.tone({ t, f: hz(q), det: d, v: low ? .026 : .017, a: 1.4, d: s * 32, type: 'sawtooth', lp: low ? 520 : 760, bus: b, wet: .7 });
      if (!low && (i === 0 || i === 6 || i === 10)) P(ch[[0, 1, 2][i === 0 ? 0 : i === 6 ? 1 : 2]] , .07); if (low && (i === 0 || i === 8)) P(ch[i ? 2 : 0], .06); if (low && (i === 4 || i === 12) && !on) P(ch[3] + 12 + (i === 12 ? 2 : 0), .045);
      if (!low && on && (i === 4 || i === 12)) hat(.018); if (!low && on && i % 4 === 2) hat(.010); if (S === 'end' && (i === 0 || i === 8)) kick(.2);
    } else if (S === 'race' || S === 'jam') {
      const A = [[74, 0, 74, 69, 0, 69, 71, 0, 66, 0, 66, 69, 0, 71, 0, 0], [69, 0, 69, 64, 0, 64, 66, 0, 69, 0, 71, 0, 74, 0, 0, 0], [71, 0, 71, 74, 0, 74, 76, 0, 78, 0, 76, 0, 74, 0, 71, 0], [69, 0, 71, 0, 69, 0, 66, 0, 64, 0, 66, 0, 69, 0, 0, 0]][bar % 4][i], C = [50, 47, 43, 45][bar % 4]; if (S === 'race' && A) { P(A, .15); P(A + 12, .05); } if (i % 4 === 0) { kick(.34); this.tone({ t, f: hz(C - 12), v: .2, d: .22, type: 'triangle', bus: b }); } if (i % 8 === 4) { this.noise({ t, f: 1900, v: .15, d: .1, bus: b }); } if (i % 2 === 0) hat(i % 4 === 2 ? .06 : .03); if ([3, 6, 11, 14].includes(i)) tom(210 + (i % 5) * 24, .15); if ([2, 6, 10, 14].includes(i)) this.tone({ t, f: hz(C + 12 + [0, 7, 12, 7][i >> 2]), v: .06, d: .12, type: 'square', lp: 1300, bus: b });
    } else if (S === 'boss') {
      const R = [38, 38, 41, 36][(bar >> 1) % 4]; if ([0, 3, 6, 8, 11, 14].includes(i)) { this.tone({ t, f: hz(R), v: .17, d: .16, type: 'sawtooth', lp: 480, bus: b }); this.tone({ t, f: hz(R + 12), v: .07, d: .13, type: 'sawtooth', lp: 900, bus: b }); } if (i === 0 || i === 6 || i === 8) tom(92, .5); if (i === 4 || i === 12) { tom(150, .34); this.noise({ t, f: 1400, v: .2, d: .12, bus: b, wet: .3 }); } if (i > 12 && bar % 2) tom(120 + (i - 12) * 28, .28); if (i % 2 === 0) hat(.04);
      const m = [[62, 0, 0, 0, 65, 0, 64, 0, 62, 0, 0, 0, 0, 0, 0, 0], [57, 0, 0, 0, 60, 0, 58, 0, 57, 0, 0, 0, 0, 0, 0, 0], [65, 0, 0, 0, 69, 0, 67, 0, 65, 0, 64, 0, 62, 0, 0, 0], [61, 0, 0, 0, 0, 0, 64, 0, 0, 0, 0, 0, 57, 0, 0, 0]][bar % 4][i]; if (m && bar % 8 > 1) { this.tone({ t, f: hz(m), v: .10, a: .02, d: .4, type: 'sawtooth', lp: 1500, bus: b, wet: .5 }); this.tone({ t, f: hz(m - 12), v: .08, a: .02, d: .4, type: 'square', lp: 700, bus: b }); }
    }
  }
}
