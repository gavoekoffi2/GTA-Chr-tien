// Sons du jeu : stations de radio (comme dans les jeux en monde ouvert), ambiance de la ville, moteur, klaxon.
import { S, L, save } from './state.js';
import { sonsDuStade } from './tribune.js';
import { Chorale } from './voix.js';

const KM = 'Kevin MacLeod', OH = 'Open Hymnal';
export const STATIONS = [
  { id: 'akwaba', icon: '🥁', name: ['Radio Akwaba', 'Radio Akwaba'], desc: ["Rythmes d'Afrique de l'Ouest", 'West African rhythms'], tracks: [
    ['allada', 'Allada', KM], ['kumasi', 'Kumasi Groove', KM], ['accralate', 'Accralate', KM], ['adding_sun', 'Adding the Sun', KM]] },
  { id: 'cantiques', icon: '🎹', name: ['Radio Cantiques', 'Hymn Radio'], desc: ['Les grands cantiques de la foi', 'The great hymns of the faith'], tracks: [
    ['holy_holy_holy', ['Saint, saint, saint', 'Holy, Holy, Holy'], OH], ['amazing_grace', ['Grâce infinie (Amazing Grace)', 'Amazing Grace'], KM], ['what_a_friend', ['Quel ami fidèle et tendre', 'What a Friend We Have in Jesus'], OH],
    ['to_god_be_the_glory', ['À Dieu soit la gloire', 'To God Be the Glory'], OH], ['it_is_well', ['Quel repos céleste (It Is Well)', 'It Is Well with My Soul'], OH], ['mighty_fortress', ["C'est un rempart que notre Dieu", 'A Mighty Fortress Is Our God'], OH],
    ['blessed_assurance', ['Assurance bénie (Blessed Assurance)', 'Blessed Assurance'], OH], ['praise_to_the_lord', ['Louez le Seigneur, le Tout-Puissant', 'Praise to the Lord, the Almighty'], OH], ['thaxted', 'Thaxted (Holst)', KM]] },
  { id: 'paix', icon: '🕊️', name: ['Radio Paix', 'Peace Radio'], desc: ['Musique douce pour prier et méditer', 'Gentle music for prayer and meditation'], tracks: [
    ['kalimba', 'Kalimba Relaxation Music', KM], ['wholesome', 'Wholesome', KM]] },
  { id: 'jeunesse', icon: '🎺', name: ['Radio Jeunesse', 'Youth Radio'], desc: ['Reggae et rythmes joyeux', 'Reggae and joyful grooves'], tracks: [
    ['montego', 'Montego', KM], ['gonna_start', 'Gonna Start', KM], ['beachfront', 'Beachfront Celebration', KM], ['life_of_riley', 'Life of Riley', KM]] },
  { id: 'perso', icon: '📱', name: ['Ma musique', 'My music'], desc: ['Tes propres chansons (ajoute-les dans le menu)', 'Your own songs (add them in the menu)'], tracks: [] },
];
const HOSTS = { akwaba: 3, cantiques: 2, paix: 2, jeunesse: 3 }; // nombre d'annonces par station
const PRAISE = [
  ['« Que tout ce qui respire loue l’Éternel ! » — Psaume 150:6', '"Let every thing that hath breath praise the LORD." — Psalm 150:6'],
  ['« Chantez à l’Éternel un cantique nouveau ! » — Psaume 96:1', '"O sing unto the LORD a new song." — Psalm 96:1'],
  ['« Servez l’Éternel avec joie, venez avec allégresse en sa présence ! » — Psaume 100:2', '"Serve the LORD with gladness: come before his presence with singing." — Psalm 100:2'],
  ['« Je bénirai l’Éternel en tout temps ; sa louange sera toujours dans ma bouche. » — Psaume 34:2', '"I will bless the LORD at all times: his praise shall continually be in my mouth." — Psalm 34:1'],
];
export const CREDITS = 'Musique : Kevin MacLeod (incompetech.com), licence Creative Commons Attribution 4.0 — cantiques : Open Hymnal Project (domaine public).';

import { Moteur } from './moteur.js';
let ctx = null, master = null, noiseBuf = null, tri = null, voixT = null;
const env = { hum: null, waves: null };
// Klaxons du garage. Airs du domaine public ; [note MIDI, durée en temps]
export const HORNS = [
  { ic: '📯', n: ['D’origine', 'Original'], d: ['Simple et poli', 'Simple and polite'], p: 0 },
  { ic: '🚛', n: ['Trompe de route', 'Road horn'], d: ['On t’entend jusqu’à Tsévié', 'They hear you across town'], p: 600, air: [233, 311, 370] },
  { ic: '🔔', n: ['Cloche gankogui', 'Gankogui bell'], d: ['Le rythme des fêtes éwé', 'The rhythm of Ewe celebrations'], p: 800, bell: 'X.x.xx.x.x.x', b: 0.13 },
  { ic: '🎺', n: ['Amazing Grace', 'Amazing Grace'], d: ['« Grâce infinie »', 'How sweet the sound'], p: 1200, b: 0.25, low: 12, song: [[62, 1], [67, 2], [71, 0.5], [67, 0.5], [71, 2], [69, 1], [67, 2], [64, 1], [62, 3]] },
  { ic: '👑', n: ['À toi la gloire', 'Thine Be the Glory'], d: ['Haendel', 'Handel'], p: 1200, b: 0.27, low: 12, song: [[74, 2], [71, 1.5], [72, 0.5], [74, 2], [67, 2], [69, 0.5], [71, 0.5], [72, 0.5], [74, 0.5], [72, 1], [71, 1], [69, 3]] },
  { ic: '🙌', n: ['Alléluia', 'Hallelujah'], d: ['Haendel, Le Messie', 'Handel, Messiah'], p: 1500, b: 0.36, low: 12, song: [[74, 1.5], [69, 0.5], [71, 0.5], [69, 1.5], [74, 1.5], [69, 0.5], [71, 0.5], [69, 1.5], [74, 0.25], [74, 0.25], [73, 0.5], [74, 0.8], [0, 0.2], [74, 0.25], [74, 0.25], [73, 0.5], [74, 1.4]] },
  { ic: '☀️', n: ['Hymne à la joie', 'Ode to Joy'], d: ['Beethoven', 'Beethoven'], p: 1000, b: 0.2, low: 8, song: [[76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1], [72, 1], [72, 1], [74, 1], [76, 1], [76, 1.5], [74, 0.5], [74, 2]] },
  { ic: '🎷', n: ['Oh when the saints', 'Oh When the Saints'], d: ['La fanfare des saints', 'The saints’ marching band'], p: 1000, b: 0.155, low: 5, song: [[67, 1], [71, 1], [72, 1], [74, 5], [67, 1], [71, 1], [72, 1], [74, 5], [67, 1], [71, 1], [72, 1], [74, 2], [71, 2], [67, 2], [71, 2], [69, 4]] },
  { ic: '🎄', n: ['Vive le vent', 'Jingle Bells'], d: ['Pour Noël… ou toute l’année', 'For Christmas… or all year'], p: 800, b: 0.17, song: [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 3]] },
];

export const audio = {
  el: null, station: 0, order: [], idx: 0, vol: 0, target: 0, now: null, count: 0, onTrack: null, special: null, unlocked: false,
  duck: false, ctxState: { rain: 0, inVehicle: false, speed: 0, moto: false, shore: 0, busy: false, menu: false, night: 0, africa: true },

  init() {
    const el = this.el = new Audio(); el.preload = 'none'; el.volume = 0;
    el.addEventListener('ended', () => { if (this.special) { const cb = this.special.done; this.special = null; if (cb) cb(); this.play(); } else this.next(); });
    el.addEventListener('error', () => { if (el.src) setTimeout(() => this.next(), 1500); });
    this.station = typeof S.radio === 'number' ? S.radio : 0;
  },
  // à appeler lors du premier geste du joueur (les navigateurs bloquent le son avant)
  unlock() {
    if (this.unlocked) return; this.unlocked = true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination); this.buildAmbience(); } catch (e) { ctx = null; }
    this.play();
  },
  pause() { this.paused = true; if (this.el && !this.el.paused) this.el.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); },
  resume() { if (!this.paused) return; this.paused = false; if (ctx) ctx.resume(); if (this.el && this.el.src && (this.now || this.special) && this.vol > 0.01) this.el.play().catch(() => {}); },
  enabled() { return S.settings.sound !== false; },
  musicMode() { return S.settings.music || 'always'; },

  // ---------- radio ----------
  stationInfo() { return this.station >= 0 ? STATIONS[this.station] : null; },
  setStation(i, announce = true) {
    this.station = i; S.radio = i; save(); this.order = []; this.special = null;
    if (i < 0) { this.el.pause(); this.now = null; if (announce && this.onTrack) this.onTrack(L(['📻 Radio éteinte', '📻 Radio off'])); return; }
    this.play(announce);
  },
  cycle(d = 1) { const n = STATIONS.length + 1; let i = this.station + 1; i = (i + d + n) % n; this.setStation(i - 1); },
  next() { this.idx++; this.play(); },
  play(announce = true) {
    if (!this.unlocked || this.special) return; const st = this.stationInfo(); if (!st) return;
    if (!st.tracks.length) { this.el.pause(); this.now = null; if (announce && this.onTrack) this.onTrack(`${st.icon} ${L(st.name)} — ${L(['ajoute tes chansons dans le menu ☰ → Musique', 'add your songs in the ☰ menu → Music'])}`); return; }
    if (!this.order.length || this.idx >= this.order.length) { this.order = st.tracks.map((t, i) => i).sort(() => Math.random() - 0.5); this.idx = 0; }
    const t = st.tracks[this.order[this.idx]]; this.now = t;
    this.el.src = t[3] || `assets/music/${t[0]}.mp3`; this.el.play().catch(() => {});
    this.count++; if (this.count % 2 === 0) setTimeout(() => { if (this.now === t && this.vol > 0.05) this.host(st.id); }, 2600);
    if (announce && this.onTrack) { this.onTrack(`${st.icon} ${L(st.name)} — ${L(t[1])}${t[2] ? ' · ' + t[2] : ''}`); if (this.count % 3 === 0) setTimeout(() => this.onTrack && this.onTrack(L(PRAISE[(this.count / 3 | 0) % PRAISE.length]), true), 4200); }
  },
  // joue un morceau précis (culte, menu) puis reprend la radio
  playOnce(file, done) { if (!this.unlocked) return; this.special = { done }; this.el.src = `assets/music/${file}.mp3`; this.el.play().catch(() => {}); },
  stopOnce() { if (this.special) { this.special = null; this.play(false); } },
  addUserFiles(files) {
    const st = STATIONS[4]; for (const f of files) st.tracks.push(['user', f.name.replace(/\.[a-z0-9]+$/i, ''), '', URL.createObjectURL(f)]);
    if (st.tracks.length) this.setStation(4);
  },

  // ---------- ambiance et moteur ----------
  buildAmbience() {
    const len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = noiseBuf.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const loop = (freq, type, q) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); return g; };
    env.hum = loop(320, 'lowpass', 0.5); env.waves = loop(700, 'bandpass', 0.6); env.rain = loop(2600, 'highpass', 0.3); env.rain2 = loop(900, 'bandpass', 0.4); env.vent = loop(430, 'bandpass', 1.6); env.vent2 = loop(950, 'bandpass', 5);
    this.hornT = 6;
  },
  beep(freq, t0, dur, vol = 0.1, type = 'triangle') {
    if (!ctx || !this.enabled()) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq; const t = ctx.currentTime + t0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  },
  sfx(name) {
    const seq = { pick: [[880, 0, 0.09], [1320, 0.07, 0.12]], coin: [[1568, 0, 0.07], [2093, 0.06, 0.18]], pay: [[660, 0, 0.08], [440, 0.08, 0.14]], deny: [[196, 0, 0.18], [165, 0.14, 0.22]], win: [[523, 0, 0.15], [659, 0.13, 0.15], [784, 0.26, 0.15], [1047, 0.39, 0.4]], grade: [[392, 0, 0.2], [523, 0.18, 0.2], [659, 0.36, 0.2], [784, 0.54, 0.2], [1047, 0.72, 0.7]], tap: [[660, 0, 0.05]] }[name] || [];
    if (ctx && ctx.state === 'suspended') ctx.resume(); for (const [f, t0, d] of seq) this.beep(f, t0, d, 0.11);
  },
  noise(t0, dur, vol, f0, f1, type = 'lowpass') { if (!ctx || !this.enabled()) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + t0; s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.1); },
  chorale(leger) { if (!ctx || !this.enabled()) return null; return new Chorale(ctx, master, { leger }); }, // les choristes de l'église (voix.js)
  thunder(delay = 0.5) { this.noise(delay, 0.35, 1.1, 2400, 300); this.noise(delay + 0.12, 3.4, 1.5, 420, 45); this.noise(delay + 0.9, 2.6, 0.9, 200, 40); },
  shutter() { this.noise(0, 0.05, 0.9, 5000, 2500, 'bandpass'); this.noise(0.09, 0.06, 0.7, 3800, 1800, 'bandpass'); },
  boom() { this.noise(0.12, 0.9, 0.55, 500, 60); this.noise(0.3, 0.7, 0.16, 7000, 3000, 'highpass'); },
  splash() { this.noise(0, 0.22, 0.25, 1800, 500, 'bandpass'); },
  // voix d'hommes qui tirent ensemble : « hé ! », « ho ! » (trois chanteurs, résonances de la bouche)
  choeur(mot, t0 = 0, vol = 0.13) {
    if (!ctx || !this.enabled()) return; const t = ctx.currentTime + t0, E = mot === 'he', d = E ? 0.27 : 0.5, out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(vol, t + 0.04); out.gain.setValueAtTime(vol, t + d * 0.45); out.gain.exponentialRampToValueAtTime(0.0001, t + d); out.connect(master);
    const B = (E ? [[430, 1, 6], [1900, 0.55, 11], [2600, 0.25, 11]] : [[450, 1, 6], [820, 0.75, 8], [2650, 0.12, 11]]).map(([f, a, q]) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = a * 2.2; b.connect(g).connect(out); return b; });
    for (const k of [1, 1.008, 0.992, 1.498]) { const o = ctx.createOscillator(), g = ctx.createGain(), f = (E ? 147 : 131) * k * (0.994 + Math.random() * 0.012); g.gain.value = k > 1.2 ? 0.28 : 0.42; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.07, t); o.frequency.exponentialRampToValueAtTime(f * (E ? 1.01 : 0.88), t + d); o.connect(g); for (const b of B) g.connect(b); o.start(t + Math.random() * 0.02); o.stop(t + d + 0.05); } this.noise(t0, 0.08, vol * 0.7, 1500, 900, 'bandpass');
  },
  // cri rauque des sternes au-dessus des poissons
  sterne(vol = 0.03) { if (!ctx || !this.enabled()) return; const n = 1 + Math.random() * 3 | 0, f = 3300 + Math.random() * 700; for (let i = 0; i < n; i++) { const t = ctx.currentTime + i * 0.17, o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.13); m.frequency.value = 74; mg.gain.value = f * 0.09; m.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15); o.connect(g).connect(master); o.start(t); m.start(t); o.stop(t + 0.18); m.stop(t + 0.18); } },
  // la conque des pêcheurs : un long appel grave qui monte
  conque() { if (!ctx || !this.enabled()) return; const t = ctx.currentTime, lp = ctx.createBiquadFilter(), g = ctx.createGain(); if (t < (this.hornEnd || 0)) return; this.hornEnd = t + 1.5; lp.type = 'lowpass'; lp.frequency.setValueAtTime(320, t); lp.frequency.linearRampToValueAtTime(1100, t + 0.35); lp.frequency.linearRampToValueAtTime(700, t + 1.4); lp.Q.value = 2; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.12); g.gain.setValueAtTime(0.16, t + 1.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); for (const k of [1, 1.004, 2.01]) { const o = ctx.createOscillator(), q = ctx.createGain(); q.gain.value = k > 2 ? 0.2 : 0.5; o.type = 'sawtooth'; o.frequency.setValueAtTime(170 * k, t); o.frequency.linearRampToValueAtTime(203 * k, t + 0.2); o.frequency.linearRampToValueAtTime(196 * k, t + 1.4); o.connect(q).connect(lp); o.start(t); o.stop(t + 1.55); } lp.connect(g).connect(master); },
  // ---------- le stade ----------
  sifflet(d = 0.5, t0 = 0, vol = 0.1) { if (!ctx || !this.enabled()) return; const t = ctx.currentTime + t0, g = ctx.createGain(), am = ctx.createGain(), tr = ctx.createOscillator(), tg = ctx.createGain(); tr.frequency.value = 33; tg.gain.value = 0.42; am.gain.value = 0.58; tr.connect(tg).connect(am.gain); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + d); for (const [f, a] of [[2310, 0.7], [2462, 0.55], [4640, 0.12]]) { const o = ctx.createOscillator(), q = ctx.createGain(); q.gain.value = a; o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f, t + 0.04); o.connect(q).connect(am); o.start(t); o.stop(t + d + 0.02); } am.connect(g).connect(master); tr.start(t); tr.stop(t + d + 0.02); this.noise(t0, d, vol * 0.6, 3200, 2800, 'bandpass'); },
  frappe(k = 1) { if (!ctx || !this.enabled()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(195, t); o.frequency.exponentialRampToValueAtTime(54, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.62 * k, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17); o.connect(g).connect(master); o.start(t); o.stop(t + 0.2); this.noise(0, 0.07, 0.8 * k, 3400, 500, 'bandpass'); },
  poteau() { if (!ctx || !this.enabled()) return; this.frappe(0.5); const t = ctx.currentTime; for (const [f, a, d] of [[398, 0.2, 0.7], [1046, 0.13, 0.5], [1882, 0.07, 0.32], [2970, 0.04, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.02); } },
  filet() { this.noise(0, 0.4, 0.55, 3600, 900, 'bandpass'); this.noise(0.05, 0.3, 0.2, 6000, 2600, 'highpass'); },
  // les tribunes : m = on parle, a = on applaudit, t = tambours (0 à 1) ; null = on s'éloigne. Les voix sont calculées une seule fois.
  async tribunes(o) {
    if (!ctx || ctx.state !== 'running') return; if (!o) { const T = tri; tri = null; if (T) for (const k in T) { T[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); T[k].s.stop(ctx.currentTime + 2.4); } return; }
    if (!voixT) voixT = sonsDuStade(ctx); const B = await voixT; if (!tri) { tri = {}; for (const k of ['m', 'a', 't']) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = B[k]; s.loop = true; g.gain.value = 0; s.connect(g).connect(master); s.start(0, Math.random() * B[k].duration); tri[k] = { s, g }; } }
    for (const k in o) if (tri[k]) tri[k].g.gain.setTargetAtTime(this.enabled() ? o[k] * { m: 0.34, a: 0.3, t: 0.42 }[k] : 0, ctx.currentTime, 0.3);
  },
  async clameur(k = 1, id = 'but') { if (!ctx || !this.enabled() || !voixT) return; const B = await voixT, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = B[id]; s.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = k * (id === 'but' ? 0.62 : 0.42); s.connect(g).connect(master); s.start(); },
  // l'animateur parle par-dessus la musique (voix françaises enregistrées)
  host(id) { if (S.lang !== 'fr' || !this.enabled() || this.ctxState.busy) return; const n = HOSTS[id]; if (!n) return; const a = new Audio(`assets/voice/r_${id}_${1 + Math.random() * n | 0}.mp3`); a.volume = Math.min(1, this.vol * 1.5 + 0.1); this.duck = true; a.onended = a.onerror = () => { this.duck = false; }; a.play().catch(() => { this.duck = false; }); },
  // trompe à air : deux anches un peu désaccordées, attaque franche
  pipe(f, t0, d, vol = 0.075) { if (!ctx || !this.enabled()) return; const t = ctx.currentTime + t0, g = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(5200, f * 5 + 900); hp.type = 'highpass'; hp.frequency.value = 240; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.018); g.gain.setValueAtTime(vol, t + Math.max(0.03, d - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05); for (const [k, ty] of [[1, 'sawtooth'], [1.006, 'sawtooth'], [2.003, 'square']]) { const o = ctx.createOscillator(), q = ctx.createGain(); q.gain.value = k > 2 ? 0.22 : 0.6; o.type = ty; o.frequency.setValueAtTime(f * k * 0.985, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.03); o.connect(q).connect(lp); o.start(t); o.stop(t + d + 0.08); } lp.connect(hp).connect(g).connect(ctx.destination); },
  bell(f, t0, vol = 0.12) { if (!ctx || !this.enabled()) return; const t = ctx.currentTime + t0; for (const [k, a, d] of [[1, 1, 0.34], [1.52, 0.6, 0.2], [2.73, 0.4, 0.12], [4.1, 0.25, 0.07]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f * k; g.gain.setValueAtTime(vol * a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.02); } },
  horn(moto, id = 0) {
    const h = HORNS[id] || HORNS[0]; if (ctx && ctx.state === 'suspended') ctx.resume(); const now = ctx ? ctx.currentTime : 0; if (h.song) { if (now < (this.hornEnd || 0)) return; let t = 0; for (const [n, d] of h.song) { const T = d * h.b; if (n) { this.pipe(440 * Math.pow(2, (n - 69) / 12), t, T * 0.9); if (h.low) this.pipe(440 * Math.pow(2, (n - 69 - h.low) / 12), t, T * 0.9, 0.045); } t += T; } this.hornEnd = now + t + 0.1; return; }
    if (h.bell) { if (now < (this.hornEnd || 0)) return; for (let i = 0; i < 24; i++) { const c = h.bell[i % 12]; if (c !== '.') this.bell(c === 'X' ? 587 : 880, i * h.b, c === 'X' ? 0.15 : 0.11); } this.hornEnd = now + 24 * h.b; return; }
    if (h.air) { for (const f of h.air) this.pipe(f, 0, 0.85, 0.085); return; }
    if (moto) { this.beep(720, 0, 0.16, 0.16, 'square'); this.beep(720, 0.2, 0.2, 0.16, 'square'); } else { this.beep(415, 0, 0.42, 0.14, 'square'); this.beep(523, 0, 0.42, 0.12, 'square'); } },

  moteur(dt, v, acc, autres, cam, on, wet) { if (!ctx || ctx.state !== 'running') return; if (!this.mot) this.mot = new Moteur(ctx, master); this.mot.update(dt, v, acc, autres, cam, on && this.enabled() && !this.ctxState.menu, wet); },
  update(dt) {
    const c = this.ctxState, on = this.enabled(), mode = this.musicMode();
    // volume de la musique : plus fort en véhicule, discret à pied, atténué pendant les dialogues
    let tv = 0; if (on && mode !== 'off' && (this.station >= 0 || this.special)) tv = this.special ? 0.75 : c.menu ? 0.5 : c.inVehicle ? 0.72 : mode === 'always' ? 0.4 : 0;
    if (c.busy && !this.special) tv *= 0.45; if (this.duck) tv *= 0.3;
    this.vol += (tv - this.vol) * Math.min(1, dt * 2.2); const v = Math.max(0, Math.min(1, this.vol)); if (this.el && Math.abs(this.el.volume - v) > 0.005) this.el.volume = v;
    if (this.el && this.unlocked && this.now && !this.special) { if (v < 0.01 && !this.el.paused && tv === 0) this.el.pause(); else if (tv > 0 && this.el.paused && this.el.src) this.el.play().catch(() => {}); }
    if (!ctx) return; const t = ctx.currentTime, amb = on && !c.menu ? 1 : 0;
    env.hum.gain.setTargetAtTime(amb * (0.05 + 0.03 * (1 - c.night)) * (c.inVehicle ? 0.6 : 1), t, 0.5);
    env.waves.gain.setTargetAtTime(amb * (Number.isFinite(c.shore) ? c.shore : 0) * (0.1 + 0.07 * Math.sin(t * 0.7)), t, 0.4);
    env.rain.gain.setTargetAtTime(on ? (c.rain || 0) * 1.5 * (c.menu ? 0.4 : 1) : 0, t, 0.5); env.rain2.gain.setTargetAtTime(on ? (c.rain || 0) * 0.22 * (c.menu ? 0.4 : 1) : 0, t, 0.5);
    { const w = on ? (c.vent || 0) * (c.menu ? 0.3 : 1) : 0, r = 0.62 + 0.38 * Math.sin(t * 0.53) * Math.sin(t * 0.21 + 1); env.vent.gain.setTargetAtTime(w * r * 0.85, t, 0.7); env.vent2.gain.setTargetAtTime(w * w * Math.max(0, Math.sin(t * 0.37 + 2)) * 0.5, t, 0.9); } // le vent siffle dans la tempête
    // grillons la nuit, oiseaux le matin
    this.critT = (this.critT || 1) - dt; if (this.critT <= 0) { if (amb && c.night > 0.55 && !c.rain) { const f = 4300 + Math.random() * 500, n = 3 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) this.beep(f, i * 0.055, 0.035, 0.007, 'sine'); this.critT = 0.35 + Math.random() * 0.7; } else if (amb && c.night < 0.35 && !c.rain) { const f = 2300 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 3; i++) this.beep(f * (1 + (i % 2) * 0.18), i * 0.12, 0.09, 0.006, 'sine'); this.critT = 2.5 + Math.random() * 5; } else this.critT = 2; }
    // klaxons lointains de la circulation
    this.hornT -= dt; if (this.hornT <= 0) { this.hornT = (c.africa ? 5 : 14) + Math.random() * 11; if (amb && c.night < 0.8) { const f = 600 + Math.random() * 300, vv = 0.012 + Math.random() * 0.02; this.beep(f, 0, 0.12, vv, 'square'); if (Math.random() < 0.6) this.beep(f, 0.18, 0.14, vv, 'square'); } }
  },
};
