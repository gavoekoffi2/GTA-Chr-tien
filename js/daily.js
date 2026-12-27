// Chaque jour : trois défis, un verset, une série qui pardonne, des trophées… et un rappel pour se reposer.
import { S, L, save } from './state.js';
import { ui, esc, money } from './ui.js';
import { audio } from './audio.js';
import { VERSES } from './content.js';
import { niveau } from './fruits.js';

const C = [ // clé suivie, objectif, texte, récompense
  ['deed', 3, '🤲', ['Fais {n} bonnes actions', 'Do {n} good deeds'], 1500], ['light', 20, '☀', ['Apporte {n} points de Lumière aux quartiers', 'Bring {n} points of Light to the districts'], 1500], ['greet', 5, '👋', ['Salue {n} habitants', 'Greet {n} locals'], 800],
  ['photo', 2, '📸', ['Prends {n} photos de la ville', 'Take {n} photos of the city'], 800], ['pray', 2, '🙏', ['Prie {n} fois', 'Pray {n} times'], 1200], ['walk', 900, '🚶', ['Marche {n} m à pied', 'Walk {n} m on foot'], 900], ['ride', 3, '🛵', ['Transporte {n} clients', 'Carry {n} customers'], 1800],
  ['give', 500, '🎁', ['Donne {n} F à quelqu’un ou à un projet', 'Give {n} F to someone or a project'], 1000], ['pet', 1, '🐕', ['Prends soin d’un chien du quartier', 'Care for a neighbourhood dog'], 500], ['verse', 1, '📖', ['Lis la Parole du jour', 'Read today’s Word'], 700], ['wash', 1, '🫧', ['Lave ton véhicule', 'Wash your vehicle'], 600], ['smooth', 1200, '🕊', ['Conduis {n} m', 'Drive {n} m'], 900], ['courtesy', 2, '🚸', ['Laisse traverser {n} piétons', 'Let {n} pedestrians cross'], 1200], ['cargo', 2, '📦', ['Fais {n} livraisons ou lignes de bus', 'Do {n} deliveries or bus lines'], 1600], ['race', 1, '🏁', ['Termine le rallye du jour', 'Finish the rally of the day'], 1500],
  ['fish', 25, '🐟', ['Pêche {n} kg de poisson', 'Catch {n} kg of fish'], 1500, () => S.mer && S.mer.libre && ['lome', 'cotonou', 'accra'].includes(S.city)],
  ['amen', 3, '💬', ['Réponds à {n} sujets de prière sur le téléphone', 'Answer {n} prayer requests on the phone'], 900],
];
export const TROPHIES = {
  first: ['🌱', ['Première étincelle', 'First spark'], ['Ta première bonne action', 'Your first good deed']], stars: ['⭐', ['Cinq étoiles de lumière', 'Five stars of light'], ['Vis une fête de louange', 'Live through a praise party']], district: ['🏘', ['Quartier transformé', 'District transformed'], ['Un quartier à 100 % de Lumière', 'A district at 100% Light']],
  city: ['🌆', ['Ville sur la montagne', 'City on a hill'], ['Toute la ville au-dessus de 80 %', 'The whole city above 80%']], sheep: ['🐑', ['La brebis retrouvée', 'The sheep that was found'], ['Aide Papa Akouété (Luc 15)', 'Help Papa Akouété (Luke 15)']], album: ['📸', ['Œil de la ville', 'Eye of the city'], ['Photographie tous les lieux de Lomé', 'Photograph every place in Lomé']],
  animals: ['🦎', ['Ami des bêtes', 'Friend of animals'], ['Photographie cinq animaux différents', 'Photograph five different animals']], build: ['🧱', ['Bâtisseur', 'Builder'], ['Termine un projet pour le quartier', 'Complete a project for the district']], secret: ['🤫', ['Dans le secret', 'In secret'], ['Offre un projet sans y mettre ton nom (Mt 6:3)', 'Fund a project without your name on it (Mt 6:3)']],
  zebra: ['🚸', ['Après vous !', 'After you!'], ['Laisse traverser dix piétons', 'Let ten pedestrians cross']], dove: ['🕊', ['Lumière de la route', 'Light of the road'], ['5 km de conduite douce sans choc', '5 km of gentle driving without a bump']], cargo: ['📦', ['Porteur fidèle', 'Faithful carrier'], ['Dix livraisons', 'Ten deliveries']], busline: ['🚌', ['Ligne parfaite', 'Perfect line'], ['Trois étoiles sur une ligne de bus', 'Three stars on a bus line']], gold: ['🥇', ['Pilote en or', 'Golden driver'], ['Une médaille d’or au rallye', 'A gold medal in the rally']],
  snow: ['🫧', ['Plus blanc que neige', 'Whiter than snow'], ['Lave cinq fois un véhicule', 'Wash a vehicle five times']], wheels: ['🔑', ['Premier volant', 'First keys'], ['Achète un véhicule au garage', 'Buy a vehicle at the garage']], fleet10: ['🏁', ['Le parc complet', 'The full fleet'], ['Possède les dix véhicules', 'Own all ten vehicles']],
  bapteme: ['🕊️', ['Nouvelle vie', 'New life'], ['Reçois le baptême dans la mer (Romains 6:4)', 'Be baptised in the sea (Romans 6:4)']],
  parole: ['🎣', ['Sur ta parole', 'At thy word'], ['Avance en pleine eau avec Komlan (Luc 5)', 'Launch out into the deep with Komlan (Luke 5)']], tempete: ['⛈️', ['Même le vent et la mer', 'Even the wind and the sea'], ['Traverse la tempête (Marc 4)', 'Go through the storm (Mark 4)']], fish1: ['🐟', ['Première prise', 'First catch'], ['Remonte des poissons dans ton filet', 'Bring up fish in your net']], fish5: ['🐠', ['Toutes sortes de poissons', 'Fish of every kind'], ['Prends les cinq espèces', 'Catch all five species']], dauphin: ['🐬', ['La grande et vaste mer', 'The great and wide sea'], ['Navigue avec les dauphins', 'Sail with the dolphins']], tortue: ['🐢', ['Gardien de la mer', 'Keeper of the sea'], ['Libère une tortue prise dans un filet', 'Free a turtle caught in a net']],
  fruits: ['🧺', ['Première récolte', 'First harvest'], ['Cueille les neuf fruits de l’Esprit (Galates 5:22)', 'Pick the nine fruits of the Spirit (Galatians 5:22)']], coeurs: ['💛', ['Trois cœurs servis', 'Three hearts served'], ['Porte tes fruits à trois voisins', 'Take your fruits to three neighbours']], arbre: ['🌳', ['Grand arbre', 'Great tree'], ['Vois ton arbre atteindre sa pleine taille', 'See your tree reach its full height']], carnet: ['📔', ['Tout un quartier', 'A whole neighbourhood'], ['Remplis les 27 pages du carnet des voisins', 'Fill the 27 pages of the neighbours’ notebook']],
  ami: ['📲', ['Exhortez-vous', 'Comfort one another'], ['Envoie un défi et un mot d’encouragement à un ami (1 Thessaloniciens 5:11)', 'Send a friend a challenge and a word of encouragement (1 Thessalonians 5:11)']], defi: ['⚔️', ['Beau joueur', 'Good sport'], ['Gagne un défi envoyé par un ami', 'Win a challenge sent by a friend']],
  flood: ['🌧', ['La grande pluie', 'The great rain'], ['Secours le quartier inondé', 'Rescue the flooded district']], night: ['🎆', ['La Nuit de la Lumière', 'The Night of Light'], ['Remplis la place de l’Indépendance', 'Fill Independence Square']], streak: ['🔥', ['Fidèle sept jours', 'Faithful seven days'], ['Sept jours de défis', 'Seven days of challenges']],
};
const key = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, num = d => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;

export class Daily {
  constructor(G) { this.G = G; this.t = 0; this.wl = null; }
  setup() {
    const n = num(new Date()); let D = S.daily; if (!D) D = S.daily = { n: 0, list: [], streak: 0, grace: 1, last: 0 }; if (!S.trophies) S.trophies = {};
    if (D.n !== n) { // nouveau vrai jour : une absence d'un jour est pardonnée, la série ne fait jamais honte
      if (D.last) { const gap = n - D.last; const f = niveau('fidelite') > 2 ? 2 : 1, abs = gap - 1; if (abs > 0 && abs <= f && D.grace >= abs) { D.grace -= abs; this.graced = true; } else if (abs > 1) { D.streak = 0; D.grace = f; } }
      const r = rnd(n * 7919 % 2147483646 + 1), pool = C.filter(c => !c[5] || c[5]()); for (let i = 0; i < 5; i++) r(); D.list = []; while (D.list.length < 3) { const c = pool.splice(r() * pool.length | 0, 1)[0]; D.list.push({ k: c[0], v: 0, ok: false }); } D.n = n; D.read = false; save(); }
  }
  def(q) { return C.find(c => c[0] === q.k); }
  verse() { const k = Object.keys(VERSES); return k[(S.daily.n * 13 + 5) % k.length]; }
  track(k, n) {
    const D = S.daily; if (!D || !(n > 0)) return; if (k === 'deed') this.trophy('first'); if (this.G.arbre) this.G.arbre.seve(k, n);
    for (const q of D.list) { if (q.k !== k || q.ok) continue; const c = this.def(q); q.v += n; if (q.v >= c[1]) { const g = this.prime(c[4]); q.ok = true; S.money += g; audio.sfx('coin'); ui.toast(L([`${c[2]} Défi du jour réussi : +${money(g)}`, `${c[2]} Daily challenge done: +${money(g)}`]), true, 5000); this.check(); } }
  }
  prime(m) { return Math.round(m * (1 + 0.1 * niveau('fidelite')) / 50) * 50; }
  check() {
    const D = S.daily; if (!D.list.every(q => q.ok) || D.last === D.n) return; D.last = D.n; D.streak++; if (D.streak % 7 === 0) D.grace = Math.min(niveau('fidelite') > 2 ? 3 : 2, D.grace + 1); const b = this.prime(1000 + Math.min(7, D.streak) * 500); S.money += b; this.G.banner(L(['Trois défis réussis !', 'Three challenges done!']), L([`Série : ${D.streak} jour(s) · +${money(b)}`, `Streak: ${D.streak} day(s) · +${money(b)}`]), true, 4600); audio.sfx('grade'); if (D.streak >= 7) this.trophy('streak'); this.G.refreshHud(); save();
  }
  trophy(id) { if (!S.trophies) S.trophies = {}; if (S.trophies[id] || !TROPHIES[id]) return; S.trophies[id] = 1; (this.file = this.file || []).push(TROPHIES[id]); this.tf = 0.9; save(); }
  // un trophée attend son tour : jamais par-dessus un film, un dialogue ou une autre bannière
  vitrine(dt) {
    const V = this.vu, T = performance.now(); if (V && (ui.busy || T > V.fin)) { this.vu = null; if (ui.busy && V.fin - T > 900) { this.file.unshift(V.t); this.G.banner.cache(); } } // une fenêtre s'ouvre : le trophée attend son tour
    if (!this.file || !this.file.length) return; if (ui.busy || this.G.cinema.shot || (this.G.mer && this.G.mer.peche_) || performance.now() < (this.G.banner.fin || 0)) { this.tf = Math.max(this.tf, 1.6); return; } if ((this.tf -= dt) > 0) return; const t = this.file.shift(); this.G.banner(`${t[0]} ${L(t[1])}`, L(t[3] || ['Trophée débloqué', 'Trophy unlocked']), true, 3800); this.vu = { t, fin: performance.now() + 3800 }; audio.sfx('win');
  }
  checkAlbum() { const a = Object.keys(S.album || {}); if (a.filter(k => k.startsWith('lome:')).length >= 7) this.trophy('album'); if (a.filter(k => k.startsWith('a:')).length >= 5) this.trophy('animals'); }
  async readVerse() { const k = this.verse(), D = S.daily; if (!S.verses.includes(k)) S.verses.push(k); await ui.read(VERSES[k], L(['Le verset du jour :', 'Verse of the day:'])); if (!D.read) { D.read = true; this.track('verse', 1); this.G.reward({ wisdom: 2 }); } save(); }
  html() {
    const D = S.daily; return `<div class="dly"><h3>🔥 ${L(['Série', 'Streak'])} : ${D.streak} ${L(['jour(s)', 'day(s)'])}${D.grace ? ' · ' + D.grace + ' ' + L(['jour(s) de grâce en réserve', 'grace day(s) in store']) : ''}</h3>${D.list.map(q => { const c = this.def(q), p = Math.min(1, q.v / c[1]); return `<div class="item ${q.ok ? 'done' : ''}"><b>${q.ok ? '✔' : c[2]} ${esc(L(c[3]).replace('{n}', c[1]))}</b><div class="meter big"><div style="width:${p * 100}%;background:var(--gold)"></div></div><small>${Math.min(c[1], Math.floor(q.v))} / ${c[1]} · +${money(c[4])}</small></div>`; }).join('')}</div>
      <div class="opts"><button class="big" data-dl="verse" style="text-align:center">📖 ${L(['Verset du jour', 'Verse of the day'])} ${D.read ? '✔' : ''}</button></div>
      <h3>🏆 ${L(['Trophées', 'Trophies'])} ${Object.keys(S.trophies).length} / ${Object.keys(TROPHIES).length}</h3><div class="trs">${Object.entries(TROPHIES).map(([k, t]) => `<div class="tr ${S.trophies[k] ? 'on' : ''}"><i>${t[0]}</i><b>${esc(L(t[1]))}</b><small>${esc(L(t[2]))}</small></div>`).join('')}</div>`;
  }
  bind(box, close) { const b = box.querySelector('[data-dl]'); if (b) b.onclick = () => { close(); this.readVerse(); }; }
  update(dt, playing) {
    if (playing || this.vu) this.vitrine(dt);
    if (!playing) return; this.t += dt; const G = this.G, p = G.player, c = { greet: S.greeted || 0, give: S.given || 0, ride: S.jobs || 0 }; if (this.cnt) for (const k in c) if (c[k] > this.cnt[k]) this.track(k, c[k] - this.cnt[k]); this.cnt = c;
    if (!p.vehicle) { if (this.wl) { const d = Math.hypot(p.pos.x - this.wl[0], p.pos.z - this.wl[1]); if (d < 3) { S.walked = (S.walked || 0) + d; this.wk = (this.wk || 0) + d; if (this.wk > 10) { this.track('walk', this.wk); this.wk = 0; } } } this.wl = [p.pos.x, p.pos.z]; } else this.wl = null;
    if (this.graced && !ui.busy) { this.graced = false; ui.toast(L(['🕊 Tu as manqué un jour : ta série est gardée. « Ses compassions se renouvellent chaque matin. » — Lamentations 3:22-23', '🕊 You missed a day: your streak is kept. “His compassions fail not; they are new every morning.” — Lamentations 3:22-23']), true, 8000); }
    if (this.t > 3600 && !ui.busy && !G.missions.active && !G.act.active) { this.t = 0; ui.modal(`<div class="badge">🕊</div><h2>${L(['Une heure de jeu !', 'One hour of play!'])}</h2><p>${L(['« Venez à l’écart dans un lieu désert, et reposez-vous un peu. » — Marc 6:31', '“Come ye yourselves apart into a desert place, and rest a while.” — Mark 6:31'])}</p><p>${L(['Bois un verre d’eau, étire-toi, parle à quelqu’un de ta famille. La ville t’attendra : ta partie est sauvegardée.', 'Drink some water, stretch, talk to someone in your family. The city will wait: your game is saved.'])}</p>`, [L(['🕊 Je fais une pause', '🕊 I’ll take a break']), L(['Encore un peu', 'A little longer'])]).then(k => { if (k === 0) { if (G.arbre) G.arbre.seve('pause'); G.pause(); } }); save(); }
  }
}
