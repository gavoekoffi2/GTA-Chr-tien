# Bruitages de la bande-annonce v6, calés sur la grille (secondes). Vrais enregistrements CC0 / domaine public + synthèse.
import numpy as np, soundfile as sf, os, sys
from scipy.signal import butter, sosfilt, fftconvolve, resample
H = os.path.dirname(os.path.abspath(__file__)); W = H + '/../dl_sons/wav/'; SR = 48000; D = 80.4; N = int(D * SR); rng = np.random.default_rng(6); O = np.zeros((N, 2)); REV = np.zeros((N, 2))
def smp(n):
    f = [x for x in os.listdir(W) if x.startswith(n)][0]; x, sr = sf.read(W + f); assert sr == SR; return x if x.ndim == 2 else np.stack([x, x], 1)
def flt(x, k, f): return sosfilt(butter(2, (np.array(f) / (SR / 2)).tolist() if isinstance(f, (tuple, list)) else f / (SR / 2), k, output='sos'), x, axis=0)
lp = lambda x, f: flt(x, 'low', f); hp = lambda x, f: flt(x, 'high', f); bp = lambda x, a, b: flt(x, 'band', (a, b))
tt = lambda d: np.arange(int(d * SR)) / SR
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def env(x, a=.004, r=.02):
    n = len(x); e = np.ones(n); i = max(1, int(a * SR)); j = max(1, int(r * SR)); e[:i] = np.linspace(0, 1, i); e[-j:] *= np.linspace(1, 0, j); return x * (e[:, None] if x.ndim == 2 else e)
def vit(x, k): return resample(x, max(8, int(len(x) / k)), axis=0)
def put(x, t, g=1.0, pan=0.0, rev=0.0):
    x = st(x); i = int(round(t * SR)); a = max(0, -i); x = x[a:]; i = max(0, i); m = min(len(x), N - i)
    if m <= 0: return
    y = x[:m] * g * np.array([min(1, 1 - pan), min(1, 1 + pan)]); O[i:i + m] += y
    if rev: REV[i:i + m] += y * rev
def norm(x, r=.1): return x * (r / (np.sqrt((x ** 2).mean()) + 1e-9))
def lit(x, a, b, g, fi=.4, fo=.4, pan=0, vol=None): # nappe bouclée de a à b
    n = int((b - a) * SR); x = st(x); k = int(.25 * SR); y = x.copy(); y[:k] = y[:k] * np.linspace(0, 1, k)[:, None] + x[-k:] * np.linspace(1, 0, k)[:, None]; y = y[:-k]; y = np.tile(y, (n // len(y) + 1, 1))[:n]; e = np.minimum(1, np.arange(n) / (fi * SR)) * np.minimum(1, (n - np.arange(n)) / (fo * SR))
    if vol is not None: e = e * vol(np.arange(n) / SR + a)
    put(y * e[:, None], a, g, pan)
# --- matières
pluie = norm(smp('rain_on_window'), .1); orage = smp('rain_thunder'); eclair = orage[int(20.2 * SR):int(30 * SR)]; eclair = eclair / np.abs(eclair).max(); ton2 = smp('sfx100v2_thunder'); ton2 = ton2 / np.abs(ton2).max()
vague1 = norm(smp('wave_01'), .1); vague3 = norm(smp('wave_03'), .1); foule = norm(smp('crowd_shouting'), .1); bravo = norm(smp('applause_clapping')[: 30 * SR], .1); fete = norm(smp('applause_fireworks')[5 * SR:40 * SR], .1); eau2 = norm(smp('sfx100v2_loop_water_02'), .1); eau3 = norm(smp('sfx100v2_loop_water_03'), .1); eau1 = norm(smp('sfx100v2_loop_water_01'), .1); mout = smp('Sheep_bleating'); moteur = norm(smp('motor_looping'), .1)
def sub(f0=62, f1=30, d=1.4): t = tt(d); f = f1 + (f0 - f1) * np.exp(-t * 9); return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.6) * np.exp(-t * 3.2 / d * 1.4) * np.minimum(1, t / .003)
def souffle(d=.6, inv=False, a=300, b=5200):
    t = tt(d); n = rng.standard_normal(len(t)); o = np.zeros(len(t)); K = 24
    for i in range(K): u = (i + .5) / K; fc = a * (b / a) ** (1 - abs(2 * u - 1) if not inv else u); y = bp(n, fc * .7, min(fc * 1.4, 20000)); w = np.clip(1 - np.abs(t / d * K - i - .5), 0, 1); o += y * w
    e = (t / d) ** 2.2 if inv else np.sin(np.pi * t / d) ** 1.6; return o * e
def coup(g='wood_hit_02', k=.7): x = smp('sfx100v2_' + g); x = x / np.abs(x).max(); return vit(x, k)
def dalle(k=1.0): # une lettre de plusieurs tonnes touche le sol
    n = int(1.5 * SR); o = np.zeros((n, 2)); 
    for x, g in ((st(sub(78 * k, 30, 1.3)), .95), (coup('wood_hit_03', .45 * k), .55), (coup('metal_hit_01', .42 * k), .28), (coup('hit_02', .5), .5), (vit(smp('sfx100v2_stones_01') * 6, .6), .35), (vit(smp('sfx100v2_stones_03') * 5, .55), .3)): m = min(n, len(x)); o[:m] += x[:m] * g
    b = lp(rng.standard_normal((n, 2)), 900) * np.exp(-tt(1.5) * 5)[:, None] * .5; return np.tanh(o + b)
def monocyl(d, f, g=None): # moteur de moto : une explosion par tour, échappement
    t = tt(d); fr = f(t) if callable(f) else np.full(len(t), f); ph = np.cumsum(fr) / SR; fz = ph % 1; p = np.exp(-fz * 7) * np.sin(2 * np.pi * fz * 2.2) + .5 * np.exp(-fz * 14) * rng.standard_normal(len(t)); x = lp(p, 1700) * .8 + bp(p, 180, 520) * .9 + hp(lp(rng.standard_normal(len(t)), 3800), 700) * .05 * (1 + np.sin(2 * np.pi * ph)); y = np.tanh(x * 1.5) * .5; return y if g is None else y * g(t)
def sirene(d, k=1.0): t = tt(d); f = 720 + 520 * (.5 - .5 * np.cos(2 * np.pi * t / 1.15)); x = np.tanh(np.sin(2 * np.pi * np.cumsum(f * (k(t) if callable(k) else k)) / SR) * 2.4); return lp(x, 3600) * .4
def feu(d):
    t = tt(d); o = lp(rng.standard_normal(len(t)), 260) * .5
    for _ in range(int(d * 26)): i = int(rng.uniform(0, d - .02) * SR); m = tt(.010); o[i:i + len(m)] += rng.standard_normal(len(m)) * np.exp(-m * 500) * rng.uniform(.2, 1)
    return o
def tic(): x = smp('sfx100v2_switch_0'); return x / np.abs(x).max()
def grille(f=100, d=1.0): t = tt(d); return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 3 * t) + .3 * np.sign(np.sin(2 * np.pi * f * 2 * t))) * .3
def scint(d=1.8, b=(2093, 2637, 3136, 4186, 5274)): t = tt(d); return sum(np.sin(2 * np.pi * f * (1 + .001 * i) * t + i) * np.exp(-np.maximum(0, t - i * .06) * (2.2 + i * .3)) * (t > i * .06) for i, f in enumerate(b)) * .12
def artifice():
    t = tt(2.0); o = st(lp(rng.standard_normal(len(t)), 300) * np.exp(-t * 6) * 3.2 + rng.standard_normal(len(t)) * np.exp(-t * 26) * .5)
    for _ in range(60): i = int(rng.uniform(.22, 1.6) * SR); m = tt(.012); p = rng.uniform(-.8, .8); o[i:i + len(m)] += (rng.standard_normal(len(m)) * np.exp(-m * 420) * rng.uniform(.08, .36))[:, None] * [1 - p, 1 + p]
    return o
vent = lambda d: sum(bp(rng.standard_normal((int(d * SR), 2)), f, f * 1.5) * (.5 + .5 * np.sin(2 * np.pi * (v * tt(d)) + p))[:, None] for f, v, p in ((240, .31, 0), (420, .23, 2), (760, .4, 4))) * .6
# ===== ACTE 1 : la nuit, la pluie
lit(pluie, 0, 8.52, .95, .05, .03); put(sub(50, 28, 2.6), 0, .5, rev=.4)
put(tic(), .64, .55, rev=.3); put(monocyl(1.5, lambda t: 9 + 16 * np.minimum(1, t / .5), lambda t: np.minimum(1, t / .1) * np.clip((1.5 - t) / .5, 0, 1)), .66, .42)
put(monocyl(2.3, lambda t: (56 - 13 / (1 + np.exp(-(t - 1.75) * 16))), lambda t: .1 + .9 * np.exp(-((t - 1.75) / .36) ** 2)), 1.97, .75, -.1); put(souffle(.7), 3.42, .5, .2); put(vague3, 3.6, 1.5, .15); put(lp(sub(70, 34, .8), 200), 3.72, .5)
put(lp(monocyl(2.3, 38, lambda t: np.minimum(1, t / .3) * np.clip((2.3 - t) / .4, 0, 1)), 520), 4.0, .32)
put(eclair[:int(1.62 * SR)] , 6.98, 1.5); put(sub(60, 26, 1.5), 7.0, .85); put(env(st(rng.standard_normal(int(.05 * SR))), .001, .045), 7.0, .4)
put(souffle(.55, True), 7.98, .45)
for t, g in ((8.72, .3), (9.2, .22), (9.66, .16)): put(vit(smp('sfx100v2_misc_01') if False else scint(.3, (1300, 2100)), 1), t, g * .5, .3, rev=.8) # gouttes dans le noir
put(souffle(.62, True, 200, 7000), 9.4, .5)
# ===== ACTE 2 : LOMÉ
put(dalle(.8), 10.0, .9, rev=.3); lit(vague1, 9.98, 14.05, 1.5, .03, .15); lit(vent(2.5), 10, 14, .25)
put(monocyl(1.9, lambda t: 50 - 8 / (1 + np.exp(-(t - 1.25) * 12)), lambda t: .3 + .7 * np.exp(-((t - 1.1) / .5) ** 2)), 13.95, .62, .1); put(souffle(.5), 13.76, .5)
lit(foule, 15.48, 17.05, .62, .04, .12); put(souffle(.4), 15.3, .4)
lit(vague1, 16.95, 19.05, 1.35, .05, .08); put(vague3, 17.35, 1.2, -.2); lit(moteur, 16.98, 19.0, .38, .05, .1); put(souffle(.4), 16.8, .35)
for i in range(4): put(coup('metal_hit_0%d' % (1 + i % 2), .8 + .12 * i), 19 + i * .25, .42, -.4 + .27 * i); put(hp(souffle(.24, True), 2500), 18.98 + i * .25, .5, .4 - .27 * i)
lit(bravo, 19.95, 21.1, 1.1, .05, .1); lit(foule, 19.95, 21.1, .55, .05, .1); put(coup('wood_hit_02', .62), 20.38, .8); put(sub(110, 48, .35), 20.38, .7); put(souffle(.5), 20.36, .55, .2)
for i in range(6): put(souffle(.34), 20.86 + i * .5, .55, (-1) ** i * .5); put(coup('metal_hit_01', .5), 21 + i * .5, .3); put(sub(72, 32, .6), 21 + i * .5, .5)
# ===== ACTE 3 : relever
lit(pluie, 23.95, 29.3, .75, .05, 1.4); s = sirene(4.1, lambda t: 1.03 - .06 / (1 + np.exp(-(t - 2.9) * 3))); e = np.interp(tt(4.1), [0, .3, 2.0, 2.9, 3.6, 4.1], [.1, .35, .55, .9, .35, 0]); put(s * e, 23.95, .34, -.1, rev=.5); put(lp(rng.standard_normal(int(4.1 * SR)), 1500) * .28 * e, 23.95, .5)
for i in range(4): put(dalle(1.0 + .07 * i), 28.5 + i * .5, .95, (-.45, -.15, .15, .45)[i], rev=.35); put(vague3, 28.5 + i * .5, .5, (-.45, -.15, .15, .45)[i])
lit(eau3, 30.95, 33.05, 1.6, .06, .1); lit(pluie, 30.95, 33.05, .5, .06, .1); put(scint(1.6), 32.0, .3, rev=.6); put(coup('hit_03', .5), 31.95, .3)
put(vague3, 32.98, 1.7); lit(eau1, 33, 34.55, 1.4, .02, .1); lit(bravo, 33, 34.55, .5, .05, .1); lit(foule, 34.45, 36.05, .3, .05, .2); put(feu(1.6), 34.48, .5); put(souffle(.4), 34.3, .35)
# ===== ACTE 4 : la tempête, le silence
lit(pluie, 35.95, 42.02, 1.45, .15, .01); lit(vent(5), 35.9, 42.02, 1.15, .4, .01); lit(vague1, 36, 42.02, 1.7, .2, .01); lit(vague3, 36.3, 42.02, 1.3, .2, .01, .3)
put(ton2, 36.62, 1.0, -.2); put(eclair[: 4 * SR], 37.85, 1.15, .2); put(ton2, 39.05, .95, .3); put(env(eclair[: int(.95 * SR)], .001, .02), 41.05, 1.35)
for t in (36.78, 37.87, 39.22, 41.07): put(sub(64, 28, .9), t, .55)
for t, p in ((37.3, -.4), (38.7, .3), (40.3, 0)): put(vit(smp('sfx100v2_door_0') if False else coup('wood_hit_01', .28), 1), t, .3, p)
put(souffle(.6, True, 250, 8000), 41.42, .8); put(scint(3.0, (1174.7, 1760, 2349, 2960)), 42.02, .28, rev=1.0)
lit(eau2, 42.3, 47.3, .42, 1.2, .5); lit(vague1, 46.9, 50.02, .55, .6, .1)
# ===== ACTE 5 : la gloire
for i in range(6): put(tic(), 50.02 + i * .08, .32, -.5 + .2 * i)
put(grille(100, .8) * np.exp(-tt(.8) * 3), 50.05, .14); put(dalle(.9), 50, .5); lit(bravo, 51.6, 53.05, .35, .3, .1)
put(vague3, 52.95, 1.0); lit(vague1, 52.98, 55.03, .9, .04, .1); lit(foule, 52.98, 55.03, .4, .05, .1); lit(bravo, 53, 55.03, .55, .05, .1)
put(vague3, 54.98, 2.0); put(vit(vague3, .7), 55.15, 1.3, .1); put(souffle(.7, False, 200, 3000), 54.9, .5); lit(eau3, 55, 58.05, 1.0, .02, .2); lit(bravo, 56.0, 58.05, .6, .5, .15); put(scint(2.4), 55.5, .4, rev=.7)
put(souffle(.5), 58.25, .4); put(hp(souffle(.32), 1800), 58.78, .75); put(scint(1.0), 58.66, .35); lit(foule, 58, 59.55, .5, .05, .1, vol=lambda t: np.where(t < 58.7, .5, 1.3)); lit(bravo, 58, 59.55, 1.5, .05, .1, vol=lambda t: np.where(t < 58.7, .35, 1.2))
put(scint(2.2), 59.55, .55, rev=.7); put(scint(1.6, (1568, 1976, 2349, 3136)), 60.2, .4, .2, rev=.7)
put(monocyl(2.3, 44, lambda t: np.minimum(1, t / .08) * np.clip((2.3 - t) / .3, 0, 1)), 60.95, .42); put(souffle(.5), 60.78, .45)
lit(bravo, 62.95, 64.1, 1.1, .05, .2); lit(foule, 62.95, 64.1, .5, .05, .2)
for t, g in ((64.7, .5), (65.15, .6), (65.6, .75), (66.05, .9), (66.5, 1.0)): put(vit(coup('metal_hit_01', 1), .5), t, .22 * g, rng.uniform(-.5, .5), rev=.7); put(sub(58, 40, .5), t, .35 * g)
g = grille(100, 3.6); put(g * np.interp(tt(3.6), [0, 2.6, 3.6], [0, 1, 0]), 64.5, .06)
put(dalle(.7), 68.0, .85, rev=.4)
for i in range(8): t = 68 + (.1 + i * .05) * 5.14; put(tic(), t, .5, -.6 + .17 * i, rev=.3); put(coup('metal_hit_02', .6), t, .22, -.6 + .17 * i); put(grille(100, .5) * np.exp(-tt(.5) * 5), t, .12, -.6 + .17 * i)
for t, p in ((70.5, -.6), (71.1, .5), (71.7, -.1), (72.3, .7), (72.9, -.5)): put(artifice(), t, .42, p, rev=.3)
lit(fete, 70.0, 75.4, .85, .8, .7)
# ===== la centième
lit(vague1 * .0 + foule[:len(vague1)], 75.5, 80.2, .13, .1, .5); put(monocyl(4.7, 30, lambda t: np.minimum(1, t / .1) * np.clip((4.7 - t) / .6, 0, 1)), 75.48, .33)
b = mout[int(.62 * SR):int(1.85 * SR)]; put(env(b / np.abs(b).max(), .02, .12), 78.62, .95); b = mout[int(5.35 * SR):int(6.6 * SR)]; 
# --- espace
n = int(2.6 * SR); ir = rng.standard_normal((n, 2)) * np.exp(-tt(2.6) * 2.6)[:, None]; ir = hp(lp(ir, 5200), 160); ir /= np.sqrt((ir ** 2).sum(0)); O += np.stack([fftconvolve(REV[:, c], ir[:, c])[:N] for c in (0, 1)], 1) * .55
pk = np.abs(O).max(); O = np.tanh(O * .8); sf.write(sys.argv[1] if len(sys.argv) > 1 else H + '/bruits.wav', O, SR, subtype='PCM_16'); print('crête avant limite %.2f' % pk)
m = O.mean(1); print(' '.join('%d:%d' % (i, 20 * np.log10(np.sqrt((m[int(i * SR):int((i + 2) * SR)] ** 2).mean()) + 1e-6)) for i in range(0, 80, 2)))
