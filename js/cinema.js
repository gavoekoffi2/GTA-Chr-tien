// Mise en scène : dialogues filmés, survols, générique d'ouverture, caméra du menu et mode photo.
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui, esc } from './ui.js';
import { audio } from './audio.js';
import { fx, weather } from './fx.js';
import { VERSES } from './content.js';
import { Z } from './shading.js';

const $ = id => document.getElementById(id), V = () => new THREE.Vector3(), ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _a = V(), _b = V(), _c = V();

// Lieux à photographier (« Tour de la ville ») : noms réels, faits vérifiables et sobres
export const SPOTS = {
  lome: [
    { id: 'monument', name: ['Monument de l’Indépendance', 'Independence Monument'], x: -773.7, z: 4.4, h: 12, r: 170, note: ['Il rappelle l’indépendance du Togo, le 27 avril 1960.', 'It commemorates Togo’s independence, 27 April 1960.'] },
    { id: 'cathedrale', name: ['Cathédrale du Sacré-Cœur', 'Sacred Heart Cathedral'], x: 375.6, z: 561.1, h: 14, r: 130, note: ['Une des plus vieilles églises de la ville, au cœur du Grand Marché.', 'One of the oldest churches in the city, beside the Grand Marché.'] },
    { id: 'hotel', name: ['Hôtel 2 Février', 'Hôtel 2 Février'], x: -901, z: 169, h: 50, r: 420, note: ['La tour que l’on voit de presque partout à Lomé.', 'The tower you can see from almost anywhere in Lomé.'] },
    { id: 'colombe', name: ['Colombe de la Paix', 'Dove of Peace'], x: 781, z: -2153, h: 7, r: 130, note: ['« Heureux ceux qui procurent la paix » — Matthieu 5:9', '“Blessed are the peacemakers” — Matthew 5:9'] },
    { id: 'congres', name: ['Palais des Congrès', 'Palais des Congrès'], x: -601.6, z: -62.3, h: 9, r: 170, note: ['Face au Monument de l’Indépendance.', 'Facing the Independence Monument.'] },
    { id: 'market', poi: 'market', name: ['Grand Marché', 'Grand Marché'], h: 3, r: 70, note: ['Le cœur du commerce de Lomé.', 'The heart of trade in Lomé.'] },
    { id: 'beach', poi: 'beach', name: ['La plage de Lomé', 'Lomé beach'], h: 1, r: 90, note: ['« La mer est à lui, c’est lui qui l’a faite. » — Psaume 95:5', '“The sea is his, and he made it.” — Psalm 95:5'] },
  ],
};
const GENERIC = [['landmark', ['Le grand monument', 'The landmark']], ['church', ['L’église', 'The church']], ['market', ['Le marché', 'The market']], ['station', ['La gare', 'The station']], ['park', ['Le parc', 'The park']]];
export function spots(w) { return (SPOTS[w.id] || GENERIC.map(([k, n]) => ({ id: k, poi: k, name: n, h: 5, r: 120 }))).map(s => { const p = s.poi ? w.poi(s.poi) : s; return { ...s, x: s.x ?? p.cx ?? p.x, z: s.z ?? p.cz ?? p.z }; }); }

const FILTERS = [['Naturel', 'Natural', ''], ['Or', 'Gold', 'sepia(.45) saturate(1.5) contrast(1.08) brightness(1.04)'], ['Crépuscule', 'Dusk', 'saturate(1.35) hue-rotate(-14deg) contrast(1.12)'], ['Noir & blanc', 'Black & white', 'grayscale(1) contrast(1.2)'], ['Douceur', 'Soft', 'saturate(.75) brightness(1.1) contrast(.94)']];

export class Cinema {
  constructor(G) { this.G = G; this.shot = null; this.dlg = null; this.menuT = 0; this.photo = null; }
  get active() { return !!(this.shot || this.dlg || this.photo); }
  bars(on) { document.body.classList.toggle('cine', on); }

  // ---------- dialogues ----------
  // celui ou celle qui porte ce nom, pour faire vivre son visage
  parleur(who) {
    const G = this.G, pl = G.player, nom = s => (Array.isArray(s.name) ? L(s.name) : s.name); if (who === (S.name || '') || who === L(['Moi', 'Me'])) return pl.ch; if (G.mate && G.mate.ch && who === G.mate.name) return G.mate.ch;
    const bord = pl.vehicle && pl.vehicle.gens; if (bord && bord[who]) return bord[who]; let best = null, bd = 6.5; const D = r => Math.hypot(r.position.x - pl.pos.x, r.position.z - pl.pos.z);
    for (const s of G.crowd.statics) { const d = D(s.ch.root); if (nom(s) === who && d < 14) return s.ch; if (s.ch.root.visible && d < bd) { bd = d; best = s.ch; } } for (const p of G.crowd.peds) { const d = D(p.ch.root); if (p.ch.root.visible && d < bd) { bd = d; best = p.ch; } } return best;
  }
  levres(who, open, text) {
    if (this.voix && this.voix.vis) this.voix.vis.tait(); this.voix = null; if (!open || !text || /^📱/.test(who || '')) return; const me = this.G.player.ch, c = this.parleur(who); if (!c || !c.vis) return;
    if (c !== me) this.der = c; else if (this.der && !this.der.root.parent) this.der = null; this.voix = c; this.oreille = c !== me ? me : this.der; c.vis.dit(text); if (this.oreille && this.oreille.vis) this.oreille.vis.humeur(text, 7);
  }
  speak(who, open, text) { // appelé par ui à chaque réplique / choix
    const G = this.G; if (G.state === 'play' && G.world && G.player) this.levres(who, open, text); if (G.state !== 'play' || !G.world || this.shot || this.photo || S.settings.cine === false) return;
    if (!open) { this.endT = G.time + 0.25; return; } if (/^📱/.test(who || '')) return;
    this.endT = 0; const pl = G.player, me = who === (S.name || '') || who === L(['Moi', 'Me']);
    this.bars(true); if (pl.vehicle) { this.dlg = this.dlg && this.dlg.veh ? this.dlg : { veh: pl.vehicle, t: 0, side: Math.random() < 0.5 ? 1 : -1 }; this.dlg.who = me ? null : who; return; }
    let best = null, bd = 6.5; const scan = r => { const d = Math.hypot(r.position.x - pl.pos.x, r.position.z - pl.pos.z); if (r.visible && d < bd && d > 0.3) { bd = d; best = r; } };
    const mt = G.mate && G.mate.ch && !G.mate.riding && who === G.mate.name ? G.mate.ch.root : null; if (mt) { best = mt; bd = 0; }
    if (bd) for (const s of G.crowd.statics) if (s.name && (Array.isArray(s.name) ? L(s.name) : s.name) === who && s.ch.root.visible && Math.hypot(s.x - pl.pos.x, s.z - pl.pos.z) < 8) { best = s.ch.root; bd = 0; break; }
    if (bd) { for (const s of G.crowd.statics) scan(s.ch.root); for (const p of G.crowd.peds) scan(p.ch.root); }
    if (!best) { if (this.dlg && this.dlg.npc) best = this.dlg.npc; else { this.dlg = null; this.bars(false); return; } }
    const speaker = me ? 'me' : 'npc'; if (!this.dlg || this.dlg.npc !== best) { this.dlg = { npc: best, side: 1, t: 0, n: 0 }; this.stage(best, best === mt); }
    if (this.dlg.speaker !== speaker) { this.dlg.speaker = speaker; this.dlg.n++; this.dlg.t = 0; this.frame(); }
  }
  // les deux personnages se placent face à face, à distance de conversation
  stage(r, mate) {
    const G = this.G, w = G.world, pl = G.player, P = pl.pos; let a = Math.atan2(r.position.x - P.x, r.position.z - P.z); const l = Math.hypot(r.position.x - P.x, r.position.z - P.z);
    if (mate && (l > 2 || l < 1.1)) for (const k of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, 3.14]) { const x = P.x + Math.sin(a + k) * 1.45, z = P.z + Math.cos(a + k) * 1.45; if (w.free(x, z, 0.35)) { r.position.x = G.mate.p.x = x; r.position.z = G.mate.p.z = z; a += k; break; } }
    pl.heading = a; if (pl.ch) pl.ch.root.rotation.y = a; r.rotation.y = a + Math.PI;
  }
  // place la caméra derrière l'épaule de celui qui écoute
  frame() {
    const d = this.dlg, G = this.G, w = G.world, P = G.player.pos, N = d.npc.position, me = d.speaker === 'me', from = me ? N : P, to = me ? P : N; let dx = to.x - from.x, dz = to.z - from.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const wide = d.n === 1, back = wide ? 1.9 : 0.75, lat = wide ? 1.35 : 0.62, tries = [];
    for (const s of [d.side, -d.side]) for (const k of [1, 0.6, 0.3]) tries.push([from.x - dx * back * k - dz * lat * s, from.z - dz * back * k + dx * lat * s, s]);
    const mer = w.shore && P.z > w.shoreZ(P.x); let q = mer ? tries[0] : tries.find(t => w.free(t[0], t[1], 0.22)); if (!q) q = tries[2]; d.side = q[2]; const small = me ? 1 : clamp(d.npc.children[0] ? 1 : 1, 0.7, 1);
    d.pos = V().set(q[0], P.y + (wide ? 1.72 : 1.63), q[1]); d.look = V().set(to.x + dz * 0.1 * d.side, 0, to.z - dx * 0.1 * d.side); const kid = !me && d.npc.userData.h ? d.npc.userData.h / 1.72 : 1; d.look.y = P.y + 1.58 * kid - Math.hypot(q[0] - to.x, q[1] - to.z) * 0.125; d.dir = V().subVectors(d.look, d.pos).normalize();
    if (Math.hypot(from.x - to.x, from.z - to.z) < 0.9) d.pos.addScaledVector(d.dir, -0.4);
  }

  // ---------- plans ----------
  orbit(x, z, secs, title, sub, o = {}) { return this.play([{ d: secs, title, sub, fn: (t, c) => { const a = (o.a0 ?? 0.6) + t * (o.turn ?? 1.1), r = (o.r0 ?? 90) - t * (o.dr ?? 20), y = (o.y0 ?? 52) - t * (o.dy ?? 14); c.position.set(x + Math.sin(a) * r, y, z + Math.cos(a) * r); c.lookAt(x, o.ly ?? 12, z); } }]); }
  play(shots, skippable = true) {
    return new Promise(res => { this.dlg = null; this.shot = { list: shots, i: 0, t: 0, res, skippable }; ui.busy++; this.bars(true); this.title(shots[0]); $('hud').classList.add('hidden'); $('cineskip').classList.toggle('hidden', !skippable); });
  }
  title(s) { const e = $('cinetitle'); e.className = ''; e.innerHTML = s && s.title ? `<b>${esc(s.title)}</b>${s.sub ? `<span>${esc(s.sub)}</span>` : ''}` : s && s.line ? `<p>${esc(s.line)}</p>` : ''; void e.offsetWidth; if (s && (s.title || s.line)) e.className = 'show ' + (s.cls || ''); if (s && s.start) s.start(); }
  skip() { if (this.shot && this.shot.skippable) this.endShot(); }
  endShot() { const s = this.shot; if (!s) return; this.shot = null; ui.busy = Math.max(0, ui.busy - 1); this.bars(false); this.title(null); $('cineskip').classList.add('hidden'); if (this.G.state === 'play') $('hud').classList.remove('hidden'); this.G.player.first = true; this.voice(null); s.res(); }
  voice(name) { if (this.vo) { this.vo.pause(); this.vo = null; } audio.duck = false; if (!name || !audio.enabled() || S.lang !== 'fr') return; const a = this.vo = new Audio(`assets/voice/${name}.mp3`); a.volume = 1; audio.duck = true; a.onended = () => { audio.duck = false; }; a.play().catch(() => { audio.duck = false; }); }

  // Prière filmée : têtes inclinées, mains jointes, la caméra s'approche lentement
  prayer(on) {
    const G = this.G, pl = G.player, mt = G.mate, near = () => [pl.ch, mt && mt.ch && !mt.riding && mt.p.distanceTo(pl.pos) < 4 ? mt.ch : null].filter(Boolean);
    if (!on) { if (this.prT == null) return false; this.prT = null; this.endShot(); (this.aBord || near()).forEach(c => { c.pray(false); if (c.vis) c.vis.sourire(5, 0.7); }); this.aBord = null; return true; }
    if (!pl || !pl.ch || this.shot || G.state !== 'play') return false; const B = pl.vehicle; if (B && !B.mer) return false;
    if (B) { // prier en mer : tout le monde à bord joint les mains, la caméra balance avec les vagues
      const V3 = V(), E = G.world.eau, q = this.prB || { a: 0.62, r: 4.6, dr: 1.3, y: 2.05 }, a = B.heading + q.a; this.prT = G.time; this.aBord = [pl.ch, ...Object.values(B.gens), mt && mt.riding === B ? mt.ch : null].filter(Boolean); this.aBord.forEach(c => c.pray(true));
      this.play([{ d: 9999, fn: (t, c) => { const u = ease(Math.min(1, (G.time - (this.prT ?? G.time)) / 11)), r = q.r - u * q.dr, b = a + u * 0.3; if (q.l !== undefined) { const o = B.pt(q.l); V3.set(o.x, 0, o.z); } else pl.ch.bone('Bip01_Head').getWorldPosition(V3); const x = V3.x + Math.sin(b) * r, z = V3.z + Math.cos(b) * r; c.position.set(x, Math.max(B.yc + q.y, E.h(x, z) + 0.7), z); c.lookAt(V3.x, B.yc + (q.l !== undefined ? 1.15 : 1.45), V3.z); } }], false); return true;
    }
    const w = G.world, P = pl.pos, h = pl.ch.root.rotation.y; this.prT = G.time; pl.override = null; near().forEach(c => c.pray(true));
    let a = h + 0.7; for (const o of [0.7, -0.7, 1.15, -1.15, 0.2, 1.7, -1.7, 2.5]) if ([1.2, 2.2, 3.4].every(r => w.free(P.x + Math.sin(h + o) * r, P.z + Math.cos(h + o) * r, 0.35))) { a = h + o; break; }
    this.play([{ d: 9999, fn: (t, c) => { const u = ease(Math.min(1, (G.time - (this.prT ?? G.time)) / 9)), r = 3.3 - u * 0.9, b = a + u * 0.22; c.position.set(P.x + Math.sin(b) * r, P.y + 1.35 + u * 0.12, P.z + Math.cos(b) * r); c.lookAt(P.x, P.y + 1.02, P.z); } }], false); return true;
  }

  // Générique d'ouverture d'une nouvelle partie
  async intro() {
    const G = this.G, w = G.world, m = w.poi('landmark'), k = w.poi('market'), sh = w.shore ? w.shoreZ(m.x) : m.z + 700, mx = w.id === 'lome' ? -773.7 : m.cx, mz = w.id === 'lome' ? 4.4 : m.cz, pp = G.player.pos, tod = G.tod; weather.set('clear', 400, true); G.tod = 0.166; G.forceSky(); audio.playOnce('thaxted');
    const mix = (a, b, t) => a + (b - a) * t, road = w.nodes[w.nearestNode(k.x, k.z, 2)], e = road.adj[0], rn = w.nodes[e.to], ra = Math.atan2(rn.x - road.x, rn.z - road.z);
    await this.play([
      { d: 7.5, line: L(['« Une ville située sur une montagne ne peut être cachée. »', '“A city that is set on an hill cannot be hid.”']), start: () => this.voice('intro1'), fn: (t, c) => { const u = ease(t); c.position.set(mix(mx + 420, mx + 180, u), mix(26, 60, u), mix(sh + 330, sh - 40, u)); c.lookAt(mx, mix(18, 24, u), mz + 60); } },
      { d: 6.5, title: w.cityName().toUpperCase(), sub: L(w.cfg.country), start: () => this.voice('intro2'), fn: (t, c) => { const a = 2.6 + t * 1.0, r = mix(78, 52, t); G.tod = 0.17 + t * 0.012; if (t % 0.2 < 0.02) G.forceSky(); c.position.set(mx + Math.sin(a) * r, mix(9, 20, t), mz + Math.cos(a) * r); c.lookAt(mx, 14, mz); } },
      { d: 6, line: L(['Des milliers de vies. Des cœurs qui attendent une parole, un geste, une prière.', 'Thousands of lives. Hearts waiting for a word, a gesture, a prayer.']), start: () => { this.voice('intro3'); G.tod = 0.2; G.forceSky(); }, fn: (t, c) => { const u = t * 34; c.position.set(road.x + Math.sin(ra) * u, mix(2.2, 5.5, ease(t)), road.z + Math.cos(ra) * u); c.lookAt(road.x + Math.sin(ra) * (u + 26), 2.6, road.z + Math.cos(ra) * (u + 26)); } },
      { d: 6, title: 'ZION CITY', sub: L(['Et si la lumière commençait par toi ?', 'What if the light began with you?']), cls: 'big', start: () => this.voice('intro4'), fn: (t, c) => { const u = ease(t), a = G.player.heading; c.position.set(pp.x + Math.sin(a + 0.6 - u * 0.6) * mix(26, 3.6, u), mix(20, 1.75, u), pp.z + Math.cos(a + 0.6 - u * 0.6) * mix(26, 3.6, u)); c.lookAt(pp.x, 1.45, pp.z); } },
    ]);
    audio.stopOnce(); G.tod = tod; G.forceSky();
  }

  // ---------- mode photo ----------
  openPhoto() {
    const G = this.G, pl = G.player; if (this.photo || G.state !== 'play') return; this.dlg = null; this.photo = { yaw: pl.yaw + Math.PI, pitch: 0.12, dist: pl.vehicle ? 5.5 : 3.6, h: 1.35, f: 0, verse: false, pose: 0, fov: G.cam.fov, keep: G.cam.fov }; this.photo.yaw = pl.vehicle ? pl.yaw + 2.4 : pl.heading; ui.busy++; $('hud').classList.add('hidden'); const el = $('photo'); el.classList.remove('hidden');
    const B = (id, t) => `<button data-ph="${id}">${t}</button>`; el.innerHTML = `<div class="phframe"></div><div class="phbar">${B('x', '✕')}${B('f', '🎨 ' + L(['Filtre', 'Filter']))}${B('v', '📖 ' + L(['Verset', 'Verse']))}${B('p', '🕺 ' + L(['Pose', 'Pose']))}${B('z-', '−')}${B('z+', '+')}${B('go', '●')}</div><p class="phtip">${L(['Glisse pour tourner autour · la photo valide les lieux et les animaux que tu cadres', 'Drag to orbit · a photo ticks off the places and animals you frame'])}</p>`; el.querySelector('[data-ph=go]').className = 'shoot';
    el.querySelectorAll('[data-ph]').forEach(b => b.onclick = ev => { ev.stopPropagation(); this.photoKey(b.dataset.ph); });
    let d = null; const fr = el.querySelector('.phframe'); fr.onpointerdown = e => { d = [e.clientX, e.clientY]; fr.setPointerCapture(e.pointerId); }; fr.onpointermove = e => { if (!d) return; const p = this.photo; p.yaw -= (e.clientX - d[0]) * 0.005; p.pitch = clamp(p.pitch + (e.clientY - d[1]) * 0.004, -0.15, 1.2); d = [e.clientX, e.clientY]; }; fr.onpointerup = fr.onpointercancel = () => { d = null; }; fr.onwheel = e => { this.photo.dist = clamp(this.photo.dist + Math.sign(e.deltaY) * 0.5, 1.2, 40); };
    this.filter();
  }
  filter() { const p = this.photo; document.getElementById('game').style.filter = p ? FILTERS[p.f][2] : ''; const fr = document.querySelector('.phframe'); if (fr) fr.innerHTML = p && p.verse ? `<i>${esc(L(this.pv().text))}<b>${esc(L(this.pv().ref))}</b></i>` : ''; }
  pv() { const l = S.verses.length ? S.verses : ['jn3_16', 'ps119_105', 'mt5_9'].filter(k => VERSES[k]); return VERSES[l[(this.photo.vi || 0) % l.length]]; }
  photoKey(k) {
    const p = this.photo, G = this.G; if (!p) return; audio.sfx('tap');
    if (k === 'x') return this.closePhoto(); if (k === 'f') p.f = (p.f + 1) % FILTERS.length; if (k === 'v') { if (!p.verse) p.verse = true; else { p.vi = (p.vi || 0) + 1; if (p.vi % Math.max(1, S.verses.length || 3) === 0) p.verse = false; } }
    if (k === 'p' && !G.player.vehicle) { p.pose = (p.pose + 1) % 6; G.player.override = [null, 'wave_01', 'cheer_01', 'dancing_neutral', 'claphands_01', 'crouch_idle'][p.pose]; } if (k === 'z-') p.dist = clamp(p.dist * 1.3, 1.2, 40); if (k === 'z+') p.dist = clamp(p.dist / 1.3, 1.2, 40);
    this.filter(); if (k === 'go') this.shoot();
  }
  closePhoto() { if (!this.photo) return; this.photo = null; this.filter(); this.G.player.override = null; this.G.player.first = true; ui.busy = Math.max(0, ui.busy - 1); $('photo').classList.add('hidden'); $('hud').classList.remove('hidden'); }
  seen() { // lieux et animaux cadrés
    const G = this.G, cam = G.cam, out = []; cam.updateMatrixWorld(); const inF = (x, y, z, r) => { _a.set(x, y, z); const d = _a.distanceTo(cam.position); if (d > r) return false; _a.project(cam); return _a.z < 1 && Math.abs(_a.x) < 0.92 && Math.abs(_a.y) < 0.95; };
    for (const s of spots(G.world)) if (inF(s.x, s.h, s.z, s.r)) out.push({ kind: 'spot', s }); if (G.fauna) for (const a of G.fauna.animals) if (a.g.visible && inF(a.g.position.x, a.g.position.y + 0.3, a.g.position.z, 13)) out.push({ kind: 'animal', s: a.def }); return out;
  }
  async shoot() {
    const G = this.G, p = this.photo, seen = this.seen(); fx.render(G.night); const src = document.getElementById('game'), W = src.width, H = src.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.filter = FILTERS[p.f][2] || 'none'; g.drawImage(src, 0, 0); g.filter = 'none'; const u = Math.min(W, H) / 100;
    const gr = g.createLinearGradient(0, H * 0.7, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fillRect(0, H * 0.7, W, H * 0.3);
    if (p.verse) { const v = this.pv(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `italic ${3.4 * u}px Georgia,serif`; const words = L(v.text).split(' '), lines = ['']; for (const q of words) { if (g.measureText(lines[lines.length - 1] + ' ' + q).width > W * 0.8) lines.push(q); else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + q; } lines.forEach((t, i) => g.fillText(t, W / 2, H - (lines.length - i) * 4.6 * u - 8 * u)); g.fillStyle = '#f5c542'; g.font = `700 ${2.6 * u}px sans-serif`; g.fillText(L(v.ref), W / 2, H - 6.6 * u); }
    g.textAlign = 'left'; g.fillStyle = '#f5c542'; g.font = `${4 * u}px ZionTitle,Impact,sans-serif`; g.fillText('ZION CITY', 3 * u, H - 3 * u); g.fillStyle = '#fff'; g.textAlign = 'right'; g.font = `600 ${2.4 * u}px sans-serif`; g.fillText(`${G.light ? G.light.name(G.light.cur) + ' · ' : ''}${G.world.cityName()}`, W - 3 * u, H - 3 * u);
    const fl = document.createElement('div'); fl.className = 'phflash'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 500); audio.shutter && audio.shutter(); S.photos = (S.photos || 0) + 1; if (G.daily) G.daily.track('photo', 1); if (!S.album) S.album = {};
    const news = []; for (const q of seen) { const id = q.kind === 'spot' ? `${G.world.id}:${q.s.id}` : 'a:' + q.s.id; if (!S.album[id]) { S.album[id] = 1; news.push(q); } }
    if (news.length) { G.reward({ wisdom: 4 * news.length, money: 500 * news.length }); audio.sfx('win'); if (G.daily) G.daily.checkAlbum(G); } save();
    const url = cv.toDataURL('image/jpeg', 0.9); this.lastPhoto = url;
    const box = ui.openModal(`<h2>📸 ${L(['Belle photo !', 'Nice shot!'])}</h2><img src="${url}" style="width:100%;border-radius:12px;border:2px solid #f5c542">${news.map(q => `<p>✅ <b style="color:#f5c542">${esc(L(q.s.name))}</b> — ${L(['ajouté à ton album', 'added to your album'])} (+500 F)<br><small>${esc(L(q.s.note || ['', '']))}</small></p>`).join('')}<div class="opts" style="align-items:center"><button class="big gold" id="ph-dl">${L(['Enregistrer / Partager', 'Save / Share'])}</button><button class="big" id="ph-ok">${L(['Continuer', 'Continue'])}</button></div>`);
    box.querySelector('#ph-ok').onclick = () => { ui.closeModal(); if (G.social) G.social.post('photo', news[0] ? L(news[0].s.name) : ''); };
    box.querySelector('#ph-dl').onclick = async () => { const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)), f = new File([blob], 'zion-city.jpg', { type: 'image/jpeg' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Zion City' }); return; } } catch (e) { return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'zion-city.jpg'; a.click(); };
  }

  // ---------- caméra ----------
  update(dt) { const a = this.voix, b = this.oreille; if (a && b && a.vis && b.vis) { a.vis.regarde(b, 0.4); b.vis.regarde(a, 0.4); } const r = this.prise(dt); this.nettete(dt); return r; } // renvoie true si la caméra est prise en charge ici
  // la nuit, une lumière douce et chaude suit les visages filmés, comme le ferait un éclairagiste
  eclaire(dt, k) {
    const G = this.G, F = Z.zFeu.value, c = G.cam, pl = G.player, v = pl.vehicle, n = clamp(((G.night || 0) - 0.2) / 0.5, 0, 1), on = k > 0 && n > 0.02 && !(v && v.mer) && !(G.mer && G.mer.recit); this.feu = on;
    if (!on) { if (this.feuA) { F.w *= Math.exp(-dt * 9); if (F.w > -0.02) { F.w = 0; this.feuA = false; } } return; }
    const q = this.dlg && this.dlg.look ? _a.copy(this.dlg.look) : (this.photo ? _a.set(pl.pos.x, pl.pos.y + 1.5, pl.pos.z) : pl.ch.bone('Bip01_Head').getWorldPosition(_a)), dx = c.position.x - q.x, dz = c.position.z - q.z, l = Math.hypot(dx, dz) || 1; q.x += dx / l * 0.62 - dz / l * 0.42; q.z += dz / l * 0.62 + dx / l * 0.42; q.y += 0.3;
    const e = !this.feuA || Math.hypot(F.x - q.x, F.z - q.z) > 1.5 ? 1 : Math.min(1, dt * 5); if (!this.feuA) F.w = 0; F.x += (q.x - F.x) * e; F.y += (q.y - F.y) * e; F.z += (q.z - F.z) * e; F.w += (n * -2 * k - F.w) * Math.min(1, dt * 6); this.feuA = true;
  }
  nettete(dt) { // mise au point : le visage de celui qui parle reste net, le reste se fond
    const f = this.G.fx, c = this.G.cam, P = this.G.player && this.G.player.pos; if (!f || !P) return; const pl = this.shot && this.shot.list[this.shot.i], vu = Math.hypot(c.position.x - P.x, c.position.y - P.y - 1.35, c.position.z - P.z); let d = 0, k = 0;
    if (this.dlg && this.dlg.look) { d = c.position.distanceTo(this.dlg.look); k = 1; } else if (this.photo) { d = vu; k = 0.5; } else if (this.prT != null) { d = vu; k = 0.9; } else if (pl && pl.foc) { d = pl.foc === true ? vu : pl.foc(c); k = pl.dof || 0.8; }
    this.eclaire(dt, k); if (k) f.foc = f.dof < 0.05 || Math.abs(d - f.foc) > 2 ? d : f.foc + (d - f.foc) * Math.min(1, dt * 6); f.dof += (k - f.dof) * Math.min(1, dt * 6); if (!k && f.dof < 0.02) f.dof = 0;
  }
  prise(dt) {
    const G = this.G, c = G.cam; if (!this.f0) this.f0 = c.fov; // focale : plus longue en dialogue, plus large avec la vitesse
    const v0 = G.player && G.player.vehicle, seul = this.dlg && (!this.dlg.veh || (this.dlg.veh.mer && this.dlg.look)), tf = seul ? this.f0 * 0.64 : this.f0 + (this.active || !v0 ? 0 : clamp((Math.abs(v0.speed) - 7) * 0.8, 0, 13)), cut = seul || this.shot || c.fov < this.f0 - 0.5; if (!this.photo && Math.abs(tf - c.fov) > 0.05) { c.fov = cut ? tf : c.fov + (tf - c.fov) * Math.min(1, dt * 2.4); c.updateProjectionMatrix(); }
    if (this.photo) { const p = this.photo, P = G.player.pos, cp = Math.cos(p.pitch), mer = v0 && v0.mer, h = (mer ? v0.yc : P.y) + p.h; let dd = p.dist; if (!mer) for (let s = 0.6; s <= p.dist; s += 0.5) if (h + Math.sin(p.pitch) * s < 12 && !G.world.free(P.x + Math.sin(p.yaw) * cp * s, P.z + Math.cos(p.yaw) * cp * s, 0.2)) { dd = Math.max(1, s - 0.4); break; } c.position.set(P.x + Math.sin(p.yaw) * cp * dd, Math.max(mer ? -9 : 0.3, h + Math.sin(p.pitch) * dd), P.z + Math.cos(p.yaw) * cp * dd); if (mer) c.position.y = Math.max(c.position.y, G.world.eau.h(c.position.x, c.position.z) + 0.6); c.lookAt(P.x, h, P.z); return true; }
    if (this.shot) { const s = this.shot, q = s.list[s.i]; s.t += dt; q.fn(Math.min(1, s.t / q.d), c); if (s.t >= q.d) { s.i++; s.t = 0; if (s.i >= s.list.length) this.endShot(); else this.title(s.list[s.i]); } return true; }
    if (this.dlg) {
      if (this.endT && G.time > this.endT) { this.dlg = null; this.endT = 0; this.bars(false); G.player.first = true; return false; }
      const d = this.dlg; d.t += dt; if (d.veh && d.veh.plan && d.veh.plan(c, d)) return true; if (d.veh) { const v = d.veh, h = v.heading + 0.62 * d.side, r = v.isMoto ? 3.1 : 5.2; c.position.set(v.pos.x + Math.sin(h) * r, v.pos.y + 1.7, v.pos.z + Math.cos(h) * r); c.lookAt(v.pos.x, v.pos.y + 1.15, v.pos.z); return true; }
      if (!d.pos) { this.dlg = null; return false; } _b.copy(d.pos).addScaledVector(d.dir, Math.min(0.32, d.t * 0.035)); c.position.copy(_b); c.lookAt(d.look); return true;
    }
    if (G.mer && G.mer.peche_ && G.mer.vue(c, dt)) return true;
    if (G.state === 'menu') { const w = G.world, lm = w.id === 'lome' ? { x: -773.7, z: 4.4 } : { x: w.poi('landmark').cx, z: w.poi('landmark').cz }; this.menuT += dt; const a = 2.2 + this.menuT * 0.045, r = 56 + Math.sin(this.menuT * 0.07) * 10; c.position.set(lm.x + Math.sin(a) * r, 11 + Math.sin(this.menuT * 0.05) * 5, lm.z + Math.cos(a) * r); c.lookAt(lm.x + Math.cos(a) * 9, 13, lm.z - Math.sin(a) * 9); return true; }
    return false;
  }
}
