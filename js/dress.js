// Tenues d'Afrique de l'Ouest : pagnes wax dessinés ici, foulards noués, bassines portées sur la tête.
import * as THREE from 'three';
import { filmLight } from './surface.js';
import { applyOutfit, TOPS, BOTTOMS, waxCanvas } from './characters.js';

const V = THREE.Vector3, mats = {};
const waxMat = k => { if (mats[k]) return mats[k]; const t = new THREE.CanvasTexture(waxCanvas(k)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return mats[k] = filmLight(new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, side: THREE.DoubleSide })); };
function surf(fn, nu, nv, us = 1, vs = 1) { // surface paramétrée fermée en u
  const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); p.push(q.x, q.y, q.z); uv.push(i / nu * us, j / nv * vs); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, m = new V().fromBufferAttribute(n, a).add(new V().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); } return g;
}
const wrapGeo = {};
function buildWrap(style) { // unité : mètre, origine entre les yeux, +z vers l'avant
  if (wrapGeo[style]) return wrapGeo[style]; const out = [], ss = THREE.MathUtils.smoothstep;
  out.push(surf((u, v) => { // calotte de tissu drapé, du front à la nuque
    const f = u * 6.2832, c = Math.cos(f), s = Math.sin(f), rim = c > 0 ? 1.18 - 0.02 * c : 1.18 + 0.62 * Math.pow(-c, 0.8), th = v < 0.06 ? rim : rim * (1 - (v - 0.06) / 0.94), k = v < 0.03 ? 0.9 : 1, bulk = 1 + (style === 1 ? 0.2 : 0.1) * Math.max(0, -c) * Math.sin(Math.min(th, 1.57)) + 0.05 * Math.max(0, Math.cos(th));
    const a = th * 9 + f * 2.2 * (c > -2 ? 1 : 0) + Math.sin(f * 2) * 1.6, fold = (Math.pow(Math.abs(Math.sin(a * 0.5)), 0.6) - 0.6) * 0.0062 * ss(th, 0.12, 0.5), r = k * bulk; return new V(s * Math.sin(th) * (0.1 * r + fold), 0.03 + Math.cos(th) * (0.122 * r + fold), -0.079 + c * Math.sin(th) * (0.119 * r + fold)); }, 56, 22, 2, 1));
  const tie = (cx, cy, cz, ry, L, w, tilt) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, tilt, 'YZX')).setPosition(cx, cy, cz); const g = surf((u, v) => { const a = u * 6.2832, t = v, W = w * Math.sin(Math.min(1, t * 1.15) * 2.75 + 0.18) + 0.006, cr = 1 + 0.25 * Math.sin(a * 5) * t; return new V(t * L, Math.sin(a) * W * cr + t * t * L * 0.25, Math.cos(a) * W * 0.34 * cr); }, 20, 8, 0.6, 0.6); g.applyMatrix4(m); return g; };
  if (style === 0) { out.push(new THREE.SphereGeometry(0.026, 12, 9).scale(1.15, 0.9, 0.8).translate(0.02, 0.118, 0.028)); out.push(tie(0.03, 0.12, 0.026, -0.3, 0.075, 0.03, 0.75), tie(0.01, 0.12, 0.026, Math.PI + 0.3, 0.07, 0.028, 0.8)); } // nœud sur le devant
  else if (style === 1) out.push(new THREE.SphereGeometry(0.05, 14, 10).scale(1.1, 0.85, 1).translate(0, 0.085, -0.2), new THREE.TorusGeometry(0.047, 0.012, 8, 18).rotateX(0.6).translate(0, 0.075, -0.18)); // chignon enveloppé
  else out.push(new THREE.SphereGeometry(0.022, 10, 8).translate(0, -0.03, -0.198), tie(0.0, -0.03, -0.198, 0.9, 0.09, 0.026, -0.7), tie(0.0, -0.03, -0.198, 2.2, 0.085, 0.024, -0.8)); // noué sur la nuque
  return wrapGeo[style] = out;
}
// repère « yeux » du personnage au repos, attaché à l'os de la tête
function headAnchor(ch) {
  if (ch.anchor) return ch.anchor; const h = ch.bone('Bip01_Head'), l = ch.bone('Bip01_LEye'), r = ch.bone('Bip01_REye'); if (!h || !l || !r) return null;
  const pr = ch.root.rotation.y, pp = ch.root.position.clone(); ch.root.rotation.y = 0; ch.root.position.set(0, 0, 0); ch.root.updateMatrixWorld(true);
  const L = l.getWorldPosition(new V()), R = r.getWorldPosition(new V()), J = (ch.bone('Bip01_MUpperLip') || h).getWorldPosition(new V()), M = L.clone().add(R).multiplyScalar(0.5), X = L.clone().sub(R), D = X.length(); X.normalize(); const Y = M.clone().sub(J); Y.addScaledVector(X, -Y.dot(X)).normalize(); let Z = new V().crossVectors(X, Y); const lean = 0.16; Y.applyAxisAngle(X, lean); Z = new V().crossVectors(X, Y);
  const g = new THREE.Group(), m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(M).scale(new V(1, 1, 1).multiplyScalar(D / (ch.def.g === 'f' ? 0.06 : 0.0638))); m.premultiply(h.matrixWorld.clone().invert()); m.decompose(g.position, g.quaternion, g.scale); h.add(g);
  ch.root.rotation.y = pr; ch.root.position.copy(pp); ch.root.updateMatrixWorld(true); return ch.anchor = g;
}
export function wrap(ch, k, style = 0) { const a0 = headAnchor(ch); if (!a0) return; const a = new THREE.Group(); a0.add(a); if (ch.id === 'maman') { a.scale.set(1.13, 1.1, 1.16); a.position.z = 0.012; } for (const g of buildWrap(style)) { const m = new THREE.Mesh(g, waxMat(k)); m.castShadow = true; a.add(m); } ch.model.traverse(o => { if (o.isMesh && [].concat(o.material).some(m => m.name === 'opacity' || m.name === 'hat')) { if (Array.isArray(o.material)) o.material = o.material.map(m => (m.name === 'opacity' || m.name === 'hat' ? HIDE : m)); else o.visible = false; } }); }
const HIDE = new THREE.MeshBasicMaterial({ visible: false });
// bassine émaillée et marchandises : oranges, bananes, pain, sachets d'eau
let basinG; const goods = {};
export function carry(ch, kind = 0) {
  const a = headAnchor(ch); if (!a) return; if (!basinG) basinG = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.15, 0.015], [0.215, 0.1], [0.235, 0.105], [0.235, 0.112], [0.21, 0.108], [0.145, 0.022], [0, 0.012]].map(p => new THREE.Vector2(...p)), 28);
  if (!goods[kind]) { const g = new THREE.Group(), add = (geo, col, n, f, o = {}) => { const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, ...o }), n), d = new THREE.Object3D(); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { f(d, i, r); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new THREE.Color(col).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.1)); } im.castShadow = true; im.frustumCulled = false; g.add(im); };
    const pile = (d, i, r, sz) => { const l = i < 13 ? 0 : i < 20 ? 1 : 2, n = [13, 7, 3][l], j = i - [0, 13, 20][l], R = [0.15, 0.09, 0.035][l], q = j / n * 6.283 + l; d.position.set(Math.cos(q) * R * (l === 0 && j % 3 === 0 ? 0.55 : 1), 0.075 + l * sz * 1.5, Math.sin(q) * R * (l === 0 && j % 3 === 0 ? 0.55 : 1)); d.rotation.set(r() * 6, r() * 6, 0); };
    if (kind === 0) add(new THREE.SphereGeometry(0.041, 10, 8), 0xe8891c, 23, (d, i, r) => pile(d, i, r, 0.041)); else if (kind === 1) add(new THREE.TorusGeometry(0.085, 0.018, 7, 10, 1.7), 0xe9c42d, 26, (d, i, r) => { pile(d, i, r, 0.03); d.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.7, 0, r() * 6.28); }); else if (kind === 2) add(new THREE.CapsuleGeometry(0.035, 0.2, 4, 8), 0xb9793a, 14, (d, i, r) => { d.position.set((r() - 0.5) * 0.18, 0.08 + (i / 5 | 0) * 0.05, (i % 5 - 2) * 0.055); d.rotation.set(0, (r() - 0.5) * 0.4, Math.PI / 2); }); else add(new THREE.SphereGeometry(0.05, 8, 6), 0xcfe6f2, 23, (d, i, r) => { pile(d, i, r, 0.03); d.scale.set(1.2, 0.5, 0.9); }, { roughness: 0.1, transparent: true, opacity: 0.8 }); goods[kind] = g; }
  const b = new THREE.Group(), m = new THREE.Mesh(basinG, new THREE.MeshStandardMaterial({ color: [0x2a6fb0, 0xc0392b, 0x2f8f5b, 0xe6e4dc][kind], roughness: 0.28, metalness: 0.1, side: THREE.DoubleSide })), ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 18).rotateX(Math.PI / 2), waxMat(kind)); m.castShadow = true; b.add(m, ring, goods[kind].clone()); ring.position.y = -0.012; b.position.set(0, 0.178, -0.075); b.rotation.x = -0.16; a.add(b);
}
// habille un passant d'après un tirage : pagne et foulard pour les mamans, bazin pour les papas, couleurs variées pour les jeunes
const pick = (a, r) => a[r() * a.length | 0], WAX = TOPS.map((t, i) => (t && t.wax !== undefined ? i : 0)).filter(Boolean), BAZIN = TOPS.map((t, i) => (t && t.bz ? i : 0)).filter(Boolean), PLAIN = [1, 2, 3, 4, 5, 6], BWAX = BOTTOMS.map((t, i) => (t && t.wax !== undefined ? i : 0)).filter(Boolean);
export async function dress(ch, r = Math.random, size = 1024, libre = false) {
  const id = ch.id; let t = 0, b = 0;
  if (id === 'maman') { t = pick(WAX, r); b = BWAX[WAX.indexOf(t)]; } else if (id === 'abla') { b = pick(BWAX, r); t = r() < 0.5 ? pick(PLAIN, r) : 1; } else if (id === 'papa') { t = pick(BAZIN, r); b = 0; } else if (id === 'fillette') { t = pick(WAX, r); b = BWAX[WAX.indexOf(t)]; } else if (id === 'esi' || id === 'sena') { t = r() < 0.75 ? pick(WAX, r) : 0; } else if (['kofi', 'kodjo', 'tonton', 'yao', 'enfant'].includes(id)) { const q = r(); t = q < 0.35 ? pick(WAX, r) : q < 0.8 ? pick(PLAIN, r) : 0; b = r() < 0.5 ? 0 : 1 + (r() * 5 | 0); } else if (id === 'jeune' || id === 'edem') b = r() < 0.5 ? 0 : 1 + (r() * 5 | 0);
  if (t || b) await applyOutfit(ch, t, b, size);
  const wk = t && TOPS[t].wax !== undefined ? TOPS[t].wax : b && BOTTOMS[b].wax !== undefined ? BOTTOMS[b].wax : r() * 8 | 0;
  if (id === 'maman') wrap(ch, wk, r() * 3 | 0); else if ((id === 'abla' || id === 'esi') && r() < 0.6) wrap(ch, wk, r() * 3 | 0);
  if (!libre && (id === 'maman' || id === 'abla') && r() < 0.5) { ch.carries = true; carry(ch, r() * 4 | 0); }
  return ch;
}
