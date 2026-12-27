// Un petit chœur de synthèse : quatre pupitres (soprano, alto, ténor, basse), plusieurs chanteurs par pupitre,
// de vraies voyelles (formants), un vibrato propre à chacun et l'écho d'une église.
const VOY = { // premières résonances de la bouche : femmes, hommes
  a: [[850, 1220, 2850], [700, 1130, 2600]], e: [[560, 2050, 2900], [500, 1800, 2520]], i: [[330, 2650, 3250], [290, 2200, 2900]], o: [[480, 880, 2800], [430, 800, 2500]], u: [[370, 800, 2700], [320, 740, 2350]],
};
const hz = m => 440 * 2 ** ((m - 69) / 12);

// quelle voyelle s'entend dans une syllabe ?
export function voyelle(s) {
  s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (/oi/.test(s)) return 'a'; if (/ou|oo|eu/.test(s)) return 'u'; if (/au|eau|o/.test(s)) return 'o'; if (/ai|ei|ain|ea/.test(s)) return 'e'; if (/a|en\b|en[tc]/.test(s)) return 'a'; if (/i|y|ee/.test(s)) return 'i'; if (/u/.test(s)) return 'u'; return 'e';
}

export class Chorale {
  constructor(ctx, out, o = {}) {
    this.ctx = ctx; const t = ctx.currentTime, n = o.leger ? 2 : 3, sum = this.sum = ctx.createGain(); sum.gain.value = 0; const doux = ctx.createBiquadFilter(); doux.type = 'lowpass'; doux.frequency.value = 5200; const sec = ctx.createGain(); sec.gain.value = 0.98; sum.connect(doux); doux.connect(sec).connect(out);
    // écho d'église : bruit qui s'éteint, de plus en plus sourd
    const sr = ctx.sampleRate, D = o.leger ? 1.5 : 2.6, N = sr * D | 0, ir = ctx.createBuffer(o.leger ? 1 : 2, N, sr); for (let c = 0; c < ir.numberOfChannels; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < N; i++) { const u = i / N, k = 0.55 * (1 - u) + 0.06; y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * (1 - u) ** 2.6 * (i < sr * 0.018 ? i / (sr * 0.018) : 1); } }
    const rev = ctx.createConvolver(), rg = ctx.createGain(); rev.buffer = ir; rg.gain.value = 1.2; doux.connect(rev).connect(rg).connect(out); this.rg = rg;
    this.g = [0, 1].map(k => { const e = ctx.createGain(), F = [0, 1, 2].map(i => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = VOY.a[k][i]; f.Q.value = [6.5, 8, 9][i]; g.gain.value = [1, 0.62, 0.3][i]; e.connect(f).connect(g).connect(sum); return f; }), b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'lowpass'; b.frequency.value = k ? 260 : 420; bg.gain.value = 0.16; e.connect(b).connect(bg).connect(sum); return { e, F }; });
    this.v = [0, 1, 2, 3].map(i => { const k = i > 1 ? 1 : 0, os = [], vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.9 + i * 0.23; vg.gain.value = 0; vib.connect(vg); vib.start(t); for (let j = 0; j < n; j++) { const q = ctx.createOscillator(), a = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; q.type = 'sawtooth'; q.detune.value = [-9, 6, 15][j] + (Math.random() - 0.5) * 5; q.frequency.value = hz([69, 64, 60, 52][i]); a.gain.value = [1, 0.8, 0.72, 0.92][i] / n * 0.55; vg.connect(q.detune); q.connect(a); if (p) { p.pan.value = 0; } a.connect(this.g[k].e); q.start(t); os.push(q); } return { os, vib, vg }; });
  }
  // un accord tenu : notes MIDI de haut en bas, durée, force, voyelle, et l'accord de passage du milieu de la note
  chante(A, d, force = 0.5, v = 'a', A2 = null) {
    const t = this.ctx.currentTime + 0.012, e = this.sum.gain; A.forEach((m, i) => { const V = this.v[i]; for (const o of V.os) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(hz(m), t, 0.016 + i * 0.004); if (A2 && A2[i] !== m) o.frequency.setTargetAtTime(hz(A2[i]), t + d / 2, 0.024); } V.vg.gain.cancelScheduledValues(t); V.vg.gain.setTargetAtTime(2, t, 0.03); V.vg.gain.setTargetAtTime(17 - i * 2, t + 0.28, 0.25); });
    for (const k of [0, 1]) this.g[k].F.forEach((f, i) => { f.frequency.cancelScheduledValues(t); f.frequency.setTargetAtTime(VOY[v][k][i], t, 0.035); }); e.cancelScheduledValues(t); e.setTargetAtTime(force, t, 0.045); if (d > 0.9) e.setTargetAtTime(force * 1.12, t + 0.3, 0.35); e.setTargetAtTime(force * 0.34, t + Math.max(0.12, d - 0.1), 0.05); this.force = force; this.fin_ = t + d;
  }
  // le joueur chante juste : tout le chœur s'ouvre
  ouvre(k) { const t = this.ctx.currentTime, e = this.sum.gain, r = this.fin_ - t; if (r < 0.08) return; e.cancelScheduledValues(t); e.setTargetAtTime(k, t, 0.03); e.setTargetAtTime(k * 0.34, t + Math.max(0.05, r - 0.1), 0.05); }
  tait(d = 0.25) { const t = this.ctx.currentTime, e = this.sum.gain; e.cancelScheduledValues(t); e.setTargetAtTime(0, t, d / 3); }
  ferme() { if (this.clos) return; this.clos = true; this.tait(0.3); const t = this.ctx.currentTime + 3.2; for (const V of this.v) { for (const o of V.os) o.stop(t); V.vib.stop(t); } setTimeout(() => { try { this.rg.disconnect(); this.sum.disconnect(); } catch (e) { /* déjà fait */ } }, 3600); }
}
