// Travailler avec son véhicule : livraisons (tricycle, pick-up, camion) et ligne de bus (minibus, autobus).
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { foule } from './foule.js';
import { makeMarker } from './npc.js';
import { fmt } from './economy.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r25 = v => Math.max(25, Math.round(v / 25) * 25), pick = a => a[Math.random() * a.length | 0];
// ce qu'on porte, d'où, pour qui ; f = fragilité ; don = on peut offrir la course
const LOTS = [
  { m: 'sac', x: ['RIZ', 'RICE'], from: 'market', to: 'orphanage', f: 0.7, don: 1, n: ['Sacs de riz pour l’orphelinat', 'Rice bags for the orphanage'], ok: ['Les enfants auront à manger toute la semaine. Merci !', 'The children will eat all week. Thank you!'] },
  { m: 'carton', x: ['BIBLES', 'BIBLES'], from: 'church', to: 'prison', f: 0.8, don: 1, n: ['Bibles pour les détenus', 'Bibles for the inmates'], ok: ['Ils les attendaient depuis des mois. « J’étais en prison, et vous êtes venus vers moi. »', 'They have waited for months. “I was in prison, and ye came unto me.”'] },
  { m: 'carton', x: ['MÉDICAMENTS', 'MEDICINE'], from: 'station', to: 'hospital', f: 1.6, n: ['Médicaments pour l’hôpital', 'Medicine for the hospital'], ok: ['Juste à temps pour la salle des urgences !', 'Just in time for the emergency room!'] },
  { m: 'bois', x: ['ÉCOLE', 'SCHOOL'], from: 'market', to: 'school', f: 0.9, don: 1, n: ['Tables-bancs pour l’école', 'Desks for the school'], ok: ['Fini, les élèves assis par terre !', 'No more pupils sitting on the floor!'] },
  { m: 'oeuf', x: ['ŒUFS', 'EGGS'], from: 'market', to: 'home', f: 2.6, n: ['Plateaux d’œufs : tout doux !', 'Trays of eggs: easy does it!'], ok: ['Voyons… pas un œuf de cassé ? Quel chauffeur !', 'Let me see… not one broken? What a driver!'] },
  { m: 'sac', x: ['CIMENT', 'CEMENT'], from: 'station', to: 'church', f: 0.4, don: 1, n: ['Ciment pour agrandir l’église', 'Cement to extend the church'], ok: ['« Si l’Éternel ne bâtit la maison, ceux qui la bâtissent travaillent en vain. »', '“Except the LORD build the house, they labour in vain that build it.”'] },
  { m: 'eau', x: ['EAU', 'WATER'], from: 'station', to: 'stadium', f: 0.8, n: ['Packs d’eau pour le stade', 'Water packs for the stadium'], ok: ['Les joueurs avaient soif. Dieu te bénisse !', 'The players were thirsty. God bless you!'] },
  { m: 'carton', x: ['TISSUS', 'FABRICS'], from: 'station', to: 'market', f: 0.7, n: ['Pagnes pour les vendeuses du marché', 'Fabrics for the market women'], ok: ['Quelles belles couleurs ! Tu as été rapide.', 'What lovely colours! You were quick.'] },
];
const BASE = { trike: [450, 0.8], pickup: [800, 1.1], truck: [1600, 1.9] }, TEX = {};
function image(m, txt) {
  const k = m + txt; if (TEX[k]) return TEX[k]; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), R = Math.random, base = { sac: '#cbb58c', carton: '#b98a57', bois: '#a87542', oeuf: '#b7a78c', eau: '#9fc9dd' }[m]; g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  if (m === 'sac') for (let i = 0; i < 256; i += 3) { g.fillStyle = `rgba(${i % 2 ? 255 : 60},${i % 2 ? 240 : 40},${i % 2 ? 200 : 10},.09)`; g.fillRect(0, i, 256, 1.5); g.fillRect(i, 0, 1.5, 256); }
  else if (m === 'bois') for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${60 + R() * 60},${30 + R() * 30},10,${0.1 + R() * 0.22})`; g.fillRect(0, i * 43, 256, 41); g.fillStyle = 'rgba(25,12,4,.75)'; g.fillRect(0, i * 43 + 40, 256, 3); for (let j = 0; j < 9; j++) { g.fillStyle = 'rgba(50,25,8,.18)'; g.fillRect(0, i * 43 + R() * 40, 256, 1); } }
  else if (m === 'oeuf') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = 'rgba(60,45,25,.4)'; g.beginPath(); g.arc(x * 32 + 16, y * 32 + 18, 13, 0, 7); g.fill(); g.fillStyle = (x + y) % 5 ? '#f0e2cc' : '#d9a77a'; g.beginPath(); g.ellipse(x * 32 + 16, y * 32 + 15, 9, 11, 0, 0, 7); g.fill(); }
  else if (m === 'eau') for (let x = 0; x < 6; x++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x * 43 + 6, 0, 7, 256); g.fillStyle = 'rgba(20,70,120,.35)'; g.fillRect(x * 43 + 38, 0, 4, 256); }
  else { g.fillStyle = 'rgba(240,225,190,.55)'; g.fillRect(112, 0, 32, 256); g.fillStyle = 'rgba(70,40,15,.35)'; g.fillRect(0, 126, 256, 3); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(40,25,10,${R() * 0.09})`; g.fillRect(R() * 256, R() * 256, R() * 22, R() * 3); }
  if (m !== 'oeuf') { g.fillStyle = m === 'eau' ? '#0d3f7a' : 'rgba(35,20,10,.82)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.min(64, 330 / txt.length * 1.5)}px Impact,"Arial Black",sans-serif`; g.fillText(txt, 128, 128, 232); }
  const t = TEX[k] = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function boite(w, h, d, r) { const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3(), H = [w / 2 - r, h / 2 - r, d / 2 - r]; for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); c.set(...['x', 'y', 'z'].map((k, j) => Math.max(-H[j], Math.min(H[j], q[k])))); q.sub(c); if (q.lengthSq() > 1e-8) q.normalize().multiplyScalar(r); q.add(c); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); return g; }
const FORM = { sac: [0.36, 0.17, 0.52, 0.08], carton: [0.38, 0.28, 0.4, 0.012], bois: [0.4, 0.3, 0.42, 0.01], oeuf: [0.38, 0.1, 0.4, 0.02], eau: [0.34, 0.24, 0.4, 0.03] };
// la charge posée sur le plateau
export function charge(type, m, txt) {
  const [w, h, d, r] = FORM[m], P = type === 'trike' ? { y: 0.84, z0: -1.98, z1: -0.86, x: 0.5 } : { y: 0.67, z0: -2.5, z1: -1.2, x: 0.56 }, nx = Math.max(1, Math.floor(P.x * 2 / (w + 0.012))), nz = Math.floor((P.z1 - P.z0) / (d + 0.012)), ny = m === 'oeuf' ? 6 : m === 'sac' ? 4 : 2, n = nx * nz * ny, mat = new THREE.MeshStandardMaterial({ map: image(m, txt), roughness: m === 'eau' ? 0.25 : 0.88 }), im = new THREE.InstancedMesh(boite(w, h, d, r), mat, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), R = Math.random; let i = 0;
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { if (y === ny - 1 && R() < 0.3) continue; e.set((R() - 0.5) * 0.04, (R() - 0.5) * (m === 'sac' ? 0.22 : 0.07), (R() - 0.5) * 0.04); M.compose(new THREE.Vector3((x - (nx - 1) / 2) * (w + 0.012), P.y + h * (y + 0.5) * 0.97, P.z0 + d / 2 + z * (d + 0.012)), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i++, M); }
  im.count = i; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
}

export class Tournees {
  constructor(G) { this.G = G; this.a = null; this.F = []; }
  get world() { return this.G.world; }
  // touche J : le bon travail pour le bon véhicule
  toggle() {
    const G = this.G, pl = G.player, v = pl.vehicle; if (this.a) return this.fin(); if (G.eco.job || !v || !v.owned || pl.passenger || G.eco.ride || G.missions.active) return G.eco.toggleZemJob();
    if (BASE[v.type]) this.lot(v); else if (v.type === 'minibus' || v.type === 'bus') this.ligne(v); else G.eco.toggleZemJob();
  }
  vise(p) { if (!this.mk) { this.mk = makeMarker(0x7dd87d); this.G.scene.add(this.mk); } this.mk.visible = !!p; if (p) this.mk.position.set(p.x, 0, p.z); this.a.t = p; }
  bord(k) { const p = this.world.pois[k], s = this.world.roadside(p.x, p.z, 4, -1.3); return { x: s.x, z: s.z, h: s.h, k }; }
  // ---------- livraisons ----------
  lot(v) {
    const w = this.world, pp = v.pos, L0 = LOTS.filter(l => w.pois[l.from] && w.pois[l.to] && D(w.pois[l.from], w.pois[l.to]) > 160 && l.n !== this.last).sort((a, b) => D(w.pois[a.from], pp) - D(w.pois[b.from], pp)); if (!L0.length) return this.G.eco.toggleZemJob(); const l = pick(L0.slice(0, 5)); this.last = l.n;
    const old = this.a; this.a = { k: 'lot', v, l, s: 'vers', n: old ? old.n : 0, gain: old ? old.gain : 0 }; this.vise(this.bord(l.from)); audio.sfx('pick'); ui.toast(`📦 ${L(l.n)}`, true, 4800);
  }
  casse(dt, v, f) { const a = this.a; let d = 0; if (v.imp > 1) d += Math.min(0.3, v.imp * 0.028); const g = Math.abs((v.yaw || 0) * v.speed); if (g > 6) d += (g - 6) * 0.011 * dt; if (Math.abs(v.accX) > 9.5) d += (Math.abs(v.accX) - 9) * 0.006 * dt; if (v.ground && Math.abs(v.speed) > 11) d += 0.011 * dt; if (d) a.q = Math.max(0, a.q - d * f); }
  majLot(dt) {
    const G = this.G, a = this.a, v = a.v, here = G.player.vehicle === v, l = a.l; if (!here) return;
    const near = D(v.pos, a.t) < 8.5 && Math.abs(v.speed) < 1.2;
    if (a.s === 'vers' && near) { a.s = 'charge'; a.w = 2.6; a.q = 1; }
    else if (a.s === 'charge') { a.w -= dt; if ((a.b = (a.b || 0) - dt) <= 0) { a.b = 0.42; audio.noise(0, 0.12, 0.3, 500, 160); } if (a.w <= 0) { if (v.type !== 'truck') { a.m = charge(v.type, l.m, L(l.x)); v.b.body.add(a.m); } a.s = 'route'; this.vise(this.bord(l.to)); a.len = Math.max(200, D(v.pos, a.t) * 1.3); audio.sfx('win'); ui.toast(L(['Chargé ! Roule doucement, la cargaison doit arriver entière.', 'Loaded! Drive gently, the cargo must arrive whole.']), true, 4200); } }
    else if (a.s === 'route') { this.casse(dt, v, l.f); if (near) { a.s = 'fin'; this.livre(); } }
  }
  async livre() {
    const G = this.G, a = this.a, l = a.l, B = BASE[a.v.type], full = a.q > 0.94, pay = r25((B[0] + a.len * B[1]) * (0.45 + 0.55 * a.q) * (full ? 1.25 : 1) * (1 + (G.route ? G.route.bonus() : 0))); if (a.m) { a.v.b.body.remove(a.m); a.m.dispose(); a.m.geometry.dispose(); a.m = null; }
    const who = L({ orphanage: ['Mère Afi', 'Mother Afi'], prison: ['Aumônier', 'Chaplain'], hospital: ['Infirmière', 'Nurse'], school: ['Directeur', 'Headteacher'], church: ['Pasteur', 'Pastor'], stadium: ['Entraîneur', 'Coach'], market: ['Vendeuse', 'Market woman'], home: ['Voisine', 'Neighbour'] }[l.to] || ['Client', 'Customer']); let gift = false;
    if (l.don) gift = await ui.choose(who, `${L(l.ok)} ${L(['Combien te doit-on ?', 'How much do we owe you?'])}`, [L([`C’est offert. (+6 amour)`, `It’s a gift. (+6 love)`]), `${fmt(pay)}`]) === 0; else await ui.say(who, full ? L(l.ok) : L(['Hmm, il y a un peu de casse… La prochaine fois, plus doucement.', 'Hmm, some of it is broken… Gentler next time.']));
    if (this.a !== a) return; if (gift) { G.reward({ love: 6, faith: 2 }, true); S.given = (S.given || 0) + pay; } else { G.eco.earn(pay); a.gain += pay; G.reward({ wisdom: full ? 2 : 1 }, true); }
    a.n++; S.jobs = (S.jobs || 0) + 1; S.livres = (S.livres || 0) + 1; if (G.daily) { G.daily.track('cargo', 1); if (S.livres >= 10) G.daily.trophy('cargo'); } ui.toast(gift ? L(['🎁 Course offerte. « Il y a plus de bonheur à donner qu’à recevoir. » — Actes 20:35', '🎁 Trip offered. “It is more blessed to give than to receive.” — Acts 20:35']) : `+${fmt(pay)}${full ? ' · ' + L(['rien n’est cassé !', 'nothing broken!']) : ''}`, true, 5000); save(); this.lot(a.v);
  }
  // ---------- ligne de bus ----------
  ligne(v) {
    const w = this.world, P = ['market', 'station', 'school', 'hospital', 'church', 'stadium', 'landmark', 'park', 'home', 'beach'].filter(k => w.pois[k]).map(k => this.bord(k)), A = []; for (const p of P) if (A.every(q => D(p, q) > 90)) A.push(p); if (A.length < 3) return this.G.eco.toggleZemJob();
    let c = v.pos; const R = []; while (A.length && R.length < 6) { A.sort((a, b) => D(a, c) - D(b, c)); const q = A.shift(); R.push(q); c = q; } const a = this.a = { k: 'bus', v, R, i: 0, s: 'vers', q: 1, n: 0, gain: 0, on: 0, pile: 0, seats: 1 + (v.model.dos || []).length }; this.attend(); ui.toast(L([`🚌 Ligne ouverte : ${R.length} arrêts. Sois à l’heure et conduis en douceur.`, `🚌 Line open: ${R.length} stops. Be on time and drive smoothly.`]), true, 5200);
  }
  attend() { const a = this.a, s = a.R[a.i], w = this.world, big = a.v.type === 'bus', n = a.i === a.R.length - 1 ? 0 : 2 + (Math.random() * (big ? 6 : 3) | 0), ux = Math.sin(s.h), uz = Math.cos(s.h), sd = w.cfg.left ? 1 : -1; this.vise(s); a.left = Math.round(D(a.v.pos, s) * 1.45 / (big ? 7.5 : 9) + 22); a.q0 = []; if (foule.ready) for (let i = 0; i < n; i++) { const o = (i - n / 2) * 0.85, b = 1.7 + (i % 2) * 0.55, f = w.freeNear(s.x + ux * o + uz * b * sd * -1, s.z + uz * o - ux * b * sd * -1, 0.3); a.q0.push(foule.add({ look: foule.pick(Math.random, Math.random() < 0.15 ? 'k' : null, false), clip: i === 0 ? 'wave' : pick(['idle', 'phone', 'talk']), x: f.x, z: f.z, y: w.groundY(f.x, f.z), h: Math.atan2(s.x - f.x, s.z - f.z) })); } else a.vides = n; }
  majBus(dt) {
    const G = this.G, a = this.a, v = a.v, s = a.R[a.i]; for (const p of this.F) { p.t -= dt; p.f.x += p.vx * dt; p.f.z += p.vz * dt; p.f.y = this.world.groundY(p.f.x, p.f.z); if (p.t <= 0) foule.remove(p.f); } this.F = this.F.filter(p => p.t > 0); if (G.player.vehicle !== v) return;
    if (a.s === 'vers') { a.left -= dt; this.casse(dt, v, 0.8); if (D(v.pos, s) < 9 && Math.abs(v.speed) < 1) { a.s = 'arret'; a.w = 0.6; a.out = a.i === a.R.length - 1 ? a.on : Math.min(a.on, Math.round(Math.random() * a.on * 0.55)); if (a.left > 0) { a.pile++; ui.toast(L(['⏱ À l’heure !', '⏱ On time!']), true, 1800); } audio.noise(0, 0.5, 0.18, 4200, 1800, 'highpass'); } return; }
    if (Math.abs(v.speed) > 1.4) { v.speed *= Math.exp(-dt * 6); } a.w -= dt; if (a.w > 0) return; a.w = 0.32;
    const sd = this.world.cfg.left ? 1 : -1, px = v.pos.x + Math.cos(v.heading) * sd * 1.7, pz = v.pos.z - Math.sin(v.heading) * sd * 1.7;
    if (a.out > 0) { a.out--; a.on--; const g = v.figs.pop(); if (g) { foule.remove(g); const h = v.heading + (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5, f = foule.add({ look: g.look, clip: 'walk', x: px, z: pz, y: this.world.groundY(px, pz), h }); this.F.push({ f, vx: Math.sin(h) * 1.3, vz: Math.cos(h) * 1.3, t: 6 }); } return; }
    const q = a.q0.shift(); if (q) { foule.remove(q); a.on++; a.n++; a.gain += v.type === 'bus' ? 100 : 150; audio.sfx('coin'); if (v.figs.length < a.seats - 1) { const h = v.hip(v.figs.length + 1); v.figs.push(foule.add({ look: foule.looks[q.look] && foule.looks[q.look].poses ? q.look : foule.pick(), clip: 'sit', body: v.b.body, mesh: v.mesh, off: [h.x, h.y, h.z], veh: v })); } return; }
    a.i++; if (a.i >= a.R.length) return this.bilan(); a.s = 'vers'; this.attend(); ui.toast(`🔔 ${L(['Prochain arrêt', 'Next stop'])} : ${this.nom(a.R[a.i].k)}`, false, 2600);
  }
  nom(k) { const d = this.G.eco.destinations().find(q => q.key === k || q.k === k); return d ? d.label : L({ market: ['Marché', 'Market'], station: ['Gare', 'Station'], school: ['École', 'School'], hospital: ['Hôpital', 'Hospital'], church: ['Église', 'Church'], stadium: ['Stade', 'Stadium'], landmark: ['Centre', 'Centre'], park: ['Jardin', 'Garden'], home: ['Quartier', 'Home'], beach: ['Bord de mer', 'Seafront'] }[k] || ['Arrêt', 'Stop']); }
  async bilan() {
    const a = this.a, G = this.G, N = a.R.length, st = 1 + (a.pile >= N - 1 ? 1 : 0) + (a.q > 0.85 ? 1 : 0), bonus = r25(a.gain * [0, 0, 0.3, 0.7][st]), tot = a.gain + bonus; this.fin(true); G.eco.earn(tot); G.reward({ love: 2 + st, wisdom: st }, true); S.jobs = (S.jobs || 0) + 1; S.lignes = (S.lignes || 0) + 1; if (G.daily) { G.daily.track('cargo', 1); if (st === 3) G.daily.trophy('busline'); } audio.sfx('grade'); save();
    await ui.modal(`<div class="badge">🚌</div><h2>${L(['Ligne terminée !', 'Line completed!'])}</h2><p style="font-size:34px;letter-spacing:6px;margin:4px">${'★'.repeat(st)}<span style="opacity:.3">${'★'.repeat(3 - st)}</span></p><p>${L(['Passagers', 'Passengers'])} : <b>${a.n}</b> · ${L(['À l’heure', 'On time'])} : <b>${a.pile}/${N}</b> · ${L(['Confort', 'Comfort'])} : <b>${Math.round(a.q * 100)} %</b></p><p><b style="color:var(--gold)">+${fmt(tot)}</b></p><div class="scripture">${L(['« Quiconque veut être grand parmi vous, qu’il soit votre serviteur. » — Matthieu 20:26', '“Whosoever will be great among you, let him be your minister.” — Matthew 20:26'])}</div>`, [L(['Merci !', 'Thank you!'])]);
  }
  fin(muet) { const a = this.a; if (!a) return; this.a = null; if (this.mk) { this.G.scene.remove(this.mk); this.mk = null; } if (a.m) { a.v.b.body.remove(a.m); a.m.dispose(); } for (const f of a.q0 || []) foule.remove(f); if (a.k === 'bus') { for (const f of a.v.figs) foule.remove(f); a.v.figs = []; } for (const p of this.F) foule.remove(p.f); this.F = []; if (!muet) { if (a.k === 'bus' && a.gain) this.G.eco.earn(a.gain); ui.toast(L([`Travail terminé. Gagné : ${fmt(a.gain)}`, `Work finished. Earned: ${fmt(a.gain)}`]), true); save(); } }
  status() {
    const a = this.a; if (!a) return null; const p = Math.round((a.q ?? 1) * 100); if (a.k === 'lot') return { title: `📦 ${L(a.l.n)}`, text: a.s === 'vers' ? L(['Va chercher la marchandise', 'Go and pick up the goods']) : a.s === 'charge' ? L(['Chargement…', 'Loading…']) : `${L(['Cargaison', 'Cargo'])} ${p} %`, x: a.t.x, z: a.t.z };
    return { title: `🚌 ${this.nom(a.R[Math.min(a.i, a.R.length - 1)].k)} · ${a.i + 1}/${a.R.length}`, text: a.s === 'arret' ? L(['Les passagers montent…', 'Passengers are boarding…']) : `${a.left > 0 ? '⏱ ' + Math.ceil(a.left) + ' s' : L(['en retard', 'late'])} · ${L(['Confort', 'Comfort'])} ${p} % · 👥 ${a.on}`, x: a.t.x, z: a.t.z };
  }
  update(dt) { const a = this.a; if (!a) return; if (this.mk) this.mk.userData.dia.rotation.y += dt * 2; if (this.G.vehicles.indexOf(a.v) < 0 || this.G.missions.active) return this.fin(); if (ui.busy) return; if (a.k === 'lot') this.majLot(dt); else this.majBus(dt); }
  dispose() { this.fin(true); }
}
