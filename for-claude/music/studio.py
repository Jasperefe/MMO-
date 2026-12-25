"""The whole band for the other tunes. Recorded notes (VSCO 2 Community Edition, CC0), tuned one by one, played from a short written score and mixed into a loop."""
import numpy as np, pathlib, re, subprocess, sys
from scipy.io import wavfile
from scipy.ndimage import map_coordinates
from scipy.signal import butter, sosfilt
import band
from band import SR, LIB, NAMES, hz, db, note, around, loud
HERE = pathlib.Path('.'); BANK = HERE / 'bank'; BANK.mkdir(exist_ok=True)
N = r'([A-G]#?-?\d)'
# name: folder, file name (first group the note), longest seconds kept, 'short' notes are moved so that they sound on the beat
SETS = {
    'piano': ('Keys/Upright Piano', r'Player_dyn1_rr1_(\d+)\.wav', 6, 0), 'harp': ('Strings/Harp', rf'KSHarp_{N}_m?[pf]f?\.wav', 6, 0),
    'cello': ('Strings/Cello Section/susvib', rf'susvib_{N}_v1_1\.wav', 8, 0), 'viola': ('Strings/Viola Section/susvib', rf'ViolaEns_susvib_{N}_v1_1\.wav', 8, 0), 'violin': ('Strings/Violin Section/susVib', rf'VlnEns_susVib_{N}_v1\.wav', 8, 0),
    'bass': ('Strings/Solo Contrabass/Pizz', rf'BKCtbss_Pizz_{N}_v1_rr[12]\.wav', 3, 1), 'bow': ('Strings/Solo Contrabass/SusVib', rf'BKCtbss_SusVib_{N}_v1_rr1\.wav', 8, 0), 'bspic': ('Strings/Solo Contrabass/Spic', rf'BKCtbss_Spic_{N}_v1_rr[12]\.wav', 1.5, 1),
    'glock': ('Percussion/Glock', rf'glock_medium_{N}\.wav', 5, 1), 'marimba': ('Percussion/Marimba', rf'Marimba_hit_Outrigger_{N}_loud_01\.wav', 3, 1), 'xylo': ('Percussion/Xylo', rf'Xylo_Medium_{N}_ff_01_far\.wav', 2, 1),
    'flute': ('Woodwinds/Flute/susvib', rf'LDFlute_susvib_{N}_v1_1\.wav', 8, 0), 'flutes': ('Woodwinds/Flute/stac', rf'LDFlute_stac_{N}_v2_rr[12]\.wav', 1.5, 1), 'picc': ('Woodwinds/Piccolo/Stac', rf'piccolo_{N}_staccato1\.wav', 1.5, 1),
    'clar': ('Woodwinds/Clarinet/susLong', rf'DCClar_susLong_{N}_v2_rr1_sum\.wav', 8, 0), 'clars': ('Woodwinds/Clarinet/stac', rf'DCClar_stac_{N}_v2_rr[12]_sum\.wav', 1.5, 1), 'oboe': ('Woodwinds/Oboe/Vib', rf'Oboe_Vib_{N}_v1_Main\.wav', 8, 0),
    'bsn': ('Woodwinds/Bassoon/vib', rf'PSBassoon_{N}_v2_1\.wav', 6, 0), 'bsns': ('Woodwinds/Bassoon/stac', rf'PSBassoon_{N}_v2_rr[12]\.wav', 1.5, 1),
    'horn': ('Brass/F Horn/sus', rf'MOHorn_sus_{N}_v1_1\.wav', 8, 0), 'horns': ('Brass/F Horn/stac', rf'MOHorn_stac_{N}_v2_rr[12]\.wav', 1.5, 1), 'tpts': ('Brass/Trumpet/stac', rf'Sum_SHTrumpet_stac_{N}_v2_rr[12]\.wav', 1.5, 1), 'tpt': ('Brass/Trumpet/sus', rf'Sum_SHTrumpet_sus_{N}_v1_rr1\.wav', 6, 0), 'tubas': ('Brass/Tuba/stac', rf'Tuba3_stac_{N}_v1_rr[12]_Sum\.wav', 1.5, 1),
    'vpizz': ('Strings/Violin Section/Pizz', rf'VlnEns_Pizz_{N}_v2_rr[12]\.wav', 1.6, 1), 'apizz': ('Strings/Viola Section/pizz', rf'ViolaEns_pizz_{N}_v2_rr[12]\.wav', 1.6, 1), 'cpizz': ('Strings/Cello Section/pizzT', rf'pizzT_{N}_v2_RR[12]\.wav', 2, 1),
    'vspic': ('Strings/Violin Section/Spic', rf'VlnEns_Spic_{N}_v2_rr[12]\.wav', 1.2, 1), 'aspic': ('Strings/Viola Section/spic', rf'Violas_spic_{N}_v2_rr[12]\.wav', 1.2, 1), 'cspic': ('Strings/Cello Section/spic', rf'spic_{N}_v2_RR[12]\.wav', 1.4, 1),
    'vtrem': ('Strings/Violin Section/Trem', rf'VlnEns_Trem_{N}_v1\.wav', 6, 0), 'atrem': ('Strings/Viola Section/trem', rf'Violas_trem_{N}_v1_rr1\.wav', 6, 0), 'ctrem': ('Strings/Cello Section/trem', rf'trem_{N}_v1_1\.wav', 6, 0),
}
P1 = 'VSCO 1 Percussion/'; PV = P1 + 'varWood/'; PM = P1 + 'varMetal/various/'; ET = P1 + 'drums/other/ethnic/congo/'
DRUMS = {   # soft to loud; each layer a list that takes turns
    'conga': [['Percussion/Conga-HitN_v1_rr1_Sum', 'Percussion/Conga-HitN_v1_rr2_Sum'], ['Percussion/Conga-HitN_v2_rr1_Sum', 'Percussion/Conga-HitN_v2_rr2_Sum'], ['Percussion/Conga-HitN_v3_rr1_Sum', 'Percussion/Conga-HitN_v3_rr2_Sum']], 'tumba': [['Percussion/Tumba-HitN_v1_rr1_Sum', 'Percussion/Tumba-HitN_v1_rr2_Sum'], ['Percussion/Tumba-HitN_v2_rr1_Sum', 'Percussion/Tumba-HitN_v2_rr2_Sum'], ['Percussion/Tumba-HitN_v3_rr1_Sum', 'Percussion/Tumba-HitN_v3_rr2_Sum']],
    'quinto': [['Percussion/Quinto-HitN_v1_rr1_Sum', 'Percussion/Quinto-HitN_v1_rr2_Sum'], ['Percussion/Quinto-HitN_v2_rr1_Sum', 'Percussion/Quinto-HitN_v2_rr2_Sum'], ['Percussion/Quinto-HitN_v3_rr1_Sum', 'Percussion/Quinto-HitN_v3_rr2_Sum']], 'tap': [['Percussion/Conga-Tap1_v1_rr1_Sum', 'Percussion/Conga-Tap1_v1_rr2_Sum', 'Percussion/Quinto-Tap1_v1_rr1_Sum']],
    'claves': [['Percussion/Claves1_Hit_v1_rr1_Sum', 'Percussion/Claves1_Hit_v1_rr2_Sum'], ['Percussion/Claves1_Hit_v2_rr1_Sum', 'Percussion/Claves1_Hit_v2_rr2_Sum']], 'cowbell': [['Percussion/Cowbell1_Hit_v1_rr1_Sum', 'Percussion/Cowbell1_Hit_v1_rr2_Sum'], ['Percussion/Cowbell1_Hit_v2_rr1_Sum', 'Percussion/Cowbell1_Hit_v2_rr2_Sum']], 'wood': [[PV + 'wood_click2_mp', PV + 'wood_click_mp', PV + 'wood_click3'], [PV + 'wood_click_f', PV + 'wood_click_f2']],
    'loghi': [['Percussion/LogDrumHi_MedM_v1_rr1_Sum', 'Percussion/LogDrumHi_MedM_v1_rr2_Sum'], ['Percussion/LogDrumHi_MedM_v2_rr1_Sum', 'Percussion/LogDrumHi_MedM_v2_rr2_Sum']], 'loglo': [['Percussion/LogDrumLo_MedM_v1_rr1_Sum', 'Percussion/LogDrumLo_MedM_v1_rr2_Sum'], ['Percussion/LogDrumLo_MedM_v2_rr1_Sum', 'Percussion/LogDrumLo_MedM_v2_rr2_Sum']],
    'shaker': [[PM + f'cabasa_{i}' for i in (1, 2, 3, 4, 5, 6)]], 'maraca': [[PV + f'maraca{i}' for i in (1, 2, 3, 4, 5)]], 'tamb': [[PV + 'tambourine_down_2', PV + 'tambourine_down_3', PV + 'tambourine_down_4'], [PV + 'tambourine_down_6', PV + 'tambourine_down_7']], 'tambup': [[PV + 'tambourine_up_2', PV + 'tambourine_up_3', PV + 'tambourine_up_4']],
    'sleigh': [[PM + 'sleighbell2_hit_1', PM + 'sleighbell2_hit_2', PM + 'sleighbell1_hit_1', PM + 'sleighbell1_hit_2', PM + 'sleighbell1_hit_3']], 'sleighS': [[PM + 'sleighbell2_shake1']], 'tri': [['Percussion/Triangle3-HitM_v1_rr1_Sum', 'Percussion/Triangle3-HitM_v1_rr2_Sum']], 'fcymb': [[PM + 'Fing_Cymb']], 'chimes': [[PM + 'windchimes_asc1']], 'chimesd': [[PM + 'windchimes_desc1']], 'tree': [['Percussion/BellTree_Stroke1_v1_Sum']], 'tree2': [['Percussion/BellTree_Stroke3_v1_Sum']],
    'kick': [['Percussion/BDrumNewhit_v2_rr1_Sum', 'Percussion/BDrumNewhit_v2_rr2_Sum'], ['Percussion/BDrumNewhit_v4_rr1_Sum', 'Percussion/BDrumNewhit_v4_rr2_Sum'], ['Percussion/BDrumNewhit_v6_rr1_Sum', 'Percussion/BDrumNewhit_v6_rr2_Sum']], 'snare': [['Percussion/Snare2-HitSN_v1_rr1_Sum', 'Percussion/Snare2-HitSN_v1_rr2_Sum'], ['Percussion/Snare2-HitSN_v3_rr1_Sum', 'Percussion/Snare2-HitSN_v3_rr2_Sum'], ['Percussion/Snare2-HitSN_v5_rr1_Sum', 'Percussion/Snare2-HitSN_v5_rr2_Sum']], 'snroll': [['Percussion/Snare2-rollSN_v3_rr1_Sum']], 'rim': [[P1 + f'drums/snare/drum1/snare1_click{i}' for i in ('', 2, 3, 4)]],
    'anvil': [['Percussion/Anvil_Hit1_v1_Sum'], ['Percussion/Anvil_Hit1_v2_Sum']], 'cresc': [['Percussion/susCymb1-cresc-Median_v1']], 'crescS': [['Percussion/susCymb1-cresc-Short_v1']], 'cym': [['Percussion/susCymb1-hit_pp_rr1'], ['Percussion/susCymb1-hit_mp_rr1', 'Percussion/susCymb1-hit_mp_rr2'], ['Percussion/susCymb1-hit_f_rr1']], 'guiro': [[PV + f'guiro_short{i}' for i in (2, 3, 4)]], 'agogo': [[PM + 'agogoBell2_mp_1', PM + 'agogoBell2_mp_2']], 'agogoh': [[PM + 'agogoBell3_f_1', PM + 'agogoBell3_f_2']], 'slap': [[ET + 'open/ethnicHighOpen_hit_f_1', ET + 'open/ethnicHighOpen_hit_f_2']], 'low': [[ET + f'open/ethnicLowOpen_hit_pp_{i}' for i in (1, 2, 3)], [ET + f'open/ethnicLowOpen_hit_mp_{i}' for i in (1, 2)], [ET + f'open/ethnicLowOpen_hit_f_{i}' for i in (1, 2, 3, 4)]],
}
def load(p):
    r, d = wavfile.read(p); x = d.astype(np.float32) / (2 ** 31 if d.dtype == np.int32 else 2 ** 15); x = x if x.ndim == 2 else np.stack([x, x], 1)
    if r != SR: n = int(len(x) * SR / r); x = np.stack([np.interp(np.arange(n) * r / SR, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1).astype(np.float32)
    return x[:, :2]
def onset(x):
    """seconds from the start of a recording until the note is really there"""
    m = np.abs(x).max(1)[:int(.3 * SR)]; k = int(.004 * SR); e = np.convolve(m, np.ones(k) / k, 'same'); return max(0., np.argmax(e > e.max() * .55) / SR - .006)
def trim(x): e = np.abs(x).max(1); a = max(0, int(np.argmax(e > e.max() * .02)) - 200); return x[a:]
LOWCUT = {'snare': 130, 'snroll': 130, 'rim': 220, 'fcymb': 900, 'tri': 1200, 'shaker': 500, 'maraca': 500, 'tamb': 400, 'tambup': 400, 'sleigh': 500, 'sleighS': 500, 'cym': 160, 'cresc': 160, 'crescS': 160, 'claves': 500, 'wood': 250, 'cowbell': 250, 'agogo': 350, 'agogoh': 250, 'chimes': 900, 'chimesd': 900, 'tree': 900, 'tree2': 900, 'anvil': 500, 'guiro': 400}
def tidy(x, floor=-46):
    """a short sound ends where it has died away, not in the noise after it"""
    e = np.sqrt(np.convolve((x ** 2).max(1), np.ones(441) / 441, 'same')); L = np.where(e > e.max() * db(floor))[0]; n = min(len(x), int(L[-1]) + int(.06 * SR)); y = x[:n].copy(); k = min(n, int(.08 * SR)); y[n - k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None] ** 2; return y
MEM = {}
def inst(k):
    if k in MEM: return MEM[k]
    f = BANK / f'{k}.npz'
    if not f.exists():
        d, rx, sec, short = SETS[k]; L = []
        for p in sorted((LIB / d).glob('*.wav')):
            m = re.fullmatch(rx, p.name)
            if not m: continue
            x = trim(load(p))[:int(sec * SR)]; x = tidy(x, -50) if short else x; near = (21 + 2 * int(m[1]) if int(m[1]) < 44 else 108) if m[1].isdigit() else note(m[1]); L.append([near, band.pitch(x, near), x])
        assert L, k; off = [round((q - n) / 12) * 12 for n, q, _ in L]; o = max(set(off), key=off.count); out = []
        for n, q, x in L: q2 = q if abs(q - n - o) < .75 else band.pitch(x, n + o); q2 = q2 if abs(q2 - n - o) < .75 else n + o; q2 = q2 if k in ('glock', 'marimba', 'xylo') else band.fine(x, q2); out.append((q2, x / np.abs(x).max()))
        out.sort(key=lambda t: t[0]); np.savez(f, q=np.array([t[0] for t in out]), lead=np.array([onset(t[1]) if short else 0. for t in out]), **{f'x{i}': (t[1] * 32000).astype(np.int16) for i, t in enumerate(out)}); print(f'{k}: {len(out)} notes, {out[0][0]:.1f} to {out[-1][0]:.1f}, octave {o}, cents off', [round(100 * (t[0] - round(t[0]))) for t in out][:24])
    Z = np.load(f); MEM[k] = [(float(q), float(l), Z[f'x{i}'].astype(np.float32) / 32000) for i, (q, l) in enumerate(zip(Z['q'], Z['lead']))]; return MEM[k]
def drum(k):
    if ('d', k) not in MEM:
        out = []
        for lay in DRUMS[k]:
            L = []
            for s in lay:
                x = load(LIB / (s + '.wav')); x = sosfilt(butter(2, LOWCUT[k], 'high', fs=SR, output='sos'), x, axis=0).astype(np.float32) if k in LOWCUT else x; x = tidy(trim(x)[:int(6 * SR)]); L.append((0. if k in ('cresc', 'crescS', 'chimes', 'chimesd', 'tree', 'tree2', 'snroll', 'sleighS') else onset(x), x / np.abs(x).max()))
            out.append(L)
        MEM['d', k] = out
    return MEM['d', k]
PC = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
KIND = {'': (0, 4, 7), 'add9': (0, 4, 7, 2), '6': (0, 4, 7, 9), '69': (0, 4, 9, 2), 'maj7': (0, 4, 7, 11), 'maj9': (4, 7, 11, 2), 'm': (0, 3, 7), 'madd9': (0, 3, 7, 2), 'm7': (0, 3, 7, 10), 'm9': (3, 7, 10, 2), 'm6': (0, 3, 7, 9), '7': (0, 4, 7, 10), '9': (4, 7, 10, 2), 'sus': (0, 5, 7), 'sus2': (0, 2, 7), '7sus': (0, 5, 7, 10), '9sus': (0, 5, 10, 2), '7b9': (4, 7, 10, 1), 'dim7': (0, 3, 6, 9), 'm7b5': (0, 3, 6, 10), '5': (0, 7), '#4': (0, 4, 6, 7), 'maj7#4': (4, 6, 11, 7)}
def chord(s): m = re.fullmatch(r'([A-G][#b]?)([^/]*)(?:/([A-G][#b]?))?', s); r = PC[m[1]]; return (PC[m[3]] if m[3] else r), [(r + k) % 12 for k in KIND[m[2]]]
SKIN = {'D': {'low': -2.85, 'conga': -1.9, 'quinto': .37, 'slap': 1.9, 'loghi': -1., 'loglo': .3, 'cowbell': -1.06, 'kick': -2.2}, 'G': {'kick': -2.2, 'low': -2.85, 'conga': -1.9}, 'Em': {'low': -.85, 'slap': -.1, 'kick': -.25, 'conga': .1}, 'Bm': {'low': -.85, 'slap': -1.1, 'kick': -.25, 'conga': -1.9}}
class Song:
    def __init__(s, name, bpm, bars, seed=1, swing=0., beats=4, key='D'):
        s.skin = SKIN[key]; s.skins = {}
        s.name, s.S, s.bars, s.spb, s.swing = name, 60 / bpm / 4, bars, beats * 4, swing; s.sec = bars * s.spb * s.S; s.n = int(round(s.sec * SR)); s.tail = 9 * SR; s.stems = {}; s.log = []; s.r = np.random.default_rng(seed); s.turn = {}; s.note_mem = {}
    def at(s, bar, i): f = i % 4; k = int(f); q = (0, .5, 1, .5)[k] if False else (1. if k == 2 else .5 if k in (1, 3) else 0.); return (bar * s.spb + i + q * s.swing) * s.S
    def hum(s, k=.007): return float(s.r.normal(0, k))
    def sound(s, k, m, vel, sec=9., lp=None):
        """a recording moved to the wanted pitch, kept for the next time"""
        L = inst(k); d = min(abs(q - m) for q, _, _ in L); same = [i for i, e in enumerate(L) if abs(abs(e[0] - m) - d) < .45]; j = s.turn.get((k, m), int(s.r.integers(4))); s.turn[k, m] = j + 1; i = same[j % len(same)]; lay = min(3, int(vel * 4)); sec = float(np.ceil(sec * 2) / 2); key = (k, i, m, lay, sec, lp)
        if key not in s.note_mem:
            q, lead, x = L[i]; ratio = 2 ** ((m - q) / 12); n = min(int((len(x) - 4) / ratio), int(sec * SR)); x = x[:int(n * ratio) + 8]; pos = np.arange(n) * ratio
            y = np.stack([map_coordinates(x[:, c], [pos], order=1 if abs(ratio - 1) < .002 else 3, mode='nearest', prefilter=abs(ratio - 1) >= .002) for c in (0, 1)], 1); y = sosfilt(butter(1, min(2600 + 12000 * (lay + .5) / 4, 18000), fs=SR, output='sos'), y, axis=0); y = sosfilt(butter(1, lp, fs=SR, output='sos'), y, axis=0) if lp else y; y = y * .75 + y.mean(1, keepdims=True) * .25; s.note_mem[key] = (y.astype(np.float32), lead / ratio)
        return s.note_mem[key]
    def put(s, stem, y, t, g): S = s.stems.setdefault(stem, np.zeros((s.n + s.tail, 2), np.float32)); i = int(round(t * SR)) % s.n; e = min(i + len(y), len(S)); S[i:e] += y[:e - i] * g[:e - i, None] if np.ndim(g) else y[:e - i] * g
    def play(s, k, m, t, dur, vel=.6, pan=0., rel=.3, att=0., stem=None, lp=None):
        m = note(m) if isinstance(m, str) else m; vel = float(np.clip(vel, .04, 1)); y, lead = s.sound(k, m, vel, dur + rel, lp); n = min(len(y), int((dur + rel) * SR));
        if n < 200: return
        y = y[:n]; g = np.full(n, vel ** 1.5, np.float32); R = min(int(rel * SR), n); g[n - R:] *= np.cos(np.linspace(0, np.pi / 2, R)) ** 2; A = min(int(att * SR), n)
        if A: g[:A] *= np.sin(np.linspace(0, np.pi / 2, A)) ** 2
        th = (pan + 1) * np.pi / 4; s.put(stem or k, y * np.array([np.cos(th), np.sin(th)], np.float32) * 1.41, t - lead, g); s.log.append((t % s.sec, min(dur, len(y) / SR), m, stem or k, vel))
    def free(s, m, t, d, least=.10):
        """does this note leave the tune alone? no half step (or octave and a half step) beside a note of the tune that sounds at the same time"""
        if not hasattr(s, 'tn') or s.tn[0] != len(s.log): L = [(a, min(b, .9 if 'harp' in k or 'glock' in k else .35 if any(q in k for q in ('marimba', 'xylo', 'pizz')) else b), c) for a, b, c, k, v in s.log if k.startswith('tune')]; s.tn = (len(s.log), np.array(L or [(0, 0, 0)]))
        A = s.tn[1]; t = t % s.sec; o = np.minimum(A[:, 0] + A[:, 1], t + d) - np.maximum(A[:, 0], t); g = np.abs(A[:, 2] - m); return not np.any((o > least) & ((g == 1) | (g == 13)))
    def kind(s, m, ch, t, d):
        """the wanted note, or another one of the chord that does not rub against the tune, or none"""
        W = [m] + sorted((c + 12 * o for c in ch for o in (-1, 0, 1) if c + 12 * o != m and abs(c + 12 * o - m) <= 7), key=lambda q: abs(q - m)); return next((q for q in W if s.free(q, t, d)), None)
    def hit(s, k, t, vel=.6, pan=0., stem=None, dur=None):
        L = drum(k); lay = L[min(len(L) - 1, int(vel * len(L)))]; j = s.turn.get(('d', k), 0); s.turn['d', k] = j + 1; lead, x = lay[j % len(lay)]; g = vel ** 1.3
        if s.skin.get(k):
            q = (k, id(x)); r = 2 ** (s.skin[k] / 12)
            if q not in s.skins: p = np.arange(int((len(x) - 2) / r)) * r; s.skins[q] = np.stack([map_coordinates(x[:, c], [p], order=3, mode='nearest') for c in (0, 1)], 1).astype(np.float32)
            x = s.skins[q]; lead = lead / r
        if dur: n = min(len(x), int(dur * SR)); g = np.full(n, g, np.float32); q = n // 3; g[n - q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2; x = x[:n]
        th = (pan + 1) * np.pi / 4; s.put(stem or k, x * np.array([np.cos(th), np.sin(th)], np.float32) * 1.41, t - lead, g)
    # ---- writing music ----
    def mel(s, bar0, text, k, up=0, v=.6, pan=0., leg=1.02, rel=.25, att=0., late=0., stem=None, hum=.006, longer=0, swell=.06, lp=None):
        lp = lp or {'glock': 2000, 'oboe': 2800, 'flute': 3600, 'xylo': 5200, 'tpt': 3600}.get(k)
        """bars split by |, each a row of note:sixteenths; - is a rest, a trailing * plays it louder, ' softer. longer: only notes at least so long"""
        L = []
        for b, bar in enumerate(text.replace('\n', ' ').split('|')):
            i = 0
            for tok in bar.split():
                p, l = tok.split(':'); acc = .10 if p.endswith('*') else -.10 if p.endswith("'") else 0; p = p.rstrip("*'"); l = float(l)
                if p != '-' and l >= longer: L.append((b, i, note(p) + up, l, acc))
                i += l
            assert abs(i - s.spb) < .01, (s.name, 'bar', bar0 + b, 'has', i, 'steps:', bar)
        for j, (b, i, m, l, acc) in enumerate(L):
            near = leg > 1.2 and j + 1 < len(L) and abs(L[j + 1][2] - m) <= 2; s.play(k, m, s.at(bar0 + b, i) + late + s.hum(hum), l * s.S * (1. if near else leg), v + acc + swell * np.sin(np.pi * ((b % 4) + i / s.spb) / 4) + (.03 if i == 0 else 0) + s.hum(.02), pan, min(rel, .22) if near else rel, att, stem or 'tune-' + k, lp)
    def chart(s, text): s.C = [[(j * s.spb / len(b.split()), s.spb / len(b.split()), *chord(c)) for j, c in enumerate(b.split())] for b in text.replace('\n', ' ').split('|')]; return s.C
    def voices(s, lo=55, hi=74, n=4):
        """four notes for every chord that move as little as possible from one chord to the next"""
        import itertools
        prev = None; out = []
        flat = [c for b in s.C for c in b]
        for (_, _, ba, pcs) in flat:
            cand = [m for m in range(lo, hi + 1) if m % 12 in pcs]; full = set(pcs) - ({ba} if len(pcs) > 3 else set())
            for need in [full] + [full - {p} for p in reversed(pcs)]:       # when a chord is too thick for the range, one colour note stays out
                best = None
                for V in itertools.combinations(cand, n):
                    g = np.diff(V)
                    if not need <= {v % 12 for v in V} or g.min() < 2 or g.max() > 9 or (g == 2).sum() > 1: continue
                    c = (sum(abs(a - b) for a, b in zip(V, prev)) if prev else abs(np.mean(V) - (lo + hi) / 2) * 3) + .35 * abs(np.mean(V) - (lo + hi) / 2) + (1.5 if g[0] == 2 else 0)
                    if best is None or c < best[0]: best = (c, V)
                if best: break
            assert best, (pcs, lo, hi); prev = best[1]; out.append(list(prev))
        it = iter(out); s.V = [[(i, l, ba, next(it)) for i, l, ba, _ in b] for b in s.C]; return s.V
    def low(s, pc, lo=28): m = lo + (pc - lo) % 12; return m
    def groove(s, bar0, bar1, parts, skip=()):
        """parts: drum: (pattern, loudness, side). X loud, x normal, o soft, . nothing; a pattern may last several bars"""
        for k, (pat, v, pan) in parts.items():
            pat = pat.replace(' ', ''); L = len(pat) // s.spb; assert len(pat) % s.spb == 0, (k, len(pat)); d, _, st = k.partition('@')
            for bar in range(bar0, bar1):
                if bar in skip: continue
                for i, c in enumerate(pat[((bar - bar0) % L) * s.spb:((bar - bar0) % L + 1) * s.spb]):
                    if c != '.': s.hit(d, s.at(bar, i) + s.hum(.004), float(np.clip(v * {'X': 1.3, 'x': 1., 'o': .62, ',': .42}[c] * (1 + s.hum(.07)), .05, 1)), pan, st or d)
    # ---- mixing ----
    def loop(s, x): y = x[:s.n].copy(); y[:s.tail] += x[s.n:s.n + s.tail]; return y
    def room(s, x, secs=1.7, bright=4200, seed=5):
        r = np.random.default_rng(seed); k = min(int(secs * 1.6 * SR), len(x)); t = np.arange(k) / SR; ir = r.normal(size=(k, 2)) * np.exp(-6.9 * t / secs)[:, None]; ir[:int(.012 * SR)] = 0; ir = sosfilt(butter(1, bright, fs=SR, output='sos'), ir, axis=0); ir = sosfilt(butter(1, 180, 'high', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0)); n = len(x); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)
    def level(s, y):
        """how loud a part is while it plays"""
        a = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(4410) / 4410, 'same')[::4410]); return np.percentile(a[a > a.max() * .05], 80)
    def mix(s, lev, wet, lufs=-17., secs=1.7, bright=4200, air=.35, back=.55):
        miss = set(s.stems) - set(lev); assert not miss, ('no level for', miss); dry = np.zeros((s.n, 2)); w = np.zeros((s.n, 2)); mid = lambda q: sosfilt(butter(2, [300, 3000], 'band', fs=SR, output='sos'), q, axis=0); mel, rest = np.zeros((s.n, 2)), np.zeros((s.n, 2)); s.note_mem = {}
        for k in list(s.stems):
            y = s.loop(s.stems.pop(k)); y = y / s.level(y) * db(lev[k]) * .1; dry += y; w += y * wet.get(k, .3); (mel if k.startswith('tune') else rest).__iadd__(mid(y))
        x = dry + s.room(w, secs, bright) * back; x = around(x, lambda q: sosfilt(butter(1, 34, 'high', fs=SR, output='sos'), q, axis=0)); x += around(x, lambda q: sosfilt(butter(1, 2600, 'high', fs=SR, output='sos'), q, axis=0)) * air
        x *= db(lufs - loud(x)); x = np.tanh(x * 1.05) / 1.05; s.x = x; k = 8 * s.spb * s.S; m = int(round(s.bars / 8)); R = lambda q, i: 10 * np.log10((q[int(i * k * SR):int((i + 1) * k * SR)] ** 2).mean() + 1e-12)
        print(f'{s.name}: {s.sec:.1f} s, {len(s.log)} notes, loudness {loud(x):.1f}, peak {np.abs(x).max():.2f}'); print('  melody over the rest per 8 bars:', [round(float(R(mel, i) - R(rest, i)), 1) for i in range(m)], '| loudness per 8 bars:', [round(float(loud(x[int(i * k * SR):int((i + 1) * k * SR)])), 1) for i in range(m)]); return x
    def rubs(s, least=.22, show=12):
        """notes that really sound together a half step apart (or an octave and a half step), the worst first"""
        HOLD = {'harp': .9, 'glock': .9, 'marimba': .3, 'xylo': .2, 'vpizz': .25, 'apizz': .25, 'cpizz': .35, 'bass': .6, 'piano': 1.2}; L = sorted((t, min(d, next((h for q, h in HOLD.items() if q in k), d)), m, k, v) for t, d, m, k, v in s.log); seen = {}
        for a in range(len(L)):
            t, d, m, k, v = L[a]
            for b in range(a + 1, len(L)):
                t2, d2, m2, k2, v2 = L[b]
                if t2 > t + d: break
                o = min(t + d, t2 + d2) - t2
                if o > least and abs(m - m2) in (1, 13): seen.setdefault((k, name(m), k2, name(m2)), []).append((t2 / s.S / s.spb, o * min(v, v2)))
        W = sorted(seen.items(), key=lambda q: -sum(o for _, o in q[1])); print(f'  rubs: {sum(len(v) for v in seen.values())}', '; '.join(f"{a} {b} / {c} {d} bar {sorted({int(t) + 1 for t, _ in V})[:5]} {sum(o for _, o in V):.1f}" for (a, b, c, d), V in W[:show]))
    def save(s): np.save(HERE / f'{s.name}.npy', s.x.astype(np.float32))
name = lambda m: list(NAMES)[m % 12] + str(m // 12 - 1)
if __name__ == '__main__':
    for k in sys.argv[1:] or SETS: inst(k); MEM.clear()
    for k in DRUMS:
        L = drum(k); print(k, [[f'{len(x) / SR:.1f}s+{1000 * l:.0f}ms' for l, x in lay] for lay in L]); MEM.clear()
