# coup.py sortie.jpg F_plan:n1,n2 ... : petite planche d'images brutes (L = 533x300, P = 169x300)
import sys, os
from PIL import Image
t = []
for a in sys.argv[2:]:
    d, ns = a.split(':'); N = len(os.listdir('raw/' + d)) if os.path.isdir('raw/' + d) else 0
    for n in ns.split(','):
        n = int(n) if n != 'z' else N - 1; f = f'raw/{d}/{n:04d}.jpg'
        if os.path.exists(f): t.append(Image.open(f))
x = y = 0; W = 1600; H = 360; L = []; 
for im in t:
    w = int(im.width * H / im.height)
    if x + w > W + 60: x = 0; y += H + 4
    L.append((im.resize((w, H), Image.LANCZOS), x, y)); x += w + 4
im = Image.new('RGB', (max(i[1] + i[0].width for i in L), y + H))
for i, a, b in L: im.paste(i, (a, b))
im.save(sys.argv[1], quality=88); print(im.size, len(t))
