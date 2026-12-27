// Le jeu sur l'écran d'accueil, et les fichiers déjà chargés gardés sur l'appareil (voir sw.js).
import { L } from './state.js';
import { ui } from './ui.js';
const $ = id => document.getElementById(id), UA = navigator.userAgent, ANDROID = /Android/.test(UA), IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
// le lien a été ouvert dans le petit navigateur d'une application (réseaux sociaux) : la partie n'y est pas gardée longtemps
const DANS_APPLI = /FBAN|FBAV|FB_IAB|Instagram|musical_ly|BytedanceWebview|TikTok|Snapchat|; wv\)/.test(UA);
const DEJA = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const V = (document.querySelector('meta[name=version]') || {}).content || '', base = new URL('./', location.href.split(/[?#]/)[0]).href;
export const installe = {
  vus: new Set(), ev: null,
  init() {
    const b = this.b = document.createElement('button'); b.id = 'btn-app'; b.className = 'big ghost'; b.onclick = () => this.demande(); $('btn-lang').before(b);
    this.texts();
    if (V.length !== 12 || !navigator.serviceWorker) return; // seulement sur la version publiée
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => { const f = () => this.garde(r.active); setTimeout(f, 8000); setInterval(f, 60000); }).catch(() => { /* navigation privée : le jeu marche sans */ });
  },
  mode() { if (DEJA || this.fait) return null; if (DANS_APPLI) return ANDROID ? 'chrome' : IOS ? 'safari' : null; if (this.ev) return 'installe'; return IOS ? 'accueil' : null; },
  texts() { const b = this.b, m = this.mode(); if (!b) return; b.classList.toggle('hidden', !m); if (m) b.textContent = { chrome: L(['🌐 Ouvrir dans Chrome', '🌐 Open in Chrome']), safari: L(['🌐 Ouvrir dans Safari', '🌐 Open in Safari']), installe: L(['📲 Installer le jeu', '📲 Install the game']), accueil: L(['📲 Mettre sur l’écran d’accueil', '📲 Add to Home Screen']) }[m]; },
  async demande() {
    const m = this.mode(), dis = (t, p) => ui.modal(`<h2>${t}</h2><p>${p}</p>`, ['OK']);
    if (m === 'installe') { const e = this.ev; this.ev = null; e.prompt(); await e.userChoice.catch(() => {}); this.texts(); }
    else if (m === 'chrome') location.href = `intent://${location.href.replace(/^https?:\/\//, '').replace(/#.*/, '')}#Intent;scheme=https;package=com.android.chrome;end`;
    else if (m === 'safari') dis(L(['Garde ta partie', 'Keep your game']), L(['Touche les trois points en haut de l’écran, puis « Ouvrir dans le navigateur » : ta partie y sera gardée.', 'Tap the three dots at the top of the screen, then “Open in browser”: your game will be saved there.']));
    else if (m === 'accueil') dis(L(['Zion City sur ton écran d’accueil', 'Zion City on your Home Screen']), L(['Dans Safari, touche le bouton Partager (le carré avec une flèche), puis « Sur l’écran d’accueil ». Le jeu s’ouvrira en plein écran, comme une application.', 'In Safari, tap the Share button (the square with an arrow), then “Add to Home Screen”. The game will open full screen, like an app.']));
  },
  // dit au gardien ce qui a été chargé depuis la dernière fois
  garde(sw) { const n = []; for (const e of performance.getEntriesByType('resource')) if (e.name.startsWith(base)) { const f = decodeURI(e.name.slice(base.length).split('?')[0]); if (!this.vus.has(f)) { this.vus.add(f); n.push(f); } } if (sw && (n.length || !this.dit)) { this.dit = true; sw.postMessage({ version: V, garde: n }); } },
};
// la proposition du navigateur arrive très tôt, pendant le chargement : on la garde pour le menu
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installe.ev = e; installe.texts(); }); addEventListener('appinstalled', () => { installe.ev = null; installe.fait = true; installe.texts(); });
try { performance.setResourceTimingBufferSize(3000); } catch (e) { /* ancien navigateur */ }
