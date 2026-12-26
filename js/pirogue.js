// La grande pirogue : une coque qui flotte vraiment sur les vagues, son moteur, ses places et son sillage ; le filet épervier et les bêtes de la mer.
import * as THREE from 'three';
import { bind } from './shading.js';
import { U } from './surface.js';
import { lire } from './plantes.js';
import { matiere, matiereRue } from './rue.js';
import { ONDE, Sillage, MER } from './eau.js';
import { foule } from './foule.js';
import { audio } from './audio.js';

let K = null, attente = null;
export const loadMer = () => attente || (attente = lire('assets/mer/mer.zv', true).then(k => (K = k)));
export const piece = k => K && (K[k] || K[k + '0']);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const EMBRUN = [0.8, 0.86, 0.9];
const _a = new THREE.Vector3(), _g = [new THREE.Vector3(), new THREE.Vector3()], _k = [new THREE.Vector3(), new THREE.Vector3()], _h = new THREE.Vector3(), _h2 = new THREE.Vector3(), _q = new THREE.Quaternion();

// ---------- la coque peinte : bandes vives, frise, parole de foi — la ligne d'eau passe sous le texte ----------
const COQUES = [['#1f62ad', '#f3c22e', '#f6f1e4', '#cf3320', 'DIEU EST FIDÈLE', 'GOD IS FAITHFUL'], ['#c9301d', '#f6f1e4', '#f3c22e', '#17355f', 'SUR TA PAROLE', 'AT THY WORD'], ['#157a50', '#f6f1e4', '#f3c22e', '#c9301d', 'L’ÉTERNEL EST MON BERGER', 'THE LORD IS MY SHEPHERD'], ['#f0b429', '#17355f', '#f6f1e4', '#cf3320', 'LA PAIX DU SEIGNEUR', 'PEACE OF THE LORD']];
export function coqueMer(k, en, e = 1) {
  const c = document.createElement('canvas'), W = 2048, H = 512, g = c.getContext('2d'), P = COQUES[k % 4]; c.width = W * e; c.height = H * e; g.scale(e, e); let sd = 71 + k * 13; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, R = (col, y, h) => { g.fillStyle = col; g.fillRect(0, y, W, h); };
  R('#4a2a20', 0, H); R(P[0], 0, 172); R(P[1], 0, 15); R(P[2], 15, 6); R(P[3], 118, 5); R(P[2], 123, 26); R('#f6f1e4', 152, 5); R('#1a1b1e', 157, 15);
  for (let x = 0, i = 0; x < W; x += 26, i++) { g.fillStyle = [P[3], P[0], P[1]][i % 3]; g.beginPath(); g.moveTo(x, 148); g.lineTo(x + 13, 125); g.lineTo(x + 26, 148); g.fill(); }
  // emblèmes près de l'étrave et de l'étambot : soleil levant, poisson, losanges
  const los = (x, i) => { const y = 69; g.fillStyle = P[1 + i % 3]; g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x + 24, y); g.lineTo(x, y + 40); g.lineTo(x - 24, y); g.fill(); g.fillStyle = P[(2 + i) % 3 + (i % 2)]; g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 12, y); g.lineTo(x, y + 20); g.lineTo(x - 12, y); g.fill(); };
  const soleil = x => { g.save(); g.translate(x, 108); g.fillStyle = P[1]; for (let i = 0; i < 11; i++) { g.save(); g.rotate(-Math.PI / 2 + (i - 5) * 0.29); g.fillRect(36, -4, 40, 8); g.restore(); } g.beginPath(); g.arc(0, 0, 29, Math.PI, 0); g.fill(); g.restore(); };
  const poisson = (x, s) => { g.save(); g.translate(x, 69); g.scale(s, 1); g.fillStyle = P[2]; g.beginPath(); g.moveTo(-62, 0); g.quadraticCurveTo(0, -52, 58, 24); g.lineTo(70, 24); g.lineTo(56, 0); g.lineTo(70, -24); g.lineTo(58, -24); g.quadraticCurveTo(0, 52, -62, 0); g.fill(); g.fillStyle = P[0]; g.beginPath(); g.arc(-36, -4, 5, 0, 7); g.fill(); g.restore(); };
  for (const s of [0, 1]) { const X = x => (s ? W - x : x); for (let i = 0; i < 5; i++) los(X(60 + i * 56), i); soleil(X(392)); poisson(X(520), s ? -1 : 1); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '92px ZionTitle, Impact, sans-serif'; const t = COQUES[k % 4][en ? 5 : 4], l = Math.min(1.02, 800 / g.measureText(t).width); g.save(); g.translate(W / 2, 73); g.scale(l, 1); g.fillStyle = '#14151799'; g.fillText(t, 5, 5); g.fillStyle = P[2]; g.fillText(t, 0, 0); g.restore();
  // usure : coulures, éraflures, sel, bois nu par endroits
  for (let i = 0; i < 90; i++) { const x = r() * W, y = 15 + r() * 90, h = 20 + r() * 90, G = g.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, `rgba(60,38,22,${0.05 + r() * 0.16})`); G.addColorStop(1, 'rgba(60,38,22,0)'); g.fillStyle = G; g.fillRect(x, y, 2 + r() * 7, h); }
  for (let i = 0; i < 900; i++) { g.globalAlpha = 0.12 + r() * 0.4; g.fillStyle = r() < 0.55 ? '#8d6a48' : r() < 0.7 ? '#e6dcc8' : '#3b2a1e'; const s = 1 + r() * r() * 8, y = r() < 0.4 ? 130 + r() * 60 : r() * H; g.fillRect(r() * W, y, s * 3.2, s * 0.8); }
  for (let y = 172; y < H; y += 1.5) { g.globalAlpha = 0.05 + r() * 0.1; R(r() < 0.5 ? '#2c1810' : '#6b4030', y, 1.5); } g.globalAlpha = 0.5; for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.6 ? '#4f5b34' : '#c9c1ae'; g.beginPath(); g.arc(r() * W, 165 + r() * r() * 90, 1 + r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}

// ---------- bêtes de la mer : le quatrième canal du sommet dit combien il plie ----------
const NAGE = {
  poisson: 'transformed.x+=sin(zTime*zPl+zPh+position.z*6.)*q*q*.14;',
  dauphin: 'transformed.y+=sin(zTime*6.+zPh+position.z*1.4)*q*q*.3;',
  tortue: 'transformed.y+=sin(zTime*2.+zPh)*q*.2; transformed.z+=cos(zTime*2.+zPh)*q*.09;',
  oiseau: 'float zb=.25+.75*smoothstep(-.35,.45,sin(zTime*.8+zPh*3.1)); transformed.y+=(sin(zTime*8.5+zPh)*zb*.34+.05)*q*q;',
};
export function matBete(nage, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.r ?? 0.34, metalness: o.m ?? 0, side: THREE.DoubleSide }), pl = { value: o.v ?? 9 }; m.userData.v = pl;
  m.onBeforeCompile = sh => { bind(sh); sh.uniforms.zTime = U.time; sh.uniforms.zPl = pl;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zTime,zPl;').replace('#include <color_vertex>', ' vColor=vec4(color.rgb*color.rgb,1.);').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float q=color.a,zPh=0.;
      #ifdef USE_INSTANCING
        zPh=float(gl_InstanceID)*2.39;
      #endif
      ${NAGE[nage]} }`); };
  m.customProgramCacheKey = () => 'bete:' + nage; return m;
}
// une troupe : n exemplaires du même modèle, chacun posé par une fonction
export class Troupe {
  constructor(G, nom, nage, n, o) { this.im = new THREE.InstancedMesh(piece(nom), matBete(nage, o), n); this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.im.frustumCulled = false; this.im.castShadow = !!(o && o.ombre) && G.quality !== 'low'; this.im.receiveShadow = true; this.im.count = 0; this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.G = G; G.scene.add(this.im); this.n = 0; }
  debut() { this.n = 0; return this; }
  pose(x, y, z, h, p = 0, r = 0, e = 1) { if (this.n >= this.im.instanceMatrix.count) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(p, h, r); o.scale.setScalar(e); o.updateMatrix(); this.im.setMatrixAt(this.n++, o.matrix); }
  fin() { this.im.count = this.n; this.im.visible = this.n > 0; if (this.n) { this.im.instanceMatrix.clearUpdateRanges(); this.im.instanceMatrix.addUpdateRange(0, this.n * 16); this.im.instanceMatrix.needsUpdate = true; } }
  dispose() { this.G.scene.remove(this.im); this.im.material.dispose(); this.im.dispose(); }
}

// ---------- la pirogue ----------
// places à bord : gauche, avant, hauteur du bassin
const PL = [[0.13, -3.87, 0.83], [-0.28, -2.12, 0.61], [0.36, -2.12, 0.61], [-0.36, 1.06, 0.56], [0.36, 1.06, 0.56], [-0.28, 2.54, 0.69], [0.3, 2.54, 0.69], [0, 3.92, 1.03]];
export class Pirogue {
  constructor(G, k = 1, i = 0) {
    const w = G.world, q = G.quality; Object.assign(this, { G, w, i, mer: true, type: 'pirogue', isMoto: false, owned: false, radius: 2.2, maxSpeed: 9.5, model: { cam: 1.95, eye: 1.9 }, heading: 0, speed: 0, lat: 0, steer: 0, yaw: 0, accX: 0, imp: 0, slip: 0, ground: 0, stop: false, fuel: 1, tank: 1, gaz: 0, panne: false, rider: null, y: MER, vy: 0, tg: 0, vt: 0, rl: 0, vr: 0, pente: 0, trav: 0, aBord: 0, gens: {}, occ: {}, figs: [], loin: false, bx: [-1e4, 1e4], bd: [7, 420], yc: MER, air: 0 });
    const g = this.mesh = new THREE.Group(); g.rotation.order = 'YXZ'; this.pos = g.position; this.body = g; this.b = { hero: false, body: g }; const mc = this.mc = matiere(coqueMer(k, !!w.cfg.en, q === 'low' ? 0.5 : 1), 'coque'), mr = matiereRue(w);
    const mot = this.mot = new THREE.Group(); mot.position.set(-0.78, 0.7, -4.52); g.add(mot);
    this.lod = [0, 1].map(n => { const L = []; for (const [nom, m, P] of [['coque', mc, g], ['barque', mr, g], ['moteur', mr, mot]]) { const o = new THREE.Mesh(piece(nom + n), m); o.castShadow = q !== 'low' || nom === 'coque'; o.receiveShadow = true; o.visible = !n; P.add(o); L.push(o); } return L; }); this.pres = true;
    // l'eau embarquée : une nappe brune au fond de la coque
    const P = [], I = []; for (let j = 0; j <= 16; j++) { const t = 0.1 + 0.8 * j / 16, b = 0.05 + 0.92 * Math.sin(Math.PI * t ** 0.94) ** 0.56, ke = -0.46 + Math.abs(t * 2 - 1) ** 4.2, c = 1 - Math.pow(clamp((-0.08 - ke) / 1.1, 0, 1), 1.087), x = Math.max(0.03, b * Math.pow(Math.max(0, 1 - c * c), 0.37) - 0.05), z = 10.6 * (t - 0.5); P.push(-x, 0, z, x, 0, z); if (j < 16) { const o = j * 2; I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setIndex(I); ge.computeVertexNormals(); this.fond = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ color: 0x2f4f52, roughness: 0.08, transparent: true, opacity: 0.86 })); this.fond.visible = false; g.add(this.fond); G.scene.add(g);
  }
  // point de la pirogue (l vers l'avant, t vers la gauche) dans la ville
  pt(l, t = 0) { const s = Math.sin(this.heading), c = Math.cos(this.heading); return { x: this.pos.x + s * l + c * t, z: this.pos.z + c * l - s * t }; }
  get d() { return this.pos.z - this.w.shoreZ(this.pos.x); }
  place(x, z, h) { this.pos.set(x, 0, z); this.heading = h; this.speed = this.lat = this.yaw = this.vy = this.vt = this.vr = this.gaz = 0; this.ey0 = undefined; this.cl = 0.6; this.air = 0; this.eau(); this.y = this.hE; this.yc = this.y; this.tg = this.tE; this.rl = this.rE; this.pose(); }
  obs(out) { for (const z of [-3.6, 0, 3.6]) { const p = this.pt(z); out.push({ x: p.x, z: p.z, r: 1.1, ref: this }); } return out; }
  halt() { this.gaz = 0; this.steer = 0; }
  // hauteur de l'eau sous la coque : devant, derrière et sur les bords
  eau() {
    const e = this.w.eau, H = (l, t) => { const p = this.pt(l, t); return e.h(p.x, p.z); }, av = H(4.1, 0), ar = H(-4.1, 0), ag = H(2.3, 0.85), ad = H(2.3, -0.85), rg = H(-2.3, 0.85), rd = H(-2.3, -0.85); this.eAv = av;
    this.hE = (av + ar + ag + ad + rg + rd) / 6; this.pente = (av - ar) / 8.2; this.trav = (ag + rg - ad - rd) / 3.4; this.tE = -Math.atan(this.pente); this.rE = Math.atan(this.trav) * 0.8; this.vire = (rg - rd - ag + ad) / 1.7;
  }
  // flotter : pilonnement, tangage et roulis portés par l'eau ; sur une crête la coque s'envole, puis retombe
  flotte(dt) {
    dt = Math.min(dt, 0.05); this.eau(); const n = dt > 0.02 ? 2 : 1, h = dt / n, poids = this.aBord * 0.22 + (this.charge || 0) * 0.09, yE = this.hE - poids; let choc = 0;
    for (let i = 0; i < n; i++) {
      const g = this.y - yE, a = g > 0.3 ? -9.81 + 2 * Math.max(0, 0.9 - g) : -30 * g - 8.5 * this.vy; const v0 = this.vy; this.vy += a * h; this.y += this.vy * h; if (g > 0.3) this.air += h; else { if (this.air > 0.12 && v0 < -1.6) choc = Math.max(choc, -v0); this.air = 0; }
      const tE = this.tE - clamp(this.accX, -3, 3) * 0.018 - Math.max(0, this.speed) * 0.0062, rE = this.rE + clamp(this.yaw * this.speed * 0.05, -0.14, 0.14) + (this.gite || 0); this.vt += ((tE - this.tg) * 17 - this.vt * 5.4) * h; this.tg += this.vt * h; this.vr += ((rE - this.rl) * 15 - this.vr * 3.6) * h; this.rl += this.vr * h;
    }
    // l'étrave qui plonge claque sur l'eau
    const ey = this.y - Math.sin(this.tg) * 4.4 - this.eAv, ve = (ey - (this.ey0 ?? ey)) / Math.max(dt, 1e-3); this.ey0 = ey; if (ve < -2.3 && ey < 0.25 && !(this.cl > 0)) { choc = Math.max(choc, -ve); } this.cl = Math.max(0, (this.cl || 0) - dt);
    if (choc > 2.2 && !(this.cl > 0)) { this.cl = 0.8; this.claque(choc); }
    this.pose();
  }
  // qui parle se tourne vers celui qui écoute, puis reprend sa place
  regarde() { const T = this.G.time, dt = clamp(T - (this.tR || T), 0, 0.1); this.tR = T; for (const p in this.occ) { const ch = this.occ[p], o = ch && ch.siege; if (!o || +p === 0 || !ch.root || ch.root.parent !== this.mesh) continue; let a = (T - o.t < 0.5 ? o.but : o.f0) - o.f; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 1e-3) { o.f += clamp(a, -dt * 3.6, dt * 3.6); o.pose(); } } }
  pose() { this.regarde(); this.pos.y = this.y; this.mesh.rotation.set(this.tg, this.heading, this.rl); this.mot.rotation.y = -this.steer * 0.55; const f = this.fond; f.visible = this.aBord > 0.02; if (f.visible) { f.position.y = -0.2 + this.aBord * 0.42; f.scale.x = 1 + this.aBord * 0.3; f.rotation.z = -this.rl * 0.5; } }
  claque(f) {
    const X = this.G.route && this.G.route.fx, n = Math.min(26, 5 + f * 4 | 0), s = Math.sin(this.heading), c = Math.cos(this.heading); this.imp = Math.min(3.4, f * 0.45); if (this.sil) for (const t of [0.8, -0.8]) { const p = this.pt(3.3, t); this.sil.pousse(p.x, p.z, 1.9, 0.12 + f * 0.03, 0.95); }
    if (X) for (let i = 0; i < n; i++) { const g = i % 2 ? 1 : -1, l = 1.4 + Math.random() * 3.4, p = this.pt(l, g * 0.85), v = 1.4 + Math.random() * 2.2; X.souffle(p.x, this.eAv + 0.2, p.z, EMBRUN, { vx: c * g * v + s * this.speed * 0.6, vz: -s * g * v + c * this.speed * 0.6, vy: 1.6 + f * 0.62 * Math.random(), go: i % 3, s: 0.2 + Math.random() * 0.26, gr: 1.8, m: 0.7 + Math.random() * 0.5, a: i % 3 ? 0.5 : 0.13, g: 7 }); }
    if (this.i === 0) { audio.noise(0, 0.5, Math.min(1, 0.16 * f), 700, 90); audio.noise(0.04, 0.9, Math.min(0.5, 0.07 * f), 3600, 900, 'highpass'); }
  }
  // pilotage : gaz, barre, dérive ; les vagues poussent, tournent et freinent la coque
  drive(dt, m) {
    const v = this.speed, y = this.panne ? 0 : m.y, sv = Math.abs(v); this.gaz += (y - this.gaz) * Math.min(1, dt * 2.6); this.steer += (m.x - this.steer) * Math.min(1, dt * 3.4); this.imp = Math.max(0, this.imp - dt * 9);
    let a = this.gaz > 0 ? this.gaz * 2.9 : this.gaz * (v > 0.4 ? 2.6 : 1.3); a -= Math.sign(v) * (0.024 * v * v + 0.1 * sv) * (v < 0 ? 4 : 1) + 9.81 * clamp(this.pente, -0.4, 0.4) * 0.3; if (m.hand) a -= v * 1.1; if (this.frein) a -= v * this.frein; this.accX = a; this.speed = clamp(v + a * dt, -2.4, 13);
    const prise = Math.max(Math.min(1, sv / 2.4), Math.abs(this.gaz) * 0.7, this.panne ? 0.55 : 0), r = -this.steer * (0.17 + 0.33 * Math.min(1, sv / 4.5)) * prise * (v < -0.4 ? -1 : 1) + clamp(this.vire * 0.55, -0.5, 0.5); this.yaw += (r - this.yaw) * Math.min(1, dt * 1.8); this.heading += this.yaw * dt;
    this.lat += (-this.yaw * this.speed * 0.6 - this.lat * 1.25 - 9.81 * clamp(this.trav, -0.4, 0.4) * 0.12) * dt; const s = Math.sin(this.heading), c = Math.cos(this.heading); this.pos.x += (s * this.speed + c * this.lat) * dt; this.pos.z += (c * this.speed - s * this.lat) * dt; this.bornes(dt); this.flotte(dt); this.remous(dt);
    this.yc += (this.y - this.yc) * Math.min(1, dt * 1.7);
  }
  bornes(dt) { // le sable d'un côté, le large de l'autre, et les autres pirogues
    const w = this.w, P = this.pos, d = this.d, [d0, d1] = this.bd; if (d < d0 + 3) { this.speed *= Math.exp(-dt * (d0 + 3 - d) * 1.1 * (this.speed * Math.cos(this.heading) < 0 ? 1 : 0.1)); if (d < d0) P.z += (d0 - d) * Math.min(1, dt * 4); }
    const ex = Math.max(this.bx[0] - P.x, P.x - this.bx[1], 0), ed = Math.max(0, d - d1); this.loin = ex > 0 || ed > 0; if (this.loin) { const k = Math.min(1, dt * 0.35); P.x += (clamp(P.x, ...this.bx) - P.x) * k; P.z -= ed * k; this.speed *= Math.exp(-dt * Math.min(1.4, (ex + ed) * 0.05)); }
    const E = w.eau, L = []; if (!E.cache) for (const b of E.barques) if (Math.abs(b.x - P.x) < 11) { const z = w.shoreZ(b.x) + b.d; if (Math.abs(z - P.z) < 11) for (const u of [-3, 0, 3]) L.push([b.x + Math.cos(b.h) * u, z - Math.sin(b.h) * u]); } for (const o of this.autres || []) if (o !== this) for (const u of [-3.8, 0, 3.8]) { const p = o.pt(u); L.push([p.x, p.z]); }
    for (const [x, z] of L) for (const l of [-3.7, 0, 3.7]) { const p = this.pt(l), dx = p.x - x, dz = p.z - z, q = Math.hypot(dx, dz) || 1; if (q < 1.95) { P.x += dx / q * (1.95 - q); P.z += dz / q * (1.95 - q); if (Math.abs(this.speed) > 2) { this.imp = Math.abs(this.speed) * 0.4; audio.noise(0, 0.25, 0.5, 500, 90); } this.speed *= 0.55; } }
  }
  // sillage : l'étrave ouvre l'eau, l'hélice la blanchit
  remous(dt) {
    const s = this.sil; if (!s) return; const v = this.speed, sv = Math.abs(v), k = Math.min(1, sv / 8);
    if (sv > 0.4) { for (const g of [1, -1]) { const p = this.pt(3.5, g * 0.5); s.pousse(p.x, p.z, 1.15, sv * dt * 0.07, sv > 2.4 ? 0.22 + 0.6 * k : 0); const q = this.pt(1.2, g * 1.02); s.pousse(q.x, q.z, 0.75, sv * dt * 0.02, sv > 3 ? 0.18 + 0.45 * k : 0); } const p = this.pt(-4.9); s.pousse(p.x, p.z, 1.3, -sv * dt * 0.12, 0); }
    if (Math.abs(this.gaz) > 0.08 && !this.panne) { const p = this.pt(-5.9 - Math.random() * 0.6, -0.78 + (Math.random() - 0.5) * 0.5); s.pousse(p.x, p.z, 0.85, (Math.random() - 0.4) * 0.05, 0.4 + 0.6 * Math.abs(this.gaz)); }
    const X = this.G.route && this.G.route.fx; if (X && sv > 4.5) { this.eb = (this.eb || 0) + dt * (sv - 4) * (this.G.quality === 'low' ? 1.2 : 3); while (this.eb > 1) { this.eb--; const g = Math.random() < 0.5 ? 1 : -1, p = this.pt(3.4 + Math.random(), g * 0.62), S2 = Math.sin(this.heading), C2 = Math.cos(this.heading), l = 1.2 + Math.random() * 1.4; X.souffle(p.x, this.eAv + 0.12, p.z, EMBRUN, { vx: S2 * v * 0.35 + C2 * g * l, vz: C2 * v * 0.35 - S2 * g * l, vy: 0.9 + Math.random() * 0.9, go: Math.random() < 0.75, s: 0.13 + Math.random() * 0.14, gr: 1.4, m: 0.55, a: 0.3, g: 6 }); } }
  }
  // une pirogue sans pilote : elle dérive doucement vers son but
  derive(dt, x, z, h, k = 0.35) { this.pos.x += (x - this.pos.x) * Math.min(1, dt * k); this.pos.z += (z - this.pos.z) * Math.min(1, dt * k); let a = h - this.heading; while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; this.heading += a * Math.min(1, dt * k); this.speed = this.lat = this.yaw = this.accX = 0; this.steer *= Math.exp(-dt * 2); this.gaz = 0; this.flotte(dt); this.yc = this.y; }
  // un équipier mène la pirogue vers un point ; renvoie la distance qui reste
  vers(dt, x, z, vmax = 7, arret = 3) { const dx = x - this.pos.x, dz = z - this.pos.z, l = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - this.heading; while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; const v = l < arret ? 0 : Math.min(vmax, 0.5 + (l - arret) * 0.4) * (Math.abs(a) > 1 ? 0.45 : 1); this.drive(dt, { x: clamp(-a * 1.6, -1, 1), y: clamp((v - this.speed) * 0.9, -1, 1), hand: false }); return l; }
  // ce qui se voit : niveau de détail, trou dans l'eau, ombre de coque
  image(cam) { const c = cam.position, d = Math.hypot(c.x - this.pos.x, c.z - this.pos.z), pr = d < (this.G.quality === 'high' ? 70 : 42); if (pr !== this.pres) { this.pres = pr; this.lod.forEach((l, n) => l.forEach(o => { o.visible = !n === pr; })); } this.mesh.updateMatrixWorld(true); const on = this.mesh.visible && d < 260; ONDE.zBt.value[this.i].set(on ? 1 : 0, 0.42 + Math.min(0.5, Math.abs(this.speed) * 0.08), 0, 0); if (on) ONDE.zBat.value[this.i].copy(this.mesh.matrixWorld).invert(); }

  // ---------- à bord ----------
  tete(p, v) { const P = PL[p]; return this.mesh.localToWorld(v.set(P[0], P[2] + 0.75, P[1])); } // où se trouve la tête de la place p
  libre(p) { const o = this.occ[p]; if (o && (!o.root || o.root.parent === this.mesh)) return false; return true; }
  seat(ch, place = 0, drive = true, face = 0) {
    if (place && !this.libre(place) && this.occ[place] !== ch) place = [1, 2, 3, 4, 5, 6, 7].find(p => this.libre(p)) || 7; for (const p in this.occ) if (this.occ[p] === ch) delete this.occ[p]; this.occ[place] = ch; const P = PL[place], B = this.mesh, k = ch.hipScale, o = ch.siege = { f: face, f0: face, t: -9 }; B.add(ch.root); ch.root.visible = true; ch.pose = null;
    ch.currentName = null; ch.play('sit_chair_idle_neutral_01', 0); ch.mixer.update(0.05); const h = ch.bone('Bip01').position.clone(), pied = (x, z) => { const sf = Math.sin(o.f), cf = Math.cos(o.f); return [P[0] + x * cf + z * sf, P[1] - x * sf + z * cf]; }; o.pose = () => { const sf = Math.sin(o.f), cf = Math.cos(o.f); ch.root.rotation.set(0, o.f, 0); ch.root.position.set(P[0] - h.x * cf - h.z * sf, P[2] - h.y, P[1] + h.x * sf - h.z * cf); }; o.pose(); const yp = Math.max(-0.08, P[2] - 0.62 * k);
    const feet = () => { [0.13, -0.13].forEach((x, i) => { const q = pied(x, 0.5 * k); B.localToWorld(_k[i].set(q[0], yp, q[1])); }); return _k; };
    if (!place && drive) ch.pose = { assis: true, lean: 0.03, grip: 1, open: 0.45, toe: -0.05, look: () => -this.steer * 0.6, feet, hands: () => { B.localToWorld(_g[0].set(P[0] + 0.19, P[2] + 0.13, P[1] + 0.33 * k)); this.mot.localToWorld(_g[1].set(0.32, 0.075, 0.6)); return _g; } }; else ch.pose = { assis: true, lean: 0.02, open: 0.45, toe: -0.05, feet };
    B.updateMatrixWorld(true); ch.riderPose(ch.pose);
  }
  // debout au milieu de la pirogue, tourné vers le large (angle dans la ville)
  debout(ch, monde, l = -0.55, t = 0) { for (const p in this.occ) if (this.occ[p] === ch) delete this.occ[p]; this.mesh.add(ch.root); ch.pose = null; ch.root.position.set(t, -0.19, l); ch.root.rotation.set(0, monde - this.heading, 0); ch.root.visible = true; ch.currentName = null; ch.play('idle_neutral_01', 0); }
  // équipiers légers, dessinés avec la foule
  equipe(n = 2, look, places = [5, 4, 6, 3]) { this.renvoie(); if (!foule.ready) return; for (const p of places.slice(0, n)) { const P = PL[p]; this.occ[p] = { root: null }; this.figs.push(foule.add({ look: look ?? foule.pick(Math.random, 'm'), clip: 'sit', body: this.mesh, mesh: this.mesh, off: [P[0], P[2], P[1]], ry: p === 4 ? -0.35 : p === 5 ? 0.3 : 0, veh: this, place: p })); } }
  renvoie() { for (const f of this.figs) { foule.remove(f); delete this.occ[f.place]; } this.figs = []; }
  // dialogue à bord : la caméra se glisse derrière l'épaule de celui qui écoute
  plan(c, d) {
    const G = this.G, moi = G.player.ch, me = !this.gens[d.who], a = me ? moi : this.gens[d.who]; if (!me) this.der = a; const b = me ? this.der || Object.values(this.gens)[0] : moi; if (!a || !b) return false; const A = a.bone('Bip01_Head').getWorldPosition(_h), B2 = b.bone('Bip01_Head').getWorldPosition(_h2); if (d.dit !== d.who || !d.look) { d.dit = d.who; this.cote = (this.cote || 1) * -1; d.t = 0; } d.t = d.t || 0; (d.look = d.look || new THREE.Vector3()).copy(A);
    for (const [u, v] of [[a, b], [b, a]]) if (u.siege) { const p = u.root.position, q = v.root.position; u.siege.but = Math.atan2(q.x - p.x, q.z - p.z); u.siege.t = G.time; }
    let dx = A.x - B2.x, dz = A.z - B2.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const av = dx * Math.sin(this.heading) + dz * Math.cos(this.heading) > 0, s = Math.min(a.root.position.z, l < 2.6 ? b.root.position.z : 9) < -1.5 ? (av ? 1 : -1) : this.cote || 1, rec = l < 2.6 ? 0.62 : -(l - 2.1), k = Math.min(0.25, d.t * 0.03); c.position.set(B2.x - dx * (rec - k) - dz * 0.5 * s, Math.max(B2.y, A.y) + 0.17, B2.z - dz * (rec - k) + dx * 0.5 * s); c.lookAt(A.x + dz * 0.12 * s, A.y - 0.06, A.z - dx * 0.12 * s); return true;
  }
  dispose() { this.renvoie(); this.G.scene.remove(this.mesh); for (const l of this.lod[0]) if (l.material === this.mc) l.material.map.dispose(); this.mc.dispose(); this.fond.geometry.dispose(); this.fond.material.dispose(); ONDE.zBt.value[this.i].set(0, 0, 0, 0); }
}

// chapeau de paille, posé sur la tête à la place du casque ou des outils du personnage
export function coiffe(ch, w) {
  if (ch.coiffe || !piece('chapeau')) return; const os = ch.bone('Bip01_Head'); let sk = null; ch.model.traverse(o => { if (!o.isMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (/helmet|tools|hat/.test(m.name)) o.visible = false; else if (o.isSkinnedMesh && !sk) sk = o; }); if (!os || !sk) return;
  const i = sk.skeleton.bones.indexOf(os), c = ch.coiffe = new THREE.Mesh(piece('chapeau'), matiereRue(w)), T = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.2); T.setPosition(0, -0.004, 1.747); c.matrixAutoUpdate = false; c.matrix.copy(sk.skeleton.boneInverses[i]).multiply(T); c.castShadow = true; c.receiveShadow = true; os.add(c);
}

// ---------- le filet épervier : un disque de mailles lesté au bord ----------
let _maille; function maille() { if (_maille) return _maille; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 5; for (let i = -128; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } _maille = new THREE.CanvasTexture(c); _maille.wrapS = _maille.wrapT = THREE.RepeatWrapping; _maille.anisotropy = 4; return _maille; }
export class Filet {
  constructor(G, w) {
    this.G = G; this.w = w; const nr = this.nr = 8, na = this.na = 36, n = na + 1, P = new Float32Array((nr + 1) * n * 3), uv = [], I = []; this.R = 2.9; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * 6.2832, r = j / nr * this.R; uv.push(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7); if (j < nr && i < na) { const o = j * n + i; I.push(o, o + 1, o + n, o + n, o + 1, o + n + 1); } }
    const g = this.g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(P, 3); this.p.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xcfe6dc, alphaMap: maille(), alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.55, transparent: false })); this.m.frustumCulled = false; this.m.castShadow = G.quality !== 'low'; this.m.visible = false; G.scene.add(this.m);
    const N = 14; this.cp = new THREE.BufferAttribute(new Float32Array(N * 3), 3); const cg = new THREE.BufferGeometry(); cg.setAttribute('position', this.cp); this.c = new THREE.Line(cg, new THREE.LineBasicMaterial({ color: 0xd8c9a0 })); this.c.frustumCulled = false; this.c.visible = false; G.scene.add(this.c);
  }
  // forme : centre, rayon d'ouverture, hauteur de chaque point (r de 0 à 1, angle), rotation
  forme(cx, cz, r, y, tour = 0) { const { nr, na, p } = this, A = p.array; let k = 0; for (let j = 0; j <= nr; j++) { const u = j / nr; for (let i = 0; i <= na; i++) { const a = i / na * 6.2832 + tour, x = cx + Math.cos(a) * r * u, z = cz + Math.sin(a) * r * u; A[k++] = x; A[k++] = y(u, a, x, z); A[k++] = z; } } p.needsUpdate = true; this.g.computeVertexNormals(); this.m.visible = true; this.cx = cx; this.cz = cz; this.cy = A[1]; }
  vol(u, A, B) { const e = Math.min(1, u * 1.3), o = e * e * (3 - 2 * e), x = mix(A.x, B.x, u), z = mix(A.z, B.z, u), yb = this.w.eau.h(B.x, B.z) + 0.05, y0 = mix(A.y, yb, u * u) + Math.sin(Math.PI * Math.min(1, u * 1.04)) * 1.5; this.forme(x, z, this.R * (0.07 + 0.93 * o), (r, a) => y0 - (1 - o) * r * 0.9 + (1 - u) * o * 0.34 * Math.sin(a * 2 + u * 7) * r - r * r * 0.25 * (1 - u), u * 2.6); }
  coule(s) { const e = this.w.eau; this.forme(this.cx, this.cz, this.R * (1 - 0.12 * s), (r, a, x, z) => e.h(x, z) + 0.05 - s * (0.12 + 2.2 * r * r), 2.6); }
  hale(u, B, H) { const e = this.w.eau, x = mix(B.x, H.x, u * 0.86), z = mix(B.z, H.z, u * 0.86); this.forme(x, z, mix(this.R * 0.88, 0.5, ss(0, 1, u)), (r, a, X, Z) => { const w = e.h(X, Z); return mix(w + 0.1 * (1 - r) - r * r * 1.2 * (1 - u * 0.4), w + 0.35 - r * 0.7, ss(0.82, 1, u)); }, 2.6 + u); }
  corde(H, on = true) { this.c.visible = on; if (!on) return; const A = this.cp.array, n = A.length / 3; for (let i = 0; i < n; i++) { const u = i / (n - 1); A[i * 3] = mix(H.x, this.cx, u); A[i * 3 + 1] = mix(H.y, this.cy, u) - Math.sin(Math.PI * u) * 0.25; A[i * 3 + 2] = mix(H.z, this.cz, u); } this.cp.needsUpdate = true; }
  range() { this.m.visible = this.c.visible = false; }
  dispose() { this.G.scene.remove(this.m, this.c); this.g.dispose(); this.m.material.dispose(); this.c.geometry.dispose(); this.c.material.dispose(); }
}
