# Vérifie la hauteur réelle des échantillons (convention de nom d'octave) ; python -I hauteurs.py <racine>
import sys, os, re, numpy as np, soundfile as sf
R = sys.argv[1]; N = {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def midi(n): m = re.match(r'([A-G])(#|b)?(-?\d)', n); return 12 * (int(m[3]) + 1) + N[m[1]] + {'#':1,'b':-1,None:0}[m[2]]
def f0(x, sr, guess):
    x = x[int(.25*sr):int(.25*sr)+32768]; x = x - x.mean(); X = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1/sr); best = None
    for o in range(-24, 25):
        f = 440 * 2 ** ((guess + o - 69) / 12)
        if f < 25 or f > 5000: continue
        s = 0
        for c in np.linspace(-.5, .5, 21):
            g = f * 2 ** (c / 12); v = sum(np.interp(g * h, fr, X) / h ** .2 for h in range(1, 9) if g * h < sr / 2) - sum(np.interp(g * (h - .5), fr, X) for h in range(1, 6)); s = max(s, v)
            if best is None or v > best[0]: best = (v, o + c)
    return best[1]
for d in sys.argv[2:]:
    p = os.path.join(R, d); L = sorted(f for f in os.listdir(p) if f.lower().endswith('.wav')); L = L[:: max(1, len(L) // 7)][:7]; out = []
    for f in L:
        m = re.search(r'(?:_|^)([A-G](?:#|b)?-?\d)(?=_|\.|$)', f)
        if not m: out.append(f + ' ?'); continue
        x, sr = sf.read(os.path.join(p, f)); x = x.mean(1) if x.ndim > 1 else x; out.append(f"{m[1]}:{f0(x, sr, midi(m[1])):+.2f}")
    print(d, '|', len(os.listdir(p)), '|', ' '.join(out))
