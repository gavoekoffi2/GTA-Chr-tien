// Défis entre amis : un lien envoyé par message qui fait jouer exactement la même épreuve (mêmes cibles, même parcours,
// mêmes versets), avec un score à battre et un mot d'encouragement. Tout tient dans le lien : ni serveur, ni compte,
// et seul le surnom choisi par le joueur y est écrit.
import { S, L, save } from './state.js';
import { ui, esc, typo } from './ui.js';
import { audio } from './audio.js';
import { pulse } from './pulse.js';
import { CITIES } from './world.js';
import { ACTS } from './activities.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const chrono = v => `${Math.floor(v / 600)}:${String(Math.floor(v % 600 / 10)).padStart(2, '0')}${L([',', '.'])}${v % 10}`; // v en dixièmes de seconde
const pts = v => `${v} points`;
// c : code dans le lien · haut : plus c'est grand, mieux c'est · u : affichage · b : bornes d'un vrai score · m : phrase du message · k : comment on joue
const EPR = {
  penalty: { c: 'p', haut: 1, u: pts, b: [1, 2000], m: v => [`j’ai marqué ${v} aux tirs au but, devant tout un stade`, `I scored ${v} in a penalty shoot-out, in front of a whole stadium`], k: ['Garde le doigt (ou la souris) appuyé pour viser, relâche au bon moment.', 'Hold your finger (or the mouse) to aim, release at the right moment.'] },
  race: { c: 'r', haut: 0, u: chrono, b: [80, 36000], m: v => [`j’ai traversé la ville en ${v}`, `I crossed the city in ${v}`], k: ['Passe par tous les points bleus. La moto dorée, c’est ton ami !', 'Ride through every blue point. The golden bike is your friend!'] },
  ambulance: { c: 'a', haut: 1, u: pts, b: [1, 2000], m: v => [`j’ai sauvé des blessés en ambulance : ${v}`, `I saved injured people by ambulance: ${v}`], k: ['Va chercher chaque blessé, puis dépose-le à l’hôpital, le plus vite possible.', 'Pick up each injured person, then take them to the hospital as fast as you can.'] },
  choir: { c: 'c', haut: 1, u: v => `${v} %`, b: [1, 100], m: v => [`j’ai chanté avec la chorale : ${v} de justesse`, `I sang with the choir: ${v} accuracy`], k: ['Touche chaque colonne quand la note arrive sur le cercle. Reste appuyé sur les notes longues.', 'Tap each lane when the note reaches the circle. Hold the long notes.'] },
  quiz: { c: 'q', haut: 1, u: pts, b: [1, 1300], m: v => [`j’ai fait ${v} au quiz éclair de la Bible`, `I scored ${v} in the lightning Bible quiz`], k: ['8 versets : trouve la bonne référence. Plus tu es rapide, plus tu marques.', '8 verses: find the right reference. The faster you are, the more you score.'] },
  clean: { c: 'n', haut: 0, u: chrono, b: [50, 6000], m: v => [`j’ai nettoyé tout un quartier en ${v}`, `I cleaned up a whole neighbourhood in ${v}`], k: ['Cours ramasser les 12 déchets, le plus vite possible.', 'Run and pick up the 12 pieces of rubbish as fast as you can.'] },
};
// le mot d'encouragement qui voyage avec le défi
const MOTS = [['Que Dieu te bénisse !', 'God bless you!'], ['Je prie pour toi 🙏', 'I’m praying for you 🙏'], ['Merci pour ton amitié 💛', 'Thank you for your friendship 💛'], ['Ne lâche rien, Dieu est avec toi !', 'Don’t give up, God is with you!']];
const VERSETS = {
  envoi: ['« C’est pourquoi exhortez-vous réciproquement, et édifiez-vous les uns les autres… » — 1 Thessaloniciens 5:11', '“Wherefore comfort yourselves together, and edify one another…” — 1 Thessalonians 5:11'],
  gagne: ['« Veillons les uns sur les autres, pour nous exciter à la charité et aux bonnes œuvres. » — Hébreux 10:24', '“And let us consider one another to provoke unto love and to good works.” — Hebrews 10:24'],
  perdu: ['« Car, s’ils tombent, l’un relève son compagnon… » — Ecclésiaste 4:10', '“For if they fall, the one will lift up his fellow…” — Ecclesiastes 4:10'],
};
const ROULE = ['scooter', 'moto', 'hatch', 'sedan', 'pickup', 'suv'];
export const nomPropre = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
const epr = id => ACTS.find(a => a.id === id);

// ---------- le lien ----------
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const hache = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36).slice(-5); };
const versB64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = t => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
// le trajet du fantôme : deux lettres par point, assez pour revoir passer son ami
export function trace(film, o) {
  const n = film.length / 3; if (n < 3) return ''; const k = clamp(Math.ceil(n / 110), 5, 63), q = k * 0.25; let x = 0, z = 0, s = A64[k];
  for (let i = 0; i < n + k - 1; i += k) { const j = Math.min(i, n - 1) * 3, a = clamp(Math.round((film[j] / 8 - o.x) / q - x), -32, 31), b = clamp(Math.round((film[j + 1] / 8 - o.z) / q - z), -32, 31); x += a; z += b; s += A64[a + 32] + A64[b + 32]; }
  return s;
}
export function detrace(s, o) { // points lissés, un tous les 0,2 s, comme un fantôme enregistré ici
  const k = A64.indexOf(s[0]), q = k * 0.25, P = []; let x = 0, z = 0; for (let i = 1; i + 1 < s.length; i += 2) { x += A64.indexOf(s[i]) - 32; z += A64.indexOf(s[i + 1]) - 32; P.push([o.x + x * q, o.z + z * q]); }
  const d = [], p = i => P[clamp(i, 0, P.length - 1)], cr = (a, b, c, e, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a))); let h = 0, h0 = 0;
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k, a = p(i - 1), b = p(i), c = p(i + 1), e = p(i + 2), X = cr(a[0], b[0], c[0], e[0], t), Z = cr(a[1], b[1], c[1], e[1], t), n = d.length; if (n) { const dx = X - d[n - 3] / 8, dz = Z - d[n - 2] / 8; if (Math.hypot(dx, dz) > 0.15) { h = Math.atan2(dx, dz); while (h - h0 > Math.PI) h -= 2 * Math.PI; while (h - h0 < -Math.PI) h += 2 * Math.PI; h0 = h; } } d.push(X * 8, Z * 8, h * 100); }
  return d;
}
// e : épreuve, v : score, c : ville, g : graine (ce qui rend l'épreuve identique), h : véhicule et ses réglages, t : trajet
export function lien(e, nom, mot) {
  const f = ['1', EPR[e.a].c, e.c, e.g.toString(36), e.v.toString(36), e.h || '', String(mot | 0), nomPropre(nom)].join('~'), t = e.t || '';
  return `${location.origin}${location.pathname}?defi=${versB64(f + '~' + hache(f + t))}${t ? '.' + t : ''}&s=defi${S.lang === 'en' ? '&l=en' : ''}`;
}
export function lire(txt) {
  try {
    const m = /^([\w-]{16,150})(?:\.([\w-]{5,260}))?$/.exec(txt || ''); if (!m) return null; const p = deB64(m[1]).split('~'), t = m[2] || ''; if (p.length !== 9 || p[0] !== '1' || hache(p.slice(0, 8).join('~') + t) !== p[8]) return null;
    const a = Object.keys(EPR).find(k => EPR[k].c === p[1]), g = parseInt(p[3], 36), v = parseInt(p[4], 36), E = EPR[a]; if (!a || !Object.hasOwn(CITIES, p[2]) || !(g >= 0 && g < 2147483648) || !(v >= E.b[0] && v <= E.b[1])) return null;
    const h = /^([a-z]+)([0-3]{3})([01])$/.exec(p[5]); if (a === 'race' && (!h || !ROULE.includes(h[1]))) return null;
    return { a, c: p[2], g, v, h: a === 'race' ? { type: h[1], u: [...h[2]].map(Number), eng: h[3] === '1' } : null, mot: clamp(parseInt(p[6], 10) || 0, 0, MOTS.length - 1), nom: nomPropre(p[7]) || L(['Un ami', 'A friend']), t: a === 'race' && t.length % 2 ? t : '', id: p[8] + p[3] };
  } catch (e) { return null; }
}

// ---------- ce que le joueur en voit ----------
const titre = a => { const e = epr(a); return `${e.icon} ${L(e.name)}`; };
const NB = () => S.defi || (S.defi = { best: {}, faits: [], env: 0, pris: 0, gagne: 0 });

export const defi = {
  G: null, recu: null, joue_: false,
  init(G) {
    this.G = G; const q = new URLSearchParams(location.search), p = q.get('defi'); this.recu = p ? lire(p) : null; if (this.recu && !S.started) S.lang = q.get('l') === 'en' ? 'en' : S.lang;
    if (this.recu) { if (S.started && S.city !== this.recu.c && !S.retour) { S.retour = { c: S.city, p: S.pos || null }; save(); } } else if (S.retour) this.rentre(); return this.recu;
  },
  rentre() { const r = S.retour; delete S.retour; if (r && CITIES[r.c]) { S.city = r.c; if (r.p) S.pos = r.p; } save(); }, // la ville où l'on était avant le défi
  score: (a, v) => EPR[a].u(v),
  mieux: (a, x, y) => (EPR[a].haut ? x > y : x < y),

  // écran de chargement et menu : on sait tout de suite pourquoi on est là
  carteHTML() { const d = this.recu; return `<i>${epr(d.a).icon}</i><div><b>${esc(L([`${d.nom} te lance un défi !`, `${d.nom} challenges you!`]))}</b><span>${esc(L(epr(d.a).name))} · ${esc(L(CITIES[d.c].name))} — ${L(['à battre\u00a0:', 'to beat:'])} <u>${EPR[d.a].u(d.v)}</u></span><em>${esc(L([`« ${MOTS[d.mot][0]} »`, `“${MOTS[d.mot][1]}”`]))}</em></div>`; },
  charge() { const d = this.recu; if (!d) return; let e = $('load-defi'); if (!e) { e = document.createElement('div'); e.id = 'load-defi'; e.className = 'dfc'; $('loading').querySelector('.logo').after(e); } e.innerHTML = this.carteHTML(); },
  menu(suite) { // carte du menu : « Relever le défi »
    let e = $('menu-defi'); if (!this.recu || this.joue_) { if (e) e.remove(); $('menu').classList.remove('defi'); return; }
    if (!e) { e = document.createElement('div'); e.id = 'menu-defi'; $('menu').querySelector('.col').before(e); } $('menu').classList.add('defi');
    e.innerHTML = `<div class="dfc">${this.carteHTML()}</div><button class="big gold">⚔ ${L(['Relever le défi', 'Accept the challenge'])}</button>`; e.querySelector('button').onclick = () => { audio.unlock(); audio.sfx('tap'); this.joue(suite); };
  },
  async joue(suite) {
    const G = this.G, d = this.recu; if (this.joue_) return; this.joue_ = true; ui.show('menu', false); this.menu(); const l = $('load-defi'); if (l) l.remove(); suite.jeu();
    for (;;) {
      const s = G.act.spots.find(q => q.a.id === d.a); if (!s) break; if (G.eco) G.eco.endJob(true); const p = G.world.freeNear(s.x + 1.5, s.z + 1.5, 0.8); G.player.teleport(p.x, p.z, G.player.heading);
      await ui.modal(`<div class="badge" style="font-size:54px">${s.a.icon}</div><h2>${esc(L(s.a.name))}</h2><p>${esc(L(EPR[d.a].k))}</p><p class="dfb">${L(['Score à battre\u00a0:', 'Score to beat:'])} <b>${EPR[d.a].u(d.v)}</b> — ${esc(d.nom)}</p>`, [L(['C’est parti !', 'Let’s go!'])]);
      const r = await G.act.run(s.a, s, { defi: d }); G.banner.cache(); const k = await this.bilan(d, r); if (k !== 'encore') break;
    }
    history.replaceState(null, '', location.pathname); await suite.fin();
  },
  bilan(d, r) {
    const G = this.G, N = NB(), v = r && r.ok && r.val !== undefined ? r.val : null, gagne = v !== null && this.mieux(d.a, v, d.v), nul = v !== null && v === d.v, neuf = !N.faits.includes(d.id); let prime = '';
    if (neuf && r) { N.faits = N.faits.concat(d.id).slice(-80); N.pris++; if (gagne) N.gagne++; const m = gagne ? 800 : 200; S.money += m; prime = `+${m} F`; G.reward({ love: 2 }); if (G.arbre) G.arbre.seve('defi'); G.refreshHud(); save(); pulse.note('d:' + d.a, `Défi relevé : ${epr(d.a).name[0]}`, gagne); if (gagne && G.daily) G.daily.trophy('defi'); }
    audio.sfx(gagne ? 'grade' : nul ? 'win' : 'tap'); const E = EPR[d.a], moi = v === null ? '—' : E.u(v), n = esc(d.nom), ecart = v === null ? 0 : Math.abs(v - d.v), ec = E.haut ? E.u(ecart) : `${(ecart / 10).toFixed(1).replace('.', L([',', '.']))} s`;
    const T = gagne ? L(['Défi gagné !', 'Challenge won!']) : nul ? L(['Égalité parfaite !', 'A perfect tie!']) : v === null ? L(['Relève-toi et réessaie !', 'Get up and try again!']) : L(['Presque !', 'So close!']);
    const P = gagne ? L([`${ec} de mieux ${/^[aeiouyhàâéèêëîïôûù]/i.test(n) ? 'qu’' : 'que '}${n}. Gagner, c’est bien ; encourager son ami, c’est encore mieux : renvoie-lui le défi !`, `${ec} better than ${n}. Winning is good; encouraging your friend is even better: send the challenge back!`]) : nul ? L([`Exactement comme ${n} ! Qui de vous deux va passer devant ?`, `Exactly like ${n}! Which of you will take the lead?`]) : v === null ? L([`${n} t’attend. Tu connais l’épreuve maintenant : elle sera identique.`, `${n} is waiting. You know the challenge now: it will be identical.`]) : L([`Il te manque ${ec} pour dépasser ${n}. L’épreuve reste la même : tu peux recommencer.`, `You are ${ec} short of ${n}. The challenge stays the same: you can try again.`]);
    const B = (id, t, or) => `<button class="big${or ? ' gold' : ''}" data-d="${id}">${t}</button>`, env = v !== null, box = ui.openModal(`<div class="dfv"><div class="${gagne ? 'on' : ''}"><small>${L(['Toi', 'You'])}</small><b>${moi}</b></div><i>${epr(d.a).icon}</i><div class="${!gagne && !nul ? 'on' : ''}"><small>${n}</small><b>${E.u(d.v)}</b></div></div><h2>${typo(T)}</h2><p>${typo(P)}</p>${prime ? `<p class="dfb"><b>${prime}</b></p>` : ''}<p class="dfe">${typo(L(VERSETS[gagne || nul ? 'gagne' : 'perdu']))}</p><div class="opts dfo">${env ? B('envoi', `📲 ${L([`Renvoyer le défi à ${n}`, `Send it back to ${n}`])}`, gagne || nul) : ''}${B('encore', `🔁 ${L(['Rejouer', 'Play again'])}`, !gagne && !nul)}${B('suite', S.started ? L(['Continuer', 'Continue']) : `🌍 ${L(['Découvrir Zion City', 'Discover Zion City'])}`)}</div>`, 'defi');
    return new Promise(res => box.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { const k = b.dataset.d; audio.sfx('tap'); if (k !== 'envoi') { ui.closeModal(); return res(k); } ui.closeModal(); await this.envoie({ a: d.a, c: d.c, g: d.g, v, h: r.h || '', t: r.t || '' }); res(await this.bilan(d, r)); }));
  },

  // ---------- lancer un défi ----------
  // après chaque épreuve réussie : le meilleur essai est gardé, et un bouton discret propose de défier un ami
  apres(a, A, r) {
    const E = EPR[a.id]; if (!E || !r || !r.ok || !(r.val >= E.b[0] && r.val <= E.b[1])) return; const N = NB(), e = { a: a.id, c: this.G.world.id, g: A.graine, v: r.val, h: r.h || '', t: r.t || '' }, b = N.best[a.id]; if (!b || !this.mieux(a.id, b.v, e.v)) N.best[a.id] = e; this.bouton(e);
  },
  bouton(e) {
    this.cache(); const b = document.createElement('button'); b.id = 'defi-btn'; b.innerHTML = `📲 ${L(['Défier un ami', 'Challenge a friend'])}<i></i>`; b.onclick = ev => { ev.stopPropagation(); this.cache(); if (!ui.busy && this.G.state === 'play') this.envoie(e); }; document.body.appendChild(b); this.bT = setTimeout(() => this.cache(), 9000);
  },
  cache() { clearTimeout(this.bT); const b = $('defi-btn'); if (b) b.remove(); },
  meilleur(id) { const b = NB().best[id]; return b && EPR[id] ? b : null; },
  bilanHTML() { const N = NB(); return `<div class="dfs"><i>📲</i><span><b>${L(['Défis entre amis', 'Friend challenges'])}</b><small>${L([`Réussis une épreuve, puis appuie sur 📲 : ton ami joue exactement la même, avec ton score à battre. Envoyés : ${N.env} · Relevés : ${N.pris} · Gagnés : ${N.gagne}`, `Complete an activity, then press 📲: your friend plays exactly the same one, with your score to beat. Sent: ${N.env} · Accepted: ${N.pris} · Won: ${N.gagne}`])}</small></span></div>`; },
  texte(e, mot, url) { const E = EPR[e.a], v = E.u(e.v), ville = L(CITIES[e.c].name); return L([`${epr(e.a).icon} Je te lance un défi ! Dans Zion City, à ${ville}, ${E.m(v)[0]}. Tu fais mieux ? 😄\n${MOTS[mot][0]}\n\n👉 Clique et joue tout de suite, c’est gratuit :\n${url}`, `${epr(e.a).icon} I challenge you! In Zion City, in ${ville}, ${E.m(v)[1]}. Can you do better? 😄\n${MOTS[mot][1]}\n\n👉 Tap and play right away, it’s free:\n${url}`]); },
  envoie(e) {
    let mot = 0; const box = ui.openModal(`<h2>📲 ${L(['Défier un ami', 'Challenge a friend'])}</h2><p class="dfb">${titre(e.a)} · ${esc(L(CITIES[e.c].name))} — <b>${EPR[e.a].u(e.v)}</b></p><label class="dfl">${L(['Ton prénom ou surnom', 'Your first name or nickname'])}<input id="df-nom" maxlength="16" autocomplete="off"></label><p class="dfl">${L(['Un mot d’encouragement pour ton ami', 'A word of encouragement for your friend'])}</p><div class="rtags">${MOTS.map((m, i) => `<button data-m="${i}">${esc(L(m))}</button>`).join('')}</div><p class="dfe">${typo(L(VERSETS.envoi))}</p><div class="opts dfo"><button class="big gold" data-e="wa">💬 WhatsApp</button>${navigator.share ? `<button class="big" data-e="sh">📤 ${L(['Autre application…', 'Another app…'])}</button>` : ''}<button class="big" data-e="cp">🔗 ${L(['Copier le message', 'Copy the message'])}</button><button class="big ghost" data-e="x">${L(['Fermer', 'Close'])}</button></div><p class="rnote">${L(['Ton ami jouera exactement la même épreuve, sans rien installer. Seul ton surnom est écrit dans le lien.', 'Your friend will play exactly the same challenge, with nothing to install. Only your nickname is written in the link.'])}</p>`, 'defi');
    const nom = box.querySelector('#df-nom'); nom.value = S.name || ''; nom.placeholder = L(['ex. : Akou', 'e.g. Akou']); const M = box.querySelectorAll('[data-m]'), choisit = i => { mot = i; M.forEach((b, j) => b.classList.toggle('on', j === i)); }; M.forEach(b => b.onclick = () => choisit(+b.dataset.m)); choisit(0);
    return new Promise(res => {
      const fin = () => { ui.closeModal(); if (this.G.input) this.G.input.clear(); res(); }, compte = () => { const N = NB(); N.env++; save(); pulse.note('d:envoi', 'Défi envoyé à un ami', true); if (this.G.daily) this.G.daily.trophy('ami'); };
      box.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => {
        const k = b.dataset.e; if (k === 'x') return fin(); const n = nomPropre(nom.value); if (!n) { nom.focus(); nom.classList.add('ko'); return; } nom.classList.remove('ko'); if (!S.name) S.name = n; const t = this.texte(e, mot, lien(e, n, mot));
        if (k === 'wa') { const w = window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); void w; compte(); fin(); }
        else if (k === 'sh') { try { await navigator.share({ text: t }); compte(); fin(); } catch (x) { /* partage annulé : la fenêtre reste ouverte */ } }
        else { let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (x) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (y) { /* refusé */ } a.remove(); } b.textContent = ok ? `✔ ${L(['Copié ! Colle-le dans ta discussion', 'Copied! Paste it in your chat'])}` : L(['Copie impossible ici', 'Cannot copy here']); if (ok && !b.dataset.ok) { b.dataset.ok = 1; compte(); } }
      });
    });
  },
};
