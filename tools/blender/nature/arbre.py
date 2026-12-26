"""« Mon arbre » : un arbre qui grandit en cinq âges, neuf fruits (un par fruit de l'Esprit) et son petit jardin.
Sortie : assets/veg/arbre0..4.zv et jardin.zv (modèles), assets/ui/arbre*.webp et fruits.webp (images du téléphone).
    <python de Blender> arbre.py [modeles] [fruits] [images]   (tout par défaut)
"""
import bpy, sys
from plantes import *

# ---------- charpente : chaque branche se partage les points de la couronne ----------
def groupes(p, k, r):
    c = p[r.choice(len(p), k, replace=False)]
    for _ in range(9):
        q = np.argmin(((p[:, None] - c[None]) ** 2).sum(-1), 1); c = A([p[q == i].mean(0) if (q == i).any() else c[i] for i in range(k)])
    return [p[q == i] for i in range(k) if (q == i).any()]
def couronne_pts(r, n, R, H, y0): # dôme ample, plus dense vers l'extérieur
    d = r.normal(size=(n, 3)); d = nz(d); d[:, 1] = np.abs(d[:, 1]) * 1.25 - .34; d = nz(d); e = .62 + .38 * r.random(n) ** .6; bos = 1 + .13 * np.sin(d[:, 0] * 4.1 + 1) * np.cos(d[:, 2] * 3.7) + .08 * np.sin(d[:, 1] * 7 + d[:, 0] * 5)
    p = d * (e * bos)[:, None] * A([R, H, R]); p[:, 1] += y0; return p
ECORCE, ECLAIR, FV, FJ, FC, FS = lin('#6d5845'), lin('#9a8a72'), lin('#3f6b22'), lin('#7f9f35'), lin('#b8743c'), lin('#2f5220')
def lame(F, p, d, u, L, w, c, fl, N=5): # feuille de près : nervure claire, bords qui remontent, pointe qui tombe
    k0 = len(F.P); q = A(p, float); th = 0.
    for i in range(N + 1):
        t = i / N; dd = nz(d * math.cos(th) - Y * math.sin(th)); s = nz(np.cross(dd, u)); n = nz(np.cross(s, dd)); ww = w * (math.sin(math.pi * min(1, .1 + .9 * t) ** .82) ** .85 if t < 1 else .02); cc = c * (.82 + .3 * t); F.v(q - s * ww + n * ww * .38, nz(n + s * .6), cc, fl + .25 * t); F.v(q, n, mix(cc, FJ, .22), fl + .25 * t); F.v(q + s * ww + n * ww * .38, nz(n - s * .6), cc, fl + .25 * t); q = q + dd * L / N; th += .95 / N
    for i in range(N):
        for j in (0, 1): a = k0 + i * 3 + j; F.t(a, a + 1, a + 3); F.t(a + 1, a + 4, a + 3)
def feuille_m(F, p, d, u, L, w, c, fl, fin): # feuille de manguier : longue lame pliée sur sa nervure, qui retombe
    s = nz(np.cross(d, u)); n = nz(np.cross(s, d)); q = p + d * L * .5 + n * L * .05; b = p + d * L * .97 - Y * L * .2; cr = n * w * .42
    if fin: i = F.v(p, n, c * .8, fl * .5); F.v(q - s * w + cr, nz(n + s * .55), c, fl); F.v(q, n, c * 1.12, fl); F.v(q + s * w + cr, nz(n - s * .55), c, fl); F.v(b, nz(n + d * .3), c * 1.06, min(1, fl + .25)); F.t(i, i + 2, i + 1); F.t(i, i + 3, i + 2); F.t(i + 1, i + 2, i + 4); F.t(i + 2, i + 3, i + 4)
    else: i = F.v(p, n, c * .8, fl * .5); F.v(q - s * w * 1.1, n, c, fl); F.v(q + s * w * 1.1, n, c, fl); F.v(b, nz(n + d * .3), c * 1.06, min(1, fl + .25)); F.t(i, i + 2, i + 1); F.t(i + 1, i + 2, i + 3)
AGES = [(1.0, .02, .34, .4, .62, 15), (2.3, .05, .98, .74, 1.45, 64), (4.2, .125, 2.0, 1.25, 2.55, 200), (6.3, .23, 3.2, 1.9, 3.75, 420), (8.4, .39, 4.7, 2.65, 5.0, 640)] # hauteur, rayon du tronc, couronne (rayon, demi-hauteur, centre), bouquets
def arbre(age, loin=False):
    H, R0, R, HC, YC, n = AGES[age]; r = np.random.default_rng(77 + age); B, F = Maille(), Maille(); pts = couronne_pts(r, n, R * .93, HC * .95, YC); bouts = []; lg = R / 4.7
    def pousse(p, d, q, ra, niv):
        if len(q) <= (3 if age > 1 else 2) or niv > 7:
            for t in q: m = mix(p, t, .5) + d * .12 * np.linalg.norm(t - p) + r.normal(size=3) * .02; ra2 = max(.0045, ra * .5); (B.tube([p, m, t], lambda x: ra2 * (1 - .6 * x), 3 if age < 3 else 2, ECORCE * .9, mix(ECORCE, FV, .5), .1, .3) if not loin else None); bouts.append((t, nz(t - m)))
            return
        for g in groupes(q, min(len(q), 3 if niv < 1 and age > 0 else 2), r):
            c = g.mean(0); fin = niv > 2 and age > 1; f = (.4 if niv else .5) + .12 * r.random(); e = p + (c - p) * f; l = np.linalg.norm(e - p); rb = max(.006, ra * (len(g) / len(q)) ** .43); m1 = p + d * l * .36 + r.normal(size=3) * l * .035; m2 = mix(m1, e, .55) + Y * l * .05 + r.normal(size=3) * l * .035
            B.tube([p - d * ra * .3, m1, m2, e] if not fin else [p, mix(m1, m2, .5), e], lambda x, a=min(ra * .92, rb * 1.18) if niv else ra * 1.02, b=rb, u=1 if niv else .55: a + (b - a) * x ** u, (9, 7, 5, 3)[min(3, niv)] if not loin else 4 if niv < 2 else 3, ECORCE * (.92 + .16 * r.random()), ECORCE * (.95 + .2 * r.random()), .02 * niv, .02 * niv + .03, (2, .9)); pousse(e, nz(e - m2), g, rb, niv + 1)
    y0 = H * (.42, .3, .27, .25, .235)[age]; pied = A([[0, -.12, 0], [.012 * H, y0 * .3, .006 * H], [-.01 * H, y0 * .68, .012 * H], [.004 * H, y0, 0]]); co = (lambda t: R0 * (1 + 1.15 * (1 - min(1, t * 3.2)) ** 2.4) * (1 - .22 * t)); B.tube(pied, co, 12 if not loin else 6, ECORCE * .85, ECORCE, 0, .01, (3, 1.1))
    if age > 1: # contreforts des racines
        for k in range(6): a = k * 1.047 + .3 * r.random(); d = A([math.cos(a), 0, math.sin(a)]); l = R0 * (2.6 + 1.6 * r.random()); (B.tube([d * R0 * .5 + Y * R0 * 1.7, d * R0 * 1.25 + Y * R0 * .55, d * l - Y * .05], lambda x: R0 * (.42 - .3 * x), 5, ECORCE * .85, ECORCE * .75, 0, 0, (1, .9)) if not loin else None)
    B.boule(pied[-1] - Y * R0 * .1, R0 * .82, ECORCE, 9 if not loin else 5, 6 if not loin else 3); pousse(pied[-1], Y, pts, R0 * .8, 0); cen = A([0, YC - HC * .25, 0]); g = 1.32 if not loin else 2.35; pas = 1 if not loin else 3; L0 = (.15, .2, .235, .255, .27)[age] * g
    for k, (p, d) in enumerate(bouts):
        if k % pas: continue
        o = nz((p - cen) / A([R, HC, R])); ny = np.clip((p[1] - (YC - HC)) / (2 * HC), 0, 1); jeune = r.random() < .1 and ny > .45; c = mix(FS, FV, ny) if not jeune else mix(FC, FJ, r.random() * .8); c = c * (.8 + .42 * r.random()); c = mix(c, FJ, .3 * r.random() * ny); nf = (8 if age > 1 else 7) if not loin else 5; ax = nz(d * .7 + o * .75 + Y * .1); a = nz(np.cross(ax, [.3, .2, .9])); b = np.cross(ax, a); q0 = r.random() * 6.28
        for i in range(nf):
            q = q0 + i * 2.39996; e = .25 + .95 * (i / nf) + .15 * r.random(); f = nz(ax * math.cos(e) + (a * math.cos(q) + b * math.sin(q)) * math.sin(e) - Y * .22); (lame if age < 2 and not loin else feuille_m)(F, p - ax * .02 * i, f, nz(ax + Y * .4 + o * .3), L0 * (.75 + .45 * r.random()), L0 * (.155 if age < 2 else .125), c * (.88 + .24 * r.random()), .34 + .2 * ny, *([4 if age else 6] if age < 2 and not loin else [not loin]))
    F.fin(); B.fin(); B.C = B.C * (.9 + .1 * np.sin(B.P[:, 1] * 9 / max(.4, R0 * 6)))[:, None]; F.N = nz(F.N * .5 + nz((F.P - cen) / A([R, HC, R]) ** 1.) * .62 + A([0, .12, 0])); T = A([p for p, _ in bouts]); return B, F, T
def reunis(ms):
    m = Maille(); m.fin(); k = 0; T = []; [T.append(q.T + sum(len(x.P) for x in ms[:i])) for i, q in enumerate(ms)]; m.P, m.N, m.U, m.C, m.W = [np.concatenate([getattr(q, a) for q in ms]) for a in 'PNUCW']; m.T = np.concatenate(T); return m
def eclaire(B, F, dist, n): # ombre commune : les branches se cachent sous le feuillage
    m = reunis([B, F]); ombre(m, dist, n, .3, True, .8); k = len(B.P); B.C, F.C = m.C[:k], m.C[k:]
def ancres(T, age): # 45 points où pendent les fruits (9 sortes x 5), les plus visibles d'abord : bas et dehors
    H, _, R, HC, YC, _n = AGES[age]; o = np.hypot(T[:, 0], T[:, 2]) / R; y = (T[:, 1] - YC) / HC; s = o * 1.1 - np.abs(y + .25) * .75; ch = []; dmin = R * .62
    while len(ch) < 45:
        for i in np.argsort(-s):
            if len(ch) >= 45: break
            if all(np.linalg.norm(T[i] - c) > dmin for c in ch): ch.append(T[i] - Y * .06 + nz(T[i] * A([1, 0, 1])) * .05)
        dmin *= .82
        if dmin < 1e-3: ch += ch[:45 - len(ch)]
    m = Maille(); [m.v(p, Y, (1, 1, 1)) for p in ch[:45]]; m.t(0, 1, 2); return m.fin()

# ---------- neuf fruits, pendus par la tige à l'origine ----------
TIGE, FEU = lin('#5b4a2c'), lin('#3d6b24')
def rev(F, prof, seg, col, defo=lambda p, a, t: p, o=(0, 0, 0)): # corps de révolution : profil [(y, rayon)], couleur selon (angle, t)
    k0 = len(F.P); n = len(prof); pr = A(prof, float)
    for i in range(n):
        dy, dr = pr[min(i + 1, n - 1)] - pr[max(i - 1, 0)]
        for j in range(seg + 1): a = j / seg * 2 * math.pi; t = i / (n - 1); c, s = math.cos(a), math.sin(a); F.v(A(o) + defo(A([c * pr[i, 1], pr[i, 0], s * pr[i, 1]]), a, t), [-dy * c, dr, -dy * s] if abs(dy) + abs(dr) > 1e-9 else [0, 1 if i == 0 else -1, 0], col(a, t))
    for i in range(n - 1):
        for j in range(seg): a = k0 + i * (seg + 1) + j; b = a + seg + 1; F.t(a, a + 1, b); F.t(a + 1, b + 1, b)
def ovale(h, r, n, top=0., p1=1., p2=1.): # profil ovale du haut (y = -top) vers le bas
    return [(-top - h * (1 - math.cos(t)) / 2, r * math.sin(t) ** (p1 if t < math.pi / 2 else p2)) for t in np.linspace(.0, math.pi, n)]
def tige(F, l, r=.004): F.tube([[0, .03, 0], [.003, -l * .5, 0], [0, -l - .012, 0]], r, 5, TIGE)
def petite_feuille(F, a, L, w, y=0., c=FEU, tomb=.35):
    d = nz([math.cos(a), -tomb, math.sin(a)]); s = A([-math.sin(a), 0, math.cos(a)]); n = nz(np.cross(s, d)); n = n if n[1] > 0 else -n; k0 = len(F.P); N = 7
    for i in range(N): t = i / (N - 1); q = A([0, y, 0]) + d * L * t - Y * L * .3 * t * t; ww = w * math.sin(math.pi * min(1, .06 + .94 * t)) ** .8; cc = c * (.85 + .3 * t); F.v(q - s * ww + n * ww * .3, nz(n + s * .5), cc, .3); F.v(q, n, cc * 1.2, .3); F.v(q + s * ww + n * ww * .3, nz(n - s * .5), cc, .3)
    for i in range(N - 1):
        for j in (0, 1): a_ = k0 + i * 3 + j; F.t(a_, a_ + 3, a_ + 1); F.t(a_ + 1, a_ + 3, a_ + 4)
def fruit(k, f=1): # f : finesse (1 jeu, 3 image)
    F = Maille(); r = np.random.default_rng(5); sg = 10 * f + 2; n = 7 * f + 1
    if k == 'amour': # mangue
        tige(F, .06); v, j, ro = lin('#8fa53a'), lin('#f2a71f'), lin('#d8432b'); rev(F, ovale(.19, .067, n, .05, .8, .95), sg, lambda a, t: mix(mix(j, v, sst(.35, 0, t)), ro, .85 * sst(-.1, .9, math.cos(a - .6) * .75 + .35 - abs(t - .4))), lambda p, a, t: p + A([.03 * math.sin(math.pi * t) ** 1.2 * t, 0, 0]) + A([.016 * t * t, 0, 0])); petite_feuille(F, 2.4, .15, .02)
    elif k == 'joie': # orange
        tige(F, .035); rev(F, [(-.035, .006), (-.0345, .012)] + ovale(.142, .076, n, .033, .9, .9)[1:], sg, lambda a, t: lin('#f08a16') * (1 if t < .97 else .8)); petite_feuille(F, .8, .1, .026); petite_feuille(F, 2.9, .085, .022)
    elif k == 'paix': # rameau d'olivier
        F.tube([[0, .03, 0], [.012, -.08, .004], [-.004, -.2, 0]], .0045, 5, TIGE)
        for i in range(10): petite_feuille(F, i * 2.4, .085, .0085, -.02 - i * .018, mix(lin('#6f8a5a'), lin('#a9b795'), r.random() * .6), .75)
        for i in range(5): a = i * 2.5; y = -.05 - i * .03; q = A([math.cos(a) * .035, y - .035, math.sin(a) * .035]); F.tube([[0, y, 0], q], .002, 4, TIGE); rev(F, ovale(.048, .0165, n, 0), max(8, sg // 2), lambda a, t, c=mix(lin('#6b7c2c'), lin('#3a2b3f'), r.random() * .75): c, o=q)
    elif k == 'patience': # régime de dattes
        for i in range(13):
            a = i * 2.39996; e = .012 + .05 * math.sqrt(i / 13); y = -.09 - .1 * r.random(); q = A([math.cos(a) * e, y, math.sin(a) * e]); F.tube([[0, .03, 0], [q[0] * .5, y * .5, q[2] * .5], q], .0028, 4, lin('#c08a35')); rev(F, ovale(.062, .0155, n, 0, .75, .75), max(8, sg // 2), lambda a, t, c=mix(lin('#7a3b16'), lin('#b8722a'), r.random()): mix(lin('#d9a24a'), c, sst(0, .22, t)), o=q)
    elif k == 'bonte': # papaye
        tige(F, .04, .007); j, v = lin('#f3a01c'), lin('#7f9b36'); rev(F, [(-.035 - .25 * t, .062 * math.sin(math.pi * t ** 1.35) ** .72 * (.72 + .4 * t)) for t in np.linspace(0, 1, n + 2)], sg, lambda a, t: mix(v, j, sst(.05, .75, t + .12 * math.sin(a * 2 + 1))), lambda p, a, t: p * A([1 + .035 * math.cos(5 * a), 1, 1 + .035 * math.cos(5 * a)]))
    elif k == 'benignite': # grenade ouverte
        tige(F, .035); rg, ob, gr = lin('#b3202c'), lin('#e0b27a'), lin('#c4102e'); fe = lambda a: abs(((a - .9 + math.pi) % (2 * math.pi)) - math.pi)
        rev(F, ovale(.145, .078, n + 2, .033, .75, .8), sg + 6, lambda a, t: mix(mix(rg, lin('#d9663a'), .35 * (.5 + .5 * math.sin(a * 3 + t * 5))), ob, .9 if fe(a) < .3 + .1 * math.sin(math.pi * t) and .2 < t < .85 and fe(a) > .16 else 0), lambda p, a, t: p * A([1, 1, 1]) if not (fe(a) < .36 and .2 < t < .85) else p * A([.8, 1, .8]))
        for i in range(38 if f > 1 else 14): a = .9 + (r.random() - .5) * .62; t = .24 + .56 * r.random(); y = -.033 - .145 * t; ra = .0665 * math.sin(math.pi * t) ** .75 + .003; F.boule([math.cos(a) * ra, y, math.sin(a) * ra], .0072, gr * (.7 + .6 * r.random()), 4 + 2 * f, 3 + f)
        for i in range(6): a = i * 1.047; d = A([math.cos(a), 0, math.sin(a)]); s = A([-d[2], 0, d[0]]); b = A([0, -.172, 0]); i0 = F.v(b + d * .012 - s * .009, d, rg * .9); F.v(b + d * .012 + s * .009, d, rg * .9); F.v(b + d * .026 - Y * .026, d, ob * .8); F.t(i0, i0 + 1, i0 + 2)
    elif k == 'fidelite': # figue
        v, p_ = lin('#6d8a3e'), lin('#4a2350'); tige(F, .02, .006); rev(F, [(-.02 - .158 * t, .056 * (math.sin(math.pi * t ** 1.75) ** .92) + .008 * (1 - t)) for t in np.linspace(0, 1, n + 3)], sg + 8, lambda a, t: mix(v, p_, sst(.02, .42, t)) * (1 + .28 * math.cos(9 * a) * math.sin(math.pi * t)), lambda q, a, t: q * A([1 + .02 * math.cos(9 * a), 1, 1 + .02 * math.cos(9 * a)])); petite_feuille(F, 2.75, .12, .036)
    elif k == 'douceur': # grappe de raisin
        F.tube([[0, .03, 0], [0, -.2, 0]], .004, 5, TIGE); i = 0
        for ni in range(8):
            t = ni / 7; R = .058 * (1 - t) ** .75 + .001; m = max(1, int(round(R / .0145)) + (3 if ni < 5 else 0)); 
            for j in range(m): a = j / m * 6.283 + ni * .9; F.boule([math.cos(a) * R, -.035 - t * .17 + (r.random() - .5) * .006, math.sin(a) * R], .0175 * (.92 + .16 * r.random()), mix(lin('#5a2a6e'), lin('#8a3f7d'), r.random()) * (.85 + .3 * r.random()), 5 + 3 * f, 4 + 2 * f)
        petite_feuille(F, .4, .1, .042); petite_feuille(F, 2.6, .09, .038)
    else: # citron
        tige(F, .035); rev(F, [(-.035 - .17 * t, .05 * math.sin(math.pi * min(1, max(0, (t - .04) / .88))) ** .78 + (.0115 if .0 < t < 1 else 0)) for t in np.linspace(0, 1, n + 3)], sg, lambda a, t: mix(lin('#f2d32b'), lin('#a9c02e'), .55 * sst(.25, 0, t) + .35 * sst(.93, 1, t))); petite_feuille(F, 2.2, .1, .026)
    return F.fin()
FRUITS = ['amour', 'joie', 'paix', 'patience', 'bonte', 'benignite', 'fidelite', 'douceur', 'temperance']

# ---------- le jardin ----------
def jardin():
    r = np.random.default_rng(3); P = {}; pie = Maille() # pierres blanchies à la chaux
    for k in range(26): a = k / 26 * 6.283; q = A([math.cos(a) * 2.15, .06, math.sin(a) * 2.15]); g = 1 + .3 * r.random(); pie.boule(q, (.15 * g, .115 * g), lin('#e6e1d4') * (.8 + .2 * r.random()), 7, 5, nz(Y + r.normal(size=3) * .15))
    pie.fin(); ombre(pie, .5, 16, .5); P['pierres'] = pie
    ban = Maille(); bois = lin('#8a6038') # banc rond autour du tronc
    for k in range(8):
        a0, a1 = (k + .02) / 8 * 6.283, (k + .98) / 8 * 6.283
        for (ri, re) in ((1.0, 1.13), (1.15, 1.28), (1.3, 1.43)):
            c = bois * (.8 + .4 * r.random()); q = [A([math.cos(a) * R, y, math.sin(a) * R]) for y in (.46, .42) for (a, R) in ((a0, ri), (a1, ri), (a1, re), (a0, re))]
            for f, nn in (((0, 1, 2, 3), Y), ((4, 7, 6, 5), -Y), ((3, 2, 6, 7), A([math.cos((a0 + a1) / 2), 0, math.sin((a0 + a1) / 2)])), ((1, 0, 4, 5), -A([math.cos((a0 + a1) / 2), 0, math.sin((a0 + a1) / 2)]))): i = [ban.v(q[j], nn, c, 0, (.1 * (j % 2), .1 * (j // 2))) for j in f]; ban.t(i[0], i[2], i[1]); ban.t(i[0], i[3], i[2])
        d = A([math.cos(a0), 0, math.sin(a0)]); [ban.tube([d * R_ - Y * .05, d * R_ + Y * .44], .035, 6, bois * .7) for R_ in (1.06, 1.37)]
    ban.fin(); ombre(ban, .6, 16, .45); P['banc'] = ban
    fl = Maille(); cols = [lin(h) for h in ('#e8416b', '#f4b52a', '#f2ede2', '#a64ac9', '#ee6a35')] # plate-bande
    for k in range(120):
        a = r.random() * 6.283; R = 1.62 + .42 * r.random(); b = A([math.cos(a) * R, 0, math.sin(a) * R]); h = .14 + .2 * r.random(); t = b + A([(r.random() - .5) * .08, h, (r.random() - .5) * .08]); fl.tube([b, t], .004, 3, FEU * .8, FEU, 0, .5); c = cols[int(r.random() * 5)] * (.8 + .3 * r.random()); n0 = nz(Y + r.normal(size=3) * .35); u = nz(np.cross(n0, [.3, .1, .9])); w = np.cross(n0, u)
        for i in range(5): q = i * 1.2566; d = u * math.cos(q) + w * math.sin(q); s = np.cross(n0, d); i0 = fl.v(t, n0, cols[1] * .9, .5); fl.v(t + d * .03 - s * .017 + n0 * .008, n0, c, .55); fl.v(t + d * .052 + n0 * .004, n0, c, .6); fl.v(t + d * .03 + s * .017 + n0 * .008, n0, c, .55); fl.t(i0, i0 + 1, i0 + 2); fl.t(i0, i0 + 2, i0 + 3)
        for i in range(3): q = r.random() * 6.28; d = nz([math.cos(q), .7, math.sin(q)]); s = A([-math.sin(q), 0, math.cos(q)]); i0 = fl.v(b, Y, FEU * .6, 0); L = .1 + .08 * r.random(); fl.v(b + d * L * .55 - s * .017, Y, FEU, .2); fl.v(b + d * L, Y, FEU * 1.2, .35); fl.v(b + d * L * .55 + s * .017, Y, FEU, .2); fl.t(i0, i0 + 1, i0 + 2); fl.t(i0, i0 + 2, i0 + 3)
    P['fleurs'] = fl.fin()
    j = Maille(); te = lin('#a2552f'); rev(j, [(.62, .0), (.62, .07), (.6, .1), (.555, .083), (.5, .1), (.42, .2), (.3, .255), (.16, .235), (.05, .16), (.0, .13), (.0, 0)], 18, lambda a, t: te * (.8 + .25 * math.sin(a * 2 + t * 9) * .5 + (.12 if .32 < t < .4 else 0))); j.fin(); ombre(j, .5, 16, .5); P['jarre'] = j # canari d'eau
    c = Maille(); cl = lin('#b98b4c'); rev(c, [(.0, .0), (.012, .05), (.045, .085), (.085, .1), (.085, .092), (.05, .076), (.018, .04), (.012, 0)], 16, lambda a, t: cl * (1 if t < .5 else .75)); c.tube([[.08, .07, 0], [.2, .12, 0], [.34, .13, 0]], lambda t: .013 - .004 * t, 6, cl * .9); P['calebasse'] = c.fin()
    s = Maille(); b1 = lin('#7a5330'); [s.tube([[x, -.1, 0], [x, 1.05, 0]], .035, 7, b1) for x in (-.42, .42)]; q = [A([x, y, z]) for z in (.03, -.03) for (x, y) in ((-.58, .52), (.58, .5), (.6, 1.0), (-.57, 1.02))]; [(lambda i: (s.t(i[0], i[1], i[2]), s.t(i[0], i[2], i[3])))([s.v(q[m], nn, b1 * 1.25, 0, u) for m, u in zip(f, ((0, 0), (1, 0), (1, 1), (0, 1)))]) for f, nn in (((0, 1, 2, 3), [0, 0, 1]), ((5, 4, 7, 6), [0, 0, -1]), ((3, 2, 6, 7), Y), ((1, 5, 6, 2), [1, 0, 0]), ((4, 0, 3, 7), [-1, 0, 0]), ((4, 5, 1, 0), -Y))]; P['pancarte'] = s.fin()
    p = Maille(); v = lin('#c9a227'); br = lin('#8c6b3a'); rev(p, [(.0, .13), (.02, .17), (.09, .2), (.16, .215), (.17, .205), (.09, .185), (.03, .15), (.02, 0)], 20, lambda a, t: br * (.75 + .35 * (math.sin(a * 20) * math.sin(t * 40) > 0))); p.tube([[-.2, .15, 0], [-.13, .34, 0], [0, .4, 0], [.13, .34, 0], [.2, .15, 0]], .011, 6, br); p.fin(); ombre(p, .3, 14, .5); P['panier'] = p
    e = Maille(); [e.v([math.cos(a) * .2, .5, math.sin(a) * .2], Y, (.02, .05, .06)) for a in np.linspace(0, 6.283, 15)[:-1]]; [e.t(0, i + 1, i) for i in range(1, 13)]; e.fin(); e.P[:, 0] *= .5; e.P[:, 2] *= .5; e.P[:, 1] = .585; P['eau'] = e
    return P

# ---------- images du téléphone ----------
def cadre(o, d, f):
    def g(c, co): c.lens = f; co.location = (o[0], -o[2], o[1]); co.rotation_euler = (Vector((d[0], -d[2], d[1])) - co.location).to_track_quat('-Z', 'Y').to_euler()
    return g
def studio(m, sortie, w, h, cad, fruit_=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; me = bpy.data.meshes.new('p'); me.from_pydata([(p[0], -p[2], p[1]) for p in m.P], [], m.T.tolist()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.clip(m.C, 0, 1), np.ones((len(m.C), 1))], 1).ravel()); me.shade_smooth(); ob = bpy.data.objects.new('p', me); sc.collection.objects.link(ob)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; nt.links.new(at.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .3 if fruit_ else .55
    if fruit_: bs.inputs['Subsurface Weight'].default_value = .25; bs.inputs['Subsurface Radius'].default_value = (.02, .008, .004); bs.inputs['Coat Weight'].default_value = .35; bs.inputs['Coat Roughness'].default_value = .12; no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 260; bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .06; bu.inputs['Distance'].default_value = .002; nt.links.new(no.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], bs.inputs['Normal'])
    me.materials.append(mt); c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; cad(c, co); wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (.6, .72, .95, 1); bg.inputs[1].default_value = .55 if fruit_ else .8
    if fruit_:
        for (x, y, z, en, t, col) in ((.5, .35, .55, 5.6, .3, (1, .93, .82)), (-.55, .1, .35, 2.2, .4, (.75, .87, 1)), (-.1, .45, -.6, 3.2, .3, (1, .85, .6))): l = bpy.data.lights.new('l', 'AREA'); l.energy = en; l.size = t; l.color = col; lo = bpy.data.objects.new('l', l); lo.location = (x, -z, y - .1); lo.rotation_euler = (Vector((0, 0, -.11)) - lo.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(lo)
    else: l = bpy.data.lights.new('s', 'SUN'); l.energy = 5; l.angle = .02; l.color = (1, .88, .7); lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.85, .15, .75); sc.collection.objects.link(lo)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 56 if fruit_ else 40; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = sortie; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; bpy.ops.render.render(write_still=True)

if __name__ == '__main__':
    import time; t0 = time.time(); q = sys.argv[1:] or ['modeles', 'fruits', 'images']; tmp = os.environ.get('TMPDIR', '/tmp') + '/arbre_'
    if 'modeles' in q:
        P = {}
        for a in range(5):
            B, F, T = arbre(a); eclaire(B, F, AGES[a][2] * .9, 16 if a > 2 else 24); P[f'bois{a}0'], P[f'feu{a}0'] = B, F; P[f'anc{a}'] = ancres(T, a); B, F, _ = arbre(a, True); eclaire(B, F, AGES[a][2] * .9, 14); P[f'bois{a}1'], P[f'feu{a}1'] = B, F; print('âge', a, len(P[f'feu{a}0'].T) + len(P[f'bois{a}0'].T), '/', len(F.T) + len(B.T), 'triangles', round(time.time() - t0, 1), 's', flush=True)
        for k in FRUITS: P['f_' + k] = fruit(k)
        P.update(jardin()); J = {n: m for n, m in P.items() if n[:3] not in ('boi', 'feu', 'anc')}; print('jardin.zv', ecrire(J, RACINE + '/assets/veg/jardin.zv') >> 10, 'Ko', *(f'arbre{a}.zv {ecrire({n: P[n + str(a) + z] for n, z in (("bois", "0"), ("feu", "0"), ("anc", ""), )} | {"boisL": P[f"bois{a}1"], "feuL": P[f"feu{a}1"]}, RACINE + f"/assets/veg/arbre{a}.zv") >> 10} Ko' for a in range(5)), round(time.time() - t0, 1), 's'); print(' '.join(f'{n}:{len(m.T)}' for n, m in P.items() if n[:3] not in ('boi', 'feu', 'anc')))
    if 'fruits' in q:
        for i, k in enumerate(FRUITS): m = fruit(k, 3); lo, hi = m.P[:, 1].min(), .02; c = (lo + hi) / 2; e = max(hi - lo, .19); studio(m, f'{tmp}{i}.png', 192, 192, cadre((.12, c + .05, e * 3.6), (0, c, 0), 118)); print(k, round(time.time() - t0, 1), 's', flush=True)
    if 'images' in q:
        for a in range(5): B, F, T = arbre(a); eclaire(B, F, AGES[a][2] * .9, 12); H = max(F.P[:, 1].max(), F.P[:, 0].ptp() * .96) * 1.03; studio(reunis([B, F]), f'{tmp}a{a}.png', 640, 640, cadre((0, H * .5, H * 2.6), (0, H * .5, 0), 82), False); print('image', a, round(time.time() - t0, 1), 's', flush=True)
