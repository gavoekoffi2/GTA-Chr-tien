// Lumière du jeu : course du soleil et de la lune, ciel, ambiance, exposition, brume, éclairage public et phares.
import * as THREE from 'three';
import { U } from './surface.js';
import { weather } from './fx.js';
import { Atmos, K } from './atmos.js';
import { CityLight } from './citylight.js';
import { Z } from './shading.js';

const mix = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, col = () => new THREE.Color();
// éclairement du ciel clair selon la hauteur du soleil (radians), mesuré sur le ciel calculé
const ESKY = [[-0.3, 0, 0, 0.0001], [-0.12, 0.0002, 0.0002, 0.0005], [-0.05, 0.0018, 0.0012, 0.0023], [0.03, 0.0136, 0.0139, 0.0193], [0.1, 0.02, 0.0275, 0.0436], [0.3, 0.0279, 0.0472, 0.089], [0.6, 0.0338, 0.0607, 0.1216], [1.0, 0.0383, 0.0708, 0.1455], [1.6, 0.04, 0.075, 0.153]];
function skyE(el, out) { let i = 0; while (i < ESKY.length - 2 && el > ESKY[i + 1][0]) i++; const a = ESKY[i], b = ESKY[i + 1], t = clamp((el - a[0]) / (b[0] - a[0]), 0, 1); return out.setRGB(mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)); }
const lum = c => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
export const MOON = new THREE.Vector3(-0.52, 0.72, 0.46).normalize();

export class Lighting {
  constructor(G, renderer, camera) {
    this.G = G; G.Z = Z; this.r = renderer; this.cam = camera; const sc = G.scene;
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sc.add(sun, sun.target); sc.fog = new THREE.Fog(0xc9d8e6, 120, 700); // la brume elle-même est calculée dans shading.js
    this.pmrem = new THREE.PMREMGenerator(renderer); this.sc2 = new THREE.Scene(); this.gnd = new THREE.Mesh(new THREE.CircleGeometry(900, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a4030, toneMapped: false })); this.gnd.position.y = -6; this.sc2.add(this.gnd);
    this.env = null; this.envT = 99; this.dir = new THREE.Vector3(0, 1, 0); this.sd = new THREE.Vector3(0, 1, 0); this.head = null; this.v = new THREE.Vector3(0, 0, 1); this.c = { sun: col(), high: col(), sky: col(), tot: col() }; this.atm = null; this.city = null;
  }
  quality(Q) {
    const s = this.sun, high = Q === 'high'; this.Q = Q; this.r.shadowMap.enabled = Q !== 'low'; this.r.shadowMap.type = THREE.PCFShadowMap; s.castShadow = Q !== 'low';
    const ms = high ? 4096 : 1024; if (s.shadow.mapSize.x !== ms) { s.shadow.mapSize.set(ms, ms); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
    const c = s.shadow.camera, r = this.R = high ? 72 : 30; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); s.shadow.bias = -0.0003; s.shadow.normalBias = high ? 0.03 : 0.05; s.shadow.radius = high ? 1.7 : 1.1;
    const far = this.far = high ? 900 : Q === 'medium' ? 560 : 380; this.cam.far = far + 60; this.cam.updateProjectionMatrix();
    if (!this.atm) { this.atm = new Atmos(this.r, Q); this.G.scene.add(this.atm.mesh); this.sc2.add(this.atm.env); } else this.atm.tier(Q); Z.zRef.value = high ? 1 : 0;
    if (high && !this.head) { const h = this.head = new THREE.SpotLight(0xfff1d6, 0, 60, 0.52, 0.65, 1.3); this.G.scene.add(h, h.target); } else if (!high && this.head) { this.G.scene.remove(this.head, this.head.target); this.head = null; }
    if (this.city && this.city.q !== Q) { this.city.dispose(); this.city = null; }
  }
  update(dt, force) {
    const G = this.G, W = weather, A = this.atm, c = this.c; G.tod = (G.tod + dt / 780 * (G.lent ?? 1)) % 1;
    const sv = Math.sin((G.tod - 0.25) * Math.PI * 2) * 0.9 + 0.6, el = clamp(sv * 0.85, -0.25, 1.2), hs = clamp((G.tod - 0.5) / 0.366, -1.4, 1.4) * Math.PI / 2, az = Math.atan2(-Math.sin(hs) * 0.94, 0.34 + 0.1 * Math.cos(hs)); // lever à l'est, midi côté mer, coucher à l'ouest-sud-ouest
    const day = ss(sv, -0.04, 0.4), night = 1 - ss(sv, -0.14, 0.1), dusk = Math.max(0, 1 - Math.abs(sv - 0.08) / 0.34), cl = W.cloud, cov = ss(cl, 0.45, 1), S0 = this.sd.setFromSphericalCoords(1, Math.PI / 2 - el, az), moonK = ss(night, 0.55, 1) * (1 - cov * 0.8);
    // brume du matin au ras du sol, humidité de la côte, poussière de l'harmattan
    const dawn = G.tod < 0.5 ? ss(sv, -0.3, 0.05) * (1 - ss(sv, 0.3, 0.85)) : 0; A.U.uMie.value = Math.round((2 + dawn * 1.2 + cov * 2.5) * 4) / 4; A.U.uDust.value = Math.round(W.dust * 20) / 20;
    A.sunColor(el, c.sun); const through = (1 - cov * 0.965) * (1 - 0.12 * ss(cl, 0.2, 0.6)), useSun = lum(c.sun) * through > 0.004 && el > -0.02;
    if (useSun) this.dir.setFromSphericalCoords(1, Math.PI / 2 - Math.max(0.09, el), az); else this.dir.copy(MOON);
    const sun = this.sun; if (useSun) { sun.color.copy(c.sun).multiplyScalar(1 / Math.max(c.sun.r, 1e-3)); sun.intensity = c.sun.r * K * through; } else { sun.color.setRGB(0.62, 0.76, 1); sun.intensity = 0.62 * moonK; }
    // éclairement du ciel : bleu par temps clair, gris sous les nuages, ocre sous la poussière
    const E = skyE(el, c.sky).multiplyScalar(K), g = ss(el, -0.08, 0.7) * K; E.r = mix(E.r * (1 + cl * 0.5), 0.1 * g, cov) + W.dust * 0.1 * g; E.g = mix(E.g * (1 + cl * 0.35), 0.106 * g, cov) + W.dust * 0.08 * g; E.b = mix(E.b * (1 + cl * 0.2), 0.115 * g, cov) + W.dust * 0.045 * g;
    const sinE = Math.max(0, useSun ? this.dir.y : 0), T = c.tot.copy(sun.color).multiplyScalar(sun.intensity * sinE).add(E), Ev = lum(c.high.copy(sun.color).multiplyScalar(sun.intensity * (useSun ? Math.max(sinE, 0.62 * Math.sqrt(1 - sinE * sinE)) : 0)).add(E)), Et = lum(T) * 0.45 + Ev * 0.55 + 0.004; this.E = Et;
    // rebond du sol (terre rouge) et des façades
    const B = Z.zBnc.value.copy(sun.color).multiplyScalar(sun.intensity * (useSun ? sinE : MOON.y * 0.5)); B.r *= 0.34; B.g *= 0.225; B.b *= 0.145; const F = Z.zFac.value, cE = Math.sqrt(1 - this.dir.y * this.dir.y), sI = useSun ? sun.intensity * 0.14 * cE : 0;
    F.r = 0.44 * (E.r * 0.5 + sun.color.r * sI + B.r * 0.4); F.g = 0.4 * (E.g * 0.5 + sun.color.g * sI + B.g * 0.4); F.b = 0.34 * (E.b * 0.5 + sun.color.b * sI + B.b * 0.4); F.r += 0.022 * night; F.g += 0.02 * night; F.b += 0.022 * night;
    // ciel et nuages
    const m = A.m, k0 = clamp((cl - 0.12) / 0.88, 0, 1), storm = W.kind === 'storm' ? W.rain : 0; A.S.value.copy(S0); m.uNight.value = night; m.uCl.value.set(mix(0.37, 1, Math.pow(k0, 0.8)), mix(1, 1.7, cov), mix(1.05, 0.7, cov), mix(2.5, 3.5, cov) + storm * 1.6 + W.noir * 2.4); m.uCi.value = (0.42 * (1 - cov) + dusk * 0.15) * (1 - W.dust); m.uHz.value = 0.04 + cov * 0.05 + W.dust * 0.3; m.uGlow.value = 1 + cov; m.uW.value.x += dt * 0.011 * (1 + W.rain * 2); m.uW.value.z += dt * 0.005; if (dt > 0) m.uW.value.y += dt * 0.0006; m.uFl.value = 0;
    if (el > -0.1 && night < 0.9) { m.uL.value.copy(S0); if (S0.y < 0.03) { m.uL.value.y = 0.03; m.uL.value.normalize(); } m.uLC.value.copy(A.sunColor(Math.min(el + 0.035, 1.5), c.high)).multiplyScalar(K); } else { m.uL.value.copy(MOON); m.uLC.value.setRGB(0.05, 0.062, 0.088).multiplyScalar(ss(night, 0.85, 1)); }
    { const gr = m.uGr.value = Math.min(0.95, cov * 0.5 + W.noir * 0.45), C = m.uLC.value, l = lum(C); C.setRGB(mix(C.r, l * 0.86, gr), mix(C.g, l * 0.97, gr), mix(C.b, l * 1.12, gr)); } // sous l'orage, le ciel perd ses couleurs
    m.uAT.value.copy(E).multiplyScalar(0.34); m.uAT.value.r += 0.004 * night; m.uAT.value.g += 0.006 * night; m.uAT.value.b += 0.012 * night; m.uAT.value.multiplyScalar(1 - 0.45 * W.noir); m.uAB.value.copy(T).multiplyScalar(0.062); m.uAB.value.r += 0.021 * night; m.uAB.value.g += 0.0145 * night; m.uAB.value.b += 0.0085 * night;
    A.u.uSC.value.copy(c.sun).multiplyScalar(K); A.u.uM.value.copy(MOON); A.u.uFl.value = W.flash * (0.5 + night); const fresh = A.update(dt, force);
    // exposition : l'œil s'adapte
    const ex = mix(clamp(1.7 * Math.pow(4.6 / Et, 0.5), 1.4, 4.2), 2.5, ss(night, 0.6, 1)) * (1 - 0.56 * W.noir); this.r.toneMappingExposure = ex; this.ex = ex; U.ex.value = 1 / ex; Z.zTint.value.set(1 + dusk * 0.03, 1, 1 - dusk * 0.03);
    this.cam.getWorldDirection(this.v); this.v.y = 0; this.v.normalize();
    const vis = (1 - W.rain * 0.35) * (1 - W.dust * 0.45); Z.zAir.value.set(0.00036 + dawn * 0.0011 + W.rain * 0.0022 + W.dust * 0.0036 + night * 0.0002, mix(0.0045, 0.02, dawn), this.far * vis, 0);
    G.night = night; G.day = day; if (G.world) G.world.setNight(night); if (this.onNight) this.onNight(night); U.sun.value.copy(this.dir); U.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.16); U.wet.value = W.wet; U.rain.value = W.rain; U.time.value = (U.time.value + dt) % 3600; U.wind.value = 0.7 + W.rain * 2.2 + W.dust * 1.2 + (W.kind === 'storm' ? 1.4 * W.rain : 0);
    // carte de lumière de la ville
    if (G.world && (!this.city || this.city.w !== G.world)) { if (this.city) this.city.dispose(); this.city = new CityLight(this.r, G.world, this.Q); this.city.q = this.Q; this.city.use(); this.city.update(this.dir, true); }
    if (this.city) this.city.update(this.dir, force); Z.zGeo.value.z = night * 2.6;
    // reflets et ambiance : le ciel devient une source de lumière
    this.envT += dt; if (force || (fresh && this.envT > (this.Q === 'high' ? 4 : this.Q === 'medium' ? 10 : 40))) { this.envT = 0; const q = this.gnd.material.color.copy(E); q.r = q.r * 0.095 + 0.004 * night; q.g = q.g * 0.07 + 0.004 * night; q.b = q.b * 0.05 + 0.004 * night; const rt = this.pmrem.fromScene(this.sc2, 0, 1, 2000); if (this.env) this.env.dispose(); this.env = rt; G.scene.environment = rt.texture; }
    G.scene.environmentIntensity = 1;
    { const C = G.cinema, dl = C && C.dlg && !C.dlg.veh ? 1 : C && C.prT != null ? 0.8 : C && C.photo ? 0.5 : 0, k = force ? 1 : Math.min(1, dt * 4), n = 1 / ex; U.key.value += (mix(mix(0.05, 0.035, night), mix(0.26, 0.24, night), dl) * n - U.key.value) * k; U.rim.value += (mix(mix(0.05, 0.05, night), 0.15, dl) * n - U.rim.value) * k; } // lumière de plateau sur les visages
    if (this.head && G.player) { const v = G.player.vehicle, H = this.head; H.intensity = v && night > 0.05 ? night * (v.mer ? 34 : v.isMoto ? 60 : 110) : 0; if (H.intensity && v.mer) { v.mesh.localToWorld(H.position.set(0.3, 1.75, -2.9)); v.mesh.localToWorld(H.target.position.set(0, -0.6, 5)); } else if (H.intensity) { const y = v.mesh.rotation.y, s = Math.sin(y), co = Math.cos(y), f0 = v.isMoto ? 0.8 : 2.1; H.intensity *= 1 - 0.85 * Math.min(1, Math.max(0, ((this.cam.position.x - v.pos.x) * s + (this.cam.position.z - v.pos.z) * co - 2) / 4)); H.position.set(v.pos.x + s * f0, 0.95, v.pos.z + co * f0); H.target.position.set(v.pos.x + s * 18, -0.4, v.pos.z + co * 18); } }
  }
  follow(p) { // la zone d'ombre fine suit le joueur, calée sur la grille de la carte d'ombre pour éviter le scintillement
    if (this.Q === 'medium') { this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = (this.fr = (this.fr || 0) + 1) % 2 === 0 || !!this.G.hold; } else this.r.shadowMap.autoUpdate = true; // téléphones : ombres une image sur deux
    const s = this.sun, k = this.R * 2 / s.shadow.mapSize.x * 8, x = Math.round((p.x + this.v.x * this.R * 0.45) / k) * k, z = Math.round((p.z + this.v.z * this.R * 0.45) / k) * k; s.target.position.set(x, 0, z); U.omb.value.set(x, z, this.Q === 'low' ? 0 : this.R); s.position.copy(this.dir).multiplyScalar(190).add(s.target.position); U.sunV.value.copy(this.dir).transformDirection(this.cam.matrixWorldInverse);
  }
}
