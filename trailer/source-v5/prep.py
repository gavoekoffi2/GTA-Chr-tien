# Prépare le dossier d'images que lit la page : plans tournés (complets) ou aperçus en attendant, + vignettes 480x270
import os, json, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); LEN = dict(mer=3.4, monument=4.2, rue=2.6, marche=3, heros=4, moto=2.8, motolat=2, client=2.6, elie=4.4, parle=2.8, prie=5, pluie=3, eau=3.2, kokou=5.8, forage=2.8, brebis=2.6, cuisine=2.8, nuitville=5, nuitnoir=5, concert1=3.2, concert2=3.4, concert3=5, enfants=5.4, arc=3.6, course=1.6, ambu=1.6, taxi=1.6, horizon=4)
def sm(a):
    s, d = a
    if not os.path.exists(d): Image.open(s).convert('RGB').resize((480, 270), Image.LANCZOS).save(d, quality=88)
if __name__ == '__main__':
    os.makedirs(D + '/view', exist_ok=True); FR = {}; J = []; att = []
    for c, L in LEN.items():
        n = round(L * 30); r = f'{D}/raw/{c}'; ok = os.path.isdir(r) and len(os.listdir(r)) >= n; pv = f'{D}/raw/pv_{c}'
        v = f'{D}/view/{c}'; os.path.islink(v) and os.unlink(v)
        if ok: src = r
        else:
            att.append(c); src = pv if os.path.isdir(pv) else f'{D}/raw/mer'
        os.symlink(src, v); fs = sorted(os.listdir(src)); FR[c] = len(fs); s = f'{D}/small/{c}'
        if os.path.exists(s + '/.pv') and ok: [os.unlink(f'{s}/{f}') for f in os.listdir(s)]
        os.makedirs(s, exist_ok=True)
        if not ok: open(s + '/.pv', 'w').close()
        J += [(f'{src}/{f}', f'{s}/{f}') for f in fs]
    with ProcessPoolExecutor(2) as ex: list(ex.map(sm, J, chunksize=20))
    json.dump(FR, open(D + '/page/frames5.json', 'w')); print('en attente :', att)
