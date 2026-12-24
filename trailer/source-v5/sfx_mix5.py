# Bruitages calés sur les événements de la page, voix, mixage final
import json, os, subprocess, sys, numpy as np
REPO = os.environ.get('REPO', os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..')); HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(HERE + '/aud', exist_ok=True)
exec(open(f'{REPO}/trailer/source/music.py').read().split('# ---------- 1. tension')[0].replace("json.load(open('timeline.json'))", "{'END': 113.4, 'DROP': 0, 'VERSE': 0, 'LOGO': 0}"))
from scipy.signal import butter, sosfilt
TL = json.load(open(f'{HERE}/page/timeline5.json')); E = json.load(open(f'{HERE}/events5.json'))['events']; rng = np.random.default_rng(5)
def bp(x, a, b): return sosfilt(butter(2, [a / (SR / 2), b / (SR / 2)], 'band', output='sos'), x)
def pop(): t = tt(.12); return np.sin(2 * np.pi * (900 - 500 * t / .12) * t) * np.exp(-t * 40) * .6
def shimmer(): t = tt(2.4); return sum(np.sin(2 * np.pi * f * t + f) for f in (2093, 2637, 3136, 4186)) * np.exp(-t * 1.5) * np.minimum(1, t / .3) * .12
def slash():
    t = tt(.5); n = rng.standard_normal(len(t)); o = np.zeros(len(t))
    for i in range(0, len(t), 600): fc = 1500 + 9000 * (i / len(t)); o[i:i+600] = hp(n[i:i+600], fc * .5)
    return o * np.sin(np.pi * t / .5) ** 2 * .7 + np.sin(2 * np.pi * np.cumsum(800 + 3000 * t / .5) / SR) * np.exp(-t * 6) * .15
def moto(d=2.6):
    t = tt(d); f = 70 + 55 * (1 - np.exp(-t * 1.6)) + 6 * np.sin(2 * np.pi * .7 * t); ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sign(np.sin(ph)) * .5 + np.sin(2 * ph) * .3 + np.sin(3 * ph) * .15
    return (lp(x * (.7 + .3 * np.sin(2 * np.pi * f * .5 * t)), 1400) + lp(rng.standard_normal(len(t)), 600) * .15) * np.minimum(1, t / .08) * np.clip((d - t) / .8, 0, 1) * .5
def siren(d=1.4, wail=True):
    t = tt(d); f = 760 + 420 * (.5 - .5 * np.cos(2 * np.pi * t / .87)) if wail else np.where((t * 1.6) % 1 < .5, 960, 770); x = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 2) * .5; return lp(x, 3200) * np.minimum(1, t / .1) * np.clip((d - t) / .35, 0, 1) * .42
def coin(): t = tt(.6); return (np.sin(2 * np.pi * 1975 * t) + np.sin(2 * np.pi * 2637 * t) * (t > .07)) * np.exp(-t * 7) * .35
def ring():  # vibreur + deux notes de marimba
    t = tt(.55); v = lp(np.sign(np.sin(2 * np.pi * 150 * t)), 500) * (np.sin(2 * np.pi * 26 * t) > -.3) * np.clip((.45 - t) / .05, 0, 1) * .22; a = pluck(1047, .5); b = pluck(1319, .4); v[:len(a)] += a[:len(v)] * .5; i = at(.13); v[i:i+len(b)] += b[:len(v) - i] * .5; return v
def tap(): t = tt(.06); return (np.sin(2 * np.pi * 1700 * t) * .5 + rng.standard_normal(len(t)) * .3) * np.exp(-t * 90)
def thunder():
    t = tt(4.0); n = rng.standard_normal(len(t)); e = np.exp(-t * 1.1) * (.55 + .45 * np.abs(lp(rng.standard_normal(len(t)), 3)) / .012).clip(0, 1.6); return np.tanh((lp(n, 160) * 6 * e + hp(lp(n, 3500), 500) * np.exp(-t * 7) * .9) * .9)
def fire():  # feu d'artifice : départ sifflé, éclatement, crépitement
    t = tt(2.2); o = lp(rng.standard_normal(len(t)), 420) * np.exp(-t * 5) * 3.0 + rng.standard_normal(len(t)) * np.exp(-t * 22) * .5
    for _ in range(70): i = at(rng.uniform(.25, 1.8)); k = tt(.012); o[i:i+len(k)] += rng.standard_normal(len(k)) * np.exp(-k * 400) * rng.uniform(.1, .45)
    return o * .7
def sheep():
    t = tt(.85); f = 330 * (1 + .035 * np.sign(np.sin(2 * np.pi * 9 * t))) * (1 - .12 * t); x = 2 * ((np.cumsum(f) / SR) % 1) - 1; x = bp(x, 650, 1100) * 1.4 + bp(x, 1500, 2300) * .9; return x * (.6 + .4 * np.sin(2 * np.pi * 9 * t)) * np.minimum(1, t / .05) * np.clip((.85 - t) / .25, 0, 1) * .8
def stamp(): h = hit(.9); return h * .8 + np.pad(bell(220, .9), (0, 0))[:len(h)] * .12
def kente():
    o = np.zeros(at(.7))
    for i in range(7): k = pluck([523, 587, 659, 784, 880, 1047, 1175][i], .2); j = at(i * .05); o[j:j+len(k)] += k[:len(o) - j] * .35
    w = whoosh(.6); o[:len(w)] += w * .7; return o
def star(i): return bell([1568, 1760, 1976, 2349, 2637][i], 1.4) * .5 + hp(whoosh(.35), 2500)[:at(.35)].sum() * 0
def put(s, t, g, pan=0.0): add(s, max(0, t), g, pan)
for e in E:
    n, g, t = e['n'], e['g'], e['t']
    if n == 'whoosh': put(whoosh(.5), t - .25, g * .6, .35 * np.sin(t * 7))
    elif n == 'zoom': put(whoosh(.45), t - .22, g * .6); put(hit(.6), t, g * .22)
    elif n == 'slash': put(slash(), t - .2, g * .6, .25)
    elif n == 'iris': put(whoosh(.7), t - .35, g * .55); put(shimmer(), t - .1, g * .5)
    elif n == 'light': put(shimmer(), t - .1, g * .9); put(whoosh(.9), t - .4, g * .35)
    elif n == 'kente': put(kente(), t - .25, g * .7)
    elif n == 'stamp': put(stamp(), t, g * .55)
    elif n == 'siren': put(siren(1.35), t, g * .55, -.25)
    elif n == 'siren2': put(siren(1.2, False), t, g * .3, .3)
    elif n.startswith('star'): put(star(int(n[4])), t, g * .3, (int(n[4]) - 2) * .3)
    elif n == 'rev': put(whoosh(.9, True), t, g * .5)
    elif n == 'boom': put(hit(1.8), t, g * .4)
    elif n == 'pop': put(pop(), t, g * .55)
    elif n == 'tap': put(tap(), t, g * .7)
    elif n == 'ring': put(ring(), t, g * .75)
    elif n == 'amen': put(bell(1047, 1.8), t, g * .35); put(bell(1568, 1.6), t + .09, g * .3)
    elif n == 'coin': put(coin(), t, g * .45, .15)
    elif n == 'thunder': put(thunder(), t, g * .6, -.15)
    elif n == 'fire': put(fire(), t, g * .45, .5 * np.sin(t * 9))
    elif n == 'choice': put(bell(784, 2.0), t, g * .45); put(tap(), t, .6)
    elif n == 'heart': put(heartbeat(), t, g * .95)
    elif n == 'sheep': put(sheep(), t, g * .35, -.3)
    elif n == 'moto': put(moto(), t - .1, g * .4, -.2)
    elif n == 'shimmer': put(shimmer(), t, g * .9)
# ambiances
def bed(a, b, f, g, fi=.6, fo=.6):
    d = b - a; t = tt(d); e = np.minimum(1, t / fi) * np.clip((d - t) / fo, 0, 1)
    for s in (-.7, .7): put(f(t) * e, a, g, s)
sea = lambda t: lp(rng.standard_normal(len(t)), 700) * (.45 + .55 * np.sin(2 * np.pi * t / 3.6 - 1) ** 2) * 2.4
rain = lambda t: hp(rng.standard_normal(len(t)), 1800) * .28 + lp(rng.standard_normal(len(t)), 500) * .5
def crowd(t):
    o = np.zeros(len(t))
    for fc, w, g in ((520, .25, 1), (900, .25, .8), (1500, .3, .5), (2600, .4, .25)): o += bp(rng.standard_normal(len(t)), fc * (1 - w), fc * (1 + w)) * g * (.75 + .25 * np.sin(2 * np.pi * (.4 + fc / 4000) * t + fc))
    return o
market = lambda t: crowd(t) * .7
bed(9.3, 11.5, sea, .2); bed(25.2, 29.0, sea, .2); bed(41.5, 45.9, sea, .13); bed(14.8, 18.2, market, .09, .3, .6); bed(45.9, 50.1, market, .03)
bed(50.2, 55.2, rain, .34, .05, .5); bed(54.8, 60.7, rain, .17, .5, .4); bed(74.2, 84.2, crowd, .17, .8, 1.2); bed(77.0, 80.0, crowd, .26, .08, 1.8); bed(69.6, 74.4, lambda t: np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 27 * t) > 0) * (np.sin(2 * np.pi * .9 * t) > .1) * .12, .12)
m = np.stack([L, R], 1); m = np.tanh(m); 
with wave.open(f'{HERE}/aud/sfx.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((m * 32767).astype('<i2').tobytes())
D = TL['END']; ins = []; fl = []
for i, v in enumerate(TL['lines'].values()):
    ins += ['-ss', str(v['ss']), '-to', str(v['to']), '-i', f"{HERE}/vo/{v['f']}.mp3"]; d = int(v['t'] * 1000); L_ = v['to'] - v['ss']; g_ = 1.45 if abs(v['t'] - 94.86) < .1 else 1; fl.append(f"[{i}:a]volume={g_},aresample=48000,aformat=channel_layouts=mono,afade=t=in:d=0.012,afade=t=out:st={L_ - .06:.3f}:d=0.06,adelay={d}[a{i}]")
n = len(TL['lines']); fl.append(''.join(f'[a{i}]' for i in range(n)) + f"amix=inputs={n}:normalize=0,apad=whole_dur={D},atrim=0:{D},highpass=f=70,equalizer=f=130:t=q:w=1:g=4,equalizer=f=3200:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=4:attack=4:release=90:makeup=3,aecho=0.8:0.5:45|90:0.10|0.06,pan=stereo|c0=c0|c1=c0[v]")
subprocess.run(['ffmpeg', '-y', '-v', 'error'] + ins + ['-filter_complex', ';'.join(fl), '-map', '[v]', '-ar', '48000', f'{HERE}/aud/voice.wav'], check=True)
GN = float(os.environ.get('GN', '0'))
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{HERE}/aud/voice.wav', '-i', f'{HERE}/aud/music.wav', '-i', f'{HERE}/aud/sfx.wav', '-filter_complex', f'[0:a]asplit=3[v1][v2][v3];[1:a]volume=1.1[m];[m][v2]sidechaincompress=threshold=0.014:ratio=8:attack=12:release=300[md];[2:a]volume=0.75[s0];[s0][v3]sidechaincompress=threshold=0.03:ratio=2.5:attack=10:release=200[s];[v1]volume=2.05[vv];[vv][md][s]amix=inputs=3:normalize=0,volume={GN}dB,aresample=192000,alimiter=limit=0.8:attack=2:release=60:level=disabled,aresample=48000[o]', '-map', '[o]', '-ar', '48000', f'{HERE}/aud/mix.wav'], check=True); print('mixage terminé')
