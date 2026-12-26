"""Plantes de la ville, modélisées par le code dans Blender : cocotiers (chaque foliole est une vraie lame),
bananiers, papayers, buissons, herbes hautes. Sortie : assets/veg/plantes.zv + textures des versions lointaines.
    <python de Blender> plantes.py [dossier d'images de contrôle]
"""
import bpy, sys, os, math, json, gzip, struct
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
A = np.array; ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.normpath(ICI + '/../../..'); Y = A([0., 1, 0])
def nz(v): v = A(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def lin(h): c = A([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mix(a, b, t): return A(a) * (1 - t) + A(b) * t
def sst(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

class Maille:
    """sommets : position, normale, uv, couleur linéaire, souplesse au vent"""
    def __init__(s): s.P, s.N, s.U, s.C, s.W, s.T = [], [], [], [], [], []
    def v(s, p, n, c, w=0., u=(0, 0)): s.P.append(A(p, float)); s.N.append(nz(n)); s.U.append(u); s.C.append(A(c, float)); s.W.append(w); return len(s.P) - 1
    def t(s, *i): s.T.append(i)
    def tube(s, pts, ray, seg, c0, c1=None, w0=0., w1=0., uv=(2, 1.6), plat=1.):
        pts = A(pts, float); n = len(pts); c1 = c0 if c1 is None else c1; ref = nz([.31, .2, .93]); lg = 0; k0 = len(s.P)
        for i in range(n):
            d = nz(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); a = nz(np.cross(d, ref)); b = np.cross(d, a); q = i / (n - 1); r = ray(q) if callable(ray) else ray
            if i: lg += np.linalg.norm(pts[i] - pts[i - 1])
            for j in range(seg + 1): g = j / seg * 2 * math.pi; m = a * math.cos(g) + b * math.sin(g) * plat; s.v(pts[i] + m * r, m, mix(c0, c1, q), w0 + (w1 - w0) * q, (j / seg * uv[0], lg / uv[1]))
        for i in range(n - 1):
            for j in range(seg): a = k0 + i * (seg + 1) + j; b = a + seg + 1; s.t(a, a + 1, b); s.t(a + 1, b + 1, b)
    def boule(s, c, r, col, n=5, m=4, ax=Y, w=0.):
        ax = nz(ax); a = nz(np.cross(ax, [.3, .1, .9])); b = np.cross(ax, a); k0 = len(s.P); r = A(r, float) if np.ndim(r) else A([r, r, r])
        for i in range(m + 1):
            th = i / m * math.pi
            for j in range(n + 1): ph = j / n * 2 * math.pi; d = a * math.sin(th) * math.cos(ph) + b * math.sin(th) * math.sin(ph) + ax * math.cos(th); q = a * math.sin(th) * math.cos(ph) * r[0] + b * math.sin(th) * math.sin(ph) * r[0] + ax * math.cos(th) * r[1]; s.v(A(c) + q, d, A(col) * (.78 + .22 * math.cos(th)), w)
        for i in range(m):
            for j in range(n):
                a_ = k0 + i * (n + 1) + j; b_ = a_ + n + 1
                if i: s.t(a_, b_, a_ + 1)
                if i < m - 1: s.t(a_ + 1, b_, b_ + 1)
    def fin(s): s.P, s.N, s.U, s.C, s.W, s.T = map(A, (s.P, s.N, s.U, s.C, s.W, s.T)); s.T = s.T.astype(int); return s

def ombre(m, dist, n=22, bas=.35, sol=True, gam=1.):
    """occlusion du ciel par sommet, dans la couleur"""
    V, F = m.P.tolist(), m.T.tolist()
    if sol: b = len(V); V += [[-20, 0, -20], [20, 0, -20], [20, 0, 20], [-20, 0, 20]]; F += [[b, b + 2, b + 1], [b, b + 3, b + 2]]
    t = BVHTree.FromPolygons(V, F, epsilon=0.); i = np.arange(n) + .5; ph = i * 2.39996; r = np.sqrt(i / n); D = np.stack([r * np.cos(ph), np.sqrt(1 - r * r), r * np.sin(ph)], -1); D = nz(D + A([0, .25, 0])); o = np.zeros(len(m.P)) # le ciel : hémisphère du haut
    for j in range(len(m.P)):
        p = m.P[j]; h = 0.
        for d in D:
            q = t.ray_cast(Vector(p + d * .03), Vector(d), dist)
            if q[3] is not None: h += 1 - (q[3] / dist) ** 1.3 * .6
        o[j] = 1 - h / n
    m.C = m.C * (bas + (1 - bas) * np.clip(o, 0, 1) ** gam)[:, None]; return o

# ---------- cocotier ----------
VERT, JEUNE, VIEUX, MORT, BOUT = lin('#5d7a33'), lin('#8b9e45'), lin('#7c7d39'), lin('#8a6a44'), lin('#a69a57')
def palme(m, r, base, az, el, L, courbe, n, col, larg, lame, age, lg=1., segs=10, coeur=None, droit=False):
    """une palme : nervure + folioles ; lame = nombre de triangles par foliole (2 ou 3)"""
    d = A([math.cos(az), 0, math.sin(az)]); s = A([-d[2], 0, d[0]]); NS = 24; p = A(base, float); th = el; Pt, Fr = [], []; vir = (r.random() - .5) * .5
    for i in range(NS + 1):
        t = i / NS; f = d * math.cos(th) + Y * math.sin(th); u = -d * math.sin(th) + Y * math.cos(th); Pt.append(p); Fr.append((nz(f + s * vir * t), u)); p = p + Fr[-1][0] * L / NS; th -= courbe * (.3 + 1.4 * t) / NS
    def en(t): k = min(t * NS, NS - 1e-6); i = int(k); return mix(Pt[i], Pt[i + 1], k - i), nz(mix(Fr[i][0], Fr[i + 1][0], k - i)), nz(mix(Fr[i][1], Fr[i + 1][1], k - i))
    cr = mix(col, lin('#a5a35f'), .55); k0 = len(m.P) # nervure : ruban plié, épais au départ
    for i in range(segs + 1):
        t = i / segs; q, f, u = en(t); w = (.075 * (1 - t) ** 1.4 + .012) * (1 if lame == 3 else 1.3)
        for e, h in ((-1, .45), (0, 0), (1, .45)): m.v(q + s * e * w + u * h * w, u + s * e * .5, cr * (.8 if e else 1), .15 + t * t * .85)
    for i in range(segs):
        for e in (0, 1): a = k0 + i * 3 + e; m.t(a, a + 1, a + 3); m.t(a + 1, a + 4, a + 3)
    coeur = A(base) if coeur is None else coeur
    for i in range(n):
        for sg in (-1, 1):
            t = .2 + .785 * ((i + .5 + (r.random() - .5) * .5) / n); q, f, u = en(t); x = (t - .2) / .8; l = lg * (.34 + .66 * math.sin(math.pi * min(1, .16 + .78 * x ** .8)) ** .8) * (.9 + r.random() * .2); a = mix(1.32, .5, x ** 1.15); v = mix(.42, -.12, age) + (r.random() - .5) * .24
            dr = nz(f * math.cos(a) + (s * sg * math.cos(v) + u * math.sin(v)) * math.sin(a)); g = 0 if droit else (.55 + .75 * age) * (.75 + r.random() * .5)
            a1 = nz(dr - Y * g * .28); a2 = nz(dr - Y * g * (1.05 + .5 * r.random())); p1 = q + a1 * l * .46; p2 = p1 + a2 * l * .56; w = nz(f - dr * f.dot(dr)); tw = (r.random() - .5) * 1.1; nn = nz(np.cross(w, dr) * sg); nn = nn if nn.dot(u) > 0 else -nn; w = nz(w * math.cos(tw) + nn * math.sin(tw)); la = larg * (.8 + .4 * r.random()) * (1 - .35 * x)
            nb = nz(np.cross(w, a1)); nb = nb if nb.dot(u) > 0 else -nb; rad = nz(p1 - coeur + A([0, .5, 0])); N1 = nz(nb * .62 + rad * .5 + Y * .12); c = col * (.8 + r.random() * .42); cb = mix(c, BOUT, .28 + .4 * age * r.random()); f0 = .3 + .6 * t * t
            if lame == 3: i0 = m.v(q - w * la * .22, N1, c * .82, f0); m.v(q + w * la * .22, N1, c * .82, f0); m.v(p1 - w * la * .5, N1, c, f0 + .25); m.v(p1 + w * la * .5, N1, c, f0 + .25); m.v(p2, nz(N1 + a2 * .3), cb, f0 + .6); m.t(i0, i0 + 1, i0 + 2); m.t(i0 + 1, i0 + 3, i0 + 2); m.t(i0 + 2, i0 + 3, i0 + 4)
            else: i0 = m.v(q, N1, c * .82, f0); m.v(p1 - w * la * .5, N1, c, f0 + .25); m.v(p1 + w * la * .5, N1, c, f0 + .25); m.v(p2, N1, cb, f0 + .6); m.t(i0, i0 + 2, i0 + 1); m.t(i0 + 1, i0 + 2, i0 + 3)
    return en

def couronne(r, N): # (azimut, élévation, longueur, courbure, âge)
    out = []
    for k in range(N): q = k / (N - 1); out.append((k * 2.39996 + (r.random() - .5) * .35, mix(1.42, -.78, q ** .92) + (r.random() - .5) * .16, 4.7 * (.72 + .28 * min(1, q * 4)) * (.92 + r.random() * .16), mix(.75, 1.05, math.sin(q * 3.1)) + r.random() * .3, q))
    return out
def cocotier(gr, H, pench, N, ln):
    """trois niveaux de détail du même arbre"""
    r0 = np.random.default_rng(gr); az0 = 0.; S = r0.random() * 2
    tronc = lambda t: A([pench * t ** 1.7 + .12 * math.sin(t * 5 + S) * t, H * t, .22 * math.sin(t * 3.3 + S) * t]); ray = lambda t: .125 + .035 * (1 - t) + .17 * math.exp(-t * H / .62); tête = tronc(1.); out = []; cour = couronne(r0, N)
    for niv in range(3):
        r = np.random.default_rng(gr * 7 + 1); T, F = Maille(), Maille(); ns = (20, 7, 4)[niv]; ts = [0., .012, .03, .06] + list(np.linspace(.1, 1, ns - 3)) if niv == 0 else np.linspace(0, 1, ns); T.tube([tronc(t) - (A([0, .15, 0]) if t == 0 else 0) for t in ts], lambda q, ts=ts: ray(ts[int(round(q * (len(ts) - 1)))]), (10, 6, 4)[niv], lin('#ffffff'), None, 0, 1, (2, 1.5)); axe = nz(tronc(1.) - tronc(.93)); T.C *= 1
        if niv == 2: F2 = Maille(); lointain(F2, r, tête, cour, ln); out.append((T.fin(), F2.fin(), None)); continue
        n = (33, 14)[niv]
        for k, (az, el, L, cb, q) in enumerate(cour):
            if niv and k % 5 == 4: continue
            mort = q > .93; col = MORT * (.9 + r.random() * .3) if mort else mix(mix(JEUNE, VERT, min(1, q * 3.2)), VIEUX, max(0, q - .62) * 1.7) * (.88 + r.random() * .24); palme(F, r, tête + axe * (.12 - q * .34) + A([math.cos(az), 0, math.sin(az)]) * .08, az, el, L * ln, cb, int(n * (.55 if mort else 1)), col, (.074, .185)[niv], (3, 2)[niv], q, 1.02 * ln * (.8 if mort else 1), (9, 5)[niv], tête + A([0, .3, 0]))
        nx = (11, 5)[niv] # noix de coco en régimes
        for k in range(nx): a = (k % 3) * 2.1 + r.random() * .7; e = .2 + r.random() * .16; F.boule(tête + A([math.cos(a) * e, -.2 - r.random() * .34, math.sin(a) * e]), (.105 + r.random() * .02, .135), mix(lin('#8b9a3c'), lin('#c08a35'), r.random() * .8), (6, 5)[niv], (5, 3)[niv], [math.cos(a) * .5, 1, math.sin(a) * .5], .1)
        F.boule(tête + axe * .1, (.17, .5), lin('#7a5b3a'), 7, 4, axe, .05); F.fin(); ombre(F, 2.6, (22, 16)[niv], .3, False); F.C = np.clip(F.C, 0, 1); out.append((T.fin(), F, None))
    return out
def lointain(F, r, tête, cour, ln): # rubans texturés avec la palme cuite
    for k, (az, el, L, cb, q) in enumerate(cour):
        if k % 4 == 3 or q > .97: continue
        d = A([math.cos(az), 0, math.sin(az)]); s = A([-d[2], 0, d[0]]); p = A(tête, float); th = el; n = 3; k0 = len(F.P); L = L * ln * 1.03; o = .42 + .4 * max(0, min(1, (el + .7) / 1.7)); col = mix(A([.86, .92, .8]), A([.86, .72, .6]), q) * o
        for i in range(n + 1):
            t = i / n; u = -d * math.sin(th) + Y * math.cos(th)
            for e in (-1, 0, 1): b = p + s * e * .62 * ln + u * (-.72 * abs(e) * (.3 + q)) * ln; F.v(b, nz(u + s * e * .5 + A([0, .4, 0]) + nz(b - tête + A([0, .5, 0])) * .5), col * (.75 + .25 * t), t, ((e + 1) / 2, t))
            p = p + (d * math.cos(th) + Y * math.sin(th)) * L / n; th -= cb * (.3 + 1.4 * t) / n
        for i in range(n):
            for e in (0, 1): a = k0 + i * 3 + e; F.t(a, a + 1, a + 3); F.t(a + 1, a + 4, a + 3)

# ---------- bananier : feuilles déchirées par le vent ----------
def bananier(gr, niv):
    r = np.random.default_rng(gr); F = Maille(); nt = 4 if niv == 0 else 3; vf, vj, sec = lin('#5f8a2f'), lin('#93ad45'), lin('#94713f')
    for t in range(nt):
        a = t * 2.1 + r.random(); e = 0 if t == 0 else .35 + r.random() * .45; H = (2.5, 1.9, 1.5, 1.1)[t] * (.9 + r.random() * .2); b = A([math.cos(a) * e, 0, math.sin(a) * e]); ht = b + A([(r.random() - .5) * .3, H, (r.random() - .5) * .3]); F.tube([b - Y * .1, mix(b, ht, .5), ht], lambda q, H=H: (.13 - .07 * q) * (.6 + H * .16), 7 if niv == 0 else 5, lin('#8d8a4c') * .8, lin('#a4b05c'), 0, .15)
        nf = 8 if niv == 0 else 6
        for k in range(nf):
            q = k / (nf - 1); az = k * 2.4 + r.random() * .5; el = mix(1.38, -.15, q) + (r.random() - .5) * .2; L = (1.5 + H * .38) * (.85 + r.random() * .25); d = A([math.cos(az), 0, math.sin(az)]); s = A([-d[2], 0, d[0]]); mt = q > .93 and r.random() < .7; el = -.9 if mt else el; col = sec if mt else mix(vj, vf, min(1, q * 2)) * (.85 + r.random() * .3); p = ht.copy(); th = el; NS = 9 if niv == 0 else 4; pts, us = [], []
            for i in range(NS + 1): t_ = i / NS; pts.append(p); us.append(nz(-d * math.sin(th) + Y * math.cos(th))); p = p + (d * math.cos(th) + Y * math.sin(th)) * L / NS; th -= (1.5 + r.random() * .3) * (.25 + 1.2 * t_) / NS
            w = lambda t_: .29 * L / 2.2 * max(.02, math.sin(math.pi * min(1, max(0, (t_ - .13) / .87)) ** .72)) ** .55 * (1 if t_ > .12 else .12); fl = .3 + .5 * q
            for i in range(NS): # chaque aile est coupée en lanières qui retombent
                t0, t1 = i / NS, (i + 1) / NS
                for sg in (-1, 1):
                    gap = (.12 + r.random() * .3) / NS if niv == 0 and t0 > .15 else 0; dr = .22 + r.random() * .55 + .3 * q; u0, u1 = us[i], us[i + 1]; A0, A1 = pts[i], pts[i + 1]; B0 = A0 + (s * sg * math.cos(dr) - u0 * math.sin(dr)) * w(t0 + .01); B1 = mix(A0, A1, 1 - gap * NS * .5) + (s * sg * math.cos(dr) - u1 * math.sin(dr)) * w(t1); n_ = nz(u0 * math.cos(dr) + s * sg * math.sin(dr) * .8 + Y * .3); c = col * (.86 + r.random() * .28); i0 = F.v(A0, nz(u0 + Y * .3), mix(c, lin('#b7bd6c'), .4), fl * t0); F.v(A1, nz(u1 + Y * .3), mix(c, lin('#b7bd6c'), .4), fl * t1); F.v(B0, n_, c, fl * t0 + .12); F.v(B1, n_, mix(c, sec, .18), fl * t1 + .12); F.t(i0, i0 + 1, i0 + 2); F.t(i0 + 1, i0 + 3, i0 + 2)
    if niv == 0: # un régime
        c = A([.32, 1.75, .1])
        for i in range(5):
            for j in range(7): a = j * .9 + i * .4; F.boule(c + A([math.cos(a) * .13, -i * .085, math.sin(a) * .13]), (.021, .075), lin('#86a13c'), 4, 3, [math.cos(a) * .7, 1, math.sin(a) * .7], .1)
    F.fin(); ombre(F, 1.6, 20 if niv == 0 else 14, .34); return F

# ---------- papayer ----------
def papayer(gr, niv):
    r = np.random.default_rng(gr); F = Maille(); H = 3.3 + r.random(); hb = A([.18, H, .1]); F.tube([[0, -.1, 0], [.03, H * .3, 0], [.1, H * .7, .05], hb], lambda q: .1 - .045 * q, 7 if niv == 0 else 5, lin('#8f8672'), lin('#8c9a62'), 0, .3); n = 17 if niv == 0 else 10; vf, vj = lin('#567c33'), lin('#8aa045')
    for k in range(n):
        q = k / (n - 1); az = k * 2.39996; el = mix(1.2, -.42, q); L = .55 + .5 * min(1, q * 2.5); d = A([math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el)]); b = hb - Y * q * .4; e = b + d * L; g = nz(A([math.cos(az), -.25 - .5 * q, math.sin(az)])); s = nz(np.cross(Y, g)); nn = nz(np.cross(g, s)); col = mix(vj, vf, min(1, q * 2.2)) * (.85 + r.random() * .3); fl = .35 + .3 * q
        if niv == 0: F.tube([b, e], .012, 3, lin('#a7b06a'), None, .2, fl)
        R = .42 * (.75 + .35 * min(1, q * 2)); c = F.v(e, nn, col * .8, fl); lob = 7 if niv == 0 else 5
        for i in range(lob): # feuille palmée : des lobes pointus
            a = mix(-2.35, 2.35, i / (lob - 1)); u = g * math.cos(a) + s * math.sin(a); v_ = -g * math.sin(a) + s * math.cos(a); l = R * (1 - .28 * abs(a) / 2.35) * (.9 + r.random() * .2); m_ = e + u * l * .55 + nn * .03; w = l * .2; i0 = F.v(m_ - v_ * w, nz(nn - v_ * .25), col, fl + .1); F.v(m_ + v_ * w, nz(nn + v_ * .25), col, fl + .1); F.v(e + u * l - Y * l * .22, nz(nn + u * .3), col * 1.12, fl + .25); F.t(c, i0 + 1, i0); F.t(i0, i0 + 1, i0 + 2)
    for k in range(9 if niv == 0 else 5): a = k * 1.9; F.boule(hb + A([math.cos(a) * .13, -.24 - (k // 3) * .17, math.sin(a) * .13]), (.075, .115), mix(lin('#6f8f35'), lin('#d9962f'), max(0, r.random() - .45)), 6, 4, [math.cos(a) * .3, 1, math.sin(a) * .3], .2)
    F.fin(); ombre(F, 1.4, 20 if niv == 0 else 12, .4); return F

# ---------- herbe haute (vraies lames), maïs, manioc ----------
def touffe(gr, n, H, R, seg):
    r = np.random.default_rng(gr); F = Maille()
    for k in range(n):
        a = r.random() * 6.283; e = R * math.sqrt(r.random()) * .5; h = H * (.45 + .6 * r.random()); d = A([math.cos(a), 0, math.sin(a)]); b = d * e; p = .25 + .85 * r.random(); s = nz(np.cross(Y, d) + d * (r.random() - .5)); w = .011 * (1 + H * .5) * (.8 + .5 * r.random()) * (1.3 if seg == 1 else 1); l = .7 + .5 * r.random(); c0, c1 = A([.34, .34, .34]) * l, A([1., 1., .96]) * l; m1 = b + Y * h * .55 + d * h * .16 * p; m2 = b + Y * h * (1 - .22 * p) + d * h * .55 * p; nn = nz(Y + d * .35)
        if seg == 1: i0 = F.v(b - s * w, nn, c0, 0); F.v(b + s * w, nn, c0, 0); F.v(m2, nn, c1, 1); F.t(i0, i0 + 1, i0 + 2)
        else: i0 = F.v(b - s * w * .7, nn, c0, 0); F.v(b + s * w * .7, nn, c0, 0); F.v(m1 - s * w, nn, mix(c0, c1, .6), .4); F.v(m1 + s * w, nn, mix(c0, c1, .6), .4); F.v(m2, nn, c1, 1); F.t(i0, i0 + 1, i0 + 2); F.t(i0 + 1, i0 + 3, i0 + 2); F.t(i0 + 2, i0 + 3, i0 + 4)
    return F.fin()
def mais(gr, niv):
    r = np.random.default_rng(gr); F = Maille(); H = 1.75; F.tube([[0, -.05, 0], [.02, H, .02]], lambda q: .017 - .008 * q, 4 if niv == 0 else 3, lin('#7f9a48'), lin('#a9a95c'), 0, .5)
    for k in range(8 if niv == 0 else 5):
        q = (k + .6) / (8 if niv == 0 else 5); az = k * 3.0 + r.random() * .5; d = A([math.cos(az), 0, math.sin(az)]); s = A([-d[2], 0, d[0]]); p = A([0, H * (.12 + .78 * q), 0]); th = 1.1; L = .85 * (1 - .3 * q); c = mix(lin('#6f8f35'), lin('#a79f52'), .7 * (1 - q)) * (.85 + r.random() * .3); NS = 4 if niv == 0 else 3; prev = None
        for i in range(NS + 1): t = i / NS; w = .042 * math.sin(math.pi * min(1, .12 + t * .88)) ** .6; n = nz(-d * math.sin(th) + Y * math.cos(th) + Y * .4); i0 = F.v(p - s * w, n, c, .2 + t * .6); F.v(p + s * w, n, c, .2 + t * .6); p = p + (d * math.cos(th) + Y * math.sin(th)) * L / NS; th -= 2.5 / NS; (F.t(prev, prev + 1, i0), F.t(prev + 1, i0 + 1, i0)) if prev is not None else None; prev = i0
    if niv == 0: [F.tube([[0, H * .97, 0], [math.cos(a) * .1, H + .24, math.sin(a) * .1]], .006, 3, lin('#c7b16a')) for a in (0, 1.6, 3.1, 4.7)]
    F.fin(); F.C *= (.45 + .55 * np.clip(F.P[:, 1] / 1.1, 0, 1))[:, None]; return F

# ---------- buisson : cartes de feuillage sur une masse irrégulière ----------
def buisson(gr, n, R, H, taille, creux=.55):
    r = np.random.default_rng(gr); F = Maille(); bos = [(A([(r.random() - .5) * R * (1.15 if k < 3 else .6), H * ((.2, .26, .22, .5, .58)[k] + r.random() * .1), (r.random() - .5) * R * (1.15 if k < 3 else .6)]), .6 + r.random() * .4) for k in range(5)]
    for k in range(n):
        c, e = bos[k % 5]; d = nz(r.normal(size=3)); d[1] = abs(d[1]) * 1.5 - .8; d = nz(d); p = c + d * A([R * .62, H * .5, R * .62]) * e * (creux + (1 - creux) * r.random()); p[1] = max(.05 + .1 * r.random(), p[1]); a = nz(np.cross(d + r.normal(size=3) * .45, Y + r.normal(size=3) * .2)); b = nz(np.cross(d + r.normal(size=3) * .3, a)); q = r.random() * 6.283; a, b = a * math.cos(q) + b * math.sin(q), b * math.cos(q) - a * math.sin(q); t = taille * (.75 + r.random() * .5) / 2; N = nz(d + Y * .55); l = (.4 + .6 * min(1, p[1] / H)) * (.62 + .4 * max(0, d[1])) * (.85 + r.random() * .3); i0 = len(F.P)
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): v = p + a * x * t + b * y * t; F.v(v, nz(N + (v - p) * .5), A([l, l, l]), min(1, .25 + v[1] / H * .6), ((x + 1) / 2, (y + 1) / 2))
        F.t(i0, i0 + 1, i0 + 2); F.t(i0, i0 + 2, i0 + 3)
    for k in range(5): a = k * 1.26; F.tube([[0, -.05, 0], [math.cos(a) * R * .3, H * .45, math.sin(a) * R * .3]], .018, 3, A([.16, .13, .1]), None, 0, .3, (0, 1)) # tiges : uv nul = coin opaque
    return F.fin()

# ---------- texture de la palme lointaine : la vraie palme vue de dessus, rendue par Cycles ----------
def rendu(m, sortie, w, h, cadre, brut=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; me = bpy.data.meshes.new('p'); me.from_pydata([(p[0], -p[2], p[1]) for p in m.P], [], m.T.tolist()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([m.C, np.ones((len(m.C), 1))], 1).ravel()); ob = bpy.data.objects.new('p', me); sc.collection.objects.link(ob)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; e = nt.nodes.new('ShaderNodeEmission' if brut else 'ShaderNodeBsdfDiffuse'); nt.links.new(at.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); me.materials.append(mt)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; cadre(c, co); wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .85, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .9
    if not brut: l = bpy.data.lights.new('s', 'SUN'); l.energy = 4.2; l.angle = .01; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.75, .2, .9); sc.collection.objects.link(lo)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64 if brut else 48; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.render.film_transparent = brut; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = sortie; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; bpy.ops.render.render(write_still=True)
def texture_palme(sortie):
    m = Maille(); r = np.random.default_rng(5); palme(m, r, [0, 0, 0], 0., 0., 4.0, 0., 44, VERT * 1.0, .062, 3, .4, .95, 16, None, True); m.fin()
    def cad(c, co): c.type = 'ORTHO'; c.ortho_scale = 4.16; co.location = (2.06, 0, 6); co.rotation_euler = (0, 0, -math.pi / 2)
    rendu(m, sortie, 512, 1024, cad, True)

# ---------- fichier compact ----------
def ecrire(pieces, chemin):
    H, buf = {}, bytearray()
    def met(a):
        while len(buf) % 4: buf.append(0)
        q = len(buf); buf.extend(a.tobytes()); return q
    for nom, m in pieces.items():
        lo, hi = m.P.min(0), m.P.max(0); c = (lo + hi) / 2; e = float(np.abs(m.P - c).max()); n = len(m.P); p = np.zeros((n, 4), np.int16); p[:, :3] = np.round((m.P - c) / e * 32767); nn = np.zeros((n, 4), np.int8); m.N = np.where(np.linalg.norm(m.N, axis=1, keepdims=True) < .3, np.array([[0., 1., 0.]]), m.N); nn[:, :3] = np.round(m.N * 127); nn[:, 3] = np.round(np.clip(m.W, 0, 1) * 127); um = max(1., float(np.abs(m.U).max())); u = np.round(m.U / um * 65535).astype(np.uint16) if m.U.any() else None; k = np.zeros((n, 4), np.uint8); k[:, :3] = np.round(np.sqrt(np.clip(m.C, 0, 1)) * 255); k[:, 3] = np.round(np.clip(m.L, 0, 1) * 255) if hasattr(m, 'L') else 0
        H[nom] = dict(n=n, t=m.T.size, c=[round(float(x), 4) for x in c], e=round(e, 5), p=met(p), g=met(nn), k=met(k), i=met(m.T.astype(np.uint32 if n > 65535 else np.uint16).ravel()), b=int(n > 65535)); H[nom].update(dict(u=met(u), um=um) if u is not None else {})
    j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 8) % 4); os.makedirs(os.path.dirname(chemin), exist_ok=True); z = gzip.compress(b'ZPL1' + struct.pack('<I', len(j)) + j + bytes(buf), 9, mtime=0); open(chemin, 'wb').write(z); return len(z)

if __name__ == '__main__':
    import time; t0 = time.time(); P = {}; arbres = [cocotier(3, 9.2, 1.1, 29, 1.), cocotier(8, 12.4, 2.7, 27, 1.02), cocotier(21, 6.0, .35, 26, 1.06)]
    for i, a in enumerate(arbres):
        for n, (T, F, _) in enumerate(a): P[f'coco{i}t{n}'] = T; P[f'coco{i}f{n}'] = F
    print('cocotiers', round(time.time() - t0, 1), 's', flush=True)
    for n in range(2): P[f'ban0{n}'] = bananier(5, n); P[f'pap0{n}'] = papayer(11, n)
    for g in range(3): P[f'herbe{g}0'] = touffe(40 + g, (34, 30, 26)[g], (.5, .85, 1.25)[g], (.5, .55, .6)[g], 3); P[f'herbe{g}1'] = touffe(40 + g, (17, 16, 15)[g], (.5, .85, 1.25)[g], (.5, .55, .6)[g], 1)
    P['mais0'] = mais(3, 0); P['mais1'] = mais(3, 1); P['buis00'] = buisson(1, 78, 1.0, 1.15, .52); P['buis01'] = buisson(1, 26, 1.0, 1.15, .85); P['buis10'] = buisson(2, 64, 1.35, 1.75, .62, .4); P['buis11'] = buisson(2, 22, 1.35, 1.75, 1.0, .4)
    k = ecrire(P, RACINE + '/assets/veg/plantes.zv'); print('plantes.zv', round(k / 1024), 'Ko'); [print(' ', n, len(m.T), 'triangles', end=' |') for n, m in P.items()]; print()
    d = sys.argv[1] if len(sys.argv) > 1 else '/tmp'; texture_palme(d + '/palme.png')
    def cad(px, py, pz, ox, oy, oz, f):
        def g(c, co): c.lens = f; co.location = (px, -pz, py); co.rotation_euler = (Vector((ox, -oz, oy)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        return g
    def lot(l):
        m = Maille().fin(); k = 0; Ps, Cs, Ts = [], [], []
        for q, dx, dz in l: Ps.append(q.P + A([dx, 0, dz])); Cs.append(q.C); Ts.append(q.T + k); k += len(q.P)
        m.P, m.C, m.T = np.concatenate(Ps), np.concatenate(Cs), np.concatenate(Ts); return m
    tr = lambda m: (setattr(m, 'C', m.C * lin('#8c8173')), m)[1]
    if len(sys.argv) > 1:
        rendu(lot([(tr(arbres[0][0][0]), 0, 0), (arbres[0][0][1], 0, 0), (tr(arbres[1][0][0]), 8, -3), (arbres[1][0][1], 8, -3), (tr(arbres[2][0][0]), -7, 1), (arbres[2][0][1], -7, 1)]), d + '/coco.png', 1100, 800, cad(1, 3, 25, 1.5, 7.2, 0, 40))
        rendu(lot([(tr(arbres[0][1][0]), 0, 0), (arbres[0][1][1], 0, 0), (tr(arbres[1][1][0]), 8, -3), (arbres[1][1][1], 8, -3), (P['ban00'], -8, 6), (P['pap00'], -10.5, 6), (P['herbe20'], -3, 9), (P['herbe10'], -2, 9), (P['herbe00'], -1, 9), (P['mais0'], 0, 9), (P['mais0'], .6, 9.2)]), d + '/autres.png', 1100, 800, cad(-1, 3, 25, -1, 5.2, 0, 34))
    print('total', round(time.time() - t0, 1), 's')
