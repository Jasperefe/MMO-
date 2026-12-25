// Recorded sound: tunes, backgrounds and small sounds (made with music/, stored in sound/). A file is fetched when a world
// needs it and let go again when it has not been heard for a while, so the game starts fast and phones do not run out of memory.
// Everything here says so when it has nothing to play yet; js/audio.js then helps out with sounds it makes itself.
import { PRE, LOOP, FX, VER } from './soundlist.js';

// how loud each one is in the mix; the files themselves are all equally loud within their kind
const TUNE = { hush: 1.25, dusk: 1.1, cave: 1.05, boss: .95 }, STAY = { isles: 1, dusk: 1 }, now = () => performance.now() / 1000, rest = s => new Promise(r => setTimeout(r, s * 1000));

export class Sounds {
  constructor(a) { this.a = a; this.raw = {}; this.buf = {}; this.job = {}; this.bad = {}; this.used = {}; this.at = {}; this.last = {}; this.on = {}; this.name = this.cur = null; this.off = null; }
  // ---- fetching ----
  async bytes(k) { if (this.raw[k]) { const b = this.raw[k]; delete this.raw[k]; return b; } for (let n = 0; ; n++) try { const r = await fetch(`./sound/${k}.mp3?v=${VER[k]}`); if (!r.ok) throw new Error(k + ' ' + r.status); return await r.arrayBuffer(); } catch (e) { if (n > 1) throw e; await rest(1.5 + n * 2); } }
  // Fetch ahead, before anybody has touched the page and sound is allowed
  warm(...L) { for (const k of L) if (!this.raw[k] && !this.buf[k] && !this.job[k]) this.job[k] = this.bytes(k).then(b => { this.raw[k] = b; }, () => { }).then(() => { delete this.job[k]; }); }
  // The sound, or null while it is on its way
  get(k) {
    this.used[k] = now(); const b = this.buf[k]; if (b) return b; const c = this.a.c; if (!c || this.job[k] || this.bad[k] > now()) return null;
    this.job[k] = this.bytes(k).then(b => new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); p?.then?.(ok, no); })).then(b => { this.buf[k] = b; if (k === 'fx') this.mark(b); this.tidy(); }, () => { this.bad[k] = now() + 45; }).then(() => { delete this.job[k]; }); return null;
  }
  gone(k) { return this.bad[k] > now(); }
  // The small sounds share one file. Browsers put a different bit of silence in front of it; a click near the start tells how much
  mark(b) { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * .29 | 0); let at = 0, m = 0; for (let i = 0; i < n; i++) if (Math.abs(d[i]) > m) { m = Math.abs(d[i]); at = i; } this.off = m > .1 ? at / b.sampleRate - .1003 : 0; if (Math.abs(this.off) > .15) this.off = 0; }
  // Unpacked sound is big: keep what is playing, and of the rest only what was heard last
  tidy() { const size = b => b.length * b.numberOfChannels * 4, live = k => k === 'fx' || this.cur?.k === k || this.on[k] || k === this.name, max = (navigator.maxTouchPoints > 1 ? 70 : 130) * 1048576; let all = 0; for (const k in this.buf) all += size(this.buf[k]); for (const k of Object.keys(this.buf).filter(k => !live(k)).sort((a, b) => this.used[a] - this.used[b])) { if (all <= max) break; all -= size(this.buf[k]); delete this.buf[k]; } }
  loop(k, out, from = 0) { const c = this.a.c, b = this.buf[k], s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + LOOP[k]; g.gain.value = 0; s.connect(g); g.connect(out); s.start(c.currentTime + .02, PRE - .02 + from); return { k, s, g, t: c.currentTime + .02, from }; }
  // ---- tunes ----
  // One at a time; a new one comes in while the old one fades. False when it cannot be had at all.
  tune(k) {
    const c = this.a.c, t = c.currentTime; if (k !== this.name) { const o = this.cur, sis = o && STAY[o.k] && STAY[k]; if (o) this.fade(o, sis ? 3 : k ? 1.2 : 2); this.cur = null; this.name = k; this.hold = o ? t + (sis ? 2.3 : .7) : t; /* the old one is nearly gone before the new one begins: two tunes at once are a mess */ }
    if (!k || this.cur) return true; if (!this.get(k)) return !this.gone(k); if (t < this.hold) return true;
    const from = STAY[k] && this.at[k] || 0, o = this.cur = this.loop(k, this.a.tunes, from), late = from ? 4 : .03; o.g.gain.setValueAtTime(0, t); o.g.gain.linearRampToValueAtTime(TUNE[k] || 1, t + .02 + late); return true;
  }
  fade(o, s) { const t = this.a.c.currentTime, g = o.g.gain, v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.linearRampToValueAtTime(0, t + s); try { o.s.stop(t + s + .1); } catch { } if (LOOP[o.k]) this.at[o.k] = (Math.max(0, t - o.t) + o.from) % LOOP[o.k]; }
  // The tune steps back for a moment, so a jingle can be heard
  duck(s = 2, to = .35) { const g = this.a.tunes?.gain, t = this.a.c?.currentTime; if (!g) return; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .05); g.setTargetAtTime(1, t + s, .45); }
  // ---- backgrounds ----
  // Called every moment with how loud a background should be. It fetches itself when wanted and stops when it is not.
  // r: how fast it runs. True while it can be heard.
  bed(k, v, r, out = this.a.amb) {
    let o = this.on[k]; const c = this.a.c, t = c.currentTime; if (!o) { if (v < .004 || !this.get(k)) return false; o = this.on[k] = this.loop(k, out, Math.random() * LOOP[k] * .9); }
    if (o.v == null || Math.abs(v - o.v) > .002 + v * .02) o.g.gain.setTargetAtTime(o.v = v, t, .35); if (r && Math.abs(r - (o.r || 1)) > .01) o.s.playbackRate.setTargetAtTime(o.r = r, t, .2); if (v >= .004) o.idle = 0; else if (!(o.idle ||= t)) o.idle = t; else if (t - o.idle > 6) { try { o.s.stop(); } catch { } delete this.on[k]; return false; } return true;
  }
  // ---- small sounds ----
  // v: how loud, r: how fast and high, pan: -1 to 1, wet: how much room, at: seconds from now, i: which one of its kind
  play(k, { v = 1, r = 1, pan = 0, wet = 0, at = 0, i, bus } = {}) {
    const L = FX[k], b = this.get('fx'), a = this.a, c = a.c; if (!b || !L) return false; let n = i; if (n == null) { n = Math.random() * L.length | 0; if (L.length > 1 && n === this.last[k]) n = (n + 1) % L.length; this.last[k] = n; } const [p, d] = L[n % L.length], t = c.currentTime + at, s = c.createBufferSource(), g = c.createGain(); let x = g;
    s.buffer = b; s.playbackRate.value = r; g.gain.value = v; s.connect(g); if (pan && c.createStereoPanner) { x = c.createStereoPanner(); x.pan.value = pan; g.connect(x); } x.connect(bus || a.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; x.connect(w); w.connect(a.wet); } s.start(t, Math.max(0, p + this.off - .004), d + .03); return true;
  }
  // After the sound was broken: begin again on a fresh start, with everything that was already unpacked
  reborn() { this.cur = null; this.on = {}; this.name = null; this.bad = {}; }
}
