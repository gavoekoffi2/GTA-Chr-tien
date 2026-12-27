// Animaux de la ville : chèvres, poules et coq, chiens, moutons, margouillats, aigrettes. Modèles : Microsoft Rocketbox (MIT), marche et gestes calculés ici.
import * as THREE from 'three';
import { bind } from './shading.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { S, L, save } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { bubble } from './bubble.js';

export const KINDS = {
  goat: { id: 'goat', files: ['goat_b', 'goat_w'], name: ['La chèvre', 'The goat'], note: ['Elle se promène partout à Lomé, comme chez elle.', 'She strolls everywhere in Lomé, as if she owned the place.'], v: 0.62, run: 2.6, h: 0.95, r: 0.42, say: ['Mêêê !', 'Baaah!'], freq: 420, step: 1.5 },
  hen: { id: 'hen', files: ['hen'], name: ['La poule', 'The hen'], note: ['« Combien de fois ai-je voulu rassembler tes enfants, comme une poule rassemble ses poussins… » — Matthieu 23:37', '“How often would I have gathered thy children together, even as a hen gathereth her chickens…” — Matthew 23:37'], v: 0.42, run: 2.4, h: 0.45, r: 0.18, say: ['Cot cot…', 'Cluck cluck…'], freq: 760, step: 5 },
  rooster: { id: 'rooster', files: ['rooster'], name: ['Le coq', 'The rooster'], note: ['Il a rappelé à Pierre les paroles de Jésus (Luc 22:61).', 'He reminded Peter of the words of Jesus (Luke 22:61).'], v: 0.45, run: 2.6, h: 0.6, r: 0.2, say: ['Cocoricooo !', 'Cock-a-doodle-doo!'], freq: 620, step: 5 },
  dog: { id: 'dog', files: ['dog'], name: ['Le chien du quartier', 'The neighbourhood dog'], note: ['« Le juste prend soin de son bétail. » — Proverbes 12:10', '“A righteous man regardeth the life of his beast.” — Proverbs 12:10'], v: 0.95, run: 4.6, h: 0.66, r: 0.3, say: ['Ouaf !', 'Woof!'], freq: 210, step: 2.4 },
  sheep: { id: 'sheep', files: ['sheep'], name: ['Le mouton', 'The sheep'], note: ['« L’Éternel est mon berger : je ne manquerai de rien. » — Psaume 23:1', '“The LORD is my shepherd; I shall not want.” — Psalm 23:1'], v: 0.55, run: 3.2, h: 1.05, r: 0.45, say: ['Bêêê !', 'Baaa!'], freq: 300, step: 1.5 },
  lizard: { id: 'lizard', name: ['Le margouillat', 'The agama lizard'], note: ['Il hoche la tête comme pour dire amen.', 'He nods his head as if to say amen.'], v: 1.6, run: 3.5, h: 0.2, r: 0.1 },
};
const loader = new GLTFLoader(), tl = new THREE.TextureLoader(), cache = {};
function base(f) {
  return cache[f] || (cache[f] = loader.loadAsync(`assets/fauna/${f}.glb`).then(g => {
    const map = tl.load(`assets/fauna/${f}.webp`), nm = tl.load(`assets/fauna/${f}_n.webp`); map.flipY = nm.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ map, normalMap: nm, roughness: 0.92 }); g.scene.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } }); return g.scene; }));
}
const _q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

class Animal {
  constructor(def, model) {
    this.def = def; this.g = new THREE.Group(); this.model = model; this.g.add(model); this.bones = {}; this.ph = Math.random() * 6; this.sp = 0; this.t = 0; this.state = 'idle'; this.graze = 0; this.head = Math.random() * 6.28; this.seed = Math.random();
    const get = re => { let b = null; model.traverse(o => { if (!b && re.test(o.name)) b = o; }); return b; };
    model.updateMatrixWorld(true); const wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
    for (const [k, re] of Object.entries({ lt: /L_Thigh$/, rt: /R_Thigh$/, lc: /L_Calf$/, rc: /R_Calf$/, lu: /L_UpperArm$/, ru: /R_UpperArm$/, lf: /L_Forearm$/, rf: /R_Forearm$/, n0: /_Neck$/, n1: /_Neck1$/, hd: /_Head$/, t0: /_Tail$/, t1: /_Tail1$/, el: /Ear.?L$/, er: /Ear.?R$/, sp: /_Spine$/ })) {
      const b = get(re); if (!b) continue; b.getWorldQuaternion(wq); b.parent.getWorldQuaternion(pq); this.bones[k] = { b, rest: b.quaternion.clone(), inv: pq.clone().invert(), par: pq.clone() };
    }
  }
  rot(k, ax, a) { const e = this.bones[k]; if (!e) return; _q.setFromAxisAngle(ax, a); e.b.quaternion.copy(e.inv).multiply(_q).multiply(e.par).multiply(e.rest); }
  pose(dt) {
    this.t += dt; const bird = this.def.id === 'hen' || this.def.id === 'rooster', w = Math.min(1, this.sp / 0.4), run = this.sp > 1.6, A = (run ? 0.72 : 0.42) * w; this.ph += dt * this.sp * this.def.step * (run ? 1.7 : 3.4); const p = this.ph, s = Math.sin(p), c = Math.sin(p + (run ? 0.5 : Math.PI));
    this.rot('lt', X, s * A); this.rot('rt', X, c * A); this.rot('lc', X, Math.max(0, Math.cos(p)) * A * 0.9); this.rot('rc', X, Math.max(0, Math.cos(p + (run ? 0.5 : Math.PI))) * A * 0.9);
    if (!bird) { this.rot('lu', X, (run ? -s : c) * A); this.rot('ru', X, (run ? -c : s) * A); this.rot('lf', X, -Math.max(0, Math.cos(p + Math.PI)) * A * 0.9); this.rot('rf', X, -Math.max(0, Math.cos(p)) * A * 0.9); }
    const g = this.graze += ((this.state === 'graze' ? 1 : 0) - this.graze) * Math.min(1, dt * 3), peck = bird ? g * (0.75 + 0.45 * Math.max(0, Math.sin(this.t * 9 + this.seed * 9))) : g * (1 + 0.06 * Math.sin(this.t * 5));
    const nod = bird ? w * 0.22 * Math.sin(p * 2) : 0.04 * Math.sin(this.t * 1.3 + this.seed * 5); this.rot('n0', X, peck * (bird ? 1.25 : 0.8) + nod); this.rot('hd', X, peck * (bird ? 0.5 : 0.35) - nod);
    if (!bird && g < 0.2) this.rot('n1', Y, 0.45 * Math.sin(this.t * 0.35 + this.seed * 20) * (1 - w));
    const wag = this.happy > 0 ? 14 : this.def.id === 'dog' ? 5 : 3; if (this.happy > 0) this.happy -= dt; if (!bird) { this.rot('t0', Y, 0.35 * Math.sin(this.t * wag)); this.rot('t1', Y, 0.4 * Math.sin(this.t * wag - 0.6)); }
    const ear = Math.max(0, Math.sin(this.t * 0.9 + this.seed * 30) - 0.93) * 6; this.rot('el', Z, ear); this.rot('er', Z, -ear);
    this.model.position.y = run ? Math.abs(Math.sin(p)) * 0.05 * this.def.h : 0;
  }
}

function lizard() { // margouillat mâle : tête et queue orange, corps bleu nuit
  const g = new THREE.Group(), m = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }), o = m(0xd9641c), b = m(0x22304f), add = (geo, mat, x, y, z, s) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.scale.set(...s); q.castShadow = true; g.add(q); return q; }, sp = new THREE.SphereGeometry(1, 10, 7);
  add(sp, b, 0, 0.05, 0, [0.032, 0.026, 0.085]); const h = new THREE.Group(); h.position.set(0, 0.062, 0.07); g.add(h); const hd = new THREE.Mesh(sp, o); hd.position.z = 0.032; hd.scale.set(0.022, 0.017, 0.036); h.add(hd); for (const s of [-1, 1]) { const e = new THREE.Mesh(sp, m(0x080808)); e.position.set(s * 0.017, 0.007, 0.04); e.scale.setScalar(0.0055); h.add(e); }
  const t1 = add(new THREE.ConeGeometry(0.02, 0.2, 8).rotateX(-Math.PI / 2), o, 0, 0.042, -0.16, [1, 1, 1]), t2 = add(new THREE.ConeGeometry(0.008, 0.08, 6).rotateX(-Math.PI / 2), b, 0, 0.042, -0.25, [1, 1, 1]); const legs = [];
  for (const [x, z] of [[1, 0.045], [-1, 0.045], [1, -0.05], [-1, -0.05]]) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.05, 2, 5), b); l.position.set(x * 0.045, 0.03, z); l.rotation.z = x * 0.95; g.add(l); legs.push(l); }
  g.scale.setScalar(1.35); g.userData = { h, legs, t1, t2 }; return g;
}

export class Fauna {
  constructor(G) { this.G = G; this.animals = []; this.group = new THREE.Group(); G.scene.add(this.group); this.dead = false; this.callT = 6; this.evT = 40; this.lost = null; }
  get w() { return this.G.world; }
  async setup() {
    const w = this.w; if (w.cfg.style) { this.birds(); this.animals.push(...await this.herd('dog', 1)); return; } // villes africaines : tout le monde est dans la rue
    const q = this.G.quality, k = q === 'low' ? 0.4 : q === 'medium' ? 0.7 : 1; this.birds();
    const add = async (kind, n) => { const l = await this.herd(kind, n); if (!this.dead) this.animals.push(...l); };
    await Promise.all([add('goat', Math.round(3 * k)), add('goat', Math.round(3 * k)), add('hen', Math.round(4 * k)), add('rooster', 1), add('dog', q === 'high' ? 2 : 1)]);
    if (this.dead) return; const n = q === 'low' ? 1 : 4; for (let i = 0; i < n; i++) { const g = lizard(), a = { def: KINDS.lizard, g, liz: true, t: Math.random() * 9, sp: 0, state: 'idle', seed: Math.random(), head: Math.random() * 6 }; this.group.add(g); this.animals.push(a); }
    for (const a of this.animals) this.place(a, 12, 110);
  }
  async herd(kind, n) { const d = KINDS[kind], out = [], flock = {}; for (let i = 0; i < n; i++) { const b = await base(d.files[(i + (Math.random() * 2 | 0)) % d.files.length]); if (this.dead) return []; const a = new Animal(d, SkeletonUtils.clone(b)); a.flock = flock; a.lead = i === 0; const s = 0.9 + Math.random() * 0.2; a.g.scale.setScalar(kind === 'goat' && i === 2 ? 0.62 : s); this.group.add(a.g); out.push(a); this.place(a, 14, 100); } return out; }
  spot(rmin, rmax) { // bord de rue, herbe ou cour, jamais au milieu de la chaussée
    const w = this.w, p = this.G.player.pos; for (let k = 0; k < 24; k++) { const a = Math.random() * 6.28, r = rmin + Math.random() * (rmax - rmin), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (w.free(x, z, 0.8) && !w.onRoad(x, z) && !w.stade.dans(x, z, 3) && (!w.shore || z < w.shoreZ(x) - 40)) return { x, z }; } return w.freeNear(p.x + rmin, p.z, 1);
  }
  place(a, r0, r1) {
    let s; if (a.flock && !a.lead && a.flock.x !== undefined) s = this.w.freeNear(a.flock.x + (Math.random() - 0.5) * 5, a.flock.z + (Math.random() - 0.5) * 5, 0.6); else { s = this.spot(r0, r1); if (a.flock) { a.flock.x = s.x; a.flock.z = s.z; } }
    a.g.position.set(s.x, this.w.groundY(s.x, s.z), s.z); a.g.rotation.y = a.head; a.wait = 1 + Math.random() * 5; a.state = Math.random() < 0.6 ? 'graze' : 'idle';
  }
  birds() { // aigrettes en vol au-dessus de la ville
    const g = new THREE.BufferGeometry(), v = [0, 0, 0.45, -0.07, 0, 0, 0.07, 0, 0, 0, 0, -0.38, 0, 0, 0.18, -0.95, 0, -0.08, 0, 0, -0.16, 0, 0, 0.18, 0, 0, -0.16, 0.95, 0, -0.08]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 7, 8, 9]); g.computeVertexNormals();
    const m = this.birdMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ef, side: THREE.DoubleSide }); this.bt = { value: 0 }; m.onBeforeCompile = s => { bind(s); s.uniforms.uT = this.bt; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(position.x)*(0.55*sin(uT*7.0+float(gl_InstanceID)*0.7)+0.12);'); };
    this.fl = new THREE.InstancedMesh(g, m, 11); this.fl.frustumCulled = false; this.group.add(this.fl); this.fp = { x: 0, z: 0, a: Math.random() * 6.28, y: 42, t: 999 };
  }
  sound(a, far = 0) { const f = a.def.freq; if (!f) return; const d = a.g.position.distanceTo(this.G.player.pos), v = 0.05 / (1 + d * 0.12) + far; if (a.def.id === 'dog') { audio.beep(f, 0, 0.09, v * 1.6, 'sawtooth'); audio.beep(f * 0.8, 0.16, 0.1, v * 1.4, 'sawtooth'); } else if (a.def.id === 'rooster') { [[1, 0, 0.12], [1.3, 0.13, 0.14], [1.55, 0.3, 0.42], [1.1, 0.7, 0.3]].forEach(([k, t, l]) => audio.beep(f * k, t, l, v, 'sawtooth')); } else if (a.def.id === 'hen') { for (let i = 0; i < 3; i++) audio.beep(f * (1 + i * 0.05), i * 0.13, 0.06, v * 0.7, 'square'); } else { for (let i = 0; i < 6; i++) audio.beep(f * (i % 2 ? 1.06 : 1), i * 0.07, 0.09, v * 0.7, 'sawtooth'); } }

  // ---------- la brebis perdue (Luc 15) ----------
  async startLost() {
    const w = this.w, G = this.G, p = G.player.pos; this.lost = { state: 'load' }; const s = w.roadside(p.x + 14, p.z + 6, 4, 1.4), f = w.freeNear(s.x, s.z, 1); if (Math.hypot(f.x - p.x, f.z - p.z) > 60) { this.lost = null; return; }
    const n = await G.crowd.addStatic('papa', f.x, f.z, Math.atan2(p.x - f.x, p.z - f.z), 'idle_look_around_01', ['Papa Akouété, éleveur', 'Papa Akouété, shepherd']); const [sh] = await this.herd('sheep', 1); if (this.dead || !sh) return;
    let q = null; for (let k = 0; k < 30 && !q; k++) { const a = Math.random() * 6.28, r = 90 + Math.random() * 70, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; if (w.free(x, z, 1) && !w.onRoad(x, z) && (!w.shore || z < w.shoreZ(x) - 50)) q = { x, z }; } q = q || w.freeNear(f.x + 90, f.z, 1);
    sh.g.position.set(q.x, w.groundY(q.x, q.z), q.z); sh.lostOne = true; sh.state = 'idle'; this.animals.push(sh); this.lost = { state: 'ask', n, sh, x: f.x, z: f.z }; bubble(n.ch.root.position, L(['Ma brebis ! Quelqu’un a vu ma brebis ?', 'My sheep! Has anyone seen my sheep?']), 6);
  }
  endLost(gone) { const l = this.lost; if (!l || !l.n) { this.lost = null; return; } this.G.crowd.removeStatic(l.n); const i = this.animals.indexOf(l.sh); if (i >= 0) this.animals.splice(i, 1); this.group.remove(l.sh.g); this.lost = null; this.evT = gone ? 120 : 420; }
  async lostTalk() {
    const l = this.lost, G = this.G, who = L(['Papa Akouété', 'Papa Akouété']); G.player.heading = Math.atan2(l.x - G.player.pos.x, l.z - G.player.pos.z);
    if (l.state === 'ask') { const c = await ui.choose(who, L(['Mon enfant, j’ai dix moutons et il m’en manque un. Les autres sont à l’abri, mais celui-là est seul quelque part dans le quartier… Tu m’aides à le chercher ?', 'My child, I have ten sheep and one is missing. The others are safe, but this one is alone somewhere in the area… Will you help me look for it?']), [L(['Je pars la chercher', 'I’ll go and find it']), L(['Pas maintenant', 'Not now'])]); if (c === 0) { l.state = 'seek'; l.t = 0; ui.toast(L(['🐑 Écoute bien : elle bêle de temps en temps.', '🐑 Listen carefully: it bleats now and then.']), true, 5500); } else this.endLost(true); return; }
    if (l.state === 'back') {
      l.state = 'done'; l.sh.state = 'graze'; await ui.say(who, L(['Elle est là ! Venez voir, venez tous : j’ai retrouvé ma brebis qui était perdue !', 'There it is! Come and see, everybody: I have found my sheep which was lost!']));
      await ui.read({ text: ['Quel homme d’entre vous, s’il a cent brebis, et qu’il en perde une, ne laisse les quatre-vingt-dix-neuf autres dans le désert pour aller après celle qui est perdue, jusqu’à ce qu’il la retrouve ?', 'What man of you, having an hundred sheep, if he lose one of them, doth not leave the ninety and nine in the wilderness, and go after that which is lost, until he find it?'], ref: ['Luc 15:4', 'Luke 15:4'] }, L(['Toi aussi, quelqu’un t’a cherché :', 'Someone came looking for you too:']));
      G.reward({ love: 7, faith: 3, money: 1200 }); audio.sfx('win'); S.sheep = (S.sheep || 0) + 1; if (G.daily) { G.daily.track('sheep', 1); G.daily.trophy('sheep'); } if (G.social) G.social.post('sheep'); save(); setTimeout(() => this.endLost(), 9000);
    }
  }

  // ---------- interactions ----------
  nearby() {
    const G = this.G, pp = G.player.pos; if (G.player.vehicle) return null; const l = this.lost;
    if (l && l.n && l.state !== 'done' && l.state !== 'seek' && Math.hypot(l.x - pp.x, l.z - pp.z) < 3) return { prompt: l.state === 'ask' ? L(['Aider Papa Akouété', 'Help Papa Akouété']) : L(['Ramener la brebis', 'Return the sheep']), act: () => this.lostTalk() };
    if (l && l.state === 'seek' && l.sh.g.position.distanceTo(pp) < 2.6) return { prompt: L(['Rassurer la brebis : « Viens, on rentre. »', 'Reassure the sheep: “Come, let’s go home.”']), act: () => { l.state = 'back'; l.sh.state = 'follow'; l.sh.happy = 4; this.sound(l.sh, 0.03); ui.toast(L(['🐑 Elle te suit. Ramène-la doucement.', '🐑 It is following you. Bring it back gently.']), true, 4500); } };
    for (const a of this.animals) if (a.def.id === 'dog' && !a.lostOne && a.g.position.distanceTo(pp) < 1.7) return { prompt: L(['🐕 Caresser le chien', '🐕 Pet the dog']), act: () => { a.happy = 6; a.friend = 24; a.state = 'follow'; this.sound(a, 0.02); G.player.override = 'crouch_idle'; setTimeout(() => { if (G.player.override === 'crouch_idle') G.player.override = null; }, 2200); if (S.petted !== (S.work && S.work.day)) { S.petted = S.work && S.work.day; G.reward({ love: 1 }); if (G.daily) G.daily.track('pet', 1); } bubble(a.g.position, L(a.def.say), 1.6); } };
    return null;
  }
  mapIcons() { const l = this.lost; if (!l || !l.n || l.state === 'done') return []; return [{ x: l.x, z: l.z, ch: '🐑' }]; }
  status() { const l = this.lost; if (!l || !l.n) return null; const t = L(['La brebis perdue', 'The lost sheep']); if (l.state === 'seek') { const d = l.sh.g.position.distanceTo(this.G.player.pos); return { title: t, text: L(['Cherche la brebis dans le quartier — ', 'Search for the sheep in the area — ']) + (d < 25 ? L(['tu brûles !', 'very hot!']) : d < 60 ? L(['tu chauffes…', 'warm…']) : L(['c’est froid', 'cold'])) }; } if (l.state === 'back') return { title: t, text: L(['Ramène-la à Papa Akouété', 'Bring it back to Papa Akouété']), x: l.x, z: l.z }; return null; }

  update(dt, playing) {
    const G = this.G, w = this.w, pl = G.player, pp = pl.pos; if (!w) return;
    // vol d'aigrettes
    if (this.fl) { this.bt.value += dt; const f = this.fp; f.t += dt; if (f.t > 46) { f.t = 0; f.a = Math.random() * 6.28; f.y = 30 + Math.random() * 30; f.o = (Math.random() - 0.5) * 120; } const u = (f.t - 23) * 9.5, cx = pp.x + Math.sin(f.a) * u + Math.cos(f.a) * f.o, cz = pp.z + Math.cos(f.a) * u - Math.sin(f.a) * f.o; this.fl.visible = (G.night || 0) < 0.6; if (this.fl.visible) { const o = this.dm || (this.dm = new THREE.Object3D()); for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, r = Math.ceil(i / 2); o.position.set(cx - Math.sin(f.a) * r * 2.1 + Math.cos(f.a) * s * r * 1.7, f.y + Math.sin(this.bt.value + i) * 0.5, cz - Math.cos(f.a) * r * 2.1 - Math.sin(f.a) * s * r * 1.7); o.rotation.y = f.a; o.scale.setScalar(1.15); o.updateMatrix(); this.fl.setMatrixAt(i, o.matrix); } this.fl.instanceMatrix.needsUpdate = true; } }
    const scare = pl.vehicle ? 7 : pl.running ? 4 : 1.6;
    for (const a of this.animals) {
      const p = a.g.position, dx = p.x - pp.x, dz = p.z - pp.z, d = Math.hypot(dx, dz); if (d > 150 && !a.lostOne) { this.place(a, 60, 115); continue; } a.g.visible = d < (a.liz ? 30 : 110); if (!a.g.visible && !a.lostOne) continue;
      if (a.liz) { this.lizardStep(a, dt, d, dx, dz); continue; }
      a.wait -= dt; if (a.friend > 0) { a.friend -= dt; if (a.friend <= 0) a.state = 'idle'; }
      let sp = 0; const pre = a.def.id === 'hen' || a.def.id === 'rooster' || a.def.id === 'goat';
      if (a.state === 'follow') { if (pl.vehicle) sp = 0; else if (d > 2.1) { a.goal = { x: pp.x, z: pp.z }; sp = d > 5 ? a.def.run : Math.max(1.2, a.def.v); } if (d > 45) { const f = w.freeNear(pp.x - 3, pp.z, 0.6); p.x = f.x; p.z = f.z; } }
      else if (pre && d < scare && a.state !== 'flee') { a.state = 'flee'; a.wait = 1.2 + Math.random(); const k = w.freeNear(p.x + dx / (d || 1) * 7 + (Math.random() - 0.5) * 4, p.z + dz / (d || 1) * 7 + (Math.random() - 0.5) * 4, 0.5); a.goal = k; if (Math.random() < 0.5) this.sound(a); }
      if (a.state === 'flee') { sp = a.def.run; if (a.wait <= 0) { a.state = 'idle'; a.wait = 1; } }
      else if (a.state === 'walk') { sp = a.def.v; if (a.wait <= 0 || Math.hypot(a.goal.x - p.x, a.goal.z - p.z) < 0.5) { a.state = Math.random() < 0.7 && a.def.id !== 'dog' ? 'graze' : 'idle'; a.wait = 3 + Math.random() * 8; } }
      else if (a.state !== 'follow' && a.wait <= 0 && !a.lostOne) { const c = a.flock && a.flock.x !== undefined ? a.flock : p, x = c.x + (Math.random() - 0.5) * 16, z = c.z + (Math.random() - 0.5) * 16; if (w.free(x, z, 0.6) && !w.onRoad(x, z) && !w.stade.dans(x, z, 3)) { a.goal = { x, z }; a.state = 'walk'; a.wait = 14; if (a.lead && a.flock && Math.random() < 0.3) { a.flock.x = x; a.flock.z = z; } } else a.wait = 0.5; }
      if (sp && a.goal) { const gx = a.goal.x - p.x, gz = a.goal.z - p.z; let h = Math.atan2(gx, gz) - a.head; while (h > Math.PI) h -= 6.2832; while (h < -Math.PI) h += 6.2832; a.head += h * Math.min(1, dt * (sp > 1.6 ? 9 : 4)); p.x += Math.sin(a.head) * sp * dt; p.z += Math.cos(a.head) * sp * dt; w.resolve(p, a.def.r); }
      p.y = w.groundY(p.x, p.z); a.sp += (sp - a.sp) * Math.min(1, dt * 6); a.g.rotation.y = a.head; if (d < 60) a.pose(dt);
    }
    if (!playing) return;
    this.callT -= dt; if (this.callT <= 0) { this.callT = 9 + Math.random() * 14; const l = this.animals.filter(a => !a.liz && a.g.visible && a.g.position.distanceTo(pp) < 34), dawn = G.tod > 0.15 && G.tod < 0.27, a = l[Math.random() * l.length | 0]; if (a && (a.def.id !== 'rooster' || dawn || Math.random() < 0.3)) { this.sound(a); if (a.g.position.distanceTo(pp) < 14 && Math.random() < 0.5) bubble(a.g.position, L(a.def.say), 1.8); } }
    const l = this.lost; if (l && l.n) { if (l.state === 'seek') { l.t += dt; l.b = (l.b || 0) - dt; if (l.b <= 0) { l.b = 7; this.sound(l.sh, 0.012); if (l.sh.g.position.distanceTo(pp) < 45) bubble(l.sh.g.position, L(l.sh.def.say), 2.2); } } if (l.state === 'ask' && Math.hypot(l.x - pp.x, l.z - pp.z) > 140) this.endLost(true); }
    else if (!l) { this.evT -= dt; if (this.evT <= 0) { this.evT = 60; if (!w.cfg.style && !G.missions.active && !G.act.active && !G.jobs.shift && !pl.vehicle && (G.night || 0) < 0.3 && S.started && Math.random() < 0.55) this.startLost().catch(() => { this.lost = null; }); } }
  }
  lizardStep(a, dt, d, dx, dz) {
    const u = a.g.userData, p = a.g.position; a.t += dt; a.wait -= dt;
    if (d < 2.4 && a.state !== 'dash') { a.state = 'dash'; a.wait = 0.7; a.head = Math.atan2(dx, dz) + (Math.random() - 0.5); } else if (a.wait <= 0) { a.state = a.state === 'nod' || a.state === 'dash' ? 'idle' : Math.random() < 0.6 ? 'nod' : 'dash'; a.wait = a.state === 'dash' ? 0.35 + Math.random() * 0.4 : 1.5 + Math.random() * 3; if (a.state === 'dash') a.head += (Math.random() - 0.5) * 2.4; }
    const mv = a.state === 'dash'; if (mv) { p.x += Math.sin(a.head) * a.def.v * dt * 1.8; p.z += Math.cos(a.head) * a.def.v * dt * 1.8; this.w.resolve(p, 0.12); } a.g.rotation.y = a.head + (mv ? Math.sin(a.t * 30) * 0.12 : 0); p.y = this.w.groundY(p.x, p.z);
    u.h.rotation.x = a.state === 'nod' ? -Math.abs(Math.sin(a.t * 6)) * 0.6 : -0.15; u.legs.forEach((l, i) => { l.rotation.x = mv ? Math.sin(a.t * 40 + (i === 0 || i === 3 ? 0 : 3.1)) * 0.7 : 0; }); if (mv && d > 40) this.place(a, 6, 28);
  }
  dispose() { this.dead = true; if (this.lost && this.lost.n) this.endLost(true); this.G.scene.remove(this.group); this.animals = []; }
}
