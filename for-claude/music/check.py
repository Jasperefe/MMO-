"""What can be checked without ears: notes that rub, clicks, noise, pitch, and a picture of the sound"""
import numpy as np, sys, importlib
from scipy.signal import stft, sosfilt, butter
from band import *
name = sys.argv[1]; x = np.load(f'./{name}.npy').astype(float); m = x.mean(1)
d = np.abs(np.diff(m)); loc = np.convolve(d, np.ones(2205) / 2205, 'same')[:len(d)]; k = np.where((d > 14 * loc) & (d > .03))[0]; print('clicks', len(k), [round(i / SR, 2) for i in k[:6]])
j = np.abs(x[0] - x[-1]).max(); print('jump where it starts again', round(float(j), 4)); hf = sosfilt(butter(4, 9000, 'high', fs=SR, output='sos'), m); fr = np.sqrt(np.convolve(hf ** 2, np.ones(8820) / 8820, 'same')[::4410]); al = np.sqrt(np.convolve(m ** 2, np.ones(8820) / 8820, 'same')[::4410]); print('hiss over 9 kHz: quietest', round(20 * np.log10(fr.min() + 1e-9), 1), 'typical', round(20 * np.log10(np.median(fr) + 1e-9), 1), 'dB; music quietest', round(20 * np.log10(al.min()), 1), 'typical', round(20 * np.log10(np.median(al)), 1), 'dB')
f, t, Z = stft(m, SR, nperseg=16384, noverlap=8192); P = np.abs(Z); pc = np.zeros(12)
for i, q in enumerate(f):
    if 60 < q < 2500: pc[int(round(69 + 12 * np.log2(q / 440))) % 12] += (P[i] ** 2).sum()
print('energy per note', {n: int(100 * v) for n, v in zip(NAMES, pc / pc.sum())})
bands = [(30, 120), (120, 400), (400, 1200), (1200, 4000), (4000, 12000)]; F = np.fft.rfftfreq(len(m), 1 / SR); S = np.abs(np.fft.rfft(m)) ** 2; print('share of each range', {f'{a}-{b}': round(float(10 * np.log10(S[(F >= a) & (F < b)].sum() / S.sum())), 1) for a, b in bands}, 'dB'); s = x[:, 0] - x[:, 1]; print('width', round(float((s ** 2).mean() / (m ** 2).mean() / 4), 2))
