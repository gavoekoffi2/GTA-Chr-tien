// Image « cinéma » : halo lumineux, étalonnage des couleurs, vignette — et météo dynamique (nuages, pluie, orage, harmattan).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { S, L } from './state.js';
import { audio } from './audio.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.2 }, sat: { value: 1.08 }, con: { value: 1.05 }, warm: { value: 0.5 }, night: { value: 0 }, flash: { value: 0 }, t: { value: 0 }, grain: { value: 0.018 } },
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
  on: false, ao: null,
  init(renderer, scene, camera) { this.r = renderer; this.scene = scene; this.camera = camera; },
  setQuality(q) {
    this.on = q === 'high' && S.settings.fx !== false; if (!this.on) { if (this.comp) { this.comp.dispose(); this.comp = null; this.ao = null; } return; }
    if (!this.comp) {
      const c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.rp = new RenderPass(this.scene, this.camera); c.addPass(this.rp);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1); c.addPass(this.bloom); c.addPass(new OutputPass()); this.grade = new ShaderPass(Grade); c.addPass(this.grade);
      // occlusion ambiante N8AO (chargée seulement ici) : ombres douces dans les creux et sous les objets
      import('../vendor/n8ao/N8AO.js').then(({ N8AOPass }) => { if (this.comp !== c) return; const p = new N8AOPass(this.scene, this.camera, innerWidth, innerHeight), k = p.configuration; k.aoRadius = 2.6; k.distanceFalloff = 0.8; k.intensity = 2.6; k.halfRes = true; k.gammaCorrection = false; k.transparencyAware = false; k.aoSamples = 12; k.denoiseSamples = 6; k.denoiseRadius = 8; p.beautyRenderTarget.samples = 4; this.ao = p; c.insertPass(p, 0); this.rp.enabled = false; this.resize(); }).catch(e => console.warn('ao', e));
    }
    this.resize();
  },
  setAO(on) { if (this.ao) { this.ao.enabled = on; this.rp.enabled = !on; } },
  resize() { if (!this.comp) return; this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(innerWidth, innerHeight); },
  render(night = 0) {
    if (!this.on || !this.comp) { this.r.render(this.scene, this.camera); return; }
    const u = this.grade.uniforms; u.night.value = night; u.flash.value = weather.flash * 0.18; u.t.value = (performance.now() % 1000) / 1000;
    this.bloom.threshold = 2.2 - night * 1.1; this.bloom.strength = 0.07 + night * 0.24; this.bloom.radius = 0.35 + night * 0.2;
    this.comp.render();
  },
};

// ---------- Étoiles et lune ----------
function makeStars() {
  const n = 1100, p = new Float32Array(n * 3), c = new Float32Array(n * 3); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = r() * 6.283, y = 0.06 + r() * 0.94, k = Math.sqrt(1 - y * y), v = 0.12 + Math.pow(r(), 5) * 0.95; p.set([Math.cos(a) * k * 560, y * 560, Math.sin(a) * k * 560], i * 3); c.set([v, v * (0.9 + r() * 0.1), v * (0.85 + r() * 0.3)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.35, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = -1;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(255,248,228,1)'); gr.addColorStop(0.32, 'rgba(255,248,228,.95)'); gr.addColorStop(0.38, 'rgba(200,215,255,.18)'); gr.addColorStop(1, 'rgba(200,215,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, fog: false })); moon.scale.setScalar(70); moon.position.set(-250, 330, 330); m.add(moon); m.userData.moon = moon; return m;
}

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
  kind: 'clear', left: 260, cloud: 0.12, rain: 0, dust: 0, wet: 0, flash: 0, bolt: 12, locked: false, KINDS,
  init(G) {
    this.G = G; this.stars = makeStars(); G.scene.add(this.stars);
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
      vertexShader: `attribute float s; uniform float t,h; uniform vec3 c; varying float k; void main(){ k=fract(t*2.2+s); float n=floor(t*2.2+s); vec3 q=position; q.xz+=vec2(sin(n*12.9+s*40.),cos(n*7.7+s*31.))*7.; q.xz=mod(q.xz-c.xz,30.)-15.+c.xz; vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=h*(.05+.16*k)/-m.z; }`,
      fragmentShader: 'uniform float a; varying float k; void main(){ vec2 p=gl_PointCoord-.5; p.y*=2.6; float r=length(p)*2.; float g=smoothstep(.62,.8,r)*(1.-smoothstep(.86,1.,r)); gl_FragColor=vec4(.82,.88,.95,g*a*.6*(1.-k)); }' });
    this.spl = new THREE.Points(sg, this.sm); this.spl.frustumCulled = false; this.spl.visible = false; G.scene.add(this.spl);
  },
  set(kind, secs = 240, instant) { this.kind = kind; this.left = secs; if (instant) { const k = KINDS[kind]; this.cloud = k.cloud; this.rain = k.rain; this.dust = k.dust; this.wet = k.rain ? 1 : 0; if (this.G.forceSky) this.G.forceSky(); } },
  pick() {
    const m = new Date().getMonth(), afr = !this.G.world.cfg.style, dry = m === 11 || m <= 1, r = Math.random();
    if (!afr) return r < 0.4 ? 'clear' : r < 0.75 ? 'cloudy' : 'rain';
    return r < 0.5 ? 'clear' : r < 0.68 ? 'cloudy' : r < (dry ? 0.86 : 0.7) ? 'harmattan' : r < 0.95 ? 'rain' : 'storm';
  },
  update(dt, playing) {
    const G = this.G, k = KINDS[this.kind], s = Math.min(1, dt * 0.12);
    if (playing && !this.locked) { this.left -= dt; if (this.left <= 0) { let n = this.pick(); if (n === this.kind) n = 'clear'; this.kind = n; this.left = n === 'clear' ? 240 + Math.random() * 260 : 110 + Math.random() * 130; } }
    this.cloud += (k.cloud - this.cloud) * s; this.dust += (k.dust - this.dust) * s; const rt = this.cloud > 0.6 || !k.rain ? k.rain : 0; this.rain += Math.sign(rt - this.rain) * Math.min(Math.abs(rt - this.rain), dt * 0.14); this.wet += Math.sign((this.rain > 0.12 ? 1 : 0) - this.wet) * Math.min(Math.abs((this.rain > 0.12 ? 1 : 0) - this.wet), dt * (this.rain > 0.12 ? 0.07 : 0.015));
    const u = this.rm.uniforms; u.t.value = (u.t.value + dt) % 1000; u.c.value.copy(G.player.cam.position); u.a.value = Math.min(1, this.rain * 1.3) * (0.5 + 0.5 * (1 - (G.night || 0))); this.sm.uniforms.h.value = innerHeight * (G.quality === 'high' ? 1.4 : 1);
    this.lines.visible = this.rain > 0.02; this.lines.geometry.setDrawRange(0, Math.round(N * (G.quality === 'low' ? 0.4 : 1) * Math.min(1, 0.35 + this.rain * 0.65)) * 2); this.spl.visible = this.rain > 0.05 && G.quality !== 'low';
    this.stars.position.copy(G.player.cam.position); const st = Math.max(0, (G.night || 0) - this.cloud * 0.9 + 0.1); this.stars.material.opacity = Math.min(1, st); this.stars.userData.moon.material.opacity = Math.min(1, st); this.stars.visible = st > 0.01;
    // éclairs et tonnerre
    this.flash *= Math.exp(-dt * 5); if (this.kind === 'storm' && this.rain > 0.5) { this.bolt -= dt; if (this.bolt <= 0) this.strike(); }
    audio.ctxState.rain = this.rain;
  },
  strike() { this.bolt = 7 + Math.random() * 14; this.flash = 1; setTimeout(() => { this.flash = 0.8; }, 130); if (audio.thunder) audio.thunder(0.4 + Math.random() * 1.6); },
  label() { const k = KINDS[this.kind]; return `${k.icon} ${L(k.name)}`; },
};
