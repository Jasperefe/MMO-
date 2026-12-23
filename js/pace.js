// Keeps the picture as sharp as this device can manage without losing frames.
// A ladder of settings: climb a rung while frames are on time, step back when they are not, and try less often after each failed climb.
const RUNGS = [['low', .55], ['low', .7], ['low', .85], ['low', 1], ['low', 1.25], ['low', 1.5], ['med', .8], ['med', 1], ['med', 1.25], ['med', 1.5], ['med', 1.8], ['high', .85], ['high', 1], ['high', 1.4], ['high', 1.75], ['high', 2.1]];
const TOP = { low: 1, med: 1.25, high: 1.75 }, SPEED = 1000 / 60;

export function ladder(q, d, coarse) {
  const out = [], add = (n, v) => { const p = Math.min(v, d), l = out[out.length - 1]; if (!l || l[0] !== n || p > l[1] + .01) out.push([n, p]); };
  if (q !== 'auto') { const top = Math.min(d, TOP[q]); for (const v of [.55, .7, .85, 1, 1.25, 1.5]) if (v < top - .05) add(q, v); add(q, top); return out; } // the player chose the detail, so only the sharpness moves
  for (const [n, v] of RUNGS) { const p = Math.min(v, d); if (n === 'med' && p < Math.min(1.5, d) * .75 || n === 'high' && (coarse || p < Math.min(1.8, d) * .85)) continue; add(n, v); } return out;
}

export class Pace {
  constructor({ q = 'auto', d = 1, coarse = false, cores = 4, last = null }) {
    this.q = q; this.d = d; const L = this.L = ladder(q, d, coarse), find = (n, v) => { let b = -1; L.forEach((r, i) => { if (r[0] === n && r[1] <= v + .01) b = i; }); return b; }; let i = q !== 'auto' ? L.length - 1 : coarse ? find('low', 1.25) : cores >= 8 ? find('high', 1.75) : find('med', 1.25);
    if (q === 'auto' && Array.isArray(last)) { const k = find(last[0], +last[1] || 0); if (k >= 0) i = k; } this.i = Math.max(0, i); this.f = []; this.sum = 0; this.skip = 30; this.cap = SPEED; this.wait = 2; this.good = 0; this.probe = -1; this.test = -1; this.calm = 0;
  }
  get rung() { return this.L[this.i]; }
  to(i) { i = Math.max(0, Math.min(this.L.length - 1, i)); this.good = this.calm = 0; this.skip = 20; if (i === this.i) return false; this.i = i; return true; }
  // One frame took this many milliseconds. True when the setting has changed.
  tick(ms) {
    if (this.skip > 0) { this.skip--; return false; } const f = this.f; f.push(ms); this.sum += ms; if (f.length < 75 && (this.sum < 3000 || f.length < 12)) return false;
    f.sort((a, b) => a - b); const n = f.length, m = f[n >> 1], lo = f[Math.floor(n * .15)], hi = f[Math.floor(n * .85)]; f.length = 0; this.sum = 0; if (this.cap > 20 && m < 25) this.cap = SPEED;
    const slow = m > this.cap * 1.26, good = m < this.cap * 1.08 && hi < this.cap * 1.5;
    if (this.probe >= 0) { const from = this.probe; this.probe = -1; if (!good) { this.wait = Math.min(600, this.wait * 4); return this.to(from); } this.good = 0; this.calm++; return false; } // did the last climb work?
    if (slow) {
      // exactly thirty a second whatever we do: a phone saving power, or a browser holding the page back. Then sharpness is not the problem.
      const flat = m > 31 && m < 36 && hi - lo < 4; if (flat && (this.test >= 0 || this.i === 0)) { const back = this.test; this.test = -1; this.cap = 1000 / 30; return back >= 0 && this.to(back); }
      if (flat) { const at = this.i, c = this.to(at - 2); this.test = at; return c; } this.test = -1; this.wait = Math.max(this.wait, 8); return this.to(this.i - (m > this.cap * 2 ? 2 : 1));
    }
    this.test = -1; this.calm++; if (!good) { this.good = 0; return false; } if (++this.good < this.wait || this.i >= this.L.length - 1) return false; const from = this.i, c = this.to(from + 1); this.probe = from; return c;
  }
}
