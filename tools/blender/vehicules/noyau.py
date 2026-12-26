"""Atelier de carrosserie : surfaces tendues (B-splines), découpes de tôle, joints, creux, pièces moulées, ombrage doux, export compact.
Repère du jeu : x = gauche, y = haut, z = avant. On modèle le côté gauche (x >= 0) puis on fait le miroir."""
import json, math, struct
import numpy as np, shapely
import mapbox_earcut as earcut
from shapely.geometry import Polygon, LineString, MultiPolygon, box, Point
from shapely.ops import unary_union
from scipy.interpolate import BSpline, PchipInterpolator, CubicSpline

A = np.array
def nz(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rgb(h): # couleur d'écran -> linéaire
    c = A([(h >> 16 & 255), (h >> 8 & 255), h & 255]) / 255.; return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4))
def rond(p, r, s=3): # polygone aux coins arrondis
    return p.buffer(-r, join_style=2).buffer(r, quad_segs=s)
def poly(*pts): return Polygon(pts)

class Soupe:
    """triangles : P positions, N normales, W coordonnées déroulées (longueur depuis le nez, niveau), R zone"""
    def __init__(s, P=None, N=None, W=None, R=None):
        s.P = np.zeros((0, 3, 3)) if P is None else P; s.N = np.zeros((0, 3, 3)) if N is None else N; s.W = np.zeros((len(s.P), 3, 2)) if W is None else W
        s.R = np.full(len(s.P), 'tole', dtype=object) if R is None else R
    def add(s, o): s.P = np.concatenate([s.P, o.P]); s.N = np.concatenate([s.N, o.N]); s.W = np.concatenate([s.W, o.W]); s.R = np.concatenate([s.R, o.R]); return s
    def sel(s, m): return Soupe(s.P[m], s.N[m], s.W[m], s.R[m])
    def zone(s, *n): return s.sel(np.isin(s.R, n))
    def drop(s, m): return s.sel(~m)
    def coords(s, vue):
        P = s.P
        if vue == 'cote': return P[..., 2], P[..., 1], s.N[..., 0].mean(1)
        if vue == 'avant': return P[..., 0], P[..., 1], s.N[..., 2].mean(1)
        if vue == 'arriere': return P[..., 0], P[..., 1], -s.N[..., 2].mean(1)
        if vue == 'haut': return P[..., 0], P[..., 2], s.N[..., 1].mean(1)
        if vue == 'nez': return s.W[..., 0], P[..., 1], np.where(s.W[..., 0].mean(1) < 9, 1., -1.)
        if vue == 'queue': return s.W[..., 1], P[..., 1], np.ones(len(P))
    def cut(s, pg, vue, nom, seuil=.12, dans=('tole',), cond=None):
        """découpe la peau par un polygone vu de côté, d'avant, du dessus ou déroulé ; l'intérieur devient la zone « nom »"""
        pg = pg if pg.is_valid else pg.buffer(0)
        if pg.is_empty: return s
        a, b, d = s.coords(vue); x0, y0, x1, y1 = pg.bounds
        m = (d > seuil) & np.isin(s.R, dans) & (a.max(1) > x0) & (a.min(1) < x1) & (b.max(1) > y0) & (b.min(1) < y1)
        if cond is not None: m &= cond(s)
        ix = np.nonzero(m)[0]
        if not len(ix): return s
        T = np.stack([a[ix], b[ix]], -1); ar = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 2, 0] - T[:, 0, 0]) * (T[:, 1, 1] - T[:, 0, 1]); ok = np.abs(ar) > 1e-10; ix = ix[ok]; T = T[ok]; ar = ar[ok]
        tp = shapely.polygons(T); shapely.prepare(pg); full = shapely.contains_properly(pg, tp); hit = shapely.intersects(pg, tp) & ~full; s.R[ix[full]] = nom
        ih = np.nonzero(hit)[0]
        if not len(ih): return s
        I = shapely.intersection(tp[ih], pg); D = shapely.difference(tp[ih], pg); nP, nN, nW, nR = [], [], [], []; rm = np.zeros(len(s.P), bool)
        for q, k in enumerate(ih):
            if I[q].area < abs(ar[k]) * .5 * 1e-4: continue
            g = ix[k]; rm[g] = True; t = T[k]
            for piece, r in ((I[q], nom), (D[q], s.R[g])):
                for pc in (piece.geoms if hasattr(piece, 'geoms') else [piece]):
                    if pc.geom_type != 'Polygon' or pc.area < 1e-9: continue
                    rings = [A(pc.exterior.coords)[:-1]] + [A(h.coords)[:-1] for h in pc.interiors]; v = np.concatenate(rings); tri = earcut.triangulate_float64(v, np.cumsum([len(h) for h in rings]).astype(np.uint32)).reshape(-1, 3)
                    if not len(tri): continue
                    l1 = ((v[:, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (v[:, 1] - t[0, 1])) / ar[k]; l2 = ((t[1, 0] - t[0, 0]) * (v[:, 1] - t[0, 1]) - (v[:, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])) / ar[k]; L = np.stack([1 - l1 - l2, l1, l2], 1)
                    c = v[tri]; sg = (c[:, 1, 0] - c[:, 0, 0]) * (c[:, 2, 1] - c[:, 0, 1]) - (c[:, 2, 0] - c[:, 0, 0]) * (c[:, 1, 1] - c[:, 0, 1]); fl = sg * ar[k] < 0; tri[fl] = tri[fl][:, ::-1]
                    B = L[tri]; nP.append(B @ s.P[g]); nN.append(nz(B @ s.N[g])); nW.append(B @ s.W[g]); nR.append(np.full(len(tri), r, dtype=object))
        keep = s.drop(rm)
        if nP: keep.add(Soupe(np.concatenate(nP), np.concatenate(nN), np.concatenate(nW), np.concatenate(nR)))
        s.P, s.N, s.W, s.R = keep.P, keep.N, keep.W, keep.R; return s
    def joint(s, ligne, vue, larg=.0045, dans=('tole',), nom='joint', bord=.007, **k):
        """joint de porte ou de capot : fente noire et arêtes de tôle arrondies"""
        l = ligne if isinstance(ligne, (LineString, shapely.geometry.MultiLineString)) else ligne.exterior if hasattr(ligne, 'exterior') else ligne
        l = l.simplify(.0012); s.cut(l.buffer(larg / 2 + bord, cap_style=2, join_style=1, quad_segs=1), vue, '_bord', dans=dans, **k); s.cut(l.buffer(larg / 2, cap_style=2, join_style=2), vue, nom, dans=('_bord',), **k)
        m = s.R == '_bord'
        if m.any(): # les normales basculent vers la fente : le bord accroche la lumière
            a, b, _ = s.coords(vue); a = a[m]; b = b[m]; pt = shapely.points(a, b); dist = shapely.distance(l, pt); w = np.clip(1 - (dist - larg / 2) / bord, 0, 1) ** 1.5; pr = shapely.line_interpolate_point(l, shapely.line_locate_point(l, pt)) if l.geom_type != 'MultiLineString' else shapely.shortest_line(pt, l)
            if l.geom_type == 'MultiLineString': c = shapely.get_coordinates(pr).reshape(a.shape + (2, 2)); qa, qb = c[..., 1, 0], c[..., 1, 1]
            else: qa, qb = shapely.get_x(pr), shapely.get_y(pr)
            da, db = qa - a, qb - b; n = np.hypot(da, db) + 1e-9; da /= n; db /= n; T = np.zeros(s.P[m].shape); ax = {'cote': (2, 1), 'avant': (0, 1), 'arriere': (0, 1), 'haut': (0, 2)}.get(vue)
            if ax: T[..., ax[0]] = da; T[..., ax[1]] = db
            else: # vue déroulée : tangente horizontale de la peau
                N = s.N[m]; h = np.stack([N[..., 2], 0 * N[..., 0], -N[..., 0]], -1); h = nz(h); h *= (1 if vue == 'nez' else -1); T = h * da[..., None]; T[..., 1] += db
            s.N[m] = nz(s.N[m] + T * (w * .75)[..., None]); s.R[m] = dans[0]
        return s
    def move(s, d): return Soupe(s.P + s.N * d, s.N.copy(), s.W.copy(), s.R.copy())
    def bords(s): # arêtes libres (p, q, normale) orientées, la zone à leur gauche
        if not len(s.P): return np.zeros((0, 2, 3)), np.zeros((0, 2, 3))
        k = np.round(s.P.reshape(-1, 3) * 2e4).astype(np.int64); _, id = np.unique(k, axis=0, return_inverse=True); id = id.reshape(-1, 3); E = {}; 
        for t in range(len(id)):
            for a, b in ((0, 1), (1, 2), (2, 0)):
                i, j = id[t, a], id[t, b]
                if i == j: continue
                if (j, i) in E: del E[(j, i)]
                else: E[(i, j)] = (t, a, b)
        if not E: return np.zeros((0, 2, 3)), np.zeros((0, 2, 3))
        v = A(list(E.values())); return np.stack([s.P[v[:, 0], v[:, 1]], s.P[v[:, 0], v[:, 2]]], 1), np.stack([s.N[v[:, 0], v[:, 1]], s.N[v[:, 0], v[:, 2]]], 1)
    def paroi(s, d, sens=1, garde=None): # paroi d'un creux de profondeur d (vers l'intérieur)
        E, N = s.bords()
        if garde is not None and len(E): k = garde(E.mean(1)); E = E[k]; N = N[k]
        if not len(E): return Soupe()
        p, q = E[:, 0], E[:, 1]; p2, q2 = p - N[:, 0] * d, q - N[:, 1] * d; T = np.concatenate([np.stack([p, q, q2], 1), np.stack([p, q2, p2], 1)]); T = T if sens > 0 else T[:, ::-1]; n = nz(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); return Soupe(T, np.repeat(n[:, None], 3, 1))

def nappe(anneaux, nu=(16, 34, 14), nv=26, mods=()):
    """peau lisse tendue sur des anneaux horizontaux. anneau = dict(y=[(z,y)...] ou nombre, yn, yt, w=(avant,milieu,arrière), zf, zr, z1, z2, nf, nr)"""
    nf, ns, nr = nu; ph = np.linspace(0, 1, nf + 1); C = []
    for a in anneaux:
        wF, wM, wR = a['w'] if isinstance(a['w'], (tuple, list)) else (a['w'],) * 3; z1, z2, zf, zr = a['z1'], a['z2'], a['zf'], a['zr']; ef, er = 2 / a.get('nf', 3.), 2 / a.get('nr', 3.2)
        t = np.pi / 2 * (ph * .55 + .45 * (1 - np.cos(ph * np.pi)) / 2); x1 = wF * np.sin(t) ** ef; zz1 = z1 + (zf - z1) * np.cos(t) ** ef; zz1[-1] = z1; x1[-1] = wF
        fz = np.linspace(0, 1, ns + 1)[1:]; zs = z1 + (z2 - z1) * fz; zm = a.get('zm', (z1 + z2) / 2); tz = np.where(zs > zm, (zs - zm) / max(z1 - zm, 1e-6), (zm - zs) / max(zm - z2, 1e-6)); h = tz * tz * (3 - 2 * tz); xs = np.where(zs > zm, wM + (wF - wM) * h, wM + (wR - wM) * h)
        ph2 = np.linspace(1, 0, nr + 1)[1:]; t2 = np.pi / 2 * (ph2 * .55 + .45 * (1 - np.cos(ph2 * np.pi)) / 2); x2 = wR * np.sin(t2) ** er; zz2 = z2 + (zr - z2) * np.cos(t2) ** er
        y = a['y']; fy = (lambda z, c=y: np.full(np.shape(z), float(c))) if np.isscalar(y) else (lambda z, f=PchipInterpolator(*zip(*sorted(y))), l=sorted(y): f(np.clip(z, l[0][0], l[-1][0])))
        y1, y2 = float(fy(z1)), float(fy(z2)); k1 = sstep(0, 1, np.sin(t)); k2 = sstep(0, 1, np.sin(t2)); Y = np.concatenate([a.get('yn', y1) + (y1 - a.get('yn', y1)) * k1, fy(zs), a.get('yt', y2) + (y2 - a.get('yt', y2)) * k2])
        if a.get('yz'): Y = np.concatenate([fy(zz1), fy(zs), fy(zz2)]) # profil continu du nez à la poupe
        C.append(np.stack([np.concatenate([x1, xs, x2]), Y, np.concatenate([zz1, zs, zz2])], -1))
    C = A(C); n = len(C); k = 3; d = np.linalg.norm(np.diff(C, axis=0), axis=-1).mean(1); g = np.concatenate([[0], np.cumsum(np.sqrt(d + 1e-4))]); g /= g[-1]
    kn = np.concatenate([[0] * (k + 1), [g[i + 1:i + k + 1].mean() for i in range(n - k - 1)], [1] * (k + 1)]); f = BSpline(kn, C, k); gv = np.linspace(0, 1, 400); S0 = f(gv); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S0, axis=0), axis=-1).mean(1))]); v = np.interp(np.linspace(0, L[-1], nv + 1), L, gv)
    def ev(u, vv): # position avec retouches
        P = f(vv)
        for m in mods: P = m(P)
        return P
    P = ev(None, v); e = 1e-3; Pa, Pb = ev(None, np.clip(v - e, 0, 1)), ev(None, np.clip(v + e, 0, 1)); dv = Pb - Pa
    Q = np.concatenate([P[:, 1:2] * [-1, 1, 1], P, P[:, -2:-1] * [-1, 1, 1]], 1); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q[nv // 3], axis=0), axis=-1) + 1e-9)]); du = np.gradient(Q, s, axis=1)[:, 1:-1]
    N = np.cross(du, dv); bad = np.linalg.norm(N, axis=-1) < 1e-10; N = nz(N); N[bad] = [0, 1, 0]; N[:, 0, 0] = 0; N[:, -1, 0] = 0; N = nz(N)
    ref = P[int(nv * .42)]; arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ref, axis=0), axis=-1))]); W = np.stack([np.broadcast_to(arc, P.shape[:2]), np.broadcast_to(arc[-1] - arc, P.shape[:2])], -1)
    a, b, c, dd = np.s_[:-1, :-1], np.s_[:-1, 1:], np.s_[1:, 1:], np.s_[1:, :-1]
    def quad(X): # diagonale la plus courte
        q = [X[i].reshape(-1, X.shape[-1]) for i in (a, b, c, dd)]; return q
    p, n_, w = quad(P), quad(N), quad(W); short = np.linalg.norm(p[0] - p[2], axis=1) <= np.linalg.norm(p[1] - p[3], axis=1)
    def tris(q): return np.concatenate([np.where(short[:, None, None], np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[1], q[3]], 1)), np.where(short[:, None, None], np.stack([q[0], q[2], q[3]], 1), np.stack([q[1], q[2], q[3]], 1))])
    TP, TN, TW = tris(p), tris(n_), tris(w); fn = np.cross(TP[:, 1] - TP[:, 0], TP[:, 2] - TP[:, 0]); ok = np.linalg.norm(fn, axis=1) > 1e-9; TP, TN, TW, fn = TP[ok], TN[ok], TW[ok], fn[ok]
    if (fn * TN.mean(1)).sum(1).mean() < 0: TP, TN, TW = TP[:, ::-1], TN[:, ::-1], TW[:, ::-1]
    return Soupe(TP.copy(), TN.copy(), TW.copy())

# ---------- pièces pleines : (P n×3×3, N n×3×3) ----------
class Piece:
    def __init__(s, P, N): s.P, s.N = np.asarray(P, float), np.asarray(N, float)
    def t(s, pos=(0, 0, 0), rot=(0, 0, 0), ech=1.): # échelle, rotation (x puis y puis z), translation
        e = np.broadcast_to(A(ech, float), 3); cx, sx, cy, sy, cz, sz = [f(r) for r in rot for f in (math.cos, math.sin)]
        R = A([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ A([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ A([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); P = (s.P * e) @ R.T + A(pos); N = nz(s.N / e) @ R.T
        if np.prod(e) < 0: P, N = P[:, ::-1], N[:, ::-1]
        return Piece(P, N)
    def mir(s): return Piece((s.P * [-1, 1, 1])[:, ::-1], (s.N * [-1, 1, 1])[:, ::-1])
    def __add__(s, o): return Piece(np.concatenate([s.P, o.P]), np.concatenate([s.N, o.N]))
def grille2(P, N, ferme_u=False): # grille (i,j,3) -> triangles
    q = lambda X: [X[:-1, :-1].reshape(-1, 3), X[1:, :-1].reshape(-1, 3), X[1:, 1:].reshape(-1, 3), X[:-1, 1:].reshape(-1, 3)]
    p, n = q(P), q(N); T = np.concatenate([np.stack([p[0], p[1], p[2]], 1), np.stack([p[0], p[2], p[3]], 1)]); M = np.concatenate([np.stack([n[0], n[1], n[2]], 1), np.stack([n[0], n[2], n[3]], 1)]); f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ok = np.linalg.norm(f, axis=1) > 1e-12; T, M, f = T[ok], M[ok], f[ok]; fl = (f * M.sum(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]; M[fl] = M[fl][:, ::-1]; return Piece(T, M)
def sbox(w, h, d, r=.01, k=1): # boîte aux arêtes arrondies
    H = A([w, h, d]) / 2.; r = min(r, H.min() * .98); an = [math.pi / 4 * i / k for i in range(k + 1)]; L = [(-1, a) for a in reversed(an)] + [(1, a) for a in an]; out = None
    for ax in range(3):
        for sg in (1, -1):
            b, c = (ax + 1) % 3, (ax + 2) % 3; P = np.zeros((len(L), len(L), 3)); N = np.zeros_like(P)
            for i, (s1, a1) in enumerate(L):
                for j, (s2, a2) in enumerate(L):
                    n = np.zeros(3); n[ax] = sg; n[b] = s1 * math.tan(a1); n[c] = s2 * math.tan(a2); n /= np.linalg.norm(n); p = np.zeros(3); p[ax] = sg * (H[ax] - r); p[b] = s1 * (H[b] - r); p[c] = s2 * (H[c] - r); P[i, j] = p + n * r; N[i, j] = n
            g = grille2(P, N); out = g if out is None else out + g
    return out
def boite(w, h, d): # boîte simple, 12 triangles
    H = A([w, h, d]) / 2.; T, M = [], []
    for ax in range(3):
        for sg in (1, -1):
            b, c = (ax + 1) % 3, (ax + 2) % 3; q = []
            for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = np.zeros(3); p[ax] = sg * H[ax]; p[b] = s1 * H[b]; p[c] = s2 * H[c]; q.append(p)
            q = q if sg > 0 else q[::-1]; n = np.zeros(3); n[ax] = sg; T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; M += [[n] * 3] * 2
    return Piece(T, M)
def tour(prof, n=24, lisse=True, a0=0., a1=2 * math.pi, axe='x'): # solide de révolution ; prof = [(rayon, position axiale)...]
    pr = A(prof, float); an = np.linspace(a0, a1, n + 1); d = np.gradient(pr, axis=0) if lisse else None; out = None
    def pose(r, h): # r, h -> 3D
        c, s = np.cos(an), np.sin(an); X = {'x': (h + 0 * c, r * c, r * s), 'y': (r * s, h + 0 * c, r * c), 'z': (r * c, r * s, h + 0 * c)}[axe]; return np.stack(X, -1)
    if lisse: P = np.stack([pose(r, h) for r, h in pr]); N = np.stack([pose(dh, -dr) for dr, dh in d]); return grille2(P, nz(N))
    for i in range(len(pr) - 1):
        dr, dh = pr[i + 1] - pr[i]; P = np.stack([pose(*pr[i]), pose(*pr[i + 1])]); N = nz(np.stack([pose(dh, -dr)] * 2)); g = grille2(P, N); out = g if out is None else out + g
    return out
def cyl(r, h, n=16, axe='y', ch=.0, r2=None): # cylindre fermé, arêtes chanfreinées
    r2 = r if r2 is None else r2; H = h / 2; return tour([(0, -H), (r - ch, -H), (r, -H + ch), (r2, H - ch), (r2 - ch, H), (0, H)] if ch else [(0, -H), (r, -H), (r2, H), (0, H)], n, False, axe=axe)
def tube(pts, r, n=8, lisse=6, bouts=True, plat=1.): # tube le long d'une courbe
    pts = A(pts, float); r = np.broadcast_to(A(r, float), len(pts)).copy()
    if lisse and len(pts) > 2:
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); m = (len(pts) - 1) * lisse + 1; q = np.linspace(0, t[-1], m); r = np.interp(q, t, r); pts = PchipInterpolator(t, pts)(q)
    d = nz(np.gradient(pts, axis=0)); a = np.cross(d[0], [0, 1, .013]); a = nz(np.cross(d[0], [1, 0, .02])) if np.linalg.norm(a) < .2 else nz(a); P, N = [], []; an = np.linspace(0, 2 * np.pi, n + 1)
    for i in range(len(pts)):
        a = nz(a - d[i] * (a @ d[i])); b = np.cross(d[i], a); o = np.outer(np.cos(an), a) + np.outer(np.sin(an), b) * plat; P.append(pts[i] + o * r[i]); N.append(nz(np.outer(np.cos(an), a) + np.outer(np.sin(an), b) / plat))
    g = grille2(A(P), A(N))
    if bouts:
        for i, s in ((0, -1), (-1, 1)): c = np.stack([np.repeat(pts[i][None], n + 1, 0), P[i]]); g = g + grille2(c, np.broadcast_to(d[i] * s, c.shape).copy())
    return g
def elli(rx, ry, rz, n=14, m=8, e=1., f=1.): # ellipsoïde / superellipsoïde (e, f < 1 = plus carré)
    u = np.linspace(-np.pi / 2, np.pi / 2, m + 1)[:, None]; v = np.linspace(0, 2 * np.pi, n + 1)[None]; sp = lambda x, p: np.sign(x) * np.abs(x) ** p; cu, su, cv, sv = np.cos(u), np.sin(u), np.cos(v), np.sin(v)
    P = np.stack([rx * sp(cu, e) * sp(cv, f), ry * sp(su, e) * np.ones_like(v), rz * sp(cu, e) * sp(sv, f)], -1); N = nz(np.stack([sp(cu, 2 - e) * sp(cv, 2 - f) / rx, sp(su, 2 - e) * np.ones_like(v) / ry, sp(cu, 2 - e) * sp(sv, 2 - f) / rz], -1) + 1e-12); return grille2(P, N)
def loft(secs, ferme=True, bouts=True, nl=0): # sections (n×3) reliées, normales lisses ; nl = lissage le long
    S = A(secs, float)
    if nl: t = np.linspace(0, 1, len(S)); S = CubicSpline(t, S)(np.linspace(0, 1, (len(S) - 1) * nl + 1))
    if ferme: S = np.concatenate([S, S[:, :1]], 1); E = np.concatenate([S[:, -2:-1], S, S[:, 1:2]], 1); du = (E[:, 2:] - E[:, :-2])
    else: du = np.gradient(S, axis=1)
    dv = np.gradient(S, axis=0); N = nz(np.cross(dv, du)); c = S[:, :-1].mean(1, keepdims=True)
    if ((S - c) * N).sum() < 0: N = -N
    g = grille2(S, N)
    if bouts and ferme:
        for i, s in ((0, -1), (-1, 1)): ax = nz(c[-1, 0] - c[0, 0]) * s; q = np.stack([np.repeat(c[i], S.shape[1], 0), S[i]]); g = g + grille2(q, np.broadcast_to(ax, q.shape).copy())
    return g
def plaque(pg, ep=.02, bis=.0, axe='x'): # polygone extrudé, chanfrein optionnel
    out = None; geoms = pg.geoms if hasattr(pg, 'geoms') else [pg]
    def to3(uv, h): u, v = uv[..., 0], uv[..., 1]; h = np.broadcast_to(h, u.shape); return {'x': np.stack([h, v, u], -1), 'y': np.stack([u, h, v], -1), 'z': np.stack([u, v, h], -1)}[axe]
    for p in geoms:
        q = p.buffer(-bis, join_style=2) if bis else p
        for pc in (q.geoms if hasattr(q, 'geoms') else [q]):
            rings = [A(pc.exterior.coords)[:-1]] + [A(h.coords)[:-1] for h in pc.interiors]; v = np.concatenate(rings); tri = earcut.triangulate_float64(v, np.cumsum([len(h) for h in rings]).astype(np.uint32)).reshape(-1, 3)
            for s in (1, -1): T = to3(v[tri], s * ep / 2); n = to3(np.zeros((1, 2)), 1.)[0] * s; f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) @ n < 0; T[f] = T[f][:, ::-1]; g = Piece(T, np.broadcast_to(n, T.shape).copy()); out = g if out is None else out + g
        for ring, sg in [(p.exterior, 1)] + [(h, -1) for h in p.interiors]:
            c = A(ring.coords); c = c if ring.is_ccw == (sg > 0) else c[::-1]; e = np.diff(c, axis=0); n = np.stack([e[:, 1], -e[:, 0]], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            np_, nm = n, np.roll(n, 1, 0); cs = (np_ * nm).sum(1); vn = np.where((cs > .7)[:, None], nz(np_ + nm), 0) # arêtes douces ou vives
            for i in range(len(e)):
                a, b = c[i], c[i + 1]; na = vn[i] if cs[i] > .7 else n[i]; j = (i + 1) % len(e); nb = vn[j] if cs[j] > .7 else n[i]; ha = ep / 2 - bis
                P = np.stack([to3(np.stack([a, b]), -ha), to3(np.stack([a, b]), ha)]); N = np.stack([to3(np.stack([na, nb]), 0.)] * 2); out = out + grille2(P, N)
                if bis:
                    for s in (1, -1): a2, b2 = a - na * bis, b - nb * bis; P = np.stack([to3(np.stack([a, b]), s * ha), to3(np.stack([a2, b2]), s * ep / 2)]); N = nz(np.stack([to3(np.stack([na, nb]), s * .8)] * 2)); out = out + grille2(P, N)
    return out

# ---------- assemblage : groupes de matière, couleur, rugosité, métal ----------
class Modele:
    def __init__(s): s.g = {}
    def put(s, grp, o, col=(1, 1, 1), ru=.5, me=0., mir=False, uv=None):
        if o is None or not len(o.P): return s
        P, N = np.asarray(o.P), np.asarray(o.N); n = len(P); c = np.broadcast_to(A(col, float), (n, 3, 3)) if np.ndim(col) < 3 else col; u = np.broadcast_to(A([ru, me], float), (n, 3, 2)) if uv is None else uv
        L = s.g.setdefault(grp, []); L.append((P, N, c, u))
        if mir: L.append(((P * [-1, 1, 1])[:, ::-1], (N * [-1, 1, 1])[:, ::-1], c[:, ::-1], u[:, ::-1]))
        return s
    def fuse(s): return {k: [np.concatenate([a[i] for a in v]) for i in range(4)] for k, v in s.g.items()}
    def tris(s): return {k: sum(len(a[0]) for a in v) for k, v in s.g.items()}

def profil(pts, dy, nez=0., poupe=0., zn=2., zq=-2., l=.5): # ligne de dessus abaissée de dy, plongeant un peu plus au nez et à la poupe
    f = PchipInterpolator(*zip(*sorted(pts))); z0, z1 = min(pts)[0], max(pts)[0]; Z = np.linspace(z0, z1, 40); return [(float(z), float(f(z) - dy - nez * sstep(zn - l, zn, z) - poupe * sstep(zq + l, zq, z))) for z in Z]
def soude(P, N, C, U, eps=2e-4): # sommets partagés
    F = np.concatenate([np.round(P.reshape(-1, 3) / eps), np.round(N.reshape(-1, 3) * 40), np.round(C.reshape(-1, 3) * 120), np.round(U.reshape(-1, 2) * 200)], 1).astype(np.int64); _, i, inv = np.unique(F, axis=0, return_index=True, return_inverse=True); T = inv.reshape(-1, 3); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; return P.reshape(-1, 3)[i], N.reshape(-1, 3)[i], C.reshape(-1, 3)[i], U.reshape(-1, 2)[i], T

def occlusion(cibles, monde, dist=.55, n=28, sol=True, graine=3):
    """ombre douce par sommet : part d'hémisphère libre, sol compris"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    V, F, k = [], [], 0
    for P, T in monde: V.append(P); F.append(T + k); k += len(P)
    V = np.concatenate(V); F = np.concatenate(F)
    if sol: b = len(V); V = np.concatenate([V, A([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]], float)]); F = np.concatenate([F, A([[b, b + 2, b + 1], [b, b + 3, b + 2]])])
    t = BVHTree.FromPolygons(V.tolist(), F.tolist(), epsilon=0.); i = np.arange(n) + .5; ph = i * 2.39996; r = np.sqrt(i / n); D = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], -1); out = []
    for P, N in cibles:
        a = nz(np.cross(N, np.where(np.abs(N[:, 1:2]) < .9, A([[0, 1., 0]]), A([[1., 0, 0]])))); b = np.cross(N, a); o = np.zeros(len(P))
        for j in range(len(P)):
            R = D[:, :1] * a[j] + D[:, 1:2] * b[j] + D[:, 2:] * N[j]; p = Vector(P[j] + N[j] * .004); h = 0.
            for d in R:
                q = t.ray_cast(p, Vector(d), dist)
                if q[3] is not None: h += 1 - (q[3] / dist) ** 1.5
            o[j] = 1 - h / n
        out.append(o)
    return out

def allege(P, N, C, U, T, ratio, O=None): # version légère par Blender (Decimate), en gardant couleurs et normales proches
    import bpy
    O = np.ones(len(P)) if O is None else O
    if ratio >= 1 or len(T) < 30: return P, N, C, U, T, O
    me = bpy.data.meshes.new('t'); k = np.round(P / 1.5e-3).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); F = inv.reshape(-1)[T]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; me.from_pydata(P[i].tolist(), [], F.tolist()); me.validate(); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); e = ev.to_mesh(); nP = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', nP); nP = nP.reshape(-1, 3); e.calc_loop_triangles(); nT = np.empty(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', nT); nT = nT.reshape(-1, 3); ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    from scipy.spatial import cKDTree
    TP = nP[nT]; fn = nz(np.cross(TP[:, 1] - TP[:, 0], TP[:, 2] - TP[:, 0])); kd = cKDTree(P); _, near = kd.query(TP.reshape(-1, 3), k=min(12, len(P))); fr = np.repeat(fn, 3, 0); sc = (N[near] * fr[:, None]).sum(-1) - np.linalg.norm(P[near] - TP.reshape(-1, 3)[:, None], axis=-1) * 25; b = near[np.arange(len(near)), sc.argmax(1)]; Nn = N[b]; w = (Nn * fr).sum(-1) < .35; Nn[w] = fr[w]
    q = soude(TP, Nn.reshape(-1, 3, 3), C[b].reshape(-1, 3, 3), U[b].reshape(-1, 3, 2)); return (*q, O[kd.query(q[0])[1]])
