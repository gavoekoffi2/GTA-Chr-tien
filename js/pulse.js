// Avis des joueurs et suivi du jeu : accord demandé une fois, étoiles et commentaire, petit avis après une mission.
// Rien n'est envoyé en dehors du jeu en ligne. Sans accord, la visite est comptée sans prénom ni identifiant.
import { S, L } from './state.js';
import { ui, esc } from './ui.js';

const SUIVI = window.ZION_SUIVI ?? (['zion-city.netlify.app', 'gavoekoffi2.github.io'].includes(location.hostname) ? 'https://zion-city.srv1305401.hstgr.cloud' : ''); // adresse du service (dossier suivi/)
const KEY = 'zion-suivi', QUEUE = 'zion-suivi-file', $ = id => document.getElementById(id);
const uid = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return Array.from(b, v => v.toString(16).padStart(2, '0')).join(''); };
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sans stockage */ } };
const MIN = 60, WORDS = [['Pas du tout', 'Not at all'], ['Décevant', 'Disappointing'], ['Pas mal', 'Not bad'], ['Très bien !', 'Very good!'], ['J’adore !', 'I love it!']];
const LIKE = [['Les missions', 'The missions'], ['La ville de Lomé', 'The city of Lomé'], ['Les graphismes', 'The graphics'], ['La moto et les voitures', 'Bikes and cars'], ['La musique', 'The music'], ['La Parole de Dieu', 'The Word of God'], ['Mon compagnon', 'My companion']];
const FIX = [['Le jeu rame', 'It is slow'], ['Trop difficile', 'Too hard'], ['Pas assez de missions', 'Not enough missions'], ['Commandes difficiles', 'Hard controls'], ['Je ne sais pas quoi faire', 'I don’t know what to do'], ['Un bug', 'A bug'], ['Les graphismes', 'The graphics']];
const WISH = [['Plus de missions', 'More missions'], ['D’autres villes', 'More cities'], ['Jouer avec mes amis', 'Play with my friends'], ['Plus de motos et de voitures', 'More bikes and cars'], ['Plus d’histoires de la Bible', 'More Bible stories'], ['Un jeu plus fluide', 'A smoother game']];
const WHY = [['Trop difficile', 'Too hard'], ['Pas clair', 'Not clear'], ['Ça rame', 'Too slow'], ['Ennuyeux', 'Boring']];

function device() { // type d'appareil, sans empreinte
  const a = navigator.userAgent, os = /android/i.test(a) ? 'Android' : /iphone|ipad|ipod/i.test(a) || (/mac/i.test(a) && navigator.maxTouchPoints > 1) ? 'iOS' : /windows/i.test(a) ? 'Windows' : /mac/i.test(a) ? 'Mac' : /cros/i.test(a) ? 'ChromeOS' : /linux/i.test(a) ? 'Linux' : 'Autre';
  const br = /FBAN|FBAV/.test(a) ? 'Facebook' : /Instagram/.test(a) ? 'Instagram' : /TikTok|musical_ly|Bytedance/i.test(a) ? 'TikTok' : /WhatsApp/.test(a) ? 'WhatsApp' : /SamsungBrowser/.test(a) ? 'Samsung' : /OPR|Opera/.test(a) ? 'Opera' : /Edg/.test(a) ? 'Edge' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /Chrome|CriOS/.test(a) ? 'Chrome' : /Safari/.test(a) ? 'Safari' : 'Autre';
  return { os, br, dev: os === 'Android' || os === 'iOS' ? (Math.min(screen.width, screen.height) >= 700 ? 'tablette' : 'téléphone') : 'ordinateur' };
}
function source() { // d'où vient le joueur : lien ?s=tiktok, sinon le site précédent
  const p = new URLSearchParams(location.search), s = p.get('s') || p.get('utm_source'); if (s) return s.toLowerCase().slice(0, 40);
  let h = ''; try { h = new URL(document.referrer).hostname.replace(/^(www|m|l|lm|out)\./, ''); } catch (e) { /* lien direct */ }
  if (!h || h === location.hostname) { const b = device().br; return ['Facebook', 'Instagram', 'TikTok', 'WhatsApp'].includes(b) ? b.toLowerCase() : 'direct'; }
  return /facebook|^fb\./.test(h) ? 'facebook' : /instagram/.test(h) ? 'instagram' : /tiktok/.test(h) ? 'tiktok' : /whatsapp|wa\.me/.test(h) ? 'whatsapp' : /youtu/.test(h) ? 'youtube' : /^t\.co$|twitter|^x\.com/.test(h) ? 'x' : /google\./.test(h) ? 'google' : h;
}

const INST = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches; // ouvert depuis l'écran d'accueil
export const pulse = {
  on: !!SUIVI, G: null, sid: uid(), sec: 0, frames: 0, fps: 0, busy: false, started: false, lastBeat: 0, lastMood: -9999, wins: 0, moodT: 0,
  get me() { return get(KEY, { ok: null, id: '', ask: 0, done: 0 }); }, set(o) { put(KEY, Object.assign(this.me, o)); },
  init(G) {
    this.G = G; if (!this.on) return; this.src = source();
    this.push({ k: 'open', ...this.who() }); this.flush();
    setInterval(() => this.second(), 1000);
    addEventListener('online', () => this.flush()); addEventListener('pagehide', () => { this.beat(); this.flush(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.beat(); this.flush(true); } });
    const b = document.createElement('button'); b.id = 'btn-avis'; b.className = 'big ghost'; b.onclick = () => this.review(); $('btn-lang').before(b); this.texts();
  },
  texts() { const b = $('btn-avis'); if (b) b.textContent = L(['⭐ Donner mon avis', '⭐ Rate the game']); },
  who() { let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* inconnu */ } const d = device(), o = { tz, ...d, src: this.src, lang: S.lang, city: S.city, inst: INST }; return this.me.ok ? { ...o, name: S.name, char: S.char, ...this.progress() } : o; },
  progress() { return { done: Object.keys(S.done || {}).length, grade: S.grade || 0, lum: S.stars || 0 }; },

  // ---------- envoi (gardé sur l'appareil quand il n'y a pas de réseau) ----------
  push(e) { if (!this.on) return; const l = get(QUEUE, []); l.push({ s: this.sid, at: Date.now(), e }); put(QUEUE, l.slice(-120)); },
  async flush(bye) {
    if (!this.on || this.sending && !bye || navigator.onLine === false) return; const l = get(QUEUE, []).filter(q => Date.now() - q.at < 28 * 864e5); if (!l.length) return; const s = l[0].s, part = l.filter(q => q.s === s).slice(0, 40), me = this.me;
    const body = JSON.stringify({ s, p: me.ok ? me.id : null, ev: part.map(q => ({ ...q.e, ago: Date.now() - q.at })) }), drop = () => { const k = new Set(part.map(q => q.at + q.e.k + (q.e.u || ''))); put(QUEUE, get(QUEUE, []).filter(q => q.s !== s || !k.has(q.at + q.e.k + (q.e.u || '')))); };
    if (bye) { if (navigator.sendBeacon && navigator.sendBeacon(SUIVI + '/e', body)) drop(); return; }
    this.sending = true; let ok = false; try { const r = await fetch(SUIVI + '/e', { method: 'POST', body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }); ok = r.ok || r.status === 400; } catch (e) { /* on réessaiera */ } this.sending = false;
    if (ok) { drop(); if (get(QUEUE, []).length) await this.flush(); }
  },
  second() {
    const G = this.G; if (!G || G.state !== 'play' || G.paused || document.hidden) { this.frames = 0; return; }
    if (!this.started) this.start(); this.sec++; this.fps = this.fps ? this.fps * 0.95 + this.frames * 0.05 : this.frames; this.frames = 0;
    if (this.moodT > 0 && --this.moodT === 0) this.hideMood(); if (this.wait > 0 && --this.wait === 0) this.propose(); if (this.sec - this.lastBeat >= 60) { this.beat(); this.flush(); }
  },
  start() { this.started = true; this.push({ k: 'start', ...this.who() }); this.flush(); },
  beat() { if (!this.started || this.sec === this.lastBeat) return; this.lastBeat = this.sec; this.push({ k: 'beat', sec: this.sec, city: S.city, fps: Math.round(this.fps), q: this.G.quality, ...(this.me.ok ? { name: S.name, ...this.progress() } : {}) }); },

  // ---------- accord du joueur, une seule fois ----------
  async consent() {
    if (!this.on || this.me.ok !== null) return;
    const ask = ui.modal(`<h2>${L(['Aide-nous à améliorer le jeu', 'Help us improve the game'])}</h2><p>${L(['Es-tu d’accord pour partager avec l’équipe du jeu ton prénom de joueur, ton pays, ton type d’appareil, ton temps de jeu et ta progression ?', 'Do you agree to share with the game team your player name, country, type of device, play time and progress?'])}</p><p style="opacity:.75;font-size:14px">${L(['Ta position n’est jamais enregistrée. Si tu refuses, tu joues pareil et ta partie est comptée sans prénom. Tu peux changer d’avis dans Téléphone › Options. Si tu es un enfant, demande à un parent.', 'Your location is never recorded. If you refuse, you play just the same and your game is counted without your name. You can change your mind in Phone › Options. If you are a child, ask a parent.'])}</p>`, [L(['D’accord', 'I agree']), L(['Non merci', 'No thanks'])]);
    document.querySelectorAll('#mb .gold').forEach(b => b.classList.remove('gold')); const r = await ask; // deux boutons égaux : le choix reste libre
    this.set(r === 0 ? { ok: true, id: this.me.id || uid() } : { ok: false, id: '' });
  },
  async toggle() { // bouton des options : arrêter efface aussi ce qui a été enregistré
    if (this.me.ok) { const r = await ui.modal(`<h2>${L(['Arrêter le partage ?', 'Stop sharing?'])}</h2><p>${L(['Ton prénom, ta progression et tes avis seront effacés de notre suivi. Ta partie reste sur ton appareil.', 'Your name, progress and reviews will be erased from our records. Your game stays on your device.'])}</p>`, [L(['Garder', 'Keep']), L(['Arrêter et effacer', 'Stop and erase'])]); if (r !== 1) return; this.push({ k: 'forget' }); await this.flush(); if (get(QUEUE, []).some(q => q.e.k === 'forget')) { ui.toast(L(['Pas de réseau : réessaie quand tu es connecté.', 'No network: try again when you are online.'])); put(QUEUE, get(QUEUE, []).filter(q => q.e.k !== 'forget')); return; } this.set({ ok: false, id: '' }); ui.toast(L(['Partage arrêté, tes données sont effacées.', 'Sharing stopped, your data is erased.'])); }
    else { this.set({ ok: true, id: uid() }); this.push({ k: 'start', ...this.who() }); this.flush(); ui.toast(L(['Merci ! Tu nous aides à améliorer le jeu.', 'Thank you! You are helping us improve the game.']), true); }
  },
  label() { return L(['🤝 Partager ma progression : ', '🤝 Share my progress: ']) + (this.me.ok ? L(['oui', 'yes']) : L(['non', 'no'])); },

  // ---------- après une mission ou une activité ----------
  mission(id, title, ok) {
    if (!this.on) return; this.push({ k: 'mission', u: uid(), id, title, ok: !!ok }); if (ok) this.wins++; this.last = { id, title }; this.flush();
    if (this.due() && ok) this.wait = 9; else if (this.sec - this.lastMood > 8 * MIN) { this.wait = 7; }
  },
  note(id, title, ok) { this.push({ k: 'mission', u: uid(), id, title, ok: !!ok }); this.flush(); }, // défis entre amis : comptés, sans demander d'avis
  due() { const m = this.me, t = S.playT || 0; if (m.done) return Date.now() - m.done > 45 * 864e5 && t > (m.ask || 0); return t > (m.ask || 0) && (t > 8 * MIN || this.wins >= 2); },
  propose() { // jamais pendant une mission, une course ou un dialogue
    const G = this.G; if (ui.busy || G.state !== 'play' || G.missions.active || G.act.active || G.cinema.shot || (G.player.vehicle && Math.abs(G.player.vehicle.speed) > 2)) { this.wait = 12; this.tries = (this.tries || 0) + 1; if (this.tries > 12) { this.tries = 0; this.wait = 0; } return; }
    this.tries = 0; if (this.due()) this.review(true); else if (this.last) this.mood();
  },
  mood() {
    this.lastMood = this.sec; const t = this.last, u = uid(); let m = $('mood'); if (m) m.remove(); m = document.createElement('div'); m.id = 'mood'; const btns = (list, f) => { const d = document.createElement('div'); list.forEach(([txt, name], i) => { const b = document.createElement('button'); b.textContent = txt; if (name) { b.title = name; b.setAttribute('aria-label', name); } b.onclick = e => { e.stopPropagation(); f(i); }; d.appendChild(b); }); return d; };
    const p = document.createElement('p'), b = document.createElement('b'); b.textContent = t.title; p.append(b, L([' : ça t’a plu ?', ': did you like it?'])); const face = btns([['😍', L(['J’ai adoré', 'Loved it'])], ['🙂', L(['C’était bien', 'It was fine'])], ['😕', L(['Bof', 'Not really'])]], i => {
      const send = why => { this.push({ k: 'mood', u, id: t.id, title: t.title, m: 3 - i, why: why || '' }); this.flush(); }; send();
      if (i < 2) { this.hideMood(); ui.toast(L(['Merci !', 'Thank you!']), true, 1800); return; }
      p.textContent = L(['Qu’est-ce qui n’allait pas ?', 'What went wrong?']); face.replaceWith(btns(WHY.map(w => [L(w)]), k => { send(WHY[k][0]); this.hideMood(); ui.toast(L(['Merci, on va améliorer ça.', 'Thanks, we will improve it.']), true, 2400); })); m.classList.add('why'); this.moodT = 14; });
    m.append(p, face); document.body.appendChild(m); this.moodT = 12;
  },
  hideMood() { const m = $('mood'); this.moodT = 0; if (m) m.remove(); },

  // ---------- étoiles et commentaire ----------
  review(auto = false) {
    if (!this.on || this.open) return Promise.resolve(); this.open = true; this.hideMood(); const G = this.G; let n = 0; const tags = new Set();
    const box = ui.openModal(`<h2>${L(['Ton avis sur Zion City', 'Your opinion of Zion City'])}</h2><p>${L(['Combien d’étoiles donnes-tu au jeu ?', 'How many stars do you give the game?'])}</p><div class="rate" role="radiogroup">${[1, 2, 3, 4, 5].map(i => `<button data-n="${i}" role="radio" aria-checked="false" aria-label="${i} / 5">★</button>`).join('')}</div><p class="rword">&nbsp;</p><div class="rmore hidden"><div class="rask"></div><textarea maxlength="1000" rows="3"></textarea><input maxlength="80" autocomplete="off"><p class="rnote">${L(['Le contact est facultatif : seulement si tu veux une réponse. Si tu es un enfant, laisse cette case vide.', 'Contact is optional: only if you want an answer. If you are a child, leave it empty.'])}</p></div><div class="opts" style="align-items:center"><button class="big gold" id="rv-ok" style="min-width:220px;text-align:center" disabled>${L(['Envoyer mon avis', 'Send my review'])}</button><button class="big" id="rv-no" style="min-width:220px;text-align:center">${auto ? L(['Plus tard', 'Later']) : L(['Fermer', 'Close'])}</button></div>`, 'review');
    const more = box.querySelector('.rmore'), txt = box.querySelector('textarea'), ct = box.querySelector('input'); ct.placeholder = L(['WhatsApp ou e-mail (facultatif)', 'WhatsApp or e-mail (optional)']); let good = null;
    const pick = k => { n = k; box.querySelectorAll('.rate button').forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', i + 1 === n); }); box.querySelector('.rword').textContent = L(WORDS[n - 1]); more.classList.remove('hidden'); box.querySelector('#rv-ok').disabled = false; const g = n >= 4; if (g === good) return; good = g; tags.clear();
      txt.placeholder = g ? L(['Dis-nous ce que tu veux qu’on améliore ou qu’on ajoute…', 'Tell us what you want us to improve or add…']) : L(['Raconte-nous ce qui t’a gêné et ce que tu veux qu’on améliore…', 'Tell us what bothered you and what we should improve…']);
      const ask = more.querySelector('.rask'); ask.textContent = '';
      const group = (title, list, mark) => { const h = document.createElement('h3'), d = document.createElement('div'); h.textContent = title; d.className = 'rtags'; for (const w of list) { const b = document.createElement('button'), v = mark + w[0]; b.textContent = L(w); b.onclick = () => { b.classList.toggle('on'); if (tags.has(v)) tags.delete(v); else tags.add(v); }; d.appendChild(b); } ask.append(h, d); }; // « + » marque un souhait
      if (g) { group(L(['Qu’est-ce que tu aimes le plus ?', 'What do you like most?']), LIKE, ''); group(L(['Qu’est-ce que tu veux qu’on améliore ?', 'What do you want us to improve?']), WISH, '+'); } else group(L(['Qu’est-ce qu’on doit améliorer ?', 'What should we improve?']), FIX, ''); };
    box.querySelectorAll('.rate button').forEach(b => b.onclick = () => pick(+b.dataset.n));
    return new Promise(res => {
      const end = () => { ui.closeModal(); this.open = false; if (G.input) G.input.clear(); res(); };
      box.querySelector('#rv-no').onclick = () => { if (auto) this.set({ ask: (S.playT || 0) + 30 * MIN }); end(); };
      box.querySelector('#rv-ok').onclick = () => { if (!n) return; this.push({ k: 'review', u: uid(), stars: n, tags: [...tags], txt: txt.value, contact: ct.value, name: this.me.ok ? S.name : '', sec: Math.round(S.playT || 0) }); this.flush(); this.set({ done: Date.now(), ask: (S.playT || 0) + 60 * MIN }); end(); ui.toast(n >= 4 ? L(['Merci beaucoup ! Partage le jeu avec un ami.', 'Thank you so much! Share the game with a friend.']) : L(['Merci pour ta franchise. On va travailler là-dessus.', 'Thank you for being honest. We will work on it.']), true, 5000); };
    });
  },
};
