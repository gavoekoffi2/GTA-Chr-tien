#!/usr/bin/env python3
"""site.py <dossier> : prépare le site publié — copie les fichiers du jeu, calcule la version et la table d'empreintes lue par sw.js.
La version ne dépend que du contenu : si rien ne change dans le jeu, les joueurs ne retéléchargent rien."""
import hashlib, json, os, shutil, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.abspath(sys.argv[1])
if os.path.exists(D) and os.listdir(D): sys.exit(f'{D} existe déjà et n\'est pas vide')
os.makedirs(D, exist_ok=True)
for n in ('manifest.json', 'sw.js'): shutil.copy2(os.path.join(R, n), D)
for n in ('css', 'js', 'assets', 'vendor'): shutil.copytree(os.path.join(R, n), os.path.join(D, n))
table = {}
for d, _, noms in os.walk(D):
    for n in noms:
        p = os.path.join(d, n); f = os.path.relpath(p, D).replace(os.sep, '/')
        if f != 'sw.js': table[f] = hashlib.sha1(open(p, 'rb').read()).hexdigest()[:12]
page = open(os.path.join(R, 'index.html'), encoding='utf-8').read(); M = '<meta name="version" content="">'
if page.count(M) != 1: sys.exit('index.html : balise de version introuvable')
v = hashlib.sha1((json.dumps(table, sort_keys=True) + page).encode()).hexdigest()[:12]
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(page.replace(M, M.replace('""', f'"{v}"')))
json.dump({'v': v, 'f': dict(sorted(table.items()))}, open(os.path.join(D, 'empreintes.json'), 'w'), separators=(',', ':'))
open(os.path.join(D, '.nojekyll'), 'w').close(); print('version', v, '·', len(table), 'fichiers')
