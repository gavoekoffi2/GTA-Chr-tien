// Bulles de parole au-dessus des personnages + petits textes flottants (sans arrêter le jeu).
import * as THREE from 'three';
import { typo } from './ui.js';
import { VOIX } from './visage.js';
const box = document.createElement('div'); box.id = 'bubbles'; document.body.appendChild(box);
const list = [], v = new THREE.Vector3();
export function bubble(target, text, secs = 3.2, cls = '') { // target : objet avec x,z (ou Vector3) ; hauteur h
  const vis = VOIX.get(target) || (target.ch && target.ch.vis); if (vis) vis.dit(text);
  const old = list.find(b => b.target === target); if (old) kill(old); while (list.length > 5) kill(list[0]);
  const el = document.createElement('div'); el.className = 'bubble ' + cls; el.textContent = typo(text); box.appendChild(el); const b = { target, el, left: secs }; list.push(b); return b;
}
function kill(b) { b.el.remove(); const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); }
export function updateBubbles(dt, cam, hide) {
  for (const b of [...list]) {
    b.left -= dt; if (b.left <= 0 || b.target.gone) { kill(b); continue; }
    v.set(b.target.x, (b.target.y || 0) + (b.target.h || 1.98), b.target.z); const d = v.distanceTo(cam.position); v.project(cam);
    const ok = !hide && v.z < 1 && d < 26 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1; b.el.style.display = ok ? '' : 'none';
    if (ok) { const s = Math.max(0.62, Math.min(1.05, 6.5 / d)); b.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) scale(${s.toFixed(3)})`; b.el.style.opacity = Math.min(1, b.left * 3); }
  }
}
export function clearBubbles() { for (const b of [...list]) kill(b); }
