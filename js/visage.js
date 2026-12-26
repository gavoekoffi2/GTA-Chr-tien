// Visages vivants : paupières qui battent, regard qui se pose, lèvres qui suivent les mots, sourire, inquiétude ou étonnement.
// Les os du visage existent dans les modèles ; ici on les anime par-dessus le geste du corps.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), clamp = (x, a, b) => (x < a ? a : x > b ? b : x), R = Math.random;
const _m = new THREE.Matrix4(), _p = V(), _s = V(), _d = V(), _h = V(), _F = V(), _U = V(), _G = V(), _q = Q(), _q2 = Q(), _q3 = Q(), _bF = V(), _bG = V();
// déplacements en millimètres [vers la gauche du visage, vers l'avant, vers le haut] pour chaque expression poussée à fond ; un os M… est au milieu, les autres existent à gauche et à droite
const JEU = {
  cligne: { EyeBlinkTop: [0, 1.7, -8.7], EyeBlinkBottom: [0, 0.5, 1.6], OuterEyebrow: [0, 0, -0.4], InnerEyebrow: [0, 0, -0.4] },
  sourit: { MouthCorner: [6, -3.4, 6.2], MouthBottom: [2.6, -1.4, 1.4], Upperlip: [2.2, -1, 2], MUpperLip: [0, -0.6, 0.9], MBottomLip: [0, -0.8, -0.6], Caninus: [1.6, 1, 3.6], Cheek: [1.4, 3, 4.2], EyeBlinkBottom: [0, 0.4, 2], EyeBlinkTop: [0, 0.2, -1], OuterEyebrow: [0.3, 0, 1] },
  peine: { MouthCorner: [-0.6, -0.4, -3.6], MBottomLip: [0, 0.8, 1.1], InnerEyebrow: [-1.6, 0.3, 4.6], OuterEyebrow: [0, 0, -2.4], MMiddleEyebrow: [0, 0.4, 1.4], EyeBlinkTop: [0, 0.3, -1.7], Cheek: [0, 0, 0.7] },
  etonne: { InnerEyebrow: [0, 0, 4.2], OuterEyebrow: [0, 0, 4.4], MMiddleEyebrow: [0, 0, 3], EyeBlinkTop: [0, 0, 1.5] },
  ferme: { InnerEyebrow: [-1.5, 0.6, -2.6], MMiddleEyebrow: [0, 0.6, -1.6], OuterEyebrow: [0, 0, 0.3], EyeBlinkTop: [0, 0.2, -0.9], MouthCorner: [-0.4, 0, -0.6] },
  large: { MouthCorner: [2, -1.2, 0.2], MouthBottom: [0.8, -0.4, 0], Upperlip: [0.6, 0, 0.6] },
  rond: { MouthCorner: [-4.4, 2.6, 0], Upperlip: [-1.8, 2.6, -0.2], MouthBottom: [-1.8, 2.4, 0.1], MUpperLip: [0, 2.5, 0.2], MBottomLip: [0, 2.8, 0] },
  joint: { MBottomLip: [0, -0.3, 1.5], MouthBottom: [0, 0, 0.9], MUpperLip: [0, -0.2, -0.9], Upperlip: [0, 0, -0.5] },
  mord: { MBottomLip: [0, -2, 2.2], MouthBottom: [0, -1, 1.2], MUpperLip: [0, 0.2, 0.7] },
  leve: { MUpperLip: [0, 0.2, 1.4], Upperlip: [0, 0.2, 1.2] },
  langue: { MTongue: [0, -7, -5] },
};
// son → [ouverture de la mâchoire, large, rond, lèvres jointes, lèvre mordue]
const SON = { a: [0.9, 0.25, 0, 0, 0], e: [0.5, 0.5, 0, 0, 0], i: [0.24, 0.95, 0, 0, 0], o: [0.58, 0, 0.75, 0, 0], u: [0.26, 0, 1, 0, 0], m: [0, 0, 0.1, 1, 0], f: [0.12, 0.2, 0, 0, 1], l: [0.32, 0.3, 0, 0, 0], s: [0.16, 0.6, 0, 0, 0], r: [0.3, 0.1, 0.2, 0, 0], ' ': [0.12, 0, 0, 0.2, 0], _: [0, 0, 0, 0.35, 0] };
const LETTRE = { a: 'a', à: 'a', â: 'a', e: 'e', é: 'e', è: 'e', ê: 'e', i: 'i', î: 'i', y: 'i', o: 'o', ô: 'o', œ: 'o', u: 'u', ù: 'u', w: 'u', m: 'm', b: 'm', p: 'm', f: 'f', v: 'f', l: 'l', t: 'l', d: 'l', n: 'l', s: 's', z: 's', c: 's', ç: 's', j: 'u', g: 'r', k: 'r', q: 'r', r: 'r', x: 's', h: ' ' };
const JOIE = /merci|allélu|gloire|bienvenue|bravo|joie|béni|magnifique|content|heureu|haha|sourire|amour|chante|fête|ensemble|hallelu|thank|welcome|glory|joy|great|happy|bless|love|sing|together|well done/i, PEINE = /peur|mort|perdu|pleur|triste|malade|seule?\b|faim|désolé|vide|honte|souffr|blessé|difficile|inquiet|pauvre|afraid|dead|lost|cry|sad|sick|alone|hungry|sorry|empty|ashamed|hurt|hard|worried|poor/i;
export const VUE = { cam: V(), loin: 17, moi: null }, VOIX = new WeakMap(); // VOIX : position d'un personnage → son visage (les bulles font bouger les lèvres)

export class Visage {
  constructor(ch) {
    this.o = []; this.v = {}; this.w = {}; this.t = R() * 9; this.bt = R() * 4; this.bk = -1; this.sx = this.sy = this.ey = this.ep = this.hy = this.hp = 0; this.st = 0; this.jaw = 0; this.h = { sourit: 0.12, peine: 0, etonne: 0, ferme: 0 }; this.hf = 0; this.son = null; this.vu = null; this.vt = 0; this.pret = false; this.sale = false;
    let sk = null; ch.model.traverse(o => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; }); this.ch = ch; this.cu = R() * 4; VOIX.set(ch.root.position, this); this.tete = ch.bone('Bip01_Head'); this.cou = ch.bone('Bip01_Neck'); if (!sk || !this.tete || !this.cou || !ch.bone('Bip01_MJaw') || !ch.bone('Bip01_LEyeBlinkTop')) return;
    const bq = b => { const i = sk.bones.indexOf(b), q = Q(); if (i >= 0) _m.copy(sk.boneInverses[i]).invert().decompose(_p, q, _s); return q.invert(); }, os = n => ch.bone('Bip01_' + n); // du repère du modèle (Z en haut, face vers −Y) vers celui de l'os
    const yx = n => { const i = sk.bones.indexOf(os(n)); return i < 0 ? 0 : _p.setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert()).x; }, ech = clamp(Math.abs(yx('LEye') - yx('REye')) / 0.0638 || 1, 0.7, 1.2); // un visage d'enfant bouge moins loin
    const noms = new Set(); for (const k in JEU) for (const n in JEU[k]) noms.add(n); const local = (iq, a, s) => V().set(a[0] * s, -a[1], a[2]).multiplyScalar(0.001 * ech).applyQuaternion(iq);
    for (const n of noms) for (const [pre, s] of /^M[A-Z]/.test(n) ? [['', 1]] : [['L', 1], ['R', -1]]) { const b = os(pre + n); if (!b) continue; const iq = bq(b.parent), m = {}; for (const k in JEU) if (JEU[k][n]) m[k] = local(iq, JEU[k][n], s); this.o.push({ b, p: b.position.clone(), m }); }
    const j = os('MJaw'); this.J = { b: j, q0: j.quaternion.clone(), ax: V().set(1, 0, 0).applyQuaternion(bq(j)) }; this.E = ['L', 'R'].map(s => { const b = os(s + 'Eye'), iq = bq(b); return { b, q0: b.quaternion.clone(), up: V().set(0, 0, 1).applyQuaternion(iq), g: V().set(1, 0, 0).applyQuaternion(iq) }; });
    { const iq = bq(this.tete); this.lf = V().set(0, -1, 0).applyQuaternion(iq); this.lu = V().set(0, 0, 1).applyQuaternion(iq); this.lg = V().set(1, 0, 0).applyQuaternion(iq); } this.qn = Q(); this.qt = Q(); this.qj = Q(); this.pret = true;
  }
  // rend au squelette l'état laissé par le geste (sinon les corrections s'ajouteraient d'une image à l'autre)
  avant() { if (!this.sale) return; this.sale = false; this.cou.quaternion.copy(this.qn); this.tete.quaternion.copy(this.qt); this.J.b.quaternion.copy(this.qj); for (const e of this.E) e.b.quaternion.copy(e.q1); }
  garde() { if (!this.pret) return; const e = this.tete.matrixWorld.elements, c = VUE.cam; this.actif = Math.abs(e[12] - c.x) + Math.abs(e[14] - c.z) < VUE.loin && Math.abs(e[13] - c.y) < 9; if (!this.actif) return; this.sale = true; this.qn.copy(this.cou.quaternion); this.qt.copy(this.tete.quaternion); this.qj.copy(this.J.b.quaternion); for (const o of this.E) (o.q1 || (o.q1 = Q())).copy(o.b.quaternion); }
  // parle : les lèvres suivent le texte au rythme d'une vraie voix
  dit(texte) {
    const s = []; for (const c of String(texte).toLowerCase().replace(/[«»“”"]/g, '').replace(/eau|au/g, 'o').replace(/ou|oo/g, 'u').replace(/oi/g, 'ua').replace(/on|om/g, 'o').replace(/[ae]n/g, 'a').replace(/ch|sh/g, 'j')) { if (/[.!?…]/.test(c)) s.push('_', '_', '_', '_', '_'); else if (/[,;:]/.test(c)) s.push('_', '_', '_'); else if (c === ' ' || c === '\u00a0') s.push(' '); else if (LETTRE[c]) s.push(LETTRE[c]); }
    this.son = s; this.ti = 0; this.humeur(texte);
  }
  tait() { this.son = null; this.hf = 1.2; }
  humeur(t, secs = 6) { const h = this.h, j = JOIE.test(t), p = PEINE.test(t); h.sourit = j ? 0.75 : p ? 0 : 0.16; h.peine = p && !j ? 0.8 : 0; h.etonne = /\?/.test(t) ? 0.55 : /!/.test(t) ? 0.35 : 0; h.ferme = 0; this.hf = secs; }
  sourire(secs = 3, k = 0.9) { this.h.sourit = k; this.h.peine = 0; this.h.etonne = 0.25; this.hf = secs; }
  regarde(ch, secs = 0.6) { this.vu = ch; this.vt = secs; }
  apres(dt, assis) {
    if (!this.actif) return; dt = Math.min(dt, 0.1); this.t += dt; const h = this.h, v = this.v, w = this.w; if (this.hf > 0 && (this.hf -= dt) <= 0) { h.sourit = 0.12; h.peine = h.etonne = h.ferme = 0; }
    // paupières
    this.bt -= dt; if (this.bt <= 0 && this.bk < 0) { this.bk = 0; this.bt = R() < 0.16 ? 0.28 : 1.7 + R() * 4; } let cl = 0; if (this.bk >= 0) { this.bk += dt / 0.23; const u = this.bk; cl = u < 0.32 ? u / 0.32 : u < 0.46 ? 1 : Math.max(0, 1 - (u - 0.46) / 0.54); if (u >= 1) this.bk = -1; } if (this.yeux !== undefined) cl = Math.max(cl, this.yeux);
    // paroles
    let S = SON._, on = 0; if (this.son) { this.ti += dt * 14.5; const i = this.ti | 0; if (i < this.son.length) { S = SON[this.son[i]]; on = 1; } } const kv = Math.min(1, dt * 20), T = on ? S : null, to = (k, x, a = kv) => { v[k] = (v[k] || 0) + (x - (v[k] || 0)) * a; };
    to('large', T ? T[1] : 0); to('rond', T ? T[2] : 0); to('joint', T ? T[3] : 0); to('mord', T ? T[4] : 0); this.jaw += ((T ? T[0] * (0.85 + 0.25 * Math.sin(this.t * 5.3)) : 0) - this.jaw) * kv; to('leve', T ? T[0] * 0.8 : 0); const ke = Math.min(1, dt * 5); for (const k in h) to(k, h[k], ke); v.cligne = cl;
    // regard : la tête accompagne, les yeux précèdent
    const H = this.tete; H.updateWorldMatrix(true, false); H.matrixWorld.decompose(_h, _q, _s); _F.copy(this.lf).applyQuaternion(_q); _U.copy(this.lu).applyQuaternion(_q); _G.copy(this.lg).applyQuaternion(_q); let y = 0, p = 0, vise = false; this.vt -= dt;
    // curiosité : quand le joueur passe tout près, on le suit des yeux un moment, puis on retourne à ses pensées
    const M = VUE.moi; if (M && M !== this.ch && this.vt <= 0) { this.cu -= dt; if (this.cu < -3) this.cu = 1.5 + R() * 5; const q = M.root.position; if (this.cu < 0 && Math.abs(q.x - _h.x) + Math.abs(q.z - _h.z) < 6) this.regarde(M, 0.1); }
    if (this.vu && this.vt > 0) { const c = this.vu; if (c.isVector3) _d.copy(c); else { const o = c.vis && c.vis.tete; if (o) { const e = o.matrixWorld.elements; _d.set(e[12], e[13] + 0.07, e[14]); } else _d.copy(c.root.position).setY(c.root.position.y + 1.6); } _d.sub(_h); _d.y -= 0.07; if (_d.lengthSq() > 0.02) { this.ch.root.getWorldQuaternion(_q3); _bF.set(0, 0, 1).applyQuaternion(_q3); _bG.set(1, 0, 0).applyQuaternion(_q3); const yb = Math.atan2(_d.dot(_bG), _d.dot(_bF)); if (Math.abs(yb) < 1.75) { vise = true; y = Math.atan2(_d.dot(_G), _d.dot(_F)); p = Math.atan2(_d.dot(_U), Math.hypot(_d.dot(_F), _d.dot(_G))); } } }
    this.st -= dt; if (this.st <= 0) { const loin = !vise || R() < 0.16; this.st = loin ? 0.5 + R() * 1.6 : 0.8 + R() * 2; this.sx = (R() - 0.5) * (vise ? (loin ? 0.34 : 0.05) : 0.5); this.sy = (R() - 0.5) * (vise ? (loin ? 0.18 : 0.04) : 0.14) - (vise ? 0 : 0.03); if (loin && R() < 0.5 && this.bk < 0) this.bk = 0; }
    const kh = Math.min(1, dt * 4.2), ty = vise ? clamp(y * 0.8, -0.75, 0.75) : 0, tp = vise ? clamp(p * 0.6, -0.32, 0.32) : 0; this.hy += (ty - this.hy) * kh; this.hp += (tp + (on ? Math.sin(this.t * 3.1) * 0.018 : 0) - this.hp) * kh; const ks = Math.min(1, dt * 26); this.ey += (clamp((vise ? y - this.hy : 0) + this.sx, -0.5, 0.5) - this.ey) * ks; this.ep += (clamp((vise ? p - this.hp : 0) + this.sy, -0.3, 0.26) - this.ep) * ks;
    if (Math.abs(this.hy) + Math.abs(this.hp) > 0.004) for (const [b, k] of [[this.cou, 0.4], [this.tete, 0.6]]) { b.parent.getWorldQuaternion(_q3); b.getWorldQuaternion(_q2); _q.setFromAxisAngle(_U, this.hy * k); _q2.premultiply(_q); _q.setFromAxisAngle(_G, -this.hp * k); _q2.premultiply(_q); b.quaternion.copy(_q3.invert().multiply(_q2)); b.updateWorldMatrix(false, false); }
    for (const e of this.E) e.b.quaternion.copy(e.q0).multiply(_q.setFromAxisAngle(e.up, this.ey)).multiply(_q.setFromAxisAngle(e.g, -this.ep));
    // la paupière suit l'œil qui baisse ou se lève
    this.applique(clamp(-this.ep * 1.1, -0.25, 0.4));
  }
  applique(bas) {
    const v = this.v; v.langue = Math.min(1.2, 0.25 + this.jaw * 1.1); this.J.b.quaternion.copy(this.J.q0).multiply(_q.setFromAxisAngle(this.J.ax, this.jaw * 0.13));
    for (const o of this.o) { _p.copy(o.p); for (const k in o.m) { let a = v[k] || 0; if (k === 'cligne') a = Math.min(1, a + bas * (1 - a)); if (a) _p.addScaledVector(o.m[k], a); } o.b.position.copy(_p); }
  }
}
