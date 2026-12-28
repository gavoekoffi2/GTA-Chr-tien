// Textures dessinées des bâtiments : façades détaillées avec relief (normal map), boutiques, murs de clôture.
import * as THREE from 'three';

const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(cv, srgb = true, rs = THREE.RepeatWrapping, rt = THREE.RepeatWrapping) { const t = new THREE.CanvasTexture(cv); t.wrapS = rs; t.wrapT = rt; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
// relief → normal map
function normalMap(hc, strength = 2) {
  const w = hc.width, h = hc.height, src = new Uint32Array(hc.getContext('2d').getImageData(0, 0, w, h).data.buffer), [oc, og] = mk(w, h), out = og.createImageData(w, h), d = new Uint32Array(out.data.buffer), k = strength / 255, PLAT = 0xffff8080; // surface plane : la même valeur presque partout
  for (let y = 0; y < h; y++) { const yh = (y ? y - 1 : h - 1) * w, yb = (y < h - 1 ? y + 1 : 0) * w, y0 = y * w; for (let x = 0; x < w; x++) {
    const l = src[y0 + (x ? x - 1 : w - 1)] & 255, r = src[y0 + (x < w - 1 ? x + 1 : 0)] & 255, u = src[yh + x] & 255, dn = src[yb + x] & 255; if (l === r && u === dn) { d[y0 + x] = PLAT; continue; }
    const nx = (l - r) * k, ny = (dn - u) * k, il = 127.5 / Math.sqrt(nx * nx + ny * ny + 1); d[y0 + x] = (0xff000000 | (il + 128) << 16 | (ny * il + 128) << 8 | (nx * il + 128)) >>> 0;
  } }
  og.putImageData(out, 0, 0); return tex(oc, false);
}
const GREY = v => `rgb(${v},${v},${v})`;
function weather(g, W, H, rng, amount = 1) {
  for (let i = 0; i < 14 * amount; i++) { const x = rng() * W, y = rng() * H, r = (0.06 + rng() * 0.16) * W, gr = g.createRadialGradient(x, y, 0, x, y, r), dark = rng() < 0.6; gr.addColorStop(0, dark ? 'rgba(40,30,20,0.10)' : 'rgba(255,255,255,0.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 900 * amount; i++) { g.fillStyle = `rgba(${rng() < 0.5 ? 0 : 255},${rng() < 0.5 ? 0 : 240},${rng() < 0.5 ? 0 : 210},${rng() * 0.03})`; g.fillRect(rng() * W, rng() * H, 1 + rng() * 4, 1 + rng() * 7); }
}
function streak(g, x, y, w, len, a = 0.16) { const gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, `rgba(45,35,25,${a})`); gr.addColorStop(1, 'rgba(45,35,25,0)'); g.fillStyle = gr; g.fillRect(x, y, w, len); }

// `d3` : les éléments en relief (climatiseurs, volets ouverts…) sont posés en 3D par detail.js au lieu d'être peints
export function facadeTex(style, color, rng, res = 1024, d3 = true) {
  if (color === 'x') color = '#a49d93';
  const N = 4, C = res / N, [cv, g] = mk(res, res), [ec, e] = mk(res / 2, res / 2), [hc, h] = mk(res, res), HS = 1, ES = 0.5, [rc, rg] = mk(res / 2, res / 2), layout = Array.from({ length: 16 }, () => []);
  rg.fillStyle = 'rgb(0,232,0)'; rg.fillRect(0, 0, res / 2, res / 2);
  // zone en creux : (rugosité, reflet)
  const rec = (x, y, w, hh, ro, me, deep = 255) => { rg.fillStyle = `rgb(${deep},${ro * 255 | 0},${me * 255 | 0})`; rg.fillRect(x / 2, y / 2, w / 2, hh / 2); };
  // dessine à la fois la couleur et le relief
  const R = (x, y, w, hh, fill, hv) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, hh); } if (hv !== undefined) { h.fillStyle = GREY(hv); h.fillRect(x * HS, y * HS, Math.max(1, w * HS), Math.max(1, hh * HS)); } };
  // fenêtre éclairée : lampe au plafond, bas de la pièce plus sombre, rideau tiré, parfois l'écran bleuté d'une télévision
  const lit = (x, y, w, hh, col) => {
    const X = x * ES, Y = y * ES, W = w * ES, Q = hh * ES, k = rng(), b = 0.4 + rng() * 0.6, c = k < 0.08 ? '#a9c8ff' : k < 0.4 ? '#ffb765' : k < 0.75 ? '#ffcb8a' : col, gr = e.createLinearGradient(0, Y, 0, Y + Q);
    gr.addColorStop(0, shade(c, b)); gr.addColorStop(0.45, shade(c, b * 0.72)); gr.addColorStop(1, shade(c, b * 0.3)); e.fillStyle = gr; e.fillRect(X, Y, W, Q);
    const lx = X + W * (0.25 + rng() * 0.5), l = e.createRadialGradient(lx, Y + Q * 0.12, 0, lx, Y + Q * 0.12, Q * 0.5); l.addColorStop(0, 'rgba(255,236,200,.85)'); l.addColorStop(1, 'rgba(255,220,170,0)'); e.fillStyle = l; e.fillRect(X, Y, W, Q);
    if (rng() < 0.55) { e.fillStyle = `rgba(${['70,30,20', '30,40,60', '60,50,24', '20,46,34'][rng() * 4 | 0]},.55)`; const cw = W * (0.22 + rng() * 0.3); e.fillRect(rng() < 0.5 ? X : X + W - cw, Y, cw, Q); }
  };
  const glass = (x, y, w, hh) => { const gr = g.createLinearGradient(x, y, x + w, y + hh); gr.addColorStop(0, '#3b566b'); gr.addColorStop(0.55, '#1c2c3a'); gr.addColorStop(1, '#4a6b84'); g.fillStyle = gr; g.fillRect(x, y, w, hh); g.fillStyle = 'rgba(255,255,255,0.09)'; g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.25, y + hh); g.fill(); R(x, y, w, hh, null, 70); rec(x, y, w, hh, 0.06, 0.55); };
  const s = C / 256; // échelle : 256 px par travée
  const block = style === 'block', brick = style === 'brick';
  g.fillStyle = block ? '#a49d93' : color; g.fillRect(0, 0, res, res); h.fillStyle = GREY(128); h.fillRect(0, 0, res, res); e.fillStyle = '#000'; e.fillRect(0, 0, res / 2, res / 2);
  if (block) { // murs de parpaings : joints croisés, blocs inégaux, poteaux et chaînages en béton
    const bh = 16.5 * s, bw = 33 * s; g.fillStyle = '#8f887d'; g.fillRect(0, 0, res, res); h.fillStyle = GREY(119); h.fillRect(0, 0, res, res);
    for (let y = 0, r = 0; y < res; y += bh, r++) for (let x = -(r % 2) * bw / 2; x < res; x += bw) { const v = 0.86 + rng() * 0.24, j = 1.1 * s; g.fillStyle = shade(rng() < 0.16 ? '#aaa08f' : '#a49d93', v); g.fillRect(x + j / 2, y + j / 2, bw - j, bh - j); h.fillStyle = GREY(126 + rng() * 5 | 0); h.fillRect(x + j / 2, y + j / 2, bw - j, bh - j); if (rng() < 0.3) { g.fillStyle = `rgba(150,146,138,${0.3 + rng() * 0.4})`; g.fillRect(x + rng() * bw * 0.6, y + bh - j * 2, bw * (0.2 + rng() * 0.3), j * 3); } }
    for (let c = 0; c <= N; c++) { for (const [x, y, w, hh] of [[c * C - 9 * s, 0, 18 * s, res], [0, c * C - 8 * s, res, 16 * s]]) { g.fillStyle = '#aaa497'; g.fillRect(x, y, w, hh); h.fillStyle = GREY(134); h.fillRect(x, y, w, hh); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${rng() < 0.5 ? '70,64,56' : '200,194,184'},${rng() * 0.16})`; g.fillRect(x + rng() * w, y + rng() * hh, (2 + rng() * 9) * s, (2 + rng() * 12) * s); } } }
  }
  else if (brick) { const bh = (brick ? 5.6 : 16.5) * s, bw = (brick ? 18 : 33) * s; for (let y = 0, r = 0; y < res; y += bh, r++) for (let x = -(r % 2) * bw / 2; x < res; x += bw) { const v = 0.9 + rng() * 0.2; g.fillStyle = brick ? shade(color, v) : shade('#a49d93', v); g.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2); } g.fillStyle = brick ? 'rgba(60,50,40,0.5)' : 'rgba(70,66,60,0.45)'; for (let y = 0; y < res; y += bh) g.fillRect(0, y, res, 1.2); h.fillStyle = GREY(118); for (let y = 0; y < res; y += bh) h.fillRect(0, y, res, 1.5); }
  else if (style === 'haussmann') { g.fillStyle = 'rgba(90,80,60,0.16)'; for (let y = 0; y < res; y += C / 6) g.fillRect(0, y, res, 1.3); }
  weather(g, res, res, rng, block ? 1.6 : 1);
  const shut = ['#6b4a2f', '#2f5d4a', '#7a2f25', '#31506f', '#8a7a55', '#3d3d3d'], doorC = ['#1f4f8a', '#2f6b4a', '#7a2f25', '#5a4630', '#3a3f45', '#8a6a20'];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const x = c * C, y = r * C, ground = r === N - 1, k = rng(), on = rng() < 0.3, cell = layout[r * 4 + c], put = (t, px, py, pw, ph, o) => cell.push({ t, x: (px - x) / C * 3.2, y: (py - y) / C * 3.1, w: pw / C * 3.2, h: ph / C * 3.1, ...o });
    R(x, y + C - 4 * s, C, 4 * s, 'rgba(0,0,0,0.13)', 112); // nez de dalle
    if (style === 'glass') {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const px = x + i * C / 2, py = y + j * C / 2, tint = rng(); const gr = g.createLinearGradient(px, py, px, py + C / 2); gr.addColorStop(0, tint < 0.5 ? '#6f9cba' : '#5d8fa8'); gr.addColorStop(1, tint < 0.5 ? '#2c556f' : '#274a60'); g.fillStyle = gr; g.fillRect(px, py, C / 2, C / 2); rec(px, py, C / 2, C / 2, 0.045, 0.8, 0); if (rng() < 0.18) { g.fillStyle = 'rgba(230,230,220,0.5)'; g.fillRect(px + 3 * s, py + 3 * s, C / 2 - 6 * s, (20 + rng() * 60) * s); } if (rng() < 0.3) lit(px + 4 * s, py + 14 * s, C / 2 - 8 * s, C / 2 - 20 * s, rng() < 0.5 ? '#ffe9b0' : '#cfe6ff'); }
      R(x, y + C * 0.86, C, C * 0.14, '#22323c', 120); R(x, y, 3 * s, C, '#26323a', 150); R(x + C / 2 - 1.5 * s, y, 3 * s, C, '#26323a', 150); R(x, y + C / 2 - 1.5 * s, C, 3 * s, '#26323a', 150); continue;
    }
    if (ground && style !== 'modern' && style !== 'haussmann' && style !== 'brick') R(x, y + C * 0.7, C, C * 0.3, 'rgba(0,0,0,0.07)'); // soubassement
    const win = (wx, wy, ww, wh, type) => {
      put(type, wx, wy, ww, wh); if (type === 'naco') rec(wx, wy, ww, wh, 0.16, 0.4); else if (type === 'bars') rec(wx, wy, ww, wh, 0.25, 0.3); else if (type === 'shut') rec(wx, wy, ww, wh, 0.75, 0);
      R(wx - 6 * s, wy - 6 * s, ww + 12 * s, wh + 12 * s, shade(block ? '#a49d93' : color, 0.7), 96);
      if (type === 'naco') { g.fillStyle = '#16222c'; g.fillRect(wx, wy, ww, wh); R(wx, wy, ww, wh, null, 64); const n = 7, sh = wh / n; for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(0, wy + i * sh, 0, wy + (i + 1) * sh); gr.addColorStop(0, '#9fb9c8'); gr.addColorStop(1, '#3f5a6c'); g.fillStyle = gr; g.fillRect(wx + 2 * s, wy + i * sh + 1.5 * s, ww - 4 * s, sh - 4 * s); R(wx, wy + i * sh, ww, 2 * s, null, 110); }
        R(wx + ww / 2 - 2 * s, wy, 4 * s, wh, '#d8dadc', 150); if (rng() < 0.6) { g.strokeStyle = 'rgba(20,20,20,0.75)'; g.lineWidth = 1.4 * s; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(wx + ww * i / 6, wy); g.lineTo(wx + ww * i / 6, wy + wh); g.stroke(); } g.beginPath(); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke(); } if (on) lit(wx, wy, ww, wh, '#ffd98a'); }
      else if (type === 'shut') { const col = shut[rng() * shut.length | 0]; R(wx, wy, ww, wh, col, 142); g.fillStyle = 'rgba(0,0,0,0.28)'; for (let i = 3 * s; i < wh; i += 6 * s) g.fillRect(wx, wy + i, ww, 1.4 * s); R(wx + ww / 2 - 1.5 * s, wy, 3 * s, wh, shade(col, 0.6), 120); }
      else if (type === 'bars') { g.fillStyle = '#12161a'; g.fillRect(wx, wy, ww, wh); R(wx, wy, ww, wh, null, 60); g.fillStyle = '#3a3f45'; for (let i = 0; i <= 5; i++) g.fillRect(wx + ww * i / 5 - 1.2 * s, wy, 2.4 * s, wh); g.fillRect(wx, wy + wh * 0.5, ww, 2.4 * s); if (on) lit(wx, wy, ww, wh, '#ffcf80'); }
      else { glass(wx, wy, ww, wh); if (rng() < 0.45) { g.fillStyle = ['#c9b9a0', '#e8e0d0', '#9fb3a0', '#b08a8a'][rng() * 4 | 0]; g.globalAlpha = 0.72; g.fillRect(wx, wy, ww * (0.3 + rng() * 0.3), wh); g.globalAlpha = 1; } R(wx + ww / 2 - 2 * s, wy, 4 * s, wh, type === 'alu' ? '#3a3f44' : '#f2efe6', 150); if (type !== 'alu') R(wx, wy + wh * 0.45, ww, 3 * s, '#f2efe6', 150); if (on) lit(wx, wy, ww, wh, ['#ffd98a', '#fff1c4', '#ffe2a8'][rng() * 3 | 0]); }
      R(wx - 9 * s, wy + wh + 5 * s, ww + 18 * s, 6 * s, shade(block ? '#a49d93' : color, 1.15), 188); streak(g, wx + rng() * ww * 0.7, wy + wh + 11 * s, (5 + rng() * 8) * s, (30 + rng() * 60) * s);
    };
    const door = (dx, dw) => { const col = doorC[rng() * doorC.length | 0], dy = y + C * 0.24, dh = C * 0.76 - 4 * s; put('door', dx, dy, dw, dh); rec(dx, dy, dw, dh, 0.55, 0.05); R(dx - 5 * s, dy - 5 * s, dw + 10 * s, dh + 5 * s, shade(color, 0.7), 100); R(dx, dy, dw, dh, col, 118); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5 * s; g.strokeRect(dx + 5 * s, dy + 6 * s, dw - 10 * s, dh * 0.42); g.strokeRect(dx + 5 * s, dy + dh * 0.52, dw - 10 * s, dh * 0.42); R(dx + dw - 12 * s, dy + dh * 0.5, 5 * s, 9 * s, '#c9c9c0', 160); R(dx - 8 * s, y + C - 9 * s, dw + 16 * s, 5 * s, '#8f8a80', 170); };
    if (style === 'modern') { R(x, y + C * 0.2, C, 5 * s, shade(color, 1.12), 175); R(x, y + C * 0.2 + 5 * s, C, 5 * s, 'rgba(0,0,0,0.2)');
      if (ground && k < 0.35) door(x + C * 0.34, C * 0.32); else { const wy = y + C * 0.3, wh = C * 0.42; put('band', x + 12 * s, wy, C - 24 * s, wh); R(x + 8 * s, wy - 4 * s, C - 16 * s, wh + 8 * s, '#2c3238', 96); for (let i = 0; i < 3; i++) { const wx = x + 12 * s + i * (C - 24 * s) / 3; glass(wx, wy, (C - 24 * s) / 3 - 4 * s, wh); if (rng() < 0.3) lit(wx, wy, (C - 24 * s) / 3 - 4 * s, wh, '#fff1c4'); } R(x + 4 * s, wy + wh + 6 * s, C - 8 * s, 4 * s, shade(color, 1.1), 180); streak(g, x + rng() * C * 0.8, wy + wh + 10 * s, 7 * s, 46 * s); }
      if (rng() < 0.22) { put('ac', x + C * 0.66, y + C * 0.78, 60 * s, 40 * s); if (!d3) R(x + C * 0.66, y + C * 0.78, 30 * s, 17 * s, '#dcdcd6', 215); if (!d3) R(x + C * 0.66 + 3 * s, y + C * 0.78 + 3 * s, 24 * s, 11 * s, '#7d7d78', 200); streak(g, x + C * 0.7, y + C * 0.78 + 17 * s, 5 * s, 30 * s, 0.25); } }
    else if (style === 'claustra') { const cx0 = x + 14 * s, cy0 = y + 26 * s, cw = C * 0.5, chh = C * 0.6; R(cx0 - 4 * s, cy0 - 4 * s, cw + 8 * s, chh + 8 * s, shade(color, 1.1), 150); const n = 6, cs = cw / n; for (let i = 0; i < n; i++) for (let j = 0; j < Math.round(chh / cs); j++) { R(cx0 + i * cs + cs * 0.2, cy0 + j * cs + cs * 0.2, cs * 0.6, cs * 0.6, '#1a1e22', 60); rec(cx0 + i * cs + cs * 0.2, cy0 + j * cs + cs * 0.2, cs * 0.6, cs * 0.6, 0.9, 0); }
      if (ground && k < 0.4) door(x + C * 0.66, C * 0.26); else win(x + C * 0.66, y + C * 0.28, C * 0.24, C * 0.4, 'naco'); }
    else if (style === 'haussmann') { if (ground) { R(x, y, C, C, 'rgba(60,50,35,0.10)'); if (k < 0.5) { R(x + C * 0.3, y + C * 0.18, C * 0.4, C * 0.82, '#2a3a2e', 100); R(x + C * 0.34, y + C * 0.24, C * 0.32, C * 0.3, '#1c2a34', 80); } else win(x + C * 0.26, y + C * 0.2, C * 0.48, C * 0.56, 'plain'); }
      else { const wx = x + C * 0.3, wy = y + C * 0.12, ww = C * 0.4, wh = C * 0.7; put('garde', wx, wy, ww, wh); R(wx - 10 * s, wy - 12 * s, ww + 20 * s, 8 * s, shade(color, 1.1), 185); win(wx, wy, ww, wh, 'plain'); if (!d3) { g.fillStyle = '#16181a'; g.fillRect(wx - 14 * s, wy + wh - 26 * s, ww + 28 * s, 2.4 * s); for (let i = -14 * s; i <= ww + 14 * s; i += 6 * s) g.fillRect(wx + i, wy + wh - 26 * s, 1.5 * s, 28 * s); } R(wx - 16 * s, wy + wh + 2 * s, ww + 32 * s, 6 * s, shade(color, 0.9), 200); } }
    else if (style === 'brick') { if (ground && k < 0.4) { door(x + C * 0.36, C * 0.28); R(x + C * 0.34, y + C * 0.12, C * 0.32, C * 0.1, '#e8e4d8', 170); } else { const wx = x + C * 0.3, wy = y + C * 0.2, ww = C * 0.4, wh = C * 0.56; R(wx - 8 * s, wy - 14 * s, ww + 16 * s, 12 * s, '#e4dfd2', 180); win(wx, wy, ww, wh, 'plain'); } }
    else if (style === 'colonial') { const wx = x + C * 0.3, wy = y + C * 0.26, ww = C * 0.4, wh = ground ? C * 0.7 : C * 0.5; g.fillStyle = shade(color, 1.18); g.beginPath(); g.arc(wx + ww / 2, wy, ww / 2 + 8 * s, Math.PI, 0); g.fill(); g.fillStyle = '#1b2832'; g.beginPath(); g.arc(wx + ww / 2, wy, ww / 2, Math.PI, 0); g.fill(); h.fillStyle = GREY(70); h.beginPath(); h.arc((wx + ww / 2) * HS, wy * HS, ww / 2 * HS, Math.PI, 0); h.fill();
      if (ground && k < 0.5) { put('door', wx, wy, ww, wh); rec(wx, wy, ww, wh, 0.6, 0); R(wx, wy, ww, wh, doorC[rng() * doorC.length | 0], 115); R(wx + ww / 2 - 1.5 * s, wy, 3 * s, wh, 'rgba(0,0,0,0.4)', 100); } else win(wx, wy, ww, wh, k < 0.6 ? 'shut' : 'plain'); R(x, y + 8 * s, C, 5 * s, shade(color, 1.16), 180); }
    else { // crépi peint et parpaing : fenêtres à lames de verre, volets, grilles
      if (ground && k < 0.26) door(x + C * 0.34 + (rng() - 0.5) * C * 0.2, C * (0.26 + rng() * 0.06));
      else if (block && k > 0.78) { /* mur aveugle */ }
      else if (!ground && k > 0.9 && !block) { const dx = x + C * 0.36, dy = y + C * 0.2, dw = C * 0.28, dh = C * 0.72; put('balc', dx, dy, dw, dh); glass(dx, dy, dw, dh); R(dx + dw / 2 - 1.5 * s, dy, 3 * s, dh, '#f2efe6', 150); if (!d3) { g.fillStyle = '#20242a'; g.fillRect(x + C * 0.18, y + C * 0.62, C * 0.64, 2.4 * s); for (let i = 0; i <= 10; i++) g.fillRect(x + C * 0.18 + i * C * 0.064, y + C * 0.62, 1.6 * s, C * 0.3); R(x + C * 0.16, y + C * 0.92, C * 0.68, 6 * s, shade(color, 0.85), 205); } }
      else { const ww = C * (block ? 0.3 : 0.36), wh = C * (block ? 0.32 : 0.42), wx = x + (C - ww) / 2 + (rng() - 0.5) * C * 0.12, wy = y + C * 0.28; const tp = block ? (k < 0.4 ? 'shut' : k < 0.75 ? 'bars' : 'naco') : (k < 0.5 ? 'naco' : k < 0.68 ? 'shut' : 'plain'); win(wx, wy, ww, wh, tp);
        if (!block && tp === 'plain' && rng() < 0.6) { const col = shut[rng() * shut.length | 0]; if (d3) put('volets', wx, wy, ww, wh, { col }); else for (const sx of [wx - 20 * s, wx + ww + 4 * s]) { R(sx, wy, 16 * s, wh, col, 150); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let i = 4 * s; i < wh; i += 6 * s) g.fillRect(sx, wy + i, 16 * s, 1.3 * s); } }
        if (!block && rng() < 0.16) { put('ac', wx + ww - 20 * s, wy + wh + 16 * s, 60 * s, 40 * s); if (!d3) R(wx + ww - 20 * s, wy + wh + 16 * s, 30 * s, 17 * s, '#dcdcd6', 215); if (!d3) R(wx + ww - 17 * s, wy + wh + 19 * s, 24 * s, 11 * s, '#7d7d78', 200); streak(g, wx + ww - 12 * s, wy + wh + 33 * s, 5 * s, 36 * s, 0.25); } }
      if (rng() < 0.12) { g.strokeStyle = 'rgba(40,30,25,0.35)'; g.lineWidth = 1 * s; g.beginPath(); let cx2 = x + rng() * C, cy2 = y + rng() * C * 0.3; g.moveTo(cx2, cy2); for (let i = 0; i < 6; i++) { cx2 += (rng() - 0.5) * 22 * s; cy2 += 16 * s; g.lineTo(cx2, cy2); } g.stroke(); }
    }
  }
  // éclaboussures de terre rouge au pied des murs
  if (style !== 'glass' && style !== 'haussmann' && style !== 'brick') { const y0 = res - C * 0.32, gr = g.createLinearGradient(0, y0, 0, res); gr.addColorStop(0, 'rgba(150,90,50,0)'); gr.addColorStop(1, 'rgba(140,82,46,0.42)'); g.fillStyle = gr; g.fillRect(0, y0, res, C * 0.32); }
  return { map: tex(cv), emap: tex(ec), nmap: normalMap(hc, style === 'glass' ? 0.8 : 2.2), rmap: tex(rc, false), layout };
}

// intérieur de boutique : rayons garnis, tissus, vêtements, livres, salle de restaurant… (x, y, w, h en pixels, s = échelle)
const PACK = ['#b8402f', '#2f5f93', '#d9a62e', '#e9e2d2', '#3d7a4b', '#8c3b2a', '#c97a34', '#f1efe8', '#5b3f7a', '#2b7f86', '#d8cba6', '#a51f2b'];
const themeOf = n => /COUTURE|FASHION/.test(n) ? 'cloth' : /PRESSING|LAUNDRY/.test(n) ? 'hang' : /LIBRAIRIE|BOOK/.test(n) ? 'books' : /RESTAU|CAF|CHOP|KITCHEN/.test(n) ? 'resto' : /BOULANG|BAKERY/.test(n) ? 'bread' : /COIFF|SALON/.test(n) ? 'hair' : /PHARM/.test(n) ? 'pharma' : /T.L.PH|PHONE|ELECTR/.test(n) ? 'phone' : /QUINC|HARDW/.test(n) ? 'hard' : 'alim';
function interior(g, x, y, w, h, th, rand, s) {
  let sd = 1 + (rand() * 2147483000 | 0); const rng = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; // tirage propre à la vitrine : la ville reste la même quelle que soit la qualité
  const pick = a => a[rng() * a.length | 0], box = (X, Y, W, H, c) => { g.fillStyle = c; g.fillRect(X, Y, W, H); }, lin = (X0, Y0, X1, Y1, st) => { const q = g.createLinearGradient(X0, Y0, X1, Y1); st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const wallC = th === 'resto' ? ['#5f8a86', '#28403f'] : th === 'hair' ? ['#9a6f7c', '#4a333b'] : th === 'pharma' ? ['#a8b3ae', '#4d5653'] : ['#6b5d4b', '#2a241d']; g.fillStyle = lin(0, y, 0, y + h, [[0, wallC[0]], [1, wallC[1]]]); g.fillRect(x, y, w, h);
  { const L = g.createRadialGradient(x + w * 0.5, y + 6 * s, 2, x + w * 0.5, y + 6 * s, w * 0.75); L.addColorStop(0, 'rgba(255,226,170,.5)'); L.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = L; g.fillRect(x, y, w, h); }
  const vol = (X, Y, W, H) => { g.fillStyle = lin(X, 0, X + W, 0, [[0, 'rgba(0,0,0,.42)'], [0.22, 'rgba(255,255,255,.2)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(X, Y, W, H); };
  const item = { // chaque produit repose sur la ligne Y
    bottle(X, Y, W, H, c, l) { box(X + W * 0.1, Y - H * 0.68, W * 0.8, H * 0.68, c); box(X + W * 0.34, Y - H, W * 0.32, H * 0.36, c); box(X + W * 0.3, Y - H, W * 0.4, H * 0.09, l); box(X + W * 0.1, Y - H * 0.5, W * 0.8, H * 0.3, l); vol(X + W * 0.1, Y - H * 0.68, W * 0.8, H * 0.68); },
    can(X, Y, W, H, c, l) { box(X + 1, Y - H, W - 2, H, c); box(X + 1, Y - H * 0.72, W - 2, H * 0.42, l); box(X + 1, Y - H, W - 2, H * 0.08, '#cfd2d0'); vol(X + 1, Y - H, W - 2, H); },
    pack(X, Y, W, H, c, l) { box(X + 0.5, Y - H, W - 1, H, c); box(X + W * 0.12, Y - H * 0.82, W * 0.76, H * 0.26, l); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(X + W * 0.2, Y - H * 0.42, W * 0.6, H * 0.05); g.fillRect(X + W * 0.28, Y - H * 0.32, W * 0.44, H * 0.04); g.fillStyle = lin(0, Y - H, 0, Y, [[0, 'rgba(255,255,255,.16)'], [1, 'rgba(0,0,0,.35)']]); g.fillRect(X + 0.5, Y - H, W - 1, H); },
    book(X, Y, W, H, c, l) { box(X, Y - H, W - 0.6, H, c); box(X, Y - H * 0.8, W - 0.6, H * 0.07, l); box(X, Y - H * 0.22, W - 0.6, H * 0.05, l); vol(X, Y - H, W - 0.6, H); },
    loaf(X, Y, W, H) { g.fillStyle = lin(0, Y - H, 0, Y, [[0, '#d99a4e'], [0.6, '#b8742f'], [1, '#6e4016']]); g.beginPath(); g.ellipse(X + W / 2, Y - H * 0.42, W * 0.5, H * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,225,170,.6)'; g.lineWidth = Math.max(1, s * 0.8); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(X + W * i / 4, Y - H * 0.75); g.lineTo(X + W * (i / 4 + 0.08), Y - H * 0.4); g.stroke(); } },
    fold(X, Y, W, H) { const n = 5; for (let i = 0; i < n; i++) { const c = pick(['#b5342c', '#1f4f8f', '#d99a22', '#2d7a4c', '#7a2f6b', '#e8dcc0', '#0f6d73', '#c4571f']), yy = Y - H + i * H / n; box(X + 0.5, yy, W - 1, H / n - 0.7, c); g.fillStyle = pick(['rgba(255,235,170,.75)', 'rgba(20,20,40,.6)', 'rgba(255,255,255,.6)']); for (let k = 0; k < 6; k++) g.fillRect(X + W * (k + 0.2) / 6, yy + H / n * 0.3, W / 14, H / n * 0.34); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X, yy + H / n - 1.3, W, 1.3); } },
  };
  const shelf = (Y, H, fn) => { let X = x + 5 * s; const e = x + w - 5 * s; g.fillStyle = lin(0, Y - H, 0, Y, [[0, 'rgba(0,0,0,.6)'], [0.45, 'rgba(0,0,0,.18)'], [1, 'rgba(0,0,0,.05)']]); while (X < e - 7 * s) X = fn(X, Y, H, e); g.fillStyle = lin(0, Y - H, 0, Y, [[0, 'rgba(0,0,0,.55)'], [0.4, 'rgba(0,0,0,.08)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(x, Y - H, w, H); box(x, Y, w, 3 * s, '#7a6146'); box(x, Y + 2.2 * s, w, 1.4 * s, 'rgba(0,0,0,.55)'); };
  const run = kinds => (X, Y, H, e) => { const k = pick(kinds), W = ({ bottle: 6.5, can: 7.5, pack: 10 + rng() * 7, book: 2.6 + rng() * 2.2, loaf: 17, fold: 24 })[k] * s, hh = H * ({ bottle: 0.86, can: 0.42, pack: 0.5 + rng() * 0.34, book: 0.62 + rng() * 0.25, loaf: 0.36, fold: 0.78 })[k], n = k === 'book' ? 1 : 2 + (rng() * 5 | 0), c = pick(PACK); let l = pick(PACK); if (l === c) l = '#f1efe8'; for (let i = 0; i < n && X + W < e; i++) { if (k === 'can' && rng() < 0.75) item.can(X, Y - hh, W, hh * 0.98, c, l); item[k](X, Y, W, hh, c, l); X += W + 0.4 * s; } return X + (k === 'book' ? (rng() < 0.06 ? 6 : 0) : rng() < 0.3 ? 5 : 1.2) * s; };
  const hang = (Y, H, n) => { box(x, Y - 2 * s, w, 1.6 * s, '#9aa0a2'); for (let i = 0; i < n; i++) { const W = w / n, X = x + i * W, c = pick(['#b5342c', '#1f4f8f', '#d99a22', '#2d7a4c', '#e8dcc0', '#0f6d73', '#f3f1ea', '#33415a', '#c4571f']), L = H * (0.6 + rng() * 0.38); g.fillStyle = c; g.beginPath(); g.moveTo(X + W * 0.36, Y); g.lineTo(X + W * 0.64, Y); g.lineTo(X + W * 0.98, Y + H * 0.13); g.lineTo(X + W * 0.8, Y + H * 0.24); g.lineTo(X + W * 0.86, Y + L); g.lineTo(X + W * 0.14, Y + L); g.lineTo(X + W * 0.2, Y + H * 0.24); g.lineTo(X + W * 0.02, Y + H * 0.13); g.closePath(); g.fill(); if (rng() < 0.6) { g.save(); g.clip(); g.fillStyle = pick(['rgba(255,235,170,.8)', 'rgba(15,20,45,.55)', 'rgba(255,255,255,.6)']); for (let a = 0; a < 5; a++) for (let b = 0; b < 9; b++) { g.beginPath(); g.arc(X + W * (a + (b % 2 ? 0.75 : 0.25)) / 5, Y + H * (b + 0.5) / 9, W * 0.055, 0, 7); g.fill(); } g.restore(); } g.fillStyle = lin(X, 0, X + W, 0, [[0, 'rgba(0,0,0,.5)'], [0.3, 'rgba(255,255,255,.1)'], [0.6, 'rgba(0,0,0,.12)'], [1, 'rgba(0,0,0,.5)']]); g.fillRect(X + W * 0.1, Y, W * 0.8, L); } };
  const low = y + h, R4 = k => [0.27, 0.49, 0.71].forEach(q => shelf(y + h * q, h * 0.21, run(k)));
  if (th === 'cloth') { hang(y + h * 0.1, h * 0.56, 5); shelf(y + h * 0.9, h * 0.22, run(['fold'])); }
  else if (th === 'hang') { hang(y + h * 0.1, h * 0.58, 7); }
  else if (th === 'books') R4(['book']);
  else if (th === 'bread') { [0.3, 0.5, 0.7].forEach(q => shelf(y + h * q, h * 0.17, run(['loaf']))); }
  else if (th === 'pharma') R4(['pack', 'pack', 'bottle']);
  else if (th === 'phone') { for (let i = 0; i < 6; i++) { const W = w / 3 - 8 * s, X = x + 5 * s + (i % 3) * (w / 3), Y = y + h * (0.08 + (i / 3 | 0) * 0.33), H = h * 0.28; box(X, Y, W, H, pick(['#e9ecef', '#1d2f52', '#c8202b', '#f0a51e', '#0e7c6b'])); box(X + W * 0.34, Y + H * 0.16, W * 0.32, H * 0.62, '#101418'); g.fillStyle = lin(X, Y, X + W, Y + H, [[0, '#7fc4ff'], [1, '#5a3fae']]); g.fillRect(X + W * 0.37, Y + H * 0.2, W * 0.26, H * 0.52); box(X + W * 0.14, Y + H * 0.85, W * 0.72, H * 0.07, 'rgba(255,255,255,.75)'); } }
  else if (th === 'hair') { for (let i = 0; i < 2; i++) { const W = w * 0.36, X = x + w * (0.09 + i * 0.46), Y = y + h * 0.1, H = h * 0.42; box(X - 2 * s, Y - 2 * s, W + 4 * s, H + 4 * s, '#d8b25a'); g.fillStyle = lin(X, Y, X + W, Y + H, [[0, '#cfe0e6'], [0.5, '#8fa9b3'], [1, '#5d747e']]); g.fillRect(X, Y, W, H); } shelf(y + h * 0.74, h * 0.17, run(['bottle', 'can', 'bottle'])); for (let i = 0; i < 2; i++) { const X = x + w * (0.16 + i * 0.46), W = w * 0.22, Y = y + h * 0.66; box(X + W * 0.42, Y + h * 0.2, W * 0.16, h * 0.14, '#8d9296'); box(X, Y + h * 0.16, W, h * 0.07, '#3a1d22'); box(X + W * 0.06, Y - h * 0.06, W * 0.88, h * 0.24, '#7a2230'); vol(X + W * 0.06, Y - h * 0.06, W * 0.88, h * 0.24); } }
  else if (th === 'resto') { box(x + w * 0.56, y + h * 0.1, w * 0.36, h * 0.3, '#20362c'); g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 6; i++) g.fillRect(x + w * 0.6, y + h * (0.14 + i * 0.04), w * (0.12 + rng() * 0.14), 1.4 * s); shelf(y + h * 0.34, h * 0.2, (X, Y, H, e) => X > x + w * 0.45 ? e : run(['bottle', 'can'])(X, Y, H, x + w * 0.48)); for (let i = 0; i < 3; i++) { const X = x + w * (0.06 + i * 0.32), W = w * 0.25, Y = y + h * 0.68; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X - 2 * s, Y + 10 * s, W + 4 * s, h * 0.2); box(X, Y, W, 5 * s, pick(['#b8402f', '#2f5f93', '#d9a62e'])); box(X, Y + 5 * s, W, 9 * s, 'rgba(255,255,255,.28)'); box(X + W * 0.46, Y + 14 * s, 3 * s, h * 0.2, '#4a3524'); } }
  else R4(th === 'hard' ? ['can', 'pack', 'can'] : ['bottle', 'can', 'pack', 'pack', 'bottle']);
  if (th === 'alim' || th === 'hard') for (let i = 0; i < 4; i++) { const W = 24 * s, X = x + w * 0.5 + i * W * 0.95, H = (24 + rng() * 8) * s; g.fillStyle = lin(X, 0, X + W, 0, [[0, '#8d7d63'], [0.35, '#e6dcc3'], [1, '#6f614b']]); g.beginPath(); g.moveTo(X + 1, low); g.quadraticCurveTo(X - 1.5 * s, low - H * 0.6, X + 3 * s, low - H); g.lineTo(X + W - 3 * s, low - H); g.quadraticCurveTo(X + W + 1.5 * s, low - H * 0.6, X + W - 1, low); g.fill(); g.fillStyle = pick(['#f3efe2', '#c98a3a', '#7a4a2a', '#e2c48a']); g.beginPath(); g.ellipse(X + W / 2, low - H, W * 0.38, 3.6 * s, 0, 0, 7); g.fill(); g.fillStyle = pick(['rgba(178,48,38,.75)', 'rgba(40,86,150,.75)', 'rgba(40,120,70,.75)']); g.fillRect(X + W * 0.24, low - H * 0.62, W * 0.5, H * 0.26); }
  if (th !== 'resto') { const W = w * (th === 'cloth' || th === 'hang' || th === 'hair' ? 0 : 0.46), Y = low - h * 0.25; if (W) { box(x + 4 * s, Y, W, 4 * s, '#b48a58'); g.fillStyle = lin(0, Y, 0, low, [[0, '#7d5a36'], [1, '#3c2a19']]); g.fillRect(x + 6 * s, Y + 4 * s, W - 4 * s, h * 0.25); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = s; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x + 6 * s + i * W / 5, Y + 4 * s); g.lineTo(x + 6 * s + i * W / 5, low); g.stroke(); } } }
  g.fillStyle = lin(x, 0, x + w, 0, [[0, 'rgba(0,0,0,.6)'], [0.12, 'rgba(0,0,0,.05)'], [0.88, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.6)']]); g.fillRect(x, y, w, h); g.fillStyle = lin(0, y, 0, y + h, [[0, 'rgba(0,0,0,.45)'], [0.16, 'rgba(0,0,0,.06)'], [0.7, 'rgba(0,0,0,.1)'], [1, 'rgba(0,0,0,.42)']]); g.fillRect(x, y, w, h);
  g.restore();
}

export function shopTex(color, names, rng, res = 1024) {
  const W = res, H = res / 4, s = H / 256, [cv, g] = mk(W, H), [ec, e] = mk(W / 2, H / 2), [hc, h] = mk(512, 128), HS = 512 / W, [rc, rg] = mk(W / 2, H / 2), layout = [];
  rg.fillStyle = 'rgb(0,232,0)'; rg.fillRect(0, 0, W / 2, H / 2); const rec = (x, y, w, hh, ro, me, deep = 255) => { rg.fillStyle = `rgb(${deep},${ro * 255 | 0},${me * 255 | 0})`; rg.fillRect(x / 2, y / 2, w / 2, hh / 2); };
  const R = (x, y, w, hh, fill, hv) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, hh); } if (hv !== undefined) { h.fillStyle = GREY(hv); h.fillRect(x * HS, y * HS, Math.max(1, w * HS), Math.max(1, hh * HS)); } };
  g.fillStyle = shade(color, 0.94); g.fillRect(0, 0, W, H); h.fillStyle = GREY(128); h.fillRect(0, 0, 512, 128); e.fillStyle = '#000'; e.fillRect(0, 0, W / 2, H / 2); weather(g, W, H, rng, 0.5);
  const cols = ['#b3261e', '#1f5fa8', '#1d7a46', '#d98a00', '#6a2c91', '#0d6f73', '#222', '#f2efe6', '#e8c21c'];
  const glow = (X, Y, W2, H2, a) => { e.globalAlpha = a; e.drawImage(cv, X, Y, W2, H2, X / 2, Y / 2, W2 / 2, H2 / 2); e.globalCompositeOperation = 'multiply'; e.globalAlpha = 1; e.fillStyle = '#ffd994'; e.fillRect(X / 2, Y / 2, W2 / 2, H2 / 2); e.globalCompositeOperation = 'source-over'; }; // la nuit, l'intérieur éclairé garde ses détails
  for (let i = 0; i < 4; i++) {
    const x = i * W / 4, C = W / 4, c = cols[rng() * cols.length | 0], light = c === '#f2efe6' || c === '#e8c21c', name = names[rng() * names.length | 0], k = rng();
    R(x + 6 * s, 8 * s, C - 12 * s, 54 * s, c, 150); g.strokeStyle = light ? '#b3261e' : 'rgba(255,255,255,0.7)'; g.lineWidth = 2 * s; g.strokeRect(x + 10 * s, 12 * s, C - 20 * s, 46 * s);
    g.fillStyle = light ? '#7a1f17' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 27 * s; g.font = `bold ${fs}px Arial`; while (g.measureText(name).width > C - 30 * s && fs > 8) { fs--; g.font = `bold ${fs}px Arial`; } g.fillText(name, x + C / 2, 36 * s);
    e.fillStyle = 'rgba(255,255,255,0.22)'; e.fillRect((x + 6 * s) / 2, 4 * s, (C - 12 * s) / 2, 27 * s);
    R(x + 4 * s, 64 * s, C - 8 * s, 7 * s, 'rgba(0,0,0,0.22)', 190); // ombre de l'auvent
    const y0 = 76 * s, hh = H - y0 - 6 * s; layout.push({ t: k < 0.3 ? 'closed' : k < 0.72 ? 'open' : 'glass', c }); if (k < 0.3) rec(x + 12 * s, y0, C - 24 * s, hh, 0.45, 0.5); else if (k < 0.72) rec(x + 12 * s, y0, C - 24 * s, hh, 0.85, 0); else { rec(x + 12 * s, y0, C * 0.56, hh * 0.86, 0.06, 0.5); rec(x + C * 0.66, y0, C * 0.28, hh, 0.06, 0.5); }
    if (k < 0.3) { const sc = ['#8d9499', '#5f7d96', '#7d8a70', '#9a8f80'][rng() * 4 | 0]; R(x + 12 * s, y0, C - 24 * s, hh, sc, 118); g.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = y0 + 4 * s; y < y0 + hh; y += 7 * s) g.fillRect(x + 12 * s, y, C - 24 * s, 1.6 * s); h.fillStyle = GREY(104); for (let y = y0 + 4 * s; y < y0 + hh; y += 7 * s) h.fillRect((x + 12 * s) * HS, y * HS, (C - 24 * s) * HS, 1); R(x + C / 2 - 8 * s, y0 + hh - 16 * s, 16 * s, 9 * s, '#c9c9c0', 160); }
    else if (k < 0.72) { R(x + 12 * s, y0, C - 24 * s, hh, null, 62); interior(g, x + 12 * s, y0, C - 24 * s, hh, themeOf(name), rng, s); glow(x + 12 * s, y0, C - 24 * s, hh, 0.95); }
    else { const th = themeOf(name), pane = (X, Y, W2, H2) => { interior(g, X, Y, W2, H2, th, rng, s); glow(X, Y, W2, H2, 0.8); g.save(); g.beginPath(); g.rect(X, Y, W2, H2); g.clip(); const q = g.createLinearGradient(X, Y, X + W2 * 0.8, Y + H2); q.addColorStop(0, 'rgba(170,205,230,.5)'); q.addColorStop(0.32, 'rgba(120,160,190,.22)'); q.addColorStop(0.34, 'rgba(120,160,190,.08)'); q.addColorStop(0.62, 'rgba(120,160,190,.05)'); q.addColorStop(0.64, 'rgba(150,185,210,.2)'); q.addColorStop(1, 'rgba(40,60,80,.25)'); g.fillStyle = q; g.fillRect(X, Y, W2, H2); g.restore(); g.strokeStyle = '#d8d8d2'; g.lineWidth = 3 * s; g.strokeRect(X, Y, W2, H2); };
      R(x + 12 * s, y0, C * 0.56, hh * 0.86, null, 76); R(x + C * 0.66, y0, C * 0.28, hh, null, 80); pane(x + 12 * s, y0, C * 0.56, hh * 0.86); pane(x + C * 0.66, y0, C * 0.28, hh); R(x + C * 0.68, y0 + hh * 0.5, 3 * s, 22 * s, '#c9b26a', 170); }
    R(x, 0, 3 * s, H, shade(color, 0.8), 150);
  }
  const gr = g.createLinearGradient(0, H * 0.72, 0, H); gr.addColorStop(0, 'rgba(150,90,50,0)'); gr.addColorStop(1, 'rgba(140,82,46,0.4)'); g.fillStyle = gr; g.fillRect(0, H * 0.72, W, H * 0.28);
  return { map: tex(cv, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping), emap: tex(ec, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping), nmap: normalMap(hc, 2.2), rmap: tex(rc, false, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping), layout };
}

// mur de clôture : 12,8 m de long sur 2,4 m de haut, avec un portail
export function wallTex(kind, rng, french = true) {
  const W = 1024, H = 192, [cv, g] = mk(W, H), [hc, h] = mk(512, 96), HS = 0.5;
  const base = kind === 'block' ? '#a49d93' : kind === 'ochre' ? '#d2a36a' : kind === 'green' ? '#a9bfa0' : '#e6dcc4';
  const R = (x, y, w, hh, fill, hv) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, hh); } if (hv !== undefined) { h.fillStyle = GREY(hv); h.fillRect(x * HS, y * HS, Math.max(1, w * HS), Math.max(1, hh * HS)); } };
  g.fillStyle = base; g.fillRect(0, 0, W, H); h.fillStyle = GREY(128); h.fillRect(0, 0, 512, 96);
  if (kind === 'block') { const k = hc.width / W; g.fillStyle = '#8f887d'; g.fillRect(0, 0, W, H); h.fillStyle = GREY(119); h.fillRect(0, 0, hc.width, hc.height); for (let y = 0, r = 0; y < H; y += 16, r++) for (let x = -(r % 2) * 16; x < W; x += 32) { g.fillStyle = shade(base, 0.86 + rng() * 0.24); g.fillRect(x + 0.6, y + 0.6, 30.8, 14.8); h.fillStyle = GREY(126 + rng() * 5 | 0); h.fillRect((x + 0.6) * k, (y + 0.6) * k, 30.8 * k, 14.8 * k); } }
  weather(g, W, H, rng, 0.8);
  R(0, 0, W, 12, shade(base, 0.82), 190); for (let x = 0; x < W; x += 256) R(x, 0, 22, H, shade(base, 1.06), 165);
  for (let i = 0; i < 9; i++) streak(g, rng() * W, 12, 6 + rng() * 14, 40 + rng() * 90, 0.2);
  const gc = ['#1f4f8a', '#2f6b4a', '#7a2f25', '#3a3f45', '#6a4a20'][rng() * 5 | 0], gx = 380, gw = 250; R(gx - 10, 0, gw + 20, H, shade(base, 1.08), 175); R(gx, 22, gw, H - 22, gc, 112);
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2.5; g.strokeRect(gx + 8, 30, gw / 2 - 12, H - 40); g.strokeRect(gx + gw / 2 + 4, 30, gw / 2 - 12, H - 40); g.fillStyle = 'rgba(255,255,255,0.14)'; for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(gx + gw / 4 + i * gw / 2, 62 + j * 46, 14, 0, 7); g.fill(); } R(gx + gw / 2 - 2, 22, 4, H - 22, 'rgba(0,0,0,0.5)', 90);
  if (rng() < 0.6 && french) { g.save(); g.fillStyle = 'rgba(30,30,30,0.72)'; g.font = 'bold 21px Arial'; g.textAlign = 'center'; const tx = ['DÉFENSE D’URINER', 'DÉFENSE D’AFFICHER', 'ATTENTION ÉCOLE', 'À VENDRE', 'DIEU EST AMOUR'][rng() * 5 | 0]; g.fillText(tx, 800, 84); if (tx.startsWith('DÉFENSE D’U')) { g.font = 'bold 16px Arial'; g.fillText('AMENDE 5000 F', 800, 108); } g.restore(); }
  const gr = g.createLinearGradient(0, H * 0.6, 0, H); gr.addColorStop(0, 'rgba(150,90,50,0)'); gr.addColorStop(1, 'rgba(140,82,46,0.5)'); g.fillStyle = gr; g.fillRect(0, H * 0.6, W, H * 0.4);
  return { map: tex(cv, true, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping), nmap: normalMap(hc, 2.2) };
}

// feuillage : amas de feuilles sur fond transparent
export function leafTex(kind = 'mango') {
  const [cv, g] = mk(256, 256), cols = kind === 'flame' ? ['#2f6a2a', '#3f7d30', '#d9421c', '#f06a1c', '#c8321a'] : kind === 'neem' ? ['#4f8a34', '#5f9a3c', '#3f7a2c', '#6aa544'] : ['#1f4f20', '#2a5f27', '#356f2c', '#244f22'];
  let a = 12345; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < 420; i++) { const ang = rnd() * 6.283, r = Math.pow(rnd(), 0.6) * 112, x = 128 + Math.cos(ang) * r, y = 128 + Math.sin(ang) * r; g.fillStyle = cols[rnd() * cols.length | 0]; g.beginPath(); g.ellipse(x, y, 7 + rnd() * 9, 3 + rnd() * 4, rnd() * 3.14, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
