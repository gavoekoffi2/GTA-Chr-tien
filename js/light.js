// « Lumière » : les quartiers s'éclairent à chaque bonne action, et cinq étoiles de lumière récompensent celui qui enchaîne le bien.
// Dans un monde ouvert classique, les étoiles veulent dire qu'on te poursuit. Ici, elles veulent dire que la ville voit la lumière du Christ en toi (Matthieu 5:16).
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui, esc } from './ui.js';
import { audio } from './audio.js';
import { bubble } from './bubble.js';
import { niveau } from './fruits.js';
import { beamMat, glowTex } from './surface.js';

// Noms de quartiers : © les contributeurs d'OpenStreetMap
const P = k => ({ poi: k });
export const DISTRICTS = {
  lome: [['Grand Marché', 500, 330], ['Quartier Administratif', -760, 60], ['Agbadahonou', 20, 700], ['Béniglato', 1010, 60], ['Hanoukopé', -20, -900], ['Amoutivé', 940, -960], ['Octaviano-Nétimé', -959, -1017], ['Tokoin-Gbadago', -959, -2000], ['Tokoin-Lycée', 0, -2000], ['N’tifafakomé', 959, -2000]],
  cotonou: [['Ganhi', 700, 600], ['Missèbo', 959, -820], ['Zongo', 60, 60], ['Gbégamey', -959, -80], ['Les Cocotiers', -900, 900]],
  accra: [['Tudu', -1034, -884], ['Korle Dudor', -1034, 0], ['Bukom', -620, 884], ['Ridge', 60, -420], ['Ministerial Area', 1034, -884], ['Ringway Estates', 1034, 800]],
  abidjan: [['Indénié', 0, -958], ['Ambassade', 961, -958], [['Le Plateau — Cathédrale', 'Le Plateau — Cathedral'], P('church')], [['Le Plateau — Marché', 'Le Plateau — Market'], P('market')], [['Le Plateau — Gare', 'Le Plateau — Station'], P('station')]],
  lagos: [['Iddo', -885, -737], ['Ilubirin', 885, -737], [['Obalende — Marché', 'Obalende — Market'], P('market')], [['Obalende — Cathédrale', 'Obalende — Cathedral'], P('church')], [['Obalende — Stade', 'Obalende — Stadium'], P('stadium')]],
  paris: [[['Tour Eiffel', 'Eiffel Tower'], P('landmark')], [['Saint-Pierre du Gros Caillou', 'Saint-Pierre du Gros Caillou'], P('church')], [['Village Suisse', 'Village Suisse'], P('market')], [['Quartier de la gare', 'Station quarter'], P('station')]],
  london: [['Westminster', P('church')], [['Big Ben', 'Big Ben'], P('landmark')], ['Strutton Ground', P('market')], [['Quartier de la gare', 'Station quarter'], P('station')]],
};
const HAIL = [['Que Dieu te bénisse !', 'God bless you!'], ['C’est lui… celui qui aide tout le monde !', 'That’s the one who helps everybody!'], ['Merci pour ce que tu fais ici !', 'Thank you for what you do here!'], ['On prie pour toi !', 'We’re praying for you!'], ['Tu nous donnes envie de croire.', 'You make us want to believe.'], ['Akpé ! Merci !', 'Akpé! Thank you!'], ['Ma fille m’a parlé de toi !', 'My daughter told me about you!']];
const HAILF = [['C’est elle… celle qui aide tout le monde !', 'That’s the one who helps everybody!']];
const TALK = [['— Le quartier change, tu trouves pas ?', '— The area is changing, don’t you think?'], ['— Il paraît que la chorale répète ce soir.', '— I hear the choir is rehearsing tonight.'], ['— Le prix du maïs a encore monté…', '— Corn prices went up again…'], ['— Mon fils a eu son examen, gloire à Dieu !', '— My son passed his exam, glory to God!'], ['— On dirait qu’il va pleuvoir.', '— Looks like rain.'], ['— Tu viens dimanche ?', '— Are you coming on Sunday?'], ['— La voisine est malade, passons la voir.', '— The neighbour is sick, let’s visit her.'], ['— Moi, prier ? Je ne sais même pas comment…', '— Me, pray? I don’t even know how…']];

function beamTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, 'rgba(255,214,120,0)'); a.addColorStop(0.55, 'rgba(255,214,120,.35)'); a.addColorStop(1, 'rgba(255,230,160,1)'); g.fillStyle = a; g.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(c); }

export class Light {
  constructor(G) { this.G = G; this.cur = -1; this.idle = 0; this.group = new THREE.Group(); G.scene.add(this.group); this.bt = beamTex(); this.shown = -1; this.hailT = 5; this.partyT = 0; this.talkT = 14; }
  setup() {
    const w = this.G.world, defs = DISTRICTS[w.id] || [];
    if (!S.light) S.light = {}; if (S.stars === undefined) S.stars = 0;
    this.list = defs.map(d => { const o = d[1].poi ? w.poi(d[1].poi) : { x: d[1], z: d[2] }; return { name: d[0], x: o.x, z: Math.min(o.z, w.shore ? w.shoreZ(o.x) - 60 : 1e9) }; });
    const st = S.light[w.id]; if (!st || st.length !== this.list.length) S.light[w.id] = this.list.map((d, i) => (st && st[i]) || 4 + (i * 37 % 13));
    this.cur = this.at(this.G.player.pos.x, this.G.player.pos.z); this.decor();
  }
  dispose() { this.clearDecor(); this.party = null; }
  get val() { return S.light[this.G.world.id]; }
  at(x, z) { let b = 0, bd = 1e12; this.list.forEach((d, i) => { const e = (d.x - x) ** 2 + (d.z - z) ** 2; if (e < bd) { bd = e; b = i; } }); return b; }
  name(i) { return L(this.list[i].name); }
  global() { const v = this.val; return v.reduce((a, b) => a + b, 0) / v.length; }

  // une bonne action : le quartier s'éclaire, les étoiles montent
  deed(r, silent) {
    const G = this.G; if (!this.list || !this.val) return; const g = (r.love || 0) + (r.faith || 0) * 0.6 + (r.wisdom || 0) * 0.25; if (g <= 0) return;
    const pp = G.player.pos, i = this.at(pp.x, pp.z), mate = G.mate && G.mate.near() ? 1.25 : 1; this.add(i, Math.min(16, 0.7 + g * 0.75) * mate);
    S.stars = Math.min(5, S.stars + Math.min(1.4, 0.12 + g * 0.09) * mate); this.idle = 0; if (g >= 3) S.deedN = (S.deedN || 0) + 1;
    if (G.daily) G.daily.track('deed', g >= 3 ? 1 : 0); if (!silent && g >= 5 && G.social) G.social.onDeed(r);
    this.hud(true);
  }
  add(i, n) {
    const v = this.val, before = v[i]; n *= 1 + 0.06 * niveau('amour'); v[i] = Math.min(100, before + n); if (this.G.daily) this.G.daily.track('light', n);
    if (before < 50 && v[i] >= 50) { this.G.banner(L(['Le quartier s’éveille', 'The district awakens']), this.name(i) + ' — 50 %', true, 3600); audio.sfx('win'); this.decor(); }
    if (before < 100 && v[i] >= 100) this.transformed(i);
  }
  lose(n, why) { if (S.stars <= 0.05) return; S.stars = Math.max(0, S.stars - n * (1 - 0.12 * niveau('douceur'))); this.hud(true); if (why && this.G.time - (this.lt || -99) > 12) { this.lt = this.G.time; ui.toast(why); } }
  async transformed(i) {
    const G = this.G, d = this.list[i]; this.decor(); S.money += 3000; audio.sfx('grade'); this.burst(d.x, d.z); if (G.daily) G.daily.trophy('district'); if (G.social) G.social.post('district', this.name(i));
    if (G.cinema && !ui.busy && !G.missions.active && !G.act.active) G.cinema.orbit(d.x, d.z, 9, L(['Quartier transformé', 'District transformed']), this.name(i));
    else G.banner(L(['Quartier transformé', 'District transformed']), this.name(i) + ' · +3 000 F', true, 5000);
    save();
  }

  // ---------- décor : colonnes de lumière et guirlandes ----------
  clearDecor() { for (const o of [...this.group.children]) { this.group.remove(o); o.traverse(q => { if (q.geometry) q.geometry.dispose(); }); } this.beams = []; }
  decor() {
    this.clearDecor(); const w = this.G.world, flags = [], ropes = [], COL = [0xf5c542, 0xffffff, 0x2e9e5b, 0xd6402b, 0x2f7fd0];
    this.list.forEach((d, i) => {
      const v = this.val[i]; if (v >= 100) { const m = new THREE.Mesh(new THREE.CylinderGeometry(5, 9, 240, 28, 1, true), beamMat(0xffdf9a, 0.35, true)); m.position.set(d.x, 120, d.z); this.group.add(m); this.beams.push(m); }
      if (v < 50) return; let n = v >= 100 ? 16 : 8; const seen = new Set();
      for (const id of w.nodesNear(d.x, d.z, 230)) { if (n <= 0) break; const a = w.nodes[id]; for (const e of a.adj) { if (n <= 0) break; const key = Math.min(id, e.to) + ',' + Math.max(id, e.to); if (seen.has(key) || e.cls > 4 || e.cls < 2) continue; seen.add(key); const b = w.nodes[e.to], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 22) continue; const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, hw = e.w / 2 + 2.4;
        for (let s = 12; s < l - 6 && n > 0; s += 26) { n--; const cx = a.x + dx * s, cz = a.z + dz * s, ax = cx - dz * hw, az = cz + dx * hw, bx = cx + dz * hw, bz = cz - dx * hw, K = Math.round(hw * 2 / 0.62); let px, py, pz;
          for (let k = 0; k <= K; k++) { const t = k / K, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = 6.2 - 4 * 0.8 * t * (1 - t); if (k) ropes.push(px, py, pz, x, y, z); px = x; py = y; pz = z; if (k < K) flags.push([x, y - 0.02, z, Math.atan2(bx - ax, bz - az) + Math.PI / 2, COL[(k + s) % 5 | 0]]); } } } }
    });
    if (flags.length) { const sh = new THREE.Shape(); sh.moveTo(-0.22, 0); sh.lineTo(0.22, 0); sh.lineTo(0, -0.48); const im = new THREE.InstancedMesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, emissive: 0x222222 }), flags.length), o = new THREE.Object3D(), c = new THREE.Color(); flags.forEach((f, i) => { o.position.set(f[0], f[1], f[2]); o.rotation.set((i % 7 - 3) * 0.06, f[3], 0, 'YXZ'); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHex(f[4])); }); im.frustumCulled = false; this.group.add(im); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ropes, 3)); const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3226 })); ln.frustumCulled = false; this.group.add(ln); }
  }
  // gerbe d'étincelles dorées
  burst(x, z, n = 420, y = 2) {
    const p = new Float32Array(n * 3), vl = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), s = 5 + Math.random() * 13; vl.push([Math.cos(a) * s * (1 - u) * 0.8, 9 + u * 17, Math.sin(a) * s * (1 - u) * 0.8]); p.set([x, y, z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color: new THREE.Color(0xffd36b).multiplyScalar(1.8), size: 0.7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; this.G.scene.add(m); (this.bursts || (this.bursts = [])).push({ m, vl, t: 0 });
  }

  firework(x, y, z) { // gerbe ronde, couleur au hasard
    const n = this.G.quality === 'low' ? 150 : 300, p = new Float32Array(n * 3), vl = [], s = 21 + Math.random() * 9, two = Math.random() < 0.45; for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, f = (two && i % 3 === 0 ? 0.5 : 1) * (0.92 + Math.random() * 0.12), k = Math.sqrt(1 - u * u) * s * f; vl.push([Math.cos(a) * k, u * s * f + 3, Math.sin(a) * k]); p.set([x, y, z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const c = new THREE.Color([0xffc24a, 0xff5a6e, 0x6fd0ff, 0x9cff8f, 0xffffff, 0xff9a3c][Math.random() * 6 | 0]).multiplyScalar(2.2), m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex(), color: c.clone().multiplyScalar(1.5), size: 1.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false;
    const lp = new Float32Array(n * 6), lc = new Float32Array(n * 6); for (let i = 0; i < n; i++) { lp.set([x, y, z, x, y, z], i * 6); lc.set([1, 1, 1, 0, 0, 0], i * 6); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3)); const tr = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: c, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); tr.frustumCulled = false; m.add(tr);
    this.G.scene.add(m); (this.bursts || (this.bursts = [])).push({ m, vl, tr, t: 1.2 }); if (audio.boom) audio.boom(); return m;
  }

  // ---------- fête de louange à cinq étoiles ----------
  praise() {
    const G = this.G, pp = G.player.pos; if (this.party || G.player.vehicle) return; const near = G.crowd.peds.slice().sort((a, b) => a.ch.root.position.distanceTo(pp) - b.ch.root.position.distanceTo(pp)).slice(0, 9);
    near.forEach((p, i) => { const a = i / near.length * 6.283, r = 3.2 + (i % 2) * 1.2, t = G.world.freeNear(pp.x + Math.sin(a) * r, pp.z + Math.cos(a) * r, 0.5), pos = p.ch.root.position; if (pos.distanceTo(pp) > 24) { const s = G.world.freeNear(pp.x + Math.sin(a) * 15, pp.z + Math.cos(a) * 15, 0.5); pos.set(s.x, G.world.groundY(s.x, s.z), s.z); } p.goto = { x: t.x, z: t.z, fx: pp.x, fz: pp.z, anim: i % 3 === 0 ? 'dancing_neutral' : i % 3 === 1 ? 'claphands_01' : 'cheer_01' }; });
    this.party = { t: 0, peds: near }; audio.playOnce('to_god_be_the_glory'); G.player.override = 'dancing_neutral'; G.banner(L(['Fête de louange !', 'Praise party!']), L(['Le quartier rend gloire à Dieu — Matthieu 5:16', 'The district glorifies God — Matthew 5:16']), true, 4200); this.burst(pp.x, pp.z, 260); if (G.arbre) G.arbre.seve('praise'); if (G.daily) G.daily.trophy('stars'); if (G.social) G.social.post('praise', this.name(this.at(pp.x, pp.z)));
  }
  endPraise() { const G = this.G, pt = this.party; if (!pt) return; this.party = null; for (const p of pt.peds) { p.goto = null; p.ch.play('walk_neutral', 0.3, p.speed / 1.35); } audio.stopOnce(); if (G.player.override === 'dancing_neutral') G.player.override = null; const pp = G.player.pos; this.add(this.at(pp.x, pp.z), 12); S.stars = 3; this.partyT = 240; G.eco.earn(1500); this.hud(true); ui.toast(L(['« Que votre lumière luise ainsi devant les hommes… » — Matthieu 5:16', '“Let your light so shine before men…” — Matthew 5:16']), true, 6000); }

  hud(pop) {
    const el = document.getElementById('lstars'); if (!el) return; const n = Math.round(S.stars * 100) / 100; if (this.shown !== n) { this.shown = n; [...el.querySelectorAll('i')].forEach((s, i) => s.style.setProperty('--f', Math.max(0, Math.min(1, n - i)) * 100 + '%')); }
    if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    const d = document.getElementById('dlight'); if (d && this.cur >= 0) { const v = Math.round(this.val[this.cur]); d.querySelector('b').textContent = this.name(this.cur); d.querySelector('u').style.width = v + '%'; d.querySelector('em').textContent = v + ' %'; }
  }
  update(dt, playing) {
    const G = this.G, pp = G.player.pos;
    for (const b of this.beams || []) b.material.opacity = (0.16 + 0.22 * (G.night || 0)) * (0.9 + 0.1 * Math.sin(G.time * 1.3));
    if (this.bursts) for (let k = this.bursts.length - 1; k >= 0; k--) { const b = this.bursts[k]; b.t += dt; const a = b.m.geometry.attributes.position; const l = b.tr && b.tr.geometry.attributes.position, dr = l ? Math.exp(-1.35 * dt) : 1; for (let i = 0; i < b.vl.length; i++) { const v = b.vl[i]; if (l) { v[0] *= dr; v[1] *= dr; v[2] *= dr; const q = 0.26; l.setXYZ(i * 2, a.getX(i), a.getY(i), a.getZ(i)); l.setXYZ(i * 2 + 1, a.getX(i) - v[0] * q, a.getY(i) - v[1] * q, a.getZ(i) - v[2] * q); } v[1] -= (l ? 4.6 : 9.8) * dt; a.setXYZ(i, a.getX(i) + v[0] * dt, Math.max(0.1, a.getY(i) + v[1] * dt), a.getZ(i) + v[2] * dt); } a.needsUpdate = true; if (l) l.needsUpdate = true; const op = Math.max(0, 1 - b.t / 4.2); b.m.material.opacity = b.tr ? Math.pow(op, 0.6) * (b.t > 2.8 ? 0.55 + 0.45 * Math.sin(b.t * 41) : 1) : op; if (b.tr) b.tr.material.opacity = op; if (b.t > 4.2) { G.scene.remove(b.m); b.m.geometry.dispose(); if (b.tr) b.tr.geometry.dispose(); this.bursts.splice(k, 1); } }
    if (!playing || !this.list) return;
    this.idle += dt; if (this.idle > 45 && S.stars > 0 && !this.party) S.stars = Math.max(0, S.stars - dt / 170); this.partyT -= dt;
    if (this.party) { this.party.t += dt; if (this.party.t > 21 || (this.party.t > 4 && Math.hypot(G.input.move.x, G.input.move.y) > 0.5)) this.endPraise(); else if (Math.hypot(G.input.move.x, G.input.move.y) > 0.5) G.player.override = null; }
    else if (S.stars >= 4.99 && this.partyT <= 0 && !G.player.vehicle && !ui.busy && !G.missions.active && !G.act.active) this.praise();
    // conduite brutale : elle parle aussi de toi
    const v = G.player.vehicle; if (v && !G.player.passenger) { if (v.bumped) { v.bumped = false; if (Math.abs(v.speed) > 1.5 && G.time - (this.bt2 || -9) > 3) { this.bt2 = G.time; this.lose(0.35, L(['Doucement ! Ta conduite aussi parle de ton Dieu.', 'Easy! The way you drive speaks about your God too.'])); } } }
    // les habitants te saluent, ou discutent entre eux
    this.hailT -= dt; if (this.hailT <= 0 && !ui.busy && !this.party) { this.hailT = 1.2; const p = G.crowd.nearestPed(pp, v ? 11 : 7.5), k = S.stars | 0;
      if (p && !p.goto && p.pause <= 0 && k >= 1 && G.time - (p.hail || -99) > 70 && Math.random() < 0.25 + k * 0.14) { p.hail = G.time; p.pause = 2.6; const r = p.ch.root; r.rotation.y = Math.atan2(pp.x - r.position.x, pp.z - r.position.z); p.ch.play('wave_01', 0.25); const fem = 'ama afi esi akou'.includes(S.char); let h = HAIL[Math.random() * HAIL.length | 0]; if (fem && h === HAIL[1]) h = HAILF[0]; bubble(r.position, L(h), 3, 'gold'); this.hailT = 9 - k; } }
    this.talkT -= dt; if (this.talkT <= 0 && !ui.busy && !v) { this.talkT = 16 + Math.random() * 16; const p = G.crowd.nearestPed(pp, 10); if (p && !p.goto) { const k = Math.random() * TALK.length | 0; bubble(p.ch.root.position, L(TALK[k]), 4); if (k === 7) p.seeker = G.time; } }
    // changement de quartier
    const w = G.world, large = !!w.shore && pp.z - w.shoreZ(pp.x) > 26; if (large !== this.large) { this.large = large; if (large) { this.zt = G.time; if (!ui.busy) this.golfe(); } else this.cur = -1; }
    const i = this.at(pp.x, pp.z); if (i !== this.cur && !large) { this.cur = i; this.shown = -1; if (G.time - (this.zt || -99) > 8 && !ui.busy) { this.zt = G.time; this.card(i); } }
    this.ht = (this.ht || 0) - dt; if (this.ht <= 0) { this.ht = 0.4; this.hud(); }
  }
  golfe() { const el = document.getElementById('zone'); if (!el) return; el.innerHTML = `<b>${L(['Golfe de Guinée', 'Gulf of Guinea'])}</b><span>${esc(L([`Au large de ${this.G.world.cityName()}`, `Off ${this.G.world.cityName()}`]))}</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
  card(i) { const el = document.getElementById('zone'); if (!el) return; const q = (this.G.banner.fin || 0) - performance.now(); clearTimeout(this.cT); if (q > 0 || document.getElementById('defi-btn')) { this.cT = setTimeout(() => { if (this.cur === i) this.card(i); }, Math.max(0, q) + 400); return; } /* jamais par-dessus une grande annonce */ const v = Math.round(this.val[i]); el.innerHTML = `<b>${esc(this.name(i))}</b><span>${esc(this.G.world.cityName())} · ${L(['Lumière', 'Light'])} ${v} %</span>`; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
}
