// Passants légers : ils remplissent les trottoirs, tiennent les étals, discutent par petits groupes (dessinés par foule.js).
import { foule } from './foule.js';

const rnd = Math.random, wrapA = d => { while (d > Math.PI) d -= 6.28318; while (d < -Math.PI) d += 6.28318; return d; };
export class Passants {
  constructor(world, q, cam) {
    this.w = world; this.cam = cam; this.afr = !world.cfg.style; this.R = q === 'high' ? 170 : q === 'medium' ? 105 : 70; this.n = Math.round((q === 'high' ? 150 : q === 'medium' ? 58 : 22) * (this.afr ? 1 : 0.75)); this.P = []; this.posts = new Map(); this.t = 0; this.need = true;
    // lieux qui attirent du monde : marché, gare, église, plage...
    this.hot = ['market', 'station', 'church', 'hospital', 'school', 'landmark', 'stadium', 'beach'].map(k => world.pois[k]).filter(Boolean); this.stalls = (world.inst.stall || []).map((s, i) => ({ id: 's' + i, x: s[0], z: s[2], a: s[4] || 0, st: 1 })).concat((world.vendors || []).map((v, i) => ({ id: 'v' + i, x: v[0], z: v[1], a: v[2], st: 0 })));
  }
  len(a, b) { const n = this.w.nodes; return Math.hypot(n[b].x - n[a].x, n[b].z - n[a].z) || 0.1; }
  seen(x, z) { const c = this.cam, dx = x - c.position.x, dz = z - c.position.z, e = c.matrixWorld.elements, d = Math.hypot(dx, dz) || 1; return d < this.R * 0.62 && (-e[8] * dx - e[10] * dz) / d > 0.35; } // dans le champ de la caméra ?
  // choisit un départ : autour du joueur, de préférence sur les rues animées
  place(p, c, first) {
    const w = this.w, N = w.nodes; let ids = this.ids && this.idT === this.stamp ? this.ids : null; if (!ids) { ids = this.ids = w.nodesNear(c.x, c.z, this.R).filter(i => N[i].adj.length); this.idT = this.stamp; } if (!ids.length) { p.f.hide = true; return; }
    for (let k = 0; k < 14; k++) {
      const a = ids[rnd() * ids.length | 0], adj = N[a].adj, e = adj[rnd() * adj.length | 0], d = Math.hypot(N[a].x - c.x, N[a].z - c.z); let want = e.cls <= 2 ? 0.85 : e.cls === 3 ? 0.6 : 0.3; for (const h of this.hot) if ((h.x - N[a].x) ** 2 + (h.z - N[a].z) ** 2 < 130 * 130) want += 0.5;
      if (k < 12 && rnd() > want) continue; if (!first && (d < 28 || this.seen(N[a].x, N[a].z)) && k < 13) continue;
      p.a = a; p.b = e.to; p.e = e; p.len = this.len(a, e.to); p.t = rnd() * p.len; p.side = rnd() < 0.5 ? 1 : -1; p.off = 0.9 + rnd() * 1.9; const q = this.at(p); p.x = q.x; p.z = q.z; const o = { x: p.x, z: p.z }; w.resolve(o, 0.3); p.x = o.x; p.z = o.z; p.f.hide = false; p.y = w.groundY(p.x, p.z); return;
    }
    p.f.hide = true;
  }
  at(p) { const n = this.w.nodes, A = n[p.a], B = n[p.b], u = p.t / p.len, dx = (B.x - A.x) / p.len, dz = (B.z - A.z) / p.len, o = (p.e.w / 2 + (p.e.cls <= 3 ? p.off : p.off * 0.4 - 0.9)) * p.side; return { x: A.x + (B.x - A.x) * u - dz * o, z: A.z + (B.z - A.z) * u + dx * o, h: Math.atan2(dx, dz) }; }
  // un marcheur, ou un petit groupe arrêté
  make(c) {
    const r = rnd(), kid = this.afr && rnd() < 0.1; const p = { f: foule.add({ look: foule.pick(rnd, kid ? 'k' : this.afr && rnd() < 0.56 ? 'f' : null, false), clip: 'walk' }), v: 1.05 + rnd() * 0.45, x: 0, z: 0, y: 0, m: 0, w8: 0 }; if (kid) { p.f.clip = rnd() < 0.3 ? 'run' : 'walk'; if (p.f.clip === 'run') p.v = 2.6; }
    p.f.sp = p.v / (p.f.clip === 'run' ? 3.3 : 1.32); this.P.push(p); this.place(p, c, true); if (r < 0.2 && !kid) this.group(p); return p;
  }
  group(p) { // s'arrête et discute avec quelqu'un
    const n = rnd() < 0.3 ? 2 : 1, c = Math.cos(p.f.h), s = Math.sin(p.f.h); p.stay = 25 + rnd() * 60; p.f.clip = rnd() < 0.6 ? 'talk' : 'look'; p.f.sp = 1; p.mates = []; for (let i = 0; i < n; i++) { const a = p.f.h + (i ? 1.05 : -0.35) + rnd() * 0.3, d = 0.95 + rnd() * 0.25, o = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; this.w.resolve(o, 0.25); p.mates.push(foule.add({ look: foule.pick(rnd, null, false), clip: ['listen', 'talk', 'look', 'breathe', 'phone'][rnd() * 5 | 0], x: o.x, y: this.w.groundY(o.x, o.z), z: o.z, h: Math.atan2(p.x - o.x, p.z - o.z), pr: 1 })); }
  }
  split(p) { for (const m of p.mates || []) foule.remove(m); p.mates = null; p.stay = 0; p.f.clip = 'walk'; p.f.sp = p.v / 1.32; }
  // vendeuses et clients aux étals proches
  tend(c) {
    const R = this.R * 0.8; for (const s of this.stalls) { const d = Math.hypot(s.x - c.x, s.z - c.z), P = this.posts.get(s.id); if (P && d > R + 14) { P.forEach(f => foule.remove(f)); this.posts.delete(s.id); continue; } if (P || d > R || (d < R * 0.55 && !this.need && this.seen(s.x, s.z))) continue;
      const w = this.w, L = [], sa = Math.sin(s.a), ca = Math.cos(s.a), k = s.st ? (w.onRoad(s.x + sa * 2.6, s.z + ca * 2.6) ? -1 : 1) : 1, put = (u, v, face, o) => { const x = s.x + sa * v * k + ca * u, z = s.z + ca * v * k - sa * u; if (!w.free(x, z, 0.2)) return; L.push(foule.add(Object.assign({ x, y: w.groundY(x, z), z, h: face, pr: 1 }, o))); }, back = s.a + (k > 0 ? Math.PI : 0);
      const hs = Math.abs(Math.sin(s.x * 12.9 + s.z * 78.2)); if (hs < 0.88) put(0.3 - hs * 0.6, s.st ? 1.15 : 0.85, back, { look: foule.pick(rnd, rnd() < 0.85 ? 'f' : 'm', false), clip: ['idle', 'look', 'talk', 'breathe', 'phone'][rnd() * 5 | 0] });
      if (hs > 0.42) put(-0.4 + rnd() * 0.8, s.st ? -1.5 : -0.95, back + Math.PI, { look: foule.pick(rnd, null, false), clip: ['look', 'listen', 'talk', 'idle'][rnd() * 4 | 0] }); if (hs > 0.8) put(0.9, s.st ? -1.4 : -1.0, back + Math.PI - 0.5, { look: foule.pick(rnd, 'f', false), clip: 'talk' }); this.posts.set(s.id, L); } this.need = false;
  }
  update(dt, c, night = 0) {
    if (!foule.ready) return; this.t -= dt; const w = this.w; if (!this.c0 || Math.abs(c.x - this.c0.x) + Math.abs(c.z - this.c0.z) > 70) { this.t = 0; this.need = true; this.fresh = 2; this.ids = null; } this.c0 = { x: c.x, z: c.z }; // arrivée quelque part : la rue est déjà vivante
    const first = this.fresh > 0; if (first) this.fresh--; if (this.t <= 0) { this.t = 0.7; this.stamp = (this.stamp || 0) + 1; this.tend(c); const n = Math.round(this.n * (1 - 0.55 * night)); for (let i = 0; i < 30 && this.P.length < n; i++) this.make(c); if (this.P.length > n + 6) { const i = this.P.findIndex(p => p.f.hide || !this.seen(p.x, p.z)); if (i >= 0) this.drop(i); } }
    const near = 60; for (const p of this.P) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.abs(dx) + Math.abs(dz); if (p.f.hide || d > this.R * 1.35) { if (p.mates) this.split(p); this.place(p, c, first); if (rnd() < 0.18) this.group(p); this.put(p); continue; }
      if (p.stay > 0) { p.stay -= dt; if (p.stay <= 0) this.split(p); else { this.put(p); continue; } }
      if (p.w8 > 0) { p.w8 -= dt; if (p.w8 <= 0) { p.f.clip = 'walk'; p.f.sp = p.v / 1.32; } this.put(p); continue; }
      p.t += p.v * dt; if (p.t >= p.len) { const adj = w.nodes[p.b].adj; let o = adj.filter(e => e.to !== p.a); if (!o.length) o = adj; const e = o[rnd() * o.length | 0]; p.t = 0; p.a = p.b; p.b = e.to; p.e = e; p.len = this.len(p.a, p.b); if (rnd() < 0.05) p.side *= -1; }
      const q = this.at(p); let gx = q.x - p.x, gz = q.z - p.z; const l = Math.hypot(gx, gz); if (l > 0.02) { const s = Math.min(l * 2.2, p.v * 1.5) * dt / l; gx *= s; gz *= s; p.x += gx; p.z += gz; }
      if (d < near) { const o = this._o || (this._o = { x: 0, z: 0 }); o.x = p.x; o.z = p.z; if (w.resolve(o, 0.26)) { p.x = o.x; p.z = o.z; p.stuck = (p.stuck || 0) + dt; if (p.stuck > 3) { p.stuck = 0; p.off = 0.6 + rnd() * 2.4; } } }
      if (l > 0.02) p.f.h += wrapA(Math.atan2(gx, gz) - p.f.h) * Math.min(1, dt * 6); this.put(p);
      if (rnd() < dt * 0.004) { p.w8 = 5 + rnd() * 9; p.f.clip = rnd() < 0.5 ? 'phone' : 'look'; p.f.sp = 1; }
    }
  }
  put(p) { const f = p.f; f.x = p.x; f.z = p.z; f.y = p.y += (this.w.groundY(p.x, p.z) - p.y) * 0.2; }
  // on reprend l'air du klaxon : quelques personnes proches dansent, tapent des mains ou saluent
  cheer(c, r) { let n = 0; for (const p of this.P) if (!p.f.hide && !p.mates && n < 9 && Math.hypot(p.x - c.x, p.z - c.z) < r) { p.w8 = 3.5 + rnd() * 3; p.f.clip = ['dance', 'clap', 'wave', 'cheer'][n++ % 4]; p.f.sp = 1; p.f.h = Math.atan2(c.x - p.x, c.z - p.z); } return n; }
  drop(i) { const p = this.P[i]; if (p.mates) this.split(p); foule.remove(p.f); this.P.splice(i, 1); }
  // personnes proches (pour que les véhicules freinent) ; s'écartent devant le joueur à pied
  obstacles(c, r, out) { for (const p of this.P) if (!p.f.hide && Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < r) out.push({ x: p.x, z: p.z, r: 0.35, p }); return out; }
  push(pp) { for (const p of this.P) { const dx = p.x - pp.x, dz = p.z - pp.z, d2 = dx * dx + dz * dz; if (d2 < 0.42 && d2 > 1e-5) { const d = Math.sqrt(d2), k = (0.65 - d) * 0.6; p.x += dx / d * k; p.z += dz / d * k; } } for (const L of this.posts.values()) for (const f of L) { const dx = pp.x - f.x, dz = pp.z - f.z, d2 = dx * dx + dz * dz; if (d2 < 0.3 && d2 > 1e-5) { const d = Math.sqrt(d2); pp.x += dx / d * (0.55 - d); pp.z += dz / d * (0.55 - d); } } }
  dispose() { while (this.P.length) this.drop(0); for (const L of this.posts.values()) L.forEach(f => foule.remove(f)); this.posts.clear(); }
}
