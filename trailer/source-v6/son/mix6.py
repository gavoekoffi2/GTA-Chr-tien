# mix6.py sortie.wav [sansvoix] : voix (22 phrases posées sur la grille) + musique + bruitages, -14 LUFS
import numpy as np, soundfile as sf, os, sys, subprocess, json, re
from scipy.signal import butter, sosfilt, fftconvolve, iirpeak, lfilter
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); from lignes import LIGNES; SR = 48000; D = 80.4; N = int(D * SR)
def rd(f): x, sr = sf.read(f); assert sr == SR; x = x if x.ndim == 2 else np.stack([x, x], 1); return np.pad(x[:N], ((0, max(0, N - len(x))), (0, 0)))
def cloche(x, f, g, q=1.0): # égaliseur en cloche
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A]); a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A]); return lfilter(b / a[0], a / a[0], x)
def suivi(x, a, r): # enveloppe lissée
    k = 48; e = np.sqrt((x[: len(x) // k * k].reshape(-1, k) ** 2).mean(1)); o = np.zeros(len(e)); v = 0; ca, cr = np.exp(-k / (a * SR)), np.exp(-k / (r * SR))
    for i, q in enumerate(e): c = ca if q > v else cr; v = c * v + (1 - c) * q; o[i] = v
    return np.interp(np.arange(len(x)), np.arange(len(o)) * k + k / 2, o)
src = {k: sf.read(f'{H}/../vo/{k}.wav')[0] for k in 'ab'}; V = np.zeros(N); RV = np.zeros(N)
FORCE = {'rue': 1.3, 'marche': 1.15, 'mer': 1.35, 'chante': 1.25, 'partage': 1.15, 'leve': 1.35, 'zion': 1.25, 'cheztoi': 1.1, 'releve': 1.4, 'tempetes': 1.25, 'seul': 1.0, 'taville': 1.45, 'gratuit': 1.1, 'tel': 1.15, 'cent': .95}
for n, p, a, z, t, w in LIGNES:
    x = src[p][int(a * SR):int(z * SR)].copy(); m = int(.012 * SR); x[:m] *= np.linspace(0, 1, m); m = int(.05 * SR); x[-m:] *= np.linspace(1, 0, m); e = suivi(x, .005, .08); act = e > .15 * e.max(); r = np.sqrt((x[act] ** 2).mean()); x *= .125 / r * FORCE.get(n, 1); i = int(t * SR); V[i:i + len(x)] += x; RV[i:i + len(x)] += x * (.9 if n in ('vie', 'autres', 'auj', 'cheztoi', 'tempetes', 'seul', 'zion') else .5)
V = sosfilt(butter(2, 62 / (SR / 2), 'high', output='sos'), V)
for f, g, q in ((115, 4.2, .9), (320, -2.2, 1.1), (3400, 3.2, .9), (9000, 2.4, .7)): V = cloche(V, f, g, q)
e = suivi(V, .004, .11); g = np.where(e > .07, (np.maximum(e, 1e-6) / .07) ** (-.62), 1); V = np.tanh(V * g * 1.75) # compression ferme de bande-annonce
rng = np.random.default_rng(3); k = int(1.7 * SR); ir = rng.standard_normal((k, 2)) * np.exp(-np.arange(k) / SR * 3.6)[:, None]; ir = sosfilt(butter(2, [240 / (SR / 2), 4600 / (SR / 2)], 'band', output='sos'), ir, axis=0); ir[: int(.024 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); R = np.stack([fftconvolve(RV, ir[:, c])[:N] for c in (0, 1)], 1) * .42
voix = np.stack([V, V], 1) + R; mus = rd(H + '/musique.wav'); bru = rd(H + '/bruits.wav'); sv = suivi(V, .015, .28); du = 1 / (1 + (sv / .05) ** 1.2 * 1.35); db = 1 / (1 + (sv / .05) ** 1.2 * .95)
gm = np.interp(np.arange(N) / SR, [0, 8.4, 8.6, 9.9, 10, 36, 36.5, 41.9, 42.1, 50, 80.4], [1.0, 1.0, .9, .9, 1.0, 1.0, .95, .95, .9, 1.0, 1.0])
def lufs(f): s = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; b = s[s.rindex('Integrated loudness'):]; return float(re.search(r'I:\s+(-?[\d.]+)', b)[1]), float(re.search(r'Peak:\s+(-?[\d.]+)', b)[1])
sv_ = len(sys.argv) > 2; X = mus * (gm * (1 if sv_ else du))[:, None] * .92 + bru * (1 if sv_ else db)[:, None] * .60 + (0 if sv_ else voix * 1.95)
for nom, y in (('voix', voix), ('musique', mus), ('bruits', bru)): print(nom, '%.1f dB' % (20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9)), end=' | ')
print(); G = 1.0
for k in range(4): # volume final : -14 LUFS, limiteur doux
    y = X * G; m = np.abs(y).max(1); lim = .80; pk = np.maximum(m, lim); from scipy.ndimage import maximum_filter1d, uniform_filter1d; pk = maximum_filter1d(pk, 480); pk = uniform_filter1d(pk, 480); y = y * (lim / pk)[:, None]; sf.write(sys.argv[1], y, SR, subtype='PCM_16'); i, p = lufs(sys.argv[1]); print('tour', k, 'gain %.2f' % G, i, 'LUFS crête', p)
    if abs(i + 14) < .25: break
    G *= 10 ** ((-14 - i) / 20)
s = lambda y, a, b: 20 * np.log10(np.sqrt((y[int(a * SR):int(b * SR)] ** 2).mean()) + 1e-9)
print('voix / fond, par phrase :', ' '.join('%s:%+.0f' % (n, s(voix * 1.95, t, t + z - a) - s(X - voix * 1.95, t, t + z - a)) for n, p, a, z, t, w in LIGNES))
