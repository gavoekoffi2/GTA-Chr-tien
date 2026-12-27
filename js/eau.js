// L'eau : vagues qui gonflent, déferlent et lèchent la plage, lagunes et fleuves aux bords naturels, pirogues au large et cargos au mouillage.
import * as THREE from 'three';
import { bind } from './shading.js';
import { U, ptex, NOISE } from './surface.js';
import { objet, matiereLoin } from './rue.js';
import { foule } from './foule.js';

const V = v => ({ value: v }), cl = x => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const MER = -0.95; // niveau de la mer sous la route
// profil de la plage selon la distance au rivage (négatif = côté terre) : dos de sable, pente, fond
export const profil = d => (d < -15 ? 0 : d < 0 ? MER * Math.pow((d + 15) / 15, 1.5) : d < 14 ? MER - 1.3 * d / 14 : Math.max(-4.2, MER - 1.3 - (d - 14) * 0.045));

// ---------- la vague : même calcul pour l'image et pour ce qui flotte ----------
const fr = x => x - Math.floor(x), vh = n => fr(Math.sin(n * 12.9898) * 43758.5453), vn = x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return mix(vh(i), vh(i + 1), s); };
const phase = (d, x, t) => t * 0.115 + Math.log(1 + 0.0172 * Math.max(d, 0)) * 2.09 + 0.42 * Math.sin(x * 0.0107 + 1.3) + 0.2 * Math.sin(x * 0.031 - t * 0.02 + 0.7);
const force = (n, x) => ONDE.zCal.value * (0.5 + 0.65 * vn(x * 0.009 + (((n % 61) + 61) % 61) * 7.3));
export function vague(d, x, t) {
  const D = Math.max(d, 0), p = phase(d, x, t), n = Math.floor(p), f = p - n, wf = mix(0.065, 0.3, ss(12, 90, D)); let s = f < 0.5 ? ss(0.5 - wf, 0.5, f) : 1 - ss(0.5, 0.9, f); s = Math.pow(s, 1.35);
  return (D < 22 ? mix(0.26, 1, ss(0, 20, D)) : mix(1, 0.4, ss(22, 120, D))) * (force(n, x) * s * 1.2 - 0.2);
}
export const HOULE = /* glsl */`
uniform float zCal;
float vh(float n){ return fract(sin(n*12.9898)*43758.5453); }
float vn(float x){ float i=floor(x),f=x-i; f=f*f*(3.-2.*f); return mix(vh(i),vh(i+1.),f); }
float phase(float d,float x,float t){ return t*.115+log(1.+.0172*max(d,0.))*2.09+.42*sin(x*.0107+1.3)+.2*sin(x*.031-t*.02+.7); }
float force(float n,float x){ return zCal*(.5+.65*vn(x*.009+mod(n,61.)*7.3)); }
float front(float D){ return mix(.065,.3,smoothstep(12.,90.,D)); }
vec2 vague(float d,float x,float t){ float D=max(d,0.),p=phase(d,x,t),n=floor(p),f=p-n,wf=front(D); float s=f<.5?smoothstep(.5-wf,.5,f):1.-smoothstep(.5,.9,f); s=pow(max(s,0.),1.35); float a=force(n,x); return vec2((D<22.?mix(.26,1.,smoothstep(0.,20.,D)):mix(1.,.4,smoothstep(22.,120.,D)))*(a*s*1.2-.2),s*a); }`;

// ---------- la houle du large : quatre trains de vagues aux crêtes pincées, du simple clapot à la tempête ----------
const TR = [[58, 1.5, 0.25, -0.97], [37, 0.8, -0.2, -0.98], [21, 0.42, 0.55, -0.835], [13, 0.22, -0.6, -0.8]].map(([l, a, x, z]) => { const k = 2 * Math.PI / l; return { l, k, a, x, z, w: Math.sqrt(9.81 * k) }; }), TA = TR.reduce((s, q) => s + q.a, 0);
function houle(x, z, t) { let h = 0; for (let i = 0; i < 4; i++) { const q = TR[i], n = i + 1; h += q.a * (0.72 + 0.28 * Math.sin((x * 0.013 + z * 0.009 + t * 0.04) * n + i * 1.9)) * (2 * Math.exp(Math.sin(q.k * (x * q.x + z * q.z) - q.w * t) - 1) - 0.9316); } return h; }
const N6 = x => { const s = x.toFixed(6); return s; }, LARGE = /* glsl */`
vec4 houle(vec2 p,float t,float zl){ vec4 r=vec4(0.); float m,e,h,f;
${TR.map((q, i) => ` h=${N6(q.k)}*dot(p,vec2(${N6(q.x)},${N6(q.z)}))-${N6(q.w)}*t; m=${N6(q.a)}*(.72+.28*sin((p.x*.013+p.y*.009+t*.04)*${i + 1}.+${N6(i * 1.9)})); e=2.*exp(sin(h)-1.); f=smoothstep(${N6(q.l * 26)},${N6(q.l * 8)},zl); r.x+=m*(e-.9316); r.yz+=m*f*e*cos(h)*${N6(q.k)}*vec2(${N6(q.x)},${N6(q.z)}); r.w+=m*e;`).join('\n')}
 r.w*=${N6(0.5 / TA / 0.86)}; return r; }`;
// ce que la mer partage avec les pirogues : force de la houle et nappe fine (centre, rayon), coques, sillage, rivage
const M4 = () => new THREE.Matrix4(), V4 = (...a) => new THREE.Vector4(...a), SILV = new THREE.DataTexture(new Uint8Array([0, 128, 128, 255]), 1, 1); SILV.needsUpdate = true;
export const ONDE = { zCal: V(1), zTmp: V(V4()), zBat: V([M4(), M4()]), zBt: V([V4(), V4()]), zSil: V(SILV), zSl: V(V4(0, 0, 1, 1)), zRiv: V(null), zRi: V(V4()) };
// forme de la grande pirogue (mêmes formules que tools/blender/mer/bateau.py) : demi-largeur de la coque à la hauteur y
const COQUE = /* glsl */`
float coque(float u,float y){ float b=.05+.92*pow(max(0.,sin(3.14159*pow(u,.94))),.56), k=-.46+pow(abs(u*2.-1.),4.2), g=.62+1.1*pow(max(0.,u*2.-1.),2.7)+.6*pow(max(0.,1.-u*2.),2.3); if(y<k||y>g+1.4) return -1.; float c=1.-pow(clamp((y-k)/(g-k),0.,1.),1.087); return b*pow(max(0.,1.-c*c),.37); }`;

// ---------- sillage : petite simulation de vagues autour de la pirogue, avec l'écume qu'elle laisse ----------
export class Sillage {
  constructor(q) { const hi = q === 'high', N = this.N = hi ? 256 : 128, px = this.px = hi ? 0.5 : 0.6; this.A = new Float32Array(N * N); this.B = new Float32Array(N * N); this.F = new Float32Array(N * N); this.D = new Uint8Array(N * N * 4); this.ex = new Float32Array(N); this.ez = new Float32Array(N); this.c2 = (2.8 / 30 / px) ** 2; this.t = 0; this.cx = this.cz = 0;
    const t = this.tex = new THREE.DataTexture(this.D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; for (let i = 0; i < N * N; i++) { this.D[i * 4 + 1] = this.D[i * 4 + 2] = 128; this.D[i * 4 + 3] = 255; } t.needsUpdate = true; }
  // soulève (h > 0) ou creuse l'eau sur un rayon r, et laisse de l'écume f
  pousse(x, z, r, h, f = 0) { const p = this.px, M = this.N - 1, n = Math.ceil(r / p), i0 = Math.floor(x / p), j0 = Math.floor(z / p); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const dx = (i0 + i + 0.5) * p - x, dz = (j0 + j + 0.5) * p - z, k = 1 - (dx * dx + dz * dz) / (r * r); if (k <= 0) continue; const o = ((j0 + j) & M) * this.N + ((i0 + i) & M), w = k * k; this.A[o] += h * w; if (f) this.F[o] = Math.min(1, Math.max(this.F[o], f * Math.min(1, k * 2.2))); } }
  bord(E, c) { const N = this.N, M = N - 1, i0 = Math.floor(c / this.px), H = N / 2; for (let i = 0; i < N; i++) { let d = (i - i0) & M; if (d >= H) d -= N; const a = Math.abs(d) / H; E[i] = a > 0.82 ? Math.max(0, 1 - (a - 0.82) * 1.7) : 1; } }
  update(dt, cx, cz) {
    this.t += dt; if (this.t < 1 / 30) return; const m = Math.min(2, this.t * 30 | 0); this.t = Math.min(this.t - m / 30, 1 / 30); this.cx = cx; this.cz = cz; this.bord(this.ex, cx); this.bord(this.ez, cz); const N = this.N, M = N - 1, D = this.D, F = this.F, ex = this.ex, c2 = this.c2, g = 127 / (2 * this.px) * 1.4;
    for (let s = 0; s < m; s++) { const A = this.A, B = this.B, last = s === m - 1;
      for (let j = 0; j < N; j++) { const o = j * N, u = ((j - 1) & M) * N, d = ((j + 1) & M) * N, ej = this.ez[j] * 0.9945; for (let i = 0; i < N; i++) { const q = o + i, l = A[o + ((i - 1) & M)], r = A[o + ((i + 1) & M)], a = A[u + i], b = A[d + i], v = A[q], e = ej * ex[i]; B[q] = (2 * v - B[q] + c2 * (l + r + a + b - 4 * v)) * e; let f = F[q]; if (f > 0) F[q] = f = Math.max(0, f * (0.9935 * (e < 0.99 ? e : 1)) - 0.0012); if (last) { const k = q * 4, sx = (r - l) * g + 128, sz = (b - a) * g + 128; D[k] = f * 255; D[k + 1] = sx < 0 ? 0 : sx > 255 ? 255 : sx; D[k + 2] = sz < 0 ? 0 : sz > 255 ? 255 : sz; } } }
      this.A = B; this.B = A; }
    this.tex.needsUpdate = true; ONDE.zSil.value = this.tex; ONDE.zSl.value.set(cx, cz, 1 / (N * this.px), N * this.px);
  }
  dispose() { this.tex.dispose(); ONDE.zSil.value = SILV; ONDE.zSl.value.set(0, 0, 1, 1); }
}

// écume : dentelle à deux tailles et bulles fines, dans une petite image qui se répète
let _mousse; function mousse() {
  if (_mousse) return _mousse; const N = 256, D = new Uint8Array(N * N * 4); let sd = 9; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  [[7, 1], [4, 1], [22, 0]].forEach(([g, bord], c) => { const P = []; for (let i = 0; i < g * g; i++) P.push(r(), r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = 0.022 * (c < 2 ? 1 : 0), u = fr(x / N + w * Math.sin(y / N * 12.566) + w * 0.6 * Math.sin((x + y) / N * 25.13) + 1) * g, v = fr(y / N + w * Math.sin(x / N * 12.566 + 1) + 1) * g, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let k = -1; k < 2; k++) { const o = (((j + k + g) % g) * g + ((i + q + g) % g)) * 2, d = Math.hypot(i + q + P[o] - u, j + k + P[o + 1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; } D[(y * N + x) * 4 + c] = 255 * (bord ? 1 - cl((b - a) * 1.35) : cl(1 - a * 1.2)); D[(y * N + x) * 4 + 3] = 255; } });
  const t = _mousse = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function matMer(q, nappe) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, normalMap: ptex('water_n'), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), fin = q !== 'low';
  m.onBeforeCompile = sh => {
    bind(sh); Object.assign(sh.uniforms, { zTime: U.time, tF: V(mousse()), zSun: U.sun, zSunC: U.sunC, zRain: U.rain, zEx: U.ex }, ONDE);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${nappe ? 'uniform sampler2D zRiv; uniform vec4 zRi; float rive(float x){ float f=clamp((x-zRi.x)*zRi.y,0.,zRi.z-.001); int i=int(f); return mix(texelFetch(zRiv,ivec2(i,0),0).r,texelFetch(zRiv,ivec2(i+1,0),0).r,f-float(i)); }' : 'attribute float shore,sable;'} uniform vec4 zTmp; varying vec4 vO; varying float vS,vP,vC; varying vec2 vG; varying highp vec3 vWP; uniform float zTime;` + HOULE + LARGE)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { ${nappe ? 'vec2 zp=position.xz*zTmp.w+zTmp.yz; float ri=rive(zp.x), shore=max(zp.y-ri,24.), sable=-4.2; zp.y=ri+shore; transformed=vec3(zp.x,0.,zp.y); vec4 ho=houle(zp,zTime,0.); vO=ho;' : 'vO=vec4(0.);'}
        float zx=transformed.x; vS=shore; vP=phase(shore,zx,zTime); vec2 h=vague(shore,zx,zTime); vC=h.y; vG=vec2(vague(shore,zx+1.5,zTime).x-h.x,0.)/1.5; vG.y=(vague(shore+.7,zx,zTime).x-vague(shore-.7,zx,zTime).x)/1.4*step(.8,shore);
        transformed.y=max(${MER.toFixed(2)}+h.x,sable+.03); ${nappe ? 'transformed.y+=ho.x*zTmp.x*smoothstep(26.,80.,shore)*(1.-smoothstep(.62,.94,length(position.xz)));' : ''} vWP=transformed; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS,vP,vC; varying vec2 vG; varying highp vec3 vWP; uniform float zTime,zRain; uniform sampler2D tF; uniform vec3 zSun,zSunC; uniform float zEx; float zMo,zMou,zCr,zSec; varying vec4 vO; uniform vec4 zTmp,zBt[2],zSl; uniform mat4 zBat[2]; uniform sampler2D zSil; vec4 ho; vec2 zSo; float zEa,zOmb;' + HOULE + LARGE + COQUE)
      .replace('#include <map_fragment>', `
        ${nappe ? '' : 'if(zTmp.w>1.&&vS>25.5&&distance(vWP.xz,zTmp.yz)<zTmp.w*.985) discard;'}
        // la coque garde l'eau dehors : on ne dessine pas la mer dans la pirogue ; ombre et écume le long du bord
        zOmb=1.; float zEc=0.; for(int i=0;i<2;i++){ if(zBt[i].x<.5) continue; vec3 b=(zBat[i]*vec4(vWP,1.)).xyz; float u=b.z/10.6+.5; if(u<-.05||u>1.05||abs(b.x)>2.4) continue; float x=coque(clamp(u,0.,1.),b.y); if(u>0.&&u<1.&&abs(b.x)<x-.02) discard; float e=abs(b.x)-max(x,0.); zOmb=min(zOmb,mix(.4,1.,smoothstep(-.05,1.1,e))); zEc=max(zEc,smoothstep(.75,.0,e)*zBt[i].y); }
        zEa=zTmp.x*smoothstep(26.,80.,vS); ho=vO; ${fin ? 'if(zTmp.x>.02) ho=houle(vWP.xz,zTime,length(vWP-cameraPosition));' : ''}
        vec4 si=texture2D(zSil,vWP.xz*zSl.z); vec2 sq=abs(vWP.xz-zSl.xy); float sf=smoothstep(zSl.w*.47,zSl.w*.36,max(sq.x,sq.y)); zSo=(si.gb-.502)*sf*1.43;
        float D=max(vS,0.),n0=floor(vP),f0=vP-n0,w=f0-.5,wf=front(D),am=force(n0,vWP.x),Db=12.+15.*am+7.*(vn(vWP.x*.047+n0*3.1)-.5); vec2 q=vWP.xz;
        // dentelle d'écume : une posée sur l'eau, une qui roule avec la vague
        float l1=texture2D(tF,q*.085+vec2(.02,-.013)*zTime*.5).r,l2=texture2D(tF,q*.037+.3).g,l3=texture2D(tF,q*.33+vec2(0.,-.02)*zTime).b; float lace=l1*.5+l2*.3+l3*.28;
        vec2 qr=vec2(q.x,w*30.+n0*17.3); ${fin ? 'float r1=texture2D(tF,qr*vec2(.07,.13)).r,r2=texture2D(tF,qr*vec2(.19,.31)+.37).r,r3=texture2D(tF,qr*vec2(.47,.6)+vec2(0.,zTime*.3)).b;' : 'float r1=l1,r2=texture2D(tF,qr*vec2(.19,.31)+.37).r,r3=l3;'} float lr=r1*.42+r2*.4+r3*.3;
        float m0=floor(vP-.5),u=vP-.5-m0, br=smoothstep(Db+2.,Db-4.,D), gr=vn(q.x*.31+n0*5.)*.6+vn(q.x*.083+n0*9.)*.7; float roll=br*smoothstep(-wf*1.3,-wf*.55,w)*smoothstep(.075,-.02,w); float trace=smoothstep(33.,15.,D)*exp(-u*3.1)*(.55+.45*gr); float moutons=smoothstep(.045,.0,abs(w))*smoothstep(Db+9.,Db,D)*.8;
        float k=roll*(.62+.42*gr), k2=max(trace,moutons*am); zMo=max(smoothstep(1.02-k,1.4-k,lr)*step(.02,k),smoothstep(1.02-k2,1.32-k2,lace)*step(.02,k2));
        // au large : crêtes qui blanchissent et longues traînées d'écume dans le vent, puis le sillage des pirogues
        { float te=smoothstep(.22,.95,zTmp.x)*smoothstep(26.,80.,vS), br2=smoothstep(.55,.82,ho.w+(vn(dot(q,vec2(.11,.05))+zTime*.13)-.5)*.34)*te, st; vec2 vv=vec2(dot(q,vec2(.97,.25))+l2*1.1,dot(q,vec2(.25,-.97))); st=pow(1.-abs(2.*zn2d(vv*vec2(.31,.026)+vec2(0.,zTime*.03))-1.),11.)*.8+pow(1.-abs(2.*zn2d(vv*vec2(.83,.06)+7.)-1.),9.)*.5; st*=smoothstep(.3,.85,lace+l3*.25)*(.35+.65*ho.w); zMo=max(zMo,max(smoothstep(1.02-br2,1.36-br2,lace+.12)*step(.02,br2),min(.6,st)*te));
          float tr=max(si.r*sf*1.12,zEc), fi=texture2D(tF,q*.47+vec2(.11,.03)*zTime*.3).r, vo=1.-l3, de=l1*.3+fi*.42+vo*vo*.5; zMo=max(zMo,smoothstep(1.02-tr,1.5-tr,de+.16)*step(.01,tr)*min(1.,.45+tr)); }
        // la vague meurt sur le sable : nappe mince qui monte, s'arrête, puis se retire
        float a2=force(m0,vWP.x), r=sin(3.14159*pow(u,.55)), lob=vn(vWP.x*.3+m0*5.)*1.9+vn(vWP.x*1.1+m0*3.)*.7+vn(vWP.x*3.9+m0)*.25-1.4, R=1.6+6.2*a2, e=.4-(R+lob)*r, eM=.4-R-lob; float nap=smoothstep(e-.04,e+.3,vS);
        float lis=exp(-abs(vS-e-.12)*(u<.3?1.5:4.))*(u<.3?1.:.5)*smoothstep(1.02,.8,u); float bas=smoothstep(3.,.5,vS); zMo=mix(zMo,max(zMo*.9,smoothstep(1.-lis*1.25,1.2-lis*1.25,lace*.8+.22)),bas);
        float mark=smoothstep(.2,.0,abs(vS-eM-.1))*smoothstep(.28,.34,u)*(1.-u)*smoothstep(.45,.7,l3+l1*.3)*.7; zMou=smoothstep(-9.6,-6.2,vS+lob*.55);
        vec3 fond=vec3(.004,.029,.045), mid=vec3(.009,.07,.078), bord=vec3(.13,.155,.105); vec3 c=mix(bord,mid,smoothstep(0.,20.,D)); c=mix(c,fond,smoothstep(16.,130.,vS)); c*=.86+.28*zn2d(q*.013+zTime*.006); c=mix(c,vec3(.017,.036,.04)*(.55+1.1*ho.w),clamp(zEa*1.1,0.,.85));
        float creux=mix(.46,1.,smoothstep(.2,.85,mix(lace,lr,step(k2,k))))*mix(1.,.74,roll*smoothstep(-wf*.5,-wf*1.2,w)); vec3 mo=vec3(.7,.735,.745)*creux; zCr=vC*smoothstep(Db+16.,Db-5.,D)*(1.-zMo); zCr=max(zCr,smoothstep(.55,1.,ho.w)*min(1.,zEa*1.6)*(1.-zMo)); mo*=mix(.72,1.,zOmb); c*=zOmb;
        float al=mix(.5,1.,smoothstep(.5,8.,D)); al=mix(al,mix(.42,.16,smoothstep(.2,.9,u)),bas*(1.-smoothstep(-.5,2.6,vS)))*mix(1.,nap,bas); al=max(al,zMo*mix(1.,nap,bas)); c=mix(c,mo,zMo);
        zSec=(1.-nap*bas)*bas; float aw=max(al*(1.-zSec),zSec*max(zMou*.6,mark)); vec3 cs=mix(vec3(.075,.054,.033),mo,clamp(mark*1.4,0.,1.)); c=mix(c,cs,zSec); zMo=mix(zMo,mark,zSec); diffuseColor=vec4(c,aw);`)
      .replace('#include <roughnessmap_fragment>', 'float zDi=length(vWP-cameraPosition); float roughnessFactor=mix(mix(.07,.3,smoothstep(30.,800.,zDi)),.86,zMo); roughnessFactor=mix(roughnessFactor,mix(.1,.5,smoothstep(.1,1.,u)),zSec*(1.-zMo)); roughnessFactor+=zRain*.12;')
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vWP.xz; vec3 a=texture2D(normalMap,p*.048+zTime*vec2(.010,-.017)).xyz*2.-1., b=texture2D(normalMap,p*.0173-zTime*vec2(.006,.009)).xyz*2.-1.; ${fin ? 'vec3 c=texture2D(normalMap,p*.19+zTime*vec2(-.021,-.031)).xyz*2.-1.,e2=texture2D(normalMap,qr*vec2(.16,.24)).xyz*2.-1.;' : 'vec3 c=a,e2=b;'}
        vec2 s=(a.xy*.55+b.xy*.8+c.xy*.4)*.4*mix(.12,1.,smoothstep(0.,22.,vS)); s*=1.+zRain*.6+zEa*.9; s*=1.-zSec*.7; vec3 nw=vec3(-vG.x*1.5,1.,-vG.y*1.25); nw.xz-=ho.yz*zEa; nw.xz-=zSo*1.5; nw.xz+=s+e2.xy*zMo*.85*(1.-bas*.7); vec2 vers=normalize(cameraPosition.xz-vWP.xz+1e-3); nw.xz+=vers*(.03+.2*smoothstep(15.,420.,zDi))*(1.-zSec); nw=normalize(nw); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec3 zv=normalize(vWP-cameraPosition); float zb=pow(max(dot(zv,zSun),0.),3.); totalEmissiveRadiance+=vec3(.014,.09,.07)*zSunC*zCr*(.55+2.2*zb); }')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=mix(.6,.25,zMo); if(zSec>.5) material.specularColor*=mix(1.,.0,smoothstep(.0,.6,1.-zMou));')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 sp=reflectedLight.directSpecular; float lp=max(sp.r,max(sp.g,sp.b)), kp=zEx*mix(7.,.75,zSec); reflectedLight.directSpecular*=kp/(kp+lp); }');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'float zh2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float zn2d(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(zh2(i),zh2(i+vec2(1,0)),f.x),mix(zh2(i+vec2(0,1)),zh2(i+vec2(1,1)),f.x),f.y); }\nvoid main() {');
  };
  m.defines.ZEAU = m.defines.ZMER = ''; m.customProgramCacheKey = () => 'mer' + fin + !!nappe; return m;
}

// ---------- plage : sable piétiné et tassé par les traces, laisse de mer, sable lavé puis mouillé ----------
function matPlage(w, q, bord) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ptex('plage_d', true), roughness: 0.96, metalness: 0, ...(q === 'low' ? {} : { normalMap: ptex('plage_n') }), ...(bord ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } : {}) });
  m.onBeforeCompile = sh => {
    bind(sh); Object.assign(sh.uniforms, { zGr: V(ptex('grain_d', true)), zEau: w.eauU.zEau, zEo: w.eauU.zEo, zWet: U.wet, zEx: U.ex });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float shore; varying float vS; varying highp vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vS=shore; vWP=transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying highp vec3 vWP; uniform sampler2D zGr,zEau; uniform vec4 zEo; uniform float zWet,zEx; float zLav,zHum,zK; const mat2 zM=mat2(.8,.6,-.6,.8);' + NOISE)
      .replace('#include <map_fragment>', `
        vec2 q0=vWP.xz, q=q0+(vec2(zn(q0*.11),zn(q0*.11+9.))-.5)*5.; float n=zf(q*.09), n2=zf(q*.021+7.), lob=(zn(vec2(q.x*.17,3.))-.5)*3.+(zn(vec2(q.x*.83,9.))-.5)*1.1, hm=-10.9+lob, zd=length(vWP-cameraPosition), pr=smoothstep(30.,4.,zd);
        zLav=smoothstep(hm-.5,hm+.9,vS); zHum=smoothstep(-9.6,-5.8,vS+lob*.6); zK=smoothstep(.36,.64,n2);
        vec3 a=mix(vec3(1.),mix(texture2D(map,q/13.).rgb,texture2D(map,(zM*q)/8.3+.37).rgb,zK)*2.38,.8), g=mix(texture2D(zGr,q/1.7).rgb,texture2D(zGr,(zM*q)/3.1).rgb,.4)*2.38;
        vec3 c=mix(a,vec3(1.),zLav*.93)*mix(vec3(1.),g,.4+.6*pr)*vec3(.505,.385,.24)*(.82+.36*n); c=mix(c,c*vec3(.86,.83,.78),zLav); c*=mix(vec3(1.),vec3(.6,.57,.52),zHum);
        float dl=abs(vS-hm+.35*(n-.5)*4.), br=zn(q*vec2(2.7,5.5))*.45+zn(q*13.)*.36+(zn(q*37.)*.5+zn(q*83.)*.5-.5)*.5*pr+.1; c=mix(c,vec3(.05,.037,.022),smoothstep(.7,.05,dl)*smoothstep(.62,.78,br)*.75); c=mix(c,vec3(.6,.55,.46),step(.955,zn(q*21.+3.))*smoothstep(3.5,.5,abs(vS-hm+1.))*pr*.7);
        float we=texture2D(zEau,(q-zEo.xy)*zEo.zw).r+(n-.5)*.16; c*=mix(vec3(1.),vec3(.45,.42,.38),smoothstep(.16,.44,we)); zHum=max(zHum,smoothstep(.2,.45,we)); c*=mix(vec3(1.),vec3(.52,.48,.43),zWet);
        diffuseColor=vec4(c,${bord ? 'smoothstep(-75.,-60.,vS+(zf(q*.13)-.5)*17.)' : '1.'});`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.55,zHum); roughnessFactor=mix(roughnessFactor,.6,zWet);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 sp=reflectedLight.directSpecular; float lp=max(sp.r,max(sp.g,sp.b)), kp=zEx*.6; reflectedLight.directSpecular*=kp/(kp+lp); }');
    if (q !== 'low') sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 na=texture2D(normalMap,q/13.).xy*2.-1., nb=(texture2D(normalMap,(zM*q)/8.3+.37).xy*2.-1.)*zM; vec2 s=mix(na,nb,zK)*(1.-zLav*.94)*(1.-zWet*.3); normal=normalize(normal+(viewMatrix*vec4(s.x,0.,s.y,0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'plage' + (q === 'low') + !!bord; return m;
}
// bande de terrain qui suit le rivage, du pied des cocotiers jusque sous l'eau
function bande(w, S, xa, xb, pas) {
  const P = [], N = [], A = [], Uv = [], I = [], n = S.length; let c = 0; for (let x = xa; x <= xb + 0.1; x += pas, c++) { const z0 = w.shoreZ(x), sl = (w.shoreZ(x + 6) - w.shoreZ(x - 6)) / 12; for (const d of S) { const k = (profil(d + 0.6) - profil(d - 0.6)) / 1.2; P.push(x, profil(d), z0 + d); const l = Math.hypot(k * sl, 1, k); N.push(k * sl / l, 1 / l, -k / l); A.push(d); Uv.push(x / 13, (z0 + d) / 13); } }
  for (let i = 0; i < c - 1; i++) for (let j = 0; j < n - 1; j++) { const o = i * n + j; I.push(o, o + 1, o + n, o + n, o + 1, o + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute('shore', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
}

// ---------- lagunes et fleuves : bord vaseux et découpé, eau sombre, rides du vent ----------
function matDouce(w, q) {
  const afr = w.afr, m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, normalMap: ptex('water_n'), transparent: true });
  const F = afr ? 'vec3(.012,.026,.02)' : w.cfg.water === 'river' ? 'vec3(.03,.05,.042)' : 'vec3(.012,.04,.05)', B = afr ? 'vec3(.085,.07,.04)' : 'vec3(.05,.06,.045)';
  m.onBeforeCompile = sh => {
    bind(sh); Object.assign(sh.uniforms, { zTime: U.time, zRain: U.rain, zEau: w.eauU.zEau, zEo: w.eauU.zEo }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vWP; uniform float zTime,zRain; uniform sampler2D zEau; uniform vec4 zEo; float zBo;' + NOISE)
      .replace('#include <map_fragment>', `
        float e=texture2D(zEau,(vWP.xz-zEo.xy)*zEo.zw).r; float g=zf(vWP.xz*.42)-.5; ${afr ? 'e+=g*.2;' : 'e=1.;'} float al=${afr ? 'smoothstep(.43,.53,e)' : '1.'}; zBo=${afr ? 'smoothstep(.95,.5,e)' : '0.'};
        vec3 c=mix(${F},${B},zBo*zBo); c*=.8+.45*zf(vWP.xz*.021+4.); float ec=${afr ? 'smoothstep(.5,.515,e)*smoothstep(.55,.525,e)*smoothstep(.5,.8,zn(vWP.xz*4.7+zTime*.05)*.6+zn(vWP.xz*13.)*.45)' : '0.'}; c=mix(c,vec3(.26,.245,.19),ec*.45); diffuseColor=vec4(c,al*mix(1.,.72,zBo));`)
      .replace('#include <roughnessmap_fragment>', 'float zVe=smoothstep(.42,.66,zf(vWP.xz*.017+zTime*.013)); float zDi=length(vWP-cameraPosition); float roughnessFactor=mix(.035,.13,zVe)+.1*smoothstep(60.,700.,zDi)+zRain*.12;')
      .replace('#include <normal_fragment_maps>', `{ vec2 p=vWP.xz; vec3 a=texture2D(normalMap,p*.11+zTime*vec2(.008,.013)).xyz*2.-1., b=texture2D(normalMap,p*.037-zTime*vec2(.006,.004)).xyz*2.-1.; vec2 s=(a.xy*.6+b.xy*.6)*mix(.045,.2,zVe)*(1.+zRain); vec2 vers=normalize(cameraPosition.xz-p+1e-3); s+=vers*.06*smoothstep(40.,400.,zDi); normal=normalize((viewMatrix*vec4(normalize(vec3(s.x,1.,s.y)),0.)).xyz); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.55;');
  };
  m.defines.ZEAU = ''; m.customProgramCacheKey = () => 'douce' + afr + w.cfg.water; return m;
}

const VIDE = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); VIDE.needsUpdate = true;
export const eauVide = () => ({ zEau: V(VIDE), zEo: V(new THREE.Vector4(0, 0, 0, 0)) });

export class Eau {
  constructor(w) { this.w = w; this.q = w.q; this.barques = []; }
  // plage et surface de la mer, par tronçons de rivage
  mer(xa, xb) {
    const w = this.w, q = this.q; { const n = 1024, x0 = xa, dx = (xb - xa) / (n - 1), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = w.shoreZ(x0 + i * dx); const t = this.rivT = new THREE.DataTexture(a, n, 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; ONDE.zRiv.value = t; ONDE.zRi.value.set(x0, 1 / dx, n - 1, 1); if (q === 'high') this.rivU = new THREE.Vector4(x0, 1 / dx, n - 1, 1); ONDE.zTmp.value.set(0, 0, 0, 0); for (const b of ONDE.zBt.value) b.set(0, 0, 0, 0); this.force = 0; this.cible = null; }
    const mp = matPlage(w, q, false), mb = matPlage(w, q, true), T = 504;
    for (let x = xa; x < xb; x += T) for (const [S, m] of [[[-58, -46, -34, -24, -19, -16, -14, -12, -10, -8, -6, -4, -2, 0, 3, 8, 14, 40, 80], mp], [[-78, -68, -58], mb]]) { const o = new THREE.Mesh(bande(w, S, x, Math.min(xb, x + T), 12), m); o.receiveShadow = true; if (m === mb) o.renderOrder = -3; w.group.add(o); }
    const D = [-13, -11]; for (let d = -10; d < 4; d += q === 'low' ? 1.6 : 0.8) D.push(d); for (let d = 4; d < 38; d += q === 'high' ? 1 : q === 'medium' ? 1.4 : 2.2) D.push(d); for (let d = 38; d < 5200; d *= q === 'low' ? 1.16 : 1.075) D.push(d); if (q !== 'high') this.A = D;
    const B = w.bounds, sx = q === 'high' ? 4 : q === 'medium' ? 7 : 12, mat = matMer(q), bloc = 36, xs = []; for (let x = xa - 3000; x < B.x0 - 80; x += 90) xs.push(x); for (let x = B.x0 - 80; x < B.x1 + 80; x += sx) xs.push(x); for (let x = B.x1 + 80; x < xb + 3000; x += 90) xs.push(x);
    for (let k = 0; k < xs.length - 1; k += bloc) { const C = xs.slice(k, k + bloc + 1), n = D.length, P = [], Nn = [], Uv = [], Sh = [], Sa = [], I = []; for (const x of C) { const z0 = w.shoreZ(x); for (const d of D) { P.push(x, MER, z0 + d); Nn.push(0, 1, 0); Uv.push(x / 10, d / 10); Sh.push(d); Sa.push(profil(d)); } } for (let i = 0; i < C.length - 1; i++) for (let j = 0; j < n - 1; j++) { const o = i * n + j; I.push(o, o + 1, o + n, o + n, o + 1, o + n + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute('shore', new THREE.Float32BufferAttribute(Sh, 1)); g.setAttribute('sable', new THREE.Float32BufferAttribute(Sa, 1)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = q !== 'low'; m.renderOrder = -2; w.group.add(m); }
    this.large();
  }
  // nappe fine : des anneaux de plus en plus larges autour de la pirogue, pour que les vagues aient un vrai relief
  disque() {
    if (this.fin) return this.fin; const q = this.q, na = q === 'high' ? 144 : q === 'medium' ? 104 : 76, R = this.R = q === 'high' ? 400 : q === 'medium' ? 300 : 210, p0 = q === 'high' ? 0.9 : q === 'medium' ? 1.1 : 1.5, rs = [0]; for (let r = p0; r < R; r = Math.max(r + p0, r * (1 + 6.2832 / na))) rs.push(r); rs.push(R); const P = [], Nn = [], Uv = [], I = [], n = na + 1;
    for (const r of rs) for (let i = 0; i <= na; i++) { const a = i / na * 6.283185; P.push(Math.cos(a) * r / R, 0, Math.sin(a) * r / R); Nn.push(0, 1, 0); Uv.push(0, 0); } for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < na; i++) { const o = j * n + i; I.push(o, o + 1, o + n, o + n, o + 1, o + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(I); const m = this.fin = new THREE.Mesh(g, matMer(q, true)); m.frustumCulled = false; m.receiveShadow = q !== 'low'; m.renderOrder = -2; m.visible = false; this.w.group.add(m); return m;
  }
  // en mer : la nappe suit la pirogue ; f = force voulue de la houle (0 calme plat, 1 tempête), null = on est à terre
  suivre(x, z, f) { const m = this.disque(), T = ONDE.zTmp.value; this.cible = f; m.visible = f !== null; if (f === null) T.w = 0; else { T.y = x; T.z = z; T.w = this.R; } }
  // hauteur exacte de l'eau, la même que celle dessinée par la carte graphique (maille large en qualité basse : on suit ses facettes)
  h(x, z) { const d = z - this.w.shoreZ(x), t = U.time.value, T = ONDE.zTmp.value; let y = MER, A = this.A, j = 0; if (A && T.w <= 1 && d > 14 && d < 4000) { while (A[j + 1] < d) j++; y += mix(vague(A[j], x, t), vague(A[j + 1], x, t), (d - A[j]) / (A[j + 1] - A[j])); } else y += vague(d, x, t); if (T.w > 1 && T.x > 0 && d > 26) { const r = Math.hypot(x - T.y, z - T.z) / T.w; if (r < 0.94) y += houle(x, z, t) * T.x * ss(26, 80, d) * (1 - ss(0.62, 0.94, r)); } return y; }
  // au large : cargos qui attendent le port, pirogues de pêche posées sur la houle
  large() {
    const w = this.w, B = w.bounds, mid = (B.x0 + B.x1) / 2, L = B.x1 - B.x0, r = k => vh(k * 3.7 + 1), g = objet('cargo0'); if (!g) return; const d = this.o = new THREE.Object3D();
    const C = [[-0.62, 1500, 0.35], [-0.3, 2300, -0.2], [-0.04, 1150, 0.12], [0.22, 2700, 0.5], [0.41, 1750, -0.35], [0.7, 1350, 0.22]], im = this.cargos = new THREE.InstancedMesh(g, matiereLoin(w), C.length); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.navires = C.map(([u, z, h], i) => { const x = mid + u * L; im.setColorAt(i, new THREE.Color(['#8c2f24', '#1f3f5c', '#2b2f33', '#7a2a22', '#1d5a4a', '#33485a'][i])); return [x, MER - 1 - z * z * 7e-7, w.shoreZ(x) + z, h + (i % 2 ? Math.PI : 0)]; }); w.group.add(im);
    const p = objet('pirogue0'); if (!p) return; const n = this.q === 'low' ? 3 : 5, X = w.pois.beach ? w.pois.beach.x : mid; for (let i = 0; i < n; i++) this.barques.push({ x: X - 170 + i * 92 + r(i + 20) * 40, d: 44 + r(i + 9) * 75, h: Math.PI / 2 + (r(i + 30) - 0.5) * 1.6, g: [], v: 0.25 + r(i + 4) * 0.35 });
    this.bm = [0, 1, 2, 3].map(k => { const c = this.barques.filter((_, i) => i % 4 === k).length; if (!c) return null; const im = new THREE.InstancedMesh(p, w.rue.coque(k), c); im.frustumCulled = false; im.castShadow = this.q !== 'low'; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); w.group.add(im); return im; });
  }
  // carte des plans d'eau : 0 au loin, 0,5 au bord, 1 dans l'eau — elle guide les berges, l'herbe et les reflets
  carte(data) {
    const w = this.w, E = w.ext, M = 60, px = w.q === 'low' ? 3.7 : 2.6, LX = E.x1 - E.x0 + 2 * M, LZ = E.z1 - E.z0 + 2 * M, N = this.N = Math.min(2048, Math.round(LX / px)), H = this.H = Math.min(2048, Math.round(LZ / px)), x0 = this.x0 = E.x0 - M, z0 = this.z0 = E.z0 - M, kx = this.kx = N / LX, kz = this.kz = H / LZ, mk = (n, m) => { const c = document.createElement('canvas'); c.width = n; c.height = m; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [A, g] = mk(N, H); g.fillStyle = '#000'; g.fillRect(0, 0, N, H); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; for (const p of data.water || []) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] / 10 - x0) * kx, (p[i + 1] / 10 - z0) * kz); g.closePath(); g.fill(); }
    if (w.cfg.riverW) for (const r of data.rivers || []) { g.lineWidth = w.cfg.riverW * kx; g.beginPath(); for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo']((r[i] / 10 - x0) * kx, (r[i + 1] / 10 - z0) * kz); g.stroke(); }
    const [b1, c1] = mk(Math.ceil(N / 3), Math.ceil(H / 3)), [, c2] = mk(N, H); c1.imageSmoothingQuality = 'high'; c1.drawImage(A, 0, 0, b1.width, b1.height); c2.imageSmoothingQuality = 'high'; c2.drawImage(b1, 0, 0, N, H); const I = c2.getImageData(0, 0, N, H).data, D = this.D = new Uint8Array(N * H); for (let i = 0; i < N * H; i++) D[i] = I[i * 4];
    const t = this.tex = new THREE.DataTexture(D, N, H, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; w.eauU.zEau.value = t; w.eauU.zEo.value.set(x0, z0, kx / N, kz / H);
  }
  // surface des lagunes : des dalles là où la carte dit « eau », le contour exact est dessiné par l'image
  nappe(b) { const T = 32, D = this.D; for (let x = this.x0; x < this.x0 + this.N / this.kx; x += T) for (let z = this.z0; z < this.z0 + this.H / this.kz; z += T) { let m = 0; const i0 = Math.max(0, (x - this.x0) * this.kx - 2 | 0), i1 = Math.min(this.N, (x + T - this.x0) * this.kx + 2 | 0), j0 = Math.max(0, (z - this.z0) * this.kz - 2 | 0), j1 = Math.min(this.H, (z + T - this.z0) * this.kz + 2 | 0); for (let j = j0; j < j1 && m < 84; j++) for (let i = i0; i < i1; i++) if (D[j * this.N + i] > m) m = D[j * this.N + i]; if (m >= 84) b.up([x, 0.02, z], [x + T, 0.02, z], [x + T, 0.02, z + T], [x, 0.02, z + T], 14); } }
  at(x, z) { if (!this.D) return 0; const i = (x - this.x0) * this.kx | 0, j = (z - this.z0) * this.kz | 0; return i < 0 || j < 0 || i >= this.N || j >= this.H ? 0 : this.D[j * this.N + i] / 255; }
  matDouce() { return this.md || (this.md = matDouce(this.w, this.q)); }
  update(dt, pos, cam) {
    if (this.cargos && cam) { const c = cam.position, R = cam.far * 0.86, o = this.o; if (this.pc === undefined || Math.abs(c.x - this.pc) + Math.abs(c.z - this.pcz) > 0.02 || this.pcf !== R) { this.pc = c.x; this.pcz = c.z; this.pcf = R; this.navires.forEach(([x, y, z, h], i) => { const dx = x - c.x, dy = y - c.y, dz = z - c.z, k = Math.min(1, R / Math.hypot(dx, dy, dz)); o.position.set(c.x + dx * k, c.y + dy * k, c.z + dz * k); o.rotation.set(0, h, 0); o.scale.setScalar(k); o.updateMatrix(); this.cargos.setMatrixAt(i, o.matrix); }); this.cargos.instanceMatrix.needsUpdate = true; } }
    // la houle grossit et retombe doucement ; depuis la plage, l'orage blanchit la mer
    { const k = ONDE.zCal, c = this.calme ?? 1 + 0.25 * (this.orage || 0); k.value += Math.sign(c - k.value) * Math.min(Math.abs(c - k.value), dt * 0.35); } // force des vagues sur la plage
    { const T = ONDE.zTmp.value, W = this.orage || 0, c = this.cible === null || this.cible === undefined ? W * 0.55 : this.cible; T.x += Math.sign(c - T.x) * Math.min(Math.abs(c - T.x), dt * (this.vite || 0.09)); }
    if (!this.bm || !this.barques.length) return; const t = U.time.value, w = this.w, o = this.o, near = Math.abs(pos.z - w.shoreZ(pos.x)) < 420; if (!near && !this.vu) return; this.vu = near; const ix = [0, 0, 0, 0];
    this.barques.forEach((b, i) => { const k = i % 4, im = this.bm[k], C = Math.cos(b.h), S = Math.sin(b.h), z = w.shoreZ(b.x) + b.d, h = u => this.h(b.x + C * u, z - S * u) - MER, a = h(-3.4), c = h(3.4), y = MER + (a + c + h(0)) / 3 - 0.12, pit = Math.atan2(c - a, 6.8), rol = Math.sin(t * 0.7 + i * 2) * 0.05;
      o.position.set(b.x, y, z); o.rotation.set(rol, b.h, pit, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); im.setMatrixAt(ix[k]++, o.matrix); im.instanceMatrix.needsUpdate = true;
      if (near && !b.g.length && foule.ready !== false) for (const u of i % 2 ? [-1.6, 0.9] : [-1.9, 0.2, 2]) { const f = foule.add({ x: b.x, y, z, h: b.h + Math.PI / 2, look: foule.pick(Math.random, 'm', false), clip: 'sit' }); if (f) b.g.push([f, u]); }
      if (!near) { for (const [f] of b.g) foule.remove(f); b.g = []; } for (const [f, u] of b.g) { f.x = b.x + C * u; f.z = z - S * u; f.y = y + 0.72 + Math.tan(pit) * u; f.h = b.h + (u < 0 ? Math.PI / 2 : -Math.PI / 2); } });
  }
  dispose() { ONDE.zTmp.value.set(0, 0, 0, 0); for (const b of ONDE.zBt.value) b.set(0, 0, 0, 0); for (const b of this.barques) { for (const [f] of b.g) foule.remove(f); b.g = []; } if (this.tex) this.tex.dispose(); if (this.rivT) this.rivT.dispose(); }
}
