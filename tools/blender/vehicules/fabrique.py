"""Fabrique les véhicules et les écrit dans assets/vehicles (format compact lu par js/cars.js).
Usage : python fabrique.py [modèle...]   nom.zv = versions légères + cotes, nom_hd.zv = version détaillée."""
import sys, os, time, json, struct, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from noyau import *
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../assets/vehicles')
CODES = {0.: 2, .1: 3, .3: 4, .4: 5, .5: 6, .7: 7, .9: 9}

def poussiere(P, N, yref): # latérite : bas de caisse, plats
    y = P[:, 1]; b = 1 - sstep(.10, yref, y + .05 * np.sin(P[:, 2] * 7.3 + P[:, 0] * 5) + .03 * np.sin(P[:, 2] * 23)); return np.clip(b * .9 + .10 * np.clip(N[:, 1], 0, 1), 0, 1)
def lot(k, v, o, yref, roue=False): # un groupe -> position, normale, couleur+ombre, matière (rugosité, métal, rôle, poussière), triangles
    P, N, C, U, T = v; n = len(P); K = np.zeros(n); R = U[:, 0].copy(); M = U[:, 1].copy(); D = poussiere(P, N, yref); AO = o
    if k == 'peinture': D = np.clip(D + C[:, 1], 0, 1); C = np.ones((n, 3)); K[:] = 1; R[:] = .42; M[:] = 0
    elif k == 'lum': K = A([CODES[min(CODES, key=lambda c: abs(c - q))] for q in np.round(U[:, 0], 2)], float); K = np.where((K == 7) & (P[:, 0] < 0), 8, K); R[:] = .16; M[:] = 0; D = D * .4
    elif k == 'interieur': D = D * 0
    if roue: D = np.full(n, .13) + .42 * np.clip(np.hypot(P[:, 1], P[:, 2]) / np.hypot(P[:, 1], P[:, 2]).max() - .55, 0, 1)
    return P, N, np.concatenate([np.clip(C, 0, 1), AO[:, None]], 1), np.stack([R, M, K, D], 1), T
def reunit(L):
    k = 0; o = [[], [], [], [], []]
    for P, N, C, M, T in L: [q.append(x) for q, x in zip(o, (P, N, C, M, T + k))]; k += len(P)
    return [np.concatenate(q) for q in o] if o[0] else None
def compile_(m, roues=(), dist=.9, n=26, yref=.62, sol=True, ratios=((1, .6, 1), (.17, .14, .5), (.05, 0, .2)), roue=False):
    """roues : [(modèle, (x, y, z), miroir)] réunies au corps dans la version lointaine. -> [LOD0, LOD1, LOD2] ; LOD = groupe -> tableaux"""
    F = m.fuse(); G = {k: soude(*F[k]) for k in F}; cib = [k for k in G if k in ('peinture', 'solide', 'deco', 'interieur', 'lum', 'taxi')]; O = dict(zip(cib, occlusion([(G[k][0], G[k][1]) for k in cib], [(v[0], v[4]) for k, v in G.items() if k not in ('verre', 'taxi', 'taxitxt')], dist, n, sol))); out = []
    for lo, (rc, ri, rv) in enumerate(ratios):
        corps, L = [], {}
        for k, (P, N, C, U, T) in G.items():
            ra = {'interieur': ri, 'verre': rv}.get(k, rc); ra = .62 if k == 'solide' and lo == 0 and not roue else (1, .5, .25)[lo] if k == 'deco' else ra
            if ra == 0 or (lo == 2 and k in ('plaque', 'taxitxt')): continue
            v = (P, N, C, U, T); o = O.get(k, np.ones(len(P)))
            if ra < 1 and k not in ('plaque', 'taxitxt'):
                Uo = np.concatenate([U, o[:, None]], 1); v = allege(P, N, C, U, T, max(ra, min(1, 60 / max(1, len(T)))), o); v, o = v[:5], v[5]
            if k in ('verre',):
                if lo == 2: P, N, C, U, T = v; corps.append((P, N, np.concatenate([np.tile([.012, .016, .017], (len(P), 1)), np.ones((len(P), 1))], 1), np.tile([.06, 0, 0, 0], (len(P), 1)), T))
                else: P, N, C, U, T = v; L['v'] = [P, N, np.concatenate([C, U[:, :1]], 1), np.zeros((len(P), 4)), T] # opacité dans u
            elif k in ('plaque', 'taxitxt'): P, N, C, U, T = v; L['p' if k == 'plaque' else 'tp'] = [P, N, np.ones((len(P), 4)), np.stack([U[:, 0], (U[:, 1] % 1) / .995, np.floor(U[:, 1]), 0 * U[:, 0]], 1), T]
            elif k == 'taxi': L['t'] = list(lot(k, v, o, yref))
            else: corps.append(lot(k, v, o, yref, roue))
        if lo == 2:
            for rl, pos, mi in roues:
                P, N, C, M, T = rl[2]['c']; corps.append((P * ([-1, 1, 1] if mi else [1, 1, 1]) + A(pos), N * ([-1, 1, 1] if mi else [1, 1, 1]), C, M, T[:, ::-1] if mi else T))
        L['c'] = reunit(corps); out.append(L)
    return out
def octa(N): n = N / (np.abs(N).sum(1, keepdims=True) + 1e-12); s = np.where(n[:, :2] >= 0, 1, -1); return np.where(n[:, 2:3] < 0, (1 - np.abs(n[:, 1::-1])) * s, n[:, :2])
def ecrit(nom, H, parts): # parts : {nom de pièce: LOD}
    buf = bytearray(); H = dict(H); H['parts'] = {}
    def pose(a):
        while len(buf) % 4: buf.append(0)
        q = len(buf); buf.extend(a.tobytes()); return q
    for pn, L in parts.items():
        J = {}
        for k, g in L.items():
            if g is None or not len(g[4]): continue
            P, N, C, M, T = g; lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; e = float(max((hi - lo).max() / 2, 1e-3)); n = len(P); d = dict(n=n, t=len(T) * 3, c=[round(float(x), 5) for x in c], e=round(e, 5)); pp = np.zeros((n, 4), '<i2'); pp[:, :3] = np.clip(np.round((P - c) / e * 32767), -32767, 32767); pp[:, 3] = np.round(octa(N) * 127).astype('i1').view('<i2')[:, 0]; d['p'] = pose(pp)
            g4 = np.zeros((n, 4), 'u1'); g4[:, :3] = np.round(np.sqrt(np.clip(C[:, :3], 0, 1)) * 255); g4[:, 3] = np.round(np.clip(C[:, 3], 0, 1) * 255); d['g'] = pose(g4); m4 = np.zeros((n, 4), 'u1'); m4[:, 0] = np.round(np.clip(M[:, 0], 0, 1) * 255); m4[:, 1] = np.round(np.clip(M[:, 1], 0, 1) * 255); m4[:, 2] = np.round(M[:, 2]); m4[:, 3] = np.round(np.clip(M[:, 3], 0, 1) * 255); d['m'] = pose(m4); big = n > 65535; d['i'] = pose(T.reshape(-1).astype('<u4' if big else '<u2')); d['b'] = int(big); J[k] = d
        H['parts'][pn] = J
    j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 8) % 4); os.makedirs(SORTIE, exist_ok=True); raw = b'ZVH2' + struct.pack('<I', len(j)) + j + bytes(buf); z = gzip.compress(raw, 9, mtime=0); open(f'{SORTIE}/{nom}.zv', 'wb').write(z); return len(z) / 1024
def tris(L): return sum(len(v[4]) for v in L.values() if v is not None)
def ecrit_tout(nom, inf, pieces): # pieces : {nom: [LOD0, LOD1, LOD2]}
    a = ecrit(nom, inf, {f'{k}{i}': L[i] for k, L in pieces.items() for i in (1, 2) if i < len(L)}); b = ecrit(nom + '_hd', {}, {f'{k}0': L[0] for k, L in pieces.items()}); return a, b
if __name__ == '__main__':
    from voitures import voiture, roue, roue_legere
    from modeles import MODELES
    import motos
    MODELES.update(motos.MODELES)
    for nom in (sys.argv[1:] or list(MODELES)):
        t = time.time(); f = MODELES[nom]
        if 'fabrique' in f: r = f['fabrique'](nom, f, compile_, ecrit_tout); print(nom, r, f'{time.time() - t:.1f}s', flush=True); continue
        m = voiture(f); rl = [compile_((roue_legere if q else (lambda _, *a, **k: roue(*a, **k)))(q, f['r'], f['pneu'], style=f['jante'], tout_terrain=f.get('tt', False)), (), .12, 20, sol=False, ratios=((1 if q else .62, 1, 1),), roue=True)[0] for q in (0, 1, 2)]
        lods = compile_(m, [(rl, (s * f['voie'], f['r'], z), s < 0) for s, z, _ in f.get('roues', [(s, z, 0) for s in (1, -1) for z in (f['zf'], f['zr'])])], yref=f.get('yref', .62)); P = lods[0]['c'][0]; inf = {k: f[k] for k in ('zf', 'zr', 'r', 'voie') if k in f}; inf.update(z0=round(float(P[:, 2].min()), 3), z1=round(float(P[:, 2].max()), 3), haut=round(float(P[:, 1].max()), 3), larg=round(float(f['wm'] * 2), 3)); inf.update(f.get('infos', {})); ko = ecrit_tout(nom, inf, {'corps': lods, 'roue': rl}); print(nom, 'tris', [tris(L) for L in lods], 'roue', [tris(L) for L in rl], '%.0f + %.0f Ko' % ko, f'{time.time() - t:.1f}s', flush=True)
