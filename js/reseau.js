// Connexion fragile : chaque fichier du jeu est redemandé plusieurs fois avant d'abandonner, et l'attente s'arrête dès que le réseau revient.
import * as THREE from 'three';
const ESSAIS = 5, ici = new URL('./', location.href.split(/[?#]/)[0]).href, demande = window.fetch.bind(window);
const patience = i => new Promise(ok => { const fin = () => { clearTimeout(t); removeEventListener('online', fin); ok(); }, t = setTimeout(fin, Math.min(8000, 700 * 2 ** i)); addEventListener('online', fin); });

// laisse la main au navigateur un instant : dessin, toucher, défilement
export const souffle = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

window.fetch = async (q, o) => {
  if (((o && o.method) || q.method || 'GET') !== 'GET' || !new URL(q.url || q, location.href).href.startsWith(ici)) return demande(q, o);
  for (let i = 0; ; i++) {
    try { const r = await demande(q, o); if (r.status >= 500 && i < ESSAIS) throw new Error(r.status); if (!r.ok) return r; return new Response(await r.arrayBuffer(), { status: r.status, headers: r.headers }); } // reçu en entier : une coupure au milieu se rattrape aussi
    catch (e) { if (i >= ESSAIS || e.name === 'AbortError') throw e; await patience(i); }
  }
};

export const image = url => new Promise((ok, ko) => { let i = 0; const va = () => { const im = new Image(); im.onload = () => ok(im); im.onerror = e => (i < ESSAIS ? patience(i++).then(va) : ko(e)); im.src = url; }; va(); });

const charge = THREE.ImageLoader.prototype.load; // les textures passent par ici
THREE.ImageLoader.prototype.load = function (url, ok, suit, ko) { let i = 0; const va = () => charge.call(this, url, ok, suit, e => { if (i < ESSAIS && !/^(data|blob):/.test(url)) patience(i++).then(va); else if (ko) ko(e); }); return va(); };
