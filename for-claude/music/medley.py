"""A taste of every tune, one after the other: name, bar to start at, seconds"""
import numpy as np, subprocess; from scipy.io import wavfile
SR = 44100; L = [('dusk', 66, 8, 16), ('ice', 108, 8, 17), ('temple', 96, 8, 19), ('cave', 72, 0, 18), ('surf', 126, 8, 15), ('race', 148, 8, 13), ('mine', 138, 8, 14), ('boss', 138, 32, 14), ('storm', 160, 8, 12), ('glow', 92, 0, 18), ('end', 80, 16, 18)]; out = []; t = 0; gap = np.zeros((int(.5 * SR), 2))
for n, bpm, bar, sec in L:
    x = np.load(f'./{n}.npy').astype(float); i = int(bar * 4 * 60 / bpm * SR) - 800; m = int(sec * SR); y = np.take(x, np.arange(i, i + m), axis=0, mode='wrap').copy(); a, b = int(.03 * SR), int(1.6 * SR); y[:a] *= np.linspace(0, 1, a)[:, None]; y[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2; print(f'{int(t // 60)}:{int(t % 60):02d} {n}'); out += [y, gap]; t += sec + .5
x = np.concatenate(out); wavfile.write('./m.wav', SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', './m.wav', '-b:a', '160k', '-metadata', 'title=Who Stole the Sea? A taste of every tune', './Who Stole the Sea - all tunes preview.mp3'], check=True); print(round(t), 's')
