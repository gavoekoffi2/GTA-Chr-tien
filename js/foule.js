// Foule légère : des dizaines d'habitants dessinés en série, animés par la carte graphique (les os sont rangés dans une image).
// Sert aux passants lointains, aux conducteurs et aux passagers. Modèles préparés par tools/foule.
import * as THREE from 'three';
import { loadAnimations } from './characters.js';
import { filmLight } from './surface.js';
import { unzip } from './cars.js';

const BONES = ['Bip01', 'Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'R Clavicle', 'L UpperArm', 'R UpperArm', 'L Forearm', 'R Forearm', 'L Hand', 'R Hand', 'L Thigh', 'R Thigh', 'L Calf', 'R Calf', 'L Foot', 'R Foot', 'L Toe0', 'R Toe0'].map((n, i) => (i ? 'Bip01 ' + n : n)), NB = BONES.length;
// geste : [animation, nombre d'images gardées, origine au bassin]
const CLIPS = { walk: ['walk_neutral'], run: ['run_neutral'], idle: ['idle_neutral_01', 60], look: ['idle_look_around_01'], breathe: ['idle_breathe_01'], talk: ['gestic_talk_neutral_01', 90], listen: ['gestic_listen_accept_01'], phone: ['cell_phone_talk_01', 80], clap: ['claphands_01', 60], dance: ['dancing_neutral', 110], cheer: ['cheer_01', 70], wave: ['wave_01'], sit: ['sit_chair_idle_neutral_01', 60, 1] }, POSES = ['drive', 'ride', 'pillion', 'scoot'], FPS = 15;
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _q2 = new THREE.Quaternion(), _fr = new THREE.Frustum(), _sp = new THREE.Sphere(), ONE = new THREE.Vector3(1, 1, 1);

// calcule toutes les images de l'habitant : matrice de chaque os pour chaque instant
function bakeBones(H, A) {
  const { meta, bin } = A, J = BONES.map(n => meta.joints.indexOf(n)), nj = meta.joints.length, clips = {}, F = []; let rows = 0;
  for (const k in CLIPS) { const [src, max, hip] = CLIPS[k], c = meta.clips[H.g + '_' + src] || meta.clips['m_' + src], n = Math.min(c.nf, max || 999), bl = max && c.nf > max + 8 ? 8 : 0; clips[k] = [rows, n]; rows += n; F.push({ c, n, bl, hip, still: /walk|run/.test(src) }); }
  for (const k of POSES) if (H.poses[k]) { clips[k] = [rows, 1]; rows++; F.push({ pose: H.poses[k] }); }
  const D = new Float32Array(NB * 3 * rows * 4), G = BONES.map(() => new THREE.Matrix4()), inv = H.inv.map(e => new THREE.Matrix4().set(...e, 0, 0, 0, 1)), root = new THREE.Matrix4().fromArray(H.rootQ); let o = 0;
  for (const f of F) {
    const q = f.pose ? null : new Int16Array(bin, f.c.q, f.c.nf * nj * 4), ps = f.pose ? null : new Float32Array(bin.slice(f.c.p, f.c.p + f.c.nf * 12));
    for (let i = 0; i < (f.pose ? 1 : f.n); i++) for (let b = 0, mix = f.pose ? 0 : Math.max(0, (i - (f.n - f.bl)) / f.bl) || 0; b < NB; b++) {
      if (f.pose) _q.fromArray(f.pose[b]); else { const at = (i * nj + J[b]) * 4; _q.set(q[at], q[at + 1], q[at + 2], q[at + 3]).normalize(); if (mix > 0) { const a2 = (Math.max(0, i - f.n) * nj + J[b]) * 4; _q2.set(q[a2], q[a2 + 1], q[a2 + 2], q[a2 + 3]).normalize(); _q.slerp(_q2, mix); } }
      if (b) _p.fromArray(H.rest[b]); else if (f.pose || f.hip) _p.set(0, 0, 0); else _p.set(f.still ? 0 : ps[i * 3] * H.hs * (1 - mix) + ps[0] * H.hs * mix, ps[i * 3 + 1] * H.hs, f.still ? 0 : ps[i * 3 + 2] * H.hs * (1 - mix) + ps[2] * H.hs * mix);
      _l.compose(_p, _q, ONE); G[b].multiplyMatrices(H.par[b] < 0 ? root : G[H.par[b]], _l); const e = _m.multiplyMatrices(G[b], inv[b]).elements; for (let r = 0; r < 3; r++) { D[o++] = e[r]; D[o++] = e[r + 4]; D[o++] = e[r + 8]; D[o++] = e[r + 12]; }
    }
  }
  const t = new THREE.DataTexture(D, NB * 3, rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return { tex: t, clips };
}
const SKIN = n => `attribute vec4 aJ,aW,iA; uniform sampler2D zBT; varying float vHue; vec4 zr0,zr1,zr2;
void zsk(){ int f0=int(iA.x+.5),f1=int(iA.y+.5); vHue=iA.w; zr0=zr1=zr2=vec4(0.); for(int i=0;i<${n};i++){ float w=aW[i]; if(w<=0.) continue; int b=int(aJ[i]+.5)*3; ${n > 2 ? `zr0+=w*mix(texelFetch(zBT,ivec2(b,f0),0),texelFetch(zBT,ivec2(b,f1),0),iA.z); zr1+=w*mix(texelFetch(zBT,ivec2(b+1,f0),0),texelFetch(zBT,ivec2(b+1,f1),0),iA.z); zr2+=w*mix(texelFetch(zBT,ivec2(b+2,f0),0),texelFetch(zBT,ivec2(b+2,f1),0),iA.z);` : `zr0+=w*texelFetch(zBT,ivec2(b,f0),0); zr1+=w*texelFetch(zBT,ivec2(b+1,f0),0); zr2+=w*texelFetch(zBT,ivec2(b+2,f0),0);`} } ${n > 2 ? '' : 'float zs=aW.x+aW.y; zr0/=zs; zr1/=zs; zr2/=zs;'} }\n`;
const POS = 'vec4 zp=vec4(position,1.); vec3 transformed=vec3(dot(zr0,zp),dot(zr1,zp),dot(zr2,zp));';
function material(map, bones, n) {
  const m = filmLight(new THREE.MeshStandardMaterial({ map, roughness: 0.8, alphaTest: 0.3, side: THREE.DoubleSide })), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => { base(sh); sh.uniforms.zBT = { value: bones }; sh.vertexShader = SKIN(n) + sh.vertexShader.replace('#include <beginnormal_vertex>', 'zsk(); vec3 objectNormal=normalize(vec3(dot(zr0.xyz,normal),dot(zr1.xyz,normal),dot(zr2.xyz,normal)));').replace('#include <begin_vertex>', POS);
    sh.fragmentShader = 'varying float vHue;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 if(vHue>1.5){ if(diffuseColor.a>.85) diffuseColor.rgb=vec3(.84,.83,.8)*mix(.42,1.,smoothstep(.0,.3,dot(diffuseColor.rgb,vec3(.299,.587,.114)))); } // habits blancs des jours de baptême
 else if(vHue>.001&&diffuseColor.a>.85){ float a=vHue*6.2832,c=cos(a),s=sin(a); vec3 d=diffuseColor.rgb; float y=dot(d,vec3(.299,.587,.114)),i=dot(d,vec3(.596,-.274,-.322)),q=dot(d,vec3(.211,-.523,.312)); vec2 r=vec2(i*c-q*s,i*s+q*c); diffuseColor.rgb=max(vec3(0.),vec3(y+.956*r.x+.621*r.y,y-.272*r.x-.647*r.y,y-1.106*r.x+1.703*r.y)); }`).replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.a=1.;'); };
  m.customProgramCacheKey = () => 'foule' + n; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.3, side: THREE.DoubleSide }); d.onBeforeCompile = sh => { sh.uniforms.zBT = { value: bones }; sh.vertexShader = SKIN(2) + sh.vertexShader.replace('#include <begin_vertex>', 'zsk(); ' + POS); }; d.customProgramCacheKey = () => 'fouleO'; return [m, d];
}
const texL = new THREE.TextureLoader();
async function loadLook(n, A, half) {
  const buf = await unzip(`assets/people/${n}.zp`), l = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, l))), o = 8 + l, B = bakeBones(H, A);
  const map = await texL.loadAsync(`assets/people/${n}.webp`); if (half) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; c.getContext('2d').drawImage(map.image, 0, 0, 512, 256); map.image = c; } map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = half ? 1 : 4;
  const lod = H.lod.map((d, i) => { const g = new THREE.InstancedBufferGeometry(), q = new Int16Array(buf, o + d.P, d.n * 4), P = new Float32Array(d.n * 3); for (let k = 0; k < d.n; k++) for (let j = 0; j < 3; j++) P[k * 3 + j] = q[k * 4 + j] / 12000;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + d.N, d.n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o + d.U, d.n * 2), 2, true)); g.setAttribute('aJ', new THREE.BufferAttribute(new Uint8Array(buf, o + d.J, d.n * 4), 4)); g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(buf, o + d.W, d.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + d.I, d.t), 1));
    const [m, dm] = material(map, B.tex, i ? 2 : 4); return { g, m, dm, im: null, cap: 0, n: 0, i }; });
  return { n, g: n[0], hs: H.hs, clips: B.clips, lod, poses: !!H.poses.drive };
}
function grow(L, cap, scene) { // série plus grande
  if (L.im) { scene.remove(L.im); L.im.dispose(); } L.cap = cap; L.g.setAttribute('iA', L.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); L.a.setUsage(THREE.DynamicDrawUsage); const im = L.im = new THREE.InstancedMesh(L.g, L.m, cap); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.customDepthMaterial = L.dm; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; scene.add(im);
}

export const foule = {
  ready: false, looks: [], figs: new Set(), K: { high: 1, medium: 0.62, low: 0.42 },
  async load(scene, q) {
    this.scene = scene; if (this.loading) return this.loading; const idx = await fetch('assets/people/index.json').then(r => r.json()), n = q === 'high' ? 22 : q === 'medium' ? 14 : 8;
    return this.loading = (async () => { const A = await loadAnimations(), L = idx.slice(0, n); for (let i = 0; i < L.length; i += 4) { const R = await Promise.all(L.slice(i, i + 4).map(l => loadLook(l.n, A, q !== 'high'))); this.looks.push(...R); this.ready = true; } })();
  },
  // tire un habitant : 'm' homme, 'f' femme, 'k' enfant, null adulte ; assis = capable de s'asseoir
  pick(r = Math.random, g = null, seated = true) { const L = this.looks.map((l, i) => i).filter(i => (g ? this.looks[i].g === g : this.looks[i].g !== 'k') && (!seated || this.looks[i].poses)); return L[r() * L.length | 0] ?? 0; },
  add(o) { const f = Object.assign({ x: 0, y: 0, z: 0, h: 0, clip: 'idle', t: Math.random() * 60, sp: 1, hue: Math.random() < 0.45 ? 0 : 0.04 + Math.random() * 0.9, sc: 0.95 + Math.random() * 0.09, hide: false }, o); this.figs.add(f); return f; },
  remove(f) { this.figs.delete(f); },
  clear() { this.figs.clear(); },
  update(dt, cam, q) {
    if (!this.ready) return; const k = this.K[q] || 1, near = 24 * k, far = 165 * k, inCar = 58 * k; _fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const L of this.looks) for (const l of L.lod) l.n = 0; this.stamp = (this.stamp || 0) + 1; const c = cam.position;
    for (const f of this.figs) {
      const L = this.looks[f.look]; if (!L) continue; const C = L.clips[f.clip] || L.clips.idle; f.t += dt * FPS * f.sp; if (f.hide) continue; const v = f.mesh, x = v ? v.position.x : f.x, y = v ? v.position.y : f.y, z = v ? v.position.z : f.z, d = Math.hypot(x - c.x, y - c.y, z - c.z);
      if (d > (v && !f.veh.isMoto ? inCar * (f.veh.mer ? 2.4 : f.veh.type === 'bus' || f.veh.type === 'truck' ? 1.6 : 1) : far)) continue; _sp.center.set(x, y + 1, z); _sp.radius = v ? 5 : 1.4; if (d > 14 && !_fr.intersectsSphere(_sp)) continue;
      const l = L.lod[d < near ? 0 : 1]; if (l.n >= l.cap) grow(l, Math.max(16, l.cap * 2), this.scene);
      if (v) { const V = f.veh; if (V._st !== this.stamp) { V._st = this.stamp; v.updateMatrix(); V._m = V._m || new THREE.Matrix4(); if (f.body !== v) { f.body.updateMatrix(); V._m.multiplyMatrices(v.matrix, f.body.matrix); } else V._m.copy(v.matrix); } if (f.ry) _l.makeRotationY(f.ry).setPosition(f.off[0], f.off[1], f.off[2]); else _l.makeTranslation(f.off[0], f.off[1], f.off[2]); _m.multiplyMatrices(V._m, _l); if (f.sc !== 1) _m.scale(_s.setScalar(V.isMoto ? 1 : Math.min(1, f.sc))); }
      else _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, f.h), _s.setScalar(f.sc));
      _m.toArray(l.im.instanceMatrix.array, l.n * 16); const n = C[1], t = ((f.t % n) + n) % n, i0 = t | 0, a = l.a.array, o = l.n * 4; a[o] = C[0] + i0; a[o + 1] = C[0] + (i0 + 1) % n; a[o + 2] = t - i0; a[o + 3] = f.hue; l.n++; f.d = d;
    }
    for (const L of this.looks) for (const l of L.lod) if (l.im) { l.im.count = l.n; l.im.visible = l.n > 0; if (l.n) { l.im.instanceMatrix.clearUpdateRanges(); l.im.instanceMatrix.addUpdateRange(0, l.n * 16); l.im.instanceMatrix.needsUpdate = true; l.a.clearUpdateRanges(); l.a.addUpdateRange(0, l.n * 4); l.a.needsUpdate = true; } }
  },
};
