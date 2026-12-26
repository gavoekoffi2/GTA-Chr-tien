// Matières réalistes : textures photo-scannées (Poly Haven, CC0) et shaders GLSL — sols sans répétition, flaques, salissures, fenêtres en creux.
import * as THREE from 'three';
import { bind } from './shading.js';

// valeurs partagées par tous les shaders du monde
export const U = { wet: { value: 0 }, rain: { value: 0 }, time: { value: 0 }, wind: { value: 1 }, sun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, sunV: { value: new THREE.Vector3(0, 0, 1) }, sunC: { value: new THREE.Color(1, 1, 1) }, key: { value: 0.07 }, rim: { value: 0.06 } };

// Éclairage des personnages, comme sur un plateau de tournage : une lumière principale douce (de côté, un peu haute) et un liseré, pour que les visages à la peau noire restent lisibles à l'ombre.
export function filmLight(m) {
  m.onBeforeCompile = sh => { bind(sh); sh.uniforms.zKey = U.key; sh.uniforms.zRim = U.rim; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float zKey,zRim;').replace('#include <opaque_fragment>', `{ vec3 zv=normalize(vViewPosition); float zw=clamp(dot(normal,normalize(vec3(.62,.5,.7)))*.62+.38,0.,1.), zr=pow(1.-clamp(dot(normal,zv),0.,1.),3.5)*clamp(normal.y*.6+.5,0.,1.); vec3 zh=normalize(zv+normalize(vec3(.62,.5,.7))); outgoingLight+=diffuseColor.rgb*vec3(1.,.94,.86)*zw*zw*zKey*2.2+vec3(1.,.93,.84)*pow(clamp(dot(normal,zh),0.,1.),26.)*zKey*.1+vec3(.8,.88,1.)*zr*zRim; }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'film'; return m;
}

const WEBP = new Set(['asphalt', 'laterite', 'sand', 'pave', 'concrete', 'plaster', 'tin', 'tin2', 'grass', 'palmbark', 'asphalt2', 'laterite2', 'sand2']);
const loader = new THREE.TextureLoader(), cache = {};
export function ptex(name, srgb) {
  if (!cache[name]) { const t = loader.load(`assets/tex/${name}.${WEBP.has(name.replace(/_[dna]$/, '')) ? 'webp' : 'jpg'}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache[name] = t; }
  return cache[name];
}
export function vtex(name, o = {}) { const k = 'veg/' + name; if (!cache[k]) { const t = loader.load(`assets/veg/${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) t.wrapS = THREE.RepeatWrapping; cache[k] = t; } return cache[k]; }

const NOISE = `
float zh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float zn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(zh(i),zh(i+vec2(1,0)),f.x),mix(zh(i+vec2(0,1)),zh(i+vec2(1,1)),f.x),f.y); }
float zf(vec2 p){ return zn(p)*.55+zn(p*2.13+3.1)*.3+zn(p*4.31+9.7)*.15; }`;
const VPAR = '#include <common>\nvarying highp vec3 vWP; varying vec3 vWN;';
const VPOS = `#include <project_vertex>
{ vec4 zp=vec4(transformed,1.); vec3 znn=objectNormal;
#ifdef USE_INSTANCING
 zp=instanceMatrix*zp; znn=mat3(instanceMatrix)*znn;
#endif
 vWP=(modelMatrix*zp).xyz; vWN=normalize(mat3(modelMatrix)*znn); }`;
function hook(mat, key, uniforms, edit) {
  mat.onBeforeCompile = sh => { bind(sh); Object.assign(sh.uniforms, uniforms); sh.vertexShader = sh.vertexShader.replace('#include <common>', VPAR).replace('#include <project_vertex>', VPOS); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vWP; varying vec3 vWN;\n' + NOISE); edit(sh); };
  mat.customProgramCacheKey = () => key; return mat;
}
const RIPPLE = `vec2 zrip(vec2 p,float t){ vec2 g=floor(p),f=fract(p)-.5; float h=zh(g); vec2 o=vec2(zh(g+7.),zh(g+13.))*.5-.25; float k=fract(t*1.3+h); vec2 d=f-o; float r=length(d); float w=sin((r-k*.5)*42.)*smoothstep(.09,.0,abs(r-k*.5))*(1.-k); return d/max(r,.02)*w; }`;

// ---------- Sols : mélange de couches, variation à grande échelle, flaques ----------
export function ground(mat, o = {}) {
  const u = { zWet: U.wet, zRain: U.rain, zTime: U.time, map2: { value: o.map2 || null }, map3: { value: o.map3 || null } };
  const RD = !!o.road; const D = `${o.map2 ? '#define Z2\n' : ''}${o.map3 ? '#define Z3\n' : ''}`;
  return hook(mat, `g:${RD}${!!o.map2}${!!o.map3}${o.hard || 0}${o.k2 || 0}`, u, sh => {
    const fix = t => (RD ? t.replace(/vMapUv|vNormalMapUv/g, '(vWP.xz*.32)') : t);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${D}uniform float zWet,zRain,zTime; uniform sampler2D map2,map3; float zPud,zMix; vec2 zUvB; ${RIPPLE}`)
      .replace('#include <map_fragment>', (RD ? 'float zEdge=1.-abs(vMapUv.x);' : '') + fix(`
        float zA=zf(vWP.xz*.031), zB=zf(vWP.xz*.17+5.); zMix=smoothstep(.38,.62,zB); zUvB=mat2(.8,.6,-.6,.8)*vMapUv*.61+.37;
        vec4 zc=mix(texture2D(map,vMapUv),texture2D(map,zUvB),zMix);
        #ifdef Z2
          vec3 z2=texture2D(map2,vMapUv*.83+.21).rgb; float zl=dot(zc.rgb,vec3(.33)); zc.rgb=mix(zc.rgb,z2*${(o.g2 || 1).toFixed(2)},smoothstep(${(o.k2 || 0.5).toFixed(2)},${((o.k2 || 0.5) + 0.12).toFixed(2)},zA*.75+zB*.35-zl*.25));
        #endif
        #ifdef Z3
          vec3 z3=texture2D(map3,vMapUv*1.4).rgb*1.5; float zg=zf(vWP.xz*.058+31.); zc.rgb=mix(zc.rgb,z3,smoothstep(.54,.66,zg+(z3.g-.12)*.5)*.85);
        #endif
        diffuseColor*=zc; diffuseColor.rgb*=mix(.74,1.2,zA)*mix(.9,1.08,zn(vWP.xz*1.7));
        zPud=smoothstep(.55,.5,zf(vWP.xz*.13+19.))*zWet; diffuseColor.rgb*=1.-zWet*${o.hard ? '.42' : '.34'}-zPud*.18;`) + (RD ? 'diffuseColor.a*=smoothstep(.02,.3,zEdge+(zB-.5)*.45+(zf(vWP.xz*1.3)-.5)*.22);' : ''))
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,mix(${o.hard ? '.3' : '.62'},.035,zPud),zWet);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'mix(texture2D(normalMap,' + (RD ? 'vWP.xz*.32' : 'vNormalMapUv') + '),texture2D(normalMap,zUvB),zMix)') + `
        { normal=normalize(mix(normal,nonPerturbedNormal,zPud*.96+zWet*.25)); if(zRain>.02&&zPud>.2){ vec2 r=zrip(vWP.xz*2.4,zTime)+zrip(vWP.xz*3.7+4.,zTime+.4); normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*.32*zRain); } }`);
  });
}

// bords ensablés de la chaussée : la couleur vient du vrai sol, la découpe est irrégulière
export function wear(mat, tex) {
  return hook(mat, 'wr', { zWet: U.wet, zD: { value: tex } }, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform float zWet; uniform sampler2D zD;').replace('#include <map_fragment>', `#include <map_fragment>
    { float k=smoothstep(.02,.12,diffuseColor.r-diffuseColor.b); float n=zf(vWP.xz*.9)*.6+zf(vWP.xz*.16)*.6; vec3 s=mix(texture2D(zD,vWP.xz*.3).rgb,texture2D(zD,vWP.zx*.17+.3).rgb,.5)*1.15; diffuseColor.rgb=mix(diffuseColor.rgb,s,k)*(1.-zWet*.35); diffuseColor.a*=mix(1.,smoothstep(.32,.78,n*.75+diffuseColor.a*.42),k); }`); });
}

// ---------- Murs : crépi photo, salissures, ombre au pied, fenêtres réellement en creux ----------
// roughnessMap : R = zone en creux, V = rugosité, B = métal/reflet
export function wall(mat, o = {}) {
  const w = o.w || 12.8, h = o.h || 12.4, N = o.glass ? 8 : 4, u = { zWet: U.wet, zSun: U.sun, zCol: { value: new THREE.Color(o.color || "#cfc4ae") }, zPl: { value: ptex('plaster_d', true) }, zPn: { value: ptex('plaster_n') } };
  return hook(mat, `w:${!!o.recess}${w}:${N}`, u, sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\nuniform float zWet; uniform vec3 zSun,zCol; uniform sampler2D zPl,zPn; vec2 zUv,zW; float zHole,zRev,zShade;`)
      .replace('#include <map_fragment>', `
        bool zx=abs(vWN.x)>abs(vWN.z); zW=vec2(zx?vWP.z:vWP.x,vWP.y); zUv=vMapUv; zHole=0.; zRev=0.; zShade=1.;
        #ifdef ZREC
        { float m0=texture2D(roughnessMap,zUv).r; if(m0>.5&&distance(cameraPosition,vWP)<90.){ vec3 T=normalize(vec3(vWN.z,0.,-vWN.x)),V=normalize(cameraPosition-vWP); float vn=max(dot(V,vWN),.12),d=.2; vec2 k=1./vec2(${w.toFixed(1)},${h.toFixed(1)});
          vec2 q=zUv-vec2(dot(V,T),V.y)/vn*d*k; float m1=texture2D(roughnessMap,q).r; if(m1>.5){ zUv=q; zHole=1.; } else zRev=1.;
          float sn=dot(zSun,vWN); if(sn>.05){ vec2 s=q+vec2(dot(zSun,T),zSun.y)/sn*d*k; if(texture2D(roughnessMap,s).r<.5) zShade=.42; } } }
        #endif
        vec4 zc=texture2D(map,zUv); if(zRev>.5) zc.rgb=zCol*.62;
        vec3 zp=texture2D(zPl,zW*.42).rgb; float zlum=dot(zp,vec3(.33))/.37; float zk=1.-max(zHole,step(.99,1.-texture2D(roughnessMap,vMapUv).g));
        zc.rgb*=mix(1.,zlum,.85*zk); float zs=zn(vec2(zW.x*1.9,zW.y*.16)),zg=zf(zW*.34+3.); zc.rgb*=1.-zk*(smoothstep(.55,.95,zs)*.2+smoothstep(.52,.8,zg)*.16);
        float zy=vWP.y; zc.rgb=mix(zc.rgb,zc.rgb*vec3(.66,.5,.38),zk*smoothstep(.9,.0,zy-zg*.7)*.7); zc.rgb*=mix(.5,1.,smoothstep(-.15,.85,zy)); zc.rgb*=zShade*(1.-zRev*.25);
        diffuseColor*=zc; diffuseColor.rgb*=1.-zWet*.22*(1.-zHole);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness; vec4 texelRoughness=texture2D(roughnessMap,zUv); roughnessFactor*=texelRoughness.g; if(zRev>.5) roughnessFactor=.9; roughnessFactor=mix(roughnessFactor,roughnessFactor*.6,zWet);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=metalness*texture2D(metalnessMap,zUv).b*(1.-zRev);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)/g, 'texture2D(normalMap,zUv)').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy+=(texture2D(zPn,zW*.42).xy*2.-1.)*.55*(1.-zHole);'))
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          { vec4 zE=texture2D(emissiveMap,zUv); totalEmissiveRadiance*=zE.rgb*(1.-zRev)*${w === 16 ? '(diffuseColor.rgb*2.2+.05)' : '(.55+diffuseColor.rgb)'};
          ${w === 16 ? '' : `vec2 zq=vMapUv*${N}.; float zi=zh(floor(zq)*.37+floor(dot(vWP.xz,vWN.xz)*.2)*.131+.5), zj=fract(zi*17.31), zl=fract(zi*91.7); vec3 zc2=zl>.93?vec3(.42,.62,1.):mix(vec3(1.,.56,.22),vec3(1.,.84,.58),zl); totalEmissiveRadiance*=zc2*step(.3,zi)*(.18+1.15*zj*zj)*mix(.55,1.15,fract(zq.y));`} }
        #endif`);
    if (o.recess) sh.fragmentShader = '#define ZREC\n' + sh.fragmentShader;
  });
}
// surfaces simples (crépi peint, béton, tôle) : juste patine et ombre au pied
export function aged(mat, k = 1) {
  return hook(mat, 'a:' + k, { zWet: U.wet }, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform float zWet;').replace('#include <map_fragment>', `#include <map_fragment>
    { bool zx=abs(vWN.x)>abs(vWN.z); vec2 q=abs(vWN.y)>.6?vWP.xz:vec2(zx?vWP.z:vWP.x,vWP.y); float g=zf(q*.31+2.); diffuseColor.rgb*=mix(1.,mix(.68,1.14,g),${k.toFixed(2)}); if(abs(vWN.y)<.6) diffuseColor.rgb*=mix(.55,1.,smoothstep(-.1,.7,vWP.y)); diffuseColor.rgb*=1.-zWet*.25; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor*=1.-zWet*.45;'); });
}

// ---------- Végétation : vent, lumière à travers les feuilles, bords nets de loin ----------
const WIND = amp => `
  { vec3 zo=vec3(0.);
  #ifdef USE_INSTANCING
    zo=instanceMatrix[3].xyz;
  #endif
  float zt=zTime*1.25+zo.x*.13+zo.z*.17, zh2=max(position.y-${amp.y0.toFixed(1)},0.); vec2 zd=vec2(sin(zt)+.5*sin(zt*2.3+1.),cos(zt*.9+.6)*.7);
  transformed.xz+=zd*zh2*${amp.a.toFixed(4)}*zWind; ${amp.f ? `transformed+=vec3(sin(zTime*4.1+position.x*3.+zo.x),sin(zTime*3.3+position.z*2.7),cos(zTime*3.7+position.y*3.1))*${amp.f.toFixed(4)}*zWind*uv.${amp.uv || 'y'};` : ''} }`;
export function foliage(mat, amp) {
  mat.onBeforeCompile = sh => { bind(sh); Object.assign(sh.uniforms, { zTime: U.time, zWind: U.wind, zSunV: U.sunV, zSunC: U.sunC }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zTime,zWind;').replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND(amp));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 zSunV,zSunC;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n { vec2 zz=vMapUv*vec2(textureSize(map,0)); vec2 dx=dFdx(zz),dy=dFdy(zz); float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a*=1.+l*.3; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float b=pow(max(dot(-normalize(vViewPosition),zSunV),0.),3.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.25,.5)*zSunC*(b*.55+.06); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  mat.customProgramCacheKey = () => 'f:' + JSON.stringify(amp); return mat;
}
export function foliageDepth(map, amp) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { zTime: U.time, zWind: U.wind }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float zTime,zWind;').replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND(amp)); };
  m.customProgramCacheKey = () => 'fd:' + JSON.stringify(amp); return m;
}

// ---------- Mer : houle, écume du rivage, reflets ----------
export function seaMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0f4f63, roughness: 0.09, metalness: 0.0, normalMap: ptex('water_n'), transparent: true });
  m.onBeforeCompile = sh => {
    bind(sh); Object.assign(sh.uniforms, { zTime: U.time }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float shore; varying float vS; varying highp vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\n vS=shore; vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying highp vec3 vWP; uniform float zTime; float zFoam;' + NOISE)
      .replace('#include <map_fragment>', `
        float n=zf(vWP.xz*.12), n2=zf(vWP.xz*.9+zTime*.25); float d=vS+n*7.-3.; float a=0.;
        for(int i=0;i<3;i++){ float ph=fract(zTime*.045+float(i)/3.); float c=mix(46.,1.5,ph); float w=d-c; float crest=smoothstep(3.2,0.,abs(w))*smoothstep(0.,.35,ph); a=max(a,crest*step(w,3.2)*(.35+.65*n2)); a=max(a,smoothstep(0.,9.,w)*smoothstep(14.,0.,w)*.55*step(.48,n2)*smoothstep(.2,.9,ph)); }
        a=max(a,smoothstep(3.5,.3,d+sin(zTime*.5)*1.6)*(.5+.5*n2)); zFoam=clamp(a,0.,1.);
        vec3 deep=vec3(.006,.055,.085), mid=vec3(.02,.17,.19), sh=vec3(.2,.34,.27); vec3 c=mix(sh,mid,smoothstep(0.,26.,d)); c=mix(c,deep,smoothstep(20.,150.,vS)); diffuseColor.rgb=mix(c,vec3(.93),zFoam); diffuseColor.a=mix(smoothstep(-.5,7.,d)*.55+.4,1.,zFoam)*smoothstep(-2.5,.5,d+sin(zTime*.5)*1.6);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.8,zFoam);')
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vWP.xz; vec3 a=texture2D(normalMap,p*.055+zTime*vec2(.012,.02)).xyz*2.-1., b=texture2D(normalMap,p*.021-zTime*vec2(.009,.012)).xyz*2.-1., c=texture2D(normalMap,p*.17+zTime*vec2(-.02,.03)).xyz*2.-1.; vec2 s=(a.xy*.5+b.xy*.7+c.xy*.35)*.42; normal=normalize((viewMatrix*vec4(normalize(vec3(s.x,1.,s.y)),0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'sea'; return m;
}

// Faisceau de lumière : bords fondus, plus dense près de la source, poussière qui dérive
export function beamMat(color, opacity = 0.2, up = false) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { c: { value: new THREE.Color(color) }, o: { value: opacity }, t: U.time },
    vertexShader: 'varying vec3 vN,vV; varying vec2 vU; varying vec3 vP; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-q.xyz; vU=uv; vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: `uniform vec3 c; uniform float o,t; varying vec3 vN,vV,vP; varying vec2 vU; void main(){ float e=abs(dot(normalize(vN),normalize(vV))); float y=${up ? '1.-vU.y' : 'vU.y'}; float d=.82+.18*sin(vP.y*.9+t*.7+vP.x*.6)*sin(vP.z*.7-t*.5+vP.y*.31); gl_FragColor=vec4(c*o*pow(e,2.4)*(.12+pow(y,1.7)*1.5)*d*2.1*smoothstep(0.,.06,y),1.); }` });
  Object.defineProperty(m, 'opacity', { get() { return m.uniforms.o.value; }, set(v) { if (m.uniforms) m.uniforms.o.value = v; } }); return m;
}
let _glow; export function glowTex() { if (_glow) return _glow; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.22, 'rgba(255,255,255,.85)'); r.addColorStop(0.5, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return _glow = new THREE.CanvasTexture(c); }
