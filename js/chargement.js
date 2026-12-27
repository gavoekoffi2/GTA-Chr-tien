// Écran de chargement : grandes images du jeu (paysage ou portrait), lent mouvement de caméra, versets et conseils qui se relaient.
import { S, L } from './state.js';
import { VERSES } from './content.js';
const $ = id => document.getElementById(id), DUREE = 7000, CLES = ['mt5_16', 'jos1_9', 'ps119_105', 'rm12_21', 'es41_10', 'ph4_13', 'ga6_9', 'mt11_28', 'ps23_1', 'ps133_1', 'mt25_40', 'ph4_6'];
const CONSEILS = [
  ['La conduite douce paie : 5 km sans choc, et tes clients te font davantage confiance.', 'Smooth driving pays: 5 km without a bump, and your customers trust you more.'],
  ['Va sur la plage et monte dans une pirogue : la mer a deux histoires à te raconter.', 'Go to the beach and board a pirogue: the sea has two stories to tell you.'],
  ['Au stade, tente les tirs au but, puis envoie ton score en défi à un ami.', 'At the stadium, try the penalty shoot-out, then challenge a friend with your score.'],
  ['« Mon arbre » grandit avec tes actes : amour, joie, paix, patience… Regarde quel fruit pousse.', '“My tree” grows with what you do: love, joy, peace, patience… See which fruit is growing.'],
  ['Chante avec la chorale : touche les notes en rythme, devant tout le quartier.', 'Sing with the choir: hit the notes in rhythm, in front of the whole neighbourhood.'],
  ['Véhicule propre, clients contents : passe au lavage, tes pourboires augmentent.', 'Clean ride, happy customers: stop at the car wash and your tips go up.'],
  ['Monte en grade pour ouvrir Cotonou, Accra, Abidjan, Lagos, Paris et Londres.', 'Rank up to open Cotonou, Accra, Abidjan, Lagos, Paris and London.'],
  ['Un ami peut rouler avec toi : « deux valent mieux qu’un ». Garde une place derrière.', 'A friend can ride with you: “two are better than one”. Keep a seat free.'],
  ['Au garage, repeins ta moto, change le klaxon, règle le moteur : elle te ressemblera.', 'At the garage, repaint your bike, change the horn, tune the engine: make it yours.'],
];
const mele = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const chargement = {
  init() {
    this.el = $('loading'); this.art = $('ld-art'); this.mot = $('ld-mot'); if (!this.art || !this.mot) return; this.n = +this.art.dataset.n || 1; this.i = +this.art.dataset.i || 0; this.file = []; const eco = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || '')); this.seule = !!eco;
    new MutationObserver(() => this.voit()).observe(this.el, { attributes: true, attributeFilter: ['class'] }); this.voit();
  },
  voit() { const v = !this.el.classList.contains('hidden'); if (v === this.vu) return; this.vu = v; clearInterval(this.t); if (v) { if (this.deja) this.image(); this.deja = true; this.texte(); this.t = setInterval(() => { this.texte(); this.image(); }, DUREE); } },
  // image suivante : on attend qu'elle soit entièrement reçue avant de la fondre par-dessus
  image() {
    if (this.seule || this.n < 2) return; const k = this.i = (this.i + 1) % this.n, f = `assets/ecran/${innerWidth < innerHeight ? 'p' : 'l'}${k}.webp`, im = new Image(); im.decoding = 'async';
    im.onload = () => { const d = document.createElement('i'); d.style.backgroundImage = `url(${f})`; d.className = 'm' + k % 3; this.art.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('vu'))); setTimeout(() => { while (this.art.children.length > 1) this.art.firstChild.remove(); }, 1600); }; im.src = f; try { localStorage.setItem('zion-ecran', k); } catch (e) { /* stockage fermé */ }
  },
  // en alternance : un verset, un conseil
  texte() {
    if (!this.file.length) { const c = mele(CONSEILS.slice()), v = mele(CLES.filter(k => VERSES[k])); for (let i = 0; i < v.length; i++) { this.file.push(['v', v[i]]); if (c[i]) this.file.push(['c', c[i]]); } }
    const [t, q] = this.file.shift(), m = this.mot; m.classList.remove('vu'); setTimeout(() => { m.innerHTML = t === 'v' ? '<q></q><cite></cite>' : '<b></b><span></span>'; if (t === 'v') { m.firstChild.textContent = L(VERSES[q].text).replace(/[;:,]\s*$/, '').replace(/'/g, '’'); m.lastChild.textContent = L(VERSES[q].ref); } else { m.firstChild.textContent = L(['Le savais-tu ?', 'Did you know?']); m.lastChild.textContent = L(q); } m.classList.add('vu'); }, m.innerHTML ? 420 : 0);
  },
};
