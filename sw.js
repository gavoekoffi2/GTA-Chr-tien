// Zion City gardé sur l'appareil : ce qui a déjà été chargé n'est plus retéléchargé, et le jeu démarre même sans connexion.
// La page publiée porte un numéro de version ; empreintes.json (écrit par tools/site.py) donne l'empreinte de chaque fichier :
// un fichier n'est repris sur le réseau que si son contenu a vraiment changé, et rien n'est gardé sans vérification.
const FICHIERS = 'zion-fichiers', META = 'zion-meta', base = new URL('./', self.location).href, racine = new URL(base).pathname;
let table = null, version = '', pret = null;
const cle = (n, h) => new URL(n + '?e=' + h, base).href;
const empreinte = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', b)).slice(0, 6), o => o.toString(16).padStart(2, '0')).join('');
const copie = (b, r) => new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': b.byteLength } });
const lisVersion = t => (/<meta name="version" content="([0-9a-f]{12})">/.exec(t) || [])[1];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// table de la dernière version jouée sur cet appareil
async function lit() { if (table) return; const r = await (await caches.open(META)).match(base + 'table'); if (r && !table) { const o = await r.json(); table = o.f; version = o.v; } }
async function adopte(v, texte) {
  await lit(); if (v === version) return;
  if (!texte) { texte = await (await fetch(base, { cache: 'no-cache' })).text(); if (lisVersion(texte) !== v) throw new Error('page'); }
  const r = await fetch(`${base}empreintes.json?v=${v}`, { cache: 'no-store' }), o = r.ok ? await r.json() : {}; if (o.v !== v) throw new Error('empreintes');
  table = o.f; version = v; const m = await caches.open(META);
  await m.put(base + 'table', new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } })); await m.put(base + 'page', new Response(texte, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  const c = await caches.open(FICHIERS), bons = new Set(Object.keys(table).map(n => cle(n, table[n]))); for (const q of await c.keys()) if (!bons.has(q.url)) await c.delete(q);
}
const adoption = (v, texte) => (pret = adopte(v, texte).catch(() => { table = {}; version = ''; })); // en cas de doute : tout vient du réseau

// la page : réseau d'abord ; sans réseau (ou trop lent), la dernière version jouée
async function page(e) {
  const m = await caches.open(META), gardee = await m.match(base + 'page');
  const reseau = fetch(e.request).then(async r => { if (gardee && r.status >= 500) throw new Error(r.status); if (r.ok && r.status === 200) { const t = await r.clone().text(), v = lisVersion(t); return { r, t, v }; } return { r }; });
  const lent = gardee ? new Promise(ok => setTimeout(ok, 6000)) : new Promise(() => {});
  let o; try { o = await Promise.race([reseau, lent]); } catch (x) { if (!gardee) throw x; }
  if (!o) { pret = null; table = null; await lit(); reseau.catch(() => {}); return gardee; }
  if (o.v) e.waitUntil(adoption(o.v, o.t)); return o.r;
}
const morceau = (b, type, [, a, z]) => { a = +a; z = z ? Math.min(+z, b.byteLength - 1) : b.byteLength - 1; return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${a}-${z}/${b.byteLength}`, 'Content-Length': z - a + 1, 'Accept-Ranges': 'bytes' } }); };
async function fichier(q, nom) {
  if (pret) await pret; await lit(); const h = table && table[nom], partie = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get('range') || ''); if (!h) return fetch(q);
  const c = await caches.open(FICHIERS), k = cle(nom, h), d = await c.match(k); if (d) return partie ? morceau(await d.arrayBuffer(), d.headers.get('Content-Type'), partie) : d;
  if (q.headers.has('range')) return fetch(q); // musique et voix : lecture directe, gardées plus tard (voir garde)
  let r = await fetch(q); if (r.status !== 200) return r; let b = await r.arrayBuffer(), bon = await empreinte(b) === h;
  if (!bon) { const n = await fetch(new Request(q, { cache: 'reload' })).catch(() => null); if (n && n.status === 200) { r = n; b = await n.arrayBuffer(); bon = await empreinte(b) === h; } }
  if (bon) c.put(k, copie(b, r)).catch(() => {}); return copie(b, r);
}
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(base)) return; const nom = decodeURI(new URL(q.url).pathname.slice(racine.length));
  if (q.mode === 'navigate') { if (nom === '' || nom === 'index.html') e.respondWith(page(e)); return; }
  if (nom && nom !== 'sw.js' && nom !== 'empreintes.json') e.respondWith(fichier(q, nom).catch(() => fetch(q)));
});

// le jeu dit ce qu'il vient de charger : on le garde en le reprenant dans la mémoire du navigateur, sans consommer de données
async function garde(noms) {
  if (pret) await pret; await lit(); if (!table) return; const c = await caches.open(FICHIERS);
  for (const n of noms) { const h = table[n], k = h && cle(n, h); if (!h || await c.match(k)) continue; try { const r = await fetch(base + n, { cache: 'only-if-cached', mode: 'same-origin' }); if (r.status !== 200) continue; const b = await r.arrayBuffer(); if (await empreinte(b) === h) await c.put(k, copie(b, r)); } catch (x) { if (x.name === 'QuotaExceededError') return; } }
}
self.addEventListener('message', e => { const o = e.data || {}; if (/^[0-9a-f]{12}$/.test(o.version || '')) { if (o.version !== version) adoption(o.version); e.waitUntil(garde(Array.isArray(o.garde) ? o.garde : [])); } });
