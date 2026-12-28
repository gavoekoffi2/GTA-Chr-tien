// Zion City — boucle principale.
import * as THREE from 'three';
import { souffle, rythme } from './reseau.js';
import { S, L, load, save, reset } from './state.js';
import { chargement } from './chargement.js';
import { ui, T, esc } from './ui.js';
import { World, CITIES, rng32, plan } from './world.js';
import { createCharacter, precharge, setPersosHD, loadAnimations, CHARACTERS, applyOutfit, TOPS, BOTTOMS, waxCanvas } from './characters.js';
import { Input, Player } from './player.js';
import { Vehicle, Traffic } from './vehicles.js';
import { loadPlants } from './plantes.js';
import { loadRue } from './rue.js';
import { setVehicleNight, setPlateStyle, setVehicleQuality, loadVehicles, loadVehicleHD, updateVehicles } from './cars.js';
import { foule } from './foule.js';
import { Passants } from './passants.js';
import { Crowd, makeMarker, makePhare, reglePhare, makeItem } from './npc.js';
import { Pret } from './pret.js';
import { Missions } from './missions.js';
import { Economy, PRICE, fmt } from './economy.js';
import { Activities, showBanner } from './activities.js';
import { defi } from './defi.js';
import { Jobs } from './jobs.js';
import { Garage } from './garage.js';
import { Route } from './route.js';
import { Tournees } from './tournees.js';
import { audio, STATIONS, CREDITS } from './audio.js';
import { Light } from './light.js';
import { Cinema, spots } from './cinema.js';
import { Fauna } from './fauna.js';
import { Mer } from './mer.js';
import { Mate } from './mate.js';
import { Daily } from './daily.js';
import { Social } from './social.js';
import { Build } from './build.js';
import { Arbre } from './arbre.js';
import { BigMap } from './bigmap.js';
import './epic.js';
import './recits.js'; import './bapteme.js';
import { updateBubbles, clearBubbles } from './bubble.js';
import { VUE } from './visage.js';
import { Lighting } from './lighting.js';
import { installShading } from './shading.js';
import { setMatieresLegeres, vtex } from './surface.js';
import { preloadLandmarks } from './landmarks.js';
import { fx, weather } from './fx.js';
import { Chauffe } from './chauffe.js';
import { pulse } from './pulse.js';
import { installe } from './installe.js';
import { qualiteAuto, plusLeger } from './appareil.js';
import { WALK_MISSIONS, CITY_MISSIONS, VERSES, GRADES, SCROLLS, GREETINGS } from './content.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const NAMES = { kofi: 'Kofi', yao: 'Yao', mensah: 'Mensah', edem: 'Edem', kodjo: 'Kodjo', ama: 'Ama', afi: 'Afi', esi: 'Esi', akou: 'Akou' };
const X = {
  greet: ['Saluer', 'Greet'], passer: ['Un habitant', 'A local'], travel: ['Voyager', 'Travel'], enter: ['Monter sur ma moto', 'Get on my motorbike'], drive: ['Conduire ma voiture', 'Drive my car'], getOff: ['Descendre', 'Get off'],
  peds: ['Doucement ! Les piétons d’abord. « Tu aimeras ton prochain comme toi-même. »', 'Easy! Pedestrians first. "Thou shalt love thy neighbour as thyself."'],
  scroll: ['Tu as trouvé un parchemin !', 'You found a scroll!'], where: ['Où veux-tu aller ?', 'Where do you want to go?'], locked: ['Grade requis', 'Rank required'], here: ['Tu es ici', 'You are here'],
  mode: ['Choisis ton chemin', 'Choose your path'], walk: ['La Marche chrétienne', 'The Christian Walk'], walkD: ['De la nouvelle naissance à la maturité : 7 grades, 21 étapes. Prière, Parole, service, témoignage, combat, disciples.', 'From new birth to maturity: 7 ranks, 21 steps. Prayer, Word, service, witness, warfare, disciples.'],
  city: ['Lumière dans la ville', 'Light in the City'], cityD: ['Missions libres dans la ville : secourir, nourrir, réconcilier, pardonner. Vis ta foi au quotidien.', 'Free missions around the city: rescue, feed, reconcile, forgive. Live out your faith every day.'],
  both: ['Les deux chemins restent ouverts : tu peux changer à tout moment depuis ton téléphone 📱.', 'Both paths stay open: you can switch at any time from your phone 📱.'],
  tabs: [['Missions', 'Missions'], ['Ma Bible', 'My Bible'], ['Grades', 'Ranks'], ['Musique', 'Music'], ['Options', 'Options'], ['Activités', 'Activities'], ['Ma vie', 'My life'], ['Voisins', 'Neighbours'], ['Défis', 'Challenges'], ['Projets', 'Projects'], ['Mon arbre', 'My tree']], noVerse: ['Accomplis des missions et cherche les parchemins pour remplir ta Bible.', 'Complete missions and look for scrolls to fill your Bible.'],
  callMoto: ['Faire venir ma moto', 'Bring my motorbike'], callCar: ['Faire venir ma voiture', 'Bring my car'], callZem: ['Appeler un zémidjan', 'Call a moto-taxi'], zemJob: ['Travailler comme zémidjan / taxi', 'Work as a moto-taxi / taxi'], stopJob: ['Arrêter le travail', 'Stop working'],
  outfit: ['Personnage et vêtements (tailleur)', 'Character and clothes (tailor)'], quality: ['Qualité graphique', 'Graphics quality'], sound: ['Sons', 'Sound'],
  menu: ['Menu principal', 'Main menu'], resume: ['Reprendre', 'Resume'], on: ['activés', 'on'], off: ['coupés', 'off'], done: ['accompli', 'done'], abandon: ['Abandonner la mission en cours', 'Abandon current mission'],
  help: ['Déplacement : ZQSD / WASD / flèches · Courir : Maj ou double appui sur une direction · Pause : P / Échap · Action : E · Véhicule : F · Radio : R · Klaxon : H · Travail : J · Téléphone : Tab · Carte : M · Photo : C · Caméra : glisser la souris · En pirogue : avancer, virer, freiner comme en voiture, E pour pêcher, écoper ou accoster', 'Move: WASD / arrows · Run: Shift or double-tap a direction · Pause: P / Esc · Action: E · Vehicle: F · Radio: R · Horn: H · Work: J · Phone: Tab · Map: M · Photo: C · Camera: drag the mouse · In the boat: steer as in a car, E to fish, bail or land'],
  helpT: ['Manette à gauche pour marcher, glisse à droite pour regarder. E : action · » : courir (ou double-tape la manette, ou pousse-la jusqu’au bord) · ⏸ : pause · 🚗 : véhicule · 📻 : radio · 📱 : téléphone · touche la mini-carte pour ouvrir la grande carte', 'Left stick to walk, drag on the right to look. E: action · »: run (or double-tap the stick, or push it to the edge) · ⏸: pause · 🚗: vehicle · 📻: radio · 📱: phone · tap the minimap to open the big map'],
  scrolls: ['Parchemins trouvés dans cette ville', 'Scrolls found in this city'], welcome: ['Bienvenue à', 'Welcome to'], confirmNew: ['Recommencer effacera ta progression. Continuer ?', 'Starting over will erase your progress. Continue?'], yes: ['Oui', 'Yes'], no: ['Non', 'No'],
  paused: ['Pause', 'Paused'], pauseHint: ['Le jeu est arrêté. Appuie sur P ou Échap pour reprendre.', 'The game is stopped. Press P or Esc to resume.'],
  osm: ['Plan des villes : © les contributeurs d’OpenStreetMap', 'City maps: © OpenStreetMap contributors'],
  free: ['offert par ton église pour ta mission', 'paid by your church for your mission'], ticket: ['Billet', 'Ticket'], short: ['Il te manque', 'You are short by'],
  stations: ['Stations de radio', 'Radio stations'], radioOff: ['Radio éteinte', 'Radio off'], musicMode: ['Écouter la musique', 'Listen to music'], mAlways: ['partout (écouteurs)', 'everywhere (earphones)'], mVeh: ['seulement en véhicule', 'in vehicles only'], mOff: ['jamais', 'never'],
  addSongs: ['➕ Ajouter mes propres chansons', '➕ Add my own songs'], addHint: ['Choisis des fichiers audio de ton appareil : ils restent sur ton appareil.', 'Pick audio files from your device: they stay on your device.'],
  start: ['Bienvenue à Lomé ! Les épingles ✝ et ☀ de la carte sont tes missions. 🏍 Une moto t’attend à côté de toi : monte, et suis la ligne violette.', 'Welcome to Lomé! The ✝ and ☀ pins on the map are your missions. 🏍 A motorbike is waiting next to you: get on and follow the purple line.'],
  price: ['prix', 'price'], tailor: ['Les tenues colorées s’achètent chez le tailleur.', 'Coloured outfits are bought from the tailor.'], motoGift: ['Frère Kodjo t’offre sa moto ! Elle t’attend près de toi.', 'Brother Kodjo gives you his motorbike! It is waiting near you.'],
};
const x = k => L(X[k]);

const G = {
  scene: new THREE.Scene(), time: 0, playT: 0, banner: showBanner, tod: 0.3, state: 'boot', vehicles: [], scrollItems: [], switching: false, quality: 'high',
  reward(r) { for (const k of ['faith', 'love', 'wisdom']) if (r[k]) S.stats[k] += k === 'wisdom' && S.up && S.up.bible ? Math.round(r[k] * 1.25) : r[k]; const m = (r.talents || 0) * 50 + (r.money || 0); if (m) S.money += m; if (this.light && this.light.list) this.light.deed(r); this.refreshHud(); },
  refreshHud() { const g = GRADES[S.grade]; ui.hud(L(g.name), g.icon); },
  sfx(name) { audio.sfx(name); },
  onGrade() { if (S.grade >= 1 && !this.garage.has('moto')) { this.garage.give('moto'); this.spawnOwn('moto'); ui.toast(x('motoGift'), true, 6000); save(); } },
  currentGoal() { const m = this.missions; if (!m) return null; if (m.active) { const pp = this.player.pos; let b = null, bd = 1e9; for (const q of m.targets) { const d = Math.hypot(q.x - pp.x, q.z - pp.z); if (d < bd) { bd = d; b = q; } } return b; } const g = m.idleGoal(); return g.x !== undefined ? g : null; },
};
window.G = G; window.S = S;

// ---------- Rendu ----------
const canvas = $('game');
load(); const qualite = () => params.get('q') || (S.settings.quality !== 'auto' ? S.settings.quality : qualiteAuto()); installShading(qualite()); // avant la première matière compilée
let Q = 'high';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.CustomToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
G.renderer = renderer; renderer.debug.checkShaderErrors = params.has('debug'); // relire le journal de chaque matière bloque le téléphone
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, 1200);
const light = G.sky = new Lighting(G, renderer, camera); light.onNight = setVehicleNight; fx.init(renderer, G.scene, camera, G); G.cam = camera; G.weather = weather; G.fx = fx;

// la définition s'adapte à la machine : on garde la fluidité avant tout
let dyn = 1; const cap = () => (Q === 'high' ? 2 : Q === 'medium' ? 1.5 : 1.25);
function setRatio() { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap()) * dyn); resize(); }
function applyQuality() {
  Q = qualite(); G.quality = Q; setPersosHD(Q === 'high'); setMatieresLegeres(Q === 'low'); dyn = 1; perf.n = 0; perf.step = 0;
  light.quality(Q); fx.setQuality(Q); setRatio();
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); fx.resize(); }
addEventListener('resize', resize);
const perf = { t: 0, n: 0, step: 0, on: !params.get('q') };
function watchPerf(raw) { // si l'image ralentit durablement, on allège par étapes : définition, occlusion, effets
  if (!perf.on || document.hidden || raw > 0.4) return; perf.t += raw; if (++perf.n < 90) return; const ms = perf.t / perf.n * 1000; perf.t = perf.n = 0;
  if (ms > 27 && perf.step < 5) { perf.step++; if (perf.step === 3) fx.setAO(false); else if (perf.step === 5) { fx.on = false; } else { dyn *= 0.82; setRatio(); } }
  else if (ms > 33 && perf.step === 5 && S.settings.quality === 'auto') plusLeger(Q);
}
const draw = () => fx.render(G.night || 0);
G.forceSky = () => light.update(0, true);
const updateSky = (dt, force) => { light.update(dt, force); };

// ---------- Ville ----------
const progress = (p, text) => { $('loadbar').style.width = Math.round(p * 100) + '%'; if (text) $('loadtext').textContent = text; const v = $('menu-ville'); if (v) { v.firstChild.style.setProperty('--p', p); v.lastChild.textContent = L(['La ville se prépare…', 'The city is getting ready…']); } };
async function enterCity(id, spawn, modeles, habitants) { // au démarrage : ce qui arrive encore du réseau pour la ville, puis pour ses habitants
  G.switching = true;
  clearBubbles(); for (const k of ['arbre', 'mer', 'fauna', 'mate', 'build']) if (G[k]) { G[k].dispose(); G[k] = null; } if (G.light) G.light.dispose();
  if (G.tour) G.tour.dispose(); if (G.route) G.route.dispose(); if (G.jobs) G.jobs.dispose(); if (G.act) G.act.dispose(); G.gps = null; G.gpsTarget = null;
  if (G.pret) { G.pret.dispose(); G.pret = null; } if (G.missions) G.missions.dispose(); if (G.eco) G.eco.dispose(); if (G.crowd) G.crowd.dispose(); if (G.traffic) G.traffic.dispose(); if (G.passants) G.passants.dispose();
  if (G.player && G.player.vehicle) G.player.exit();
  for (const v of G.vehicles) v.dispose(); G.vehicles = []; for (const s of G.scrollItems) G.scene.remove(s.mesh); G.scrollItems = [];
  if (G.world) G.world.dispose();
  chaud.format(fx.on ? fx.cible() : null);
  S.city = id; progress(0.35, L(CITIES[id].name) + '…'); setPlateStyle(id);
  const world = G.world = await World.create(G.scene, id, Q, modeles, (p, w) => chauffeVille(w, p)); progress(0.7); await habitants;
  const sp = spawn === 'saved' && S.pos && S.pos.c === id ? S.pos : world.poi(spawn === 'station' ? 'station' : S.started ? 'home' : 'landmark');
  const f = world.freeNear(sp.x + (sp.c ? 0 : 5), sp.z + (sp.c ? 0 : 5), 0.8);
  if (!G.player) { G.player = new Player(G.scene, camera, world); G.input = new Input(canvas); } else G.player.world = world;
  if (!G.player.ch) await setCharacter(S.char);
  G.player.teleport(f.x, f.z, openHeading(world, f));
  G.crowd = new Crowd(G.scene, world, Q); G.crowd.init(G.player.pos).catch(e => console.error(e)); progress(0.8); await pause(); // les habitants arrivent pendant que le joueur découvre la ville
  G.traffic = new Traffic(G.scene, world, Q, G.player.pos, camera); G.passants = new Passants(world, Q, camera); if (!weather.G) weather.init(G);
  await pause(); G.spawnOwn('moto'); G.spawnOwn('sedan');
  placeScrolls(); await pause();
  if (!G.daily) { G.daily = new Daily(G); G.social = new Social(G); G.light = new Light(G); G.cinema = new Cinema(G); G.map = new BigMap(G); ui.onTalk = (who, open, txt) => G.cinema.speak(who, open, txt); } G.daily.setup(); G.light.setup();
  G.build = new Build(G); G.mate = new Mate(G); G.eco = new Economy(G); await G.eco.setup(); G.build.setup(); progress(0.88); await pause();
  G.act = new Activities(G); G.act.setup(); await pause();
  G.jobs = new Jobs(G); await G.jobs.setup(); G.route = new Route(G); G.tour = new Tournees(G);
  G.missions = new Missions(G); G.social.setup(); G.missions.refresh().catch(e => console.error(e)); G.pret = new Pret(G); G.mate.setup().catch(e => console.error(e)); progress(0.94); await pause();
  G.fauna = new Fauna(G); G.fauna.setup().catch(e => console.error(e)); G.mer = new Mer(G); G.mer.setup().catch(e => console.error(e)); G.arbre = new Arbre(G); G.arbre.setup().catch(e => console.error(e));
  audio.ctxState.africa = !world.cfg.style;
  $('cityname').textContent = `${world.cityName()} · ${L(world.cfg.country)}`; updateSky(0, true); G.refreshHud();
  await prepare(); G.switching = false; progress(1);
}
// la carte graphique travaille pendant que la ville se construit ; ce qui n'est pas encore visible attend le début de la partie
const chaud = new Chauffe(renderer, G.scene);
let dit = 0; // l'avancement s'affiche quelques fois par seconde, pas à chaque morceau
function chauffeVille(w, p) { const t = performance.now(); if (t - dit > 200) { dit = t; progress(0.35 + p * 0.35); } if (!G.scene.environment) { if (p < 0.12) return; updateSky(0, true); } for (const k in w.mats) chaud.matiere(w.mats[k]); const C = w.group.children; for (let i = w.chaud || 0; i < C.length; i++) C[i].traverseVisible(o => chaud.objet(o)); w.chaud = C.length; chaud.reprend(); chaud.pas(); }
async function pause() { chaud.pas(12); await souffle(); }
async function prepare() {
  G.scene.traverseVisible(o => chaud.objet(o)); chaud.reprend(); const fin = performance.now() + 6000; let t = performance.now();
  while (performance.now() < fin && (chaud.pas() || chaud.cours)) if (chaud.cours && !chaud.file.length) { await new Promise(ok => setTimeout(ok, 5)); t = performance.now(); } else if (performance.now() - t > rythme.ms) { await souffle(); t = performance.now(); }
  setTimeout(() => { const w = G.world; G.scene.traverse(o => chaud.objet(o)); chaud.reprend(); (function suite() { if (G.world !== w || G.switching || !(chaud.image() || chaud.compile())) return; setTimeout(suite, 120); })(); }, 4000);
}
// regarde du côté le plus dégagé, avec de la place derrière pour la caméra
function openHeading(w, p) { let best = 0, bs = -1; const run = (a, m) => { let d = 0.8; while (d < m && w.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.3)) d += 0.8; return Math.min(d, m); }; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, s = run(a, 60) + run(a + Math.PI, 5) * 6; if (s > bs) { bs = s; best = a; } } return best; }
// modèles très détaillés des véhicules : chargés en arrière-plan, sans retarder le jeu
async function richVehicles() { const L = Q === 'high' ? ['moto', 'sedan', 'hatch', 'minibus', 'suv', 'pickup', 'scooter', 'trike', 'ambulance', 'bus', 'truck'] : Q === 'medium' ? ['moto', 'sedan'] : []; await new Promise(r => setTimeout(r, 2500)); for (const t of L) await loadVehicleHD(t).catch(e => console.warn(e)); }
G.garage = new Garage(G); G.spawnOwn = type => G.garage.spawn(type); G.setRatio = setRatio;
async function setCharacter(id) { const ch = await createCharacter(id, true); await applyOutfit(ch, S.top, S.bottom); G.player.setCharacter(ch); S.char = id; }
function placeScrolls() {
  const w = G.world, rng = rng32(w.id.charCodeAt(0) * 131 + w.id.length), ch = w.poi('church'), ci = Object.keys(CITIES).indexOf(w.id);
  for (let i = 0; i < 10; i++) { const a = rng() * 6.283, d = 80 + rng() * 620, p = w.roadPoint(ch.x + Math.cos(a) * d, ch.z + Math.sin(a) * d, 60, rng); const id = w.id + i; if (S.scrolls[id]) continue;
    const m = makeItem(0xfff0a8); m.position.set(p.x, w.groundY(p.x, p.z), p.z); G.scene.add(m); G.scrollItems.push({ mesh: m, x: p.x, z: p.z, id, verse: SCROLLS[(i + ci * 3) % SCROLLS.length] }); }
}
// derrière l'écran de chargement, jamais derrière un écran noir
async function charge(f) { await ui.fade(true); progress(0.3, '…'); ui.show('loading'); await ui.fade(false); try { await f(); } catch (e) { window.panne(); throw e; } await ui.fade(true); ui.show('loading', false); ui.fade(false); }
// reprendre sa partie ; après un défi joué ailleurs, on retrouve sa ville et sa place
async function reprendre() {
  if (S.started ? S.retour : S.city !== 'lome') await charge(() => { if (S.started) defi.rentre(); return enterCity(S.started ? S.city : 'lome', S.started ? 'saved' : 'new'); });
  if (S.started) { save(); startPlay(); } else openCharsel(true);
}
const suite = { jeu: () => startPlay(), fin: async () => { await pulse.consent(); await reprendre(); } };
async function travel(id) { if (G.voyage) return; G.voyage = true; try { await voyage(id); } finally { G.voyage = false; } }
async function voyage(id) { if (G.act) G.act.stop(true); await charge(() => enterCity(id, 'station')); save(); ui.toast(`${x('welcome')} ${L(CITIES[id].name)} !`, true); }

// ---------- Menus ----------
function chooseMode() {
  const box = ui.openModal(`<h2>${x('mode')}</h2><div class="opts"><button data-m="walk"><b style="color:#f5c542;font-size:18px">✝ ${x('walk')}</b><br><small>${x('walkD')}</small></button><button data-m="city"><b style="color:#5fb7f0;font-size:18px">☀ ${x('city')}</b><br><small>${x('cityD')}</small></button></div><p style="opacity:.7;font-size:13px">${x('both')}</p><p style="opacity:.6;font-size:12px">${ui.touch ? x('helpT') : x('help')}</p>`);
  return new Promise(res => box.querySelectorAll('button').forEach(b => b.onclick = () => { S.mode = b.dataset.m; ui.closeModal(); save(); res(); }));
}
const playable = Object.keys(CHARACTERS).filter(k => CHARACTERS[k].playable);
let modeVu = false; // déjà choisi pendant que la ville se préparait
function openCharsel(first) {
  G.state = 'charsel'; ui.show('hud', false); ui.show('charsel'); let busy = false; if (G.player.vehicle) G.player.exit();
  const name = () => { $('cs-name').innerHTML = `${NAMES[S.char]}<small>${playable.indexOf(S.char) + 1} / ${playable.length} · 🪙 ${fmt(S.money)}</small>`; };
  const sw = (el, list, key, cur, set) => { el.innerHTML = ''; list.forEach((o, i) => { const b = document.createElement('button'); b.className = 'sw' + (i === cur() ? ' on' : ''); const own = !o || S.wardrobe[key].includes(i) || (first && o.c), price = o && o.wax !== undefined ? PRICE.wax : PRICE.top;
    if (!o) { b.textContent = '∅'; b.style.background = '#444'; } else if (o.c) b.style.background = o.c; else b.style.backgroundImage = `url(${waxCanvas(o.wax).toDataURL()})`;
    if (!own) b.innerHTML += `<span class="pr">${fmt(price)}</span>`;
    b.onclick = async () => { if (busy) return; if (!own) { if (S.money < price) { audio.sfx('deny'); ui.toast(`${x('short')} ${fmt(price - S.money)}`); return; } S.money -= price; audio.sfx('pay'); }
      if (!S.wardrobe[key].includes(i)) S.wardrobe[key].push(i); busy = true; set(i); await applyOutfit(G.player.ch, S.top, S.bottom); busy = false; draw(); save(); }; el.appendChild(b); }); };
  const draw = () => { name(); sw($('cs-tops'), TOPS, 't', () => S.top, i => S.top = i); sw($('cs-bottoms'), BOTTOMS, 'b', () => S.bottom, i => S.bottom = i); };
  const step = async d => { if (busy) return; busy = true; const i = (playable.indexOf(S.char) + d + playable.length) % playable.length; const pos = G.player.pos.clone(), h = G.player.heading; await setCharacter(playable[i]); G.player.pos.copy(pos); G.player.heading = h; busy = false; draw(); };
  $('cs-prev').onclick = () => step(-1); $('cs-next').onclick = () => step(1); $('cs-input').value = S.name; draw();
  G.player.yaw = G.player.heading; G.player.pitch = 0.08; G.player.dist = 3.4; G.player.first = true;
  $('cs-ok').onclick = async () => { if (busy) return; S.name = $('cs-input').value.trim().slice(0, 16) || NAMES[S.char]; ui.show('charsel', false); G.player.yaw = G.player.heading + Math.PI; G.player.pitch = 0.22; G.player.dist = 4.6;
    if (first) { S.started = true; save(); if (!modeVu) await chooseMode(); modeVu = false; G.faceGoal = true; } save(); startPlay(); if (first) { await G.cinema.intro(); ui.toast(x('start'), true, 9000); } };
}
function pauseGame() {
  if (G.paused || G.state !== 'play' || ui.busy) return; G.paused = true; audio.pause(); ui.setPrompt(null);
  const b = (id, t, gold) => `<button class="big${gold ? ' gold' : ''}" data-p="${id}" style="min-width:240px;text-align:center">${t}</button>`;
  const box = ui.openModal(`<h2>⏸ ${x('paused')}</h2><p style="opacity:.75">${x('pauseHint')}</p><div class="opts" style="align-items:center">${b('go', '▶ ' + x('resume'), true)}${b('phone', '📱 ' + L(['Téléphone', 'Phone']))}${b('map', '🗺 ' + L(['Carte', 'Map']))}${pulse.on ? b('avis', L(['⭐ Donner mon avis', '⭐ Rate the game'])) : ''}${b('menu', '⌂ ' + x('menu'))}</div><p style="opacity:.6;font-size:12px">${ui.touch ? x('helpT') : x('help')}</p>`);
  box.querySelectorAll('[data-p]').forEach(btn => btn.onclick = () => { const a = btn.dataset.p; resumeGame(); if (a === 'phone') phone(); else if (a === 'map') G.map.open(); else if (a === 'avis') pulse.review(); else if (a === 'menu') { save(); showMenu(); } });
}
function resumeGame() { if (!G.paused) return; G.paused = false; ui.closeModal(); audio.resume(); G.input.clear(); clock.getDelta(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
function startPlay() { G.state = 'play'; ui.show('menu', false); ui.show('hud'); ui.show('touch', ui.touch); G.refreshHud(); G.input.clear(); audio.ctxState.menu = false; audio.stopOnce(); }
function showMenu() { G.state = 'menu'; clearBubbles(); ui.refreshTexts(); ui.show('hud', false); ui.show('menu'); $('menu-foot').textContent = T('foot') + ' — ' + x('osm'); defi.menu(suite); audio.ctxState.menu = true; pulse.texts(); installe.texts(); if (pulse.on && pulse.started && pulse.due()) setTimeout(() => { if (G.state === 'menu' && !ui.busy) pulse.review(true); }, 900); }

const clockText = () => { const h = G.tod * 24, H = h | 0, M = (h - H) * 60 | 0; return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; };
function phoneHome() {
  const left = S.daily.list.filter(q => !q.ok).length, un = S.unread || 0, app = (id, ic, name, col, badge) => `<button class="app" data-app="${id}"><i style="background:${col}">${ic}${badge ? `<u>${badge}</u>` : ''}</i><span>${esc(name)}</span></button>`, v = VERSES[G.daily.verse()], t = X.tabs;
  return `<div class="phclock"><b>${clockText()}</b><span>${L(['Jour', 'Day'])} ${S.work ? S.work.day : 1} · ${weather.label()}</span></div>
    <button class="phwid" data-app="verse"><small>${L(['Parole du jour', 'Word of the day'])}</small><p>${esc(L(v.text))}</p><b>${esc(L(v.ref))}</b></button>
    <div class="apps">${app(0, '✝', L(t[0]), 'linear-gradient(#f9d766,#c98f17)')}${app('map', '🗺', L(['Carte', 'Map']), 'linear-gradient(#58c08a,#1e7d58)')}${app(8, '🔥', L(t[8]), 'linear-gradient(#ff9a4c,#d5431f)', left || '')}${app(7, '💬', L(t[7]), 'linear-gradient(#5fc8f5,#1c6fc0)', un ? Math.min(9, un) : '')}
    ${app('photo', '📷', 'Photo', 'linear-gradient(#e6e9ee,#9aa3ad)')}${app(1, '📖', L(t[1]), 'linear-gradient(#8a5a35,#4b2c15)')}${app(5, '🎯', L(t[5]), 'linear-gradient(#f0687e,#b52145)')}${app(9, '🧱', L(t[9]), 'linear-gradient(#d2965c,#8c5426)')}
    ${app(6, '🌅', L(t[6]), 'linear-gradient(#ffd27a,#e0703a)')}${app(3, '🎵', L(t[3]), 'linear-gradient(#c78bff,#6a34c9)')}${app(2, '🏅', L(t[2]), 'linear-gradient(#ffe08a,#b8860b)')}${app('mate', '🤝', S.mate && S.mate.met ? G.mate.name : L(['Compagnon', 'Companion']), 'linear-gradient(#7ddc9a,#2b8a57)')}
    ${app(10, '🌳', L(t[10]), 'linear-gradient(#a5dc5f,#2f8a3c)', G.arbre && G.arbre.reste ? G.arbre.reste : '')}${app('garage', '🚘', 'Garage', 'linear-gradient(#ffcf5c,#c2410c)')}${app('zem', '🏍', L(['Zémidjan', 'Moto-taxi']), 'linear-gradient(#ffe45c,#d9a400)')}${app('outfit', '👕', L(['Tailleur', 'Tailor']), 'linear-gradient(#ff9ed0,#c2367f)')}${pulse.on ? app('avis', '⭐', L(['Ton avis', 'Rate us']), 'linear-gradient(#ffd766,#e8871e)') : ''}${app(4, '⚙', L(t[4]), 'linear-gradient(#9aa4b1,#4d5763)')}${app('menu', '⌂', L(['Accueil', 'Title']), 'linear-gradient(#54607a,#232c3f)')}</div>`;
}
function phone(tab = -1) {
  let body = ''; if (G.banner.cache) G.banner.cache();
  const va = m => { const i = G.missions.active ? -1 : G.missions.offers.findIndex(o => o.def.id === m.id); if (i < 0) return ''; const o = G.missions.offers[i]; return `<button class="big" data-va="${i}" style="display:block;margin-top:6px;padding:8px 14px">📍 ${L(['Y aller', 'Go there'])} · ${Math.round(Math.hypot(o.x - G.player.pos.x, o.z - G.player.pos.z))} m</button>`; };
  if (tab < 0) body = phoneHome();
  else if (tab === 7) body = G.social.html();
  else if (tab === 8) { const al = Object.keys(S.album || {}), sp = spots(G.world); body = G.daily.html() + `<h3>📸 ${L(['Album de la ville', 'City album'])}</h3><div class="list"><div class="item"><b>${sp.map(s => (al.includes(`${G.world.id}:${s.id}`) ? '✅ ' : '⬜ ') + esc(L(s.name))).join('<br>')}</b><small>🐐 ${al.filter(k => k.startsWith('a:')).length} / 6 ${L(['animaux photographiés', 'animals photographed'])} · ${L(['appli Photo ou touche C', 'Photo app or C key'])}</small></div></div>`; }
  else if (tab === 9) body = `<p style="opacity:.8">${L(['Donne, ou prête tes bras : chaque chantier change vraiment le quartier.', 'Give, or lend your hands: every project really changes the neighbourhood.'])}</p>` + G.build.html();
  else if (tab === 10) body = G.arbre.html();
  else if (tab === 0) {
    body += `<div class="tabs"><button class="${S.mode === 'walk' ? 'on' : ''}" data-mode="walk">✝ ${x('walk')}</button><button class="${S.mode === 'city' ? 'on' : ''}" data-mode="city">☀ ${x('city')}</button></div><div class="list">`;
    if (S.mode === 'walk') { for (let g = 1; g <= 7; g++) { body += `<h3>${GRADES[g].icon} ${esc(L(GRADES[g].name))}</h3>`; for (const m of WALK_MISSIONS.filter(q => q.grade === g)) { const next = G.missions.nextWalk() === m; body += `<div class="item ${S.done[m.id] ? 'done' : next ? '' : 'lock'}"><b>${S.done[m.id] ? '✔' : next ? '➤' : '🔒'} ${esc(L(m.title))}</b><small>${esc(L(CITIES[m.city].name))}${S.done[m.id] ? ' · ' + x('done') : ''}</small>${va(m)}</div>`; } } }
    else for (const c in CITIES) { const list = CITY_MISSIONS.filter(q => q.city === c); body += `<h3>${esc(L(CITIES[c].name))} ${S.grade < CITIES[c].grade ? '🔒' : ''}</h3>`; for (const m of list) body += `<div class="item ${S.done[m.id] ? 'done' : ''}"><b>${S.done[m.id] ? '✔' : '•'} ${esc(L(m.title))}</b>${va(m)}</div>`; }
    body += '</div>';
  } else if (tab === 1) {
    const n = G.scrollItems.length; body += `<p style="opacity:.75;font-size:13px">${x('scrolls')} : ${10 - n} / 10</p>`;
    body += S.verses.length ? S.verses.map(id => ui.scriptureHTML(VERSES[id])).join('<div style="height:8px"></div>') : `<p>${x('noVerse')}</p>`;
  } else if (tab === 2) {
    body += '<div class="list">' + GRADES.slice(1).map((g, i) => `<div class="item ${S.grade > i ? '' : 'lock'}"><div class="gradeline"><div class="ic">${g.icon}</div><div><b>${i + 1}. ${esc(L(g.name))}</b><small>${esc(L(g.desc))}</small><small style="color:#f5c542">${S.grade > i ? '🏅 ' + esc(L(g.badge)) : ''}</small></div></div></div>`).join('') + '</div>';
  } else if (tab === 6) {
    body += G.jobs ? G.jobs.phoneHTML() : '';
  } else if (tab === 5) {
    body += `<p style="opacity:.8">${L(['Rends-toi aux grandes icônes dans la ville, ou appuie sur 📍 pour afficher l’itinéraire sur la mini-carte. Des imprévus ❗ arrivent aussi dans la rue : voleur, enfant perdu, panne…', 'Head to the big icons in the city, or press 📍 to show the route on the minimap. Surprises ❗ also happen in the street: a thief, a lost child, a breakdown…'])}</p>${defi.bilanHTML()}<div class="list">` + G.act.list().map((r, i) => `<div class="item"><div class="gradeline"><div class="ic">${r.a.icon}</div><div style="flex:1"><b>${esc(L(r.a.name))}</b><small>${esc(L(r.a.desc))}</small><small>🏆 ${r.rec} · 🪙 ${esc(L(r.a.reward))} · ${r.d} m</small></div>${defi.meilleur(r.a.id) ? `<button class="big" data-defi="${r.a.id}" style="padding:8px 12px" aria-label="${L(['Défier un ami', 'Challenge a friend'])}">📲</button>` : ''}<button class="big" data-gps="${i}" style="padding:8px 12px">📍</button></div></div>`).join('') + `</div><p style="opacity:.7;font-size:13px">${L(['Bonnes actions accomplies', 'Good deeds done'])} : ${S.deeds || 0}</p>`;
  } else if (tab === 3) {
    const mm2 = audio.musicMode();
    body += `<h3>${x('stations')}</h3><div class="opts">` + STATIONS.map((s, i) => `<button data-st="${i}" class="${audio.station === i ? 'sel' : ''}"><div class="station"><div class="ic">${s.icon}</div><div><b>${esc(L(s.name))}</b><br><small>${esc(L(s.desc))}${i === 4 && s.tracks.length ? ' · ' + s.tracks.length : ''}</small></div></div></button>`).join('') + `<button data-st="-1" class="${audio.station < 0 ? 'sel' : ''}"><div class="station"><div class="ic">🔇</div><div><b>${x('radioOff')}</b></div></div></button></div>`;
    body += `<h3>${x('musicMode')}</h3><div class="tabs">${[['always', 'mAlways'], ['vehicle', 'mVeh'], ['off', 'mOff']].map(([k, l]) => `<button data-mm="${k}" class="${mm2 === k ? 'on' : ''}">${x(l)}</button>`).join('')}</div>`;
    body += `<div class="opts"><button id="add-songs" class="big" style="text-align:center">${x('addSongs')}</button></div><input id="song-files" type="file" accept="audio/*" multiple style="display:none"><p style="opacity:.6;font-size:12px">${x('addHint')}</p><p style="opacity:.55;font-size:11px">${esc(CREDITS)}</p>`;
  } else {
    const b = (id, t) => `<button class="big" data-a="${id}" style="text-align:center">${t}</button>`, job = G.eco.job && G.eco.job.kind === 'zem';
    body += `<div class="opts">${b('zem', '📞 ' + x('callZem') + ' — ' + fmt(PRICE.call))}${b('garage', '🚘 ' + L(['Ouvrir mon garage', 'Open my garage']))}${S.owned.moto ? b('moto', '🏍 ' + x('callMoto')) : ''}${S.owned.car ? b('car', '🚗 ' + x('callCar')) : ''}${S.owned.moto || S.owned.car ? b('job', '💼 ' + (job ? x('stopJob') : x('zemJob'))) : ''}${G.missions.active ? b('abandon', '✖ ' + x('abandon')) : ''}${b('lang', '🌍 ' + T('lang'))}${pulse.on ? b('share', pulse.label()) : ''}${b('quality', `⚙ ${x('quality')} : ${S.settings.quality}`)}${b('sound', `🔊 ${x('sound')} : ${S.settings.sound ? x('on') : x('off')}`)}${b('menu', '⌂ ' + x('menu'))}</div><p style="opacity:.6;font-size:12px">${ui.touch ? x('helpT') : x('help')}<br>${x('osm')}</p>`;
  }
  const box = ui.openModal(`<div class="phst"><b>${clockText()}</b><i></i><span>${'●'.repeat(Math.max(1, Math.min(5, Math.round(S.stars || 0))))} 5G 🔋</span></div>${tab < 0 ? '' : `<div class="phhead"><button data-t="-1">‹</button><h2>${esc(L(X.tabs[tab]))}</h2></div>`}<div class="phbody">${body}</div><button id="ph-close" aria-label="${x('resume')}"></button>`, 'phone' + (tab < 0 ? ' home' : ''));
  audio.sfx('tap'); const done = () => ui.closeModal();
  if (tab === 7) G.social.bind(box); if (tab === 8) G.daily.bind(box, done); if (tab === 9) G.build.bind(box, done); if (tab === 10) G.arbre.bind(box, done);
  box.querySelectorAll('[data-app]').forEach(b => b.onclick = async () => { const a = b.dataset.app; done(); if (/^\d+$/.test(a)) phone(+a); else if (a === 'map') G.map.open(); else if (a === 'photo') G.cinema.openPhoto(); else if (a === 'avis') pulse.review(); else if (a === 'verse') G.daily.readVerse(); else if (a === 'zem') G.eco.callZem(); else if (a === 'garage') G.garage.open(); else if (a === 'outfit') openCharsel(false); else if (a === 'menu') { save(); showMenu(); } else if (a === 'mate') { if (!S.mate.met) ui.toast(L(['Tu n’as pas encore rencontré ton compagnon de route. Ça ne va pas tarder…', 'You have not met your companion yet. It won’t be long…'])); else { G.mate.toggle(); ui.toast(S.mate.on ? L([`🤝 ${G.mate.name} te rejoint.`, `🤝 ${G.mate.name} is joining you.`]) : L([`${G.mate.name} rentre se reposer. Rappelle quand tu veux !`, `${G.mate.name} goes home to rest. Call back any time!`]), true); } } });
  const re = t => { ui.closeModal(); phone(t); };
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => re(+b.dataset.t));
  box.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; save(); re(0); });
  box.querySelectorAll('[data-defi]').forEach(b => b.onclick = () => { ui.closeModal(); defi.envoie(defi.meilleur(b.dataset.defi)); });
  box.querySelectorAll('[data-va]').forEach(b => b.onclick = () => { const o = G.missions.offers[+b.dataset.va]; if (o) G.gpsTarget = { x: o.x, z: o.z, label: `${o.def.mode === 'walk' ? '✝' : '☀'} ${L(o.def.title)}` }; ui.closeModal(); });
  box.querySelectorAll('[data-gps]').forEach(b => b.onclick = () => { const r = G.act.list()[+b.dataset.gps]; G.gpsTarget = { x: r.s.x, z: r.s.z, label: `${r.a.icon} ${L(r.a.name)}` }; ui.closeModal(); });
  box.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { audio.setStation(+b.dataset.st); re(3); });
  box.querySelectorAll('[data-mm]').forEach(b => b.onclick = () => { S.settings.music = b.dataset.mm; save(); re(3); });
  const add = box.querySelector('#add-songs'); if (add) { const inp = box.querySelector('#song-files'); add.onclick = () => inp.click(); inp.onchange = () => { if (inp.files.length) { audio.addUserFiles(inp.files); re(3); } }; }
  box.querySelector('#ph-close').onclick = () => ui.closeModal();
  if (tab === 6 && G.jobs) G.jobs.phoneBind(box, () => ui.closeModal());
  box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (['garage', 'moto', 'car', 'zem', 'job'].includes(a) && G.player.vehicle && G.player.vehicle.mer) { ui.closeModal(); ui.toast(L(['Reviens d’abord à terre.', 'Come back to land first.'])); return; }
    if (a === 'garage') { ui.closeModal(); G.garage.open(); } else if (a === 'moto' || a === 'car') { if (G.player.vehicle) { if (G.eco.ride) return; G.player.exit(); } G.spawnOwn(a === 'moto' ? 'moto' : 'sedan'); ui.closeModal(); }
    else if (a === 'zem') { ui.closeModal(); G.eco.callZem(); }
    else if (a === 'job') { ui.closeModal(); G.eco.toggleZemJob(); }
    else if (a === 'abandon') { G.missions.cancel(); ui.closeModal(); }
    else if (a === 'lang') { S.lang = S.lang === 'fr' ? 'en' : 'fr'; save(); ui.refreshTexts(); $('cityname').textContent = `${G.world.cityName()} · ${L(G.world.cfg.country)}`; G.refreshHud(); re(4); }
    else if (a === 'quality') { const o = ['auto', 'low', 'medium', 'high']; S.settings.quality = o[(o.indexOf(S.settings.quality) + 1) % 4]; save(); applyQuality(); re(4); }
    else if (a === 'share') { ui.closeModal(); pulse.toggle(); }
    else if (a === 'sound') { S.settings.sound = !S.settings.sound; save(); re(4); }
    else if (a === 'menu') { ui.closeModal(); save(); showMenu(); } });
}
function travelMenu() {
  if (G.voyage) return;
  const nw = G.missions.nextWalk();
  const rows = Object.keys(CITIES).map(c => { const cf = CITIES[c], here = c === S.city, lock = S.grade < cf.grade, free = nw && nw.city === c, price = free ? 0 : PRICE.ticket[c];
    return `<button data-c="${c}" data-p="${price}" ${here || lock ? 'disabled' : ''} style="${here || lock ? 'opacity:.45' : ''}"><b>${esc(L(cf.name))}</b> — ${esc(L(cf.country))}<br><small>${here ? x('here') : lock ? `🔒 ${x('locked')} : ${esc(L(GRADES[cf.grade].name))}` : free ? `✈ ${x('ticket')} ${x('free')}` : `✈ ${x('ticket')} : ${fmt(price)}`}</small></button>`; }).join('');
  const box = ui.openModal(`<h2>${x('where')}</h2><p style="opacity:.8">🪙 ${fmt(S.money)}</p><div class="opts">${rows}</div><div class="opts" style="align-items:center"><button class="big" id="tr-x" style="min-width:200px;text-align:center">${T('close')}</button></div>`);
  box.querySelector('#tr-x').onclick = () => ui.closeModal();
  box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { const p = +b.dataset.p; if (p && !G.eco.pay(p)) return; ui.closeModal(); if (G.missions.active) G.missions.cancel(); G.eco.endJob(true); setTimeout(() => travel(b.dataset.c), 50); });
}

// ---------- GPS : itinéraire sur les vraies rues ----------
let gpsT = 0, gpsKey = '';
function updateGps(tg) {
  const w = G.world, pp = G.player.pos; gpsT -= 0.3;
  if (!tg || tg.x === undefined || Math.hypot(tg.x - pp.x, tg.z - pp.z) < 35 || (w.shore && Math.max(pp.z - w.shoreZ(pp.x), tg.z - w.shoreZ(tg.x)) > 2)) { G.gps = null; gpsKey = ''; return; }
  const a = w.nearestMain(pp.x, pp.z), b = w.nearestMain(tg.x, tg.z), key = a + ',' + b; if (key === gpsKey && gpsT > 0) return; gpsKey = key; gpsT = 3;
  const path = a === b ? null : w.findPath(a, b); G.gps = path ? [{ x: pp.x, z: pp.z }, ...path.map(i => w.nodes[i]), { x: tg.x, z: tg.z }] : null;
}

// ---------- Mini-carte ----------
const mm = $('minimap'), mg = mm.getContext('2d'); let mmT = 0, hudT = 0;
function drawMinimap() {
  const w = G.world, pp = G.player.pos, R = 170, sc = w.mapScale, N = mm.width, k = N / (2 * R);
  mg.fillStyle = '#31475c'; mg.fillRect(0, 0, N, N);
  mg.drawImage(w.mapCanvas, (pp.x - R - w.ext.x0) / sc, (pp.z - R - w.ext.z0) / sc, 2 * R / sc, 2 * R / sc, 0, 0, N, N);
  const place = (x0, z0, clamp, bord = 8) => { let dx = (x0 - pp.x) * k, dz = (z0 - pp.z) * k; const d = Math.hypot(dx, dz), lim = N / 2 - Math.max(8, bord + 2); if (d > lim) { if (!clamp) return null; dx *= lim / d; dz *= lim / d; } return [N / 2 + dx, N / 2 + dz]; };
  const dot = (x0, z0, col, r = 5, clamp = true, ring) => { const p = place(x0, z0, clamp); if (!p) return; mg.fillStyle = col; mg.beginPath(); mg.arc(p[0], p[1], r, 0, 7); mg.fill(); mg.lineWidth = 2; mg.strokeStyle = ring || '#00000088'; mg.stroke(); };
  const st = w.poi('station'), hm = w.poi('home'), ch = w.poi('church'); dot(st.x, st.z, '#ffffff', 4, false); dot(hm.x, hm.z, '#2f6f9f', 4, false); dot(ch.x, ch.z, '#b3261e', 4, false);
  for (const s of G.scrollItems) dot(s.x, s.z, '#fff0a8', 2.5, false);
  for (const b of G.eco.bottles) dot(b.x, b.z, '#3fae6a', 2, false);
  mg.font = '13px sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
  if (G.gps && G.gps.length > 1) { mg.save(); mg.beginPath(); mg.rect(0, 0, N, N); mg.clip(); mg.strokeStyle = 'rgba(0,0,0,0.45)'; mg.lineWidth = 7; mg.lineJoin = mg.lineCap = 'round'; const pathDraw = () => { mg.beginPath(); G.gps.forEach((q, i) => { const px = N / 2 + (q.x - pp.x) * k, pz = N / 2 + (q.z - pp.z) * k; i ? mg.lineTo(px, pz) : mg.moveTo(px, pz); }); mg.stroke(); }; pathDraw(); mg.strokeStyle = '#c85cff'; mg.lineWidth = 4; pathDraw(); mg.restore(); }
  mg.font = '15px sans-serif'; for (const ic of G.act.mapIcons()) { const p = place(ic.x, ic.z, ic.ch === '❗'); if (p) mg.fillText(ic.ch, p[0], p[1]); } mg.font = '13px sans-serif';
  if (G.jobs) for (const ic of G.jobs.mapIcons()) { const p = place(ic.x, ic.z, false); if (p) mg.fillText(ic.ch, p[0], p[1]); }
  for (const ic of [...G.build.mapIcons(), ...(G.fauna ? G.fauna.mapIcons() : []), ...(G.mer ? G.mer.mapIcons() : []), ...(G.arbre ? G.arbre.mapIcons() : [])]) { const p = place(ic.x, ic.z, !!ic.bord); if (p) mg.fillText(ic.ch, p[0], p[1]); }
  for (const ic of G.eco.mapIcons()) { const p = place(ic.x, ic.z, false); if (p) mg.fillText(ic.ch, p[0], p[1]); }
  for (const v of G.vehicles) if (!v.rider) dot(v.pos.x, v.pos.z, '#7dd87d', 4, true);
  // les missions : de vraies épingles, toujours visibles, au bord de la carte quand elles sont loin ; la prochaine bat
  const m = G.missions, but = m.active ? null : G.gpsTarget || G.currentGoal(), pts = m.points().map(o => ({ ...o, d: Math.hypot(o.x - pp.x, o.z - pp.z), but: !!but && Math.hypot(o.x - but.x, o.z - but.z) < 4 })).sort((a, b) => (a.but - b.but) || b.d - a.d);
  if (but && but.x !== undefined && !pts.some(o => o.but)) dot(but.x, but.z, '#ffffff', 6 + Math.sin(G.time * 5) * 1.5, true, '#c85cff');
  for (const o of pts) { const r = o.but ? 14 + Math.sin(G.time * 5) * 1.6 : 9.5, p = place(o.x, o.z, true, r); mg.beginPath(); mg.arc(p[0], p[1], r, 0, 7); mg.fillStyle = o.col; mg.fill(); mg.lineWidth = o.but ? 3 : 2; mg.strokeStyle = o.but ? '#fff' : '#0b1420'; mg.stroke(); mg.fillStyle = '#0b1420'; mg.font = `700 ${o.but ? 19 : 13}px sans-serif`; mg.fillText(o.ch, p[0], p[1] + 1); }
  const pulse = 5 + Math.sin(G.time * 5) * 1.5; for (const tg of G.act.targets) if (tg && tg.x !== undefined) dot(tg.x, tg.z, '#ffffff', pulse, true, '#c85cff');
  for (const tg of m.targets) dot(tg.x, tg.z, '#ffffff', pulse, true, '#f5c542');
  for (const tg of G.eco.targets) dot(tg.x, tg.z, '#7dd87d', pulse, true, '#ffffff');
  if (G.eco.ride) dot(G.eco.ride.dest.x, G.eco.ride.dest.z, '#ffffff', pulse, true, '#7dd87d');
  mg.save(); mg.translate(N / 2, N / 2); mg.rotate(-G.player.heading + Math.PI); mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(6, 7); mg.lineTo(0, 3); mg.lineTo(-6, 7); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

// ---------- Boucle ----------
const clock = new THREE.Clock(); const goal = makeMarker(0xffffff); G.scene.add(goal); goal.visible = false; const phare = makePhare(0xffffff); goal.add(phare); let pedToast = 0, saveT = 0, busyScroll = false;
const TALK = ['Parler', 'Talk'], START = ['Commencer', 'Start'];
function interact() {
  const pl = G.player, pp = pl.pos, inp = G.input, m = G.missions, w = G.world, eco = G.eco; let prompt = null, key = 'E';
  if (inp.take('KeyR')) audio.cycle(1);
  const mer = pl.vehicle && pl.vehicle.mer; if (inp.take('KeyH')) { if (mer) audio.conque(); else G.garage.horn(); }
  if (inp.take('KeyJ') && !G.act.active && !mer) G.tour.toggle();
  if (mer || pl.fige) { if (mer) G.mer.interact(inp); else ui.setPrompt(null); return; }
  // véhicules
  if (eco.ride) { const n = eco.nearby(); prompt = n.prompt; if (inp.take('KeyE')) n.act(); inp.take('KeyF'); ui.setPrompt(prompt, 'E'); return; }
  if (pl.vehicle) { if (Math.abs(pl.vehicle.speed) < 3 && inp.take('KeyF')) { pl.exit(); return; } }
  else { let near = null; for (const v of G.vehicles) if (Math.hypot(v.pos.x - pp.x, v.pos.z - pp.z) < v.radius + 2.2) near = v; if (near) { prompt = near.pret ? L(['Monter sur la moto', 'Get on the motorbike']) : near.isMoto ? x('enter') : x('drive'); key = 'F'; if (inp.take('KeyF')) { pl.enter(near); return; } } else if (G.mer) { const b = G.mer.nearby(); if (b) { ui.setPrompt(b.prompt, 'F'); if (inp.take('KeyF') || inp.take('KeyE')) b.act(); return; } } }
  const near = eco.nearby(), of = m.nearOffer(); let an = G.act.nearby(), jn = G.jobs ? G.jobs.nearby() : null;
  if (of && !G.act.busyEvent()) an = jn = null; // une mission toute proche passe avant le reste
  const st = w.poi('station'), ds = !m.active && !pl.vehicle && st ? Math.hypot(st.x - pp.x, st.z - pp.z) : 99;
  if (G.act.active) { ui.setPrompt(prompt, key); inp.take('KeyE'); return; }
  if (m.prompt) { prompt = m.prompt; key = 'E'; }
  else if (jn && !G.act.busyEvent()) { prompt = jn.prompt; key = 'E'; if (inp.take('KeyE')) { jn.act(); return; } }
  else if (an) { prompt = an.prompt; key = 'E'; if (inp.take('KeyE')) { an.act(); return; } }
  else if (of && !G.act.busyEvent()) { const o = of; prompt = `${o.npc ? L(TALK) : L(START)} — ${L(o.def.title)}`; key = 'E'; if (inp.take('KeyE')) { eco.endJob(true); m.start(o); return; } }
  else if (!m.active && ((G.arbre && G.arbre.nearby()) || G.build.nearby() || (G.fauna && G.fauna.nearby()))) { const b = (G.arbre && G.arbre.nearby()) || G.build.nearby() || (G.fauna && G.fauna.nearby()); prompt = b.prompt; key = 'E'; if (inp.take('KeyE')) { b.act(); return; } }
  else if (near && !(ds < 6 && ds < near.d)) { prompt = near.prompt; key = 'E'; if (inp.take('KeyE')) { near.act(); return; } }
  else if (!m.active && !pl.vehicle) {
    if (ds < 6) { prompt = x('travel'); key = 'E'; if (inp.take('KeyE')) { travelMenu(); return; } }
    else if (G.mate.nearby() && !G.crowd.nearestPed(pp, 1.7)) { const b = G.mate.nearby(); prompt = b.prompt; key = 'E'; if (inp.take('KeyE')) { b.act(); return; } }
    else { const p = G.crowd.nearestPed(pp, 2.3); if (p && p.pause <= 0 && !p.goto) { const tr = G.jobs && G.jobs.tracts > 0; prompt = tr ? L(['📜 Donner un tract et parler de Jésus', '📜 Give a tract and talk about Jesus']) : x('greet'); key = 'E'; if (inp.take('KeyE')) { G.crowd.stop(p, pp, 6); if (tr) { pl.heading = Math.atan2(p.ch.root.position.x - pp.x, p.ch.root.position.z - pp.z); G.jobs.greet(); return; } pl.heading = Math.atan2(p.ch.root.position.x - pp.x, p.ch.root.position.z - pp.z); const g = GREETINGS[Math.random() * GREETINGS.length | 0][0]; if (G.time - (p.greeted || -99) > 60) { p.greeted = G.time; S.greeted++; G.reward({ love: 1 }); } ui.say(x('passer'), L(g)); return; } } }
  }
  ui.setPrompt(prompt, key);
  // parchemins
  if (!busyScroll && !m.active) for (let i = G.scrollItems.length - 1; i >= 0; i--) { const s = G.scrollItems[i]; if (Math.hypot(s.x - pp.x, s.z - pp.z) < 1.8) { G.scene.remove(s.mesh); G.scrollItems.splice(i, 1); S.scrolls[s.id] = 1; if (!S.verses.includes(s.verse)) S.verses.push(s.verse); busyScroll = true; audio.sfx('pick'); G.reward({ wisdom: 3 }); ui.read(VERSES[s.verse], x('scroll')).then(() => { busyScroll = false; save(); }); break; } }
  inp.take('KeyE'); inp.take('KeyF');
}

// niveaux de détail et foule, calculés pour la caméra du moment
G.detail = dt => { camera.updateMatrixWorld(); updateVehicles(camera, dt, Q); foule.update(dt, camera, Q); if (G.world.parked) G.world.parked.update(camera, dt || 1); };
G.ouvre = t => phone(t); G.pause = () => pauseGame();
const _d = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();
function focus() { camera.getWorldDirection(_d); const k = _d.y < -0.02 ? Math.min(85, -camera.position.y / _d.y) : 45; return _f.set(camera.position.x + _d.x * k, 0, camera.position.z + _d.z * k); }
// les premiers pas : rencontre du compagnon et conseils, un à la fois
const TIPS = [
  [25, ['📱 Ton téléphone (Tab ou bouton en haut à droite) : missions, carte, défis du jour, voisins, photo…', '📱 Your phone (Tab or top-right button): missions, map, daily challenges, neighbours, photo…']],
  [150, ['☀ Chaque bonne action éclaire le quartier et fait monter tes étoiles de lumière. À cinq étoiles, c’est la fête !', '☀ Every good deed lights up the district and raises your stars of light. At five stars, it’s party time!']],
  [260, ['🗺 Ouvre la grande carte (M ou touche la mini-carte) et choisis où aller.', '🗺 Open the big map (M or tap the minimap) and choose where to go.']],
  [380, ['📸 Mode photo : touche C, ou l’appli Photo. Retrouve les vrais lieux de Lomé et les animaux du quartier.', '📸 Photo mode: C key, or the Photo app. Find Lomé’s real places and the neighbourhood animals.']],
  [520, ['🧱 Des chantiers attendent tes dons ou tes bras : forage, aire de jeux, bibliothèque, cuisine solidaire.', '🧱 Projects await your gifts or your hands: borehole, playground, library, solidarity kitchen.']],
  [200, ['🎣 Sur la plage des pêcheurs, Komlan n’a rien pris depuis trois nuits. Suis l’icône 🎣 sur la carte.', '🎣 On the fishermen’s beach, Komlan has caught nothing for three nights. Follow the 🎣 icon on the map.'], () => G.world.id === 'lome' && !(S.mer && S.mer.libre)],
  [700, ['📲 Réussis une activité, puis défie un ami : il joue la même épreuve, avec ton score à battre.', '📲 Complete an activity, then challenge a friend: they play the same one, with your score to beat.']],
];
function story(dt) {
  G.playT += dt; const n = S.tips || 0; S.playT = (S.playT || 0) + dt; if (n < TIPS.length && S.playT > TIPS[n][0]) { S.tips = n + 1; if (!TIPS[n][2] || TIPS[n][2]()) ui.toast(L(TIPS[n][1]), true, 9000); }
  if (S.mate && !S.mate.met && S.playT > 75 && !G.player.vehicle && !G.missions.active && !G.act.active && !G.act.busyEvent() && !G.eco.ride && !G.jobs.shift) G.mate.meet();
}
function frame() {
  requestAnimationFrame(frame);
  pulse.frames++;
  if (G.hold) return; // tournage image par image (bande-annonce)
  const raw = clock.getDelta(), dt = Math.min(0.05, raw);
  if (G.garage.on) { G.garage.frame(dt); return; }
  if (G.paused) { if (G.input.take('KeyP') || G.input.take('Escape')) resumeGame(); draw(); return; }
  G.time += dt;
  if (!G.world || !G.player || G.switching) return; // l'écran de chargement couvre la scène
  const pl = G.player, inp = G.input, eco = G.eco, playing = G.state === 'play'; inp.update();
  const cin = G.cinema;
  if (cin.photo) { if (inp.take('Escape') || inp.take('KeyC')) cin.closePhoto(); else if ($('modal').classList.contains('hidden') && (inp.take('Space') || inp.take('Enter'))) cin.shoot(); }
  if (cin.shot && (inp.take('Escape') || inp.take('Enter') || inp.take('Space'))) cin.skip();
  if (ui.busy && (inp.take('KeyE') || inp.take('Space') || inp.take('Enter'))) ui.advance();
  const frozen = !playing || ui.busy > 0 || !!pl.fige;
  const occ = !!pl.fige || !!(G.mer && G.mer.peche_); if (occ) for (const k of ['Tab', 'KeyM', 'KeyC']) inp.take(k); // les mains prises : ni téléphone ni carte
  if (playing && !ui.busy && inp.take('Tab')) phone(); if (playing && !ui.busy && inp.take('KeyM')) G.map.open(); if (playing && !ui.busy && inp.take('KeyC')) cin.openPhoto();
  if (playing && !ui.busy && (inp.take('KeyP') || inp.take('Escape'))) { pauseGame(); draw(); return; }
  const peds = G.passants.obstacles(pl.pos, pl.vehicle ? 46 : 30, G.crowd.obstacles()), units = eco.vehicles(), evCar = G.act.event && G.act.event.car ? [G.act.event.car] : [], all = G.traffic.cars.concat(G.vehicles, units, evCar);
  pl.pedBrake = false; pl.update(dt, inp, frozen, all, pl.vehicle ? peds : []);
  if (pl.pedBrake && G.time - pedToast > 8) { pedToast = G.time; ui.toast(x('peds')); }
  const film = cin.update(dt); VUE.cam.copy(camera.position); VUE.loin = 950 / camera.fov; VUE.moi = pl.ch; if ((cin.photo || G.state === 'charsel') && pl.ch.vis) pl.ch.vis.regarde(VUE.cam, 0.3); if (cin.active || G.state !== 'play') camera.layers.disable(1); else camera.layers.enable(1);
  const far = film && (cin.shot || G.state === 'menu') ? focus() : pl.vehicle && pl.vehicle.mer ? _r.set(pl.pos.x, 0, G.world.shoreZ(pl.pos.x) - 45) : pl.pos;
  G.crowd.update(dt, { x: pl.pos.x, z: pl.pos.z, inVehicle: !!pl.vehicle }, far === pl.pos ? undefined : far);
  G.passants.update(dt, far, G.night || 0); if (!pl.vehicle) G.passants.push(pl.pos);
  const still = peds.slice(); for (const v of G.vehicles.concat(evCar)) if (!v.rider) v.obs(still); const road = still.slice(); if (G.route) { G.route.obstacles(road); G.route.obstacles(still); } if (pl.vehicle) pl.vehicle.obs(road); else road.push({ x: pl.pos.x, z: pl.pos.z, r: 0.4 });
  G.traffic.update(dt, eco.obstacles().concat(road), far); if (eco.ride || eco.moving) for (const c of G.traffic.cars) c.obs(still);
  eco.update(dt, still);
  G.act.update(dt); if (G.jobs) G.jobs.update(dt); if (G.tour) G.tour.update(dt); if (G.route) G.route.update(dt, playing);
  G.light.update(dt, playing); G.mate.update(dt, playing); G.build.update(dt); G.social.update(dt, playing); G.daily.update(dt, playing); if (G.fauna) G.fauna.update(dt, playing); if (G.mer) G.mer.update(dt, playing); if (G.arbre) G.arbre.update(dt, playing); if (playing && !ui.busy) story(dt);
  for (const v of G.vehicles) { v.marker.visible = !v.rider; v.marker.position.set(v.pos.x, 0, v.pos.z); v.marker.userData.dia.rotation.y += dt * 2; }
  for (const s of G.scrollItems) s.mesh.userData.box.rotation.y += dt * 2;
  G.missions.update(dt); if (G.pret) G.pret.update(dt, playing);
  if (playing && !ui.busy) interact(); else ui.setPrompt(null);
  // objectif et tableau de bord
  const m = G.missions; hudT -= dt;
  if (hudT <= 0 && playing) { hudT = 0.3; let title, text, tg = null; const es = eco.status(), as = G.act.status(), js = (G.mer && G.mer.status()) || (G.tour && G.tour.status()) || (G.jobs && G.jobs.status()) || (G.fauna && G.fauna.status()) || (G.pret && G.pret.status()) || null;
    if (m.active) { title = L(m.active.def.title); text = m.objective || '…'; if (m.timer > 0) text += `  ⏱ ${Math.ceil(m.timer)} s`; tg = G.currentGoal(); }
    else if (as) { title = as.title; text = as.text; if (as.x !== undefined) tg = as; }
    else if (js) { title = js.title; text = js.text; if (js.x !== undefined) tg = js; }
    else if (es) { title = es.title; text = es.text; if (es.x !== undefined) tg = es; }
    else if (G.gpsTarget) { title = '📍 GPS'; text = G.gpsTarget.label; tg = G.gpsTarget; if (Math.hypot(tg.x - pl.pos.x, tg.z - pl.pos.z) < 12) { G.gpsTarget = null; ui.toast(L(['Tu es arrivé !', 'You have arrived!']), true); } }
    else { const g = (G.arbre && G.arbre.status()) || m.idleGoal(); title = g.title; text = g.text; if (g.x !== undefined) tg = g; }
    if (tg) text += ` — ${Math.round(Math.hypot(tg.x - pl.pos.x, tg.z - pl.pos.z))} m`;
    const street = G.world.streetAt(pl.pos.x, pl.pos.z); $('cityname').textContent = street ? `${street} · ${G.world.cityName()}` : `${G.world.cityName()} · ${L(G.world.cfg.country)}`;
    ui.setObjective(text, title); G.goalT = m.active || as ? tg : null; if (G.faceGoal && tg) { G.faceGoal = false; const p = pl.pos, d = Math.hypot(tg.x - p.x, tg.z - p.z); if (d > 1 && d < 40) { pl.heading = Math.atan2(tg.x - p.x, tg.z - p.z); pl.yaw = pl.heading + Math.PI; pl.first = true; } if (G.pret && !pl.vehicle) G.pret.pose(); } updateGps(tg); G.refreshHud();
    const own = pl.vehicle && pl.vehicle.owned ? pl.vehicle : null; if (ui.touch) { ui.show('tb-job', !!own); ui.show('tb-horn', !!pl.vehicle); ui.show('tb-brake', !!(own || (pl.vehicle && pl.vehicle.mer)) && !pl.passenger); }
  }
  if (G.goalT && playing) { goal.visible = true; goal.position.set(G.goalT.x, 0, G.goalT.z); goal.userData.dia.rotation.y += dt * 2; reglePhare(phare, Math.hypot(G.goalT.x - pl.pos.x, G.goalT.z - pl.pos.z)); } else goal.visible = false;
  updateBubbles(dt, camera, !playing || !!cin.shot || !!cin.photo); G.eye = camera.position; G.detail(dt); weather.update(dt, playing); G.world.update(dt, G.time); updateSky(dt); light.follow(film ? focus() : pl.pos); if (playing) watchPerf(raw);
  const ac = audio.ctxState; ac.inVehicle = !!pl.vehicle; ac.speed = pl.speed; ac.moto = !!(pl.vehicle && pl.vehicle.isMoto); ac.busy = ui.busy > 0; ac.night = G.night || 0; { const sh = G.world.shore ? G.world.shoreZ(pl.pos.x) - pl.pos.z : 1e4; ac.shore = sh > 0 ? Math.max(0, 1 - sh / 160) : Math.max(0.32, 1 + sh / 140); ac.vent = (weather.kind === 'storm' ? weather.rain : weather.rain * 0.25) * (sh < 0 ? 1 : 0.4); } audio.update(dt);
  mmT -= dt; if (mmT <= 0 && playing) { mmT = 0.1; drawMinimap(); }
  saveT += dt; if (saveT > 12 && playing && !m.active && !eco.ride) { saveT = 0; S.pos = { c: S.city, x: pl.pos.x, z: G.world.shore ? Math.min(pl.pos.z, G.world.shoreZ(pl.pos.x) - 6) : pl.pos.z }; save(); }
  draw();
}

// ---------- Démarrage ----------
async function boot() {
  load(); if (['fr', 'en'].includes(params.get('lang'))) S.lang = params.get('lang'); const recu = defi.init(G); ui.init(); defi.charge(); chargement.init(); applyQuality(); audio.init(); $('loadtext').textContent = T('loading');
  audio.onTrack = (text, gold) => { if (G.state === 'play') ui.toast(text, !!gold, gold ? 6000 : 3600); };
  addEventListener('pointerdown', () => audio.unlock(), { once: true }); addEventListener('keydown', () => audio.unlock(), { once: true });
  requestAnimationFrame(frame); boutons();
  if (!recu) { const v = document.createElement('p'); v.id = 'menu-ville'; v.innerHTML = `<i></i><span></span>`; $('menu').append(v); document.body.classList.add('attente'); showMenu(); pulse.init(G); installe.init(); }
  try {
    progress(0.06); setVehicleQuality(Q); const T0 = ['moto', 'scooter', 'trike', 'sedan', 'hatch', 'suv', 'pickup', 'minibus', 'ambulance', 'bus', 'truck']; let nl = 0; const step = p => p.then(v => { nl++; if (!G.world) progress(0.06 + 0.26 * nl / (T0.length + 4)); return v; });
    // l'ordre compte : le plan de la ville d'abord, puis ce qui la construit, puis le joueur, enfin la circulation et les passants
    const id = recu ? recu.c : CITIES[S.city] ? S.city : 'lome', modeles = plan(id).then(() => Promise.all([step(loadRue()), step(loadPlants()), preloadLandmarks(id, true)]));
    const habitants = modeles.then(() => { precharge(S.char); for (const f of ['palme', 'leaf_neem', 'leaf_flame', 'leaf_mango']) vtex(f); return Promise.all([step(loadAnimations()), ...T0.map(t => step(loadVehicles([t]))), step(foule.load(G.scene, Q))]); });
    modeles.catch(() => {}); habitants.catch(() => {}); // une panne est signalée par la construction de la ville, qui attend ces fichiers
    await enterCity(id, 'saved', modeles, habitants);
  } catch (e) { console.error(e); ui.show('menu', false); document.body.classList.remove('attente'); window.panne(); return; }
  ui.show('loading', false); if (recu) { showMenu(); pulse.init(G); installe.init(); } else { document.body.classList.remove('attente'); $('menu-ville').remove(); } G.prete = true; pret(); richVehicles();
  rythme.ms = 50; window.READY = true;
}
// le menu répond dès la première seconde ; la ville finit de se construire derrière
let pret, menuPris = false; const villePrete = new Promise(ok => { pret = ok; });
// nouveau joueur : il choisit sa façon de jouer et lit les commandes pendant que la ville finit de se construire
async function patiente() { if (G.prete || S.started || defi.recu) return; ui.show('menu', false); document.body.classList.remove('attente'); await chooseMode(); modeVu = true; }
async function attendre() { if (G.prete) return; rythme.ms = 50; ui.show('menu', false); document.body.classList.remove('attente'); await villePrete; }
function boutons() {
  const seul = f => async () => { if (menuPris) return; menuPris = true; try { await f(); } finally { menuPris = false; } };
  $('btn-continue').onclick = seul(async () => { audio.unlock(); audio.sfx('tap'); await pulse.consent(); await patiente(); await attendre(); ui.show('menu', false); await reprendre(); });
  $('btn-new').onclick = seul(async () => { const r = await ui.modal(`<p>${x('confirmNew')}</p>`, [x('no'), x('yes')]); if (r === 1) { await pulse.consent(); await attendre(); reset(); S.started = false; ui.show('menu', false); ui.show('loading'); if (G.player.vehicle) G.player.exit(); G.player.ch.dispose(); G.player.ch = null; await enterCity('lome', 'new'); ui.show('loading', false); openCharsel(true); } });
  $('btn-lang').onclick = () => { S.lang = S.lang === 'fr' ? 'en' : 'fr'; save(); showMenu(); };
  $('minimap').onclick = () => { if (G.state === 'play' && !ui.busy) G.map.open(); }; $('cineskip').onclick = () => G.cinema.skip();
  const pray = ui.pray.bind(ui); ui.pray = async (...a) => { await pray(...a); G.daily.track('pray', 1); };
}
boot();
