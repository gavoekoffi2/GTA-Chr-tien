// Toujours de quoi rouler : une moto attend près du joueur au départ, à la fin d'une mission et quand il s'éloigne à pied.
// Avant d'avoir la sienne, c'est celle de Frère Kodjo, prêtée : pas d'essence à payer.
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { Vehicle } from './vehicles.js';
import { makeMarker } from './npc.js';
import { makeIcon, scaleIcon } from './activities.js';

const PRES = 60, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Pret {
  constructor(G) { this.G = G; this.v = null; this.t = 0; this.ignore = 0; this.pose(); }
  aMoi() { const g = this.G.garage.ensure(); return g.two ? 'moto' : g.four ? 'sedan' : null; }
  // le véhicule libre le plus proche
  proche() { const pp = this.G.player.pos; let b = null, bd = 1e9; for (const v of this.G.vehicles) { if (v.rider) continue; const d = D(v.pos, pp); if (d < bd) { bd = d; b = v; } } return b ? { v: b, d: bd } : null; }
  // une place dégagée à quelques pas, devant le joueur si possible, sans gêner ni la rue ni une mission
  place() {
    const G = this.G, w = G.world, pl = G.player, p = pl.pos, off = G.missions ? G.missions.offers : []; let best = null, bs = 1e9;
    for (const r of [5.5, 7, 9, 12]) for (let i = 0; i < 16; i++) {
      const a = pl.heading + i * Math.PI / 8, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!w.free(x, z, 1.3) || off.some(o => Math.hypot(o.x - x, o.z - z) < 3.6)) continue;
      let ok = true; for (let d = 1.5; d < r && ok; d += 1.2) ok = w.free(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.3); if (!ok) continue;
      const s = r * 0.25 + Math.abs(Math.sin((a - pl.heading) / 2)) * 3 + (w.onRoad && w.onRoad(x, z) ? 4 : 0); if (s < bs) { bs = s; best = { x, z, h: a + Math.PI / 2 }; }
    }
    return best;
  }
  retire() { const v = this.v, G = this.G; if (!v) return; this.v = null; const i = G.vehicles.indexOf(v); if (i >= 0) G.vehicles.splice(i, 1); if (G.player.vehicle === v) G.player.exit(); G.scene.remove(v.marker); v.dispose(); }
  pose() {
    const G = this.G, mien = this.aMoi(); let v;
    if (mien) { this.retire(); v = G.garage.out(mien === 'moto'); if (!v || D(v.pos, G.player.pos) > PRES) v = G.spawnOwn(mien); if (!v || mien !== 'moto') return v; }
    else if (this.v) v = this.v;
    else {
      v = this.v = new Vehicle('moto', 0xf5c542, G.scene, { rhd: !!G.world.cfg.left }); v.pret = v.lent = true; // owned reste faux : ni essence à payer, ni courses de zémidjan avec la moto d'un autre
      v.marker = makeMarker(0x7dd87d, false); v.marker.userData.dia.position.y = 1.9; const ic = v.marker.userData.ic = makeIcon('🏍', '#7dd87d'); ic.position.y = 3; v.marker.add(ic); G.scene.add(v.marker); G.vehicles.push(v);
      const d = v.dispose.bind(v); v.dispose = () => { G.scene.remove(v.marker); d(); };
    }
    const q = this.place() || G.world.roadside(G.player.pos.x, G.player.pos.z, 2.5); v.place(q.x, q.z, q.h); v.pos.y = G.world.groundY(q.x, q.z); return v;
  }
  libre() { const G = this.G, m = G.missions; return !(G.act.active || G.act.busyEvent() || G.eco.ride || G.player.fige || (G.jobs && G.jobs.shift) || (G.eco.job && G.eco.job.client) || (m.active && m.active.npcs.concat(m.active.giver || []).some(n => n.follow))); }
  update(dt, playing) {
    const G = this.G, pl = G.player, v = this.v; if (v && v.marker.visible) scaleIcon(v.marker.userData.ic, G.cam);
    if (pl.vehicle) { if (!pl.passenger && !pl.vehicle.mer) { this.ignore = 0; if (!S.monte) { S.monte = 1; save(); } } this.t = 0; return; }
    if (v && this.aMoi() && !v.rider) this.retire();
    if (!playing || ui.busy || G.cinema.active || !this.libre()) return; this.t += dt; if (this.t < 1) return; this.t = 0;
    const m = G.missions, but = G.gpsTarget || G.currentGoal(); if (m.active && !(but && D(but, pl.pos) > 90)) return; // pendant une scène sur place, rien ne bouge
    const p = this.proche(); if (p && p.d < (this.ignore > 1 ? 180 : PRES)) return; // qui préfère marcher marche tranquille
    this.ignore++; if (!this.pose()) return; audio.sfx('pick'); if (S.monte && (S.prets = (S.prets || 0) + 1) < 6) ui.toast(L(['🏍 Une moto est garée juste à côté de toi.', '🏍 A motorbike is parked right next to you.']), true, 4500);
  }
  // au tout début : le premier objectif est de monter en selle
  status() {
    const G = this.G, pl = G.player; if (S.monte || pl.vehicle || G.missions.active || !this.libre()) return null; const g = G.gpsTarget || G.missions.idleGoal(), p = this.proche(); if (!p || p.d > PRES || g.x === undefined || D(g, pl.pos) < 80) return null;
    return { title: L(['🏍 En selle !', '🏍 Hop on!']), text: L(['Monte sur la moto garée à côté', 'Get on the motorbike next to you']), x: p.v.pos.x, z: p.v.pos.z };
  }
  dispose() { this.v = null; } // les véhicules de la ville sont retirés avec elle
}
