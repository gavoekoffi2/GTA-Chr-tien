// Villes réelles : le plan (rues, bâtiments, côte) vient d'OpenStreetMap © les contributeurs d'OpenStreetMap (ODbL).
import * as THREE from 'three';
import { souffle, rythme } from './reseau.js';
import { S, L } from './state.js';
import { facadeTex, shopTex, wallTex } from './facades.js';
import { ptex, ground, wall, aged, wear, terre, piste, toit } from './surface.js';
import { Eau, eauVide, profil } from './eau.js';
import { Terrain, lots } from './terrain.js';
import { Forest } from './nature.js';
import { Detail } from './detail.js';
import { Rue } from './rue.js';
import { decorate } from './citylife.js';
import { preloadLandmarks, plansMonuments, placeLandmarks, clearZones } from './landmarks.js';
import { Stade } from './stade.js';
import { chercheEglise, batirEglise, batirContour } from './eglise.js';

export const WIDTH = [14, 11, 9, 7, 4.5, 2.5];
export const CITIES = {
  lome: { name: 'Lomé', country: ['Togo', 'Togo'], water: 'ocean', ground: 'laterite', tree: 'palm', en: false,
    walls: ['#e6d2a6', '#d5b48e', '#efe7d6', '#b7c5ac', '#dcb7a0', '#b7c4ce', '#c79c80'], taxi: 0xf2c200, motos: 6, grade: 0, landmark: ["Monument de l'Indépendance", 'Independence Monument'] },
  cotonou: { name: 'Cotonou', country: ['Bénin', 'Benin'], water: 'ocean', ground: 'laterite', tree: 'palm', en: false,
    walls: ['#f0dcb0', '#e8c79a', '#d6e2d0', '#f3ead8', '#e0b99a'], taxi: 0xf2c200, motos: 8, grade: 2, landmark: ["Place de l'Étoile Rouge", 'Red Star Square'] },
  accra: { name: 'Accra', country: ['Ghana', 'Ghana'], water: 'ocean', ground: 'laterite', tree: 'palm', en: true,
    walls: ['#f2e3c3', '#e2c9a3', '#d3dbe6', '#efd9c9', '#cfe0cf'], taxi: 0xf28c00, motos: 3, grade: 3, landmark: ["Place de l'Indépendance", 'Independence Square'] },
  abidjan: { name: 'Abidjan', country: ["Côte d'Ivoire", "Côte d'Ivoire"], water: 'lagoon', ground: 'concrete', tree: 'palm', en: false,
    walls: ['#f4efe4', '#dfe5ea', '#e9d6b8', '#d9c7b0', '#e6e0d2'], taxi: 0xe8641b, motos: 2, grade: 4, landmark: ['Cathédrale Saint-Paul', "St Paul's Cathedral"] },
  lagos: { name: 'Lagos', country: ['Nigeria', 'Nigeria'], water: 'lagoon', ground: 'concrete', tree: 'palm', en: true,
    walls: ['#efe6d2', '#d8d2c4', '#e4cfae', '#cdd9e2', '#e9ddc9'], taxi: 0xf2c200, motos: 5, grade: 5, landmark: ['Place Tinubu', 'Tinubu Square'] },
  paris: { name: 'Paris', country: ['France', 'France'], water: 'river', riverW: 130, ground: 'pave', tree: 'leaf', en: false, style: 'haussmann',
    walls: ['#e9e0cc', '#e2d8c2', '#ece5d5', '#ddd2bb'], taxi: 0x202020, motos: 1, grade: 6, landmark: ['Tour Eiffel', 'Eiffel Tower'] },
  london: { name: ['Londres', 'London'], country: ['Royaume-Uni', 'United Kingdom'], water: 'river', riverW: 230, ground: 'pave', tree: 'leaf', en: true, style: 'brick', left: true,
    walls: ['#b9a48c', '#a8927a', '#c9b79e', '#9c8a78'], taxi: 0x111111, motos: 1, grade: 6, landmark: ['Big Ben', 'Big Ben'] },
};

export function rng32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---- Géométrie groupée par matériau ----
class Bucket {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const k = this.p.length / 3;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let q = 0; q < 4; q++) this.n.push(nx, ny, nz);
    this.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  top(x0, z0, x1, z1, y, s = 4) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], x0 / s, z1 / s, x1 / s, z0 / s); }
  sides(x0, y0, z0, x1, y1, z1, su = 4, sv = 4, uo = 0) {
    const w = (x1 - x0) / su, d = (z1 - z0) / su, h = (y1 - y0) / sv;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], uo, 0, uo + w, h);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], uo, 0, uo + w, h);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], uo, 0, uo + d, h);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], uo, 0, uo + d, h);
  }
  box(x0, y0, z0, x1, y1, z1, su = 4, sv = 4) { this.sides(x0, y0, z0, x1, y1, z1, su, sv); this.top(x0, z0, x1, z1, y1, su); }
  hip(x0, z0, x1, z1, y, h, s = 2.5) {
    const zc = (z0 + z1) / 2, ins = Math.min((z1 - z0) / 2, (x1 - x0) / 2 - 0.01), r0 = [x0 + ins, y + h, zc], r1 = [x1 - ins, y + h, zc];
    const sl = Math.hypot(h, (z1 - z0) / 2) / s, w = (x1 - x0) / s;
    this.quad([x0, y, z1], [x1, y, z1], r1, r0, 0, 0, w, sl);
    this.quad([x1, y, z0], [x0, y, z0], r0, r1, 0, 0, w, sl);
    this.quad([x1, y, z1], [x1, y, z0], r1, r1, 0, 0, (z1 - z0) / s, sl);
    this.quad([x0, y, z0], [x0, y, z1], r0, r0, 0, 0, (z1 - z0) / s, sl);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
  }
}

// ---- Textures dessinées (façades, boutiques, panneaux) ----
function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

const SHOPS_FR = ['BOUTIQUE DIVINE GRÂCE', 'ALIMENTATION EL-SHADDAÏ', 'COIFFURE LA BÉNÉDICTION', 'PHARMACIE DE LA PAIX', 'CAFÉTÉRIA EBEN-EZER', 'QUINCAILLERIE DIEU DONNE', 'COUTURE EMMANUEL', 'TÉLÉPHONES SHALOM', 'BOULANGERIE LA MANNE', 'LIBRAIRIE LA BONNE SEMENCE', 'RESTAURANT CHEZ MAMAN', 'PRESSING LA COLOMBE'];
const SHOPS_EN = ["GOD'S TIME PROVISIONS", 'BLESSED HANDS SALON', 'PEACE PHARMACY', 'EBENEZER CHOP BAR', 'GRACE FASHION HOUSE', 'SHALOM PHONES', 'MANNA BAKERY', 'GOOD SEED BOOKSHOP', 'FAVOUR ELECTRICALS', "MAMA'S KITCHEN", 'DOVE LAUNDRY', 'HOPE HARDWARE'];
function fit(g, text, maxW, fs, weight = 'bold', font = 'Arial') { g.font = `${weight} ${fs}px ${font}`; const w = g.measureText(text).width; if (w > maxW && fs > 8) { fs -= Math.max(0, Math.floor(fs - Math.max(8, fs * maxW / w)) - 1); g.font = `${weight} ${fs}px ${font}`; } while (g.measureText(text).width > maxW && fs > 8) { fs--; g.font = `${weight} ${fs}px ${font}`; } }
export function signTexture(lines, { w = 512, h = 128, bg = '#124b8a', fg = '#fff', border = '#fff' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines], lh = (h - 24) / arr.length;
  arr.forEach((t, i) => { fit(g, t, w - 60, Math.min(lh * 0.78, i === 0 ? 64 : 44), i === 0 ? 'bold' : 'normal'); g.fillText(t, w / 2, 12 + lh * (i + 0.5)); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const BILLBOARDS = [
  [['« Je suis la lumière du monde »', 'Jean 8:12'], ['"I am the light of the world"', 'John 8:12']],
  [['Dieu est amour', '1 Jean 4:8'], ['God is love', '1 John 4:8']],
  [['« Venez à moi, vous tous qui êtes fatigués »', 'Matthieu 11:28'], ['"Come unto me, all ye that labour"', 'Matthew 11:28']],
  [["L'Éternel est mon berger", 'Psaume 23:1'], ['The LORD is my shepherd', 'Psalm 23:1']],
  [['Priez sans cesse', '1 Thessaloniciens 5:17'], ['Pray without ceasing', '1 Thessalonians 5:17']],
  [['Aimez-vous les uns les autres', 'Jean 13:34'], ['Love one another', 'John 13:34']],
  [['Tout est possible à celui qui croit', 'Marc 9:23'], ['All things are possible to him that believeth', 'Mark 9:23']],
  [['Jésus-Christ est le même hier, aujourd’hui, et éternellement', 'Hébreux 13:8'], ['Jesus Christ the same yesterday, and to day, and for ever', 'Hebrews 13:8']],
];


// --- compléments de géométrie ---
Bucket.prototype.tri = function (a, b, c, s = 6) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
  if (ny < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
  const l = Math.hypot(nx, ny, nz) || 1, k = this.p.length / 3;
  this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let q = 0; q < 3; q++) this.n.push(nx / l, ny / l, nz / l);
  this.u.push(a[0] / s, a[2] / s, b[0] / s, b[2] / s, c[0] / s, c[2] / s); this.i.push(k, k + 1, k + 2);
};
Bucket.prototype.up = function (a, b, c, d, s = 6) { this.tri(a, b, c, s); this.tri(a, c, d, s); };
Bucket.prototype.poly = function (pts, y, s = 6) { // pts : [x,z,x,z…]
  const c = []; for (let i = 0; i < pts.length; i += 2) c.push(new THREE.Vector2(pts[i], pts[i + 1]));
  for (const f of THREE.ShapeUtils.triangulateShape(c, [])) this.tri([c[f[0]].x, y, c[f[0]].y], [c[f[1]].x, y, c[f[1]].y], [c[f[2]].x, y, c[f[2]].y], s);
};
Bucket.prototype.ribbon = function (ax, az, bx, bz, w, y, s = 6) {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
  this.up([ax - nx, y, az - nz], [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], s);
};
const CELL = 24;
const cle = (i, j) => i * 8192 + j, key = (x, z) => cle(Math.floor(x / CELL), Math.floor(z / CELL)); // case du plan : un nombre, bien plus rapide qu'un texte
function pip(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; } return c; }

// anneau de points décalé vers l'extérieur du bâtiment (même sens que les façades)
function outset(p, d) {
  const n = p.length / 2, out = []; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, N = (i1, i2) => { const dx = p[i1 * 2] - p[i2 * 2], dz = p[i1 * 2 + 1] - p[i2 * 2 + 1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }, n1 = N(a, i), n2 = N(i, b); let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const k = Math.max(0.35, (mx * mx + mz * mz) / 2); out.push(p[i * 2] + mx / k * d, p[i * 2 + 1] + mz / k * d); } return out;
}
let _ao, _wear = {};
function aoMat() { // ombre de contact au pied des murs
  if (_ao) return _ao; const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(0.25, 'rgba(0,0,0,.34)'); gr.addColorStop(0.6, 'rgba(0,0,0,.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  return _ao = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
}
function wearMat(w) { // bords de chaussée ensablés, traces de roues, gouttes d'huile
  const gr = w.afr ? 'laterite' : w.cfg.ground, mk = t => wear(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ptex(gr === 'laterite' ? 'laterite_d' : 'sand_d', true), w.afr ? w : null, w.q !== 'low');
  if (_wear[gr]) return mk(_wear[gr]); const W = 256, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng32(5), dust = gr === 'laterite' ? '156,98,62' : '122,114,100';
  for (const x of [0.2, 0.36, 0.64, 0.8]) for (let y = 0; y < H; y += 8) { const c = (x + Math.sin(y / H * 6.283) * 0.012) * W, w = 15 + r() * 6, gl = g.createLinearGradient(c - w, 0, c + w, 0); gl.addColorStop(0, 'rgba(14,13,12,0)'); gl.addColorStop(0.5, `rgba(14,13,12,${0.2 + r() * 0.1})`); gl.addColorStop(1, 'rgba(14,13,12,0)'); g.fillStyle = gl; g.fillRect(c - w, y, w * 2, 8); }
  for (let k = 0; k < 34; k++) { const x = (r() < 0.5 ? 0.28 : 0.72) * W + (r() - 0.5) * 34, y = r() * H; for (let j = 0, m = 3 + r() * 7; j < m; j++) { const s = 0.5 + r() * r() * 2.4; g.fillStyle = `rgba(10,9,8,${0.07 + r() * 0.16})`; g.beginPath(); g.ellipse(x + (r() - 0.5) * 9, y + (r() - 0.5) * 30, s, s * (1.6 + r() * 2), 0, 0, 7); g.fill(); } }
  for (const side of [0, 1]) for (let y = 0; y < H; y += 2) { const t = y / H * 6.283, w = (0.075 + 0.03 * Math.sin(t * 2) + 0.02 * Math.sin(t * 5 + side) + r() * 0.02) * W, gl = g.createLinearGradient(side ? W : 0, 0, side ? W - w * 1.7 : w * 1.7, 0); gl.addColorStop(0, `rgba(${dust},.92)`); gl.addColorStop(0.45, `rgba(${dust},.6)`); gl.addColorStop(1, `rgba(${dust},0)`); g.fillStyle = gl; g.fillRect(side ? W - w * 1.7 : 0, y, w * 1.7, 2); }
  for (let k = 0; k < 2600; k++) { const e = Math.pow(r(), 3) * 0.24, x = (r() < 0.5 ? e : 1 - e) * W; g.fillStyle = `rgba(${dust},${0.2 + r() * 0.5})`; g.fillRect(x, r() * H, 1 + r() * 2, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return mk(_wear[gr] = t);
}
// bande au sol : u en travers, v le long
Bucket.prototype.fan = function (x, z, r, y) { for (let k = 0; k < 10; k++) { const a = k * 0.6283, b = a + 0.6283; this.tri([x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], 6); const N = this.u.length; this.u[N - 6] = 0; this.u[N - 4] = 1; this.u[N - 2] = 1; } };
Bucket.prototype.strip = function (ax, az, bx, bz, w, y, k = 12, u0 = 0, u1 = 1) { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, v0 = ((ax * 0.7 + az * 1.3) / k) % 1; this.quad([ax + nx, y, az + nz], [ax - nx, y, az - nz], [bx - nx, y, bz - nz], [bx + nx, y, bz + nz], u0, v0, u1, v0 + l / k); const N = this.n.length; if (this.n[N - 2] < 0) { for (let q = 1; q <= 12; q++) this.n[N - q] *= -1; const I = this.i.length, t = this.i.splice(I - 6, 6); this.i.push(t[0], t[2], t[1], t[3], t[5], t[4]); } };
// pan de toit : ondulations dans le sens de la pente
Bucket.prototype.slope = function (a, b, c, d, s = 2.4) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...e) || 1, u = e.map(v => v / l), uv = p => { const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], U = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; return [U / s, Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - U * U)) / s]; }; for (const T of d ? [[a, b, c], [a, c, d]] : [[a, b, c]]) { this.tri(T[0], T[1], T[2], s); const k = this.p.length / 3 - 3; for (let q = 0; q < 3; q++) { const w = uv([this.p[(k + q) * 3], this.p[(k + q) * 3 + 1], this.p[(k + q) * 3 + 2]]); this.u[(k + q) * 2] = w[0]; this.u[(k + q) * 2 + 1] = w[1]; } } };

// plan de la ville : demandé en tout premier, la construction commence dès qu'il est là
const plans = {}; export const plan = id => plans[id] || (plans[id] = fetch(`assets/cities/${id}.json`).then(r => r.json()));

export class World {
  static async create(scene, cityId, quality, modeles, suivi = () => {}) { // `modeles` : véhicules, plantes et mobilier, encore en téléchargement pendant que les rues et les maisons se construisent
    const p = plan(cityId); delete plans[cityId]; const data = await p, monuments = preloadLandmarks(cityId);
    const w = new World(scene, cityId, quality, data, plansMonuments(cityId)), g = w.build(); w.modeles = Promise.all([monuments, modeles]).then(([m]) => { w.models = m; }); w.modeles.catch(() => {}); let t = performance.now(), r;
    while (!(r = g.next()).done) { const v = r.value; if (v && v.then) { await v; t = performance.now(); } else if (performance.now() - t > rythme.ms) { suivi(w.part || 0, w); await souffle(); t = performance.now(); } } // la ville se construit par petits morceaux : l'écran répond toujours
    return w;
  }
  constructor(scene, cityId, quality, data, models = []) {
    this.scene = scene; this.id = cityId; this.cfg = CITIES[cityId]; this.q = quality; this.data = data; this.models = models; this.clear = clearZones(cityId);
    this.group = new THREE.Group(); scene.add(this.group);
    this.rng = rng32(cityId.length * 977 + 5);
    this.buckets = {}; this.mats = {}; this.segGrid = new Map(); this.polyGrid = new Map();
    this.pois = {}; this.ronds = []; this.nightMats = []; this.walls = []; this.inst = { palm: [], tree: [], lamp: [], bench: [], stall: [], tank: [], rebar: [], fer: [], tas: [], bloc: [], but: [] }; this.afr = !this.cfg.style; this.terU = { zTer: { value: null }, zTo: { value: new THREE.Vector4() }, zVert: { value: 0.5 } }; this.eauU = eauVide(); this.rue = new Rue(this); this.eau = new Eau(this);
    const e = data.ext; this.ext = { x0: e[0], z0: e[1], x1: e[2], z1: e[3] };
    this.bounds = { x0: e[0] + 60, z0: e[1] + 60, x1: e[2] - 60, z1: e[3] - 60 };
  }
  cityName() { return L(this.cfg.name); }
  T(fr, en) { return this.cfg.en ? en : fr; }

  mat(k) {
    if (this.mats[k]) return this.mats[k];
    const [type, arg] = k.split(':'); let m;
    const q = this.q, col = (r, g = r, b = r) => new THREE.Color(r, g, b), PH = { asphalt: 1, laterite: 1, sand: 1, pave: 1, concrete: 1, plaster: 1, tin: 1, grass: 1 };
    const std = (name, o = {}) => new THREE.MeshStandardMaterial({ map: ptex(name + '_d', true), normalMap: ptex(name + '_n'), roughness: PH[name] ? 1 : 0.95, ...(PH[name] && q !== 'low' ? { roughnessMap: ptex(name + '_a'), aoMap: ptex(name + '_a') } : {}), ...o });
    const tint = (hex, g) => new THREE.Color(hex).multiplyScalar(g), rich = q !== 'low';
    if (type === 'tex') {
      if (arg === 'terre') { m = std('laterite'); terre(m, this, { hq: rich }); return this.mats[k] = m; }
      if (arg === 'sentier' || (arg === 'sandroad' && this.afr)) { m = std('sand', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: arg === 'sentier' ? -0.5 : -1, polygonOffsetUnits: -1, aoMap: null, ...(rich ? {} : { normalMap: null }) }); piste(m, this, { hq: rich, fin: arg === 'sentier' }); return this.mats[k] = m; }
      if (arg === 'sandroad') { m = std('sand', { color: col(1.5, 1.3, 1.12), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, aoMap: null }); if (rich) ground(m, { road: 1, map2: ptex('sand2_d', true), k2: 0.5, g2: 0.8 }); else m.map = ptex('sand_d', true); return this.mats[k] = m; }
      const G = { asphalt: [col(0.62, 0.61, 0.6), { hard: 1, map2: 'asphalt2_d', k2: 0.5, g2: 1.25 }], pave: [col(1.95, 1.9, 1.85), { hard: 1 }], laterite: [col(1.25, 1.12, 1.02), { map2: 'laterite2_d', k2: 0.42, g2: 1.15, map3: 'grass_d' }], sand: [col(1.5, 1.42, 1.3), { map2: 'sand2_d', k2: 0.5, g2: 0.8 }], grass: [col(1.7, 2.3, 1.5), {}] }[arg];
      if (G) { m = std(arg, { color: G[0] }); if (rich) { const o = { ...G[1] }; for (const z of ['map2', 'map3']) if (o[z]) o[z] = ptex(o[z], true); ground(m, o); } }
      else if (arg === 'toit') { m = std('concrete', { color: col(1.25, 1.21, 1.14), ...(rich ? {} : { normalMap: null }) }); toit(m, rich); }
      else { m = std(arg, arg === 'concrete' ? { color: col(1.25) } : {}); if (rich) aged(m, 0.8); }
    }
    else if (type === 'plaster') { m = std('plaster', { color: tint(arg, 2.3) }); if (rich) aged(m); }
    else if (type === 'tin') { m = std('tin', { color: tint(arg, 3.4), roughness: 0.8, metalness: 0.35, side: THREE.DoubleSide }); if (rich) aged(m, 1); }
    else if (type === 'flat') { m = new THREE.MeshStandardMaterial({ color: arg, roughness: 0.8 }); if (rich) aged(m, 0.5); }
    else if (type === 'metal') m = new THREE.MeshStandardMaterial({ color: arg, roughness: 0.4, metalness: 0.8 });
    else if (type === 'facade' || type === 'shop') {
      const [style, color] = arg.split('|'), shop = type === 'shop';
      const res = q === 'high' ? 1024 : 512, t = shop ? shopTex(color, this.cfg.en ? SHOPS_EN : SHOPS_FR, this.rng, res * (q === 'low' ? 1 : 2)) : facadeTex(style, color, this.rng, res, rich);
      m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emap, emissive: 0xffffff, emissiveIntensity: 0, normalMap: t.nmap, roughnessMap: t.rmap, metalnessMap: t.rmap, roughness: 1, metalness: 1, envMapIntensity: 1.5 });
      m.userData.layout = t.layout; if (rich) wall(m, { recess: q === 'high', glass: style === 'glass', w: shop ? 16 : 12.8, h: shop ? 3.8 : 12.4, color: color === 'x' ? '#a49d93' : color });
      this.nightMats.push(m);
    }
    else if (type === 'wall') { const t = wallTex(arg, this.rng, !this.cfg.en); m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nmap, roughness: 0.93 }); if (rich) aged(m); }
    else if (type === 'ao') m = aoMat(); else if (type === 'wear') m = wearMat(this);
    this.mats[k] = m; return m;
  }
  bk(k, x, z) { this.mat(k); const kk = x === undefined ? k : k + '@' + Math.floor(x / 420) + ',' + Math.floor(z / 420); if (!this.buckets[kk]) this.buckets[kk] = new Bucket(); return this.buckets[kk]; }
  addSeg(x1, z1, x2, z2) {
    const s = [x1, z1, x2, z2], a = Math.floor(Math.min(x1, x2) / CELL), b = Math.floor(Math.max(x1, x2) / CELL), c = Math.floor(Math.min(z1, z2) / CELL), d = Math.floor(Math.max(z1, z2) / CELL);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = cle(i, j); let l = this.segGrid.get(k); if (!l) this.segGrid.set(k, l = []); l.push(s); }
  }
  addPoly(p) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); const j = (i + 2) % p.length; this.addSeg(p[i], p[i + 1], p[j], p[j + 1]); }
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = cle(i, j); let l = this.polyGrid.get(k); if (!l) this.polyGrid.set(k, l = []); l.push(p); }
  }
  collide(x0, z0, x1, z1) { this.addPoly([x0, z0, x1, z0, x1, z1, x0, z1]); }
  sign(lines, x, y, z, w, h, ry = 0, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({ map: signTexture(lines, opts), roughness: 0.6 });
    const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); b.rotation.y = Math.PI; b.position.z = -0.06; f.position.z = 0.03;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.06), this.mat('metal:#4a4f55')); mid.position.z = -0.015;
    g.add(f, b, mid); g.position.set(x, y, z); g.rotation.y = ry; this.group.add(g); return g;
  }
  board(lines, x, z, ry, w = 8, h = 1.6, y = 4.2, opts = {}) { // panneau sur deux poteaux
    this.sign(lines, x, y, z, w, h, ry, opts);
    const c = Math.cos(ry), s = Math.sin(ry), m = this.mat('metal:#4a4f55');
    for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, y, 6), m); p.position.set(x + c * k * (w / 2 - 0.2), y / 2, z - s * k * (w / 2 - 0.2)); p.castShadow = true; this.group.add(p); }
  }

  // petit ensemble construit en coordonnées locales puis posé et tourné dans la ville
  local(x, z, ry, fn) { const B = {}, bk = k => { this.mat(k); return B[k] || (B[k] = new Bucket()); }; fn(bk); const g = new THREE.Group(); for (const k in B) g.add(B[k].mesh(this.mats[k])); g.position.set(x, 0, z); g.rotation.y = ry; this.group.add(g); return g; }
  // point au bord de la rue la plus proche (pour garer un véhicule) et direction de la rue
  roadside(x, z, along = 4, inset = -0.9) {
    const n = this.nodes[this.nearestMain(x, z)]; let e = null, el = 0; for (const q of n.adj) { if (q.cls > 3) continue; const m = this.nodes[q.to], l = Math.hypot(m.x - n.x, m.z - n.z); if (l > el) { el = l; e = q; } } if (!e) { e = n.adj[0]; el = 1; }
    const m = this.nodes[e.to], l = el || 1, dx = (m.x - n.x) / l, dz = (m.z - n.z) / l, off = (e.w / 2 - inset) * (this.cfg.left ? -1 : 1), k = Math.max(1.5, Math.min(l - 1.5, along));
    return { x: n.x + dx * k - dz * off, z: n.z + dz * k + dx * off, h: Math.atan2(dx, dz) };
  }
  fuelStation(sx, sz, cx, cz) {
    const rs = this.roadside(sx, sz), h = rs.h, th = h - Math.PI / 2; let dx = cx - sx, dz = cz - sz; const dl = Math.hypot(dx, dz); if (dl > 0.5) { dx /= dl; dz /= dl; } else { dx = -Math.cos(h); dz = Math.sin(h); }
    let P = { x: sx + dx * 4, z: sz + dz * 4 }; if (!this.free(P.x, P.z, 4)) P = { x: sx, z: sz };
    const c = Math.cos(th), s = Math.sin(th), W = (lx, lz) => [P.x + lx * c + lz * s, P.z - lx * s + lz * c];
    this.local(P.x, P.z, th, bk => {
      bk('tex:concrete').box(-6, 0.03, -4, 6, 0.09, 4, 4, 4);
      const col = bk('flat:#f2f2ee'), red = bk('flat:#c62828'), dark = bk('metal:#3a3f45');
      for (const [x, z] of [[-4, -2.2], [4, -2.2], [-4, 2.2], [4, 2.2]]) col.box(x - 0.16, 0.09, z - 0.16, x + 0.16, 4.6, z + 0.16);
      col.box(-5.6, 4.6, -3.6, 5.6, 4.75, 3.6); red.box(-5.7, 4.75, -3.7, 5.7, 5.2, 3.7); col.top(-5.6, -3.6, 5.6, 3.6, 5.21);
      for (const x of [-2.3, 2.3]) { dark.box(x - 1.2, 0.09, -0.5, x + 1.2, 0.26, 0.5); for (const px of [-0.55, 0.55]) { red.box(x + px - 0.3, 0.26, -0.24, x + px + 0.3, 1.5, 0.24); col.box(x + px - 0.3, 1.5, -0.24, x + px + 0.3, 1.9, 0.24); dark.box(x + px - 0.2, 1.1, 0.24, x + px + 0.2, 1.4, 0.26); } }
      red.box(6.2, 0, 2.8, 7.4, 5.4, 3.1);
    });
    { const q = W(6.8, 3.14); this.sign([this.T('ESSENCE', 'PETROL'), '700 F / L', this.T('GASOIL', 'DIESEL'), '675 F / L'], q[0], 3.3, q[1], 1.1, 3.6, th, { bg: '#c62828', w: 256, h: 512 }); const q2 = W(0, 3.72); this.sign([this.T('STATION-SERVICE', 'FUEL STATION')], q2[0], 4.98, q2[1], 7, 0.4, th, { bg: '#c62828', border: null, h: 64 }); }
    for (const x of [-2.3, 2.3]) { const a = W(x - 1.2, -0.5), b = W(x + 1.2, -0.5), d = W(x + 1.2, 0.5), e = W(x - 1.2, 0.5); this.addPoly([a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]); }
    this.fuelStations.push({ x: P.x, z: P.z });
  }

  // ---------- Construction ----------
  *build() {
    const d = this.data, cfg = this.cfg, rng = this.rng, ex = this.ext;
    // graphe des rues
    const rn = d.rn; this.nodes = [];
    for (let i = 0; i < rn.length; i += 2) this.nodes.push({ x: rn[i] / 10, z: rn[i + 1] / 10, adj: [], w: 0 });
    for (const [cls, nm, one, ids] of d.roads) {
      const w = WIDTH[cls], name = nm >= 0 ? d.names[nm] : '';
      for (let i = 0; i < ids.length - 1; i++) { const a = this.nodes[ids[i]], b = this.nodes[ids[i + 1]]; a.adj.push({ to: ids[i + 1], cls, w, ok: true, name }); b.adj.push({ to: ids[i], cls, w, ok: !one, name }); a.w = Math.max(a.w, w); b.w = Math.max(b.w, w); }
    }
    { // composante principale du réseau carrossable
      const comp = this.comp = new Int32Array(this.nodes.length).fill(-1); let best = -1, bs = 0, c = 0;
      for (let i = 0; i < this.nodes.length; i++) { if (comp[i] >= 0 || !this.nodes[i].adj.some(e => e.cls <= 3)) continue; let size = 0; const st = [i]; comp[i] = c; while (st.length) { const k = st.pop(); size++; for (const e of this.nodes[k].adj) if (e.cls <= 3 && comp[e.to] < 0) { comp[e.to] = c; st.push(e.to); } } if (size > bs) { bs = size; best = c; } c++; }
      this.mainComp = best;
    }
    this.nodeGrid = new Map();
    this.nodes.forEach((n, i) => { const k = cle(Math.floor(n.x / 60), Math.floor(n.z / 60)); let l = this.nodeGrid.get(k); if (!l) this.nodeGrid.set(k, l = []); l.push(i); });
    // côte
    this.shore = null;
    if (d.coast.length) {
      const c = d.coast.reduce((a, b) => (b.length > a.length ? b : a)); const pts = []; for (let i = 0; i < c.length; i += 2) pts.push([c[i] / 10, c[i + 1] / 10]);
      pts.sort((a, b) => a[0] - b[0]); pts.unshift([-4000, pts[0][1]]); pts.push([4000, pts[pts.length - 1][1]]); this.shore = pts;
    }
    // terre et mer
    const gname = this.afr ? 'tex:terre' : 'tex:' + cfg.ground;
    if (this.shore) {
      const land = this.bk(gname);
      const G0 = 144, xa = ex.x0 - 700, xb = xa + Math.ceil((ex.x1 + 700 - xa) / G0) * G0, za = ex.z0 - 700; // même pas (12 m) que la bande de plage : bord à bord
      for (let x = xa; x < xb; x += G0) { const L = []; for (let i = 0; i < 13; i++) L.push(this.shoreZ(x + i * 12) - 58); const zm = Math.min(...L) - 0.01;
        for (let z = za; z < zm; z += G0) { const e0 = Math.min(z + G0, zm); land.up([x, 0, z], [x + G0, 0, z], [x + G0, 0, e0], [x, 0, e0], 3.4); }
        for (let i = 0; i < 12; i++) land.up([x + i * 12, 0, zm], [x + i * 12 + 12, 0, zm], [x + i * 12 + 12, 0, L[i + 1]], [x + i * 12, 0, L[i]], 3.4); }
      this.eau.mer(xa, xb);
    } else {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000, 56, 56), this.mat(gname)); { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2350, u.getY(i) * 2350); }
      m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.group.add(m);
    }
    // eau intérieure, verdure, terrains
    const flt = a => a.map(v => v / 10);
    if (d.water.length || (d.rivers && d.rivers.length && cfg.riverW)) { this.eau.carte(d); this.mats['water'] = this.eau.matDouce(); }
    if (d.water.length) { const wb = this.bk('water'); if (this.afr) this.eau.nappe(wb); for (const w of d.water) { const p = flt(w); if (!this.afr) try { wb.poly(p, 0.02, 14); } catch (e) { continue; } this.addPoly(p); } }
    this.rivers = [];
    if (d.rivers && d.rivers.length && cfg.riverW) { const wb = this.bk('water');
      for (const r of d.rivers) { const p = flt(r); this.rivers.push(p); for (let i = 0; i < p.length - 2; i += 2) { wb.ribbon(p[i], p[i + 1], p[i + 2], p[i + 3], cfg.riverW, 0.036, 14); for (let k = 0; k < 10; k++) { const a0 = k * Math.PI / 5, a1 = a0 + Math.PI / 5, rr = cfg.riverW / 2; wb.tri([p[i], 0.036, p[i + 1]], [p[i] + Math.cos(a0) * rr, 0.036, p[i + 1] + Math.sin(a0) * rr], [p[i] + Math.cos(a1) * rr, 0.036, p[i + 1] + Math.sin(a1) * rr], 14); } } }
    }
    this.greens = [];
    if (this.afr) for (const g of [...d.green, ...d.pitch]) this.greens.push(flt(g)); // la verdure est peinte dans le sol, sans bord net
    else { for (const g of d.green) { const p = flt(g); try { this.bk('tex:grass').poly(p, 0.012, 2.6); this.greens.push(p); } catch (e) { /* polygone invalide */ } }
      for (const g of d.pitch) { const p = flt(g); try { this.bk('tex:grass').poly(p, 0.03, 2.6); this.greens.push(p); } catch (e) { /* ignore */ } } }
    this.fuelSpots = (d.fuel || []).map(f => { let dx = f[2] - f[0], dz = f[3] - f[1]; const l = Math.hypot(dx, dz); if (l > 0.5) { dx /= l; dz /= l; } else dx = dz = 0; return [f[0] + dx * 4, f[1] + dz * 4]; });
    this.chantier = true; this.part = 0.05; yield; this.stade = new Stade(this); yield;
    yield* this.buildRoads();
    this.part = 0.12; yield; this.egl = chercheEglise(this); yield; yield* this.buildBuildings(); this.part = 0.35; yield this.modeles; if (!this.egl && !this.models.some(m => m.def.replaces === 'church')) this.egl = chercheEglise(this);
    if (this.egl) (this.egl.contour ? batirContour(this, this.egl.contour, outset) : batirEglise(this, this.egl, outset)); else { const c = this.models.find(m => m.def.replaces === 'church').def, r = c.rot; this.parvis = { x: c.x + Math.sin(r) * 20, z: c.z + Math.cos(r) * 20, h: r, l: 15.4, y: 26 }; }
    yield; this.stade.pose();
    yield; this.setupPois();
    yield; yield* this.props();
    this.part = 0.5; yield; yield* decorate(this); this.part = 0.68; if (this.afr) { yield; yield* lots(this); this.part = 0.78; yield; this.ter = new Terrain(this); yield* this.ter.build(); yield; for (const P of this.ter.paths) for (let i = 1; i < P.length; i++) this.bk('tex:sentier', P[0][0], P[0][1]).strip(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 1.9, 0.022, 12, -1, 1); }
    for (const k in this.buckets) { yield; if (!this.buckets[k].i.length) continue; const m = this.buckets[k].mesh(this.mats[k.split('@')[0]]); if (/asphalt|mark|pave|laterite|sand|grass|water|ao:|wear:|concrete@/.test(k) && !k.startsWith('plaster')) m.castShadow = false; if (k === 'mark') m.renderOrder = 3; if (k === 'water') m.renderOrder = -1; if (k.startsWith('ao:')) m.renderOrder = 1; if (k.startsWith('wear:')) m.renderOrder = 2; if (!m.castShadow && /ao:|wear:/.test(k)) m.receiveShadow = k.startsWith('wear'); this.group.add(m); }
    this.part = 0.9; yield; yield* this.buildInstances(); yield;
    this.greenBox = this.greens.map(g => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); z0 = Math.min(z0, g[i + 1]); z1 = Math.max(z1, g[i + 1]); } return [x0, x1, z0, z1, g]; });
    this.forest = new Forest(this); yield; if (this.q !== 'low' || this.afr) this.detail = new Detail(this);
    yield; this.drawMap(); this.chantier = false;
  }

  *buildRoads() {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = 'rgba(235,235,225,0.9)'; g.fillRect(4, 10, 24, 64);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.mats['mark'] = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const mk = this.buckets['mark'] = new Bucket();
    const dirt = 'tex:pave';
    const disc = (b, x, z, r, y, sc = 3.4) => { for (let k = 0; k < 8; k++) { const a0 = k * Math.PI / 4, a1 = a0 + Math.PI / 4; b.tri([x, y, z], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], sc); } };
    { // revêtement : grands axes goudronnés ; les petites rues loin du centre restent en terre (villes sablonneuses)
      const pc = this.data.pois.church.c, sandy = this.cfg.ground === 'laterite';
      this.nodes.forEach(n => { for (const e of n.adj) { const m = this.nodes[e.to], h = Math.abs(Math.sin((Math.min(n.x, m.x) * 12.9898 + Math.min(n.z, m.z) * 78.233)) * 43758.5453) % 1; e.paved = e.cls <= 2 || (e.cls === 3 && (!sandy || Math.hypot((n.x + m.x) / 2 - pc[0], (n.z + m.z) / 2 - pc[1]) < 520 || h < 0.22)); } });
    }
    for (let i = 0; i < this.nodes.length; i++) { const n = this.nodes[i]; if (!(i & 63)) yield;
      for (const e of n.adj) {
        if (e.to < i && this.nodes[e.to].adj.some(x => x.to === i)) { if (!(e.to < i)) continue; }
        if (e.to > i) continue; const m = this.nodes[e.to];
        if (e.paved) { this.bk('tex:pave', n.x, n.z).ribbon(n.x, n.z, m.x, m.z, e.w + 5, 0.02, 1.9); this.bk('tex:asphalt', n.x, n.z).ribbon(n.x, n.z, m.x, m.z, e.w, 0.05, 3.6); this.kerb(n, m, e); }
        else if (e.cls <= 3) { if (this.q === 'low' && !this.afr) this.bk('tex:sand', n.x, n.z).ribbon(n.x, n.z, m.x, m.z, e.w - 0.6, 0.03, 3); else this.bk('tex:sandroad', n.x, n.z).strip(n.x, n.z, m.x, m.z, e.w + 1.4, 0.03, 12, -1, 1); }
        else this.bk(dirt, n.x, n.z).ribbon(n.x, n.z, m.x, m.z, e.w, 0.03, 1.9);
        if (e.cls <= 2) { const l = Math.hypot(m.x - n.x, m.z - n.z); if (l > 6) { const dx = (m.x - n.x) / l, dz = (m.z - n.z) / l, nx = -dz * 0.11, nz = dx * 0.11; const a = [n.x + dx * 2, n.z + dz * 2], b = [m.x - dx * 2, m.z - dz * 2];
          mk.quad([a[0] - nx, 0.06, a[1] - nz], [a[0] + nx, 0.06, a[1] + nz], [b[0] + nx, 0.06, b[1] + nz], [b[0] - nx, 0.06, b[1] - nz], 0, 0, 1, (l - 4) / 7); const N = mk.n.length; if (mk.n[N - 2] < 0) for (let q = 1; q <= 12; q++) mk.n[N - q] *= -1; } }
      }
      if (n.adj.length) { const c = Math.min(...n.adj.map(e => e.cls)); if (n.adj.some(e => e.paved)) { disc(this.bk('tex:pave', n.x, n.z), n.x, n.z, n.w / 2 + 2.5, 0.02, 1.9); disc(this.bk('tex:asphalt', n.x, n.z), n.x, n.z, n.w / 2, 0.05, 3.6); } else if (c <= 3 && this.q !== 'low') this.bk('tex:sandroad', n.x, n.z).fan(n.x, n.z, n.w / 2 + 0.7, 0.031); else disc(this.bk(c <= 3 ? 'tex:sand' : dirt, n.x, n.z), n.x, n.z, n.w / 2 - (c <= 3 ? 0.3 : 0), 0.03, c <= 3 ? 3 : 1.9); }
    }
    this.mats['mark'].side = THREE.DoubleSide;
  }

  // bordures de trottoir et usure de la chaussée
  kerb(n, m, e) {
    const l = Math.hypot(m.x - n.x, m.z - n.z); if (l < 3 || (this.q === 'low' && !this.afr)) return; const dx = (m.x - n.x) / l, dz = (m.z - n.z) / l, w1 = n.adj.length > 2 ? n.w / 2 + 1.2 : 0, w2 = m.adj.length > 2 ? m.w / 2 + 1.2 : 0; this.bk('wear:', n.x, n.z).strip(n.x, n.z, m.x, m.z, e.w + 0.3, 0.054); if (this.q === 'low') return;
    if (e.cls > 2 || l < w1 + w2 + 3) return; const K = this.bk('plaster:#b7b1a6', n.x, n.z), H = 0.15, W = 0.2;
    for (const s of [1, -1]) { const nx = -dz * s, nz = dx * s, o = e.w / 2 + 0.02, P = (t, k, y) => [n.x + dx * t + nx * (o + k), y, n.z + dz * t + nz * (o + k)], a = w1, b = l - w2, q = (A, B, C, D) => (s > 0 ? K.quad(B, A, D, C, 0, 0, (b - a) / 2, 0.1) : K.quad(A, B, C, D, 0, 0, (b - a) / 2, 0.1)); q(P(a, 0, 0), P(b, 0, 0), P(b, 0, H), P(a, 0, H)); q(P(b, W, 0), P(a, W, 0), P(a, W, H), P(b, W, H)); K.up(P(a, 0, H), P(b, 0, H), P(b, W, H), P(a, W, H), 2); }
  }

  // aucun mur ne doit mordre sur la chaussée : le bâtiment recule jusqu'au bord de la rue ; posé en plein milieu, il disparaît
  degage(p) {
    const C = 40, n = p.length / 2; if (!this.rg) { const g = this.rg = new Map(); this.nodes.forEach((a, i) => { for (const e of a.adj) { if (e.to > i) continue; const b = this.nodes[e.to], s = [a.x, a.z, b.x, b.z, e.w / 2 + (e.cls <= 3 ? 1.2 : 0.6)]; for (let u = Math.floor((Math.min(a.x, b.x) - 9) / C); u <= Math.floor((Math.max(a.x, b.x) + 9) / C); u++) for (let v = Math.floor((Math.min(a.z, b.z) - 9) / C); v <= Math.floor((Math.max(a.z, b.z) + 9) / C); v++) { const k = u + ',' + v; let l = g.get(k); if (!l) g.set(k, l = []); l.push(s); } } }); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; for (let i = 0; i < n; i++) { const x = p[i * 2], z = p[i * 2 + 1]; cx += x / n; cz += z / n; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const vu = new Set(); let ar = 0, bouge = false; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } ar = Math.abs(ar / 2);
    for (let u = Math.floor(x0 / C); u <= Math.floor(x1 / C); u++) for (let v = Math.floor(z0 / C); v <= Math.floor(z1 / C); v++) for (const s of this.rg.get(u + ',' + v) || []) {
      if (vu.has(s)) continue; vu.add(s); const [ax, az, bx, bz, hw] = s, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.5 || Math.min(ax, bx) - hw > x1 || Math.max(ax, bx) + hw < x0 || Math.min(az, bz) - hw > z1 || Math.max(az, bz) + hw < z0) continue;
      const tx = dx / L, tz = dz / L, sg = (cx - ax) * -tz + (cz - az) * tx, k = sg < 0 ? -1 : 1, nx = -tz * k, nz = tx * k; let mord = 0; for (let i = 0; i < n; i++) { const t = (p[i * 2] - ax) * tx + (p[i * 2 + 1] - az) * tz, d = (p[i * 2] - ax) * nx + (p[i * 2 + 1] - az) * nz; if (t > -1 && t < L + 1 && d < hw) mord = Math.max(mord, hw - d); }
      if (!mord) continue; if (Math.abs(sg) < hw * 0.6 && ar < 700) { const t = (cx - ax) * tx + (cz - az) * tz; if (t > 0 && t < L) return null; }
      for (let i = 0; i < n; i++) { const t = (p[i * 2] - ax) * tx + (p[i * 2 + 1] - az) * tz, d = (p[i * 2] - ax) * nx + (p[i * 2 + 1] - az) * nz; if (t > -1 && t < L + 1 && d < hw) { p[i * 2] += nx * (hw - d); p[i * 2 + 1] += nz * (hw - d); bouge = true; } } }
    if (bouge) { let a = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } if (Math.abs(a / 2) < Math.max(8, ar * 0.3)) return null; this.recules = (this.recules || 0) + 1; } return p;
  }
  *buildBuildings() {
    const cfg = this.cfg, rng = this.rng, tinCols = ['#b0685a', '#9aa3aa', '#a8785c', '#8f9a9e', '#b9bcbc', '#8e6f5e', '#7f9aae'];
    this.bInfo = [];
    for (const b of this.data.b) {
      yield;
      if (b === this.stade.bat) continue; // l'enceinte du stade est construite à part
      const lv = b[0], kind = b[1], n = (b.length - 2) / 2, p = new Array(n * 2);
      for (let i = 0; i < n * 2; i++) p[i] = b[i + 2] / 10; if (this.egl && (this.egl.contour ? b === this.egl.contour : this.egl.mord(p))) continue; if (!this.degage(p)) { this.otes = (this.otes || 0) + 1; continue; }
      let ar = 0, cx = 0, cz = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; cx += p[i * 2]; cz += p[i * 2 + 1]; }
      ar = Math.abs(ar / 2); cx /= n; cz /= n;
      if (this.fuelSpots.some(f => Math.hypot(f[0] - cx, f[1] - cz) < 13 + Math.sqrt(ar) * 0.5)) continue;
      if (this.clear.some(c => Math.hypot(c[0] - cx, c[1] - cz) < c[2])) continue;   // remplacé par un monument modélisé
      let color = cfg.walls[rng() * cfg.walls.length | 0], style; const r0 = rng(), two = (a, b) => (rng() < 0.5 ? a : b);
      if (kind === 1) { style = cfg.style || 'plaster'; color = cfg.style ? cfg.walls[0] : '#f1ece0'; }
      else if (cfg.style) { style = lv >= 9 ? 'glass' : cfg.style; if (style === 'glass') color = 'x'; }
      else if (lv >= 7) style = r0 < 0.55 ? 'glass' : 'modern';
      else if (lv >= 4) style = r0 < 0.5 ? 'modern' : r0 < 0.7 ? 'claustra' : 'plaster';
      else if (lv >= 2) style = r0 < 0.48 ? 'plaster' : r0 < 0.6 ? 'colonial' : r0 < 0.76 ? 'modern' : r0 < 0.88 ? 'claustra' : 'block';
      else style = r0 < 0.56 ? 'plaster' : r0 < 0.9 ? 'block' : 'claustra';
      if (!cfg.style) { if (style === 'glass' || style === 'block') color = 'x'; else if (style === 'modern') color = two('#dcd8cc', '#c9d2d6'); else if (style === 'colonial') color = two('#e8d39a', '#dcc3a4'); else if (style === 'claustra') color = two('#e9e2d0', '#d6c6a2'); }
      const shops = kind === 0 && lv >= 2 && ar > 90 && rng() < (cfg.style ? 0.6 : 0.45), v0 = shops ? 0.25 : 0, shopCol = cfg.walls[(n + lv) % Math.min(3, cfg.walls.length)];
      const gh = shops ? 3.8 : 0, h = kind === 3 ? 3 : gh + (lv - (shops ? 1 : 0)) * 3.1 + (lv === 1 ? 0.3 : 0);
      const fb = this.bk(`facade:${style}|${color}`, cx, cz), sb = shops ? this.bk('shop:x|' + shopCol, cx, cz) : null;
      let u = (rng() * 4 | 0) / 4; const lay = this.mats[`facade:${style}|${color}`].userData.layout, slay = shops ? this.mats['shop:x|' + shopCol].userData.layout : null, ao = this.q === 'low' ? null : this.bk('ao:', cx, cz), fp = outset(p, 1.25);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1);
        if (shops) sb.quad([x2, 0, z2], [x1, 0, z1], [x1, gh, z1], [x2, gh, z2], u * 0.8, 0, u * 0.8 + l / 16, 1);
        fb.quad([x2, gh, z2], [x1, gh, z1], [x1, h, z1], [x2, h, z2], u, v0, u + l / 12.8, v0 + (h - gh) / 12.4);
        if (ao) ao.quad([x2, 0.063, z2], [x1, 0.063, z1], [fp[i * 2], 0.063, fp[i * 2 + 1]], [fp[j * 2], 0.063, fp[j * 2 + 1]]);
        if (l > 2.4 && this.q !== 'low') this.walls.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, x1, z1, x2, z2, l, u, v0, gh, h, style, color, layout: lay, shop: shops ? { u: u * 0.8, layout: slay } : null });
        u += l / 12.8;
      }
      // toit
      const low = lv <= 2 && !cfg.style;
      if (n === 4 && (low || cfg.style) && kind !== 3 && rng() < 0.8) {
        const eo = outset(p, cfg.style ? 0.3 : 0.5), P4 = [0, 1, 2, 3].map(i => [eo[i * 2], eo[i * 2 + 1]]), L1 = Math.hypot(P4[1][0] - P4[0][0], P4[1][1] - P4[0][1]), L2 = Math.hypot(P4[2][0] - P4[1][0], P4[2][1] - P4[1][1]);
        const q = L1 >= L2 ? P4 : [P4[1], P4[2], P4[3], P4[0]], long = Math.max(L1, L2), short = Math.min(L1, L2);
        const ma = [(q[3][0] + q[0][0]) / 2, (q[3][1] + q[0][1]) / 2], mb = [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], dl = Math.hypot(mb[0] - ma[0], mb[1] - ma[1]) || 1;
        const ins = Math.min(short / 2, long * 0.45), dx = (mb[0] - ma[0]) / dl, dz = (mb[1] - ma[1]) / dl, rh = Math.min(cfg.style ? 3.2 : 2.0, short * 0.28);
        const r0 = [ma[0] + dx * ins, h + rh, ma[1] + dz * ins], r1 = [mb[0] - dx * ins, h + rh, mb[1] - dz * ins], v = i => [q[i][0], h - 0.1, q[i][1]];
        const rb = cfg.style ? this.bk(cfg.style === 'brick' ? 'tex:rooftile' : 'metal:#5c6670', cx, cz) : this.bk('tin:' + tinCols[rng() * tinCols.length | 0], cx, cz);
        rb.slope(v(0), v(1), r1, r0); rb.slope(v(2), v(3), r0, r1); rb.slope(v(1), v(2), r1); rb.slope(v(3), v(0), r0); this.ring(this.bk('flat:#6d5a48', cx, cz), eo, h - 0.28, h - 0.08, 0.05, false, this.q === 'high');
      } else {
        const rb = low || kind === 3 ? this.bk('tin:' + tinCols[rng() * tinCols.length | 0], cx, cz) : this.bk('tex:toit', cx, cz);
        try { rb.poly(low || kind === 3 ? outset(p, 0.4) : p, h, low ? 2.4 : 3.4); } catch (e) { /* ignore */ }
        if (low || kind === 3) this.ring(this.bk('flat:#6d5a48', cx, cz), outset(p, 0.42), h - 0.17, h + 0.02, 0.05, false, this.q === 'high'); else if (this.q !== 'low') { const pc = style === 'glass' ? '#59646c' : style === 'block' ? '#a49d93' : color, rk = this.bk('plaster:' + pc, cx, cz); this.ring(rk, outset(p, 0.16), h - 0.12, h + 0.1, 0.16); this.ring(rk, p, h + 0.1, h + (lv >= 7 ? 1.1 : 0.7), 0.16, true); if (!cfg.style && lv < 6 && rng() < 0.3) for (let i = 0; i < n; i++) this.inst.rebar.push([p[i * 2] + (cx - p[i * 2]) * 0.03, h + 0.6, p[i * 2 + 1] + (cz - p[i * 2 + 1]) * 0.03]); }
        if (!low && lv < 9 && ar > 60 && rng() < 0.5) this.inst.tank.push([cx, h, cz]);
      }
      this.addPoly(p); this.bInfo.push({ cx, cz, h, ar, kind, p });
    }
  }

  // bandeau continu autour d'un contour : face extérieure, dessus, face intérieure
  ring(b, p, y0, y1, t, inner, fin = true) { const n = p.length / 2, q = outset(p, -t); for (let i = 0; i < n; i++) { const j = (i + 1) % n, x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1], l = Math.hypot(x2 - x1, z2 - z1) / 3; b.quad([x2, y0, z2], [x1, y0, z1], [x1, y1, z1], [x2, y1, z2], 0, 0, l, (y1 - y0) / 3); if (fin) b.up([x1, y1, z1], [x2, y1, z2], [q[j * 2], y1, q[j * 2 + 1]], [q[i * 2], y1, q[i * 2 + 1]], 3); if (inner) b.quad([q[i * 2], y0, q[i * 2 + 1]], [q[j * 2], y0, q[j * 2 + 1]], [q[j * 2], y1, q[j * 2 + 1]], [q[i * 2], y1, q[i * 2 + 1]], 0, 0, l, (y1 - y0) / 3); } }
  nearestBuilding(x, z, pred) { let best = null, bd = 1e9; for (const b of this.bInfo) { const d = (b.cx - x) ** 2 + (b.cz - z) ** 2; if (d < bd && (!pred || pred(b))) { bd = d; best = b; } } return best; }

  setupPois() {
    const d = this.data, cfg = this.cfg;
    const LABEL = { church: [['ÉGLISE LA LUMIÈRE DU MONDE'], ['LIGHT OF THE WORLD CHURCH'], '#7a1f17'], market: [['GRAND MARCHÉ'], ['CENTRAL MARKET'], '#b3541e'], hospital: [['HÔPITAL DE LA COMPASSION'], ['COMPASSION HOSPITAL'], '#b3261e'], school: [['ÉCOLE'], ['SCHOOL'], '#1d6b3f'], park: [['JARDIN DE LA PAIX'], ['PEACE GARDEN'], '#1d6b3f'], stadium: [['TERRAIN DES JEUNES'], ['YOUTH PITCH'], '#1d6b3f'], station: [['GARE — VOYAGES'], ['STATION — TRAVEL'], '#124b8a'], prison: [["MAISON D'ARRÊT"], ['CITY PRISON'], '#2e3439'], orphanage: [["ORPHELINAT LA MAISON DE L'ESPÉRANCE"], ['HOUSE OF HOPE ORPHANAGE'], '#8a3d7a'], home: [['MA MAISON'], ['MY HOME'], '#2f6f9f'], landmark: [[''], [''], '#1c2b3a'] };
    for (const k in d.pois) {
      const o = d.pois[k]; let [x, z] = o.s; const [cx, cz] = o.c;
      const f = this.freeNear(x, z, 1.0); x = f.x; z = f.z;
      const face = Math.atan2(cx - x, cz - z);
      this.pois[k] = { x, z, cx, cz, face, name: o.n };
      const lab = LABEL[k]; let lines = (cfg.en ? lab[1] : lab[0]).slice();
      if (k === 'landmark') lines = [L(cfg.landmark).toUpperCase(), this.cityName().toUpperCase() + ' — ' + L(cfg.country).toUpperCase()];
      else if (o.n && k !== 'home' && k !== 'orphanage' && k !== 'park' && k !== 'hospital') lines = [o.n.toUpperCase()].concat(k === 'church' ? [this.T('« Jésus-Christ est Seigneur »', '"Jesus Christ is Lord"')] : k === 'station' ? [this.T('VOYAGES VERS LES AUTRES VILLES', 'TRAVEL TO OTHER CITIES')] : []);
      if (k === 'church' && this.egl && !this.egl.contour) { const E = this.egl, bout = s => { let n = 0; for (let d = 1; d < 9; d++) { const p = E.P(s * (E.W / 2 + d), 0, 4.4); if (!this.free(p[0], p[2], 0.4) || this.onRoad(p[0], p[2])) break; n = d; } return n; }, a = bout(1), b = bout(-1), s = a >= b ? 1 : -1, n = Math.max(a, b, 3.4), l = Math.min(7.5, n), p = E.P(s * (E.W / 2 + 0.4 + l / 2), 0, 4.4); this.board(lines, p[0], p[2], E.h, l, l * 0.26, 3.4, { bg: lab[2], h: lines.length > 1 ? 150 : 96 }); continue; }
      const bx = x + Math.sin(face) * 1.4, bz = z + Math.cos(face) * 1.4;
      this.board(lines, bx, bz, face + Math.PI, k === 'home' ? 3.6 : 8.5, lines.length > 1 ? 2.1 : 1.4, 4.6, { bg: lab[2], h: lines.length > 1 ? 150 : 96 });
    }
    // plage ou berge
    const ch = this.pois.church;
    if (this.shore) { const z = this.shoreZ(ch.x) - 16; this.pois.beach = { x: ch.x, z, cx: ch.x, cz: z + 20, face: 0, name: '' }; }
    else if (d.water.length) { let best = null, bd = 1e9; for (const w of d.water) for (let i = 0; i < w.length; i += 2) { const x = w[i] / 10, z = w[i + 1] / 10, dd = (x - ch.x) ** 2 + (z - ch.z) ** 2; if (dd < bd && x > this.bounds.x0 && x < this.bounds.x1 && z > this.bounds.z0 && z < this.bounds.z1) { bd = dd; best = [x, z]; } }
      const n = this.nodes[this.nearestNode(best[0], best[1], 3)], f = this.freeNear(n.x, n.z, 1); this.pois.beach = { x: f.x, z: f.z, cx: best[0], cz: best[1], face: 0, name: '' }; }
    else this.pois.beach = this.pois.park;
    if (this.rivers.length) { let best = null, bd = 1e9; for (const p of this.rivers) for (let i = 0; i < p.length; i += 2) { const dd = (p[i] - ch.x) ** 2 + (p[i + 1] - ch.z) ** 2; if (dd < bd && p[i] > this.bounds.x0 && p[i] < this.bounds.x1 && p[i + 1] > this.bounds.z0 && p[i + 1] < this.bounds.z1) { bd = dd; best = [p[i], p[i + 1]]; } } if (best) { const f = this.freeNear(best[0], best[1] + this.cfg.riverW / 2 + 6, 1); this.pois.beach = { x: f.x, z: f.z, cx: best[0], cz: best[1], face: 0, name: '' }; } }
    this.pois.altar = this.pois.church;
    this.homeSpot = this.pois.home;
    // clocher et croix sur l'église (sauf si l'église réelle est modélisée)
    if (!this.egl && !this.models.some(m => m.def.replaces === 'church')) {
    const cb = this.nearestBuilding(ch.cx, ch.cz, b => b.ar > 80) || { cx: ch.cx, cz: ch.cz, h: 9 };
    const w = this.bk('plaster:#f4f0e6'), H = cb.h + 11; w.sides(cb.cx - 2.4, 0, cb.cz - 2.4, cb.cx + 2.4, H, cb.cz + 2.4, 4, 4);
    this.bk('tin:#8e2f25').hip(cb.cx - 2.8, cb.cz - 2.8, cb.cx + 2.8, cb.cz + 2.8, H, 5.5);
    const cr = this.bk('flat:#ffffff'); cr.box(cb.cx - 0.16, H + 5.3, cb.cz - 0.16, cb.cx + 0.16, H + 9, cb.cz + 0.16); cr.box(cb.cx - 1.1, H + 7.3, cb.cz - 0.16, cb.cx + 1.1, H + 7.65, cb.cz + 0.16); cr.box(cb.cx - 0.16, H + 7.3, cb.cz - 1.1, cb.cx + 0.16, H + 7.65, cb.cz + 1.1); }
    this.landmark(this.pois.landmark);
    // stations-service (réelles d'après la carte, complétées si besoin) et vendeur de motos
    this.fuelStations = []; const fl = (d.fuel || []).slice();
    for (let k = 0; fl.length < 2 && k < 60; k++) { const a = k * 2.4, r = 220 + k * 25, n = this.nodes[this.nearestMain(ch.x + Math.cos(a) * r, ch.z + Math.sin(a) * r)]; if (n.adj.some(e => e.cls <= 2) && fl.every(f => Math.hypot(f[0] - n.x, f[1] - n.z) > 250)) { const s = this.roadside(n.x, n.z, 8, -5); fl.push([s.x, s.z, s.x, s.z]); } }
    for (const f of fl) this.fuelStation(f[0], f[1], f[2], f[3]);
    { const mk = this.pois.market, dd = (d.dealer || [])[0]; let x, z, cx, cz; if (dd) [x, z, cx, cz] = dd; else { const s = this.roadside(mk.x + 130, mk.z + 70, 6, -2.4); x = s.x; z = s.z; cx = x; cz = z + 4; }
      const f = this.freeNear(x, z, 1), face = Math.atan2(cx - f.x, cz - f.z); this.pois.dealer = { x: f.x, z: f.z, cx, cz, face, name: '' };
      this.board([this.T('MOTOS & AUTOS', 'BIKES & CARS'), this.T('VENTE — OCCASION', 'USED — FOR SALE')], f.x + Math.sin(face) * 1.4, f.z + Math.cos(face) * 1.4, face + Math.PI, 7, 2, 4.4, { bg: '#1c2b3a', h: 150, border: '#f5c542' }); }
  }

  landmark(lm) {
    if (this.models.length) { placeLandmarks(this, this.models); if (this.models.some(m => m.def.plaza)) return; }
    const id = this.id, cx = lm.cx, cz = lm.cz, y = 0, wh = this.bk('plaster:#f5f3ee');
    const add = m => { m.castShadow = true; this.group.add(m); return m; };
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
    const star = (r, col, yy) => { const s = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + Math.PI / 2, rr = k % 2 ? r * 0.4 : r; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } const m = add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }), std(col))); m.position.set(cx, yy, cz - 0.35); };
    if (id === 'lome') {
      this.bk('tex:concrete').box(cx - 9, y, cz - 9, cx + 9, y + 0.5, cz + 9); this.bk('flat:#3b88a8').top(cx - 8.4, cz - 8.4, cx + 8.4, cz + 8.4, y + 0.52);
      wh.box(cx - 7, y, cz - 1, cx - 2.2, y + 15, cz + 1); wh.box(cx + 2.2, y, cz - 1, cx + 7, y + 15, cz + 1); wh.box(cx - 7, y + 12, cz - 1, cx + 7, y + 15, cz + 1);
      const br = std(0x6b4a25, { metalness: 0.7, roughness: 0.35 });
      add(new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 2.6, 4, 10), br)).position.set(cx, y + 3.4, cz + 2.4);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), br)).position.set(cx, y + 5.6, cz + 2.4);
      for (const s of [-1, 1]) { const arm = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 2.2, 4, 8), br)); arm.position.set(cx + s * 1.1, y + 5.9, cz + 2.4); arm.rotation.z = -s * 0.55; }
      wh.box(cx - 1, y, cz + 1.6, cx + 1, y + 1.6, cz + 3.2); this.collide(cx - 9, cz - 9, cx + 9, cz + 9);
    } else if (id === 'cotonou') {
      this.bk('tex:concrete').box(cx - 7, y, cz - 7, cx + 7, y + 0.6, cz + 7); add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.5, 22, 12), std(0xf2efe8))).position.set(cx, y + 11, cz); star(3.8, 0xc62828, y + 25); this.collide(cx - 7, cz - 7, cx + 7, cz + 7);
    } else if (id === 'accra') {
      wh.box(cx - 12, y, cz - 3, cx - 7, y + 14, cz + 3); wh.box(cx + 7, y, cz - 3, cx + 12, y + 14, cz + 3); wh.box(cx - 12, y + 14, cz - 3, cx + 12, y + 18, cz + 3); wh.box(cx - 5, y + 18, cz - 2, cx + 5, y + 20, cz + 2); star(2.8, 0x111111, y + 23);
      this.sign(['FREEDOM AND JUSTICE'], cx, y + 16, cz + 3.1, 16, 1.6, 0, { bg: '#f5f3ee', fg: '#222', border: null }); this.collide(cx - 12, cz - 3, cx - 7, cz + 3); this.collide(cx + 7, cz - 3, cx + 12, cz + 3);
    } else if (id === 'abidjan') {
      const m = std(0xf7f7f4); for (const s of [-1, 1]) { const leg = add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 44, 2.2), m)); leg.position.set(cx + s * 6, y + 21, cz); leg.rotation.z = s * 0.27; }
      add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2), m)).position.set(cx, y + 47, cz); add(new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, 1.2), m)).position.set(cx, y + 48.5, cz);
    } else if (id === 'lagos') {
      this.bk('tex:concrete').box(cx - 6, y, cz - 6, cx + 6, y + 0.6, cz + 6); this.bk('flat:#3b88a8').top(cx - 5.4, cz - 5.4, cx + 5.4, cz + 5.4, y + 0.62);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 9, 10), std(0xe8e4da))).position.set(cx, y + 4.5, cz); add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), std(0xc9a227, { metalness: 0.8, roughness: 0.3 }))).position.set(cx, y + 9.6, cz); this.collide(cx - 6, cz - 6, cx + 6, cz + 6);
    } else if (id === 'paris') {
      const iron = std(0x5a4a3a, { metalness: 0.6, roughness: 0.5 }), H = 300, B2 = 62;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, r = B2 * Math.pow(1 - t, 2.6) + 1.2; pts.push(new THREE.Vector3(cx + sx * r, y + t * H, cz + sz * r)); } add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 3.2, 6), iron)); this.collide(cx + sx * B2 - 7, cz + sz * B2 - 7, cx + sx * B2 + 7, cz + sz * B2 + 7); }
      for (const [h, r] of [[57, 34], [115, 17], [276, 5]]) add(new THREE.Mesh(new THREE.BoxGeometry(r * 2, 5, r * 2), iron)).position.set(cx, y + h, cz);
      add(new THREE.Mesh(new THREE.ConeGeometry(2, 30, 6), iron)).position.set(cx, y + H + 12, cz);
    } else if (id === 'london') {
      const st = this.bk('plaster:#c9b58c'), H = 80; st.box(cx - 6, y, cz - 6, cx + 6, y + H, cz + 6, 4, 4);
      for (const [dx, dz, ry] of [[0, 6.08, 0], [0, -6.08, Math.PI], [6.08, 0, Math.PI / 2], [-6.08, 0, -Math.PI / 2]]) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#f4f0e0'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 8; g.stroke();
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); g.stroke(); }
        g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 50); g.moveTo(128, 128); g.lineTo(180, 150); g.stroke();
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const c = new THREE.Mesh(new THREE.CircleGeometry(4.6, 32), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 })); c.position.set(cx + dx, y + H - 9, cz + dz); c.rotation.y = ry; this.group.add(c);
      }
      this.bk('metal:#3a4046').hip(cx - 6.6, cz - 6.6, cx + 6.6, cz + 6.6, y + H, 16);
    }
  }

  *props() {
    const rng = this.rng, cfg = this.cfg, en = S.lang === 'en';
    let acc = 0, bbIdx = 0;
    for (let i = 0; i < this.nodes.length; i++) { const n = this.nodes[i]; if (!(i & 63)) yield;
      for (const e of n.adj) {
        if (e.to > i || e.cls > 3) continue; const m = this.nodes[e.to], l = Math.hypot(m.x - n.x, m.z - n.z); if (l < 8) continue;
        const dx = (m.x - n.x) / l, dz = (m.z - n.z) / l;
        for (let s = 6; s < l - 4; s += 21) {
          acc++; const side = acc % 2 ? 1 : -1, px = n.x + dx * s, pz = n.z + dz * s;
          if (e.cls <= 2 && acc % 2 === 0) { const off = e.w / 2 + 1.1, x = px - dz * off * side, z = pz + dx * off * side; if (this.free(x, z, 0.5)) this.inst.lamp.push([x, 0, z, Math.atan2(-dx * side, -dz * side)]); }
          else if (rng() < (e.cls <= 2 ? 0.5 : 0.16)) { const off = e.w / 2 + 2.1, x = px - dz * off * side, z = pz + dx * off * side; if (this.free(x, z, 1.1)) this.plant(x, z, true); }
          if (e.cls <= 1 && acc % 23 === 0 && bbIdx < BILLBOARDS.length * 2) { const off = e.w / 2 + 3.2, x = px - dz * off * side, z = pz + dx * off * side; if (this.free(x, z, 2.2)) { const bb = BILLBOARDS[bbIdx++ % BILLBOARDS.length]; this.board(en ? bb[1] : bb[0], x, z, Math.atan2(dx, dz) + (side > 0 ? Math.PI : 0), 7.5, 3.2, 6.6, { bg: ['#12324f', '#4a1f4f', '#0f4a3a', '#5a2a12'][bbIdx % 4], h: 220, border: '#f5c542' }); } }
        }
      }
    }
    for (const g of this.greens) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); z0 = Math.min(z0, g[i + 1]); z1 = Math.max(z1, g[i + 1]); }
      const n = Math.min(40, (x1 - x0) * (z1 - z0) / 260); for (let k = 0; k < n; k++) { const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0); if (pip(g, x, z) && this.free(x, z, 1.2)) this.plant(x, z, rng() < 0.35); } }
    if (this.shore) for (let x = this.ext.x0; x < this.ext.x1; x += 7 + rng() * 9) { const z = this.shoreZ(x) - 26 - rng() * 60; if (this.free(x, z, 1.5) && !this.onRoad(x, z)) this.inst.palm.push([x, 0, z, 0.9 + rng() * 0.6, rng() * 6.28]); }
    // étals autour du marché
    const mk = this.pois.market, cols = ['#c0392b', '#2471a3', '#d4ac0d', '#1e8449', '#ca6f1e', '#7d3c98', '#aeb6bf'];
    for (const i of this.nodesNear(mk.cx, mk.cz, 130)) { const n = this.nodes[i]; for (const e of n.adj) { if (e.to > i || e.cls > 4) continue; const m = this.nodes[e.to], l = Math.hypot(m.x - n.x, m.z - n.z); if (l < 9) continue; const dx = (m.x - n.x) / l, dz = (m.z - n.z) / l;
      for (let s = 5; s < l - 4; s += 6.5) for (const side of [-1, 1]) { if (this.inst.stall.length > 70 || rng() < 0.35) continue; const off = e.w / 2 + 1.5, x = n.x + dx * s - dz * off * side, z = n.z + dz * s + dx * off * side; if (this.free(x, z, 1.5)) { const s = [x, 0, z, cols[rng() * cols.length | 0], Math.atan2(dz * side, -dx * side)]; this.rue.etal(x, z, s[4], s[3], this.inst.stall.push(s)); } } } }
    // pirogues sur la plage
    if (this.shore) for (let k = 0; k < 15; k++) { const x = this.pois.beach.x - 330 + k * 44 + rng() * 18, z = this.shoreZ(x) - 20 - rng() * 13, h = Math.PI / 2 - 0.55 + rng() * 1.1, c = Math.cos(h) * 4.3, s = Math.sin(h) * 4.3; if (!this.free(x, z, 5)) continue; this.rue.bateaux.push([x, this.groundY(x, z) - 0.17, z, h, (rng() - 0.5) * 0.16, 0, 0.85 + rng() * 0.3]); for (const t of [-0.8, -0.27, 0.27, 0.8]) this.collide(x + c * t - 0.9, z - s * t - 0.9, x + c * t + 0.9, z - s * t + 0.9);
      const fx = x + 4 + rng() * 5, fz = z - 7 - rng() * 6; if (k % 2 === 0 && this.free(fx, fz, 2)) this.rue.add('filet', fx, fz, rng() * 6); else if (k % 4 === 1 && this.free(fx, fz - 6, 3.4)) this.rue.add('apatam', fx, fz - 6, rng() * 0.6); }
  }
  plant(x, z, palmOk = true) {
    if (this.fuelStations && this.fuelStations.some(f => Math.hypot(f.x - x, f.z - z) < 9)) return;
    if (this.cfg.tree === 'palm' && palmOk && this.rng() < 0.55) this.inst.palm.push([x, 0, z, 0.8 + this.rng() * 0.5, this.rng() * 6.28]);
    else this.inst.tree.push([x, 0, z, 0.8 + this.rng() * 0.6, this.rng() * 6.28]);
  }
  *buildInstances() {
    const dummy = new THREE.Object3D(), group = this.group;
    const place = (geo, mat, all, fn, shadow = true) => {
      if (!all.length) return null;
      const tiles = new Map(); for (const it of all) { const k = Math.floor(it[0] / 420) + ',' + Math.floor(it[2] / 420); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(it); }
      for (const list of tiles.values()) {
        const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = true;
        list.forEach((it, i) => { dummy.position.set(it[0], it[1], it[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); fn && fn(dummy, it, i, im); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); group.add(im);
      }
      return true;
    };
    const merge = (parts) => { // fusion simple de géométries indexées
      const p = [], n = [], u = [], idx = []; let off = 0;
      for (const g0 of parts) { const g = g0.index ? g0 : g0.toNonIndexed(); const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
        for (let i = 0; i < pa.count; i++) { p.push(pa.getX(i), pa.getY(i), pa.getZ(i)); n.push(na.getX(i), na.getY(i), na.getZ(i)); u.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0); }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < pa.count; i++) idx.push(i + off);
        off += pa.count; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g;
    };
    const tr = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
    const sy = (d, it) => { d.rotation.y = it[4] || 0; d.scale.setScalar(it[3] || 1); };
    // lampadaires
    const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 6.2, 0), new THREE.Vector3(-0.12, 6.75, 0), new THREE.Vector3(-0.7, 7.02, 0), new THREE.Vector3(-1.9, 7.08, 0)]), pole = merge([tr(new THREE.CylinderGeometry(0.065, 0.12, 6.3, 8), 0, 3.15, 0), new THREE.TubeGeometry(arm, 8, 0.045, 6), tr(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 8), 0, 0.25, 0), tr(new THREE.BoxGeometry(0.8, 0.1, 0.3), -2.05, 7.12, 0), tr(new THREE.BoxGeometry(0.16, 0.36, 0.1), 0.09, 1.1, 0)]);
    const ry = (d, it) => { d.rotation.y = it[3] || 0; };
    place(pole, this.mat('metal:#5b6066'), this.inst.lamp, ry, false);
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffd98a, emissiveIntensity: 0 });
    place(tr(new THREE.BoxGeometry(0.62, 0.05, 0.24), -2.05, 7.06, 0), this.lampMat, this.inst.lamp, ry, false);
    // bancs
    const bench = merge([tr(new THREE.BoxGeometry(1, 0.08, 0.45), 0, 0.45, 0), tr(new THREE.BoxGeometry(1, 0.45, 0.07), 0, 0.72, -0.2), tr(new THREE.BoxGeometry(0.06, 0.45, 0.4), -0.45, 0.22, 0), tr(new THREE.BoxGeometry(0.06, 0.45, 0.4), 0.45, 0.22, 0)]);
    place(bench, new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8 }), this.inst.bench, (d, it) => { d.rotation.y = it[3] || 0; d.scale.set((it[4] || 0.9) * 2, 1, 1); });
    yield; this.rue.build(); yield; // marché, commerces de trottoir, pirogues
    // fers à béton en attente sur les dalles
    place(merge([[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]].map(([x, z], i) => tr(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 4), x, 0.6, z, (i - 1.5) * 0.06))), new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 0.8, metalness: 0.4 }), this.inst.rebar, null, false);
    // chantiers : poteaux ferraillés, tas de sable et de gravier, parpaings ; buts de foot en bois
    { const I = this.inst, cm = this.mat('tex:concrete'); place(merge([tr(new THREE.BoxGeometry(0.2, 1, 0.2), 0, 0.5, 0)]), cm, I.fer, (d, it) => { d.scale.y = it[3] - 0.7; }); place(merge([[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]].map(([x, z], i) => tr(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 4), x, 0, z, (i - 1.5) * 0.05))), new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 0.8, metalness: 0.4 }), I.fer.map(f => [f[0], f[3] - 0.35, f[2]]), null, false);
      const tg = new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, 1.5708), tp = tg.attributes.position, tu = tg.attributes.uv; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), n = 1 + Math.sin(x * 5 + 1) * 0.07 + Math.sin(z * 6) * 0.07; tp.setXYZ(i, x * 1.5 * n, Math.pow(Math.max(0, y), 1.5) * 0.95 * n - 0.03, z * 1.35 * n); tu.setXY(i, x * 0.9, z * 0.9); } tg.computeVertexNormals(); const sable = new THREE.MeshStandardMaterial({ map: ptex('sand_d', true), normalMap: ptex('sand_n'), color: new THREE.Color(1.75, 1.6, 1.4), roughness: 1 }), grav = new THREE.MeshStandardMaterial({ map: ptex('concrete_d', true), normalMap: ptex('laterite_n'), color: new THREE.Color(0.95, 0.95, 1), roughness: 1 }), ech = (d, it) => { d.scale.set(it[3], it[3] * 0.95, it[3]); d.rotation.y = it[0] % 6; }; place(tg, sable, I.tas.filter(t => !t[4]), ech); place(tg, grav, I.tas.filter(t => t[4]), ech);
      place(merge([new THREE.BoxGeometry(0.4, 0.19, 0.19)]), cm, I.bloc, (d, it) => { d.rotation.y = -it[3]; }); place(merge([tr(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 6), -1.9, 1.05, 0), tr(new THREE.CylinderGeometry(0.05, 0.06, 2.15, 6), 1.9, 1.05, 0), tr(new THREE.CylinderGeometry(0.045, 0.045, 3.95, 6), 0, 2.08, 0, 0, 0, Math.PI / 2)]), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 }), I.but, (d, it) => { d.rotation.y = it[3]; }); }
    // réservoirs d'eau sur les toits
    if (this.inst.tank.length) place(tr(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 12), 0, 0.8, 0), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5 }), this.inst.tank, null);
  }


  // ---------- Requêtes ----------
  shoreZ(x) { const s = this.shore; if (!s) return 1e9; let i = 0, h = s.length - 2; while (i < h) { const m = (i + h) >> 1; if (s[m + 1][0] < x) i = m + 1; else h = m; } const a = s[i], b = s[i + 1], t = Math.max(0, Math.min(1, (x - a[0]) / ((b[0] - a[0]) || 1))); return a[1] + (b[1] - a[1]) * t; }
  groundY(x, z) { return this.shore ? profil(z - this.shoreZ(x)) : 0; }
  inside(x, z) { const l = this.polyGrid.get(key(x, z)); if (l) for (const p of l) if (pip(p, x, z)) return true; return false; }
  segDist(x, z, r) { // distance minimale aux murs (bornée par r) ; on ne regarde que les cases à portée
    let best = r * r; const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL), a1 = Math.min(gx + 1, Math.floor((x + r) / CELL)), b0 = Math.max(gz - 1, Math.floor((z - r) / CELL)), b1 = Math.min(gz + 1, Math.floor((z + r) / CELL));
    for (let a = Math.max(gx - 1, Math.floor((x - r) / CELL)); a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = this.segGrid.get(cle(a, b)); if (!l) continue;
      for (let k = 0; k < l.length; k++) { const s = l[k], sx = s[0], sz = s[1], dx = s[2] - sx, dz = s[3] - sz, L2 = dx * dx + dz * dz || 1; let t = ((x - sx) * dx + (z - sz) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - sx - dx * t, ez = z - sz - dz * t, d2 = ex * ex + ez * ez; if (d2 < best) best = d2; } }
    return Math.sqrt(best);
  }
  riverHit(x, z) { // renvoie le point de berge le plus proche si (x,z) est dans la rivière (hors pont)
    if (!this.rivers.length) return null; const R = this.cfg.riverW / 2 - 3; let best = null, bd = R;
    for (const p of this.rivers) for (let i = 0; i < p.length - 2; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L2)), cx = p[i] + dx * t, cz = p[i + 1] + dz * t, d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = [cx, cz, d]; } }
    if (!best || this.onRoad(x, z)) return null; const d = best[2] || 1; return { x: best[0] + (x - best[0]) / d * (R + 0.2), z: best[1] + (z - best[1]) / d * (R + 0.2) };
  }
  free(x, z, r = 0.6, mer) { return !(this.chantier && this.stade.dans(x, z, r)) && this.segDist(x, z, r) >= r && !this.inside(x, z) && (mer || !this.shore || z < this.shoreZ(x) - 1) && !this.riverHit(x, z); }
  freeNear(x, z, r = 0.8) { if (this.free(x, z, r)) return { x, z }; for (let d = 1.5; d < 60; d += 1.5) for (let k = 0; k < 10; k++) { const a = k * 0.628 + d, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.free(px, pz, r)) return { x: px, z: pz }; } return { x, z }; }
  // repousse un cercle hors des murs ; renvoie true s'il y a eu contact
  // les passants contournent les petits jardins ronds (l'arbre du joueur)
  ecarte(o, r = 0.3) { let hit = false; for (const q of this.ronds) { const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) || 0.01, m = q.r + r; if (d < m) { o.x = q.x + dx / d * m; o.z = q.z + dz / d * m; hit = true; } } return hit; }
  resolve(pos, r) {
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const gx = Math.floor(pos.x / CELL), gz = Math.floor(pos.z / CELL);
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) { const l = this.segGrid.get(cle(a, b)); if (!l) continue;
        for (const s of l) { const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((pos.x - s[0]) * dx + (pos.z - s[1]) * dz) / L2)), cx = s[0] + dx * t, cz = s[1] + dz * t, ex = pos.x - cx, ez = pos.z - cz, d2 = ex * ex + ez * ez;
          if (d2 < r * r && d2 > 1e-8) { const d = Math.sqrt(d2); pos.x = cx + ex / d * r; pos.z = cz + ez / d * r; hit = true; } } }
    }
    const bd = this.bounds;
    if (pos.x < bd.x0) { pos.x = bd.x0; hit = true; } if (pos.x > bd.x1) { pos.x = bd.x1; hit = true; }
    if (pos.z < bd.z0) { pos.z = bd.z0; hit = true; } if (pos.z > bd.z1) { pos.z = bd.z1; hit = true; }
    if (this.shore) { const sz = this.shoreZ(pos.x) - 1.5; if (pos.z > sz) { pos.z = sz; hit = true; } }
    const rh = this.riverHit(pos.x, pos.z); if (rh) { pos.x = rh.x; pos.z = rh.z; hit = true; }
    return hit;
  }
  nodesNear(x, z, r) { const out = [], a1 = Math.floor((x + r) / 60), b0 = Math.floor((z - r) / 60), b1 = Math.floor((z + r) / 60); for (let a = Math.floor((x - r) / 60); a <= a1; a++) for (let b = b0; b <= b1; b++) { const l = this.nodeGrid.get(cle(a, b)); if (l) for (const i of l) { const n = this.nodes[i]; if ((n.x - x) ** 2 + (n.z - z) ** 2 <= r * r) out.push(i); } } return out; }
  nearestNode(x, z, maxCls = 5) { for (let r = 60; r < 1500; r *= 2) { let best = -1, bd = 1e12; for (const i of this.nodesNear(x, z, r)) { const n = this.nodes[i]; if (!n.adj.some(e => e.cls <= maxCls)) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } } if (best >= 0) return best; } return 0; }
  // nœud carrossable le plus proche dans le réseau principal
  nearestMain(x, z) { for (let r = 60; r < 3000; r *= 2) { let best = -1, bd = 1e12; for (const i of this.nodesNear(x, z, r)) { if (this.comp[i] !== this.mainComp) continue; const n = this.nodes[i], d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } } if (best >= 0) return best; } return this.nearestNode(x, z, 3); }
  // plus court chemin (A*) entre deux nœuds ; renvoie la liste des nœuds ou null
  findPath(from, to, oneway = true) {
    if (from === to) return [from]; const N = this.nodes, g = new Float32Array(N.length).fill(Infinity), came = new Int32Array(N.length).fill(-1), closed = new Uint8Array(N.length), f = new Float32Array(N.length), open = [from], T = N[to];
    g[from] = 0; f[from] = Math.hypot(N[from].x - T.x, N[from].z - T.z);
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i; const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === to) { const path = [to]; let k = to; while (came[k] >= 0) { k = came[k]; path.push(k); } return path.reverse(); }
      if (closed[cur]) continue; closed[cur] = 1; const a = N[cur];
      for (const e of a.adj) { if (e.cls > 3 || (oneway && !e.ok) || closed[e.to]) continue; const b = N[e.to], ng = g[cur] + Math.hypot(b.x - a.x, b.z - a.z) * (e.cls <= 2 ? 1 : 1.3); if (ng < g[e.to]) { g[e.to] = ng; came[e.to] = cur; f[e.to] = ng + Math.hypot(b.x - T.x, b.z - T.z); open.push(e.to); } }
    }
    return oneway ? this.findPath(from, to, false) : null;
  }
  pathLength(path) { let l = 0; for (let i = 0; i < path.length - 1; i++) l += Math.hypot(this.nodes[path[i + 1]].x - this.nodes[path[i]].x, this.nodes[path[i + 1]].z - this.nodes[path[i]].z); return l; }
  // carte grossière des rues (cases de 4 m) : la plupart des points n'en touchent aucune, inutile de chercher plus loin
  pres(x, z) {
    let M = this.voies; if (!M) { const E = this.ext, C = 4, x0 = E.x0 - 200, z0 = E.z0 - 200, W = Math.ceil((E.x1 - E.x0 + 400) / C), H = Math.ceil((E.z1 - E.z0 + 400) / C), D = new Uint8Array(W * H); M = this.voies = { x0, z0, W, H, D };
      this.nodes.forEach(n => { for (const e of n.adj) { const m = this.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz || 1, R = e.w / 2 + 1 + C, R2 = R * R; const i1 = Math.min(W - 1, Math.floor((Math.max(n.x, m.x) + R - x0) / C)), j0 = Math.max(0, Math.floor((Math.min(n.z, m.z) - R - z0) / C)), j1 = Math.min(H - 1, Math.floor((Math.max(n.z, m.z) + R - z0) / C));
        for (let i = Math.max(0, Math.floor((Math.min(n.x, m.x) - R - x0) / C)); i <= i1; i++) for (let j = j0; j <= j1; j++) { if (D[j * W + i]) continue; const px = x0 + (i + 0.5) * C, pz = z0 + (j + 0.5) * C, t = Math.max(0, Math.min(1, ((px - n.x) * dx + (pz - n.z) * dz) / L2)), ex = px - n.x - dx * t, ez = pz - n.z - dz * t; if (ex * ex + ez * ez <= R2) D[j * W + i] = 1; } } }); }
    const i = Math.floor((x - M.x0) / 4), j = Math.floor((z - M.z0) / 4); return i < 0 || j < 0 || i >= M.W || j >= M.H || M.D[j * M.W + i] === 1;
  }
  onRoad(x, z) { if (!this.pres(x, z)) return null; for (const i of this.nodesNear(x, z, 70)) { const n = this.nodes[i]; for (const e of n.adj) { const m = this.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - n.x) * dx + (z - n.z) * dz) / L2)); if (Math.hypot(x - n.x - dx * t, z - n.z - dz * t) < e.w / 2 + 1) return e; } } return null; }
  streetAt(x, z) { let best = '', bd = 30; for (const i of this.nodesNear(x, z, 80)) { const n = this.nodes[i]; for (const e of n.adj) { if (!e.name) continue; const m = this.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - n.x) * dx + (z - n.z) * dz) / L2)), d = Math.hypot(x - n.x - dx * t, z - n.z - dz * t); if (d < bd) { bd = d; best = e.name; } } } return best; }
  // point libre le long d'une rue, près de (x,z)
  roadPoint(x, z, radius, rng = Math.random) {
    const ids = this.nodesNear(x, z, Math.max(radius, 45)).filter(i => this.nodes[i].adj.length);
    for (let t = 0; t < 40 && ids.length; t++) { const n = this.nodes[ids[rng() * ids.length | 0]], e = n.adj[rng() * n.adj.length | 0], m = this.nodes[e.to], u = rng(), dx = m.x - n.x, dz = m.z - n.z, l = Math.hypot(dx, dz) || 1, off = (rng() * 2 - 1) * (e.w / 2 + 1.6);
      const px = n.x + dx * u - dz / l * off, pz = n.z + dz * u + dx / l * off; if (Math.hypot(px - x, pz - z) <= radius + 12 && this.free(px, pz, 0.8)) return { x: px, z: pz }; }
    return this.freeNear(x, z, 0.8);
  }
  poi(name) { return this.pois[name] || this.pois.landmark; }
  setNight(n) { for (const m of this.nightMats) m.emissiveIntensity = n * (this.q === 'low' ? 1.15 : 1.9); if (this.lampMat) this.lampMat.emissiveIntensity = n * 14; this.rue.nuit(n); this.stade.nuit(n); if (this.poolMat) this.poolMat.opacity = n * 0.5; }
  inGreen(x, z) { for (const b of this.greenBox) if (x > b[0] && x < b[1] && z > b[2] && z < b[3] && pip(b[4], x, z)) return true; return false; }
  lampsNear(x, z, n) { const out = []; for (const l of this.inst.lamp) { const d = (l[0] - x) ** 2 + (l[2] - z) ** 2; if (d < 4900) out.push([d, l[0] - 2 * Math.cos(l[3]), l[2] + 2 * Math.sin(l[3])]); } return out.sort((a, b) => a[0] - b[0]).slice(0, n); }
  update(dt, t) {
    if (window.G && G.player) { const p = G.eye || G.player.pos; this.forest.update(p.x, p.z); this.rue.update(p.x, p.z, G.hold); this.eau.update(dt, p, G.cam); this.stade.update(dt); if (this.detail) this.detail.update(p.x, p.z, G.hold); }
  }
  drawMap() {
    const e = this.ext, sc = 1.6, cv = document.createElement('canvas'); cv.width = Math.ceil((e.x1 - e.x0) / sc); cv.height = Math.ceil((e.z1 - e.z0) / sc);
    const g = cv.getContext('2d'), X = x => (x - e.x0) / sc, Z = z => (z - e.z0) / sc;
    g.fillStyle = '#d9cdb0'; g.fillRect(0, 0, cv.width, cv.height);
    if (this.shore) { g.fillStyle = '#3f8fb5'; g.beginPath(); g.moveTo(0, cv.height); for (const p of this.shore) g.lineTo(X(p[0]), Z(p[1])); g.lineTo(cv.width, cv.height); g.fill(); }
    const poly = (p, k = 1) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i] * k), Z(p[i + 1] * k)); g.closePath(); g.fill(); };
    g.fillStyle = '#3f8fb5'; for (const w of this.data.water) poly(w, 0.1);
    if (this.rivers.length) { g.strokeStyle = '#3f8fb5'; g.lineWidth = this.cfg.riverW / sc; g.lineJoin = 'round'; for (const p of this.rivers) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i]), Z(p[i + 1])); g.stroke(); } }
    g.fillStyle = '#9fc48a'; for (const w of this.data.green) poly(w, 0.1); for (const w of this.data.pitch) poly(w, 0.1);
    g.lineCap = 'round';
    for (const pass of [0, 1]) this.nodes.forEach((n, i) => { for (const ed of n.adj) { if (ed.to > i) continue; const m = this.nodes[ed.to]; g.strokeStyle = pass ? (ed.cls <= 2 ? '#fff' : '#f4f1ea') : '#8d8676'; g.lineWidth = Math.max(1.2, ed.w / sc) + (pass ? 0 : 1.4); g.beginPath(); g.moveTo(X(n.x), Z(n.z)); g.lineTo(X(m.x), Z(m.z)); g.stroke(); } });
    this.stade.carte(g, X, Z); g.fillStyle = '#b89f84'; for (const b of this.data.b) { if (b === this.stade.bat) continue; g.beginPath(); for (let i = 2; i < b.length; i += 2) g[i > 2 ? 'lineTo' : 'moveTo'](X(b[i] / 10), Z(b[i + 1] / 10)); g.closePath(); g.fill(); }
    this.mapCanvas = cv; this.mapScale = sc;
  }
  dispose() {
    if (this.ter) this.ter.dispose(); if (this.rue) this.rue.dispose(); this.eau.dispose();
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of ['map', 'emissiveMap']) if (m[k] && m[k].isCanvasTexture) m[k].dispose(); m.dispose(); } });
    this.scene.remove(this.group);
  }
}
