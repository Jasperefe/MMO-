"""Background sounds that run in a circle, built from CC0 recordings (OpenGameArt). python3 loops.py [name ...]"""
import numpy as np, subprocess, sys, pathlib, warnings
warnings.filterwarnings('ignore')
from scipy.ndimage import map_coordinates
from scipy.signal import butter, sosfilt
from band import SR, db, around, loud
OGA = pathlib.Path('./oga'); PK = pathlib.Path('./package/public/sounds'); HERE = pathlib.Path('.')
def ff(p):
    o = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-af', 'aresample=44100:resampler=soxr' if False else 'aresample=44100', '-f', 'f32le', '-ac', '2', '-'], capture_output=True, check=True).stdout; return np.frombuffer(o, np.float32).reshape(-1, 2).astype(float)
def oga(n, pat): L = sorted((OGA / f'opengameart-sound-effect-{n}').rglob(pat)); assert L, pat; return [ff(p) for p in L]
rms = lambda x: np.sqrt((x ** 2).mean())
unit = lambda x: x / rms(x) * .1
def flt(x, lo=None, hi=None, o=2):
    def f(y):
        if lo: y = sosfilt(butter(o, lo, 'high', fs=SR, output='sos'), y, axis=0)
        if hi: y = sosfilt(butter(o, hi, fs=SR, output='sos'), y, axis=0)
        return y
    return f(x)
def rate(x, q): m = int((len(x) - 2) / q); return np.stack([map_coordinates(x[:, c], [np.arange(m) * q], order=1, mode='nearest') for c in (0, 1)], 1)
def ring(x, sec, fade=3.):
    """a piece of a long recording whose end runs into its beginning"""
    n, k = int(sec * SR), int(fade * SR); assert len(x) >= n + k, (len(x) / SR, sec, fade); y = x[:n].copy(); w = np.linspace(0, np.pi / 2, k)[:, None]; y[:k] = x[:k] * np.sin(w) + x[n:n + k] * np.cos(w); return y
def long(x, sec, seed=1, fade=.8, vary=.06):
    """a short loop made long: pieces of it, each a little different, laid over each other"""
    r = np.random.default_rng(seed); n = int(sec * SR); out = np.zeros((n, 2)); k = int(fade * SR); t = 0
    while t < n:
        p = rate(x, r.uniform(1 - vary, 1 + vary)); m = len(p); assert m > 2 * k; w = np.ones(m); w[:k] = np.sin(np.linspace(0, np.pi / 2, k)); w[-k:] = np.cos(np.linspace(0, np.pi / 2, k)); last = t + 2 * m - 3 * k > n and t + m - k < n and n - (t + m - k) < 3 * k; p = p if r.random() < .5 else p[:, ::-1]; np.add.at(out, (t + np.arange(m)) % n, p * w[:, None]); t += m - k
    return out
def noise(n, r, low, high, slope=1.):
    F = np.fft.rfftfreq(n, 1 / SR); S = np.fft.rfft(r.normal(size=(n, 2)), axis=0); return unit(np.fft.irfft(S * ((F > low) * (1 / (1 + (F / high) ** (2 * slope))))[:, None], n, axis=0))
def slow(n, r, k=4, lo=.4):
    """a gentle up and down that also runs in a circle"""
    t = np.arange(n) / n * 2 * np.pi; y = sum(r.uniform(.4, 1) / (i ** .5) * np.sin(i * t + r.uniform(0, 6.28)) for i in range(1, k + 1)); y = (y - y.min()) / (y.max() - y.min()); return (lo + (1 - lo) * y)[:, None]
def hall(x, secs=3., bright=3500, seed=8, pre=.02):
    r = np.random.default_rng(seed); k = min(int(secs * 1.5 * SR), len(x)); t = np.arange(k) / SR; ir = r.normal(size=(k, 2)) * np.exp(-6.9 * t / secs)[:, None]; ir[:int(pre * SR)] = 0; ir = flt(ir, 150, bright, 1); ir /= np.sqrt((ir ** 2).sum(0)); n = len(x); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)
def add(out, y, t, g=1., pan=0.): lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.41; np.add.at(out, (int(t * SR) + np.arange(len(y))) % len(out), y * lr * g)
def gusts(k, r, lo=.15, waves=7):
    """0 to 1, soft and strong wind, running in a circle; short bursts ride on long ones"""
    t = np.arange(k) / k * 2 * np.pi; y = sum(r.uniform(.5, 1) / i ** .45 * np.sin(i * t + r.uniform(0, 6.28)) for i in range(1, waves + 1)); y = (y - y.min()) / (y.max() - y.min()); z = sum(r.uniform(.3, 1) / i ** .3 * np.sin(i * t + r.uniform(0, 6.28)) for i in range(waves, waves * 5)); z = z / np.abs(z).max(); return np.clip(lo + (1 - lo) * y ** 1.4 * (1 + .28 * z), .02, 1.2)
def windy(sec, seed, soft=240, strong=1100, slope=1.5, lo=.15, waves=7):
    """wind: noise whose colour opens up when it blows harder; left and right differ a little"""
    H = 1024; r = np.random.default_rng(seed); k = int(sec * SR / H); n = k * H; W = np.hanning(4 * H + 1)[:-1]; f = np.fft.rfftfreq(4 * H, 1 / SR)[:, None]; g = gusts(k, r, lo, waves); out = np.zeros((n, 2))
    for c in (0, 1):
        gg = np.clip(.8 * g + .2 * gusts(k, r, lo, waves), .02, 1.2); fc = soft + (strong - soft) * gg ** 1.3; X = np.fft.rfft(r.normal(size=(4 * H, k)) , axis=0) * gg ** 1.15 / (1 + (f / fc) ** (2 * slope)) ** .5 * (f / (f + 60)); y = np.fft.irfft(X, axis=0) * W[:, None]; i = (np.arange(k) * H)[None] + np.arange(4 * H)[:, None]; np.add.at(out[:, c], i % n, y)
    return unit(out), g
T = {}
def loop(f): T[f.__name__] = f; return f
@loop
def beach(sec=48):
    """small waves, one after the other"""
    r = np.random.default_rng(4); n = int(sec * SR); W = [unit(w) for w in oga(11, 'wave_0*jasinski*')]; out = np.zeros((n, 2)); t = 0.; k = 0
    while t < sec - .8:
        w = W[k % 4 if k % 5 else int(r.integers(4))]; q = r.uniform(.42, .72); y = rate(w, q); m = len(y); e = np.linspace(0, 1, m); env = np.minimum(1, e / .30) ** 1.4 * np.minimum(1, (1 - e) / .55) ** 1.3; add(out, y * env[:, None], t, r.uniform(.55, 1.), r.uniform(-.7, .7)); t += r.uniform(1.9, 3.3); k += 1
    out += noise(n, r, 60, 500, .8) * .26 * slow(n, r, 5, .6); return around(out, lambda x: flt(flt(x, 90, None, 1), None, 7000)), -24
@loop
def wind(sec=40):
    """the open sea floor and the hills: wind that comes and goes"""
    x, g = windy(sec, 5, 220, 1000, 1.35, .18); return around(x, lambda q: flt(q, 60, 6000, 1)), -26
@loop
def snow(sec=40):
    """a cold wind that whistles round the corners now and then"""
    r = np.random.default_rng(6); x, g = windy(sec, 6, 300, 1700, 1.2, .2, 8); W = [unit(ff(p)) for p in sorted((OGA / 'opengameart-sound-effect-11/wind').rglob('Wind*.ogg'))[:2]]; W = [q for q in W if len(q) > 4 * SR]; y = np.zeros_like(x); t = 1.
    while t < sec - 2: p = rate(W[int(r.integers(len(W)))], r.uniform(.85, 1.5)); add(y, p * np.sin(np.linspace(0, np.pi, len(p)))[:, None], t, r.uniform(.25, .6), r.uniform(-.8, .8)); t += r.uniform(3.5, 7.5)
    return around(x + flt(y, 250, 3000, 1) * .55 + hall(flt(y, 300, 2500, 1), 2.4, 2500) * .25, lambda q: flt(q, 110, 7000, 1)), -26
@loop
def under(sec=30):
    """under water: a deep hum and bubbles"""
    r = np.random.default_rng(7); n = int(sec * SR); x = noise(n, r, 35, 150, 1.4) * slow(n, r, 4, .6); B = [unit(q) for q in oga(10, 'loop_bubbles*') + oga(9, 'bubbles-loop*')]; S = [q / np.abs(q).max() for q in oga(10, 'bubble_0*') + oga(9, 'bubbles-single*')]
    x += flt(long(B[0], sec, 3), 120, 1500, 1) * .22 * slow(n, r, 5, .1); x += flt(long(B[2], sec, 4), 120, 1200, 1) * .18 * slow(n, r, 6, .0); y = np.zeros((n, 2)); t = 1.
    while t < sec - 1:
        for j in range(int(r.integers(2, 6))): add(y, rate(S[int(r.integers(len(S)))], r.uniform(.6, 1.15)), t + j * r.uniform(.07, .16), r.uniform(.10, .26), r.uniform(-.8, .8))
        t += r.uniform(2.2, 5.)
    x += flt(y, 200, 1800, 1) + hall(flt(y, 200, 1500, 1), 2.2, 1500) * .5; return around(x, lambda q: flt(q, 32, 2400, 1)), -24
@loop
def roar(sec=24):
    """the giant wave behind you"""
    r = np.random.default_rng(8); n = int(sec * SR); W = [unit(w) for w in oga(11, 'wave_0*jasinski*')]; x = np.zeros((n, 2)); t = 0.
    while t < sec:
        y = rate(W[int(r.integers(4))], r.uniform(.24, .46)); m = len(y); e = np.sin(np.linspace(0, np.pi, m)) ** .8; add(x, y * e[:, None], t, r.uniform(.6, 1.), r.uniform(-.8, .8)); t += r.uniform(.45, .9)
    x = unit(x); foam = [unit(q) for q in oga(10, 'loop_water_01*') + oga(10, 'loop_rain*')]; x += flt(long(foam[0], sec, 5), 700, None, 1) * .28 + flt(long(foam[1], sec, 6), 1500, None, 1) * .16; x += noise(n, r, 30, 110, 1.6) * .75 * slow(n, r, 5, .6); return around(x, lambda q: flt(q, 32, 7500, 1)), -21
@loop
def temple(sec=30):
    """a little water that runs over stones, birds in the trees"""
    r = np.random.default_rng(9); n = int(sec * SR); W = [unit(q) for q in oga(10, 'loop_water_02*') + oga(10, 'loop_water_03*')]; b = unit(oga(10, 'birds-isaiah658*')[0]); x = flt(long(W[0], sec, 7), 650, 6500) * .42 + flt(long(W[1], sec, 8, .7), 650, 5000) * .22; k = int(2.5 * SR); y = np.zeros((n, 2)); p = b[:min(len(b), n)]; w = np.ones(len(p)); w[:k] = np.sin(np.linspace(0, np.pi / 2, k)); w[-k:] = np.cos(np.linspace(0, np.pi / 2, k)); y[:len(p)] = p * w[:, None]; add(y, b[int(9 * SR):int(16 * SR)] * np.sin(np.linspace(0, np.pi, int(7 * SR)))[:, None], sec - 3.6, .8); y = flt(y, 900, 9000, 1)
    return around(x + y * .62 + hall(y, 1.8, 5000) * .3, lambda q: flt(q, 140, None, 1)), -26
@loop
def drips(sec=36):
    """a big wet cave: drops far and near, air that moves"""
    r = np.random.default_rng(10); n = int(sec * SR / 1024) * 1024; D = [q / np.abs(q).max() for q in oga(11, 'water-drop-0*.wav')]; y = np.zeros((n, 2)); t = .8; far = np.zeros((n, 2))
    while t < sec - .6:
        d = rate(D[int(r.integers(len(D)))], r.uniform(.72, 1.25)); near = r.random() < .4; add(y if near else far, d, t, r.uniform(.35, .7) if near else r.uniform(.3, .8), r.uniform(-.85, .85)); t += r.choice([.28, .55, 1.1, 1.9, 2.8]) * r.uniform(.8, 1.3)
    air, _ = windy(sec, 11, 110, 330, 1.6, .4); air = np.concatenate([air, air])[:n]; x = y * .30 + hall(y, 3.6, 3600) * .30 + hall(far, 4.4, 2600, 9) * .42 + air * .20; return around(x, lambda q: flt(q, 45, None, 1)), -29
@loop
def ridesnow(sec=8):
    """a board on snow, without a pause: many small pieces of steps in snow"""
    r = np.random.default_rng(11); n = int(sec * SR); S = [unit(flt(ff(p), 200)) for p in sorted((PK / 'impact-sounds').glob('footstep_snow*'))]; x = np.zeros((n, 2)); t = 0.
    while t < sec: s = S[int(r.integers(len(S)))]; m = int(r.uniform(.07, .16) * SR); a = int(r.uniform(.01, max(.02, len(s) / SR * .5 - .02)) * SR); p = rate(s[a:a + m], r.uniform(.8, 1.3)); add(x, p * np.hanning(len(p))[:, None], t, r.uniform(.5, 1.), r.uniform(-.6, .6)); t += r.uniform(.008, .02)
    x = unit(x) + noise(n, r, 900, 5200, 1.) * .45; return around(x, lambda q: flt(q, 300, 8500, 1)), -24
@loop
def ridewater(sec=10):
    """a board or a boat that cuts through water"""
    r = np.random.default_rng(12); n = int(sec * SR); W = [unit(q) for q in oga(10, 'loop_water_01*') + oga(10, 'loop_water_03*')]; x = long(W[0], sec, 9, .6, .12) + long(rate(W[1], 1.25), sec, 10, .5, .1) * .7 + noise(n, r, 500, 3800, 1.) * .35; return around(x, lambda q: flt(q, 260, 8500, 1)), -24
@loop
def ridecart(sec=6):
    """wheels on rails: a rumble, and a double clack at every joint"""
    r = np.random.default_rng(13); n = int(sec * SR); I = PK / 'impact-sounds'; M = [ff(p) for p in sorted(I.glob('impactMetal_light*'))]; H = [ff(p) for p in sorted(I.glob('impactWood_medium*'))]; P = [ff(p) for p in sorted(I.glob('impactPlate_light*'))]; M, H, P = ([q / np.abs(q).max() for q in L] for L in (M, H, P)); x = np.zeros((n, 2)); beat = .5
    for i in range(int(round(sec / beat))):
        for j, g in ((0, 1.), (.105, .75)): t = i * beat + j + r.normal(0, .004); add(x, rate(H[int(r.integers(len(H)))], r.uniform(.72, .82)), t, g * .5, -.15 + .3 * (j > 0)); add(x, flt(rate(M[int(r.integers(len(M)))], r.uniform(.8, .95)), 400, 5000, 1), t, g * .22, .2 - .4 * (j > 0))
        if r.random() < .5: add(x, flt(rate(P[int(r.integers(len(P)))], r.uniform(.9, 1.2)), 900, 5000, 1), i * beat + r.uniform(.2, .45), .05, r.uniform(-.5, .5))
    x += noise(n, r, 45, 170, 1.3) * .85 + noise(n, r, 300, 1100, 1.2) * .22; return around(x, lambda q: flt(q, 42, 6000, 1)), -22
if __name__ == '__main__':
    for k in sys.argv[1:] or T:
        x, L = T[k](); x = x * db(L - loud(x)); p = np.abs(x).max(); x = np.tanh(x / .9) * .9 if p > .8 else x; np.save(HERE / f'loop-{k}.npy', x.astype(np.float32)); f = np.fft.rfftfreq(len(x), 1 / SR); S = (np.abs(np.fft.rfft(x.mean(1))) ** 2); B = [(30, 120), (120, 400), (400, 1200), (1200, 4000), (4000, 12000)]; e = np.sqrt(np.convolve(x.mean(1) ** 2, np.ones(22050) / 22050, 'same')[::11025]); print(f'{k:10s}{len(x) / SR:5.1f} s  {loud(x):.1f} LUFS  peak {p:.2f}  seam {np.abs(x[0] - x[-1]).max():.4f}  up and down {20 * np.log10(e.max() / e.min()):4.1f} dB |', ' '.join(f'{10 * np.log10(S[(f >= a) & (f < b)].sum() / S.sum()):5.1f}' for a, b in B), flush=True)
