// Keeps the best picture this device can hold, and never a blurry one.
// It starts at the top. When frames stay late it steps down once or twice; if that does not make them faster, sharpness was not the problem and it goes straight back up.
const SHARP = { low: 1.5, med: 1.8, high: 2.2 };

export function ladder(q, d) {
  const F = d >= 2 ? 1.5 : 1 + (d - 1) * .4, out = [], add = (n, v) => { const l = out[out.length - 1]; if (!l || l[0] !== n || l[1] - v > .04) out.push([n, Math.round(v * 100) / 100]); };
  if (q !== 'auto') { const T = Math.max(F, Math.min(d, SHARP[q])); add(q, T); add(q, (T + F) / 2); add(q, F); out.floor = out.length - 1; return out; } // the player chose the detail, so only the sharpness moves
  const T = Math.max(F, Math.min(d, SHARP.high)); add('high', T); add('high', (T + F) / 2); add('high', F); add('med', F); add('low', F); out.floor = out.length - 1; add('low', F * .8); add('low', F * .67); return out; // the last two only when it would hardly move otherwise
}

export class Pace {
  constructor({ q = 'auto', d = 1, start = 0 }) { this.q = q; this.d = d; const L = this.L = ladder(q, d); this.i = Math.max(0, Math.min(L.length - 1, start)); this.f = []; this.sum = 0; this.skip = 180; this.late = this.fine = 0; this.wait = 4; this.stuck = 0; this.down = this.up = null; this.v = 0; }
  get rung() { return this.L[this.i]; }
  to(i) { i = Math.max(0, Math.min(this.L.length - 1, i)); this.late = this.fine = 0; this.skip = 24; if (i === this.i) return false; this.i = i; return true; }
  // One frame took this many milliseconds. True when the setting has changed.
  tick(ms) {
    if (this.skip > 0) { this.skip--; return false; } const f = this.f; f.push(ms); this.sum += ms; if (f.length < 70 && (this.sum < 2600 || f.length < 14)) return false;
    f.sort((a, b) => a - b); const a = Math.floor(f.length * .1), b = Math.ceil(f.length * .85); let v = 0; for (let i = a; i < b; i++) v += f[i]; v = this.v = v / (b - a); f.length = 0; this.sum = 0; if (v < 20) this.stuck = 0;
    if (this.down) { // was that step down worth it?
      const D = this.down; if (v < 20 || v < D.was * .88) { this.down = null; this.wait = Math.min(300, Math.max(12, this.wait * 2)); return false; }
      if (D.n < 2 && this.i < this.L.floor) { D.n++; return this.to(this.i + 1); }
      this.down = null; this.stuck = Math.max(D.was, v); return this.to(D.from); // a phone that saves its battery shows 30 pictures a second whatever we do: keep them beautiful
    }
    if (this.up != null) { const from = this.up; this.up = null; if (v > 21) { this.wait = Math.min(300, this.wait * 4); return this.to(from); } return false; }
    if (v > 24) { this.fine = 0; if (++this.late < 2 || v < this.stuck * 1.25 || this.i >= (v > 45 ? this.L.length - 1 : this.L.floor)) return false; this.down = { from: this.i, was: v, n: 1 }; return this.to(this.i + (v > 40 && this.i + 2 <= this.L.floor ? 2 : 1)); }
    this.late = 0; if (v > 18.5) { this.fine = 0; return false; } if (++this.fine < this.wait || !this.i) return false; this.up = this.i; return this.to(this.i - 1);
  }
}
