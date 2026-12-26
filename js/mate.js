// Le compagnon de route : Élie ou Grâce. « Deux valent mieux qu'un… car, s'ils tombent, l'un relève son compagnon. » (Ecclésiaste 4:9-10)
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { bubble } from './bubble.js';
import { createCharacter, CHARACTERS, applyOutfit } from './characters.js';

const LINES = {
  morning: [['Bien dormi ? Aujourd’hui, on bénit quelqu’un !', 'Slept well? Today we bless somebody!'], ['Tu as pris le temps de prier ce matin ?', 'Did you take time to pray this morning?'], ['L’odeur du pain chaud… j’ai déjà faim.', 'The smell of warm bread… I’m hungry already.']],
  day: [['Il fait chaud ! On prend l’ombre deux minutes ?', 'It’s hot! Shall we rest in the shade?'], ['Regarde autour de toi : qui a besoin d’aide ?', 'Look around you: who needs help?'], ['Ma grand-mère disait : un sourire ne coûte rien.', 'My grandmother used to say: a smile costs nothing.'], ['Tu sais ce que j’aime ici ? Tout le monde se salue.', 'You know what I love here? Everybody greets everybody.']],
  evening: [['J’adore cette lumière du soir…', 'I love this evening light…'], ['On passe au culte ce soir ?', 'Shall we go to the evening service?'], ['Merci pour cette journée, mon ami(e).', 'Thank you for this day, my friend.']],
  night: [['Reste sur les rues éclairées.', 'Stay on the lit streets.'], ['Regarde les étoiles : « Les cieux racontent la gloire de Dieu. »', 'Look at the stars: “The heavens declare the glory of God.”'], ['Demain on recommence. Repose-toi un peu aussi.', 'We start again tomorrow. Get some rest too.']],
  rain: [['Vite, à l’abri ! … Ou alors on danse ?', 'Quick, take cover! … Or shall we dance?'], ['La pluie, c’est une bénédiction pour les champs.', 'Rain is a blessing for the fields.']],
  ride: [['Doucement dans les virages !', 'Easy on the bends!'], ['Le vent dans la figure… la liberté !', 'Wind in the face… freedom!'], ['Tu conduis mieux qu’avant, je dois l’avouer.', 'You ride better than before, I must admit.']],
  low: [['On n’a plus d’étoiles… Et si on aidait quelqu’un ?', 'We’re out of stars… How about helping someone?']],
};
const HEART = [ // confidences : une par palier d'amitié
  [['Avant, je volais au marché. Un jour, une vendeuse m’a rattrapé… et elle m’a donné à manger. C’est elle qui m’a parlé de Jésus.', 'I used to steal at the market. One day a seller caught me… and gave me food. She is the one who told me about Jesus.'], ['Qu’est-ce que tu lui répondrais ?', 'What do you reply?'], [['« Dieu avait déjà les yeux sur toi. »', '“God already had his eyes on you.”'], 1], [['« J’aimerais la rencontrer. »', '“I would love to meet her.”'], 1], [['« Ah bon. »', '“Oh, right.”'], 0]],
  [['Mon père ne me parle plus depuis que je vais à l’église. J’ai pensé tout arrêter.', 'My father stopped talking to me when I started going to church. I thought of giving it all up.'], ['Tu lui dis…', 'You say…'], [['« On va prier pour ton père, maintenant. »', '“Let’s pray for your father, right now.”'], 2], [['« Honore-le quand même : appelle-le ce soir. »', '“Honour him all the same: call him tonight.”'], 1], [['« Laisse tomber ton père. »', '“Forget about your father.”'], 0]],
  [['Il m’a rappelé ! Mon père. Il a dit : « Ta nouvelle façon de vivre me fait réfléchir. » Je voulais que tu sois le premier à le savoir.', 'He called me back! My father. He said: “Your new way of living makes me think.” I wanted you to be the first to know.'], ['Tu réponds…', 'You reply…'], [['« Gloire à Dieu ! »', '“Glory to God!”'], 1], [['« Invite-le dimanche, je lui garderai une place. »', '“Invite him on Sunday, I’ll keep him a seat.”'], 2]],
  [['Si un jour je flanche, tu viendras me chercher ?', 'If one day I stumble, will you come and get me?'], ['Tu réponds…', 'You reply…'], [['« Toujours. Et toi, tu viendras pour moi. »', '“Always. And you will come for me.”'], 2], [['« Jésus viendra, et il m’enverra. »', '“Jesus will, and he will send me.”'], 2]],
];

export class Mate {
  constructor(G) { this.G = G; this.ch = null; this.dead = false; this.t = 0; this.talkT = 18; this.p = new THREE.Vector3(); this.riding = null; }
  get who() { const f = CHARACTERS[S.char].g === 'f'; return f ? { id: 'esi', name: ['Grâce', 'Grace'], g: 'f' } : { id: 'jeune', name: ['Élie', 'Elijah'], g: 'm' }; }
  get name() { return L(this.who.name); }
  get met() { return !!(S.mate && S.mate.met); }
  async setup() { if (!S.mate) S.mate = { met: false, on: true, f: 0, h: 0, d: 0 }; if (this.met && S.mate.on) await this.spawn(); }
  async spawn() {
    if (this.ch || this.loading) return; this.loading = true; const w = this.who; let id = w.id; if (id === S.char) id = w.g === 'f' ? 'sena' : 'edem';
    const ch = await createCharacter(id); try { await applyOutfit(ch, w.g === 'f' ? 9 : 4, 0, 1024); } catch (e) { /* tenue d'origine */ } this.loading = false; if (this.dead || this.ch) { ch.dispose(); return; }
    this.ch = ch; const pp = this.G.player.pos, f = this.G.world.freeNear(pp.x + 1.6, pp.z + 1.2, 0.5); this.p.set(f.x, this.G.world.groundY(f.x, f.z), f.z); ch.root.position.copy(this.p); this.G.scene.add(ch.root); ch.play('idle_neutral_01', 0);
  }
  remove() { if (this.ch) { if (this.riding) this.unseat(); this.ch.dispose(); this.ch = null; } }
  near() { return !!(this.ch && S.mate.on && (this.riding || this.p.distanceTo(this.G.player.pos) < 14)); }
  // première rencontre, peu après le début de l'aventure
  async meet() {
    const G = this.G; if (this.met || this.meeting) return; this.meeting = true; await this.spawn(); if (!this.ch || G.missions.active || G.act.active || G.jobs.shift || G.eco.ride || ui.busy || G.cinema.active) { this.meeting = false; return; } S.mate.met = true; const pp = G.player.pos, n = this.name; this.face(pp);
    await ui.say(n, L([`Hé, attends ! C’est toi, ${S.name || 'le nouveau'} ? Moi c’est ${n}. On m’a parlé de toi à l’église.`, `Hey, wait! Are you ${S.name || 'the new one'}? I’m ${n}. They told me about you at church.`]));
    await ui.say(n, L(['Cette ville a besoin de lumière. À deux, on ira plus loin : je marche avec toi, je monte derrière sur ta moto, et je te dis quand tu conduis mal !', 'This city needs light. Together we will go further: I walk with you, I ride behind you, and I tell you when you drive badly!']));
    ui.toast(L([`🤝 ${n} t’accompagne : +25 % de Lumière à ses côtés. « Deux valent mieux qu’un. » — Ecclésiaste 4:9`, `🤝 ${n} walks with you: +25% Light at their side. “Two are better than one.” — Ecclesiastes 4:9`]), true, 8000); audio.sfx('win'); this.meeting = false; save();
  }
  face(q) { this.ch.root.rotation.y = Math.atan2(q.x - this.p.x, q.z - this.p.z); }
  seat(v) { this.riding = v; v.seat(this.ch, 1, false); }
  unseat() { const ch = this.ch, v = this.riding; this.riding = null; ch.pose = null; this.G.scene.add(ch.root); const pp = this.G.player.pos, c = Math.cos(v.heading), n = Math.sin(v.heading), k = v.radius + 0.9, at = [[-c * k, n * k], [-n * k * 1.4, -c * k * 1.4], [n * k * 1.4, c * k * 1.4], [c * k, -n * k]].map(([x, z]) => ({ x: v.pos.x + x, z: v.pos.z + z })).find(q => this.G.world.free(q.x, q.z, 0.4) && Math.hypot(q.x - pp.x, q.z - pp.z) > 1), f = at || this.G.world.freeNear(v.pos.x - c * k, v.pos.z + n * k, 0.4); this.p.set(f.x, this.G.world.groundY(f.x, f.z), f.z); ch.root.position.copy(this.p); ch.root.rotation.set(0, v.heading, 0); ch.root.visible = true; ch.currentName = null; ch.play('idle_neutral_01', 0); }
  toggle() { S.mate.on = !S.mate.on; if (S.mate.on) this.spawn(); else this.remove(); save(); }
  nearby() { const G = this.G; if (!this.ch || this.riding || G.player.vehicle || this.p.distanceTo(G.player.pos) > 2.1 || this.cool > 0) return null; return { prompt: L([`Parler avec ${this.name}`, `Talk with ${this.name}`]), act: () => this.talk() }; }
  async talk() {
    const M = S.mate, n = this.name, G = this.G, lvl = Math.min(HEART.length, Math.floor(M.f / 6)); this.busy = true; this.cool = 6; this.face(G.player.pos); this.ch.play('gestic_talk_neutral_01', 0.3); const day = S.work ? S.work.day : 0;
    if (M.h < lvl) { const h = HEART[M.h]; M.h++; await ui.say(n, L(h[0])); const o = h.slice(2), k = await ui.choose(n, L(h[1]), o.map(q => L(q[0]))); const g = o[k][1]; if (M.h === 2 && k === 0) await ui.pray(L([['Seigneur, touche le cœur de ce père.', 'Que la douceur de son enfant parle plus fort que les mots.', 'Réunis cette famille. Amen.'], ['Lord, touch this father’s heart.', 'Let his child’s gentleness speak louder than words.', 'Bring this family together. Amen.']])); if (g) { M.f += g; G.reward({ love: 2 * g }); } save(); }
    else { const k = await ui.choose(n, L(['On fait quoi maintenant ?', 'What do we do now?']), [L(['Prions ensemble', 'Let’s pray together']), L(['Où aller pour apporter de la lumière ?', 'Where should we bring light?']), L(['Raconte-moi une blague', 'Tell me a joke'])]);
      if (k === 0) { if (M.d !== day) { M.d = day; M.f += 2; await ui.pray(L([['Père, merci pour l’amitié.', 'Garde nos pas et ouvre nos yeux sur ceux qui souffrent.', 'Que cette ville te voie à travers nous. Amen.'], ['Father, thank you for friendship.', 'Guard our steps and open our eyes to those who suffer.', 'May this city see you through us. Amen.']])); G.reward({ faith: 3, love: 1 }); } else await ui.say(n, L(['On a déjà prié ensemble aujourd’hui. Maintenant, mettons-le en pratique !', 'We already prayed together today. Now let’s live it out!'])); }
      else if (k === 1) { const li = G.light, v = li.val; let i = 0; v.forEach((q, j) => { if (q < v[i]) i = j; }); const d = li.list[i]; await ui.say(n, L([`${li.name(i)} : seulement ${Math.round(v[i])} % de lumière. Je t’indique la route.`, `${li.name(i)}: only ${Math.round(v[i])}% light. I’ll show you the way.`])); G.gpsTarget = { x: d.x, z: d.z, label: '☀ ' + li.name(i) }; }
      else { await ui.say(n, L([['Pourquoi Noé n’a presque pas pêché sur l’arche ? … Il n’avait que deux vers !', 'Quel est le sport préféré de Zachée ? … L’escalade !', 'Mon zémidjan m’a dit : « Accroche-toi ! » J’ai répondu : « Je m’accroche à la Parole. » Il a accéléré…'], ['Why did Noah hardly fish on the ark? … He only had two worms!', 'What is Zacchaeus’ favourite sport? … Climbing!', 'My moto-taxi driver said: “Hold on!” I said: “I hold on to the Word.” He sped up…']])[Math.random() * 3 | 0]); M.f += 0.5; } }
    this.busy = false; save();
  }
  comment(k) { const l = LINES[k]; if (!this.ch || !l || ui.busy) return; const t = L(l[Math.random() * l.length | 0]); bubble(this.riding ? this.G.player.pos : this.p, `${this.name} : ${t}`, 4.6, 'gold'); if (this.ch.vis) this.ch.vis.dit(t); }
  update(dt, playing) {
    const G = this.G, pl = G.player, w = G.world; this.t += dt; if (this.cool > 0) this.cool -= dt; if (!this.ch) return; const ch = this.ch, v = pl.vehicle;
    if (v && !pl.passenger && !(G.eco.job && G.eco.job.state === 'carry') && !G.jobs.shift) { if (!this.riding && this.p.distanceTo(pl.pos) < 30 && v.type !== 'bus' && !(v.mer && G.mer && G.mer.recit)) this.seat(v); } else if (this.riding && this.riding !== v) this.unseat(); else if (this.riding && (G.jobs.shift || (G.eco.job && G.eco.job.state === 'carry'))) this.unseat();
    if (this.riding) { this.p.copy(v.pos); ch.update(dt); }
    else if (v) { ch.root.visible = this.p.distanceTo(pl.pos) < 70; ch.play('idle_neutral_01', 0.3); if (ch.root.visible) ch.update(dt); }
    else {
      const pp = pl.pos, bx = pp.x - Math.sin(pl.heading) * 0.2 + Math.cos(pl.heading) * 1.4, bz = pp.z - Math.cos(pl.heading) * 0.2 - Math.sin(pl.heading) * 1.4, d = Math.hypot(pp.x - this.p.x, pp.z - this.p.z), dx = bx - this.p.x, dz = bz - this.p.z, l = Math.hypot(dx, dz); ch.root.visible = !this.cache; if (this.cache) return;
      if (d > 45) { const f = w.freeNear(pp.x - Math.sin(pl.heading) * 4, pp.z - Math.cos(pl.heading) * 4, 0.5); this.p.x = f.x; this.p.z = f.z; }
      else if (!this.busy && ((d > 2.6 && l > 0.5) || (pl.speed > 0.5 && l > 0.35))) { const sp = d > 7 ? 6 : pl.running ? 5.3 : d > 4 ? 3.4 : Math.min(1.95, 0.7 + l); this.p.x += dx / l * sp * dt; this.p.z += dz / l * sp * dt; w.resolve(this.p, 0.32); let h = Math.atan2(dx, dz) - ch.root.rotation.y; while (h > Math.PI) h -= 6.2832; while (h < -Math.PI) h += 6.2832; ch.root.rotation.y += h * Math.min(1, dt * 9); ch.play(sp > 3 ? 'run_neutral' : 'walk_neutral', 0.2, sp > 3 ? sp / 3.2 : Math.max(0.7, sp / 1.35)); }
      else if (!this.busy) { ch.play(G.player.override === 'dancing_neutral' ? 'dancing_neutral' : this.t % 24 < 6 ? 'idle_look_around_01' : 'idle_neutral_01', 0.35); if (d < 4 && pl.speed < 0.2) { let h = Math.atan2(pp.x - this.p.x, pp.z - this.p.z) + 0.5 - ch.root.rotation.y; while (h > Math.PI) h -= 6.2832; while (h < -Math.PI) h += 6.2832; ch.root.rotation.y += h * Math.min(1, dt * 2); } }
      if (d < 0.75) { const a = d > 0.02 ? Math.atan2(this.p.x - pp.x, this.p.z - pp.z) : pl.heading + 1.57; this.p.x += Math.sin(a) * dt * 1.4; this.p.z += Math.cos(a) * dt * 1.4; w.resolve(this.p, 0.32); }
      this.p.y = w.groundY(this.p.x, this.p.z); ch.root.position.copy(this.p); ch.update(dt);
    }
    if (!playing || ui.busy) return; this.talkT -= dt; if (this.talkT <= 0 && this.near()) { this.talkT = 34 + Math.random() * 30; const k = G.weather.rain > 0.4 ? 'rain' : this.riding ? 'ride' : S.stars < 0.4 && Math.random() < 0.4 ? 'low' : G.jobs.hour(); this.comment(k); S.mate.f += 0.15; }
  }
  dispose() { this.dead = true; this.remove(); }
}
