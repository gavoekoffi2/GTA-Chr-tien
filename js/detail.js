// Relief et objets de proximité, diffusés autour du joueur : volets, climatiseurs, balcons, auvents, herbes, cailloux, feuilles mortes, taches de la chaussée.
import * as THREE from 'three';
import { foliage, vtex, ptex, aged } from './surface.js';
import { plante, mats } from './plantes.js';

const CS = 32, V = THREE.Vector3;
const tr = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function merge(parts) { // [géométrie, couleur, uv plein ?]
  const p = [], n = [], u = [], c = [], idx = []; let off = 0; const col = new THREE.Color();
  for (const e of parts) { const [g, hex = 0xffffff, uv] = Array.isArray(e) ? e : [e]; const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv; col.setHex(hex); for (let i = 0; i < pa.count; i++) { p.push(pa.getX(i), pa.getY(i), pa.getZ(i)); n.push(na.getX(i), na.getY(i), na.getZ(i)); u.push(uv && ua ? ua.getX(i) : 0.02, uv && ua ? ua.getY(i) : 0.02); c.push(col.r, col.g, col.b); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < pa.count; i++) idx.push(i + off); off += pa.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function decalTex() { // 4 cellules : fissures, tache d'huile, rustine, plaque d'égout
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'), r = mulberry(8);
  g.strokeStyle = 'rgba(12,11,10,.85)'; g.lineCap = 'round'; const crack = (x, y, a, l, w) => { for (let i = 0; i < l; i++) { const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; g.lineWidth = w * (1 - i / l * 0.7); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 0.9; if (x < 6 || x > 250 || y < 6 || y > 250) return; if (r() < 0.14 && w > 1.2) crack(x, y, a + (r() < 0.5 ? 1 : -1), l * 0.5, w * 0.6); } }; for (let k = 0; k < 5; k++) crack(128, 128, k * 1.3 + r(), 20, 3.4);
  for (let k = 0; k < 9; k++) { const x = 384 + (r() - 0.5) * 100, y = 128 + (r() - 0.5) * 100, R = 22 + r() * 48, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(8,8,9,.55)'); gr.addColorStop(1, 'rgba(8,8,9,0)'); g.fillStyle = gr; g.fillRect(256, 0, 256, 256); }
  g.fillStyle = 'rgba(38,38,39,.62)'; g.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, R = 92 + r() * 26; g.lineTo(640 + Math.cos(a) * R * 1.05, 128 + Math.sin(a) * R * 0.86); } g.fill(); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? 90 : 10},${r() < 0.5 ? 88 : 10},84,.3)`; g.fillRect(560 + r() * 160, 40 + r() * 176, 2, 2); }
  g.fillStyle = '#3a3733'; g.beginPath(); g.arc(896, 128, 108, 0, 7); g.fill(); g.strokeStyle = '#1a1917'; g.lineWidth = 6; g.beginPath(); g.arc(896, 128, 94, 0, 7); g.stroke(); g.lineWidth = 3; for (let i = -7; i <= 7; i++) { const h = Math.sqrt(Math.max(0, 88 * 88 - (i * 12) ** 2)); g.beginPath(); g.moveTo(896 + i * 12, 128 - h); g.lineTo(896 + i * 12, 128 + h); g.moveTo(896 - h, 128 + i * 12); g.lineTo(896 + h, 128 + i * 12); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function acTex() { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = '#dcdcd4'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#23272a'; g.beginPath(); g.arc(48, 48, 38, 0, 7); g.fill(); g.strokeStyle = '#c9c9c0'; g.lineWidth = 1.6; for (let r = 8; r < 40; r += 6) { g.beginPath(); g.arc(48, 48, r, 0, 7); g.stroke(); } for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(48, 48); g.lineTo(48 + Math.cos(k * 0.785) * 38, 48 + Math.sin(k * 0.785) * 38); g.stroke(); } g.fillStyle = 'rgba(60,40,25,.35)'; g.fillRect(0, 80, 128, 16); g.fillStyle = '#b9b9b0'; for (let y = 12; y < 84; y += 7) g.fillRect(96, y, 24, 3); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
function louTex() { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 128); for (let y = 8; y < 120; y += 7) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(7, y, 50, 2.4); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(7, y + 2.4, 50, 2); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }

let KINDS = null;
function kinds() {
  if (KINDS) return KINDS; const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o }), conc = aged(std({ map: ptex('plaster_d', true), color: new THREE.Color(2.2, 2.2, 2.2) }), 0.8), iron = std({ roughness: 0.5, metalness: 0.5 });
  const tuft = merge([0, 0.8, 1.57, 2.36].map(a => [(() => { const g = new THREE.PlaneGeometry(1, 0.46).translate(0, 0.23, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * 0.46); return g.rotateY(a); })(), 0xffffff, true])); { const n = tuft.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); const c = tuft.attributes.color, p = tuft.attributes.position; for (let i = 0; i < c.count; i++) { const k = p.getY(i) > 0.2 ? 1.1 : 0.5; c.setXYZ(i, k, k, k); } }
  const cell = (g, i, n) => { const u = g.attributes.uv.clone(); for (let k = 0; k < u.count; k++) u.setX(k, (u.getX(k) + i) / n); const h = g.clone(); h.setAttribute('uv', u); return h; };
  const gm = foliage(new THREE.MeshStandardMaterial({ map: vtex('grass'), color: new THREE.Color(1.9, 1.9, 1.7), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), { a: 0.11, y0: 0.05 });
  const dm = new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), dq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const bars = []; for (let i = 0; i <= 6; i++) bars.push(box(0.016, 1, 0.016, -0.5 + i / 6, 0, 0)); for (const y of [-0.5, -0.17, 0.17, 0.5]) bars.push(box(1, 0.014, 0.022, 0, y, 0));
  const rail = [[box(2.3, 0.14, 1.0, 0, -0.07, 0.5), 0xffffff]]; const ir = []; for (let i = 0; i <= 18; i++) ir.push([box(0.02, 0.95, 0.02, -1.12 + i * 2.24 / 18, 0.48, 0.96), 0x20242a]); for (const s of [-1, 1]) for (let i = 1; i < 7; i++) ir.push([box(0.02, 0.95, 0.02, s * 1.12, 0.48, i * 0.14), 0x20242a]); ir.push([box(2.3, 0.05, 0.06, 0, 0.97, 0.96), 0x16181a], [box(0.05, 0.05, 1, 1.12, 0.97, 0.5), 0x16181a], [box(0.05, 0.05, 1, -1.12, 0.97, 0.5), 0x16181a]);
  const garde = []; for (let i = 0; i <= 12; i++) garde.push([box(0.018, 0.9, 0.018, -0.5 + i / 12, 0.45, 0.16), 0x17191b]); garde.push([box(1.04, 0.04, 0.04, 0, 0.92, 0.16), 0x17191b], [box(1.04, 0.03, 0.03, 0, 0.1, 0.16), 0x17191b], [box(1.1, 0.1, 0.24, 0, -0.03, 0.1), 0xd8cfba]);
  const st = new THREE.IcosahedronGeometry(0.5, 0); { const p = st.attributes.position, r = mulberry(3); const m = {}; for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(2) + p.getY(i).toFixed(2) + p.getZ(i).toFixed(2), f = m[k] || (m[k] = 0.7 + r() * 0.5); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.6, p.getZ(i) * f); } st.computeVertexNormals(); }
  const lf = new THREE.PlaneGeometry(1, 1, 2, 1).rotateX(-Math.PI / 2); { const p = lf.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.5); lf.computeVertexNormals(); }
  const bag = new THREE.IcosahedronGeometry(0.5, 1); { const p = bag.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.12, p.getY(i) * 0.42 + Math.sin(p.getX(i) * 9 + p.getZ(i) * 7) * 0.07)); bag.computeVertexNormals(); }
  const awn = new THREE.PlaneGeometry(1, 1, 1, 1); awn.rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const post = merge([[box(0.05, 1, 0.05, -0.48, -0.5, 0.98), 0x6d6f70], [box(0.05, 1, 0.05, 0.48, -0.5, 0.98), 0x6d6f70]]);
  KINDS = {
    sill: { g: merge([box(1, 0.07, 0.17, 0, 0, 0.085)]), m: conc, n: 900, r: 62 }, hood: { g: merge([box(1, 0.08, 0.5, 0, 0, 0.25)]), m: conc, n: 900, r: 95, s: true }, frame: { g: merge([box(1, 0.03, 0.05, 0, 0.5, 0.025), box(0.036, 1, 0.05, -0.5, 0, 0.025), box(0.036, 1, 0.05, 0.5, 0, 0.025)]), m: std({ roughness: 0.6 }), n: 900, r: 50 },
    leafL: { g: merge([[box(1, 1, 0.035, 0.5, 0, 0), 0xffffff, true]]), m: std({ map: louTex(), roughness: 0.7 }), n: 700, r: 80, s: true }, bars: { g: merge(bars), m: iron, n: 420, r: 45 },
    ac: { g: merge([[box(0.86, 0.58, 0.3, 0, 0, 0.21), 0xffffff, true], [box(0.05, 0.05, 0.34, -0.3, -0.32, 0.17), 0x555555], [box(0.05, 0.05, 0.34, 0.3, -0.32, 0.17), 0x555555], [box(0.03, 1.5, 0.03, 0.46, -0.75, 0.03), 0xe8e6de]]), m: std({ map: acTex(), roughness: 0.6 }), n: 220, r: 85, s: true },
    balc: { g: merge([...rail, ...ir]), m: std({ roughness: 0.7 }), n: 260, r: 110, s: true }, garde: { g: merge(garde), m: std({ roughness: 0.6 }), n: 500, r: 90, s: true }, step: { g: merge([box(1, 0.16, 0.42, 0, 0.08, 0.21)]), m: conc, n: 260, r: 60 },
    awn: { g: merge([[awn, 0xffffff, true]]), m: std({ map: ptex('tin_d', true), normalMap: ptex('tin_n'), side: THREE.DoubleSide, roughness: 0.55, metalness: 0.25, color: new THREE.Color(2.4, 2.4, 2.4) }), n: 420, r: 130, s: true }, post: { g: post, m: iron, n: 420, r: 90, s: true },
    gA: { g: cell(tuft, 0, 4), m: gm, n: 1500, r: 46 }, gB: { g: cell(tuft, 1, 4), m: gm, n: 1100, r: 46 }, gC: { g: cell(tuft, 2, 4), m: gm, n: 1100, r: 46 }, gD: { g: cell(tuft, 3, 4), m: gm, n: 1100, r: 46 },
    stone: { g: merge([st]), m: std({ map: ptex('laterite_d', true), color: new THREE.Color(1.6, 1.5, 1.4) }), n: 1200, r: 40, s: true }, leaf: { g: merge([lf]), m: std({ side: THREE.DoubleSide }), n: 900, r: 34 }, bag: { g: merge([bag]), m: std({ roughness: 0.35 }), n: 260, r: 45, s: true },
    d0: { g: cell(dq, 0, 4), m: dm, n: 160, r: 70 }, d1: { g: cell(dq, 1, 4), m: dm, n: 200, r: 70 }, d2: { g: cell(dq, 2, 4), m: dm, n: 120, r: 80 }, d3: { g: cell(dq, 3, 4), m: dm, n: 60, r: 70 },
  };
  return KINDS;
}

// plantes : version fine tout près, version allégée plus loin (of = même liste de positions)
function flore(q) {
  const m = mats(), h = q === 'high', low = q === 'low', R = low ? 13 : h ? 34 : 22, H = {}, pr = (n, g0, g1, mat, o, r, n0, r1, s) => { if (r > 0) H[n] = { g: plante(g0), m: mat, o, n: n0, r, s }; H[n + 'F'] = { of: n, g: plante(g1), m: mat, o, n: n0 * (low ? 1.4 : 2), r0: r > 0 ? r : 0, r: r1, s: s && !low }; };
  pr('hA', 'herbe00', 'herbe01', m.herbe, null, R, h ? 1500 : low ? 420 : 900, low ? 30 : 74); pr('hB', 'herbe10', 'herbe11', m.herbe, null, R, h ? 1100 : low ? 260 : 600, low ? 40 : 96); pr('hC', 'herbe20', 'herbe21', m.herbe, null, R, h ? 500 : low ? 120 : 300, low ? 50 : 120);
  pr('buA', 'buis00', 'buis01', m.buA, m.buAO, low ? 26 : 44, 260, low ? 110 : 190, true); pr('buB', 'buis10', 'buis11', m.buB, m.buBO, low ? 26 : 44, 200, low ? 110 : 190, true); pr('fleur', 'buis00', 'buis01', m.fleur, m.fleurO, low ? 22 : 50, 120, low ? 120 : 220, true);
  pr('ban', 'ban00', 'ban01', m.vert, m.vertO, low ? 24 : 50, 60, low ? 130 : 230, true); pr('pap', 'pap00', 'pap01', m.vert, m.vertO, low ? 24 : 50, 60, low ? 130 : 230, true); pr('mais', 'mais0', 'mais1', m.vert, m.vertO, low ? 12 : 36, 420, low ? 80 : 150, h);
  return H;
}

const col = new THREE.Color(), d = new THREE.Object3D();
export class Detail {
  constructor(w) {
    this.w = w; this.low = w.q === 'low'; this.cells = new Map(); this.bcell = new Map(); this.last = [1e9, 1e9]; this.k = w.q === 'high' ? 1 : 0.5; this.im = {}; const K = this.K = {}, A = kinds(); for (const k in A) if (!(w.afr && /^g[A-D]$/.test(k)) && (!this.low || k === 'stone')) K[k] = { ...A[k], n: A[k].n * this.k }; if (w.afr) Object.assign(K, flore(w.q)); this.R = this.low ? 130 : w.afr ? 230 : 130;
    for (const k in K) { const n = Math.round(K[k].n), im = new THREE.InstancedMesh(K[k].g, K[k].m, n); if (K[k].o) im.customDepthMaterial = K[k].o; im.count = 0; im.castShadow = !!K[k].s; im.receiveShadow = true; im.frustumCulled = false; im.setColorAt(0, col.setHex(0xffffff)); im.userData.keep = true; w.group.add(im); this.im[k] = im; }
    w.walls.forEach(b => { const k = Math.floor(b.x / CS) + ',' + Math.floor(b.z / CS); let l = this.bcell.get(k); if (!l) this.bcell.set(k, l = []); l.push(b); });
  }
  cell(i, j) {
    const k = i + ',' + j; let c = this.cells.get(k); if (c) return c; const out = {}; this.cur = out; const l = this.low ? null : this.bcell.get(k); if (l) for (const b of l) this.wall(b); if (this.w.afr) this.sol(i, j); else this.floor(i, j); c = {};
    for (const n in out) { const a = out[n], m = new Float32Array(a.length * 16), cc = new Float32Array(a.length * 3); a.forEach((o, q) => { m.set(o.m, q * 16); cc.set(o.c, q * 3); }); c[n] = { m, c: cc, n: a.length }; }
    this.cells.set(k, c); return c;
  }
  // un jardin vient d'être planté : on désherbe autour
  refait(x, z) { const i = Math.floor(x / CS), j = Math.floor(z / CS); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) this.cells.delete((i + a) + ',' + (j + b)); this.last = [1e9, 1e9]; }
  put(k, x, y, z, ry, sx, sy, sz, hex, rx = 0, rz = 0) { if (this.w.stade.dans(x, z)) return; const P = this.w.parvis; if (P) { const a = x - P.x, b = z - P.z, s = Math.sin(P.h), c = Math.cos(P.h), f = a * s + b * c; if (f > -1 && f < 14 && Math.abs(a * c - b * s) < 6.5) return; } for (const q of this.w.ronds) if ((x - q.x) ** 2 + (z - q.z) ** 2 < (q.r + 1.4) ** 2) return; d.position.set(x, y, z); d.rotation.set(rx, ry, rz, 'YXZ'); d.scale.set(sx, sy, sz); d.updateMatrix(); if (typeof hex === 'number') col.setHex(hex); else col.set(hex); (this.cur[k] || (this.cur[k] = [])).push({ m: d.matrix.toArray(), c: [col.r, col.g, col.b] }); }
  // éléments en relief d'un pan de mur, alignés sur les fenêtres dessinées dans la texture
  wall(b) {
    const { x1, z1, x2, z2, l, u, v0, gh, h, style, color, layout, shop } = b, dx = (x1 - x2) / l, dz = (z1 - z2) / l, nx = -dz, nz = dx, ry = Math.atan2(nx, nz), light = '#' + new THREE.Color(style === 'block' ? '#b9b2a6' : color === 'x' ? '#b9b2a6' : color).lerp(new THREE.Color('#ffffff'), 0.25).getHexString(), rows = Math.floor((h - gh) / 3.1 + 0.05), c0 = Math.floor(u * 4 + 1e-4), off = (u * 4 - c0) * 3.2;
    const P = (s, y, o = 0) => [x2 + dx * s + nx * o, y, z2 + dz * s + nz * o];
    if (style !== 'glass') for (let q = 0; q * 3.2 - off < l; q++) for (let r = 0; r < Math.max(1, rows); r++) {
      const row = 3 - ((r + Math.round(v0 * 4)) % 4), cell = layout[row * 4 + ((c0 + q) % 4)]; if (!cell) continue;
      for (const e of cell) { const s = q * 3.2 - off + e.x + e.w / 2, y = gh + (r + 1) * 3.1 - e.y - e.h / 2; if (s - e.w / 2 < 0.12 || s + e.w / 2 > l - 0.12 || y + e.h / 2 > h - 0.05) continue; const hsh = Math.abs(Math.sin((x2 + s * 3.7 + y * 1.3 + z2) * 12.9898) * 43758.5) % 1;
        const at = (k, yy, o, sx, sy, sz, c, a = 0, ss = s) => { const p = P(ss, yy, o); this.put(k, p[0], p[1], p[2], ry + a, sx, sy, sz, c); };
        if (e.t === 'ac') { at('ac', y, 0, 1, 1, 1, 0xffffff); continue; }
        if (e.t === 'door') { at('step', y - e.h / 2 - 0.02, 0, e.w + 0.4, 1, 1, light); if (r === 0 && style !== 'haussmann' && style !== 'colonial') at('hood', y + e.h / 2 + 0.16, 0, e.w + 0.7, 1.2, 1.7, light); continue; }
        if (e.t === 'balc') { at('balc', y - e.h / 2 + 0.02, 0, 1, 1, 1, light); at('hood', y + e.h / 2 + 0.12, 0, e.w + 0.5, 1, 1, light); continue; }
        if (e.t === 'garde') { at('garde', y - e.h / 2 + 0.02, 0, e.w + 0.3, 1, 1, 0xffffff); continue; }
        if (e.t === 'band') { at('sill', y - e.h / 2 - 0.05, 0, e.w + 0.25, 1, 1.3, light); at('hood', y + e.h / 2 + 0.14, 0, e.w + 0.5, 1, 1.35, light); continue; }
        at('sill', y - e.h / 2 - 0.06, 0, e.w + 0.24, 1, 1, light); if (style !== 'haussmann' && style !== 'brick' && style !== 'colonial' && hsh < 0.72) at('hood', y + e.h / 2 + 0.16, 0, e.w + 0.4, 1, style === 'block' ? 0.7 : 1, light);
        if (e.t === 'plain' || e.t === 'naco') at('frame', y, 0, e.w + 0.05, e.h + 0.04, 1, style === 'plaster' && hsh < 0.4 ? 0x8a6a4a : 0xf1eee6);
        if (e.t === 'bars' || (e.t === 'naco' && hsh > 0.55)) at('bars', y, 0.05, e.w, e.h, 1, hsh > 0.75 ? 0xe8e6e0 : 0x2b2f34);
        if (e.t === 'volets') { const w = e.w / 2, o = 0.12 + hsh * 0.5; const L = P(s - e.w / 2 - 0.03, y, 0.03), R = P(s + e.w / 2 + 0.03, y, 0.03); this.put('leafL', L[0], L[1], L[2], ry + Math.PI + o, w, e.h, 1, e.col); this.put('leafL', R[0], R[1], R[2], ry - o, w, e.h, 1, e.col); }
      }
    }
    if (shop) for (let k0 = Math.floor(shop.u * 4 + 1e-4), o4 = (shop.u * 4 - k0) * 4, q = 0; q * 4 - o4 < l; q++) { const m = shop.layout[(k0 + q) % 4], a0 = Math.max(0, q * 4 - o4), a1 = Math.min(l, q * 4 - o4 + 4), w = a1 - a0; if (w < 2.2 || !m) continue; const s = a0 + w / 2, hsh = Math.abs(Math.sin(x2 * 3.1 + q * 7.7 + z2) * 437.5) % 1, dep = m.t === 'closed' ? 0.9 : 1.3 + hsh * 0.9, c = hsh < 0.45 ? 0xb9bcbc : m.c, p = P(s, 2.86, 0);
      this.put('awn', p[0], p[1], p[2], ry, w * 0.98, 1, dep, c, 0.16); if (dep > 1.7) { const a = P(s, 2.86 - Math.sin(0.16) * dep, 0); this.put('post', a[0], a[1], a[2], ry, w * 0.95, a[1], dep, 0xffffff); }
      if (hsh > 0.25) { const g = P(s, 0, 0); this.put('step', g[0], 0, g[2], ry, w * 0.96, 0.9, 1.6, 0xb5ada0); } }
  }
  // herbes, cailloux, feuilles mortes, sachets ; taches et fissures sur la route
  floor(i, j) {
    const w = this.w, r = mulberry(i * 7919 + j * 104729 + 17), n = 46 * this.k | 0, afr = !w.cfg.style, B = w.bounds;
    for (let k = 0; k < n; k++) {
      const x = (i + r()) * CS, z = (j + r()) * CS, q = r(), q2 = r(), a = r() * 6.283; if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) continue; const beach = w.shore && z > w.shoreZ(x) - 74; if (w.shore && z > w.shoreZ(x) - 25) continue;
      const road = w.onRoad(x, z);
      if (road) { if (road.cls <= 3 && road.paved && k % 5 === 0) { const t = q < 0.36 ? 'd0' : q < 0.72 ? 'd1' : q < 0.92 ? 'd2' : 'd3', s = t === 'd3' ? 0.75 : t === 'd2' ? 0.9 + q2 * 0.8 : 1 + q2 * 1.8; this.put(t, x, 0.056, z, a, s, 1, s, 0xffffff); } else if (k % 9 === 0 && q < 0.5) this.put('leaf', x, 0.06, z, a, 0.1, 0.06, 0.05, 0x8a6a35); continue; }
      if (w.inside(x, z)) continue; const wallD = w.segDist(x, z, 1.4), green = w.inGreen && w.inGreen(x, z);
      if (green || (!beach && (wallD < 1.4 ? q < 0.75 : q < 0.34))) { // les herbes poussent surtout au pied des murs et dans les parcs, en touffes
        const m = green ? 4 : 1 + (q2 * 4 | 0); for (let t = 0; t < m; t++) { const px = x + (r() - 0.5) * 1.5, pz = z + (r() - 0.5) * 1.5; if (w.inside(px, pz)) continue; const dry = !green && r() < 0.5, s = (green ? 0.55 : 0.32) + r() * 0.5; this.put(dry ? (r() < 0.5 ? 'gC' : 'gD') : (r() < 0.5 ? 'gA' : 'gB'), px, -0.02, pz, r() * 6.28, s * 1.3, s * (0.9 + r() * 0.8), s * 1.3, dry ? 0xffeccb : 0xf4ffd8); } }
      if (q > 0.45) { const m = 1 + (q2 * 5 | 0); for (let t = 0; t < m; t++) { const s = 0.03 + Math.pow(r(), 3) * 0.17; this.put('stone', x + (r() - 0.5) * 1.6, s * 0.12, z + (r() - 0.5) * 1.6, r() * 6.28, s * 1.4, s, s, afr ? [0xb07a58, 0x8f6a52, 0xa8947c, 0x7d6656][r() * 4 | 0] : 0x9a958c); } }
      if (afr && k % 3 === 0) this.put('leaf', x + 0.4, 0.015, z, a, 0.13, 0.07, 0.055, [0x8a5a28, 0xa8803a, 0x6b4a24, 0x7f7a3a][q2 * 4 | 0]);
      if (afr && !beach && k % 11 === 0 && q2 < 0.7) this.put('bag', x, 0.03, z + 0.3, a, 0.14 + q * 0.1, 0.12, 0.1 + q * 0.08, [0xdfe8ee, 0x20242a, 0xcfdfe6, 0xe9e6da, 0x2f6fae][q * 5 | 0]);
    }
  }
  // terre africaine : la carte du sol dit où l'herbe pousse, où les pierres affleurent, où les feuilles tombent
  sol(i, j) {
    const w = this.w, T = w.ter, B = w.bounds, r = mulberry(i * 7919 + j * 104729 + 17), hi = w.q === 'high', V = T.cl[2], N = this.low ? 130 : hi ? 640 : 330, X = i * CS, Z = j * CS;
    for (const f of w.flora.get(i + ',' + j) || []) { const [k, x, z, s, ry, c = 0.5, y = 0] = f; if (k === 'fleur') this.put(k, x, y, z, ry, s * 1.25, s * 0.8, s * 0.55, 0xffffff); else { const l = 0.72 + c * 0.42; this.put(k, x, 0, z, ry, s, s * (0.85 + c * 0.3), s, col.setRGB(l, l, l * 0.95).getHex()); } }
    for (let k = 0; k < N; k++) {
      const x = X + r() * CS, z = Z + r() * CS, q = r(), q2 = r(), a = r() * 6.283; if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1 || (w.shore && z > w.shoreZ(x) - 64)) continue; const p = T.at(x, z, 3), g = T.at(x, z, 0), so = T.at(x, z, 2);
      if (p < 0.3 && q < g * 1.15 + 0.02) { const sec = Math.min(1, Math.max(0, 1.15 - V * 0.75 - g * 0.5 + (q2 - 0.5) * 0.7)), kd = g > 0.62 && q2 < 0.16 ? 'hC' : g > 0.4 && q2 < 0.5 ? 'hB' : 'hA', s = 0.75 + r() * 0.75; col.setRGB(0.105 + sec * 0.27, 0.17 + sec * 0.115, 0.035 + sec * 0.085); this.put(kd, x, -0.02, z, a, s * 1.25, s * (0.7 + q2 * 0.5), s * 1.25, col.getHex()); }
      else if (k % 7 === 0 && !this.low) { const e = w.onRoad(x, z); if (e) { if (e.cls <= 3 && e.paved && k % 5 === 0) { const t = q < 0.36 ? 'd0' : q < 0.72 ? 'd1' : q < 0.92 ? 'd2' : 'd3', s = t === 'd3' ? 0.75 : t === 'd2' ? 0.9 + q2 * 0.8 : 1 + q2 * 1.8; this.put(t, x, 0.056, z, a, s, 1, s, 0xffffff); } continue; } }
      if (p < 0.45 && k % (this.low ? 5 : 6) === 0 && !w.inside(x, z)) { const m = 1 + (q2 * 4 | 0); for (let t = 0; t < m; t++) { const s = 0.03 + Math.pow(r(), 3) * 0.2; this.put('stone', x + (r() - 0.5) * 1.6, s * 0.1, z + (r() - 0.5) * 1.6, r() * 6.28, s * 1.4, s, s, [0xb07a58, 0x8f6a52, 0xa8947c, 0x7d6656][r() * 4 | 0]); } }
      if (!this.low && p < 0.4 && (so < 0.5 ? k % 3 === 0 : k % 17 === 0)) this.put('leaf', x + 0.4, 0.015, z, a, 0.13, 0.07, 0.055, [0x8a5a28, 0xa8803a, 0x6b4a24, 0x7f7a3a][q2 * 4 | 0]);
      if (!this.low && p > 0.02 && p < 0.4 && k % 61 === 0) this.put('bag', x, 0.03, z + 0.3, a, 0.14 + q * 0.1, 0.12, 0.1 + q * 0.08, [0xdfe8ee, 0x20242a, 0xcfdfe6, 0xe9e6da, 0x2f6fae][q2 * 5 | 0]);
    }
  }
  update(x, z, force) {
    if (!force && Math.hypot(x - this.last[0], z - this.last[1]) < 7) return; this.last = [x, z]; const K = this.K, n = {}; for (const k in this.im) n[k] = 0; const R = this.R, ci = Math.floor(x / CS), cj = Math.floor(z / CS), g = Math.ceil(R / CS), list = [];
    for (let i = -g; i <= g; i++) for (let j = -g; j <= g; j++) { const dd = Math.hypot(Math.max(0, Math.abs((ci + i + 0.5) * CS - x) - CS / 2), Math.max(0, Math.abs((cj + j + 0.5) * CS - z) - CS / 2)); if (dd < R) list.push([dd, ci + i, cj + j]); } list.sort((a, b) => a[0] - b[0]);
    let made = 0; for (const [dd, i, j] of list) { if (!this.cells.has(i + ',' + j)) { if (made >= 5 && dd > 40 && !force) { this.last[0] = 1e9; continue; } made++; } const c = this.cell(i, j); for (const k in K) { const o = K[k], s = c[o.of || k]; if (!s || dd > o.r || dd < (o.r0 || 0)) continue; const im = this.im[k], cap = im.instanceMatrix.count, q = Math.min(s.n, cap - n[k]); if (q <= 0) continue; im.instanceMatrix.array.set(q === s.n ? s.m : s.m.subarray(0, q * 16), n[k] * 16); im.instanceColor.array.set(q === s.n ? s.c : s.c.subarray(0, q * 3), n[k] * 3); n[k] += q; } }
    if (this.cells.size > 420) { const it = this.cells.keys(); for (let q = 0; q < 120; q++) this.cells.delete(it.next().value); }
    for (const k in this.im) { const im = this.im[k]; im.count = n[k]; im.visible = n[k] > 0; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
}
