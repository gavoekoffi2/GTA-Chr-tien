# Refaire la bande-annonce v6

Toutes les images sortent du vrai jeu, filmées image par image (30 images/s, temps virtuel). Rien n'est généré.

1. **Le studio** : `node film6.cjs <port>` ouvre le jeu en qualité haute (utilise le serveur et l'horloge virtuelle du robot de test). Trois studios au plus sur 16 Go de mémoire, deux dès qu'un montage tourne en même temps.
2. **Les plans** : `plans6.cjs` (heure, météo, mise en scène, caméra 16:9 `P=false` et caméra 9:16 `P=true`) avec les outils de `kit6.js` (lettres géantes, foule, brebis, pirogue, chorale, villes).
   - essai de trois images : `bash f.sh <port> '{"pv":["a1"],"f":"LP"}'` → `pv/`
   - tournage : `bash f.sh <port> '{"film":["a1"],"f":"L"}'` → `raw/L_a1/`
   - `ouvrier.sh <port> -` enchaîne les demandes de `attente.txt`, partagée entre les studios.
3. **Le son** : `son/lignes.py` (les 22 phrases et leurs instants), `mus/mus6.py` (musique composée), `son/bruits6.py` (bruitages), `son/mix6.py` (mélange, −14 LUFS).
4. **Le montage** : `bash final6.sh L` (YouTube) et `bash final6.sh P` (TikTok) : étalonnage, textes, impacts, version HD et version WhatsApp (< 10 Mo).
   - un seul passage à refaire : `bash retouche6.sh L 55 58` (de la 55ᵉ à la 58ᵉ seconde), puis les versions finales sont reconstruites ;
   - `bash final6.sh P fin liste` réassemble à partir des tranches déjà calculées (`out/P.txt`).
5. **Le contrôle** : `bash controle6.sh <vidéo> <préfixe>` (durée, volume, images noires, planches à regarder) ; `planche_tr.py <image> <vidéo> <début> <pas>` pour un seul passage.
6. **Les images dérivées** : `ecran6.py L|P` (écran de chargement du jeu, image de partage) et `miniature6.py` (miniature YouTube).
