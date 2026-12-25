"""All tunes side by side with tune 1, which he liked: clicks, the seam, foreign notes, share of low, middle and high"""
import sys, warnings; warnings.filterwarnings('ignore')
from studio import *
from scipy.signal import stft
KEY = {'ice': 'G A B C D E F#', 'temple': 'D E F# G A B C C#', 'cave': 'E F# G A B C D', 'mine': 'E F# G A B C D D#', 'storm': 'E F# G A B C D D# C#', 'boss': 'B C# D E F# G A A#', 'race': 'D E F# G A B C# A#', 'dusk': 'D E F# G A B C# A#', 'glow': 'D E F# G A B C#', 'surf': 'D E F# G A B C#'}
names = sys.argv[1:] or ['tune1', 'dusk', 'ice', 'temple', 'cave', 'surf', 'race', 'mine', 'boss', 'storm', 'glow', 'hush', 'end', 'jam']; bands = [(30, 80), (80, 160), (160, 320), (320, 640), (640, 1250), (1250, 2500), (2500, 5000), (5000, 10000), (10000, 16000)]
print('name    clicks seam  foreign%  crest  width  floor |', ' '.join(f'{a:>5d}' for a, _ in bands))
for n in names:
    x = np.load(HERE / f'{n}.npy').astype(float); m = x.mean(1); d = np.abs(np.diff(m)); loc = np.convolve(d, np.ones(2205) / 2205, 'same')[:len(d)]; k = np.where((d > 16 * loc) & (d > .04))[0]; seam = np.abs(x[0] - x[-1]).max()
    f, t, Z = stft(m, SR, nperseg=16384, noverlap=8192); P = np.abs(Z) ** 2; pc = np.zeros(12); note_of = np.round(69 + 12 * np.log2(np.maximum(f, 1) / 440)).astype(int) % 12; w = (f > 90) & (f < 2500)
    for c in range(12): pc[c] = P[w & (note_of == c)].sum()
    K = {PC[q] for q in KEY.get(n, 'D E F# G A B C#').split()}; foreign = 100 * sum(pc[c] for c in range(12) if c not in K) / pc.sum(); S = np.abs(np.fft.rfft(m)) ** 2; F = np.fft.rfftfreq(len(m), 1 / SR); side = (x[:, 0] - x[:, 1]) / 2
    e = np.sqrt(np.convolve(m ** 2, np.ones(8820) / 8820, 'same')[::4410]); print(f'{n:8s}{len(k):4d}  {seam:.3f}  {foreign:6.1f}  {20 * np.log10(np.abs(x).max() / np.sqrt((x ** 2).mean())):5.1f}  {(side ** 2).mean() / (m ** 2).mean():.2f}  {20 * np.log10(e.min() + 1e-9):6.1f} |', ' '.join(f'{10 * np.log10(S[(F >= a) & (F < b)].sum() / S.sum()):5.1f}' for a, b in bands), [round(i / SR, 1) for i in k[:4]])
