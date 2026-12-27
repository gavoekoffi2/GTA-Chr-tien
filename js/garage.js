// Garage : acheter, choisir, peindre, décorer et régler ses véhicules, dans une salle d'exposition en 3D.
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui, esc } from './ui.js';
import { audio, HORNS } from './audio.js';
import { Vehicle, MODELS } from './vehicles.js';
import { makeMarker } from './npc.js';
import { setOwnText, slogans } from './cars.js';
import { Studio } from './studio.js';
import { Lavage } from './lavage.js';
import { fmt } from './economy.js';
import { ami } from './fruits.js';

// chaque véhicule porte un nom de la Bible (ou de chez nous), et ce que ce nom veut dire
export const CARS = {
  scooter: { n: 'COLIBRI 50', two: 1, p: 9000, k: ['Scooter', 'Scooter'], pl: 2, c: 0xf4f4f0, m: ['Petit, léger, jamais inquiet du lendemain.', 'Small, light, never worried about tomorrow.'], v: ['« Regardez les oiseaux du ciel… votre Père céleste les nourrit. » — Matthieu 6:26', '"Behold the fowls of the air… your heavenly Father feedeth them." — Matthew 6:26'] },
  moto: { n: 'ZEM 125', two: 1, p: 12000, k: ['Moto', 'Motorbike'], pl: 2, c: 0x1f5fa8, m: ['Zémidjan : « emmène-moi vite », en langue fon.', 'Zémidjan: “take me there fast”, in the Fon language.'], v: ['« Tout ce que ta main trouve à faire avec ta force, fais-le. » — Ecclésiaste 9:10', '"Whatsoever thy hand findeth to do, do it with thy might." — Ecclesiastes 9:10'] },
  trike: { n: 'CYRÈNE', two: 1, p: 22000, k: ['Tricycle cargo', 'Cargo tricycle'], pl: 3, load: '400 kg', c: 0xb3261e, m: ['Simon de Cyrène a aidé Jésus à porter la croix.', 'Simon of Cyrene helped Jesus carry the cross.'], v: ['« Portez les fardeaux les uns des autres. » — Galates 6:2', '"Bear ye one another’s burdens." — Galatians 6:2'] },
  hatch: { n: 'COLOMBE', p: 24000, k: ['Citadine', 'City car'], pl: 4, c: 0xb3122a, m: ['La colombe : la paix et la douceur au volant.', 'The dove: peace and gentleness behind the wheel.'], v: ['« Soyez donc prudents comme les serpents, et simples comme les colombes. » — Matthieu 10:16', '"Be ye therefore wise as serpents, and harmless as doves." — Matthew 10:16'] },
  sedan: { n: 'BÉTHEL', p: 30000, k: ['Berline', 'Saloon'], pl: 5, c: 0xf4f4f0, m: ['Béthel : « maison de Dieu », en hébreu.', 'Bethel: “house of God”, in Hebrew.'], v: ['« Certainement, l’Éternel est en ce lieu, et moi, je ne le savais pas ! » — Genèse 28:16', '"Surely the LORD is in this place; and I knew it not." — Genesis 28:16'] },
  pickup: { n: 'NÉHÉMIE', p: 45000, k: ['Pick-up', 'Pick-up'], pl: 4, load: '900 kg', c: 0x6fb3dd, m: ['Néhémie a rebâti les murailles de Jérusalem.', 'Nehemiah rebuilt the walls of Jerusalem.'], v: ['« Levons-nous, et bâtissons ! » — Néhémie 2:18', '"Let us rise up and build." — Nehemiah 2:18'] },
  suv: { n: 'SINAÏ', p: 55000, k: ['Tout-terrain', 'Off-roader'], pl: 5, c: 0x15161a, m: ['La montagne où Dieu donna ses commandements.', 'The mountain where God gave his commandments.'], v: ['« Je lève mes yeux vers les montagnes… Le secours me vient de l’Éternel. » — Psaume 121:1-2', '"I will lift up mine eyes unto the hills… My help cometh from the LORD." — Psalm 121:1-2'] },
  minibus: { n: 'ARCHE', p: 60000, k: ['Minibus', 'Minibus'], pl: 9, c: 0xf4f4f0, m: ['De la place pour toute la maison, comme chez Noé.', 'Room for the whole household, like Noah’s.'], v: ['« Entre dans l’arche, toi et toute ta maison. » — Genèse 7:1', '"Come thou and all thy house into the ark." — Genesis 7:1'] },
  truck: { n: 'SAMSON', p: 100000, k: ['Camion', 'Truck'], pl: 2, load: '8 t', c: 0xb3261e, m: ['Sa force ne venait pas de lui : elle venait de Dieu.', 'His strength was not his own: it came from God.'], v: ['« Je puis tout par celui qui me fortifie. » — Philippiens 4:13', '"I can do all things through Christ which strengtheneth me." — Philippians 4:13'] },
  bus: { n: 'EXODE', p: 120000, k: ['Autobus', 'Bus'], pl: 37, c: 0xf4f4f0, m: ['Tout un peuple en marche vers la liberté.', 'A whole people marching to freedom.'], v: ['« Parle aux enfants d’Israël, et qu’ils marchent. » — Exode 14:15', '"Speak unto the children of Israel, that they go forward." — Exodus 14:15'] },
};
const COLORS = [[0xf4f4f0, 'Blanc neige', 'Snow white'], [0x15161a, 'Noir ébène', 'Ebony black'], [0x8f979f, 'Gris perle', 'Pearl grey'], [0xb3122a, 'Rouge grenade', 'Pomegranate red'], [0x9c2f18, 'Rouge latérite', 'Laterite red'], [0xd8601a, 'Orange harmattan', 'Harmattan orange'], [0xf0ae00, 'Jaune soleil', 'Sun yellow'], [0xb98a22, 'Or du Temple', 'Temple gold'], [0x3c8a35, 'Vert manguier', 'Mango green'], [0x0c5238, 'Vert palmier', 'Palm green'],
  [0x0f8a8c, 'Turquoise lagune', 'Lagoon turquoise'], [0x6fb3dd, 'Bleu ciel', 'Sky blue'], [0x1f5fa8, 'Bleu roi', 'Royal blue'], [0x14294f, 'Bleu nuit', 'Midnight blue'], [0x6a1f5e, 'Pourpre de Lydie', 'Lydia’s purple'], [0xd0437a, 'Rose bougainvillier', 'Bougainvillea pink'], [0xc9b084, 'Sable du désert', 'Desert sand'], [0x4a2c1b, 'Brun cacao', 'Cocoa brown']];
const FINS = [[['Vernis', 'Gloss'], 1], [['Métallisé', 'Metallic'], 1.4], [['Mat', 'Matt'], 1.4], [['Nacré', 'Pearl'], 2]];
export const GLOW = [[0, 'Aucune', 'None'], [0xffb62e, 'Or', 'Gold'], [0xdfe9ff, 'Blanche', 'White'], [0x2f7bff, 'Bleue', 'Blue'], [0x27d07a, 'Verte', 'Green'], [0xff4fa0, 'Rose', 'Pink']];
const TUNE = [
  { ic: '⚙', n: ['Moteur', 'Engine'], l: [['Révision complète', 'Full service'], ['Carburateur et échappement', 'Carburettor and exhaust'], ['Moteur préparé', 'Tuned engine']] },
  { ic: '🛑', n: ['Freins', 'Brakes'], l: [['Plaquettes neuves', 'New pads'], ['Disques ventilés', 'Vented discs'], ['Freins sport', 'Sport brakes']] },
  { ic: '🛞', n: ['Pneus', 'Tyres'], l: [['Pneus neufs', 'New tyres'], ['Pneus mixtes', 'All-terrain tyres'], ['Pneus sport', 'Sport tyres']] },
];
const TABS = [['auto', '🚘', ['Parc', 'Fleet']], ['paint', '🎨', ['Couleur', 'Colour']], ['deco', '✍️', ['Déco', 'Style']], ['horn', '📯', ['Klaxon', 'Horn']], ['tune', '🔧', ['Réglages', 'Tuning']], ['wash', '🧽', ['Laver', 'Wash']]];
const ORDER = Object.keys(CARS), heavy = t => t === 'bus' || t === 'truck' || t === 'minibus', hex = c => '#' + c.toString(16).padStart(6, '0'), clean = s => s.replace(/[<>&"\u0000-\u001f]/g, '').replace(/\s+/g, ' ').toUpperCase();
const paintCost = (t, f) => Math.round((CARS[t].two ? 1000 : heavy(t) ? 5000 : 2500) * FINS[f][1] / 100) * 100, tuneCost = (t, l) => Math.max(500, Math.round(CARS[t].p * [0.08, 0.15, 0.25][l] / 100) * 100);
const el = (h, c) => { const d = document.createElement('div'); d.innerHTML = h; const e = d.firstElementChild; if (c) e.className = c; return e; };

export class Garage {
  constructor(G) { this.G = G; this.on = false; this.tab = 'auto'; this.cars = CARS; }
  // ---------- ce que le joueur possède ----------
  ensure() {
    const g = S.garage || (S.garage = { v: {}, two: null, four: null, h: {} });
    if (S.owned.moto && !g.two) { g.v.moto = g.v.moto || this.rec('moto', S.fuel.moto); g.two = 'moto'; } if (S.owned.car && !g.four) { g.v.sedan = g.v.sedan || this.rec('sedan', S.fuel.car); g.four = 'sedan'; } return g;
  }
  rec(t, fuel) { return { t, c: CARS[t].c, f: 0, s: '', x: '', h: 0, u: [0, 0, 0], g: 0, km: 0, d: 0.12, fuel: fuel ?? (CARS[t].two ? 4 : 20) }; }
  has(t) { return !!this.ensure().v[t]; }
  get count() { return Object.keys(this.ensure().v).length; }
  give(t, color) { const g = this.ensure(), two = !!CARS[t].two; if (!g.v[t]) { g.v[t] = this.rec(t); if (color !== undefined) g.v[t].c = color; } S.owned[two ? 'moto' : 'car'] = true; g[two ? 'two' : 'four'] = t; save(); return g.v[t]; }
  // réglages : du neuf, jamais cumulés deux fois
  tune(v, r = v.rec, moteur = !!(S.up && S.up.engine)) {
    const M = v.model, u = S.up || {}, [e, b, p] = r ? r.u : [0, 0, 0]; v.regl = [e, b, p, moteur ? 1 : 0]; v.maxSpeed = M.v * (moteur ? 1.15 : 1) * (1 + e * 0.055); v.up = { engine: (moteur ? 1.18 : 1) * (1 + e * 0.1), brake: 1 + b * 0.16, grip: 1 + p * 0.09, eco: 1 - e * 0.05 }; v.tank0 = v.tank0 || v.tank; v.tank = v.tank0 * (u.tank ? 1.6 : 1); v.upg = true; return v;
  }
  texts(r) { const k = CARS[r.t].two ? 0 : 1; setOwnText(16 + k, r.s); setOwnText(18 + k, r.x); return { rs: r.s ? 16 + k : 15, rp: r.x ? 18 + k : r.t.length % 3 }; }
  make(r) {
    const G = this.G, v = new Vehicle(r.t, r.c, G.scene, { rhd: !!G.world.cfg.left, dirt: { value: r.d }, ...this.texts(r) }); v.rec = r; v.owned = true; v.b.paint(r.c, r.f); v.b.glow(GLOW[r.g][0]); this.tune(v); v.fuel = Math.min(v.tank, r.fuel); v.d0 = 0;
    v.marker = makeMarker(0x7dd87d, false); v.marker.userData.dia.position.y = CARS[r.t].two ? 1.9 : heavy(r.t) ? 3.4 : 2.2; G.scene.add(v.marker); const d = v.dispose.bind(v); v.dispose = () => { this.sync(v); G.scene.remove(v.marker); d(); }; G.vehicles.push(v); return v;
  }
  sync(v) { const r = v.rec; if (!r) return; r.fuel = Math.round(v.fuel * 100) / 100; r.d = Math.round(v.dirt.value * 1000) / 1000; const m = v.moved || 0; r.km = Math.round((r.km + (m - v.d0) / 1000) * 1000) / 1000; v.d0 = m; S.fuel[CARS[r.t].two ? 'moto' : 'car'] = r.fuel; }
  drop(v) { const G = this.G, i = G.vehicles.indexOf(v); if (G.player.vehicle === v) G.player.exit(); if (i >= 0) G.vehicles.splice(i, 1); v.dispose(); }
  out(two) { return this.G.vehicles.find(v => v.rec && !!CARS[v.rec.t].two === two); }
  // fait venir le véhicule choisi près du joueur : 'moto' = deux-roues, sinon quatre roues
  spawn(kind) {
    const two = kind === 'moto', g = this.ensure(), t = two ? g.two : g.four, G = this.G; if (!t || !g.v[t]) return null; let v = this.out(two); if (v && (v.rec !== g.v[t] || v.old)) { this.drop(v); v = null; } if (!v) v = this.make(g.v[t]);
    const pp = G.player.pos, big = heavy(t), s = G.world.roadside(pp.x, pp.z, two ? 2.5 : big ? 12 : 8), p = G.world.freeNear(s.x, s.z, big ? 2 : 1.2); v.place(p.x, p.z, s.h); v.pos.y = G.world.groundY(p.x, p.z); this.tune(v); return v;
  }
  horn() { const v = this.G.player.vehicle, r = v && v.rec; audio.horn(v ? v.isMoto : true, r ? r.h : 0); if (r && HORNS[r.h] && HORNS[r.h].song) this.sing(); }
  // un klaxon qui chante : les passants reprennent l'air en chœur
  sing() { const G = this.G, now = G.time; if (now - (this.sang || -99) < 9) return; this.sang = now; if (G.passants && G.passants.cheer) G.passants.cheer(G.player.pos, 24); }

  // ---------- la salle ----------
  blocked() { const G = this.G; return (G.missions && G.missions.active) || (G.act && G.act.active) || (G.eco && (G.eco.ride || (G.eco.job && G.eco.job.client))) || G.cinema.active; }
  async open(o = {}) {
    if (this.on) return; const G = this.G, pl = G.player; if (this.blocked()) { ui.toast(L(['Termine d’abord ce que tu es en train de faire.', 'Finish what you are doing first.'])); return; }
    if (pl.vehicle) { if (Math.abs(pl.vehicle.speed) > 1.5) { ui.toast(L(['Arrête-toi d’abord sur le côté.', 'Pull over first.'])); return; } this.was = pl.vehicle.rec; pl.exit(); } else this.was = null;
    audio.sfx('tap'); this.dealer = !!o.dealer; const g = this.ensure(); await ui.fade(true); for (const v of G.vehicles) if (v.rec) this.sync(v);
    if (!this.st) this.st = new Studio(G.renderer, G.quality); this.st.dispo = false; this.build(); this.on = true; document.body.classList.add('g-on'); const dpr = devicePixelRatio || 1; G.renderer.setPixelRatio(Math.min(dpr, G.quality === 'low' ? 1.25 : 2)); this.tab = 'auto'; await this.pick(o.type || (this.was && this.was.t) || g.four || g.two || 'moto', true); ui.fade(false);
  }
  async close(spawn) {
    if (!this.on || this.closing) return; this.closing = true; const G = this.G, g = this.ensure(); audio.sfx('tap'); await ui.fade(true); this.on = false; this.finLavage(false); this.box.remove(); this.box = null; document.body.classList.remove('g-on'); this.st.clear(); if (G.quality !== 'high') { this.st.dispose(); this.st = null; } G.setRatio(); if (G.input) G.input.clear();
    for (const two of [true, false]) { const v = this.out(two), id = two ? g.two : g.four; if (id && g.v[id]) this.texts(g.v[id]); if (!v) continue; const p = { x: v.pos.x, z: v.pos.z, y: v.pos.y, h: v.heading }; if (v.rec.t !== id || this.dirty) { this.drop(v); if (id) { const n = this.make(g.v[id]); n.place(p.x, p.z, p.h); n.pos.y = p.y; } } }
    this.dirty = false; const back = this.was && this.out(!!CARS[this.was.t].two); if (spawn) { const v = this.spawn(CARS[spawn].two ? 'moto' : 'sedan'); if (v) { G.player.yaw = Math.atan2(v.pos.x - G.player.pos.x, v.pos.z - G.player.pos.z) + Math.PI; G.player.first = true; } } else if (back) G.player.enter(back);
    save(); await ui.fade(false); this.closing = false;
  }
  build() {
    const b = this.box = el('<div id="garage"></div>'); b.innerHTML = `<div class="g-stage"></div><header><button class="g-back" aria-label="${L(['Retour', 'Back'])}">‹</button><h1>${this.dealer ? L(['Le parking', 'The showroom']) : 'Garage'}</h1><b class="g-cash"></b></header>
      <section class="g-info"></section><button class="g-arrow l">‹</button><button class="g-arrow r">›</button><aside><nav>${TABS.map(([k, i, n]) => `<button data-t="${k}"><i>${i}</i><span>${L(n)}</span></button>`).join('')}</nav><div class="g-body"></div><footer></footer></aside>`; document.body.appendChild(b);
    this.body = b.querySelector('.g-body'); this.foot = b.querySelector('footer'); this.info = b.querySelector('.g-info'); this.side = b.querySelector('aside'); b.querySelector('.g-back').onclick = () => this.close(); b.querySelector('.g-arrow.l').onclick = () => this.step(-1); b.querySelector('.g-arrow.r').onclick = () => this.step(1);
    b.querySelectorAll('[data-t]').forEach(q => q.onclick = () => { if (q.dataset.t !== 'auto' && !this.has(this.type)) { audio.sfx('deny'); ui.toast(L(['Achète d’abord ce véhicule.', 'Buy this vehicle first.'])); return; } audio.sfx('tap'); this.show(q.dataset.t); });
    const s = b.querySelector('.g-stage'), P = new Map(); let pin = 0; // tourner, incliner, rapprocher
    let lave = null; s.onpointerdown = e => { s.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); this.st.held = true; pin = 0; if (this.lv && !this.lv.auto && P.size === 1 && this.lv.geste(e.clientX, e.clientY, innerWidth, innerHeight)) lave = e.pointerId; }; s.onpointerup = s.onpointercancel = e => { P.delete(e.pointerId); if (lave === e.pointerId) { lave = null; if (this.lv) this.lv.fin(); } this.st.held = P.size > 0; pin = 0; };
    s.onpointermove = e => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (lave === e.pointerId && this.lv) { this.st.idle = 0; this.lv.geste(e.clientX, e.clientY, innerWidth, innerHeight); } else if (P.size > 1) { const [a, c] = [...P.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (pin) this.st.wheel((pin - d) / 24); pin = d; } else this.st.drag(dx, dy); }; s.onwheel = e => { e.preventDefault(); this.st.wheel(Math.sign(e.deltaY)); };
    this.key = e => { if (!this.on || e.target.tagName === 'INPUT') return; const k = e.code; if (k === 'Escape') this.close(); else if (k === 'ArrowLeft') this.step(-1); else if (k === 'ArrowRight') this.step(1); else if (k === 'Enter') { const q = this.foot.querySelector('button:not([disabled])'); if (q) q.click(); } else return; e.preventDefault(); }; if (!this.bound) { this.bound = true; addEventListener('keydown', e => this.key(e)); }
  }
  step(d) { audio.sfx('tap'); if (this.lv) { this.st.goal = (this.st.goal ?? this.st.spin) + d * 1.05; return; } this.pick(ORDER[(ORDER.indexOf(this.type) + d + ORDER.length) % ORDER.length]); }
  async pick(t, first) {
    this.finLavage(false); this.type = t; const own = this.ensure().v[t], C = CARS[t]; this.pv = own ? { c: own.c, f: own.f, s: own.s, x: own.x, g: own.g, h: own.h } : { c: C.c, f: 0, s: '', x: '', g: 0, h: 0 }; if (!own) this.tab = 'auto'; this.st.title(C.n); this.show(this.tab); this.st.spin = t === 'moto' || t === 'scooter' ? 1.0 : 0.72; this.st.pitch = 0.13; this.st.zoom = 1; this.st.idle = 0; this.st.vs = 0; await this.dress(); if (first) this.st.sz = this.st.size;
  }
  async dress() { const p = this.pv, o = this.texts({ t: this.type, s: p.s, x: p.x }), own = this.ensure().v[this.type]; await this.st.show(this.type, p.c, p.f, { ...o, rhd: !!this.G.world.cfg.left, sale: own ? own.d : 0 }); this.st.neon(GLOW[this.pv.g][0]); }
  live() { const p = this.pv; if (!this.st.b) return; this.st.b.paint(p.c, p.f); this.st.neon(GLOW[p.g][0]); }
  price(t) { return ami(CARS[t].p * (this.dealer ? 0.9 : 1), 100); }

  // ---------- panneaux ----------
  show(tab) {
    if (this.lv && tab !== 'wash') this.finLavage(false); this.tab = tab; const g = this.ensure(), t = this.type, C = CARS[t], own = g.v[t], p = this.pv, M = MODELS[t], u = own ? own.u : [0, 0, 0], b = this.body; this.box.querySelectorAll('[data-t]').forEach(q => { q.classList.toggle('on', q.dataset.t === tab); q.classList.toggle('off', q.dataset.t !== 'auto' && !own); }); this.box.querySelector('.g-cash').textContent = fmt(S.money);
    const bar = (n, v, w, x = '') => `<div class="g-bar"><span>${L(n)}</span><u><i style="width:${Math.min(100, v * 100).toFixed(0)}%"></i>${w > v ? `<em style="left:${(v * 100).toFixed(0)}%;width:${(Math.min(1, w) * 100 - v * 100).toFixed(0)}%"></em>` : ''}</u><b>${x}</b></div>`, sp = l => M.v * (1 + l * 0.055), next = tab === 'tune' ? 1 : 0, up = i => Math.min(3, u[i] + next);
    this.info.innerHTML = `<small>${L(C.k)} · ${own ? (g[C.two ? 'two' : 'four'] === t ? L(['✔ choisi', '✔ chosen']) : L(['à toi', 'yours'])) : fmt(this.price(t))}</small><h2>${esc(C.n)}</h2><p>${esc(L(C.m))}</p><blockquote>${esc(L(C.v))}</blockquote><div class="g-bars">${bar(['Vitesse', 'Speed'], sp(u[0]) / 31, sp(up(0)) / 31, Math.round(sp(u[0]) * 3.6) + ' km/h')}${bar(['Reprise', 'Pick-up'], M.a * (1 + u[0] * 0.1) / 12, M.a * (1 + up(0) * 0.1) / 12)}${bar(['Freinage', 'Braking'], 0.52 * (1 + u[1] * 0.16), 0.52 * (1 + up(1) * 0.16))}${bar(['Tenue', 'Grip'], M.g * (1 + u[2] * 0.09) / 14.5, M.g * (1 + up(2) * 0.09) / 14.5)}</div><div class="g-chips"><span>👥 ${C.pl}</span>${C.load ? `<span>📦 ${C.load}</span>` : ''}${M.tt ? `<span>⛰ ${L(['tout-terrain', 'off-road'])}</span>` : ''}${own ? `<span>🛣 ${Math.round(own.km * 10) / 10} km</span>` : ''}</div>`;
    if (tab === 'auto') {
      b.innerHTML = `<p class="g-note">${L(['Ta collection', 'Your collection'])} : <b>${this.count} / ${ORDER.length}</b>${this.dealer ? ' · ' + L(['−10 % ici, sur place', '10% off, right here']) : ''}</p><div class="g-grid">${ORDER.map(k => { const o = g.v[k], q = CARS[k]; return `<button data-v="${k}" class="${k === t ? 'on' : ''} ${o ? 'mine' : ''}"><img src="assets/garage/${k}.webp" alt="" loading="lazy"><b>${esc(q.n)}</b><small>${o ? (g[q.two ? 'two' : 'four'] === k ? L(['✔ choisi', '✔ chosen']) : L(['à toi', 'yours'])) : fmt(this.price(k))}</small></button>`; }).join('')}</div>${own ? '' : `<h3>${L(['Ta couleur (offerte à l’achat)', 'Your colour (free when you buy)'])}</h3>${this.sw(COLORS.slice(0, 14))}`}`;
      b.querySelectorAll('[data-v]').forEach(q => q.onclick = () => { audio.sfx('tap'); this.pick(q.dataset.v); }); const f = this.price(t), ch = g[C.two ? 'two' : 'four'] === t;
      this.act(own ? (ch ? L(['En route !', 'Let’s go!']) : L(['Choisir ce véhicule', 'Choose this vehicle'])) : `${L(['Acheter', 'Buy'])} — ${fmt(f)}`, () => { if (!own) return this.buy(t, f); if (ch) return this.close(t); g[C.two ? 'two' : 'four'] = t; this.dirty = true; audio.sfx('pick'); save(); this.show('auto'); });
    } else if (tab === 'paint') {
      const nm = (COLORS.find(c => c[0] === p.c) || [0, '', ''])[S.lang === 'en' ? 2 : 1]; b.innerHTML = `<p class="g-note">${L(['Couleur', 'Colour'])} : <b>${esc(nm)}</b></p>${this.sw(COLORS)}<h3>${L(['Finition', 'Finish'])}</h3><div class="g-seg">${FINS.map((f, i) => `<button data-f="${i}" class="${i === p.f ? 'on' : ''}">${L(f[0])}</button>`).join('')}</div>`;
      b.querySelectorAll('[data-f]').forEach(q => q.onclick = () => { audio.sfx('tap'); p.f = +q.dataset.f; this.live(); this.show('paint'); }); const same = p.c === own.c && p.f === own.f, f = paintCost(t, p.f);
      this.act(same ? L(['C’est ta peinture actuelle', 'This is your current paint']) : `${L(['Peindre', 'Paint'])} — ${fmt(f)}`, same ? null : () => { if (!this.pay(f)) return; own.c = p.c; own.f = p.f; own.d = Math.min(own.d, 0.03); if (this.st.b.dirt) this.st.b.dirt.value = own.d; audio.noise(0, 0.9, 0.16, 6500, 2600, 'highpass'); this.done(L(['Comme neuve ! Belle couleur.', 'Good as new! Lovely colour.'])); });
    } else if (tab === 'deco') {
      const list = ['', ...slogans(this.G.world.id)], mine = p.s && !list.includes(p.s); b.innerHTML = `<h3>${L(['Slogan', 'Slogan'])}</h3><div class="g-chipsel">${list.map((s, i) => `<button data-s="${i}" class="${s === p.s ? 'on' : ''}">${s ? esc(s) : L(['Aucun', 'None'])}</button>`).join('')}</div><input class="g-in" id="g-own" maxlength="24" placeholder="${L(['Ou écris le tien…', 'Or write your own…'])}" value="${mine ? esc(p.s) : ''}"><h3>${L(['Ma plaque', 'My plate'])}</h3><input class="g-in" id="g-pl" maxlength="9" placeholder="${esc(clean(S.name || 'KOFI').slice(0, 9))}" value="${esc(p.x)}">
        <h3>${L(['Lumière sous la caisse', 'Underglow'])}</h3><div class="g-sw">${GLOW.map((c, i) => `<button data-g="${i}" class="${i === p.g ? 'on' : ''}" style="--c:${i ? hex(c[0]) : '#1a2028'}" title="${c[S.lang === 'en' ? 2 : 1]}">${i ? '' : '✕'}</button>`).join('')}</div><p class="g-note">${L(['« Vous êtes la lumière du monde. » — Matthieu 5:14', '"Ye are the light of the world." — Matthew 5:14'])}</p>`;
      const cost = () => (p.s !== own.s && p.s ? 500 : 0) + (p.x !== own.x && p.x ? 1000 : 0) + (p.g !== own.g && p.g ? 1500 : 0), diff = () => p.s !== own.s || p.x !== own.x || p.g !== own.g, foot = () => { const c = cost(); this.act(diff() ? (c ? `${L(['Poser', 'Fit'])} — ${fmt(c)}` : L(['Enregistrer', 'Save'])) : L(['Choisis ta décoration', 'Choose your style']), diff() ? () => { if (c && !this.pay(c)) return; own.s = p.s; own.x = p.x; own.g = p.g; this.done(L(['C’est posé !', 'All set!'])); } : null); }, txt = () => { this.texts({ t, s: p.s, x: p.x }); this.dress(); this.look(); foot(); };
      b.querySelectorAll('[data-s]').forEach(q => q.onclick = () => { audio.sfx('tap'); p.s = list[+q.dataset.s]; b.querySelector('#g-own').value = ''; b.querySelectorAll('[data-s]').forEach(z => z.classList.toggle('on', z === q)); txt(); }); let tm = 0; const later = () => { clearTimeout(tm); tm = setTimeout(txt, 260); };
      b.querySelector('#g-own').oninput = e => { p.s = clean(e.target.value).trim(); b.querySelectorAll('[data-s]').forEach(z => z.classList.remove('on')); later(); }; b.querySelector('#g-pl').oninput = e => { p.x = clean(e.target.value).trim(); later(); };
      b.querySelectorAll('[data-g]').forEach(q => q.onclick = () => { audio.sfx('tap'); p.g = +q.dataset.g; this.live(); b.querySelectorAll('[data-g]').forEach(z => z.classList.toggle('on', z === q)); foot(); }); foot();
    } else if (tab === 'horn') {
      b.innerHTML = `<p class="g-note">${L(['Touche pour écouter. Les gens dans la rue vont chanter avec toi !', 'Tap to listen. People in the street will sing along!'])}</p><div class="g-list">${HORNS.map((h, i) => `<button data-h="${i}" class="${i === p.h ? 'on' : ''}"><i>${h.ic}</i><span><b>${esc(L(h.n))}</b><small>${esc(L(h.d))}</small></span><em>${i === own.h ? '✔' : !h.p || g.h[i] ? L(['à toi', 'yours']) : fmt(h.p)}</em></button>`).join('')}</div>`;
      b.querySelectorAll('[data-h]').forEach(q => q.onclick = () => { p.h = +q.dataset.h; audio.horn(!!C.two, p.h); this.show('horn'); }); const h = HORNS[p.h], free = !h.p || g.h[p.h];
      this.act(p.h === own.h ? L(['C’est ton klaxon', 'This is your horn']) : `${L(['Installer', 'Install'])}${free ? '' : ' — ' + fmt(h.p)}`, p.h === own.h ? null : () => { if (!free && !this.pay(h.p)) return; g.h[p.h] = 1; own.h = p.h; audio.horn(!!C.two, p.h); this.done(L(['Klaxon installé ! Touche H (ou 📯) pour le faire chanter.', 'Horn installed! Press H (or 📯) to make it sing.'])); });
    } else if (tab === 'wash') {
      if (own.d < 0.07 && !this.lv) { b.innerHTML = `<div class="g-prop"><i>✨</i><h2>${L(['Elle brille !', 'It shines!'])}</h2><p>${L(['Les clients aiment un véhicule propre : +20 % de pourboires tant qu’il reste propre.', 'Customers love a clean vehicle: +20% tips while it stays clean.'])}</p><blockquote>${L(['« Lave-moi, et je serai plus blanc que la neige. » — Psaume 51:9<br><br>L’eau enlève la poussière de la route. Pour le cœur, c’est Jésus qui lave.', '"Wash me, and I shall be whiter than snow." — Psalm 51:7<br><br>Water removes the dust of the road. For the heart, Jesus does the washing.'])}</blockquote></div>`; this.act(L(['En route !', 'Let’s go!']), () => { g[C.two ? 'two' : 'four'] = t; this.close(t); }); return; }
      if (!this.lv) { this.st.goal = null; this.lv = new Lavage(this.st); }
      b.innerHTML = `<div class="g-lav"><b>0 %</b></div><div class="g-pas"><i>🫧</i><span><b>${L(['Savonne', 'Soap'])}</b><small>${L(['Frotte tout le véhicule avec le doigt.', 'Rub the whole vehicle with your finger.'])}</small></span></div><div class="g-pas"><i>💦</i><span><b>${L(['Rince', 'Rinse'])}</b><small>${L(['Passe le jet partout : la crasse s’en va !', 'Spray everywhere: the dirt goes away!'])}</small></span></div><p class="g-note">${L(['Les flèches ‹ › font tourner le véhicule.', 'The ‹ › arrows turn the vehicle.'])}</p>`; this.montreLavage();
      this.act(`${L(['Faire laver par un jeune', 'Let a young man wash it'])} — ${fmt(C.two ? 300 : 700)}`, () => { if (this.lv.auto || !this.pay(C.two ? 300 : 700)) return; this.lv.laveur(); this.act(L(['Il s’applique…', 'He is working hard…']), null); this.box.querySelector('.g-cash').textContent = fmt(S.money); });
    } else if (tab === 'tune') {
      b.innerHTML = `<p class="g-note">${L(['Chaque pièce change vraiment la conduite.', 'Every part really changes how it drives.'])}</p><div class="g-list tune">${TUNE.map((q, i) => { const l = own.u[i], max = l >= 3, c = max ? 0 : tuneCost(t, l); return `<button data-u="${i}" ${max ? 'disabled' : ''}><i>${q.ic}</i><span><b>${L(q.n)}</b><small>${max ? L(['au maximum', 'maxed out']) : esc(L(q.l[l]))}</small><u>${[0, 1, 2].map(z => `<s class="${z < l ? 'on' : ''}"></s>`).join('')}</u></span><em>${max ? '✔' : fmt(c)}</em></button>`; }).join('')}</div><p class="g-note">${L(['« Que votre douceur soit connue de tous. » Un bon moteur ne dispense pas d’être prudent ! — Philippiens 4:5', '"Let your moderation be known unto all men." A good engine is no excuse to be reckless! — Philippians 4:5'])}</p>`;
      b.querySelectorAll('[data-u]').forEach(q => q.onclick = () => { const i = +q.dataset.u, l = own.u[i], c = tuneCost(t, l); if (l >= 3 || !this.pay(c)) return; own.u[i]++; audio.noise(0, 0.28, 0.3, 2600, 900, 'bandpass'); audio.noise(0.34, 0.28, 0.3, 2900, 1000, 'bandpass'); this.done(`${L(TUNE[i].n)} : ${L(TUNE[i].l[l])} ✔`); }); this.act(L(['Essayer sur la route', 'Try it on the road']), () => { g[C.two ? 'two' : 'four'] = t; this.close(t); });
    }
  }
  // ---------- lavage ----------
  finLavage(propre) { const l = this.lv; if (!l) return; this.lv = null; l.dispose(propre); }
  montreLavage() {
    const l = this.lv, b = this.body, m = l.mode === 'mousse', q = b.querySelector('.g-lav'); if (!q) return; q.querySelector('b').textContent = Math.round(l.pct * 100) + ' %'; q.style.setProperty('--p', l.pct * 100); b.querySelectorAll('.g-pas').forEach((e, i) => { e.classList.toggle('on', (i === 0) === m); e.classList.toggle('ok', i === 0 && !m); });
  }
  avanceLavage(dt) {
    const l = this.lv; l.update(dt); this.lt = (this.lt || 0) - dt; if (this.lt > 0) return; this.lt = 0.12; if (!l.auto) l.compte(); this.montreLavage(); if (l.pct < 1) return;
    if (l.mode === 'mousse') { l.mode = 'eau'; l.fin(); l.pct = 0; audio.sfx('pick'); this.st.burst(0.25); if (l.auto) l.auto.k = 0; else ui.toast(L(['Bien moussé ! Maintenant, rince à l’eau claire.', 'Nice foam! Now rinse with clean water.']), true); return; }
    const seul = !l.auto, own = this.ensure().v[this.type]; own.d = 0; own.brille = 1; this.dirty = true; this.finLavage(true); this.st.burst(1); audio.sfx('grade'); S.laves = (S.laves || 0) + 1; if (seul) this.G.reward({ wisdom: 1, love: 1 }, true); if (this.G.daily) { this.G.daily.track('wash', 1); if (S.laves >= 5) this.G.daily.trophy('snow'); } save(); this.show('wash');
    ui.toast(L(['« Lave-moi, et je serai plus blanc que la neige. » — Psaume 51:9', '"Wash me, and I shall be whiter than snow." — Psalm 51:7']), true, 6500);
  }
  sw(list) { const p = this.pv; setTimeout(() => this.body && this.body.querySelectorAll('[data-c]').forEach(q => q.onclick = () => { audio.sfx('tap'); p.c = +q.dataset.c; this.live(); this.show(this.tab); }), 0); return `<div class="g-sw">${list.map(c => `<button data-c="${c[0]}" class="${c[0] === p.c ? 'on' : ''}" style="--c:${hex(c[0])}" title="${esc(c[S.lang === 'en' ? 2 : 1])}"></button>`).join('')}</div>`; }
  act(label, fn) { this.foot.innerHTML = `<button class="${fn ? 'go' : ''}" ${fn ? '' : 'disabled'}>${label}</button>`; if (fn) this.foot.firstChild.onclick = fn; }
  look() { this.st.goal = Math.PI * (this.type === 'truck' ? 0.1 : 1.05); } // montre l'endroit du slogan
  pay(n) { if (!this.G.eco.pay(n)) { this.foot.classList.remove('no'); void this.foot.offsetWidth; this.foot.classList.add('no'); return false; } return true; }
  done(msg) { this.dirty = true; audio.sfx('win'); this.st.burst(0.6); ui.toast(msg, true); save(); this.show(this.tab); }
  buy(t, f) {
    if (!this.pay(f)) return; const r = this.give(t, this.pv.c), C = CARS[t]; this.dirty = true; audio.sfx('grade'); this.st.burst(1); this.G.reward({ wisdom: 2 }, true); save(); this.pv.c = r.c; this.show('auto');
    const y = el(`<div class="g-yes"><small>${L(C.k)}</small><h2>${esc(C.n)}</h2><b>${L(['est à toi !', 'is yours!'])}</b><blockquote>${esc(L(C.v))}</blockquote><button class="big gold">${L(['Merci, Seigneur !', 'Thank you, Lord!'])}</button></div>`); this.box.appendChild(y); this.box.classList.add('won'); y.querySelector('button').onclick = () => { y.remove(); this.box.classList.remove('won'); audio.sfx('pick'); this.G.reward({ faith: 2 }, true); const D = this.G.daily; if (D) { D.trophy('wheels'); if (this.count >= ORDER.length) D.trophy('fleet10'); } };
  }
  frame(dt) {
    const st = this.st; if (!st) return; const w = innerWidth, h = innerHeight, r = this.side.getBoundingClientRect(), port = r.width > w * 0.8; this.oy = port ? Math.max(0, h - r.top) : 0; this.ox = port ? 0 : Math.max(0, w - r.left); st.update(dt); if (this.lv) this.avanceLavage(dt); st.render(this.ox, this.oy + (port ? 0 : h * 0.04)); audio.ctxState.inVehicle = false; audio.update(dt);
  }
}
