// Arbres et cocotiers : troncs ramifiés, feuillage photo, vent ; version détaillée de près, allégée de loin.
import * as THREE from 'three';
import { foliage, foliageDepth, ptex, vtex, U } from './surface.js';
import { plante, feuille, ombreFeuille, COCO } from './plantes.js';
import { Z } from './shading.js';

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
const SPEC = {
  mango: { h: 2.9, R: 3.0, t: 0.21, limbs: 6, flat: 0.95, arch: 0.6, cards: 250, size: 1.35, tex: 'leaf_mango', tint: 0xffffff },
  neem: { h: 3.4, R: 2.7, t: 0.17, limbs: 6, flat: 1.0, arch: 0.5, cards: 210, size: 1.55, tex: 'leaf_neem', tint: 0xf2ffe0 },
  flame: { h: 3.0, R: 4.0, t: 0.23, limbs: 7, flat: 0.42, arch: 1.2, cards: 250, size: 1.6, tex: 'leaf_flame', tint: 0xffffff },
};
let kit = null;
export function treeKit() {
  if (kit) return kit; kit = {}; const amp = { a: 0.012, y0: 1.5, f: 0.022 }, bark = new THREE.MeshStandardMaterial({ map: ptex('palmbark_d', true), normalMap: ptex('palmbark_n'), color: 0x8a7560, vertexColors: true, roughness: 0.95 });
  for (const k in SPEC) { const s = SPEC[k], t = vtex(s.tex); kit[k] = { near: [1, 2].map(i => tree(i * 97 + k.length * 13, s, false)), far: [1, 2].map(i => tree(i * 97 + k.length * 13, s, true)), wood: bark, leaf: foliage(new THREE.MeshStandardMaterial({ map: t, color: s.tint, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62 }), amp), depth: foliageDepth(t, amp) }; }
  const pa = { a: COCO.a, y0: COCO.y0, f: 0.05, uv: 'y' }, pt = vtex('palme'), lod = n => [0, 1, 2].map(i => ({ wood: plante(`coco${i}t${n}`), leaf: plante(`coco${i}f${n}`) })); // cocotiers modélisés dans Blender, trois niveaux de détail
  kit.palm = { n: 3, near: lod(0), mid: lod(1), far: lod(2), wood: foliage(new THREE.MeshStandardMaterial({ map: ptex('palmbark_d', true), normalMap: ptex('palmbark_n'), color: 0xb9ad9d, roughness: 0.95 }), { a: COCO.a, y0: COCO.y0 }), leaf: feuille(COCO), depth: ombreFeuille(COCO), leafFar: foliage(new THREE.MeshStandardMaterial({ map: pt, vertexColors: true, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.55 }), pa), depthFar: foliageDepth(pt, pa) };
  return kit;
}

// ombre des cocotiers sur les téléphones : palmes et tronc couchés au sol, qui tournent avec le soleil (un seul dessin pour toute la ville)
let _op; function imagePalmes() {
  if (_op) return _op; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.translate(128, 128); g.lineCap = 'round'; g.strokeStyle = '#fff';
  for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283 + r() * 0.22, L = 84 + r() * 40, w = (r() - 0.5) * 0.5; let x = 0, y = 0, b = a; for (let i = 0; i < 30; i++) { const t = i / 29, l = 19 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.7) + 2, X = x + Math.cos(b) * L / 30, Y = y + Math.sin(b) * L / 30; g.globalAlpha = 0.9; g.lineWidth = 2.6 - t * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (i > 3) { g.globalAlpha = 0.75; g.lineWidth = 1.5; for (const q of [-1, 1]) { const o = b + q * (1.05 - t * 0.45) + (r() - 0.5) * 0.15; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(o) * l, Y + Math.sin(o) * l); g.stroke(); } } x = X; y = Y; b += w / 30; } }
  g.globalAlpha = 0.95; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); const t = _op = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function ombresPalmes(w, T) {
  const P = w.inst.palm, n = P.length, H = [[9.2, 1.1], [12.4, 2.7], [6, 0.35]], A = new Float32Array(n * 4), B = new Float32Array(n * 4), g = new THREE.InstancedBufferGeometry(); // A : pied (x, z), largeur de la couronne, rotation ; B : centre de la couronne (x, y, z)
  P.forEach((p, i) => { const v = Math.abs(Math.floor(p[0] / T) * 7 + Math.floor(p[2] / T) * 13) % 3, s = p[3] || 1, a = p[4] || 0; A.set([p[0], p[2], 4.5 * s, i * 2.4], i * 4); B.set([p[0] + Math.cos(a) * H[v][1] * s, (p[1] || 0) + H[v][0] * s * 0.98, p[2] - Math.sin(a) * H[v][1] * s, 0], i * 4); });
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 1, 0, -1, 1, 1, 1, 1, 0, 1, 1, 1], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: imagePalmes() }, zSun: U.sun, zSunC: U.sunC, omb: U.omb, zT1: Z.zT1, zOrg: Z.zOrg, ex: U.ex },
    vertexShader: `attribute vec4 iA,iB; uniform vec3 zSun; varying vec3 vU; varying highp vec3 vW; void main(){ vec2 s=-zSun.xz/max(zSun.y,.16), c=iB.xz+s*iB.y, q; float d=distance(cameraPosition.xz,iA.xy); vec2 l=normalize(s+1e-4), p=vec2(-l.y,l.x);
      if(position.y<.5){ float R=iA.z; q=c+l*position.z*R*(1.+.18*length(s))+p*position.x*R; float k=cos(iA.w), z=sin(iA.w); vec2 o=position.xz; vec2 r=mat2(k,z,-z,k)*(l*o.y+p*o.x); vU=vec3(r*.5+.5,0.); }
      else { vec2 a=c-iA.xy; float L=length(a)+1e-3; a/=L; vec2 b=vec2(-a.y,a.x); q=iA.xy+a*L*position.z+b*position.x*.2; vU=vec3(position.x,position.z,1.); }
      vW=vec3(q.x,.05,q.y); gl_Position=d>210.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `uniform sampler2D t,zT1; uniform vec3 zSunC,omb; uniform vec4 zOrg; uniform float ex; varying vec3 vU; varying highp vec3 vW; void main(){ float a=vU.z<.5?texture2D(t,vU.xy).r:.85*(1.-abs(vU.x)); float h=texture2D(zT1,(vW.xz-zOrg.xy)*zOrg.zw).r; a*=1.-smoothstep(.2,1.4,h); if(omb.z>0.) a*=smoothstep(omb.z*.8,omb.z,distance(vW.xz,omb.xy)); a*=smoothstep(210.,150.,distance(vW,cameraPosition))*.62*smoothstep(0.,.05,dot(zSunC,vec3(.3))); if(a<.01) discard; gl_FragColor=vec4(vec3(.012,.016,.026)*ex*2.,a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -1; return o;
}

// plantation par dalles : géométrie détaillée près du joueur, légère au loin
export class Forest {
  constructor(w) {
    this.w = w; this.tiles = []; const K = treeKit(), T = 130, map = new Map(), d = new THREE.Object3D(), far = w.q === 'high' ? 1e9 : 420; this.near = w.q === 'high' ? 115 : w.q === 'medium' ? 45 : 0; this.coco = w.q === 'high' ? [48, 300] : w.q === 'medium' ? [12, 150] : [-60, 62];
    const put = (kind, it, i) => { const tx = Math.floor(it[0] / T), tz = Math.floor(it[2] / T), v = Math.abs(tx * 7 + tz * 13) % (K[kind].n || 2), k = kind + tx + ',' + tz; let t = map.get(k); if (!t) map.set(k, t = { kind, v, l: [], x: (Math.floor(it[0] / T) + 0.5) * T, z: (Math.floor(it[2] / T) + 0.5) * T }); t.l.push(it); };
    w.inst.palm.forEach((p, i) => put('palm', p, i)); const pick = ['mango', 'neem', 'neem', 'mango', 'mango', 'flame', 'mango', 'neem']; w.inst.tree.forEach((p, i) => put(w.cfg.style ? (i % 3 ? 'mango' : 'neem') : pick[Math.abs(Math.sin(i * 91.7) * 1000 | 0) % 8], p, i));
    const col = new THREE.Color();
    for (const t of map.values()) { const S = K[t.kind], lod = this.near ? 'far' : 'far', mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, t.l.length); im.receiveShadow = true; im.castShadow = true; t.l.forEach((it, i) => { d.position.set(it[0], it[1], it[2]); d.rotation.set(0, it[4] || 0, 0); const s = it[3] || 1; d.scale.set(s, s * (0.92 + (i % 5) * 0.045), s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.computeBoundingSphere(); w.group.add(im); return im; };
      t.wood = mk(S[lod][t.v].wood, S.wood); t.leaf = mk(S[lod][t.v].leaf, S.leafFar || S.leaf); t.leaf.customDepthMaterial = S.depthFar || S.depth; t.l.forEach((it, i) => t.leaf.setColorAt(i, col.setHSL(0.24 + (i % 7) * 0.008, 0.1, 0.78 + (i % 4) * 0.07))); t.S = S; t.lod = 'far'; this.tiles.push(t); }
    this.cut = far; this.n = 0; if (w.q !== 'high' && w.inst.palm.length) w.group.add(ombresPalmes(w, T));
  }
  update(x, z) { if (this.n++ % 12 && Math.hypot(x - this.px, z - this.pz) < 6) return; this.px = x; this.pz = z; for (const t of this.tiles) { const dd = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - 65, l = t.S.mid ? (dd < this.coco[0] ? 'near' : dd < this.coco[1] ? 'mid' : 'far') : dd < this.near ? 'near' : 'far'; if (l !== t.lod) { t.lod = l; t.wood.geometry = t.S[l][t.v].wood; t.leaf.geometry = t.S[l][t.v].leaf; if (t.S.mid) { const f = l === 'far'; t.leaf.material = f ? t.S.leafFar : t.S.leaf; t.leaf.customDepthMaterial = f ? t.S.depthFar : t.S.depth; } } const v = dd < this.cut; t.wood.visible = t.leaf.visible = v; } }
}
export { U };
