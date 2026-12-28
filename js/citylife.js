// Vie des rues : murs de clôture, poteaux et fils électriques, véhicules garés, vendeuses sous parasol, kiosques, pneus.
import * as THREE from 'three';
import { Parked } from './parked.js';
import { EMPRISE } from './rue.js';

const TILE = 420;
function inst(w, geo, mat, all, fn, shadow = true) {
  if (!all.length) return; const dummy = new THREE.Object3D(), tiles = new Map();
  for (const it of all) { const k = Math.floor(it[0] / TILE) + ',' + Math.floor(it[2] / TILE); if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(it); }
  for (const list of tiles.values()) { const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = shadow; im.receiveShadow = true;
    list.forEach((it, i) => { dummy.position.set(it[0], it[1], it[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); if (fn) fn(dummy, it, i, im); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); w.group.add(im); }
}
function mergeGeo(parts) { // fusion de géométries (position, normale, uv)
  const p = [], n = [], u = [], idx = []; let off = 0;
  for (const g of parts) { const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv; for (let i = 0; i < pa.count; i++) { p.push(pa.getX(i), pa.getY(i), pa.getZ(i)); n.push(na.getX(i), na.getY(i), na.getZ(i)); u.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < pa.count; i++) idx.push(i + off); off += pa.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g;
}
const tr = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
const pip = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };

export function* decorate(w) {
  const rng = w.rng, q = w.q, K = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1, afr = !w.cfg.style;
  // réservation de l'espace pour éviter les objets superposés
  const grid = new Map(), cl = (a, b) => a * 65536 + b, ck = (x, z) => cl(Math.floor(x / 6), Math.floor(z / 6));
  const taken = (x, z, r) => { const gx = Math.floor(x / 6), gz = Math.floor(z / 6); for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) { const l = grid.get(cl(a, b)); if (l) for (const c of l) if ((c[0] - x) ** 2 + (c[1] - z) ** 2 < (c[2] + r) ** 2) return true; } return false; };
  const mark = (x, z, r) => { const k = ck(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, r]); };
  const claim = (x, z, r) => { if (taken(x, z, r)) return false; mark(x, z, r); return true; };
  w.claim = claim;
  for (const k of ['lamp', 'palm', 'tree', 'stall']) for (const it of w.inst[k]) mark(it[0], it[2], k === 'lamp' ? 0.4 : 1.0);
  for (const f of w.fuelStations) mark(f.x, f.z, 9);
  const pois = Object.values(w.pois), nearPoi = (x, z, r) => pois.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r || (p.cx - x) ** 2 + (p.cz - z) ** 2 < r * r);
  const gb = w.greens.map(g => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < g.length; i += 2) { x0 = Math.min(x0, g[i]); x1 = Math.max(x1, g[i]); z0 = Math.min(z0, g[i + 1]); z1 = Math.max(z1, g[i + 1]); } return [x0, x1, z0, z1, g]; });
  const inGreen = (x, z) => gb.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3] && pip(b[4], x, z));
  const ch = w.pois.church, core = (x, z) => Math.hypot(x - ch.cx, z - ch.cz);
  const edges = []; w.nodes.forEach((n, i) => { for (const e of n.adj) { if (e.to > i) continue; const m = w.nodes[e.to], l = Math.hypot(m.x - n.x, m.z - n.z); if (l > 6) edges.push({ n, m, e, l, dx: (m.x - n.x) / l, dz: (m.z - n.z) / l }); } });

  // ---------- murs de clôture le long des rues résidentielles ----------
  const bushes = [];
  if (afr) {
    const kinds = ['cream', 'block', 'ochre', 'green'], H = 2.4, T = 0.11, top = w.bk('flat:#b9b1a2');
    const built = (x, z, nx, nz) => { for (const d of [5, 10, 16, 23]) if (w.segDist(x + nx * d, z + nz * d, 3.5) < 3.5) return true; return false; };
    for (const E of edges) { yield;
      if (E.e.cls < 3 || E.e.cls > 4 || E.l < 16) continue;
      for (const side of [1, -1]) {
        const nx = -E.dz * side, nz = E.dx * side, off = E.e.w / 2 + 3.4; let start = -1, last = -1; const kind = kinds[rng() * (rng() < 0.6 ? 2 : 4) | 0];
        const close = () => {
          if (start >= 0 && last - start >= 8) {
            const s0 = start - 1.5, s1 = last + 1.5, ax = E.n.x + E.dx * s0 + nx * off, az = E.n.z + E.dz * s0 + nz * off, bx = E.n.x + E.dx * s1 + nx * off, bz = E.n.z + E.dz * s1 + nz * off, len = s1 - s0, u0 = (rng() * 8 | 0) / 8, B = w.bk('wall:' + kind, ax, az);
            const o = [nx * T, nz * T], A1 = [ax - o[0], az - o[1]], B1 = [bx - o[0], bz - o[1]], A2 = [ax + o[0], az + o[1]], B2 = [bx + o[0], bz + o[1]];
            const f = (P, Q) => B.quad([P[0], 0, P[1]], [Q[0], 0, Q[1]], [Q[0], H, Q[1]], [P[0], H, P[1]], u0, 0, u0 + len / 12.8, 1);
            if (side > 0) { f(B1, A1); f(A2, B2); } else { f(A1, B1); f(B2, A2); }
            top.up([A1[0], H, A1[1]], [B1[0], H, B1[1]], [B2[0], H, B2[1]], [A2[0], H, A2[1]], 3);
            w.addSeg(ax, az, bx, bz); mark((ax + bx) / 2, (az + bz) / 2, 0.3);
            for (let s = 4; s < len - 3; s += 9) if (rng() < 0.3) bushes.push([ax + E.dx * s + nx * 0.5, H - 0.25, az + E.dz * s + nz * 0.5, rng()]);
          }
          start = -1;
        };
        for (let s = 6; s <= E.l - 6; s += 2) {
          const x = E.n.x + E.dx * s + nx * off, z = E.n.z + E.dz * s + nz * off;
          const ok = w.segDist(x, z, 1.7) >= 1.7 && !w.inside(x, z) && !w.onRoad(x, z) && !nearPoi(x, z, 34) && !inGreen(x, z) && (!w.shore || z < w.shoreZ(x) - 95) && built(x, z, nx, nz) && !taken(x, z, 0.5);
          if (ok) { if (start < 0) start = s; last = s; } else close();
        }
        close();
      }
    }
  }

  // ---------- poteaux et fils électriques ----------
  const poles = [], wire = [];
  for (const E of edges) { yield;
    if (E.e.cls > 3 || E.l < 34) continue; const side = (E.n.x * 7 + E.n.z * 13 | 0) % 2 ? 1 : -1, nx = -E.dz * side, nz = E.dx * side, off = E.e.w / 2 + 0.75; let prev = null;
    for (let s = 5; s <= E.l - 4; s += 36) { const x = E.n.x + E.dx * s + nx * off, z = E.n.z + E.dz * s + nz * off; if (!w.free(x, z, 0.5) || !claim(x, z, 0.35)) { prev = null; continue; } const p = [x, 0, z, Math.atan2(E.dx, E.dz)]; poles.push(p);
      if (prev) for (const o of [-0.5, 0, 0.5]) { const ax = prev[0] + nx * o, az = prev[2] + nz * o, bx = x + nx * o, bz = z + nz * o; for (let k = 0; k < 5; k++) { const t0 = k / 5, t1 = (k + 1) / 5, sag = t => 7.75 - 0.55 * 4 * t * (1 - t); wire.push(ax + (bx - ax) * t0, sag(t0), az + (bz - az) * t0, ax + (bx - ax) * t1, sag(t1), az + (bz - az) * t1); } }
      prev = p; }
  }
  if (q === 'low') poles.length = Math.min(poles.length, 150);
  inst(w, mergeGeo([tr(new THREE.CylinderGeometry(0.09, 0.14, 8, 6), 0, 4, 0), tr(new THREE.BoxGeometry(1.25, 0.09, 0.09), 0, 7.7, 0)]), w.mat(afr ? 'flat:#8f8a80' : 'flat:#5a4a3a'), poles, (d, it) => { d.rotation.y = it[3]; }, false);
  if (wire.length && q !== 'low') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x14161a })); l.frustumCulled = false; w.group.add(l); }

  // ---------- véhicules garés : files de motos, voitures sur le bas-côté, minibus à la gare, tricycles au marché ----------
  const col = new THREE.Color(), P = w.parked = new Parked(w.group, q), MC = [0xb3261e, 0xb3261e, 0x1f4f9a, 0x15161a, 0x1d6b3f, 0xc8c9cc, 0x7a1f6b, 0xd98a00], CC = [0xe6e6e2, 0xd9dadb, 0xe6e6e2, 0xa8adb3, 0x70757c, 0x24262b, 0x1f3352, 0x6b1b1b, 0x2f4a36, 0xb9a57c, 0x8a6f4a, 0x9a1f1f], pick = L => L[rng() * L.length | 0];
  const DIM = { sedan: [0.88, 2.28], taxi: [0.88, 2.28], hatch: [0.85, 1.92], suv: [0.94, 2.5], pickup: [0.92, 2.7], minibus: [0.88, 2.45], truck: [1.22, 4.5], trike: [0.66, 1.9] }, FAR = q === 'low' ? 0.5 : 1; let nM = 0, nC = 0;
  const slots = edges.reduce((a, E) => a + (E.e.cls <= 2 ? E.l / 16 : 0), 0) || 1, maxM = 1500 * FAR * (afr ? 1 : 0.2), maxC = 1000 * FAR * (afr ? 1 : 1.5), pM = Math.min(afr ? 0.26 : 0.05, maxM / 2.2 / slots), pC = Math.min(afr ? 0.3 : 0.62, maxC / slots);
  const row = (E, s, side, n) => { const nx = -E.dz * side, nz = E.dx * side, off = E.e.w / 2 + 1.35, h = Math.atan2(E.dx, E.dz) + side * (Math.PI / 2 - 0.45); for (let k = 0; k < n; k++) { const x = E.n.x + E.dx * (s + k * 0.82) + nx * off, z = E.n.z + E.dz * (s + k * 0.82) + nz * off; if (!w.free(x, z, 0.5) || !claim(x, z, 0.38)) continue; const t = rng() < 0.16 ? 'scooter' : 'moto'; P.add(t, x, z, h + (rng() - 0.5) * 0.3, pick(MC), -0.15); w.collide(x - 0.3, z - 0.3, x + 0.3, z + 0.3); nM++; } };
  const bay = (E, s, side, t, col, off = E.e.w / 2 + 1.3) => { const nx = -E.dz * side, nz = E.dx * side, x = E.n.x + E.dx * s + nx * off, z = E.n.z + E.dz * s + nz * off, [W, L] = DIM[t], h = Math.atan2(E.dx, E.dz) + ((w.cfg.left ? side < 0 : side > 0) === (rng() < 0.85) ? 0 : Math.PI);
    for (const k of [-L * 0.8, 0, L * 0.8]) if (!w.free(x + E.dx * k, z + E.dz * k, W + 0.35) || w.onRoad(x + E.dx * k, z + E.dz * k)) return false; if (nearPoi(x, z, 8) || !claim(x, z, L)) return false;
    P.add(t, x, z, h + (rng() - 0.5) * 0.05, col); nC++; const c = Math.cos(h), sn = Math.sin(h), Q = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c], a = Q(-W, -L), b = Q(W, -L), d = Q(W, L), e = Q(-W, L); w.addPoly([a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]]); return true; };
  const kind = () => { const r = rng(); return afr ? (r < 0.3 ? 'sedan' : r < 0.52 ? 'hatch' : r < 0.66 ? 'suv' : r < 0.8 ? 'pickup' : r < 0.88 ? 'minibus' : r < 0.95 ? 'taxi' : r < 0.975 ? 'trike' : 'truck') : (r < 0.5 ? 'hatch' : r < 0.75 ? 'sedan' : r < 0.95 ? 'suv' : 'minibus'); }, tint = t => t === 'taxi' ? w.cfg.taxi : t === 'minibus' ? (w.id === 'lagos' ? 0xf2c200 : 0xe9e9e4) : t === 'trike' ? pick(MC) : t === 'truck' ? pick([0x2d6fa3, 0xc9a227, 0x8a2a2a, 0xe6e6e2]) : pick(CC);
  // d'abord les lieux vivants
  for (const [k, n, L, m] of [['market', 34, ['trike', 'pickup', 'truck', 'trike', 'minibus'], 12], ['station', 14, ['minibus', 'minibus', 'taxi', 'minibus', 'bus'], 16], ['church', 14, ['sedan', 'suv', 'hatch', 'minibus'], 9], ['hospital', 10, ['taxi', 'suv', 'sedan'], 6], ['school', 8, ['hatch', 'minibus'], 3], ['stadium', 10, ['sedan', 'pickup', 'hatch', 'suv'], 9], ['dealer', 12, ['hatch', 'suv'], 3], ['beach', 10, ['suv', 'sedan', 'hatch'], 7]]) {
    const p = w.pois[k]; if (!p) continue; let left = Math.round(n * (afr ? 1 : 0.3)), lc = m; const near = edges.filter(E => E.e.cls <= 3 && Math.hypot((E.n.x + E.m.x) / 2 - p.x, (E.n.z + E.m.z) / 2 - p.z) < 95);
    for (const E of near) { if (left <= 0) break; const c = Math.min(left, 3 + (rng() * 5 | 0)); row(E, 3 + rng() * Math.max(1, E.l - 9), rng() < 0.5 ? 1 : -1, c); left -= c; }
    for (let i = 0; i < near.length * 3 && lc > 0; i++) { const E = pick(near), t = pick(L.filter(t => DIM[t])); if (E.l > 14 && bay(E, 6 + rng() * (E.l - 12), rng() < 0.5 ? 1 : -1, t, tint(t))) lc--; }
  }
  for (const E of edges) { yield;
    if (E.e.cls > 2) { if (E.e.cls === 3 && E.l > 20) { if (rng() < 0.16 * (afr ? 1 : 0.3) && nM < maxM) row(E, 4 + rng() * (E.l - 10), rng() < 0.5 ? 1 : -1, 1 + (rng() * 2 | 0)); if (rng() < (afr ? 0.1 : 0.5) && nC < maxC * 1.2) { const t = kind(); if (t !== 'truck') bay(E, 7 + rng() * (E.l - 14), rng() < 0.5 ? 1 : -1, t, tint(t)); } } continue; }
    for (let s = 8; s < E.l - 8; s += 16) { const r = rng(), side = rng() < 0.5 ? 1 : -1; if (r < pM) row(E, s, side, 1 + (rng() * 4 | 0)); else if (r < pM + pC) { const t = kind(); bay(E, s, side, t, tint(t)); } }
  }

  // ---------- commerces de trottoir : crédit, cafétéria, cuisine de rue, couture, pagnes, kiosques, vulcanisateur… ----------
  const R = w.rue, PC = ['#c0392b', '#2471a3', '#d4ac0d', '#1e8449', '#ca6f1e', '#7d3c98', '#e9e6dc'], KC = ['#1f5fa8', '#d9a514', '#c9361f', '#1b7a52', '#2f8f9a', '#8a3f2a'], ou = {}, loin = (k, x, z, d) => !(ou[k] || []).some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < d * d), note = (k, x, z) => (ou[k] = ou[k] || []).push([x, z]);
  const SORTES = afr ? { parasol: 30, cafet: 13, cuisine: 14, kios: 17, couture: 8, pagnes: 7, char2: 6, pneus: 5, sacs: 4, char0: 3, char1: 3, bidons: 2, jarres: 3 } : { kios: 60, caisses: 12, banc: 28 }, SW = Object.values(SORTES).reduce((x, y) => x + y), sorte = () => { let r = rng() * SW; for (const k in SORTES) if ((r -= SORTES[k]) < 0) return k; return 'parasol'; };
  const DN = E => (E.e.cls > 3 ? 0 : (E.e.cls <= 2 ? 0.3 : 0.12) * (c => (c < 500 ? 1.4 : c < 1000 ? 0.85 : 0.5))(core((E.n.x + E.m.x) / 2, (E.n.z + E.m.z) / 2))), maxP = afr ? 260 : 60, FD = Math.min(1, maxP * 2.2 / Math.max(1, edges.reduce((t, E) => t + DN(E) * E.l / 11, 0))); let nP = 0, nK = 0;
  const pose = (E, s, side, k, o = {}) => { // au bord du trottoir, face à la rue
    const nx = -E.dz * side, nz = E.dx * side, [hx, hz] = EMPRISE[k], off = E.e.w / 2 + (o.recul ?? 1.35) + hz, x = E.n.x + E.dx * s + nx * off, z = E.n.z + E.dz * s + nz * off; if (nearPoi(x, z, 7)) return false; for (const t of [-hx, 0, hx]) if (!w.free(x + E.dx * t, z + E.dz * t, hz + 0.15) || w.onRoad(x + E.dx * t + nx * 0.3, z + E.dz * t + nz * 0.3)) return false; if (!claim(x, z, Math.max(hx, hz))) return false;
    R.add(k, x, z, Math.atan2(-nx, -nz) + (o.a || 0), o); return [x, z]; };
  for (const E of edges) { yield; const dn = DN(E) * FD; if (!dn) continue; for (let s = 6; s < E.l - 5; s += 11) { if (rng() > dn || nP >= maxP) continue; let k = sorte(); for (let t = 0; t < 4 && !loin(k, E.n.x + E.dx * s, E.n.z + E.dz * s, k === 'parasol' ? 26 : 48); t++) k = sorte(); const side = rng() < 0.5 ? 1 : -1, q = k === 'kios' ? k + nK % 4 : k, c = k === 'kios' ? KC[rng() * KC.length | 0] : PC[rng() * PC.length | 0], P = pose(E, s, side, q, { c }); if (!P) continue; nP++; note(k, P[0], P[1]); if (k === 'kios') nK++;
    if (k === 'kios' || k === 'cafet') { if (rng() < 0.55) pose(E, s + 2.1, side, 'caisses', { c: PC[rng() * 6 | 0], gens: '', recul: 1.6 }); if (rng() < 0.6) pose(E, s - 2.0, side, 'chaise', { c: PC[rng() * 7 | 0], a: (rng() - 0.5) * 1.4 }); } } }
  // petits panneaux peints à la main et poubelles
  yield; if (afr) for (const E of edges) if (E.e.cls <= 3 && E.l > 24 && rng() < 0.2 && (ou.pan || []).length < 54) { const k = 'pan' + (rng() * 3 | 0), s = 8 + rng() * (E.l - 16), side = rng() < 0.5 ? 1 : -1, x = E.n.x + E.dx * s - E.dz * side * (E.e.w / 2 + 1.7), z = E.n.z + E.dz * s + E.dx * side * (E.e.w / 2 + 1.7); if (loin('pan', x, z, 90) && w.free(x, z, 0.8) && !w.onRoad(x, z) && !nearPoi(x, z, 7) && claim(x, z, 0.8)) { R.add(k, x, z, Math.atan2(E.dx, E.dz) + (rng() - 0.5) * 0.3); note('pan', x, z); } }
  w.inst.lamp.forEach((l, i) => { if (i % 5) return; const x = l[0] + Math.sin(l[3]) * 1.1, z = l[2] + Math.cos(l[3]) * 1.1; if (w.free(x, z, 0.35) && !w.onRoad(x, z) && claim(x, z, 0.35)) R.add('poubelle', x, z, rng() * 6, { c: ['#1b7a52', '#2471a3', '#1b7a52', '#d4ac0d'][i % 4] }); });
  // cours des maisons : linge qui sèche, jarres, bancs, paillotes, voisins qui causent
  if (afr) { const CR = [['linge', 2.1], ['jarres', 1.1], ['banc', 1], ['chaise', 1.5], ['linge', 2.1], ['apatam', 2.9], ['bidons', 0.95], ['chaise', 1.5], ['linge', 2.1], ['caisses', 0.7]], bb = w.data.b, mer = (x, z) => w.shore && z > w.shoreZ(x) - 84; let n = 0;
    for (let i = 0; i < 9000 && n < 340; i++) { const b = bb[rng() * bb.length | 0], j = 2 + 2 * (rng() * (b.length - 2) / 2 | 0), a = rng() * 6.283, [k, r] = CR[n % CR.length], d = r + 0.8 + rng() * 3.5, x = b[j] / 10 + Math.cos(a) * d, z = b[j + 1] / 10 + Math.sin(a) * d; if (mer(x, z) || w.onRoad(x, z) || !w.free(x, z, r) || nearPoi(x, z, 15) || !claim(x, z, r)) continue; n++; const h = rng() * 6.283;
      if (k === 'chaise') { const m = 2 + (rng() * 3 | 0), G = []; for (let q = 0; q < m; q++) { const t = q / m * 6.283 + rng() * 0.4, u = Math.sin(t) * 0.95, v = Math.cos(t) * 0.95; R.add('chaise', x + u * Math.cos(h) + v * Math.sin(h), z - u * Math.sin(h) + v * Math.cos(h), h + t + Math.PI, { c: PC[(n + q) % 7], gens: '' }); G.push([u, v, t + Math.PI, ['sit'], null, 0.62, 0.53]); } R.postes.push({ id: 'c' + n, x, z, h, G, k: 'chaise' }); }
      else R.add(k, x, z, h, { c: PC[n % 6] }); } }
  // bougainvilliers sur les murs (plantes en vraies feuilles, voir detail.js)
  if (afr) w.bushes = bushes; else {
  const BC = [0xc2185b, 0xd81b60, 0xe65100, 0xf06292, 0x2e7d32];
  inst(w, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }), bushes, (d, it, i, im) => { d.scale.set(1.5 + it[3], 0.75, 0.7); d.rotation.y = it[3] * 6; im.setColorAt(i, col.setHex(BC[it[3] * BC.length | 0])); }, false); }

  // ---------- halos des lampadaires la nuit ----------
  if (w.inst.lamp.length && q !== 'low') {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    w.poolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    inst(w, new THREE.CircleGeometry(6.5, 16).rotateX(-Math.PI / 2), w.poolMat, w.inst.lamp.map(l => [l[0] - 1.9 * Math.cos(l[3]), 0.09, l[2] + 1.9 * Math.sin(l[3])]), null, false);
  }
}
