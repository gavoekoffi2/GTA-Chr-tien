// Chargement des personnages 3D (avatars Microsoft Rocketbox, licence MIT) et de leurs animations.
import * as THREE from 'three';
import { image, souffle, texture } from './reseau.js';
import { unzip } from './cars.js';
import { peau, reperes } from './peau.js';
import { Visage } from './visage.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();
let animData = null, HD = false;
export const setPersosHD = v => { HD = v; }; // images entières sur ordinateur, réduites ailleurs
const img = n => `assets/${HD || /_r\.|\.jpg$/.test(n) ? '' : 'leger/'}chars/${n}`;
// les modèles du décor humain arrivent par deux, le dernier demandé d'abord ; le joueur n'attend jamais
const file = []; let actifs = 0;
const suivant = () => { while (actifs < 2 && file.length) { actifs++; const [f, ok, ko] = file.pop(); f().then(ok, ko).finally(() => { actifs--; suivant(); }); } }, tour = f => new Promise((ok, ko) => { file.push([f, ok, ko]); suivant(); });
const clipCache = new Map();

export const CHARACTERS = {
  kofi:    { file: 'Male_Adult_12', g: 'm', playable: true },
  yao:     { file: 'Male_Adult_18', g: 'm', playable: true },
  mensah:  { file: 'Business_Male_05', g: 'm', playable: true },
  edem:    { file: 'Male_Adult_04', g: 'm', playable: true },
  kodjo:   { file: 'Wood_Male_01', g: 'm', playable: true },
  ama:     { file: 'Business_Female_01', g: 'f', playable: true },
  afi:     { file: 'Pilot_Female_02', g: 'f', playable: true, extra: ['hat'] },
  esi:     { file: 'Female_Adult_11', g: 'f', playable: true },
  akou:    { file: 'Medical_Female_01', g: 'f', playable: true },
  sena:    { file: 'Female_Party_02', g: 'f' },
  ouvrier: { file: 'Construction_Male_03', g: 'm', extra: ['helmet', 'tools'] },
  sportif: { file: 'Sports_Male_03', g: 'm' },
  jeune:   { file: 'Male_Adult_17', g: 'm' },
  enfant:  { file: 'Male_Child_02', g: 'm' },
  papa:    { file: 'Male_Adult_15', g: 'm' },
  tonton:  { file: 'Business_Male_07', g: 'm' },
  maman:   { file: 'Business_Female_03', g: 'f' },
  abla:    { file: 'Female_Adult_02', g: 'f' },
  fillette: { file: 'Female_Child_02', g: 'f' },
};

function tex(url, srgb = true) {
  const t = texture(url, false);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// animations : chaque composante est codée en différences dans le temps (voir tools/leger.py) ; on retrouve ici q (os par image) et p (bassin)
function lisAnims(b) {
  const [l, n] = new Uint32Array(b, 0, 2), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, l))), nc = meta.joints.length * 4; let np = 0; for (const k in meta.clips) np += meta.clips[k].nf * 12;
  let o = 8 + l, q = 0, p = n * 2, i = 0; const lo = new Uint8Array(b, o + np, n), hi = new Uint8Array(b, o + np + n, n), bin = new ArrayBuffer(n * 2 + np), Q = new Int16Array(bin, 0, n); new Uint8Array(bin, p).set(new Uint8Array(b, o, np));
  for (const k in meta.clips) { const c = meta.clips[k]; c.q = q * 2; c.p = p; for (let j = 0; j < nc; j++) { let v = 0; for (let f = 0; f < c.nf; f++, i++) { v = (v + (lo[i] | hi[i] << 8)) << 16 >> 16; Q[q + f * nc + j] = v; } } q += c.nf * nc; p += c.nf * 12; }
  return { meta, bin };
}
export async function loadAnimations() {
  return animData || (animData = unzip('assets/leger/anims.gz').then(lisAnims).then(a => (animData = a)));
}

const IN_PLACE = /walk|run/;
function getClip(name, hipScale) {
  const key = name + '|' + hipScale.toFixed(2);
  if (clipCache.has(key)) return clipCache.get(key);
  const { meta, bin } = animData;
  const c = meta.clips[name];
  if (!c) return null;
  const nj = meta.joints.length, nf = c.nf;
  const q = new Int16Array(bin, c.q, nf * nj * 4);
  const p = new Float32Array(bin.slice(c.p, c.p + nf * 12));
  const times = new Float32Array(nf);
  for (let i = 0; i < nf; i++) times[i] = i / meta.fps;
  const tracks = [];
  meta.joints.forEach((jn, ji) => {
    const v = new Float32Array(nf * 4);
    for (let f = 0; f < nf; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = q[(f * nj + ji) * 4 + k] / 32767;
    tracks.push(new THREE.QuaternionKeyframeTrack(jn.replace(/ /g, '_') + '.quaternion', times, v));
  });
  const pos = new Float32Array(nf * 3);
  const inPlace = IN_PLACE.test(name);
  for (let f = 0; f < nf; f++) {
    pos[f * 3] = inPlace ? 0 : p[f * 3] * hipScale;
    pos[f * 3 + 1] = p[f * 3 + 1] * hipScale;
    pos[f * 3 + 2] = inPlace ? 0 : p[f * 3 + 2] * hipScale;
  }
  tracks.push(new THREE.VectorKeyframeTrack('Bip01.position', times, pos));
  const clip = new THREE.AnimationClip(name, -1, tracks);
  clipCache.set(key, clip);
  return clip;
}

export const precharge = id => loadBase(CHARACTERS[id] ? id : Object.keys(CHARACTERS)[0], true).catch(() => {});
async function loadBase(id, vite) {
  if (cache.has(id)) return cache.get(id);
  const def = CHARACTERS[id];
  const lire = async () => {
    const gltf = await loader.parseAsync(await unzip(`assets/leger/chars/${def.file}.glz`), '');
    const base = def.file;
    gltf.scene.traverse(o => {
      if (o.name.startsWith('Bip02')) o.name = o.name.replace('Bip02', 'Bip01');
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map(m => {
        const n = m.name.toLowerCase();
        let kind = 'body';
        for (const k of ['head', 'opacity', 'helmet', 'hat', 'tools']) if (n.includes(k)) kind = k;
        const mat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, name: kind }), hd = kind === 'body' || kind === 'head';
        if (hd) { mat.normalMap = tex(img(`${base}_${kind}_n.webp`), false); mat.roughnessMap = tex(img(`${base}_${kind}_r.webp`), false); mat.roughness = 1; }
        if (kind === 'opacity') {
          mat.map = tex(img(`${base}_opacity.webp`));
          mat.transparent = false; mat.alphaTest = 0.4; mat.side = THREE.DoubleSide;
        } else mat.map = tex(img(`${base}_${kind}.${hd ? 'webp' : 'jpg'}`));
        return peau(mat, kind);
      });
      reperes(o);
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    return gltf.scene;
  }, p = (vite ? lire() : tour(lire)).catch(e => { cache.delete(id); throw e; });
  cache.set(id, p);
  return p;
}

const _up = new THREE.Vector3(0, 1, 0), _f = new THREE.Vector3(), _l = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _s0 = new THREE.Vector3(), _e0 = new THREE.Vector3(), _h0 = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _e1 = new THREE.Vector3(), _t1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _d3 = new THREE.Vector3();
function applyW(bone, qd) { bone.getWorldQuaternion(_q2).premultiply(qd); bone.parent.getWorldQuaternion(_q3); bone.quaternion.copy(_q3.invert().multiply(_q2)); bone.updateMatrixWorld(true); }
function rotW(bone, axis, angle) { if (bone) applyW(bone, _q1.setFromAxisAngle(axis, angle)); }
function aimW(bone, from, to) { applyW(bone, _q1.setFromUnitVectors(from, to)); }
const _u = new THREE.Vector3(), _b0 = new THREE.Matrix4(), _b1 = new THREE.Matrix4(), _h1 = new THREE.Vector3(), _i1 = new THREE.Vector3(), _k1 = new THREE.Vector3(), _n1 = new THREE.Vector3(), _T = new THREE.Vector3();
// amène le repère (d0, a0) d'un os sur (d1, a1) : d = direction, a = travers
function frameW(bone, d0, a0, d1, a1) {
  const f = (m, d, a) => { a.addScaledVector(d, -a.dot(d)).normalize(); return m.makeBasis(d, a, _n1.crossVectors(d, a)); };
  f(_b0, d0, a0); f(_b1, d1, a1); applyW(bone, _q1.setFromRotationMatrix(_b1.multiply(_b0.transpose())));
}

export class Character {
  constructor(id, root) {
    this.id = id; this.def = CHARACTERS[id];
    this.root = new THREE.Group();
    this.model = root;
    this.root.add(root);
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {}; this.current = null;
    const hips = root.getObjectByName('Bip01');
    const ref = this.def.g === 'f' ? 0.92 : 0.895;
    this.hipScale = hips ? hips.position.y / ref : 1;
    this.height = 1.75 * this.hipScale;
  }
  action(name) {
    const full = `${this.def.g}_${name}`;
    if (!this.actions[name]) {
      const clip = getClip(full, this.hipScale) || getClip('m_' + name, this.hipScale);
      if (!clip) return null;
      this.actions[name] = this.mixer.clipAction(clip);
    }
    return this.actions[name];
  }
  play(name, fade = 0.25, timeScale = 1) {
    if (this.currentName === name) { if (this.current) this.current.timeScale = timeScale; return; }
    const a = this.action(name);
    if (!a) return;
    a.reset(); a.timeScale = timeScale; a.setEffectiveWeight(1); a.play();
    if (this.current) this.current.crossFadeTo(a, fade, false);
    this.current = a; this.currentName = name;
  }
  update(dt) { const v = this.vis || (this.vis = new Visage(this)); v.avant(); this.mixer.update(dt); if (this.pose) this.riderPose(this.pose); v.garde(); v.apres(dt); }
  bone(n) { return (this.bones || (this.bones = {}))[n] || (this.bones[n] = this.model.getObjectByName(n)); }
  // posture de conduite : buste, jambes sur les repose-pieds ou les pédales, mains refermées sur le guidon ou le volant, regard vivant
  riderPose(o) {
    this.root.updateWorldMatrix(true, true);
    const F = _f.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q1)).normalize(), U = _u.set(0, 1, 0).applyQuaternion(_q1), left = _l.crossVectors(U, F).normalize();
    if (o.lean) { rotW(this.bone('Bip01_Spine'), left, o.lean * 0.6); rotW(this.bone('Bip01_Spine1'), left, o.lean * 0.4); }
    if (o.spread) { rotW(this.bone('Bip01_L_Thigh'), U, o.spread); rotW(this.bone('Bip01_R_Thigh'), U, -o.spread); }
    if (o.feet) { const t = o.feet(); this.solveLeg('L', t[0], F, U, left, 1, o); this.solveLeg('R', t[1], F, U, left, -1, o); }
    if (o.head) { rotW(this.bone('Bip01_Neck'), left, o.head * 0.45); rotW(this.bone('Bip01_Head'), left, o.head * 0.55); }
    if (o.look) { const y = o.look(); rotW(this.bone('Bip01_Neck'), U, y * 0.4); rotW(this.bone('Bip01_Head'), U, y * 0.6); }
    this.short = 0; if (o.hands) { const t = o.hands(F, left); if (o.grip) { this.solveArm('L', _T.copy(t[0]).addScaledVector(F, -0.075).addScaledVector(U, 0.045), left, 1); this.holdHand('L', F, U, left, 1, o); this.solveArm('R', _T.copy(t[1]).addScaledVector(F, -0.075).addScaledVector(U, 0.045), left, -1); this.holdHand('R', F, U, left, -1, o); } else { this.solveArm('L', t[0], left, 1); this.solveArm('R', t[1], left, -1); } }
  }
  solveLeg(side, T, F, U, left, sign, o) {
    const th = this.bone(`Bip01_${side}_Thigh`), ca = this.bone(`Bip01_${side}_Calf`), fo = this.bone(`Bip01_${side}_Foot`), to = this.bone(`Bip01_${side}_Toe0`); if (!th || !ca || !fo) return;
    this.limb(th, ca, fo, T, _p.copy(U).multiplyScalar(0.75).addScaledVector(F, 0.8).addScaledVector(left, sign * (o.open ?? 0.35)));
    if (to) { fo.getWorldPosition(_e0); to.getWorldPosition(_h0); aimW(fo, _d2.subVectors(_h0, _e0).normalize(), _d3.copy(F).addScaledVector(U, o.toe ?? -0.32).addScaledVector(left, sign * 0.14).normalize()); }
  }
  // main posée sur la poignée : paume au-dessus, doigts refermés (angles calculés une fois puis réappliqués)
  holdHand(side, F, U, left, sign, o) {
    const ha = this.bone(`Bip01_${side}_Hand`), f = k => this.bone(`Bip01_${side}_Finger${k}`); if (!ha || !f(2) || !f(4)) return;
    ha.getWorldPosition(_h1); const d0 = f(2).getWorldPosition(_i1).sub(_h1).normalize().clone(), a0 = f(4).getWorldPosition(_i1).sub(f(1).getWorldPosition(_k1)).normalize().clone();
    frameW(ha, d0, a0, _d2.copy(F).addScaledVector(U, o.slope ?? -0.28).addScaledVector(left, -sign * 0.12).normalize().clone(), _d3.copy(left).multiplyScalar(sign).addScaledVector(U, o.roll ?? -0.12).clone());
    const key = 'fg' + side; if (this[key] && this[key].o === o) { for (const [b, q] of this[key].l) b.quaternion.copy(q); return; }
    const l = []; for (const n of [1, 2, 3, 4]) [[n, 0.95], [n + '1', 1.25], [n + '2', 0.8]].forEach(([k, a]) => { const b = f(k); if (b) { rotW(b, left, a * o.grip); l.push([b, b.quaternion.clone()]); } }); this[key] = { o, l };
  }
  // prière : tête inclinée, mains jointes devant la poitrine (montée progressive)
  pray(on) {
    if (this.vis) this.vis.yeux = on ? 1 : undefined;
    if (!on) { if (this.pose && this.pose.pray) this.pose = this.pose.avant || null; return; } const av = this.pose; if (av && (av.pray || !av.assis)) return;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t0 = performance.now(), ch = this;
    this.pose = { pray: true, avant: av, assis: !!av, ...(av ? { feet: av.feet, open: av.open, toe: av.toe } : {}), get head() { return 0.5 * Math.min(1, (performance.now() - t0) / 900); }, lean: 0.05, hands(F, left) {
      const k = Math.min(1, (performance.now() - t0) / 900), e = k * k * (3 - 2 * k), H = ch.hipScale; ch.bone('Bip01_Neck').getWorldPosition(c); c.addScaledVector(F, 0.25 * H); c.y -= 0.27 * H;
      for (const [v, s, n] of [[a, 1, 'L'], [b, -1, 'R']]) { ch.bone(`Bip01_${n}_Hand`).getWorldPosition(v); v.lerp(_t1.copy(c).addScaledVector(left, 0.034 * s), e); } return [a, b]; } };
  }
  solveArm(side, T, left, sign) {
    const up = this.bone(`Bip01_${side}_UpperArm`), fo = this.bone(`Bip01_${side}_Forearm`), ha = this.bone(`Bip01_${side}_Hand`); if (up && fo && ha) this.limb(up, fo, ha, T, _p.set(0, -0.8, 0).addScaledVector(left, 0.55 * sign));
  }
  // deux segments (bras ou jambe) vers une cible, le coude ou le genou du côté de `pole`
  limb(up, fo, ha, T, pole) {
    const S = up.getWorldPosition(_s0), E0 = fo.getWorldPosition(_e0), H0 = ha.getWorldPosition(_h0), a = S.distanceTo(E0), b = E0.distanceTo(H0);
    const dir = _d.subVectors(T, S), dist = dir.length(); dir.normalize(); const d = Math.max(0.05, Math.min(a + b - 0.004, dist)), x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); this.short = Math.max(this.short || 0, dist - d);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = _e1.copy(S).addScaledVector(dir, x).addScaledVector(pole, h), Tc = _t1.copy(S).addScaledVector(dir, d);
    aimW(up, _d2.subVectors(E0, S).normalize(), _d3.subVectors(E, S).normalize());
    fo.getWorldPosition(E0); ha.getWorldPosition(H0); aimW(fo, _d2.subVectors(H0, E0).normalize(), _d3.subVectors(Tc, E0).normalize());
  }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); }
}

export async function createCharacter(id, vite = false) {
  await loadAnimations();
  const base = await loadBase(id, vite);
  const root = SkeletonUtils.clone(base);
  return new Character(id, root);
}

// ---------- Garde-robe : recoloration des vêtements (la peau est préservée) ----------
export const TOPS = [null, { c: '#f1f1ee' }, { c: '#b3261e' }, { c: '#1f5fa8' }, { c: '#1d7a46' }, { c: '#e2b21c' }, { c: '#6a2c91' }, { wax: 0 }, { wax: 1 }, { wax: 2 }, { wax: 3 }, { wax: 4 }, { wax: 5 }, { wax: 6 }, { wax: 7 }, { c: '#2b5ea8', bz: 1 }, { c: '#e9e4d6', bz: 1 }, { c: '#6d1f35', bz: 1 }, { c: '#3f6b4f', bz: 1 }, { c: '#7a4f9a', bz: 1 }];
export const BOTTOMS = [null, { c: '#1b1b1f' }, { c: '#24385c' }, { c: '#c9b58c' }, { c: '#eeeeea' }, { c: '#5a3a22' }, { wax: 0 }, { wax: 1 }, { wax: 2 }, { wax: 3 }, { wax: 4 }, { wax: 5 }, { wax: 6 }, { wax: 7 }];
// pagnes wax : huit dessins originaux, cernes foncés et craquelures comme sur un vrai tissu
const waxCache = {}, W = 512;
export function waxCanvas(k) {
  if (waxCache[k]) return waxCache[k];
  const cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'); let sd = 11 + k * 97; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647, T = Math.PI * 2;
  const P = [['#16246b', '#e89a12', '#f4efe2', '#b3201f'], ['#a5161d', '#eab30c', '#14110f', '#f6eeda'], ['#0c5b36', '#e8b525', '#6d1a15', '#f7eecb'], ['#d9791a', '#4a1a10', '#f7e3b0', '#1d5a6b'], ['#0f6d7c', '#f3d9a0', '#7b1538', '#f08a24'], ['#4b1d5e', '#f0a020', '#f5e6d2', '#d13a5a'], ['#f0c21b', '#1a2f6d', '#b3261e', '#ffffff'], ['#1c1c22', '#d8621b', '#f2e2bd', '#2f8f78']][k];
  g.fillStyle = P[0]; g.fillRect(0, 0, W, W); g.lineJoin = 'round';
  const tile = (f, n = 1) => { const c = W / n; for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { g.save(); g.translate(i * c, j * c); f(c, (i + n) % n, (j + n) % n); g.restore(); } }, disc = (x, y, q, c, o = '#120d0a') => { g.fillStyle = c; g.beginPath(); g.arc(x, y, q, 0, T); g.fill(); if (o) { g.strokeStyle = o; g.lineWidth = 3; g.stroke(); } };
  const petal = (n, a, b, w, c, o = '#120d0a') => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * T); g.beginPath(); g.moveTo(0, -a); g.quadraticCurveTo(w, -(a + b) / 2, 0, -b); g.quadraticCurveTo(-w, -(a + b) / 2, 0, -a); g.fillStyle = c; g.fill(); if (o) { g.strokeStyle = o; g.lineWidth = 2.5; g.stroke(); } g.restore(); } };
  if (k === 0) tile((c, i, j) => { g.translate(c / 2, c / 2); disc(0, 0, c * 0.46, P[1]); disc(0, 0, c * 0.38, P[2]); petal(16, c * 0.2, c * 0.37, c * 0.05, P[3]); disc(0, 0, c * 0.19, P[0]); for (let q = 0; q < 10; q++) disc(Math.cos(q * 0.628) * c * 0.13, Math.sin(q * 0.628) * c * 0.13, c * 0.022, P[2], null); disc(0, 0, c * 0.06, P[1]); g.translate(c / 2, c / 2); petal(4, 0, c * 0.17, c * 0.07, P[2]); }, 2);
  else if (k === 1) { for (let y = -64; y < W + 64; y += 128) { [[P[2], 58, 0], [P[1], 42, 0], [P[0], 26, 0], [P[3], 9, 0]].forEach(([c, w]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let x = -64; x <= W + 64; x += 64) g.lineTo(x, y + ((x / 64) & 1 ? 40 : -10)); g.stroke(); }); for (let x = 0; x < W; x += 64) disc(x + 32, y + 72, 8, P[1]); } }
  else if (k === 2) tile((c, i, j) => { g.translate(c / 2, c / 2); g.rotate((i + j) & 1 ? 0.8 : -0.8); g.beginPath(); g.moveTo(0, -c * 0.46); g.bezierCurveTo(c * 0.38, -c * 0.2, c * 0.3, c * 0.25, 0, c * 0.46); g.bezierCurveTo(-c * 0.3, c * 0.25, -c * 0.38, -c * 0.2, 0, -c * 0.46); g.fillStyle = (i + j) & 1 ? P[1] : P[2]; g.fill(); g.strokeStyle = P[3]; g.lineWidth = 5; g.stroke(); g.lineWidth = 3; for (let q = -3; q < 4; q++) { g.beginPath(); g.moveTo(0, q * c * 0.1 + 8); g.quadraticCurveTo(c * 0.1, q * c * 0.1, c * 0.19, q * c * 0.1 - 14); g.moveTo(0, q * c * 0.1 + 8); g.quadraticCurveTo(-c * 0.1, q * c * 0.1, -c * 0.19, q * c * 0.1 - 14); g.stroke(); } g.beginPath(); g.moveTo(0, -c * 0.44); g.lineTo(0, c * 0.44); g.stroke(); }, 3);
  else if (k === 3) { const R = 64; for (let j = 9; j >= -1; j--) for (let i = -1; i <= 4; i++) { const x = i * R * 2 + (j & 1 ? R : 0), y = j * 64; [[1, P[1]], [0.86, P[2]], [0.68, P[0]], [0.48, P[1]], [0.3, P[3]]].forEach(([q, c]) => disc(x, y, R * q, c, null)); } }
  else if (k === 4) tile((c, i, j) => { g.translate(c / 2, c / 2); petal(12, c * 0.1, c * 0.48, c * 0.075, (i + j) & 1 ? P[1] : P[3]); petal(12, c * 0.08, c * 0.3, c * 0.05, P[2]); disc(0, 0, c * 0.1, P[1]); disc(0, 0, c * 0.045, P[2]); }, 2);
  else if (k === 5) tile((c, i, j) => { const d = (q, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(c / 2, c / 2 - q); g.lineTo(c / 2 + q, c / 2); g.lineTo(c / 2, c / 2 + q); g.lineTo(c / 2 - q, c / 2); g.fill(); }; d(c * 0.5, P[1]); d(c * 0.41, P[0]); d(c * 0.33, P[3]); d(c * 0.22, P[2]); d(c * 0.12, P[0]); for (const [x, y] of [[0, 0], [c, 0], [0, c], [c, c]]) { disc(x, y, c * 0.12, P[2]); disc(x, y, c * 0.06, P[3]); } }, 4);
  else if (k === 6) { const c = 128; tile((c2, i, j) => { const v = (i + j) & 1; g.fillStyle = v ? P[1] : P[0]; g.fillRect(0, 0, c2, c2); for (let q = 0; q < 4; q++) { g.fillStyle = [P[2], P[3], v ? P[0] : P[1], P[2]][q]; if (v) g.fillRect(0, q * 32 + 9, c2, 12); else g.fillRect(q * 32 + 9, 0, 12, c2); } }, W / c); }
  else tile((c, i, j) => { g.translate(c / 2, c / 2); g.fillStyle = P[1]; g.beginPath(); for (let q = 0; q <= 60; q++) { const a = q / 60 * T, R = c * (0.4 + 0.05 * Math.cos(a * 10)); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); g.strokeStyle = P[2]; g.lineWidth = 4; for (let q = 1; q < 6; q++) { g.beginPath(); for (let s = 0; s <= 50; s++) { const a = s / 50 * T; g.lineTo(Math.cos(a) * c * 0.066 * q, Math.sin(a) * c * 0.066 * q); } g.stroke(); } disc(0, 0, c * 0.1, P[3]); g.translate(c / 2, c / 2); petal(8, c * 0.03, c * 0.16, c * 0.04, P[2]); disc(0, 0, c * 0.03, P[3]); }, 3);
  g.strokeStyle = 'rgba(15,10,8,.28)'; g.lineWidth = 1; for (let q = 0; q < 46; q++) { let x = r() * W, y = r() * W, a = r() * T; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 9; s++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); } g.stroke(); }
  return (waxCache[k] = cv);
}
const imgCache = {};
function loadImage(url) { return imgCache[url] || (imgCache[url] = image(url).catch(e => { delete imgCache[url]; throw e; })); }
const outfitCache = new Map();
export async function applyOutfit(ch, top, bottom, size = 0) {
  const def = ch.def, k = `${def.file}|${top}|${bottom}|${size}`;
  let texP = outfitCache.get(k);
  if (!texP) {
    texP = (async () => {
      const corps = await loadImage(img(`${def.file}_body.webp`)), N = size || (matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(corps, 0, 0, N, N);
      let t0 = performance.now(); const pause = async () => { if (performance.now() - t0 > 7) { await souffle(); t0 = performance.now(); } }; // la teinture ne bloque pas le jeu
      const T = TOPS[top], B = BOTTOMS[bottom];
      if (T || B) {
        // masque de peau préparé à l'avance (canal rouge de la carte de rugosité)
        const sk = document.createElement('canvas'); sk.width = sk.height = N; const sg = sk.getContext('2d', { willReadFrequently: true }); sg.drawImage(await loadImage(img(`${def.file}_body_r.webp`)), 0, 0, N, N); const skin = sg.getImageData(0, 0, N, N).data, fem = def.g === 'f', sl = def.file === 'Female_Adult_11' ? 0.6 : def.file === 'Female_Child_02' ? 0.63 : 0.5;
        const id = g.getImageData(0, 0, N, N), d = id.data, reg = new Uint8Array(N * N), long = def.file === 'Male_Adult_15' || def.file === 'Female_Child_02'; const sum = [0, 0, 0], cnt = [0, 0, 0];
        for (let y = 0; y < N; y++) { if (!(y & 31)) await pause(); for (let x = 0; x < N; x++) {
          const u = x / N, v = y / N, side = u < 0.33 || u > 0.67; let r = 0;
          if (!side) r = long || (v > 0.04 && v < 0.84) ? 1 : 0; else if (fem) r = v < 0.275 ? 0 : v < sl ? 1 : 2; else if (v < 0.42) r = T && T.bz ? 1 : 2; else if (v < 0.8) r = v > 0.68 && u > 0.2 && u < 0.8 ? 0 : 1;
          if (!r) continue; const i = (y * N + x) * 4, R = d[i], G = d[i + 1], Bl = d[i + 2], mx = Math.max(R, G, Bl);
          if (mx < 7 || skin[i] > 90) continue;
          reg[y * N + x] = r; sum[r] += 0.3 * R + 0.59 * G + 0.11 * Bl; cnt[r]++;
        } }
        const col = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
        const tc = T && T.c ? col(T.c) : null, bc = B && B.c ? col(B.c) : null, wx = o => (o && o.wax !== undefined ? waxCanvas(o.wax).getContext('2d').getImageData(0, 0, W, W).data : null), wt = wx(T), wb = wx(B), ws = 2048 / N;
        const avg = [1, (sum[1] / (cnt[1] || 1)) || 1, (sum[2] / (cnt[2] || 1)) || 1];
        for (let p = 0; p < N * N; p++) { if (!(p & 32767)) await pause(); const r = reg[p]; if (!r || (r === 1 && !T) || (r === 2 && !B)) continue; const i = p * 4, lum = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], f = Math.max(0.3, Math.min(1.35, lum / avg[r])) * 0.82;
          let c = r === 1 ? tc : bc; const wax = r === 1 ? wt : wb; if (wax) { const x = p % N, y = (p / N) | 0, wi = (((y * ws) & 511) * W + ((x * ws) & 511)) * 4; c = [wax[wi], wax[wi + 1], wax[wi + 2]]; }
          d[i] = Math.min(255, c[0] * f); d[i + 1] = Math.min(255, c[1] * f); d[i + 2] = Math.min(255, c[2] * f); }
        g.putImageData(id, 0, 0);
      }
      const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    })();
    outfitCache.set(k, texP);
  }
  const t = await texP;
  ch.model.traverse(o => { if (!o.isMesh) return; const set = m => { if (m.name !== 'body') return m; const c = m.userData.own ? m : peau(m.clone(), 'body'); c.userData.own = true; c.map = t; c.needsUpdate = true; return c; };
    o.material = Array.isArray(o.material) ? o.material.map(set) : set(o.material); });
}
