"""Scores of the game's tunes (tune 1, the islands, is in tune1.py). Every tune is written here from scratch or grows out of a melody the game already had.
python3 tunes.py NAME ... plays them into NAME.npy and says what can be checked without ears."""
import sys, warnings
warnings.filterwarnings('ignore')
from studio import *
def act(s, bar, i):
    """the chord that is heard at this step"""
    c = s.V[bar % len(s.V)][0]
    for q in s.V[bar % len(s.V)]:
        if q[0] <= i + .01: c = q
    return c
def arp(s, bars, inst, pat, v=.45, pan=0., up=0, dur=1.2, stem=None, rel=.6, lp=None, hum=.006, accent=.08):
    """pat: step, which note of the chord (4 and more: an octave up), step, note, ..."""
    for bar in bars:
        P = pat[(bar - bars[0]) % len(pat)] if isinstance(pat[0], list) else pat
        for i, k in zip(P[::2], P[1::2]):
            c = act(s, bar, i); ch = c[3]; m = ch[k % len(ch)] + 12 * (k // len(ch)) + up; e, nx = c[0] + c[1], act(s, bar + int((c[0] + c[1]) // s.spb), (c[0] + c[1]) % s.spb)[3]; clash = any((m - q) % 12 in (1, 11) for q in nx); left = (e - i) * s.S; d = min(dur, left) if clash else dur; r = min(rel, .3) if clash and dur > left else rel
            m = s.kind(m, ch, s.at(bar, i), min(d, {'marimba': .3}.get(inst, .9)))
            if m: s.play(inst, m, s.at(bar, i) + s.hum(hum), d, v + (accent if i % 8 == 0 else 0) + s.hum(.025), pan, r, 0, stem, lp)
def strum(s, bars, inst, steps, v=.45, pan=0., up=0, dur=.5, stem=None, rel=.25, roll=.012, lp=None, notes=(0, 1, 2, 3)):
    for bar in bars:
        P = steps[(bar - bars[0]) % len(steps)] if isinstance(steps[0], list) else steps
        for i in P:
            ch = act(s, bar, i)[3]; t = s.at(bar, i) + s.hum(.005)
            for j, k in enumerate(notes):
                m = s.kind(ch[k] + up, [c + up for c in ch], t, min(dur, .25)) if k < len(ch) else None
                if m: s.play(inst, m, t + j * roll, dur, v + (.05 if i % 8 == 0 else 0) + s.hum(.02), pan, rel, 0, stem, lp)
def bass(s, bars, inst, pat, v=.6, pan=.04, lo=28, dur=None, stem=None, rel=.2, lp=1100):
    """pat: step, r root / 5 fifth / 8 octave / 3 third, step, ..."""
    for bar in bars:
        P = pat[(bar - bars[0]) % len(pat)] if isinstance(pat[0], list) else pat; I = P[::2]
        for n, (i, d) in enumerate(zip(I, P[1::2])):
            _, _, b, ch = act(s, bar, i); r = s.low(b, lo); pcs = [m % 12 for m in ch]; m = r
            if d == '8': m = r + 12
            elif d in ('5', '3', '7'): W = {'5': (7, 6, 8, 5), '3': (3, 4, 5), '7': (10, 11, 9, 7)}[d]; q = [r + w for w in W if (b + w) % 12 in pcs]; m = q[0] if q else r + 12; m = m - 12 if d == '5' and m - 12 >= lo and m > lo + 14 else m
            gap = ((I[n + 1] if n + 1 < len(I) else s.spb) - i) * s.S; s.play(inst, m, s.at(bar, i) + s.hum(.004), dur or gap * .9, v + (.06 if i == 0 else 0) + s.hum(.02), pan, rel, 0, stem, lp)
def pad(s, bars, parts, v=.4, att=.5, rel=.8, early=.08, stem=None):
    """parts: instrument, which note of the chord, octave shift, side"""
    for bar in bars:
        for i, l, b, ch in s.V[bar % len(s.V)]:
            for inst, k, up, pan in parts:
                m = (s.low(b, 40) if k == 'b' else ch[k % len(ch)]) + up; m = m if k == 'b' else s.kind(m, [c + up for c in ch], s.at(bar, i), l * s.S)
                if m: s.play(inst, m, s.at(bar, i) - early, l * s.S, v + s.hum(.012), pan, rel, min(att, l * s.S * .5), stem or inst)
def echo(s, inst, m, t, v=.34, pan=-.2, times=3, gap=3, fall=.58, dur=1.8, stem=None):
    for k in range(times): s.play(inst, m, t + k * gap * s.S, dur, v * fall ** (k * .67), pan * (-1) ** k, 1., 0, stem)
def bells(s, D, v=.32, inst='glock', pan=-.25, times=2, gap=3, up=0, dur=1.8):
    for bar, L in D.items():
        for i, m in L: echo(s, inst, note(m) + up, s.at(bar, i) + s.hum(), v, pan, times, gap, dur=dur)
def run(s, bar, text, inst='harp', start=10, v=.36, step=1, pan=-.35):
    for i, m in enumerate(text.split()): s.play(inst, note(m), s.at(bar, start + i * step) + s.hum(.005), 1.6, v + .035 * i, pan, 1.1)
R = range
T = {}
def tune(f): T[f.__name__] = f; return f

@tune
def dusk():
    """The islands while the sea is away: the same tune, lower and slower, over the sea floor. Quiet, a little mysterious."""
    s = Song('dusk', 66, 24, 11, .25, key='Bm'); A = 'Bm | F#m7 | Gmaj7 | D/F# | Em | G | Em7 F#7sus | Bm'; B = 'Gmaj7 | A | F#m7 | Bm7 | Em9 | F#m7 | Gmaj7 | F#7sus F#'; s.chart(f'{A} | {B} | {A}'); s.voices(57, 74)
    a = 'B3:3 F#3:3 G3:2 D3:4 F#3:4 | F#3:4 C#3:2 D3:2 F#3:8 | G3:3 B3:3 C#4:2 B3:4 G3:2 F#3:2 | F#3:8 -:2 D3:2 C#3:4 | B3:3 F#3:3 G3:2 D4:4 C#4:4 | B3:2 G3:4 F#3:2 G3:8 | D3:3 F#3:3 G3:2 F#3:3 D3:3 C#3:2 | B2:15 -:1'
    b = 'D5:6 B4:2 F#5:8 | E5:6 C#5:2 A4:8 | C#5:6 A4:2 E5:8 | D5:12 F#4:4 | G4:6 B4:2 D5:4 F#5:4 | E5:6 C#5:2 A4:8 | B4:6 D5:2 F#4:8 | B4:8 A#4:8'
    s.mel(0, a, 'cello', 0, .55, .12, 1.06, .5, .10, -.05); s.mel(8, b, 'flute', 0, .50, .10, 1.04, .3, .05, -.03); s.mel(16, a, 'clar', 12, .50, .08, 1.03, .25, .05, -.02); s.mel(16, a, 'cello', 0, .36, .30, 1.06, .5, .15, -.05, stem='low-cello', longer=3)
    arp(s, R(0, 8), 'harp', [0, 0, 4, 1, 6, 2, 8, 3], .42, -.32, dur=3., rel=1.4); arp(s, R(8, 16), 'harp', [0, 0, 2, 1, 4, 2, 6, 3, 8, 4, 10, 3, 12, 2, 14, 1], .38, -.32, dur=2., rel=1.4); arp(s, R(16, 24), 'harp', [0, 0, 2, 1, 4, 2, 6, 3, 8, 2, 10, 3, 12, 4], .40, -.32, dur=2., rel=1.4)
    pad(s, R(0, 24), [('bow', 'b', -12, .05)], .42, .5, .7); pad(s, R(4, 24), [('viola', 0, 0, .3), ('viola', 1, 0, .1)], .36, .9, 1.); pad(s, R(8, 24), [('violin', 3, 0, -.2)], .30, 1., 1.); pad(s, R(16, 24), [('violin', 2, 12, -.35)], .22, 1.1, 1.)
    bells(s, {1: [(10, 'C#6'), (12, 'F#6')], 3: [(8, 'A6'), (10, 'F#6')], 5: [(10, 'D6'), (12, 'B6')], 7: [(4, 'F#6'), (6, 'B6'), (8, 'C#7')], 9: [(10, 'E6'), (12, 'A6')], 11: [(6, 'B6'), (8, 'F#6')], 13: [(10, 'C#7')], 15: [(6, 'C#6'), (8, 'E6'), (10, 'F#6')], 17: [(10, 'F#6'), (12, 'C#7')], 19: [(10, 'A6'), (12, 'D7')], 21: [(10, 'B6')], 23: [(4, 'F#6'), (6, 'B6'), (8, 'D7'), (10, 'F#7')]}, .30, times=3, gap=3)
    s.groove(0, 24, {'low': (',......,........', .55, .1)}); s.hit('chimes', s.at(7, 8), .30, .4, dur=5); s.hit('chimesd', s.at(15, 8), .28, -.4, dur=5); s.hit('chimes', s.at(23, 6), .26, .3, dur=5)
    return s, s.mix({'tune-cello': 0, 'tune-flute': -.5, 'tune-clar': -1.5, 'low-cello': -10, 'harp': -5.5, 'bow': -9.5, 'viola': -15, 'violin': -17, 'glock': -12, 'low': -14, 'chimes': -26, 'chimesd': -26}, {'tune-cello': .5, 'tune-flute': .6, 'tune-clar': .55, 'low-cello': .5, 'harp': .55, 'bow': .2, 'viola': .6, 'violin': .7, 'glock': .8, 'low': .4, 'chimes': .7, 'chimesd': .7}, -18.5, 2.6, 3800, .35, .62)

@tune
def ice():
    """The frozen sea: small bells, plucked strings and sleigh bells, warm strings behind them."""
    s = Song('ice', 108, 32, 12, .12, key='G'); A = 'G | Em7 | C | D | G | C | Am7 D | G'; B = 'Em7 | Bm7 | C | G/B | Am7 | G/B | C | D7sus D'; s.chart(f'{A} | {A} | {B} | {A}'); s.voices(59, 76)
    a = 'B5:3 G5:3 D5:2 G5:4 F#5:2 D5:2 | E5:8 D5:2 E5:2 F#5:4 | G5:3 E5:3 C5:2 E5:4 D5:2 C5:2 | D5:10 F#5:2 G5:2 A5:2 | B5:3 D6:3 B5:2 G5:4 A5:2 B5:2 | C6:4 B5:2 G5:2 E5:8 | A5:3 G5:3 F#5:2 E5:4 D5:4 | G5:12 -:4'
    b = 'G5:8 F#5:4 E5:4 | F#5:6 E5:2 D5:8 | E5:8 D5:4 C5:4 | D5:6 C5:2 B4:8 | C5:4 E5:4 A5:6 G5:2 | G5:6 F#5:2 D5:8 | E5:4 G5:4 C6:6 B5:2 | A5:8 F#5:4 A5:4'
    for q in (0, 8, 24): s.mel(q, a, 'glock', 0, .56, .10, 1.8, .8); s.mel(q, a, 'harp', -12 if q == 0 else 0, .50, .02, 1.6, .9, stem='tune-harp')
    s.mel(8, a, 'flute', -12, .46, .16, 1.0, .18, .03, -.03); s.mel(24, a, 'flute', 0, .46, .16, 1.0, .18, .03, -.03); s.mel(24, a, 'violin', -12, .40, -.2, 1.04, .4, .10, -.06, longer=3)
    s.mel(16, b, 'violin', 0, .52, -.12, 1.05, .4, .09, -.05); s.mel(16, b, 'clar', -12, .46, .18, 1.02, .2, .04, -.02)
    P = [0, 0, 2, 2, 4, 1, 6, 3, 8, 0, 10, 2, 12, 1, 14, 3]; arp(s, R(8, 16), 'marimba', P, .36, .42, 0, .4, rel=.3); arp(s, R(24, 32), 'marimba', P, .38, .42, 0, .4, rel=.3); arp(s, R(16, 24), 'harp', [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 4, 7, 3, 8, 2, 10, 3, 12, 4, 14, 3], .36, -.35, dur=1.6, rel=1.)
    bass(s, R(0, 16), 'cpizz', [0, 'r', 6, '5', 8, 'r', 14, '5'], .56, .06, 36, lp=1500); bass(s, R(16, 24), 'bass', [0, 'r', 8, '5'], .60, .06, 28); bass(s, R(24, 32), 'cpizz', [0, 'r', 6, '5', 8, 'r', 14, '5'], .60, .06, 36, lp=1500); bass(s, R(24, 32), 'bass', [0, 'r', 8, 'r'], .5, .06, 28)
    strum(s, R(0, 16), 'apizz', [4, 12], .42, -.18, 0, .3, notes=(0, 1, 2)); strum(s, R(24, 32), 'apizz', [4, 12], .46, -.18, 0, .3, notes=(0, 1, 2)); strum(s, R(8, 16), 'vpizz', [2, 10], .36, -.3, 0, .3, notes=(2, 3)); strum(s, R(24, 32), 'vpizz', [2, 6, 10, 14], .34, -.3, 0, .3, notes=(2, 3))
    pad(s, R(8, 32), [('viola', 0, 0, .28), ('viola', 1, 0, .12), ('cello', 'b', 0, .25)], .38, .5); pad(s, R(16, 32), [('violin', 2, 0, -.25)], .32, .6); pad(s, R(24, 32), [('horn', 1, -12, .2)], .34, .5, .5)
    s.groove(0, 16, {'sleigh': ('x.o.x.o.x.o.x.o.', .46, .3), 'tri': ('....,.......,...', .5, -.4)}); s.groove(16, 24, {'sleigh': ('x...o...x...o...', .40, .3), 'tri': ('x...............', .5, -.4)}); s.groove(24, 32, {'sleigh': ('x.oox.oox.oox.oo', .48, .3), 'tri': ('....,.......,...', .5, -.4), 'kick': ('o.......o.......', .40, 0)})
    bells(s, {17: [(10, 'F#6'), (12, 'B6')], 19: [(10, 'G6'), (12, 'D7')], 21: [(10, 'D6'), (12, 'G6')], 23: [(4, 'A6'), (6, 'C7'), (8, 'D7'), (10, 'F#7')]}, .30, times=2); s.hit('chimes', s.at(15, 8), .30, .35, dur=5); s.hit('tree2', s.at(23, 8), .30, .2)
    run(s, 7, 'D4 G4 A4 B4 D5 G5'); run(s, 15, 'E4 G4 B4 D5 E5 G5'); run(s, 23, 'D4 F#4 A4 C5 D5 F#5'); run(s, 31, 'D4 G4 A4 B4 D5 G5')
    return s, s.mix({'tune-glock': -8.5, 'tune-harp': -2.5, 'tune-flute': -5, 'tune-violin': -3, 'tune-clar': -5, 'glock': -11, 'harp': -9, 'marimba': -12, 'cpizz': -6, 'bass': -7, 'apizz': -9.5, 'vpizz': -13, 'viola': -16, 'violin': -17.5, 'cello': -14.5, 'horn': -17, 'sleigh': -19.5, 'tri': -23, 'kick': -17, 'chimes': -26, 'tree2': -26}, {'tune-glock': .5, 'tune-harp': .4, 'tune-flute': .5, 'tune-violin': .5, 'tune-clar': .45, 'glock': .7, 'harp': .5, 'marimba': .4, 'cpizz': .2, 'bass': .1, 'apizz': .35, 'vpizz': .4, 'viola': .5, 'violin': .55, 'cello': .45, 'horn': .6, 'sleigh': .3, 'tri': .5, 'kick': .15, 'chimes': .6, 'tree2': .6}, -17, 2.0, 4600)

@tune
def temple():
    """The sunken temple: hand drums, flute and oboe, marimba and harp in the sun."""
    s = Song('temple', 96, 32, 13, .10); A = 'D | C/D | G/D | D | D/F# | C | Em7 A7sus | D'; B = 'Bm7 | Am7 | G | D/F# | Em7 | D/F# | G | A7sus'; s.chart(f'{A} | {A} | {B} | {A}'); s.voices(57, 74)
    a1 = 'D5:4 F#5:2 E5:2 D5:4 A4:4 | C5:3 D5:3 B4:2 A4:8 | B4:4 D5:2 C5:2 B4:4 G4:4 | A4:10 -:2 A4:2 C5:2 | D5:4 F#5:2 G5:2 A5:6 G5:2 | G5:3 E5:3 C5:2 D5:4 E5:4 | D5:4 B4:4 C5:2 B4:2 A4:2 G4:2 | '; a = a1 + 'A4:12 -:4'; z = a1 + 'D5:12 -:4'
    two = 'A4:4 D5:2 C5:2 A4:4 F#4:4 | G4:3 B4:3 G4:2 E4:8 | G4:4 B4:2 A4:2 G4:4 D4:4 | F#4:10 -:2 F#4:2 A4:2 | A4:4 D5:2 E5:2 F#5:6 E5:2 | E5:3 C5:3 G4:2 B4:4 C5:4 | B4:4 G4:4 A4:2 G4:2 E4:2 D4:2 | F#4:12 -:4'
    b = 'F#5:6 E5:2 D5:8 | E5:6 D5:2 C5:8 | D5:6 C5:2 B4:4 D5:4 | A4:12 -:4 | G4:4 B4:4 D5:4 E5:4 | F#5:8 D5:8 | E5:4 D5:4 B4:4 D5:4 | A4:14 -:2'
    s.mel(0, a, 'flute', 0, .54, .10, 1.0, .18, .03, -.03); s.mel(8, z, 'oboe', 0, .46, .06, 1.0, .18, .03, -.02); s.mel(8, z, 'harp', 0, .40, -.1, 1.8, 1., stem='tune-harp'); s.mel(16, b, 'clar', 0, .50, .12, 1.03, .22, .04, -.02); s.mel(16, b, 'cello', -12, .40, .26, 1.05, .4, .12, -.05, longer=4)
    s.mel(24, z, 'flute', 0, .54, .10, 1.0, .18, .03, -.03); s.mel(24, two, 'oboe', 0, .38, -.16, 1.0, .18, .03, -.02, stem='tune-second')
    arp(s, R(0, 32), 'marimba', [[0, 0, 2, 2, 4, 1, 6, 3, 8, 2, 10, 1, 12, 2, 14, 3], [0, 0, 2, 2, 4, 1, 6, 3, 8, 2, 10, 3, 14, 1]], .40, .40, 0, .45, rel=.35)
    arp(s, R(0, 8), 'harp', [0, 0, 1, 1, 2, 2, 3, 3], .40, -.36, dur=2.4, rel=1.2); arp(s, R(8, 24), 'harp', [0, 0, 4, 2, 6, 3, 8, 4, 10, 3, 12, 2], .36, -.36, dur=1.8, rel=1.1); arp(s, R(24, 32), 'harp', [0, 0, 2, 1, 4, 2, 6, 3, 8, 4, 10, 3, 12, 2, 14, 1], .36, -.36, dur=1.6, rel=1.1)
    bass(s, R(0, 32), 'bass', [[0, 'r', 6, 'r', 8, '5'], [0, 'r', 6, '5', 11, 'r']], .60, .05, 28); pad(s, R(0, 32), [('cello', 'b', 0, .26)], .36, .6); pad(s, R(8, 32), [('viola', 0, 0, .24), ('viola', 1, 0, .1)], .32, .6); pad(s, R(16, 32), [('violin', 2, 0, -.25)], .30, .7)
    s.groove(0, 8, {'low': ('x.......o..x....', .56, .08), 'tap': ('..o...o...o...o.', .40, -.3), 'shaker': ('o...o...o...o...', .40, .45)})
    s.groove(8, 32, {'low': ('x.......o..x.... x.....o.o..x....', .60, .08), 'conga': ('....x..o......x. ....x..o....o.xx', .50, -.24), 'tap': ('..o...o...o..... ..o...o...o.....', .40, -.3), 'shaker': ('x.o.x.o.x.o.x.o.', .42, .45), 'tri': ('........,.......', .5, -.5)}, skip=(16, 17))
    bells(s, {3: [(10, 'F#6'), (12, 'A6')], 7: [(8, 'D6'), (10, 'F#6'), (12, 'A6')], 11: [(10, 'A6')], 15: [(6, 'A6'), (8, 'F#6'), (10, 'D6')], 19: [(12, 'D7'), (14, 'A6')], 23: [(4, 'E6'), (6, 'G6'), (8, 'A6'), (10, 'D7')], 27: [(10, 'F#6'), (12, 'A6')], 31: [(4, 'D6'), (6, 'F#6'), (8, 'A6'), (10, 'D7')]}, .28, times=2)
    run(s, 7, 'D4 E4 F#4 A4 B4 D5'); run(s, 15, 'A3 B3 D4 E4 F#4 A4'); run(s, 23, 'A3 D4 E4 G4 A4 C5'); run(s, 31, 'D4 E4 F#4 A4 B4 D5'); s.hit('chimes', s.at(15, 10), .28, .4, dur=5)
    return s, s.mix({'tune-flute': -0.5, 'tune-oboe': -3, 'tune-harp': -6.5, 'tune-clar': -1.5, 'tune-cello': -9.5, 'tune-second': -7, 'marimba': -10, 'harp': -9, 'bass': -6, 'cello': -14, 'viola': -17, 'violin': -18, 'low': -10, 'conga': -13.5, 'tap': -18, 'shaker': -23, 'tri': -25, 'glock': -13, 'chimes': -26}, {'tune-flute': .5, 'tune-oboe': .5, 'tune-harp': .5, 'tune-clar': .5, 'tune-cello': .5, 'tune-second': .55, 'marimba': .35, 'harp': .5, 'bass': .1, 'cello': .45, 'viola': .5, 'violin': .55, 'low': .3, 'conga': .35, 'tap': .3, 'shaker': .2, 'tri': .5, 'glock': .7, 'chimes': .6}, -17, 1.9, 4400)

@tune
def cave():
    """The caves under the sea: slow and dreamy, bells and wood in a very big room."""
    s = Song('cave', 72, 24, 14, .2, key='Em'); A = 'Em9 | Em9 | Cmaj7 | D | Em9 | G/B | Cmaj7 Am7 | Bm7'; B = 'Cmaj7 | D6 | Bm7 | Em7 | Am9 | Bm7 | Cmaj7 | D7sus'; s.chart(f'{A} | {B} | {A}'); s.voices(55, 74)
    a = 'E5:6 B5:4 G5:6 | F#5:8 E5:8 | C5:6 G5:4 E5:6 | D5:14 -:2 | B5:6 G5:4 E5:6 | G5:8 D5:8 | E5:6 B4:4 C5:6 | D5:8 F#5:8'; b = 'E4:8 G4:4 B4:4 | A4:12 F#4:4 | D4:6 F#4:2 A4:8 | G4:12 -:4 | C5:8 B4:4 A4:4 | F#4:6 A4:2 D5:8 | E5:8 D5:4 B4:4 | A4:8 G4:8'
    s.mel(0, a, 'glock', 0, .50, .08, 2., 1.2); s.mel(0, a, 'harp', -12, .44, -.06, 1.8, 1.4, stem='tune-harp'); s.mel(8, b, 'cello', 0, .52, .14, 1.06, .5, .12, -.06); s.mel(16, a, 'flute', -12, .50, .10, 1.04, .3, .05, -.03); s.mel(16, a, 'glock', 0, .42, .2, 2., 1.2)
    arp(s, R(0, 8), 'marimba', [0, 0, 3, 1, 6, 2, 8, 3, 11, 2, 14, 1], .40, .36, 0, .8, rel=.6); arp(s, R(8, 16), 'marimba', [0, 0, 3, 2, 6, 1, 8, 3, 11, 2, 14, 3], .38, .36, 0, .8, rel=.6); arp(s, R(16, 24), 'marimba', [0, 0, 2, 2, 3, 1, 6, 3, 8, 2, 10, 1, 11, 3, 14, 2], .40, .36, 0, .8, rel=.6)
    arp(s, R(8, 16), 'harp', [0, 0, 4, 1, 8, 2, 12, 3], .36, -.4, dur=3., rel=1.6); arp(s, R(16, 24), 'harp', [0, 0, 2, 1, 4, 2, 6, 3, 8, 4, 12, 3], .34, -.4, dur=2.4, rel=1.6)
    pad(s, R(0, 24), [('bow', 'b', -12, .05)], .42, .8, .9); pad(s, R(0, 24), [('viola', 0, 0, .3), ('viola', 1, 0, .12)], .32, 1., 1.2); pad(s, R(8, 24), [('violin', 3, 0, -.25)], .28, 1.1, 1.2); pad(s, R(16, 24), [('violin', 2, 12, -.4)], .20, 1.2, 1.2)
    s.groove(0, 24, {'low': (',.........,.....', .50, .1)}); s.hit('chimesd', s.at(7, 6), .28, .4, dur=5.5); s.hit('chimes', s.at(15, 6), .28, -.4, dur=5.5); s.hit('tree', s.at(23, 6), .22, .3)
    bells(s, {8: [(10, 'B6')], 9: [(10, 'F#6'), (13, 'A6')], 11: [(8, 'E6'), (11, 'B6')], 13: [(10, 'F#7')], 15: [(4, 'D6'), (7, 'G6'), (10, 'A6')]}, .28, times=3)
    return s, s.mix({'tune-glock': -8, 'tune-harp': -1.5, 'tune-cello': 1, 'tune-flute': -1.5, 'marimba': -9, 'harp': -9, 'bow': -10, 'viola': -15.5, 'violin': -18, 'low': -15, 'glock': -12, 'chimes': -26, 'chimesd': -26, 'tree': -28}, {'tune-glock': .8, 'tune-harp': .7, 'tune-cello': .7, 'tune-flute': .8, 'marimba': .7, 'harp': .7, 'bow': .25, 'viola': .7, 'violin': .8, 'low': .5, 'glock': 1., 'chimes': .8, 'chimesd': .8, 'tree': .8}, -18, 3.4, 3600, .35, .70)

@tune
def surf():
    """On the giant wave: marimba, plucked strings and island drums. Happy and fast."""
    s = Song('surf', 126, 40, 15, .05); A = 'D | G | A | D | D | G | A7 | D'; B = 'G | D/F# | Em7 | D | G | D/F# | Em7 A | D'; C = 'D | D | G | G A | A | A7 | D | D'; s.chart(f'{A} | {A} | {B} | {C} | {A}'); s.voices(59, 76)
    a = 'F#5:3 F#5:3 E5:2 D5:4 A4:4 | B4:3 D5:3 E5:2 D5:8 | C#5:3 C#5:3 D5:2 E5:4 C#5:4 | D5:6 E5:2 F#5:8 | A5:3 A5:3 F#5:2 D5:4 F#5:4 | G5:3 F#5:3 E5:2 D5:4 B4:4 | C#5:3 E5:3 G5:2 F#5:4 E5:4 | D5:10 -:6'
    b = 'B4:2 D5:2 G5:4 F#5:2 E5:2 D5:4 | F#5:6 D5:2 A4:8 | G4:2 B4:2 E5:4 D5:2 C#5:2 B4:4 | A4:6 D5:2 F#5:8 | G5:4 B5:4 A5:2 G5:2 F#5:2 E5:2 | F#5:3 G5:3 A5:2 F#5:8 | E5:4 G5:4 F#5:2 E5:2 C#5:4 | D5:12 -:4'
    c = 'D5:2 F#5:2 A5:2 F#5:1 D5:3 F#5:2 A5:4 | A5:3 F#5:3 D5:2 E5:4 -:4 | B4:2 D5:2 G5:2 D5:1 B4:3 D5:2 G5:4 | G5:3 D5:3 B4:2 C#5:4 -:4 | C#5:2 E5:2 A5:2 E5:1 C#5:3 E5:2 A5:4 | A5:3 E5:3 C#5:2 E5:4 G5:4 | F#5:3 D5:3 A4:2 D5:4 F#5:4 | D5:6 -:10'
    s.mel(0, a, 'marimba', 0, .60, .08, 1.1, .4); s.mel(0, a, 'harp', 0, .48, -.05, 1.5, .5, stem='tune-harp'); s.mel(8, a, 'flute', 0, .50, .12, .92, .12, .02, -.02); s.mel(8, a, 'marimba', 0, .54, -.05, 1.1, .4); s.mel(16, b, 'clar', 0, .52, .14, .96, .14, .02, -.02); s.mel(16, b, 'harp', 0, .40, -.1, 1.5, .5, stem='tune-harp')
    s.mel(24, c, 'marimba', 0, .60, .08, 1.1, .4); s.mel(24, c, 'xylo', 0, .34, .22, 1., .2); s.mel(32, a, 'flute', 0, .52, .12, .92, .12, .02, -.02); s.mel(32, a, 'marimba', 0, .58, -.05, 1.1, .4); s.mel(32, a, 'violin', 0, .44, -.22, .98, .25, .05, -.04)
    s.mel(20, 'B4:4 D5:4 C#5:2 B4:2 A4:2 G4:2 | A4:3 B4:3 C#5:2 A4:8', 'flute', 12, .36, .3, .95, .12, .02, -.02, stem='tune-second')
    bass(s, R(0, 40), 'bass', [[0, 'r', 6, '5', 12, '8'], [0, 'r', 6, '3', 10, '5', 14, 'r']], .64, .05, 28, lp=1500); strum(s, R(0, 40), 'harp', [2, 6, 10, 14], .40, -.38, 0, .16, notes=(1, 2, 3), rel=.12, roll=.009); strum(s, list(R(8, 24)) + list(R(32, 40)), 'vpizz', [2, 6, 10, 14], .34, .36, 0, .2, notes=(2, 3))
    strum(s, [7, 15, 39], 'horns', [10, 13], .44, .24, 0, .22, notes=(0, 1, 2), roll=0, rel=.12); strum(s, [25, 27], 'horns', [12, 14], .42, .24, 0, .16, notes=(0, 1, 2), roll=0, rel=.1); strum(s, [31], 'horns', [6, 9, 12], .46, .24, 0, .2, notes=(0, 1, 2), roll=0, rel=.12)
    pad(s, list(R(16, 24)) + list(R(32, 40)), [('viola', 0, 0, .25), ('viola', 1, 0, .1), ('cello', 'b', 0, .2)], .34, .3, .4)
    g = {'kick': ('x...x...x...x...', .42, 0), 'shaker': ('x.oxx.oxx.oxx.ox', .44, .45), 'rim': ('x..x..x...x.x...', .40, -.35), 'conga': ('......xx......xx ......xx....o.xx', .54, -.2), 'slap': ('..o.x.....o.x...', .40, -.2), 'tap': ('o...o...o...o...', .34, -.2)}
    s.groove(0, 8, {k: g[k] for k in ('shaker', 'rim', 'conga', 'tap')}); s.groove(8, 24, g); s.groove(24, 32, {**g, 'cowbell': ('x...x...x...x...', .36, .3), 'quinto': ('..x..x.x..x.x.x. x..x..x...x.x.xx', .44, .3)}); s.groove(32, 40, {**g, 'cowbell': ('x...x...x...x...', .30, .3), 'tamb': ('....x.......x...', .42, .3)})
    run(s, 15, 'D4 F#4 A4 B4 D5 F#5', v=.32); run(s, 23, 'A3 D4 F#4 A4 D5 F#5', v=.32); run(s, 39, 'A3 D4 F#4 A4 D5 F#5', v=.32); s.hit('crescS', s.at(31, 0), .34, 0, dur=1.9); s.hit('cym', s.at(32, 0), .4, .1, dur=2.5)
    return s, s.mix({'tune-marimba': -4.5, 'tune-harp': -10.5, 'tune-flute': -5.5, 'tune-clar': -4.5, 'tune-xylo': -12.5, 'tune-violin': -10.5, 'tune-second': -10.5, 'bass': -5, 'harp': -11, 'vpizz': -14, 'horns': -11, 'viola': -17, 'cello': -16, 'kick': -11, 'shaker': -20, 'rim': -20, 'conga': -11.5, 'slap': -15, 'tap': -20, 'cowbell': -21, 'quinto': -14, 'tamb': -20, 'crescS': -24, 'cym': -24}, {'tune-marimba': .25, 'tune-harp': .35, 'tune-flute': .4, 'tune-clar': .4, 'tune-xylo': .4, 'tune-violin': .45, 'tune-second': .5, 'bass': .06, 'harp': .3, 'vpizz': .3, 'horns': .45, 'viola': .45, 'cello': .4, 'kick': .1, 'shaker': .15, 'rim': .25, 'conga': .25, 'slap': .25, 'tap': .2, 'cowbell': .3, 'quinto': .3, 'tamb': .25, 'crescS': .5, 'cym': .5}, -16.5, 1.4, 4800)

@tune
def race():
    """Races against the villagers: the islands' tune in a hurry, plucked and tapped, with a sneaking part in the middle."""
    s = Song('race', 148, 40, 16, 0.); A = 'D | A Bm7 | G Em7 | D A | D | A | G A | D'; B = 'G | D/F# | Em7 | A | G | D/F# | Em7 A | D'; C = 'Bm | Bm | Em | F# | Bm | G | Em7 A7 | A7'; s.chart(f'{A} | {A} | {B} | {C} | {A}'); s.voices(57, 74)
    a = 'D5:2 D5:1 A4:2 A4:1 B4:2 F#4:2 F#4:1 A4:2 B4:3 | A4:2 A4:1 E4:2 E4:1 F#4:2 A4:2 B4:2 D5:4 | B4:2 B4:1 D5:2 D5:1 E5:2 F#5:2 E5:2 D5:2 B4:2 | A4:2 B4:2 A4:2 F#4:2 E4:2 F#4:2 A4:4 | D5:2 D5:1 A4:2 A4:1 B4:2 F#5:2 F#5:1 E5:2 D5:3 | E5:2 E5:1 C#5:2 C#5:1 A4:2 B4:2 C#5:2 E5:4 | G5:2 F#5:1 E5:2 D5:1 B4:2 D5:2 E5:2 C#5:4 | D5:4 A4:2 F#4:2 D4:8'
    lo = 'G3:2 B3:2 D4:2 B3:2 G4:4 D4:4 | F#4:2 D4:2 A3:2 D4:2 F#3:8 | -:16 | -:16 | G3:2 B3:2 D4:2 G4:2 B4:4 G4:4 | A4:2 F#4:2 D4:2 F#4:2 A3:8 | -:16 | -:16'; hi = '-:16 | -:16 | E5:2 D5:2 B4:2 G4:2 E5:4 B4:4 | C#5:2 E5:2 A4:2 C#5:2 E5:8 | -:16 | -:16 | G5:2 E5:2 B4:2 E5:2 C#5:2 E5:2 G5:2 E5:2 | F#5:3 D5:3 F#5:2 D5:8'
    c = 'B3:2 C#4:2 D4:2 F#4:2 B3:4 -:4 | B3:2 C#4:2 D4:2 F#4:2 G4:2 F#4:2 D4:4 | E4:2 F#4:2 G4:2 B4:2 E4:4 -:4 | F#4:2 G4:2 A#4:2 C#5:2 F#4:4 -:4 | B3:2 C#4:2 D4:2 F#4:2 B4:4 A4:4 | G4:2 F#4:2 D4:2 B3:2 G3:4 B3:4 | E4:2 G4:2 B4:2 E4:2 C#4:2 E4:2 G4:2 A4:2 | A3:2 B3:2 C#4:2 E4:2 G4:4 A4:4'
    s.mel(30, 'E4:2 G4:2 B4:2 E4:2 C#4:2 E4:2 G4:2 A4:2 | A4:2 B4:2 C#5:2 E5:2 G5:4 A5:4', 'clars', 0, .52, -.05, .9, .08); s.mel(0, a, 'xylo', 0, .50, .14, 1., .15); s.mel(0, a, 'vpizz', 0, .62, -.1, 1., .2); s.mel(8, a, 'flutes', 12, .50, .16, .9, .08); s.mel(8, a, 'clars', 0, .56, -.05, .9, .08); s.mel(8, a, 'vpizz', 0, .5, -.2, 1., .2)
    s.mel(16, lo, 'bsns', 0, .62, .18, .9, .08); s.mel(16, lo, 'cpizz', 0, .5, .1, 1., .2, stem='tune-cpizz'); s.mel(16, hi, 'clars', 0, .58, -.12, .9, .08); s.mel(16, hi, 'flutes', 12, .44, -.25, .9, .08); s.mel(24, c, 'bsns', 0, .60, .12, .85, .08); s.mel(24, c, 'cpizz', 0, .58, -.1, 1., .2, stem='tune-cpizz')
    s.mel(32, a, 'xylo', 0, .52, .14, 1., .15); s.mel(32, a, 'vspic', 0, .52, -.18, .9, .1); s.mel(32, a, 'flutes', 12, .52, .2, .9, .08); s.mel(32, a, 'clars', 0, .54, -.05, .9, .08); s.mel(32, a, 'picc', 12, .30, .3, .8, .08)
    J = list(R(0, 24)) + list(R(32, 40)); bass(s, J, 'cpizz', [0, 'r', 4, '5', 8, 'r', 12, '5'], .60, .06, 36, lp=1600, dur=.28); bass(s, J, 'bass', [0, 'r', 8, '5'], .60, .05, 28, lp=1500, dur=.4); bass(s, R(24, 32), 'bass', [0, 'r', 8, '5'], .50, .05, 28, dur=.3)
    strum(s, J, 'apizz', [4, 6, 12, 14], .42, -.28, 0, .2, notes=(0, 1, 2), roll=.004); strum(s, R(24, 32), 'apizz', [4, 12], .32, -.28, 0, .2, notes=(1, 2), roll=.004); strum(s, R(8, 24), 'aspic', [2, 10], .30, .3, 0, .14, notes=(1, 2), roll=0, rel=.08); strum(s, R(32, 40), 'aspic', [2, 6, 10, 14], .34, .3, 0, .14, notes=(1, 2), roll=0, rel=.08); strum(s, [7, 15, 39], 'horns', [8, 11, 14], .42, .22, 0, .14, notes=(0, 1, 2), roll=0, rel=.1); pad(s, R(32, 40), [('horn', 0, 0, .25), ('horn', 1, 0, .1)], .34, .2, .3)
    g = {'kick': ('x.......x.......', .44, 0), 'snare': (',.,ox.,,,.,ox.,o', .40, .08), 'wood': ('..x...x...x...x.', .36, .35), 'shaker': ('o.x.o.x.o.x.o.x.', .38, -.45), 'tamb': ('....x.......x...', .38, .3)}
    s.groove(0, 8, {k: g[k] for k in ('kick', 'wood', 'shaker')}); s.groove(8, 24, g, skip=(15, 23)); s.groove(15, 16, {**g, 'snare': (',.,ox.,,o.o.oxxx', .42, .08)}); s.groove(23, 24, {'kick': ('x.......x.......', .44, 0), 'wood': ('..x...x...x...x.', .36, .35)}); s.groove(24, 32, {'rim': ('....x.......x..o', .38, .3), 'tap': ('x..x..x.x..x..x.', .40, -.3), 'claves': ('..............x.', .28, .4)}); s.groove(31, 32, {'snare': ('o.o.o.o.oooooxxx', .40, .08)}); s.groove(32, 40, g)
    s.hit('crescS', s.at(30, 8), .32, 0, dur=2.4); s.hit('cym', s.at(32, 0), .42, .1, dur=2.5)
    return s, s.mix({'tune-xylo': -9, 'tune-vpizz': -6, 'tune-flutes': -8, 'tune-clars': -5.5, 'tune-bsns': -4, 'tune-cpizz': -8, 'tune-vspic': -9, 'tune-picc': -19, 'cpizz': -7, 'bass': -7.5, 'apizz': -9.5, 'aspic': -14, 'horns': -11, 'horn': -15, 'kick': -11, 'snare': -17, 'wood': -20, 'shaker': -23, 'tamb': -21, 'rim': -20, 'tap': -17, 'claves': -21, 'crescS': -24, 'cym': -23}, {'tune-xylo': .35, 'tune-vpizz': .3, 'tune-flutes': .4, 'tune-clars': .35, 'tune-bsns': .3, 'tune-cpizz': .2, 'tune-vspic': .4, 'tune-picc': .5, 'cpizz': .15, 'bass': .06, 'apizz': .3, 'aspic': .35, 'horns': .45, 'horn': .5, 'kick': .12, 'snare': .22, 'wood': .3, 'shaker': .15, 'tamb': .25, 'rim': .3, 'tap': .25, 'claves': .45, 'crescS': .5, 'cym': .5}, -16.5, 1.3, 4800)

@tune
def mine():
    """The mine cart: wheels that rattle, an anvil, and a tune to whistle at work."""
    s = Song('mine', 138, 40, 17, 0., key='Em'); A = 'Em | Em | G | D | Em | G | Am | B7'; B = 'C | G/B | Am7 | Em | C | D | Bsus | B'; C = 'Em | Em | C | C | Am | Am | B7 | B7'; s.chart(f'{A} | {A} | {B} | {C} | {A}'); s.voices(55, 72)
    a = 'E4:3 G4:3 A4:4 B4:2 A4:2 G4:2 | E4:3 D4:3 E4:8 B3:1 D4:1 | G4:3 B4:3 D5:4 B4:2 A4:2 B4:2 | A4:3 F#4:3 D4:6 D4:2 D#4:2 | E5:3 D5:3 B4:4 D5:2 B4:2 A4:2 | B4:3 A4:3 G4:4 E4:4 G4:2 | A4:3 C5:3 E5:4 D5:2 C5:2 A4:2 | B4:3 D#5:3 F#5:10'
    b = 'E5:6 G5:2 E5:4 C5:4 | D5:6 B4:2 G4:8 | C5:6 E5:2 C5:4 A4:4 | B4:12 -:4 | E5:6 G5:2 E5:4 G5:4 | F#5:6 E5:2 D5:4 F#5:4 | E5:8 F#5:4 E5:4 | D#5:8 B4:8'
    c = 'E3:2 E3:1 G3:1 A3:2 G3:2 E3:4 -:4 | E3:2 E3:1 G3:1 B3:2 A3:2 G3:4 -:4 | C3:2 C3:1 E3:1 G3:2 E3:2 C3:4 -:4 | C4:2 B3:2 A3:2 G3:2 E3:4 -:4 | A3:2 A3:1 C4:1 E4:2 C4:2 A3:4 -:4 | A3:2 B3:2 C4:2 D4:2 E4:4 -:4 | F#4:2 D#4:2 B3:2 D#4:2 F#4:4 A4:4 | B4:2 A4:2 F#4:2 D#4:2 B3:8'
    s.mel(0, a, 'clars', 0, .60, .1, .9, .1); s.mel(0, a, 'vpizz', 0, .56, -.12, 1., .2); s.mel(8, a, 'vspic', 0, .56, -.15, .9, .1); s.mel(8, a, 'xylo', 12, .40, .2, 1., .15); s.mel(8, a, 'clars', 0, .54, .1, .9, .1); s.mel(16, b, 'violin', 0, .54, -.1, 1.0, .3, .05, -.04); s.mel(16, b, 'horn', -12, .50, .2, 1.0, .2, .03, -.03); s.mel(24, c, 'bsns', 0, .62, .12, .9, .08); s.mel(24, c, 'cpizz', 0, .56, -.1, 1., .2, stem='tune-cpizz')
    s.mel(32, a, 'vspic', 0, .58, -.15, .9, .1); s.mel(32, a, 'xylo', 12, .44, .2, 1., .15); s.mel(32, a, 'clars', 0, .56, .1, .9, .1); s.mel(32, a, 'horns', -12, .48, .25, .9, .1)
    J = list(R(0, 24)) + list(R(32, 40)); bass(s, J, 'cpizz', [0, 'r', 2, 'r', 4, '8', 6, 'r', 8, '5', 10, 'r', 12, '8', 14, '5'], .52, .08, 36, lp=1500, dur=.2, rel=.12); bass(s, R(0, 40), 'bass', [0, 'r', 8, '5'], .62, .04, 28, lp=1400, dur=.42); bass(s, R(8, 24), 'bsns', [0, 'r', 4, '5', 8, 'r', 12, '5'], .42, .3, 40, dur=.16, rel=.1); bass(s, R(32, 40), 'bsns', [0, 'r', 4, '5', 8, 'r', 12, '5'], .46, .3, 40, dur=.16, rel=.1)
    strum(s, J, 'apizz', [2, 6, 10, 14], .36, -.3, 0, .16, notes=(1, 2, 3), roll=.004); pad(s, R(16, 24), [('viola', 0, 0, .25), ('viola', 1, 0, .1), ('cello', 'b', 0, .2)], .38, .3, .4); pad(s, R(24, 32), [('atrem', 0, 0, .25), ('atrem', 2, 0, -.2)], .30, .5, .5)
    g = {'kick': ('x.......x.......', .50, 0), 'snare': ('o,,xo,,xo,,xo,xo', .34, .1), 'anvil': ('....x.......x...', .34, -.32), 'shaker': ('x.x.x.x.x.x.x.x.', .36, .45)}
    s.groove(0, 8, {k: g[k] for k in ('kick', 'shaker', 'anvil')}); s.groove(8, 24, g); s.groove(24, 32, {'kick': ('x.......x.......', .40, 0), 'anvil': ('....x..x....x...', .32, -.32), 'low': ('x..x..x.x..x..x.', .46, .15), 'wood': ('..x...x...x...x.', .34, .35)}); s.groove(31, 32, {'snare': ('o.o.oooooooxxxxx', .36, .1)}); s.groove(32, 40, {**g, 'tamb': ('....x.......x...', .36, .3)})
    s.hit('cresc', s.at(29, 0), .34, 0, dur=5.2); s.hit('cym', s.at(32, 0), .42, .1, dur=2.5); s.hit('cym', s.at(16, 0), .32, .1, dur=2.5)
    return s, s.mix({'tune-clars': -2.5, 'tune-vpizz': -6.5, 'tune-vspic': -5.5, 'tune-xylo': -11.5, 'tune-violin': -2.5, 'tune-horn': -6.5, 'tune-horns': -10.5, 'tune-bsns': -2.5, 'tune-cpizz': -5.5, 'cpizz': -8, 'bass': -6, 'bsns': -13, 'apizz': -10.5, 'viola': -15, 'cello': -13, 'atrem': -14, 'kick': -9, 'snare': -17, 'anvil': -20, 'shaker': -24, 'low': -12, 'wood': -20, 'tamb': -21, 'cresc': -22, 'cym': -23}, {'tune-clars': .35, 'tune-vpizz': .3, 'tune-vspic': .4, 'tune-xylo': .4, 'tune-violin': .45, 'tune-horn': .5, 'tune-horns': .45, 'tune-bsns': .35, 'tune-cpizz': .25, 'cpizz': .15, 'bass': .06, 'bsns': .3, 'apizz': .3, 'viola': .45, 'cello': .4, 'atrem': .5, 'kick': .14, 'snare': .25, 'anvil': .45, 'shaker': .15, 'low': .3, 'wood': .35, 'tamb': .25, 'cresc': .5, 'cym': .5}, -16.5, 1.6, 4600)

@tune
def boss():
    """The big fights: low strings that run, drums, horns with a brave tune. Exciting, never scary."""
    s = Song('boss', 138, 40, 18, 0., key='Bm'); A = 'Bm | D/F# | G | F#7 | Bm | D/F# | Em | F#7'; B = 'G | A | Bm | Bm | G | A | F#7sus | F#7'; C = 'Bm | Bm | G | G | Em | Em | F#7 | F#7'; s.chart(f'{A} | {A} | {B} | {C} | {A}'); s.voices(55, 72)
    a = 'B4:4 D5:2 C#5:2 B4:8 | F#4:4 A4:2 G4:2 F#4:8 | D5:4 F#5:2 E5:2 D5:2 C#5:2 B4:4 | A#4:6 C#5:6 F#4:4 | B4:4 D5:2 C#5:2 B4:4 F#5:4 | F#5:4 E5:2 D5:2 A4:8 | G5:4 F#5:2 E5:2 D5:4 B4:4 | C#5:6 A#4:6 C#5:4'
    b = 'D5:6 B4:2 G4:4 B4:4 | E5:6 C#5:2 A4:4 C#5:4 | F#5:10 E5:2 D5:2 C#5:2 | D5:8 B4:8 | G5:6 F#5:2 D5:4 G5:4 | A5:6 G5:2 E5:4 A5:4 | B5:8 F#5:8 | A#4:4 C#5:4 E5:4 F#5:4'
    c = 'B4:1 B4:1 D5:2 F#5:2 D5:2 B4:4 -:4 | B4:1 B4:1 D5:2 F#5:2 G5:2 F#5:4 -:4 | G4:1 G4:1 B4:2 D5:2 B4:2 G4:4 -:4 | G5:2 F#5:2 D5:2 B4:2 G4:4 -:4 | E5:1 E5:1 G5:2 B5:2 G5:2 E5:4 -:4 | E5:2 F#5:2 G5:2 A5:2 B5:4 -:4 | A#4:2 C#5:2 E5:2 F#5:2 A#5:4 F#5:4 | F#5:2 E5:2 C#5:2 A#4:2 F#4:4 -:4'
    s.mel(0, a, 'horn', -12, .60, .16, .98, .2, .02, -.03); s.mel(0, a, 'cello', -12, .50, .3, 1.0, .3, .05, -.05, stem='tune-cello'); s.mel(8, a, 'violin', 0, .56, -.16, 1.0, .25, .04, -.04); s.mel(8, a, 'horn', -12, .56, .16, .98, .2, .02, -.03); s.mel(8, a, 'clar', 0, .46, .05, .95, .12, .02, -.02)
    s.mel(16, b, 'tpt', 0, .54, .12, .98, .2, .02, -.02); s.mel(16, b, 'violin', 0, .54, -.18, 1.0, .25, .04, -.04); s.mel(24, c, 'xylo', 0, .50, .16, 1., .15); s.mel(24, c, 'vpizz', 0, .60, -.14, 1., .2); s.mel(24, c, 'flutes', 12, .40, .3, .85, .08)
    s.mel(32, a, 'tpt', 0, .54, .1, .98, .2, .02, -.02); s.mel(32, a, 'violin', 12, .50, -.2, 1.0, .25, .04, -.04); s.mel(32, a, 'horn', -12, .60, .22, .98, .2, .02, -.03)
    O = [[0, 'r', 2, 'r', 3, 'r', 6, 'r', 8, 'r', 10, '3', 11, 'r', 14, '5'], [0, 'r', 2, 'r', 3, 'r', 6, 'r', 8, 'r', 10, '5', 12, '3', 14, 'r']]; bass(s, R(0, 40), 'cspic', O, .58, .2, 36, lp=5200, dur=.14, rel=.1); bass(s, R(0, 40), 'bspic', [0, 'r', 3, 'r', 6, 'r', 8, 'r', 11, 'r', 14, 'r'], .62, .05, 28, lp=3000, dur=.16, rel=.1); bass(s, list(R(8, 24)) + list(R(32, 40)), 'bass', [0, 'r', 6, 'r', 8, '5'], .60, 0, 28, lp=1300, dur=.4)
    strum(s, list(R(8, 24)) + list(R(32, 40)), 'aspic', [4, 6, 12, 14], .44, -.25, 0, .13, notes=(0, 1, 2), roll=0, rel=.08); strum(s, R(0, 8), 'aspic', [4, 12], .38, -.25, 0, .13, notes=(0, 1, 2), roll=0, rel=.08); strum(s, [3, 7, 11, 15, 35, 39], 'horns', [10, 12, 14], .46, .3, 0, .13, notes=(0, 1, 2), roll=0, rel=.1); pad(s, R(16, 24), [('viola', 0, 0, .25), ('viola', 1, 0, .1), ('horn', 0, -12, .3)], .44, .2, .3); pad(s, R(28, 32), [('vtrem', 3, 0, -.3), ('atrem', 1, 0, .2)], .36, .6, .3); pad(s, R(32, 40), [('viola', 0, 0, .25), ('viola', 1, 0, .1)], .42, .2, .3)
    g = {'kick': ('X.....x.x.......', .66, 0), 'low': ('x..x..x.x..x..xx', .60, .15), 'slap': ('....x.......x...', .56, -.2), 'snare': ('....o..,....o.,,', .46, .06), 'tamb': ('..x...x...x...x.', .34, .35)}
    s.groove(0, 8, {k: g[k] for k in ('kick', 'low', 'slap')}); s.groove(8, 24, g, skip=(23,)); s.groove(23, 24, {**g, 'snare': ('o.o.o.o.ooooxxxx', .44, .06)}); s.groove(24, 28, {'low': ('x..x..x.x..x..x.', .50, .15), 'rim': ('....x.......x...', .40, -.2), 'shaker': ('x.x.x.x.x.x.x.x.', .36, .4)}); s.groove(28, 32, {'low': ('x..x..x.x..x..x. x..x..x.x..x..x. xxxxxxxxxxxxxxxx xxxxxxxxxxxxxxxx', .52, .15), 'kick': ('x.......x.......', .5, 0), 'snare': ('................ ................ ................ ooooooooxxxxxxxx', .44, .06), 'tamb': ('..x...x...x...x.', .34, .35)}); s.groove(32, 40, g)
    for q, w in ((14, .30), (30, .40)): s.hit('cresc', s.at(q, 0), w, 0, dur=3.6)
    for q in (0, 8, 16, 32): s.hit('cym', s.at(q, 0), .50 if q == 32 else .36, .1, dur=3.)
    return s, s.mix({'tune-horn': -2, 'tune-cello': -7, 'tune-violin': -3, 'tune-clar': -9, 'tune-tpt': -4.5, 'tune-xylo': -7, 'tune-vpizz': -3, 'tune-flutes': -10, 'cspic': -6.5, 'bspic': -7, 'bass': -9, 'aspic': -11.5, 'horns': -9, 'viola': -14, 'horn': -15, 'vtrem': -14, 'atrem': -13, 'kick': -6.5, 'low': -9.5, 'slap': -12, 'snare': -16, 'tamb': -22, 'rim': -20, 'shaker': -24, 'cresc': -20, 'cym': -20}, {'tune-horn': .5, 'tune-cello': .45, 'tune-violin': .45, 'tune-clar': .4, 'tune-tpt': .5, 'tune-xylo': .4, 'tune-vpizz': .35, 'tune-flutes': .45, 'cspic': .25, 'bspic': .15, 'bass': .06, 'aspic': .35, 'horns': .5, 'viola': .45, 'horn': .5, 'vtrem': .5, 'atrem': .5, 'kick': .25, 'low': .3, 'slap': .35, 'snare': .3, 'tamb': .3, 'rim': .3, 'shaker': .2, 'cresc': .5, 'cym': .5}, -16, 1.8, 4400)

@tune
def storm():
    """Something is coming after you: quick strings, flute and xylophone, no time to rest."""
    s = Song('storm', 160, 40, 19, 0., key='Em'); A = 'Em | C | D | Am | D | Bm | Bsus B | B7'; B = 'C | D | Em | Em | C | D | B7sus | B7'; C = 'Em | Em | G | G | Am | Am | B | B7'; s.chart(f'{A} | {A} | {B} | {C} | {A}'); s.voices(55, 72)
    a = 'E5:3 F#5:3 E5:4 B4:6 | C5:3 B4:3 A4:4 G4:6 | F#5:3 G5:3 F#5:4 D5:6 | E5:2 D5:2 C5:2 B4:2 C5:2 D5:2 C5:4 | D5:3 E5:3 D5:4 A4:6 | B4:3 A4:3 G4:4 F#4:6 | B4:2 B4:2 C#5:2 B4:2 E5:4 D#5:2 F#5:2 | G5:4 F#5:4 D#5:4 B4:4'
    b = 'G4:12 A4:4 | A4:12 B4:4 | B4:16 | E4:8 G4:8 | C5:12 B4:4 | D5:12 C5:4 | E5:8 F#5:8 | D#5:16'
    c = 'B4:2 E5:2 G5:2 E5:2 B4:4 -:4 | B4:2 E5:2 G5:2 A5:2 G5:4 -:4 | B4:2 D5:2 G5:2 D5:2 B4:4 -:4 | D5:2 G5:2 B5:2 A5:2 G5:4 -:4 | C5:2 E5:2 A5:2 E5:2 C5:4 -:4 | E5:2 A5:2 C6:2 B5:2 A5:4 -:4 | B4:2 D#5:2 F#5:2 D#5:2 B4:4 -:4 | F#5:2 A5:2 B5:2 A5:2 F#5:4 D#5:4'
    s.mel(0, a, 'vspic', 0, .56, -.14, .9, .1); s.mel(0, a, 'flute', 0, .48, .16, .92, .12, .02, -.02); s.mel(8, a, 'vspic', 0, .56, -.14, .9, .1); s.mel(8, a, 'xylo', 0, .42, .22, 1., .15); s.mel(8, a, 'clar', 0, .52, .1, .95, .12, .02, -.02); s.mel(16, b, 'violin', 12, .52, -.12, 1.02, .35, .06, -.05); s.mel(16, b, 'horn', -12, .56, .2, 1.0, .25, .03, -.03); s.mel(24, c, 'xylo', 0, .46, .2, 1., .15); s.mel(24, c, 'clars', 0, .58, .02, .9, .1); s.mel(24, c, 'vpizz', 0, .52, -.18, 1., .2)
    s.mel(32, a, 'vspic', 0, .56, -.14, .9, .1); s.mel(32, a, 'flute', 12, .46, .16, .92, .12, .02, -.02); s.mel(32, a, 'tpt', 0, .44, .06, .95, .15, .02, -.02)
    bass(s, R(0, 40), 'cspic', [0, 'r', 2, 'r', 4, '5', 6, 'r', 8, '8', 10, 'r', 12, '5', 14, 'r'], .54, .22, 36, lp=5000, dur=.12, rel=.09); bass(s, R(0, 40), 'bass', [0, 'r', 8, '5'], .62, .04, 28, lp=1500, dur=.36); bass(s, list(R(8, 24)) + list(R(32, 40)), 'bspic', [0, 'r', 4, 'r', 8, 'r', 12, 'r'], .54, .05, 28, lp=3000, dur=.14, rel=.1)
    strum(s, R(0, 40), 'aspic', [4, 12], .40, -.28, 0, .12, notes=(0, 1, 2), roll=0, rel=.08); strum(s, list(R(8, 24)) + list(R(32, 40)), 'apizz', [2, 6, 10, 14], .34, .3, 0, .15, notes=(1, 2), roll=.003); pad(s, R(0, 16), [('vtrem', 2, 0, -.3)], .26, .4, .3); pad(s, R(16, 24), [('viola', 0, 0, .25), ('viola', 1, 0, .1)], .42, .25, .3); pad(s, R(24, 32), [('atrem', 0, 0, .25), ('vtrem', 3, 0, -.3)], .30, .4, .3); pad(s, R(32, 40), [('viola', 0, 0, .25), ('viola', 1, 0, .1), ('horn', 0, -12, .25)], .42, .2, .3)
    g = {'kick': ('x.......x.......', .54, 0), 'snare': (',.,.x.,.,.,.x.,o', .42, .06), 'low': ('x..x....x..x..x.', .46, .15), 'shaker': ('x.x.x.x.x.x.x.x.', .36, .45), 'tamb': ('....x.......x...', .36, .32)}
    s.groove(0, 8, {k: g[k] for k in ('kick', 'low', 'shaker')}); s.groove(8, 24, g, skip=(23,)); s.groove(23, 24, {**g, 'snare': ('o.o.o.o.ooooxxxx', .42, .06)}); s.groove(24, 32, {'low': ('x..x..x.x..x..x.', .48, .15), 'rim': ('....x.......x...', .38, -.2), 'shaker': ('x.x.x.x.x.x.x.x.', .36, .45)}); s.groove(31, 32, {'snare': ('o.o.ooooooxxxxxx', .42, .06)}); s.groove(32, 40, g)
    s.hit('cresc', s.at(29, 0), .36, 0, dur=4.4); s.hit('cym', s.at(32, 0), .46, .1, dur=2.6); s.hit('cym', s.at(16, 0), .36, .1, dur=2.6)
    return s, s.mix({'tune-vspic': -3.5, 'tune-flute': -4.5, 'tune-xylo': -9, 'tune-clar': -6, 'tune-violin': -3, 'tune-horn': -4, 'tune-clars': -3, 'tune-vpizz': -6, 'tune-tpt': -8, 'cspic': -8, 'bass': -7, 'bspic': -10, 'aspic': -12.5, 'apizz': -12, 'vtrem': -17, 'atrem': -16, 'viola': -14, 'horn': -16, 'kick': -8.5, 'snare': -16, 'low': -12, 'shaker': -23, 'tamb': -21, 'rim': -20, 'cresc': -21, 'cym': -21}, {'tune-vspic': .4, 'tune-flute': .45, 'tune-xylo': .4, 'tune-clar': .4, 'tune-violin': .5, 'tune-horn': .5, 'tune-clars': .35, 'tune-vpizz': .35, 'tune-tpt': .5, 'cspic': .22, 'bass': .06, 'bspic': .12, 'aspic': .35, 'apizz': .3, 'vtrem': .5, 'atrem': .5, 'viola': .45, 'horn': .5, 'kick': .15, 'snare': .25, 'low': .3, 'shaker': .15, 'tamb': .25, 'rim': .3, 'cresc': .5, 'cym': .5}, -16.5, 1.6, 4600)

@tune
def glow():
    """The secret levels: a lantern night, marimba and harp under a slow flute."""
    s = Song('glow', 92, 32, 20, .15, key='Bm'); A = 'Bm7 | G | D | A | Bm | G | Em7 | F#7sus'; B = 'Gmaj7 | A | F#m7 | Bm7 | Em7 | A7sus | D | F#7sus'; s.chart(f'{A} | {A} | {B} | {A}'); s.voices(57, 74)
    a = 'F#5:6 E5:2 D5:8 | -:4 D5:2 E5:2 F#5:4 G5:4 | A5:6 F#5:2 D5:8 | E5:8 C#5:8 | D5:6 E5:2 F#5:8 | G5:4 F#5:4 D5:8 | E5:6 G5:2 F#5:4 E5:4 | C#5:14 -:2'; b = 'B4:4 D5:4 F#5:6 E5:2 | E5:8 C#5:4 A4:4 | C#5:4 E5:4 A5:8 | F#5:8 D5:8 | G5:6 F#5:2 E5:4 B4:4 | D5:8 E5:8 | F#5:6 E5:2 D5:4 A4:4 | B4:8 C#5:8'
    s.mel(0, a, 'flute', 0, .52, .1, 1.02, .22, .04, -.03); s.mel(8, a, 'clar', 0, .50, .08, 1.02, .22, .04, -.02); s.mel(8, a, 'glock', 12, .34, -.2, 1.6, .8); s.mel(16, b, 'violin', 0, .50, -.1, 1.05, .4, .09, -.05); s.mel(16, b, 'harp', 0, .42, .1, 1.6, .8, stem='tune-harp'); s.mel(24, a, 'flute', 0, .54, .1, 1.02, .22, .04, -.03); s.mel(24, a, 'cello', -12, .42, .28, 1.05, .4, .12, -.05, longer=4); s.mel(24, a, 'glock', 12, .32, -.2, 1.6, .8)
    arp(s, R(0, 32), 'marimba', [0, 0, 2, 2, 4, 3, 6, 1, 8, 2, 10, 3, 12, 2, 14, 1], .42, .36, 0, .5, rel=.4); arp(s, R(8, 32), 'harp', [0, 0, 4, 1, 6, 2, 8, 3, 12, 4], .36, -.36, dur=2., rel=1.); arp(s, R(0, 8), 'harp', [0, 0, 1, 1, 2, 2, 3, 3], .38, -.36, dur=2.4, rel=1.2)
    bass(s, R(0, 32), 'bass', [[0, 'r', 10, 'r'], [0, 'r', 6, '5', 10, 'r']], .60, .05, 28); pad(s, R(0, 32), [('viola', 0, 0, .26), ('viola', 1, 0, .1), ('cello', 'b', 0, .22)], .34, .7, .9); pad(s, R(8, 32), [('violin', 2, 0, -.26)], .28, .8, .9)
    s.groove(0, 32, {'low': ('x.....o.........', .46, .08), 'shaker': ('..o...o...o...o.', .38, .45)}); s.groove(8, 32, {'rim': ('........o.......', .34, -.3), 'tri': ('............,...', .5, -.5)})
    bells(s, {1: [(10, 'D6'), (12, 'B6')], 3: [(8, 'E6'), (11, 'A6')], 5: [(10, 'B6')], 7: [(6, 'C#6'), (8, 'F#6'), (10, 'B6')], 17: [(12, 'E6')], 19: [(8, 'F#6'), (11, 'B6')], 21: [(12, 'A6')], 23: [(4, 'F#6'), (6, 'B6'), (8, 'C#7')]}, .30, times=3); s.hit('chimes', s.at(15, 8), .28, .4, dur=5); s.hit('chimesd', s.at(31, 8), .26, -.4, dur=5)
    return s, s.mix({'tune-flute': -0.5, 'tune-clar': -1.5, 'tune-glock': -11.5, 'tune-violin': -1, 'tune-harp': -5.5, 'tune-cello': -9.5, 'marimba': -9, 'harp': -9, 'bass': -5.5, 'viola': -15.5, 'cello': -15, 'violin': -18, 'low': -12, 'shaker': -24, 'rim': -23, 'tri': -26, 'glock': -12.5, 'chimes': -26, 'chimesd': -26}, {'tune-flute': .55, 'tune-clar': .5, 'tune-glock': .7, 'tune-violin': .5, 'tune-harp': .5, 'tune-cello': .5, 'marimba': .4, 'harp': .5, 'bass': .08, 'viola': .55, 'cello': .45, 'violin': .6, 'low': .3, 'shaker': .2, 'rim': .4, 'tri': .5, 'glock': .8, 'chimes': .7, 'chimesd': .7}, -17, 2.2, 4200)

@tune
def hush():
    """Before something happens, and where you have to be quiet: long low strings and a bell far away."""
    s = Song('hush', 60, 12, 21, 0., key='Bm'); s.chart('Bm9 | Bm9 | Gmaj7 | Gmaj7 | Em9 | Em9 | F#7sus | F#7sus | Bm9 | Bm9 | Gmaj7 | F#7sus'); s.voices(55, 72)
    pad(s, R(0, 12), [('bow', 'b', -12, .05), ('cello', 'b', 0, .25), ('viola', 0, 0, .3), ('viola', 1, 0, .1)], .40, 1.4, 1.5); pad(s, R(0, 12), [('violin', 3, 0, -.3)], .24, 1.6, 1.6); arp(s, R(0, 12), 'harp', [0, 0, 6, 2, 10, 3], .30, -.3, dur=3.5, rel=1.8)
    bells(s, {1: [(6, 'F#6'), (9, 'C#7')], 3: [(8, 'D6')], 5: [(6, 'B6')], 7: [(8, 'E6'), (11, 'B6')], 9: [(6, 'C#7')], 11: [(8, 'F#6')]}, .26, times=3, gap=4); s.groove(0, 12, {'low': (',...............', .5, .1)})
    return s, s.mix({'bow': -5, 'cello': -7, 'viola': -9, 'violin': -14, 'harp': -5, 'glock': -9, 'low': -11}, {'bow': .3, 'cello': .5, 'viola': .6, 'violin': .8, 'harp': .7, 'glock': 1.1, 'low': .5}, -23, 3.6, 3200, .35, .7)

@tune
def end():
    """The end of the story: the islands' tune with everyone playing."""
    s = Song('end', 80, 24, 22, .2); A = 'D | Bm7 | G | A7sus A | D/F# | Em9 | G A | D'; B = 'G | F#m7 | Em7 | A7sus A | G | F#m7 B | Em7 | A7sus A7'; s.chart(f'{A} | {B} | {A}'); s.voices(57, 74)
    a = 'D5:3 A4:3 B4:2 F#4:4 A4:4 | A4:4 E4:2 F#4:2 A4:8 | B4:3 D5:3 E5:2 D5:4 B4:2 A4:2 | A4:9 -:1 F#4:2 E4:4 | D5:3 A4:3 B4:2 F#5:4 E5:4 | D5:2 B4:4 A4:2 B4:8 | F#4:3 A4:3 B4:2 A4:3 F#4:3 E4:2 | D4:14 -:2'
    b = 'B4:4 D5:4 F#5:6 E5:2 | E5:4 C#5:4 A4:8 | G4:4 B4:4 D5:6 C#5:2 | D5:8 C#5:4 E5:4 | F#5:4 D5:4 B4:4 D5:4 | C#5:4 A4:4 B4:8 | E5:4 B4:4 G4:4 F#4:4 | G4:4 F#4:4 E4:8'
    s.mel(0, a, 'flute', 0, .56, .1, 1.02, .22, .03, -.03); s.mel(0, a, 'violin', 0, .52, -.16, 1.05, .4, .08, -.05); s.mel(8, b, 'violin', 0, .56, -.16, 1.05, .4, .08, -.05); s.mel(8, b, 'horn', -12, .56, .2, 1.03, .3, .04, -.04); s.mel(8, b, 'oboe', 0, .42, .06, 1.02, .22, .03, -.03); s.mel(16, a, 'violin', 12, .56, -.2, 1.05, .4, .08, -.05); s.mel(16, a, 'violin', 0, .52, -.05, 1.05, .4, .08, -.05); s.mel(16, a, 'horn', -12, .60, .2, 1.03, .3, .04, -.04); s.mel(16, a, 'flute', 12, .46, .12, 1.02, .22, .03, -.03); s.mel(16, a, 'glock', 12, .36, .3, 1.6, .8)
    arp(s, R(0, 24), 'harp', [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 3, 6, 2, 7, 1, 8, 0, 9, 1, 10, 2, 11, 3, 12, 4, 13, 3, 14, 2, 15, 1], .36, -.36, dur=1.4, rel=.8); pad(s, R(0, 24), [('viola', 0, 0, .26), ('viola', 1, 0, .1), ('cello', 'b', 0, .24), ('bow', 'b', -12, .05)], .44, .4, .6); pad(s, R(8, 24), [('horn', 0, -12, .3), ('horn', 2, -12, .2)], .36, .4, .5); bass(s, R(0, 24), 'bass', [0, 'r', 8, '5'], .62, .04, 28)
    arp(s, R(8, 24), 'marimba', [2, 1, 6, 2, 10, 3, 14, 2], .36, .4, 12, .4, rel=.3)
    s.groove(0, 8, {'tri': ('....,.......,...', .5, -.45)}); s.groove(8, 24, {'kick': ('x.......x.......', .46, 0), 'tamb': ('....o.......o...', .36, .3), 'sleigh': ('x...x...x...x...', .30, .35)}); s.groove(16, 24, {'low': ('x.......x.....xx', .5, .12)})
    for q in (6, 14, 22): s.hit('cresc', s.at(q, 4), .34, 0, dur=4.4)
    for q in (0, 8, 16): s.hit('cym', s.at(q, 0), .44, .1, dur=4.)
    run(s, 7, 'A3 B3 D4 E4 F#4 A4'); run(s, 15, 'E4 G4 A4 B4 C#5 E5'); run(s, 23, 'A3 B3 D4 E4 F#4 A4'); s.hit('chimes', s.at(15, 8), .3, .4, dur=5)
    return s, s.mix({'tune-flute': -5, 'tune-violin': -3, 'tune-horn': -6, 'tune-oboe': -10, 'tune-glock': -15, 'harp': -10, 'viola': -14, 'cello': -12.5, 'bow': -12, 'horn': -15, 'bass': -6, 'marimba': -14, 'tri': -25, 'kick': -11, 'tamb': -22, 'sleigh': -21, 'low': -13, 'cresc': -20, 'cym': -20, 'chimes': -26}, {'tune-flute': .5, 'tune-violin': .5, 'tune-horn': .55, 'tune-oboe': .5, 'tune-glock': .7, 'harp': .45, 'viola': .5, 'cello': .45, 'bow': .25, 'horn': .55, 'bass': .08, 'marimba': .4, 'tri': .5, 'kick': .2, 'tamb': .3, 'sleigh': .3, 'low': .3, 'cresc': .5, 'cym': .5, 'chimes': .6}, -16.5, 2.2, 4400)

@tune
def jam():
    """Drum mountain: the whole hill joins in when you have played a while."""
    s = Song('jam', 116, 16, 23, .08); s.chart('D | D | G | A | D | Bm | G | A | D | D | G | A | D | Bm | G A | D'); s.voices(59, 74)
    m = 'D4:2 F#4:2 A4:2 F#4:1 B4:3 A4:2 F#4:4 | -:2 A4:2 F#4:2 A4:1 D5:3 B4:2 A4:4 | B4:2 G4:2 B4:2 D5:1 B4:3 G4:2 B4:4 | C#5:2 A4:2 E4:2 A4:1 C#5:3 E5:2 C#5:4 | D5:2 A4:2 F#4:2 A4:1 D5:3 F#5:2 D5:4 | D5:2 B4:2 F#4:2 B4:1 D5:3 F#5:2 D5:4 | B4:2 G4:2 B4:2 D5:1 G5:3 D5:2 B4:4 | A4:2 C#5:2 E5:2 C#5:1 A4:3 E4:2 A4:4'
    s.mel(0, m, 'marimba', 0, .58, .12, 1.1, .4); s.mel(8, m, 'marimba', 0, .58, .12, 1.1, .4); s.mel(8, m, 'flutes', 12, .42, -.2, .85, .1); bass(s, R(0, 16), 'bass', [0, 'r', 6, '5', 12, 'r'], .62, .04, 28, lp=1500); strum(s, R(8, 16), 'harp', [4, 12], .38, -.3, 0, .3, notes=(1, 2, 3), rel=.2)
    s.groove(0, 16, {'low': ('x...x.x.x...x.xx', .56, .1), 'loghi': ('..x..x....x..x.. ..x..x..x...x.x.', .44, -.3), 'loglo': ('x.....x...x..... x.....x....x....', .48, .3), 'conga': ('......xx......xx', .52, -.15), 'shaker': ('x.oxx.oxx.oxx.ox', .42, .45), 'slap': ('....x.......x...', .48, -.1), 'kick': ('x...x...x...x...', .40, 0)}); s.groove(8, 16, {'tamb': ('....x.......x...', .40, .3)})
    return s, s.mix({'tune-marimba': -5, 'tune-flutes': -12, 'bass': -6, 'harp': -12, 'low': -10, 'loghi': -12.5, 'loglo': -12, 'conga': -11.5, 'shaker': -21, 'slap': -13, 'kick': -11, 'tamb': -20}, {'tune-marimba': .3, 'tune-flutes': .4, 'bass': .06, 'harp': .35, 'low': .25, 'loghi': .3, 'loglo': .3, 'conga': .25, 'shaker': .15, 'slap': .3, 'kick': .1, 'tamb': .25}, -16.5, 1.4, 4600)

if __name__ == '__main__':
    import gc
    for k in sys.argv[1:] or T: s, x = T[k](); s.rubs(); s.save(); print(flush=True); del s, x; gc.collect()
