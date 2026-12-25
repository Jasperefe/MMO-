"""All small sounds in one file: steps, water, crab, voices, chest. Built from CC0 recordings. python3 fx.py"""
import sys, json, warnings; sys.path.insert(0, "."); warnings.filterwarnings('ignore')
from loops import *
from studio import inst, drum, note, Song, map_coordinates, LIB, load as wav
C = {}; I = PK / 'impact-sounds'; RP = PK / 'rpg-audio'; PKO = PK / 'opengameart'
def kit(d, pat): return [ff(p) for p in sorted(d.glob(pat))]
def cut(x, a, b, fin=.004, fout=.05): y = x[int(a * SR):int(b * SR)].copy(); i, o = max(1, int(fin * SR)), max(1, min(len(y) // 2, int(fout * SR))); y[:i] *= np.linspace(0, 1, i)[:, None]; y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o))[:, None] ** 2; return y
def env(x, a, d, n=None): m = n or int((a + d) * SR); t = np.arange(m) / SR; e = np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d * 4.6); y = np.zeros((m, 2)); k = min(m, len(x)); y[:k] = x[:k]; return y * e[:, None]
def lay(*L):
    """layers: sound, loudness, start in seconds"""
    n = max(int(t * SR) + len(x) for x, g, t in L); y = np.zeros((n, 2))
    for x, g, t in L: i = int(t * SR); y[i:i + len(x)] += x / (np.abs(x).max() + 1e-9) * g
    return y
def ear(x):
    """how loud a short sound is for the ear: the loudest 50 ms, low notes count less"""
    y = flt(flt(x, 500, None, 1), None, 9000, 1).mean(1); y = np.pad(y, 2205); return np.sqrt(np.convolve(y ** 2, np.ones(2205) / 2205, 'same').max())
def put(name, *L, db_=-20., lo=70):
    for x in L:
        x = flt(x, lo, 14000, 1); e = np.abs(x).max(1); w = np.where(e > e.max() * .012)[0]; x = x[max(0, w[0] - 60):w[-1] + int(.02 * SR)].copy(); o = min(len(x) // 3, int(.03 * SR)); x[-o:] *= np.cos(np.linspace(0, np.pi / 2, o))[:, None] ** 2; x[:40] *= np.linspace(0, 1, 40)[:, None]; g = min(db(db_) / ear(x), .89 / np.abs(x).max()); C.setdefault(name, []).append(x * g)
r = np.random.default_rng(3); leaf = oga(12, 'rustle[01]*.flac'); mud = oga(11, 'mud-steps-0*.wav'); soil = oga(11, 'soil-steps-01.wav')[0]; car = kit(I, 'footstep_carpet*'); boot = kit(RP, 'footstep0*')
def grit(k, d, lo, hi, q=1.):
    """a pinch of dry crackle, cut from rustling leaves"""
    x = leaf[k % len(leaf)]; e = np.convolve(np.abs(x).max(1), np.ones(4410) / 4410, 'same'); i = int(np.argmax(e[:max(1, len(e) - int(d * SR * 2))])) ; return flt(rate(x[max(0, i - 2205):i + int(d * SR * 2)], q), lo, hi, 1)
# ---- steps, four of each so that no two in a row are the same ----
for i in range(4):
    s = [(.15, .30), (.79, .95)][i % 2]; put('sand', lay((env(grit(i, .2, 500, 4200, .62 + .05 * i), .022, .13), 1., 0), (env(flt(cut(soil, *s), 200, 3000, 1), .01, .12), .7, 0), (flt(car[i], 60, 500, 1), .5, .004)), db_=-23)
    put('grass', lay((env(grit(i + 5, .2, 1500, 9000, .95 + .06 * i), .012, .11), 1., 0), (env(grit(i + 9, .15, 900, 5000, .8), .03, .09), .45, .03), (flt(car[i], 60, 450, 1), .5, 0)), db_=-24)
    put('stone', lay((flt(boot[i], 350, 6000, 1), 1., 0), (flt(kit(I, 'footstep_concrete*')[i], 120, 3500, 1), .6, .002), (env(grit(i + 2, .06, 2500, 9000, 1.3), .003, .05), .16, .012)), db_=-23)
    put('wood', lay((flt(rate(kit(I, 'impactWood_light*')[i], .72 + .04 * i), 120, 3200, 1), .62, 0), (flt(kit(I, 'footstep_wood*')[i], 70, 2500, 1), .9, 0), (flt(boot[i + 4], 500, 4000, 1), .32, .004)), db_=-23)
    sn = kit(I, 'footstep_snow*')[i]; put('snow', lay((flt(sn, 700, 7000, 1), 1., 0), (env(grit(i + 7, .2, 1200, 6500, .75 + .05 * i), .02, .15), .55, .01), (flt(sn, 60, 400, 1), .5, 0)), db_=-23)
    m = [(0, .02, .29), (0, .94, 1.18), (0, 1.51, 1.73), (4, .79, .95)][i]; put('wet', lay((flt(cut(mud[m[0]], m[1], m[2]), 250, 5500, 1), 1., 0), (flt(car[i], 60, 500, 1), .5, 0)), db_=-23)
SP = oga(10, 'splash_*.ogg'); sp = lambda k: SP[k - 1]
put('water', *[flt(sp(k), 250, 8000, 1) for k in (9, 10, 15, 6)], db_=-22)
# ---- water ----
put('dive', lay((sp(1), 1., 0), (flt(rate(sp(5), .7), 60, 1500, 1), .7, 0)), lay((sp(11), 1., 0), (flt(rate(sp(7), .7), 60, 1500, 1), .7, .01)), db_=-17); put('splash', sp(2), sp(3), sp(8), sp(13), db_=-19); D = oga(11, 'water-drop-0*.wav'); B = oga(10, 'bubble_0*.ogg'); put('plop', lay((D[0], 1., 0), (B[1], .5, .03)), lay((D[2], 1., 0), (B[0], .4, .05)), db_=-21); sw = oga(11, 'swim.wav')[0]; put('swim', cut(sw, 0, .62, .02, .15), cut(sw, .62, 1.24, .02, .15), cut(sw, 1.24, 1.86, .02, .15), db_=-24)
# ---- gulls, far away ----
G = oga(10, 'Seagull Ambient*.wav'); put('gull', *[flt(flt(g, 1100, 6500, 2), None, 5200, 1) for g in (G[1], G[2], G[3], G[4], G[6])], db_=-22, lo=900)
# ---- Skitter and the other crabs: claws of wood, a scraper, bubbles ----
W = [x for l in drum('wood') for _, x in l]; X = lambda m, d=.35: tone_('xylo', m, d)
def tone_(k, m, d, rel=.06):
    L = inst(k); q, lead, x = min(L, key=lambda e: abs(e[0] - m)); ratio = 2 ** ((m - q) / 12); n = min(int((len(x) - 4) / ratio), int((d + rel) * SR)); y = np.stack([map_coordinates(x[:, c].astype(float), [np.arange(n) * ratio], order=3, mode='nearest') for c in (0, 1)], 1); a = int(max(0, lead / ratio - .004) * SR); y = y[a:]; o = int(rel * SR); y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o))[:, None] ** 2; return y
put('claw', *[cut(flt(rate(w, q), 300, 9000, 1), 0, .11, .001, .05) for w, q in zip(W, (1.15, .95, 1.3, 1.05, 1.22))], db_=-23); GU = [x for l in drum('guiro') for _, x in l]; put('scrape', *[rate(g, q) for g, q in zip(GU, (1.15, 1., 1.3))], db_=-22)
P = B[2]; put('happy', lay((X(86, .10), 1., 0), (X(90, .10), .9, .085), (X(93, .3), 1., .17), (rate(B[1], 1.3), .5, .02), (rate(B[1], 1.6), .5, .15), (rate(GU[0], 1.5), .28, .26)), lay((X(93, .1), 1., 0), (X(88, .1), .9, .09), (X(93, .1), .9, .18), (X(98, .3), 1., .27), (rate(B[2], 1.5), .45, .05), (rate(B[1], 1.7), .45, .26)), lay((X(90, .1), .9, 0), (X(93, .28), 1., .1), (rate(B[0], 1.4), .55, .0), (rate(B[1], 1.5), .5, .12)), db_=-20)
# ---- the whistle that calls him ----
put('whistle', lay((tone_('picc', 86, .10), .9, 0), (tone_('picc', 93, .26), 1., .11), (tone_('picc', 86, .10), .85, .42), (tone_('picc', 93, .34), 1., .53)), db_=-20)
# ---- everybody talks with an instrument: low D, F#, A, high D ----
for k, i, L, d in (('bassoon', 'bsns', (50, 54, 57, 62), .15), ('horn', 'horns', (54, 57, 62, 66), .16), ('cello', 'cpizz', (50, 54, 57, 62), .22), ('clarinet', 'clars', (62, 66, 69, 74), .14), ('flute', 'flutes', (74, 78, 81, 86), .13), ('marimba', 'marimba', (62, 66, 69, 74), .22), ('harp', 'harp', (62, 66, 69, 74), .26)): put('say-' + k, *[flt(tone_(i, m, d, .05), 80, 4200, 1) for m in L], db_=-22)
# ---- a treasure chest: lock, lid, harp and bells ----
K = oga(11, 'keyhole-lockbox-unlock*.wav'); CR = kit(RP, 'creak*'); LID = kit(I, 'impactWood_medium*')
def chest(run, bells, gap, end): return lay((cut(K[0], 0, min(.35, len(K[0]) / SR)), .40, 0), (cut(CR[0], 0, min(.5, len(CR[0]) / SR), .02, .12), .34, .10), (flt(LID[1], 80, 1800, 1), .42, .40), *[(tone_('harp', note(m), end, .5), .52 + .04 * j, .30 + j * gap) for j, m in enumerate(run)], *[(flt(tone_('glock', note(m), end + .3, .5), None, 5200, 1), .30, t) for m, t in bells])
put('chest', chest(['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5'], [('D6', .62), ('A6', .72)], .058, 1.0), db_=-17); put('chestbig', chest(['D4', 'F#4', 'A4', 'B4', 'D5', 'E5', 'F#5', 'A5', 'D6'], [('F#6', .80), ('A6', .88), ('D7', .96), ('A6', 1.25)], .06, 1.5), db_=-16)
# ---- hands: digging, the cape, cloth ----
SH = kit(PKO, 'dig*.mp3') or [ff(p) for p in (OGA / 'opengameart-sound-effect-9').rglob('shovel*.ogg')]; put('dig', *[lay((cut(flt(q, 150, 7000, 1), 0, min(.55, len(q) / SR)), 1., 0), (env(grit(3 + j, .25, 600, 5000, .7), .04, .22), .5, .05)) for j, q in enumerate([SH[0], rate(SH[0], 1.15)])], db_=-20); CL = kit(RP, 'cloth[1-4]*'); put('cloth', *[flt(q, 200, 7000, 1) for q in CL[:4]], db_=-21)
if __name__ == '__main__':
    # a click at the start tells the game how much silence the browser put in front
    t = .30; parts = [np.zeros((int(.10 * SR), 2))]; k = np.zeros((int(.20 * SR), 2)); k[:22] = .8; k[22:44] = -.8; parts.append(k); M = {}
    for n, L in C.items():
        M[n] = []
        for x in L: M[n].append([round(t, 4), round(len(x) / SR, 4)]); g = np.zeros((int(np.ceil((len(x) / SR + .06) * 100) / 100 * SR) - len(x), 2)); parts += [x, g]; t += (len(x) + len(g)) / SR
    x = np.concatenate(parts).mean(1); np.save(HERE / 'fx.npy', x.astype(np.float32)); json.dump(M, open(HERE / 'fx.json', 'w')); print(sum(len(v) for v in M.values()), 'sounds', round(len(x) / SR, 1), 's')
    f = lambda y: (np.abs(np.fft.rfft(y.mean(1))) ** 2, np.fft.rfftfreq(len(y), 1 / SR))
    for n, L in C.items():
        out = []
        for y in L: S, F = f(y); c = np.cumsum(S) / S.sum(); out.append(f'{len(y) / SR:.2f}s {20 * np.log10(ear(y)):.0f}dB pk{np.abs(y).max():.2f} half {F[np.argmax(c > .5)]:.0f}Hz')
        print(f'{n:13s}', ' | '.join(out))
