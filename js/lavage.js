// Lavage : on savonne puis on rince le véhicule au doigt. La mousse et la propreté sont rangées dans une petite image 3D autour du véhicule.
import * as THREE from 'three';
import { LAVE, matLavage, buildStatic } from './cars.js';
import { audio } from './audio.js';

const NX = 24, NY = 16, NZ = 56, V = v => ({ value: v }), clamp = THREE.MathUtils.clamp;
export class Lavage {
  constructor(st) {
    this.st = st; const b = this.b = st.b, g = buildStatic(st.type, 2); this.proxy = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.proxy.visible = false; b.group.add(this.proxy); g.computeBoundingBox(); const B = this.box = g.boundingBox.expandByScalar(0.14); B.min.y = -0.02; this.s = B.getSize(new THREE.Vector3());
    this.D = new Uint8Array(NX * NY * NZ * 2); const t = this.tex = new THREE.Data3DTexture(this.D, NX, NY, NZ); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; LAVE.tex.value = t; this.R = st.b.two && st.type !== 'trike' ? 0.24 : /bus|truck/.test(st.type) ? 0.75 : 0.42; this.sale0 = Math.max(0.35, b.dirt.value); b.dirt.value = this.sale0;
    // points de contrôle répartis sur la carrosserie : ils mesurent l'avancement
    const P = g.attributes.position, n = 420; this.pts = []; for (let i = 0; i < n; i++) { const k = i * P.count / n | 0; if (P.getY(k) > 0.16) this.pts.push(this.idx(P.getX(k), P.getY(k), P.getZ(k))); }
    this.ray = new THREE.Raycaster(); this.mode = 'mousse'; this.pct = 0; this.auto = null; this.tick = 0; matLavage(b, true); this.particules(); this.update(0);
  }
  idx(x, y, z) { const B = this.box, s = this.s, i = clamp((x - B.min.x) / s.x * NX | 0, 0, NX - 1), j = clamp((y - B.min.y) / s.y * NY | 0, 0, NY - 1), k = clamp((z - B.min.z) / s.z * NZ | 0, 0, NZ - 1); return (k * NY * NX + j * NX + i) * 2; }
  // écran -> point du véhicule (ou null)
  touche(x, y, w, h) { const v = this.vv || (this.vv = new THREE.Vector2()); v.set(x / w * 2 - 1, 1 - y / h * 2); this.ray.setFromCamera(v, this.st.cam); const r = this.ray.intersectObject(this.proxy, false)[0]; return r ? { p: r.point, l: this.b.group.worldToLocal(r.point.clone()), n: r.face.normal } : null; }
  frotte(l, R = this.R, f = 1) {
    const B = this.box, s = this.s, D = this.D, m = this.mode === 'mousse', a = (v, lo, sz, N) => [clamp(Math.floor((v - R - lo) / sz * N), 0, N - 1), clamp(Math.ceil((v + R - lo) / sz * N), 0, N - 1)], [i0, i1] = a(l.x, B.min.x, s.x, NX), [j0, j1] = a(l.y, B.min.y, s.y, NY), [k0, k1] = a(l.z, B.min.z, s.z, NZ);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = B.min.x + (i + 0.5) / NX * s.x - l.x, dy = B.min.y + (j + 0.5) / NY * s.y - l.y, dz = B.min.z + (k + 0.5) / NZ * s.z - l.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / R; if (d >= 1) continue; const w = (1 - d * d) * 190 * f, o = (k * NY * NX + j * NX + i) * 2; if (m) D[o] = Math.min(255, D[o] + w); else { D[o] = Math.max(0, D[o] - w * 1.3); D[o + 1] = Math.min(255, D[o + 1] + w * 1.3); } }
    this.tex.needsUpdate = true;
  }
  compte() { const c = this.mode === 'mousse' ? 0 : 1; let n = 0; for (const o of this.pts) if (this.D[o + c] > 95) n++; return this.pct = Math.min(1, n / this.pts.length / 0.93); }
  // un geste : savonner ou rincer là où passe le doigt
  geste(x, y, w, h) {
    const t = this.touche(x, y, w, h); if (!t) return false; const q = this.last; if (q && q.distanceTo(t.l) < this.R * 3) { const n = Math.ceil(q.distanceTo(t.l) / (this.R * 0.5)); for (let i = 1; i <= n; i++) this.frotte(q.clone().lerp(t.l, i / n), this.R, 0.8); } else this.frotte(t.l); this.last = t.l; this.jet = t.p; this.jt = 0.14;
    const now = performance.now(); if (now - (this.son || 0) > 130) { this.son = now; if (this.mode === 'mousse') audio.noise(0, 0.12, 0.07, 1500 + Math.random() * 900, 900, 'bandpass'); else audio.noise(0, 0.17, 0.1, 5200, 3800, 'highpass'); } return true;
  }
  fin() { this.last = null; }
  // un jeune laveur fait tout le tour : savon, puis eau
  laveur() { this.auto = { k: 0 }; this.mode = 'mousse'; }
  particules() {
    const n = this.n = 170, g = new THREE.BufferGeometry(); this.pp = new Float32Array(n * 3).fill(-9); this.pv = new Float32Array(n * 3); this.pl = new Float32Array(n * 2); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.pl, 2)); this.pi = 0;
    this.pm = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: V(700) }, vertexShader: 'attribute vec2 a; uniform float h; varying vec2 v; void main(){ v=a; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=h*(a.y>.5?.034:.02)/-m.z*step(.001,a.x); }', fragmentShader: 'varying vec2 v; void main(){ vec2 p=gl_PointCoord-.5; float d=length(p); if(d>.5) discard; float e=v.y>.5?smoothstep(.5,.44,d)*(.16+.7*smoothstep(.3,.47,d))+smoothstep(.12,.03,length(p+vec2(.16,.17))):smoothstep(.5,.1,d)*.7; gl_FragColor=vec4(v.y>.5?vec3(.92,.97,1.):vec3(.7,.84,1.),e*min(1.,v.x*4.)*.8); }' })); this.pm.frustumCulled = false; this.pm.renderOrder = 6; this.st.scene.add(this.pm);
  }
  emet(p, m) { const i = this.pi = (this.pi + 1) % this.n, r = () => Math.random() - 0.5; this.pp.set([p.x + r() * 0.2, p.y + r() * 0.2, p.z + 0.06 + r() * 0.1], i * 3); this.pv.set(m ? [r() * 0.5, 0.35 + Math.random() * 0.5, 0.3 + r() * 0.4] : [r() * 2.4, 0.6 + Math.random() * 1.6, 0.8 + r() * 1.6], i * 3); this.pl.set([m ? 1.2 + Math.random() : 0.6, m ? 1 : 0], i * 2); }
  update(dt) {
    const B = this.box, s = this.s, M = LAVE.m.value; this.b.group.updateWorldMatrix(true, false); M.makeScale(1 / s.x, 1 / s.y, 1 / s.z).multiply(new THREE.Matrix4().makeTranslation(-B.min.x, -B.min.y, -B.min.z)).multiply(this.b.group.matrixWorld.clone().invert());
    if (this.auto) { const a = this.auto, l = new THREE.Vector3(); a.k += dt / 1.9; const z = B.min.z + a.k * s.z, R = Math.max(s.y, s.x) * 0.36; for (const y of [0.15, 0.45, 0.8]) for (const x of [0.12, 0.5, 0.88]) { l.set(B.min.x + x * s.x, B.min.y + y * s.y, z); this.frotte(l, R, 1.6); if (Math.random() < 0.7) this.emet(this.b.group.localToWorld(l.clone()), this.mode === 'mousse'); } if (Math.random() < 0.3) audio.noise(0, 0.2, 0.08, this.mode === 'mousse' ? 1800 : 5200, this.mode === 'mousse' ? 900 : 3800, 'bandpass'); if (a.k > 1.05) { this.pct = 1; a.k = 0; } }
    if (this.jt > 0) { this.jt -= dt; const m = this.mode === 'mousse'; for (let i = 0; i < (m ? 1 : 4); i++) if (!m || Math.random() < 0.6) this.emet(this.jet, m); }
    const P = this.pp, W = this.pv, L = this.pl; for (let i = 0; i < this.n; i++) if (L[i * 2] > 0) { const b = L[i * 2 + 1] > 0.5; L[i * 2] -= dt; W[i * 3 + 1] -= (b ? -0.05 : 9) * dt; for (let k = 0; k < 3; k++) P[i * 3 + k] += W[i * 3 + k] * dt * (b ? 0.7 : 1); if (P[i * 3 + 1] < 0.01) L[i * 2] = 0; } this.pm.geometry.attributes.position.needsUpdate = this.pm.geometry.attributes.a.needsUpdate = true; this.pm.material.uniforms.h.value = innerHeight * (this.st.r.getPixelRatio());
  }
  dispose(propre) { matLavage(this.b, false); this.b.dirt.value = propre ? 0 : this.b.dirt.value; this.b.group.remove(this.proxy); this.proxy.geometry.dispose(); this.proxy.material.dispose(); this.st.scene.remove(this.pm); this.pm.geometry.dispose(); this.pm.material.dispose(); this.tex.dispose(); LAVE.tex.value = null; }
}
