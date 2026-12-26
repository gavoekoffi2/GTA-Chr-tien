"""Matières photo-scannées du mobilier de rue (Poly Haven, CC0) : bois usé, toile de jute, tôle ondulée, paille.
Chaque carré est ramené à une moyenne claire et presque neutre : c'est la couleur du modèle qui le teinte.
    python matieres.py <dossier des images d'origine> <sortie .webp>
"""
import sys
import numpy as np
from PIL import Image
S = 256
def carre(f, box, sat, moy, gam=1.):
    im = Image.open(f).convert('RGB'); w, h = im.size; a = np.asarray(im.crop([int(b * w) for b in box]).resize((S, S), Image.LANCZOS)).astype(float) / 255
    l = a.mean(2, keepdims=True); a = l + (a - l) * sat; a = np.clip(a / a.mean(), 0, 4) ** gam; a = a / a.mean() * moy; return Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8'))
d, s = sys.argv[1:3]; W = Image.new('RGB', (S * 4, S))
for i, (n, b, sat, m, g) in enumerate((('brown_planks_09', (0, 0, 1, 1), .35, .8, 1.15), ('hessian_230', (0, 0, .5, .5), .3, .78, 1.1), ('corrugated_iron_03', (0, 0, .5, .5), .12, .82, 1.5), ('thatch_roof_angled', (0, 0, .8, .8), .3, .72, .9))):
    W.paste(carre(f'{d}/{n}.jpg', b, sat, m, g), (i * S, 0))
W.save(s, quality=86, method=6)
