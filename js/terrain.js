// Le sol de la ville : une carte dessinée au chargement dit où pousse l'herbe, où le sable affleure et où la terre est tassée ou à l'ombre.
// Elle guide la peinture du sol, l'herbe, les buissons, et sert à remplir les terrains vagues : arbres, cultures, chantiers, terrains de foot.
import * as THREE from 'three';

const cl = x => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// climat : part d'herbe, part de sable, fraîcheur du vert
const CLIMAT = { lome: [0.42, 0.62, 0.34], cotonou: [0.46, 0.6, 0.46], accra: [0.42, 0.42, 0.36], abidjan: [0.62, 0.3, 0.95], lagos: [0.54, 0.4, 0.8] };

export class Terrain {
  constructor(w) { this.w = w; }
  *build() {
    const w = this.w; const E = w.ext, M = 60, px = w.q === 'low' ? 3.7 : 2.6, LX = E.x1 - E.x0 + 2 * M, LZ = E.z1 - E.z0 + 2 * M, N = this.N = Math.min(2048, Math.round(LX / px)), H = this.H = Math.min(2048, Math.round(LZ / px)); this.x0 = E.x0 - M; this.z0 = E.z0 - M; this.kx = N / LX; this.kz = H / LZ; this.cl = CLIMAT[w.id] || CLIMAT.lome; this.paths = [];
    const mk = (n, m) => { const c = document.createElement('canvas'); c.width = n; c.height = m; return [c, c.getContext('2d', { willReadFrequently: true })]; }, r = w.rng, X = x => (x - this.x0) * this.kx, Z = z => (z - this.z0) * this.kz, k = this.kx;
    const [A, g] = mk(N, H); g.fillStyle = '#000'; g.fillRect(0, 0, N, H); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    yield; g.fillStyle = g.strokeStyle = '#0f0'; g.lineWidth = 2.4 * k; for (const b of w.data.b) { g.beginPath(); for (let i = 2; i < b.length; i += 2) g[i > 2 ? 'lineTo' : 'moveTo'](X(b[i] / 10), Z(b[i + 1] / 10)); g.closePath(); g.fill(); g.stroke(); }
    for (const p of w.data.water || []) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i] / 10), Z(p[i + 1] / 10)); g.closePath(); g.fill(); g.stroke(); }
    g.strokeStyle = '#f00'; w.nodes.forEach((n, i) => { for (const e of n.adj) { if (e.to > i) continue; const m = w.nodes[e.to]; g.lineWidth = (e.w + (e.paved ? 5 : 1.5)) * k; g.beginPath(); g.moveTo(X(n.x), Z(n.z)); g.lineTo(X(m.x), Z(m.z)); g.stroke(); } });
    yield; yield* this.sentiers(r); g.strokeStyle = '#f00'; g.lineWidth = Math.max(1.6, 1.7 * k); for (const p of this.paths) { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Z(q[1]))); g.stroke(); }
    g.fillStyle = '#c00'; for (const s of w.sols || []) { g.beginPath(); g.arc(X(s[0]), Z(s[1]), s[2] * k, 0, 6.29); g.fill(); }
    g.fillStyle = '#00f'; const rond = (x, z, R) => { g.beginPath(); g.arc(X(x), Z(z), R * k, 0, 6.29); g.fill(); }; for (const t of w.inst.tree) rond(t[0], t[2], 2.6 * (t[3] || 1)); for (const t of w.inst.palm) rond(t[0], t[2], 1.1);
    const flou = q => { const n = Math.ceil(N / q), m = Math.ceil(H / q), [B, b] = mk(n, m), [, c] = mk(N, H); b.imageSmoothingQuality = 'high'; b.drawImage(A, 0, 0, n, m); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(B, 0, 0, N, H); return c.getImageData(0, 0, N, H).data; }, F1 = flou(1.6), F2 = flou(4);
    yield; const [, gg] = mk(N, H); gg.fillStyle = '#000'; gg.fillRect(0, 0, N, H); gg.fillStyle = '#fff'; for (const p of w.greens) { gg.beginPath(); for (let i = 0; i < p.length; i += 2) gg[i ? 'lineTo' : 'moveTo'](X(p[i]), Z(p[i + 1])); gg.fill(); } const V = gg.getImageData(0, 0, N, H).data;
    yield; const [, h] = mk(N, H); h.fillStyle = '#000'; h.fillRect(0, 0, N, H); h.globalCompositeOperation = 'lighter'; h.imageSmoothingEnabled = true; h.imageSmoothingQuality = 'high'; [[170, 0.5], [58, 0.3], [21, 0.2]].forEach(([q, a]) => { const n = Math.ceil(LX / q) + 2, m = Math.ceil(LZ / q) + 2, [B, b] = mk(n, m), I = b.createImageData(n, m); for (let i = 0; i < n * m * 4; i++) I.data[i] = i % 4 === 3 ? 255 : r() * 255; b.putImageData(I, 0, 0); h.globalAlpha = a; h.drawImage(B, 0, 0, n, m, -q * this.kx, -q * this.kz, n * q * this.kx, m * q * this.kz); }); const B = h.getImageData(0, 0, N, H).data; // bruit doux à trois tailles
    const D = this.D = new Uint8Array(N * H * 4), [he, sa] = this.cl, eau = w.eau && w.eau.D;
    const T = f => Float64Array.from({ length: 256 }, (_, v) => f(v / 255)), tPied = T(m => ss(0.05, 0.4, m) * ss(0.95, 0.5, m)), tVert = T(n => ss(0.45, 0.65, n)), tRue = T(q => 1 - ss(0.12, 0.55, q)), tBord = T(q => ss(0.1, 0.5, q) * 0.4), cote = w.shore ? Float64Array.from({ length: N }, (_, i) => w.shoreZ(this.x0 + i / this.kx)) : null; // courbes calculées une fois pour les 256 valeurs possibles
    for (let j = 0; j < H; j++) { if (!(j & 7)) yield; for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, n1 = B[o] / 255, n2 = B[o + 1] / 255, n3 = B[o + 2] / 255, ro = F1[o] / 255, mur = F2[o + 1] / 255, arb = F2[o + 2] / 255, ver = V[o] / 255, we = eau ? eau[j * N + i] / 255 : 0; let bord = 1; if (i < 3 || j < 3 || i > N - 4 || j > H - 4) bord = 0;
      const pied = tPied[F2[o + 1]]; let herbe = ss(0.6 - he * 0.42, 0.78 - he * 0.42, n1 * 0.8 + n2 * 0.2) * 0.85 + pied * tVert[B[o + 1]] * 0.5 + arb * 0.35; herbe = Math.max(herbe, ver * (0.72 + 0.28 * n2)); herbe *= tRue[F1[o]]; if (we > 0.01) herbe = Math.max(herbe, ss(0.02, 0.1, we) * ss(0.62, 0.42, we) * (0.62 + 0.38 * n2) * (1 - ss(0.2, 0.6, ro)));
      let sable = ss(0.72 - sa * 0.5, 0.95 - sa * 0.5, n3 * 0.75 + n2 * 0.25 + ro * 0.35) + tBord[F1[o]]; if (cote) sable += ss(-330, -90, this.z0 + j / this.kz - cote[i]);
      D[o] = bord ? cl(herbe) * 255 : 90; D[o + 1] = bord ? cl(sable) * 255 : 110; D[o + 2] = bord ? cl(0.86 - mur * 0.42 - arb * 0.55 + (n2 - 0.5) * 0.5) * 255 : 190; D[o + 3] = Math.max(ro, F1[o + 1] / 255) * 255; } }
    const t = this.tex = new THREE.DataTexture(D, N, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    w.terU.zTer.value = t; w.terU.zTo.value.set(this.x0, this.z0, this.kx / N, this.kz / H); w.terU.zVert.value = this.cl[2];
  }
  at(x, z, c = 0) { const i = (x - this.x0) * this.kx | 0, j = (z - this.z0) * this.kz | 0; return i < 0 || j < 0 || i >= this.N || j >= this.H ? 0 : this.D[(j * this.N + i) * 4 + c] / 255; }
  // sentiers : les gens coupent toujours au plus court à travers les terrains vides
  *sentiers(r) {
    const w = this.w, max = w.q === 'low' ? 130 : 240; let essais = 0; if (!w.nodes.length) return;
    while (this.paths.length < max && essais++ < 2600) {
      if (!(essais & 15)) yield;
      const a = w.nodes[r() * w.nodes.length | 0], an = r() * 6.283, L = 45 + r() * 120, l = w.nearestNode(a.x + Math.cos(an) * L, a.z + Math.sin(an) * L, 9), b = l >= 0 ? w.nodes[l] : null; if (!b || b === a) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 40 || d > 190) continue; const n = Math.ceil(d / 5), c1 = (r() - 0.5) * d * 0.22, c2 = (r() - 0.5) * 7, P = []; let ok = true, route = 0;
      for (let i = 0; i <= n && ok; i++) { const t = i / n, s = Math.sin(t * Math.PI) * c1 + Math.sin(t * 9 + c1) * c2 * Math.sin(t * Math.PI), x = a.x + dx * t - dz / d * s, z = a.z + dz * t + dx / d * s; if (w.inside(x, z) || w.segDist(x, z, 1.6) < 1.6 || (w.shore && z > w.shoreZ(x) - 78)) ok = false; if (w.onRoad(x, z)) route++; P.push([x, z]); }
      if (ok && route < n * 0.4) this.paths.push(P); }
  }
  dispose() { this.tex.dispose(); }
}

// ---------- terrains vagues : rien ne reste vide ----------
export function* lots(w) {
  const r = w.rng, B = w.bounds, low = w.q === 'low', G = 15, f = w.flora = new Map(), F = []; const put = (k, x, z, s, ry, c, y) => { const q = Math.floor(x / 32) + ',' + Math.floor(z / 32); let l = f.get(q); if (!l) f.set(q, l = []); l.push([k, x, z, s, ry, c, y]); };
  const poi = Object.values(w.pois), loin = (x, z, d) => poi.every(p => Math.hypot(p.x - x, p.z - z) > d && Math.hypot((p.cx ?? p.x) - x, (p.cz ?? p.z) - z) > d), libre = (x, z, d) => x > B.x0 + d && x < B.x1 - d && z > B.z0 + d && z < B.z1 - d && (!w.shore || z < w.shoreZ(x) - 84) && !w.onRoad(x, z) && w.free(x, z, d) && !w.water2In?.(x, z);
  for (const b of w.bushes || []) put('fleur', b[0], b[2], 0.95 + b[3] * 0.6, b[3] * 6, b[3], b[1] - 0.35);
  const vert = CLIMAT[w.id] ? CLIMAT[w.id][2] : 0.5, big = [];
  // grands terrains : cultures, chantiers, foot de quartier
  for (let k = 0; k < 9000 && big.length < 62; k++) { if (!(k & 31)) yield; const x = B.x0 + r() * (B.x1 - B.x0), z = B.z0 + r() * (B.z1 - B.z0); if (!libre(x, z, 11) || !loin(x, z, 46) || big.some(b => Math.hypot(b[0] - x, b[1] - z) < 62)) continue; let ok = true; for (let i = 0; i < 12 && ok; i++) { const a = i * 0.5236; for (const d of [6, 12, 16]) if (!libre(x + Math.cos(a) * d, z + Math.sin(a) * d, 1.4)) { ok = false; break; } } if (ok) big.push([x, z]); }
  big.forEach(([x, z], i) => { const t = i % 7, a = r() * 6.283; if (t === 0 || t === 4) champ(w, put, r, x, z, a); else if (t === 1 || t === 5) chantier(w, r, x, z, a); else if (t === 2) foot(w, r, x, z, a); else { for (let k = 0; k < 4; k++) { const b = a + k * 1.6, d = 4 + r() * 6; w.inst.tree.push([x + Math.cos(b) * d, 0, z + Math.sin(b) * d, 0.95 + r() * 0.7, r() * 6.28]); } } F.push([x, z, 15]); });
  // arbres des cours : ils dépassent des toits dans tous les quartiers
  for (let k = 0, n = 0; k < 9000 && n < (low ? 420 : 760); k++) { if (!(k & 31)) yield; const b = w.data.b[r() * w.data.b.length | 0], i = 2 + 2 * (r() * (b.length - 2) / 2 | 0), a = r() * 6.283, x = b[i] / 10 + Math.cos(a) * (3 + r() * 5), z = b[i + 1] / 10 + Math.sin(a) * (3 + r() * 5); if (!libre(x, z, 1.5) || w.segDist(x, z, 7) >= 7 || !loin(x, z, 14)) continue; n++; if (r() < 0.2) w.inst.palm.push([x, 0, z, 0.75 + r() * 0.4, r() * 6.28]); else if (r() < 0.12) put('ban', x, z, 0.85 + r() * 0.4, r() * 6.28); else w.inst.tree.push([x, 0, z, 0.72 + r() * 0.5, r() * 6.28]); }
  const maxA = low ? 380 : 760; let na = 0;
  for (let x = B.x0; x < B.x1; x += G) for (let z = B.z0; z < B.z1; z += G) {
    if (z < B.z0 + G) yield;
    const px = x + r() * G, pz = z + r() * G, q = r(), n = Math.sin(px * 0.021 + 3) * Math.sin(pz * 0.017 + 1) + Math.sin(px * 0.007 - pz * 0.009) * 0.7; if (!libre(px, pz, 2.2) || !loin(px, pz, 16) || F.some(b => Math.hypot(b[0] - px, b[1] - pz) < b[2])) continue;
    const mur = w.segDist(px, pz, 9) < 9, d = 0.5 + n * 0.3 + vert * 0.25; if (q < 0.07 * d + 0.02 && na < maxA) { na++; if (r() < 0.24) w.inst.palm.push([px, 0, pz, 0.8 + r() * 0.45, r() * 6.28]); else w.inst.tree.push([px, 0, pz, 0.7 + r() * 0.75, r() * 6.28]); }
    else if (q < 0.13 * d + 0.03 && mur) put(r() < 0.55 ? 'ban' : 'pap', px, pz, 0.8 + r() * 0.45, r() * 6.28);
    const m = r() * 3.4 * d | 0; for (let k = 0; k < m; k++) { const sx = px + (r() - 0.5) * 11, sz = pz + (r() - 0.5) * 11; if (libre(sx, sz, 1)) put(r() < 0.6 ? 'buA' : 'buB', sx, sz, 0.5 + r() * r() * 1.1, r() * 6.28, r()); }
  }
}
function champ(w, put, r, x, z, a) { // petite parcelle de maïs, bananiers au bout
  const c = Math.cos(a), s = Math.sin(a), nx = 9 + (r() * 5 | 0), nz = 12 + (r() * 5 | 0); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (r() < 0.06) continue; const u = (i - nx / 2) * 0.95, v = (j - nz / 2) * 0.62 + (r() - 0.5) * 0.12; put('mais', x + u * c - v * s, z + u * s + v * c, 0.85 + r() * 0.4, r() * 6.28); } for (let i = 0; i < 4; i++) put(i % 2 ? 'ban' : 'pap', x + c * (nx * 0.55 + 1.6) - s * (i - 1.5) * 2.4, z + s * (nx * 0.55 + 1.6) + c * (i - 1.5) * 2.4, 0.9 + r() * 0.3, r() * 6.28);
}
function chantier(w, r, x, z, a) { // maison en construction : murs en parpaings inachevés, poteaux, tas de sable
  a = Math.round(a / 0.785) * 0.785; const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, z + u * s + v * c], L = 4 + r() * 2.2, l = 3.4 + r() * 1.6, B = w.bk('wall:block', x, z), T = w.bk('flat:#8f8a80'), h0 = 0.9 + r() * 1.6, H = () => Math.max(0.5, h0 + (r() * 5 | 0) * 0.2 - 0.4);
  const mur = (u0, v0, u1, v1) => { const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 1.6)); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, h = H(), A = P(u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0), D = P(u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1), m = Math.hypot(D[0] - A[0], D[1] - A[1]), nx = -(D[1] - A[1]) / m * 0.09, nz = (D[0] - A[0]) / m * 0.09, q = [[A[0] - nx, A[1] - nz], [D[0] - nx, D[1] - nz], [D[0] + nx, D[1] + nz], [A[0] + nx, A[1] + nz]], uv = r() * 4 | 0; for (let e = 0; e < 4; e++) { const a1 = q[(e + 1) % 4], b1 = q[e], le = Math.hypot(a1[0] - b1[0], a1[1] - b1[1]); B.quad([a1[0], 0, a1[1]], [b1[0], 0, b1[1]], [b1[0], h, b1[1]], [a1[0], h, a1[1]], uv / 8, 0, uv / 8 + le / 12.8, h / 2.4); } T.up([q[0][0], h, q[0][1]], [q[1][0], h, q[1][1]], [q[2][0], h, q[2][1]], [q[3][0], h, q[3][1]], 3); w.addSeg(A[0], A[1], D[0], D[1]); } };
  mur(-L, -l, -0.6, -l); mur(0.7, -l, L, -l); mur(L, -l, L, l); mur(L, l, -L, l); mur(-L, l, -L, 1); mur(-L, -0.4, -L, -l); mur(0, l, 0, 0.8);
  for (const [u, v] of [[-L, -l], [L, -l], [L, l], [-L, l], [0, l], [0, -l]]) { const [px, pz] = P(u, v); w.inst.fer.push([px, 0, pz, 2.6 + r() * 0.5]); } const [tx, tz] = P(-L - 3, 0.5), [bx, bz] = P(L + 1.6, -1); w.inst.tas.push([tx, 0, tz, 1.1 + r() * 0.6, 0]); w.inst.tas.push([tx + 1.8, 0, tz + 1.6, 0.8, 1]); w.collide(tx - 1, tz - 1, tx + 1, tz + 1); for (let i = 0; i < 26; i++) w.inst.bloc.push([bx + (i % 4) * 0.42 * c - (i >> 3) * 0.24 * s, 0.1 + ((i >> 2) % 2) * 0.2 + (i > 15 ? 0.4 : 0), bz + (i % 4) * 0.42 * s + (i >> 3) * 0.24 * c, a]);
}
function foot(w, r, x, z, a) { a = Math.round(a / 0.785) * 0.785; const c = Math.cos(a), s = Math.sin(a); for (const e of [-1, 1]) w.inst.but.push([x + c * 11 * e, 0, z + s * 11 * e, a + (e > 0 ? Math.PI / 2 : -Math.PI / 2)]); w.sols = w.sols || []; w.sols.push([x, z, 12]); }
