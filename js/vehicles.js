// Véhicules : conduite (glisse, suspension, inclinaison), occupants, circulation sur le vrai réseau de rues.
import * as THREE from 'three';
import { buildCar, buildMoto, vehicleSignal } from './cars.js';
import { createCharacter, applyOutfit, CHARACTERS } from './characters.js';
import { foule } from './foule.js';
import { weather } from './fx.js';
import { niveau } from './fruits.js';

export const FUEL = { moto: { tank: 4, perM: 1 / 1500 }, car: { tank: 20, perM: 1 / 800 } };
// v : vitesse max (m/s), a : accélération, g : adhérence, t : braquage, tt : tout-terrain, r : rayon d'approche ; dos : places arrière [x, hauteur du bassin, z], pd : allonge des jambes
export const MODELS = {
  moto: { v: 19.5, a: 9, g: 11, t: 2.05, r: 0.6, two: 1 }, scooter: { v: 15.5, a: 7, g: 10, t: 2.3, r: 0.6, two: 1 }, trike: { v: 13, a: 5.6, g: 8, t: 1.5, r: 1.0, two: 1, cam: 1.5 },
  hatch: { v: 23, a: 7.8, g: 8.6, t: 1.78, r: 1.2, dos: [[0.32, 0.61, -0.7], [-0.32, 0.61, -0.7]] }, sedan: { v: 25, a: 8, g: 8.2, t: 1.62, r: 1.25, dos: [[0.38, 0.6, -0.8], [-0.38, 0.6, -0.8], [0, 0.62, -0.8]] },
  suv: { v: 25, a: 7.9, g: 8.4, t: 1.52, r: 1.35, tt: 1, dos: [[0.4, 0.87, -0.78], [-0.4, 0.87, -0.78]] }, pickup: { v: 24, a: 7.6, g: 7.6, t: 1.45, r: 1.4, tt: 1, dos: [[0.36, 0.8, -0.42], [-0.36, 0.8, -0.42]] },
  minibus: { v: 21, a: 6, g: 7.2, t: 1.35, r: 1.4, cam: 1.75, eye: 1.75, dos: [[0.42, 0.79, -0.04], [-0.05, 0.79, -0.04], [-0.45, 0.79, -0.04], [0.42, 0.79, -0.92], [0, 0.79, -0.92], [-0.42, 0.79, -0.92], [0.42, 0.79, -1.74], [-0.4, 0.79, -1.74]] }, ambulance: { v: 26, a: 8.2, g: 7.8, t: 1.45, r: 1.4, cam: 1.8, eye: 1.8 },
  bus: { v: 15, a: 3.8, g: 8, t: 0.95, r: 2.6, cam: 2.7, eye: 2.4, dos: [2.6, 1.75, 0.9, 0.05, -0.8, -1.65, -2.5, -3.35, -4.2].flatMap(z => [[0.88, 1.2, z], [0.42, 1.2, z], [-0.88, 1.2, z], [-0.42, 1.2, z]]) }, truck: { v: 16, a: 3.6, g: 8, t: 1, r: 2.4, cam: 2.4, eye: 2.4 },
};
MODELS.taxi = MODELS.sedan;
const _g = [new THREE.Vector3(), new THREE.Vector3()], _k = [new THREE.Vector3(), new THREE.Vector3()], _c = new THREE.Vector3(), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrapA = d => { while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const PALETTE = [0xe6e6e2, 0xd9dadb, 0xa8adb3, 0x70757c, 0x1b1d21, 0x2a2e35, 0x1f3352, 0x6b1b1b, 0x2f4a36, 0xb9a57c, 0x8a6f4a, 0x9a1f1f, 0x2b5d8c, 0xd8d2c0];
const MOTO_COL = [0xb3261e, 0x1f4f9a, 0x111214, 0x1d6b3f, 0xc8c9cc, 0x7a1f6b, 0xb3261e, 0x1f4f9a];
// part de chaque type dans la circulation, par ville
const MIX = {
  lome: { moto: 0.4, scooter: 0.05, taxi: 0.13, sedan: 0.1, hatch: 0.09, suv: 0.06, pickup: 0.05, minibus: 0.05, trike: 0.04, truck: 0.02, bus: 0.01 },
  cotonou: { moto: 0.48, scooter: 0.05, taxi: 0.07, sedan: 0.1, hatch: 0.09, suv: 0.06, pickup: 0.05, minibus: 0.04, trike: 0.04, truck: 0.01, bus: 0.01 },
  accra: { moto: 0.12, taxi: 0.2, minibus: 0.2, sedan: 0.17, hatch: 0.08, suv: 0.12, pickup: 0.05, trike: 0.03, truck: 0.02, bus: 0.01 },
  abidjan: { moto: 0.07, taxi: 0.27, minibus: 0.14, sedan: 0.18, hatch: 0.12, suv: 0.1, pickup: 0.05, bus: 0.05, truck: 0.02 },
  lagos: { moto: 0.16, trike: 0.04, taxi: 0.13, minibus: 0.24, sedan: 0.14, hatch: 0.06, suv: 0.12, pickup: 0.04, bus: 0.05, truck: 0.02 },
  paris: { moto: 0.04, scooter: 0.05, taxi: 0.12, hatch: 0.33, sedan: 0.19, suv: 0.15, minibus: 0.04, bus: 0.08 },
  london: { moto: 0.05, scooter: 0.02, taxi: 0.2, bus: 0.13, hatch: 0.3, sedan: 0.16, suv: 0.14 },
};
const pickType = (mix, r) => { let t = 0; for (const k in mix) { t += mix[k]; if (r <= t) return k; } return 'sedan'; };

export class Vehicle {
  constructor(type, color, scene, o = {}) {
    const M = this.model = MODELS[type] || MODELS.sedan; this.type = type; this.isMoto = !!M.two; this.scene = scene; this.color = color; this.o = o; this.dirt = o.dirt || (o.dirt = { value: 0.15 + Math.random() * 0.55 });
    const b = this.b = this.isMoto ? buildMoto(color, o, type) : buildCar(type, color, o);
    this.mesh = b.group; this.mesh.rotation.order = 'YXZ'; if (b.body !== b.group) b.body.rotation.order = 'YXZ'; scene.add(this.mesh); this.pos = this.mesh.position; this.heading = 0; this.speed = 0; this.steer = 0; this.lat = 0; this.yaw = 0; this.accX = 0;
    this.radius = M.r; this.maxSpeed = M.v; this.ai = null; this.rider = null; this.owned = false; this.riders = []; this.figs = []; this.ground = 0; this.sT = 0; this.slip = 0; this.shove = { x: 0, z: 0 }; this.imp = 0; this.blink = 0; this.stop = false;
    this.cr = b.wid / 2 + 0.06; const a = b.z0 + this.cr, z = b.z1 - this.cr, n = Math.max(this.isMoto ? 2 : 3, Math.ceil((z - a) / (this.cr * 1.7)) + 1); this.ring = Array.from({ length: n }, (_, i) => a + (z - a) * i / (n - 1)); if (type === 'moto' || type === 'scooter') { this.cr = 0.42; this.ring = [0.45, -0.4]; }
    this.sp = { p: 0, vp: 0, r: 0, vr: 0, y: 0, vy: 0 }; this.lean = 0; const f = this.isMoto ? FUEL.moto : FUEL.car; this.tank = f.tank; this.perM = f.perM; this.fuel = f.tank;
  }
  place(x, z, h = 0) { this.pos.set(x, 0, z); this.heading = h; this.mesh.rotation.set(0, h, 0); this.speed = this.lat = this.steer = this.yaw = this.accX = 0; this.visual(0); }
  // cercles de collision le long du véhicule
  obs(out) { const s = Math.sin(this.heading), c = Math.cos(this.heading); for (const z of this.ring) out.push({ x: this.pos.x + s * z, z: this.pos.z + c * z, r: this.cr, ref: this, v: this.speed, h: this.heading }); return out; }
  halt() { this.speed = this.lat = this.steer = this.yaw = this.accX = 0; this.stop = false; this.blink = 0; this.visual(0); vehicleSignal(this.b, false, false, 0); }
  bump(dx, dz) { this.shove.x = clamp(this.shove.x + dx, -1.4, 1.4); this.shove.z = clamp(this.shove.z + dz, -1.4, 1.4); this.sp.vr += (Math.random() - 0.5) * 0.9; this.hurt = 1.2; }
  visual(dt) {
    const b = this.b, v = this.speed, sv = Math.abs(v), S = this.sp, turn = this.steer * (1 - Math.min(0.72, sv / 26)); for (const w of b.wheels) w.rotation.x += v * dt / b.r;
    if (dt > 0) { const t = Math.min(dt, 0.033), rough = this.ground ? 1 : 0.22, bump = Math.min(1, sv / 9) * rough; this.dist = (this.dist || 0) + v * dt; const n = Math.sin(this.dist * 1.7) * 0.5 + Math.sin(this.dist * 4.3 + 1) * 0.3 + Math.sin(this.dist * 0.61) * 0.6, n2 = Math.sin(this.dist * 2.3 + 2) * 0.6 + Math.sin(this.dist * 5.9) * 0.3, soft = this.type === 'bus' || this.type === 'truck' ? 0.6 : 1;
      const pT = clamp(-this.accX * 0.0052, -0.045, 0.06) * soft + n * bump * 0.007, rT = clamp(this.yaw * v * 0.0085, -0.085, 0.085) * soft + n2 * bump * 0.009, yT = n * bump * 0.012;
      S.vp += ((pT - S.p) * 130 - S.vp * 11) * t; S.p += S.vp * t; S.vr += ((rT - S.r) * 105 - S.vr * 9) * t; S.r += S.vr * t; S.vy += ((yT - S.y) * 160 - S.vy * 13) * t; S.y += S.vy * t; this.hurt = Math.max(0, (this.hurt || 0) - dt); }
    if (this.isMoto) {
      b.steerG.quaternion.setFromAxisAngle(b.steerAxis, -turn * 0.5); const trois = this.type === 'trike', still = sv < 0.3 && !this.rider && !this.riders.length && !this.figs.length, L = trois ? S.r * 0.8 : still ? -0.13 : clamp(-Math.atan(this.yaw * v / 9.81) * 0.95, -0.66, 0.66) + S.vr * 0.01; this.lean += (L - this.lean) * (dt > 0 ? Math.min(1, dt * 9) : 1); this.mesh.rotation.z = this.lean; this.mesh.rotation.x = S.p * 0.55 - (this.lift || 0);
    } else { for (const p of b.steer) p.rotation.y = -turn * 0.55; b.body.rotation.set(S.p, 0, S.r); b.body.position.y = S.y; }
    if (dt > 0) { const br = this.stop || (this.accX < -2.2 && sv > 0.4) || (!!this.ai && sv < 0.4); vehicleSignal(b, br, v < -0.3, this.hurt > 0 ? 3 : this.blink); }
  }
  // ---------- occupants ----------
  hip(place) { const b = this.b; if (this.isMoto) { const s = place ? b.seat2 : b.seat; return _c.set(s.x, s.y + 0.1 + (place && this.type === 'trike' ? 0.36 : 0), s.z); } if (place > 1) { const d = (this.model.dos || [])[place - 2] || [0, b.seat.y - 0.28, b.seat.z]; return _c.set(d[0], d[1] - 0.05, d[2]); } return _c.set(place ? -b.seat.x : b.seat.x, b.seat.y - 0.345, b.seat.z + 0.09); }
  // installe un personnage détaillé : place 0 = conducteur, 1 = passager, 2+ = banquette
  seat(ch, place = 0, drive = true) {
    const b = this.b, k = ch.hipScale, B = b.body, two = this.isMoto, inner = two ? b.steerG.children[0] : null, P = this.hip(place).clone(); B.add(ch.root); ch.root.rotation.set(0, 0, 0); ch.root.visible = true; ch.pose = null;
    ch.currentName = null; ch.play('sit_chair_idle_neutral_01', 0); ch.mixer.update(0.05); const h = ch.bone('Bip01').position; ch.root.position.set(P.x - h.x, P.y - h.y, P.z - h.z);
    const at = (x, y, z) => () => { B.localToWorld(_k[0].set(x + P.x, y, z)); B.localToWorld(_k[1].set(P.x - x, y, z)); return _k; }, look = () => -this.steer * 0.55;
    if (two && !place) { const f = b.feet; ch.pose = { lean: this.type === 'scooter' ? 0.06 : 0.13, grip: 1, toe: -0.12, open: 0.3, look, feet: at(f[0], f[1] + 0.105, f[2] - 0.07), hands: drive ? () => { for (let i = 0; i < 2; i++) inner.localToWorld(_g[i].copy(b.grips[i])); return _g; } : null }; }
    else if (two) ch.pose = this.type === 'trike' ? { lean: 0.1 } : { lean: 0.1, toe: -0.1, open: 0.42, feet: at(0.2, 0.42, P.z + 0.24) };
    else ch.pose = !place && drive ? { lean: -0.2, head: 0.14, grip: 1, slope: 0.35, roll: -0.75, toe: 0.35, look, feet: at(0.1, P.y - 0.27, P.z + 0.62 * k), hands: () => { const w = b.wheelPos; B.localToWorld(_g[0].set(w.x + 0.165, w.y + 0.06, w.z - 0.02)); B.localToWorld(_g[1].set(w.x - 0.165, w.y + 0.06, w.z - 0.02)); return _g; } } : { lean: -0.2, head: 0.16, toe: 0.1, feet: at(0.11, P.y - 0.33, P.z + 0.5 * k) };
    this.mesh.updateMatrixWorld(true); ch.riderPose(ch.pose);
    if (ch.pose.hands) for (let i = 0; i < 9 && ch.short > 0.012; i++) { ch.pose.lean += 0.05; ch.mixer.update(0); ch.riderPose(ch.pose); } // se penche juste assez pour atteindre le guidon
    if (two) { ch.pose.head = -0.05 - ch.pose.lean; ch.mixer.update(0); ch.riderPose(ch.pose); } // le regard reste sur la route
  }
  // conducteur (et passager) détaillés, pour un véhicule vu de près
  async addRider(id, place = 0, top = 0) { const ch = await createCharacter(id); if (this.dead) { ch.dispose(); return null; } if (top) await applyOutfit(ch, top, 0); this.seat(ch, place); this.riders.push(ch); return ch; }
  // occupants légers, dessinés en série avec toute la foule
  crew(n = 1, r = Math.random) {
    if (!foule.ready) return; const cap = 2 + (this.model.dos || []).length, L = [...Array(cap).keys()].slice(1).sort(() => r() - 0.5).slice(0, n - 1); if (this.isMoto && n > 1) L.splice(0, 9, 1);
    for (const p of [0, ...L]) { const h = this.hip(p); this.figs.push(foule.add({ look: foule.pick(r, p === 0 ? (this.isMoto ? 'm' : r() < 0.82 ? 'm' : 'f') : null), clip: p === 0 ? (this.type === 'scooter' ? 'scoot' : this.isMoto ? 'ride' : 'drive') : this.isMoto ? (this.type === 'trike' ? 'sit' : 'pillion') : 'sit', body: this.b.body, mesh: this.mesh, off: [h.x, h.y, h.z], veh: this })); }
  }
  // ---------- conduite par le joueur ----------
  drive(dt, inp, world, others) {
    const M = this.model, U = this.up || {}, acc = inp.y, st = inp.x, hb = !!inp.hand, dry = this.owned && this.fuel <= 0, wet = weather.wet || 0; this.sT -= dt;
    if (this.sT <= 0) { this.sT = 0.2; const e = world.onRoad(this.pos.x, this.pos.z); this.ground = e ? (e.paved === false ? 1 : 0) : 2; } // 0 goudron, 1 latérite, 2 hors route
    const g = this.ground, grip = M.g * (U.grip || 1) * (g ? (M.tt ? 0.8 : 0.58) : 1 - 0.28 * wet), vmax = dry ? 2.2 : this.maxSpeed * (g === 2 ? (M.tt ? 0.9 : 0.72) : g ? (M.tt ? 1 : 0.88) : 1), boost = U.engine || 1; let v = this.speed, a, lat = this.lat;
    if (acc > 0.05) a = v < -0.3 ? 15 : M.a * boost * acc * Math.max(0, 1 - Math.pow(Math.max(0, v) / vmax, 2.4)) * (hb ? 0.5 : 1); else if (acc < -0.05) a = v > 0.3 ? -13 * (U.brake || 1) * (g ? 0.75 : 1 - 0.2 * wet) * -acc : v > -5.5 ? 5 * acc : 0; else a = -Math.sign(v) * Math.min(Math.abs(v) / dt, 1.5 + 0.022 * v * v);
    if (hb && Math.abs(v) > 0.2) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, 4.5); if (v > vmax + 0.3) a = Math.min(a, -4);
    this.stop = (acc < -0.05 && v > 0.3) || hb; v += a * dt; this.accX += (a - this.accX) * Math.min(1, dt * 8); this.steer += (st - this.steer) * Math.min(1, dt * (Math.abs(st) > Math.abs(this.steer) ? 5 : 9));
    const sv = Math.abs(v), w = -this.steer * M.t * Math.min(1, sv / 4.5) * (1 - Math.min(0.6, sv / 44)) * (hb && sv > 4 ? 1.6 : 1) * Math.sign(v || 1), dh = w * dt; this.yaw = w; this.heading += dh;
    { // la vitesse garde sa direction, les pneus la ramènent dans l'axe : c'est ce qui fait la glisse
      const c = Math.cos(dh), s = Math.sin(dh), v1 = v * c + lat * s, l1 = lat * c - v * s, l2 = l1 * Math.exp(-grip * (hb ? (this.isMoto ? 0.42 : 0.2) : 1) * dt); v = Math.sign(v1 || 1) * Math.sqrt(v1 * v1 + Math.max(0, l1 * l1 - l2 * l2) * 0.82); lat = l2; }
    this.slip = Math.abs(lat); this.spin = acc > 0.6 && sv < 5 && v >= 0 ? (g ? 1 : 0.35) : 0;
    let s = Math.sin(this.heading), c = Math.cos(this.heading), px = this.pos.x, pz = this.pos.z; this.pos.x += (s * v + c * lat) * dt; this.pos.z += (c * v - s * lat) * dt;
    // chocs : chaque cercle est repoussé, le véhicule glisse le long du mur et pivote
    let nx = 0, nz = 0, rot = 0, I = 0.6, n = 0, hitV = null; for (const z of this.ring) I += z * z;
    for (const z of this.ring) {
      const ox = this.pos.x + s * z, oz = this.pos.z + c * z; _c.set(ox, 0, oz); let h = world.resolve(_c, this.cr);
      for (const o of others) { if (o === this) continue; const ddx = o.pos.x - ox, ddz = o.pos.z - oz, far = (o.b ? Math.max(o.b.z1, -o.b.z0) : 1) + this.cr + 0.6; if (ddx * ddx + ddz * ddz > far * far) continue; const os = Math.sin(o.heading), oc = Math.cos(o.heading); for (const q of o.ring || [0]) { const dx = _c.x - o.pos.x - os * q, dz = _c.z - o.pos.z - oc * q, rr = this.cr + (o.cr || o.radius), d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), k = rr - d; _c.x += dx / d * k; _c.z += dz / d * k; h = true; hitV = o; } } }
      if (h) { const dx = _c.x - ox, dz = _c.z - oz; if (dx * dx + dz * dz < 1e-9) continue; nx += dx; nz += dz; rot += z * (dx * c - dz * s); n++; }
    }
    this.imp = 0;
    if (n) {
      this.pos.x += nx / n; this.pos.z += nz / n; this.heading += clamp(rot / I, -0.12, 0.12); const l = Math.hypot(nx, nz) || 1, ux = nx / l, uz = nz / l; s = Math.sin(this.heading); c = Math.cos(this.heading); let vx = s * v + c * lat, vz = c * v - s * lat; const vn = vx * ux + vz * uz;
      if (vn < 0) { this.imp = -vn; vx -= ux * vn * 1.15; vz -= uz * vn * 1.15; const k = 1 - Math.min(0.55, -vn * 0.05) - Math.min(0.5, dt * 1.6); vx *= k; vz *= k; v = vx * s + vz * c; lat = vx * c - vz * s; if (-vn > 1.3) this.bumped = true; if (-vn > 2) { this.sp.vp += Math.min(1.4, -vn * 0.12) * (v >= 0 ? 1 : -1); this.sp.vr += (Math.random() - 0.5) * 0.12 * -vn; } if (hitV && hitV.bump) hitV.bump(ux * vn * 0.09, uz * vn * 0.09); }
    }
    this.speed = v; this.lat = lat; const moved = Math.hypot(this.pos.x - px, this.pos.z - pz); if (this.owned) this.fuel = Math.max(0, this.fuel - moved * this.perM * (U.eco || 1) * (1 - 0.06 * niveau('temperance')));
    this.dirt.value = clamp(this.dirt.value + moved * (g ? 1 / 900 : wet > 0.3 ? 1 / 1800 : 1 / 7000), 0.02, 1); this.moved = (this.moved || 0) + moved; this.lift = this.isMoto && this.type !== 'trike' ? (this.lift || 0) + (((acc > 0.9 && v > 1 && v < 9 ? 0.045 : 0)) - (this.lift || 0)) * Math.min(1, dt * 5) : 0;
    this.pos.y = world.groundY(this.pos.x, this.pos.z); this.mesh.rotation.y = this.heading; this.visual(dt);
  }
  dispose() { this.dead = true; for (const r of this.riders) r.dispose(); this.riders = []; for (const f of this.figs) foule.remove(f); this.figs = []; this.scene.remove(this.mesh); this.b.free(); }
}

// repousse une personne (ou un cercle) hors d'un véhicule
export function pushFrom(p, v, r) {
  const ex = p.x - v.pos.x, ez = p.z - v.pos.z, far = Math.max(v.b.z1, -v.b.z0) + r + 0.4; if (ex * ex + ez * ez > far * far) return false; const s = Math.sin(v.heading), c = Math.cos(v.heading); let hit = false;
  for (const z of v.ring) { const dx = p.x - v.pos.x - s * z, dz = p.z - v.pos.z - c * z, rr = v.cr * 0.94 + r, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); p.x += dx / d * (rr - d); p.z += dz / d * (rr - d); hit = true; } } return hit;
}

// ---------- suivi du réseau : au hasard (circulation) ou le long d'un itinéraire (zémidjan, taxi) ----------
const _p = { x: 0, z: 0, h: 0 };
export class Nav {
  constructor(world) { this.world = world; this.side = world.cfg.left ? -1 : 1; this.busy = new Map(); }
  len(a, b) { const n = this.world.nodes; return Math.hypot(n[b].x - n[a].x, n[b].z - n[a].z) || 0.1; }
  edge(a, b) { return this.world.nodes[a].adj.find(e => e.to === b) || this.world.nodes[a].adj[0]; }
  pick(at, from) {
    const n = this.world.nodes, adj = n[at].adj; let opts = adj.filter(e => e.cls <= 3 && e.ok && e.to !== from);
    if (!opts.length) opts = adj.filter(e => e.cls <= 3 && e.ok); if (!opts.length) opts = adj.filter(e => e.cls <= 3); if (!opts.length) return null;
    if (from < 0) return opts[Math.random() * opts.length | 0];
    const fx = n[at].x - n[from].x, fz = n[at].z - n[from].z, fl = Math.hypot(fx, fz) || 1; let tot = 0;
    const ws = opts.map(e => { const dx = n[e.to].x - n[at].x, dz = n[e.to].z - n[at].z, dl = Math.hypot(dx, dz) || 1, dot = (fx * dx + fz * dz) / (fl * dl); const w = (dot > 0.8 ? 5 : dot > -0.2 ? 1.6 : 0.15) * (e.cls <= 2 ? 3.4 : 1); tot += w; return w; });
    let r = Math.random() * tot; for (let i = 0; i < opts.length; i++) { r -= ws[i]; if (r <= 0) return opts[i]; } return opts[0];
  }
  // point de la voie a -> b, à la distance t de a
  on(a, b, e, len, t, moto) { const n = this.world.nodes, A = n[a], B = n[b], dx = (B.x - A.x) / len, dz = (B.z - A.z) / len, l = Math.min(moto ? 3.6 : 2.9, e.w / (moto ? 3.2 : 4)) * this.side; return { x: A.x + dx * t - dz * l, z: A.z + dz * t + dx * l, dx, dz }; }
  point(a, moto) { return this.on(a.a, a.b, a.edge, a.len, Math.min(a.len, a.t), moto); }
  // rue suivante choisie à l'avance : virage arrondi, clignotant, freinage
  plan(v) {
    const a = v.ai; a.cor = null; let e; if (a.path) { if (a.pi >= a.path.length - 1) return; e = this.edge(a.b, a.path[a.pi + 1]); } else e = this.pick(a.b, a.a); if (!e) return;
    const len2 = this.len(a.b, e.to), m = v.isMoto, R = Math.min(m ? 6.5 : 8.5, a.len * 0.45, len2 * 0.45), P = this.on(a.a, a.b, a.edge, a.len, a.len - R, m), Q = this.on(a.b, e.to, e, len2, R, m), cr = P.dx * Q.dz - P.dz * Q.dx, dot = P.dx * Q.dx + P.dz * Q.dz; let k = Math.abs(cr) > 0.12 ? ((Q.x - P.x) * Q.dz - (Q.z - P.z) * Q.dx) / cr : -1; if (k < 0 || k > R * 3) k = dot < -0.5 ? 6 : Math.hypot(Q.x - P.x, Q.z - P.z) * 0.5;
    const phi = Math.acos(clamp(dot, -1, 1)); a.cor = { e, len2, R, P, Q, C: { x: P.x + P.dx * k, z: P.z + P.dz * k }, vc: phi < 0.3 ? 99 : Math.max(2.2, (m ? 11 : 10) - 4 * phi), sig: phi < 0.55 ? 0 : cr > 0 ? 2 : 1, node: a.b, big: this.world.nodes[a.b].adj.length > 2 };
  }
  curve(c, u, o) { const i = 1 - u; o.x = i * i * c.P.x + 2 * i * u * c.C.x + u * u * c.Q.x; o.z = i * i * c.P.z + 2 * i * u * c.C.z + u * u * c.Q.z; const dx = i * (c.C.x - c.P.x) + u * (c.Q.x - c.C.x), dz = i * (c.C.z - c.P.z) + u * (c.Q.z - c.C.z); o.h = Math.atan2(dx, dz); return o; }
  start(v, a, b) { if (v.ai && v.ai.hold !== undefined && this.busy.get(v.ai.hold) === v) this.busy.delete(v.ai.hold); v.ai = Object.assign(v.ai || {}, { a, b, edge: this.edge(a, b), t: 0, len: this.len(a, b), wait: 0, done: false, path: null, prev: null, off: 0, offT: 0, offD: 0, hold: undefined, jam: 0, free: 0 }); this.plan(v); const p = this.point(v.ai, v.isMoto); v.pos.set(p.x, 0, p.z); v.heading = Math.atan2(p.dx, p.dz); v.mesh.rotation.y = v.heading; v.speed = v.lat = 0; v.shove.x = v.shove.z = 0; }
  route(v, path) { this.start(v, path[0], path[1]); v.ai.path = path; v.ai.pi = 1; this.plan(v); }
  // distance libre devant, dans un couloir décalé de `off` (vers la gauche)
  gap(v, obstacles, off, reach) {
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading), nose = v.b.z1, half = v.cr + 0.22; let g = 1e3, who = null; this.yield = false;
    for (const o of obstacles) {
      if (o.ref === v) continue; const dx = o.x - v.pos.x, dz = o.z - v.pos.z, al = dx * fx + dz * fz; if (al < -6 || al > reach + nose + 9) continue;
      if (o.v > 1 && v.speed > 0.6) { // trajectoires qui se croisent : passe d'abord celui qui arrive le premier
        const ox = Math.sin(o.h) * o.v, oz = Math.cos(o.h) * o.v, cr = fx * oz - fz * ox; if (Math.abs(cr) > 0.45 * o.v) {
          const me = (dx * oz - dz * ox) / cr, him = (dx * fz - dz * fx) / cr, d = me - nose - (o.r || 0.4) - 0.7; // distance jusqu'au point de croisement, temps de l'autre
          if (me > 0 && me < reach + nose + 4 && him > -0.9 && him < 2.6 && Math.abs(him - me / v.speed) < 1.5 && (him < me / v.speed - 0.05 || him < 0.25) && d < g && d > -1.2) { g = Math.max(0.2, d); who = null; this.yield = true; continue; }
        }
      }
      if (al < 0.3 || al > reach + nose + (o.r || 0)) continue; const R = o.ref && o.ref.pos; if (R && (R.x - v.pos.x) * fx + (R.z - v.pos.z) * fz < 0 && Math.cos((o.h || 0) - v.heading) > 0.4) continue; // l'autre est derrière moi : à lui de freiner
      const side = dx * fz - dz * fx - off * Math.min(1, al / 4); if (Math.abs(side) < half + (o.r || 0.4)) { const q = al - nose - (o.r || 0.4); if (q < g) { g = q; who = o; this.yield = false; } } } return { g, who };
  }
  // fait avancer le véhicule ; renvoie true quand un itinéraire est terminé
  step(v, dt, obstacles, cruise) {
    const a = v.ai; if (!a || !a.edge) return false; const remain = a.len - a.t, last = a.path && a.pi >= a.path.length - 1, reach = 4 + v.speed * 1.5, cor = a.cor, B = 3.2; let want = a.edge.cls <= 2 ? cruise : cruise * (a.edge.paved === false ? 0.6 : 0.75);
    if (last) want = Math.min(want, 0.5 + Math.sqrt(2 * 2.4 * Math.max(0, remain - 0.4))); if (cor && cor.vc < 50) want = Math.min(want, Math.sqrt(cor.vc * cor.vc + 2 * B * Math.max(0, remain - cor.R))); if (a.prev && a.t < a.prev.R) want = Math.min(want, a.prev.vc);
    // carrefour : un seul véhicule à la fois dans le croisement
    if (cor && cor.big && remain < cor.R + 9) { const o = this.busy.get(cor.node); if (!o || o === v || o.dead || !o.ai || o.ai.hold !== cor.node) { this.busy.set(cor.node, v); a.hold = cor.node; } else if (!(a.free > 0)) { want = Math.min(want, Math.sqrt(2 * B * Math.max(0, remain - cor.R - 0.8))); if (v.speed < 0.4 && (a.jam = (a.jam || 0) + dt) > 5) { a.free = 4; a.jam = 0; } } }
    if (a.free > 0) a.free -= dt; if (a.hold !== undefined && a.hold !== a.b && a.t > (a.prev ? a.prev.R : 3) + 1.5) { if (this.busy.get(a.hold) === v) this.busy.delete(a.hold); a.hold = undefined; }
    // véhicule ou piéton devant : on suit, on double si c'est immobile
    const { g, who } = this.gap(v, obstacles, a.off, reach); let blocked = false; if (this.yield && (a.ced = (a.ced || 0) + dt) < 6) want = Math.min(want, Math.sqrt(2 * 5 * Math.max(0, g - 0.6))); else if (!this.yield) a.ced = 0;
    if (who) { const vo = who.v ? Math.max(0, who.v * Math.cos(wrapA((who.h || 0) - v.heading))) : 0, s0 = v.isMoto ? 0.9 : 1.6; want = Math.min(want, g < s0 ? 0 : vo + Math.sqrt(2 * 4.5 * (g - s0)) * (vo > 1 ? 0.6 : 0.85)); blocked = g < s0 + 2.5 && vo < 1; }
    a.wait = blocked ? a.wait + dt : Math.max(0, a.wait - dt * 2); const sd = this.side, room = a.edge.w > 5.5 && !(cor && remain < cor.R + 3);
    if (blocked && room && !a.offT && a.wait > (v.isMoto ? 0.4 : 1.6)) for (const o of v.isMoto ? [1.5 * sd, -1.2 * sd, 2.6 * sd] : [2.9 * sd]) if (this.gap(v, obstacles, o, 14).g > 9) { a.offT = o; a.offD = 0; break; } // positif = vers la gauche de la route
    if (a.offT) { a.offD += v.speed * dt; if (a.offD > 7 && this.gap(v, obstacles, 0, 9).g > 6) a.offT = 0; if (a.offD > 40) a.offT = 0; } a.off += clamp(a.offT - a.off, -dt * (v.isMoto ? 2.6 : 1.9), dt * (v.isMoto ? 2.6 : 1.9)) * Math.min(1, v.speed / 1.5 + 0.15);
    if (blocked && a.wait > 14) want = Math.max(want, 1.6); // évite les blocages définitifs
    const v0 = v.speed; v.speed = Math.max(0, v0 + clamp(want - v0, -9 * dt, (v.isMoto ? 3.6 : v.model.a * 0.36) * dt)); v.accX += ((v.speed - v0) / Math.max(dt, 1e-3) - v.accX) * Math.min(1, dt * 7); a.t += v.speed * dt; v.stop = v.accX < -1.2 || v.speed < 0.3; v.blink = cor && cor.sig && remain < 24 ? cor.sig : a.prev && a.t < a.prev.R + 2 ? a.prev.sig : a.offT ? (a.offT > 0 ? 1 : 2) : 0;
    while (a.t >= a.len) { if (!a.cor) { a.t = a.len; if (a.path) a.done = true; else { const n = this.world.nodes[a.b]; if (!n.adj.length) break; a.t = 0; a.prev = null; const e = n.adj[0]; a.a = a.b; a.b = e.to; a.edge = e; a.len = this.len(a.a, a.b); this.plan(v); } break; } const c = a.cor; a.t -= a.len; a.a = a.b; a.b = c.e.to; a.edge = c.e; a.len = c.len2; a.prev = c; if (a.path) a.pi++; this.plan(v); }
    const c1 = a.cor, r1 = a.len - a.t; if (c1 && r1 < c1.R) this.curve(c1, 0.5 * (1 - r1 / c1.R), _p); else if (a.prev && a.t < a.prev.R) this.curve(a.prev, 0.5 + 0.5 * a.t / a.prev.R, _p); else { const q = this.point(a, v.isMoto); _p.x = q.x; _p.z = q.z; _p.h = Math.atan2(q.dx, q.dz); }
    const s = v.shove; s.x *= Math.exp(-dt * 1.4); s.z *= Math.exp(-dt * 1.4); v.ground = a.edge.paved === false ? 1 : 0; const dOff = a.offT || a.off ? Math.atan2((a.offT - a.off) * 0.5, 5) * Math.min(1, v.speed / 3) : 0;
    v.pos.x = _p.x + Math.cos(_p.h) * a.off + s.x; v.pos.z = _p.z - Math.sin(_p.h) * a.off + s.z; v.pos.y = this.world.groundY(v.pos.x, v.pos.z); const d = wrapA(_p.h + dOff - v.heading), turn = d * Math.min(1, dt * 9); v.heading += turn; const w = dt > 0 ? turn / dt : 0; v.yaw += (w - v.yaw) * Math.min(1, dt * 8); v.steer += (clamp(-v.yaw * 2.6 / Math.max(2, v.speed), -1, 1) - v.steer) * Math.min(1, dt * 6);
    v.mesh.rotation.y = v.heading; v.visual(dt); return !!a.done && v.speed < 0.6;
  }
}

export class Traffic {
  constructor(scene, world, quality, center, cam) {
    this.scene = scene; this.world = world; this.cars = []; this.nav = new Nav(world); this.cam = cam; this.R = quality === 'low' ? 150 : quality === 'medium' ? 200 : 260;
    const cfg = world.cfg, rng = Math.random, n = quality === 'low' ? 13 : quality === 'medium' ? 27 : 54, mix = MIX[world.id] || MIX.lome, afr = !cfg.style;
    for (let i = 0; i < n; i++) {
      const type = pickType(mix, rng()), o = { rhd: !!cfg.left, plate: rng() * 3 | 0 }; let color = PALETTE[rng() * PALETTE.length | 0]; if (afr && /taxi|minibus|trike|truck|hatch/.test(type) && rng() < 0.75) o.slogan = rng() * 8 | 0;
      if (MODELS[type].two) color = MOTO_COL[rng() * MOTO_COL.length | 0]; else if (type === 'taxi') color = cfg.taxi; else if (type === 'minibus') color = world.id === 'lagos' ? 0xf2c200 : rng() < 0.7 ? 0xeeeeea : color; else if (type === 'bus') color = world.id === 'london' ? 0xc8102e : world.id === 'paris' ? 0x3d8f6a : 0x2d6fa3; else if (type === 'truck') color = [0x2d6fa3, 0xc9a227, 0x8a2a2a, 0xe6e6e2][rng() * 4 | 0];
      const v = new Vehicle(type, color, scene, o), two = v.isMoto; v.ai = { cruise: (two ? 8.8 : type === 'bus' || type === 'truck' ? 6.8 : 8) + rng() * 3.2 }; v.crew(two ? (rng() < 0.42 ? 2 : 1) : type === 'bus' ? 8 + (rng() * 14 | 0) : type === 'minibus' ? 4 + (rng() * 5 | 0) : type === 'taxi' ? 1 + (rng() * 4 | 0) : 1 + (rng() * 2.4 | 0)); this.cars.push(v); this.spawn(v, center, true);
    }
  }
  // rue fermée le temps d'une scène : ceux qui sont dedans repartent d'ailleurs, les autres s'arrêtent au bord
  ferme(x, z, r) { this.clos = { x, z, r }; const pp = { x, z }; for (const v of this.cars) for (let k = 0; k < 8 && Math.hypot(v.pos.x - x, v.pos.z - z) < r + 4; k++) this.spawn(v, pp, true); }
  allure(v) { const c = this.clos, u = v.ai.cruise; if (!c) return u; const s = Math.sin(v.heading), k = Math.cos(v.heading), dx = c.x - v.pos.x, dz = c.z - v.pos.z, al = dx * s + dz * k, la = Math.abs(dx * k - dz * s); if (la > c.r || al < 0 || al > c.r + 34) return u; v.ai.wait = 0; return Math.min(u, Math.sqrt(6 * Math.max(0, al - Math.sqrt(c.r * c.r - la * la) - v.b.z1))); }
  // le champ de la caméra : rien n'apparaît sous les yeux du joueur
  seen(x, z) { const c = this.cam; if (!c) return false; const dx = x - c.position.x, dz = z - c.position.z, e = c.matrixWorld.elements, d = Math.hypot(dx, dz) || 1; return d < 170 && (-e[8] * dx - e[10] * dz) / d > 0.4; }
  spawn(v, c, jump) {
    const w = this.world, N = w.nodes; if (!this.ids || Math.abs(c.x - this.idc.x) + Math.abs(c.z - this.idc.z) > 40) { this.idc = { x: c.x, z: c.z }; this.ids = w.nodesNear(c.x, c.z, this.R).filter(i => w.comp[i] === w.mainComp && N[i].adj.some(e => e.cls <= 3)); }
    let ids = this.ids; if (!ids.length) ids = [w.nearestMain(c.x, c.z)];
    for (let k = 0; k < 24; k++) {
      const a = ids[Math.random() * ids.length | 0], n = N[a], big = n.adj.some(e => e.cls <= 2), d = Math.hypot(n.x - c.x, n.z - c.z); if (this.clos && k < 23 && Math.hypot(n.x - this.clos.x, n.z - this.clos.z) < this.clos.r + 14) continue; if (k < 18 && !big && Math.random() < 0.8) continue; if (d < (jump ? 14 : 60) || (!jump && this.seen(n.x, n.z))) { if (k < 23) continue; }
      if (k < 22 && this.cars.some(o => o !== v && Math.abs(o.pos.x - n.x) + Math.abs(o.pos.z - n.z) < 13)) continue; const e = this.nav.pick(a, -1); if (!e) continue; this.nav.start(v, a, e.to); v.speed = 5; return;
    }
  }
  update(dt, extraObstacles, pp) {
    const jump = !pp || !this.p0 || Math.abs(pp.x - this.p0.x) + Math.abs(pp.z - this.p0.z) > 90; if (pp) this.p0 = { x: pp.x, z: pp.z };
    const obs = extraObstacles.slice(); for (const c of this.cars) c.obs(obs);
    for (const v of this.cars) { if (pp) { const d = Math.hypot(v.pos.x - pp.x, v.pos.z - pp.z); if (d > this.R * 1.25 || (jump && d > this.R * 0.5)) this.spawn(v, pp, jump); } this.nav.step(v, dt, obs, this.allure(v)); }
    // dernier recours : deux carrosseries qui se touchent s'écartent, la plus légère cède
    const C = this.cars; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const p = C[i], q = C[j], X = q.pos.x - p.pos.x, Z = q.pos.z - p.pos.z, far = p.b.z1 + q.b.z1 + 1; if (X * X + Z * Z > far * far) continue; const ps = Math.sin(p.heading), pc = Math.cos(p.heading), qs = Math.sin(q.heading), qc = Math.cos(q.heading); let best = 0, bx = 0, bz = 0;
      for (const u of p.ring) for (const w of q.ring) { const dx = X + qs * w - ps * u, dz = Z + qc * w - pc * u, d = Math.hypot(dx, dz), k = p.cr + q.cr - 0.08 - d; if (k > best && d > 1e-3) { best = k; bx = dx / d; bz = dz / d; } }
      if (best > 0) { const wp = p.isMoto ? (q.isMoto ? 0.5 : 0.92) : q.isMoto ? 0.08 : 0.5, k = Math.min(best, 2.2 * dt); p.shove.x -= bx * k * wp; p.shove.z -= bz * k * wp; q.shove.x += bx * k * (1 - wp); q.shove.z += bz * k * (1 - wp); const back = ps * X + pc * Z > 0 ? p : q; back.speed *= Math.exp(-dt * 5); }
    }
  }
  dispose() { for (const c of this.cars) c.dispose(); this.cars = []; }
}
