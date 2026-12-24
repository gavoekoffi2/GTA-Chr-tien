# Musique de la vidéo v5 : « Kumasi Groove » + « Thaxted » (Kevin MacLeod, CC BY 4.0) montés sur la grille, plus couches originales (numpy)
import json, os, subprocess, numpy as np
REPO = os.environ.get('REPO', os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..')); HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(HERE + '/aud', exist_ok=True)
src = open(f'{REPO}/trailer/source/music.py').read().split('# ---------- 1. tension')[0].replace("json.load(open('timeline.json'))", "{'END': 113.4, 'DROP': 0, 'VERSE': 0, 'LOGO': 0}"); exec(src)
from scipy.signal import butter, sosfilt
TL = json.load(open(f'{HERE}/page/timeline5.json')); B = TL['BEAT']; BAR = 4 * B; D1, D2 = TL['D1'], TL['D2']
def load(n, rate=1.0):
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{REPO}/assets/music/{n}.mp3', '-af', f'aresample=48000,asetrate={int(48000 * rate)},aresample=48000', '-ac', '2', '-f', 'f32le', '-']), np.float32).reshape(-1, 2).astype(float); return x
K = load('kumasi'); H = load('thaxted', 2 ** (2 / 12)); OFF = 0.036
def filt(x, kind, fc): return sosfilt(butter(4, fc / (SR / 2), kind, output='sos'), x, axis=0)
def place(x, t, g=1.0, a=0.01, r=0.05):
    n = len(x); e = np.ones(n); na, nr = max(1, at(a)), max(1, at(r)); e[:na] *= np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr) ** 1.5; add(x * e[:, None] * g, t)
def kum(bar, t0, t1, g=1.0, f=None, a=0.01, r=0.06): # bar : mesure du morceau placée sur t0
    s = at(bar * BAR + OFF); x = K[s:s + at(t1 - t0)]; place(filt(x, *f) if f else x, t0, g * 1.9, a, r)
def ch(ns, fn, t, d, g, **k): s = fn([note(n) for n in ns], d, **k); add(s, t, g, -.25); add(np.roll(s, at(.011)), t, g, .25)
G_, D_, Em, C_ = [55, 59, 62, 67], [54, 57, 62, 69], [52, 55, 59, 67], [48, 55, 60, 64]
# 1. ouverture : bourdon, silence sur « Ici… », cinq cloches
ch([38, 45], pad, 0.5, 6.0, .9, bright=260, a=2.5, r=.35); 
for i in range(6): add(heartbeat(), 2.6 + i * .62, .35 + i * .06)
add(riser(1.2), 5.12, .16); ch([74, 81], pad, 6.6, 3.0, .25, bright=2400, a=1.6, r=.8)
for i, n in enumerate([67, 71, 74, 76, 79]): add(bell(note(n), 2.6), 8.04 + .16 * i, .34, (i - 2) * .3); add(bell(note(n + 12), 2.0), 8.04 + .16 * i, .12, (2 - i) * .3)
add(riser(1.5), 7.6, .3); add(boom(3.2, 49), 9.16, .62)
# 2. Lomé s'éveille
ch(G_, choir, 9.2, 5.2, .5, a=.2, r=1.2); ch(D_, choir, 13.8, 2.6, .34, a=.5, r=.9); ch(C_, choir, 15.98, 4.4, .4, a=.6, r=1)
t0 = D1 - 6 * BAR; kum(8, t0, 22.02, .8, a=.6, r=.03); 
for k in range(24):
    t = t0 + k * B
    if t > 14.8 and t < 21.9: add(kick(), t, .3 if k % 2 == 0 else .16)
for i in range(6): add(shaker(), 21.0 + i * B / 4, .8)
add(riser(1.6), D1 - 1.62, .3)
# 3. le jeu : pleine énergie
add(hit(2.2), D1, .8); add(boom(2.4, 49), D1, .4); kum(32, D1, 25.42, 1.0); kum(32 + (25.42 - D1) / BAR, 25.42, 28.94, .62, ('low', 2600), a=.12, r=.12); ch(C_, choir, 25.4, 2.6, .34, a=.5, r=.8); ch(G_, choir, 27.4, 2.2, .4, a=.4, r=.8)
kum(32 + (28.94 - D1) / BAR, 28.94, 41.5, .92, a=.05, r=.3)
for k in range(0, 5): add(kick(), D1 + k * B, .6); add(clap(), D1 + (k + .5) * B, .22, .3 if k % 2 else -.3)
kum(32 + (41.45 - D1) / BAR, 41.45, 45.9, .6, ('low', 520), a=.3, r=.3); ch(G_, choir, 41.5, 4.0, .5, a=.8, r=1.2); ch([43, 50], pad, 41.5, 4.2, .4, bright=400, a=.8, r=1)
# 4. la voisine
t0 = D1 + 11 * BAR
for k, n in enumerate([67, 71, 74, 79, 78, 74, 71, 74, 67, 72, 76, 79, 76, 72, 71, 67]): add(pluck(note(n), .8), 46.05 + k * B / 2, .28, .4 * np.sin(k))
ch(C_, pad, 45.9, 4.4, .55, bright=1100, a=.6, r=.7); add(riser(1.0), 49.2, .22)
# 5. la grande pluie
add(boom(3.5, 36.7), 50.2, .5); ch([38, 45, 50, 53], pad, 50.2, 5.0, .85, bright=520, a=.3, r=.7)
for k, g in [(0, .6), (1.5, .35), (2, .5), (3, .55), (3.5, .35), (4, .65), (5.5, .4), (6, .55), (6.5, .4), (7, .6), (7.5, .45), (8, .75)]: add(hit(.9), 50.2 + k * B, g * .5, .3 * np.sin(k * 3))
# 6. Kokou : presque rien, puis le choix
ch([50, 57], pad, 55.2, 5.2, .2, bright=700, a=1.6, r=.5)
for t, n in [(56.4, 74), (58.0, 72), (59.3, 69)]: add(bell(note(n), 3.0), t, .13)
add(riser(.7), 59.95, .3); ch(G_ + [71, 74], choir, 60.5, 3.6, .85, a=.12, r=1.3); ch(C_, choir, 63.4, 2.2, .3, a=.4, r=.8); ch([43, 55, 62], pad, 60.5, 3.2, .7, bright=1500, a=.1, r=1)
# 7. la ville se relève
t1 = D1 + 18 * BAR; kum(64, t1, 69.5, .9, a=.25, r=.35)
for k in range(4, 14): add(kick(), t1 + k * B, .4); add(clap(), t1 + (k + 1) * B, .16) if k % 2 == 0 else None
# 8. la nuit s'allume
ch(Em, pad, 69.5, 3.0, .55, bright=700, a=.5, r=.8); ch(C_, pad, 72.0, 3.0, .7, bright=1500, a=.5, r=.6); ch(C_, choir, 72.0, 3.0, .5, a=.8, r=.6); q = 0
for k in range(int((74.3 - 69.9) / (B / 4))): q = k / 32; add(pluck(note([64, 67, 71, 76, 72, 76, 79, 84][(k // 4) % 4 + (4 if k > 16 else 0)] + (12 if k % 4 == 2 else 0)), .5), 69.9 + k * B / 4, .08 + .15 * q, .6 * np.sin(k * 1.7))
ch(D_, choir, 74.35, 2.6, .55, a=.4, r=.15); add(riser(2.6), D2 - 2.75, .5)
for k in range(5): add(clap(), D2 - 5 * B + k * B, .5); add(kick(), D2 - 5 * B + k * B, .5)
for k in range(12): add(clap(), D2 - 2 * B + k * B / 8, .12 + .03 * k)
# 9. « … chante » : la fête
add(hit(3.0), D2, 1.0); add(boom(3.4, 49), D2, .65); kum(64, D2, 88.95, 1.0, a=.004, r=.5); ch(G_ + [74], choir, D2, 3.6, .7, a=.03, r=.6); ch([48, 60, 64, 67, 72], choir, D2 + 8 * B, 2.6, .55, a=.05, r=.5)
for k in range(21):
    add(kick(), D2 + k * B, .62)
    if k % 2: add(clap(), D2 + k * B, .34, .1)
    for j in range(4): add(shaker(), D2 + (k + j / 4) * B, .35 + .25 * (j == 2), .4)
# 10. hymne final : le tutti de Thaxted tombe sur le logo
LG = TL['lines']['B9']['words'][0][1]; tut = 25.36 / 2 ** (2 / 12); s0 = 88.55; x = H[at(tut - (LG - s0)):at(tut + (113.4 - LG))]; tm = np.arange(len(x)) / SR + s0; x = x * np.interp(tm, [s0, LG - .3, LG, LG + 2.6, LG + 2.95, LG + 3.9, LG + 4.3, 110.2, 110.9, 113.4], [.5, .8, .38, .38, 1.15, 1.15, .32, .32, 1.1, 1.1])[:, None]; place(x, s0, 1.3, a=.8, r=1.9)
add(riser(1.4), LG - 1.42, .4); add(hit(1.6), LG - .22, .8); add(boom(1.6, 49), LG - .24, .3); add(hit(3.0), LG + 2.75, .7)
m = np.stack([L, R], 1); m = np.tanh(m / 1.5) * 1.3; pk = np.abs(m).max(); m = m / pk * .9
with wave.open(f'{HERE}/aud/music.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype('<i2').tobytes())
print('musique', round(pk, 2), ' '.join(f'{k}:{np.sqrt((m[at(k):at(k+3)]**2).mean()):.2f}' for k in range(0, 112, 3)))
