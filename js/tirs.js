// Les tirs au but, en vrai, dans le stade de la ville : on vise, on feinte, le gardien plonge, le filet tremble.
// Chaque tir est calculé d'avance (course, frappe, ballon, plongeon) : on peut donc le rejouer au ralenti sous un autre angle.
import * as THREE from 'three';
import { S, L } from './state.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { foule } from './foule.js';
import { createCharacter, applyOutfit } from './characters.js';

const V = () => new THREE.Vector3(), mix = (a, b, t) => a + (b - a) * t, pin = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => t * t * (3 - 2 * t), sort = t => 1 - (1 - t) ** 3, PI = Math.PI, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RB = 0.11, N = 5, TK = 1.08; // rayon du ballon, nombre de tirs, instant de la frappe
export const MAXI = 1200;

// ballon cousu : douze pentagones, vingt hexagones, coutures en creux
let _ballon; function ballon(q) {
  if (_ballon) return _ballon; const W = q === 'low' ? 256 : 512, H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), I = g.createImageData(W, H), f = (1 + Math.sqrt(5)) / 2, P = [], X = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const v of [[0, a, b * f], [a, b * f, 0], [b * f, 0, a]]) { const l = Math.hypot(...v); P.push(v.map(k => k / l)); } for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (m, n) => P[m][0] * P[n][0] + P[m][1] * P[n][1] + P[m][2] * P[n][2]; if (d(i, j) > 0.4 && d(j, k) > 0.4 && d(i, k) > 0.4) { const s = [0, 1, 2].map(z => P[i][z] + P[j][z] + P[k][z]), l = Math.hypot(...s); X.push(s.map(z => z / l)); } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const th = (y + 0.5) / H * PI, ph = (x + 0.5) / W * 2 * PI, n = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; let a = -9, b = -9, pent = false; const t = (v, k, p) => { const d = Math.acos(pin(n[0] * v[0] + n[1] * v[1] + n[2] * v[2], -1, 1)) * k; if (-d > a) { b = a; a = -d; pent = p; } else if (-d > b) b = -d; }; for (const v of P) t(v, 1.13, true); for (const v of X) t(v, 1, false); const s = pin((a - b) / 0.03), o = (y * W + x) * 4, z = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1 * 7, C = pent ? [22, 44, 92] : [238, 237, 230], w = mix(0.42, 1, ease(s)); I.data[o] = C[0] * w + z; I.data[o + 1] = C[1] * w + z; I.data[o + 2] = C[2] * w + z; I.data[o + 3] = 255; }
  g.putImageData(I, 0, 0); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; const o = new THREE.Mesh(new THREE.SphereGeometry(RB, q === 'low' ? 20 : 36, q === 'low' ? 14 : 24), new THREE.MeshStandardMaterial({ map: m, roughness: 0.42 })); o.castShadow = o.receiveShadow = true; return _ballon = o;
}

export class Tirs {
  constructor(act, rng = Math.random) { this.act = act; this.G = act.G; this.rng = rng; this.st = this.G.world.stade; this.but = this.st.but; const B = this.st.B; this.l = B.l; this.H = B.H; this.S = B.spot; this.k = B.l / 7.32; this.T = 0.36 + B.spot * 0.0182; this.lent = 1; this.tau = 0; this.kp = null; this.figs = []; this.cam = { p: V(), l: V(), f: 30 }; this._a = V(); this._b = V(); this._l = V(); this._r = V(); this._l2 = V(); this._r2 = V(); this.m0 = this.but.G.matrixWorld; this.pan = this.k > 0.9 ? 5.6 : this.st.P.t === 'cage' ? 1.4 : 3; }
  P(x, y, z, o = V()) { return o.set(x, y, z).applyMatrix4(this.m0); } // repère du but (x : vers le filet, z : le long de la ligne) → ville
  cap(dx, dz) { const e = this.m0.elements; return Math.atan2(e[0] * dx + e[8] * dz, e[2] * dx + e[10] * dz); }

  // ---------- un tir : tout est décidé au moment où l'on relâche ----------
  prepare(aim, p, lu, i) {
    const { l, H, T, rng } = this, Z = l / 2, an = rng() * 2 * PI, e = Math.pow(1 - p, 1.5) * 1.25 * this.k, zt = aim.a * Z + Math.cos(an) * e, yt = Math.max(RB, aim.b * H + Math.abs(Math.sin(an)) * e * 0.9), t = { zt, yt, p, i, c: -Math.sign(zt || 1) * (0.25 + rng() * 0.5) * Math.min(1, Math.abs(zt) / 2), h: 0.16 + Math.max(0, 1.4 - yt) * 0.16 };
    // le gardien plonge là où il croit que tu vises : il a lu ton regard, pas ta dernière feinte
    const n = i / (N - 1), r = (rng() - 0.5) * 0.55, ka = pin(lu.a + r, -1, 1), cote = Math.abs(ka) < 0.2 ? 0 : Math.sign(ka), at = mix(2.25, 3.0, n) * this.k, dl = mix(0.17, 0.09, n), ext = pin((T - dl) / 0.42), bon = cote ? cote === Math.sign(zt) && Math.abs(zt) > 0.25 : Math.abs(zt) < 1.05 * this.k; t.dl = dl; t.cote = cote;
    t.kz = cote ? (bon ? Math.sign(zt) * Math.min(Math.abs(zt), at) : cote * Math.min(at, Math.max(1.4 * this.k, Math.abs(ka) * Z))) : bon ? zt * 0.9 : 0; t.ky = pin(bon ? yt : mix(0.5, 1.4, lu.b), 0.16, H - 0.12);
    const lucarne = yt > H * 0.76 && Math.abs(zt) > Z * 0.66 && p > 0.86, dans = Math.abs(zt) < Z && yt < H; t.sauve = dans && bon && !lucarne && Math.abs(zt - t.kz) < 0.4 && ext > 0.7 && yt < H - 0.08; t.prise = t.sauve && p < 0.62 && Math.abs(t.kz) < 1.6; this.traj(t); return t;
  }
  // trajectoire après la ligne : poteaux, filet, panneaux, rebonds
  traj(t) {
    const { l, H, S: D, T } = this, Z = l / 2, X = [], dt = 1 / 120, p = [0, t.yt, t.zt], v = [D / T * 0.94, (t.yt - RB - 4 * t.h) / T, (t.zt - t.c * 0.6) / T]; t.ev = []; t.but = false;
    if (t.sauve && !t.prise) { const s = Math.sign(t.zt || 1); v[0] = -3.6 - t.p * 2; v[1] = 1.6 + (t.yt < 0.7 ? 1.2 : -0.5); v[2] = s * (2.5 + t.p * 3); t.ev.push([0, 'mains']); }
    else if (!t.sauve) { const dz = Math.abs(t.zt) - (Z + 0.06), dy = t.yt - (H + 0.06), R = RB + 0.06; const choc = (d, k) => { const s = pin(d / R, -1, 1), n0 = -Math.sqrt(1 - s * s), sg = k === 2 ? Math.sign(t.zt) : 1, vn = v[0] * n0 + v[k] * s * sg; if (vn < 0) { v[0] -= 1.62 * vn * n0; v[k] -= 1.62 * vn * s * sg; } p[0] = -0.12; t.ev.push([0, 'poteau']); t.poteau = true; }; if (Math.abs(dz) < R && t.yt < H + 0.1) choc(dz, 2); else if (Math.abs(dy) < R && Math.abs(t.zt) < Z + 0.1) choc(dy, 1); }
    for (let i = 0; i < 340; i++) {
      const s = i * dt; X.push(p[0], p[1], p[2]); if (t.prise) continue; v[1] -= 9.81 * dt; for (let k = 0; k < 3; k++) p[k] += v[k] * dt; const dans = p[0] > 0 && Math.abs(p[2]) < Z + 0.05 && p[1] < H + 0.06;
      if (dans) { if (!t.but && p[0] > RB && !t.sauve) t.but = true; const xf = mix(this.but.D1, this.but.D0, pin(p[1] / H)) - RB; if (p[0] > xf + 0.02 && v[0] > 0) { if (v[0] > 1.2) t.ev.push([s, 'filet', [xf + RB, p[1], p[2]], [0.93, v[1] / 30, v[2] / 26], pin(v[0] / 19, 0.12, 1) * 0.62]); v[0] *= -0.05; v[1] *= 0.35; v[2] *= 0.25; } if (p[0] > xf + 0.03) p[0] = xf + 0.03; if (Math.abs(p[2]) > Z - RB && p[2] * v[2] > 0) { v[2] *= -0.1; p[2] = Math.sign(p[2]) * (Z - RB); } if (p[1] > H - RB + 0.04 && v[1] > 0) v[1] *= -0.1; }
      else if (p[0] > this.pan - RB && p[0] < this.pan + 1 && p[1] < 1.15 && v[0] > 0 && Math.abs(p[2]) < 17) { t.ev.push([s, 'panneau']); v[0] *= -0.32; v[2] *= 0.6; p[0] = this.pan - RB; } else if (p[0] > this.pan + 14) { v[0] *= 0.94; v[2] *= 0.94; }
      if (p[1] < RB) { p[1] = RB; if (v[1] < -0.7) { t.ev.push([s, 'rebond', null, null, -v[1] / 8]); v[1] *= -0.52; } else v[1] = 0; const f = Math.exp(-dt * (Math.abs(v[1]) < 0.1 ? 1.5 : 5)); v[0] *= f; v[2] *= f; }
    }
    t.X = X;
  }
  // où est le ballon à l'instant tau ?
  balle(t, tau, o) {
    const u = tau - TK; if (!t || u <= 0) return this.P(-this.S, RB, 0, o); const s = u / this.T;
    if (s < 1) return this.P(-this.S * (1 - s), RB + (t.yt - RB) * s + 4 * t.h * s * (1 - s), t.zt * s + 4 * t.c * 0.55 * s * (1 - s) * (1 - s * 0.35), o);
    if (t.prise) { const k = pin((u - this.T) / 0.5); return this.P(mix(-0.05, -0.42, k), mix(t.yt, 0.42, ease(k)), t.kz * 1.0, o); } const k = Math.min(t.X.length / 3 - 1, (u - this.T) * 120), i = k | 0, f = k - i, j = Math.min(i + 1, t.X.length / 3 - 1), g = c => mix(t.X[i * 3 + c], t.X[j * 3 + c], f); return this.P(g(0), g(1), g(2), o);
  }
  // le tireur : élan, pied d'appui, frappe, accompagnement
  tireur(t, tau) {
    const me = this.me, r = me.root, D = this.S, H = me.hipScale || 1, T = this, A = [-D - 2.9, -1.55], B = [-D - 0.5, -0.4], C = [-D - 0.24, -0.27], E = [-D + 0.75, -0.62], a0 = Math.atan2(B[1] - A[1], B[0] - A[0]); let x = A[0], z = A[1], h = a0;
    if (this.fin === 2) { this.pose2(r, -D + 0.6, -0.52, 0); return; } if (this.fin) { this.pose2(r, E[0], E[1], 0.12); me.pose = null; me.play(this.res.filter(Boolean).length >= 3 ? 'cheer_01' : 'idle_look_around_01', 0.25); return; }
    const q = t ? (tau - (TK - 0.27)) / 0.72 : 0, frappe = q > 0 && q < 1; if (!frappe) me.pose = null;
    if (!t || tau <= 0.12) me.play('idle_breathe_01', 0.3); else if (tau < TK - 0.22) { const k = pin((tau - 0.12) / (TK - 0.34)), e = k * k * 0.45 + k * 0.55; x = mix(A[0], B[0], e); z = mix(A[1], B[1], e); if (!frappe) me.play('run_neutral', 0.12, 0.92); }
    else { const k = pin((tau - TK + 0.22) / 0.22), m = sort(pin((tau - TK) / 0.95)); x = tau > TK ? mix(C[0], E[0], m) : mix(B[0], C[0], k); z = tau > TK ? mix(C[1], E[1], m) : mix(B[1], C[1], k); h = mix(a0, 0.05, k); if (q >= 1) me.play(tau < TK + this.T + 0.08 ? 'idle_breathe_01' : t.but ? 'cheer_01' : 'idle_look_around_01', 0.25); }
    this.pose2(r, x, z, h); if (!frappe) return;
    // la jambe droite : armée derrière, elle traverse le ballon puis monte ; le pied gauche reste planté près du ballon
    const F = [[0, -0.62, 0.3, 0.06], [0.16, -0.72, 0.52, 0.1], [0.3, -0.42, 0.24, 0.04], [0.375, -0.13, 0.12, 0], [0.5, 0.36, 0.42, -0.1], [0.66, 0.62, 0.72, -0.14], [0.84, 0.5, 0.4, -0.06], [1, 0.3, 0.1, 0.05]]; let i = 0; while (i < F.length - 2 && q > F[i + 1][0]) i++;
    const a = F[i], b = F[i + 1], e = ease(pin((q - a[0]) / (b[0] - a[0]))), ap = ease(pin((q - 0.72) / 0.28)), fo = q < 0.375 ? q / 0.375 : Math.max(0, 1 - (q - 0.375) / 0.6), av = pin((q - 0.375) / 0.3); me.play('run_neutral', 0.12, 0.25); r.position.y -= 0.05 * fo;
    this.P(mix(-D - 0.05, x + 0.1, ap), 0.1, mix(-0.27, z - 0.12, ap), this._l); this.P(-D + mix(a[1], b[1], e), mix(a[2], b[2], e), mix(a[3], b[3], e), this._r);
    me.pose = { lean: mix(-0.12, 0.26, pin((q - 0.2) / 0.35)) * (1 - ap), head: 0.34 * fo, toe: 0.1, open: 0.1, feet: () => [T._l, T._r], hands(f, left) { const c = T._a; me.bone('Bip01_Spine1').getWorldPosition(c); T._l2.copy(c).addScaledVector(f, mix(-0.12, 0.36, av) * H).addScaledVector(left, mix(0.56, 0.4, av) * H); T._l2.y += mix(0.04, -0.02, av) * H; T._r2.copy(c).addScaledVector(f, mix(0.2, -0.34, av) * H).addScaledVector(left, -0.44 * H); T._r2.y -= 0.14 * H; return [T._l2, T._r2]; } };
  }
  pose2(r, x, z, h, ro = 0) { this.P(x, 0, z, r.position); r.position.y = 0.035; r.rotation.set(0, this.cap(Math.cos(h), Math.sin(h)), ro); }
  // le gardien : sur ses appuis, il penche du côté où il croit que tu vises, puis il plonge
  gardien(t, tau, dt) {
    const g = this.kp; if (!g) return; const r = g.root, T = this, W = this.W || (this.W = Array.from({ length: 6 }, V)), H = g.hipScale || 1, w = this.G.time, u = t && !this.fin ? tau - TK - t.dl : -1; r.rotation.order = 'YXZ';
    if (this.fin === 2) { this.pose2(r, -this.S + 0.6, 0.62, 0); g.update(dt); return; }
    let x = -0.32, y = 0, z, ro = 0, e = 0, bas; const c = t ? t.cote : 0;
    if (u <= 0) { const v = this.lu || 0; z = Math.sin(w * 1.9) * 0.2 * this.k + pin(v, -1, 1) * 0.42 * this.k; bas = 0.13 + Math.abs(Math.sin(w * 3.8)) * 0.05; if (t && tau > TK - 0.25) { z = this.kz0; bas = 0.19; } this.kz0 = z; }
    else { e = sort(pin(u / 0.42)); const a = Math.abs(t.kz), chute = ease(pin((u - 0.4) / 0.36)), hy = pin((t.ky - 0.3) / 1.7);
      if (c) { z = mix(this.kz0, c * Math.max(0.15, a - 1.72 * H), e); ro = -c * (mix(0, mix(1.36, 0.98, hy), e) + chute * mix(0.1, 0.5, hy)); y = Math.sin(pin(u / 0.72) * PI) * mix(0.1, 0.62, hy) + chute * 0.13; bas = 0.24 * (1 - e) * (u < 0.12 ? 1 : 0.5); } else { z = mix(this.kz0, t.kz, e); bas = t.ky < 0.9 ? 0.34 * e : 0; y = t.ky > 1.7 ? Math.sin(pin(u / 0.6) * PI) * 0.35 : 0; } }
    this.pose2(r, x, z, PI, ro); r.position.y += y - bas; g.play(this.fin ? 'claphands_01' : 'idle_neutral_01', 0.25); const sol = u <= 0 || !c, pr = t && t.prise ? ease(pin((u + t.dl - this.T) / 0.4)) : 0;
    g.pose = this.fin ? null : { lean: u > 0 && c ? 0.05 : 0.34, head: -0.22, open: 0.7, ...(sol ? { feet: () => [T.P(x + 0.02, 0.12, z + 0.3 * H, W[0]), T.P(x + 0.02, 0.12, z - 0.3 * H, W[1])] } : { spread: 0.14 }), hands(F, left) {
      const m = W[2], A = W[3], B = W[4]; g.bone('Bip01_Spine1').getWorldPosition(m); A.copy(m).addScaledVector(F, 0.32 * H).addScaledVector(left, 0.44 * H); A.y -= 0.06 * H; B.copy(m).addScaledVector(F, 0.32 * H).addScaledVector(left, -0.44 * H); B.y -= 0.06 * H;
      if (e > 0) { const q = e * (t.prise ? 1 : 1 - 0.55 * ease(pin((u - 0.55) / 0.4))), n = W[5], by = mix(t.ky, 0.42, pr); T.P(mix(-0.12, -0.42, pr), by + (c > 0 ? 0.07 : -0.05), t.kz + 0.09, n); A.lerp(n, q); T.P(mix(-0.12, -0.42, pr), by + (c > 0 ? -0.05 : 0.07), t.kz - 0.09, n); B.lerp(n, q); } return [A, B]; } };
    g.update(dt); if (g.vis) g.vis.regarde(this.ball.position, 0.3);
  }
  // une image du match
  image(dt) {
    const t = this.tir, d = dt * this.lent, av = this.tau; if (t && this.court) this.tau += d; this.me.mixer.timeScale = this.lent; this.tireur(t, this.tau);
    const b = this.ball, o = this._o || (this._o = V()); o.copy(b.position); this.balle(t, this.tau, b.position); const m = this._m || (this._m = V()); m.subVectors(b.position, o); const l = m.length(); if (l > 0.0004 && l < 3) { const ax = this._ax || (this._ax = V()), q = this._q || (this._q = new THREE.Quaternion()); ax.set(m.z, 0, -m.x).normalize(); if (ax.lengthSq() > 0.5) b.quaternion.premultiply(q.setFromAxisAngle(ax, Math.min(0.9, l / RB * 0.45))); }
    this.gardien(t, this.tau, d); if (!t) return; const u = this.tau - TK, ua = av - TK, X3 = this.G.route && this.G.route.fx; if (ua < 0 && u >= 0) { if (!this.rejeu) audio.frappe(); if (X3) for (let i = 0; i < 9; i++) X3.souffle(b.position.x, 0.05, b.position.z, this.st.herbe ? [0.2, 0.26, 0.08] : [0.62, 0.42, 0.28], { vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, vy: 0.9 + Math.random(), s: 0.03 + Math.random() * 0.04, gr: 0.6, m: 0.5, a: 0.8, g: 6 }); this.sec = 1; }
    for (const [s, k, p, dir, f] of t.ev) { const q = this.T + s; if (ua < q && u >= q) { if (k === 'filet') this.st.gonfle(this.but, p, dir, f); if (!this.rejeu) { if (k === 'filet') audio.filet(); else if (k === 'poteau') audio.poteau(); else if (k === 'mains') audio.noise(0, 0.09, 0.5, 900, 260); else if (k === 'panneau') audio.noise(0, 0.12, 0.45, 500, 120); else if (k === 'rebond' && f > 0.15) audio.noise(0, 0.06, 0.18 * f, 420, 140); } } }
  }

  // ---------- caméras ----------
  plan(c) { // caméra du moment, avec un léger souffle de cadreur
    const q = this.vue, t = this.G.time, C = this.cam; q.f(C, pin((t - q.t0) / q.d), t - q.t0); const s = this.sec || 0; if (s > 0.01) this.sec = s * 0.86; c.position.copy(C.p); c.position.x += Math.sin(t * 0.9) * 0.012 + (Math.random() - 0.5) * s * 0.05; c.position.y += Math.sin(t * 1.23 + 1) * 0.012 + (Math.random() - 0.5) * s * 0.05; c.lookAt(C.l); c.fov = C.f; c.updateProjectionMatrix();
  }
  va(f, d = 1, net = 0) { this.vue = { f, d, t0: this.G.time }; this.plan_.net = net; }
  large(h) { const t = Math.tan(h * PI / 360); return Math.atan(Math.max(t / Math.max(0.3, innerWidth / innerHeight), t * 0.565)) * 360 / PI; } // garde h degrés en largeur, en portrait comme en paysage
  vueTir() { const D = this.S, k = this.k; this.va(C => { const e = this.tir && this.court ? ease(pin((this.tau - 0.4) / 1.2)) : 0; this.P(-D - Math.max(6.3, 8.6 * k) + e * 1.3, 1.72 + e * 1.15 * mix(1, k, 0.5), Math.max(0.5, 0.62 * k), C.p); this.P(0, 1.12 * k + 0.12, this.tir ? this.tir.zt * 0.16 * e : 0, C.l); C.f = this.large(innerWidth < innerHeight ? 27 : 46) - e * 1.6; }); }
  vueBut(i) { // ralentis : derrière le filet, au ras de l'herbe, de côté
    const t = this.tir, s = Math.sign(t.zt || 1), Z = this.l / 2, b = this.ball.position, k = this.k, V3 = this.pan < 2 ? [ // petite cage grillagée : on reste devant le but
      (C, u) => { this.P(-3.3 + u * 0.5, 0.5, -s * 1.5, C.p); this.P(0, 0.75, t.zt * 0.5, C.l); C.l.lerp(b, 0.55 * ease(pin((this.tau - TK) / this.T))); C.f = this.large(50); },
      (C, u) => { this.P(-2.7 + u * 0.4, 1.9, s * (Z + 0.9), C.p); this.P(0.2, 0.6, 0, C.l); C.l.lerp(b, 0.5 * ease(pin((this.tau - TK) / this.T))); C.f = this.large(50); }] : [
      (C, u) => { this.P(3.1 * k + 0.6, mix(1.05, 1.3, u), t.zt * 0.45 - s * 0.9, C.p); this.P(-1.2, mix(1, 0.95, u), t.zt * 0.6, C.l); C.l.lerp(b, 0.62); C.f = this.large(56); },
      (C, u) => { this.P(-1.5 - u * 0.4, 0.42, s * (Z + 1.9), C.p); this.P(0.2, 1.05 * k, s * Z * 0.12, C.l); C.l.lerp(b, 0.6 * ease(pin((this.tau - TK) / this.T))); C.f = this.large(52); },
      (C, u) => { this.P(-2.6 + u * 0.5, 2.5 * k, -s * Z * 0.9, C.p); this.P(0.6, 0.8 * k, t.zt * 0.7, C.l); C.l.lerp(b, 0.55); C.f = this.large(48); }]; this.va(V3[i % V3.length], 2.4); }
  tete(ch, o) { return ch.bone('Bip01_Head').getWorldPosition(o); }
  vueJoie() { const D = this.S; this.va((C, u) => { const a = mix(0.5, -0.35, ease(u)), r = mix(2.9, 2.2, u); this.P(-D + 0.75 + Math.cos(a) * r, 1.2, -0.62 + Math.sin(a) * r, C.p); this.tete(this.me, C.l).y -= innerWidth > innerHeight ? 0.05 : 0.22; if (innerWidth > innerHeight) { const x = C.l.x - C.p.x, z = C.l.z - C.p.z, l = Math.hypot(x, z) || 1; C.l.x += z / l * 0.44; C.l.z -= x / l * 0.44; } C.f = this.large(innerWidth < innerHeight ? 26 : 44); }, 2.8, 0.7); }
  vuePriere() { const D = this.S; this.va((C, u) => { const a = mix(0.62, -0.3, ease(u)), r = mix(3.5, 2.7, u) * (innerWidth < innerHeight ? 1.28 : 1); this.P(-D + 0.6 + Math.cos(a) * r, mix(0.95, 1.25, u), 0.05 + Math.sin(a) * r, C.p); this.P(-D + 0.6, 0.86, 0.05, C.l); C.f = this.large(innerWidth < innerHeight ? 33 : 50); }, 7.5, 0.7); }

  // ---------- décor du match ----------
  monde() { // coéquipiers, enfants et amis au bord du terrain
    const st = this.st, D = this.S, W = st.P.W / 2, gr = st.k === 1, add = (x, z, clip, vx, vz, o = {}) => { const p = this.P(x, 0, z, this._a), f = foule.add({ x: p.x, y: 0.03, z: p.z, h: this.cap(vx - x, vz - z), look: foule.pick(Math.random, o.g || 'm', false), clip, base: clip, ...o }); this.figs.push(f); }; if (!foule.ready) return;
    for (let i = 0; i < 6; i++) add(-D - (gr ? 15 : 7.5) - (i & 1) * 0.5, (i - 2.5) * 1.05, ['idle', 'look', 'breathe', 'idle'][i % 4], 0, 0, { hue: 2 });
    const n = this.q === 'low' ? 8 : 16; if (gr) for (let i = 0; i < n; i++) add(this.pan + 1.1 + (i % 2) * 0.7, (i - (n - 1) / 2) * 0.92 + (i & 1) * 0.3, ['look', 'clap', 'phone', 'idle', 'cheer'][i % 5], -D, 0, { g: ['m', 'f', 'k'][i % 3] });
    else for (let i = 0; i < n * 1.6; i++) { const s = i & 1 ? 1 : -1, x = -(i >> 1) * 0.95 + 0.6; add(x, s * (W + 0.7 + (i % 3) * 0.45), ['look', 'clap', 'cheer', 'idle', 'talk'][i % 5], -2, 0, { g: ['m', 'k', 'f', 'k'][i % 4] }); }
  }
  humeur(joie) { this.figs.forEach((f, i) => { f.clip = joie === 1 ? ['cheer', 'clap', 'cheer', 'dance'][i % 4] : joie === -1 ? 'look' : f.base; }); }
  gants(k) { const m = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.7 }), m2 = new THREE.MeshStandardMaterial({ color: 0xe8491d, roughness: 0.7 }), g = new THREE.SphereGeometry(1, 14, 10); this.jette = [m, m2, g]; for (const s of ['L', 'R']) { const h = k.bone(`Bip01_${s}_Hand`), f = k.bone(`Bip01_${s}_Finger2`); if (!h || !f) continue; const e = h.getWorldScale(V()).x || 1, G = new THREE.Group(); for (const [a, r, y, mm] of [[0.86, 0.072, 0.098, m], [0.02, 0.05, 0.042, m2]]) { const o = new THREE.Mesh(g, mm); o.scale.set(r / e, y / e, 0.056 / e); o.position.y = f.position.length() * a; o.castShadow = true; G.add(o); } G.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.position.clone().normalize()); h.add(G); } }
  cible(i) { // cible dorée : passer dedans rapporte le double
    const r = this.rng, k = this.k, s = r() < 0.5 ? -1 : 1, a = s * mix(0.42, 0.78, r()), b = mix(0.24, 0.76, r()); this.c = { z: a * this.l / 2, y: b * this.H, r: mix(0.46, 0.37, i / (N - 1)) * k }; if (!this.or) { const m = new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xffa814, emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.6 }); this.or = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 10, 48), m); this.or.rotation.y = PI / 2; this.but.G.add(this.or); } this.or.visible = true; this.or.scale.setScalar(this.c.r); this.or.position.set(0.05, this.c.y, this.c.z);
  }
  hud(msg) { const e = this.el; if (!e) return; e.querySelector('.ti-p').innerHTML = Array.from({ length: N }, (_, i) => `<i class="${this.res[i] === undefined ? (i === this.i && !this.fin ? 'on' : '') : this.res[i] ? 'ok' : 'ko'}"></i>`).join(''); e.querySelector('.ti-s').textContent = this.pts; if (msg !== undefined) { const h = e.querySelector('.ti-a'); h.textContent = msg; h.classList.toggle('on', !!msg); } }
  crie(a, b, or, cote) { const m = this.el.querySelector('.ti-m'); m.className = 'ti-m'; void m.offsetWidth; m.innerHTML = `<b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}`; m.className = 'ti-m on' + (or ? ' or' : '') + (cote ? ' cote' : ''); }

  // ---------- viser : on reste appuyé, l'anneau se serre et se desserre, on relâche ----------
  ecoute() {
    const U = this.U = { bas: false, saute: false }, el = this.el, tact = e => e.pointerType !== 'mouse'; let id = null, px = 0, py = 0;
    const rayon = e => { const c = this.G.cam, i = this._inv || (this._inv = new THREE.Matrix4()); i.copy(this.m0).invert(); const o = c.position.clone().applyMatrix4(i), d = V().set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, 0.5).unproject(c).applyMatrix4(i).sub(o); if (d.x < 0.001) return; const s = -o.x / d.x; U.a = (o.z + d.z * s) / (this.l / 2); U.b = (o.y + d.y * s) / this.H; U.neuf = true; };
    el.onpointerdown = e => { if (e.target.closest('.ti-x')) return; e.preventDefault(); U.saute = true; if (id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; U.bas = true; if (!tact(e)) rayon(e); try { el.setPointerCapture(id); } catch (x) { /* ignore */ } };
    el.onpointermove = e => { if (!tact(e)) rayon(e); else if (e.pointerId === id) { const m = Math.min(innerWidth, innerHeight * 1.2); U.dx = (U.dx || 0) + (e.clientX - px) / m * 3.4; U.dy = (U.dy || 0) - (e.clientY - py) / m * 4.2; px = e.clientX; py = e.clientY; } };
    el.onpointerup = el.onpointercancel = e => { if (e.pointerId === id) { id = null; U.bas = false; } };
    const K = { Space: 1, KeyE: 1, Enter: 1 }, kd = e => { if (K[e.code]) { if (!e.repeat) { U.bas = true; U.saute = true; } e.preventDefault(); } }, ku = e => { if (K[e.code]) U.bas = false; }; addEventListener('keydown', kd); addEventListener('keyup', ku); this.off = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
    el.querySelector('.ti-x').onclick = () => this.act.stop();
  }
  async viser(i) {
    const U = this.U, G = this.G, per = mix(1.5, 1.02, i / (N - 1)), Z = this.l / 2; let a = 0, b = 0.42, la = 0, lb = 0.42, h = 0; U.bas = false; U.neuf = false; U.dx = U.dy = 0; const an = this.an || (this.an = this.anneau()); an.visible = true; const vu = await this.act.until(dt => {
      const mv = G.input.move; if (U.neuf) { a = U.a; b = U.b; U.neuf = false; } a += (U.dx || 0) + mv.x * dt * 1.15; b += (U.dy || 0) + mv.y * dt * 1.1; U.dx = U.dy = 0; a = pin(a, -1.22, 1.22); b = pin(b, 0.03, 1.28);
      const k = 1 - Math.exp(-dt / 0.75); la += (a - la) * k; lb += (b - lb) * k; this.lu = la; if (U.bas) h += dt; const r = h ? 0.5 + 0.5 * Math.cos(h / per * 2 * PI) : 1, c = an.material.color; c.setHSL(mix(0.37, 0.015, Math.min(1, r * 1.25)), 1, mix(0.47, 0.52, r)); an.position.set(-0.05, b * this.H, a * Z); const R = mix(0.13, 0.74, r) * this.k, n0 = an.children[0], n1 = an.children[1]; this.bague(n0, R, 0.05 * this.k); this.bague(n1, R, 0.082 * this.k); n0.material.color.copy(c);
      if (h && (!U.bas || h > per * 2.6)) return { a, b, p: 1 - r, r: 1 }; return false; });
    an.visible = false; return { a: vu.a, b: vu.b, p: vu.p, la, lb };
  }
  bague(m, R, e) { const p = m.geometry.attributes.position, n = p.count / 2; for (let i = 0; i < n; i++) { const a = i / (n - 1) * 2 * PI, c = Math.cos(a), s = Math.sin(a), r0 = Math.max(0.01, R - e / 2), r1 = R + e / 2; p.setXYZ(i, c * r0, s * r0, 0); p.setXYZ(i + n, c * r1, s * r1, 0); } p.needsUpdate = true; } // anneau d'épaisseur constante
  anneau() { const M = o => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, ...o }), g = new THREE.Mesh(new THREE.CircleGeometry(0.05 * this.k, 20), M({ color: 0xffffff })), bg = () => new THREE.RingGeometry(0.9, 1, 56, 1), r = new THREE.Mesh(bg(), M({ color: 0xff5a3c })), n = new THREE.Mesh(bg(), M({ color: 0x081018, opacity: 0.55 })), f = new THREE.Mesh(new THREE.RingGeometry(0.195 * this.k, 0.22 * this.k, 40), M({ color: 0xffffff, opacity: 0.9 })), f2 = new THREE.Mesh(new THREE.RingGeometry(0.18 * this.k, 0.235 * this.k, 40), M({ color: 0x081018, opacity: 0.45 })); g.rotation.y = -PI / 2; r.frustumCulled = n.frustumCulled = false; g.add(r, n, f, f2); n.renderOrder = f2.renderOrder = 59; g.renderOrder = r.renderOrder = f.renderOrder = 60; this.but.G.add(g); return g; }

  // ---------- le match ----------
  async jouer(A) {
    const { G, act, st } = this, pl = G.player, w = G.world, C = G.cinema, D = this.S, k = this.k, me = this.me = pl.ch; G.tirs = this; const lieu = L((w.pois.stadium || {}).name || ['Le stade', 'The stadium']); this.q = G.quality; this.res = []; this.pts = 0; this.i = 0; this.plan_ = { d: 9999, fn: (t, c) => this.plan(c), net: 0, get foc() { return this.net ? c => c.position.distanceTo(this.vis_) : 0; }, get dof() { return this.net; }, vis_: this.cam.l };
    if (pl.vehicle) pl.exit(); this.av = { x: pl.pos.x, z: pl.pos.z, h: pl.heading }; A.cleanup.push(() => this.range()); act.objective = ''; await ui.fade(true); act.chk();
    const kp = await createCharacter('sportif'); act.chk(); this.kp = kp; try { await applyOutfit(kp, 5, 1); } catch (e) { /* tenue d'origine */ } act.chk(); G.scene.add(kp.root); kp.root.updateMatrixWorld(true); this.gants(kp); this.ball = ballon(this.q); G.scene.add(this.ball); this.but.G.updateWorldMatrix(true, true);
    pl.fige = pl.tenu = true; if (G.mate) G.mate.cache = true; this.caches_ = []; for (const p of G.crowd.peds) if (st.dans(p.ch.root.position.x, p.ch.root.position.z, 4)) { p.ch.root.visible = false; this.caches_.push(p.ch.root); } for (const v of G.vehicles) if (v.mesh.visible && Math.abs(st.loc(v.pos.x, v.pos.z)[1]) < st.P.W / 2 + 4 && st.dans(v.pos.x, v.pos.z)) { v.mesh.visible = false; this.caches_.push(v.mesh); }
    this.monde(); st.match = 1; st.ambiance(0.97, 0.35); audio.duck = true; audio.tribunes({ m: 0.7, a: 0.2, t: 0.7 }); const el = this.el = document.createElement('div'); el.id = 'tirs'; el.innerHTML = `<div class="ti-h"><div class="ti-p"></div><b class="ti-s">0</b>${act.active.defi ? `<span class="ti-d">⚔ ${esc(act.active.defi.nom)} <b>${act.active.defi.v}</b></span>` : ''}</div><button class="ti-x" aria-label="stop">✕</button><div class="ti-m"></div><div class="ti-a"></div>`; el.classList.add('attend'); document.body.appendChild(el); this.ecoute(); this.hud();
    this.lu = 0; act.until(dt => { this.image(dt); return this.rangee; }).catch(() => {}); this.vueTir(); await act.sleep(0.7); await ui.fade(false); act.chk();
    const gx = k === 1 ? 1 : 0.55, hd = V(); await C.play([
      { d: 4.8, title: L(['TIRS AU BUT', 'PENALTY SHOOT-OUT']), sub: lieu, fn: (t, c) => { const u = ease(t); this.P(mix(-62, -D / gx - 15, u) * gx, mix(24, 4.2, u) * gx, mix(30, 4.5, u) * gx, c.position); c.lookAt(this.P(mix(-8, 0, u), mix(0, 1.2, u), 0, hd)); } },
      { d: 3, foc: true, dof: 0.7, fn: (t, c) => { this.tete(me, hd); const o = this.P(-D - 2.9 + mix(1.5, 1.25, t), 1.42, -1.55 + mix(1.15, 0.8, t), c.position); void o; hd.y -= 0.06; c.lookAt(hd); if (me.vis && t < 0.6) me.vis.regarde(this.P(0, 1, 0, this._o2 || (this._o2 = V())), 0.3); } },
      { d: 2.2, fn: (t, c) => { this.P(mix(-4.6, -4.1, t) * k - 0.4, 1.15, mix(1.3, 0.9, t), c.position); c.lookAt(this.P(-0.3, 1.02 * k + 0.1, 0, hd)); } },
    ]); act.chk(); this.film = C.play([this.plan_], false); C.bars(false); el.classList.remove('attend');
    for (let i = 0; i < N; i++) await this.tour(i);
    return this.finale();
  }
  async tour(i) {
    const { act, st, el } = this, D = this.S; this.i = i; this.tir = null; this.court = false; this.tau = 0; this.lent = 1; this.rejeu = false; this.lu = 0; this.cible(i); this.vueTir(); this.humeur(0); st.ambiance(0.97, 0.3); audio.tribunes({ m: 0.45, a: 0.08, t: 0.45 }); const T = G_touch();
    this.hud(i === 0 ? L([`${T ? 'Garde le doigt appuyé' : 'Reste appuyé (souris ou Espace)'}, vise, puis relâche quand l’anneau est tout petit. L’anneau d’or vaut double !`, `${T ? 'Keep your finger down' : 'Hold (mouse or Space)'}, aim, then release when the ring is tiny. The golden ring is worth double!`]) : i === 2 ? L(['Le gardien lit ton regard : vise un côté, puis change au dernier moment !', 'The keeper reads your eyes: aim one side, then switch at the last moment!']) : ''); if (i) await act.sleep(0.3); audio.sifflet(0.42);
    const v = await this.viser(i); this.hud(''); const t = this.prepare(v, v.p, { a: v.la, b: v.lb }, i); audio.tribunes({ m: 0.14, a: 0, t: 0.06 }); this.tir = t; this.tau = 0; this.court = true; this.vueTir(); this.or.visible = true;
    await act.until(() => this.tau > TK + this.T * 0.5); this.lent = 0.4; await act.until(() => this.tau > TK + this.T + 0.03);
    const c = this.c, d = Math.hypot(t.zt - c.z, t.yt - c.y), plein = t.but && d < c.r, g = t.but ? 100 + (plein ? 100 : Math.round(Math.max(0, 1 - (d - c.r) / (1.7 * this.k)) * 60)) : 0; this.res[i] = t.but ? 1 : 0; this.pts += g; if (plein) this.or2 = (this.or2 || 0) + 1; const touche = navigator.vibrate && T; this.hud();
    if (t.but) { audio.clameur(plein ? 1 : 0.85, 'but'); audio.tribunes({ m: 1, a: 1, t: 0.9 }); st.ambiance(0.97, 1); this.humeur(1); if (plein) { st.ola(); audio.sfx('coin'); this.eclat(); this.or.visible = false; } this.crie(plein ? L(['DANS LE MILLE !', 'BULLSEYE!']) : L(['BUUUT !', 'GOAL!']), `+${g}`, plein); if (this.me.vis) this.me.vis.sourire(4, 0.9); if (touche) navigator.vibrate([20, 40, 60]); }
    else { audio.clameur(0.95, 'oh'); audio.tribunes({ m: 0.7, a: t.sauve ? 0.5 : 0.1, t: 0.2 }); this.humeur(-1); st.ambiance(0.97, 0.15); this.crie(t.sauve ? L(['ARRÊTÉ !', 'SAVED!']) : t.poteau ? L(['LE POTEAU !', 'OFF THE POST!']) : t.yt > this.H ? L(['AU-DESSUS !', 'OVER THE BAR!']) : L(['À CÔTÉ !', 'WIDE!']), ''); }
    await act.until(() => this.tau > TK + this.T + 0.22); this.lent = 1; this.U.saute = false; const fin = { t: 0 }; await act.until(dt => (fin.t += dt) > (t.but ? 1.05 : 1.5) || (this.U.saute && fin.t > 0.5));
    if (t.but && !(this.U.saute && fin.t < 1)) { this.rejeu = true; this.U.saute = false; this.tau = TK - 0.1; this.lent = 0.3; this.vueBut(i); await act.until(() => this.tau > TK + this.T + 0.42 || this.U.saute); }
  }
  eclat() { const X = this.G.route && this.G.route.fx, c = this.P(0, this.c.y, this.c.z); if (X) for (let i = 0; i < 46; i++) { const a = i / 46 * 2 * PI, p = this.P(0.05, this.c.y + Math.sin(a) * this.c.r, this.c.z + Math.cos(a) * this.c.r, this._a); X.souffle(p.x, p.y, p.z, [3.2, 2.1, 0.5], { lu: true, vx: (p.x - c.x) * 3.4, vy: (p.y - c.y) * 3.4 + 0.6, vz: (p.z - c.z) * 3.4, s: 0.06 + Math.random() * 0.06, gr: 0.02, m: 0.9, a: 1, g: 3 }); } }
  async finale() {
    const { G, act, st } = this, n = this.res.filter(Boolean).length, C = G.cinema, me = this.me; if (n === N) this.pts += 200; this.fin = 1; this.lent = 1; this.tir = null; this.court = false; this.or.visible = false; this.hud(''); this.vueJoie(); const beau = n >= 3; this.humeur(beau ? 1 : 0);
    if (beau) { audio.clameur(1, 'but'); audio.tribunes({ m: 1, a: 1, t: 1 }); st.ambiance(0.97, 1); st.ola(); if (me.vis) me.vis.sourire(6, 1); if (n === N && G.light && G.light.firework) for (let i = 0; i < 5; i++) { const p = this.P(-20 + i * 9, 26 + (i % 2) * 8, i & 1 ? 42 : -42); setTimeout(() => { if (!this.rangee) G.light.firework(p.x, p.y, p.z); }, i * 420); } } else audio.tribunes({ m: 0.6, a: 0.6, t: 0.2 });
    this.crie(`${n}/5`, n === N ? L([`SANS-FAUTE !  ${this.pts} points`, `PERFECT!  ${this.pts} points`]) : `${this.pts} points`, beau, true); this.U.saute = false; let e = 0; await act.until(dt => (e += dt) > 2.9 || (this.U.saute && e > 0.8));
    // le tireur et le gardien, à genoux côte à côte : la gloire revient à Dieu
    this.fin = 2; this.vuePriere(); C.bars(true); this.el.classList.add('muet'); st.ambiance(0.97, 0.35); audio.tribunes({ m: 0.3, a: 0.35, t: 0.12 }); this.humeur(0); me.play('crouch_idle', 0); me.pose = null; me.pray(true); this.kp.play('crouch_idle', 0); this.kp.pose = null; this.kp.pray(true);
    C.title({ line: beau ? L(['« Je cours vers le but, pour remporter le prix de la vocation céleste de Dieu en Jésus-Christ. » — Philippiens 3:14', '“I press toward the mark for the prize of the high calling of God in Christ Jesus.” — Philippians 3:14']) : L(['« Car sept fois le juste tombe, et il se relève. » — Proverbes 24:16', '“For a just man falleth seven times, and riseth up again.” — Proverbs 24:16']) }); this.U.saute = false; e = 0; await act.until(dt => (e += dt) > 6.6 || (this.U.saute && e > 1.6));
    await ui.fade(true); this.range(); await ui.fade(false); const or = this.or2 || 0;
    return n ? { ok: true, money: n * 100 + or * 50 + (n === N ? 300 : 0), stats: { love: 1, faith: 1 }, rec: act.record('penalty', this.pts, false), val: this.pts, text: `${n}/5  ·  ${this.pts} points` } : { ok: false, val: 0, text: L(['0/5 — relève-toi et réessaie !', '0/5 — get up and try again!']) };
  }
  range() { // tout remettre en place, même si l'on quitte au milieu
    if (this.rangee) return; this.rangee = true; const { G, st, me } = this, pl = G.player; if (this.film || (G.cinema.shot && !G.cinema.dlg)) G.cinema.endShot(); G.cinema.bars(false); if (this.off) this.off(); if (this.el) this.el.remove(); if (this.ball) G.scene.remove(this.ball); if (this.kp) { this.kp.pose = null; G.scene.remove(this.kp.root); this.kp.dispose(); } for (const m of this.jette || []) m.dispose(); for (const o of [this.or, this.an]) if (o) { this.but.G.remove(o); o.traverse(x => { if (x.geometry) { x.geometry.dispose(); x.material.dispose(); } }); }
    for (const f of this.figs) foule.remove(f); this.figs = []; st.match = 0; st.ambiance(null, 0.12); audio.tribunes(null); audio.duck = false; for (const r of this.caches_ || []) r.visible = true; if (G.mate) G.mate.cache = false; if (me) { me.pray(false); me.pose = null; me.mixer.timeScale = 1; me.root.rotation.set(0, 0, 0); } if (pl.fige) { pl.fige = pl.tenu = false; pl.override = null; pl.teleport(this.av.x, this.av.z, this.av.h); }
  }
}
const G_touch = () => !!ui.touch;
