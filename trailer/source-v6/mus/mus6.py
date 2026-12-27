# Musique originale de la bande-annonce v6 (120 à la noire, ré majeur) : orchestre VSCO-2-CE (CC0), tambours, cloche en 12/8, cantique « Nicaea » (J. B. Dykes, 1861, domaine public)
# python -I mus6.py <banque> <sortie.wav> [choeur.wav]
import numpy as np, soundfile as sf, os, re, sys
from scipy.signal import butter, sosfilt, fftconvolve
R, OUT = sys.argv[1], sys.argv[2]; CH = sys.argv[3] if len(sys.argv) > 3 else None
SR = 48000; FIN = 80.4; NB = int(SR * (FIN + 4)); rng = np.random.default_rng(7)
B = {k: np.zeros((NB, 2), np.float32) for k in ('cordes', 'cuivres', 'perc', 'bois', 'fx')}
DEM = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n): m = re.match(r'([A-G])(#|b)?(-?\d)$', n); return 12 * (int(m[3]) + 1) + DEM[m[1]] + {'#': 1, 'b': -1, None: 0}[m[2]]
n_ = lambda s: [midi(q) for q in s.split()]
def banque(d, dec=12, filtre=None):
    b = {}
    for f in sorted(os.listdir(f'{R}/{d}')):
        m = re.search(r'(?:_|^)([A-G](?:#|b)?-?\d)(?=_|\.)', f); v = re.search(r'_v(\d)', f)
        if m and f.endswith('.wav') and (not filtre or filtre(f)): b.setdefault(midi(m[1]) + dec, {}).setdefault(int(v[1]) if v else 1, []).append(f'{R}/{d}/{f}')
    return b
CACHE = {}
def charge(p):
    if p not in CACHE:
        x, sr = sf.read(p, dtype='float32', always_2d=True); x = x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1); e = np.abs(x).max(1); pk = e.max() + 1e-9; i = max(0, int(np.argmax(e > pk * .02)) - 40); x = x[i:]; w = x[: int(sr * 1.6)]; rms = np.sqrt((w ** 2).mean()) + 1e-9; CACHE[p] = (x, sr, pk, rms)
    return CACHE[p]
def pose(x, t, g=1.0, bus='perc', pan=0.0):
    i = int(round(t * SR)); s = 0
    if i < 0: s = -i; i = 0
    n = min(len(x) - s, NB - i)
    if n > 0: B[bus][i:i + n] += x[s:s + n] * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)], np.float32) * 1.414 * g
def lit(p, ratio, n):
    x, sr, pk, rms = charge(p); r = ratio * sr / SR; n = min(n, int((len(x) - 2) / r)); k = np.arange(n) * r; i = k.astype(np.int64); f = (k - i)[:, None].astype(np.float32); return x[i] * (1 - f) + x[i + 1] * f
def note(bq, m, t, d, g=.5, v=None, pan=0., a=.01, r=.18, bus='cordes', cres=None, av=0., fc=None):
    base = min(bq, key=lambda k: abs(k - m)); L = bq[base]; vs = sorted(L); vv = v if v in L else vs[min(len(vs) - 1, int(g * len(vs)))]; p = L[vv][int(rng.integers(len(L[vv])))]; n = int((d + r) * SR); x = lit(p, 2 ** ((m - base) / 12), n).copy(); n = len(x); e = np.ones(n, np.float32); na = max(1, int(a * SR)); nr = min(n, int(r * SR)); e[:na] = np.linspace(0, 1, na)[:n]; e[n - nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** 1.3
    if cres: e *= np.interp(np.arange(n) / n, np.linspace(0, 1, len(cres)), cres)
    x *= e[:, None] * .11 / charge(p)[3]
    if fc: x = sosfilt(butter(2, fc / (SR / 2), output='sos'), x, axis=0).astype(np.float32)
    pose(x, t - av + float(rng.normal(0, .003)), g, bus, pan)
ACCORD = {'LogDrumHi': 2 ** (-1.01 / 12), 'LogDrumLo': 2 ** (.32 / 12), 'Conga-Hit': 2 ** (-1.93 / 12), 'Quinto-Hi': 2 ** (.41 / 12), 'Tumba-Hit': 2 ** (-4.07 / 12)} # peaux et bois accordés sur ré et la
def frappe(p, t, g=1., pan=0., ratio=1., d=6., bus='perc', r=.05):
    ratio = ACCORD.get(p[:9], ratio)
    x = lit(f'{R}/Percussion/{p}', ratio, int(d * SR)).copy(); nr = min(len(x), int(r * SR)); x[-nr:] *= np.linspace(1, 0, nr)[:, None]; pose(x / charge(f'{R}/Percussion/{p}')[2], t, g, bus, pan)
VL, VP = banque('Strings/Violin Section/susVib'), banque('Strings/Violin Section/Pizz'); VA, VAs = banque('Strings/Viola Section/susvib'), banque('Strings/Viola Section/spic'); VC, VCs, VCt = banque('Strings/Cello Section/susvib'), banque('Strings/Cello Section/spic'), banque('Strings/Cello Section/trem'); CB = banque('Strings/Solo Contrabass/SusVib'); CBs = banque('Strings/Solo Contrabass/Spic')
COR, CORs = banque('Brass/F Horn/sus'), banque('Brass/F Horn/stac'); TP, TPs = banque('Brass/Trumpet/sus'), banque('Brass/Trumpet/stac'); TB_, TBs = banque('Brass/Tenor Trombone/sus'), banque('Brass/Tenor Trombone/stac'); TU = banque('Brass/Tuba/sus'); HP = banque('Strings/Harp', 0); MA = banque('Percussion/Marimba'); GL = banque('Percussion/Glock')
ORG = {35 + int(re.search(r'_(\d+)\.', f)[1]): {1: [f'{R}/Keys/Organ/Loud/{f}']} for f in os.listdir(f'{R}/Keys/Organ/Loud') if 'Man3' in f}; PED = {35 + int(re.search(r'_(\d+)\.', f)[1]): {1: [f'{R}/Keys/Organ/Loud/{f}']} for f in os.listdir(f'{R}/Keys/Organ/Loud') if 'Pedal' in f}
P_ = 1 / 6 # une croche de 12/8 (la mesure dure 2 s)
# ---------- sons fabriqués
def grave(t, g=1., f0=62, f1=33, d=2.6): n = int(d * SR); u = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-u * 9)) / SR; x = np.sin(ph) * np.exp(-u * 1.9) * np.minimum(1, u * 400); x = np.tanh(x * 1.6) * .8; pose(np.repeat(x[:, None], 2, 1).astype(np.float32), t, g, 'fx')
def souffle(t0, t1, g=.5, bas=300, haut=7000): # montée de vent vers t1
    n = int((t1 - t0) * SR); x = rng.normal(0, 1, (n, 2)).astype(np.float32); u = np.linspace(0, 1, n); y = np.zeros_like(x); k = 24
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k; f = bas * (haut / bas) ** ((i + .5) / k); y[a:b] = sosfilt(butter(2, [f * .6 / (SR / 2), min(.98, f * 1.5 / (SR / 2))], 'band', output='sos'), x[max(0, a - 2000):b], axis=0)[-(b - a):]
    pose(y * (u ** 2.4)[:, None] * .5, t0, g, 'fx')
def envers(t, g=.6, p='cymbal-crash1_ff_rr1.wav', d=2.0): # cymbale à l'envers qui finit en t
    q = [f for f in os.listdir(f'{R}/Percussion') if f.startswith(p[:16])]; x = lit(f'{R}/Percussion/{sorted(q)[0]}', 1, int(d * SR))[::-1].copy(); x /= np.abs(x).max(); x *= np.linspace(0, 1, len(x))[:, None] ** 1.6; pose(x, t - len(x) / SR, g, 'fx')
def cres_cym(t, g=.5, q='Median'): x = lit(f'{R}/Percussion/susCymb1-cresc-{q}_v1.wav', 1, 12 * SR); e = np.abs(x).max(1); e = np.convolve(e, np.ones(2400) / 2400, 'same'); i = int(np.argmax(e)); pose(x / np.abs(x).max(), t - i / SR, g, 'fx')
def crash(t, g=.5, f='ff'): q = sorted(f_ for f_ in os.listdir(f'{R}/Percussion') if f_.startswith(f'cymbal-crash1_{f}')); frappe(q[int(rng.integers(len(q)))], t, g, .15, 1, 5)
def timb(m, t, g=.7): # timbales accordées
    frappe(f'Timpani/{TIM[0]}', t, g, -.1, 2 ** ((m - TIM[1]) / 12), 3.5)
def hauteur(p):
    x, sr = sf.read(f'{R}/Percussion/{p}', always_2d=True); x = x.mean(1); s = int(.06 * sr); X = np.abs(np.fft.rfft(x[s:s + 65536] * np.hanning(len(x[s:s + 65536])), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1 / sr); f = fr[np.argmax(X * ((fr > 60) & (fr < 260)))]; return 69 + 12 * np.log2(f / 440)
TIM = ('Timpani2_Hit_v4_rr1_Sum.wav', hauteur('Timpani/Timpani2_Hit_v4_rr1_Sum.wav')); print('timbale', round(TIM[1], 2))
def gros(t, g=1., v=7): frappe(f'BDrumNewhit_v{v}_rr{1 + int(rng.integers(2))}_Sum.wav', t, g, 0, .82, 3.2)
def impact(t, g=1., m=38, cym=True): gros(t, .95 * g); grave(t, .75 * g); timb(m, t, .75 * g); frappe('gongHit_mf.wav', t, .16 * g, 0, 1, 5); (crash(t, .42 * g) if cym else None)
def clap(t, g=.3, pan=0.): # mains : quelques bouffées de bruit serrées
    n = int(.16 * SR); x = np.zeros((n, 2), np.float32)
    for k in range(5): i = int(abs(rng.normal(0, .011)) * SR); m = n - i; y = rng.normal(0, 1, (m, 2)) * np.exp(-np.arange(m) / SR * float(rng.uniform(55, 95)))[:, None]; x[i:] += y.astype(np.float32) * float(rng.uniform(.5, 1))
    x = sosfilt(butter(2, [850 / (SR / 2), 4200 / (SR / 2)], 'band', output='sos'), x, axis=0).astype(np.float32); pose(x * .42, t, g, 'perc', pan)
# ---------- les tambours : cloche et hochet en 12/8, trois peaux, tambour de bois
CLO = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1]
def rr(n): return 1 + int(rng.integers(n))
def groove(t0, t1, niv=5, g=1., bois=None):
    k0 = int(round(t0 / P_)); k1 = int(round(t1 / P_))
    for k in range(k0, k1):
        q = k % 12; t = k * P_ + float(rng.normal(0, .004)); u = float(rng.uniform(.85, 1.1)) * g
        if niv >= 1 and CLO[q]: frappe(f'Cowbell1_Hit_v{3 if q == 0 else 2}_rr{rr(2)}_Sum.wav', t, (.2 if q == 0 else .13) * u, .35, .72 if q == 0 else 1.0, .5)
        if niv >= 2: frappe(f'Tamb1-Shake_v1_rr{rr(2)}_Sum.wav', t, (.2 if CLO[q] else .09) * u, -.4, 1.05, .2)
        if niv >= 3:
            if q in (2, 3, 8, 9): frappe(f'Conga-HitN_v{3 if q in (3, 9) else 2}_rr{rr(2)}_Sum.wav', t, .52 * u, -.25, 1, .8)
            elif q in (0, 5, 6, 11): frappe(f'Conga-Tap1_v1_rr{rr(2)}_Sum.wav', t, .3 * u, -.25, 1, .4)
            if (k // 12) % 2 and q in (4, 5, 7, 10, 11) or not (k // 12) % 2 and q in (1, 4, 7): frappe(f'Quinto-HitN_v{rr(3)}_rr{rr(2)}_Sum.wav', t, .4 * u, .3, 1, .7)
            if q in (0, 4, 6, 10): frappe(f'Tumba-HitN_v3_rr{rr(2)}_Sum.wav', t, .55 * u, .05, .94, .8)
        if niv >= 4:
            if q in (0, 6): gros(t, (.62 if q == 0 else .46) * g, 6)
            if q == 10: gros(t, .3 * g, 4)
            if q in (3, 9): clap(t, .5 * g, -.2); clap(t + .004, .4 * g, .3)
        if niv >= 5 and bois and q in (0, 2, 5, 7, 9, 10): m = bois(t); m = m + (0, 7, 12, 7, 12, 4)[(0, 2, 5, 7, 9, 10).index(q)]; note(MA, m, t, .5, .34 * g, None, -.15, .001, .15, 'bois')
def ostin(t0, t1, acc, g=.4, mode=0): # cordes qui courent en croches de 12/8
    k0 = int(round(t0 / P_)); k1 = int(round(t1 / P_)); D = [0, 2, 1, 2, 0, 2, 1, 2, 3, 2, 1, 2]
    for k in range(k0, k1):
        q = k % 12; t = k * P_; A = acc(t); x = A + [A[0] + 12]; m = x[D[q] % len(x)]; u = g * (1.25 if q % 3 == 0 else .8); note(VAs, m + 12, t, .14, u, 2 if q % 3 == 0 else 1, .3, .002, .08, 'cordes'); (note(VCs, A[0] - 12 if q % 3 else A[0] - 12, t, .16, u * 1.05, 2 if q % 3 == 0 else 1, -.3, .002, .08, 'cordes') if mode == 0 or q % 3 == 0 else None)
def nappe(A, t, d, g=.4, a=.35, r=.5, cres=None, haut=True): # accord de cordes : A = [basse, ...]
    note(CB, A[0] - 12, t, d, g * .8, None, .1, a, r, cres=cres); note(VC, A[0], t, d, g * .8, None, -.35, a, r, cres=cres)
    for i, m in enumerate(A[1:]): note(VA if m < 64 else VL, m, t, d, g * .62, None, -.2 + .25 * i, a, r, cres=cres)
    if haut: note(VL, A[-1] + 12, t, d, g * .5, None, -.4, a, r, cres=cres); note(VL, A[-1] + 12, t + .01, d, g * .4, None, .35, a, r, cres=cres)
def tutti(A, t, d=.35, g=.8): # coup de cuivres
    for m, pn in ((A[0] - 12, .2), (A[0], -.1)): note(TU if m < 40 else TB_, m, t, d, g * .8, 3, pn, .004, .16, 'cuivres')
    for i, m in enumerate(A[1:]): note(TBs if d < .3 else TB_, m, t, d, g * .55, 3, .3, .003, .15, 'cuivres'); note(CORs if d < .3 else COR, m + (12 if m < 57 else 0), t, d, g * .6, 3, -.35, .003, .18, 'cuivres')
    note(TPs if d < .3 else TP, A[-1] + 12, t, d, g * .42, 3, .25, .003, .14, 'cuivres')
def braam(t, m=38, d=1.7, g=1.): # souffle énorme des cuivres graves
    X = np.zeros((int((d + .7) * SR), 2), np.float32); s = B['cuivres']; B['cuivres'] = np.zeros_like(s)
    for q, bq, pn in ((m - 12, TU, 0), (m, TB_, -.35), (m, TB_, .4), (m + 7, TB_, .2), (m + 12, COR, -.5), (m + 12, TB_, .5), (m - 12, CB, 0)): note(bq, q, t, d, .95, 3, pn, .02, .6, 'cuivres')
    i = int(t * SR) - 400; y = B['cuivres'][i:i + len(X) + 400]; B['cuivres'] = s; y = np.tanh(y * 5.5) * .34; e = np.interp(np.arange(len(y)) / SR, [0, .05, .3, d, d + .6], [.3, 1, .8, .45, 0])[:, None]; pose((y * e).astype(np.float32), t - 400 / SR, g, 'cuivres')
RE, SOL, LA, SIm, LA_DO, RE_FA, MIm = n_('D3 A3 D4 F#4'), n_('G2 G3 B3 D4'), n_('A2 A3 C#4 E4'), n_('B2 F#3 B3 D4'), n_('C#3 A3 C#4 E4'), n_('F#2 A3 D4 F#4'), n_('E3 G3 B3 E4')
# ================= 1. l'accroche (0 - 10)
note(CB, 26, 0.0, 8.3, .5, 1, 0, 1.2, .25, cres=[.4, .7, 1, 1.2]); note(VCt, 38, 1.6, 3.2, .32, 1, -.3, .8, .5, cres=[.2, 1, .8]); note(VCt, 38, 4.4, 4.0, .5, 2, -.3, .5, .15, cres=[.4, .6, 1.3]); note(VCt, 45, 5.2, 3.2, .4, 2, .3, .8, .15, cres=[.2, .6, 1.4]); note(VL, 86, 2.0, 6.4, .16, 1, .4, 1.5, .12, cres=[.3, .7, 1.2])
impact(0.42, .55, 38, False)
for t in (2.0, 4.0, 6.0): impact(t, .42 + .06 * t, 38, t > 5)
for k in range(12, 51):
    q = k % 12; t = k * P_; u = (k - 12) / 39
    if CLO[q]: frappe(f'LogDrum{"Lo" if q in (0, 5, 7) else "Hi"}_MedM_v{2 if u < .6 else 3}_rr{rr(2)}_Sum.wav', t, .2 + .42 * u, -.2 if q in (0, 5, 7) else .25, 1, .8, 'bois')
    if u > .55 and q % 3 != 1: note(VCs, 38 + (0, 0, 0, 1, 0, 0, 0, 3, 0, 1, 0, 0)[q], t, .14, .2 + .5 * (u - .5), 2, -.2, .002, .08)
for i, m in enumerate((62, 63, 65, 68)): note(COR, m - 12, 6.0 + i * .62, 2.5 - i * .62, .32 + .08 * i, 2, -.3 + .2 * i, .3, .1, 'cuivres', cres=[.4, 1.3])
souffle(5.6, 8.5, .55); cres_cym(8.45, .4); impact(7.0, .6, 38); 
for t in (8.75, 9.45): gros(t, .34, 3); gros(t + .19, .22, 2)
envers(10.0, .75); souffle(9.0, 10.0, .5, 500, 9000)
# ================= 2. chez toi (10 - 24)
CH2 = [(10, RE), (12, RE_FA), (13, SOL), (14, SOL), (15, LA), (16, SIm), (18, SOL), (20, LA), (21, RE_FA), (21.5, SOL), (22, LA), (22.5, SIm), (23, SOL), (23.5, LA), (24, SIm)]
def acc2(t): return [a for q, a in CH2 if q <= t + .01][-1]
impact(10, 1.05); tutti(RE, 10, .9, 1.); groove(10, 24, 5, 1., lambda t: acc2(t)[0] % 12 + 48); ostin(10, 24, acc2, .42)
for i, (t, a) in enumerate(CH2[:8]): nappe(a, t, CH2[i + 1][0] - t, .5, .06, .25)
TH = [(10, 'D4', 1/3), (10.333, 'F#4', 2/3), (11, 'A4', 1), (12, 'B4', 2/3), (12.667, 'A4', 1/3), (13, 'G4', .667), (13.667, 'A4', .333), (14, 'B4', 1), (15, 'C#5', .667), (15.667, 'B4', .333), (16, 'D5', 1), (17, 'F#5', 1), (18, 'G5', .667), (18.667, 'F#5', .333), (19, 'D5', 1), (20, 'E5', 1)]
for t, m, d in TH:
    m = midi(m)
    for bq, o, pn, g in ((COR, -12, -.35, .74), (COR, 0, -.2, .5), (TP, 0, .3, .36), (VL, 12, -.4, .5), (VL, 0, .4, .4)): note(bq, m + o, t, d, g, 3 if bq is not VL else 2, pn, .02, .16, 'cordes' if bq is VL else 'cuivres', av=.03)
for t, a in ((14, SOL), (16, SIm), (19, SOL), (20, LA)): tutti(a, t, .3, .62); impact(t, .5, a[0] % 12 + 36, t == 19)
for i, t in enumerate((21, 21.5, 22, 22.5, 23, 23.5)): a = acc2(t); tutti(a, t, .2, .8 + .05 * i); gros(t, .75); timb(a[0] % 12 + 36, t, .6); note(VL, a[-1] + 12 + (12 if i > 2 else 0), t, .4, .5, 2, 0, .01, .1); [gros(t + P_ * j, .3 + .05 * i, 5) for j in (1.5, 2.25) if i > 2]
cres_cym(23.95, .5, 'Short'); souffle(22.4, 24, .4)
# ================= 3. ailleurs on prend, ici on relève (24 - 36)
impact(24, .7, 35, False); note(CB, 23, 24, 4.3, .55, 2, 0, .02, .3); note(VCt, 35, 24, 2.1, .42, 2, -.3, .1, .2); note(VCt, 42, 25, 1.1, .36, 2, .3, .5, .1, cres=[.3, 1.3])
for k in range(144, 168): q = k % 12; t = k * P_; note(VCs, 35 + (0, 0, 7, 0, 0, 8, 0, 0, 7, 0, 5, 0)[q] * (k < 156), t, .13, .55 if q % 3 == 0 else .34, 2, -.25, .002, .07); (gros(t, .42, 5) if q in (0, 5, 8) and k < 156 else None); frappe(f'LogDrumLo_MedM_v2_rr{rr(2)}_Sum.wav', t, .3 if CLO[q] else 0, .2, .95, .6, 'bois')
note(VL, 78, 26, 2.6, .3, 1, .3, .7, .2, cres=[.3, 1.2]); note(VL, 73, 26, 2.6, .28, 1, -.3, .9, .2, cres=[.3, 1.2]); note(COR, 59, 26.1, 2.3, .36, 1, -.2, .6, .2, 'cuivres', cres=[.4, 1.1]); envers(28.5, .5, d=1.6)
MONT = [(28.5, SIm), (29.0, LA_DO), (29.5, RE), (30.0, SOL)]
for i, (t, a) in enumerate(MONT): impact(t, .72 + .1 * i, a[0] % 12 + 36, i > 1); tutti(a, t, .42 if i < 3 else .95, .8 + .07 * i); nappe(a, t, .5 if i < 3 else 1.0, .5 + .08 * i, .02, .2 if i < 3 else .4); note(COR, a[-1] + 12, t, .46 if i < 3 else 1.0, .7, 3, -.3, .01, .2, 'cuivres'); [frappe(f'Tumba-HitN_v3_rr1_Sum.wav', t + P_ * j, .5, .1, .9, .6) for j in (1, 2)]
CH3 = [(31, RE), (32, LA_DO), (33, SIm), (34, SOL), (35, LA), (36, LA)]
def acc3(t): return [a for q, a in CH3 if q <= t + .01][-1]
impact(31, .8); groove(31, 35.67, 5, .82, lambda t: acc3(t)[0] % 12 + 48); ostin(31, 35.67, acc3, .36)
for i, (t, a) in enumerate(CH3[:5]): nappe(a, t, 1.0, .56, .05, .3)
for t, m, d in ((31, 'F#5', 1), (32, 'E5', .667), (32.667, 'C#5', .333), (33, 'D5', .667), (33.667, 'F#5', .333), (34, 'B5', 1), (35, 'A5', .9)): m = midi(m); [note(VL, m + o, t, d, g, 2, pn, .04, .2, av=.05) for o, pn, g in ((0, -.4, .62), (0, .35, .55), (12, 0, .3))]; note(COR, m - 12, t, d, .5, 2, -.3, .03, .2, 'cuivres', av=.03)
# ================= 4. la tempête (36 - 42) puis le silence (42 - 47)
for t, m, g in ((36, 38, 1.), (38.5, 34, 1.), (40, 31, 1.05), (41, 33, 1.1)): braam(t, m, 1.6 if t < 40 else 1.0, g); impact(t, .95, m, t in (36, 40))
for k in range(216, 252):
    q = k % 12; t = k * P_; u = (k - 216) / 36; m = 38 if t < 38.5 else 34 if t < 40 else 31 if t < 41 else 33; note(VCs, m + 12 * (q % 3 == 2) + (1 if q in (5, 10) else 0), t, .12, .55 + .35 * u, 2, -.3, .002, .07); note(VAs, m + 24 + (0, 3, 7, 8, 7, 3)[k % 6], t, .11, .34 + .4 * u, 2, .3, .002, .07)
    if q in (0, 3, 5, 8, 10): gros(t, .5 + .2 * u, 6)
    if q in (2, 6, 7, 11): frappe(f'Tumba-HitN_v3_rr{rr(2)}_Sum.wav', t, .8, -.3, .72, .7)
    if t > 40 and q % 2: timb(m, t, .32 + .3 * u)
for i, m in enumerate((74, 75, 80, 81)): note(VL, m, 38.4 + i * .5, 3.55 - i * .5, .36, 2, -.45 + .3 * i, .7, .03, cres=[.2, .6, 1.5])
note(VCt, 38, 36, 2.5, .5, 2, -.3, .05, .1); note(VCt, 46, 38.5, 1.5, .5, 2, .3, .05, .1); note(VCt, 43, 40, 2, .6, 2, -.3, .05, .03, cres=[.6, 1.4]); souffle(39.6, 42, .7, 200, 9000); envers(42.0, .8); cres_cym(41.98, .5)
grave(42.02, 1.0, 70, 26, 4.2)
for i, m in enumerate(n_('D3 A3 D4 E4 F#4 A4 D5 F#5')): note(HP, m, 43.0 + i * .17, 3.6, .34 - .012 * i, 1, -.4 + .1 * i, .001, 1.2, 'bois')
for i, m in enumerate(n_('G3 B3 D4 F#4 A4 B4 D5')): note(HP, m, 45.0 + i * .17, 2.8, .3, 1, .4 - .1 * i, .001, 1.0, 'bois')
note(VL, 78, 43.2, 3.9, .22, 1, -.4, 1.6, .9); note(VL, 74, 43.6, 3.6, .22, 1, .4, 1.6, .9); note(VA, 69, 43.6, 3.6, .24, 1, 0, 1.6, .9); note(VC, 50, 43.4, 1.7, .26, 1, -.2, 1., .6); note(VC, 43, 45, 2.2, .26, 1, -.2, .8, .6); note(CB, 38, 43.4, 3.8, .22, 1, .1, 1.4, .8)
# 47 - 50 : un cor seul commence le cantique
for t, m, d in ((47, 62, .5), (47.5, 62, .5), (48, 66, .5), (48.5, 66, .5), (49, 69, 1.0)): note(COR, m, t, d, .62, 1, -.25, .03, .3, 'cuivres', av=.03); note(COR, m - 12, t + .01, d, .42, 1, .1, .03, .3, 'cuivres', av=.03)
nappe(RE, 47, 1, .34, .3, .4); nappe(SIm, 48, 1, .4, .2, .4); nappe(LA, 49, 1.02, .5, .15, .12, cres=[.5, 1.5])
for k in range(0, 18): timb(33, 48.5 + k / 12, .1 + .42 * (k / 18) ** 1.6)
cres_cym(49.98, .62); envers(50, .7); souffle(48.4, 50, .42); [note(HP, m, 49.0 + i * .058, 2, .3, 2, -.5 + .06 * i, .001, .6, 'bois') for i, m in enumerate(n_('A2 C#3 E3 A3 C#4 E4 A4 B4 C#5 E5 A5 B5 C#6 E6 A6'))]
# ================= 5. la gloire : « Saint, saint, saint ! » (50 - 66), l'attente (66 - 68), le nom (68 - 75.5)
ACC = dict(a=[62, 57, 54, 50], b=[66, 62, 59, 47], c=[69, 64, 61, 45], d=[69, 66, 62, 54], e=[71, 67, 62, 55], f=[71, 67, 61, 52], g=[69, 66, 62, 50], h=[66, 62, 57, 50], i=[69, 64, 61, 57], j=[69, 66, 62, 57], k=[74, 66, 62, 59], l=[73, 64, 61, 57], m=[64, 61, 57, 52], n=[69, 64, 61, 52], o=[71, 68, 62, 52], p=[69, 64, 61, 45], q=[69, 62, 57, 54], r=[69, 62, 60, 54], s=[66, 62, 57, 57], t=[67, 62, 59, 55], u=[64, 59, 55, 52], v=[64, 61, 55, 45])
CHANT = [('1:1:a 2:1:a 3:1:b 4:1:b 5:2:c 7:2:d 9:2:e 11:1:e 12:1:f 13:2:g 15:2:h', 50, 1), ('17:1.5:i 18.5:.5:i 19:1:j 20:1:i 21:2:k 23:1:l 24:1:j 25:1:m 26:1:n 27:1.5:o 28.5:.5:n 29:4:p', 58, 17), ('49:2:k 51:1:q 52:1:r 53:2:e 55:2:s 57:1:t 58:1:u 59:1.5:v 60.5:.5:a 61:3.2:a', 68, 49)]
SEQ = []
for l, t0, b0 in CHANT:
    for q in l.split(): b, d, a = q.split(':'); SEQ.append((t0 + (float(b) - b0) * .5, float(d) * .5, ACC[a]))
for t, d, A in SEQ:
    s, al, te, ba = A; fin = t >= 74
    for bq, m, g, pn, bus in ((VL, s + 12, .74, -.45, 'cordes'), (VL, s, .5, .4, 'cordes'), (VA, al, .5, .2, 'cordes'), (VA, te, .46, .3, 'cordes'), (VC, ba, .62, -.3, 'cordes'), (CB, ba - 12, .62, .1, 'cordes'), (TP, s, .6, .3, 'cuivres'), (COR, s - 12, .7, -.3, 'cuivres'), (COR, al, .5, -.4, 'cuivres'), (TB_, te, .5, .35, 'cuivres'), (TB_, ba, .6, .2, 'cuivres'), (TU, ba - 12 if ba > 47 else ba, .55, .1, 'cuivres')): note(bq, m, t, d, g, 3 if bus == 'cuivres' else 2, pn, .02 if bus == 'cuivres' else .05, .22 if not fin else 1.1, bus, av=.03 if bus == 'cuivres' else .06)
    for m in A: note(ORG, m, t, d, .3, 1, 0, .02, .2 if not fin else .9, 'cordes'); note(ORG, m + 12, t, d, .16, 1, 0, .02, .2 if not fin else .9, 'cordes')
    note(PED, ba - 12 if ba >= 48 else ba, t, d, .5, 1, 0, .02, .25, 'cordes')
def accH(t): return [sorted(A) for q, d, A in SEQ if q <= t + .01][-1]
impact(50, 1.1); groove(50, 64, 5, .92, lambda t: accH(t)[0] % 12 + 48); ostin(50, 64, lambda t: [accH(t)[0] % 12 + 48] + sorted(accH(t)[1:]), .34)
for t in (52, 53, 55, 58, 59.5, 61, 63): impact(t, .62 if t in (55, 58) else .42, accH(t)[0] % 12 + 36, t in (55, 58, 63))
# e9 : la ville s'allume
note(VCt, 45, 64, 4, .5, 2, -.3, .4, .06, cres=[.4, .6, 1.5]); note(VCt, 52, 64, 4, .4, 2, .3, .6, .06, cres=[.3, .6, 1.5]); [note(GL, m, 64.4 + i * .3, 1.6, .2, 1, -.6 + .13 * i, .001, .5, 'bois') for i, m in enumerate(n_('A5 E6 C#6 A6 E6 B5 A6 C#7 E7 A6'))]
nappe(LA, 65.9, 2.06, .55, .5, .05, cres=[.3, .7, 1.5]); note(COR, 64, 66, 2, .5, 2, -.3, .4, .05, 'cuivres', cres=[.4, 1.5]); note(TP, 69, 66.9, 1.05, .4, 2, .3, .3, .05, 'cuivres', cres=[.4, 1.4])
for t, g in [(66 + k * .5, .4) for k in range(2)] + [(67 + k / 6, .42 + .06 * k) for k in range(6)]: gros(t, g, 6); timb(33, t, g * .8); frappe('Tumba-HitN_v3_rr1_Sum.wav', t, g, .2, .8, .6)
cres_cym(67.98, .7, 'Long'); souffle(65.6, 68, .5); envers(68, .8)
impact(68, 1.25); tutti(RE, 68, .9, .95); groove(68, 74, 5, .8, lambda t: accH(t)[0] % 12 + 48); ostin(68, 74, lambda t: [accH(t)[0] % 12 + 48] + sorted(accH(t)[1:]), .3); [impact(t, .5, m, False) for t, m in ((70, 43), (72, 43), (73, 45))]
impact(74, 1.1); [note(HP, m, 74 + i * .05, 2, .3, 2, .5 - .06 * i, .001, .8, 'bois') for i, m in enumerate(n_('D3 F#3 A3 D4 F#4 A4 D5 F#5 A5 D6 F#6'))]
# ================= 6. la centième brebis (75.5 - 80)
for k, m in ((0, 'D4'), (2, 'F#4'), (3, 'A4'), (5, 'F#4'), (6, 'G4'), (8, 'B4'), (9, 'D5'), (11, 'B4'), (12, 'A4'), (14, 'F#4'), (15, 'D4')): t = 76 + k * P_; m = midi(m); note(MA, m, t, .5, .5, None, -.2, .001, .2, 'bois'); note(VP, m, t, .4, .4, 2, .25, .001, .2, 'cordes')
for k in range(0, 17): q = k % 12; t = 76 + k * P_; (frappe(f'Tamb1-Shake_v1_rr{rr(2)}_Sum.wav', t, .13, -.4, 1.05, .2), frappe(f'LogDrum{"Lo" if q % 6 == 0 else "Hi"}_MedM_v2_rr1_Sum.wav', t, .3 if q % 3 == 0 else 0, .1, 1, .7, 'bois')); (note(VP, 38 if q == 0 else 43, t, .5, .6, 2, 0, .001, .2, 'cordes') if q in (0, 6) else None)
note(GL, 86, 79.5, 1.2, .3, 1, .2, .001, .4, 'bois'); note(VP, 50, 79.5, .6, .6, 2, 0, .001, .3, 'cordes'); note(MA, 62, 79.5, .8, .5, None, 0, .001, .3, 'bois'); clap(79.5, .4)
# ---------- salle et mélange
def salle(d, sourd, g0=1.): n = int(d * SR); x = rng.normal(0, 1, (n, 2)); u = np.arange(n) / SR; x = sosfilt(butter(1, sourd / (SR / 2), output='sos'), x, axis=0) * np.exp(-u * 6.9 / d)[:, None]; x[: int(.02 * SR)] *= .15; return (x / np.sqrt((x ** 2).sum(0))).astype(np.float32)
def rev(x, ir, g): return np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1).astype(np.float32) * g
def brille(x, g, f=4200): return x + (x - sosfilt(butter(1, f / (SR / 2), output='sos'), x, axis=0).astype(np.float32)) * g
H1, H2 = salle(2.6, 5200), salle(.9, 6500); g = {'cordes': 1.05, 'cuivres': .92, 'perc': .8, 'bois': 1.0, 'fx': .62}; w = {'cordes': .42, 'cuivres': .4, 'perc': 0, 'bois': .34, 'fx': .2}
def hp(x, f): return sosfilt(butter(2, f / (SR / 2), 'high', output='sos'), x, axis=0).astype(np.float32)
M = {k: (hp(brille(B[k], {'cordes': .7, 'cuivres': .5, 'perc': .6}.get(k, 0)), 34) + (rev(hp(B[k], 160), H1, w[k]) if w[k] else rev(hp(B[k], 120), H2, .3))) * g[k] for k in B}
if CH and os.path.exists(CH): x, sr = sf.read(CH, dtype='float32', always_2d=True); n = int(len(x) * SR / sr); k = np.linspace(0, len(x) - 1.001, n); i = k.astype(int); f = (k - i)[:, None]; x = x[i] * (1 - f) + x[i + 1] * f; M['choeur'] = np.zeros((NB, 2), np.float32); n = min(NB, len(x)); M['choeur'][:n] = hp(x[:n], 140) * .62
for k, x in M.items(): print(k, 'crête', round(float(np.abs(x).max()), 2), 'eff', round(float(np.sqrt((x ** 2).mean())), 4))
Y = sum(M.values()); n = int(FIN * SR); Y = Y[:n]
def limite(x, c=.89): # limiteur doux à anticipation
    e = np.abs(x).max(1); k = int(.004 * SR); from_ = np.lib.stride_tricks.sliding_window_view(np.pad(e, (0, k)), k + 1).max(1)[: len(e)]; gr = np.minimum(1, c / np.maximum(from_, 1e-6)); y = np.empty_like(gr); a = np.exp(-1 / (.09 * SR)); q = 1.
    for i in range(0, len(gr), 16): v = gr[i:i + 16].min(); q = min(v, 1 - (1 - q) * a ** 16); y[i:i + 16] = q
    return x * sosfilt(butter(1, 180 / (SR / 2), output='sos'), y)[:, None]
Y = np.tanh(Y * .9) / .9; Y = limite(Y * (.95 / np.percentile(np.abs(Y), 99.93))); sf.write(OUT, Y, SR, subtype='PCM_16')
E_ = [round(20 * np.log10(np.sqrt((Y[int(t * SR):int((t + 2) * SR)] ** 2).mean()) + 1e-9), 1) for t in range(0, 80, 2)]; print('niveaux par 2 s', E_)
