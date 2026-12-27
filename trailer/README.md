## Version 6 (actuelle) — « Et si, pour une fois, tu jouais chez toi ? »

- `ZionCity_v6_YouTube_16x9.mp4` (1920×1080) et `ZionCity_v6_TikTok_9x16.mp4` (1080×1920), 1 min 20 : chaque plan est filmé et cadré pour son format.
- `…_WhatsApp.mp4` : les mêmes, chacune sous 10 Mo.
- 38 plans filmés image par image dans le vrai jeu, à Lomé et dans les six autres villes. Les grands mots (LOMÉ, CHANTE, PARTAGE, RELÈVE-TOI, ZION CITY…) sont de vraies sculptures posées dans la ville.
- Un jeu de regard : une brebis perdue se cache dans quatre plans ; elle termine sur la moto (Luc 15:4).
- Musique : composition originale (120 à la noire, ré majeur) avec l'orchestre VSCO 2 Community Edition (CC0) et le chœur du jeu sur « Saint, saint, saint » (domaine public). Bruitages : enregistrements CC0 ou du domaine public, et sons synthétisés. Aucune mention obligatoire.
- Aucun lien affiché : il accompagne la publication (`TEXTE_DU_POST.txt`).
- Sources et mode d'emploi : `source-v6/`.

## Version 5 — vidéo de sortie en motion design

- `ZionCity_Sortie_v5_HD.mp4` (1920×1080, 1 min 53) et `ZionCity_Sortie_v5_WhatsApp.mp4` (1280×720, < 10 Mo).
- 28 plans filmés dans le vrai jeu à Lomé, étoiles et logo en 3D, transitions, textes calés mot par mot sur la voix.
- Aucun lien affiché : la voix invite à essayer gratuitement, le lien accompagne la publication.
- Musique : « Kumasi Groove » et « Thaxted », Kevin MacLeod (incompetech.com), licence Creative Commons BY 4.0 (à garder dans la description).
- Sources et mode d'emploi : `source-v5/`.

## Version 4 — les missions

- `ZionCity_BandeAnnonce_v4_HD.mp4` (1920×1080, 2 min 24) et `ZionCity_BandeAnnonce_v4_WhatsApp.mp4` (1280×720, < 10 Mo).
- Nouvelle séquence « Missions, comme dans San Andreas » : ambulancier, contrat zémidjan / taxi avec un patron, comptes du soir, courses de moto, jeux publics et quiz bibliques sur la place de l'Indépendance, boutique (améliorations, investissements, dons), prière du matin, jeûne, culte du soir.
- Fin sans lien affiché : la voix annonce que le jeu est disponible gratuitement, à installer sur téléphone ou ordinateur, ou à jouer sans installation dans le navigateur avec le lien partagé sous la vidéo.
- Sources : `source-v4/`.

# Bande-annonce Zion City

- `ZionCity_BandeAnnonce_HD.mp4` — 16:9, 1920×1080, 82 s (YouTube, Facebook, site)
- `ZionCity_BandeAnnonce_Vertical.mp4` — 9:16, 1080×1920 (TikTok, Reels, Shorts, statut WhatsApp)

Toutes les images viennent du jeu (tournage image par image avec `tools/trailer/`, caméra libre, heure dorée).
Voix off : voix neuronale française « Henri » (repli : le compte ElevenLabs a refusé la génération).
Musique et bruitages : composés pour la bande-annonce (`source/music.py`, `source/sfx_mix.py`) — libres de droits.
Verset affiché : Matthieu 5:14 (Louis Segond 1910).

Refaire : `tools/trailer/film.cjs` (plans de Lomé) et `cities.cjs` (villes) → `source/build.py` → `render.cjs h|v video …` → `sfx_mix.py` → ffmpeg.

## Version 3 (images 100 % du jeu)

- `ZionCity_BandeAnnonce_v3_HD.mp4` — 16:9, 1 min 47
- `ZionCity_BandeAnnonce_v3_WhatsApp.mp4` — 720p, < 10 Mo, pour WhatsApp
- `ZionCity_BandeAnnonce_v3_Vertical.mp4` — 9:16 (TikTok, Reels, statut WhatsApp)

Toutes les séquences sont filmées dans le jeu (`tools/trailer/film3.cjs`) : le joueur roule à moto autour du
Monument de l'Indépendance, devant la cathédrale du Sacré-Cœur et jusqu'à la Colombe de la Paix (monuments
modélisés dans Blender). Accroche : GTA, San Andreas, « CJ » ; message : le jeu qui édifie la foi
(jeunes, enfants, familles). Montage : `source-v3/`.
