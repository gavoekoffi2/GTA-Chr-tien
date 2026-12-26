// Salle d'exposition : grandes sources de lumière, sol verni qui reflète, plateau tournant. On y admire, achète, peint, règle et lave ses véhicules.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Z, NEUTRAL, DARK } from './shading.js';
import { buildCar, buildMoto, loadVehicles, loadVehicleHD } from './cars.js';

const V = v => ({ value: v }), BLACK = new THREE.Color(0, 0, 0), WHITE = new THREE.Vector3(1, 1, 1), ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const TWO = /^(moto|scooter|trike)$/;

// une source de lumière : panneau aux bords fondus, vu seulement par les reflets
function panneau(w, h, x, y, z, col, k, soft = 0.18) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: V(new THREE.Color(col).multiplyScalar(k)), s: V(new THREE.Vector2(soft * Math.min(w, h) / w, soft * Math.min(w, h) / h)) }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform vec2 s; varying vec2 u; void main(){ vec2 e=smoothstep(vec2(0.),s,u)*smoothstep(vec2(0.),s,1.-u); gl_FragColor=vec4(c*e.x*e.y+vec3(.004),1.); }' }));
  m.position.set(x, y, z); m.lookAt(0, 0.6, 0); return m;
}

export class Studio {
  constructor(renderer, tier = 'high') {
    this.r = renderer; this.tier = tier; const sc = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 120); this.spin = 0.7; this.vs = 0; this.idle = 9; this.pitch = 0.15; this.zoom = 1; this.t = 0; this.joy = 0; this.goal = null; this.b = null; this.off = { x: 0, y: 0 }; this.size = 4.4; this.sz = 4.4; this.intro = 0; this.steer = 0; this.tilt = 0; this.fov = 26;
    // éclairage : tout passe par les reflets, comme en photo automobile
    const e = new THREE.Scene(); e.background = new THREE.Color(0.006, 0.008, 0.013);
    e.add(panneau(6.4, 1.5, 0, 5, -0.9, 0xfff6ec, 17, 0.35), panneau(6.4, 0.42, 0, 5, 1.5, 0xeef4ff, 15, 0.4), panneau(8, 0.34, -5.4, 2.6, -0.6, 0xe4efff, 20), panneau(8, 0.34, 5.4, 2.7, -1.2, 0xffe6bf, 18), panneau(9, 0.7, 0, 0.9, -8, 0xffb04a, 3.2, 0.5), panneau(5, 2.4, -2.5, 3.2, 9, 0xdfe9ff, 0.9, 0.5), panneau(0.26, 4.2, -3.6, 2.5, 6.6, 0xffffff, 7), panneau(0.26, 4.2, 5.8, 2.5, 5, 0xfff0d8, 5));
    const fl = new THREE.Mesh(new THREE.CircleGeometry(16, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.02, 0.02, 0.022) })); fl.position.y = -0.7; e.add(fl);
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(e, 0, 0.1, 60, { size: tier === 'low' ? 256 : 512, position: new THREE.Vector3(0, 0.7, 0) }); pm.dispose(); sc.environment = this.env.texture; e.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    const key = new THREE.DirectionalLight(0xfff0dc, 1.15); key.position.set(-3.5, 5, 6.5); sc.add(key, key.target, new THREE.HemisphereLight(0x93a9cc, 0x1c1713, 0.4)); // les grandes surfaces plates restent lisibles
    // fond : horizon doux et halo chaud derrière le véhicule
    this.bg = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { zTone: Z.zTone, zTint: V(WHITE), h: V(new THREE.Color(0xffa93a)), a: V(1) }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 h; uniform float a; varying vec3 d; void main(){ vec3 v=normalize(d); float x=v.x, y=v.y, f=smoothstep(.35,-.9,v.z);
        vec3 c=mix(vec3(.0016,.0024,.0052),vec3(.0085,.0135,.027),exp(-abs(y-.02)*6.)); c+=h*(.017*exp(-(x*x*6.+(y-.05)*(y-.05)*40.))+.034*exp(-(x*x*2.2+(y-.012)*(y-.012)*900.)))*f*a; c+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.0006; gl_FragColor=vec4(max(c,0.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.bg.renderOrder = -10; sc.add(this.bg);
    // grand nom sur le mur du fond
    const cv = this.cv = document.createElement('canvas'); cv.width = 1024; cv.height = 320; this.tx = new THREE.CanvasTexture(cv); this.tx.anisotropy = 4;
    this.mot = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.3125), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zTone: Z.zTone, zTint: V(WHITE), m: V(this.tx), k: V(0), h: V(new THREE.Color(0xffc463)) }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D m; uniform float k; uniform vec3 h; varying vec2 u; void main(){ float a=texture2D(m,u).r; if(a<.004) discard; gl_FragColor=vec4(mix(vec3(.012,.016,.028),h*.21,smoothstep(.02,.8,u.y)),a*k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.mot.renderOrder = -9; sc.add(this.mot);
    // sol verni : flaque de lumière, reflet flou, ombre portée du véhicule, anneau doré du plateau
    this.rt = tier === 'low' ? null : new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mc = new THREE.PerspectiveCamera();
    this.F = { zTone: Z.zTone, zTint: V(WHITE), tR: V(this.rt ? this.rt.texture : null), mR: V(new THREE.Matrix4()), box: V(new THREE.Vector4(1, 2, 0, 0)), an: V(new THREE.Vector2(1, 0)), ring: V(3.2), k: V(this.rt ? 1 : 0), neon: V(new THREE.Color(0, 0, 0)), eau: V(0), t: V(0), joy: V(0) };
    this.sol = new THREE.Mesh(new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: this.F, vertexShader: 'uniform mat4 mR; varying vec3 w; varying vec4 r; void main(){ w=position; r=mR*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tR; uniform vec4 box; uniform vec2 an; uniform float ring,k,eau,t; uniform vec3 neon; uniform float joy; varying vec3 w; varying vec4 r;
        float n2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(n2(i),n2(i+vec2(1,0)),f.x),mix(n2(i+vec2(0,1)),n2(i+vec2(1,1)),f.x),f.y); }
        void main(){ float d=length(w.xz); vec3 e=normalize(cameraPosition-w); vec2 p=vec2(an.x*w.x-an.y*w.z,an.y*w.x+an.x*w.z)-vec2(0.,box.z); vec2 q=abs(p)-box.xy+.3; float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-.3;
          float g=ns(w.xz*3.1)*.5+ns(w.xz*11.)*.3+ns(w.xz*47.)*.2, onD=smoothstep(ring+.012,ring-.012,d); vec3 c=vec3(.0036,.0044,.0066)*(.8+.4*g)+vec3(.024,.025,.028)*exp(-d*d*.05)*(.84+.32*g); c*=mix(1.,1.28,onD); c*=1.-.35*smoothstep(.02,.0,abs(d-ring+.09));
          float sh=smoothstep(-.42,.85,sd); c*=mix(.05,1.,sh); c+=neon*exp(-max(sd+.12,0.)*3.6)*(.25+.75*smoothstep(-.5,.05,sd))*.5;
          float fr=.045+.955*pow(1.-clamp(e.y,0.,1.),5.); float lod=mix(1.6+2.4*g*g,.4+ns(w.xz*7.+t)*1.2,eau);
          if(k>.5){ vec2 u=r.xy/r.w; u+=(vec2(ns(w.xz*9.+t*1.3),ns(w.xz*9.+7.-t))-.5)*.02*eau; c+=textureLod(tR,u,lod).rgb*fr*mix(.62,1.,eau)*mix(.8,1.,onD); }
          float a=abs(d-ring); c+=vec3(1.,.62,.2)*(1.+joy*3.)*(smoothstep(.022,.006,a)*2.4+exp(-a*7.)*.055+exp(-a*1.7)*.012); { float o=(1.-joy)*9.; c+=vec3(1.,.7,.3)*joy*exp(-abs(d-ring-o)*5.)*.5; } gl_FragColor=vec4(c,1.-smoothstep(9.,24.,d));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); this.sol.renderOrder = -5; sc.add(this.sol); this.table = new THREE.Group(); sc.add(this.table);
    // poussière lumineuse
    const N = 90, P = new Float32Array(N * 3); for (let i = 0; i < N; i++) P.set([(Math.random() - 0.5) * 14, Math.random() * 4, (Math.random() - 0.5) * 12], i * 3); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.pou = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.F.t, h: V(700), e: V(0) }, vertexShader: 'uniform float t,h,e; varying float a; void main(){ vec3 p=position; float s=fract(sin(p.x*91.7)*437.5); p.x+=sin(t*.11+s*6.)*.5; p.y=mod(p.y+t*.035*(.4+s)+e*e*(1.+s*2.),4.); a=smoothstep(0.,.6,p.y)*smoothstep(4.,2.6,p.y)*(.35+.65*abs(sin(t*.5+s*20.))); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=h*(.012+.03*e)*(.4+s)/-m.z; a*=1.+e*5.; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.82,.5)*smoothstep(.5,.0,d)*a*.32,1.); }' })); this.pou.frustumCulled = false; sc.add(this.pou);
  }
  title(txt) {
    if (this.word === txt) return; this.word = txt; const g = this.cv.getContext('2d'), W = 1024, H = 320; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let s = 242; do { s -= 6; g.font = `400 ${s}px ZionTitle,Impact,"Arial Narrow",sans-serif`; } while (g.measureText(txt).width > W - 30 && s > 60); g.fillText(txt, W / 2, H - 14); this.tx.needsUpdate = true; this.mot.material.uniforms.k.value = 0;
  }
  // affiche un véhicule ; o : options de cars.js (slogan, plaque…)
  async show(type, color, fin = 0, o = {}) {
    const id = this.req = (this.req || 0) + 1; await loadVehicles([type]); if (id !== this.req) return null; this.clear();
    const op = { ...o, lux: true, dirt: V(o.sale ?? 0) }, b = this.b = TWO.test(type) ? buildMoto(color, op, type) : buildCar(type, color, op); b.fix = true; b.dirt = op.dirt; b.paint(color, fin); b.two = TWO.test(type); this.table.add(b.group); this.type = type;
    b.group.traverse(m => { if (m.isMesh && m.geometry.type === 'PlaneGeometry') m.visible = false; }); const e = b.st.value; [2, 3, 4, 5, 6, 7, 8, 9].forEach((k, i) => { e[k] = [1.6, 1.4, 0.7, 0.05, 0.05, 0.06, 0.06, 0.12][i]; });
    b.group.position.z = -(b.kit.z0 + b.kit.z1) / 2; this.size = Math.max(b.len, 2.3) * (b.two ? 1.25 : 1); this.haut = type === 'bus' || type === 'truck' ? 1.45 : type === 'minibus' || type === 'ambulance' ? 1.05 : b.two ? 0.62 : 0.72; const L = b.len / 2, W = b.wid / 2; this.F.box.value.set(b.two && type !== 'trike' ? 0.16 : W, L * 0.96, 0, 0); this.F.ring.value = Math.hypot(L, W) + (b.two ? 0.5 : 0.35);
    if (b.two) { this.penche = type === 'trike' ? 0 : -0.1; b.steerG.quaternion.setFromAxisAngle(b.steerAxis, 0.28); } else { this.penche = 0; for (const p of b.steer) p.rotation.y = 0.32; } b.group.rotation.z = this.penche; this.intro = 0;
    b.setLod(1); loadVehicleHD(type).then(() => { if (this.b === b) { b.lod = -1; b.setLod(0); this.tint(b); } }).catch(() => {}); this.tint(b); return b;
  }
  tint(b) { b.group.traverse(m => { if (m.isMesh && m.geometry.type === 'PlaneGeometry') m.visible = !!m.userData.neon && false; }); }
  neon(c) { this.F.neon.value.set(c || 0); if (c) this.F.neon.value.multiplyScalar(1.3); }
  clear() { if (!this.b) return; this.table.remove(this.b.group); this.b.free(); this.b = null; }
  // geste du doigt ou de la souris
  burst(k = 1) { this.joy = k; }
  drag(dx, dy) { this.goal = null; this.vs = dx * 0.011; this.spin += dx * 0.011; this.pitch = clamp(this.pitch + dy * 0.0035, 0.035, 0.75); this.idle = 0; }
  wheel(d) { this.zoom = clamp(this.zoom * (1 + d * 0.08), 0.55, 1.5); }
  update(dt) {
    this.t += dt; this.F.t.value = this.t; this.idle += dt; if (this.idle > 0.05) { this.vs *= Math.exp(-dt * 2.6); this.spin += this.vs * Math.min(1, dt * 60) * 0.5; } if (!this.held) this.spin += dt * 0.22 * ss(this.idle, 1.5, 4); this.intro = Math.min(1, this.intro + dt / 0.9);
    if (this.goal !== null) { let d = (this.goal - this.spin) % 6.28318; if (d > Math.PI) d -= 6.28318; if (d < -Math.PI) d += 6.28318; this.spin += d * Math.min(1, dt * 4); this.idle = 0; } this.joy = Math.max(0, this.joy - dt / 2.2); this.F.joy.value = this.joy; this.pou.material.uniforms.e.value = this.joy; this.table.rotation.y = this.spin; this.F.an.value.set(Math.cos(this.spin), Math.sin(this.spin)); this.sz += (this.size - this.sz) * Math.min(1, dt * 5); const k = this.mot.material.uniforms.k; k.value += (1 - k.value) * Math.min(1, dt * 2.5);
  }
  frame(w, h, ox = 0, oy = 0) { // ox, oy : part de l'écran cachée par les panneaux (à droite, en bas)
    const c = this.cam, fw = w - ox, fh = h - oy, a = w / h; c.aspect = a; c.fov = this.fov; const tv = Math.tan(c.fov * Math.PI / 360), need = this.sz * 0.56, L = Math.max(need / (tv * a * fw / w), need * 0.72 / (tv * fh / h)) * this.zoom * (1 + 0.12 * Math.pow(1 - this.intro, 3)), H = (this.haut || 0.7) * (this.b && this.b.two ? 1 : 1);
    this.Lc = L; c.position.set(Math.sin(0) * L, H + Math.sin(this.pitch) * L, Math.cos(this.pitch) * L); c.lookAt(0, H, 0); c.setViewOffset(w, h, ox / 2, oy / 2, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const back = Math.max(7, this.sz * 1.7), D = L + back, mw = 2 * tv * D * Math.min(a * (fw / w) * 0.98, fh / h * 2.6); this.mot.scale.set(mw, mw, 1); this.mot.position.set(0, mw * 0.156 + 0.02 + (this.haut || 0.7) * (this.haut > 1 ? 1 : 0.5), -back); this.mot.quaternion.copy(c.quaternion); this.mot.rotation.set(0, 0, 0);
  }
  mirror() { // le même point de vue, sous le sol : image du reflet
    const c = this.cam, m = this.mc, r = this.r; m.fov = c.fov; m.aspect = c.aspect; m.near = c.near; m.far = c.far; m.position.set(c.position.x, -c.position.y, c.position.z); m.up.set(0, -1, 0); m.lookAt(0, -(this.haut || 0.7), 0); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    this.F.mR.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse); this.sol.visible = this.pou.visible = false; const t = r.getRenderTarget(); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, m); r.setRenderTarget(t); this.sol.visible = this.pou.visible = true;
  }
  render(ox = 0, oy = 0) {
    const r = this.r, sz = r.getDrawingBufferSize(new THREE.Vector2()), w = sz.x, h = sz.y, pr = r.getPixelRatio(); this.frame(w / pr, h / pr, ox, oy); this.pou.material.uniforms.h.value = h;
    const K = ['zT1', 'zT2', 'zBnc', 'zFac', 'zRef', 'zTint'], old = K.map(k => Z[k].value), gz = Z.zGeo.value.z, ex = r.toneMappingExposure, sh = r.shadowMap.autoUpdate; Z.zT1.value = NEUTRAL; Z.zT2.value = DARK; Z.zBnc.value = BLACK; Z.zFac.value = BLACK; Z.zRef.value = 0; Z.zTint.value = WHITE; Z.zGeo.value.z = 0; r.toneMappingExposure = 1.5; r.shadowMap.autoUpdate = false;
    if (this.rt) { const q = 0.5, W = Math.max(64, w * q | 0), H = Math.max(64, h * q | 0); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H); this.mirror(); }
    if (this.tier === 'high') this.halo(w, h, pr); else r.render(this.scene, this.cam); K.forEach((k, i) => { Z[k].value = old[i]; }); Z.zGeo.value.z = gz; r.toneMappingExposure = ex; r.shadowMap.autoUpdate = sh;
  }
  halo(w, h, pr) { // version riche : les reflets forts débordent un peu, comme dans un objectif
    if (!this.comp) { const c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); c.addPass(new RenderPass(this.scene, this.cam)); c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.7, 1.1)); const o = new OutputPass(); o.uniforms.zTone = Z.zTone; o.uniforms.zTint = V(WHITE); c.addPass(o); }
    if (this.cw !== w || this.ch !== h) { this.cw = w; this.ch = h; this.comp.setPixelRatio(1); this.comp.setSize(w, h); } this.comp.render();
  }
  dispose() { this.clear(); if (this.comp) this.comp.dispose(); this.env.dispose(); if (this.rt) this.rt.dispose(); this.tx.dispose(); this.scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); o.material.dispose(); } }); }
}
