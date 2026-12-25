"""Tune 1: the start screen and the islands while the sea is in. The game's own melody, in D, slow and warm. 32 bars that run in a circle."""
import numpy as np, sys
from band import *
BPM = 78; S = 60 / BPM / 4; BARS = 32; b = Band(BARS * 16 * S, 3); r = np.random.default_rng(7)
N = note; hum = lambda k=.010: float(r.normal(0, k)); V = lambda v, k=.05: float(np.clip(v * (1 + r.normal(0, k)), .05, 1))
at = lambda bar, i: (bar * 16 + i + (.45 if i % 4 == 2 else .25 if i % 2 else 0) * .5) * S     # a little swing, so it does not march
A = [[(0, 'D5', 3), (3, 'A4', 3), (6, 'B4', 2), (8, 'F#4', 4), (12, 'A4', 6)], [(0, 'A4', 4), (4, 'E4', 2), (6, 'F#4', 2), (8, 'A4', 9)], [(0, 'B4', 3), (3, 'D5', 3), (6, 'E5', 2), (8, 'D5', 4), (12, 'B4', 2), (14, 'A4', 3)], [(0, 'A4', 9), (10, 'F#4', 2), (12, 'E4', 5)],
     [(0, 'D5', 3), (3, 'A4', 3), (6, 'B4', 2), (8, 'F#5', 4), (12, 'E5', 5)], [(0, 'D5', 2), (2, 'B4', 4), (6, 'A4', 2), (8, 'B4', 9)], [(0, 'F#4', 3), (3, 'A4', 3), (6, 'B4', 2), (8, 'A4', 3), (11, 'F#4', 3), (14, 'E4', 3)], [(0, 'D4', 14)]]
B = [[(0, 'B4', 4), (4, 'D5', 4), (8, 'F#5', 6), (14, 'E5', 3)], [(0, 'E5', 4), (4, 'C#5', 4), (8, 'A4', 9)], [(0, 'G4', 4), (4, 'B4', 4), (8, 'D5', 6), (14, 'C#5', 3)], [(0, 'D5', 8), (8, 'C#5', 4), (12, 'E5', 5)],
     [(0, 'F#5', 4), (4, 'D5', 4), (8, 'B4', 4), (12, 'D5', 5)], [(0, 'C#5', 4), (4, 'A4', 4), (8, 'B4', 9)], [(0, 'E5', 4), (4, 'B4', 4), (8, 'G4', 4), (12, 'F#4', 5)], [(0, 'G4', 4), (4, 'F#4', 4), (8, 'E4', 9)]]
# chords: bass, then four notes from low to high; two in a bar where there are two
CA = [[('D2', 'A3 D4 E4 F#4')], [('B1', 'F#3 A3 D4 F#4')], [('G1', 'D3 B3 D4 F#4')], [('A1', 'E3 A3 D4 E4'), ('A1', 'E3 A3 C#4 E4')], [('F#1', 'D3 A3 D4 F#4')], [('E2', 'D3 G3 B3 F#4')], [('G1', 'D3 B3 D4 E4'), ('A1', 'E3 G3 C#4 E4')], [('D2', 'A3 D4 E4 B4')]]
CB = [[('G1', 'D3 B3 D4 F#4')], [('F#1', 'E3 A3 C#4 E4')], [('E2', 'D3 G3 B3 E4')], [('A1', 'E3 G3 D4 E4'), ('A1', 'E3 G3 C#4 E4')], [('G1', 'D3 B3 D4 F#4')], [('F#1', 'E3 A3 C#4 E4'), ('B1', 'D#3 A3 B3 F#4')], [('E2', 'D3 G3 B3 E4')], [('A1', 'E3 G3 D4 E4'), ('A1', 'E3 G3 C#4 E4')]]
def chords(bar):
    C = (CB if 16 <= bar < 24 else CA)[bar % 8]; return [(16 * i // len(C), 16 // len(C), N(c[0]), [N(q) for q in c[1].split()]) for i, c in enumerate(C)]
def tune(bar0, L, inst, up=0, v=.6, pan=0., rel=.5, att=0., late=0.):
    for k, bar in enumerate(L):
        for j, (i, m, l) in enumerate(bar): top = .06 * np.sin(np.pi * (k % 4 + i / 16) / 4); b.play(inst, N(m) + up, at(bar0 + k, i) + late + hum(.007), l * S * 1.02, V(v + top + (.04 if i == 0 else 0)), pan, rel, att, stem='tune-' + inst)
for bar in range(BARS):
    sec = bar // 8; last = bar % 8 == 7
    for i0, l, ba, ch in chords(bar):
        # harp: the notes of the chord, up and back down, like little waves
        P = [0, 1, 2, 3, 2, 1, 2, 1] if l == 16 else [0, 1, 2, 3]
        for j, q in enumerate(P):
            if sec == 0 and bar in (1, 3, 5) and j > 6: continue
            if last and j > 3: continue        # the harp runs up into the next round instead, see below
            b.play('harp', ch[q] + (12 if sec == 3 and j == 3 else 0), at(bar, i0 + j * 2) + hum(), 1.6, V(.46 if j else .56), -.38, 1.2)
        # double bass: enters in bar 5
        if bar >= 4: b.play('bass', ba, at(bar, i0) + hum(.006), l * S * (.55 if l == 16 else .9), V(.62), .06, .25, lp=1100)
        if bar >= 8 and l == 16 and not last: b.play('bass', ba + (7 if ba + 7 < 46 else -5), at(bar, i0 + 10) + hum(.006), 5 * S, V(.44), .06, .2, lp=1000)
        # strings: one long breath per chord
        if sec >= 1:
            k = {1: .30, 2: .36, 3: .42}[sec]; T = at(bar, i0) - .10
            b.play('cello', ch[0] if ch[0] < 57 else ch[0] - 12, T, l * S, V(k + .05, .02), .30, .8, .55); b.play('viola', ch[1], T, l * S, V(k, .02), .16, .8, .6)
            b.play('viola', ch[2], T, l * S, V(k - .02, .02), .22, .8, .6)
            if sec > 1: b.play('violin', ch[3] + (12 if sec == 3 else 0), T, l * S, V(k - .06, .02), -.18, .8, .7)
        # piano, left hand: two soft notes under the tune
        if sec in (0, 2) or sec == 3:
            for q in (ch[1], ch[2]): b.play('piano', q, at(bar, i0) + hum(.006) + .012, l * S * .8, V(.34), -.05, .6)
        if sec == 1:
            for j in (4, 12) if l == 16 else (4,):
                for q in ch[1:]: b.play('piano', q, at(bar, i0 + j) + hum(.008), 3.2 * S, V(.33), -.05, .5)
    # marimba: a light tap between the beats, from the second round on
    if sec in (1, 3):
        c = chords(bar)[-1][3]
        for i, q in ((6, 3), (10, 2), (14, 3)): b.play('marimba', c[q] + 12, at(bar, i) + hum(), .5, V(.30), .42, .4)
tune(0, A, 'piano', 0, .60, .04, .9); tune(8, A, 'flute', 0, .56, .12, .16, .03, -.03); tune(16, B, 'piano', 0, .62, .04, .9); tune(16, [[(i, m, l) for i, m, l in bar if l >= 6] for bar in B], 'cello', -12, .46, .28, .5, .12, -.05)
tune(24, A, 'piano', 0, .60, .04, .9); tune(24, A, 'flute', 12, .46, .12, .16, .03, -.03)
# small bells answer at the end of each line
for bar, L in {3: [(10, 'A6'), (12, 'E6')], 7: [(6, 'F#6'), (8, 'A6'), (10, 'B6'), (14, 'D7')], 11: [(12, 'A6')], 15: [(6, 'B6'), (8, 'A6'), (10, 'F#6'), (14, 'E6')], 19: [(12, 'B6'), (14, 'A6')], 23: [(8, 'E6'), (10, 'G6'), (12, 'A6'), (14, 'C#7')], 27: [(10, 'A6'), (12, 'E6')], 31: [(4, 'F#6'), (6, 'A6'), (8, 'B6'), (10, 'D7'), (14, 'F#7')]}.items():
    for i, m in L: b.play('glock', N(m), at(bar, i) + hum(), 1.8, V(.34), -.25, 1.)
# flute sings a long line behind the last round's end, piano rolls into the beginning
for bar, L in {7: 'A3 B3 D4 E4 F#4 A4', 15: 'D4 E4 F#4 A4 B4 D5', 23: 'E4 G4 A4 B4 C#5 E5', 31: 'A3 B3 D4 E4 F#4 A4'}.items():
    for i, m in enumerate(L.split()): b.play('harp', N(m), at(bar, 10 + i) + hum(.006), 1.6, .38 + .04 * i, -.38, 1.2)
LEVEL = {'tune-piano': 0, 'tune-flute': -1.5, 'tune-cello': -9.5, 'piano': -8.5, 'harp': -6.5, 'bass': -5.5, 'cello': -14.5, 'viola': -16, 'violin': -17, 'marimba': -13.5, 'glock': -12.5}
WET = {'tune-piano': .30, 'tune-flute': .50, 'tune-cello': .45, 'piano': .30, 'harp': .42, 'bass': .10, 'cello': .5, 'viola': .5, 'violin': .55, 'marimba': .4, 'glock': .6}
def mix(show=True):
    dry = np.zeros((b.n, 2)); wet = np.zeros((b.n, 2))
    for k, x in b.stems.items():
        y = b.loop(x); act = np.sqrt((y ** 2).mean(1)); a = np.sqrt(np.convolve(act ** 2, np.ones(4410) / 4410, 'same')[::4410]); ref = np.percentile(a[a > a.max() * .05], 80); y = y / ref * db(LEVEL[k]) * .1; dry += y; wet += y * WET[k]
        if show: print(f'{k:11s} peak {np.abs(y).max():.2f}')
    x = dry + b.room(wet) * .55; x = around(x, lambda q: sosfilt(butter(1, 34, 'high', fs=SR, output='sos'), q, axis=0)); x += around(x, lambda q: sosfilt(butter(1, 2600, 'high', fs=SR, output='sos'), q, axis=0)) * .35
    L = loud(x); x *= db(-17 - L); x = np.tanh(x * 1.05) / 1.05; return x
if __name__ == '__main__':
    band = lambda q: sosfilt(butter(2, [300, 3000], 'band', fs=SR, output='sos'), q, axis=0); T = {k: b.loop(v) for k, v in b.stems.items()}; mel, rest = [], []
    for k, y in T.items(): a = np.sqrt((y ** 2).mean(1)); a = np.sqrt(np.convolve(a ** 2, np.ones(4410) / 4410, 'same')[::4410]); y = band(y / np.percentile(a[a > a.max() * .05], 80) * db(LEVEL[k])); (mel if k.startswith('tune') else rest).append(y)
    R = lambda L, i: 10 * np.log10((sum(L)[int(i * b.n / 4):int((i + 1) * b.n / 4)] ** 2).mean()); print('melody over the rest, per round:', [round(float(R(mel, i) - R(rest, i)), 1) for i in range(4)], 'dB')
    x = mix(False); np.save('./tune1.npy', x.astype(np.float32)); print('seconds', round(len(x) / SR, 1), 'loudness', round(loud(x), 1), 'peak', round(float(np.abs(x).max()), 2)); save(x, 'tune1-loop')
