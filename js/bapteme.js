// Le baptême dans la mer, au lever du soleil, l'Église en blanc sur le sable (Romains 6:4).
// Joué par la mission « Le baptême » quand la ville a une plage ; sinon la mission garde sa forme simple.
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { weather } from './fx.js';
import { foule } from './foule.js';
import { SCENES } from './content.js';
import { applyOutfit } from './characters.js';
import { EMBRUN } from './pirogue.js';
import { profil } from './eau.js';

const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ease = t => t * t * (3 - 2 * t), fr = x => x - Math.floor(x), tour = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random, V = () => new THREE.Vector3();
const FOND = 8.6; // à cette distance du bord, l'eau arrive à la taille

SCENES.bapteme = async (m, { p, a, b }) => {
  const G = window.G, w = G.world, M = G.mer, E = w.eau, pl = G.player, me = pl.ch, ME = 'me'; if (!w.shore || !M || !M.pret || !E || !me) return false;
  const x0 = w.pois.beach.x + 1, zs = w.shoreZ(x0), z1 = zs + FOND, sol = profil(FOND), figs = [], av = { sil: M.sil.actif, locked: weather.locked, lent: G.lent, amis: [a, b].map(s => [s, s.ch.root.position.clone(), s.ch.root.rotation.y]) };
  const P = { u: 0, g: 0, h: 0, ht: 0, hp: 0, dans: false, marche: 0, gouttes: 0 }; let fini = false, voile = null;
  // ---- les corps : à chaque image, on replace les deux personnages dans l'eau
  const c1 = V(), l1 = V(), r1 = V(), l2 = V(), r2 = V(), t1 = V(), U = V();
  const croise = { lean: 0, get head() { return -0.12 * P.u; }, hands(F, left) { // mains croisées sur la poitrine
    const H = me.hipScale; U.crossVectors(F, left); me.bone('Bip01_Spine1').getWorldPosition(c1); c1.addScaledVector(U, 0.12 * H);
    me.bone('Bip01_L_Hand').getWorldPosition(l1); me.bone('Bip01_R_Hand').getWorldPosition(r1);
    l1.lerp(t1.copy(c1).addScaledVector(F, 0.19 * H).addScaledVector(left, -0.07 * H).addScaledVector(U, 0.05), P.g); r1.lerp(t1.copy(c1).addScaledVector(F, 0.225 * H).addScaledVector(left, 0.07 * H).addScaledVector(U, 0.01), P.g); return [l1, r1]; } };
  let tl = 0; const leve = { get head() { return -0.34 * ease(tl); }, get lean() { return -0.1 * ease(tl); }, hands(F, left) { // les bras levés vers la lumière
    const H = me.hipScale, e = ease(tl); U.crossVectors(F, left); me.bone('Bip01_Neck').getWorldPosition(c1); me.bone('Bip01_L_Hand').getWorldPosition(l1); me.bone('Bip01_R_Hand').getWorldPosition(r1);
    l1.lerp(t1.copy(c1).addScaledVector(U, 0.5 * H).addScaledVector(left, 0.4 * H).addScaledVector(F, 0.1), e); r1.lerp(t1.copy(c1).addScaledVector(U, 0.5 * H).addScaledVector(left, -0.4 * H).addScaledVector(F, 0.1), e); return [l1, r1]; } };
  const soutien = { get lean() { return P.g * 0.1 + P.u * 0.62; }, get head() { return P.g * 0.22 + P.u * 0.1; }, hands(F, left) { // une main dans le dos, l'autre sur les mains croisées
    const ch = p.ch, H = me.hipScale, h = me.root.rotation.y, fx = Math.sin(h) * Math.cos(P.u * 1.3), fy = Math.sin(P.u * 1.3), fz = Math.cos(h) * Math.cos(P.u * 1.3); me.bone('Bip01_Spine1').getWorldPosition(c1);
    ch.bone('Bip01_L_Hand').getWorldPosition(l2); ch.bone('Bip01_R_Hand').getWorldPosition(r2);
    l2.lerp(t1.set(c1.x + fx * 0.27 * H, c1.y + 0.1 * H + fy * 0.27 * H, c1.z + fz * 0.27 * H - 0.05), P.g); r2.lerp(t1.set(c1.x - fx * 0.13 * H, c1.y + 0.16 * H - fy * 0.13 * H, c1.z - fz * 0.13 * H - 0.12), P.g); return [l2, r2]; } };
  const pose = dt => {
    if (!P.dans) return; const r = me.root, q = p.ch.root, k = Math.min(1, dt * 5); P.h += tour(P.ht - P.h) * k;
    if (P.marche) { // ils sortent de l'eau, côte à côte
      const v = 1.15 * dt; P.z = Math.max(P.zf, P.z - v); for (const [ch, x, dz] of [[me, x0 + 0.42, 0], [p.ch, x0 - 0.5, 0.25]]) { const z = P.z + dz, y = w.groundY(x, z), eau = E.h(x, z); ch.root.position.set(x, y, z); ch.root.rotation.set(0, Math.PI, 0); if (P.z > P.zf && eau > y + 0.06 && R() < dt * 7) { M.sil.pousse(x, z, 0.7, 0.03, 0.5); M.eclat(x, z - 0.2, 2, 0.7); } ch.play(P.z > P.zf ? 'walk_neutral' : ch === me ? 'cheer_01' : 'claphands_01', 0.3, P.z > P.zf ? 0.85 : 1); }
      pl.heading = Math.PI; return;
    }
    const e = P.u; r.rotation.order = 'YXZ'; r.rotation.set(-e * 1.38, P.h, 0); r.position.set(x0 + Math.sin(P.h) * e * 0.5, sol + e * 0.2, z1 + Math.cos(P.h) * e * 0.5); q.position.set(x0 - 0.1 * (1 - P.g) - 0.16 * P.g, sol - e * 0.2, z1 - mix(0.95, 0.6, P.g)); if (P.g > 0) q.rotation.y = 0.18 * P.g; pl.heading = P.h;
    if (P.gouttes > 0) { P.gouttes -= dt; const X = G.route && G.route.fx; if (X) for (let i = 0; i < 3; i++) if (R() < clamp(P.gouttes, 0.12, 0.9)) { me.bone(['Bip01_Head', 'Bip01_L_Forearm', 'Bip01_R_Forearm', 'Bip01_Spine1'][R() * 4 | 0]).getWorldPosition(t1); X.souffle(t1.x, t1.y, t1.z, EMBRUN, { go: true, vx: (R() - 0.5) * 0.5, vz: (R() - 0.5) * 0.5, vy: 0.1, s: 0.035 + R() * 0.03, gr: 0.8, m: 0.55, a: 0.6, g: 8 }); } }
  };
  const boucle = M.until(dt => { pose(dt); return fini; }).catch(() => {}), sleep = s => M.sleep(s);
  const eglise = (n, clips) => { // l'Église, en blanc, en demi-cercle au bord de l'eau
    if (!foule.ready) return; const vus = []; for (let i = 0; i < n; i++) { const s = (i / (n - 1) - 0.5) * 2, rg = i % 3, x = x0 + s * 8.6 + (fr(i * 0.618) - 0.5) * 0.7, z = zs - 1.3 - rg * 1.15 + s * s * 2.4 - fr(i * 0.377) * 0.5; if (!w.free(x, z, 0.3) || (Math.abs(x - x0) < 1.3 && rg < 2)) continue; let l; for (let k = 0; k < 9; k++) { l = foule.pick(R, i % 5 === 2 ? 'k' : i % 2 ? 'f' : 'm', false); if (!vus.includes(l)) break; } vus.push(l); if (vus.length > 6) vus.shift(); figs.push(foule.add({ look: l, clip: clips[i % clips.length], x, y: w.groundY(x, z), z, h: Math.atan2(x0 - x, z1 - z) + (R() - 0.5) * 0.2, hue: i % 7 === 3 ? undefined : 2 })); }
  };
  const chante = clips => figs.forEach((f, i) => { f.clip = clips[i % clips.length]; });
  try {
    await ui.fade(true); await applyOutfit(me, 1, 4); await applyOutfit(p.ch, 1, 4); await applyOutfit(a.ch, 1, 4); await applyOutfit(b.ch, 1, 4);
    weather.locked = true; weather.set('clear', 9999, true); weather.cloud = 0.3; G.tod = 0.176; G.lent = 0.06; E.calme = 0.32; G.forceSky(); M.sil.actif = true; pl.fige = pl.tenu = true; P.dans = true; P.ht = P.h = Math.PI; p.ch.root.rotation.y = 0;
    M.q = { x: x0 - 11, z: zs + 21, h: 1.9 }; M.b.place(M.q.x, M.q.z, 1.9); eglise(G.quality === 'low' ? 17 : 30, ['clap', 'listen', 'idle', 'breathe']); [a, b].forEach((s, i) => { const x = x0 + (i ? 1.75 : -1.75), z = zs - 0.8; s.ch.root.position.set(x, w.groundY(x, z), z); s.ch.root.rotation.y = 0; s.ch.play('claphands_01', 0); });
    pose(0); await sleep(1.1); audio.playOnce('amazing_grace'); audio.duck = false; await ui.fade(false); await m.wait(0);
    await G.cinema.play([
      { d: 7, title: L(['LE BAPTÊME', 'BAPTISM']), sub: L(['Plage de Lomé, au lever du soleil', 'Lomé beach, at sunrise']), fn: (t, c) => { const u = ease(t), x = x0 - mix(17, 8.5, u), z = z1 + mix(5.2, 2.6, u); c.position.set(x, Math.max(E.h(x, z) + 0.45, mix(0.15, 0.05, u)), z); c.lookAt(x0 + 3, mix(0.5, 0.1, u), z1 - mix(3.2, 1.4, u)); } },
      { d: 5, line: L(['« Repentez-vous, et que chacun de vous soit baptisé au nom de Jésus-Christ. » — Actes 2:38', '“Repent, and be baptized every one of you in the name of Jesus Christ.” — Acts 2:38']), fn: (t, c) => { const u = ease(t); c.position.set(x0 + mix(5.5, 3.4, u), mix(1.7, 1.45, u), zs - mix(7.4, 6.6, u)); c.lookAt(x0 - 0.3, -0.2, z1); } },
    ]); await m.wait(0);
    P.ht = Math.PI + 0.05; await m.say(p, [`${m.P}, crois-tu que Jésus-Christ est le Fils de Dieu, mort et ressuscité pour toi ?`, `${m.P}, do you believe that Jesus Christ is the Son of God, who died and rose again for you?`]);
    for (;;) {
      const k = await ui.choose(S.name || L(['Moi', 'Me']), L(['Toute l’Église attend ta réponse…', 'The whole church awaits your answer…']), [L(['« Oui. Je le crois de tout mon cœur. »', '“Yes. I believe it with all my heart.”']), L(['« J’ai peur de ne pas être à la hauteur. »', '“I am afraid of not being good enough.”'])]); await m.wait(0); if (k === 0) break;
      await m.say(p, ['Personne ne l’est. C’est pour ça qu’Il est venu. On n’entre pas dans l’eau parce qu’on est parfait : on y entre parce qu’on est aimé.', 'Nobody is. That is why He came. We do not enter the water because we are perfect: we enter it because we are loved.']);
    }
    await m.say(p, ['Renonces-tu au mal et à tes anciennes voies, pour marcher avec Lui ?', 'Do you turn away from evil and from your old ways, to walk with Him?']); await m.say(ME, ['Oui, avec l’aide de Dieu.', 'Yes, with God’s help.']);
    // ---- plongé…
    p.ch.play('idle_neutral_01', 0.3); me.play('idle_neutral_01', 0.3); me.pose = croise; p.ch.pose = soutien; P.ht = Math.PI / 2; let t0 = 0, sous = false; chante(['listen', 'idle', 'breathe']);
    const nappe = () => { voile = document.createElement('div'); voile.id = 'sousleau'; voile.innerHTML = `<i></i><i></i><i></i><b>${L(['Enseveli avec Lui…', 'Buried with Him…'])}</b>${Array.from({ length: 16 }, (_, i) => `<u style="left:${8 + fr(i * 0.618) * 84}%;width:${6 + fr(i * 0.377) * 16}px;animation-delay:${(fr(i * 0.271) * 1.3).toFixed(2)}s"></u>`).join('')}`; document.body.appendChild(voile); void voile.offsetWidth; voile.className = 'on'; };
    await G.cinema.play([
      { d: 6.4, line: L(['« Sur la confession de ta foi, je te baptise au nom du Père, du Fils et du Saint-Esprit. »', '“Upon the confession of your faith, I baptise you in the name of the Father, and of the Son, and of the Holy Ghost.”']), start: () => { if (p.ch.vis) { p.ch.vis.dit(L(['Sur la confession de ta foi, je te baptise au nom du Père, du Fils et du Saint-Esprit', 'Upon the confession of your faith, I baptise you in the name of the Father, and of the Son, and of the Holy Ghost'])); p.ch.vis.regarde(me, 6); } }, fn: (t, c) => {
        const u = ease(t); P.g = ease(clamp(t / 0.2, 0, 1)); if (me.vis && t > 0.66) me.vis.yeux = 1; P.u = clamp((t - 0.82) / 0.17, 0, 1); P.u *= P.u; if (P.u > 0.55 && !sous) { sous = true; const x = x0 - 0.7; M.eclat(x, z1, 34, 1.7); M.eclat(x + 0.7, z1, 20, 1.3); M.sil.pousse(x, z1, 1.6, -0.3, 1); audio.splash(); audio.noise(0, 0.5, 0.5, 1200, 180); }
        c.position.set(x0 + mix(1.5, 0.35, u), mix(0.02, -0.2, u), z1 + mix(3.3, 2.25, u)); c.lookAt(x0 - 0.12 * P.g - P.u * 0.35, mix(-0.4, -0.56, u), z1 - 0.2); } },
    ], false); nappe(); audio.duck = true; for (const t of [0.1, 0.42, 1.15, 1.47]) audio.noise(t, 0.2, 0.75, 95, 42); audio.noise(0, 2.4, 0.35, 260, 120); await sleep(2.3);
    // ---- … relevé !
    P.dansLair = false; t0 = 0; voile.className = 'on jour'; const vo = voile; voile = null; setTimeout(() => vo.remove(), 1500); audio.splash(); audio.noise(0, 0.6, 0.7, 700, 3200, 'bandpass'); audio.duck = false; if (audio.bell) for (let i = 0; i < 4; i++) audio.bell([523, 659, 784, 1047][i], 0.25 + i * 0.22, 0.16); G.tod = 0.183; G.forceSky(); chante(['cheer', 'clap', 'dance', 'cheer', 'clap']); let haut = false, joie = false;
    await G.cinema.play([
      { d: 7.5, title: L(['NOUVELLE VIE', 'NEW LIFE']), sub: L(['« Christ est ressuscité… de même nous aussi nous marchions en nouveauté de vie. » — Romains 6:4', '“Even so we also should walk in newness of life.” — Romans 6:4']), fn: (t, c) => {
        P.u = 1 - ease(clamp(t / 0.15, 0, 1)); P.g = 1 - ease(clamp((t - 0.24) / 0.1, 0, 1)); if (t > 0.03 && !haut) { haut = true; P.gouttes = 4.5; M.eclat(x0 - 0.5, z1, 40, 2.1); M.eclat(x0 - 0.2, z1 + 0.2, 26, 1.5); M.sil.pousse(x0 - 0.4, z1, 1.5, 0.25, 1); }
        if (t > 0.2 && me.vis && me.vis.yeux) { me.vis.yeux = undefined; for (const c of [me, p.ch, a.ch, b.ch]) if (c.vis) c.vis.sourire(22, 1); }
        if (t > 0.34 && !joie) { joie = true; me.pose = leve; p.ch.pose = null; me.play('idle_breathe_01', 0.4); p.ch.play('claphands_01', 0.4); }
        if (joie) tl = clamp((t - 0.34) / 0.22, 0, 1);
        const u = ease(t), A = -Math.PI / 2 + 0.55 - u * 0.95, r = mix(1.95, 3.1, u), x = x0 + Math.sin(A) * r, z = z1 + Math.cos(A) * r; c.position.set(x, Math.max(E.h(x, z) + 0.26, mix(-0.7, -0.35, u)), z); c.lookAt(x0 + 0.1, mix(-0.42, -0.18, u), z1 - 0.12); } },
      { d: 6, line: L(['Sur la plage, toute l’Église se met à chanter.', 'On the beach, the whole church begins to sing.']), fn: (t, c) => { const u = ease(t); c.position.set(x0 - mix(9, 5, u), mix(4.4, 2.5, u), zs - mix(11, 8.4, u)); c.lookAt(x0 + 0.5, mix(-0.4, 0, u), z1); } },
      { d: 6.4, start: () => { me.pose = p.ch.pose = null; P.u = P.g = 0; P.z = z1; P.zf = zs - 1.4; P.marche = 1; for (const f of figs) if (Math.abs(f.x - x0) < 2.3) f.x += f.x < x0 ? -1.4 : 1.4; }, fn: (t, c) => { const u = ease(t); c.position.set(x0 + mix(2.6, 1.7, u), mix(1.0, 1.45, u), P.z - mix(4.6, 3.6, u)); c.lookAt(x0 - 0.05, w.groundY(x0, P.z) + mix(1.2, 1.05, u), P.z); } },
    ], false); await m.wait(0);
    // ---- l'accueil sur le sable
    P.dans = false; me.root.rotation.order = 'XYZ'; pl.fige = pl.tenu = false; pl.override = null; pl.teleport(x0 + 0.42, zs - 1.4, Math.PI); p.base = 'claphands_01'; [a, b].forEach((s, i) => { const x = x0 + (i ? 1.7 : -1.5), z = zs - 2.9; s.ch.root.position.set(x, w.groundY(x, z), z); s.ch.root.rotation.y = Math.atan2(x0 - x, zs - 1.4 - z); });
    await m.say(a, ['Alléluia ! Bienvenue dans la famille !', 'Hallelujah! Welcome to the family!']);
    await m.say(p, ['Les jours difficiles viendront encore. Ces jours-là, souviens-toi de ce matin : tu Lui appartiens. Et garde ces habits blancs, ils sont à toi.', 'Hard days will still come. On those days, remember this morning: you belong to Him. And keep these white clothes, they are yours.']);
    if (!S.wardrobe.t.includes(1)) S.wardrobe.t.push(1); if (!S.wardrobe.b.includes(4)) S.wardrobe.b.push(4); ui.toast(L(['👕 Tenue blanche ajoutée à ta garde-robe', '👕 White outfit added to your wardrobe']), true, 5000); if (G.daily) G.daily.trophy('bapteme'); G.light.add(G.light.at(x0, zs - 6), 12); save();
    await ui.fade(true); return true;
  } finally {
    if (me.vis) me.vis.yeux = undefined; fini = true; await boucle; if (voile) voile.remove(); for (const f of figs) foule.remove(f); me.pose = p.ch.pose = null; me.root.rotation.order = 'XYZ'; me.root.rotation.x = 0; pl.fige = pl.tenu = false; pl.override = null; if (P.dans) pl.teleport(x0, zs - 3, Math.PI); audio.duck = false; audio.stopOnce(); E.calme = undefined; G.lent = av.lent ?? 1; weather.locked = av.locked; weather.left = 300; M.sil.actif = av.sil; M.q = { ...M.port }; M.b.place(M.port.x, M.port.z, M.port.h);
    if (pl.ch === me) await applyOutfit(me, S.top, S.bottom).catch(() => {}); if (document.getElementById('fade') && !G.missions.cancelled) await ui.fade(false);
  }
};
