// Carte de lumière de la ville : à partir de la hauteur du bâti, on calcule l'ombre des immeubles à toute distance,
// la part de ciel visible dans chaque rue, le sol ensoleillé (rebond) et, la nuit, la lumière de chaque lampadaire et de chaque boutique.
import * as THREE from 'three';
import { passMat, runPass, target } from './atmos.js';
import { Z, NEUTRAL, DARK } from './shading.js';

const V = v => ({ value: v }), TX = { high: 2, medium: 3.6, low: 5 };
const fan = (p, tri, h, P, H) => { for (const t of tri) for (const i of t) { P.push(p[i * 2], p[i * 2 + 1]); H.push(h); } };

export class CityLight {
  constructor(r, w, q) {
    this.r = r; this.w = w; this.q0 = q; const m = 30, e = w.ext, tx = this.tx = TX[q], x0 = e.x0 - m, z0 = e.z0 - m, W = Math.min(4096, Math.ceil((e.x1 + m - x0) / tx)), H = Math.min(4096, Math.ceil((e.z1 + m - z0) / tx)); this.W = W; this.H = H; this.org = new THREE.Vector4(x0, z0, 1 / (W * tx), 1 / (H * tx));
    const RG = { format: THREE.RGFormat }, hm = target(W, H, { ...RG, samples: q === 'low' ? 0 : 4 }); this.st = target(W, H, { type: THREE.HalfFloatType }); this.s = [target(W, H, { format: THREE.RedFormat }), target(W, H, { format: THREE.RedFormat })]; const w4 = Math.ceil(W / 4), h4 = Math.ceil(H / 4); this.l = [target(w4, h4, { format: THREE.RedFormat }), target(w4, h4, { format: THREE.RedFormat })];
    this.t1 = target(W, H); this.t2 = target(W, H); this.rasterize(hm); const px = V(new THREE.Vector2(1 / W, 1 / H));
    // part de ciel visible depuis le sol (ou le toit) : horizon dans 16 directions
    const vis = passMat(`varying vec2 vUv; uniform sampler2D tH; uniform vec2 px; void main(){ vec2 h=texture2D(tH,vUv).rg; float v=0.; for(int i=0;i<16;i++){ float a=(float(i)+.5)*.3926991; vec2 d=vec2(cos(a),sin(a))*px; float t=0.,s=1.1; for(int j=0;j<11;j++){ vec2 g=texture2D(tH,vUv+d*s).rg; t=max(t,(max(g.r,g.g*.55)-h.r)/(s*TX)); s*=1.42; } v+=1./(1.+t*t); } gl_FragColor=vec4(h.r,v/16.,h.g,1.); }`, { tH: V(hm.texture), px }, { TX: tx.toFixed(2) }); runPass(r, vis, this.st); vis.dispose(); hm.dispose();
    this.mI = passMat('varying vec2 vUv; uniform sampler2D tH; void main(){ vec4 h=texture2D(tH,vUv); gl_FragColor=vec4(max(h.r,h.b),0.,0.,1.); }', { tH: V(this.st.texture) });
    this.mD = passMat('varying vec2 vUv; uniform sampler2D tS; uniform vec3 d; void main(){ gl_FragColor=vec4(max(texture2D(tS,vUv).r,texture2D(tS,vUv+d.xy).r-d.z),0.,0.,1.); }', { tS: V(null), d: V(new THREE.Vector3()) });
    this.mL = passMat('varying vec2 vUv; uniform sampler2D tS,tH; uniform vec2 px; void main(){ float s=0.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(mod(float(i),2.),floor(float(i)*.5))*2.-1.)*px; vec4 h=texture2D(tH,u); s+=(1.-smoothstep(.2,1.1,texture2D(tS,u).r-h.r))*(1.-smoothstep(.4,2.,h.r)); } gl_FragColor=vec4(s*.25,0.,0.,1.); }', { tS: V(null), tH: V(this.st.texture), px });
    this.mB = passMat('varying vec2 vUv; uniform sampler2D tS; uniform vec2 d; void main(){ float s=0.,w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)*.16); s+=k*texture2D(tS,vUv+d*float(i)).r; w+=k; } gl_FragColor=vec4(s/w,0.,0.,1.); }', { tS: V(null), d: V(new THREE.Vector2()) });
    this.mC = passMat('varying vec2 vUv; uniform sampler2D tS,tH,tL; void main(){ vec4 h=texture2D(tH,vUv); gl_FragColor=vec4(texture2D(tS,vUv).r,h.g,texture2D(tL,vUv).r,1.); }', { tS: V(null), tH: V(this.st.texture), tL: V(null) });
    this.lampsMap(); this.dir = new THREE.Vector3(9, 9, 9); this.job = null; this.steps = Math.ceil(Math.log2(520 / tx));
    let a = 0, h = 0; for (const b of w.bInfo) { a += b.ar; h += b.ar * b.h; } this.mean = Math.max(6, h / Math.max(1, a) * 1.15);
  }
  // hauteur du bâti et des arbres vue du dessus
  rasterize(rt) {
    const w = this.w, P = [], H = [], T = [], r = this.r, S = THREE.ShapeUtils;
    for (const b of w.bInfo.concat(w.stade.ombres || [])) { const p = b.p; if (!p) continue; const c = []; for (let i = 0; i < p.length; i += 2) c.push(new THREE.Vector2(p[i], p[i + 1])); if (S.isClockWise(c)) { const n = c.length; for (let i = 0; i < n >> 1; i++) { const t = c[i]; c[i] = c[n - 1 - i]; c[n - 1 - i] = t; } } let tri; try { tri = S.triangulateShape(c, []); } catch { continue; } fan(c.flatMap(v => [v.x, v.y]), tri, b.h + 0.3, P, H); }
    const n0 = P.length / 2; const disc = (x, z, R, h) => { for (let k = 0; k < 7; k++) { const a = k / 7 * 6.2832, b = (k + 1) / 7 * 6.2832; P.push(x, z, x + Math.cos(a) * R, z + Math.sin(a) * R, x + Math.cos(b) * R, z + Math.sin(b) * R); H.push(h, h * 0.8, h * 0.8); } };
    for (const t of w.inst.tree) disc(t[0], t[2], 2.7 * (t[3] || 1), 5.6 * (t[3] || 1)); if (this.q0 === 'high') for (const t of w.inst.palm) disc(t[0] + 0.8, t[2], 2.2 * (t[3] || 1), 7.4 * (t[3] || 1));
    for (let i = 0; i < P.length / 2; i++) T.push(i < n0 ? 0 : 1);
    const g = new THREE.BufferGeometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 2)); g.setAttribute('h', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('k', new THREE.Float32BufferAttribute(T, 1));
    const mx = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, transparent: true }, uo = V(this.org);
    const m = new THREE.ShaderMaterial({ ...mx, uniforms: { o: uo }, vertexShader: 'attribute float h,k; uniform vec4 o; varying vec2 v; void main(){ v=vec2(h*(1.-k),h*k); gl_Position=vec4((position.xy-o.xy)*o.zw*2.-1.,0.,1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(v,0.,1.); }' });
    const sc = new THREE.Scene(), cam = new THREE.Camera(), me = new THREE.Mesh(g, m); me.frustumCulled = false; sc.add(me); const old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear; r.setClearColor(0, 0); r.autoClear = false; r.setRenderTarget(rt); r.clear(); r.render(sc, cam);
    // monuments modélisés : leur vraie silhouette
    const lm = (w.landmarkScenes || []); if (lm.length) {
      const mo = new THREE.ShaderMaterial({ ...mx, uniforms: { o: uo }, vertexShader: 'uniform vec4 o; varying vec2 v; void main(){ vec4 p=modelMatrix*vec4(position,1.); v=vec2(max(p.y,0.),0.); gl_Position=vec4((p.xz-o.xy)*o.zw*2.-1.,0.,1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(v,0.,1.); }' });
      for (const s of lm) { s.updateMatrixWorld(true); const fc = []; s.traverse(o => { if (o.isMesh) { fc.push([o, o.frustumCulled]); o.frustumCulled = false; } }); const par = s.parent, sc2 = new THREE.Scene(); sc2.overrideMaterial = mo; sc2.matrixWorldAutoUpdate = false; sc2.children = [s]; r.render(sc2, cam); sc2.children = []; s.parent = par; for (const [o, f] of fc) o.frustumCulled = f; } mo.dispose();
    }
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; g.dispose(); m.dispose();
  }
  // nappes de lumière de la nuit
  lampsMap() {
    const w = this.w, r = this.r, L = []; const add = (x, z, R, h, k, c) => L.push([x, z, R, h, k, c]);
    const sod = [1, 0.62, 0.3], led = [1, 0.9, 0.74], neon = [0.72, 0.9, 1], bulb = [1, 0.74, 0.44];
    w.inst.lamp.forEach((l, i) => add(l[0] - 2 * Math.cos(l[3]), l[2] + 2 * Math.sin(l[3]), 27, 6.8, 1.15, i % 7 === 3 ? led : sod));
    w.walls.forEach((b, i) => { const dx = (b.x1 - b.x2) / b.l, dz = (b.z1 - b.z2) / b.l, nx = -dz, nz = dx; if (b.shop && b.l > 3) { const n = Math.max(1, Math.round(b.l / 7)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; if ((i * 7 + k * 3) % 5 === 0) continue; add(b.x2 + (b.x1 - b.x2) * t + nx * 1.6, b.z2 + (b.z1 - b.z2) * t + nz * 1.6, 11, 2.4, 0.75, (i + k) % 3 === 0 ? neon : (i + k) % 3 === 1 ? led : bulb); } } else if (i % 9 === 0 && b.l > 5) add(b.x + nx * 1.1, b.z + nz * 1.1, 7.5, 2.2, 0.32, i % 2 ? bulb : neon); });
    for (const p of w.stade.w.projos || []) add(...p); for (const k in w.pois) { const p = w.pois[k]; if (p && p.x !== undefined) add(p.x, p.z, 24, 5.5, 0.55, bulb); } for (const p of w.rue.postes) if (!/sacs|bidons|jarres|char0|char1|pneus|filet|apatam/.test(p.k)) add(p.x + Math.sin(p.h) * 0.4, p.z + Math.cos(p.h) * 0.4, /etal/.test(p.k) ? 8 : 6.5, 2.1, /etal/.test(p.k) ? 0.7 : /kios/.test(p.k) ? 0.95 : 0.6, bulb);
    const P = [], A = [], C = [], D = []; for (const [x, z, R, h, k, c] of L) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(x + a * R, z + b * R); A.push(x, z, R, h); C.push(c[0] * k, c[1] * k, c[2] * k); }
    const g = new THREE.BufferGeometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 2)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('c', new THREE.Float32BufferAttribute(C, 3)); const uo = V(this.org), uh = V(this.st.texture);
    const m = new THREE.ShaderMaterial({ uniforms: { o: uo, tH: uh }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 a; attribute vec3 c; uniform vec4 o; varying vec4 vA; varying vec3 vC; varying vec2 vP; void main(){ vA=a; vC=c; vP=position.xy; gl_Position=vec4((position.xy-o.xy)*o.zw*2.-1.,0.,1.); }',
      fragmentShader: 'uniform vec4 o; uniform sampler2D tH; varying vec4 vA; varying vec3 vC; varying vec2 vP; void main(){ vec2 d=vP-vA.xy; float r=length(d),k=r/vA.z; if(k>1.) discard; float e=pow(vA.w/sqrt(vA.w*vA.w+r*r),2.4)*(1.-k*k)*(1.-k*k); float oc=1.; if(texture2D(tH,(vP-o.xy)*o.zw).r<1.5) for(int i=1;i<9;i++){ float t=float(i)/9.; float h=texture2D(tH,(mix(vP,vA.xy,t)-o.xy)*o.zw).r; oc*=1.-.8*smoothstep(.6,2.2,h-vA.w*t*.6); } gl_FragColor=vec4(vC*e*oc,0.); }' });
    const base = passMat('varying vec2 vUv; uniform sampler2D tH; void main(){ gl_FragColor=vec4(0.,0.,0.,texture2D(tH,vUv).r); }', { tH: uh }); runPass(r, base, this.t2); base.dispose();
    const sc = new THREE.Scene(), me = new THREE.Mesh(g, m); me.frustumCulled = false; sc.add(me); const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.t2); r.render(sc, new THREE.Camera()); r.setRenderTarget(old); r.autoClear = ac; g.dispose(); m.dispose();
  }
  use() { Z.zT1.value = this.t1.texture; Z.zT2.value = this.t2.texture; Z.zOrg.value.copy(this.org); Z.zGeo.value.x = this.tx * 1.5; Z.zGeo.value.y = this.mean; }
  // ombres portées de toute la ville pour cette direction de soleil : une passe par image, invisible à l'usage
  update(dir, force) {
    if (!this.job) { if (!force && this.dir.angleTo(dir) < 0.006) return false; this.dir.copy(dir); const l = Math.hypot(dir.x, dir.z) || 1e-3; this.job = { k: 0, dx: dir.x / l / this.W, dz: dir.z / l / this.H, tan: Math.max(0.02, dir.y / l) * this.tx }; }
    do this.pass(); while (force && this.job); return !this.job;
  }
  pass() {
    const J = this.job, r = this.r, n = this.steps; if (J.k === 0) runPass(r, this.mI, this.s[0]);
    if (J.k < n) { const q = 2 ** J.k, u = this.mD.uniforms; u.tS.value = this.s[J.k % 2].texture; u.d.value.set(J.dx * q, J.dz * q, J.tan * q); runPass(r, this.mD, this.s[(J.k + 1) % 2]); J.k++; return; }
    const S = this.s[n % 2].texture; if (J.k === n) { this.mL.uniforms.tS.value = S; runPass(r, this.mL, this.l[0]); const b = this.mB.uniforms; b.tS.value = this.l[0].texture; b.d.value.set(1 / this.l[0].width, 0); runPass(r, this.mB, this.l[1]); b.tS.value = this.l[1].texture; b.d.value.set(0, 1 / this.l[0].height); runPass(r, this.mB, this.l[0]); J.k++; return; }
    const c = this.mC.uniforms; c.tS.value = S; c.tL.value = this.l[0].texture; runPass(r, this.mC, this.t1); this.job = null;
  }
  dispose() { for (const t of [this.st, ...this.s, ...this.l, this.t1, this.t2]) t.dispose(); for (const m of [this.mI, this.mD, this.mL, this.mB, this.mC]) m.dispose(); Z.zT1.value = NEUTRAL; Z.zT2.value = DARK; Z.zOrg.value.set(0, 0, 0, 0); }
}
