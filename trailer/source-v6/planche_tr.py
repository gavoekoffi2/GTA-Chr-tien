# planche_tr.py <sortie.jpg> <vidéo> <début dans la bande-annonce> <pas s> [largeur] : planche d'une tranche déjà montée
import sys, subprocess, numpy as np
from PIL import Image, ImageDraw
out, v, t0, pas = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); w = int(sys.argv[5]) if len(sys.argv) > 5 else 200
p = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height:format=duration', '-of', 'csv=p=0', v], capture_output=True, text=True).stdout.split(); W, H = map(int, p[0].split(',')[:2]); D = float(p[1]); h = round(w * H / W / 2) * 2
b = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'fps=1/{pas}:start_time=0:round=down,scale={w}:{h}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout; a = np.frombuffer(b, np.uint8).reshape(-1, h, w, 3); n = len(a); c = max(1, 1800 // (w + 3)); im = Image.new('RGB', (c * (w + 3), -(-n // c) * (h + 3))); d = ImageDraw.Draw(im)
for i in range(n): im.paste(Image.fromarray(a[i]), ((i % c) * (w + 3), i // c * (h + 3))); d.text(((i % c) * (w + 3) + 4, i // c * (h + 3) + 3), f'{t0 + i * pas:.1f}', fill=(255, 200, 60))
im.save(out, quality=90); print(n, im.size)
