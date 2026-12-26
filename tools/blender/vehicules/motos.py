"""Deux et trois-roues : la 125 des zémidjans, un scooter, un tricycle de livraison. Formes originales, sans marque."""
from voitures import *
from modeles import texte, carga
AL, ACIER, VINYL, LISERE = rgb(0xaeb2b5), rgb(0x2b2c2e), rgb(0x141416), rgb(0xe9e4d6)

def soupe(o): return Soupe(o.P.copy(), o.N.copy())
def arcq(r, w, z0, y0, a0, a1, n=18, bomb=.35, ep=.006): # garde-boue : bande bombée autour d'une roue (angle depuis l'arrière, sens horaire vu de gauche)
    A0 = np.linspace(a0, a1, n + 1); X = np.linspace(-1, 1, 9); out = None
    for e, s in ((0, 1), (-ep, -1)):
        R = r + e + w * bomb * (1 - np.abs(X) ** 2.4) - w * bomb; P = np.stack([np.stack([X * w / 2, y0 + R * math.sin(a), z0 + R * math.cos(a)], -1) for a in A0]); dR = np.gradient(R, X * w / 2); N = nz(np.stack([np.stack([-dR, np.full(9, math.sin(a)), np.full(9, math.cos(a))], -1) for a in A0])) * s; g = grille2(P, N); out = g if out is None else out + g
    return out
def ressort(p0, p1, r, f, tours, n=9): # ressort hélicoïdal
    p0, p1 = A(p0, float), A(p1, float); d = nz(p1 - p0); a = nz(np.cross(d, [1, 0, .01])); b = np.cross(d, a); t = np.linspace(0, 1, int(tours * n) + 1); an = t * tours * 2 * np.pi; return tube(p0 + (p1 - p0) * t[:, None] + (np.cos(an)[:, None] * a + np.sin(an)[:, None] * b) * r, f, 5, 0)
def guide(pts, n): return PchipInterpolator(np.linspace(0, 1, len(pts)), A(pts, float))(np.linspace(0, 1, n))
def corps_loft(S, n=20, lisse=5, e=.8, bouts=True): # sections (z, demi-largeur, y bas, y haut, [largeur basse], [exposant]) -> coque lisse
    secs = []
    for q in S:
        z, w, yb, yh = q[:4]; wb = q[4] if len(q) > 4 else w; ee = q[5] if len(q) > 5 else e; t = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(t), np.sin(t); y = (yb + yh) / 2 + (yh - yb) / 2 * np.sign(s) * np.abs(s) ** ee; k = (y - yb) / max(yh - yb, 1e-6); ww = wb + (w - wb) * k; secs.append(np.stack([ww * np.sign(c) * np.abs(c) ** ee, y, np.full(n, z)], -1))
    return loft(secs, True, bouts, lisse)
def roue_moto_legere(q, r=.300, l=.078, ri=.232, frein='disque'):
    m = Modele(); h = l / 2; n = 24 if q == 1 else 14
    pr = [(ri, -h * .72), (r - .035, -h), (r - .006, -h * .55), (r, 0), (r - .006, h * .55), (r - .035, h), (ri, h * .72)] if q == 1 else [(ri, -h * .7), (r - .010, -h * .75), (r - .010, h * .75), (ri, h * .7)]
    m.put('solide', tour(pr, n), GOMME, .9); m.put('solide', tour([(ri + .004, h * .74), (ri - .018, 0), (ri + .004, -h * .74)], n), CHROME, .16, .92); m.put('solide', tour([(0, -.055), (.026, -.050), (.026, .050), (0, .055)], 8 if q == 1 else 5, False), AL, .4, .8)
    k = 20 if q == 1 else 8
    for i in range(k): s = 1 if i % 2 else -1; a = 2 * math.pi * i / k; b = a + (.42 if i % 4 < 2 else -.42); m.put('solide', tube([(s * .036, .030 * math.cos(a), .030 * math.sin(a)), (s * .006, (ri - .012) * math.cos(b), (ri - .012) * math.sin(b))], .0027 if q == 1 else .0045, 3, 0, False), CHROME, .3, .85)
    if frein == 'disque' and q == 1: m.put('solide', plaque(cercle(0, 0, .128, 18).difference(cercle(0, 0, .085, 12)), .005).t((.056, 0, 0)), rgb(0xa9acaf), .22, .95)
    elif frein != 'disque': m.put('solide', tour([(0, -.030), (.084, -.030), (.084, .048), (.05, .058), (0, .058)], 14 if q == 1 else 8, False), AL, .4, .8)
    return m
def roue_moto(r=.300, l=.078, ri=.232, frein='disque', arriere=False):
    m = Modele(); h = l / 2; pr = [(ri, h * .72), (ri + .012, h * .92), (r - .035, h), (r - .014, h * .82), (r - .004, h * .5), (r, 0)]; pr = pr + [(a, -b) for a, b in pr[-2::-1]]; m.put('solide', tour(pr[::-1], 44, True), GOMME, .9)
    for i in range(34): # sculptures
        a = 2 * math.pi * i / 34
        for s in (-1, 1): m.put('solide', boite(.020, .006, .020).t((s * .018, r - .003, 0), (0, s * .5, 0)).t(rot=(a + s * .05, 0, 0)), rgb(0x0b0b0c), .95)
    m.put('solide', tour([(ri + .003, h * .74), (ri - .006, h * .70), (ri - .016, h * .30), (ri - .018, 0), (ri - .016, -h * .30), (ri - .006, -h * .70), (ri + .003, -h * .74)], 44, True), CHROME, .12, .95); m.put('solide', tour([(ri + .003, -h * .74), (ri - .010, 0), (ri + .003, h * .74)], 44, True), CHROME, .2, .9)
    m.put('solide', tour([(0, -.062), (.020, -.062), (.022, -.050), (.044, -.046), (.046, -.036), (.026, -.028), (.026, .028), (.046, .036), (.044, .046), (.022, .050), (.020, .062), (0, .062)], 20, True), AL, .35, .85)
    for i in range(36): s = 1 if i % 2 else -1; a = 2 * math.pi * i / 36; b = a + (.42 if i % 4 < 2 else -.42); m.put('solide', tube([(s * .040, .043 * math.cos(a), .043 * math.sin(a)), (s * .006, (ri - .014) * math.cos(b), (ri - .014) * math.sin(b))], .0021, 4, 0, False), CHROME, .25, .9)
    if frein == 'disque':
        pg = cercle(0, 0, .128, 40).difference(cercle(0, 0, .085, 32)); pg = pg.difference(unary_union([cercle(.107 * math.cos(a), .107 * math.sin(a), .007, 8) for a in np.linspace(0, 2 * np.pi, 13)[:-1]])); m.put('solide', plaque(pg, .005).t((.056, 0, 0)), rgb(0xc9cccf), .18, .95)
        for i in range(5): m.put('solide', boite(.006, .055, .018).t((.056, .066, 0)).t(rot=(2 * math.pi * i / 5, 0, 0)), NOIR, .5)
    else:
        m.put('solide', tour([(0, .060), (.074, .058), (.084, .046), (.084, -.020), (.030, -.030)][::-1], 28, True), AL, .4, .8); m.put('solide', cyl(.092, .006, 40, 'x').t((-.052, 0, 0)), rgb(0x3b3c3e), .5, .7) # tambour et couronne
        for i in range(38): m.put('solide', boite(.006, .010, .008).t((-.052, .094, 0)).t(rot=(2 * math.pi * i / 38, 0, 0)), rgb(0x3b3c3e), .5, .7)
    return m

def moteur(m, z=0., y=0.):
    T = lambda o: o.t((0, y, z)); m.put('solide', T(corps_loft([(-.215, .055, .27, .38), (-.17, .085, .235, .425), (-.05, .092, .215, .43), (.07, .088, .215, .42), (.145, .070, .24, .39), (.165, .045, .27, .36)], 18, 3, .62)), AL, .45, .6)
    for s, r, zz, yy, ep in ((1, .088, -.105, .325, .034), (-1, .098, -.06, .315, .030), (1, .062, .06, .325, .030), (-1, .050, .085, .33, .022)): m.put('solide', T(tour([(0, ep), (r * .62, ep * .96), (r * .82, ep * .72), (r * .93, ep * .3), (r * .95, 0)][::-1], 26, True).t((0, 0, 0), (0, 0 if s > 0 else math.pi, 0)).t((s * .088, yy, zz))), AL, .3, .8); [m.put('solide', T(cyl(.0065, .012, 6, 'x').t((s * (.088 + ep * .5), yy + r * .86 * math.cos(a), zz + r * .86 * math.sin(a)))), CHROME, .3, .9) for a in np.linspace(.3, 2 * np.pi + .3, 7)[:-1]]
    inc = .30; base = A([0, .42, .055])
    def cy(o, d): return T(o.t((0, d, 0)).t(base, (inc, 0, 0)))
    m.put('solide', cy(cyl(.056, .15, 18), .055), rgb(0x2a2b2c), .6, .3)
    for i in range(8): m.put('solide', cy(sbox(.150, .0045, .158, .002, 1), .005 + i * .0165), rgb(0x3a3b3d) if i % 1 == 0 else AL, .5, .5)
    for i in range(4): m.put('solide', cy(sbox(.142, .0045, .165, .002, 1), .150 + i * .0135), AL, .4, .7)
    m.put('solide', cy(sbox(.118, .062, .120, .022, 2), .218), AL, .38, .75); m.put('solide', cy(sbox(.085, .020, .085, .008), .255), rgb(0x3a3b3d), .4, .5); [m.put('solide', cy(cyl(.026, .012, 14, 'x', .003).t((s * .062, 0, 0)), .222), CHROME, .25, .9) for s in (-1, 1)]
    m.put('solide', T(tube([(-.055, .60, .075), (-.095, .66, .05), (-.07, .70, -.02)], .0045, 5, 4)), NOIR, .5) # fil de bougie
    m.put('solide', T(cyl(.026, .07, 14, 'z', .004).t((0, .545, -.045))), AL, .5, .6); m.put('solide', T(sbox(.052, .085, .05, .012).t((0, .525, -.10))), AL, .45, .7); m.put('solide', T(sbox(.125, .16, .13, .03, 2).t((0, .58, -.215))), NOIR, .6) # carburateur, boîte à air
def cadre(m): # berceau tubulaire
    N_ = NOIR; m.put('solide', tube([(0, .80, .462), (0, .745, .22), (0, .715, -.05), (0, .70, -.20)], .021, 8, 4), N_, .35, .3); m.put('solide', tube([(0, .735, .435), (0, .56, .345), (0, .36, .285)], .019, 8, 4), N_, .35, .3)
    for s in (-1, 1):
        m.put('solide', tube([(0, .36, .285), (s * .06, .245, .22), (s * .095, .205, .08), (s * .095, .205, -.16), (s * .092, .27, -.265), (s * .088, .44, -.262), (s * .080, .66, -.225)], .0145, 7, 4), N_, .35, .3); m.put('solide', tube([(s * .03, .71, -.05), (s * .088, .715, -.26), (s * .100, .735, -.52), (s * .102, .76, -.76)], .0125, 7, 4), N_, .35, .3); m.put('solide', tube([(s * .09, .40, -.265), (s * .098, .58, -.42), (s * .100, .725, -.56)], .0105, 6, 3), N_, .35, .3)
    m.put('solide', cyl(.030, .135, 14, 'y', .004).t((0, .775, .462), (-.40, 0, 0)), N_, .35, .3)

def cote(m, z0=-.60, yr=.30, ch=True): # bras oscillant, chaîne, amortisseurs
    for s in (-1, 1):
        m.put('solide', tube([(s * .072, .325, -.225), (s * .086, .305, -.42), (s * .088, yr, z0 - .035)], [.017, .015, .013], 7, 4, plat=1.25), ACIER, .4, .3); m.put('solide', sbox(.012, .036, .085, .005).t((s * .088, yr, z0)), CHROME, .3, .9); m.put('solide', cyl(.012, .03, 6, 'x', .003).t((s * .100, yr, z0)), CHROME, .25, .95)
        a, b = A([s * .112, yr + .045, z0 + .015]), A([s * .108, .690, -.515]); d = b - a; m.put('solide', tube([a, a + d * .52], .0165, 9, 0), CHROME, .15, .95); m.put('solide', tube([a + d * .42, b], .0085, 7, 0), CHROME, .15, .95); m.put('solide', ressort(a + d * .16, a + d * .90, .0215, .0042, 8.5), CHROME if ch else ROUGE, .2, .9 if ch else .1); m.put('solide', tube([a + d * .86, a + d * .99], .0245, 10, 0), NOIR, .5); [m.put('solide', cyl(.0125, .034, 10, 'x').t(q), NOIR, .6) for q in (a, b)]
    m.put('solide', tube([(-.052, .392, z0 + .02), (-.052, .372, -.14)], .0045, 4, 0, plat=1.8), rgb(0x6d6a60), .5, .7); m.put('solide', tube([(-.052, .208, z0 + .02), (-.052, .262, -.14)], .0045, 4, 0, plat=1.8), rgb(0x6d6a60), .5, .7); m.put('solide', plaque(rond(poly((-.12, .365), (-.12, .412), (z0 + .05, .425), (z0 - .10, .36), (z0 - .10, .33), (z0 + .05, .395)), .008), .035, .004).t((-.056, 0, 0)), CHROME, .15, .9)
def fourche(m, zf=.66, pv=(0, .66, .51), y0=.30, gb=True, soufflet=False): # deux tubes, garde-boue, té
    d = nz(A([0, 1.02 - y0, .375 - zf])) # direction du pivot au guidon
    for s in (-1, 1):
        a = A([s * .092, y0 + .012, zf - .012]); L = .705; m.put('solide', tube([a + d * .27, a + d * L], .0160, 10, 0), CHROME, .08, .95); m.put('solide', tube([a - d * .03, a + d * .05, a + d * .30], [.019, .0235, .0225], 10, 2), AL, .35, .8); m.put('solide', tube([a + d * .295, a + d * .325], .0245, 10, 0), NOIR, .6); m.put('solide', cyl(.012, .04, 6, 'x', .003).t((s * .094, y0, zf)), CHROME, .25, .95)
        if soufflet: [m.put('solide', tube([a + d * (.32 + i * .018), a + d * (.329 + i * .018), a + d * (.338 + i * .018)], [.020, .026, .020], 9, 0), NOIR, .7) for i in range(9)]
    for h, w in ((.49, .046), (.665, .040)): c = A([0, y0 + .012, zf - .012]) + d * h; m.put('solide', sbox(.245, .030, .075, .012, 2).t(c + A([0, 0, -.018]), (-math.atan2(-d[2], d[1]), 0, 0)), AL if h > .6 else NOIR, .4, .6)
    m.put('solide', tube([(0, y0 + .012, zf - .012) + d * .47 + A([0, 0, -.035]), (0, y0 + .012, zf - .012) + d * .69 + A([0, 0, -.035])], .017, 8, 0), NOIR, .5)
def guidon(m, S=.355, y=1.045, z=.285, haut=.06, tete=(0, .985, .372)): # cintre, poignées, leviers, commodos, rétroviseurs
    x0, y0, z0 = tete; m.put('solide', tube([(-S, y, z), (-S * .62, y + .008, z + .035), (-S * .36, y0 + haut * .6, z0 - .005), (-.05, y0 + .012, z0), (.05, y0 + .012, z0), (S * .36, y0 + haut * .6, z0 - .005), (S * .62, y + .008, z + .035), (S, y, z)], .0112, 9, 5), CHROME, .08, .95)
    for s in (-1, 1):
        a, b = A([s * S * .66, y + .006, z + .032]), A([s * (S + .012), y, z - .002]); m.put('solide', tube([a, a + (b - a) * .04, a + (b - a) * .96, b], [.021, .0165, .0165, .020], 10, 0), NOIR, .85); [m.put('solide', tube([a + (b - a) * q, a + (b - a) * (q + .03)], .0178, 10, 0, False), rgb(0x1d1d1f), .9) for q in np.linspace(.12, .86, 9)]
        c = a + A([-s * .024, 0, .006]); m.put('solide', sbox(.040, .040, .046, .010).t(c, (0, -s * .15, 0)), NOIR, .5); m.put('solide', tube([c + A([0, 0, .022]), c + A([s * .05, -.002, .052]), c + A([s * .15, -.004, .040])], [.0065, .0055, .0050], 6, 4, plat=.6), AL, .25, .85); m.put('lum', boite(.007, .007, .004).t(c + A([-s * .005, .012, -.024])), ROUGE if s < 0 else AMBRE, .9)
        p = a + A([-s * .035, .018, .01]); q = p + A([s * .040, .128, .026]); m.put('solide', tube([p, p + A([s * .004, .06, .004]), q], .0052, 6, 4), CHROME, .1, .95); R_ = elli(.066, .044, .017, 16, 8, .8, .7).t(q + A([s * .034, .022, 0]), (.05, -s * .12, s * .06)); m.put('solide', R_, CHROME, .12, .95); m.put('solide', elli(.058, .037, .004, 14, 4, .8, .7).t(q + A([s * .034, .022, -.0150]), (.05, -s * .12, s * .06)), rgb(0xdfe8ee), .03, 1.)
    m.put('solide', tube([(-.21, y + .01, z + .05), (-.16, y - .04, z + .13), (-.05, y - .10, z + .15)], .004, 5, 4), NOIR, .6); m.put('solide', tube([(.21, y + .01, z + .05), (.17, y - .05, z + .14), (.06, y - .16, z + .12)], .004, 5, 4), NOIR, .6)
def clignos(m, z, y, x=.10, L=.075, av=True):
    for s in (-1, 1): m.put('solide', tube([(s * x, y, z), (s * (x + L), y + .004, z)], .0055, 6, 0), NOIR, .5); m.put('lum', elli(.026, .024, .032, 12, 6, .8, .8).t((s * (x + L + .014), y + .004, z + (.012 if av else -.012))), AMBRE, .7); m.put('solide', elli(.027, .025, .024, 12, 6, .8, .8).t((s * (x + L + .014), y + .004, z - (.006 if av else -.006))), CHROME, .15, .95)

def moto125(tri=False):
    m = Modele(); cadre(m); moteur(m)
    if not tri: cote(m)
    # échappement
    m.put('solide', tube([(-.030, .560, .185), (-.045, .545, .275), (-.085, .42, .330), (-.120, .27, .285), (-.140, .215, .14), (-.150, .215, -.10), (-.152, .235, -.27)], .0165, 10, 6), CHROME, .13, .95); m.put('solide', tube([(-.030, .560, .185), (-.038, .555, .21)], .026, 12, 0), CHROME, .2, .9)
    p, q = A([-.152, .235, -.25]), A([-.168, .335, -.93]); D = q - p; m.put('solide', tube([p, p + D * .06, p + D * .16, p + D * .86, p + D * .95, q], [.017, .027, .040, .044, .038, .022], 16, 0), CHROME, .10, .95); m.put('solide', tube([q - D * .01, q + D * .035], .015, 10, 0), NOIR, .8); m.put('solide', tube([p + D * .34 + A([-.012, .020, 0]), p + D * .50 + A([-.014, .024, 0]), p + D * .72 + A([-.012, .022, 0])], [.026, .031, .027], 10, 4, plat=.9), NOIR, .45, .3); m.put('solide', boite(.012, .10, .02).t((-.125, .335, -.66), (.2, 0, 0)), NOIR, .5)
    # réservoir en goutte, creux de genoux, bandes
    R = corps_loft([(.395, .018, .835, .872, .015), (.375, .070, .800, .905, .060), (.31, .112, .765, .945, .100), (.20, .142, .745, .972, .118), (.08, .144, .742, .968, .112), (-.02, .118, .748, .940, .088), (-.095, .088, .760, .895, .070), (-.135, .060, .775, .862, .055), (-.145, .02, .80, .84, .02)], 28, 5, .80); t = soupe(R)
    for y0, y1, z_ in ((.838, .852, 'b1'), (.858, .884, 'b2'), (.890, .896, 'b1')): t.cut(rond(poly((.36, y0 - .012), (.30, y0 - .004), (.0, y0), (-.105, y0 - .006), (-.115, y1 - .010), (0, y1), (.30, y1 + .008), (.355, y1 + .006)), .003), 'cote', z_, .15); 
    tt = Soupe(t.P * [-1, 1, 1], t.N * [-1, 1, 1], t.W, t.R); tt.R[np.isin(tt.R, ['b1', 'b2']) == False] = 'tole'
    for y0, y1, z_ in ((.838, .852, 'b1'), (.858, .884, 'b2'), (.890, .896, 'b1')): tt.cut(rond(poly((.36, y0 - .012), (.30, y0 - .004), (.0, y0), (-.105, y0 - .006), (-.115, y1 - .010), (0, y1), (.30, y1 + .008), (.355, y1 + .006)), .003), 'cote', z_, .15)
    t = Soupe(tt.P * [-1, 1, 1], tt.N * [-1, 1, 1], tt.W, tt.R)
    m.put('peinture', t.zone('tole'), (1, 0, 0)); m.put('deco', t.zone('b1'), LISERE, .2); m.put('deco', t.zone('b2'), rgb(0xd9a21b), .2)
    m.put('solide', cyl(.034, .014, 20, 'y', .004).t((0, .972, .15), (.06, 0, 0)), CHROME, .12, .95); m.put('solide', boite(.010, .006, .03).t((0, .982, .15)), CHROME, .2, .9)
    for s in (-1, 1): m.put('solide', elli(.012, .050, .085, 14, 8, .7, .7).t((s * .128, .825, .015), (.10, 0, s * .10)), VINYL, .85) # genouillères
    # selle longue à deux places, liseré et coutures
    SL = [(-.075, .070, .775, .822, .075), (-.05, .098, .765, .838, .100), (.02 - .12, .112, .762, .846, .112), (-.22, .124, .762, .845, .120), (-.33, .136, .766, .846, .128), (-.42, .140, .775, .862, .130), (-.50, .140, .785, .878, .130), (-.64, .136, .792, .886, .126), (-.74, .122, .798, .884, .112), (-.785, .085, .805, .868, .08), (-.80, .03, .82, .85, .03)]
    SL = sorted(SL, key=lambda q: -q[0]); m.put('solide', corps_loft(SL, 24, 4, .62), VINYL, .62)
    for s in (-1, 1): m.put('solide', tube([(s * w * 1.0, yb + (yh - yb) * .60, z) for z, w, yb, yh, wb in SL[1:-1]], .0036, 5, 3), LISERE, .5)
    for z in np.linspace(-.17, -.72, 12): i = np.interp(-z, [-q[0] for q in SL], [q[3] for q in SL]); w = np.interp(-z, [-q[0] for q in SL], [q[1] for q in SL]); m.put('solide', tube([(-w * .80, i - .010, z), (-w * .4, i - .0005, z), (0, i + .0010, z), (w * .4, i - .0005, z), (w * .80, i - .010, z)], .0022, 4, 2, False), rgb(0x2c2c2f), .8)
    m.put('solide', tube([(-.128, .815, -.40), (-.132, .872, -.415), (0, .888, -.42), (.132, .872, -.415), (.128, .815, -.40)], .0065, 5, 4, plat=.4), NOIR, .7) # sangle
    # caches latéraux, porte-bagages, garde-boue arrière, feu
    for s in (-1, 1):
        c = plaque(rond(poly((-.070, .738), (-.120, .610), (-.165, .520), (-.215, .505), (-.330, .575), (-.455, .690), (-.470, .735), (-.40, .757)), .022).segmentize(.04), .016, .006).t((s * .104, 0, 0)); c.P[..., 0] += s * .030 * np.clip(1 - ((c.P[..., 2] + .26) / .22) ** 2 - ((c.P[..., 1] - .65) / .16) ** 2, 0, 1); m.put('peinture', c, (1, 0, 0)); d_ = plaque(rond(poly((-.135, .672), (-.150, .640), (-.375, .660), (-.415, .692)), .006).segmentize(.04), .004).t((s * .113, 0, 0)); d_.P[..., 0] += s * .030 * np.clip(1 - ((d_.P[..., 2] + .26) / .22) ** 2 - ((d_.P[..., 1] - .65) / .16) ** 2, 0, 1); m.put('deco', d_, rgb(0xd9a21b), .3)
        m.put('solide', tube([(s * .128, .742, -.47), (s * .150, .792, -.60), (s * .150, .822, -.80), (s * .135, .828, -1.0), (s * .10, .828, -1.035), (0, .828, -1.045)], .0092, 8, 5), CHROME, .1, .95); m.put('solide', tube([(s * .102, .745, -.72), (s * .145, .820, -.90)], .0075, 6, 0), CHROME, .1, .95)
    for z in (-.86, -.925, -.99): m.put('solide', tube([(-.142, .826, z), (.142, .826, z)], .0065, 6, 0), CHROME, .1, .95)
    m.put('solide', arcq(.352, .118, -.60, .30, 1.25, 2.95, 16), CHROME, .12, .95); m.put('peinture', corps_loft([(-.66, .085, .715, .795, .08), (-.78, .078, .685, .785, .07), (-.88, .068, .655, .765, .06), (-.955, .055, .640, .740, .05)], 18, 4, .7), (1, 0, 0)); m.put('lum', sbox(.092, .066, .022, .010).t((0, .690, -.958), (.18, 0, 0)), ROUGE, .3); m.put('solide', boite(.05, .16, .012).t((0, .585, -.945), (.10, 0, 0)), NOIR, .6)
    texte(m, (0, .575, -.972), .20, .10, 0, math.pi, -.10); m.put('solide', sbox(.215, .112, .006, .002).t((0, .575, -.966), (.10, 0, 0)), NOIR, .7); clignos(m, -.90, .690, .055, .075, False)
    m.put('solide', plaque(rond(poly((-.128, .265), (-.082, .52), (.082, .52), (.128, .265)), .014), .005, axe='z').t((0, 0, -.975)), NOIR, .9); texte(m, (0, .345, -.9795), .205, .062, 4, math.pi) # bavette et son slogan
    # repose-pieds, pédales, béquille, pare-jambes
    for s in (-1, 1): m.put('solide', tube([(s * .09, .255, .02), (s * .235, .255, .02)], .0125, 9, 0), NOIR, .85); m.put('solide', tube([(s * .10, .345, -.36), (s * .205, .335, -.37)], .011, 8, 0), NOIR, .85); m.put('solide', tube([(s * .055, .60, .345), (s * .20, .55, .375), (s * .275, .44, .335), (s * .265, .315, .245), (s * .10, .245, .185)], .0105, 8, 5), CHROME, .1, .95)
    m.put('solide', tube([(.118, .30, .02), (.150, .275, .10), (.150, .275, .155)], .0065, 6, 3), CHROME, .2, .9); m.put('solide', cyl(.008, .045, 8, 'x').t((.170, .275, .155)), NOIR, .8); m.put('solide', tube([(-.115, .29, .0), (-.145, .275, .07), (-.150, .29, .13)], .0065, 6, 3), CHROME, .2, .9); m.put('solide', boite(.05, .010, .035).t((-.158, .292, .135)), NOIR, .8)
    m.put('solide', tube([(-.118, .335, -.145), (-.160, .40, -.17), (-.168, .47, -.155)], .0070, 6, 3), CHROME, .2, .9); m.put('solide', tube([(.085, .225, -.06), (.16, .105, -.02), (.215, .012, .005)], .0095, 7, 0), NOIR, .5)
    if tri: # le tricycle porte une benne à la place de l'arrière
        for k in list(m.g): m.g[k] = [q for q in m.g[k] if q[0][..., 2].mean() > -.60 and not (k == 'plaque')]
        m.g = {k: v for k, v in m.g.items() if v}
    # ---- avant (tourne avec le guidon)
    F = Modele(); fourche(F); guidon(F)
    F.put('solide', arcq(.348, .112, .66, .30, .62, 2.55, 18), CHROME, .12, .95); [F.put('solide', tube([(s * .092, .47, .605), (s * .06, .565, .61)], .006, 5, 0), CHROME, .2, .9) for s in (-1, 1)]
    F.put('peinture', tour([(.004, -.060), (.055, -.052), (.085, -.022), (.094, .012), (.094, .030)][::-1], 26, True, axe='z').t((0, .885, .492)), (1, 0, 0)); F.put('solide', tour([(.094, .030), (.100, .036), (.096, .046), (.086, .046)], 26, True, axe='z').t((0, .885, .492)), CHROME, .08, .95); b = tour([(.085 * math.sin(t), .045 - .06 * math.cos(t)) for t in np.linspace(1.5, .08, 6)], 22, True, axe='z').t((0, .885, .487)); F.put('solide', b, CHROME, .05, .98); F.put('lum', elli(.024, .024, .018, 10, 6).t((0, .885, .490)), BLANC, 0.); F.put('verre', elli(.088, .088, .016, 24, 6).t((0, .885, .537)), (1, 1, 1), .06)
    # bulle fumée au-dessus du phare, compteurs
    bu = loft([[(x * w, y + .045 * (1 - x * x) * k, z + .028 * (1 - x * x)) for x in np.linspace(-1, 1, 11)] for y, z, w, k in ((.965, .520, .105, .2), (1.02, .492, .108, .3), (1.075, .455, .088, .5), (1.095, .440, .070, .6))], False, False); F.put('verre', bu, (.02, .03, .035), .55); F.put('verre', Piece(bu.P[:, ::-1], -bu.N[:, ::-1]), (.02, .03, .035), .10)
    for s in (-1, 1): F.put('solide', cyl(.040, .045, 20, 'y', .006).t((s * .047, 1.052, .430), (-.70, 0, 0)), NOIR, .4); F.put('lum', cyl(.033, .003, 18, 'y').t((s * .047, 1.071, .4145), (-.70, 0, 0)), rgb(0xdfe9f0), .9); F.put('solide', cyl(.041, .004, 20, 'y').t((s * .047, 1.069, .4160), (-.70, 0, 0)), CHROME, .1, .95)
    F.put('solide', cyl(.013, .012, 10, 'y').t((0, 1.040, .395), (-.4, 0, 0)), CHROME, .2, .9); clignos(F, .455, .885, .092, .075)
    return m, F
def loft_y(S, n=22, lisse=4, e=.75): # sections horizontales (y, demi-largeur, z arrière, z avant)
    out = []
    for y, w, z0, z1 in S: t = np.linspace(0, 2 * np.pi, n, endpoint=False); c, s = np.cos(t), np.sin(t); out.append(np.stack([w * np.sign(c) * np.abs(c) ** e, np.full(n, y), (z0 + z1) / 2 + (z1 - z0) / 2 * np.sign(s) * np.abs(s) ** e], -1))
    return loft(out, True, True, lisse)
def scooter():
    m, F = Modele(), Modele(); P1 = (1, 0, 0); r = .235
    B = corps_loft([(.056, .015, .47, .53, .015), (.045, .055, .40, .60, .06), (.0, .115, .36, .705, .12), (-.10, .155, .335, .762, .15), (-.28, .178, .345, .775, .172), (-.46, .176, .405, .792, .165), (-.64, .150, .515, .815, .135), (-.80, .105, .630, .835, .09), (-.89, .050, .715, .835, .045), (-.912, .012, .765, .795, .012)], 26, 5, .72); m.put('peinture', B, P1)
    for s in (-1, 1): m.put('deco', tube([(s * .163, .555, .0), (s * .186, .60, -.25), (s * .172, .665, -.52), (s * .118, .735, -.78)], [.004, .011, .010, .004], 6, 4, plat=.35), rgb(0xd9a21b), .25); m.put('solide', plaque(rond(poly((.0, .36), (-.12, .335), (-.40, .36), (-.46, .42), (-.10, .455)), .02), .012, .004).t((s * .172, 0, 0)), PLAST, .75)
    m.put('solide', corps_loft([(.10, .075, .765, .822, .07), (.05, .125, .755, .848, .12), (-.12, .148, .755, .858, .145), (-.30, .152, .775, .866, .148), (-.42, .150, .790, .896, .146), (-.62, .142, .805, .906, .135), (-.76, .100, .825, .900, .09), (-.80, .04, .845, .880, .03)], 24, 4, .62), VINYL, .62); m.put('solide', tube([(-.146, .822, -.12), (-.150, .832, -.30), (-.148, .852, -.44), (-.140, .866, -.62)], .0035, 5, 4), LISERE, .5); m.put('solide', tube([(.146, .822, -.12), (.150, .832, -.30), (.148, .852, -.44), (.140, .866, -.62)], .0035, 5, 4), LISERE, .5)
    # plancher, tablier, coffre
    m.put('peinture', sbox(.34, .075, .44, .03, 2).t((0, .262, .185)), P1); m.put('solide', sbox(.30, .012, .40, .005).t((0, .303, .185)), PLAST, .85); [m.put('solide', boite(.012, .008, .36).t((x, .311, .185)), NOIR, .9) for x in np.linspace(-.12, .12, 7)]
    ap = loft_y([(.225, .11, .325, .44), (.30, .165, .345, .505), (.42, .198, .372, .555), (.58, .208, .398, .585), (.72, .192, .408, .588), (.84, .158, .404, .565), (.93, .118, .392, .525), (.97, .06, .39, .48)], 26, 5); m.put('peinture', ap, P1)
    m.put('solide', loft_y([(.30, .135, .318, .40), (.45, .165, .336, .42), (.62, .170, .356, .43), (.78, .150, .366, .43), (.90, .110, .362, .42)], 20, 3), PLAST, .78); m.put('solide', cyl(.012, .05, 10, 'z').t((.0, .80, .352)), CHROME, .2, .9)
    for s in (-1, 1): m.put('lum', elli(.045, .020, .016, 14, 6, .8, .8).t((s * .135, .70, .566), (0, s * .55, -s * .35)), AMBRE, .7); m.put('solide', elli(.050, .025, .012, 14, 6, .8, .8).t((s * .134, .70, .561), (0, s * .55, -s * .35)), CHROME, .15, .95)
    m.put('solide', elli(.118, .066, .060, 24, 8, .85, .85).t((0, .575, .548), (-.06, 0, 0)), NOIR, .3); m.put('verre', elli(.112, .060, .066, 24, 8, .85, .85).t((0, .575, .553), (-.06, 0, 0)), (1, 1, 1), .06)
    for s in (-1, 1): m.put('solide', tour([(.036 * math.sin(t), .02 - .03 * math.cos(t)) for t in np.linspace(1.5, .1, 5)], 16, True, axe='z').t((s * .043, .575, .592)), CHROME, .08, .95); m.put('lum', elli(.015, .015, .010, 10, 6).t((s * .043, .575, .596)), BLANC, 0.)
    # moteur-variateur, échappement, amortisseur, béquille
    m.put('solide', corps_loft([(-.12, .05, .215, .345, .05), (-.20, .062, .195, .365, .06), (-.42, .056, .18, .35, .055), (-.60, .060, .165, .33, .06), (-.72, .045, .185, .30, .045)], 18, 4, .7).t((.128, 0, 0)), AL, .42, .7); m.put('solide', cyl(.052, .02, 20, 'x', .006).t((.196, .275, -.26)), PLAST, .6); m.put('solide', sbox(.16, .15, .20, .04, 2).t((0, .29, -.18)), ACIER, .6, .4)
    p, q = A([-.150, .235, -.36]), A([-.170, .320, -.86]); D = q - p; m.put('solide', tube([p, p + D * .10, p + D * .22, p + D * .85, p + D * .95, q], [.02, .040, .054, .054, .046, .026], 16, 0), rgb(0x232426), .4, .4); m.put('solide', tube([p + D * .30 + A([-.018, .016, 0]), p + D * .55 + A([-.020, .020, 0]), p + D * .78 + A([-.018, .016, 0])], [.034, .042, .036], 10, 4), CHROME, .15, .95); m.put('solide', tube([(-.04, .22, -.08), (-.12, .19, -.14), (-.150, .22, -.36)], .015, 8, 4), ACIER, .4, .6)
    a, b = A([.100, .30, -.66]), A([.105, .60, -.58]); d = b - a; m.put('solide', tube([a, b], .012, 8, 0), CHROME, .15, .95); m.put('solide', ressort(a + d * .1, a + d * .9, .024, .0048, 7), ROUGE, .3); m.put('solide', arcq(.262, .125, -.62, r, 1.35, 2.75, 12), PLAST, .7)
    m.put('solide', tube([(-.10, .20, -.20), (-.14, .02, -.26), (.14, .02, -.26), (.10, .20, -.20)], .010, 7, 0), NOIR, .5)
    m.put('lum', elli(.092, .034, .050, 20, 8, .8, .8).t((0, .752, -.868), (.25, 0, 0)), ROUGE, .3); [m.put('lum', elli(.034, .024, .024, 12, 6, .8, .8).t((s * .106, .742, -.826), (0, s * .5, 0)), AMBRE, .7) for s in (-1, 1)]; m.put('solide', tube([(-.120, .815, -.62), (-.135, .875, -.76), (-.09, .895, -.90), (.09, .895, -.90), (.135, .875, -.76), (.120, .815, -.62)], .011, 8, 5), CHROME, .12, .95)
    m.put('solide', plaque(rond(poly((-.112, .325), (-.062, .60), (-.06, .69), (.06, .69), (.062, .60), (.112, .325)), .018), .012, axe='z').t((0, .0, 0), (.32, 0, 0)).t((0, .035, -1.045)), PLAST, .7); texte(m, (0, .425, -.9235), .178, .055, 4, math.pi, -.32); texte(m, (0, .600, -.892), .19, .095, 0, math.pi, -.32); m.put('solide', sbox(.205, .108, .005, .002).t((0, .600, -.886), (.32, 0, 0)), NOIR, .7)
    # ---- avant
    for s in (-1, 1): F.put('solide', tube([(s * .072, r, .655), (s * .072, .36, .610), (s * .062, .50, .555)], [.024, .021, .018], 10, 3), AL, .35, .8); F.put('solide', cyl(.012, .04, 6, 'x').t((s * .078, r, .655)), CHROME, .25, .95)
    F.put('solide', tube([(0, .50, .555), (0, .93, .40)], .020, 9, 0), NOIR, .5); F.put('peinture', arcq(.262, .135, .655, r, .30, 2.35, 16, .5), P1)
    cap = loft([[( x, y0 + h * math.sin(t), z0 + dz * math.cos(t)) for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)] for x, y0, h, z0, dz in ((-.255, 1.006, .018, .335, .026), (-.17, 1.012, .034, .362, .052), (-.08, 1.015, .052, .385, .080), (0, 1.016, .060, .392, .092), (.08, 1.015, .052, .385, .080), (.17, 1.012, .034, .362, .052), (.255, 1.006, .018, .335, .026))], True, True, 3); F.put('peinture', cap, P1); F.put('lum', elli(.085, .012, .008, 16, 5, .8, .8).t((0, 1.010, .482)), BLANC, .1)
    F.put('solide', elli(.085, .012, .058, 18, 6).t((0, 1.070, .368), (-.35, 0, 0)), NOIR, .3); F.put('lum', elli(.068, .010, .044, 16, 6).t((0, 1.0745, .366), (-.35, 0, 0)), rgb(0x9fd8ff), .9)
    guidon(F, .335, 1.018, .292, .0, (0, 1.000, .37)); return m, F
def tricycle():
    m, F = moto125(tri=True); P1 = (1, 0, 0); z0, z1, W, y0, y1 = -2.20, -.62, .62, .60, .93; TOLE = rgb(0x3a3d3f)
    m.put('solide', boite(2 * W, .02, z1 - z0).t((0, y0, (z0 + z1) / 2)), TOLE, .7, .3)
    for s in (-1, 1):
        m.put('solide', tube([(s * .16, .42, -.20), (s * .22, .50, -.52), (s * .30, .54, -.80), (s * .30, .54, -2.12)], .022, 8, 4), NOIR, .5, .3); m.put('peinture', boite(.022, y1 - y0, z1 - z0).t((s * W, (y0 + y1) / 2, (z0 + z1) / 2)), P1); m.put('peinture', sbox(.05, .035, z1 - z0 + .04, .01).t((s * W, y1, (z0 + z1) / 2)), P1)
        for z in np.linspace(z0 + .10, z1 - .10, 6): m.put('peinture', boite(.026, y1 - y0 - .03, .045).t((s * (W + .018), (y0 + y1) / 2, z)), P1)
        m.put('solide', arcq(.315, .20, -1.45, .265, .15, 2.99, 12, .1).t((s * .55, 0, 0)), NOIR, .6); m.put('lum', sbox(.13, .055, .03, .01).t((s * .50, .535, z0 - .02)), ROUGE, .3); m.put('lum', sbox(.055, .055, .03, .01).t((s * .40, .535, z0 - .02)), AMBRE, .7)
        for zz in (-1.75, -1.15): m.put('solide', tube([(s * .36, .40, zz), (s * .36, .335, -1.45)], .012, 6, 0, plat=2.4), ACIER, .5, .5)
    for z in (z0, z1): m.put('peinture', boite(2 * W, y1 - y0, .022).t((0, (y0 + y1) / 2, z)), P1); m.put('peinture', sbox(2 * W + .04, .035, .05, .01).t((0, y1, z)), P1)
    for z in (-2.05, -1.65, -1.2, -.8): m.put('solide', boite(2 * W - .06, .05, .05).t((0, .565, z)), NOIR, .6)
    m.put('solide', tube([(-.60, y1, z1), (-.60, 1.28, z1), (.60, 1.28, z1), (.60, y1, z1)], .016, 8, 0), NOIR, .5, .3); m.put('solide', cyl(.045, .80, 12, 'x').t((0, .265, -1.45)), ACIER, .5, .5); m.put('solide', elli(.11, .11, .12, 14, 8).t((0, .265, -1.45)), ACIER, .5, .5); m.put('solide', tube([(0, .33, -.24), (0, .27, -1.36)], .018, 7, 0), ACIER, .4, .6)
    texte(m, (0, .80, z0 - .014), .90, .15, 4, math.pi); texte(m, (0, .655, z0 - .014), .24, .11, 0, math.pi); carga(m, z0 + .08, z1 - .06, W - .06, y0 + .02, 11); g = np.random.default_rng(5) # régimes de plantain et ananas sur le dessus
    for i in range(3):
        c = A([-.32 + i * .32, y0 + .36, -1.2 - .25 * i]); m.put('solide', tube([c + A([0, -.02, .22]), c, c + A([0, -.03, -.24])], .016, 6, 3), rgb(0x5b4a26), .9)
        for k in range(26): t = k / 26; a = k * 2.4; d = A([math.cos(a), math.sin(a) * .8, 0]); q = c + A([0, 0, .18 - .38 * t]); m.put('solide', tube([q + d * .02, q + d * .075 + A([0, .02, .015]), q + d * .10 + A([0, .065, .03])], [.013, .018, .006], 5, 2), rgb(0x6f8a2a) if i != 1 else rgb(0xc9a227), .6)
    return m, F
def lod_(P, o, **k): return compile_(P, o, .5, 22, **k)
def f_moto(nom, f, compile_, ecrit_tout):
    gen = {'moto': moto125, 'scooter': scooter, 'tricycle': tricycle}[nom]; m, F = gen(); ra = ((.62, 1, 1), (.16, .1, 1), (.035, 0, 1))
    g = lambda q, *a: roue_moto(*a) if not q else roue_moto_legere(q, *a); av = lambda q: g(q, .235, .100, .165) if nom == 'scooter' else g(q, .300, .078, .232, 'disque'); ar = lambda q: g(q, .235, .110, .165, 'tambour') if nom == 'scooter' else g(q, .300, .088, .232, 'tambour')
    if nom == 'tricycle':
        def ar(q):
            rar = Modele(); w = roue_legere(q, .265, .15, .165, 'acier') if q else roue(.265, .15, .165, 'acier')
            for s in (-1, 1):
                for P, N, c, u in w.g['solide']: o = Piece(P, N); o = (o if s > 0 else o.mir()).t((s * .55, 0, 0)); rar.g.setdefault('solide', []).append((o.P, o.N, c, u))
            return rar
    trois = lambda gen: [compile_(gen(q), (), .10, 18, sol=False, ratios=((1 if q else .8, 1, 1),), roue=True)[0] for q in (0, 1, 2)]
    rv = trois(av); rr = trois(ar); r = .235 if nom == 'scooter' else .30; r2 = {'tricycle': .265}.get(nom, r); zf = .655 if nom == 'scooter' else .66; zr = {'moto': -.60, 'scooter': -.62, 'tricycle': -1.45}[nom]
    mo = compile_(m, [(rr, (0, r2, zr), False)], .5, 22, yref=.42, ratios=ra); fo = compile_(F, [(rv, (0, r, zf), False)], .5, 22, yref=.42, ratios=ra); inf = dict(r=r, r2=r2, zf=zf, zr=zr, pivot=[0, .66, .51], axe=[0, .72, -.285], z0=-1.05, z1=.97, larg=.74, siege=[0, .845, -.20], siege2=[0, .875, -.56], poignees=[.30, 1.047, .30], pieds=[.175, .270, .02])
    if nom == 'scooter': inf.update(z0=-.93, z1=.90, siege=[0, .858, -.18], siege2=[0, .902, -.55], poignees=[.285, 1.02, .305], pieds=[.105, .318, .22], pivot=[0, .70, .485])
    if nom == 'tricycle': inf.update(z0=-2.24, larg=1.30, siege2=[.0, .66, -1.0], trois=1)
    return [sum(len(v[4]) for v in L.values()) for L in mo + fo + rv + rr], ecrit_tout(nom, inf, {'corps': mo, 'fourche': fo, 'roue': rv, 'arriere': rr})
MODELES = {k: dict(fabrique=f_moto) for k in ('moto', 'scooter', 'tricycle')}
