// Bruit de moteur : chaque explosion est calculée (échappement, cylindres un peu inégaux), en trois régimes que l'on mélange, avec de vraies vitesses.
const K = { // c cylindres, f résonances de l'échappement, a amortissement, n souffle, r régimes enregistrés, idle/max, g vitesses (part de la vitesse maxi)
  moto: { c: 1, f: [172, 430], a: 62, n: 0.5, r: [1700, 4200, 7600], idle: 1450, max: 8600, g: [0.24, 0.42, 0.62, 0.82, 1.08], v: 0.95 },
  scooter: { c: 1, f: [235, 610], a: 80, n: 0.4, r: [2100, 4600, 7200], idle: 1800, max: 7600, cvt: 1, v: 0.75 },
  trike: { c: 1, f: [128, 330], a: 50, n: 0.55, r: [1500, 3400, 6000], idle: 1250, max: 6600, g: [0.28, 0.5, 0.76, 1.08], v: 1 },
  auto: { c: 4, f: [96, 245], a: 46, n: 0.3, r: [950, 2500, 5000], idle: 850, max: 5900, g: [0.22, 0.4, 0.6, 0.82, 1.1], v: 0.8 },
  diesel: { c: 4, f: [78, 1150], a: 40, n: 0.9, r: [800, 1700, 3200], idle: 780, max: 3700, g: [0.2, 0.37, 0.58, 0.8, 1.1], v: 1 },
  horsbord: { c: 2, f: [150, 520], a: 58, n: 0.45, r: [1100, 2800, 5000], idle: 950, max: 5600, cvt: 1, v: 0.9 },
  lourd: { c: 6, f: [52, 820], a: 30, n: 1, r: [620, 1250, 2300], idle: 600, max: 2500, g: [0.14, 0.26, 0.4, 0.57, 0.78, 1.08], v: 1.25 },
};
const TYPE = { moto: 'moto', scooter: 'scooter', trike: 'trike', suv: 'diesel', pickup: 'diesel', minibus: 'diesel', ambulance: 'diesel', bus: 'lourd', truck: 'lourd', pirogue: 'horsbord' }, BANK = {}, SR = 22050;
function boucle(ctx, k, R) { // une boucle parfaite d'environ une seconde
  const cyc = 120 / R, N = Math.max(4, Math.round(1.1 / cyc)), len = Math.round(N * cyc * SR), b = ctx.createBuffer(1, len, SR), d = b.getChannelData(0), P = Math.min(len, SR * 0.09 | 0), A = Array.from({ length: k.c }, () => 0.86 + Math.random() * 0.28), J = Array.from({ length: k.c }, () => (Math.random() - 0.5) * 0.035); let lp = 0;
  for (let n = 0; n < N; n++) for (let j = 0; j < k.c; j++) { const i0 = ((n + (j + J[j]) / k.c) * cyc * SR + len) | 0, a = A[j] * (0.92 + Math.random() * 0.16), w0 = 2 * Math.PI * k.f[0] / SR, w1 = 2 * Math.PI * k.f[1] / SR, e0 = Math.exp(-k.a / SR), e1 = Math.exp(-k.a * 2.6 / SR), e2 = Math.exp(-k.a * 7 / SR); let x0 = a, x1 = a * 0.5, x2 = a * k.n; for (let i = 0; i < P; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.45; d[(i0 + i) % len] += x0 * Math.sin(w0 * i) + x1 * Math.sin(w1 * i + 0.6) + x2 * lp; x0 *= e0; x1 *= e1; x2 *= e2; } }
  let m = 0; for (let i = 0; i < len; i++) m += d[i] * d[i]; m = 0.26 / Math.sqrt(m / len); for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * m * 1.25); return b;
}
const bank = (ctx, id) => BANK[id] || (BANK[id] = K[id].r.map(R => boucle(ctx, K[id], R)));

export class Voix { // un moteur qui sonne
  constructor(ctx, out) { this.ctx = ctx; this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.g = ctx.createGain(); this.g.gain.value = 0; this.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); this.lp.connect(this.g).connect(this.pan).connect(out); this.S = []; this.id = null; this.rpm = 900; this.gear = 0; this.th = 0; this.cut = 0; }
  set(type) { const id = TYPE[type] || 'auto'; if (id === this.id) return; for (const s of this.S) { s.s.stop(); s.s.disconnect(); s.g.disconnect(); } this.id = id; this.k = K[id]; this.S = bank(this.ctx, id).map((b, i) => { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.lp); s.start(0, Math.random() * b.duration); return { s, g, R: this.k.r[i] }; }); this.rpm = this.k.idle; this.gear = 0; }
  // vitesse (m/s), vitesse maxi, gaz 0..1
  regime(sv, vm, acc, dt) {
    const k = this.k; this.cut = Math.max(0, this.cut - dt); let t;
    if (k.cvt) t = k.idle + (k.max - k.idle) * Math.min(0.86, 0.12 * acc + Math.min(1, sv / (vm * 0.3)) * (0.42 + 0.3 * acc) + sv / vm * 0.16);
    else { const G = k.g, L = G.length - 1; if (sv > G[this.gear] * vm * (acc > 0.1 ? 0.95 : 0.7) && this.gear < L) { this.gear++; this.cut = 0.17; } else if (this.gear && sv < G[this.gear - 1] * vm * (acc > 0.1 ? 0.7 : 0.52)) { this.gear--; this.cut = 0.1; } t = k.idle + (k.max - k.idle) * Math.max(0, sv / (G[this.gear] * vm)) * 0.96; if (!this.gear) t = Math.max(t, k.idle + acc * (k.max - k.idle) * 0.3); }
    const th = this.cut ? 0 : acc; this.th += (th - this.th) * Math.min(1, dt * (th > this.th ? 9 : 6)); this.rpm += (t - this.rpm) * Math.min(1, dt * (this.cut ? 14 : 9)); return this.rpm;
  }
  joue(vol, rate = 1, pan = 0) {
    const t = this.ctx.currentTime, k = this.k, r = Math.max(k.r[0] * 0.55, this.rpm) * rate, l = Math.log(r), S = this.S; if (!k) return;
    for (let i = 0; i < S.length; i++) { const c = Math.log(S[i].R), a = i ? Math.log(S[i - 1].R) : -1e9, b = i < 2 ? Math.log(S[i + 1].R) : 1e9; let w = l < c ? (i ? Math.max(0, (l - a) / (c - a)) : 1) : i < 2 ? Math.max(0, 1 - (l - c) / (b - c)) : 1; w = Math.sin(w * Math.PI / 2); S[i].g.gain.setTargetAtTime(w, t, 0.03); S[i].s.playbackRate.setTargetAtTime(Math.min(2.4, Math.max(0.4, r / S[i].R)), t, 0.03); }
    this.lp.frequency.setTargetAtTime(420 + (this.rpm / k.max) * 1900 + this.th * 3200, t, 0.05); this.g.gain.setTargetAtTime(vol * k.v * (0.42 + 0.58 * this.th), t, 0.06); if (this.pan.pan) this.pan.pan.setTargetAtTime(pan, t, 0.08);
  }
  muet() { this.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); }
}

export class Moteur { // le véhicule du joueur, celui qui passe le plus près, la route, le vent et les pneus
  constructor(ctx, out) {
    this.ctx = ctx; this.moi = new Voix(ctx, out); this.eux = [new Voix(ctx, out), new Voix(ctx, out)]; const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const f = (type, fr, q) => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = fr; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(out); s.start(0, Math.random()); return { l, g }; };
    this.sol = f('lowpass', 260, 0.3); this.grav = f('bandpass', 950, 0.7); this.vent = f('bandpass', 620, 0.35); this.cri = f('bandpass', 1050, 7); this.eau = f('highpass', 3000, 0.3);
  }
  // j : véhicule du joueur (ou null) ; autres : véhicules qui roulent ; cam : caméra
  update(dt, j, acc, autres, cam, on, wet) {
    const t = this.ctx.currentTime, G = (n, v, c = 0.08) => n.g.gain.setTargetAtTime(on ? v : 0, t, c), q = cam.matrixWorld.elements;
    if (j && on) { const sv = Math.abs(j.speed), dry = j.owned && j.fuel <= 0 || j.panne; this.moi.set(j.type); this.moi.regime(sv, j.maxSpeed, dry ? 0 : Math.max(0, acc) || (acc < 0 && j.speed < 0.3 ? 0.4 : 0), dt); if (dry) this.moi.muet(); else this.moi.joue(j.isMoto ? 0.23 : 0.2);
      if (j.mer) { const s = Math.min(1, sv / 9); G(this.sol, 0.03 + s * 0.1); G(this.grav, 0); G(this.cri, 0); G(this.eau, 0.012 + s * s * 0.06, 0.2); this.vent.l.frequency.setTargetAtTime(520 + sv * 40, t, 0.2); G(this.vent, 0.02 + s * s * 0.05, 0.3); return this.passent(dt, j, autres, q, on); }
      const g = j.ground, s = Math.min(1, sv / 18); G(this.sol, s * (g ? 0.2 : 0.1)); G(this.grav, g ? s * 0.1 : 0); this.vent.l.frequency.setTargetAtTime(420 + sv * 34, t, 0.2); G(this.vent, s * s * (j.isMoto ? 0.11 : 0.03), 0.3); const sk = !g && wet < 0.4 ? Math.min(1, Math.max(0, j.slip - 1.7) / 4) + (j.stop && sv > 5 && Math.abs(j.accX) > 10 ? 0.35 : 0) : 0; this.cri.l.frequency.setTargetAtTime(880 + sv * 18 + Math.sin(t * 31) * 45, t, 0.04); G(this.cri, sk * 0.32, 0.04); G(this.eau, wet * s * 0.07, 0.2);
    } else { this.moi.muet(); for (const n of [this.sol, this.grav, this.vent, this.cri, this.eau]) G(n, 0); }
    this.passent(dt, j, autres, q, on);
  }
  passent(dt, j, autres, q, on) { // les deux véhicules qui passent le plus près
    this.pt = (this.pt || 0) - dt; if (this.pt <= 0) { this.pt = 0.4; const L = autres.filter(v => v !== j && v.pos && Math.abs(v.speed) > 0.6).map(v => [v, Math.hypot(v.pos.x - q[12], v.pos.z - q[14])]).filter(e => e[1] < 34).sort((a, b) => a[1] - b[1]).slice(0, 2).map(e => e[0]); this.eux.forEach((e, i) => { if (e.v && !L.includes(e.v)) { e.v = null; e.muet(); e.w = 0.3; } }); for (const v of L) if (!this.eux.some(e => e.v === v)) { const e = this.eux.find(x => !x.v && !(x.w > 0)); if (e) { e.v = v; e.d = 0; } } }
    for (const e of this.eux) { if (e.w > 0) e.w -= dt; const v = e.v; if (!v) continue; if (!on) { e.muet(); continue; } const dx = v.pos.x - q[12], dz = v.pos.z - q[14], d = Math.hypot(dx, dz) || 1, vr = e.d ? (d - e.d) / Math.max(dt, 0.001) : 0; e.d = d; e.dop = (e.dop || 1) + (340 / (340 + Math.max(-25, Math.min(25, vr))) - (e.dop || 1)) * 0.2; e.set(v.type); e.regime(Math.abs(v.speed), v.maxSpeed || 14, v.stop ? 0 : 0.55, dt); e.joue(0.2 / (1 + d * d / 42), e.dop, Math.max(-0.85, Math.min(0.85, (dx * q[0] + dz * q[2]) / d))); }
  }
}
