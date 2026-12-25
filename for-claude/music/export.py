"""Writes the finished sounds into the game: python3 export.py ../.. [tune ...]
Every loop gets a little of its own end in front and of its own beginning behind, so a browser can turn around inside the music and nobody hears where."""
import numpy as np, subprocess, sys, json, pathlib, hashlib
from scipy.io import wavfile
SR = 44100; PRE, POST = .12, .30; HERE = pathlib.Path('.'); G = pathlib.Path(sys.argv[1]); out = G / 'sound'; out.mkdir(exist_ok=True)
TUNES = {'isles': 'tune1', 'dusk': 'dusk', 'ice': 'ice', 'temple': 'temple', 'cave': 'cave', 'surf': 'surf', 'race': 'race', 'mine': 'mine', 'boss': 'boss', 'storm': 'storm', 'glow': 'glow', 'hush': 'hush', 'end': 'end', 'jam': 'jam'}
LOOPS = ['beach', 'wind', 'snow', 'under', 'roar', 'leaves', 'drips', 'ridesnow', 'ridewater', 'ridecart']; FILE = {'leaves': 'temple'}   # 'temple' is already the name of a tune
only = sys.argv[2:]
def mp3(x, name, q, low=None):
    p = HERE / 'tmp.wav'; wavfile.write(p, SR, (np.clip(x, -1, 1) * 32767 + np.random.default_rng(1).uniform(-.5, .5, x.shape)).round().astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(p), '-map_metadata', '-1', '-c:a', 'libmp3lame', *q, *(['-cutoff', str(low)] if low else []), str(out / f'{name}.mp3')], check=True); p.unlink()
def even(x, keep):
    """Rides the volume: of the swings that last longer than two seconds only this share stays, so a gust never covers the tune. The loop stays a loop and as loud as it was."""
    from scipy.ndimage import convolve1d
    e = (x ** 2).sum(1); n = SR // 20; m = len(e) // n; q = np.array_split(e, m); q = np.array([v.mean() for v in q]); w = np.hanning(2 * 20 * 2 + 1); q = convolve1d(q, w / w.sum(), mode='wrap'); d = 10 * np.log10(q + 1e-12); g = 10 ** ((d.mean() - d) * (1 - keep) / 20); at = (np.arange(m) + .5) * len(e) / m
    y = x * np.interp(np.arange(len(e)), at, g, period=len(e))[:, None]; return y * np.sqrt(e.mean() / (y ** 2).sum(1).mean())
EVEN = {'wind': .45, 'snow': .45, 'beach': .7}
L = {}
for k, f in TUNES.items():
    if not (HERE / f'{f}.npy').exists(): print('not there yet:', f); continue
    x = np.load(HERE / f'{f}.npy').astype(float); L[k] = len(x) / SR; a, b = int(PRE * SR), int(POST * SR)
    if not only or k in only: mp3(np.concatenate([x[-a:], x, x[:b]]), k, ['-q:a', '6'], 15500)
for k in LOOPS:
    x = np.load(HERE / f'loop-{FILE.get(k, k)}.npy').astype(float); x = even(x, EVEN[k]) if k in EVEN else x; L[k] = len(x) / SR; a, b = int(PRE * SR), int(POST * SR)
    if not only or k in only: mp3(np.concatenate([x[-a:], x, x[:b]]), k, ['-q:a', '7'], 11000)
if not only or 'fx' in only: mp3(np.load(HERE / 'fx.npy').astype(float), 'fx', ['-b:a', '80k'], 13000)
M = json.load(open(HERE / 'fx.json')); (G / 'js/soundlist.js').write_text('// Written by music/export.py: how many seconds every loop has, where each small sound lies in fx.mp3, and a mark for each file that changes when the file does (so nobody hears an old one from memory)\nexport const PRE = %g, LOOP = %s;\nexport const VER = %s;\nexport const FX = %s;\n' % (PRE, json.dumps({k: round(v, 6) for k, v in L.items()}).replace('"', ''), json.dumps({p.stem: hashlib.md5(p.read_bytes()).hexdigest()[:6] for p in sorted(out.glob('*.mp3'))}).replace('"', "'"), json.dumps(M, separators=(',', ':')).replace('"say-', 'say-').replace('"', '').replace('say-', 'say_')))
T = 0
for p in sorted(out.glob('*.mp3')): n = p.stat().st_size; T += n; print(f'{p.stem:10s}{n / 1024:7.0f} KB', f'{n * 8 / 1000 / (L.get(p.stem, 41.4) + PRE + POST):5.0f} kbps' )
print('together', round(T / 1048576, 1), 'MB')
