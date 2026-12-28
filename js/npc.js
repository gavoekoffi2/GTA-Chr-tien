// Habitants : piétons qui suivent les vraies rues, personnages de mission, repères lumineux.
import * as THREE from 'three';
import { createCharacter, CHARACTERS } from './characters.js';
import { S } from './state.js';
import { dress } from './dress.js';

const KIDS = ['enfant', 'fillette'], NOT_ADULT = k => KIDS.includes(k);
// répartition des passants : beaucoup de mamans en pagne, comme dans les rues de Lomé
const STREET = ['maman', 'kofi', 'abla', 'papa', 'esi', 'jeune', 'maman', 'kodjo', 'tonton', 'enfant', 'abla', 'yao', 'sena', 'ama', 'fillette', 'edem', 'maman', 'ouvrier', 'mensah', 'sportif', 'akou', 'papa'];
const hash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 2147483647; for (let i = 0; i < 6; i++) h = h * 16807 % 2147483647; return () => (h = h * 16807 % 2147483647) / 2147483647; };

export function npcId(want) { // évite que le PNJ soit le sosie du joueur
  if (want !== S.char) return want;
  const g = CHARACTERS[want].g; return Object.keys(CHARACTERS).find(k => k !== want && CHARACTERS[k].g === g && !NOT_ADULT(k)) || 'kofi';
}

export class Crowd {
  constructor(scene, world, quality) { this.scene = scene; this.world = world; this.peds = []; this.statics = []; this.n = quality === 'low' ? 5 : quality === 'medium' ? 8 : 15; }
  async init(center) {
    const ids = STREET.filter(k => k !== S.char);
    const jobs = [];
    for (let i = this.n - 1; i >= 0; i--) jobs.push(createCharacter(ids[i % ids.length]).then(ch => dress(ch, Math.random, this.n < 12 ? 512 : 1024)).then(ch => {
      if (this.dead) { ch.dispose(); return; }
      const p = { ch, speed: 1.15 + Math.random() * 0.4, side: Math.random() < 0.5 ? 1 : -1, pause: 0, greeted: 0, vend: i % 4 === 0 && ['maman', 'abla', 'esi'].includes(ch.id) && !ch.carries };
      this.scene.add(ch.root); this.peds.push(p); this.place(p, center, 15, 150); ch.play('walk_neutral', 0, p.speed / 1.35);
    }));
    await Promise.allSettled(jobs);
  }
  len(a, b) { const n = this.world.nodes; return Math.hypot(n[b].x - n[a].x, n[b].z - n[a].z) || 0.1; }
  place(p, c, rmin, rmax) {
    const w = this.world; p.post = null;
    if (p.vend) { const l = w.inst.stall.filter(s => Math.hypot(s[0] - c.x, s[2] - c.z) < rmax && !this.peds.some(q => q !== p && q.post === s)); if (l.length) { const s = p.post = l[Math.random() * l.length | 0], a = s[4], k = w.onRoad(s[0] + Math.sin(a) * 2.6, s[2] + Math.cos(a) * 2.6) ? -1 : 1; p.ch.root.position.set(s[0] + Math.sin(a) * 1.25 * k - Math.cos(a) * 0.55, w.groundY(s[0], s[2]), s[2] + Math.cos(a) * 1.25 * k + Math.sin(a) * 0.55); p.ch.root.rotation.y = a + (k > 0 ? Math.PI : 0); p.face = p.ch.root.rotation.y; return; } }
    let ids = w.nodesNear(c.x, c.z, rmax).filter(i => w.nodes[i].adj.length && Math.hypot(w.nodes[i].x - c.x, w.nodes[i].z - c.z) >= rmin);
    if (!ids.length) ids = [w.nearestNode(c.x, c.z)];
    const a = ids[Math.random() * ids.length | 0], adj = w.nodes[a].adj, e = adj[Math.random() * adj.length | 0];
    p.a = a; p.b = e.to; p.edge = e; p.len = this.len(a, e.to); p.t = Math.random() * p.len;
    const q = this.point(p); p.ch.root.position.set(q.x, w.groundY(q.x, q.z), q.z);
  }
  point(p) { const n = this.world.nodes, A = n[p.a], B = n[p.b], u = p.t / p.len, dx = (B.x - A.x) / p.len, dz = (B.z - A.z) / p.len, off = (p.edge.w / 2 + (p.edge.cls <= 3 ? 1.4 : -0.6)) * p.side; return { x: A.x + (B.x - A.x) * u - dz * off, z: A.z + (B.z - A.z) * u + dx * off }; }
  update(dt, pp, center = pp) {
    const w = this.world;
    for (const p of this.peds) {
      const pos = p.ch.root.position, dist = Math.abs(pos.x - center.x) + Math.abs(pos.z - center.z);
      if (dist > 190) { p.goto = null; this.place(p, center, center === pp ? 70 : 12, 150); }
      p.ch.root.visible = dist < 140;
      if (p.pause > 0) { p.pause -= dt; if (p.pause <= 0) { if (p.post) p.actT = 0; else p.ch.play('walk_neutral', 0.3, p.speed / 1.35); } p.ch.update(dt); continue; }
      if (p.post) { p.actT = (p.actT || 0) - dt; if (p.actT <= 0) { p.actT = 4 + Math.random() * 6; p.ch.root.rotation.y = p.face; p.ch.play(['idle_neutral_01', 'idle_look_around_01', 'gestic_talk_neutral_01', 'idle_breathe_01'][Math.random() * 4 | 0], 0.4); } if (dist < 90) p.ch.update(dt); continue; }
      if (p.goto) { // rejoint un point précis (fête de louange, concert)
        const g = p.goto, dx = g.x - pos.x, dz = g.z - pos.z, d = Math.hypot(dx, dz); if (d > 0.45) { const s = Math.min(3.1, 1.2 + d * 0.25); pos.x += dx / d * s * dt; pos.z += dz / d * s * dt; w.resolve(pos, 0.25); pos.y = w.groundY(pos.x, pos.z); p.ch.root.rotation.y = Math.atan2(dx, dz); p.ch.play(s > 2.3 ? 'run_neutral' : 'walk_neutral', 0.2, s > 2.3 ? s / 3.2 : s / 1.35); } else { p.ch.root.rotation.y = Math.atan2(g.fx - pos.x, g.fz - pos.z); p.ch.play(g.anim || 'claphands_01', 0.3); } p.ch.update(dt); continue; }
      p.t += p.speed * dt;
      if (p.t >= p.len) { const adj = w.nodes[p.b].adj; let opts = adj.filter(e => e.to !== p.a); if (!opts.length) opts = adj; const e = opts[Math.random() * opts.length | 0]; p.t = 0; p.a = p.b; p.b = e.to; p.edge = e; p.len = this.len(p.a, p.b); }
      const q = this.point(p), k = Math.min(1, dt * 3), ox = pos.x, oz = pos.z;
      pos.x += (q.x - pos.x) * k; pos.z += (q.z - pos.z) * k; w.ecarte(pos); w.resolve(pos, 0.3); pos.y = w.groundY(pos.x, pos.z);
      const mx = pos.x - ox, mz = pos.z - oz; if (mx * mx + mz * mz > 1e-6) { let d = Math.atan2(mx, mz) - p.ch.root.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; p.ch.root.rotation.y += d * Math.min(1, dt * 6); }
      if (dist < 90) p.ch.update(dt);
    }
    for (const s of this.statics) this.updateStatic(s, dt, pp);
  }
  nearestPed(pp, r) { let best = null, bd = r; for (const p of this.peds) { const d = Math.hypot(p.ch.root.position.x - pp.x, p.ch.root.position.z - pp.z); if (d < bd) { bd = d; best = p; } } return best; }
  stop(p, pp, secs = 5) { p.pause = secs; p.ch.root.rotation.y = Math.atan2(pp.x - p.ch.root.position.x, pp.z - p.ch.root.position.z); p.ch.play('gestic_talk_neutral_01', 0.3); }
  obstacles() { const o = []; for (const p of this.peds) o.push({ x: p.ch.root.position.x, z: p.ch.root.position.z, r: 0.35 }); for (const s of this.statics) if (s.ch.root.visible) o.push({ x: s.ch.root.position.x, z: s.ch.root.position.z, r: 0.35 }); return o; }

  // personnages de mission
  async addStatic(id, x, z, face = 0, anim = 'idle_neutral_01', name = '', libre = false) {
    const ch = await createCharacter(npcId(id)); if (['esi', 'sena', 'maman', 'abla', 'papa', 'tonton', 'fillette', 'jeune'].includes(ch.id)) await dress(ch, hash(name || id + x), this.n < 6 ? 512 : 1024, libre); const f = this.world.freeNear(x, z, 0.6);
    ch.root.position.set(f.x, this.world.groundY(f.x, f.z), f.z); ch.root.rotation.y = face; this.scene.add(ch.root); ch.play(anim || 'idle_neutral_01', 0);
    const s = { ch, name, follow: false, base: anim || 'idle_neutral_01', maxSpeed: 5.5, get x() { return ch.root.position.x; }, get z() { return ch.root.position.z; } };
    this.statics.push(s); return s;
  }
  removeStatic(s) { const i = this.statics.indexOf(s); if (i >= 0) this.statics.splice(i, 1); s.ch.dispose(); }
  updateStatic(s, dt, pp) {
    const pos = s.ch.root.position;
    if (s.follow) {
      if (pp.inVehicle) { s.ch.root.visible = false; pos.x = pp.x; pos.z = pp.z; }
      else {
        if (!s.ch.root.visible) { s.ch.root.visible = true; const f = this.world.freeNear(pp.x + 1.2, pp.z + 0.8, 0.5); pos.x = f.x; pos.z = f.z; }
        const dx = pp.x - pos.x, dz = pp.z - pos.z, d = Math.hypot(dx, dz);
        if (d > 2.0) { const sp = Math.min(s.maxSpeed, d > 6 ? 5.5 : 2.2, s.maxSpeed); pos.x += dx / d * sp * dt; pos.z += dz / d * sp * dt; this.world.resolve(pos, 0.3); s.ch.root.rotation.y = Math.atan2(dx, dz); if (sp > 3) s.ch.play('run_neutral', 0.2, sp / 3.2); else s.ch.play('walk_neutral', 0.2, sp / 1.35); if (d > 60) { const f = this.world.freeNear(pp.x + 1.5, pp.z + 1, 0.5); pos.x = f.x; pos.z = f.z; } }
        else s.ch.play('idle_neutral_01', 0.3);
        pos.y = this.world.groundY(pos.x, pos.z);
      }
    }
    if (Math.abs(pos.x - pp.x) + Math.abs(pos.z - pp.z) < 120) s.ch.update(dt);
  }
  dispose() { this.dead = true; for (const p of this.peds) p.ch.dispose(); for (const s of this.statics) s.ch.dispose(); this.peds = []; this.statics = []; }
}

// Repère lumineux (mission, objet à ramasser)
const beamGeo = new THREE.CylinderGeometry(0.98, 0.98, 1.15, 40, 1, true);
let _beamTex, _ringTex;
function beamTex() { if (_beamTex) return _beamTex; const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(0.25, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return _beamTex = new THREE.CanvasTexture(cv); }
function ringTex() { if (_ringTex) return _ringTex; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 30, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.62, 'rgba(255,255,255,.16)'); gr.addColorStop(0.8, 'rgba(255,255,255,.95)'); gr.addColorStop(0.9, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return _ringTex = new THREE.CanvasTexture(cv); }
const diaGeo = new THREE.ConeGeometry(0.15, 0.2, 4, 1).rotateX(Math.PI);
export function makeMarker(color = 0xf5c542, beam = true) {
  const g = new THREE.Group();
  const d = new THREE.Mesh(diaGeo, new THREE.MeshBasicMaterial({ color, toneMapped: false })); d.position.y = 2.45; g.add(d);
  if (beam) { const b = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ map: beamTex(), color, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); b.position.y = 0.6; g.add(b);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: ringTex(), color, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.09; g.add(r); }
  g.traverse(o => o.layers.set(1)); g.userData.dia = d; return g; // calque 1 : masqué pendant les plans filmés et les photos
}
// grand rayon de lumière au-dessus d'une mission : on le voit de loin, par-dessus les toits, et il s'efface quand on arrive
const phareGeo = new THREE.CylinderGeometry(1, 1, 110, 20, 1, true).translate(0, 55, 0);
let _phareTex;
function phareTex() { if (_phareTex) return _phareTex; const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return _phareTex = new THREE.CanvasTexture(cv); }
export function makePhare(color) { const m = new THREE.Mesh(phareGeo, new THREE.MeshBasicMaterial({ map: phareTex(), color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false })); m.layers.set(1); return m; }
export function reglePhare(m, d) { m.material.opacity = 0.7 * THREE.MathUtils.smoothstep(d, 14, 70); m.visible = m.material.opacity > 0.01; const r = Math.max(0.8, Math.min(5, d * 0.008)); m.scale.set(r, 1, r); }
export function makeItem(color = 0xf5c542) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, roughness: 0.5 })); m.position.y = 1.0; m.castShadow = true; g.add(m);
  const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 24), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.09; g.add(r);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.3, 24, 1, true), new THREE.MeshBasicMaterial({ map: beamTex(), color: 0xffe9a0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); b.position.y = 0.7; g.add(b);
  r.layers.set(1); b.layers.set(1); // repères de jeu : masqués pendant les plans filmés et les photos
  g.userData.box = m; return g;
}
