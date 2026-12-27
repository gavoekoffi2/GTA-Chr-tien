# monte6.py <L|P> sortie.mp4 [de a]  |  monte6.py <L|P> --images dossier t1,t2,…   : étalonnage, textes, impacts, assemblage
import sys, os, math, subprocess, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
cv2.setNumThreads(1); H0 = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H0 + '/son'); from lignes import MOTS, FIN
F = sys.argv[1]; L = F == 'L'; W, H = (1920, 1080) if L else (1080, 1920); FPS = 30; DUREE = 80.4; U = 1.0 if L else 1.0
pin = lambda v, a=0., b=1.: max(a, min(b, v)); ss = lambda a, b, v: (lambda u: u * u * (3 - 2 * u))(pin((v - a) / (b - a))) if b != a else float(v >= a); out3 = lambda u: 1 - (1 - pin(u)) ** 3; mix = lambda a, b, u: a + (b - a) * u
# ---------- la grille : (plan, début, fin, étalonnage, effet d'entrée)
PLANS = [('a0', 0, 2, 'nuit', ''), ('a1', 2, 4, 'nuit', ''), ('a2', 4, 6, 'nuit', ''), ('a3', 6, 8.5, 'nuit', ''), (None, 8.5, 10, 'nuit', ''), ('b1', 10, 14, 'lome', 'flash'), ('b2', 14, 15.5, 'soleil', 'file'), ('b3', 15.5, 17, 'marche', 'file'), ('b4', 17, 19, 'soleil', 'file'), ('b5', 19, 20, 'neon', ''), ('b6', 20, 21, 'soleil', 'file'),
  ('v1', 21, 21.5, 'soleil', 'flash'), ('v2', 21.5, 22, 'soleil', 'flash'), ('v3', 22, 22.5, 'soir', 'flash'), ('v4', 22.5, 23, 'neon', 'flash'), ('v5', 23, 23.5, 'soir', 'flash'), ('v6', 23.5, 24, 'pluie', 'flash'), ('c1', 24, 26, 'nuit', ''), ('c2', 26, 28, 'nuit', ''), ('c3', 28, 31, 'aube', ''), ('c4', 31, 33, 'pluie', ''), ('c5', 33, 34.5, 'soleil', 'file'), ('c6', 34.5, 36, 'marche', 'file'),
  ('d1', 36, 38.5, 'houle', ''), ('d2', 38.5, 40, 'tempete', ''), ('d3', 40, 42, 'tempete', ''), ('d4', 42, 47, 'calme', 'blanc'), ('d5', 47, 50, 'aurore', 'fondu'), ('e1', 50, 52, 'choeur', 'flash'), ('e2', 52, 53, 'voixor', ''), ('e3', 53, 55, 'soleil', 'file'), ('e4', 55, 58, 'aurore', 'flash'), ('e5', 58, 59.5, 'soleil', 'file'), ('e6', 59.5, 61, 'marche', 'file'), ('e7', 61, 63, 'soir', 'file'), ('e8', 63, 64, 'gloire', 'flash'), ('e9', 64, 68, 'nuitor', ''), ('f1', 68, 75.5, 'gloire', 'flash'), ('g1', 75.5, 80.5, 'marche', 'noir')]
if not L: PLANS[1:3] = [('a1', 2, 3.5, 'nuit', ''), ('a2', 3.5, 6, 'nuit', '')] # en vertical, la moto sort plus vite du cadre
# ---------- étalonnages : exposition, contraste, saturation, teinte des ombres, teinte des lumières, noir relevé
G = {'voixor': (.34, .30, 1.08, (-.002, .000, .014), (.020, .010, -.012), .004), 'houle': (.10, .40, .80, (-.026, .008, .046), (-.050, -.036, -.022), .005), 'nuit': (.24, .32, .92, (-.034, .012, .062), (.026, .012, -.026), .006), 'lome': (-.14, .40, 1.14, (-.006, .004, .022), (.026, .012, -.018), .003), 'choeur': (-.16, .20, 1.06, (-.002, .000, .014), (.016, .008, -.010), .004), 'aurore': (-.34, .42, 1.10, (-.004, .002, .016), (.022, .008, -.014), .004), 'soleil': (.05, .30, 1.13, (-.004, .004, .018), (.030, .014, -.022), .004), 'marche': (.16, .24, 1.10, (.004, .002, .008), (.024, .010, -.014), .004), 'neon': (.55, .26, 1.12, (-.006, .000, .024), (.016, .006, -.006), .004), 'soir': (.08, .26, 1.10, (.004, -.002, .022), (.036, .010, -.030), .004), 'pluie': (.02, .30, .86, (-.014, .006, .030), (-.004, .004, .012), .006), 'aube': (.10, .26, 1.02, (-.010, .004, .024), (.026, .012, -.018), .004), 'tempete': (.34, .34, .58, (-.026, .008, .050), (-.012, .010, .030), .006), 'calme': (.08, .18, 1.10, (.000, .002, .012), (.030, .014, -.012), .004), 'gloire': (.12, .26, 1.10, (-.002, .000, .014), (.026, .012, -.014), .004), 'nuitor': (.42, .28, 1.02, (-.010, .006, .032), (.034, .016, -.026), .006)}
def lut(ev, c, sat, so, lu, noir, n=33):
    b, g, r = np.meshgrid(*[np.linspace(0, 1, n)] * 3, indexing='ij'); x = np.stack([r, g, b], -1); x = np.clip(x ** 2.2 * 2 ** ev, 0, 4); x = np.where(x > .6, .6 + .4 * (1 - np.exp(-(x - .6) / .4)), x) ** (1 / 2.2); s = x * x * (3 - 2 * x); x = x + c * (s - x)
    y = (x * [.2126, .7152, .0722]).sum(-1, keepdims=True); w = np.clip(1 - y * 1.7, 0, 1) ** 1.2; v = np.clip(y * 1.5 - .4, 0, 1); x = x + np.array(so) * w * (1 - np.exp(-y * 18)) + np.array(lu) * v; y = (x * [.2126, .7152, .0722]).sum(-1, keepdims=True); x = y + (x - y) * sat; x = noir + x * (1 - noir); return ImageFilter.Color3DLUT(n, np.clip(x, 0, 1).reshape(-1, 3).astype(np.float32).ravel().tolist())
LUT = {k: lut(*v) for k, v in G.items()}
# ---------- impacts (instant, force) : secousse, coup de zoom
IMP = [(7.0, .7), (10.0, 1.6), (20.375, .8)] + [(19 + .25 * i, .35) for i in range(4)] + [(21 + .5 * i, .7) for i in range(6)] + [(28.5 + .5 * i, 1.25) for i in range(4)] + [(36.78, .9), (37.87, .9), (39.22, .9), (41.07, .6), (50, .6), (55, .5), (58.78, .7), (68, .8)] + [(68.5 + .257 * i, .22) for i in range(8)]
def secousse(t):
    dx = dy = a = z = 0.
    for ti, f in IMP:
        u = t - ti
        if 0 <= u < .7: e = f * math.exp(-u * 9); dx += e * 11 * math.sin(u * 71 + ti); dy += e * 13 * math.cos(u * 83 + ti * 2); a += e * .0032 * math.sin(u * 59 + ti); z += .028 * f * math.exp(-u * 11)
    if 36 <= t < 42: dx += 4 * math.sin(t * 6.1) + 2 * math.sin(t * 13.7); dy += 4 * math.sin(t * 7.3 + 1); a += .0022 * math.sin(t * 5.3)
    return dx, dy, a, z
# ---------- bandes noires de cinéma : elles s'ouvrent sur Lomé, se referment sur la tempête, disparaissent dans le silence
BM = int((H - W / 2.39) / 2) if L else 236
def barre(t):
    if t < 10: return BM
    if t < 10.6: u = (t - 10) / .6; return int(BM * (1 - out3(u)))
    if t < 35.6: return 0
    if t < 36.5: return int(BM * ss(35.6, 36.5, t))
    if t < 42: return BM
    if t < 43.6: return int(BM * (1 - ss(42.0, 43.6, t)))
    return 0
# ---------- lecture des images filmées (ou des essais, en attendant)
_c = {}
def brut(p, i):
    d = f'{H0}/raw/{F}_{p}'
    if os.path.isdir(d):
        n = _c.get(p) or len([f for f in os.listdir(d) if f.endswith('.jpg')]); _c[p] = n
        if n: im = cv2.imread(f'{d}/{min(i, n - 1):04d}.jpg'); return im, i >= n
    for k in (1, 0, 2):
        f = f'{H0}/pv/{F}_{p}_{k}.jpg'
        if os.path.exists(f): return cv2.imread(f), False
    return np.full((900, 1600, 3) if L else (1600, 900, 3), 26, np.uint8), False
# ---------- lettres
SS = 2; _pol = {}; P_ = {'A': 'anton', 'B': 'barlow6', 'C': 'barlow7', 'S': 'serif-i'}
def pol(n, px): k = (n, px); _pol[k] = _pol.get(k) or ImageFont.truetype(f'{H0}/polices/{P_[n]}.ttf', px); return _pol[k]
_gl = {}
def glyphe(n, px, c):
    k = (n, px, c)
    if k not in _gl: f = pol(n, px); m = px // 5; w = int(f.getlength(c)) + 2 * m; h = int(px * 1.62); im = Image.new('L', (w, h)); ImageDraw.Draw(im).text((m, int(px * 1.22)), c, font=f, fill=255, anchor='ls'); _gl[k] = (np.asarray(im, np.float32) / 255, m, int(px * 1.22), f.getlength(c))
    return _gl[k]
def larg(n, px, s, esp): f = pol(n, px); return f.getlength(s) + esp * px * max(0, len(s) - 1)
def pose(M, n, px, s, cx, y, ech=1., esp=0., al=None, dy=None, flou=0): # une ligne, centrée en cx, ligne de base y ; al(i) = opacité de la lettre i
    PX = int(px * SS); w = larg(n, PX, s, esp) / SS * ech; x = cx - w / 2; f = pol(n, PX); pre = ''
    for i, c in enumerate(s):
        a = 1. if al is None else al(i); u = f.getlength(s[:i + 1]) - f.getlength(c) + esp * PX * i
        if a > .003 and c != ' ':
            g, m, b, _ = glyphe(n, PX, c); k = ech / SS; ox = x + (u - m) * k; oy = y - b * k + (0 if dy is None else dy(i)); x0, y0 = int(math.floor(ox)), int(math.floor(oy)); gw, gh = int(g.shape[1] * k) + 3, int(g.shape[0] * k) + 3; A = np.float32([[k, 0, ox - x0], [0, k, oy - y0]])
            q = cv2.warpAffine(g, A, (gw, gh), flags=cv2.INTER_AREA if k < .5 else cv2.INTER_LINEAR); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(W, x0 + gw), min(H, y0 + gh)
            if X1 > X0 and Y1 > Y0: r = M[Y0:Y1, X0:X1]; np.maximum(r, q[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] * a, out=r)
    return w
OR, BL = np.float32([58, 190, 255]) / 255, np.float32([238, 247, 252]) / 255 # BGR
class Couche:
    def __init__(s): s.m = {}
    def __call__(s, nom): return s.m.setdefault(nom, np.zeros((H, W), np.float32))
def narre(C, n, t, blocs, y, px, esp=.05, fin=None, police='A', or_=(), grossit=.035, sortie=.28, avance=.06): # phrase dite par la voix : chaque mot arrive avec le son
    M = MOTS[n]; t0 = M[0][1] - avance; t1 = fin if fin is not None else FIN[n]
    if not (t0 - .05 <= t <= t1 + .01): return
    k = 1 + grossit * (t - t0) / max(.6, t1 - t0); s_ = 1 - ss(t1 - sortie, t1, t); lignes = blocs; mi = 0; pas = px * 1.16
    for li, lg in enumerate(lignes):
        mots = lg.split(' '); yy = y + (li - (len(lignes) - 1) / 2) * pas * k; full = [' '.join(mots)][0]; T = []; idx = []
        for w in mots: T += [M[min(mi, len(M) - 1)][1] - avance] * (len(w) + 1); idx += [mi] * (len(w) + 1); mi += 1
        al = lambda i, T=T: out3((t - T[i]) / .16) * s_; dy = lambda i, T=T: (1 - out3((t - T[i]) / .26)) * px * .22
        for nom, garde in (('blanc', lambda i: idx[i] not in or_), ('or', lambda i: idx[i] in or_)):
            if any(garde(i) for i in range(len(full))): pose(C(nom), police, px, full, W / 2, yy, k, esp, lambda i, g=garde: al(i) if g(i) else 0, dy)
def coup(C, txt, t, t0, t1, y, px, nom='blanc', esp=.0, police='A'): # mot qui frappe
    if not (t0 <= t < t1): return
    u = t - t0; k = 1 + .5 * math.exp(-u * 26) + .03 * u; ls = txt.split('|')
    for i, s in enumerate(ls): pose(C(nom), police, px, s, W / 2, y + (i - (len(ls) - 1) / 2) * px * 1.12, k, esp, lambda _: out3(u / .07))
def petit(C, txt, t, t0, t1, y, px, nom='or', esp=.30, police='B', x=None): 
    if t0 <= t < t1: pose(C(nom), police, px, txt, W / 2 if x is None else x, y, 1, esp + .05 * (t - t0), lambda i: out3((t - t0 - i * .012) / .35) * (1 - ss(t1 - .25, t1, t)))
def textes(t):
    C = Couche(); y = H * (.795 if L else .70); p = 92 if L else 108
    narre(C, 'vie', t, ['TOUTE TA VIE…'], y if L else H * .70, p, fin=2.0); narre(C, 'autres', t, ['TU AS JOUÉ DANS LES VILLES', 'DES AUTRES.'] if L else ['TU AS JOUÉ', 'DANS LES VILLES', 'DES AUTRES.'], (H * .77 if L else H * .70), 80 if L else 104, fin=6.0, or_=(6, 7), sortie=.12)
    narre(C, 'auj', t, ["AUJOURD'HUI…".replace("'", '’')], y if L else H * .70, p, fin=8.42, sortie=.16)
    if 8.5 <= t < 10:
        M = MOTS['cheztoi']; u = t - M[0][1]; k = 1 + .05 * max(0, u); a = out3((t - M[0][1] + .05) / .2); pose(C('blanc'), 'A', 74 if L else 92, 'TU JOUES', W / 2, H * .5 - (86 if L else 100), k, .12, lambda i: a); q = M[2][1] - .06
        if t >= q: v = t - q; z = 1 + .45 * math.exp(-v * 20) + .10 * v + .9 * max(0, (t - 9.78) / .22) ** 3; pose(C('or'), 'A', 250 if L else 260, 'CHEZ TOI.', W / 2, H * .5 + (190 if L else 190), z, .01, lambda i: out3(v / .06))
    yb = H * (.885 if L else .74); pb = 210 if L else 236
    coup(C, 'TA RUE.', t, 14.08, 15.42, yb, pb); coup(C, 'TON MARCHÉ.', t, 15.58, 16.92, yb, pb if L else 178); coup(C, 'TA MER.', t, 17.08, 18.95, yb, pb); coup(C, 'TON STYLE.', t, 19.0, 19.95, yb, pb, 'or'); coup(C, 'TON STADE.', t, 20.0, 20.95, yb, pb)
    petit(C, '7 VILLES', t, 21.0, 24.0, H * (.955 if L else .79), 58 if L else 70, 'blanc', .5, 'C')
    narre(C, 'ailleurs', t, ['AILLEURS, ON PREND LA VILLE.'] if L else ['AILLEURS,', 'ON PREND', 'LA VILLE.'], H * (.90 if L else .71), 92 if L else 116, fin=26.0, sortie=.08); narre(C, 'ici', t, ['ICI…'], H * (.27 if L else .27), 150 if L else 190, fin=28.0, sortie=.06)
    narre(C, 'releve', t, ['ON LA RELÈVE.'], H * (.94 if L else .80), 100 if L else 128, fin=30.95, or_=(2,), sortie=.12)
    narre(C, 'tempetes', t, ['IL Y AURA DES TEMPÊTES.'] if L else ['IL Y AURA', 'DES TEMPÊTES.'], H * (.29 if L else .30), 92 if L else 118, fin=38.45, sortie=.15)
    if 42.9 <= t < 46.9: a = ss(42.9, 43.8, t) * (1 - ss(46.3, 46.9, t)); k = 1 + .02 * (t - 42.9); pose(C('blanc'), 'S', 104 if L else 104, '« Silence ! Tais-toi ! »', W / 2, H * (.30 if L else .285), k, .0, lambda i: a * out3((t - 42.9 - i * .035) / .5)); petit(C, 'MARC 4:39', t, 44.0, 46.9, H * (.365 if L else .325), 40 if L else 46, 'or', .34, 'C')
    narre(C, 'seul', t, ['MAIS TU NE SERAS JAMAIS SEUL.'] if L else ['MAIS TU NE SERAS', 'JAMAIS SEUL.'], H * (.92 if L else .78), 92 if L else 112, fin=49.95, or_=(4, 5), sortie=.12)
    narre(C, 'lumiere', t, ['SOIS LA LUMIÈRE…'], H * (.90 if L else .74), 112 if L else 124, fin=66.0, or_=(2,), sortie=.1); narre(C, 'taville', t, ['DE TA VILLE.'], H * (.90 if L else .74), 112 if L else 150, fin=67.95, or_=(1, 2), sortie=.12)
    narre(C, 'dispo', t, ['DISPONIBLE MAINTENANT'] if L else ['DISPONIBLE', 'MAINTENANT'], H * (.92 if L else .30), 92 if L else 150, fin=73.36, sortie=.06)
    narre(C, 'gratuit', t, ['GRATUIT.'], H * (.60 if L else .50), 330 if L else 300, fin=74.24, or_=(0,), sortie=.05, grossit=.05, esp=.01); narre(C, 'tel', t, ['SUR TON TÉLÉPHONE.'] if L else ['SUR TON', 'TÉLÉPHONE.'], H * (.57 if L else .50), 190 if L else 226, fin=75.5, sortie=.05, esp=.01)
    narre(C, 'cent', t, ['ET DE CENT.'], H * (.90 if L else .73), 150 if L else 176, fin=78.55, or_=(2,), sortie=.1); petit(C, 'LUC 15:4', t, 77.95, 78.55, H * (.955 if L else .77), 38 if L else 46, 'blanc', .34, 'C')
    coup(C, 'TU L’AVAIS VUE ?', t, 78.95, 80.4, H * (.90 if L else .73), 150 if L else 158)
    return C.m
# ---------- grain, vignette
rng = np.random.default_rng(4); GR = [cv2.GaussianBlur(rng.standard_normal((H + 64, W + 64)).astype(np.float32), (0, 0), .75) for _ in range(2)]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); VIG = 1 - .30 * np.clip((((xx / W - .5) * (1.75 if L else 1.35)) ** 2 + ((yy / H - .5) * (1.35 if L else 1.75)) ** 2) - .28, 0, 1); VIG = VIG[..., None]
DEG = {p: (1 - f * np.clip(1 - np.abs(np.linspace(0, 1, H) - c) / w, 0, 1) ** 1.0)[:, None, None].astype(np.float32) for p, f, c, w in (('d4', .34, .16, .42), ('d5', .20, .20, .5), ('e4', .16, .2, .5))} # filtre dégradé
BR = rng.random((46, 5)) # braises de la carte de fin
FILE = {i: p for i, p in enumerate(PLANS)}
def image(t):
    k = next((i for i, p in enumerate(PLANS) if p[1] - 1e-6 <= t < p[2] - 1e-6), len(PLANS) - 1); p, a, b, g, fx = PLANS[k]; n = int(round((t - a) * FPS)); dx, dy, an, zo = secousse(t)
    if p is None: x = np.zeros((H, W, 3), np.float32)
    else:
        im, fige = brut(p, n); h0, w0 = im.shape[:2]; e = W / w0 * (1.012 + zo + (.0 if p not in ('f1',) else 0)); c, s = math.cos(an) * e, math.sin(an) * e; suiv = PLANS[k + 1][4] if k + 1 < len(PLANS) else ''; fl = 0; sens = 1 if k % 2 else -1; r = int(round((b - t) * FPS))
        if fx == 'file' and n < 4: fl = [150, 92, 44, 14][n]; dx += sens * [210, 96, 34, 8][n]
        elif suiv == 'file' and r <= 3: fl = {1: 130, 2: 66, 3: 22}.get(r, 0); dx -= sens * {1: 150, 2: 52, 3: 14}.get(r, 0) * -1
        A = np.float32([[c, -s, W / 2 + dx - c * w0 / 2 + s * h0 / 2], [s, c, H / 2 + dy - s * w0 / 2 - c * h0 / 2]]); x = cv2.warpAffine(im, A, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        if fl: x = cv2.blur(x, (fl | 1, 1))
        x = np.asarray(Image.fromarray(x[..., ::-1]).filter(LUT[g]))[..., ::-1].astype(np.float32) / 255
        if not fl: x += (x - cv2.GaussianBlur(x, (0, 0), 1.5)) * .42
        # halo doux et traînée horizontale des lumières
        q = cv2.resize(x, (W // 4, H // 4), interpolation=cv2.INTER_AREA); y = q.max(-1); m = np.clip((y - .80) / .20, 0, 1)[..., None] * q; h1 = cv2.GaussianBlur(m, (0, 0), 9); hal = h1 * [.55, .75, 1.0] * .22
        if g in ('nuit', 'neon', 'gloire', 'nuitor', 'tempete'): hal = hal + cv2.blur(cv2.blur(np.clip((y - .90) / .10, 0, 1)[..., None] * q, (161, 1)), (61, 3)) * ([1.0, .72, .42] if g != 'gloire' else [.45, .75, 1.0]) * .55
        hal = hal * (1 - .85 * ss(.38, .62, float(q.mean()))) * (.45 if g in ('choeur', 'aurore') else 1) * ((.22 if L else .3) if p == 'v4' else 1); x += cv2.resize(hal.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
        x *= VIG
        if p in ('d4', 'd5', 'e4'): x *= DEG[p]
    # carte de fin : l'image s'assombrit et se floute derrière les textes
    if p == 'f1' and t > 72.9:
        u = ss(72.9, 73.4, t); fz = cv2.GaussianBlur(cv2.resize(x, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 1 + 7 * u); x = x * (1 - u) + cv2.resize(fz, (W, H), interpolation=cv2.INTER_CUBIC) * u * .40
        for q in BR: X = int((q[0] + .03 * math.sin(t * 1.3 + q[2] * 9)) * W); Y = int(((q[1] - (t - 72) * (.05 + .10 * q[2])) % 1.05) * H); R = int(2 + 5 * q[3]); cv2.circle(x, (X, Y), R, (np.float32([.25, .62, 1.0]) * u * (.35 + .65 * abs(math.sin(t * 3 + q[4] * 9)))).tolist(), -1, cv2.LINE_AA)
    if p == 'd5' and n < 10: x = x * (n / 10) + image_plan('d4', 150 + n, 'calme') * (1 - n / 10)
    # textes : ombre portée large, lueur dorée, puis les lettres
    for nom, m in textes(t).items():
        pt = cv2.resize(m, (W // 4, H // 4), interpolation=cv2.INTER_AREA); om = cv2.resize(cv2.GaussianBlur(pt, (0, 0), 11) * 1.1 + cv2.GaussianBlur(pt, (0, 0), 3) * .8, (W, H), interpolation=cv2.INTER_LINEAR); x *= (1 - np.clip(om, 0, 1) * .62)[..., None]
        if nom == 'or': x += (cv2.resize(cv2.GaussianBlur(pt, (0, 0), 14), (W, H), interpolation=cv2.INTER_LINEAR) * .42)[..., None] * OR
        c = OR if nom == 'or' else BL; x = x * (1 - m[..., None]) + c * m[..., None]
    if fx == 'flash' and n < 5: x += [.85, .42, .2, .09, .03][n]
    if fx == 'blanc': x += max(0, 1.25 * math.exp(-(t - a) * 2.6) - .02)
    if fx == 'noir' and n < 8: x *= n / 8
    B = barre(t)
    if B > 0: x[:B] = 0; x[H - B:] = 0
    if B > 0 and p is not None: # le texte reste lisible même sur la bande
        pass
    i, j = rng.integers(0, 64, 2) if False else ((int(t * 30) * 37) % 64, (int(t * 30) * 53) % 64); lum = x.mean(-1, keepdims=True); x += GR[int(t * 30) % 2][j:j + H, i:i + W, None] * (.020 * (1 - np.clip(lum, 0, 1) * .6)) * (1 if p else .4)
    if t > 80.05: x *= max(0, 1 - (t - 80.05) / .3)
    return (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)
def image_plan(p, n, g): im, _ = brut(p, n); x = cv2.resize(im, (W, H), interpolation=cv2.INTER_CUBIC); return np.asarray(Image.fromarray(x[..., ::-1]).filter(LUT[g]))[..., ::-1].astype(np.float32) / 255
if __name__ == '__main__':
    if sys.argv[2] == '--images':
        d = sys.argv[3]; os.makedirs(d, exist_ok=True)
        for q in sys.argv[4].split(','): cv2.imwrite(f'{d}/{F}_{float(q):06.2f}.jpg', image(float(q)), [cv2.IMWRITE_JPEG_QUALITY, 90])
    else:
        a, b = (float(sys.argv[3]), float(sys.argv[4])) if len(sys.argv) > 4 else (0, DUREE); f0, f1 = round(a * FPS), round(b * FPS); ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-threads', '1', sys.argv[2]], stdin=subprocess.PIPE)
        for i in range(f0, f1): ff.stdin.write(image(i / FPS).tobytes())
        ff.stdin.close(); ff.wait(); print('fini', sys.argv[2], f1 - f0)
