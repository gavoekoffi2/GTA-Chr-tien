"""Voitures du jeu : formes originales (aucune marque), une fiche de cotes par modèle."""
import math, sys, os
import numpy as np
from noyau import *

NOIR, PLAST, GOMME, CHROME, ALU, GRIS = rgb(0x0c0c0d), rgb(0x1b1c1e), rgb(0x101011), rgb(0xe4e6e8), rgb(0xb4b7ba), rgb(0x54575a)
TISSU, TISSU2, CARTON, CIEL, MOQ = rgb(0x4a4743), rgb(0x37342f), rgb(0x2c2a28), rgb(0xb9b2a4), rgb(0x1c1a18)
TEINTE = (.012, .02, .018)
ROUGE, AMBRE, BLANC = rgb(0xb01010), rgb(0xff7a10), rgb(0xffffff)

def cercle(cz, cy, r, n=40): return Point(cz, cy).buffer(r, quad_segs=n // 4)
def arc(cz, cy, r, a0, a1, n=10): return [(cz + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

# ---------- roues : pneu sculpté, jante, disque ----------
def face_av(pg, ep=.01): # une seule face, tournée vers l'extérieur
    f = plaque(pg, ep); ok = f.N[..., 0].mean(1) > .9; return Piece(f.P[ok], f.N[ok])
def roue_legere(q, r=.312, l=.2, ri=None, style='alu5', tout_terrain=False): # q = 1 (rue) ou 2 (loin) : dessinée exprès, toujours bien ronde
    m = Modele(); ri = ri or r * .655; h = l / 2; n = 24 if q == 1 else 14; R = ri - .010; alu = {'alu5': ALU, 'alu6': rgb(0x9b9ea2), 'enjo': rgb(0xaab0b4)}.get(style, rgb(0x8f9396)); me = .85 if style.startswith('alu') else .3; ru = .28 if style.startswith('alu') else .45
    if q == 2:
        m.put('solide', tour([(ri, -h + .01), (r - .003, -h + .012), (r - .003, h - .012), (ri, h - .01)], n), GOMME, .9); m.put('solide', tour([(ri, h - .012), (ri * .86, h - .018)], n, False), alu, ru, me)
        m.put('solide', tour([(ri * .86, h - .02), (ri * .3, h - .034), (0, h - .03)], n, False), tuple(A(alu) * (.62 if style == 'enjo' else .42)), .5, me * .6); return m
    m.put('solide', tour([(ri, -h + .012), (r - .010, -h + .010), (r, -h + .036), (r, h - .036), (r - .012, h - .012), (ri + .5 * (r - ri), h + .003), (ri, h - .012)], n), GOMME, .9)
    m.put('solide', tour([(ri + .003, h - .010), (ri - .010, h - .026), (ri - .014, -h + .03)], n), alu, ru, me); m.put('solide', plaque(cercle(0, 0, ri - .012, 12), .01).t((-.02, 0, 0)), rgb(0x17181a), .9)
    pt = lambda L: poly(*[(q_ * math.cos(t), q_ * math.sin(t)) for q_, t in L]); w = []; T = lambda k, d=0.: [2 * math.pi * i / k + d for i in range(k)]
    if style == 'alu5':
        for a in T(5, math.pi / 2): b = a + math.pi / 5; w += [pt([(R * .36, b - .16), (R * .36, b + .16), (R * .90, b + .30), (R * .93, b), (R * .90, b - .30)]), pt([(R * .46, a - .05), (R * .46, a + .05), (R * .9, a + .085), (R * .9, a - .085)])]
        dish = lambda q_: -.030 * sstep(R, R * .28, q_)
    elif style == 'alu6': w = [pt([(R * .4, a - .2), (R * .4, a + .2), (R * .9, a + .36), (R * .93, a), (R * .9, a - .36)]) for a in T(6)]; dish = lambda q_: -.018 * sstep(R, R * .3, q_)
    elif style == 'enjo': w = [pt([(R * .60, a - .10), (R * .60, a + .10), (R * .88, a + .17), (R * .88, a - .17)]) for a in T(9)]; dish = lambda q_: .016 * sstep(R, R * .5, q_)
    else: w = [cercle(R * .68 * math.cos(a), R * .68 * math.sin(a), R * .105, 5) for a in T(10)]; dish = lambda q_: -.045 * sstep(R, R * .78, q_) + .030 * sstep(R * .55, R * .3, q_)
    f = face_av(cercle(0, 0, R + .006, n).difference(unary_union(w))); q_ = np.hypot(f.P[..., 1], f.P[..., 2]); e = 1e-3; sl = (dish(q_ + e) - dish(q_ - e)) / (2 * e); f.P[..., 0] += h - .024 + dish(q_)
    f.N = nz(f.N + np.stack([0 * q_, -sl * f.P[..., 1] / np.maximum(q_, 1e-6), -sl * f.P[..., 2] / np.maximum(q_, 1e-6)], -1)); m.put('solide', f, alu, ru, me); xh = h - .02 + float(dish(A(0.))); m.put('solide', tour([(R * .20, xh - .012), (R * .19, xh + .012), (0, xh + .014)], 10, False), alu, ru, me)
    return m
def roue(r=.312, l=.2, ri=None, style='alu5', pneu=(1, 1), tout_terrain=False):
    m = Modele(); ri = ri or r * .655; h = l / 2; k = .010 if tout_terrain else .007
    pr = [(ri - .004, h - .026), (ri + .006, h - .010), (ri + .014, h - .004), (ri + .5 * (r - ri), h + .004), (r - .034, h - .002), (r - .012, h - .014), (r - .002, h - .030)][::-1]
    g = []; # rainures circulaires
    for c in ((-.058, .0, .058) if l > .23 else (-.034, .034)): g += [(r, c + .007), (r - k, c + .004), (r - k, c - .004), (r, c - .007)]
    cen = sorted(g + [(r + .001, 0.)] if l <= .23 else g, key=lambda q: -q[1]); pr2 = [(a, b) for a, b in cen]
    side = tour(pr, 32, True); m.put('solide', side, GOMME, .88); m.put('solide', side.mir(), GOMME, .88); m.put('solide', tour(([(r - .002, h - .030)] + pr2 + [(r - .002, -h + .030)])[::-1], 32, False), rgb(0x161616), .95)
    nb = 30 if tout_terrain else 44 # pavés d'épaule
    for i in range(nb):
        a = 2 * math.pi * i / nb; b = boite(.030 if tout_terrain else .018, .008 if tout_terrain else .005, 2 * math.pi * r / nb * .62).t((h - .022, r - .001, 0)); c = b.t(rot=(a, 0, 0)); m.put('solide', c, rgb(0x141414), .95); m.put('solide', c.mir(), rgb(0x141414), .95)
    # jante : creux, face, écrous
    m.put('solide', tour([(ri + .004, h - .012), (ri - .004, h - .018), (ri - .016, h - .034), (ri - .022, h * .2), (ri - .012, -h + .02), (ri, -h + .012)], 32, True), ALU if style != 'acier' else GRIS, .32, .85)
    m.put('solide', tour([(ri + .006, h - .016), (ri + .004, h - .006), (ri - .008, h - .008), (ri - .012, h - .02)], 32, True), ALU, .22, .9)
    R = ri - .010
    if style == 'alu5': # cinq branches doubles
        w = [];
        for i in range(5):
            a = 2 * math.pi * i / 5 + math.pi / 2
            for da, l1, l2 in ((math.pi / 5, .30, .085),): p = [(R * .36, a + da - .16), (R * .36, a + da + .16), (R * .90, a + da + l1), (R * .93, a + da), (R * .90, a + da - l1)]; w.append(rond(poly(*[(q * math.cos(t), q * math.sin(t)) for q, t in p]), .008))
            p = [(R * .46, a - .05), (R * .46, a + .05), (R * .9, a + l2), (R * .9, a - l2)]; w.append(rond(poly(*[(q * math.cos(t), q * math.sin(t)) for q, t in p]), .004))
        pg = cercle(0, 0, R, 40).difference(unary_union(w)); dish = lambda q: -.030 * sstep(R, R * .28, q) + .010 * np.exp(-((q / R - .72) / .2) ** 2); met, ru, co = .88, .24, ALU
    elif style == 'alu6':
        w = [rond(poly(*[(q * math.cos(t), q * math.sin(t)) for q, t in [(R * .4, a - .2), (R * .4, a + .2), (R * .9, a + .36), (R * .93, a), (R * .9, a - .36)]]), .014) for a in [2 * math.pi * i / 6 for i in range(6)]]; pg = cercle(0, 0, R, 40).difference(unary_union(w)); dish = lambda q: -.018 * sstep(R, R * .3, q); met, ru, co = .85, .3, rgb(0x9b9ea2)
    elif style == 'enjo': # enjoliveur plastique argenté
        w = [rond(poly(*[(q * math.cos(t), q * math.sin(t)) for q, t in [(R * .60, a - .10), (R * .60, a + .10), (R * .88, a + .17), (R * .88, a - .17)]]), .010) for a in [2 * math.pi * i / 9 for i in range(9)]]; pg = cercle(0, 0, R + .004, 40).difference(unary_union(w)); dish = lambda q: .016 * sstep(R, R * .5, q) - .010 * sstep(R * .42, R * .2, q); met, ru, co = .35, .42, rgb(0xaab0b4)
    else: # acier ajouré
        w = [cercle(R * .68 * math.cos(a), R * .68 * math.sin(a), R * .105, 12) for a in [2 * math.pi * i / 10 for i in range(10)]]; pg = cercle(0, 0, R, 40).difference(unary_union(w)); dish = lambda q: -.045 * sstep(R, R * .78, q) + .030 * sstep(R * .55, R * .3, q); met, ru, co = .25, .5, rgb(0x8f9396)
    f = plaque(pg.segmentize(.034), .022, .004); q = np.hypot(f.P[..., 1], f.P[..., 2]); e = 1e-3; sl = (dish(q + e) - dish(q - e)) / (2 * e); f.P[..., 0] += h - .030 + dish(q)
    ny = f.P[..., 1] / np.maximum(q, 1e-6); nz_ = f.P[..., 2] / np.maximum(q, 1e-6); front = np.abs(f.N[..., 0:1]); s_ = np.sign(f.N[..., 0]); f.N = nz(f.N + np.stack([0 * q, -sl * ny * s_, -sl * nz_ * s_], -1) * front); m.put('solide', f, co, ru, met)
    xh = h - .030 + float(dish(A(0.))); m.put('solide', cyl(R * .20, .03, 20, 'x', .005).t((xh + .012, 0, 0)), co, ru, met)
    if style != 'enjo':
        for i in range(5): a = 2 * math.pi * i / 5 + .3; m.put('solide', cyl(.011, .02, 6, 'x', .003).t((xh + .018, R * .29 * math.cos(a), R * .29 * math.sin(a))), CHROME, .25, .9)
    if style.startswith('alu'): m.put('solide', cyl(ri * .78, .02, 32, 'x').t((.012, 0, 0)), rgb(0x77797b), .35, .9); m.put('solide', sbox(.06, .07, .16, .012).t((.02, ri * .62, 0)), rgb(0x3a3a3c), .5, .6)
    m.put('solide', cyl(ri - .024, .01, 24, 'x').t((-.02, 0, 0)), NOIR, .9); return m

# ---------- pièces d'habitacle ----------
def siege(m, x, z, y, w=.50, inc=.24, ht=.60, col=TISSU, tete=True, prof=.50):
    c2 = tuple(A(col) * .72); m.put('interieur', sbox(w, .15, prof, .045, 2).t((x, y + .02, z + prof * .5 - .02), (-.10, 0, 0)), col, .92); m.put('interieur', sbox(w * .56, .03, prof * .8, .014).t((x, y + .098, z + prof * .5), (-.10, 0, 0)), c2, .95)
    m.put('interieur', sbox(w * .96, ht, .13, .05, 2).t((x, y + .06 + ht / 2, z - .05 - inc * ht / 2), (-inc, 0, 0)), col, .92); m.put('interieur', sbox(w * .54, ht * .8, .03, .014).t((x, y + .07 + ht / 2, z + .012 - inc * ht / 2), (-inc, 0, 0)), c2, .95)
    if tete: yy = y + ht + .17; zz = z - .08 - inc * (ht + .1); m.put('interieur', sbox(.25, .16, .09, .035, 2).t((x, yy, zz), (-inc * .6, 0, 0)), col, .92); [m.put('interieur', cyl(.006, .12, 6).t((x + s * .06, yy - .11, zz + .02), (-inc, 0, 0)), CHROME, .3, .9) for s in (-1, 1)]
def volant(m, x, y, z, inc=-.42, r=.178):
    v = Modele(); v.put('interieur', tour([(r + .013 * math.cos(a), .013 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 9)], 28, True, axe='z'), PLAST, .7); v.put('interieur', sbox(.13, .10, .05, .02).t((0, -.012, -.02)), PLAST, .75)
    for a in (0, math.pi, -math.pi / 2): v.put('interieur', sbox(r - .02, .032, .016, .006).t(((r - .02) / 2 + .03, 0, -.008)).t(rot=(0, 0, a)), GRIS if a > -1 else PLAST, .5, .3)
    v.put('interieur', cyl(.03, .34, 10, 'z').t((0, 0, -.2)), PLAST, .8)
    for P, N, c, u in v.g['interieur']: o = Piece(P, N).t((x, y, z), (inc, 0, 0)); m.g.setdefault('interieur', []).append((o.P, o.N, c, u))
def planche(m, w, y, z, x_cond, h=.26, prof=.36): # tableau de bord
    pf = [(z + prof * .55, y + .02), (z + .10, y + .035), (z - .02, y + .02), (z - .055, y - .03), (z - .03, y - .10), (z + .02, y - h), (z + prof * .5, y - h)]; X = np.linspace(-w, w, 9); secs = [[(x, yy - .03 * (abs(x) / w) ** 4, zz + .03 * (x / w) ** 2) for zz, yy in pf] for x in X]; m.put('interieur', loft(secs, True, True), CARTON, .8)
    m.put('interieur', sbox(.34, .11, .16, .035, 2).t((x_cond, y + .055, z + .03), (-.2, 0, 0)), PLAST, .8); m.put('interieur', sbox(.29, .075, .01, .004).t((x_cond, y + .055, z - .053), (-.2, 0, 0)), NOIR, .25) # casquette et compteurs
    m.put('lum', sbox(.27, .06, .004, .001).t((x_cond, y + .055, z - .060), (-.2, 0, 0)), rgb(0x9fd8ff), .9)
    for sx in (-1, 1): m.put('interieur', sbox(.12, .055, .02, .008).t((sx * (w - .10), y - .02, z - .045)), PLAST, .6)
    m.put('interieur', sbox(.26, .20, .03, .012).t((0, y - .09, z - .052), (.12, 0, 0)), PLAST, .55); m.put('interieur', sbox(.19, .085, .012, .004).t((0, y - .05, z - .070), (.12, 0, 0)), rgb(0x08090c), .12); [m.put('interieur', cyl(.016, .02, 12, 'z', .003).t((sx, y - .145, z - .058)), GRIS, .4, .3) for sx in (-.07, 0, .07)]
    m.put('interieur', sbox(.20, .20, .62, .03).t((0, y - .36, z - .34)), CARTON, .85); m.put('interieur', cyl(.009, .15, 8).t((0, y - .20, z - .30), (-.25, 0, 0)), CHROME, .3, .8); m.put('interieur', elli(.022, .026, .022, 10, 6).t((0, y - .125, z - .32)), NOIR, .4)

def retro(m, x, y, z, e=1., chrome=False, bras=.07): # rétroviseur extérieur
    c = elli(.108 * e, .070 * e, .055 * e, 18, 10, .62, .62).t((x + bras + .05 * e, y + .03, z)); fr = c.N[..., 2].mean(1) > -.55; m.put('solide' if chrome else 'peinture', Piece(c.P[fr], c.N[fr]), CHROME if chrome else (1, 0, 0), .15 if chrome else .3, .95 if chrome else 0., mir=True)
    m.put('solide', Piece(c.P[~fr] * 1, c.N[~fr]), PLAST, .6, mir=True); m.put('solide', sbox(.165 * e, .096 * e, .006, .002).t((x + bras + .05 * e, y + .03, z - .047 * e)), rgb(0xdfe8ee), .04, 1., mir=True); m.put('solide', sbox(bras + .05, .03, .035, .01).t((x + bras / 2, y - .012, z + .012), (0, 0, .12)), PLAST, .7, mir=True)
def poignee(m, x, y, z, style='carrosserie', n=(1, 0, 0)): # poignée de porte
    if style == 'chrome': m.put('solide', sbox(.018, .024, .135, .007).t((x + .022, y, z)), CHROME, .12, .95, mir=True); [m.put('solide', sbox(.026, .022, .018, .006).t((x + .008, y, z + s * .055)), CHROME, .12, .95, mir=True) for s in (-1, 1)]
    else: m.put('peinture', sbox(.020, .026, .150, .009, 2).t((x + .020, y, z)), (1, 0, 0), .3, mir=True); [m.put('peinture', sbox(.026, .022, .022, .006).t((x + .006, y, z + s * .06)), (1, 0, 0), .3, mir=True) for s in (-1, 1)]
def cuvettes(b, *zy): # creux derrière chaque poignée
    for z, y in zy: b.cut(Point(0, 0).buffer(1, quad_segs=3).__class__([(z + .062 * math.cos(a), y + .034 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 13)[:-1]]), 'cote', 'cuvette')
def essuie(m, z0, y0, z1, y1, x0, sens=1, L=.50): # essuie-glace posé sur le pare-brise
    p0 = A([x0, y0, z0]); p1 = A([x0 - sens * L * .55, y0 + (y1 - y0) * .13 + .018, z0 + (z1 - z0) * .13 + .02]); m.put('solide', tube([p0, (p0 + p1) / 2 + [0, .012, .012], p1], [.008, .006, .005], 6, 3), NOIR, .6); d = A([sens * L * .5, -(y1 - y0) * .03, -(z1 - z0) * .03]); m.put('solide', tube([p1 - d, p1 + [0, .004, .004], p1 + d], .005, 5, 2), NOIR, .7); m.put('solide', cyl(.016, .03, 10, 'y').t(p0), NOIR, .6)
def plaque_num(m, y, z, avant, l=.50, h=.11, incl=0.):
    s = 1 if avant else -1; m.put('solide', sbox(l + .016, h + .014, .008, .003).t((0, y, z - s * .006), (incl, 0, 0)), NOIR, .7); texte(m, (0, y, z), l, h, 0, 0 if avant else math.pi)
def texte(m, pos, l, h, rang, ry=0., rx=0., grp='plaque'): # panneau de texte tourné vers l'avant (ry=0), l'arrière (pi) ou un côté
    q = A([[-l / 2, -h / 2, 0], [l / 2, -h / 2, 0], [l / 2, h / 2, 0], [-l / 2, h / 2, 0]]); T = A([[0, 1, 2], [0, 2, 3]]); uv = A([[0, 0], [1, 0], [1, .995], [0, .995]]) + [0, rang]; o = Piece(q[T], np.broadcast_to(A([0., 0, 1]), (2, 3, 3))).t(rot=(rx, 0, 0)).t(pos, (0, ry, 0)); m.put(grp, o, uv=uv[T])

def peau_vers(m, s, grp, col, ru=.5, me=0., mir=True): m.put(grp, s, col, ru, me, mir)
def retourne(s): return Soupe(s.P[:, ::-1], -s.N[:, ::-1], s.W[:, ::-1], s.R)

def voiture(f):
    """f : fiche du modèle. Renvoie (Modele, infos)"""
    m = Modele(); r, zf, zr, Ra = f['r'], f['zf'], f['zr'], f['Ra']; yc = r + f.get('garde', .012)
    # ---- caisse basse
    def bosse(P): # ailes galbées autour des roues, nervure de caisse
        P = P.copy()
        for zc in (zf, zr): d = np.hypot(P[..., 2] - zc, P[..., 1] - yc); k = f.get('aile', .018) * (1 - sstep(Ra - .01, Ra + .15, d)) * sstep(.45, .7, P[..., 0]); P[..., 0] += k
        for yn, am, la in f.get('nervures', []): yl = np.interp(P[..., 2], *zip(*sorted(yn))); d = P[..., 1] - yl; P[..., 0] += am * np.where(d < 0, np.exp(-(d / la) ** 2), np.exp(-(d / (la * .28)) ** 2)) * sstep(.45, .72, P[..., 0])
        return P
    b = nappe(f['bas'], f.get('nu', (16, 34, 14)), f.get('nv', 26), (bosse,)); base = Soupe(b.P.copy(), b.N.copy(), b.W.copy(), b.R.copy())
    ar = [cercle(z, yc, Ra).union(box(z - Ra * .985, -1, z + Ra * .985, yc)) if f.get('arche_carree') is None else cercle(z, yc, Ra).union(box(z - Ra * .985, -1, z + Ra * .985, yc)) for z in (zf, zr)]
    for q in ar: b.cut(q, 'cote', 'arche', .02, cond=lambda s: s.P[..., 0].mean(1) > .35)
    if f.get('haut_cache') is not None: b.cut(f['haut_cache'], 'haut', 'cache', .25)
    if f.get('benne') is not None: b.cut(f['benne'], 'haut', 'benne', .25)
    h = nappe(f['haut'], f.get('nuh', (12, 22, 12)), f.get('nvh', 18)) if f.get('haut') else Soupe()
    f['decoupes'](b, h, f)
    # ---- roues : rebord d'aile et passage de roue
    z_ = b.zone('arche'); garde = lambda c: np.minimum(np.abs(np.hypot(c[:, 2] - zf, c[:, 1] - yc) - Ra), np.abs(np.hypot(c[:, 2] - zr, c[:, 1] - yc) - Ra)) < .012; reb = z_.paroi(.026, 1, garde); reb.N = nz(reb.N + A([.55, 0, 0])); m.put('solide' if f.get('elargi') else 'peinture', reb, PLAST if f.get('elargi') else (1, .35, 0), .7, mir=True)
    for zc in (zf, zr): a0 = math.asin(max(-1, min(1, (f['bas_y'] - yc) / Ra))); g = tour([(Ra + .002, f['wm'] - .03), (Ra + .002, f['wm'] - .26)], 20, True, a0=a0 - math.pi / 2, a1=math.pi / 2 - a0).t((0, yc, zc)); m.put('solide', g, rgb(0x141210), .95, mir=True); m.put('solide', plaque(cercle(zc, yc, Ra).intersection(box(-9, f['bas_y'], 9, 9)), .004).t((f['wm'] - .26, 0, 0)), rgb(0x100f0e), .95, mir=True)
    b = b.drop(np.isin(b.R, ['arche', 'cache']))
    # ---- creux : calandre, prises d'air, phares, feux, plaque
    for nom, d, col, ru, me in f.get('creux', []):
        for s in (b, h):
            z_ = s.zone(nom)
            if len(z_.P): gr = 'solide' if ru is not None else 'peinture'; m.put(gr, z_.paroi(d), col, ru or .4, me, mir=True); m.put(gr, z_.move(-d), col, ru or .4, me, mir=True)
    for s, nom_ in ((b, 'b'), (h, 'h')):
        if not len(s.P): continue
        m.put('peinture', s.zone('tole'), (1, 0, 0), .3, mir=True); m.put('solide', s.zone('joint'), rgb(0x060606), .95, mir=True); m.put('solide', s.zone('plast'), PLAST, .72, mir=True); m.put('solide', s.zone('gomme'), NOIR, .55, mir=True); m.put('solide', s.zone('chrome').move(.003), CHROME, .12, .95, mir=True); m.put('solide', s.zone('noirlaq'), NOIR, .12, mir=True); m.put('solide', s.zone('gris'), GRIS, .45, .5, mir=True); m.put('deco', s.zone('bande'), f.get('bande', ROUGE), .25, mir=True); m.put('deco', s.zone('bande2'), f.get('bande2', ROUGE), .25, mir=True); m.put('verre', s.zone('vitre').move(-.006), TEINTE, .40, mir=True); m.put('verre', s.zone('phare'), (1, 1, 1), .05, mir=True)
        for nm, col, code in (('feu', ROUGE, .3), ('recul', BLANC, .5), ('clign', AMBRE, .7), ('stop', ROUGE, .4), ('brouil', BLANC, .1)): m.put('lum', s.zone(nm).move(-.004), col, code, mir=True)
    # ---- plancher et intérieur
    zb0, zb1 = f['plancher']; yb = f['bas_y']; m.put('solide', Piece([[[-f['wm'] + .12, yb + .005, zb0], [f['wm'] - .12, yb + .005, zb0], [f['wm'] - .12, yb + .005, zb1]], [[-f['wm'] + .12, yb + .005, zb0], [f['wm'] - .12, yb + .005, zb1], [-f['wm'] + .12, yb + .005, zb1]]], np.broadcast_to(A([0., -1, 0]), (2, 3, 3))), rgb(0x0d0c0b), .95)
    cab = f.get('cabine')
    if cab:
        za, zz, yp, yh = cab; m.put('interieur', Piece([[[-f['wm'] + .10, yp, za], [f['wm'] - .10, yp, zz], [f['wm'] - .10, yp, za]], [[-f['wm'] + .10, yp, za], [-f['wm'] + .10, yp, zz], [f['wm'] - .10, yp, zz]]], np.broadcast_to(A([0., 1, 0]), (2, 3, 3))), MOQ, .98)
        inn = retourne(nappe(f['bas'], (3, 9, 3), 12).move(-.055)); c = inn.P.mean(1); k = (c[:, 2] > za) & (c[:, 2] < zz) & (c[:, 1] > yp - .02) & (c[:, 1] < yh) & (c[:, 0] > .3); m.put('interieur', inn.sel(k), CARTON, .85, mir=True)
        if f.get('haut'):
            hl = nappe(f['haut'], (5, 10, 5), 11); f['decoupes'](Soupe(), hl, f, True); m.put('interieur', retourne(hl.zone('tole').move(-.020)), CIEL, .95, mir=True)
    f['pieces'](m, b, h, base, f); return m
