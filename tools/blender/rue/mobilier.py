"""Mobilier de rue et marché de Lomé, modélisés par le code dans Blender : étals en bois, marchandises une par une,
pagnes, kiosques, parasols, cafétéria, cuisine de rue, couturière, vulcanisateur, charrettes, pirogues, apatam.
Sortie : assets/rue/objets.zv (deux niveaux de détail : nom0 = de près, nom1 = de loin).
    <python de Blender> mobilier.py [nom ...]
Couleur par sommet x image commune (peinte par js/rue.js : pagnes, enseignes, bois, jute, tôle).
Canal « souplesse » = matière : MAT mat, TEI teinté, BRI brillant, TEB teinté et brillant, LAM ampoule allumée la nuit.
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'nature'))
from plantes import *

MAT, TEI, BRI, TEB, LAM = 0., .45, .5, .95, 1.
BL = (.8125, .0625); PI = math.pi
def tuile(x, y, w, h, m=3): return ((x + m) / 1024, 1 - (y + h - m) / 1024, (x + w - m) / 1024, 1 - (y + m) / 1024)
WAX = [tuile(k % 4 * 256, k // 4 * 256, 256, 256) for k in range(8)]; SIGNE = [tuile(k % 4 * 256, 512 + k // 4 * 128, 256, 128, 2) for k in range(8)]
BOIS, JUTE, TOLE = (tuile(k * 256, 768, 256, 256) for k in range(3)); PANIER, CARTON, TRESSE = tuile(768, 768, 128, 128), tuile(896, 768, 128, 128), tuile(896, 896, 128, 128)
def nm(v): return float(np.linalg.norm(v))
def sous(r, uv, lu, lv): # fenêtre au hasard dans une image, à l'échelle (1 image = 1 m)
    a, b = min(1, lu), min(1, lv); x, y = r.random() * (1 - a), r.random() * (1 - b); W, H = uv[2] - uv[0], uv[3] - uv[1]; return (uv[0] + W * x, uv[1] + H * y, uv[0] + W * (x + a), uv[1] + H * (y + b))
def axes(ry=0., rx=0., rz=0.):
    c, s = math.cos(ry), math.sin(ry); X, Z = A([c, 0, -s]), A([s, 0, c]); Q = Y; c, s = math.cos(rx), math.sin(rx); Q, Z = Q * c + Z * s, Z * c - Q * s; c, s = math.cos(rz), math.sin(rz); X, Q = X * c + Q * s, Q * c - X * s; return X, Q, Z

class Obj(Maille):
    def __init__(s, gr=1): super().__init__(); s.r = np.random.default_rng(gr); s.lampes = []; s.reste = 0.
    def v(s, p, n, c, w=0., u=BL): return Maille.v(s, p, n, c, w, u)
    def quad(s, a, b, c, d, col, w=0., uv=None, n=None):
        a, b, c, d = (A(q, float) for q in (a, b, c, d)); n = nz(np.cross(b - a, d - a)) if n is None else n; U = [BL] * 4 if uv is None else uv if len(uv) == 4 and np.ndim(uv[0]) else [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]
        i = [s.v(p, n, col, w, U[k]) for k, p in enumerate((a, b, c, d))]; s.t(i[0], i[1], i[2]); s.t(i[0], i[2], i[3])
    def boite(s, c, t, col, R=None, w=0., uv=None, sans=''):
        c = A(c, float); X, Q, Z = (A(q) for q in (R if R is not None else np.eye(3))); hx, hy, hz = (q / 2 for q in t)
        for nom, n, u, v, hn, hu, hv in (('+z', Z, X, Q, hz, hx, hy), ('-z', -Z, -X, Q, hz, hx, hy), ('+x', X, -Z, Q, hx, hz, hy), ('-x', -X, Z, Q, hx, hz, hy), ('+y', Q, X, -Z, hy, hx, hz), ('-y', -Q, X, Z, hy, hx, hz)):
            if nom in sans: continue
            o = c + n * hn; e = uv
            if uv is BOIS or uv is JUTE or uv is TOLE:
                if uv is BOIS and hv > hu: q = sous(s.r, uv, hv * 2, hu * 2); e = [(q[0], q[3]), (q[0], q[1]), (q[2], q[1]), (q[2], q[3])]
                else: e = sous(s.r, uv, hu * 2, hv * 2)
            s.quad(o - u * hu - v * hv, o + u * hu - v * hv, o + u * hu + v * hv, o - u * hu + v * hv, col, w, e, n)
    def planche(s, a, b, larg, ep, col, haut=Y, w=0., sans=''):
        a, b = A(a, float), A(b, float); X = nz(b - a); Z = nz(np.cross(X, haut)); s.boite((a + b) / 2, (nm(b - a), ep, larg), col, (X, np.cross(Z, X), Z), w, BOIS, sans)
    def rond(s, pts, r, col, seg=5, c1=None, w=0., bouts=False, uv=None):
        k = len(s.P); s.tube(pts, r, seg, col, c1, w, w); s.U[k:] = [BL if uv is None else (uv[0] + (uv[2] - uv[0]) * (u * .5 % 1), uv[1] + (uv[3] - uv[1]) * (v % 1)) for u, v in s.U[k:]]
        if bouts:
            for i, sg in ((0, -1), (len(pts) - 1, 1)):
                p = A(pts[i], float); d = nz(A(pts[i + (1 if i == 0 else 0)], float) - A(pts[i - (0 if i == 0 else 1)], float)) * sg; ring = range(k + i * (seg + 1), k + i * (seg + 1) + seg); c = s.v(p, d, col if i == 0 or c1 is None else c1, w); j = [s.v(s.P[q], d, s.C[q], w) for q in ring]
                for q in range(seg): s.t(c, j[q], j[(q + 1) % seg])
    def tour(s, prof, c, seg, col, w=0., ax=Y, uv=None, bosse=0., a0=0., a1=2 * PI): # révolution : profils (rayon, hauteur[, couleur])
        c = A(c, float); ax = nz(ax); a = nz(np.cross(ax, [.31, .12, .94])) if abs(ax[1]) < .999 else A([1., 0, 0]); b = np.cross(ax, a); prof = prof if isinstance(prof[0], list) else [prof]
        for P in prof:
            q = A([x[:2] for x in P], float); d = np.diff(q, axis=0); e = np.stack([d[:, 1], -d[:, 0]], 1); e = e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-9); N = np.zeros_like(q); N[:-1] += e; N[1:] += e; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); k0 = len(s.P)
            for i in range(len(q)):
                co = P[i][2] if len(P[i]) > 2 else col
                for j in range(seg + 1):
                    g = a0 + (a1 - a0) * j / seg; m = a * math.cos(g) - b * math.sin(g); rr = q[i, 0] * (1 + bosse * math.sin(g * 3 + i * 1.7) + bosse * .6 * math.sin(g * 5 + i)); s.v(c + m * rr + ax * q[i, 1], m * N[i, 0] + ax * N[i, 1], co, w, BL if uv is None else (uv[0] + (uv[2] - uv[0]) * (j / seg), uv[1] + (uv[3] - uv[1]) * i / (len(q) - 1)))
            for i in range(len(q) - 1):
                for j in range(seg):
                    A0 = k0 + i * (seg + 1) + j; B0 = A0 + seg + 1
                    if q[i, 0] > 1e-5: s.t(A0, A0 + 1, B0)
                    if q[i + 1, 0] > 1e-5: s.t(A0 + 1, B0 + 1, B0)
    def toile(s, f, nu, nv, col, w=0., uv=None): # surface f(u, v)
        k0 = len(s.P); e = 1e-3
        for i in range(nv + 1):
            for j in range(nu + 1):
                u, v = j / nu, i / nv; p = A(f(u, v), float); du = A(f(min(1, u + e), v), float) - A(f(max(0, u - e), v), float); dv = A(f(u, min(1, v + e)), float) - A(f(u, max(0, v - e)), float); co = col(u, v) if callable(col) else col
                s.v(p, nz(np.cross(du, dv)), co, w, BL if uv is None else (uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v))
        for i in range(nv):
            for j in range(nu): a = k0 + i * (nu + 1) + j; b = a + nu + 1; s.t(a, a + 1, b + 1); s.t(a, b + 1, b)
    def fruit(s, c, r, col, n=7, m=5, ax=Y, w=BRI): k = len(s.P); s.boule(c, r, col, n, m, ax, w); s.U[k:] = [BL] * (len(s.P) - k)
    def colle(s, o, p=(0, 0, 0), ry=0., e=1., rx=0., rz=0.):
        X, Q, Z = axes(ry, rx, rz); M = np.stack([X, Q, Z]); k = len(s.P); P, N = A(o.P) @ M * e + A(p, float), A(o.N) @ M
        s.P += list(P); s.N += list(N); s.U += [tuple(u) for u in o.U]; s.C += list(A(o.C)); s.W += list(o.W); s.T += [tuple(int(i) + k for i in t) for t in o.T]; return s
    def fini(s, dist=1.1, n=18, bas=.38, sol=True, ao=True):
        s.fin(); g = np.cross(s.P[s.T[:, 1]] - s.P[s.T[:, 0]], s.P[s.T[:, 2]] - s.P[s.T[:, 0]]); m = s.N[s.T].sum(1); k = (g * m).sum(1) < 0; s.T[k] = s.T[k][:, ::-1]; ok = np.linalg.norm(g, axis=1) > 1e-10; s.T = s.T[ok]
        if ao:
            lam = s.W > .99; c0 = s.C[lam].copy(); o = A(s.P); s.P = s.P + s.N * .004; ombre(s, dist, n, bas, sol); s.P = o; s.C[lam] = c0
        s.C = np.clip(s.C, 0, 1); s.L = np.full(len(s.P), s.reste) * (.4 + .6 * np.maximum(0, s.N[:, 1])) # lumière des ampoules, la nuit
        for p, f in s.lampes: d = p - s.P; r = np.maximum(np.linalg.norm(d, axis=1), .05); s.L += f * np.clip((np.einsum('ij,ij->i', d / r[:, None], s.N) + .12) / 1.12, 0, 1) / (.45 + 1.5 * r * r)
        if s.lampes: u = np.asarray(s.U); s.L[(u[:, 1] > .2510) & (u[:, 1] < .4990) & (s.W < .01)] = .42 # enseignes éclairées
        return s

# ---------- couleurs ----------
BO, BO2, BO3 = lin('#a98a63'), lin('#8a6c49'), lin('#c2a57c'); FER, ALU, NOIR = lin('#4a4d50'), lin('#b9bdc0'), lin('#17181a'); BLANC, CREME = lin('#efece4'), lin('#e4dcc6'); EMA = lin('#e9ecec')
def var(r, c, k=.16): return A(c) * (1 - k / 2 + r.random() * k)

# ---------- marchandises : un plateau, un panier ou un tas de 60 cm ----------
def bassine(o, c, R, H, col, bord, seg, w=BRI): o.tour([[(R * .62, .004), (R * .66, .004), (R * .97, H - .012), (R * 1.04, H, bord), (R * 1.04, H + .008, bord), (R * .98, H + .006, bord)], [(R * .96, H), (R * .63, .02), (0, .018)]], c, seg, col, w)
def tas(o, c, r, cols, rangs, n, m, sy=1., dec=1., pas=1.5, w=BRI): # pyramide de fruits
    y = c[1] + r * sy
    for k, (nb, R) in enumerate(rangs):
        for i in range(nb): a = i / nb * 2 * PI + k * .7; q = r * (.9 + o.r.random() * .2); co = var(o.r, cols[int(o.r.random() * len(cols))], .3); o.fruit([c[0] + math.cos(a) * R + (o.r.random() - .5) * r * .2, y, c[2] + math.sin(a) * R], (q, q * sy), co, n, m, nz([o.r.random() - .5, dec, o.r.random() - .5]), w)
        y += r * pas * sy
def v_tomate(q):
    o = Obj(3); n, m = ((7, 5), (4, 3))[q]
    o.tour([(.0, .006), (.27, .006), (.3, .03), (.31, .03, lin('#2b5fa8')), (.3, .022)], (0, 0, 0), (16, 8)[q], EMA, BRI)
    for x, z in ((-.13, -.12), (.13, -.12), (-.13, .13), (.13, .13)): tas(o, (x, .012, z), .038 if q == 0 else .05, [lin('#c5281a'), lin('#d8401c'), lin('#b31d16')], [(5, .055), (1, 0)] if q == 0 else [(3, .045), (1, 0)], n, m, .88)
    return o
def pile(gr, cols, r, rangs, sy=1., bas=None, y=0., dec=1., w=BRI, pas=1.5):
    def f(q):
        o = Obj(gr)
        if bas is not None: bassine(o, (0, 0, 0), .27, .13, bas[0], bas[1], (18, 9)[q])
        rg = rangs if q == 0 else [(max(1, round(n * .45)), R * .82) for n, R in rangs]; tas(o, (0, y, 0), r if q == 0 else r * 1.55, cols, rg, *((7, 5) if q == 0 else (4, 3)), sy, dec, pas, w); return o
    return f
v_orange = pile(5, [lin('#e08a1c'), lin('#d9a022'), lin('#a8a02a')], .045, [(10, .2), (7, .13), (5, .085), (3, .045), (1, 0)])
v_oignon = pile(7, [lin('#8d3550'), lin('#a34a63'), lin('#74283f')], .042, [(12, .2), (9, .15), (6, .09), (3, .05), (1, 0)], .84, (lin('#c9d6de'), lin('#2b5fa8')), .1, 1., BRI, 1.15)
v_avocat = pile(9, [lin('#3f6a24'), lin('#527a2c'), lin('#33521f')], .05, [(9, .19), (6, .12), (3, .06), (1, 0)], 1.32, None, 0, .25, BRI, 1.0)
v_mangue = pile(10, [lin('#d99a2a'), lin('#c8562a'), lin('#8f9a35'), lin('#e0b03a')], .05, [(9, .2), (6, .125), (3, .06), (1, 0)], 1.28, (lin('#c44a3c'), lin('#a53a30')), .09, .2, BRI, .95)
v_coco = pile(11, [lin('#6f8f35'), lin('#87993f'), lin('#5b7a2c')], .085, [(6, .19), (3, .1), (1, 0)], 1.14, None, 0, 1., BRI, 1.4)
def v_piment(q):
    o = Obj(15); cs = [lin('#c3200f'), lin('#dd4a12'), lin('#b8200f'), lin('#5d8a28'), lin('#e0a81c')]
    for x, z, g in ((-.14, .1, 0), (.14, .1, 1), (0, -.15, 2)):
        bassine(o, (x, 0, z), .13, .075, [lin('#2a6fb0'), lin('#c0392b'), lin('#e6e4dc')][g], [lin('#1f5690'), lin('#8f2a20'), lin('#2b5fa8')][g], (12, 7)[q])
        for i in range((26, 8)[q]): a = i * 2.4; e = .098 * math.sqrt((i + .5) / (26, 8)[q]); h = .075 + (.1 - e) * .5; o.fruit((x + math.cos(a) * e, h, z + math.sin(a) * e), ((.011, .034), (.022, .05))[q], var(o.r, cs[(g * 2 + (i % 4 == 0)) % 5], .3), (4, 3)[q], 3, nz([o.r.random() - .5, .3, o.r.random() - .5]), BRI)
    return o
def v_ananas(q):
    o = Obj(17)
    for i, (x, z, rx, rz) in enumerate(((-.2, -.12, 0, 0), (.02, -.14, 0, .05), (.22, -.1, 0, -.06), (-.08, .14, 1.4, .3), (.16, .16, 1.45, -.5))):
        p = Obj(20 + i); c0 = [lin('#c78a2a'), lin('#a98a30'), lin('#8a8a34')][i % 3]; n, m = ((9, 7), (5, 3))[q]; k = len(p.P); p.fruit((0, .11, 0), (.066, .11), c0, n, m, Y, MAT)
        for j in range(k, len(p.C)): p.C[j] = p.C[j] * (.62 + .5 * ((j * 7) % 3) / 2)
        for j in range((13, 5)[q]):
            a = j * 2.4; t = j / 13; l = .09 + .07 * (1 - t); d = A([math.cos(a), 0, math.sin(a)]); b = A([0, .2 + t * .05, 0]); s = A([-d[2], 0, d[0]]) * .014; e = b + d * l * (.75 - .4 * t) + Y * l * (.5 + .7 * t); i0 = p.v(b - s, nz(Y - d * .2), lin('#5f7a35'), MAT); p.v(b + s, nz(Y - d * .2), lin('#5f7a35'), MAT); p.v(e, nz(Y + d), lin('#8aa04a'), MAT); p.t(i0, i0 + 1, i0 + 2)
        o.colle(p, (x, .055 if rx else 0, z), i * 1.3, 1., rx, rz)
    return o
def v_plantain(q):
    o = Obj(19); c0, c1 = lin('#7f9a35'), lin('#d9b63a')
    for g in range(2):
        rz = -.28 + g * .3; ax = lambda t: A([-.27 + .54 * t, .075 + .02 * math.sin(t * 3), -.13 + g * .27 + rz * (t - .5) * .3]); o.rond([ax(0), ax(.5), ax(1.08)], .018, lin('#7a6a3a'), (5, 3)[q], None, MAT)
        for k in range((5, 3)[q]):
            for j in range((7, 4)[q]):
                a = (j / (7, 4)[q]) * 2 * PI + k * .5; t = (k + .4) / (5, 3)[q]; d = A([0, math.sin(a), math.cos(a)]); b = ax(t) + d * .022; mu = var(o.r, mix(c0, c1, o.r.random() * (.9 if g else .35)), .2); P = [b, b + d * .055 + A([.035, 0, 0]), b + d * .065 + A([.1, 0, 0]), b + d * .045 + A([.15, 0, 0])]
                P = [A([p[0], max(p[1], .018), p[2]]) for p in P]; o.rond(P if q == 0 else [P[0], P[2], P[3]], (lambda t: .0215 * math.sin(PI * min(1, .16 + t * .8)) ** .5) if q == 0 else (lambda t: .034 * (1 - t * .5)), mu, (5, 3)[q], mu * .6, BRI)
    return o
def v_igname(q):
    o = Obj(23); L = [(-.02, -.2), (0, -.07), (.02, .06), (-.01, .19), (0, -.13), (.01, 0), (0, .13), (0, -.05), (0, .07)]; h = [0] * 4 + [1] * 3 + [2] * 2
    for i, (x, z) in enumerate(L):
        if q and i in (1, 6): continue
        r = .055 + o.r.random() * .018; l = .23 + o.r.random() * .07; b = (o.r.random() - .5) * .12; y = .055 + h[i] * .1; co = var(o.r, lin('#8a6440'), .35); P = [(x - l, y + .005, z - b), (x - l * .5, y + .012, z), (x, y, z + b * .3), (x + l * .55, y + .008, z), (x + l, y, z + b)]; f = lambda t, r=r: r * (.42 + .62 * math.sin(PI * (.1 + .8 * t)) ** .6) * (1 + .1 * math.sin(t * 13 + r * 90))
        o.rond(P if q == 0 else P[::2], f, co, (7, 4)[q], co * .85, MAT, True)
    return o
def v_cereale(q):
    o = Obj(27)
    for i, (x, z, c, g) in enumerate(((-.15, -.13, '#efe9d8', '#2a6fb0'), (.15, -.12, '#e0b24a', '#c0392b'), (-.15, .15, '#a5623a', '#3f8f5a'), (.15, .16, '#f2ead0', '#e6e4dc'))):
        bassine(o, (x, 0, z), .135, .085, lin(g), lin(g) * .7, (14, 7)[q]); c = lin(c); o.tour([(.128, .07, c * .8), (.08, .115, c), (.03, .15, c * 1.05), (0, .158, c)], (x, 0, z), (12, 6)[q], c, MAT, Y, None, .03)
        if q == 0 and i in (0, 3): o.tour([[(.03, 0), (.032, .05), (.032, .052)], [(.029, .05), (.028, .02), (0, .02)]], (x + .02, .14, z), 10, ALU, BRI, nz([.3, 1, .15]))
    return o
def v_pain(q):
    o = Obj(29); o.tour([[(.2, 0), (.25, .22), (.265, .23), (.245, .235)], [(.24, .22), (.19, .05), (0, .05)]], (0, 0, 0), (14, 8)[q], lin('#c79a5c'), MAT, Y, PANIER)
    for i in range((15, 6)[q]):
        a = i * 2.4; e = .17 * math.sqrt((i + .5) / (15, 6)[q]); d = nz([math.cos(a) * e * 1.6, 1, math.sin(a) * e * 1.6]); b = A([math.cos(a) * e, .06, math.sin(a) * e]); l = .4 + o.r.random() * .08; co = var(o.r, lin('#c98a45'), .3); o.rond([b, b + d * l * .3, b + d * l * .75, b + d * l], (lambda t: .033 * math.sin(PI * min(.93, .2 + t * .74)) ** .45) if q == 0 else (lambda t: .05 * (1 - t * .4)), co, (6, 4)[q], co * 1.15, MAT, q == 0)
    return o
def v_pasteque(q):
    o = Obj(31)
    for i, (x, z, r) in enumerate(((-.16, -.1, .115), (.12, -.14, .125), (-.03, .13, .11))):
        k = len(o.P); o.fruit((x, r * .95, z), (r, r * 1.18), lin('#2f5a24'), (14, 7)[q], (7, 4)[q], nz([1, .1, .4 * (i - 1)])); ax = nz([1, .1, .4 * (i - 1)])
        for j in range(k, len(o.C)):
            if (j - k) % 2: o.C[j] = lin('#7f9f4a')
    if q == 0: o.toile(lambda u, v: A([.2 + math.cos(u * PI) * .1 * (1 - v), .012 + .1 * math.sin(u * PI) * (1 - v), .2 + .02 * v]), 10, 2, lin('#d0322c'), BRI); o.toile(lambda u, v: A([.2 + math.cos(u * PI) * .1, .012 + .1 * math.sin(u * PI), .2 - .05 * v]), 10, 1, lin('#3f7a2c'), BRI)
    return o
def pli(o, c, l, e, p, k, q): # pagne plié : tranche arrondie devant
    x, y, z = c; u = WAX[k]; W = u[2] - u[0]; a = o.r.random() * .3; uv = (u[0] + W * a, u[1] + W * .1, u[0] + W * (a + .7), u[1] + W * .62); hx = l / 2; o.quad((x - hx, y + e, z + p / 2 - e * .5), (x + hx, y + e, z + p / 2 - e * .5), (x + hx, y + e, z - p / 2), (x - hx, y + e, z - p / 2), BLANC, MAT, uv)
    bord = (uv[0], uv[1], uv[2], uv[1] + W * .1)
    if q == 0: o.toile(lambda s, t: A([x - hx + l * s, y + e / 2 - math.cos(t * PI) * e / 2, z + p / 2 - e * .5 + math.sin(t * PI) * e * .5]), 1, 3, BLANC, MAT, bord)
    else: o.quad((x - hx, y, z + p / 2), (x + hx, y, z + p / 2), (x + hx, y + e, z + p / 2 - e * .5), (x - hx, y + e, z + p / 2 - e * .5), BLANC, MAT, bord)
    for sg in (-1, 1): X = x + sg * hx; P = [(X, y, z + p / 2 - e * .5), (X, y, z - p / 2), (X, y + e, z - p / 2), (X, y + e, z + p / 2 - e * .5)]; o.quad(*(P if sg > 0 else P[::-1]), BLANC * .8, MAT, bord)
def v_pagne(q):
    o = Obj(33); y = [0, 0]; n = (8, 5)[q]
    for k in range(n):
        for g in (0, 1): e = (.036 + o.r.random() * .012) * (8 / n); pli(o, (-.15 + g * .3 + (o.r.random() - .5) * .012, y[g], (o.r.random() - .5) * .015), .275, e, .4, int(o.r.random() * 8), q); y[g] += e
    return o
def v_feuilles(q):
    o = Obj(37)
    for b in range((8, 5)[q]):
        x, z = ((b % 4) - 1.5) * .14, (b // 4 - .5) * .3; ry = (o.r.random() - .5) * .7; co = [lin('#2f6a24'), lin('#4c8a2e'), lin('#5f9a3a')][b % 3]
        for j in range((11, 4)[q]):
            a = (o.r.random() - .5) * 1.5 + ry; l = .13 + o.r.random() * .1; h = .02 + o.r.random() * .07; d = A([math.sin(a), .25, math.cos(a)]); s = nz(np.cross(Y, d)) * l * (.3, .5)[q]; p = A([x, h, z - .05]); c = var(o.r, co, .5); n = nz(Y + d * (o.r.random() - .5)); i0 = o.v(p, n, c * .6); o.v(p + d * l * .55 + s, nz(n + s * 4), c); o.v(p + d * l * .55 - s, nz(n - s * 4), c); o.v(p + d * l - Y * .03, n, c * 1.15); o.t(i0, i0 + 1, i0 + 2); o.t(i0 + 1, i0 + 3, i0 + 2)
        if q == 0: o.rond([(x - .03, .03, z - .02), (x + .03, .035, z - .02)], .016, lin('#c9b27a'), 5)
    return o

# ---------- étals ----------
def cadre(o, q, L=3.24, P=1.64, h=.9, hf=2.42, hb=2.12):
    s = (6, 3)[q]; r = o.r
    for x in (-1, 1):
        for z, H in ((1, hf), (-1, hb)):
            X, Zz = x * (L / 2 - .08), z * (P / 2 - .06); k = (r.random() - .5) * .07; o.rond([(X, -.05, Zz), (X + k, H * .5, Zz - k * .6), (X + k * .3, H + .05, Zz)] if q == 0 else [(X, 0, Zz), (X, H, Zz)], lambda t: .042 - .008 * t, var(r, BO2, .4), s, None, MAT, False, BOIS)
        o.planche((x * (L / 2 - .08), h - .06, -P / 2), (x * (L / 2 - .08), h - .06, P / 2), .05, .06, BO2)
    if q == 0:
        for z in (-1, 1): o.rond([(0, 0, z * .7), (.03, h - .04, z * .7)], .035, BO2, 5, None, MAT, False, BOIS); o.planche((-L / 2, h - .07, z * .72), (L / 2, h - .07, z * .72), .05, .06, BO2)
        for k in range(6): z = -P / 2 + P * (k + .5) / 6; d = (r.random() - .5) * .08; o.planche((-L / 2 + d, h - .012 + (r.random() - .5) * .008, z), (L / 2 + d, h - .012, z), P / 6 - .012, .028, var(r, BO, .4))
        o.planche((-L / 2 + .1, .24, -.42), (L / 2 - .1, .26, -.42), .5, .03, BO2)
    else: o.boite((0, h - .012, 0), (L, .03, P), BO, None, MAT, BOIS)
def cire(o, q, k, L=3.28, P=1.68, y=.905): # nappe en toile cirée ou en pagne, qui retombe en plis
    u = WAX[k]; o.quad((-L / 2, y, P / 2), (L / 2, y, P / 2), (L / 2, y, -P / 2), (-L / 2, y, -P / 2), BLANC, BRI if k % 2 else MAT, u); n = (26, 4)[q]
    o.toile(lambda s, t: A([-L / 2 + L * s, y - t * (.36 + .02 * math.sin(s * 40)), P / 2 + .012 + t * .035 * math.sin(s * 58 + 1.3 * math.sin(s * 9)) * (1 if q == 0 else 0)]), n, (3, 1)[q], BLANC, MAT, (u[2], u[1], u[0], u[1] + (u[3] - u[1]) * .4))
    for sg in (-1, 1): o.toile(lambda s, t: A([sg * (L / 2 + .01 + t * .02 * math.sin(s * 30)), y - t * .3, (P / 2 - P * s) * sg]), (12, 2)[q], (2, 1)[q], BLANC, MAT, (u[2], u[1], u[0], u[1] + (u[3] - u[1]) * .3))
def bache(o, q, L, P, hf, hb, col, w, uv=None, creux=.13): # bâche tendue qui fait ventre, bord tombant
    f = lambda u, v: A([-L / 2 + L * u, hf + (hb - hf) * v - creux * math.sin(PI * u) * math.sin(PI * min(1, .15 + v * .8)) - .05 * abs(math.sin(u * PI * 2)) * (1 - v), P / 2 - P * v]); o.toile(f, (12, 3)[q], (6, 2)[q], col, w, uv)
    o.toile(lambda u, v: f(1 - u, 0) - A([0, .17 * v + .035 * v * abs(math.sin(u * PI * 9)), -.02 * v]), (36, 4)[q], 1, col, w, None if uv is None else (uv[0], uv[1], uv[2], uv[1] + (uv[3] - uv[1]) * .12))
def ondule(o, q, L, P, hf, hb, w=TEI, n=22): # tôle ondulée
    if q: o.toile(lambda u, v: A([-L / 2 + L * u, hf + (hb - hf) * v, P / 2 - P * v]), 2, 1, lin('#c9ccce'), w, TOLE); return
    o.toile(lambda u, v: A([-L / 2 + L * u, hf + (hb - hf) * v + .017 * math.sin(u * n * 2 * PI), P / 2 - P * v]), n * 4, 2, lin('#c9ccce'), w, TOLE)
def lampe(o, p, l=.35, q=0): # ampoule au bout d'un fil ; sa lumière est calculée sur l'objet (canal L)
    o.lampes.append((A(p, float), 1.)); 
    if q == 0: o.rond([(p[0], p[1] + l, p[2]), p], .005, NOIR, 3)
    o.tour([(.0, -.045), (.022, -.035), (.03, -.012), (.018, .02), (.014, .035)] if q == 0 else [(.0, -.05), (.035, -.01), (0, .03)], p, (7, 4)[q], lin('#ffe3b0'), LAM)
def lanterne(o, p, q=0): # lanterne rechargeable posée sur la table
    x, y, z = p; o.lampes.append((A([x, y + .15, z]), .62)); o.tour([(0, 0), (.05, 0), (.05, .05), (.036, .06)], p, (10, 5)[q], NOIR, BRI); o.tour([(.034, .06), (.034, .17)], p, (8, 5)[q], lin('#fff1cf'), LAM); o.tour([(.045, .17), (.045, .19), (0, .2)], p, (10, 5)[q], NOIR, BRI)
    if q == 0: o.rond([(x - .04, y + .18, z), (x - .03, y + .27, z), (x + .03, y + .27, z), (x + .04, y + .18, z)], .004, FER, 4)
def etalA(q):
    o = Obj(41); cadre(o, q); cire(o, q, 2); ondule(o, q, 3.7, 2.35, 2.5, 2.16)
    if q == 0: [o.planche((x, 2.5, 1.0), (x, 2.17, -1.0), .05, .05, BO2) for x in (-1.54, 0, 1.54)]
    lampe(o, (-.7, 1.98, .2), .35, q); lampe(o, (.8, 1.98, .2), .35, q)
    return o
def etalB(q):
    o = Obj(43); cadre(o, q); cire(o, q, 5); bache(o, q, 3.6, 2.2, 2.52, 2.16, lin('#dfe4e6'), TEI)
    lampe(o, (0, 1.95, .2), .35, q)
    if q == 0: [o.rond([(x * 1.8, 2.5, 1.1), (x * 2.1, 0, 1.6)], .006, lin('#3f6fae'), 3) for x in (-1, 1)]
    return o
def etalC(q):
    o = Obj(45); cadre(o, q); cire(o, q, 7); bache(o, q, 3.6, 2.2, 2.52, 2.16, BLANC, MAT, WAX[4])
    lampe(o, (.4, 1.95, .2), .35, q)
    return o

# ---------- petits commerces ----------
def table(o, L, P, h, c=BO, q=0, ep=.03, x=0, z=0):
    n = 4 if q == 0 else 1
    for k in range(n): o.planche((x - L / 2, h - ep / 2, z - P / 2 + P * (k + .5) / n), (x + L / 2, h - ep / 2, z - P / 2 + P * (k + .5) / n), P / n - (.008 if n > 1 else 0), ep, var(o.r, c, .3))
    for sx in (-1, 1):
        for sz in (-1, 1): o.boite((x + sx * (L / 2 - .06), (h - ep) / 2, z + sz * (P / 2 - .05)), (.045, h - ep, .045), c * .8, None, MAT, BOIS, '+y-y')
        if q == 0: o.planche((x + sx * (L / 2 - .06), h - .08, z - P / 2 + .05), (x + sx * (L / 2 - .06), h - .08, z + P / 2 - .05), .025, .07, c * .85)
    if q == 0: [o.planche((x - L / 2 + .06, h - .08, z + sz * (P / 2 - .05)), (x + L / 2 - .06, h - .08, z + sz * (P / 2 - .05)), .025, .07, c * .85) for sz in (-1, 1)]
def ombrelle(o, q, c, R=1.35, H=2.36, n=8):
    cx, cy, cz = c; o.rond([(cx, cy, cz), (cx, cy + H + .06, cz)], .02, lin('#d8d8d4'), (6, 3)[q], None, BRI); sub = (2, 1)[q]; prof = [(.02, H + .02), (R * .35, H - .07), (R * .7, H - .2), (R, H - .42)] if q == 0 else [(.02, H + .02), (R, H - .42)]
    for k in range(n):
        a0, a1 = k / n * 2 * PI, (k + 1) / n * 2 * PI; w = TEI if k % 2 == 0 else MAT; co = lin('#f4f2ea')
        def f(u, v):
            i = v * (len(prof) - 1); j = min(int(i), len(prof) - 2); t = i - j; r_ = prof[j][0] * (1 - t) + prof[j + 1][0] * t; h = prof[j][1] * (1 - t) + prof[j + 1][1] * t; a = a0 + (a1 - a0) * u; g = 1 - .045 * math.sin(PI * u) * v; return A([cx + math.cos(a) * r_ * g, cy + h - .03 * math.sin(PI * u) * v, cz + math.sin(a) * r_ * g])
        o.toile(lambda u, v: f(1 - u, v), sub, len(prof) - 1, co, w); o.toile(lambda u, v: f(1 - u, 1) - A([0, .13 * v * (1 + .25 * math.sin(PI * u)), 0]), (4, 1)[q], 1, co, w)
        if q == 0: o.rond([(cx, cy + H - .3, cz), (cx + math.cos(a0) * R * .55, cy + H - .16, cz + math.sin(a0) * R * .55)], .006, FER, 3); o.rond([(cx, cy + H, cz), (cx + math.cos(a0) * R * .7, cy + H - .215, cz + math.sin(a0) * R * .7), (cx + math.cos(a0) * R, cy + H - .435, cz + math.sin(a0) * R)], .006, FER, 3)
def tabouret(o, c, col, q, h=.42, w=BRI):
    if q: o.boite((c[0], h / 2, c[2]), (.3, h, .3), col * .8, None, w); return
    o.tour([(.0, h), (.15, h), (.165, h - .015), (.165, h - .05), (.155, h - .055)], c, 14, col, w)
    for k in range(4): a = k * PI / 2 + .78; d = A([math.cos(a), 0, math.sin(a)]); o.rond([A(c) + d * .13 + Y * (h - .04), A(c) + d * .17], lambda t: .02 - .006 * t, col * .9, 4, None, w)
def parasol(q):
    o = Obj(51); ombrelle(o, q, (.5, 0, -.35)); table(o, 1.15, .6, .76, BO, q); o.quad((-.575, .765, .3), (.575, .765, .3), (.575, .765, -.3), (-.575, .765, -.3), BLANC, MAT, WAX[0])
    o.quad((-.5, .3, .31), (.5, .3, .31), (.5, .73, .31), (-.5, .73, .31), BLANC, MAT, SIGNE[0])
    if q == 0:
        o.boite((.1, .82, -.02), (.34, .11, .24), lin('#3b6ea5'), axes(.2), BRI); o.quad((-.45, .772, .12), (-.2, .772, .16), (-.23, .772, -.12), (-.48, .772, -.16), BLANC, MAT, CARTON); o.tour([(.0, 0), (.03, 0), (.032, .15), (.013, .19), (.013, .22), (0, .22)], (.42, .767, .1), 8, lin('#9fc4d8'), BRI)
        for i in range(5): o.boite((-.32 + i * .07, .79, .16), (.06, .004, .1), [lin('#d8402c'), lin('#e0b02a'), lin('#2f8f5a'), lin('#2a6fb0'), BLANC][i], axes(i * .1, -.9), BRI)
    lanterne(o, (.3, .767, -.18), q); tabouret(o, (-.1, 0, -.72), lin('#2f7fb8'), q); return o
def etagere(o, y, L, z, gr, q): # boîtes et bouteilles rangées
    r = np.random.default_rng(gr); x = -L / 2 + .06
    while x < L / 2 - .1:
        if r.random() < .45: l = .1 + r.random() * .1; h = .13 + r.random() * .1; u = CARTON; o.boite((x + l / 2, y + h / 2, z), (l - .01, h, .1), [lin('#c8412f'), lin('#e2b63a'), lin('#2f7a4c'), lin('#2c5f9e'), BLANC, lin('#c77a35')][int(r.random() * 6)] * 1.1, None, MAT, u, '-y-z'); x += l
        else:
            c = [lin('#8f2a1c'), lin('#2f6a34'), lin('#d9b23a'), lin('#c9d6dc'), lin('#d96a24')][int(r.random() * 5)]
            for j in range(3):
                if q: o.boite((x + .03, y + .1, z), (.05, .2, .05), c, None, BRI)
                else: o.tour([(.026, 0), (.028, .13), (.011, .175), (.011, .21), (0, .212)], (x + .035, y, z), 6, c, BRI)
                x += .066
def kiosque(g):
    def f(q):
        o = Obj(60 + g); L, P, H, b = 2.2, 1.5, 2.25, .16; T = lin('#d9dcdc'); zf = P / 2
        for sx in (-1, 1):
            for sz in (-1, 1): o.boite((sx * .95, b / 2, sz * .6), (.2, b, .2), lin('#9a948a'), None, MAT, None, '-y')
        o.boite((0, b + .03, 0), (L, .06, P), FER, None, MAT); y0, y1 = b + .06, H; o.quad((L / 2, y0, zf), (L / 2, y0, -zf), (L / 2, y1 - .1, -zf), (L / 2, y1, zf), T, TEI, TOLE); o.quad((-L / 2, y0, -zf), (-L / 2, y0, zf), (-L / 2, y1, zf), (-L / 2, y1 - .1, -zf), T, TEI, TOLE); o.quad((L / 2, y0, -zf), (-L / 2, y0, -zf), (-L / 2, y1 - .1, -zf), (L / 2, y1 - .1, -zf), T, TEI, TOLE)
        x0, x1, h0, h1 = -.92, .55, 1.0, 1.9
        for a, c, d, e in ((-L / 2, x0, y0, y1), (x1, L / 2, y0, y1), (x0, x1, y0, h0), (x0, x1, h1, y1)): W = (TOLE[2] - TOLE[0]); K = lambda x, y: (TOLE[0] + W * (x + L / 2) / L, TOLE[1] + W * (y / H)); o.quad((a, d, zf), (c, d, zf), (c, e, zf), (a, e, zf), T, TEI, [K(a, d), K(c, d), K(c, e), K(a, e)])
        N = lin('#6b5a44'); o.quad((-1.05, h0 - .3, -zf + .04), (1.05, h0 - .3, -zf + .04), (1.05, h1, -zf + .04), (-1.05, h1, -zf + .04), N, MAT, BOIS); o.quad((-1.05, h1 + .02, zf), (-1.05, h1 + .02, -zf), (1.05, h1 + .02, -zf), (1.05, h1 + .02, zf), N * .6, MAT)
        for sg in (-1, 1): o.quad(*[(sg * 1.05, y, z) for y, z in (((h0 - .3, zf), (h0 - .3, -zf), (h1, -zf), (h1, zf)) if sg < 0 else ((h0 - .3, -zf), (h0 - .3, zf), (h1, zf), (h1, -zf)))], N * .8, MAT)
        for k in range(3): yy = h0 - .02 + k * .3; o.boite((0, yy, -.5), (2.08, .025, .26), BO, None, MAT, BOIS); etagere(o, yy + .013, 2.0, -.48, g * 10 + k, q)
        o.boite((-.18, h0 - .01, zf + .1), (1.62, .035, .4), BO, None, MAT, BOIS) # comptoir
        o.boite((-.18, h1 + .2, zf + .42), (1.56, .025, .95), T, axes(0, .28), TEI, TOLE) # volet relevé en auvent
        for sx in (-.9, .52): o.rond([(sx, h1 - .3, zf + .01), (sx, h1 + .28, zf + .8)], .012, FER, (4, 3)[q])
        o.boite((0, H + .32, zf + .14), (1.9, .42, .04), FER, None, MAT, None, '+z'); o.quad((-.93, H + .13, zf + .162), (.93, H + .13, zf + .162), (.93, H + .51, zf + .162), (-.93, H + .51, zf + .162), BLANC, MAT, SIGNE[(1, 4, 5, 7)[g]])
        o.boite((0, H + .02, -.04), (L + .3, .04, P + .3), lin('#b9bcbc'), axes(0, -.07), MAT, TOLE); o.boite((.84, y0 + .92, zf + .012), (.42, 1.72, .02), T * .8, None, TEI, TOLE, '-z')
        if q == 0: o.boite((.68, 1.1, zf + .03), (.03, .1, .03), FER, None, BRI); v = Obj(5); tas(v, (0, 0, 0), .04, [lin('#d98a2a'), lin('#c9b03a')], [(5, .06), (1, 0)], 6, 4); o.colle(v, (.35, h0 + .01, zf + .12)); o.colle(v_pain(0), (-.72, h0 + .01, zf + .06), 0, .62)
        lampe(o, (.32, h1 - .3, -.02), .28, q); o.lampes.append((A([-.3, h1 - .15, .1]), .9)); return o
    return f
def thermos(o, c, col, q): o.tour([[(.0, 0), (.062, 0), (.065, .02), (.065, .24), (.045, .285)], [(.047, .285, BLANC), (.047, .33, BLANC), (0, .335, BLANC)]], c, (12, 6)[q], col, BRI)
def tasse(o, c, col): o.tour([[(.0, 0), (.03, 0), (.04, .06), (.042, .062)], [(.038, .06), (.028, .008), (0, .008)]], c, 9, col, BRI)
def cafet(q):
    o = Obj(71); r = o.r
    for x in (-1, 1):
        for z, H in ((1, 2.3), (-1, 2.05)): o.rond([(x * 1.0, 0, z * .6), (x * 1.0 + .02, H, z * .6)], .03, var(r, BO2), (6, 3)[q], None, MAT, False, BOIS)
    bache(o, q, 2.4, 1.75, 2.34, 2.08, lin('#e4e6e4'), TEI, None, .1); table(o, 2.0, .7, .82, BO, q); u = TRESSE; o.quad((-1.01, .826, .36), (1.01, .826, .36), (1.01, .826, -.36), (-1.01, .826, -.36), BLANC, BRI, u); o.toile(lambda s, t: A([-1.01 + 2.02 * s, .826 - .24 * t, .362 + .02 * t * math.sin(s * 40)]), (18, 2)[q], 1, BLANC, MAT, (u[2], u[1], u[0], u[1] + (u[3] - u[1]) * .5))
    o.boite((0, 2.02, .9), (1.3, .36, .02), FER, axes(0, .05), MAT, None, '+z'); X, Q, Zz = axes(0, .05); c = A([0, 2.02, .9]) + Zz * .012; o.quad(c - X * .64 - Q * .17, c + X * .64 - Q * .17, c + X * .64 + Q * .17, c - X * .64 + Q * .17, BLANC, MAT, SIGNE[1])
    for i, (x, z, k) in enumerate(((-.82, -.12, '#b8281c'), (-.65, -.18, '#1f5fa8'), (.86, -.15, '#2f7a4c'))): thermos(o, (x, .828, z), lin(k), q)
    for lv in range(3):
        for i in range(4 - lv): o.tour([[(.0, 0), (.038, 0), (.038, .085)], [(.038, .085, ALU), (0, .085, ALU)]], (-.34 + i * .08 + lv * .04, .828 + lv * .087, -.16), (9, 5)[q], [lin('#2c5f9e'), BLANC][(i + lv) % 2], BRI)
    o.colle(v_pain(q), (.48, .828, -.08), 0, .8); lampe(o, (-.1, 1.86, -.1), .3, q)
    if q == 0:
        for i in range(6): tasse(o, (-.55 + i * .16, .828, .2 + .03 * (i % 2)), [BLANC, lin('#cfe0ea'), lin('#d9b63a')][i % 3])
        o.tour([(.0, .0), (.05, 0), (.075, .05), (.06, .11), (.02, .13), (0, .14)], (.12, .828, -.14), 10, ALU, BRI); o.boite((.16, .86, .13), (.2, .06, .1), lin('#e0c23a'), axes(.3), BRI)
    o.planche((-.95, .44, .95), (.95, .44, .95), .26, .04, BO); [o.planche((x, .42, .86), (x, .0, .84), .05, .06, BO2) for x in (-.8, .8)]; [o.planche((x, .42, 1.04), (x, .0, 1.06), .05, .06, BO2) for x in (-.8, .8)]; return o
def marmite(o, c, R, H, q, couv=True):
    n = (18, 8)[q]; o.tour([(R * .7, 0), (R * .92, .03), (R, H * .4), (R * .97, H), (R * 1.05, H + .012), (R * 1.03, H + .018)], c, n, ALU, BRI)
    if couv: o.tour([(R * 1.02, H + .02), (R * .6, H + .06), (.02, H + .085), (.02, H + .11), (0, H + .112)], c, n, ALU * .9, BRI)
    else: o.tour([(R * .95, H - .04, lin('#c98a35')), (0, H - .03, lin('#b8702a'))], c, n, lin('#c98a35'), BRI)
    if q == 0: [o.rond([A(c) + A([sg * R * .95, H * .72, -.05]), A(c) + A([sg * R * 1.18, H * .78, 0]), A(c) + A([sg * R * .95, H * .72, .05])], .011, FER, 4) for sg in (-1, 1)]
def foyer(o, c, R, q): o.tour([[(R * .8, 0), (R * .55, .1), (R, .2), (R * 1.02, .22)], [(R * .95, .22), (R * .5, .13, NOIR)]], c, (12, 6)[q], lin('#7a5a48'), MAT); o.tour([(R * .8, .17, lin('#2a1a14')), (0, .19, lin('#8a2f12'))], c, (8, 5)[q], NOIR, MAT)
def cuisine(q):
    o = Obj(73)
    for x, z, R, H, cv in ((-.62, 0, .24, .3, True), (.0, -.1, .2, .24, False), (.52, .05, .17, .2, True)): foyer(o, (x, 0, z), R * .95, q); marmite(o, (x, .21, z), R, H, q, cv)
    if q == 0: o.rond([(.08, .43, -.06), (.3, .78, .1)], .012, lin('#8a6a44'), 5, None, MAT, True)
    table(o, .95, .5, .62, BO2, q, .03, .1, -.75); bassine(o, (-.15, .62, -.75), .22, .14, lin('#c0392b'), lin('#8f2a20'), (16, 7)[q]); tas(o, (-.15, .7, -.75), .05, [lin('#e9d9a8'), lin('#d9b36a')], [(6, .1), (3, .05)], *((6, 4) if q == 0 else (4, 3)))
    for i in range((7, 3)[q]): o.tour([(.0, 0), (.05, 0), (.1, .018), (.105, .02)], (.35, .625 + i * (.012, .028)[q], -.75), (12, 6)[q], [BLANC, lin('#cfe0ea')][i % 2], BRI)
    for x, k in ((-1.15, .5), (1.05, .7)): o.boite((x, .2, k), (.36, .04, .22), BO, None, MAT, BOIS); [o.boite((x + s_ * .13, .09, k), (.03, .18, .2), BO2, None, MAT, BOIS, '+y-y') for s_ in (-1, 1)]
    lanterne(o, (.02, .62, -.82), q); ombrelle(o, q, (.75, 0, -.55), 1.45, 2.3); return o
def pagnes(q):
    o = Obj(75); r = o.r
    for x in (-1, 1): o.rond([(x * 1.35, 0, -.35), (x * 1.33, 2.28, -.35)], .032, BO2, (6, 3)[q], None, MAT, False, BOIS); o.rond([(x * 1.35, 0, .45), (x * 1.33, 2.05, .4)], .028, BO2, (6, 3)[q], None, MAT, False, BOIS); o.rond([(x * 1.34, 2.05, .4), (x * 1.34, 2.24, -.35)], .02, BO2, (5, 3)[q])
    for z, h in ((-.35, 2.24), (.4, 2.03)): o.rond([(-1.42, h, z), (1.42, h, z)], .02, BO2, (5, 3)[q])
    for i in range(6): # longueurs de tissu suspendues, avec leurs plis
        x = -1.12 + i * .45; k = i + 1; u = WAX[k % 8]; ph = r.random() * 6; o.toile(lambda s, t: A([x - .2 + .4 * s, 2.25 - 1.45 * t, -.33 + (.012 + .03 * t) * math.sin(s * 15 + ph) + .015 * math.sin(t * 4 + ph)]), (12, 2)[q], (4, 1)[q], BLANC, MAT, (u[2], u[3], u[0], u[1]))
    for i in range(3): x = -.85 + i * .85; u = WAX[(i * 3 + 2) % 8]; ph = r.random() * 6; o.toile(lambda s, t: A([x - .22 + .44 * s, 2.04 - .62 * t, .42 + (.01 + .025 * t) * math.sin(s * 14 + ph)]), (10, 2)[q], (2, 1)[q], BLANC, MAT, (u[2], u[3], u[0], u[1] + (u[3] - u[1]) * .5))
    table(o, 2.5, .62, .7, BO, q, .03, 0, .1); [o.colle(v_pagne(q), (-.9 + i * .6, .702, .1), 0, .95) for i in range(4)]
    lampe(o, (.3, 1.85, .1), .2, q)
    return o
def machine(o, c, q): # machine à coudre à manivelle
    x, y, z = c; N = lin('#1b1c20'); D = lin('#c9a24a'); o.boite((x, y + .025, z), (.42, .05, .18), BO2, None, BRI, BOIS); o.boite((x, y + .06, z), (.38, .025, .15), N, None, BRI)
    o.rond([(x + .14, y + .07, z), (x + .135, y + .2, z), (x + .1, y + .265, z), (x - .06, y + .27, z), (x - .15, y + .25, z)], lambda t: .036 - .006 * t, N, (8, 4)[q], None, BRI, True); o.rond([(x - .145, y + .27, z), (x - .145, y + .1, z)], .016, N, (6, 3)[q], None, BRI); o.rond([(x - .145, y + .1, z), (x - .145, y + .068, z)], .005, ALU, 3, None, BRI)
    o.tour([(.0, 0), (.02, 0), (.06, .008), (.068, .012), (.068, .03), (.058, .034), (0, .03)], (x + .17, y + .2, z), (16, 7)[q], ALU, BRI, (1, 0, 0))
    if q == 0: o.quad((x - .06, y + .243, z + .034), (x + .09, y + .243, z + .034), (x + .09, y + .262, z + .034), (x - .06, y + .262, z + .034), D, BRI); o.rond([(x + .02, y + .3, z), (x + .02, y + .35, z)], .013, lin('#c0392b'), 7, None, MAT, True); o.rond([(x + .23, y + .2, z + .05), (x + .28, y + .2, z + .05)], .011, BO2, 6, None, BRI, True)
def chaise_bois(o, c, ry, q):
    p = Obj(3); p.boite((0, .45, 0), (.42, .035, .4), BO, None, MAT, BOIS); [p.boite((x * .18, .225, z * .17), (.035, .45, .035), BO2, None, MAT, BOIS, '+y-y') for x in (-1, 1) for z in (-1, 1)]; [p.boite((x * .18, .68, -.18), (.035, .46, .03), BO2, axes(0, -.1), MAT, BOIS) for x in (-1, 1)]; [p.boite((0, h, -.185 - (h - .6) * .1), (.36, .06, .02), BO, None, MAT, BOIS) for h in (.66, .8, .9)]; o.colle(p, c, ry)
def couture(q):
    o = Obj(77); table(o, 1.05, .55, .74, BO, q); machine(o, (.12, .74, -.02), q); lanterne(o, (.43, .74, -.16), q); u = WAX[3]; o.toile(lambda s, t: A([-.5 + .52 * s, .752 + .02 * math.sin(s * 9) * math.sin(t * 7), .3 - .55 * t]) if t > .02 else A([-.5 + .52 * s, .74, .3]), (8, 2)[q], (4, 1)[q], BLANC, MAT, u); o.toile(lambda s, t: A([-.5 + .52 * s, .75 - .42 * t, .3 + .015 * math.sin(s * 20) * t]), (10, 2)[q], (2, 1)[q], BLANC, MAT, (u[2], u[1], u[0], u[3]))
    chaise_bois(o, (.1, 0, -.62), 0, q); o.rond([(-.95, 0, -.3), (-.95, 1.75, -.3)], .016, FER, (5, 3)[q]); o.rond([(.95, 0, -.5), (.95, 1.75, -.5)], .016, FER, (5, 3)[q]); o.rond([(-.95, 1.72, -.3), (0, 1.66, -.4), (.95, 1.72, -.5)], .008, lin('#d8d2c0'), 3)
    for i, k in enumerate((6, 1, 4)): # robes terminées, pendues au fil
        x = -.55 + i * .55; z = -.34 - i * .055; u = WAX[k]; prof = [(-.02, .1), (.0, .16), (.2, .13), (.36, .115), (.62, .19), (1.0, .27)]
        def f(s, t, x=x, z=z, a=1): i_ = t * 5; j = min(int(i_), 4); g = i_ - j; w_ = prof[j][1] * (1 - g) + prof[j + 1][1] * g; h = prof[j][0] * (1 - g) + prof[j + 1][0] * g; return A([x + (s * 2 - 1) * w_, 1.62 - h * .92, z + a * (.035 + .05 * t) * math.cos((s - .5) * PI * .96) + .012 * math.sin(s * 22) * t])
        o.toile(lambda s, t: f(s, t), (10, 3)[q], (6, 3)[q], BLANC, MAT, (u[2], u[3], u[0], u[1])); o.toile(lambda s, t: f(1 - s, t, x, z, -1), (6, 2)[q], (5, 3)[q], BLANC, MAT, u)
    o.boite((-.95, 1.98, -.3), (.9, .44, .02), FER, axes(.1), MAT, None, '+z'); X, Q, Zz = axes(.1); c = A([-.95, 1.98, -.3]) + Zz * .012; o.quad(c - X * .44 - Q * .21, c + X * .44 - Q * .21, c + X * .44 + Q * .21, c - X * .44 + Q * .21, BLANC, MAT, SIGNE[3]); return o
def pneu(o, c, R, L, q, ax=Y, col=None):
    r = R * .56; k = NOIR * 1.6 if col is None else col; o.tour([(r, L * .15), (r * 1.05, 0), (R * .8, -L * .06), (R * .96, L * .06), (R, L * .2), (R, L * .8), (R * .96, L * .94), (R * .8, L * 1.06), (r * 1.05, L), (r, L * .85), (r, L * .15)] if q == 0 else [(r, 0), (R, L * .1), (R, L * .9), (r, L), (r, 0)], c, (18, 8)[q], k, MAT, ax)
def pneus(q):
    o = Obj(79); [pneu(o, ((o.r.random() - .5) * .05, i * .185, (o.r.random() - .5) * .05), .31, .18, q) for i in range(4)]; pneu(o, (.52, .3, .16), .31, .18, q, nz([.25, .16, 1])); pneu(o, (-.62, .3, .2), .29, .17, q, nz([-.9, .2, .3]), lin('#c9c4b4'))
    if q == 0: o.rond([(.3, .36, -.55), (1.0, .36, -.55)], .16, lin('#b3372a'), 14, None, BRI, True)
    else: o.boite((.65, .36, -.55), (.7, .3, .3), lin('#b3372a'), None, BRI)
    o.boite((.62, .62, -.55), (.34, .2, .22), FER, None, MAT); o.tour([(.0, 0), (.1, 0), (.1, .03), (0, .03)], (.82, .62, -.55), (12, 6)[q], FER, MAT, (1, 0, 0)); [o.rond([(x, .22, -.55 + z), (x, 0, -.55 + z * 1.2)], .015, FER, 3) for x in (.4, .9) for z in (-.12, .12)]
    if q == 0: P = [(1.0, .45, -.5)] + [(.95 + .28 * math.cos(a), .02, .1 + .28 * math.sin(a)) for a in np.linspace(-1.5, 9.5, 22)]; o.rond(P, .011, lin('#c9742a'), 4, None, BRI)
    o.boite((-.1, 1.1, -.72), (1.2, .58, .025), BO2, axes(0, -.04), MAT, BOIS, '+z'); X, Q, Zz = axes(0, -.04); c = A([-.1, 1.1, -.72]) + Zz * .014; o.quad(c - X * .59 - Q * .28, c + X * .59 - Q * .28, c + X * .59 + Q * .28, c - X * .59 + Q * .28, BLANC, MAT, SIGNE[6]); [o.planche((x, 1.35, -.74), (x, 0, -.78), .05, .05, BO2) for x in (-.6, .4)]; return o
def bidon(o, c, ry, col, q): # bidon de 25 litres
    p = Obj(1)
    if q: p.boite((0, .2, 0), (.27, .4, .2), col, None, BRI, None, '-y'); return o.colle(p, c, ry)
    S = [(.0, .92), (.02, 1), (.3, 1), (.36, .86), (.385, .6)]; n = 12
    for i in range(len(S) - 1):
        k0 = len(p.P)
        for h, e in (S[i], S[i + 1]):
            for j in range(n + 1): a = j / n * 2 * PI; cx, cz = math.cos(a), math.sin(a); x_ = abs(cx) ** .45 * (1 if cx > 0 else -1) * .138 * e; z_ = abs(cz) ** .45 * (1 if cz > 0 else -1) * .102 * e; p.v((x_, h, z_), (cx, .1 if i < 2 else .8, cz), col * (.92 if j % 3 else 1), BRI)
        for j in range(n): p.t(k0 + j, k0 + j + 1, k0 + n + 1 + j); p.t(k0 + j + 1, k0 + n + 2 + j, k0 + n + 1 + j)
    p.boite((0, .387, 0), (.15, .01, .1), col, None, BRI); p.rond([(-.06, .38, 0), (-.05, .425, 0), (.05, .425, 0), (.07, .38, 0)], .014, col, 5, None, BRI); p.rond([(.085, .37, .03), (.085, .42, .03)], .026, col * .75, 8, None, BRI, True); return o.colle(p, c, ry)
def bidons(q): o = Obj(81); [bidon(o, (-.62 + i * .31 + (o.r.random() - .5) * .04, 0, (o.r.random() - .5) * .14 + (.0 if i % 2 else .05)), (o.r.random() - .5) * .8, var(o.r, [lin('#d9b02a'), lin('#dfba3a'), lin('#c9a024'), lin('#d9b02a'), lin('#3f74a8')][i], .15), q) for i in range(5)]; return o
def sac(o, c, R, H, tas_, q, ouvert=True):
    n = (14, 7)[q]; co = lin('#cbb488'); prof = [(R * .8, 0), (R * 1.05, H * .12), (R * 1.08, H * .5), (R * .92, H * .84), (R * .96, H), (R * 1.08, H * 1.02), (R * 1.05, H * .93)] if ouvert else [(R * .8, 0), (R * 1.08, H * .15), (R * 1.05, H * .6), (R * .7, H * .9), (R * .22, H), (R * .3, H * 1.12), (.0, H * 1.1)]; o.tour(prof if q == 0 else prof[::2], c, n, co, MAT, Y, JUTE, .035)
    if ouvert: o.tour([(R * .97, H * .9, tas_ * .75), (R * .55, H * 1.08, tas_), (0, H * 1.17, tas_ * 1.05)], c, n, tas_, MAT, Y, None, .04)
def sacs(q):
    o = Obj(83); sac(o, (-.5, 0, .1), .24, .5, lin('#efe8d4'), q); sac(o, (.05, 0, .16), .25, .46, lin('#dca83c'), q); sac(o, (.58, 0, .08), .23, .52, lin('#1c1a19'), q); sac(o, (-.25, 0, -.42), .25, .72, None, q, False); sac(o, (.34, 0, -.42), .26, .68, None, q, False)
    if q == 0: o.tour([[(.04, 0), (.045, .07)], [(.041, .068), (.038, .01), (0, .01)]], (.02, .5, .18), 10, ALU, BRI, nz([.4, 1, .2]))
    return o
def caisses(q): # casiers de boissons empilés
    o = Obj(85)
    for i, (x, y, z) in enumerate(((-.22, 0, 0), (-.2, .3, .01), (.24, 0, .02), (.23, .3, 0), (-.21, .6, .0))):
        p = Obj(2); L, H, P = .42, .28, .3; c = lin('#e6e2da'); p.boite((0, .02, 0), (L, .02, P), c, None, TEB)
        for sg in (-1, 1): [p.boite((0, h, sg * P / 2), (L, e, .012), c, None, TEB) for h, e in (((.05, .08), (.17, .035), (.25, .06)) if q == 0 else ((.14, .28),))]; [p.boite((sg * L / 2, h, 0), (.012, e, P), c, None, TEB) for h, e in (((.05, .08), (.17, .035), (.25, .06)) if q == 0 else ((.14, .28),))]
        if q == 0: [p.boite((a * L / 2, H / 2, b * P / 2), (.03, H, .03), c, None, TEB) for a in (-1, 1) for b in (-1, 1)]
        if i in (3, 4) and q == 0: [p.tour([(.027, .03), (.028, .15), (.012, .22), (.013, .25), (0, .252, lin('#d8a82a'))], (-.15 + a * .1, 0, -.09 + b * .09), 6, [lin('#5a2a14'), lin('#2f5f34')][(a + b) % 2], BRI) for a in range(4) for b in range(3)]
        o.colle(p, (x, y, z), (o.r.random() - .5) * .14)
    return o
def chaise(q): # chaise en plastique moulé
    o = Obj(87); c = lin('#eceae4'); w = TEB; o.toile(lambda u, v: A([(u - .5) * .44, .43 - .018 * math.sin(PI * u) * math.sin(PI * v) - .03 * max(0, v - .9) * 10 * 0, .21 - .42 * v]), (5, 1)[q], (4, 1)[q], c, w); o.toile(lambda u, v: A([(u - .5) * .44, .43 - .04 * v, .21 + .012 * v]), 4, 1, c, w)
    for sx in (-1, 1):
        for sz in (-1, 1): o.rond([(sx * .19, .42, sz * .18), (sx * .235, 0, sz * .235 - (.03 if sz < 0 else 0))], lambda t: .024 - .007 * t, c * .95, (5, 3)[q], None, w)
        if q == 0: o.rond([(sx * .215, .42, .17), (sx * .25, .64, .14), (sx * .25, .655, -.08), (sx * .22, .66, -.23)], .018, c, 5, None, w)
    n = 5 if q == 0 else 1
    for i in range(n): x0 = -.21 + i * .42 / n; x1 = x0 + .42 / n - (.022 if n > 1 else 0); o.toile(lambda u, v, x0=x0, x1=x1: A([x0 + (x1 - x0) * (1 - u), .45 + .32 * v, -.21 - .09 * v - .02 * (1 - ((x0 + x1) / .42) ** 2)]), 1, (3, 1)[q], c, w)
    o.toile(lambda u, v: A([(.5 - u) * (.46 - .06 * v), .76 + .1 * v + .03 * math.sin(PI * u) * v, -.3 - .028 * v - .02 * math.sin(PI * u)]), (7, 2)[q], (2, 1)[q], c, w); return o
def banc(q): o = Obj(89); o.planche((-.85, .43, 0), (.85, .43, 0), .27, .045, BO); [o.planche((x, .41, z * .09), (x + .02, 0, z * .13), .05, .07, BO2) for x in (-.68, .68) for z in (-1, 1)]; o.planche((-.68, .2, 0), (.68, .2, 0), .03, .06, BO2); return o
def jarres(q):
    o = Obj(91); T = [lin('#a5553a'), lin('#8f4a30'), lin('#b8683f'), lin('#6f3a2a')]
    for i, (x, z, e) in enumerate(((-.5, 0, 1.), (-.02, .1, .82), (.42, -.02, .95), (-.24, .42, .55), (.24, .46, .6), (.66, .38, .5))): o.tour([[(.11 * e, 0), (.24 * e, .12 * e), (.29 * e, .28 * e), (.24 * e, .43 * e), (.13 * e, .5 * e), (.15 * e, .56 * e), (.175 * e, .575 * e)], [(.15 * e, .57 * e), (.115 * e, .5 * e), (.12 * e, .3 * e, NOIR)]], (x, 0, z), (16, 8)[q], var(o.r, T[i % 4], .3), MAT)
    return o
def roue(o, c, R, q): # roue à rayons, dans le plan yz
    c = A(c, float); n = (20, 10)[q]; P = [c + A([0, math.cos(a), math.sin(a)]) * R for a in np.linspace(0, 2 * PI, n + 1)]; o.rond(P, .024, NOIR * 1.5, (6, 3)[q]); o.rond([c - A([.05, 0, 0]), c + A([.05, 0, 0])], .03, FER, (7, 4)[q], None, MAT, True)
    if q == 0: P = [c + A([0, math.cos(a), math.sin(a)]) * (R - .03) for a in np.linspace(0, 2 * PI, 17)]; o.rond(P, .01, ALU, 3, None, BRI); [o.rond([c + A([.02 * (-1) ** k, 0, 0]), c + A([0, math.cos(k * PI / 5), math.sin(k * PI / 5)]) * (R - .03)], .004, ALU, 3, None, BRI) for k in range(10)]
def charrette(g):
    def f(q):
        o = Obj(93 + g); h = .66
        for k in range((5, 1)[q]): n = (5, 1)[q]; o.planche((-.95, h, -.45 + .9 * (k + .5) / n), (.95, h, -.45 + .9 * (k + .5) / n), .9 / n - .012 * (n > 1), .028, var(o.r, BO, .4))
        for z in (-1, 1): o.planche((-1.0, h - .06, z * .36), (1.75, h - .02, z * .36), .05, .07, BO2); o.planche((-.95, h + .16, z * .45), (.95, h + .16, z * .45), .03, .1, BO, (0, 0, 1)); roue(o, (0, .4, 0) if False else (-.05, .4, z * .56), .4, q) if False else None
        for z in (-1, 1): p = Obj(1); roue(p, (0, 0, 0), .4, q); o.colle(p, (-.05, .41, z * .56), PI / 2)
        o.rond([(-.05, .41, -.6), (-.05, .41, .6)], .02, FER, (6, 3)[q]); o.rond([(1.72, h - .02, -.42), (1.72, h - .02, .42)], .022, BO2, (6, 3)[q]); o.planche((1.1, h - .06, 0), (1.12, .0, 0), .05, .05, BO2)
        if g == 0:
            for i in range(8): bidon(o, (-.72 + (i % 4) * .44, h + .015, -.2 + (i // 4) * .4), .1 * (i % 3 - 1), var(o.r, [lin('#d9b02a'), lin('#c9a024'), lin('#3f74a8'), lin('#dfba3a')][i % 4], .2), q)
        elif g == 1:
            for i in range(3): p = v_igname(q); o.colle(p, (-.55 + i * .5, h + .015, .02), PI / 2 + (i - 1) * .1, 1.35)
        else: # noix de coco et parasol
            rg = [(-.6 + i * .2, .0, -.32 + j * .21) for i in range(7) for j in range(4)] + [(-.5 + i * .2, .15, -.22 + j * .21) for i in range(6) for j in range(3)] + [(-.4 + i * .2, .3, -.1 + j * .21) for i in range(5) for j in range(2)]
            for i, (x, y, z) in enumerate(rg):
                if q and i % 3: continue
                o.fruit((x + (o.r.random() - .5) * .04, h + .11 + y, z + (o.r.random() - .5) * .04), (.1 + .012 * o.r.random()) * (1.5 if q else 1), var(o.r, [lin('#6f8f35'), lin('#87993f'), lin('#5b7a2c')][i % 3], .3), *((7, 5) if q == 0 else (5, 3)))
            ombrelle(o, q, (-.75, h, 0), 1.2, 1.75)
        return o
    return f
def poubelle(q): o = Obj(97); o.tour([(.2, 0), (.25, .03), (.27, .28), (.285, .3), (.27, .32), (.27, .62), (.285, .64), (.25, .84), (.27, .86)], (0, 0, 0), (18, 8)[q], lin('#d8dadc'), TEB); o.tour([(.28, .85), (.285, .88), (.2, .92), (0, .93)], (0, 0, 0), (18, 8)[q], lin('#c8cacc'), TEB); return o
def panneau(g):
    def f(q):
        L, y0, y1 = (1.7, 1.3, 1.7) if g == 7 else (1.2, 1.12, 1.72); o = Obj(99 + g); o.boite((0, (y0 + y1) / 2, 0), (L + .04, y1 - y0 + .04, .03), BO2, None, MAT, BOIS, '+z-z')
        for sg in (-1, 1): p = [(-L / 2 * sg, y0, .016 * sg), (L / 2 * sg, y0, .016 * sg), (L / 2 * sg, y1, .016 * sg), (-L / 2 * sg, y1, .016 * sg)]; o.quad(*p, BLANC, MAT, SIGNE[g])
        for x in (-.47 * L, .47 * L): o.boite((x, .88, 0), (.05, 1.76, .05), BO2, None, MAT, BOIS, '-y')
        return o
    return f
def linge(q): # linge qui sèche entre deux piquets
    o = Obj(107); r = o.r; fil = lambda t: A([-1.8 + 3.6 * t, 1.72 - .16 * math.sin(PI * t), 0]); [o.rond([(x, 0, 0), (x * .99, 1.75, 0)], .03, BO2, (6, 3)[q], None, MAT, False, BOIS) for x in (-1.8, 1.8)]; o.rond([fil(t) for t in np.linspace(0, 1, (9, 4)[q])], .006, lin('#d8d2c0'), 3); t = .06
    for i in range(6):
        l = (.13, .11, .16, .1, .14, .12)[i]; h = (.95, .6, 1.05, .55, .8, .62)[i]; k = [0, None, 6, None, 3, None][i]; c = BLANC if k is not None else [lin('#cfd8de'), lin('#c44a3c'), lin('#3f74a8')][i // 2]; t0, t1 = t, t + l; ph = r.random() * 6; u = WAX[k] if k is not None else None
        o.toile(lambda s, v: fil(t0 + (t1 - t0) * s) - Y * h * v + A([0, 0, (.01 + .05 * v) * math.sin(s * 9 + ph) + .03 * v]), (8, 2)[q], (4, 1)[q], c, MAT, None if u is None else (u[2], u[3], u[0], u[1])); t = t1 + .025
    return o
def apatam(q): # paillote : poteaux, toit de paille à quatre pans, bancs
    o = Obj(109); r = o.r; S = 1.7; [o.rond([(x * S, 0, z * S), (x * S * .98 + .03, 1.2, z * S), (x * S * .96, 2.3, z * S * .96)], .06, BO2, (7, 3)[q], None, MAT, False, BOIS) for x in (-1, 1) for z in (-1, 1)]; P0, P1 = lin('#a98d55'), lin('#7f6538')
    for k in range(4):
        a = k * PI / 2; X, Zz = A([math.cos(a), 0, -math.sin(a)]), A([math.sin(a), 0, math.cos(a)])
        for et in range((5, 1)[q]): # rangs de paille qui se chevauchent
            n, np_ = (5, 1)[q], (6, 2)[q]; v0, v1 = et / n, min(1, (et + 1.35) / n); e = lambda v: 2.35 * (1 - v) + .06
            for p in range(np_): # panneaux de paille : la même botte, prise à un endroit différent
                f = lambda u, v, p=p: (lambda U, V: X * (U * 2 - 1) * e(V) + Zz * e(V) + Y * (2.12 + 1.55 * V + .05 * (1 - v) + (.03 * math.sin(U * 47 + et * 2 + k) * (1 - v) if q == 0 else 0)))((p + u) / np_, v0 + (v1 - v0) * v); uv = sous(r, PANIER, .62, .7); o.toile(f, (4, 1)[q], 2 if q == 0 else 1, lambda u, v: mix(P1, P0, v ** .5) * (1.1 + .4 * r.random()), MAT, uv)
    o.tour([(.16, 3.55), (.1, 3.72), (.03, 3.95), (0, 4.0)], (0, 0, 0), (8, 4)[q], P1, MAT)
    for sg in (-1, 1): o.planche((-1.3, .44, sg * 1.25), (1.3, .44, sg * 1.25), .3, .05, BO); [o.planche((x, .42, sg * 1.25), (x, 0, sg * 1.25), .24, .06, BO2, (1, 0, 0)) for x in (-1.0, 1.0)]
    return o
def filet(q): # filets de pêche en tas, flotteurs
    o = Obj(111); JU, JV = JUTE[2] - JUTE[0], JUTE[3] - JUTE[1]
    for cx, cz, R, H, c, ph in ((0, 0, .95, .34, '#3f8a92', 0.), (.78, .42, .5, .22, '#6f8f58', 2.), (-.7, .5, .42, .16, '#3f8a92', 4.)): # tas mou, plein de creux
        n = (26, 9)[q]; h = lambda x, z: H * max(0., 1 - (x * x + z * z) * (1 + .25 * math.sin(math.atan2(z, x) * 3 + ph))) ** .55 * (.82 + .16 * math.sin(x * 9 + ph) * math.sin(z * 8 + 1) + .1 * math.sin(x * 17 - z * 13 + ph)); k = len(o.P)
        o.toile(lambda u, v: A([cx + (u * 2 - 1) * R * 1.05, h((u * 2 - 1) * 1.05, 1.05 - v * 2.1) - .012, cz + (1.05 - v * 2.1) * R * .8]), n, n, lin(c), MAT); o.U[k:] = [(JUTE[0] + JU * min(1, max(0, .5 + (p[0] - cx) * .5)), JUTE[1] + JV * min(1, max(0, .5 + (p[2] - cz) * .5))) for p in o.P[k:]]
    if q == 0: [o.fruit((math.cos(a) * (.3 + .3 * o.r.random()), .3 - .1 * o.r.random(), math.sin(a) * .45), (.035, .055), [lin('#e08a2a'), BLANC, lin('#d8402c')][i % 3], 6, 4, nz(o.r.normal(size=3))) for i, a in enumerate(np.linspace(0, 6, 13))]
    return o
def cargo(q): # porte-conteneurs au mouillage, vu de loin : 150 m
    o = Obj(201); r = o.r; n = (20, 8)[q]; st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); blanc = lin('#e8e6df'); rouge = lin('#7c2a20'); CT = [lin(c) for c in ('#b5442c', '#1f5f8f', '#2f7a4c', '#c98a2a', '#8f8f8a', '#7a2f4a', '#d9d4c6', '#20405a')]
    for sg in (-1, 1):
        for v0, v1, col, w in ((0., .3, rouge, MAT), (.3, 1., BLANC, TEI)):
            o.toile(lambda u, v, sg=sg, v0=v0, v1=v1: (lambda t, y: A([-75 + 150 * t + 8 * y * st(.8, 1, t), -1.5 + 11.5 * y + 3.2 * y * st(.84, .97, t), sg * 12.5 * min(1, max(0, 1 - t) * 5) ** .62 * min(1, t * 9 + .45) ** .5 * (1 - .3 * (1 - y) * st(.7, 1, t))]))(u if sg > 0 else 1 - u, v0 + (v1 - v0) * v), n, 2 if v0 else 1, col, w)
    o.boite((-3, 9.7, 0), (138, .4, 23), lin('#5c3228')); o.quad((-75, -1.5, -9), (-75, -1.5, 9), (-75, 10, 9), (-75, 10, -9), BLANC, TEI)
    for b in range(8):
        x = -40 + b * 13.2; hmax = [4, 5, 5, 4, 5, 4, 3, 2][b]
        for h in range(hmax):
            z = -11.2
            while z < 10:
                l = min(11.2 - z, 2.5 * (1 + int(r.random() * 3)));
                if h < hmax - 1 or r.random() < .7: o.boite((x, 10.2 + 1.3 + h * 2.62, z + l / 2), (12.2, 2.6, l - .06), CT[int(r.random() * 8)] * (.75 + r.random() * .4), None, MAT, None, '-y')
                z += l
    o.boite((-59, 20, 0), (12, 20, 20), blanc); o.boite((-59, 31.2, 0), (9, 2.6, 25), blanc); o.boite((-67, 25, 0), (6, 14, 6), lin('#c9702a')); o.boite((-67, 32.4, 0), (6.1, 2, 6.1), NOIR)
    o.V = []
    for k in range(6): y = 13 + k * 3.1; o.V.append(len(o.P)); o.quad((-52.95, y, 8.6), (-52.95, y, -8.6), (-52.95, y + 1.1, -8.6), (-52.95, y + 1.1, 8.6), lin('#ffdf9a'), MAT); [o.quad((-64 if sg > 0 else -54, y, sg * 10.05), (-54 if sg > 0 else -64, y, sg * 10.05), (-54 if sg > 0 else -64, y + 1.1, sg * 10.05), (-64 if sg > 0 else -54, y + 1.1, sg * 10.05), lin('#ffdf9a'), MAT) for sg in (-1, 1)]
    for p, h in (((-59, 33, 0), 12), ((70, 13, 0), 12)): o.rond([p, (p[0], p[1] + h, 0)], .28, blanc, 4); o.tour([(0, -2.2), (2.2, 0), (0, 2.2)], (p[0], p[1] + h, 0), 5, lin('#fff0c8'), LAM)
    for x, z in ((-52, 11), (-52, -11), (20, 12), (20, -12), (60, 0)): o.tour([(0, -1.7), (1.7, 0), (0, 1.7)], (x, 24 if x > 0 else 30, z), 5, lin('#ffd9a0'), LAM)
    return o
def pirogue(q): # pirogue de pêche : coque en sections, bancs, bandes peintes (image à part)
    o = Obj(113); L = 9.2; n = (22, 8)[q]; k = 5 if q == 0 else 3; r = o.r
    larg = lambda t: .74 * max(.0, math.sin(PI * min(1, max(0, t))) ** .62) + .02; livet = lambda t: .78 + 1.05 * abs(t * 2 - 1) ** 3.2; quille = lambda t: .02 + .82 * abs(t * 2 - 1) ** 4.2
    def sec(t, a, e=0.): b, h0, h1 = larg(t) - e, quille(t) + e, livet(t); s_ = math.sin(a * PI / 2) ** .8; return A([(-L / 2 + L * t), h0 + (h1 - h0) * (1 - math.cos(a * PI / 2)) ** .95, b * s_])
    for sg in (-1, 1):
        f = lambda u, v, sg=sg, e=0.: sec(u, v, e) * A([1, 1, sg]); g = lambda u, v, sg=sg: sec(u, v, .045) * A([1, 1, sg])
        if sg > 0: o.toile(lambda u, v: f(u, v), n, k, BLANC, MAT, (0, 0, 1, 1)); o.toile(lambda u, v: g(1 - u, v), n, k - 1, BO2, MAT, None)
        else: o.toile(lambda u, v: f(1 - u, v), n, k, BLANC, MAT, (1, 0, 0, 1)) if False else o.toile(lambda u, v: f(1 - u, v), n, k, BLANC, MAT, (0, 0, 1, 1)); o.toile(lambda u, v: g(u, v), n, k - 1, BO2, MAT, None)
        o.toile(lambda u, v, sg=sg: (sec(u, 1, -.03 + .085 * v) + Y * .012) * A([1, 1, sg]) if sg > 0 else (sec(1 - u, 1, -.03 + .085 * v) + Y * .012) * A([1, 1, sg]), n, 1, lin('#c9b48c'), MAT)
    for i, t in enumerate((.2, .33, .46, .59, .72, .83)):
        if q and i % 2: continue
        b = larg(t) - .05; o.planche((-L / 2 + L * t, livet(t) - .16, -b), (-L / 2 + L * t, livet(t) - .16, b), .2, .035, BO)
    if q == 0:
        for z in (-.18, .22): o.rond([(-2.6, .72, z), (2.2, .8, z + .1)], .022, BO3, 5, None, MAT, True); o.boite((2.5, .82, z + .1), (.7, .02, .15), BO3, axes(-.02), MAT, BOIS)
        o.tour([(.42, 0), (.36, .14), (.15, .22), (0, .23)], (-.4, .32, 0), 14, lin('#2f7a6a'), MAT, Y, JUTE, .08)
    return o

PIECES = dict(etalA=etalA, etalB=etalB, etalC=etalC, tomate=v_tomate, orange=v_orange, oignon=v_oignon, avocat=v_avocat, mangue=v_mangue, coco=v_coco, piment=v_piment, ananas=v_ananas, plantain=v_plantain, igname=v_igname, cereale=v_cereale, pain=v_pain, pasteque=v_pasteque, pagne=v_pagne, feuilles=v_feuilles,
              parasol=parasol, kios0=kiosque(0), kios1=kiosque(1), kios2=kiosque(2), kios3=kiosque(3), cafet=cafet, cuisine=cuisine, pagnes=pagnes, couture=couture, pneus=pneus, bidons=bidons, sacs=sacs, caisses=caisses, chaise=chaise, banc=banc, jarres=jarres, char0=charrette(0), char1=charrette(1), char2=charrette(2), poubelle=poubelle,
              pan0=panneau(2), pan1=panneau(3), pan2=panneau(7), linge=linge, apatam=apatam, filet=filet, pirogue=pirogue, cargo=cargo)
def un(a): # une pièce, dans son propre processus
    nom, q = a; o = PIECES[nom](q); petit = nom in ('tomate', 'orange', 'oignon', 'avocat', 'mangue', 'coco', 'piment', 'ananas', 'plantain', 'igname', 'cereale', 'pain', 'pasteque', 'pagne', 'feuilles'); o.reste = .42 if petit else 0.; o.fini((.35 if petit else 9. if nom == 'cargo' else 1.2), (20, 14)[q], .34 if petit else .36);
    if nom == 'cargo': f = (np.abs(np.asarray(o.P)[:, 0] + 59) < 6.2) & (np.asarray(o.C)[:, 0] > .5) & (np.asarray(o.C)[:, 2] < np.asarray(o.C)[:, 0] * .55); o.L[f] = 1.
    return nom + str(q), (o.P, o.N, o.U, o.C, o.W, o.T, o.L)
if __name__ == '__main__':
    import time, multiprocessing as mp; t0 = time.time(); noms = [a for a in sys.argv[1:] if a in PIECES] or list(PIECES); P = {}
    with mp.get_context('fork').Pool(4) as pool:
        for nom, d in pool.imap(un, [(n, q) for n in noms for q in (0, 1)]):
            m = Maille(); m.P, m.N, m.U, m.C, m.W, m.T, m.L = d; P[nom] = m; print(f'{nom} {len(m.T)}', end=' | ', flush=True)
    k = ecrire(P, RACINE + '/assets/rue/' + ('objets.zv' if len(noms) == len(PIECES) else 'essai.zv')); print(f'\n{round(k / 1024)} Ko, {time.time() - t0:.1f} s')
