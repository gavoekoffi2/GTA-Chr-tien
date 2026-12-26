// « Mon arbre » : un arbre pousse près de la maison et porte les neuf fruits de l'Esprit (Galates 5:22-23).
// Chaque bonne action du jeu le nourrit ; chaque vrai jour on l'arrose, on cueille ses fruits et on les porte à trois voisins.
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui, esc } from './ui.js';
import { audio } from './audio.js';
import { FRUITS, ORDRE, SEUIL, SEVE, HISTOIRES, JOURS, niveau, total, stade } from './fruits.js';
import { lire, feuille, ombreFeuille } from './plantes.js';
import { ptex, foliage, glowTex } from './surface.js';
import { signTexture } from './world.js';
import { makeMarker } from './npc.js';
import { makeIcon, scaleIcon } from './activities.js';
import { EMBRUN } from './pirogue.js';

const V = () => new THREE.Vector3(), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ease = t => t * t * (3 - 2 * t), pas = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1)), R = Math.random;
const _a = V(), _b = V(), _c = V(), _u = V(), HAUT = new THREE.Vector3(0, 1, 0), OR = [1.7, 1.25, 0.45];
const HT = [1.0, 2.3, 4.2, 6.3, 8.4], RC = [0.4, 1.0, 2.0, 3.2, 4.7], TF = [0.5, 1, 1.35, 1.7, 2], PLAFOND = 24; // hauteurs, couronnes, taille des fruits ; au-delà de 24 points par jour, un fruit pousse trois fois moins vite
const AGES = [['Jeune pousse', 'Seedling'], ['Arbrisseau', 'Sapling'], ['Jeune arbre', 'Young tree'], ['Bel arbre', 'Fine tree'], ['Grand arbre', 'Great tree']], PALIER = [0, 4, 10, 20, 32];
const VENT = a => ({ a: [0.05, 0.03, 0.016, 0.01, 0.007][a], y0: [0.1, 0.5, 1.4, 2.2, 2.8][a], f: 0.07 });
const NOTES = [392, 440, 493.9, 523.3, 587.3, 659.3, 698.5, 784, 1046.5]; // une note par fruit : on les retient en les cueillant
const jour = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const X = {
  arroser: ['💧 Arroser ton arbre', '💧 Water your tree'], cueillir: ['🧺 Cueillir les neuf fruits', '🧺 Pick the nine fruits'], voir: ['🌳 Regarder ton arbre', '🌳 Look at your tree'], nom: ['Mon arbre', 'My tree'],
};
const gal = ['« Mais le fruit de l’Esprit, c’est l’amour, la joie, la paix, la patience, la bonté, la bénignité, la fidélité, la douceur, la tempérance. » — Galates 5:22-23', '“But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith, meekness, temperance.” — Galatians 5:22-23'];
export const image = (f, px = 64) => `<i class="fi" style="width:${px}px;height:${px}px;background-position:${FRUITS[f].i * 12.5}% 0"></i>`;

// réunit plusieurs géométries colorées en une seule ; `garde(x, z)` peut écarter des triangles (le petit chemin)
function fusion(P) {
  let n = 0, t = 0; for (const [g] of P) { n += g.attributes.position.count; t += g.index.count; } const p = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Uint8Array(n * 4), I = new (n > 65535 ? Uint32Array : Uint16Array)(t), m3 = new THREE.Matrix3(); let v = 0, k = 0;
  for (const [g, m, garde] of P) {
    const A = g.attributes, c = A.position.count, J = g.index.array; m3.getNormalMatrix(m); for (let i = 0; i < c; i++) { _a.fromBufferAttribute(A.position, i).applyMatrix4(m).toArray(p, (v + i) * 3); _b.fromBufferAttribute(A.normal, i).applyMatrix3(m3).normalize().toArray(N, (v + i) * 3); }
    C.set(A.color.array, v * 4); for (let i = 0; i < J.length; i += 3) { if (garde && !garde((p[(v + J[i]) * 3] + p[(v + J[i + 1]) * 3] + p[(v + J[i + 2]) * 3]) / 3, (p[(v + J[i]) * 3 + 2] + p[(v + J[i + 1]) * 3 + 2] + p[(v + J[i + 2]) * 3 + 2]) / 3)) continue; I[k++] = v + J[i]; I[k++] = v + J[i + 1]; I[k++] = v + J[i + 2]; } v += c;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I.subarray(0, k), 1)); g.computeBoundingSphere(); return g;
}
const M4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
// écorce : la teinte par sommet (ombre des branches) s'ajoute à la matière photographiée
function ecorce(v) { const m = foliage(new THREE.MeshStandardMaterial({ map: ptex('palmbark_d', true), normalMap: ptex('palmbark_n'), color: 0xffe6c8, vertexColors: true, roughness: 0.95 }), { a: v.a, y0: v.y0 }), f = m.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb*=color.rgb*2.2;'); }; m.customProgramCacheKey = () => 'ab:' + JSON.stringify(v); return m; }
const cache = {}, MAT = {}; const modele = a => cache[a] || (cache[a] = lire(`assets/veg/${a}.zv`));
let LOW = false;
const matiere = a => MAT[a] || (() => { const v = VENT(a), w = { ...v, f: 0, t: 0.012 }; return MAT[a] = { bois: ecorce(v), feu: feuille(v, { roughness: LOW ? 1 : 0.8, color: LOW ? 0xc3cdb2 : 0xe4ecd8 }), om: ombreFeuille(v), fr: feuille(w, { roughness: 0.3, side: THREE.FrontSide }), omf: ombreFeuille(w) }; })();
const DECOR = { a: 0, y0: 0, f: 0.09, t: 0 };
// l'eau versée : une nappe au bord de la calebasse, puis un filet rond qui tombe
class Filet {
  constructor() {
    const n = this.n = 16, m = this.m = 8, g = this.g = new THREE.BufferGeometry(), I = [], uv = new Float32Array(n * (m + 1) * 2); this.P = new Float32Array(n * (m + 1) * 3); this.N = new Float32Array(n * (m + 1) * 3); for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { uv.set([j / m * 2, i / (n - 1) * 1.6], (i * (m + 1) + j) * 2); if (i < n - 1 && j < m) { const a = i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const q = cv.getContext('2d'); q.fillStyle = '#6a6a6a'; q.fillRect(0, 0, 64, 128); for (let i = 0; i < 70; i++) { const v = 60 + R() * 195 | 0; q.fillStyle = `rgba(${v},${v},${v},.45)`; const y = R() * 128, h = 20 + R() * 60, x = R() * 64; q.fillRect(x, y, 1 + R() * 4, h); q.fillRect(x, y - 128, 1 + R() * 4, h); }
    const t = this.t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; this.o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd4eaee, roughness: 0.04, transparent: true, opacity: 0.9, alphaMap: t, depthWrite: false })); this.o.frustumCulled = false; this.o.visible = false;
  }
  // p : bord de la calebasse, (vx, vz) : élan, a..b : part visible de la chute
  coule(p, vx, vz, sol, a, b, time) {
    this.o.visible = b > a + 0.02; if (!this.o.visible) return; const { n, m, P, N } = this, T = Math.sqrt(2 * Math.max(0.1, p.y - sol) / 9.8), l = Math.hypot(vx, vz) || 1, sx = -vz / l, sz = vx / l; this.T = T; this.t.offset.y = time * 2.6 % 1;
    for (let i = 0; i < n; i++) { const u = a + (b - a) * i / (n - 1), k = T * u, cx = p.x + vx * k, cy = p.y - 4.9 * k * k, cz = p.z + vz * k, ty = -9.8 * k, tl = Math.hypot(l, ty) || 1, bx = -vx / l * ty / tl, by = l / tl, bz = -vz / l * ty / tl, e = Math.min(1, u * 2.6), bout = Math.min(1, i / 1.5 + (a > 0 ? 0.15 : 1)) * Math.min(1, (n - 1 - i) / 1.5 + (b < 1 ? 0.15 : 0.8)), w = mix(0.055, 0.014, e * (2 - e)) * bout * (1 + 0.14 * Math.sin(u * 19 - time * 34)), h = mix(0.006, 0.013, e) * bout;
      for (let j = 0; j <= m; j++) { const q = j / m * 6.2832, c = Math.cos(q), s = Math.sin(q), o = (i * (m + 1) + j) * 3; P[o] = cx + sx * c * w + bx * s * h; P[o + 1] = cy + by * s * h; P[o + 2] = cz + sz * c * w + bz * s * h; const nx = sx * c * h + bx * s * w, ny = by * s * w, nz = sz * c * h + bz * s * w, L1 = Math.hypot(nx, ny, nz) || 1; N[o] = nx / L1; N[o + 1] = ny / L1; N[o + 2] = nz / L1; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}

export class Arbre {
  constructor(G) { this.G = G; this.dead = false; this.vois = []; this.pp = {}; this.ppT = 0; this.t = 0; this.pret = false; this.sec = null; }
  get A() { return S.arbre; }
  get lum() { return this.G.quality === 'low'; }
  // l'âge que mérite l'arbre ; il n'apparaît que lorsqu'on vient le voir grandir
  get vrai() { return Math.max(this.A.na ? 1 : 0, stade()); }

  async setup() {
    const G = this.G, w = G.world; LOW = this.lum; if (!S.arbre) { const A = S.arbre = { x: {}, d: {}, j: 0, age: 0, eau: 0, na: 0, n: 0, act: 0, cu: 0, don: [], h: {}, vu: 0 }; for (const id in S.done) for (const f in SEVE[id] || {}) A.x[f] = (A.x[f] || 0) + SEVE[id][f]; } // ce qui a déjà été vécu compte
    const pl = S.arbre.pl || (S.arbre.pl = {}), o = pl[w.id], p = this.p = o && w.free(o[0], o[1], 2.2) ? { x: o[0], z: o[1], R: 4 } : this.place(); if (!p) return; if (o) w.claim(p.x, p.z, 3.4); pl[w.id] = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]; /* il ne change jamais de place */ const n = w.nodes[w.nearestNode(p.x, p.z, 4)]; p.y = w.groundY(p.x, p.z); p.ry = Math.atan2(n.x - p.x, n.z - p.z); this.ch = [Math.sin(p.ry), Math.cos(p.ry)]; this.cl = [];
    const J = await modele('jardin'), T = await modele('arbre' + this.A.age); if (this.dead) return; this.J = J; const g = this.g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry; g.visible = false; G.scene.add(g);
    this.sol = new THREE.Mesh(new THREE.CircleGeometry(2.14, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ptex('laterite_d', true), normalMap: ptex('laterite_n'), color: 0x8f6a52, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 })); this.sol.position.y = 0.02; this.sol.receiveShadow = true; g.add(this.sol);
    this.mouille = this.A.eau === jour() ? 1 : 0; this.jardin(); this.monte3D(T, this.A.age); this.halo = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: glowTex(), size: 0.62, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.arb.add(this.halo); this.garnit();
    if (!G.quality || this.lum) { const o = this.ombre = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0x05070a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -5 })); o.position.y = 0.035; o.renderOrder = 1; g.add(o); this.ombres(); }
    w.ronds.push({ x: p.x, z: p.z, r: 2.5 }); if (w.detail) w.detail.refait(p.x, p.z); this.pret = true; if (this.A.act) this.voisins();
  }
  // une place dégagée près de la maison, hors des rues, des murs et des lieux de mission
  place() {
    const G = this.G, w = G.world, h = w.poi('home'), pris = (x, z) => [...(G.act ? G.act.spots : []), ...G.vehicles.map(v => v.pos), ...(G.build ? G.build.sites : [])].some(q => Math.hypot(q.x - x, q.z - z) < 7) || (Math.abs(Math.abs(x - h.x) - 22) < 5 && Math.abs(z - h.z) < 5), rue = (x, z, r) => { for (let k = 0; k < 8; k++) if (w.onRoad(x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r)) return true; return !!w.onRoad(x, z); };
    const tr = [...w.inst.tree, ...w.inst.palm].filter(t => Math.hypot(t[0] - h.x, t[2] - h.z) < 90), vert = (x, z, d) => tr.some(t => Math.hypot(t[0] - x, t[2] - z) < d);
    for (const [R1, r1, d1] of [[5.4, 4.6, 8.5], [4.6, 4.2, 7.5], [4.2, 3.6, 6.5], [3.7, 3, 5.5], [3, 2.4, 4]]) for (let r = 11; r < 66; r += 3.5) for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283 + r, x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r; if (w.free(x, z, R1) && !pris(x, z) && !vert(x, z, d1) && !rue(x, z, r1) && w.claim(x, z, 3.4)) return { x, z, R: R1 }; } return null;
  }
  // point du jardin (x à gauche, z vers la rue) dans le monde
  pt(x, z, o = V()) { const p = this.p, s = Math.sin(p.ry), c = Math.cos(p.ry); return o.set(p.x + c * x + s * z, p.y, p.z - s * x + c * z); }
  jardin() {
    const g = this.g, J = this.J, a = this.A.age, low = this.lum, om = !low; if (this.dec) { g.remove(this.dec); this.dec.geometry.dispose(); }
    const chemin = (x, z) => !(z > 0 && Math.abs(x) < 0.5 + (z - 1.6) * 0.25), P = [[J.pierres, M4(0, 0, 0), chemin], [J.jarre, M4(1.45, 0, 2.62)], [J.pancarte, M4(-1.6, 0, 2.45, 0.28)]]; if (a > 0) P.push([J.fleurs, M4(0, 0, 0), chemin]); if (a > 1) P.push([J.banc, M4(0, 0, 0)]);
    if (!MAT.dec) { MAT.dec = feuille(DECOR, { roughness: 0.85 }); MAT.decO = ombreFeuille(DECOR); } const m = this.dec = new THREE.Mesh(fusion(P), MAT.dec); m.customDepthMaterial = MAT.decO; m.castShadow = om; m.receiveShadow = true; g.add(m);
    if (this.cal) return; this.cal = new THREE.Mesh(fusion([[J.calebasse, M4(0, 0, 0), x => x < 0.098]]), MAT.dec); this.cal.scale.setScalar(1.55); this.eau = new Filet(); this.G.scene.add(this.eau.o); this.eauC = new THREE.Mesh(new THREE.CircleGeometry(0.076, 22).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fc4cc, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.86 })); this.eauC.position.y = 0.084; this.eauC.visible = false; this.cal.add(this.eauC); this.pan = new THREE.Mesh(J.panier, MAT.dec); for (const o of [this.cal, this.pan]) { o.castShadow = om; g.add(o); }
    const e = new THREE.Mesh(J.eau, new THREE.MeshStandardMaterial({ color: 0x2c4a50, roughness: 0.03, metalness: 0.2 })); e.position.set(1.45, 0, 2.62); g.add(e); const nm = (S.name || '').trim().slice(0, 14).toUpperCase(), t = signTexture([nm ? L([`L’ARBRE ${/^[AEIOUÀÂÄÉÈÊËÎÏÔÖÛÜ]/.test(nm) ? 'D’' : 'DE '}${nm}`, `${nm}’S TREE`]) : L(['MON ARBRE', 'MY TREE']), L(['GALATES 5:22', 'GALATIANS 5:22'])], { bg: '#5a3b20', fg: '#fff3d2', border: '#e9c46a', w: 512, h: 210 }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); pl.position.set(-1.6 + Math.sin(0.28) * 0.034, 0.755, 2.45 + Math.cos(0.28) * 0.034); pl.rotation.y = 0.28; g.add(pl); this.range();
  }
  // la calebasse posée sur la jarre, le panier sur le banc
  range() { const b = this.A.age > 1; this.g.attach(this.cal); this.cal.position.set(1.0, 0.0, 2.5); this.cal.rotation.set(0, 0.9, 0); this.g.attach(this.pan); this.pan.position.set(-0.62, b ? 0.46 : 0, b ? 1.06 : 1.3); this.pan.rotation.set(0, 0.5, 0); this.main = null; this.eauC.visible = this.eau.o.visible = false; this.dyP = 0; if (this.tas) { this.tas.geometry.dispose(); this.pan.remove(this.tas); this.tas = null; } }
  monte3D(T, a) {
    if (this.arb) { this.g.remove(this.arb); for (const o of this.dessins || []) if (o.userData.neuf) o.geometry.dispose(); } const m = matiere(a), low = this.lum, G3 = this.arb = new THREE.Group(); G3.rotation.y = 0.6; this.T = T; this.montre = a; this.fru = null;
    const met = (k, mat, om) => { const o = new THREE.Mesh(T[k], mat); if (om) o.customDepthMaterial = om; o.castShadow = !low; o.receiveShadow = true; G3.add(o); return o; }; this.dA = [met('bois', m.bois), met('feu', m.feu, m.om)]; this.dB = [met('boisL', m.bois), met('feuL', m.feu, m.om)]; if (this.halo) G3.add(this.halo); this.g.add(G3); this.loin = null; this.niv(low);
  }
  niv(loin) { if (loin === this.loin) return; this.loin = loin; for (const o of this.dA) o.visible = !loin; for (const o of this.dB) o.visible = loin; }
  ombres() { if (this.ombre) this.ombre.scale.setScalar(RC[this.montre] * 1.35); }
  ancre(k, j, o = V()) { return o.fromBufferAttribute(this.T.anc.attributes.position, k + 9 * j); }
  get cueilli() { return this.A.cu === jour(); }
  // accroche les fruits : un de chaque chaque matin, et d'autres à mesure que le fruit grandit
  garnit(sauf) {
    const a = this.montre; if (this.fru) { this.arb.remove(this.fru); this.fru.geometry.dispose(); this.fru = null; } const P = [], hp = [], hc = [], col = new THREE.Color(), pris = this.cueilli || sauf, low = this.lum;
    if (a > 0) ORDRE.forEach((f, k) => { const l = niveau(f), n = Math.min(5, Math.max(1, l), low ? 3 : 5); for (let j = pris ? 1 : 0; j < n; j++) { const q = this.ancre(k, j), s = TF[a] * (l ? 0.92 + ((k * 7 + j * 5) % 5) * 0.05 : 0.74); P.push([this.J['f_' + f], M4(q.x, q.y, q.z, k * 1.7 + j * 2.3, s)]); hp.push(q.x, q.y - 0.13 * s, q.z); col.set(FRUITS[f].c); hc.push(col.r, col.g, col.b); } });
    if (P.length) { const m = matiere(a), o = this.fru = new THREE.Mesh(fusion(P), m.fr); o.customDepthMaterial = m.omf; o.castShadow = !low; o.receiveShadow = true; this.arb.add(o); }
    const h = this.halo.geometry; h.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); h.computeBoundingSphere(); this.halo.visible = hp.length > 0; this.halo.material.size = 0.5 * TF[a] + 0.12;
  }

  // ---------- la sève : ce que le jeu apporte à l'arbre ----------
  seve(k, n = 1) {
    const q = SEVE[k], A = this.A; if (!q || !A) return; const j = jour(); if (A.j !== j) { A.j = j; A.d = {}; }
    for (const f in q) {
      let p = q[f] * n; const d = A.d[f] || 0, li = Math.max(0, PLAFOND - d); if (p > li) { p = li + (p - li) / 3; if (d < PLAFOND) this.saison = f; } A.d[f] = d + p; const l0 = niveau(f); A.x[f] = (A.x[f] || 0) + p; this.pp[f] = (this.pp[f] || 0) + p; if (this.ppT <= 0) this.ppT = 0.8;
      const l1 = niveau(f); if (l1 > l0) { const D = this.G.daily, F = FRUITS[f]; if (D) { (D.file = D.file || []).push(['🌳', [`${F.n[0]} — niveau ${l1}`, `${F.n[1]} — level ${l1}`], null, F.don(l1)]); D.tf = 0.9; } if (this.pret && !this.film) this.garnit(); }
    }
  }
  pop() {
    let f = null; for (const k in this.pp) if (this.pp[k] >= 0.95 && (!f || this.pp[k] > this.pp[f])) f = k; if (!f) return; const n = Math.round(this.pp[f]); this.pp[f] = 0; let e = document.getElementById('fruitpop'); if (!e) { e = document.createElement('div'); e.id = 'fruitpop'; document.getElementById('topright').appendChild(e); }
    const l = niveau(f), x = this.A.x[f], u = l > 4 ? 1 : (x - SEUIL[l]) / (SEUIL[l + 1] - SEUIL[l]); e.innerHTML = `${image(f, 38)}<span><b>+${n}</b> ${esc(L(FRUITS[f].n))}<u><s style="width:${Math.round(u * 100)}%"></s></u></span>`; e.className = ''; void e.offsetWidth; e.className = 'va'; this.ppT = 2.4;
  }

  // ---------- ce qu'on peut faire ici ----------
  nearby() {
    const G = this.G, pp = G.player.pos, A = this.A; if (!this.pret || G.player.vehicle || this.film) return null;
    for (const v of this.vois) if (!v.ok && Math.hypot(v.x - pp.x, v.z - pp.z) < 2.6) return { prompt: `🧺 ${L(v.h.n)}`, act: () => this.voisin(v) };
    if (Math.hypot(this.p.x - pp.x, this.p.z - pp.z) > (this.A.age > 1 ? 3.7 : 3.2)) return null; const j = jour();
    if (A.eau !== j) return { prompt: L(X.arroser), act: () => this.arrose() }; if (A.cu !== j && A.age > 0) return { prompt: L(X.cueillir), act: () => this.cueille() }; return { prompt: L(X.voir), act: () => this.regarde() };
  }
  status() {
    const pp = this.G.player.pos; if (!this.A || !this.A.act) return null; let b = null, bd = 420; for (const v of this.vois) { const d = Math.hypot(v.x - pp.x, v.z - pp.z); if (!v.ok && d < bd) { bd = d; b = v; } } if (!b) return null; const n = this.vois.filter(v => v.ok).length;
    return { title: L([`🧺 Les fruits du jour — ${n} / 3`, `🧺 Today’s fruits — ${n} / 3`]), text: L([`Quelqu’un a besoin de toi : ${b.h.n[0].toLowerCase().replace('maman dédé', 'Maman Dédé')}`, `Someone needs you: ${b.h.n[1].replace(/^A(n?) /, 'a$1 ')}`]), x: b.x, z: b.z };
  }
  mapIcons() {
    if (!this.pret) return []; const L2 = [{ x: this.p.x, z: this.p.z, ch: '🌳' }]; for (const v of this.vois) if (!v.ok) L2.push({ x: v.x, z: v.z, ch: '🧺', bord: true });
    const l = niveau('benignite'), pp = this.G.player.pos, d = s => Math.hypot(s.x - pp.x, s.z - pp.z); if (l) for (const s of this.G.scrollItems.filter(s => d(s) < 200 + 150 * l && d(s) > 40).sort((a, b) => d(a) - d(b)).slice(0, 3)) L2.push({ x: s.x, z: s.z, ch: '📜', bord: true }); return L2;
  }
  get reste() { const A = this.A, j = jour(); return A ? (A.eau !== j ? 1 : 0) + (A.cu !== j ? 1 : 0) + (A.act ? 3 - A.don.length : 0) : 0; }

  // ---------- les gestes filmés ----------
  tient(o) { // porte un objet à deux mains devant soi
    const me = this.G.player.ch, H = me.hipScale, P = this.pr = { y: -0.4, z: 0.36, e: 0.165, lean: 0.04, head: 0.16, k: 1, inc: 0 }, a = V(), b = V(), c = V(); this.G.scene.attach(o); this.main = o;
    me.pose = { get lean() { return P.lean; }, get head() { return P.head; }, hands(F, left) { me.bone('Bip01_Neck').getWorldPosition(c); c.addScaledVector(F, P.z * H).addScaledVector(HAUT, P.y * H); for (const [v, s, n] of [[a, 1, 'L'], [b, -1, 'R']]) { me.bone(`Bip01_${n}_Hand`).getWorldPosition(v); v.lerp(_u.copy(c).addScaledVector(left, P.e * s), P.k); } return [a, b]; } };
  }
  pose(x, z, vx, vz, clip = 'idle_neutral_01') { const pl = this.G.player, r = pl.ch.root, q = this.pt(x, z), t = this.pt(vx, vz, _c); r.position.copy(q); r.rotation.set(0, pl.heading = Math.atan2(t.x - q.x, t.z - q.z), 0); pl.ch.play(clip, 0); pl.first = true; }
  async scene(f) {
    const G = this.G, pl = G.player, me = pl.ch; if (this.film) return; this.film = true; pl.fige = pl.tenu = true; const mt = G.mate && G.mate.ch, cache = [];
    for (const p of G.crowd.peds) { const r = p.ch.root; if (Math.hypot(r.position.x - this.p.x, r.position.z - this.p.z) < 4) { r.visible = false; cache.push(r); } } if (mt) G.mate.cache = true;
    try { await f(me); } catch (e) { console.error(e); }
    for (const r of cache) r.visible = true; if (mt) G.mate.cache = false; me.root.visible = true; this.range(); me.pose = null; pl.fige = pl.tenu = false; const q = this.pt(0, 3.3), v = G.world.freeNear(q.x, q.z, 0.4); pl.teleport(v.x, v.z, Math.atan2(this.p.x - v.x, this.p.z - v.z)); this.film = false; this.f9(null); save();
  }
  cadre(k) { return innerWidth < innerHeight ? k * 1.45 : k; } // en portrait, on recule
  vise(c, x, y, z, lx, ly, lz) { const p = this.p, d = Math.hypot(x, z), m = this.libre(Math.atan2(x, z)) - 0.35; if (d > m) { const k = m / d; x *= k; z *= k; y += (d - m) * 0.22; } const a = this.pt(x, z, _a), b = this.pt(lx, lz, _b); c.position.set(a.x, p.y + y, a.z); c.lookAt(b.x, p.y + ly, b.z); }
  autour(c, lx, ly, lz, b, r, y) { r = this.cadre(r); this.vise(c, lx + Math.sin(b) * r, y, lz + Math.cos(b) * r, lx, ly, lz); }
  // distance libre depuis le tronc dans une direction du jardin
  libre(b) { const w = this.G.world, n = 48, f = i => { i = (i % n + n) % n; if (this.cl[i]) return this.cl[i]; const q = i / n * 6.2832; let d = 1.2; while (d < 17) { const o = this.pt(Math.sin(q) * d, Math.cos(q) * d, _c); if (!w.free(o.x, o.z, 0.3)) break; d += 0.5; } return this.cl[i] = d; }, u = b / 6.2832 * n, i = Math.floor(u); return mix(f(i), f(i + 1), u - i); }
  // angle de départ d'un travelling circulaire (rayon r, balayage da), au plus près de l'angle voulu mais bien dégagé
  arc(r, da, veut) { let best = veut, bs = -1e9; for (let i = -12; i <= 12; i++) { const b = veut + i * 0.2618; let m = 1e9; for (let j = 0; j <= 4; j++) m = Math.min(m, this.libre(b + da * j / 4)); const s = Math.min(m - 0.4, r) / r - Math.abs(i) * 0.022; if (s > bs) { bs = s; best = b; } } return best; }
  paillettes(n, r, h) { const X3 = this.G.route && this.G.route.fx; if (!X3) return; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = r * Math.sqrt(R()), q = this.p; X3.souffle(q.x + Math.cos(a) * d, q.y + R() * h, q.z + Math.sin(a) * d, OR, { go: true, vy: 0.7 + R() * 0.7, s: 0.02 + R() * 0.025, gr: 0.25, m: 1.6, a: 0.9, g: -0.25 }); } }

  async arrose() {
    const A = this.A, G = this.G; if (this.film || A.eau === jour()) return;
    if (!A.na) { const k = await ui.modal(`<div class="arb1"><img src="assets/ui/arbre0.webp" alt=""></div><h2>${L(['Ton arbre', 'Your tree'])}</h2><p>${L(['Il est encore tout petit. Mais chaque bonne action que tu fais en ville le nourrit. Arrose-le chaque jour, cueille ses neuf fruits… et porte-les à ceux qui en ont besoin.', 'It is still tiny. But every good deed you do in the city feeds it. Water it every day, pick its nine fruits… and take them to those who need them.'])}</p><div class="scripture">${esc(L(gal))}</div>`, [L(['💧 Arroser', '💧 Water it']), L(['Plus tard', 'Later'])]); if (k !== 0) return; }
    const a = A.age, banc = a > 1, zP = banc ? 1.82 : a ? 1.32 : 1.12, H = HT[a];
    await this.scene(async me => {
      let etat = 0, t0 = 0, t1 = 0; const s = this.ch, sol = this.p.y + 0.03, X3 = G.route && G.route.fx;
      const verse = () => { // le filet part du bord de la calebasse et tombe au pied de l'arbre
        if (!t0) return; const q = this.cal.localToWorld(_c.set(0, 0.088, 0.088)), T = Math.sqrt(2 * Math.max(0.1, q.y - sol) / 9.8), d = (q.x - this.p.x) * s[0] + (q.z - this.p.z) * s[1] - (banc ? 0.68 : 0.26), v = d / T, b = Math.min(1, (G.time - t0) / T), f = t1 ? (G.time - t1) / T : 0; this.eau.coule(q, -s[0] * v, -s[1] * v, sol, Math.min(1, f), b, G.time);
        if (X3 && b >= 1 && f < 1) { const x = q.x - s[0] * d, z = q.z - s[1] * d; for (let i = 0; i < 3; i++) X3.souffle(x, sol + 0.02, z, EMBRUN, { go: true, vy: 0.9 + R() * 0.8, s: 0.011 + R() * 0.014, gr: 0.05, m: 0.34, a: 0.8, g: 9 }); } };
      this.pose(1.5, 3.2, 1.45, 2.62, 'crouch_idle'); this.tient(this.cal);
      await G.cinema.play([
        { d: 3.2, fn: (t, c) => { const P = this.pr, d = pas(t, 0.06, 0.4) - pas(t, 0.58, 0.92); P.lean = 0.12 + d * 0.3; P.y = mix(-0.34, -0.42, d); P.z = mix(0.34, 0.47, d); P.head = 0.25 + d * 0.2; P.inc = d * 0.6; if (t > 0.42 && !etat) { etat = 1; audio.splash(); } if (t > 0.5) this.eauC.visible = true; this.autour(c, 1.36, mix(0.72, 0.82, t), 2.7, mix(1.95, 1.7, t), mix(2.75, 2.5, t), mix(1.0, 1.15, t)); } },
        { d: 4.8, start: () => { this.eauC.visible = true; this.pose(0, zP, 0, 0); }, fn: (t, c) => {
          const P = this.pr, d = pas(t, 0.1, 0.3) - pas(t, 0.8, 0.97); P.lean = 0.05 + d * 0.16; P.y = mix(-0.4, -0.28, d); P.z = mix(0.36, 0.45, d); P.head = 0.22; P.inc = d * 1.3; if (d > 0.62 && etat < 2) { etat = 2; t0 = G.time; audio.noise(0.3, 2.2, 0.18, 2600, 1100, 'bandpass'); } if (t > 0.8 && etat < 3) { etat = 3; t1 = G.time; this.eauC.visible = false; } verse(); this.mouille = Math.max(this.mouille, pas(t, 0.36, 1));
          this.autour(c, 0, banc ? 1.05 : 0.92, zP * 0.55, a === 1 ? mix(1.3, 1.5, t) : mix(1.95, 2.2, t), mix(banc ? 4.2 : 3.15, banc ? 3.9 : 2.85, t), mix(1.25, 1.05, t)); } },
        { d: 6, line: L(['« J’ai planté, Apollos a arrosé, mais Dieu a fait croître. » — 1 Corinthiens 3:6', '“I have planted, Apollos watered; but God gave the increase.” — 1 Corinthians 3:6']), start: () => { this.eau.o.visible = false; this.mouille = 1; this.pose(0, zP + 0.25, 0, 0); me.root.visible = this.cal.visible = !banc; this.pr.head = 0.3; this.pr.inc = 0; this.pr.y = -0.42; if (me.vis) me.vis.sourire(9, 1); [523.3, 659.3, 784, 1046.5].forEach((f, i) => audio.bell(f, i * 0.16, 0.1)); this.frisson = 1; }, fn: (t, c) => { if (R() < 0.5) this.paillettes(1, RC[a] * 0.8, H * 0.6); const b = this.b3 ?? (this.b3 = this.arc(2.4, 0.4, 2.7)), r = this.cadre(a ? RC[a] * 0.7 + 1.9 : 1.75); this.vise(c, Math.sin(b + t * 0.4) * r, a ? 0.55 : 0.62, Math.cos(b + t * 0.4) * r, 0, a ? H * 0.62 : 0.86, 0.1); } },
      ]);
      this.eau.o.visible = false; this.b3 = undefined; me.root.visible = this.cal.visible = true;
      this.mouille = 1; A.eau = jour(); A.na++; this.seve('eau'); if (this.vrai > A.age) await this.grandit();
    });
    ui.toast(A.cu !== jour() ? L(['🧺 Tes neuf fruits sont mûrs : cueille-les !', '🧺 Your nine fruits are ripe: pick them!']) : L(['💧 Ton arbre te remercie. À demain !', '💧 Your tree thanks you. See you tomorrow!']), true, 5000);
  }
  // l'arbre change d'âge sous les yeux du joueur
  async grandit() {
    const G = this.G, A = this.A, a0 = A.age, a1 = this.vrai, T = await modele('arbre' + a1), H0 = HT[a0], H1 = HT[a1]; if (this.dead) return; let fait = false;
    const mue = () => { if (fait) return; fait = true; A.age = a1; this.monte3D(T, a1); this.jardin(); this.garnit(); this.ombres(); this.pousse = { t: 0, k: H0 / H1 }; G.light.burst(this.p.x, this.p.z, 180, H0 * 0.7); audio.sfx('grade'); audio.choeur('ho', 0, 0.35); };
    const me = G.player.ch; me.pose = null; this.range(); this.pose(0.5, 3.6, 0, 0); if (me.vis) me.vis.sourire(16, 1); const r1 = this.cadre(H1 * 1.12 + 2.6), b1 = this.arc(r1, 0.55, 0.7), b2 = this.arc(RC[a1] * 0.75 + 1.6, 0.4, 2.3), r0 = this.cadre(H0 * 0.9 + 1.7);
    await G.cinema.play([
      { d: 2.4, start: () => { this.frisson = 1.6; audio.noise(0, 2.4, 0.16, 300, 1800, 'bandpass'); }, fn: (t, c) => { if (R() < 0.7) this.paillettes(1, 0.9, H0 * 0.8); const r = r0 * mix(1.12, 0.98, t), q = b1 - 0.12 + t * 0.12; this.vise(c, Math.sin(q) * r, H0 * 0.45 + 0.5, Math.cos(q) * r, 0, H0 * 0.55, 0); } },
      { d: 5.4, title: L(['TON ARBRE GRANDIT', 'YOUR TREE GROWS']), sub: L(AGES[a1]), start: mue, fn: (t, c) => { const u = ease(Math.min(1, t * 1.5)), q = b1 + t * 0.55, r = mix(r0, r1, u); if (R() < 0.4) this.paillettes(1, RC[a1], H1 * 0.7); this.vise(c, Math.sin(q) * r, mix(H0 * 0.45 + 0.5, H1 * 0.3 + 0.7, u), Math.cos(q) * r, 0, mix(H0 * 0.55, H1 * 0.54, u), 0); } },
      { d: 6.2, line: L(['« Il est comme un arbre planté près d’un courant d’eau, qui donne son fruit en sa saison, et dont le feuillage ne se flétrit point. » — Psaume 1:3', '“And he shall be like a tree planted by the rivers of water, that bringeth forth his fruit in his season; his leaf also shall not wither.” — Psalm 1:3']), fn: (t, c) => { const q = b2 + t * 0.4, r = this.cadre(RC[a1] * 0.75 + 1.6); this.vise(c, Math.sin(q) * r, 0.7, Math.cos(q) * r, 0, H1 * 0.66, 0); } },
    ]);
    mue(); this.pousse = null; this.arb.scale.setScalar(1); if (a1 === 4 && G.daily) G.daily.trophy('arbre'); if (G.social) G.social.post('arbre', L(AGES[a1]));
  }
  // les neuf noms s'affichent un à un, avec leur note
  f9(k) {
    let e = document.getElementById('f9'); if (k === null) { if (e) e.remove(); return; } if (!e) { e = document.createElement('div'); e.id = 'f9'; e.innerHTML = `<b></b><div>${ORDRE.map(f => image(f, 46)).join('')}</div>`; document.body.appendChild(e); }
    const b = e.firstChild; b.textContent = L(FRUITS[ORDRE[k]].n); b.style.color = FRUITS[ORDRE[k]].c; b.className = ''; void b.offsetWidth; b.className = 'va'; e.lastChild.children[k].classList.add('on');
  }
  async cueille() {
    const A = this.A, G = this.G, a = A.age, banc = a > 1; if (this.film || A.cu === jour() || !a) return; const H = HT[a], zP = banc ? 2.0 : 1.5, vols = []; let n = 0;
    await this.scene(async me => {
      this.garnit(true); const m = matiere(a), F = ORDRE.map((f, k) => { const o = new THREE.Mesh(this.J['f_' + f], m.fr); this.ancre(k, 0, o.position); o.scale.setScalar(TF[a] * (niveau(f) ? 1 : 0.74)); o.rotation.y = k * 1.7; this.arb.add(o); return o; }), dans = []; this.pose(0, zP, 0, 0); this.tient(this.pan); Object.assign(this.pr, { y: -0.42, z: 0.34, e: 0.2, head: -0.3 }); this.dyP = -0.2; const r0 = this.cadre(Math.max(3.4, H * 0.95 + 1.5)), b0 = this.arc(r0, 0.75, 0.62);
      const lache = k => { const o = F[k]; G.scene.attach(o); vols.push({ o, k, t: 0, p: o.position.clone(), s: o.scale.x }); audio.bell(NOTES[k], 0, 0.17); this.f9(k); this.frisson = 0.5; };
      const tombe = dt => { for (const v of vols) { if (v.t >= 1) continue; v.t = Math.min(1, v.t + dt / 0.62); this.pan.getWorldPosition(_a); _a.y += 0.22; const u = v.t; v.o.position.lerpVectors(v.p, _a, u); v.o.position.y = mix(v.p.y, _a.y, u * u) + Math.sin(u * 3.14) * 0.25; v.o.rotation.x = u * 2.6; v.o.scale.setScalar(mix(v.s, 0.55, u)); if (u >= 1) { v.o.removeFromParent(); dans.push(v.k); this.remplit(dans); audio.noise(0, 0.06, 0.12, 500, 200, 'bandpass'); } } }; let t0 = G.time;
      await G.cinema.play([
        { d: 7.4, fn: (t, c) => { const dt = Math.min(0.05, G.time - t0); t0 = G.time; while (n < 9 && t * 7.4 > 0.45 + n * 0.7) lache(n++); tombe(dt); const o = vols[vols.length - 1]; if (o && me.vis) me.vis.regarde(o.o.position, 0.3); const b = b0 + t * 0.75; this.vise(c, Math.sin(b) * r0, 0.9 + H * 0.06, Math.cos(b) * r0 + (banc ? 0.4 : 0.5), 0, H * 0.46 + 0.35, 0.3); } },
        { d: 5.6, line: L(gal), start: () => { this.f9(null); dans.length = 0; for (let k = 0; k < 9; k++) dans.push(k); for (const o of F) o.removeFromParent(); this.remplit(dans); this.pose(0, zP + 0.9, 0, 9); this.pr.head = 0.22; me.play('idle_breathe_01', 0); if (me.vis) me.vis.sourire(7, 1); audio.sfx('win'); }, foc: true, dof: 1, fn: (t, c) => { if (me.vis && t > 0.4) me.vis.regarde(c.position, 0.3); this.vise(c, mix(0.75, 0.45, t), mix(1.42, 1.5, t), zP + 0.9 + this.cadre(mix(2.05, 1.75, t)), 0, 1.2, zP + 0.9); } },
      ]);
      for (const o of F) o.removeFromParent(); A.cu = jour(); this.dyP = 0; this.garnit(); if (!A.act) { A.act = 1; if (A.don.length > 2) A.don = []; }
    });
    if (G.daily) G.daily.trophy('fruits'); this.voisins(); audio.sfx('pick'); G.banner(L(['Trois voisins t’attendent', 'Three neighbours are waiting']), L(['À chacun le fruit dont il a besoin. Suis les paniers 🧺 sur la carte.', 'To each the fruit they need. Follow the baskets 🧺 on the map.']), true, 5200); save();
  }
  remplit(l) { if (this.tas) { this.pan.remove(this.tas); this.tas.geometry.dispose(); } const P = l.map((k, i) => { const b = i * 2.4, r = 0.035 + 0.026 * Math.sqrt(i) * 1.5; return [this.J['f_' + ORDRE[k]], M4(Math.cos(b) * r, 0.24 + (i > 5 ? 0.05 : 0), Math.sin(b) * r, b * 2, 0.55, 0.9, 0.5 * Math.sin(b * 3))]; }); this.tas = new THREE.Mesh(fusion(P), matiere(this.montre).fr); this.tas.material = MAT.dec; this.pan.add(this.tas); }
  async regarde() {
    const a = this.montre, H = HT[a], G = this.G; if (this.film) return; const f = ORDRE.slice().sort((p, q) => (this.A.x[q] || 0) - (this.A.x[p] || 0))[0], v = FRUITS[f].v, b0 = this.arc(this.cadre(H + 1.8), 1.1, 0.5);
    this.film = true; try { await G.cinema.play([{ d: 8, line: L(total() ? v : gal), fn: (t, c) => { const b = b0 + t * 1.1, r = this.cadre(Math.max(2.2, H * mix(1.15, 0.95, t) + 1.8)); this.vise(c, Math.sin(b) * r, mix(0.8, H * 0.42 + 0.6, ease(t)), Math.cos(b) * r, 0, H * 0.55, 0); } }]); } finally { this.film = false; } if (G.ouvre && G.state === 'play' && !ui.busy) G.ouvre(10);
  }

  // ---------- trois voisins par jour ----------
  voisins() {
    const w = this.G.world, A = this.A, p = this.p; for (const v of this.vois) this.oublie(v); this.vois = []; if (!A.act) return; let sd = (A.n * 7919 + w.id.length * 131 + w.id.charCodeAt(0) * 17) % 2147483646 + 1; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) r();
    JOURS[A.n % JOURS.length].forEach((k, i) => { let q = null; for (let e = 0; e < 26; e++) { const b = (i / 3 + (r() - 0.5) * 0.3) * 6.283 + A.n * 0.7, d = 48 + r() * (e < 14 ? 92 : 150), c = w.roadPoint(p.x + Math.sin(b) * d, p.z + Math.cos(b) * d, 26, r), D = Math.hypot(c.x - p.x, c.z - p.z); if (D > 30 && D < 260 && !this.vois.some(v => Math.hypot(v.x - c.x, v.z - c.z) < 38) && (!w.shore || c.z < w.shoreZ(c.x) - 6)) { q = c; break; } } if (!q) q = w.roadPoint(p.x, p.z, 120, r);
      const v = { i, k, h: HISTOIRES[k], x: q.x, z: q.z, ok: A.don.includes(i), s: null, att: false }; this.vois.push(v); if (v.ok) return; const mk = v.mk = makeMarker(0xf5a623); mk.position.set(q.x, w.groundY(q.x, q.z), q.z); v.ic = makeIcon('🧺', '#f5a623'); v.ic.position.y = 3.4; mk.add(v.ic); this.G.scene.add(mk); });
  }
  async vient(v) { v.att = true; const w = this.G.world, n = w.nodes[w.nearestNode(v.x, v.z)], s = await this.G.crowd.addStatic(v.h.c, v.x, v.z, Math.atan2(n.x - v.x, n.z - v.z), v.h.p || 'idle_look_around_01', v.h.n[0], true); if (this.dead || v.parti) { this.G.crowd.removeStatic(s); return; } v.s = s; v.x = s.x; v.z = s.z; if (v.mk) v.mk.position.set(s.x, w.groundY(s.x, s.z), s.z); }
  oublie(v) { v.parti = true; if (v.mk) this.G.scene.remove(v.mk); v.mk = null; if (v.s) this.G.crowd.removeStatic(v.s); v.s = null; }
  // le choix du fruit : trois images, un indice si on se trompe, jamais de punition
  choisit(h) {
    const l = [h.f, ...h.o]; for (let i = 2; i > 0; i--) { const j = R() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; }
    const box = ui.openModal(`<h3>🧺 ${esc(L(h.n))}</h3><p class="fdit">« ${esc(L(h.t))} »</p><h2>${L(['Quel fruit lui apporter ?', 'Which fruit will you bring?'])}</h2><div class="fch">${l.map(f => `<button data-f="${f}">${image(f, 92)}<b>${esc(L(FRUITS[f].n))}</b><small>${esc(L(FRUITS[f].d))}</small></button>`).join('')}</div><p class="find"></p>`, 'fruits'); let e = 0; audio.sfx('tap');
    return new Promise(res => box.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { if (b.dataset.f !== h.f) { e++; b.classList.add('non'); b.disabled = true; audio.beep(220, 0, 0.16, 0.08); box.querySelector('.find').textContent = '💡 ' + L(h.i); return; } b.classList.add('oui'); box.querySelectorAll('button').forEach(q => { q.disabled = true; }); [659.3, 784, 1046.5].forEach((f, i) => audio.bell(f, i * 0.09, 0.14)); setTimeout(() => { ui.closeModal(); res(e === 0); }, 900); }));
  }
  async voisin(v) {
    const G = this.G, h = v.h, A = this.A, F = FRUITS[h.f], pl = G.player, moi = S.name || L(['Moi', 'Me']), nom = L(h.n); if (v.occ || v.ok || !v.s) return; v.occ = true; const s = v.s, r = s.ch.root;
    if (G.banner.cache) G.banner.cache(); try {
      await ui.say(nom, L(h.t)); const bon = await this.choisit(h); await ui.say(moi, L(h.a)); s.ch.play(h.x === 'fete' ? 'cheer_01' : 'gestic_listen_accept_01', 0.3); if (s.ch.vis) s.ch.vis.sourire(12, 1); if (h.x === 'fete') this.fete(v); await ui.say(nom, L(h.r));
      v.ok = true; A.don.push(v.i); A.h[v.k] = Math.max(A.h[v.k] || 0, bon ? 2 : 1); if (v.mk) { G.scene.remove(v.mk); v.mk = null; } s.ch.play(h.x === 'fete' ? 'dancing_neutral' : 'claphands_01', 0.4); s.base = 'idle_breathe_01'; G.light.burst(r.position.x, r.position.z, 90, 1.6); this.seve('f:' + h.f); G.reward({ love: 3, wisdom: bon ? 2 : 1 });
      const n = A.don.length; await ui.modal(`<div class="fcarte" style="--fc:${F.c}">${image(h.f, 120)}<h2>${esc(L(F.n))}</h2><div class="scripture">${esc(L(h.v))}</div><p class="fpl">+4 ${esc(L(F.n))}${bon ? ` · ✨ ${L(['trouvé du premier coup', 'found first time'])}` : ''}</p></div>`, [n < 3 ? L([`Continuer (${n} / 3)`, `Continue (${n} / 3)`]) : L(['Amen !', 'Amen!'])]);
      if (n >= 3) this.finit(); setTimeout(() => { if (!this.dead) this.oublie(v); }, 26000); save();
    } finally { v.occ = false; }
  }
  // trois cœurs servis : le quartier brille, et demain il y en aura d'autres
  finit() { const G = this.G, A = this.A, pp = G.player.pos; A.act = 0; A.n++; A.don = []; G.light.add(G.light.at(pp.x, pp.z), 9); G.reward({ faith: 4, love: 4 }, true); audio.sfx('grade'); const c = Object.keys(A.h).length; G.banner(L(['Trois cœurs servis !', 'Three hearts served!']), L([`Carnet des voisins : ${c} / 27 · demain, trois autres t’attendront`, `Neighbours’ notebook: ${c} / 27 · tomorrow three more will be waiting`]), true, 5200); if (G.daily) { G.daily.trophy('coeurs'); if (c >= 27) G.daily.trophy('carnet'); } if (G.social) G.social.post('fruits'); }
  // anniversaire : les passants accourent et dansent
  fete(v) { const G = this.G, w = G.world, q = v.s.ch.root.position, l = G.crowd.peds.slice().sort((a, b) => a.ch.root.position.distanceTo(q) - b.ch.root.position.distanceTo(q)).slice(0, 7); l.forEach((p, i) => { const b = i / l.length * 6.283, t = w.freeNear(q.x + Math.sin(b) * 2.7, q.z + Math.cos(b) * 2.7, 0.45), o = p.ch.root.position; if (o.distanceTo(q) > 16) { const d = w.freeNear(q.x + Math.sin(b) * 9, q.z + Math.cos(b) * 9, 0.45); o.set(d.x, w.groundY(d.x, d.z), d.z); } p.goto = { x: t.x, z: t.z, fx: q.x, fz: q.z, anim: ['claphands_01', 'dancing_neutral', 'cheer_01'][i % 3] }; }); G.light.burst(q.x, q.z, 220, 2); audio.sfx('win'); setTimeout(() => l.forEach(p => { p.goto = null; p.ch.play('walk_neutral', 0.3, p.speed / 1.35); }), 19000); }

  // ---------- page du téléphone ----------
  html(sel) {
    const A = this.A, a = A.age, T = total(), j = jour(), nx = PALIER[a + 1], f = sel || ORDRE.slice().sort((p, q) => (A.x[q] || 0) - (A.x[p] || 0))[0], F = FRUITS[f], l = niveau(f), x = A.x[f] || 0, H = Object.keys(A.h).map(Number), don = A.act ? A.don.length : A.cu === j ? 3 : 0, pas3 = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✔' : '○'} ${t}</span>`;
    return `<div class="arb"><div class="arbim"><img src="assets/ui/arbre${a}.webp" alt=""><div><b>${esc(L(AGES[a]))}</b><small>${nx ? L([`${T} niveaux sur ${nx} pour grandir encore`, `${T} of ${nx} levels to grow again`]) : L(['Il a atteint sa pleine taille', 'It has reached its full height'])}</small></div></div>
      <div class="arbj">${pas3(A.eau === j, L(['Arroser', 'Water']))}${pas3(A.cu === j, L(['Cueillir', 'Pick']))}${pas3(don > 2, `${L(['Voisins', 'Neighbours'])} ${don}/3`)}</div>${this.pret ? `<button class="big gold" data-gp style="text-align:center;width:100%">📍 ${L(['Aller à mon arbre', 'Go to my tree'])}</button>` : ''}
      <div class="fgr">${ORDRE.map(k => { const n = niveau(k); return `<button data-fr="${k}" class="${k === f ? 'sel' : ''} ${(A.x[k] || 0) < 1 ? 'zero' : ''}">${image(k, 62)}<b>${esc(L(FRUITS[k].n))}</b><u>${[1, 2, 3, 4, 5].map(i => `<s class="${i <= n ? 'on' : ''}"></s>`).join('')}</u></button>`; }).join('')}</div>
      <div class="fdet" style="--fc:${F.c}"><h2>${esc(L(F.n))}</h2><p>${esc(L(F.d))}</p><div class="meter big"><div style="width:${l > 4 ? 100 : (x - SEUIL[l]) / (SEUIL[l + 1] - SEUIL[l]) * 100}%;background:${F.c}"></div></div><p class="fp">${L(['Niveau', 'Level'])} ${l}${l < 5 ? ` · ${Math.floor(x)} / ${SEUIL[l + 1]}` : ''}</p><p>🌱 <b>${L(['Il grandit avec', 'It grows with'])}</b> : ${esc(L(F.s))}.</p>${l ? `<p>🎁 ${esc(L(F.don(l)))}</p>` : ''}${l < 5 ? `<p class="fn">${L(['Niveau suivant', 'Next level'])} : ${esc(L(F.don(l + 1)))}</p>` : ''}<div class="scripture">${esc(L(F.v))}</div></div>
      <h3>📔 ${L(['Carnet des voisins', 'Neighbours’ notebook'])} — ${H.length} / 27</h3>${H.length ? `<div class="list">${H.reverse().map(i => { const h = HISTOIRES[i]; return `<div class="item carn">${image(h.f, 44)}<div><b>${esc(L(h.n))}${A.h[i] > 1 ? ' ✨' : ''}</b><small>${esc(L(h.v))}</small></div></div>`; }).join('')}</div>` : `<p class="fn">${L(['Chaque voisin que tu aides laisse ici sa page, avec un verset.', 'Every neighbour you help leaves a page here, with a verse.'])}</p>`}</div>`;
  }
  bind(box, close) {
    const g = box.querySelector('[data-gp]'); if (g) g.onclick = () => { this.G.gpsTarget = { x: this.p.x, z: this.p.z, label: `🌳 ${L(X.nom)}` }; close(); };
    box.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { const c = box.querySelector('.phbody') || box, y = c.scrollTop; audio.sfx('tap'); box.querySelector('.arb').outerHTML = this.html(b.dataset.fr); this.bind(box, close); c.scrollTop = y; });
  }

  // ---------- à chaque image ----------
  update(dt, playing) {
    const G = this.G, pl = G.player, pp = pl.pos, A = this.A; this.t += dt; if (this.ppT > 0 && playing && !G.cinema.shot && !(G.mer && G.mer.peche_)) { this.ppT -= dt; if (this.ppT <= 0) this.pop(); }
    if (this.saison && playing && !ui.busy) { const f = FRUITS[this.saison]; this.saison = null; ui.toast(L([`🌳 ${f.n[0]} : un fruit mûrit en sa saison. Aujourd’hui il poussera plus lentement — essaie un autre fruit !`, `🌳 ${f.n[1]}: fruit ripens in its season. It will grow more slowly today — try another fruit!`]), true, 6500); }
    if (!this.pret) return; const p = this.p, cam = G.cam.position, dc = Math.hypot(cam.x - p.x, cam.z - p.z), d = Math.hypot(pp.x - p.x, pp.z - p.z), g = this.g; g.visible = dc < (this.lum ? 210 : 420); if (g.visible) {
      this.niv(this.lum ? !(this.film && dc < 14) : dc > (G.quality === 'high' ? 60 : 26)); this.dec.visible = this.cal.visible = this.pan.visible = dc < 130 || !!this.main; if (this.fru) this.fru.visible = dc < 150; this.halo.material.opacity = clamp((G.night || 0) * 0.5, 0, 0.5);
      const m = this.sol.material, w = this.mouille; m.color.setRGB(mix(0.275, 0.105, w), mix(0.145, 0.05, w), mix(0.085, 0.026, w)); m.roughness = mix(0.95, 0.74, w); let s = 1, sy = 1; if (this.pousse) { const q = this.pousse; q.t += dt; const u = Math.min(1, q.t / 2.6), e = 1 - Math.pow(1 - u, 3) * Math.cos(u * 7.5); sy = mix(q.k, 1, e); s = mix(q.k * 0.7, 1, e * (0.55 + 0.45 * u)); if (u >= 1) this.pousse = null; } if (this.frisson > 0) { this.frisson -= dt; const f = Math.max(0, this.frisson) * 0.012; s *= 1 + Math.sin(this.t * 26) * f; sy *= 1 + Math.sin(this.t * 31 + 1) * f; } this.arb.scale.set(s, sy, s);
    }
    if (this.main) { const c = pl.ch, a = c.bone('Bip01_L_Hand').getWorldPosition(_a), b = c.bone('Bip01_R_Hand').getWorldPosition(_b), h = c.root.rotation.y, o = this.main; o.position.copy(a).add(b).multiplyScalar(0.5); o.position.x += Math.sin(h) * 0.07; o.position.z += Math.cos(h) * 0.07; o.position.y += (this.dyP || -0.06); o.rotation.set(this.pr.inc, h + (o === this.cal ? Math.PI : 0), 0, 'YXZ'); if (o === this.cal) o.rotation.x = -this.pr.inc; }
    // le tronc et le banc arrêtent les passants et les véhicules
    if (!this.film && d < 6) { const v = pl.vehicle, r = v ? v.radius + 1.5 : A.age > 1 ? 1.62 : 0.5, q = v ? v.pos : pp; if (d < r && d > 0.01 && !(v && v.mer)) { q.x = p.x + (q.x - p.x) / d * r; q.z = p.z + (q.z - p.z) / d * r; if (v) v.speed *= 0.4; } }
    for (const v of this.vois) { if (v.ok && !v.s) continue; const e = Math.hypot(v.x - pp.x, v.z - pp.z); if (!v.att && e < 110) this.vient(v).catch(x => console.error(x)); if (v.mk) { v.mk.visible = e < 260 && !v.occ; v.mk.userData.dia.rotation.y += dt * 2; if (v.ic) scaleIcon(v.ic, G.cam); } if (v.s && !v.ok && e < 12) v.s.ch.root.rotation.y += Math.atan2(Math.sin(Math.atan2(pp.x - v.x, pp.z - v.z) - v.s.ch.root.rotation.y), Math.cos(Math.atan2(pp.x - v.x, pp.z - v.z) - v.s.ch.root.rotation.y)) * Math.min(1, dt * 3); }
    if (!playing || ui.busy || this.film || G.missions.active || G.act.active || pl.vehicle || pl.fige) return;
    if (!A.vu && (S.playT || 0) > 95) { A.vu = 1; ui.toast(L(['🌳 Un jeune arbre t’attend près de ta maison. Arrose-le : il portera les neuf fruits de l’Esprit. (Icône 🌳 sur la carte)', '🌳 A young tree is waiting near your home. Water it: it will bear the nine fruits of the Spirit. (🌳 icon on the map)']), true, 9000); save(); }
    if (d < 13 && A.na && this.vrai > A.age && !G.cinema.active && !this.vis) { this.vis = true; this.scene(() => this.grandit()).finally(() => { this.vis = false; }); }
  }
  dispose() { this.dead = true; for (const v of this.vois) this.oublie(v); this.vois = []; if (this.g) { this.G.scene.remove(this.g); this.dec.geometry.dispose(); this.G.scene.remove(this.eau.o); this.eau.g.dispose(); if (this.fru) this.fru.geometry.dispose(); this.halo.geometry.dispose(); } if (this.film && this.G.player) { this.G.player.fige = this.G.player.tenu = false; } if (this.main) this.main.removeFromParent(); this.pret = false; this.f9(null); }
}
