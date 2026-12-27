// Peau, yeux et bouche : la lumière traverse un peu la peau et rougit les oreilles, l'œil est humide et ombré par la paupière,
// l'intérieur de la bouche reste sombre. Tout est lu dans la forme des visages : aucune image de plus à charger.
import * as THREE from 'three';
import { filmLight } from './surface.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
// repères par sommet : w = 1 peau (x = finesse, pour l'oreille), .5 bouche (x = profondeur), 0 œil (xy = distance au centre de l'iris, en rayons d'iris)
export function reperes(mesh) {
  if ([].concat(mesh.material).some(m => m.name === 'opacity')) return meches(mesh);
  const g = mesh.geometry, sk = mesh.skeleton, P = g.attributes.position, U = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight; if (!sk || !U || !J || g.attributes.zv) return;
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), os = n => { const i = sk.bones.findIndex(b => b.name.replace('Bip02', 'Bip01') === 'Bip01_' + n); return i < 0 ? null : { i, p: v.setFromMatrixPosition(m.copy(sk.boneInverses[i]).invert()).clone() }; };
  const oe = [os('LEye'), os('REye')], ln = os('MTongue'), lh = os('MUpperLip'), lb = os('MBottomLip'), tete = os('Head'); if (!oe[0] || !oe[1] || !lh || !lb || !tete) return; const n = P.count, a = new Float32Array(n * 4), poids = (k, i) => { let s = 0; for (let q = 0; q < 4; q++) if (J.getComponent(k, q) === i) s += W.getComponent(k, q); return s; }, ec = (oe[0].p.x - oe[1].p.x) / 0.0638 || 1;
  const pole = oe.map(o => { let y = 9, r = null; for (let k = 0; k < n; k++) if (P.getY(k) < y && poids(k, o.i) > 0.9) { y = P.getY(k); r = [U.getX(k), U.getY(k)]; } return r; }), yl = (lh.p.y + lb.p.y) / 2, zl = (lh.p.z + lb.p.z) / 2, yo = tete.p.z + 0.1 * ec; let cr = 0.071 * ec; for (let k = 0; k < n; k++) { const h = P.getZ(k) - yo; if (h > 0.052 * ec && h < 0.09 * ec && P.getY(k) > yl + 0.03) cr = Math.max(cr, Math.abs(P.getX(k)) - 0.001); } // largeur du crâne au-dessus des oreilles : seul ce qui dépasse est une oreille
  for (let k = 0; k < n; k++) {
    const x = P.getX(k), y = P.getY(k), z = P.getZ(k), u = U.getX(k), t = U.getY(k); let A = [0, 0, 0, 1]; const e = oe.findIndex((o, i) => pole[i] && poids(k, o.i) > 0.9);
    if (e >= 0) A = [(u - pole[e][0]) / 0.0168, (t - pole[e][1]) / 0.0168, 0, 0];
    else if ((ln && poids(k, ln.i) > 0.4) || (u < 0.215 && t > 0.625 && Math.abs(x) < 0.036 * ec && Math.abs(z - zl) < 0.026 * ec && y > yl + 0.002)) A = [clamp((y - yl - 0.005) / (0.028 * ec), 0, 1), 0, 0, 0.5];
    else { const lat = Math.abs(x) - cr; if (lat > 0 && Math.abs(z - yo) < 0.05 * ec && y > yl + 0.03) A[0] = clamp(lat / (0.012 * ec), 0, 1); } // pavillon de l'oreille
    a.set(A, k * 4);
  }
  g.setAttribute('zv', new THREE.BufferAttribute(a, 4));
}

// mèches de cheveux : normales arrondies autour du crâne, pour un volume doux au lieu de facettes
function meches(mesh) {
  const g = mesh.geometry, sk = mesh.skeleton, P = g.attributes.position; if (!sk || g.userData.rond) return; const i = sk.bones.findIndex(b => /_Head$/.test(b.name)); if (i < 0) return; g.userData.rond = 1;
  const c = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()), n = new THREE.Vector3(), a = new Float32Array(P.count * 3); c.z += 0.085; c.y -= 0.02; for (let k = 0; k < P.count; k++) { n.fromBufferAttribute(P, k).sub(c).normalize(); n.toArray(a, k * 3); } g.setAttribute('normal', new THREE.BufferAttribute(a, 3));
}
export function cheveux(mat) {
  filmLight(mat); const base = mat.onBeforeCompile; mat.alphaToCoverage = true;
  mat.onBeforeCompile = sh => { base(sh); sh.fragmentShader = sh.fragmentShader.replace('*zr*zRim', '*zr*zRim*.12').replace('*zKey*.1', '*zKey*.02')
    .replace('#include <alphatest_fragment>', 'diffuseColor.a=smoothstep(.1,.6,diffuseColor.a); if(diffuseColor.a<.03) discard;')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal); nonPerturbedNormal=normal;')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n float zm=clamp(dot(diffuseColor.rgb,vec3(.333))/.012,.12,1.7); reflectedLight.indirectSpecular*=.3*min(zm,1.); reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.12))*vec3(1.,.86,.7)*zm*.3; reflectedLight.directDiffuse*=mix(.62,1.,smoothstep(.15,.7,diffuseColor.a));'); }; // l'éclat suit les mèches : pas de plaques grises à contre-jour
  mat.customProgramCacheKey = () => 'cheveux'; return mat;
}

let RE = '';
export function peau(mat, genre) {
  if (genre === 'opacity') return cheveux(mat); if (genre !== 'head' && genre !== 'body') return filmLight(mat);
  filmLight(mat); const base = mat.onBeforeCompile, T = genre === 'head';
  if (!RE) RE = THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', /* glsl */`reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
  if ( zPe > .01 ) { float zn = dot( geometryNormal, directLight.direction ); vec3 zw = vec3( .3, .15, .1 ) * zPe, zq = max( ( zn + zw ) / ( 1. + zw ), 0. ); reflectedLight.directDiffuse += max( zq - dotNL, 0. ) * vec3( .8, .64, .56 ) * directLight.color * diffuseBRDF;
    if ( zFi > .01 ) { float zt = pow( saturate( dot( geometryViewDir, - normalize( directLight.direction + geometryNormal * .3 ) ) ), 2.2 ); reflectedLight.directDiffuse += zt * zFi * vec3( .4, .1, .045 ) * directLight.color * .3; } }`);
  mat.onBeforeCompile = sh => {
    base(sh);
    if (T) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 zv; varying vec4 vV;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vV=zv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nfloat zPe=0.,zFi=0.,zHu=0.,zHa=0.;${T ? ' varying vec4 vV;' : ''}`)
      .replace('#include <lights_physical_pars_fragment>', RE)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (T ? /* glsl */`{ vec3 zc=diffuseColor.rgb;
      if(vV.w>.75){ zPe=smoothstep(.02,.075,zc.r)*step(zc.b*1.25,zc.r); zFi=vV.x*zPe; zHa=max(1.-smoothstep(.035,.085,max(zc.r,max(zc.g,zc.b))),.8*step(zc.r,zc.b*1.25)); }
      else if(vV.w>.25) diffuseColor.rgb=zc*mix(vec3(1.15,.62,.54),vec3(.07,.03,.03),smoothstep(0.,.8,vV.x));
      else { float zr=length(vV.xy), up=-vV.y, zi=1.-smoothstep(.96,1.12,zr); zHu=1.; vec3 zb=mix(zc,vec3(dot(zc,vec3(.33))),.25)*vec3(.66,.6,.57); vec3 zs=zc*vec3(.5,.4,.36); zs=min(zs,vec3(.1,.07,.055)); zs*=mix(.35,1.,smoothstep(.3,.42,zr))*mix(1.,.45,smoothstep(.78,1.,zr));
        diffuseColor.rgb=mix(zb,zs,zi)*(1.-.82*smoothstep(.3,1.12,up))*(1.-.4*smoothstep(.55,1.3,-up))*(1.-.55*smoothstep(1.15,2.3,abs(vV.x))); } }` : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (T ? 'roughnessFactor=mix(mix(roughnessFactor,.95,zHa),.07,zHu); if(vV.w>.25&&vV.w<.75) roughnessFactor=.32;' : `#ifdef USE_ROUGHNESSMAP\n zPe=texelRoughness.r*.8;\n#endif`))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (T ? 'normal=normalize(mix(normal,nonPerturbedNormal,zHu));' : ''))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (T ? 'if(vV.w<.25){ float zo=(1.-.9*smoothstep(.25,.95,-vV.y))*(1.-.6*smoothstep(1.2,2.2,abs(vV.x))); reflectedLight.indirectSpecular*=zo; reflectedLight.directSpecular*=zo; } else if(vV.w<.75){ reflectedLight.indirectSpecular*=.12; reflectedLight.directSpecular*=.15; reflectedLight.directDiffuse*=.5; reflectedLight.indirectDiffuse*=.6; } reflectedLight.indirectSpecular*=1.-.7*zHa; reflectedLight.directSpecular*=1.-.6*zHa;' : ''));
    if (T) sh.fragmentShader = sh.fragmentShader.replace('*zr*zRim', '*zr*zRim*(1.-.85*zHa)').replace('*zKey*.1', '*zKey*.1*(1.-.8*zHa)');
  };
  mat.customProgramCacheKey = () => 'peau' + genre; return mat;
}
