// Au volant : compteur, conduite douce qui rapporte, zones 30, piétons à laisser passer, poussière et bruit de moteur.
import * as THREE from 'three';
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { foule } from './foule.js';
import { makeMarker } from './npc.js';
import { Poussiere } from './poussiere.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const LV = [[250, ['Prudent', 'Careful'], 0.05], [700, ['Patient', 'Patient'], 0.1], [1400, ['Bienveillant', 'Kind'], 0.15], [2600, ['Exemplaire', 'Exemplary'], 0.2], [5000, ['Lumière de la route', 'Light of the road'], 0.3]];
const V = [['« Que votre douceur soit connue de tous les hommes. » — Philippiens 4:5', '“Let your moderation be known unto all men.” — Philippians 4:5'], ['« Heureux ceux qui procurent la paix. » — Matthieu 5:9', '“Blessed are the peacemakers.” — Matthew 5:9'], ['« Que votre lumière luise ainsi devant les hommes. » — Matthieu 5:16', '“Let your light so shine before men.” — Matthew 5:16']];
const THX = [['Merci ! Dieu te bénisse !', 'Thank you! God bless you!'], ['Akpé ! Bonne route !', 'Akpé! Have a good drive!'], ['Merci chauffeur, que Dieu te garde !', 'Thank you driver, God keep you!'], ['Tu es gentil, toi ! Merci !', 'You are kind! Thank you!']];
const arc = r => { const p = a => [50 + r * Math.cos(a), 50 + r * Math.sin(a)].map(n => n.toFixed(1)).join(' '), a = Math.PI * 0.75, b = Math.PI * 2.25; return `M${p(a)}A${r} ${r} 0 1 1 ${p(b)}`; };

export class Route {
  constructor(G) {
    this.G = G; this.fx = new Poussiere(G, G.quality); this.t = 0; this.next = 25; this.vmax = 100; if (!S.route) S.route = { d: 0, best: 0, ped: 0, total: 0, day: 0, lv: 0 };
    let e = document.getElementById('jauge'); if (!e) { e = document.createElement('div'); e.id = 'jauge'; e.className = 'hidden'; e.innerHTML = `<svg viewBox="0 0 100 100"><path class="t" d="${arc(44)}"/><path class="v" d="${arc(44)}" pathLength="100"/><path class="ft" d="${arc(36)}" pathLength="100"/><path class="f" d="${arc(36)}" pathLength="100"/></svg><b>0</b><small>km/h</small><i>⛽</i><em></em><span><s></s><u></u></span>`; document.getElementById('hud').appendChild(e); } this.el = e; this.q = k => e.querySelector(k); this.ped = null;
  }
  get level() { const d = S.route.d; let n = 0; while (n < LV.length && d >= LV[n][0]) n++; return n; }
  bonus() { const n = this.level; return n ? LV[n - 1][2] : 0; }
  troncon(x, z) { const w = this.G.world; let best = null, bd = 1e9; for (const i of w.nodesNear(x, z, 80)) { const n = w.nodes[i]; for (const e of n.adj) { const m = w.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - n.x) * dx + (z - n.z) * dz) / L2)), d = Math.hypot(x - n.x - dx * t, z - n.z - dz * t); if (d < bd && d < e.w / 2 + 2) { bd = d; best = { a: n, b: m, w: e.w }; } } } return best; }
  // ---------- piéton qui attend pour traverser ----------
  guette(v) {
    const w = this.G.world, s = Math.sin(v.heading), c = Math.cos(v.heading), d = 62 + Math.random() * 34, px = v.pos.x + s * d, pz = v.pos.z + c * d, e = this.troncon(px, pz); if (!e) return; const { a, b } = e, l = D(a, b); if (l < 18) return; let ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; if (ux * s + uz * c < 0) { ux = -ux; uz = -uz; } if (ux * s + uz * c < 0.93) return;
    const k = (px - a.x) * (b.x - a.x) / l + (pz - a.z) * (b.z - a.z) / l, cx = a.x + (b.x - a.x) * k / l, cz = a.z + (b.z - a.z) * k / l, sd = Math.random() < 0.5 ? 1 : -1, o = (e.w || 6) / 2 + 0.55, P = { x: cx - uz * o * sd, z: cz + ux * o * sd }, Q = { x: cx + uz * (o + 0.3) * sd, z: cz - ux * (o + 0.3) * sd }; if (!w.free(P.x, P.z, 0.3) || !w.free(Q.x, Q.z, 0.3)) return;
    const kid = Math.random() < 0.55, f = foule.add({ look: foule.pick(Math.random, kid ? 'k' : null, false), clip: 'wave', x: P.x, z: P.z, y: w.groundY(P.x, P.z), h: Math.atan2(v.pos.x - P.x, v.pos.z - P.z) }), m = makeMarker(0x7dd87d); m.position.set(P.x, 0, P.z); m.scale.setScalar(0.8); this.G.scene.add(m); this.ped = { f, m, P, Q, u: [ux, uz], c: { x: cx, z: cz }, w: o, s: 'wait', t: 0, kid }; if (!S.route.ped && !this.dit) { this.dit = true; ui.toast(L(['✋ Quelqu’un veut traverser. Arrête-toi pour le laisser passer.', '✋ Someone wants to cross. Stop and let them go.']), true, 5500); }
  }
  pieton(dt, v) {
    const p = this.ped, f = p.f, w = this.G.world; p.t += dt; p.m.userData.dia.rotation.y += dt * 2; const al = v ? (p.c.x - v.pos.x) * p.u[0] + (p.c.z - v.pos.z) * p.u[1] : 99, near = v && al > 0 && al < 17 && D(v.pos, p.c) < 20;
    if (p.s === 'wait') { if (v) f.h = Math.atan2(v.pos.x - f.x, v.pos.z - f.z); if (near && Math.abs(v.speed) < 1.6) { p.s = 'go'; p.k = 0; f.clip = 'walk'; f.sp = p.kid ? 1.35 : 1.1; f.h = Math.atan2(p.Q.x - p.P.x, p.Q.z - p.P.z); p.m.visible = false; } else if (al < -9 || !v || p.t > 45) { p.s = 'end'; p.t = 0; f.clip = 'idle'; p.m.visible = false; } }
    else if (p.s === 'go') { const l = D(p.P, p.Q), hot = v && al > -1 && al < 5 && Math.abs(v.speed) > 2.5; p.k += dt * (p.kid ? 1.75 : 1.4) * (hot ? 1.8 : 1); const k = Math.min(1, p.k / l); f.x = p.P.x + (p.Q.x - p.P.x) * k; f.z = p.P.z + (p.Q.z - p.P.z) * k; f.y = w.groundY(f.x, f.z); if (k >= 1) { p.s = 'end'; p.t = 0; f.clip = 'wave'; if (v) f.h = Math.atan2(v.pos.x - f.x, v.pos.z - f.z); const R = S.route; R.ped++; R.d += 150; audio.sfx('pick'); this.G.reward({ love: 2 }, true); ui.toast(`« ${L(THX[Math.random() * THX.length | 0])} »  +2 ♥`, true, 3600); if (this.G.daily) { this.G.daily.track('courtesy', 1); if (R.ped >= 10) this.G.daily.trophy('zebra'); } save(); } }
    else if (p.t > 6 || (v && D(v.pos, f) > 60)) this.oublie();
  }
  oublie() { const p = this.ped; if (!p) return; foule.remove(p.f); this.G.scene.remove(p.m); this.ped = null; }
  obstacles(out) { const p = this.ped; if (p && p.s === 'go') out.push({ x: p.f.x, z: p.f.z, r: 0.45 }); return out; }
  // ---------- conduite douce ----------
  douce(dt, v) {
    const R = S.route, G = this.G, sv = Math.abs(v.speed), n0 = this.level; this.cd = Math.max(0, (this.cd || 0) - dt); R.total += sv * dt / 1000;
    if ((v.imp > 1.5 || (G.player.pedBrake && sv > 3)) && !this.cd) { this.cd = 3; if (v.imp > 1.5) { this.fx.choc(v); audio.noise(0, 0.22, Math.min(0.9, 0.2 + v.imp * 0.08), 900, 120); audio.noise(0, 0.12, 0.25, 3400, 1500, 'bandpass'); } if (R.d > 60) { const to = n0 ? LV[n0 - 1][0] * 0.55 : 0; R.d = Math.min(R.d, to); this.el.classList.add('aie'); setTimeout(() => this.el.classList.remove('aie'), 700); if (n0) ui.toast(L(['Doucement… ta série de conduite douce baisse d’un niveau.', 'Easy now… your gentle-driving streak drops one level.']), false, 3000); } return; }
    if (!this.trop && sv > 1.5) R.d += sv * dt; if (R.d > R.best) R.best = R.d; if (G.daily) { this.dm = (this.dm || 0) + sv * dt; if (this.dm > 25) { G.daily.track('smooth', this.dm); this.dm = 0; } }
    const n = this.level; if (n > n0) { const today = S.work ? S.work.day : 0; if (R.day !== today) { R.day = today; R.lv = 0; } audio.sfx('win'); this.el.classList.add('up'); setTimeout(() => this.el.classList.remove('up'), 1500); if (n > R.lv) { R.lv = n; G.reward({ wisdom: n, love: n > 2 ? 2 : 0 }, true); } ui.toast(`🕊 ${L(['Conduite douce', 'Gentle driving'])} : ${L(LV[n - 1][1])} · ${L(['pourboires', 'tips'])} +${Math.round(LV[n - 1][2] * 100)} %${n > 2 ? '  ' + L(V[n - 3]) : ''}`, true, n > 2 ? 6000 : 3600); if (n >= 5 && G.daily) G.daily.trophy('dove'); save(); }
  }
  // école, hôpital, marché : on lève le pied
  zone(v) { const w = this.G.world; let z = null; for (const k of ['school', 'hospital', 'orphanage', 'market']) { const p = w.pois[k]; if (p && D(p, v.pos) < 75) { z = k; break; } } this.lim = z ? 30 : 0; this.trop = z && Math.abs(v.speed) > 10.2; if (z && z !== this.lz) { this.lz = z; this.pire = 0; } if (z) this.pire = Math.max(this.pire || 0, Math.abs(v.speed)); if (!z && this.lz) { if (this.pire < 10.2 && this.pire > 3) { S.route.d += 100; ui.toast(L(['🟢 Zone 30 respectée : les enfants sont en sécurité.', '🟢 30 zone respected: the children are safe.']), true, 3200); } this.lz = null; } }
  update(dt, playing) {
    const G = this.G, pl = G.player, v = pl.vehicle && !pl.passenger && !pl.vehicle.mer ? pl.vehicle : null, wet = G.weather.wet || 0, cam = G.cam; this.t -= dt; const film = !playing;
    if (v) { this.fx.vehicule(v, dt, wet, true); if (playing && !ui.busy) { this.douce(dt, v); this.next -= Math.abs(v.speed) > 4 ? dt : 0; if (!this.ped && this.next <= 0 && !G.act.active && foule.ready) { this.next = 3; this.guette(v); if (this.ped) this.next = 38 + Math.random() * 40; } } }
    if (this.ped) this.pieton(dt, v);
    // la circulation proche soulève aussi la poussière
    let n = 0; for (const c of G.traffic.cars) { if (n > 5) break; if (Math.abs(c.pos.x - cam.position.x) + Math.abs(c.pos.z - cam.position.z) > 55) continue; n++; c.gT = (c.gT || 0) - dt; if (c.gT <= 0) { c.gT = 0.7; const e = G.world.onRoad(c.pos.x, c.pos.z); c.ground = e && e.paved === false ? 1 : 0; } if (c.b && c.b.kit) this.fx.vehicule(c, dt, wet, false); }
    this.fx.update(dt); audio.moteur(dt, pl.vehicle, pl.passenger ? 0.5 : G.input.move.y, G.traffic.cars, cam, !film && !ui.busy, wet);
    if (this.t > 0) return; this.t = 0.1; const show = !!v && playing; if (show !== this.vu) { this.vu = show; this.el.classList.toggle('hidden', !show); document.body.classList.toggle('roule', show); } if (!show) return; this.zone(v);
    const k = Math.round(Math.abs(v.speed) * 3.6), f = v.fuel / v.tank, n1 = this.level, a = n1 ? LV[n1 - 1][0] : 0, b = n1 < LV.length ? LV[n1][0] : a, el = this.el; this.q('b').textContent = k; this.q('.v').style.strokeDashoffset = 100 - Math.min(100, k / Math.max(90, v.maxSpeed * 3.6 * 1.05) * 100); this.q('.f').style.strokeDashoffset = 100 - Math.max(0, Math.min(1, f)) * 100; el.classList.toggle('low', v.owned && f < 0.15);
    const em = this.q('em'); em.textContent = this.lim || ''; em.classList.toggle('trop', !!this.trop); this.q('s').textContent = n1 ? `${L(LV[n1 - 1][1])} +${Math.round(LV[n1 - 1][2] * 100)} %` : L(['Conduite douce', 'Gentle driving']); this.q('u').style.width = (n1 >= LV.length ? 100 : Math.min(100, (S.route.d - a) / (b - a) * 100)) + '%';
  }
  dispose() { this.oublie(); this.fx.dispose(); this.el.classList.add('hidden'); document.body.classList.remove('roule'); }
}
