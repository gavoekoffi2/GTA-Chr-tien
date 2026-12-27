# miniature6.py <sortie.jpg> <plan> <image> : miniature YouTube 1280×720 (visage ou véhicule à droite, accroche à gauche)
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
S, P, K = sys.argv[1], sys.argv[2], int(sys.argv[3]); W, H = 1280, 720; R = 2
im = Image.open(f'raw/L_{P}/{K:04d}.jpg').convert('RGB'); w, h = im.size
if P == 'a2': im = im.crop((int(w * .045), int(h * .13), int(w * .665), int(h * .75)))  # le visage plus grand, à droite
im = im.resize((W * R, H * R), Image.LANCZOS)
x = (np.asarray(im).astype(np.float32) / 255) ** 2.2 * (2 ** (.75 if P == 'a2' else .1)); x = np.where(x > .6, .6 + .4 * (1 - np.exp(-(x - .6) / .4)), x) ** (1 / 2.2); s = x * x * (3 - 2 * x); x = x + .35 * (s - x); y = x.mean(-1, keepdims=True); x = y + (x - y) * 1.18
X = np.linspace(0, 1, W * R)[None, :, None]; v = np.clip(1 - X / .56, 0, 1) ** .8 * .72; x = x * (1 - v) + np.array([.012, .016, .035]) * v; im = Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)); f = lambda n: ImageFont.truetype('polices/anton.ttf' if __import__('os').path.exists('polices/anton.ttf') else '../anton.ttf', n * R)
def texte(im, t, xy, n, c, halo):
    a = Image.new('L', im.size, 0); ImageDraw.Draw(a).text((xy[0] * R, xy[1] * R), t, font=f(n), fill=255); o = a.filter(ImageFilter.GaussianBlur(14 * R)).point(lambda q: min(255, int(q * 1.5))); im.paste((0, 0, 0), (0, 0), o.point(lambda q: int(q * .8)))
    if halo: im.paste(halo, (0, 0), a.filter(ImageFilter.GaussianBlur(26 * R)).point(lambda q: int(q * .55)))
    im.paste(c, (0, 0), a)
texte(im, 'ET SI TU JOUAIS', (60, 96), 88, (255, 252, 244), None); texte(im, 'CHEZ TOI ?', (56, 196), 172, (255, 190, 48), (255, 150, 20)); texte(im, 'ZION CITY', (64, 560), 74, (255, 252, 244), None); ImageDraw.Draw(im).rectangle([66 * R, 540 * R, 190 * R, 546 * R], fill=(255, 190, 48))
im.resize((W, H), Image.LANCZOS).save(S, quality=93, subsampling=0); print(S)
