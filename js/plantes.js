// Plantes modélisées dans Blender (tools/blender/nature) : cocotiers, bananiers, papayers, buissons, herbes, maïs.
import * as THREE from 'three';
import { unzip } from './cars.js';
import { bind } from './shading.js';
import { U, vtex, foliage, foliageDepth } from './surface.js';

let K = null, attente = null; const M = {};
// lit un fichier de modèles sorti de Blender : { nom: géométrie }
export const lire = async (url, lum) => {
  const b = await unzip(url), l = new DataView(b).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, l))), o = 8 + l, K = {};
  for (const k in H) { const d = H[k], n = d.n, p = new Int16Array(b, o + d.p, n * 4), g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Int8Array(b, o + d.g, n * 4).slice(), C = new Uint8Array(b, o + d.k, n * 4).slice(), s = d.e / 32767, B = lum && new Uint8Array(n);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) P[i * 3 + j] = d.c[j] + p[i * 4 + j] * s; if (lum) B[i] = C[i * 4 + 3]; C[i * 4 + 3] = N[i * 4 + 3] * 2; N[i * 4 + 3] = 0; if (Math.abs(N[i * 4]) + Math.abs(N[i * 4 + 1]) + Math.abs(N[i * 4 + 2]) < 24) N[i * 4 + 1] = 127; } // jamais de normale nulle : elle noircirait l'écran
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); if (d.u !== undefined) { const u = new Uint16Array(b, o + d.u, n * 2), V = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) V[i] = u[i] / 65535 * d.um; g.setAttribute('uv', new THREE.BufferAttribute(V, 2)); }
    if (lum) g.setAttribute('lum', new THREE.BufferAttribute(B, 1, true)); g.setIndex(new THREE.BufferAttribute(d.b ? new Uint32Array(b, o + d.i, d.t) : new Uint16Array(b, o + d.i, d.t), 1)); g.computeBoundingSphere(); K[k] = g; }
  return K;
};
export const loadPlants = () => attente || (attente = lire('assets/veg/plantes.zv').then(k => (K = k)));
export const plante = k => K[k];

// vent : le tronc plie (hauteur), les feuilles frémissent selon leur souplesse (alpha de la couleur)
const VENT = o => `
  { vec3 zo=vec3(0.);
  #ifdef USE_INSTANCING
    zo=instanceMatrix[3].xyz;
  #endif
  float zt=zTime*1.25+zo.x*.13+zo.z*.17, zf0=color.a; vec2 zd=vec2(sin(zt)+.5*sin(zt*2.3+1.),cos(zt*.9+.6)*.7); transformed.xz+=zd*max(position.y-${o.y0.toFixed(2)},0.)*${o.a.toFixed(4)}*zWind;
  transformed+=vec3(sin(zTime*2.9+position.x*1.3+zo.x),sin(zTime*2.2+position.z*1.5+zo.z)*.8,cos(zTime*2.5+position.y*1.4+position.x))*zf0*zf0*${o.f.toFixed(3)}*zWind; }`;
// feuilles en vraie géométrie : pas de texture, couleur par sommet, lumière qui traverse
export function feuille(o, k = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, ...k });
  m.onBeforeCompile = sh => { bind(sh); Object.assign(sh.uniforms, { zTime: U.time, zWind: U.wind, zSunV: U.sunV, zSunC: U.sunC }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zTime,zWind;').replace('#include <begin_vertex>', '#include <begin_vertex>' + VENT(o)).replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb*=color.rgb;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 zSunV,zSunC;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float b=pow(max(dot(-normalize(vViewPosition),zSunV),0.),3.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.25,.5)*zSunC*(b*.6+${(o.t ?? 0.045).toFixed(3)}); }`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { float zfv=smoothstep(0.,.35,dot(normal,normalize(vViewPosition))); material.specularColor*=.35*zfv; material.specularF90=.35*zfv; }'); };
  m.customProgramCacheKey = () => 'pl:' + JSON.stringify(o); return m;
}
export function ombreFeuille(o) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { zTime: U.time, zWind: U.wind }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; uniform float zTime,zWind;').replace('#include <begin_vertex>', '#include <begin_vertex>' + VENT(o)); }; m.customProgramCacheKey = () => 'plo:' + JSON.stringify(o); return m;
}
export const COCO = { a: 0.02, y0: 2, f: 0.13 };
// petites plantes : matières partagées, prêtes pour le remplissage autour du joueur
export function mats() {
  if (M.ok) return M; M.ok = 1; const sm = { a: 0.012, y0: 0.1, f: 0.09 }, hb = { a: 0.09, y0: 0.02, f: 0.03, t: 0.03 }, bu = { a: 0.018, y0: 0.1, f: 0.016 };
  M.vert = feuille(sm); M.vertO = ombreFeuille(sm); M.herbe = feuille(hb, { roughness: 0.75 });
  for (const [k, t, c] of [['buA', 'leaf_mango', 0xffffff], ['buB', 'leaf_neem', 0xf2ffe0], ['fleur', 'bougainvillee', 0xffffff]]) { const x = vtex(t); M[k] = foliage(new THREE.MeshStandardMaterial({ map: x, color: c, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7 }), bu); M[k + 'O'] = foliageDepth(x, bu); }
  return M;
}
