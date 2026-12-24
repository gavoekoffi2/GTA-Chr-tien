// Lumière du jeu : course du soleil, lune, nuages, brume, éclairage public et phares, reflets du ciel.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { U } from './surface.js';
import { weather } from './fx.js';

const mix = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep, C = (r, g, b) => new THREE.Color(r, g, b);
const DAY_FOG = C(0.4, 0.54, 0.72), DUSK_FOG = C(0.78, 0.42, 0.24), DUSK_BACK = C(0.3, 0.29, 0.42), NIGHT_FOG = C(0.022, 0.03, 0.055), DUST = C(0.62, 0.47, 0.31), RAIN = C(0.33, 0.37, 0.42), WHITE = C(1, 1, 1);
function nightSky(sky) { // lueur nocturne : le ciel n'est jamais noir au-dessus d'une ville
  const m = sky.material; m.uniforms.zN = { value: 0 }; m.uniforms.zD = { value: 0 }; m.uniforms.zF = { value: 0 }; m.uniforms.zC = { value: 0 }; m.uniforms.zK = { value: 1 }; m.fragmentShader = m.fragmentShader.replace('uniform float time;', 'uniform float time,zN,zD,zF,zC,zK;').replace('gl_FragColor = vec4( texColor, 1.0 );', `{ float e=pow(1.-clamp(direction.y,0.,1.),3.); vec3 nt=mix(vec3(.0035,.0065,.018),vec3(.028,.032,.05)+vec3(.03,.016,.004)*e,e); texColor=max(texColor,vec3(0.))*mix(1.,.25,zN)+nt*zN*(1.+zF*9.); texColor=mix(texColor,vec3(.62,.47,.31)*mix(1.,.05,zN),zD*(.35+.6*e)); float zl=dot(texColor,vec3(.3,.5,.2)); texColor=mix(vec3(zl),texColor,1.12)*.5; texColor=max(texColor,vec3(0.))/(1.+max(zl-1.2,0.)*.16); texColor.g=min(texColor.g,(texColor.r+texColor.b)*.53); float gl=clamp(dot(texColor,vec3(.35,.45,.2)),0.,1.6); texColor=mix(texColor,vec3(.33,.37,.42)*(.5+.55*e)*(.62+.6*gl)*zK*(1.+zF*2.5),zC*.93); } gl_FragColor = vec4( texColor, 1.0 );`);
  m.uniforms.cloudScale.value = 0.00016; m.uniforms.cloudSpeed.value = 0.000012; m.uniforms.cloudElevation.value = 0.55; return sky;
}

export class Lighting {
  constructor(G, renderer, camera) {
    this.G = G; this.r = renderer; this.cam = camera; const sc = G.scene;
    this.sky = nightSky(new Sky()); this.sky.scale.setScalar(6000); sc.add(this.sky);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sc.add(sun, sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7458, 0.6); sc.add(this.hemi);
    sc.fog = new THREE.Fog(0xc9d8e6, 120, 700); this.pmrem = new THREE.PMREMGenerator(renderer); this.sc2 = new THREE.Scene(); this.sky2 = nightSky(new Sky()); this.sky2.scale.setScalar(1000); this.sky2.material.uniforms.showSunDisc.value = 0; this.sc2.add(this.sky2);
    this.gnd = new THREE.Mesh(new THREE.CircleGeometry(900, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a4030 })); this.gnd.position.y = -6; this.sc2.add(this.gnd); // le sol se reflète aussi
    this.env = null; this.envT = 99; this.dir = new THREE.Vector3(); this.sd = new THREE.Vector3(); this.lamps = []; this.lampT = 0; this.head = null; this.fogC = C(1, 1, 1); this.v = new THREE.Vector3();
  }
  quality(Q) {
    const s = this.sun, high = Q === 'high'; this.Q = Q; this.r.shadowMap.enabled = Q !== 'low'; this.r.shadowMap.type = THREE.PCFShadowMap; s.castShadow = Q !== 'low';
    const ms = high ? 4096 : 1024; if (s.shadow.mapSize.x !== ms) { s.shadow.mapSize.set(ms, ms); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
    const c = s.shadow.camera, r = this.R = high ? 78 : 40; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); s.shadow.bias = -0.0003; s.shadow.normalBias = high ? 0.03 : 0.06; s.shadow.radius = high ? 1.6 : 1;
    const far = this.far = high ? 900 : Q === 'medium' ? 520 : 360; this.cam.far = far + 60; this.cam.updateProjectionMatrix();
    const n = high ? 6 : 0; while (this.lamps.length < n) { const l = new THREE.PointLight(0xffb568, 0, 30, 1.7); this.G.scene.add(l); this.lamps.push(l); } while (this.lamps.length > n) this.G.scene.remove(this.lamps.pop());
    if (high && !this.head) { const h = this.head = new THREE.SpotLight(0xfff1d6, 0, 60, 0.52, 0.65, 1.3); this.G.scene.add(h, h.target); } else if (!high && this.head) { this.G.scene.remove(this.head, this.head.target); this.head = null; }
  }
  update(dt, force) {
    const G = this.G, W = weather; G.tod = (G.tod + dt / 780) % 1;
    const sv = Math.sin((G.tod - 0.25) * Math.PI * 2) * 0.9 + 0.6, el = Math.max(-0.25, Math.min(1.2, sv * 0.85)), az = 0.6 + G.tod * 2.2;
    const day = ss(sv, -0.04, 0.4), night = 1 - ss(sv, -0.14, 0.1), dusk = Math.max(0, 1 - Math.abs(sv - 0.08) / 0.34), cl = W.cloud, cov = ss(cl, 0.45, 1), veil = (1 - cov * 0.86) * (1 - W.dust * 0.55);
    const S0 = this.sd.setFromSphericalCoords(1, Math.PI / 2 - el, az); const direct = ss(el, -0.02, 0.22) * veil, moon = night * (1 - cov * 0.7);
    const useSun = direct > 0.025 || night < 0.5; if (useSun) this.dir.setFromSphericalCoords(1, Math.PI / 2 - Math.max(0.09, el), az); else this.dir.set(-0.52, 0.72, 0.46).normalize();
    const low = 1 - ss(el, 0.02, 0.55), sun = this.sun; if (useSun) { sun.color.setRGB(1, mix(0.92, 0.5, low), mix(0.8, 0.2, low)); sun.intensity = direct * mix(5.0, 4.6, low); } else { sun.color.setRGB(0.62, 0.74, 1); sun.intensity = 0.62 * moon * ss(night, 0.5, 1); }
    // lumière du ciel (bleue), rebond du sol (terre rouge)
    const h = this.hemi; h.color.setRGB(mix(mix(0.6, 1, dusk * 0.7), 0.36, night), mix(mix(0.78, 0.72, dusk), 0.47, night), mix(mix(1, 0.72, dusk), 0.85, night)); h.groundColor.setRGB(mix(0.42, 0.13, night), mix(0.29, 0.12, night), mix(0.19, 0.16, night)); h.intensity = (0.3 + day * 0.42 + dusk * 0.6 + night * 0.75) * (1 + cov * 0.25 * day);
    const u = this.sky.material.uniforms; u.sunPosition.value.copy(S0); u.turbidity.value = mix(3.2, 9, W.dust) + dusk * 2.5; u.rayleigh.value = mix(1.25, 2.6, dusk); u.mieCoefficient.value = 0.005 + W.dust * 0.02; u.mieDirectionalG.value = 0.82; u.cloudCoverage.value = mix(0.26, 0.92, cl); u.cloudDensity.value = mix(0.35, 0.85, cl); u.time.value += dt; u.zN.value = night; u.zD.value = W.dust; u.zF.value = W.flash * 0.6; u.zC.value = cov * (1 - night); u.zK.value = mix(0.16, 1, Math.max(day, dusk * 0.6 * ss(sv, -0.05, 0.2)));
    this.r.toneMappingExposure = (0.7 + dusk * 0.3 + night * 0.55) * (1 + cov * 0.16 * day) ;
    // brume : couleur de l'horizon dans la direction du regard (chaude face au soleil, bleutée à l'opposé)
    this.cam.getWorldDirection(this.v); this.v.y = 0; this.v.normalize(); const f = Math.max(0, this.v.dot(this.v.clone().set(S0.x, 0, S0.z).normalize())), fc = this.fogC;
    fc.copy(DAY_FOG).lerp(WHITE, Math.pow(f, 4) * 0.12); fc.lerp(DUSK_BACK.clone().lerp(DUSK_FOG, f), dusk * 0.85); fc.lerp(RAIN, cov * 0.8); fc.lerp(DUST, W.dust * 0.8); fc.multiplyScalar(mix(0.16, 1, Math.max(day, dusk * 0.6 * ss(sv, -0.05, 0.2)))); fc.lerp(NIGHT_FOG, night); if (W.flash > 0.02) fc.lerp(WHITE, W.flash * 0.3 * (0.2 + day)); G.scene.fog.color.copy(fc);
    const vis = (1 - W.rain * 0.42) * (1 - W.dust * 0.62), fg = G.scene.fog; fg.far = this.far * vis; fg.near = this.far * mix(0.22, 0.03, Math.max(W.dust, W.rain));
    G.night = night; G.day = day; if (G.world) G.world.setNight(night); if (this.onNight) this.onNight(night); U.sun.value.copy(this.dir); U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.16); U.wet.value = W.wet; U.rain.value = W.rain; U.time.value = (U.time.value + dt) % 3600; U.wind.value = 0.7 + W.rain * 2.2 + W.dust * 1.2 + (W.kind === 'storm' ? 1.4 * W.rain : 0);
    this.envT += dt; if (force || this.envT > (this.Q === 'low' ? 60 : 14)) { this.envT = 0; const a = this.sky2.material.uniforms; for (const k in u) { if (k === 'showSunDisc') continue; if (a[k].value && a[k].value.copy) a[k].value.copy(u[k].value); else a[k].value = u[k].value; } this.gnd.material.color.setRGB(0.17, 0.115, 0.075).multiplyScalar(mix(0.05, 1, day)); const rt = this.pmrem.fromScene(this.sc2, 0, 1, 2000); if (this.env) this.env.dispose(); this.env = rt; G.scene.environment = rt.texture; }
    G.scene.environmentIntensity = mix(0.5, 1.7, night);
    { const c = G.cinema, dl = c && c.dlg && !c.dlg.veh ? 1 : c && c.prT != null ? 0.8 : c && c.photo ? 0.5 : 0, k = force ? 1 : Math.min(1, dt * 4); U.key.value += (mix(mix(0.07, 0.045, night), mix(0.34, 0.3, night), dl) - U.key.value) * k; U.rim.value += (mix(mix(0.07, 0.05, night), 0.16, dl) - U.rim.value) * k; } // lumière de plateau sur les visages
    this.lampT -= dt; if (G.world && G.player && this.lamps.length) { const p = this.cam.position; if (this.lampT <= 0 || force) { this.lampT = 0.35; const l = night > 0.02 ? G.world.lampsNear(p.x + this.v.x * 14, p.z + this.v.z * 14, this.lamps.length + 1) : []; this.max = l.length > this.lamps.length ? Math.sqrt(l[l.length - 1][0]) : 70; const used = new Set(), free = []; for (const L of this.lamps) { const m = l.findIndex((q, i) => i < this.lamps.length && !used.has(i) && Math.abs(q[1] - L.position.x) < 0.1 && Math.abs(q[2] - L.position.z) < 0.1); if (m >= 0) { used.add(m); L.userData.d = Math.sqrt(l[m][0]); } else free.push(L); } l.slice(0, this.lamps.length).forEach((q, i) => { if (used.has(i)) return; const L = free.pop(); if (L) { L.position.set(q[1], 6.6, q[2]); L.userData.d = Math.sqrt(q[0]); L.intensity = 0; } }); for (const L of free) L.userData.d = 1e3; } for (const L of this.lamps) { const t = night * 150 * (1 - ss(L.userData.d || 0, this.max * 0.72, this.max)); L.intensity += (t - L.intensity) * Math.min(1, force ? 1 : dt * 3); } }
    if (this.head && G.player) { const v = G.player.vehicle, H = this.head; H.intensity = v && night > 0.05 ? night * (v.isMoto ? 90 : 150) : 0; if (H.intensity) { const y = v.mesh.rotation.y, s = Math.sin(y), c = Math.cos(y), f0 = v.isMoto ? 0.8 : 2.1; H.position.set(v.pos.x + s * f0, 0.95, v.pos.z + c * f0); H.target.position.set(v.pos.x + s * 18, -0.4, v.pos.z + c * 18); } }
  }
  follow(p) { // la zone d'ombre suit le joueur, calée sur la grille de la carte d'ombre pour éviter le scintillement
    if (this.Q === 'medium') { this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = (this.fr = (this.fr || 0) + 1) % 2 === 0 || !!this.G.hold; } else this.r.shadowMap.autoUpdate = true; // téléphones : ombres une image sur deux
    const s = this.sun, k = this.R * 2 / s.shadow.mapSize.x * 8, x = Math.round((p.x + this.v.x * this.R * 0.45) / k) * k, z = Math.round((p.z + this.v.z * this.R * 0.45) / k) * k; s.target.position.set(x, 0, z); s.position.copy(this.dir).multiplyScalar(190).add(s.target.position); this.sky.position.copy(this.cam.position); U.sunV.value.copy(this.dir).transformDirection(this.cam.matrixWorldInverse);
  }
}
