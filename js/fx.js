// Image « cinéma » : halo lumineux, étalonnage des couleurs, vignette — et météo dynamique (nuages, pluie, orage, harmattan).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { S, L } from './state.js';
import { audio } from './audio.js';
import { Z } from './shading.js';
import { Reflets } from './reflets.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.12 }, sat: { value: 1.03 }, con: { value: 1.02 }, warm: { value: 0.35 }, night: { value: 0 }, flash: { value: 0 }, t: { value: 0 }, grain: { value: 0.018 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig,sat,con,warm,night,flash,t,grain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; float l=dot(c,vec3(.299,.587,.114));
      c=mix(vec3(l),c,sat); c=(c-.5)*con+.5;
      vec3 sh=mix(vec3(-.012,.0,.022),vec3(-.01,.0,.03),night), hi=mix(vec3(.05,.018,-.035),vec3(.02,.008,-.01),night);
      c+=mix(sh,hi,smoothstep(.12,.85,l))*warm;
      vec2 q=vUv-.5; c*=1.-vig*smoothstep(.18,.78,dot(q,q)*1.9);
      c+=(h(vUv*vec2(1931.,1117.)+t)-.5)*grain; c+=flash; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`,
};

export const fx = {
  on: false, ao: null, ref: null, foc: 4, dof: 0, // mise au point voulue par la mise en scène : distance (m) et force
  init(renderer, scene, camera, G) { this.G = G; this.r = renderer; this.scene = scene; this.camera = camera; },
  setQuality(q) {
    this.on = q === 'high' && S.settings.fx !== false; if (!this.on) { if (this.comp) { this.comp.dispose(); if (this.ref) this.ref.dispose(); this.comp = null; this.ao = null; this.ref = null; } return; }
    if (!this.comp) {
      const c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.rp = new RenderPass(this.scene, this.camera); c.addPass(this.rp);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1); c.addPass(this.bloom); const out = new OutputPass(); out.uniforms.zTone = Z.zTone; out.uniforms.zTint = Z.zTint; c.addPass(out); this.grade = new ShaderPass(Grade); c.addPass(this.grade);
      // occlusion ambiante N8AO (chargée seulement ici) : ombres douces dans les creux et sous les objets
      import('../vendor/n8ao/N8AO.js').then(({ N8AOPass }) => { if (this.comp !== c) return; const p = new N8AOPass(this.scene, this.camera, innerWidth, innerHeight), k = p.configuration; k.aoRadius = 2.6; k.distanceFalloff = 0.8; k.intensity = 2.6; k.halfRes = true; k.gammaCorrection = false; k.transparencyAware = false; k.aoSamples = 12; k.denoiseSamples = 6; k.denoiseRadius = 8; p.beautyRenderTarget.samples = 4; this.ao = p; c.insertPass(p, 0); this.rp.enabled = false; c.insertPass(this.ref = new Reflets(this.G, this.camera), 2); this.resize(); }).catch(e => console.warn('ao', e));
    }
    this.resize();
  },
  cible() { return this.comp ? this.comp.renderTarget1 : null; },
  setAO(on) { if (this.ao) { this.ao.enabled = this.ref.enabled = on; this.rp.enabled = !on; } },
  resize() { if (!this.comp) return; this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(innerWidth, innerHeight); },
  render(night = 0) {
    if (!this.on || !this.comp) { this.r.render(this.scene, this.camera); return; }
    const u = this.grade.uniforms; u.night.value = night; u.flash.value = weather.flash * 0.18; u.t.value = (performance.now() % 1000) / 1000;
    if (this.ref) { this.ref.foc = this.foc; this.ref.dof = this.dof; }
    const e = 1 / this.r.toneMappingExposure; this.bloom.threshold = (1.7 - night * 0.8) * e; this.bloom.strength = 0.07 + night * 0.16; this.bloom.radius = 0.4 + night * 0.2;
    this.comp.render();
  },
};

// ---------- Météo ----------
const KINDS = {
  clear: { cloud: 0.12, rain: 0, dust: 0, name: ['Grand soleil', 'Clear sky'], icon: '☀️' },
  cloudy: { cloud: 0.6, rain: 0, dust: 0, name: ['Nuageux', 'Cloudy'], icon: '⛅' },
  rain: { cloud: 0.92, rain: 0.6, dust: 0, name: ['Pluie', 'Rain'], icon: '🌧️' },
  storm: { cloud: 1, rain: 1, dust: 0, name: ['Orage', 'Storm'], icon: '⛈️' },
  harmattan: { cloud: 0.2, rain: 0, dust: 1, name: ['Harmattan', 'Harmattan haze'], icon: '🌫️' },
};
const N = 2600, BOX = [46, 26, 46];
export const weather = {
  kind: 'clear', left: 260, cloud: 0.12, rain: 0, dust: 0, noir: 0, sombre: null, wet: 0, flash: 0, bolt: 12, locked: false, KINDS,
  init(G) {
    this.G = G;
    // rideau de pluie : segments dans une boîte qui suit la caméra
    const p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random() * BOX[0], y = Math.random() * BOX[1], z = Math.random() * BOX[2]; p.set([x, y, z, x, y, z], i * 6); e[i * 2] = 0; e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 }, b: { value: new THREE.Vector3(...BOX) }, col: { value: new THREE.Color(0xb9c9dc) } },
      vertexShader: `attribute float e; uniform float t; uniform vec3 c,b; varying float v; void main(){ vec3 q=position; q.y-=t*21.; q.x+=t*2.6; q=mod(q-c,b)-b*.5+c; q.y+=e*.62; q.x-=e*.075; v=e; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; }`,
      fragmentShader: 'uniform float a; uniform vec3 col; varying float v; void main(){ gl_FragColor=vec4(col,a*(.12+.4*v)); }' });
    this.lines = new THREE.LineSegments(g, this.rm); this.lines.frustumCulled = false; this.lines.visible = false; G.scene.add(this.lines);
    // éclaboussures au sol
    const M = 420, sp = new Float32Array(M * 3), sd = new Float32Array(M); for (let i = 0; i < M; i++) { sp.set([Math.random() * 30, 0.09, Math.random() * 30], i * 3); sd[i] = Math.random(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('s', new THREE.BufferAttribute(sd, 1));
    this.sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.rm.uniforms.t, c: this.rm.uniforms.c, a: this.rm.uniforms.a, h: { value: 700 } },
      vertexShader: `attribute float s; uniform float t,h; uniform vec3 c; varying float k; void main(){ k=fract(t*2.2+s); float n=floor(t*2.2+s); vec3 q=position; q.xz+=vec2(sin(n*12.9+s*40.),cos(n*7.7+s*31.))*7.; q.xz=mod(q.xz-c.xz,30.)-15.+c.xz; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(h*.06/-m.z,13.); if(-m.z>16.) gl_PointSize*=.5; }`,
      fragmentShader: 'uniform float a; varying float k; void main(){ vec2 p=gl_PointCoord-vec2(.5,.78); float g=0.; for(int i=0;i<4;i++){ float s=(float(i)-1.5)*.34; vec2 o=vec2(s*k*.95,-(k*(1.-k))*(1.55-abs(s)*1.1)); g+=smoothstep(.1,.02,length(p-o)); } gl_FragColor=vec4(.62,.68,.76,min(g,1.)*a*.34*(1.-k)); }' });
    this.spl = new THREE.Points(sg, this.sm); this.spl.frustumCulled = false; this.spl.visible = false; G.scene.add(this.spl);
  },
  set(kind, secs = 240, instant) { this.kind = kind; this.left = secs; if (instant) { const k = KINDS[kind]; this.cloud = k.cloud; this.rain = k.rain; this.dust = k.dust; this.noir = kind === 'storm' ? this.sombre ?? 0.35 : 0; this.wet = k.rain ? 1 : 0; if (this.G.forceSky) this.G.forceSky(); } },
  pick() {
    const m = new Date().getMonth(), afr = !this.G.world.cfg.style, dry = m === 11 || m <= 1, r = Math.random();
    if (!afr) return r < 0.4 ? 'clear' : r < 0.75 ? 'cloudy' : 'rain';
    return r < 0.5 ? 'clear' : r < 0.68 ? 'cloudy' : r < (dry ? 0.86 : 0.7) ? 'harmattan' : r < 0.95 ? 'rain' : 'storm';
  },
  update(dt, playing) {
    const G = this.G, k = KINDS[this.kind], s = Math.min(1, dt * 0.12);
    if (playing && !this.locked) { this.left -= dt; if (this.left <= 0) { let n = this.pick(); if (n === this.kind) n = 'clear'; this.kind = n; this.left = n === 'clear' ? 240 + Math.random() * 260 : 110 + Math.random() * 130; } }
    { const n = this.kind === 'storm' ? this.sombre ?? 0.35 : 0; this.noir += Math.sign(n - this.noir) * Math.min(Math.abs(n - this.noir), dt * 0.09); } // noirceur du ciel d'orage
    this.cloud += (k.cloud - this.cloud) * s; this.dust += (k.dust - this.dust) * s; const rt = this.cloud > 0.6 || !k.rain ? k.rain : 0; this.rain += Math.sign(rt - this.rain) * Math.min(Math.abs(rt - this.rain), dt * 0.14); this.wet += Math.sign((this.rain > 0.12 ? 1 : 0) - this.wet) * Math.min(Math.abs((this.rain > 0.12 ? 1 : 0) - this.wet), dt * (this.rain > 0.12 ? 0.07 : 0.015));
    const u = this.rm.uniforms; u.t.value = (u.t.value + dt) % 1000; u.c.value.copy(G.player.cam.position); u.a.value = Math.min(1, this.rain * 1.3) * (0.5 + 0.5 * (1 - (G.night || 0))); this.sm.uniforms.h.value = innerHeight * (G.quality === 'high' ? 1.4 : 1);
    this.lines.visible = this.rain > 0.02; this.lines.geometry.setDrawRange(0, Math.round(N * (G.quality === 'low' ? 0.4 : 1) * Math.min(1, 0.35 + this.rain * 0.65)) * 2); this.spl.visible = this.rain > 0.05 && G.quality !== 'low';
    // éclairs et tonnerre
    this.flash *= Math.exp(-dt * 5); if (this.kind === 'storm' && this.rain > 0.5) { this.bolt -= dt; if (this.bolt <= 0) this.strike(); }
    audio.ctxState.rain = this.rain;
  },
  strike() { this.bolt = 7 + Math.random() * 14; this.flash = 1; setTimeout(() => { this.flash = 0.8; }, 130); if (audio.thunder) audio.thunder(0.4 + Math.random() * 1.6); },
  label() { const k = KINDS[this.kind]; return `${k.icon} ${L(k.name)}`; },
};
