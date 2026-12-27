# Contrôle de la musique : notes entendues par temps (chroma) et énergie ; python -I verif.py x.wav
import sys, numpy as np, soundfile as sf
x, sr = sf.read(sys.argv[1]); m = x.mean(1); N = ['Do','Do#','Ré','Ré#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si']
for t in np.arange(0, 80, 1.0):
    s = m[int(t * sr):int((t + 1) * sr)]; X = np.abs(np.fft.rfft(s * np.hanning(len(s)), 1 << 17)) ** 2; f = np.fft.rfftfreq(1 << 17, 1 / sr); c = np.zeros(12); k = (f > 60) & (f < 2000); p = np.round(69 + 12 * np.log2(f[k] / 440)).astype(int) % 12; np.add.at(c, p, X[k] ** .5); c /= c.max() + 1e-9; o = np.argsort(-c)[:4]; b = [(X[(f > a) & (f < z)]).sum() for a, z in ((20, 120), (120, 500), (500, 2500), (2500, 16000))]; b = np.array(b) / (sum(b) + 1e-9); print(f'{t:4.0f}', ' '.join(f'{N[i]}{c[i]:.1f}' for i in o).ljust(34), 'graves %.2f bas %.2f med %.2f aigus %.3f' % tuple(b), 'eff %.1f' % (20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)))
