// Mobilier de rue et marché modélisés dans Blender (tools/blender/rue) : étals garnis, kiosques, parasols, cafétéria, charrettes, pirogues…
// Toute la ville tient dans un seul lot (BatchedMesh) : un appel de dessin, un modèle fin de près et un modèle léger de loin.
import * as THREE from 'three';
import { lire } from './plantes.js';
import { bind } from './shading.js';
import { U } from './surface.js';
import { waxCanvas } from './characters.js';

let K = null, attente = null, MAT = null;
export const objet = k => K && K[k];
export const loadRue = () => attente || (attente = Promise.all([lire('assets/rue/objets.zv', true).then(k => (K = k)), new Promise(ok => { const i = new Image(); i.onload = () => { MAT = i; ok(); }; i.onerror = ok; i.src = 'assets/rue/matieres.webp'; }), document.fonts ? document.fonts.load('40px ZionTitle').catch(() => 0) : 0]));

// ---------- enseignes peintes à la main ----------
const FR = [['CRÉDIT', 'TRANSFERT · CARTES'], ['CAFÉTÉRIA', 'THÉ · CAFÉ · PAIN-OMELETTE'], ['COIFFURE', 'LA GRÂCE DE DIEU'], ['COUTURE', 'DAMES ET HOMMES'], ['ALIMENTATION', '« DIEU MERCI »'], ['PHOTOCOPIE', 'SAISIE · EL-SHADDAÏ'], ['VULCANISATEUR', 'COLLAGE · PRESSION'], ['LIBRAIRIE BIBLIQUE', 'LA LUMIÈRE — PSAUME 119:105']];
const EN = [['AIRTIME', 'TRANSFER · CARDS'], ['TEA & COFFEE', 'BREAD · OMELETTE'], ['BARBER', 'GRACE OF GOD'], ['SEWING', 'LADIES AND GENTS'], ['PROVISIONS', '« THANK GOD »'], ['PHOTOCOPY', 'PRINTING · EL-SHADDAI'], ['VULCANIZER', 'TYRES · PRESSURE'], ['BIBLE BOOKSHOP', 'THE LIGHT — PSALM 119:105']];
const EU = { fr: { 0: ['FLEURS', 'BOUQUETS DU JOUR'], 1: ['CAFÉ', 'THÉ · CROISSANTS'], 4: ['PRIMEURS', 'FRUITS ET LÉGUMES'], 5: ['PRESSE', 'JOURNAUX · CARTES'] }, en: { 0: ['FLOWERS', 'FRESH TODAY'], 1: ['COFFEE', 'TEA · PASTRIES'], 4: ['GREENGROCER', 'FRUIT AND VEG'], 5: ['NEWS', 'PAPERS · CARDS'] } };
const ST = [['#f2c230', '#1a1a1a', '#b3261e'], ['#7d1d14', '#fff3d6', '#f2b632'], ['#f4efe2', '#16508f', '#c22a1e'], ['#14604a', '#fff4d8', '#f0b429'], ['#c9361f', '#ffffff', '#ffd23c'], ['#17539a', '#ffffff', '#ffd23c'], ['#ece6d6', '#17181a', '#b3261e'], ['#10305c', '#f7d469', '#ffffff']];
function dessin(g, k, x, y, h, c) { // petit dessin du métier
  g.save(); g.translate(x, y); g.scale(h / 100, h / 100); g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.fillStyle = c; const p = (...a) => { g.beginPath(); a.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.stroke(); }, rond = (a, b, r, f) => { g.beginPath(); g.arc(a, b, r, 0, 7); f ? g.fill() : g.stroke(); };
  if (k === 0) { g.strokeRect(-20, -42, 40, 84); g.fillRect(-12, -30, 24, 44); rond(0, 28, 4, 1); } else if (k === 1) { g.beginPath(); g.moveTo(-30, -10); g.lineTo(-22, 34); g.lineTo(18, 34); g.lineTo(26, -10); g.closePath(); g.fill(); rond(34, 8, 14); p([-14, -22], [-8, -34], [-14, -46]); p([8, -22], [14, -34], [8, -46]); }
  else if (k === 2) { p([-26, -40], [16, 26]); p([26, -40], [-16, 26]); rond(-22, 34, 12); rond(22, 34, 12); } else if (k === 3) { g.fillRect(-20, -34, 40, 10); g.fillRect(-20, 26, 40, 10); g.fillRect(-13, -24, 26, 50); p([14, -10], [44, 20], [30, 44]); }
  else if (k === 4) { g.beginPath(); g.moveTo(-34, -6); g.lineTo(34, -6); g.lineTo(24, 38); g.lineTo(-24, 38); g.closePath(); g.fill(); g.beginPath(); g.arc(0, -6, 26, Math.PI, 0); g.stroke(); } else if (k === 5) { g.strokeRect(-26, -40, 52, 78); for (let i = 0; i < 4; i++) p([-14, -22 + i * 16], [14, -22 + i * 16]); }
  else if (k === 6) { g.lineWidth = 17; rond(0, 0, 32); g.lineWidth = 5; rond(0, 0, 13); } else { g.beginPath(); g.moveTo(0, 32); g.quadraticCurveTo(-22, 14, -44, 24); g.lineTo(-44, -30); g.quadraticCurveTo(-22, -40, 0, -22); g.quadraticCurveTo(22, -40, 44, -30); g.lineTo(44, 24); g.quadraticCurveTo(22, 14, 0, 32); g.stroke(); p([0, -22], [0, 32]); p([22, -22], [22, 6]); p([13, -13], [31, -13]); }
  g.restore();
}
const LARGE = { 1: 1, 4: 1, 5: 1, 7: 1 }; // enseignes de kiosque : plus de quatre fois plus larges que hautes
function enseigne(g, k, x0, y0, W, H, T, r) {
  const [bg, fg, o] = ST[k], [a, b] = T[k]; g.save(); g.translate(x0, y0); if (LARGE[k]) { g.scale(0.45, 1); W /= 0.45; } g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.globalAlpha = 0.05; g.fillStyle = r() < 0.5 ? '#fff' : '#000'; const y = r() * H; g.fillRect(r() * W, y, 20 + r() * 90, 1 + r() * 2); } g.globalAlpha = 1; g.strokeStyle = o; g.lineWidth = 5; g.strokeRect(5, 5, W - 10, H - 10); g.lineWidth = 1.5; g.strokeRect(10.5, 10.5, W - 21, H - 21);
  const d = H * (LARGE[k] ? 0.66 : 0.5), L = 20 + d * 0.85, M = W - 18 - L, cx = L + 6 + M / 2; dessin(g, k, 14 + d * 0.45, H * 0.5, d, o === '#ffffff' || o === '#ffd23c' ? o : k === 1 ? o : fg);
  const texte = (t, y, h, f, c, om) => { g.font = f; let s = h; g.font = `${f.replace('$', s)}`; while (g.measureText(t).width > M && s > 9) { s -= 1; g.font = f.replace('$', s); } g.textAlign = 'center'; g.textBaseline = 'middle'; if (om) { g.fillStyle = om; g.fillText(t, cx + Math.max(1.6, s * 0.06), y + Math.max(1.6, s * 0.06)); } g.fillStyle = c; g.fillText(t, cx, y); };
  texte(a, H * 0.4, H * 0.42, '$px ZionTitle, Impact, sans-serif', fg, fg === '#ffffff' || fg === '#fff3d6' || fg === '#fff4d8' || fg === '#f7d469' ? '#00000066' : o); texte(b, H * 0.74, H * 0.2, 'bold $px "Barlow Condensed", Arial Narrow, sans-serif', o === '#b3261e' || o === '#c22a1e' ? o : o === '#ffffff' ? '#ffffff' : o);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.1 + r() * 0.16; g.fillStyle = r() < 0.6 ? '#6b4a2e' : '#e9e2d2'; const s = 1 + r() * 4; g.fillRect(r() * W, H - r() * r() * H, s * 2, s); } const gr = g.createLinearGradient(0, H * 0.6, 0, H); gr.addColorStop(0, 'rgba(120,80,45,0)'); gr.addColorStop(1, 'rgba(120,80,45,.28)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
}
const planches = {};
function planche(en, eu, e) { // image commune : huit pagnes, huit enseignes, bois, jute, tôle, paille, carton, natte
  const cle = `${en}${eu}${e}`; if (planches[cle]) return planches[cle]; const c = document.createElement('canvas'); c.width = c.height = 1024 * e; const g = c.getContext('2d'); g.scale(e, e); let sd = 77; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.imageSmoothingQuality = 'high';
  for (let k = 0; k < 8; k++) g.drawImage(waxCanvas(k), k % 4 * 256, (k >> 2) * 256, 256, 256); const T = (en ? EN : FR).map((t, i) => (eu && EU[en ? 'en' : 'fr'][i]) || t); for (let k = 0; k < 8; k++) enseigne(g, k, k % 4 * 256, 512 + (k >> 2) * 128, 256, 128, T, r);
  if (MAT) { g.drawImage(MAT, 0, 0, 768, 256, 0, 768, 768, 256); g.drawImage(MAT, 768, 0, 256, 256, 768, 768, 128, 128); }
  g.fillStyle = '#cda97c'; g.fillRect(896, 768, 128, 128); g.fillStyle = '#b98f60'; g.fillRect(896, 826, 128, 12); g.fillStyle = '#7a5836'; g.font = 'bold 20px Arial'; g.fillText('FRAGILE', 915, 806); for (let i = 0; i < 40; i++) { g.globalAlpha = 0.12; g.fillRect(896 + r() * 120, 768 + r() * 128, 10, 1); } g.globalAlpha = 1;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = ((x >> 1) + (y >> 1)) & 3; g.fillStyle = [['#c23a2c', '#f0e6cf'], ['#1f6b8f', '#f0e6cf'], ['#e3b437', '#c23a2c'], ['#f0e6cf', '#1f6b8f']][v][(x + y) & 1]; g.fillRect(896 + x * 8, 896 + y * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return (planches[cle] = t);
}
// coques peintes : bandes vives, motifs et paroles de foi, comme sur les vraies pirogues du golfe
const COQUES = [['#1f5f9e', '#f2c230', '#f4efe2', '#c8321f', 'DIEU EST GRAND', 'GOD IS GREAT'], ['#c8321f', '#f4efe2', '#1c1c20', '#f2c230', 'PSAUME 23', 'PSALM 23'], ['#1b7a52', '#f4efe2', '#f2c230', '#17355f', 'JÉSUS EST LE CHEMIN', 'JESUS IS THE WAY'], ['#f0b429', '#17355f', '#f4efe2', '#c8321f', 'LA PAIX DU SEIGNEUR', 'PEACE OF THE LORD']];
export function coque(k, en) {
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 256, g = c.getContext('2d'), P = COQUES[k]; let sd = 31 + k * 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; g.fillStyle = '#8d6a48'; g.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.16; g.fillStyle = r() < 0.5 ? '#5d432c' : '#b18d64'; g.fillRect(r() * W, H * 0.7 + r() * H * 0.3, 60 + r() * 200, 1 + r() * 2); } g.globalAlpha = 1;
  g.fillStyle = P[0]; g.fillRect(0, 0, W, H * 0.7); g.fillStyle = P[1]; g.fillRect(0, 8, W, 16); g.fillStyle = P[2]; g.fillRect(0, 30, W, 7); g.fillStyle = P[3]; g.fillRect(0, H * 0.56, W, 20); g.fillStyle = P[2]; g.fillRect(0, H * 0.56 + 24, W, 6); g.fillStyle = '#17181a'; g.fillRect(0, H * 0.7, W, 5);
  for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const x = s ? W - 30 - i * 26 : 30 + i * 26, y = 90; g.fillStyle = P[1 + i % 3]; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 12, y); g.lineTo(x, y + 34); g.lineTo(x - 12, y); g.fill(); g.fillStyle = P[(2 + i) % 4]; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  g.fillStyle = P[2]; g.font = '58px ZionTitle, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#17181a88'; g.fillText(P[en ? 5 : 4], W / 2 + 3, 93); g.fillStyle = P[2]; g.fillText(P[en ? 5 : 4], W / 2, 90);
  for (let i = 0; i < 420; i++) { g.globalAlpha = 0.1 + r() * 0.25; g.fillStyle = r() < 0.55 ? '#8d6a48' : '#d9cbb2'; const s = 1 + r() * r() * 9; g.fillRect(r() * W, r() * H, s * 2.4, s * 0.7); } g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(824, 232, 18, 16); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- matière : la couleur du sommet porte aussi la nature (peint au choix, brillant, ampoule) ----------
const NUIT = { value: 0 };
export function matiere(map, cle) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, side: THREE.DoubleSide, roughness: 0.88 });
  m.onBeforeCompile = sh => { bind(sh); sh.uniforms.zNuit = NUIT; sh.uniforms.zWet = U.wet;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lum; varying vec3 vMt;').replace('#include <color_vertex>', `
      { float zm=color.a; vec3 zc=vec3(1.);
      #ifdef USE_BATCHING_COLOR
        zc=getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
      #endif
      #ifdef USE_INSTANCING_COLOR
        zc=instanceColor.rgb;
      #endif
      float zt=step(.4,zm)*step(zm,.475)+step(.9,zm)*step(zm,.975); vColor=vec4(color.rgb*color.rgb*mix(vec3(1.),zc,zt),1.); vMt=vec3(step(.475,zm)*step(zm,.985),step(.985,zm),lum); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMt; uniform float zNuit,zWet;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.36,vMt.x); roughnessFactor=mix(roughnessFactor,.4,zWet*.5);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=(vec3(1.,.72,.4)*vMt.y*7.+diffuseColor.rgb*vec3(1.,.66,.33)*vMt.z*vMt.z*LUEUR)*zNuit;'.replace('LUEUR', '2.6')); };
  m.customProgramCacheKey = () => 'rue:' + cle; return m;
}

// emprise au sol (demi-largeur, demi-profondeur) et portée d'affichage
export const EMPRISE = { etalA: [1.62, 0.82], etalB: [1.62, 0.82], etalC: [1.62, 0.82], parasol: [0.62, 0.42], cafet: [1.05, 0.62], cuisine: [0.95, 0.5], couture: [0.6, 0.36], pagnes: [1.42, 0.55], sacs: [0.85, 0.6], bidons: [0.8, 0.2], caisses: [0.5, 0.24], jarres: [0.85, 0.5], pneus: [1.0, 0.75], char0: [1.35, 0.62], char1: [1.35, 0.62], char2: [1.35, 0.62], kios0: [1.12, 0.78], kios1: [1.12, 0.78], kios2: [1.12, 0.78], kios3: [1.12, 0.78], poubelle: [0.3, 0.3], banc: [0.88, 0.2], chaise: [0.26, 0.28], pan0: [0.6, 0.06], pan1: [0.6, 0.06], pan2: [0.6, 0.06], apatam: [1.8, 1.8], filet: [0.8, 0.7], pirogue: [4.4, 0.7], linge: [1.85, 0.06] };
// qui se tient où, autour de chaque commerce : gauche/droite, avant/arrière, angle, gestes, silhouette, chance, hauteur du bassin (assis) ou du sol
const P = Math.PI, DEBOUT = ['idle', 'look', 'talk', 'breathe', 'phone'], CLIENT = ['look', 'listen', 'talk', 'idle'], ASSIS = ['sit'];
export const GENS = {
  etal: [[0.4, -1.2, 0, DEBOUT, 'f', 0.92], [-0.5, 1.5, P, CLIENT, null, 0.55], [0.75, 1.45, P + 0.35, ['talk', 'look'], 'f', 0.28]],
  parasol: [[-0.1, -0.72, 0, ASSIS, 'm', 0.94, 0.53], [0.25, 0.95, P, ['phone', 'look', 'talk'], null, 0.5]],
  cafet: [[0.05, -0.78, 0, DEBOUT, 'm', 0.95], [-0.62, 0.95, P, ASSIS, 'm', 0.85, 0.55], [0.02, 0.95, P, ASSIS, null, 0.7, 0.55], [0.6, 0.95, P, ASSIS, 'm', 0.55, 0.55]],
  cuisine: [[0.98, -0.12, -P / 2, DEBOUT, 'f', 0.96], [-0.62, 1.15, P, CLIENT, null, 0.65], [0.1, 1.2, P, ['listen', 'talk'], 'm', 0.5], [-1.15, 0.5, P * 0.75, ASSIS, null, 0.5, 0.3]],
  couture: [[0.1, -0.62, 0, ASSIS, 'f', 0.95, 0.56], [-0.45, 0.85, P, ['talk', 'look'], 'f', 0.55]],
  pagnes: [[0.55, -0.85, 0, DEBOUT, 'f', 0.95], [-0.45, 0.95, P, CLIENT, 'f', 0.75], [0.35, 1.0, P - 0.3, ['talk', 'look'], 'f', 0.45]],
  kiosque: [[-0.25, -0.12, 0, ['idle', 'look', 'phone', 'talk'], null, 0.95, 0.03], [-0.3, 1.45, P, CLIENT, null, 0.5]],
  pneus: [[-0.1, 0.75, 0.3, ['idle', 'phone', 'look'], 'm', 0.85]],
  char2: [[-0.2, -0.95, 0, DEBOUT, 'm', 0.95], [0.25, 0.95, P, CLIENT, null, 0.6]],
  char0: [[1.9, 0, -P / 2, ['idle', 'phone', 'breathe'], 'm', 0.7]], char1: [[-0.3, -1.0, 0, DEBOUT, 'f', 0.8]],
  banc: [[-0.4, 0.02, 0, ASSIS, null, 0.45, 0.54], [0.38, 0.02, 0, ASSIS, null, 0.4, 0.54]], chaise: [[0, 0.02, 0, ASSIS, 'm', 0.5, 0.53]], filet: [[-1.3, 0.2, P / 2, ['look', 'talk', 'idle'], 'm', 0.75], [0.3, -1.1, 0.2, ['listen', 'idle', 'breathe'], 'm', 0.6]],
  sacs: [[0, -0.95, 0, DEBOUT, 'f', 0.9], [0.2, 1.1, P, CLIENT, 'f', 0.4]], bidons: [], jarres: [[0.2, -0.7, 0, DEBOUT, 'f', 0.8]],
  apatam: [[-0.7, -1.22, 0, ASSIS, null, 0.8, 0.56], [0.25, -1.22, 0, ASSIS, null, 0.6, 0.56], [-0.2, 1.22, P, ASSIS, null, 0.7, 0.56], [0.8, 1.22, P, ASSIS, null, 0.45, 0.56]],
};
const PETIT = /^(tomate|orange|oignon|avocat|mangue|coco|piment|ananas|plantain|igname|cereale|pain|pasteque|pagne|feuilles|chaise|pan\d|banc|poubelle)$/, THEMES = [['tomate', 'tomate', 'oignon', 'piment', 'tomate'], ['orange', 'mangue', 'orange', 'avocat', 'mangue'], ['ananas', 'pasteque', 'coco', 'ananas', 'orange'], ['igname', 'igname', 'plantain', 'igname', 'plantain'], ['cereale', 'cereale', 'oignon', 'cereale', 'piment'], ['pagne'], ['pain', 'pain', 'orange', 'pain', 'avocat'], ['feuilles', 'tomate', 'feuilles', 'piment', 'oignon'], ['plantain', 'avocat', 'plantain', 'mangue', 'pasteque']];
const hs = (a, b) => { const v = Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453); return v - Math.floor(v); };

export const matiereLoin = w => { const m = matiere(planche(!!w.cfg.en, !w.afr, w.q === 'high' ? 2 : 1), 'loin'), f = m.onBeforeCompile; m.defines.ZMER = ''; m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vZw/=length(instanceMatrix[0].xyz);'); }; return m; }; // rapproché et réduit d'autant : même image, brume de la vraie distance
export const matiereRue = w => w.rue.mat || (w.rue.mat = matiere(planche(!!w.cfg.en, !w.afr, w.q === 'high' ? 2 : 1), 'lot'));

export class Rue {
  constructor(w) { this.w = w; this.cq = []; this.L = []; this.last = [1e9, 1e9]; this.postes = []; this.bateaux = []; }
  // pose un objet ; les commerces s'inscrivent aussi pour recevoir vendeurs et clients
  add(k, x, z, h, o = {}) {
    this.L.push([k, x, o.y || 0, z, h, o.s || 1, o.c]); const e = EMPRISE[k], G = GENS[o.gens || k] || GENS[k.replace(/^kios\d$/, 'kiosque').replace(/^etal.$/, 'etal')];
    if (e && o.mur !== false) { const c = Math.cos(h), s = Math.sin(h), Q = (u, v) => [x + u * c + v * s, z - u * s + v * c], bloc = (u, v, a, b) => this.w.addPoly([...Q(u - a, v - b), ...Q(u + a, v - b), ...Q(u + a, v + b), ...Q(u - a, v + b)]);
      if (k === 'apatam') { for (const a of [-1.68, 1.68]) for (const b of [-1.68, 1.68]) bloc(a, b, 0.08, 0.08); bloc(0, 1.25, 1.3, 0.16); bloc(0, -1.25, 1.3, 0.16); } else bloc(0, 0, e[0], e[1]); }
    if (G && G.length && o.gens !== '') this.postes.push({ id: 'r' + this.postes.length, x, z, h, G, k });
  }
  // étal de marché complet : table, bâche, marchandises, et souvent quelque chose à côté
  etal(x, z, h, c, i) {
    const w = this.w, eu = !w.afr, a = hs(x, z), kd = ['etalA', 'etalB', 'etalC'][eu ? i % 2 : i % 3], T = THEMES[eu ? [0, 1, 2, 6, 7, 1][i % 6] : i % 9], C = Math.cos(h), S = Math.sin(h), pt = (u, v) => [x + u * C + v * S, z - u * S + v * C]; this.add(kd, x, z, h, { c });
    for (let k = 0; k < 10; k++) { const q = hs(x + k * 3.1, z - k); if (q < 0.05) continue; const [px, pz] = pt(-1.28 + (k % 5) * 0.64, k < 5 ? 0.43 : -0.27); this.add(T[(k + (k > 4 ? 2 : 0)) % T.length], px, pz, T[0] === 'pagne' ? h + (q - 0.5) * 0.08 : h + (q - 0.5) * (/igname|plantain/.test(T[k % 5]) ? 0.5 : 6), { y: 0.905, s: 0.92 + q * 0.2, mur: false }); }
    if (a < 0.62) { const cote = a < 0.31 ? 1 : -1, t = ['sacs', 'caisses', 'jarres', 'sacs', 'caisses', 'bidons'][i % 6], [px, pz] = pt(cote * 2.45, -0.1); if (w.free(px, pz, 0.7) && !w.onRoad(px, pz)) this.add(eu ? 'caisses' : t, px, pz, h + (a - 0.3), { c: ['#c9361f', '#1f5f9e', '#e3b437', '#1b7a52'][i % 4], gens: '' }); }
    if (a > 0.4) { const [px, pz] = pt(-0.75, -1.35); if (w.free(px, pz, 0.3)) this.add('chaise', px, pz, h + (a - 0.7), { c: ['#f2f1ec', '#2f7fb8', '#1b7a52', '#c9361f'][i % 4], mur: false, gens: '' }); }
  }
  // construit le lot : géométries, instances, couleurs
  build() {
    const w = this.w, q = w.q, low = q === 'low', noms = [...new Set(this.L.map(l => l[0]))].filter(k => K[k + '0']); this.R = q === 'high' ? [36, 105, 320] : low ? [12, 46, 170] : [24, 72, 230]; if (!noms.length) return;
    let nv = 0, ni = 0; const G = {}; for (const k of noms) for (const n of [0, 1]) { nv += K[k + n].attributes.position.count; ni += K[k + n].index.count; }
    const L = this.L = this.L.filter(l => K[l[0] + '0'] && l[0] !== 'pirogue'), b = this.lot = new THREE.BatchedMesh(L.length, nv, ni, matiereRue(w)); b.frustumCulled = false; b.sortObjects = false; b.castShadow = !low; b.receiveShadow = true;
    for (const k of noms) if (k !== 'pirogue') G[k] = [b.addGeometry(K[k + '0']), b.addGeometry(K[k + '1'])]; const d = new THREE.Object3D(), c = new THREE.Color(); d.rotation.order = 'YXZ';
    L.forEach((l, i) => { const id = b.addInstance(G[l[0]][1]); d.position.set(l[1], w.groundY(l[1], l[3]) + l[2], l[3]); d.rotation.y = l[4]; d.scale.setScalar(l[5]); d.updateMatrix(); b.setMatrixAt(id, d.matrix); b.setColorAt(id, c.set(l[6] || '#ffffff')); b.setVisibleAt(id, false); L[i] = { id, x: l[1], z: l[3], g: G[l[0]], p: PETIT.test(l[0]) ? 1 : 0, v: -1 }; }); w.group.add(b);
    // pirogues : coques peintes à part, quatre modèles
    if (K.pirogue0 && this.bateaux.length) { const n = q === 'high' ? '0' : low ? '1' : '0'; for (let k = 0; k < 4; k++) { const l = this.bateaux.filter((_, i) => i % 4 === k); if (!l.length) continue; const im = new THREE.InstancedMesh(K['pirogue' + n], this.coque(k), l.length); im.castShadow = !low; im.receiveShadow = true; l.forEach((e, i) => { d.position.set(e[0], e[1], e[2]); d.rotation.set(e[4] || 0, e[3], e[5] || 0); d.scale.setScalar(e[6] || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.computeBoundingSphere(); w.group.add(im); } }
  }
  // choisit le modèle fin ou léger selon la distance
  update(x, z, force) {
    const b = this.lot; if (!b || (!force && Math.abs(x - this.last[0]) + Math.abs(z - this.last[1]) < 5)) return; this.last = [x, z]; const [A, B, C] = this.R, a2 = A * A, b2 = B * B, c2 = C * C;
    for (const l of this.L) { const d = (l.x - x) ** 2 + (l.z - z) ** 2, v = d < a2 ? 0 : d < (l.p ? b2 : c2) ? 1 : -1; if (v === l.v) continue; if (v < 0) b.setVisibleAt(l.id, false); else { b.setGeometryIdAt(l.id, l.g[v]); if (l.v < 0) b.setVisibleAt(l.id, true); } l.v = v; }
  }
  coque(k) { return this.cq[k] || (this.cq[k] = matiere(coque(k, this.w.cfg.en), 'coque')); }
  nuit(n) { NUIT.value = n; }
  dispose() { if (this.lot) { this.lot.dispose(); this.lot = null; } this.L = []; }
}
