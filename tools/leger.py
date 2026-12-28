#!/usr/bin/env python3
"""leger.py : écrit assets/leger/, les versions rapides à télécharger (à relancer si un original change).
- chars/*.glz : personnages, formes compactées puis gzip · chars/*.webp : images réduites pour téléphones
- anims.gz : animations codées en différences · landmarks/*.glb : monuments, images recompressées · tex/*.webp : matières réduites (qualité basse)"""
import glob, gzip, io, json, os, struct
import numpy as np
from PIL import Image

A = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets'); D = os.path.join(A, 'leger')
for d in ('chars', 'landmarks', 'tex'): os.makedirs(os.path.join(D, d), exist_ok=True)
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
gz = lambda b: gzip.compress(b, 9, mtime=0)

def ouvre(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def ferme(j, morceaux):
    B = bytearray()
    for v, m in zip(j['bufferViews'], morceaux): B += b'\0' * (-len(B) % 4); v.update(buffer=0, byteOffset=len(B), byteLength=len(m)); B += m
    B += b'\0' * (-len(B) % 4); j['buffers'] = [{'byteLength': len(B)}]; t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    return struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(B)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)
def lis(j, b, i):
    a = j['accessors'][i]; assert 'sparse' not in a; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; pas = v.get('byteStride') or t.itemsize * c; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.stack([np.frombuffer(b, t, c, o + k * pas) for k in range(a['count'])]) if pas != t.itemsize * c else np.frombuffer(b, t, a['count'] * c, o).reshape(-1, c)

def perso(f):
    j, b = ouvre(f); vues, morceaux, acc, vu = [], [], [], {}
    def ajoute(i, x, cible=None, norme=False):
        a = {k: v for k, v in j['accessors'][i].items() if k in ('type', 'count', 'min', 'max')}; a['componentType'] = next(k for k, v in CT.items() if v == x.dtype); a['bufferView'] = len(vues)
        if norme: a['normalized'] = True; a.pop('min', 0); a.pop('max', 0)
        v = {}
        if cible: v['target'] = cible
        if x.shape[1] * x.itemsize % 4 and cible == 34962: x = np.pad(x, ((0, 0), (0, 4 - x.shape[1]))); v['byteStride'] = x.shape[1] * x.itemsize
        vues.append(v); morceaux.append(x.tobytes()); acc.append(a); return len(acc) - 1
    def attribut(k, i):
        x = lis(j, b, i)
        if k in ('NORMAL', 'TANGENT'): return ajoute(i, np.round(np.clip(x, -1, 1) * 127).astype(np.int8), 34962, True)
        if k == 'JOINTS_0' and x.max() < 256: return ajoute(i, x.astype(np.uint8), 34962)
        if k == 'WEIGHTS_0':
            q = np.floor(x / x.sum(1, keepdims=True) * 255).astype(int); q[np.arange(len(q)), x.argmax(1)] += 255 - q.sum(1); return ajoute(i, q.astype(np.uint8), 34962, True)
        if k == 'TEXCOORD_0' and x.min() >= 0 and x.max() <= 1: return ajoute(i, np.round(x * 65535).astype(np.uint16), 34962, True)
        if k == 'POSITION': x = (np.round(x * 16384) / 16384).astype(np.float32); r = ajoute(i, x, 34962); acc[r]['min'] = x.min(0).tolist(); acc[r]['max'] = x.max(0).tolist(); return r
        return ajoute(i, x.copy(), 34962)
    def prends(k, i): return vu.setdefault((k, i), None) if vu.get((k, i)) is not None else vu.__setitem__((k, i), attribut(k, i)) or vu[(k, i)]
    for m in j['meshes']:
        for p in m['primitives']:
            assert not p.get('targets'); p['attributes'] = {k: prends(k, i) for k, i in p['attributes'].items() if k != 'COLOR_0'}
            if 'indices' in p: p['indices'] = ajoute(p['indices'], lis(j, b, p['indices']).copy(), 34963)
    for s in j.get('skins', []): s['inverseBindMatrices'] = ajoute(s['inverseBindMatrices'], lis(j, b, s['inverseBindMatrices']).copy())
    for k in ('images', 'textures', 'samplers', 'animations'): j.pop(k, None)
    j['materials'] = [{'name': m.get('name', '')} for m in j.get('materials', [])] # le jeu fabrique ses propres matières
    j['accessors'], j['bufferViews'] = acc, vues; j['extensionsUsed'] = j['extensionsRequired'] = ['KHR_mesh_quantization']; return gz(ferme(j, morceaux))

def monument(f):
    j, b = ouvre(f); M = [b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
    for i in j.get('images', []):
        if 'bufferView' not in i: continue
        k = i['bufferView']; im = Image.open(io.BytesIO(M[k])); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') and 'A' in im.convert('RGBA').getbands() and im.convert('RGBA').getextrema()[3][0] < 255 else 'RGB')
        if max(im.size) > 1024: im.thumbnail((1024, 1024), Image.LANCZOS)
        o = io.BytesIO(); im.save(o, 'WEBP', quality=80, method=6)
        if o.tell() < len(M[k]): M[k] = o.getvalue(); i['mimeType'] = 'image/webp'
    return ferme(j, M)

def reduit(f, n, q, dest):
    im = Image.open(f); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB') if im.mode != 'L' else im
    if max(im.size) > n: im = im.resize((n, n), Image.LANCZOS)
    im.save(dest, 'WEBP', quality=q, method=6); return os.path.getsize(dest)

total = {}
def note(k, a, b): t = total.setdefault(k, [0, 0]); t[0] += a; t[1] += b
for f in sorted(glob.glob(A + '/chars/*.glb')): r = perso(f); open(f'{D}/chars/{os.path.basename(f)[:-4]}.glz', 'wb').write(r); note('personnages', os.path.getsize(f), len(r))
for f in sorted(glob.glob(A + '/chars/*.webp')):
    n = os.path.basename(f)[:-5]; T, q = (1024, 80) if n.endswith('_body') else (512, 82)
    if n.endswith('_r'): continue
    note('images personnages', os.path.getsize(f), reduit(f, T, q, f'{D}/chars/{n}.webp'))
for f in sorted(glob.glob(A + '/landmarks/*.glb')): r = monument(f); open(f'{D}/landmarks/{os.path.basename(f)}', 'wb').write(r); note('monuments', os.path.getsize(f), len(r))
for n in sorted({os.path.splitext(os.path.basename(f))[0] for f in glob.glob(A + '/tex/*')}):
    f = next(p for p in (f'{A}/tex/{n}.webp', f'{A}/tex/{n}.jpg') if os.path.exists(p)); note('matières', os.path.getsize(f), reduit(f, 512, 80, f'{D}/tex/{n}.webp'))
# animations : chaque composante de chaque os suivie dans le temps, codée en différences, octets bas et hauts séparés
m = json.load(open(A + '/anims.json')); b = open(A + '/anims.bin', 'rb').read(); nj = len(m['joints']); C = {}; L = []; P = []; o = 0
for k, c in m['clips'].items():
    q = np.frombuffer(b, np.int16, c['nf'] * nj * 4, c['q']).reshape(c['nf'], -1).T.astype(np.int32); d = np.diff(q, axis=1, prepend=0).astype(np.int16); C[k] = {'nf': c['nf'], **{x: v for x, v in c.items() if x not in ('nf', 'q', 'p')}}; L.append(d.reshape(-1)); P.append(b[c['p']:c['p'] + c['nf'] * 12])
d = np.concatenate(L).view(np.uint16); H = json.dumps({**m, 'clips': C}, separators=(',', ':')).encode(); H += b' ' * (-len(H) % 4); r = gz(struct.pack('<II', len(H), len(d)) + H + b''.join(P) + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes()); open(D + '/anims.gz', 'wb').write(r); note('animations', len(b), len(r))
for k, (a, z) in total.items(): print(f'{k:20s} {a / 1e6:6.2f} Mo -> {z / 1e6:5.2f} Mo')
