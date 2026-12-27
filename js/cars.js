// Véhicules : modèles faits dans Blender (tools/blender/vehicules), trois niveaux de détail, peinture vernie qui prend la poussière, vitres, feux vivants.
import * as THREE from 'three';
import { bind } from './shading.js';

const V = v => ({ value: v }), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const FILES = { sedan: 'berline', taxi: 'berline', hatch: 'citadine', suv: 'quatre', pickup: 'pickup', minibus: 'minibus', ambulance: 'ambulance', bus: 'bus', moto: 'moto', scooter: 'scooter', trike: 'tricycle', truck: 'camion' };
export const KITS = {}; let HQ = true, NIGHT = 0;
export const setVehicleQuality = q => { HQ = q === 'high'; };

// ---------- lecture du format compact ----------
export async function unzip(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  if (typeof DecompressionStream === 'function') return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { gunzipSync } = await import('three/addons/libs/fflate.module.js'), u = gunzipSync(new Uint8Array(b)); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
}
function geo(buf, o, d) {
  const n = d.n, p = new Int16Array(buf, o + d.p, n * 4), a = new Int8Array(buf, o + d.p, n * 8), g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Int8Array(n * 4), s = d.e / 32767, C = new Uint8Array(buf, o + d.g, n * 4).slice(), M = new Uint8Array(buf, o + d.m, n * 4).slice();
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) P[i * 3 + j] = d.c[j] + p[i * 4 + j] * s; let x = a[i * 8 + 6] / 127, y = a[i * 8 + 7] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const l = 127 / Math.hypot(x, y, z); N[i * 4] = Math.round(x * l); N[i * 4 + 1] = Math.round(y * l); N[i * 4 + 2] = Math.round(z * l); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4, true));
  g.setIndex(new THREE.BufferAttribute(d.b ? new Uint32Array(buf, o + d.i, d.t) : new Uint16Array(buf, o + d.i, d.t), 1)); g.userData.shared = true; g.computeBoundingSphere(); return g;
}
function mirror(g) { // roue du côté droit
  const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, ix = m.index.array.slice(); for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.array[i * 4] = -n.array[i * 4]; } for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } m.setIndex(new THREE.BufferAttribute(ix, 1)); m.userData.shared = true; return m;
}
function unpack(b, kit) { // range chaque pièce : kit.corps[lod].c ...
  const l = new DataView(b).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, l))), o = 8 + l;
  for (const k in H) if (k !== 'parts') kit[k] = H[k]; for (const k in H.parts) { const nom = k.slice(0, -1), i = +k.slice(-1), L = {}; for (const q in H.parts[k]) L[q] = geo(b, o, H.parts[k][q]); (kit.P[nom] = kit.P[nom] || [])[i] = L; if (nom === 'roue' && !kit.fourche2) { const R = {}; for (const q in L) R[q] = mirror(L[q]); (kit.P.roueD = kit.P.roueD || [])[i] = R; } } return kit;
}
export async function loadKit(nom) { if (!KITS[nom]) KITS[nom] = unzip(`assets/vehicles/${nom}.zv`).then(b => KITS[nom] = unpack(b, { nom, P: {} })); return KITS[nom]; }
export const loadVehicles = list => Promise.all([...new Set(list.map(t => FILES[t] || t))].map(loadKit));
export async function loadVehicleHD(type) { // version détaillée, chargée en arrière-plan
  const nom = FILES[type] || type, k = await loadKit(nom); if (k.hd) return k.hd; return k.hd = unzip(`assets/vehicles/${nom}_hd.zv`).then(b => { unpack(b, k); for (const v of LIVE) if (v.kit === k) v.lod = -1; });
}

// ---------- matières : une seule pour toute la carrosserie (tôle, plastique, chrome, feux), rôles par sommet ----------
const DUST = V(0.5), VS = 'attribute vec4 aC,aM; varying vec4 vCo; varying vec3 vMa,vLp; flat varying float vK;\n', FS = 'varying vec4 vCo; varying vec3 vMa,vLp; flat varying float vK;\n';
const N3 = 'float zh1(float n){return fract(sin(n)*43758.5453);} float zq3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float n=dot(i,vec3(1.,57.,113.)); return mix(mix(mix(zh1(n),zh1(n+1.),f.x),mix(zh1(n+57.),zh1(n+58.),f.x),f.y),mix(mix(zh1(n+113.),zh1(n+114.),f.x),mix(zh1(n+170.),zh1(n+171.),f.x),f.y),f.z); }\n';
const vert = s => VS + s.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCo=vec4(aC.rgb*aC.rgb,aC.a); vMa=vec3(aM.x,aM.y,aM.w); vK=floor(aM.z*255.+.5); vLp=position;');
// lavage : image 3D autour du véhicule (R mousse, V propreté) et passage du monde vers cette image
export const LAVE = { tex: V(null), m: V(new THREE.Matrix4()) };
const LV = 'uniform mat4 zLm; varying vec3 vLw;\n', LF = 'uniform sampler3D zLave; varying vec3 vLw; vec2 zLv; float zMo;\nvoid zmousse(){ zLv=texture(zLave,vLw).rg; vec3 p=vLp; float b=zq3(p*26.)*.45+zq3(p*63.)*.35+zq3(p*131.)*.2; zMo=smoothstep(.34,.56,zLv.r*1.15+(b-.5)*.85*(1.-zLv.r*.55))*(.82+.18*b); }\n';
const lave = (m, sh) => { if (!m.defines || !m.defines.ZLAVE) return; sh.uniforms.zLave = LAVE.tex; sh.uniforms.zLm = LAVE.m; sh.vertexShader = LV + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLw=(zLm*modelMatrix*vec4(position,1.)).xyz;'); };
export function matLavage(b, on) { b.mat.c.defines = { ...b.mat.c.defines }; if (on) b.mat.c.defines.ZLAVE = 1; else delete b.mat.c.defines.ZLAVE; b.mat.c.needsUpdate = true; const g = on ? (b.mat.vl = glassMat(b.dirt)) : VM.glass; for (const m of b.all) if (m.userData.k === 'v') m.material = g; if (!on && b.mat.vl) { b.mat.vl.dispose(); b.mat.vl = null; } }
function bodyHook(m, st, dirt) {
  m.onBeforeCompile = sh => {
    bind(sh); sh.uniforms.zE = st; sh.uniforms.zDirt = dirt; lave(m, sh); sh.vertexShader = vert(sh.vertexShader);
    sh.fragmentShader = FS + 'uniform float zE[10]; uniform float zDirt; float zDu,zPa;\n' + N3 + (m.defines.ZLAVE ? LF : '') + sh.fragmentShader
      .replace('#include <map_fragment>', `zPa=vK==1.?1.:0.;
 #if ZLOD < 2
  float zn=zq3(vLp*vec3(5.,5.,3.))*.5+zq3(vLp*17.)*.3+zq3(vLp*61.)*.2;
 #else
  float zn=.5;
 #endif
 zDu=clamp(smoothstep(.22,.95,vMa.z*1.25+(zn-.5)*.75)*zDirt*1.35+zDirt*.09*zn,0.,1.);
 #ifdef ZLAVE
  zmousse(); zDu=max(zDu,.55*zDirt*(.6+.8*zn))*(1.-zLv.g)*(1.-zMo);
 #endif
 vec3 zb=zPa>.5?diffuseColor.rgb:vCo.rgb;
 #ifdef USE_INSTANCING_COLOR
  if(zPa>.5) zb*=vColor.rgb;
 #endif
 diffuseColor.rgb=mix(zb,vec3(.36,.215,.125)*(.75+.5*zn),zDu*.82);
 #ifdef ZLAVE
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),zMo); zPa*=1.-zMo; zDu=max(zDu,zMo);
 #endif`)
      .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(max(vMa.x,.05),roughness,zPa),.92,zDu);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vMa.y,metalness,zPa)*(1.-zDu);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_IRIDESCENCE\n material.iridescence*=zPa*(1.-zDu);\n#endif\n#ifdef USE_CLEARCOAT\n material.clearcoat*=zPa*(1.-zDu*.92); material.clearcoatRoughness=clamp(material.clearcoatRoughness+zDu*.5,0.03,1.);\n#endif')
      .replace('#include <emissivemap_fragment>', 'if(vK>1.5) totalEmissiveRadiance+=vCo.rgb*zE[int(vK+.5)];')
      .replace('#include <aomap_fragment>', '{ float a=vCo.a,s=clamp(a*1.5-.25,0.,1.); reflectedLight.indirectDiffuse*=a; reflectedLight.directDiffuse*=mix(.4,1.,smoothstep(0.,.5,a)); reflectedLight.indirectSpecular*=s; reflectedLight.directSpecular*=s;\n#ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect*=s;\n#endif\n }');
  };
  m.customProgramCacheKey = () => 'zcar' + (m.isMeshPhysicalMaterial ? 1 : 0) + m.defines.ZLOD + (m.defines.ZLAVE ? 'l' : ''); return m;
}
function bodyMat(color, st, dirt = DUST, simple = !HQ) { // vernis automobile
  const m = simple ? new THREE.MeshStandardMaterial() : new THREE.MeshPhysicalMaterial({ clearcoat: 1 }); finition(m, color, 0); m.defines = { ...m.defines, ZLOD: simple ? 2 : 0 }; return bodyHook(m, st, dirt);
}
// 0 vernis, 1 métallisé, 2 mat, 3 nacré
export function finition(m, color, f = 0) {
  const c = m.color.set(color), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11, met = f === 1 ? 0.72 : f === 3 ? 0.5 : f === 2 || l > 0.75 || l < 0.03 ? 0 : 0.32, ph = m.isMeshPhysicalMaterial;
  m.metalness = ph ? met : met * 0.5; m.roughness = f === 2 ? 0.55 : f === 1 ? (ph ? 0.3 : 0.24) : ph ? 0.42 : 0.2; if (!ph) return m; m.clearcoat = f === 2 ? 0 : 1; m.clearcoatRoughness = 0.035; const ir = f === 3 ? 1 : 0; if (m.iridescence !== ir) { m.iridescence = ir; m.iridescenceIOR = 1.6; m.iridescenceThicknessMinimum = 260; m.iridescenceThicknessMaximum = 420; m.needsUpdate = true; } return m;
}
const OFF = V([0, 0, 0.06, 0.04, 0.05, 0.02, 0.03, 0.03, 0.03, 0.02]);
// verre : reflets pleins posés sur une teinte légère (mélange prémultiplié), teinte et opacité par sommet
function glassMat(dirt) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.03, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  if (dirt) m.defines = { ZLAVE: 1 };
  m.onBeforeCompile = sh => { bind(sh); if (dirt) sh.uniforms.zDirt = dirt; lave(m, sh); sh.vertexShader = vert(sh.vertexShader); sh.fragmentShader = '#define ZPREM\n' + FS + (dirt ? 'uniform float zDirt;\n' + N3 + LF : '') + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor=vec4(vCo.rgb,vCo.a);' + (dirt ? ' zmousse(); { float s=clamp(zDirt*.75*(.5+zq3(vLp*9.)),0.,.8)*(1.-zLv.g); diffuseColor=mix(mix(diffuseColor,vec4(.36,.215,.125,1.),s),vec4(.86,.9,.95,1.),zMo); }' : '')).replace('#include <roughnessmap_fragment>', dirt ? 'float roughnessFactor=mix(roughness,.9,max(zMo,zDirt*.6*(1.-zLv.g)));' : '#include <roughnessmap_fragment>').replace('#include <opaque_fragment>', 'vec3 zsp=reflectedLight.directSpecular+reflectedLight.indirectSpecular; gl_FragColor=vec4(zsp+(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*diffuseColor.a,clamp(diffuseColor.a+pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.)*.5,0.,1.));'); };
  m.customProgramCacheKey = () => (dirt ? 'zverreL' : 'zverre'); return m;
}
export const VM = { solid: bodyMat(0xffffff, OFF, V(0.35), true), glass: glassMat(), beam: new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }) };
export function setVehicleNight(n) { NIGHT = n; VM.beam.opacity = n * 0.38; for (const b of LIVE) { if (!b.fix) lights(b); if (b.ng) b.ng.material.opacity = 0.05 + 0.95 * n; } }
{ const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 112, 3, 64, 62, 61); for (const [t, k] of [[0, 1], [0.22, 0.62], [0.5, 0.24], [0.78, 0.06], [1, 0]]) gr.addColorStop(t, `rgba(255,255,255,${k})`); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); VM.beam.map = new THREE.CanvasTexture(cv); }
const BEAM = new THREE.PlaneGeometry(1, 1); BEAM.rotateX(-Math.PI / 2); BEAM.userData.shared = true;

// lueur au sol, sous la caisse
const NEON = new THREE.PlaneGeometry(1, 1); NEON.rotateX(-Math.PI / 2); NEON.userData.shared = true; let NT = null;
function neon(b, c) {
  if (b.ng) { b.group.remove(b.ng); b.ng.material.dispose(); b.ng = null; } if (!c) return;
  if (!NT) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = Math.abs(x / 63.5 - 1), v = Math.abs(y / 63.5 - 1), d = Math.max(0, Math.hypot(Math.max(0, u - 0.42), Math.max(0, v - 0.62)) * 2.1), k = Math.pow(Math.max(0, 1 - d), 2.2) * 255; im.data.set([k, k, k, 255], (y * 128 + x) * 4); } g.putImageData(im, 0, 0); NT = new THREE.CanvasTexture(cv); }
  const m = new THREE.Mesh(NEON, new THREE.MeshBasicMaterial({ map: NT, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); const n = b.kit; m.scale.set((n.larg || 0.75) + 1.5, 1, n.z1 - n.z0 + 1.3); m.position.set(0, 0.045, (n.z1 + n.z0) / 2); m.renderOrder = 2; m.userData.neon = true; m.material.opacity = 0.05 + 0.95 * NIGHT; b.group.add(m); b.ng = m; m.material.color.multiplyScalar(1.1);
}

// textes peints : plaques (numéros fictifs), TAXI, AMBULANCE, ligne de bus, slogans sur la lunette comme sur les taxis d'Afrique de l'Ouest
const PLATES = { lome: ['TG 4821 AK', 'TG 7305 BD', 'TG 1968 AZ'], cotonou: ['BJ 3907 RB', 'AK 5521 RB', 'BL 2046 RB'], accra: ['GR 4512-21', 'GT 908-19', 'GW 7731-22'], abidjan: ['4127 HK 01', '8830 JB 01', '2219 FG 01'], lagos: ['LSD 482 AK', 'KJA 715 BT', 'EPE 209 XA'], paris: ['GA-482-KT', 'FR-915-LM', 'EZ-307-PB'], london: ['LD21 KFT', 'LB19 XPA', 'LK70 RNE'] };
const SLOG_FR = ['MERCI SEIGNEUR', 'DIEU EST FIDÈLE', 'PSAUME 23', 'AVEC DIEU, TOUT EST POSSIBLE', 'JÉSUS EST MON BERGER', 'LA PATIENCE EST D’OR', 'DIEU PREND SOIN DE NOUS', 'AIMEZ-VOUS LES UNS LES AUTRES'], SLOG_EN = ['THANK YOU LORD', 'GOD IS FAITHFUL', 'PSALM 23', 'WITH GOD ALL IS POSSIBLE', 'JESUS IS MY SHEPHERD', 'GOD’S TIME IS BEST', 'BLESSED TO BLESS', 'LOVE ONE ANOTHER'];
const LIG = 20, OWN = {}; // 16 et 17 : slogans du joueur (deux-roues, quatre roues), 18 et 19 : ses plaques
const TX = new THREE.CanvasTexture(document.createElement('canvas')); TX.colorSpace = THREE.SRGBColorSpace; TX.anisotropy = 8; const TM = new Map();
let CITY = 'lome';
export const slogans = city => { const en = city === 'accra' || city === 'lagos' || city === 'london', l = (en ? SLOG_EN : SLOG_FR).slice(); if (city === 'lome') l[5] = 'AKPE NA MAWU'; return l; };
export function setOwnText(row, t) { if (OWN[row] === t) return; OWN[row] = t; setPlateStyle(CITY); }
export function setPlateStyle(city) {
  CITY = city; const cv = TX.image; cv.width = 512; cv.height = LIG * 64; const g = cv.getContext('2d'); g.clearRect(0, 0, 512, LIG * 64); g.textAlign = 'center'; g.textBaseline = 'middle'; const en = city === 'accra' || city === 'lagos' || city === 'london';
  const row = (i, t, bg, fg, font, cadre) => { const y = i * 64; if (bg) { g.fillStyle = bg; g.fillRect(0, y, 512, 64); } if (cadre) { g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(5, y + 5, 502, 54); } g.fillStyle = fg; g.font = font; g.fillText(t, 256, y + 34, 470); };
  (PLATES[city] || PLATES.lome).forEach((t, i) => row(i, t, '#f3f3ec', '#15171a', 'bold 46px "Arial Narrow",Arial', 1)); row(3, 'TAXI', '#f2c200', '#141414', 'bold 56px Arial'); row(4, 'AMBULANCE', null, '#b3200f', 'bold 58px Arial'); row(5, en ? '12  CENTRAL MARKET' : '12  GRAND MARCHÉ', '#120a02', '#ffb32a', 'bold 44px "Courier New",monospace');
  const sl = slogans(city), ecrit = (r, t, i) => row(r, t, null, i % 3 === 1 ? '#ffd23c' : i % 3 === 2 ? '#ff5a3c' : '#ffffff', `bold ${t.length > 20 ? 34 : 46}px ${['Georgia,serif', 'Impact,"Arial Black",Arial', '"Trebuchet MS",Arial'][i % 3]}`); sl.forEach((t, i) => ecrit(6 + i, t, i));
  for (const r of [16, 17]) if (OWN[r]) { const i = Math.max(0, sl.indexOf(OWN[r])) % 3, fo = ['Georgia,serif', 'Impact,"Arial Black",Arial', '"Trebuchet MS",Arial'][i]; g.font = `bold 50px ${fo}`; const k = Math.min(58, 50 * 486 / g.measureText(OWN[r]).width); row(r, OWN[r], null, ['#ffffff', '#ffd23c', '#ff5a3c'][i], `bold ${k | 0}px ${fo}`); } for (const r of [18, 19]) if (OWN[r]) row(r, OWN[r], '#f3f3ec', '#15171a', 'bold 46px "Arial Narrow",Arial', 1); TX.needsUpdate = true;
}
function textMat(plate = 0, slogan = 15) { // rangées de l'image ; 15 : vide
  const k = plate * 100 + slogan; if (TM.has(k)) return TM.get(k); const m = new THREE.MeshStandardMaterial({ map: TX, roughness: 0.45, alphaTest: 0.45, side: THREE.DoubleSide }); m.onBeforeCompile = sh => { bind(sh); sh.uniforms.zRow = V(new THREE.Vector2(plate, slogan)); sh.vertexShader = 'uniform vec2 zRow; attribute vec4 aM;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n{ float r=floor(aM.z*255.+.5); r=r<.5?zRow.x:r>3.5?zRow.y:r+2.; vMapUv=vec2(aM.x,1.-(r+1.-aM.y)/${LIG}.); }`); }; m.customProgramCacheKey = () => 'ztexte'; TM.set(k, m); return m;
}
setPlateStyle('lome');

// ---------- montage ----------
const LIVE = new Set();
function lights(b) { // rôles : 2 phare, 3 veilleuse, 4 feu arrière, 5 stop, 6 recul, 7 clignotant gauche, 8 droit, 9 tableau de bord
  const e = b.st.value, on = b.off ? 0 : 1, br = b.brake ? 1 : 0, f = b.blink ? (b.phase % 0.8 < 0.42 ? 5 : 0) : 0; e[2] = 0.08 + on * (0.5 + NIGHT * 9); e[3] = 0.05 + on * (0.7 + NIGHT * 2); e[4] = 0.05 + on * NIGHT * 1.8 + br * 3.5; e[5] = 0.03 + br * 7; e[6] = b.reverse ? 4 : 0.04; e[7] = 0.04 + (b.blink === 1 || b.blink === 3 ? f : 0); e[8] = 0.04 + (b.blink === 2 || b.blink === 3 ? f : 0); e[9] = on * (0.05 + NIGHT * 0.9);
}
function assemble(kit, color, o, type) {
  const st = V(new Array(10).fill(0)), b = { group: new THREE.Group(), kit, st, all: [], phase: 0, type, mat: { c: bodyMat(color, st, o.dirt, o.lux ? false : undefined), v: VM.glass, p: textMat(o.rp ?? (o.plate || 0) % 3, o.rs ?? 6 + (o.slogan ?? 9)), t: VM.solid, tp: textMat() } };
  b.add = (nom, parent) => { const L = kit.P[nom]; if (!L) return; for (const k in L[1]) { if ((k === 't' || k === 'tp') && type !== 'taxi') continue; const m = new THREE.Mesh(L[1][k], b.mat[k]); m.castShadow = m.receiveShadow = k === 'c' || k === 't'; if (k === 'v') m.renderOrder = 3; m.userData.L = L; m.userData.k = k; parent.add(m); b.all.push(m); } }; b.body = kit.pivot ? b.group : new THREE.Group(); if (!kit.pivot) b.group.add(b.body); b.add('corps', b.body); return b;
}
function finish(b) {
  LIVE.add(b); lights(b); b.lod = 1; b.free = () => { LIVE.delete(b); b.mat.c.dispose(); };
  b.setLod = i => { if (i === b.lod) return; b.lod = i; for (const m of b.all) { const L = m.userData.L[i] || m.userData.L[1], g = L && L[m.userData.k]; m.visible = !!g && !(i === 2 && m.userData.wheel); if (g) m.geometry = g; } }; b.paint = (c, f) => { finition(b.mat.c, c, f); }; b.glow = c => neon(b, c); return b;
}
// à chaque image : niveau de détail selon la distance, clignotants et feux de stop
const HDK = { high: 1, medium: 0.6, low: 0.4 };
export function updateVehicles(cam, dt, q) {
  const k = HDK[q] || 1, near = q === 'high' ? 5 : q === 'medium' ? 2 : 1, L = []; for (const b of LIVE) { if (!b.group.parent || b.fix) continue; b.dist = _v.setFromMatrixPosition(b.group.matrixWorld).distanceTo(cam.position) / (b.big || 1) / (b.hero ? 2 : 1); L.push(b); if (b.blink || b.dirtyL) { b.phase += dt; lights(b); b.dirtyL = false; } }
  L.sort((a, b) => a.dist - b.dist); L.forEach((b, i) => b.setLod(b.dist < 22 * k && i < near && b.kit.P.corps[0] ? 0 : b.dist < 55 * k ? 1 : 2));
}
export function vehicleSignal(b, brake, reverse, blink) { if (b.brake !== brake || b.reverse !== reverse || b.blink !== blink) { b.brake = brake; b.reverse = reverse; b.blink = blink; b.dirtyL = true; } }

const kitOf = t => { const k = KITS[FILES[t] || t]; return k && k.P ? k : KITS.berline; };
export function buildCar(type, color = 0xbfc3c7, o = {}) {
  const kit = kitOf(type), b = assemble(kit, color, o, type), g = b.group, r = kit.r, wheels = [], steer = [];
  for (const [s, z, f] of kit.roues || [[1, kit.zf, 1], [-1, kit.zf, 1], [1, kit.zr, 0], [-1, kit.zr, 0]]) { const piv = new THREE.Group(), w = new THREE.Group(), n = b.all.length; piv.position.set(s * kit.voie, r, z); piv.add(w); b.add(s > 0 ? 'roue' : 'roueD', w); for (let i = n; i < b.all.length; i++) b.all[i].userData.wheel = true; g.add(piv); wheels.push(w); if (f) steer.push(piv); }
  const beam = new THREE.Mesh(BEAM, VM.beam); beam.scale.set(4.2, 1, 9); beam.position.set(0, 0.07, kit.z1 + 4.6); beam.renderOrder = 2; g.add(beam); const sx = (o.rhd ? -1 : 1) * Math.abs(kit.siege[0]);
  return finish(Object.assign(b, { wheels, steer, r, len: kit.z1 - kit.z0, wid: kit.larg, big: kit.larg > 2 ? 1.6 : 1, seat: new THREE.Vector3(sx, kit.siege[1], kit.siege[2]), wheelPos: new THREE.Vector3(sx, kit.volant[1], kit.volant[2]), z0: kit.z0, z1: kit.z1 }));
}
export function buildMoto(color = 0xb3261e, o = {}, type = 'moto') {
  const kit = kitOf(type), b = assemble(kit, color, o, type), g = b.group, pv = new THREE.Vector3(...kit.pivot), steerG = new THREE.Group(), inner = new THREE.Group(); steerG.position.copy(pv); inner.position.copy(pv).negate(); steerG.add(inner); g.add(steerG); b.add('fourche', inner);
  const wf = new THREE.Group(), wr = new THREE.Group(); wf.position.set(0, kit.r, kit.zf); wr.position.set(0, kit.r2 || kit.r, kit.zr); b.add('roue', wf); b.add(kit.P.arriere ? 'arriere' : 'roue', wr); inner.add(wf); g.add(wr);
  const beam = new THREE.Mesh(BEAM, VM.beam); beam.scale.set(3, 1, 7); beam.position.set(0, 0.07, 4.4); beam.renderOrder = 2; g.add(beam); const p = kit.poignees;
  return finish(Object.assign(b, { wheels: [wf, wr], steerG, steerAxis: new THREE.Vector3(...kit.axe).normalize(), r: kit.r, len: kit.z1 - kit.z0, wid: kit.larg || 0.75, seat: new THREE.Vector3(...kit.siege), seat2: new THREE.Vector3(...kit.siege2), feet: kit.pieds, grips: [new THREE.Vector3(...p), new THREE.Vector3(-p[0], p[1], p[2])] }));
}

// ---------- véhicules garés : une seule géométrie, dessinée en série ----------
function merge(list) { // [géométrie, dx, dy, dz]
  let n = 0, t = 0; for (const [g] of list) { n += g.attributes.position.count; t += g.index.count; } const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), I = n > 65535 ? new Uint32Array(t) : new Uint16Array(t); let v = 0, i = 0;
  for (const [g, x, y, z, tint] of list) { const p = g.attributes.position.array, c = g.attributes.position.count, ix = g.index.array; for (let k = 0; k < c; k++) { P[(v + k) * 3] = p[k * 3] + x; P[(v + k) * 3 + 1] = p[k * 3 + 1] + y; P[(v + k) * 3 + 2] = p[k * 3 + 2] + z; } N.set(g.attributes.normal.array, v * 4); C.set(g.attributes.aC.array, v * 4); M.set(g.attributes.aM.array, v * 4); if (tint) for (let k = v; k < v + c; k++) { C.set([28, 34, 35, 255], k * 4); M.set([14, 0, 0, 0], k * 4); } for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v; v += c; i += ix.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function buildStatic(type, lod = 1) {
  const kit = kitOf(type), P = kit.P, L = P.corps[lod], out = [[L.c, 0, 0, 0]], r = kit.r; if (lod === 2) { if (P.fourche) out.push([P.fourche[2].c, 0, 0, 0]); return merge(out); } if (L.v) out.push([L.v, 0, 0, 0, 1]); if (type === 'taxi' && L.t) out.push([L.t, 0, 0, 0]);
  if (P.fourche) { out.push([P.fourche[lod].c, 0, 0, 0], [P.roue[lod].c, 0, r, kit.zf], [(P.arriere || P.roue)[lod].c, 0, kit.r2 || r, kit.zr]); } else for (const [s, z] of kit.roues || [[1, kit.zf], [-1, kit.zf], [1, kit.zr], [-1, kit.zr]]) out.push([(s > 0 ? P.roue : P.roueD)[lod].c, s * kit.voie, r, z]); return merge(out);
}
export const parkedMat = () => bodyMat(0xffffff, OFF, V(0.75)); // peinture donnée par exemplaire (instanceColor)
