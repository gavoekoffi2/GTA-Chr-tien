// Arbres et cocotiers : troncs ramifiés, feuillage photo, vent ; version détaillée de près, allégée de loin.
import * as THREE from 'three';
import { foliage, foliageDepth, ptex, vtex, U } from './surface.js';

const rnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  // tube effilé le long de points
  tube(pts, r0, r1, seg, uv = 1.2) {
    const k0 = this.p.length / 3, V = THREE.Vector3; let len = 0, prev = null; const ref = new V(0.31, 0.2, 0.93);
    pts.forEach((p, i) => { const t = i / (pts.length - 1), d = new V().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(), a = new V().crossVectors(d, ref).normalize(), b = new V().crossVectors(d, a), r = r0 + (r1 - r0) * t; if (prev) len += p.distanceTo(prev); prev = p;
      for (let j = 0; j <= seg; j++) { const g = j / seg * 6.2832, n = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); this.p.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); this.n.push(n.x, n.y, n.z); this.u.push(j / seg * Math.max(1, Math.round(r0 * 5)), len / uv); this.c.push(1, 1, 1); } });
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const a = k0 + i * (seg + 1) + j, b = a + seg + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  card(c, size, q, nrm, shade, fl = 1) { // carte de feuillage
    const k = this.p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = new THREE.Vector3(x * size / 2 * fl, y * size / 2, 0).applyQuaternion(q).add(c); this.p.push(v.x, v.y, v.z); const n = nrm.clone().addScaledVector(v.clone().sub(c), 0.35 / size).normalize(); this.n.push(n.x, n.y, n.z); this.u.push((x + 1) / 2, (y + 1) / 2); this.c.push(shade, shade, shade); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}

function tree(seed, o, lite) {
  const r = rnd(seed), V = THREE.Vector3, W = new Geo(), F = new Geo(), tips = [], top = o.h, C = new V(0, top + o.R * 0.42, 0), bend = (a, b, k, n = 4) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push(new V().lerpVectors(a, b, t).add(new V((r() - 0.5) * k * Math.sin(t * 3.14), k * 0.5 * Math.sin(t * 3.14) * o.arch, (r() - 0.5) * k * Math.sin(t * 3.14)))); } return out; };
  const base = new V(0, -0.1, 0), fork = new V((r() - 0.5) * 0.5, top * 0.62, (r() - 0.5) * 0.5);
  W.tube([base, new V(0, 0.16, 0), new V(0, 0.5, 0), ...bend(new V(0, 1, 0), fork, 0.25, 3).slice(1)], o.t * 1.6, o.t * 0.72, lite ? 5 : 9);
  const limbs = o.limbs, N = lite ? limbs : limbs;
  for (let i = 0; i < N; i++) {
    const a = i / N * 6.283 + r() * 0.7, up = 0.25 + r() * 0.75, L = o.R * (0.55 + r() * 0.3), end = new V(Math.cos(a) * L * (1.15 - up * 0.45), top + up * o.R * o.flat * 0.9, Math.sin(a) * L * (1.15 - up * 0.45)), limb = bend(fork, end, 0.7, lite ? 2 : 5);
    W.tube(limb, o.t * 0.5, o.t * 0.16, lite ? 3 : 6);
    for (let j = 0; j < 4; j++) { const s = limb[Math.min(limb.length - 1, Math.round((0.45 + j * 0.18) * (limb.length - 1)))], a2 = a + (j % 2 ? 1 : -1) * (0.5 + r() * 0.8), l2 = o.R * (0.3 + r() * 0.28), e2 = s.clone().add(new V(Math.cos(a2) * l2, (0.12 + r() * 0.5) * l2 * o.flat * 1.6, Math.sin(a2) * l2)); if (!lite) W.tube(bend(s, e2, 0.3, 2), o.t * 0.15, o.t * 0.05, 4); tips.push(e2, s.clone().lerp(e2, 0.55)); }
    tips.push(end);
  }
  tips.push(new V(0, top + o.R * o.flat, 0));
  const q = new THREE.Quaternion(), e = new THREE.Euler(), n = lite ? Math.round(o.cards * 0.3) : o.cards, sz = o.size * (lite ? 1.6 : 1);
  for (let k = 0; k < n; k++) {
    const t = tips[k % tips.length], c = t.clone().add(new V((r() - 0.5) * o.R * 0.42, (r() - 0.42) * o.R * 0.36 * o.flat, (r() - 0.5) * o.R * 0.42)), d = c.clone().sub(C); d.y /= o.flat; const rel = Math.min(1, d.length() / o.R); d.normalize(); d.y = d.y * 0.7 + 0.42; d.normalize();
    // les cartes suivent la surface de la couronne, un peu inclinées
    const m = new THREE.Matrix4().lookAt(new V(), d, new V(0, 1, 0)); q.setFromRotationMatrix(m); e.set((r() - 0.5) * 1.5, (r() - 0.5) * 1.5, r() * 6.283); q.multiply(new THREE.Quaternion().setFromEuler(e));
    const sh = (0.38 + 0.62 * rel) * (0.62 + 0.5 * Math.max(0, d.y)) * (0.86 + r() * 0.26); F.card(c, sz * (0.75 + r() * 0.5), q, d, Math.min(1.1, sh));
  }
  return { wood: W.build(), leaf: F.build() };
}
function palm(seed, lite) {
  const r = rnd(seed), V = THREE.Vector3, W = new Geo(), F = new Geo(), pts = [], lean = 0.9 + r() * 0.8; for (let i = 0; i <= (lite ? 4 : 10); i++) { const t = i / (lite ? 4 : 10); pts.push(new V(lean * t * t, t * 8, Math.sin(t * 2.4) * 0.18)); }
  W.tube([new V(0, -0.1, 0), new V(0, 0.12, 0), ...pts.slice(1)], 0.27, 0.125, lite ? 5 : 9, 1.6); const top = pts[pts.length - 1], N = lite ? 10 : 21, S = lite ? 3 : 7;
  for (let k = 0; k < N; k++) {
    const a = k * 2.399, el = 1.12 - k / N * 1.55 + (r() - 0.5) * 0.16, L = 3.5 + r() * 1.0, w = 0.82, dir = new V(Math.cos(a), 0, Math.sin(a)), side = new V(-dir.z, 0, dir.x), k0 = F.p.length / 3, sh = 0.62 + 0.42 * Math.max(0, (el + 0.45) / 1.6);
    let p = top.clone().add(new V(0, 0.05, 0)), ang = el; const curl = 1.35 + r() * 0.6;
    for (let i = 0; i <= S; i++) { const t = i / S; const f = new V().copy(dir).multiplyScalar(Math.cos(ang)).add(new V(0, Math.sin(ang), 0)), up = new V().copy(dir).multiplyScalar(-Math.sin(ang)).add(new V(0, Math.cos(ang), 0));
      // section en V : deux ailes de folioles qui retombent
      for (const s of [-1, 0, 1]) { const v = p.clone().addScaledVector(side, s * w).addScaledVector(up, s ? -0.34 * w - t * 0.18 : 0); F.p.push(v.x, v.y, v.z); const n = up.clone().addScaledVector(side, s * 0.45).normalize(); F.n.push(n.x, Math.abs(n.y) * 0.8 + 0.2, n.z); F.u.push((s + 1) / 2, t); F.c.push(sh, sh, sh); }
      p = p.clone().addScaledVector(f, L / S); ang -= curl / S; }
    for (let i = 0; i < S; i++) for (const s of [0, 1]) { const a0 = k0 + i * 3 + s; F.i.push(a0, a0 + 1, a0 + 3, a0 + 1, a0 + 4, a0 + 3); }
  }
  if (!lite) for (let k = 0; k < 7; k++) { const a = k * 0.9, g = new THREE.IcosahedronGeometry(0.13, 1), k0 = W.p.length / 3, pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { W.p.push(pa.getX(i) + top.x + Math.cos(a) * 0.24, pa.getY(i) + top.y - 0.16 - (k % 2) * 0.12, pa.getZ(i) + top.z + Math.sin(a) * 0.24); W.n.push(pa.getX(i) / 0.13, pa.getY(i) / 0.13, pa.getZ(i) / 0.13); W.u.push(0.5, 0.5); W.c.push(0.5, 0.62, 0.2); W.i.push(k0 + i); } }
  return { wood: W.build(), leaf: F.build() };
}

const SPEC = {
  mango: { h: 2.9, R: 3.0, t: 0.21, limbs: 6, flat: 0.95, arch: 0.6, cards: 250, size: 1.35, tex: 'leaf_mango', tint: 0xffffff },
  neem: { h: 3.4, R: 2.7, t: 0.17, limbs: 6, flat: 1.0, arch: 0.5, cards: 210, size: 1.55, tex: 'leaf_neem', tint: 0xf2ffe0 },
  flame: { h: 3.0, R: 4.0, t: 0.23, limbs: 7, flat: 0.42, arch: 1.2, cards: 250, size: 1.6, tex: 'leaf_flame', tint: 0xffffff },
};
let kit = null;
export function treeKit() {
  if (kit) return kit; kit = {}; const amp = { a: 0.012, y0: 1.5, f: 0.022 }, bark = new THREE.MeshStandardMaterial({ map: ptex('palmbark_d', true), normalMap: ptex('palmbark_n'), color: 0x8a7560, vertexColors: true, roughness: 0.95 });
  for (const k in SPEC) { const s = SPEC[k], t = vtex(s.tex); kit[k] = { near: [1, 2].map(i => tree(i * 97 + k.length * 13, s, false)), far: [1, 2].map(i => tree(i * 97 + k.length * 13, s, true)), wood: bark, leaf: foliage(new THREE.MeshStandardMaterial({ map: t, color: s.tint, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62 }), amp), depth: foliageDepth(t, amp) }; }
  const pa = { a: 0.022, y0: 2, f: 0.05, uv: 'y' }, pt = vtex('palm');
  kit.palm = { near: [1, 2].map(i => palm(i * 31, false)), far: [1, 2].map(i => palm(i * 31, true)), wood: foliage(new THREE.MeshStandardMaterial({ map: ptex('palmbark_d', true), normalMap: ptex('palmbark_n'), color: 0xc2b6a6, vertexColors: true, roughness: 0.95 }), { a: 0.022, y0: 2 }), leaf: foliage(new THREE.MeshStandardMaterial({ map: pt, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.5 }), pa), depth: foliageDepth(pt, pa) };
  return kit;
}

// plantation par dalles : géométrie détaillée près du joueur, légère au loin
export class Forest {
  constructor(w) {
    this.w = w; this.tiles = []; const K = treeKit(), T = 130, map = new Map(), d = new THREE.Object3D(), far = w.q === 'high' ? 1e9 : 420; this.near = w.q === 'high' ? 115 : w.q === 'medium' ? 45 : 0;
    const put = (kind, it, i) => { const v = i % 2, k = kind + v + ',' + Math.floor(it[0] / T) + ',' + Math.floor(it[2] / T); let t = map.get(k); if (!t) map.set(k, t = { kind, v, l: [], x: (Math.floor(it[0] / T) + 0.5) * T, z: (Math.floor(it[2] / T) + 0.5) * T }); t.l.push(it); };
    w.inst.palm.forEach((p, i) => put('palm', p, i)); const pick = ['mango', 'neem', 'neem', 'mango', 'mango', 'flame', 'mango', 'neem']; w.inst.tree.forEach((p, i) => put(w.cfg.style ? (i % 3 ? 'mango' : 'neem') : pick[Math.abs(Math.sin(i * 91.7) * 1000 | 0) % 8], p, i));
    const col = new THREE.Color();
    for (const t of map.values()) { const S = K[t.kind], lod = this.near ? 'far' : 'far', mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, t.l.length); im.receiveShadow = true; im.castShadow = true; t.l.forEach((it, i) => { d.position.set(it[0], it[1], it[2]); d.rotation.set(0, it[4] || 0, 0); const s = it[3] || 1; d.scale.set(s, s * (0.92 + (i % 5) * 0.045), s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.computeBoundingSphere(); w.group.add(im); return im; };
      t.wood = mk(S[lod][t.v].wood, S.wood); t.leaf = mk(S[lod][t.v].leaf, S.leaf); t.leaf.customDepthMaterial = S.depth; t.l.forEach((it, i) => t.leaf.setColorAt(i, col.setHSL(0.24 + (i % 7) * 0.008, 0.1, 0.78 + (i % 4) * 0.07))); t.S = S; t.lod = 'far'; this.tiles.push(t); }
    this.cut = far; this.n = 0;
  }
  update(x, z) { if (this.n++ % 12) return; for (const t of this.tiles) { const dd = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - 65, l = dd < this.near ? 'near' : 'far'; if (l !== t.lod) { t.lod = l; t.wood.geometry = t.S[l][t.v].wood; t.leaf.geometry = t.S[l][t.v].leaf; } const v = dd < this.cut; t.wood.visible = t.leaf.visible = v; } }
}
export { U };
