"""La mer jouable : grande pirogue de pêche, moteur hors-bord, poissons du golfe, bouée, déchets remontés par le filet.
Sortie : assets/mer/mer.zv (nom0 = de près, nom1 = de loin).
    <python de Blender> bateau.py [dossier d'images de contrôle]
Repère de la pirogue : avant = +z, gauche = +x, y = 0 à la ligne de flottaison. Même image commune que la rue (bois, jute, tôle), la coque occupe le haut.
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'rue'))
from mobilier import *

L = 10.6; HUL = (0., .262, 1., .998); JAU = (.0005, .262, .004, .998) # les bandes peintes font le tour de l'étrave
# les mêmes formules servent dans js/mer.js pour garder l'eau hors de la coque
def larg(t): return .05 + .92 * max(0., math.sin(PI * min(1., max(0., t)) ** .94)) ** .56
def livet(t): return .62 + 1.1 * max(0., t * 2 - 1) ** 2.7 + .6 * max(0., 1 - t * 2) ** 2.3
def quille(t): return -.46 + abs(t * 2 - 1) ** 4.2
def sec(t, a, e=0.):
    b, k, g = max(.012, larg(t) - e), quille(t) + e, livet(t); c = math.cos(a * PI / 2)
    return A([b * math.sin(a * PI / 2) ** .74, k + (g - k) * max(0., 1 - c) ** .92, L * (t - .5) * (1 + .085 * a * abs(t * 2 - 1) ** 3)])
def peau(o, f, nu, nv, col, vers, w=MAT, uv=None): # surface dont les normales regardent du bon côté
    k = len(o.P); o.toile(f, nu, nv, col, w, uv)
    for i in range(k, len(o.P)):
        if o.N[i].dot(vers(o.P[i]) if callable(vers) else A(vers, float)) < 0: o.N[i] = -o.N[i]
def coffre(o, S, c, col, n=16, w=BRI, p=.5): # volume arrondi : (demi-largeur, demi-longueur, hauteur[, couleur])
    k0 = len(o.P); m = len(S)
    for i, s in enumerate(S):
        a0, a1 = S[max(0, i - 1)], S[min(m - 1, i + 1)]; dh = a1[2] - a0[2]; dr = (a1[0] + a1[1] - a0[0] - a0[1]) / 2; ny = -dr / max(1e-4, math.hypot(dr, dh)); nr = dh / max(1e-4, math.hypot(dr, dh))
        for j in range(n + 1):
            g = j / n * 2 * PI; cx, cz = math.cos(g), math.sin(g); x = abs(cx) ** p * (1 if cx > 0 else -1) * s[0]; z = abs(cz) ** p * (1 if cz > 0 else -1) * s[1]; o.v(A(c) + A([x, s[2], z]), A([cx * nr, ny, cz * nr]) + A([0, 1e-5, 0]), s[3] if len(s) > 3 else col, w)
    for i in range(m - 1):
        for j in range(n): a = k0 + i * (n + 1) + j; b = a + n + 1; o.t(a, a + 1, b); o.t(a + 1, b + 1, b)

BOI = lin('#c8a273') # bois usé par le sel
def coque(q): # bordé extérieur peint
    o = Obj(200)
    for sg in (-1, 1): M = A([sg, 1, 1]); peau(o, lambda u, v: sec(1 - u if sg > 0 else u, v) * M, *((46, 10), (20, 5))[q], BLANC, lambda p, sg=sg: A([sg, -.25, 0]), MAT, HUL)
    for t, d in ((0., -1), (1., 1)): # étrave et étambot fermés, dehors et dedans : on ne voit pas à travers
        for c in (1, -1): peau(o, lambda u, v: sec(t, v) * A([u * 2 - 1, 1, 1]) + A([0, 0, .004 * c * d]), 1, (10, 4)[q], BLANC, A([0, 0, c * d]), MAT, JAU)
    return o
BANCS = [(.135, .36), (.3, .27), (.6, .27), (.74, .26), (.87, .24)]
def barque(q):
    o = Obj(201); r = o.r; nu, nv = ((42, 9), (18, 4))[q]
    for sg in (-1, 1):
        M = A([sg, 1, 1]); dehors = lambda p, sg=sg: A([sg, -.25, 0]); dedans = lambda p, sg=sg: A([-sg, .4, 0])
        ns, nj, n = ((6, 5, 5), (2, 3, 3))[q]
        for i in range(ns): # virures intérieures, planche par planche
            for j in range(nj):
                d = .02 * (i % 2); peau(o, lambda u, v: sec(.015 + .97 * (j + u) / nj, (i + v) / ns, .05) * M, n, 1, var(r, BOI, .3), dedans, MAT, sous(r, BOIS, 1., .28))
        haut = lambda dx, y, t: sec(t, 1.) * M + A([sg * dx, y, 0]) # plat-bord : dessus, chant dehors, chant dedans
        peau(o, lambda u, v: haut(-.075 + .125 * v, .035, u), nu, 1, lin('#c7b086'), Y, MAT, None); peau(o, lambda u, v: haut(.05, .035 - .085 * v, u), nu, 1, lin('#a98f66'), dehors); peau(o, lambda u, v: haut(-.075, .035 - .07 * v, u), nu, 1, lin('#a98f66'), dedans)
        if q == 0: o.rond([sec(t, .84, .062) * M for t in np.linspace(.06, .94, 24)], .02, BO3 * .8, 5, None, MAT, True)
    for t in np.linspace(.09, .91, (12, 5)[q]): # membrures
        o.rond([sec(t, abs(s), .066) * A([1 if s >= 0 else -1, 1, 1]) for s in np.linspace(-.97, .97, (15, 7)[q])], .03, var(r, BOI * .92, .2), (5, 3)[q], None, MAT, True)
    for t, l in BANCS:
        y = livet(t) - .2; b = larg(t) - .035; z = L * (t - .5); o.planche((-b, y, z), (b, y, z), l, .045, var(r, BOI, .2))
        if q == 0: [o.planche((s * (b - .06), y - .03, z), (s * (b - .1), y - .2, z), .05, .035, BO2, A([0, 0, 1])) for s in (-1, 1)]
    for x in (-.3, -.02, .27): o.planche((x, -.225, -3.3), (x + .02, -.225, 3.05), .23, .028, var(r, BOI * .82, .25))
    # support du moteur, à l'arrière droit : deux traverses posées sur les bords et une planche
    for z, x1 in ((-4.4, -.99), (-4.12, -.93)): t = z / L + .5; y = livet(t) + .066; o.planche((larg(t) + .1, y, z), (x1, y, z), .13, .055, var(r, BOI * .9, .2))
    o.boite((-.79, .72, -4.44), (.4, .66, .055), BOI * .85, None, MAT, sous(r, BOIS, .3, .3)); o.boite((-.79, 1.02, -4.26), (.07, .05, .34), BOI * .8, None, MAT)
    # étrave et étambot peints
    for z, y, h, sg in ((5.7, livet(1) - .42, .72, 1), (-5.7, livet(0) - .4, .56, -1)):
        P0, P1 = A([0, y, z - .05 * sg]), A([0, y + h, z + .1 * sg]); o.planche(P0, P1, .15, .12, lin('#e3b437'), A([1, 0, 0])); o.boite(P1 + A([0, .03, 0]), (.15, .07, .19), lin('#c8321f'), axes(0, -.15 * sg)); o.planche(P0 + (P1 - P0) * .5, P0 + (P1 - P0) * .62, .156, .126, lin('#1f5f9e'), A([1, 0, 0]))
    # filets en tas, flotteurs : le tas épouse le creux de la coque
    k0 = len(o.P); o.colle(filet(q), (.02, -.16, 1.82), .7, .74)
    if q == 0: o.colle(filet(0), (-.05, .02, 1.7), 2.4, .5)
    for i in range(k0, len(o.P)):
        p = A(o.P[i], float); t = p[2] / L + .5; p[1] = max(p[1], -.2); c = 1 - min(1, max(0, (p[1] - quille(t)) / (livet(t) - quille(t)))) ** 1.087; m = larg(t) * max(0, 1 - c * c) ** .37 - .07; p[0] = min(m, max(-m, p[0])); o.P[i] = p
    # bidons d'essence, cuvettes, corde lovée, grappin, pagaies, écope
    bidon(o, (-.33, -.21, -3.02), .3, lin('#d9b02a'), q); bidon(o, (.3, -.21, -2.86), -.4, lin('#c8321f'), q)
    bassine(o, (.1, -.2, 3.42), .33, .2, lin('#2f7fb8'), lin('#4f9fd0'), (18, 8)[q]); bassine(o, (.12, -.13, 3.42), .31, .19, lin('#e3b437'), lin('#f0cc62'), (18, 8)[q])
    if q == 0:
        for i in range(6): g = np.linspace(0, 2 * PI, 17); o.rond([(math.cos(a) * (.24 - i * .012) - .06, .2 + i * .028, 4.05 + math.sin(a) * (.22 - i * .01)) for a in g], .017, var(r, lin('#c9b27c'), .2), 5)
        for g in range(4): a = g * PI / 2 + .4; c, s = math.cos(a), math.sin(a); o.rond([(.18 + c * .02, .16, 3.72 + s * .02), (.18 + c * .02, .34, 3.72 + s * .02), (.18 + c * .13, .4, 3.72 + s * .13), (.18 + c * .17, .3, 3.72 + s * .17)], .012, FER * .9, 5, None, BRI)
        for x, z0, sg in ((.66, -2.35, 1), (-.64, -.9, -1)): # pagaies à pelle pointue
            o.rond([(x, .47, z0), (x - .03 * sg, .47, z0 + 1.7)], .017, BO3, 6, None, MAT, True); o.rond([(x - .09, .47, z0 - .02), (x + .09, .47, z0 - .02)], .016, BO3, 5, None, MAT, True)
            peau(o, lambda u, v: A([x - .03 * sg + (v - .5) * .24 * math.sin(PI * min(1, .06 + u * .94) ** .7) ** .8, .478, z0 + 1.62 + u * .72]), 8, 2, lin('#c8321f'), Y)
        o.tour([[(0, 0), (.1, 0), (.12, .16)], [(.112, .16), (.095, .01), (0, .01)]], (-.12, -.2, -1.95), 12, lin('#e9ecec'), BRI)
    # mât de lanterne : la lampe-tempête éclaire vraiment la pirogue la nuit
    o.rond([(.5, -.1, -2.62), (.53, 1.72, -2.66)], .024, BO3, 6, None, MAT, True); o.rond([(.53, 1.66, -2.66), (.3, 1.78, -2.6)], .014, FER, 5, None, MAT, True); c = A([.3, 1.5, -2.6])
    o.rond([c + Y * .27, c + Y * .16], .006, FER, 4); o.tour([(.075, 0), (.08, .02), (.06, .045)], c - Y * .11, 12, lin('#b3261e'), BRI); o.tour([(.045, .0), (.06, .06), (.05, .13), (.03, .15)], c - Y * .07, 12, lin('#ffdf9a'), LAM); o.tour([(.055, 0), (.075, .02), (.03, .07), (0, .075)], c + Y * .08, 12, lin('#b3261e'), BRI); o.lampes.append((c, 2.1))
    return o

def moteur(q): # hors-bord sans marque ; pivot de direction à l'origine, posé sur le livet droit
    o = Obj(205); G1, G2, G3 = lin('#1d2127'), lin('#c7ccd0'), lin('#1f5f9e'); n = (36, 10)[q]
    coffre(o, [(.10, .17, .1), (.155, .245, .125), (.18, .285, .2), (.184, .29, .3), (.186, .292, .302, G3), (.186, .292, .35, G3), (.184, .29, .352, G1), (.172, .275, .46), (.135, .225, .55), (.07, .12, .592), (.0, .0, .6)], (0, 0, -.16), G1, n)
    coffre(o, [(.045, .1, -1.06), (.055, .125, -.8), (.06, .13, -.3), (.09, .17, .02), (.115, .2, .11)], (0, 0, -.17), G2 * .75, n, BRI, .8); o.boite((0, -.7, -.24), (.2, .014, .42), G2 * .7, None, BRI)
    o.tour([(0, -.26), (.045, -.2), (.058, -.05), (.055, .12), (.03, .2), (0, .22)], (0, -1.0, -.2), 12, G2 * .7, BRI, A([0, 0, 1])); o.boite((0, -1.13, -.14), (.012, .2, .16), G2 * .7, None, BRI)
    for g in range(3): a = g * 2 * PI / 3; c, s = math.cos(a), math.sin(a); o.quad((c * .04 - s * .03, -1. + s * .04 + c * .03, -.45), (c * .17 - s * .06, -1. + s * .17 + c * .06, -.47), (c * .17 + s * .06, -1. + s * .17 - c * .06, -.41), (c * .04 + s * .03, -1. + s * .04 - c * .03, -.42), G2 * .5, BRI)
    o.boite((0, -.06, .035), (.2, .26, .05), G2 * .8, None, BRI); o.boite((0, .06, .0), (.14, .05, .14), G2 * .7, None, BRI); [o.rond([(x, -.1, .06), (x, -.1, .16)], .012, G2, 6, None, BRI, True) for x in (-.06, .06)]; [o.rond([(x - .035, -.1, .16), (x + .035, -.1, .16)], .008, G2, 5, None, BRI, True) for x in (-.06, .06)]
    o.rond([(.02, .16, .08), (.09, .13, .28), (.3, .07, .58)], .017, G1, 8, None, BRI); o.rond([(.285, .078, .55), (.355, .056, .69)], .024, lin('#0c0d0f'), 10, None, MAT, True); return o

# (demi-hauteur, demi-largeur, dos, flanc, ventre, nageoires, queue, motif)
ESP = dict(sardinelle=(.118, .055, '#274f5c', '#aebcc0', '#eef1ee', '#8a9698', .13, 1), chinchard=(.125, .062, '#4b6a4e', '#b9c4bd', '#f0f1ea', '#c9b04a', .14, 2), daurade=(.205, .072, '#b8564e', '#e0a597', '#f3e6df', '#c9574a', .17, 3), thon=(.158, .118, '#16283f', '#8fa0ad', '#e6eaea', '#d8b53a', .2, 4), barracuda=(.068, .052, '#4d5f63', '#b4c0c1', '#eceeea', '#6d787a', .13, 5))
def poisson(nom):
    def f(q):
        H, W, dos, fl, ve, na, qu, mo = ESP[nom]; o = Obj(300 + mo); dos, fl, ve, na = map(lin, (dos, fl, ve, na)); hs = np.interp; X = [0, .06, .16, .32, .5, .68, .84, .94, 1.]
        ph = [.02, .3, .62, .94, 1., .8, .46, .22, .2] if nom != 'barracuda' else [.04, .3, .6, .86, 1., .92, .62, .3, .26]; pw = [.03, .42, .78, 1., .96, .7, .36, .16, .1]; nu, nv = ((12, 13), (6, 7))[q]; z = lambda s: .5 - .84 * s; zo = lambda s: .02 * math.sin(s * 3)
        def corps(u, v): a = u * 2 * PI; h, w = hs(v, X, ph) * H, hs(v, X, pw) * W; return A([math.sin(a) * w, math.cos(a) * h * (1. if math.cos(a) > 0 else 1.06) + zo(v), z(v)])
        def col(u, v):
            y = math.cos(u * 2 * PI); c = mix(fl, dos, min(1., max(0., (y - .18) * 2.6))) if y > .18 else mix(ve, fl, min(1., max(0., (y + .55) * 1.5)))
            if mo in (1, 2) and .12 < y < .34 and v > .2: c = mix(c, lin('#d8b850'), .75)
            if mo == 5 and y > .0 and int(v * 16) % 2: c = c * .72
            if mo == 3 and int(v * 11) % 3 == 0 and y > -.2: c = mix(c, dos, .45)
            if mo == 4 and y < -.3 and int(v * 14) % 2: c = c * .9
            return c * (.86 if v < .05 else 1.)
        k = len(o.P); peau(o, corps, nu, nv, col, lambda p: A([p[0] / W, (p[1]) / H, 0]) + A([0, 1e-4, 0])); fin = lambda *P: o.quad(*P, na, 0., None, A([1., .15, 0]))
        t = .5 - .84; q2 = H * .2; fin((0, q2 * .8, t + .03), (0, qu, -.52), (0, qu * .22, -.415), (0, 0, t + .02)); fin((0, 0, t + .02), (0, -qu * .22, -.415), (0, -qu, -.51), (0, -q2 * .8, t + .03)) # queue fourchue
        dz = .06 if mo != 5 else -.12; fin((0, H * .93, .12 + dz), (0, H * (1.5 if mo != 3 else 1.32), .02 + dz), (0, H * (1.12 if mo != 3 else 1.3), -.12), (0, H * .72, -.14)); fin((0, -H * .8, -.06), (0, -H * 1.32, -.13), (0, -H * .8, -.22), (0, -H * .6, -.2))
        for s in (-1, 1):
            o.quad((s * W * .9, -.01, .22), (s * (W * .9 + .05), -.05, .1), (s * (W * .9 + .03), -.075, .09), (s * W * .93, -.04, .2), na, 0., None, A([s, .3, 0])); hh, ww = hs(.1, X, ph) * H, hs(.1, X, pw) * W; e = A([s * ww * .84, hh * .42 + zo(.1), .5 - .84 * .1])
            if q == 0: o.fruit(e, (.011 + H * .05, .006), BLANC, 7, 4, A([s, 0, 0])); o.fruit(e + A([s * .0035, 0, 0]), (.006 + H * .032, .0055), NOIR, 6, 4, A([s, 0, 0]))
            else: o.quad(e + A([s * .012, -.015, -.015]), e + A([s * .012, -.015, .015]), e + A([s * .012, .015, .015]), e + A([s * .012, .015, -.015]), NOIR, 0., None, A([s, 0, 0]))
        o.W = [min(.99, max(0., (.22 - p[2]) / .72)) for p in o.P]; return o # souplesse : la queue bat, la tête presque pas
    return f
def fuseau(o, S, nu, col, w): # corps effilé : (z, demi-largeur, demi-hauteur, y)
    k0 = len(o.P); m = len(S)
    for i, (z, a, b, y) in enumerate(S):
        d0, d1 = S[max(0, i - 1)], S[min(m - 1, i + 1)]; dz = d1[0] - d0[0]; dr = (d1[1] + d1[2] - d0[1] - d0[2]) / 2
        for j in range(nu + 1): g = j / nu * 2 * PI; n = A([math.sin(g) / max(a, .004), math.cos(g) / max(b, .004), 0]); n = n / np.linalg.norm(n); o.v((math.sin(g) * a, y + math.cos(g) * b, z), n + A([0, 0, -dr / (dz or 1e-4)]), col(math.cos(g), i / (m - 1)), w(z))
    for i in range(m - 1):
        for j in range(nu): a = k0 + i * (nu + 1) + j; b = a + nu + 1; o.t(a, a + 1, b); o.t(a + 1, b + 1, b)
def aile(o, P, ep, col): # nageoire à deux faces : contour en 4 points
    P = [A(p, float) for p in P]; n = nz(np.cross(P[1] - P[0], P[3] - P[0])); c = sum(P) / 4
    for s in (1, -1): k = len(o.P); [o.v(p + n * s * ep * (.5 if i in (0, 3) else .12), n * s + (p - c) * .4, col, 0.) for i, p in enumerate(P)]; o.t(k, k + 1, k + 2); o.t(k, k + 2, k + 3)
def dauphin(q): # 2,3 m, dos gris ardoise, flanc clair ; la queue bat de haut en bas
    o = Obj(330); D, F, V = map(lin, ('#3f4b55', '#8b98a0', '#e4e4de')); n = (22, 9)[q]; w = lambda z: min(.99, max(0., (.35 - z) / 1.5)) ** 1.3
    S = [(1.17, .012, .012, -.035), (1.13, .035, .028, -.035), (1.0, .05, .042, -.03), (.94, .075, .08, -.005), (.86, .125, .145, .015), (.7, .18, .2, .01), (.45, .222, .245, 0), (.15, .235, .262, 0), (-.15, .21, .245, .005), (-.45, .155, .195, .012), (-.72, .09, .13, .015), (-.95, .04, .072, .012), (-1.06, .02, .035, .01), (-1.1, .006, .012, .01)]
    fuseau(o, S if q == 0 else S[::2] + [S[-1]], n, lambda c, u: mix(F, D, min(1., (c - .15) * 3)) if c > .15 else mix(V, F, min(1., max(0., (c + .55) * 1.6))), w)
    aile(o, [(0, .2, .16), (0, .47, -.17), (0, .45, -.21), (0, .2, -.17)], .05, D)
    for s in (-1, 1): aile(o, [(s * .17, -.12, .52), (s * .43, -.27, .2), (s * .41, -.27, .17), (s * .17, -.13, .33)], .04, D); aile(o, [(s * .01, .01, -.98), (s * .31, .01, -1.17), (s * .3, .01, -1.2), (s * .01, .01, -1.11)], .035, D); o.fruit((s * .15, .045, .84), (.016, .012), NOIR, 6, 4, A([s, 0, 0]))
    o.W = [w(p[2]) for p in o.P]; return o
def tortue(q): # tortue de mer : 0,8 m, carapace en cœur à écailles ; les nageoires battent
    o = Obj(331); r = o.r; C, B, P = map(lin, ('#5d6138', '#8a7a48', '#4c5a44')); nu, nv = ((64, 22), (12, 5))[q]; k = lambda a: .29 * (1 - .16 * max(0., -math.sin(a)) ** 2)
    def dos(u, v): a = u * 2 * PI; R = v ** .8; z = math.sin(a) * R * .39; return A([math.cos(a) * R * k(a), .15 * (1 - R * R) ** .62 - .02, z])
    def col(u, v):
        x, _, z = dos(u, v); x = abs(x); R = v; milieu = x < .078; rang = ((z + .39) * 6.4) if milieu else (math.atan2(z, x) + 1.57) * (1.6 if R < .86 else 3.9); fr_ = rang % 1; f = .82 + .3 * ((int(rang) * 37 + (11 if milieu else 5 if R < .86 else 0)) % 7) / 7
        bord = min(fr_, 1 - fr_) * (6 if milieu else 5), abs(x - .078) * 34, abs(R - .86) * 26 if not milieu else 9; return mix(B * .5, mix(C, B, .35 * (1 - min(1., min(bord) * .4))) * f * 1.15, min(1., max(0., min(bord) - .25)))
    peau(o, dos, nu, nv, col, Y); peau(o, lambda u, v: A([math.cos(u * 2 * PI) * v * k(u * 2 * PI) * .97, -.02 - .05 * (1 - v * v), math.sin(u * 2 * PI) * v * .38]), nu, 2, lin('#d9cf9e'), -Y)
    o.fruit((0, .01, .47), (.062, .055), P, (12, 7)[q], (7, 4)[q], A([0, .15, 1])); o.rond([(0, 0, .34), (0, .005, .43)], .05, P * .95, (10, 6)[q], None, 0.); [o.fruit((s * .045, .03, .5), (.012, .01), NOIR, 5, 4, A([s, 0, 0])) for s in (-1, 1)]
    for s in (-1, 1): aile(o, [(s * .2, -.005, .3), (s * .56, -.03, .1), (s * .55, -.03, .02), (s * .22, -.005, .17)], .035, P); aile(o, [(s * .15, -.01, -.25), (s * .29, -.03, -.42), (s * .24, -.03, -.46), (s * .1, -.01, -.33)], .03, P)
    o.W = [min(.99, max(0., (abs(p[0]) - .2) / .36)) if p[2] > -.2 and abs(p[0]) > .2 and p[1] < .02 else 0. for p in o.P]; return o
def sterne(q): # oiseau de mer : ailes longues, calotte noire, bec orange ; elles montrent les bancs
    o = Obj(332); B, G = lin('#f3f4f2'), lin('#a9b2ba'); n = (12, 6)[q]
    fuseau(o, [(.215, .004, .004, .0), (.16, .012, .013, .004), (.13, .026, .028, .008), (.09, .032, .034, .006), (.02, .045, .043, 0), (-.06, .036, .034, 0), (-.13, .014, .014, .002), (-.17, .002, .003, .002)], n, lambda c, u: lin('#e2701c') if u < .1 else NOIR if u < .42 and c > .25 else G if c > .3 else B, lambda z: 0.)
    for s in (-1, 1): aile(o, [(s * .03, .02, .06), (s * .21, .025, .1), (s * .21, .025, .02), (s * .03, .02, -.05)], .012, G); aile(o, [(s * .21, .025, .1), (s * .43, .02, -.02), (s * .43, .02, -.035), (s * .21, .025, .02)], .008, G * .8); aile(o, [(s * .004, .003, -.13), (s * .035, .003, -.27), (s * .03, .003, -.28), (s * .0, .003, -.2)], .006, B)
    o.W = [min(.99, max(0., (abs(p[0]) - .03) / .4)) if p[2] > -.12 else 0. for p in o.P]; return o
def bouee(q): # bouée de filet : bloc de polystyrène, perche, fanions
    o = Obj(320); o.boite((0, .02, 0), (.42, .26, .3), BLANC * .92, axes(.3), MAT); o.rond([(0, -.9, 0), (.03, 2.1, .02)], .017, BO3, 6, None, MAT, True); o.rond([(0, -.98, 0), (0, -.8, 0)], .06, FER, 7, None, MAT, True)
    for y, c in ((1.98, '#e0621f'), (1.62, '#f2c230')): peau(o, lambda u, v: A([.03 + u * .46, y - v * .3 + .03 * math.sin(u * 5 + y), .02 + .06 * math.sin(u * 6 + y * 3) * u]), (8, 3)[q], 2, lin(c), A([0, 0, 1]))
    return o
def bouteille(q): o = Obj(321); o.tour([[(0, 0), (.034, 0), (.036, .02), (.032, .07), (.036, .12), (.034, .17), (.014, .215), (.013, .235)], [(.017, .235, lin('#2f7fb8')), (.017, .255, lin('#2f7fb8')), (0, .256, lin('#2f7fb8'))]], (0, 0, 0), (12, 7)[q], lin('#a9c9d6'), BRI, A([1, .2, 0])); return o
def botte(q):
    o = Obj(322); c = lin('#2f5a3a'); o.tour([(.055, .06), (.058, .2), (.068, .33), (.072, .34)], (0, 0, 0), (14, 7)[q], c, BRI); o.tour([(.064, .34), (.05, .2), (.0, .15)], (0, 0, 0), (14, 7)[q], c * .4, MAT); coffre(o, [(.052, .13, 0), (.056, .135, .02), (.054, .125, .06), (.045, .08, .1), (.02, .03, .12), (0, 0, .125)], (0, 0, .06), c, (14, 7)[q], BRI, .8); return o

def chapeau(q): # chapeau de paille du pêcheur : tresses cousues en spirale, bord qui retombe, ruban de tissu
    o = Obj(340); r = o.r; P1, P2, P3 = map(lin, ('#d8b871', '#b98f4a', '#efdca2')); nu, nv = ((44, 24), (16, 8))[q]; J = r.random(64); S = [(0, .112), (.035, .111), (.066, .101), (.086, .078), (.096, .04), (.101, .002), (.118, -.004), (.15, -.013), (.185, -.026), (.216, -.043)]
    def prof(v): x = min(.9999, v) * (len(S) - 1); i = int(x); f = x - i; return S[i][0] * (1 - f) + S[i + 1][0] * f, S[i][1] * (1 - f) + S[i + 1][1] * f
    def f(u, v, d=0.):
        a = u * 2 * PI; R, h = prof(v); b = max(0., (R - .1) / .116); g = J[int(u * 60) % 60]; h += b * (.017 * math.sin(2 * a + .5) + .008 * math.sin(5 * a + 1.2) + .004 * math.sin(11 * a)); R *= 1 + b * b * (.03 * math.sin(3 * a) + (.03 * (g - .5) if v > .97 else 0)); R += .0016 * (int(v * nv + .5) % 2) if v > .06 else 0; return A([math.cos(a) * R * .93, h - d, math.sin(a) * R * 1.04])
    def col(u, v): b = int(v * nv + .5); return mix(P2, P3, (.18, .72, .4)[b % 3] + .22 * math.sin(u * 2 * PI * 7 + b * 1.7)) * (.88 + .2 * J[(int(u * nu + .5) * 5 + b * 7) % 64]) * (1 - .3 * J[int(u * 60) % 60] * (b >= nv - 1))
    peau(o, f, nu, nv, col, Y); peau(o, lambda u, v: f(u, .5 + v * .5, .005), nu, max(3, nv // 3), lambda u, v: P2 * .62, -Y)
    peau(o, lambda u, v: A([math.cos(u * 2 * PI) * (.1035 - v * .004) * .93, .002 + v * .026, math.sin(u * 2 * PI) * (.1035 - v * .004) * 1.04]), nu, 2, lambda u, v: lin('#8c1f1f') * (.9 + .2 * math.sin(u * 90)), lambda p: A([p[0], 0, p[2]])); return o

SOUPLE = [*ESP, 'dauphin', 'tortue', 'sterne'] # leur canal « matière » porte la souplesse
PIECES = dict(chapeau=chapeau, coque=coque, barque=barque, moteur=moteur, bouee=bouee, bouteille=bouteille, botte=botte, dauphin=dauphin, tortue=tortue, sterne=sterne, **{k: poisson(k) for k in ESP})
def un(a):
    nom, q = a; o = PIECES[nom](q); gros = nom in ('barque', 'coque'); o.fini(1.3 if gros else .3, (22, 14)[q], .42 if gros else .62, False, nom not in SOUPLE); return nom + str(q), (o.P, o.N, o.U, o.C, o.W, o.T, o.L)
if __name__ == '__main__':
    import time, multiprocessing as mp; t0 = time.time(); P = {}
    with mp.get_context('fork').Pool(4) as pool:
        for nom, d in pool.imap(un, [(n, q) for n in PIECES for q in (0, 1)]): m = Maille(); m.P, m.N, m.U, m.C, m.W, m.T, m.L = d; P[nom] = m; print(f'{nom} {len(m.T)}', end=' | ', flush=True)
    k = ecrire(P, RACINE + '/assets/mer/mer.zv'); print(f'\n{round(k / 1024)} Ko, {time.time() - t0:.1f} s')
