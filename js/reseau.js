// Connexion fragile : chaque fichier du jeu est redemandé plusieurs fois avant d'abandonner, et l'attente s'arrête dès que le réseau revient.
import * as THREE from 'three';
const ESSAIS = 5, ici = new URL('./', location.href.split(/[?#]/)[0]).href, demande = window.fetch.bind(window);
const patience = i => new Promise(ok => { const fin = () => { clearTimeout(t); removeEventListener('online', fin); ok(); }, t = setTimeout(fin, Math.min(8000, 700 * 2 ** i)); addEventListener('online', fin); });

// laisse la main au navigateur un instant : dessin, toucher, défilement
export const rythme = { ms: 24 }; // durée d'un morceau de travail : court derrière le menu, plus long derrière l'écran de chargement
export const souffle = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

window.fetch = async (q, o) => {
  if (((o && o.method) || q.method || 'GET') !== 'GET' || !new URL(q.url || q, location.href).href.startsWith(ici)) return demande(q, o);
  for (let i = 0; ; i++) {
    try { const r = await demande(q, o); if (r.status >= 500 && i < ESSAIS) throw new Error(r.status); if (!r.ok) return r; return new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }); } // reçu en entier : une coupure au milieu se rattrape aussi
    catch (e) { if (i >= ESSAIS || e.name === 'AbortError') throw e; await patience(i); }
  }
};

export const image = url => new Promise((ok, ko) => { let i = 0; const va = () => { const im = new Image(); im.onload = () => ok(im); im.onerror = e => (i < ESSAIS ? patience(i++).then(va) : ko(e)); im.src = url; }; va(); });

// images décodées hors du fil principal : leur envoi à la carte graphique ne fige plus l'écran (anciens Safari et Firefox : chargement classique)
const UA = navigator.userAgent, vieux = typeof createImageBitmap === 'undefined' || (/^((?!chrome|android).)*safari/i.test(UA) && +(/Version\/(\d+)/.exec(UA) || [0, 0])[1] < 17) || (/Firefox\/(\d+)/.exec(UA) || [0, 999])[1] < 98;
export function texture(url, flip = true) {
  const t = new THREE.Texture(), classique = () => image(url).then(i => { t.flipY = flip; t.image = i; t.needsUpdate = true; }); if (vieux) { t.flipY = flip; t.pret = classique(); t.pret.catch(e => console.warn(e)); return t; }
  t.flipY = false; t.pret = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => { t.image = b; t.needsUpdate = true; }).catch(classique); t.pret.catch(e => console.warn(e)); return t;
}

const charge = THREE.ImageLoader.prototype.load; // les textures passent par ici
THREE.ImageLoader.prototype.load = function (url, ok, suit, ko) { let i = 0; const va = () => charge.call(this, url, ok, suit, e => { if (i < ESSAIS && !/^(data|blob):/.test(url)) patience(i++).then(va); else if (ko) ko(e); }); return va(); };
