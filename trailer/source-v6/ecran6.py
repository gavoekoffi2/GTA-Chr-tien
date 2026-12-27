# ecran6.py <L|P> : images de l'écran de chargement (sans texte) et image de partage, tirées des plans filmés et étalonnés
import sys, os, io, numpy as np, cv2
F = sys.argv[1]; import monte6 as M
from PIL import Image
D = '/home/user/GTA-Chr-tien/assets/ecran'; os.makedirs(D, exist_ok=True)
G = {p[0]: p[3] for p in M.PLANS}
CHOIX = [('e7', .55), ('d4', .85), ('e1', .6), ('d3', .55), ('g1', .45)]
def img(p, u):
    d = f'raw/{F}_{p}'; n = len(os.listdir(d)); x = M.image_plan(p, int(round(u * (n - 1))), G[p])
    if p in M.DEG: x = x * M.DEG[p]
    return Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1])
for i, (p, u) in enumerate(CHOIX):
    if not os.path.isdir(f'raw/{F}_{p}'): print('manque', F, p); continue
    im = img(p, u).resize((1600, 900) if F == 'L' else (900, 1600), Image.LANCZOS); f = f"{D}/{'l' if F == 'L' else 'p'}{i}.webp"
    for q in (80, 74, 68, 62, 56):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6)
        if b.tell() < 170000: break
    open(f, 'wb').write(b.getvalue()); print(os.path.basename(f), p, q, b.tell())
if F == 'L' and os.path.isdir('raw/L_f1'):
    im = img('f1', .62); w, h = im.size; k = int(w * 630 / 1200); y = int((h - k) * .5); im.crop((0, y, w, y + k)).resize((1200, 630), Image.LANCZOS).save(f'{D}/partage.jpg', quality=86, optimize=True, progressive=True); print('partage', os.path.getsize(f'{D}/partage.jpg'))
