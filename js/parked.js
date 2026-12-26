// Véhicules garés de toute la ville : dessinés en série, détaillés près de la caméra, simples au loin.
import * as THREE from 'three';
import { buildStatic, parkedMat, VM } from './cars.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _f = new THREE.Vector3(), _z = new THREE.Vector3();
let MAT = null;
export class Parked {
  constructor(group, q) { this.group = group; this.k = q === 'high' ? 1 : q === 'medium' ? 0.62 : 0.42; this.types = {}; this.t = 0; this.last = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.count = 0; }
  add(type, x, z, h, color, lean = 0) { const T = this.types[type] || (this.types[type] = { type, it: [], near: null, far: null }); _q.setFromEuler(_e.set(0, h, lean)); const m = new Float32Array(16); _m.compose(_p.set(x, 0, z), _q, _s).toArray(m); _c.setHex(color); T.it.push({ x, z, m, r: _c.r, g: _c.g, b: _c.b }); this.count++; }
  mesh(T, lod, cap, old) {
    if (old) { this.group.remove(old); old.dispose(); } const g = T['g' + lod] || (T['g' + lod] = buildStatic(T.type, lod)), im = new THREE.InstancedMesh(g, lod === 1 ? (MAT = MAT || parkedMat()) : VM.solid, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.cap = cap; this.group.add(im); return im;
  }
  update(cam, dt) {
    this.t -= dt; cam.getWorldDirection(_f); const c = cam.position; if (this.t > 0 && this.last.distanceToSquared(c) < 16 && this.dir.dot(_f) > 0.97) return; this.t = 0.4; this.last.copy(c); this.dir.copy(_f); const near = 34 * this.k, far = 190 * this.k, back = 30 * this.k + 8;
    for (const k in this.types) {
      const T = this.types[k], N = [], F = []; for (const i of T.it) { const dx = i.x - c.x, dz = i.z - c.z; if (Math.abs(dx) > far || Math.abs(dz) > far) continue; const d = Math.hypot(dx, dz); if (d > far || (d > back && dx * _f.x + dz * _f.z < -0.25 * d)) continue; (d < near ? N : F).push(i); }
      for (const [L, s, l] of [[N, 'near', 1], [F, 'far', 2]]) { if (!L.length && !T[s]) continue; if (!T[s] || L.length > T[s].cap) T[s] = this.mesh(T, l, Math.max(8, L.length * 1.5 | 0), T[s]); const im = T[s], M = im.instanceMatrix.array, C = im.instanceColor.array; L.forEach((i, j) => { M.set(i.m, j * 16); C[j * 3] = i.r; C[j * 3 + 1] = i.g; C[j * 3 + 2] = i.b; }); im.count = L.length; im.visible = L.length > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    }
  }
}
