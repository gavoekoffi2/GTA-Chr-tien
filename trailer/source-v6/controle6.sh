#!/bin/bash
# controle6.sh <video> <préfixe> : format, durée, poids, volume, images noires, et trois planches (une image toutes les 0,75 s)
V=$1; P=$2; mkdir -p planches; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,nb_frames:format=duration,size,bit_rate -of csv "$V"
ffmpeg -hide_banner -nostats -i "$V" -af ebur128=peak=true -vf "blackdetect=d=0.3:pix_th=0.06" -f null - 2>&1 | grep -E "I:|LRA:|Peak:|black_start" | tail -8
../ve/bin/python - "$V" "$P" <<'PY'
import sys, cv2, numpy as np
v = cv2.VideoCapture(sys.argv[1]); fps = v.get(5); W, H = int(v.get(3)), int(v.get(4)); L = W > H; w, h, c, r = (400, 225, 4, 9) if L else (200, 356, 9, 4); T = np.arange(0.35, 80.3, 0.75); im = []
n = 0; prises = {round(t * fps): t for t in T}
while True:
    ok, f = v.read()
    if not ok: break
    if n in prises: f = cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA); cv2.putText(f, f'{prises[n]:.1f}', (6, 20), 0, .55, (0, 0, 0), 3); cv2.putText(f, f'{prises[n]:.1f}', (6, 20), 0, .55, (90, 220, 255), 1); im.append(f)
    n += 1
for k in range(0, len(im), c * r):
    g = np.zeros((r * (h + 3), c * (w + 3), 3), np.uint8)
    for i, f in enumerate(im[k:k + c * r]): y, x = i // c * (h + 3), i % c * (w + 3); g[y:y + h, x:x + w] = f
    cv2.imwrite(f'planches/{sys.argv[2]}_{k // (c * r) + 1}.jpg', g, [1, 90])
print(n, 'images', len(im), 'vignettes')
PY
