# Suivi des joueurs

Un petit service, sans dépendance, qui montre qui joue à Zion City, combien de personnes jouent et si elles sont satisfaites.

- `server.mjs` : reçoit les visites, les parties, les missions et les avis du jeu ; garde tout dans une base SQLite ; sert le tableau de bord.
- `tableau.html` : le tableau de bord privé (mot de passe).
- `docker-compose.yml` : l'installation sur un serveur avec Docker et Traefik.
- `../js/pulse.js` : la partie dans le jeu (accord du joueur, étoiles, petit avis après une mission). Le suivi ne marche que sur le jeu en ligne : en local, rien n'est envoyé.

## Essayer en local

```bash
ADMIN_PASS=un-mot-de-passe-long INSECURE=1 ORIGINS=http://localhost:8000 node suivi/server.mjs
```

Le tableau de bord est alors à `http://localhost:8080`. Pour relier le jeu local, écrire `window.ZION_SUIVI = 'http://localhost:8080'` avant le chargement de `js/main.js`.

## Ce qui est gardé

- Avec l'accord du joueur : prénom choisi dans le jeu, personnage, pays (d'après le fuseau horaire), type d'appareil, temps de jeu, progression, avis.
- Sans accord : la partie est comptée, sans prénom ni identifiant.
- Jamais : adresse IP, position, nom réel.
- Le joueur peut tout effacer dans Téléphone › Options. Un joueur absent depuis deux ans est effacé automatiquement.
- Une sauvegarde par jour est faite dans `data/sauvegardes`, et les sept dernières sont gardées.

## Savoir d'où viennent les joueurs

Ajouter `?s=tiktok`, `?s=whatsapp` ou `?s=facebook` à la fin du lien publié : le tableau de bord compte alors les joueurs venus de chaque endroit.
