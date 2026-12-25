"""Is every recorded note in tune? Plays each note the tunes really use and measures it a second time, in another way than studio.py did."""
import sys, re, warnings; warnings.filterwarnings('ignore')
from studio import *
import tunes
def f0(x, f):
    """fundamental near f by adding up the first partials (each looked for by itself), weighted by their strength; cents away from f"""
    m = x.mean(1); a = int(.05 * SR); m = m[a:a + int(.9 * SR)]; m = m * np.hanning(len(m)); n = 1 << 18; S = np.abs(np.fft.rfft(m, n)); fr = SR / n; out = []
    for k in range(1, 6):
        lo, hi = f * k * 2 ** (-.7 / 12), f * k * 2 ** (.7 / 12)
        if hi > 9000: break
        i, j = int(lo / fr), int(hi / fr) + 1; q = i + int(np.argmax(S[i:j])); 
        if q in (i, j - 1): continue
        A, B, C = np.log(S[q - 1:q + 2] + 1e-12); p = q + .5 * (A - C) / (A - 2 * B + C); out.append((1200 * np.log2(p * fr / (f * k)), S[q]))
    return out
src = open('tunes.py').read(); used = {}
class Spy(Song):
    def put(s, *a): pass
    def sound(s, k, m, vel, sec=9., lp=None): used.setdefault(k, {}).setdefault(m, 0); used[k][m] += 1; return np.zeros((400, 2), np.float32), 0.
    def hit(s, *a, **k): pass
    def mix(s, *a, **k): return None
tunes.Song = Spy
for n, f in tunes.T.items(): f()
real = Song('x', 100, 1); bad = 0
for k in sorted(used):
    row = []
    for m in sorted(used[k]):
        real.turn = {}; x = np.concatenate([real.sound(k, m, .6, 1.2)[0], np.zeros((SR, 2))])[:int(1.2 * SR)]; P = f0(x, hz(m)); P = P[:1] if k in ('glock', 'marimba', 'xylo') else P
        if not P: row.append((name(m), None)); continue
        c = np.average([a for a, _ in P], weights=[w for _, w in P]); row.append((name(m), round(float(c))))
    off = [f'{a} {b:+d}' for a, b in row if b is not None and abs(b) > 14]; bad += len(off); v = [b for _, b in row if b is not None]; print(f'{k:8s}{len(row):3d} notes, middle {np.median(v):+.0f}, spread {np.std(v):.0f} cents', '| off:' if off else '', ', '.join(off))
print('notes that need a look:', bad)
