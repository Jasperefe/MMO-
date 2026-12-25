"""A small band made of recorded notes (VSCO 2 Community Edition, CC0). It tunes every recording, plays a list of notes and mixes them into a loop."""
import numpy as np, pathlib, re, pickle, subprocess
from scipy.io import wavfile
from scipy.ndimage import map_coordinates
from scipy.signal import butter, sosfilt, sosfiltfilt
SR = 44100; LIB = pathlib.Path('./VSCO-2-CE'); CACHE = pathlib.Path('./cache.pkl')
NAMES = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
hz = lambda m: 440 * 2 ** ((m - 69) / 12); db = lambda v: 10 ** (v / 20)
def note(s): m = re.fullmatch(r'([A-G]#?)(-?\d)', s); return NAMES[m[1]] + 12 * (int(m[2]) + 1)
def load(p):
    r, d = wavfile.read(p); x = d.astype(np.float64) / (2 ** 31 if d.dtype == np.int32 else 2 ** 15); x = x if x.ndim == 2 else np.stack([x, x], 1); assert r == SR, (p, r); return x.astype(np.float32)
def pitch(x, near):
    """the exact pitch of a recording close to a note, also tried an octave up and down"""
    m = x.mean(1); e = np.abs(m); a = int(np.argmax(e > e.max() * .3)); s = m[a + int(.06 * SR):a + int(1.1 * SR)]
    if len(s) < 8000: s = np.pad(s, (0, 8000 - len(s)))
    n = 1 << 18; S = np.abs(np.fft.rfft(s * np.hanning(len(s)), n)); S = S / S.max(); f = np.fft.rfftfreq(n, 1 / SR); best = (-1, near)
    for o in (-12, 0, 12):
        for c in np.arange(-70, 71, 2.):
            q = hz(near + o + c / 100); h = q * np.arange(1, 9); h = h[h < 9000]; w = 1 / np.arange(1, len(h) + 1) ** .5; v = np.sqrt(np.interp(h, f, S)); between = np.sqrt(np.interp(h - q / 2, f, S)); score = (v * w).sum() / w.sum() - .75 * (between * w).sum() / w.sum()
            if score > best[0]: best = (score, near + o + c / 100)
    return best[1]
def fine(x, m, wide=.7):
    """the pitch once more, from where the first five partials really are; the first measurement was up to a quarter of a half step off for short clarinet notes and the lowest bass notes"""
    f = hz(m); y = x.mean(1); a = int(.05 * SR); y = y[a:a + int(.9 * SR)]
    if len(y) < 1500: return m
    y = y * np.hanning(len(y)); n = 1 << 18; S = np.abs(np.fft.rfft(y, n)); fr = SR / n; C, W = [], []
    for k in range(1, 6):
        i, j = int(f * k * 2 ** (-wide / 12) / fr), int(f * k * 2 ** (wide / 12) / fr) + 1
        if f * k > 9000: break
        q = i + int(np.argmax(S[i:j]))
        if q in (i, j - 1): continue
        A, B, D = np.log(S[q - 1:q + 2] + 1e-12); C.append(1200 * np.log2((q + .5 * (A - D) / (A - 2 * B + D)) * fr / (f * k))); W.append(S[q])
    if not C: return m
    C, W = np.array(C), np.array(W); ok = np.abs(C - np.median(C)) < 35; return m + float(np.average(C[ok], weights=W[ok])) / 100
SETS = {'piano': ('Keys/Upright Piano', r'Player_dyn1_rr1_(\d+)\.wav', None), 'pianof': ('Keys/Upright Piano', r'Player_dyn2_rr1_(\d+)\.wav', None), 'harp': ('Strings/Harp', r'KSHarp_([A-G]#?\d)_m?[pf]f?\.wav', 0), 'cello': ('Strings/Cello Section/susvib', r'susvib_([A-G]#?\d)_v1_1\.wav', 0), 'viola': ('Strings/Viola Section/susvib', r'ViolaEns_susvib_([A-G]#?\d)_v1_1\.wav', 0), 'violin': ('Strings/Violin Section/susVib', r'VlnEns_susVib_([A-G]#?\d)_v1\.wav', 0), 'bass': ('Strings/Solo Contrabass/Pizz', r'BKCtbss_Pizz_([A-G]#?\d)_v1_rr1\.wav', 0), 'glock': ('Percussion/Glock', r'glock_medium_([A-G]#?\d)\.wav', 0), 'marimba': ('Percussion/Marimba', r'Marimba_hit_Outrigger_([A-G]#?\d)_loud_01\.wav', 0), 'flute': ('Woodwinds/Flute/susvib', r'LDFlute_susvib_([A-G]#?\d)_v1_1\.wav', 0)}
def bank():
    if CACHE.exists(): return better(pickle.loads(CACHE.read_bytes()))
    B = {}
    for k, (d, rx, _) in SETS.items():
        L = []
        for p in sorted((LIB / d).glob('*.wav')):
            m = re.fullmatch(rx, p.name)
            if not m: continue
            x = load(p); near = (21 + 2 * int(m[1]) if int(m[1]) < 44 else 108) if m[1].isdigit() else note(m[1]); e = np.abs(x).max(1); a = max(0, int(np.argmax(e > e.max() * .02)) - 200); x = x[a:]; q = pitch(x, near); L.append([near, q, x])
        off = [round((q - n) / 12) * 12 for n, q, _ in L]; o = max(set(off), key=off.count); out = []
        for n, q, x in L:
            q2 = q if abs(q - n - o) < .75 else pitch(x, n + o); q2 = q2 if abs(q2 - n - o) < .75 else n + o; e = np.abs(x).max(1); out.append((q2, x / e.max()))
        B[k] = sorted(out, key=lambda t: t[0]); print(k, len(out), 'octave', o, 'cents off', [round(100 * (q - round(q))) for q, _ in B[k]])
    CACHE.write_bytes(pickle.dumps(B)); return better(B)
def better(B): return {k: L if k in ('glock', 'marimba') else sorted(((fine(x, q), x) for q, x in L), key=lambda t: t[0]) for k, L in B.items()}
class Band:
    def __init__(s, seconds, seed=1): s.B = bank(); s.n = int(seconds * SR); s.tail = 8 * SR; s.stems = {}; s.r = np.random.default_rng(seed)
    def play(s, inst, m, t, dur, vel=.6, pan=0., rel=.35, att=0., stem=None, lp=None):
        """one note: instrument, pitch, start and length in seconds, 0 to 1 how loud, -1 to 1 left to right"""
        L = s.B[inst]; q, x = min(L, key=lambda e: abs(e[0] - m)); ratio = 2 ** ((m - q) / 12); n = min(int((dur + rel) * SR), int((len(x) - 4) / ratio)); 
        if n < 200: return
        pos = np.arange(n) * ratio; y = np.stack([map_coordinates(x[:, c], [pos], order=1 if abs(ratio - 1) < .003 else 3, mode='nearest', prefilter=abs(ratio - 1) >= .003) for c in (0, 1)], 1); g = np.ones(n); R = min(int(rel * SR), n); g[n - R:] = np.cos(np.linspace(0, np.pi / 2, R)) ** 2; A = int(att * SR); 
        if A: g[:A] *= np.sin(np.linspace(0, np.pi / 2, min(A, n)))[:A] ** 2
        cut = lp or (2600 + 12000 * vel); y = sosfilt(butter(1, min(cut, 18000), fs=SR, output='sos'), y, axis=0); th = (pan + 1) * np.pi / 4; lr = np.array([np.cos(th), np.sin(th)]) * 1.41; y = (y * .75 + y.mean(1, keepdims=True) * .25) * lr * (g * vel ** 1.5)[:, None]
        S = s.stems.setdefault(stem or inst, np.zeros((s.n + s.tail, 2))); i = int(t * SR) % s.n; e = min(i + n, len(S)); S[i:e] += y[:e - i]
    def loop(s, x): y = x[:s.n].copy(); y[:s.tail] += x[s.n:s.n + s.tail]; return y
    def room(s, x, secs=1.7, bright=4200, seed=5):
        """a warm room, worked out around the loop so the end runs into the beginning"""
        r = np.random.default_rng(seed); k = int(secs * 1.6 * SR); t = np.arange(k) / SR; ir = r.normal(size=(k, 2)) * np.exp(-6.9 * t / secs)[:, None]; ir[:int(.012 * SR)] = 0; ir = sosfilt(butter(1, bright, fs=SR, output='sos'), ir, axis=0); ir = sosfilt(butter(1, 180, 'high', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); n = len(x); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)
def around(x, f, k=2 * SR):
    """a filter that does not know where the loop begins"""
    return f(np.concatenate([x[-k:], x, x[:k]]))[k:-k]
def loud(x):
    """rough loudness in LUFS (BS.1770, whole file)"""
    s1 = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585]]); s2 = np.array([[1., -2., 1., 1, -1.99004745483398, .99007225036621]]); y = sosfilt(np.concatenate([s1, s2]), x, axis=0); b = int(.4 * SR); P = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); L = -.691 + 10 * np.log10(P + 1e-12); P = P[L > -70]; L = L[L > -70]; g = -.691 + 10 * np.log10(P.mean()) - 10; return -.691 + 10 * np.log10(P[L > g].mean())
def save(x, name, rate='160k'): 
    p = f'./{name}.wav'; wavfile.write(p, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-b:a', rate, f'./{name}.mp3'], check=True)
