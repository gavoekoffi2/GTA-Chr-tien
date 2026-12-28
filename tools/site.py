#!/usr/bin/env python3
"""site.py <dossier> : prépare le site publié — copie les fichiers du jeu, calcule la version et la table d'empreintes lue par sw.js.
La version ne dépend que du contenu : si rien ne change dans le jeu, les joueurs ne retéléchargent rien."""
import hashlib, json, os, re, shutil, subprocess, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.abspath(sys.argv[1])
if os.path.exists(D) and os.listdir(D): sys.exit(f'{D} existe déjà et n\'est pas vide')
os.makedirs(D, exist_ok=True)
for n in ('manifest.json', 'sw.js'): shutil.copy2(os.path.join(R, n), D)
for n in ('css', 'assets'): shutil.copytree(os.path.join(R, n), os.path.join(D, n))
# originaux remplacés par assets/leger : inutiles en ligne
for d, fin in (('chars', '.glb'), ('landmarks', '.glb')):
    for n in os.listdir(os.path.join(D, 'assets', d)):
        if n.endswith(fin): os.remove(os.path.join(D, 'assets', d, n))
for n in ('anims.bin', 'anims.json'): os.remove(os.path.join(D, 'assets', n))
# tout le code en un seul petit fichier (au lieu de 80 demandes l'une après l'autre) ; sans esbuild, le code est publié tel quel
page = open(os.path.join(R, 'index.html'), encoding='utf-8').read(); E = os.environ.get('ESBUILD', 'npx --yes esbuild@0.28.2').split()
r = subprocess.run([*E, os.path.join(R, 'js/main.js'), '--bundle', '--splitting', '--format=esm', '--minify', '--target=es2020', '--charset=utf8', '--legal-comments=none', '--chunk-names=[name]-[hash]',
    f'--alias:three={R}/vendor/three/three.module.js', f'--alias:three/addons={R}/vendor/three/addons', f'--outdir={D}/js'], capture_output=True, text=True)
if r.returncode:
    print('esbuild indisponible, code non regroupé :', r.stderr[-600:]); shutil.rmtree(os.path.join(D, 'js'), ignore_errors=True)
    for n in ('js', 'vendor'): shutil.copytree(os.path.join(R, n), os.path.join(D, n))
else:
    a = page.index('<script type="importmap">'); c = sorted(set(re.findall(r'from"\./([^"]+\.js)"', open(D + '/js/main.js', encoding='utf-8').read()))); page = page[:a] + ''.join(f'<link rel="modulepreload" href="js/{n}">' for n in ['main.js', *c]) + page[page.index('</script>', a) + 9:]
    os.makedirs(D + '/vendor'); [shutil.copy2(os.path.join(d, n), os.path.join(D, 'vendor', os.path.basename(d) + '-' + n)) for d, _, l in os.walk(os.path.join(R, 'vendor')) for n in l if 'LICENSE' in n.upper()]
table = {}
for d, _, noms in os.walk(D):
    for n in noms:
        p = os.path.join(d, n); f = os.path.relpath(p, D).replace(os.sep, '/')
        if f != 'sw.js': table[f] = hashlib.sha1(open(p, 'rb').read()).hexdigest()[:12]
M = '<meta name="version" content="">'
if page.count(M) != 1: sys.exit('index.html : balise de version introuvable')
v = hashlib.sha1((json.dumps(table, sort_keys=True) + page).encode()).hexdigest()[:12]
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(page.replace(M, M.replace('""', f'"{v}"')))
json.dump({'v': v, 'f': dict(sorted(table.items()))}, open(os.path.join(D, 'empreintes.json'), 'w'), separators=(',', ':'))
open(os.path.join(D, '_headers'), 'w').write('/assets/*\n  Cache-Control: public, max-age=3600\n/js/*\n  Cache-Control: public, max-age=0, must-revalidate\n') # Netlify ; sw.js garde ensuite les fichiers sur l'appareil
open(os.path.join(D, '.nojekyll'), 'w').close(); print('version', v, '·', len(table), 'fichiers')
