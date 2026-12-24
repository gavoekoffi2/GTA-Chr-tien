# Vidéo de sortie v5 (motion design)

Toutes les images viennent du vrai jeu, filmé image par image. Voix, musique et bruitages sont calés mot par mot.

1. `python3 timeline5.py` : repères de la voix → `page/timeline5.json`
2. `node film5.cjs mer monument …` : tourne les plans décrits dans `shots5.cjs` → `raw/` (`course` et `ambu` avant les plans de concert)
3. `python3 prep.py` : range les plans et fabrique les vignettes
4. `node render5.cjs events` puis `node render5.cjs video sortie.mp4 0 113.4`
5. `python3 music5.py`, puis `GN=0.6 python3 sfx_mix5.py` : musique, bruitages, mixage → `aud/mix.wav`

Il faut Node avec Playwright, ffmpeg, Python avec numpy, scipy et Pillow.

Musique : « Kumasi Groove » et « Thaxted », Kevin MacLeod (incompetech.com), licence Creative Commons BY 4.0.
