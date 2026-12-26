// Ciel physique : diffusion de la lumière dans l'air (molécules, aérosols, ozone, poussière d'harmattan), nuages en volume,
// soleil, lune, étoiles. Tout est calculé dans de petites textures, par tranches, pour rester léger même sur téléphone.
import * as THREE from 'three';
import { Z } from './shading.js';

const RG = 6360, RT = 6460;
export const K = 6; // éclairement du soleil hors atmosphère, en unités de la scène

// ---------- Passes plein écran ----------
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
export function passMat(fragmentShader, uniforms, defines) { return new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, uniforms, ...(defines ? { defines } : {}), depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }); }
export function runPass(r, mat, rt, layer = 0, sc = null) { // sc : tranche [x, y, l, h]
  const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; fsQuad.material = mat;
  if (sc) { rt.scissorTest = true; rt.scissor.set(...sc); } else rt.scissorTest = false;
  r.setRenderTarget(rt, layer); r.render(fsScene, fsCam); r.setRenderTarget(old); r.autoClear = ac;
}
export function target(w, h, o = {}) { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o }); return t; }

// ---------- Milieu ----------
const MED = /* glsl */`
#define PI 3.14159265
const float RG=6360., RT=6460.;
uniform float uMie, uDust;
void medium(float h, out vec3 sR, out vec3 sM, out vec3 ex){
  float dR=exp(-h/8.), dM=exp(-h/1.2), dO=max(0.,1.-abs(h-25.)/15.), dD=exp(-h/1.5);
  sR=vec3(5.802e-3,13.558e-3,33.1e-3)*dR; vec3 du=vec3(.42,.355,.25)*uDust*dD; sM=vec3(3.996e-3)*uMie*dM+du;
  ex=sR+vec3(4.44e-3)*uMie*dM+du*vec3(1.05,1.16,1.5)+vec3(.65e-3,1.881e-3,.085e-3)*dO; }
float rs(float r,float mu,float R){ float b=r*mu,c=(r-R)*(r+R),d=b*b-c; if(d<0.) return -1.; d=sqrt(d); float t=-b-d; return t>0.?t:(-b+d>0.&&c<0.?-b+d:-1.); }
vec2 trUV(float r,float mu){ float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,(r-RG)*(r+RG))),d=max(0.,-r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+RT*RT))),a=RT-r,b=rho+H; return vec2((d-a)/(b-a),rho/H); }`;
const SUNT = /* glsl */`uniform sampler2D tTr;
vec3 sunT(float r,float mu){ float sh=min(RG/r,1.),ch=-sqrt(max(0.,1.-sh*sh)); return texture2D(tTr,trUV(r,mu)).rgb*smoothstep(-.009,.006,mu-ch); }`;

const F_TR = MED + /* glsl */`varying vec2 vUv;
void main(){ float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+vUv.x*(b-a),mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
  vec3 od=vec3(0.); float t0=0.; for(int i=0;i<40;i++){ float q=(float(i)+1.)/40.,t1=d*q*q,t=.5*(t0+t1),dt=t1-t0; t0=t1; vec3 x,y,e; medium(sqrt(r*r+t*t+2.*r*mu*t)-RG,x,y,e); od+=e*dt; }
  gl_FragColor=vec4(exp(-od),1.); }`;
const F_MS = MED + SUNT + /* glsl */`varying vec2 vUv;
void main(){ float mus=vUv.x*2.-1.,r=RG+clamp(vUv.y*100.,.02,99.); vec3 o=vec3(0.,r,0.),s=vec3(sqrt(max(0.,1.-mus*mus)),mus,0.),L2=vec3(0.),F=vec3(0.);
  for(int i=0;i<8;i++)for(int j=0;j<8;j++){ float c=1.-2.*(float(j)+.5)/8.,sn=sqrt(1.-c*c),ph=2.*PI*(float(i)+.5)/8.; vec3 d=vec3(sn*cos(ph),c,sn*sin(ph));
    float tb=rs(r,d.y,RG),tm=tb>0.?tb:rs(r,d.y,RT); vec3 T=vec3(1.),l=vec3(0.),f=vec3(0.); float t0=0.;
    for(int k=0;k<20;k++){ float q=(float(k)+1.)/20.,t1=tm*q*q,t=.5*(t0+t1),dt=t1-t0; t0=t1; vec3 p=o+d*t; float rq=length(p); vec3 a,b,e; medium(rq-RG,a,b,e); vec3 sT=exp(-e*dt),sc=a+b,S=sc*sunT(rq,dot(p,s)/rq)/(4.*PI); e=max(e,vec3(1e-7)); l+=T*(S-S*sT)/e; f+=T*(sc-sc*sT)/e; T*=sT; }
    if(tb>0.){ vec3 n=normalize(o+d*tb); float ms=dot(n,s); l+=T*sunT(RG+.01,ms)*max(ms,0.)*.25/PI; } L2+=l; F+=f; }
  gl_FragColor=vec4(L2/64./(1.-F/64.),1.); }`;
const F_SV = MED + SUNT + /* glsl */`varying vec2 vUv; uniform sampler2D tMs; uniform float uEl;
float mie(float c){ const float g=.78,k=3./(8.*PI)*(1.-g*g)/(2.+g*g); return k*(1.+c*c)/pow(max(1.+g*g-2.*g*c,1e-4),1.5); }
void main(){ float az=vUv.x*PI,l=vUv.y*2.-1.,el=sign(l)*l*l*PI*.5,r0=RG+.1; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)),s=vec3(cos(uEl),sin(uEl),0.),o=vec3(0.,r0,0.);
  float tb=rs(r0,d.y,RG),tm=tb>0.?tb:rs(r0,d.y,RT),cs=dot(d,s),pr=3./(16.*PI)*(1.+cs*cs),pm=mie(cs); vec3 T=vec3(1.),L=vec3(0.); float t0=0.;
  for(int i=0;i<36;i++){ float q=(float(i)+1.)/36.,t1=tm*q*q,t=mix(t0,t1,.5),dt=t1-t0; t0=t1; vec3 p=o+d*t; float r=length(p),mu=dot(p,s)/r; vec3 a,b,e; medium(r-RG,a,b,e);
    vec3 sT=exp(-e*dt),ms=texture2D(tMs,vec2(mu*.5+.5,clamp((r-RG)/100.,0.,1.))).rgb,S=(a*pr+b*pm)*sunT(r,mu)+(a+b)*ms; L+=T*(S-S*sT)/max(e,vec3(1e-7)); T*=sT; }
  gl_FragColor=vec4(L,1.); }`;

// ---------- Bruit 3D des nuages : R = forme, V = détail ----------
const F_N3 = /* glsl */`varying vec2 vUv; uniform float uZ;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float gn(vec3 x,float n){ vec3 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.);
  #define GG(a,b,c) dot(h3(mod(i+vec3(a,b,c),n)+n)*2.-1.,f-vec3(a,b,c))
  return mix(mix(mix(GG(0,0,0),GG(1,0,0),u.x),mix(GG(0,1,0),GG(1,1,0),u.x),u.y),mix(mix(GG(0,0,1),GG(1,0,1),u.x),mix(GG(0,1,1),GG(1,1,1),u.x),u.y),u.z); }
float wo(vec3 x,float n){ vec3 i=floor(x),f=fract(x); float m=1.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 o=vec3(a,b,c),q=o+h3(mod(i+o,n)+n*3.)-f; m=min(m,dot(q,q)); } return clamp(1.-m,0.,1.); }
void main(){ vec3 p=vec3(vUv,uZ); float pe=0.,a=1.,s=0.,n=4.; for(int i=0;i<4;i++){ pe+=a*gn(p*n,n); s+=a; a*=.55; n*=2.; } pe=pe/s*1.5+.5;
  float w1=wo(p*4.,4.)*.6+wo(p*8.,8.)*.28+wo(p*16.,16.)*.12, w2=wo(p*8.,8.)*.55+wo(p*16.,16.)*.3+wo(p*32.,32.)*.15;
  float b=mix(pe,1.,0.)*.55+w1*.62-.16; gl_FragColor=vec4(clamp((b-.3)/.52,0.,1.),clamp((w2-.35)/.6,0.,1.),clamp(pe,0.,1.),1.); }`;

// ---------- Panorama : ciel + nuages ----------
const SKYL = /* glsl */`uniform sampler2D tSky; uniform vec3 uS;
vec3 skyL(vec3 d){ float el=asin(clamp(d.y,-1.,1.)),v=.5+.5*sign(el)*sqrt(abs(el)/1.5707963); vec2 a=normalize(d.xz+vec2(1e-6,0.)),b=normalize(uS.xz+vec2(1e-6,0.)); return texture2D(tSky,vec2(acos(clamp(dot(a,b),-1.,1.))/3.14159265,v)).rgb; }`;
const F_MAP = SKYL + /* glsl */`varying vec2 vUv; uniform sampler3D t3; uniform vec3 uL,uLC,uAT,uAB,uW; uniform float uK,uNight,uCi,uGlow,uHz,uFl,uGr; uniform vec4 uCl;
#define PI 3.14159265
float rm(float v,float a,float b){ return clamp((v-a)/(b-a),0.,1.); }
float dens(vec3 p,bool dt){ float h=(p.y-uCl.z)/(uCl.w-uCl.z); if(h<=0.||h>=1.) return 0.; vec3 q=p+uW; float w=texture(t3,vec3(q.x*.019,.31,q.z*.019)).b*.62+texture(t3,vec3(q.x*.047+.4,.77,q.z*.047)).b*.38; w=clamp(uCl.x+(w-.5)*1.15*(1.-abs(uCl.x-.5)*1.2),0.,1.);
  if(w<.02) return 0.; float top=mix(.28,1.,w),g=smoothstep(0.,.09,h)*smoothstep(top,top*.45,h); float b=texture(t3,q*vec3(.145,.2,.145)+vec3(h*.03,0.,0.)).r*g; float d=rm(b,1.-w,1.-w+.42);
  if(dt&&d>0.){ float e=texture(t3,q*vec3(.83,.9,.83)+uW*.3).g; e=mix(1.-e,e,clamp(h*5.,0.,1.)); d=rm(d,(1.-e)*.52,1.); } return d*uCl.y; }
float hg(float c,float g){ return (1.-g*g)/(4.*PI*pow(max(1.+g*g-2.*g*c,1e-3),1.5)); }
float ph(float c,float k){ return mix(hg(c,.82*k),hg(c,-.28*k),.32); }
float hz(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float az=(vUv.x-.5)*2.*PI,el=vUv.y*vUv.y*PI*.5; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); vec3 sky=skyL(d)*uK; float e=pow(1.-d.y,3.5);
  sky=mix(sky,vec3(dot(sky,vec3(.25,.6,.15)))*vec3(.8,.95,1.1),uGr); sky+=uNight*(mix(vec3(.0034,.0060,.0150),vec3(.0100,.0125,.0230),e)+uGlow*vec3(.050,.034,.018)*e*e); float T=1.; vec3 L=vec3(0.);
  float a=(1.-d.y*d.y)/(2.*6360.),c0=uCl.z,c1=uCl.w,t0=2.*c0/(d.y+sqrt(d.y*d.y+4.*a*c0)),t1=2.*c1/(d.y+sqrt(d.y*d.y+4.*a*c1)); float cs=dot(d,uL),far=0.,wd=0.;
  if(t0<70.&&uCl.y>0.){ t1=min(t1,t0+mix(22.,6.,d.y)); float n=float(STEPS),dt=(t1-t0)/n,t=t0+dt*(.25+.5*hz(gl_FragCoord.xy)); float p0=ph(cs,1.),p1=ph(cs,.55),p2=ph(cs,.25);
    for(int i=0;i<STEPS;i++){ vec3 p=d*t; p.y+=a*t*t; float k=dens(p,true); if(k>.001){ float od=0.,st=.05; vec3 q=p; for(int j=0;j<LSTEPS;j++){ q+=uL*st; od+=dens(q,j<2)*st; st*=1.9; } od*=SIG;
        float h=clamp((p.y-c0)/(c1-c0),0.,1.); vec3 S=uLC*(exp(-od)*p0+.55*exp(-od*.32)*p1+.36*exp(-od*.1)*p2+.085*exp(-od*.035))+mix(uAB,uAT,h*.75+.25)*mix(.42,1.,h)+uFl*vec3(.7,.8,1.)*(.25+h*.5);
        float x=exp(-k*SIG*dt); L+=T*(1.-x)*S; wd+=T*(1.-x); far+=T*(1.-x)*t; T*=x; if(T<.012) break; } t+=dt; } T=T<.02?0.:T; }
  // cirrus : voiles de glace très hauts
  if(uCi>.01&&d.y>.03){ float tc=2.*9./(d.y+sqrt(d.y*d.y+4.*a*9.)); vec2 q=d.xz*tc*.021+uW.xz*.01; vec2 w=vec2(texture(t3,vec3(q*.45,.2)).b,texture(t3,vec3(q.yx*.45+.3,.6)).b)-.5; q=mat2(.86,.5,-.5,.86)*q; float f=texture(t3,vec3(q*vec2(.34,1.35)+w*.22,.42)).b*.5+texture(t3,vec3(q*vec2(.7,3.9)+w*.34,.12)).b*.32+texture(t3,vec3(q*vec2(1.3,9.)+w*.4,.7)).b*.18; f=smoothstep(.47,.74,f+w.x*.75)*uCi*smoothstep(.03,.2,d.y); vec3 S=uLC*(hg(cs,.62)*.75+.055)+uAT*.6; float x=exp(-f*1.1); L+=T*(1.-x)*S; T*=x; }
  vec3 col=sky*T+L; if(wd>.001){ float fd=far/wd; float ta=exp(-fd*uHz); col=mix(sky,col,ta); }
  gl_FragColor=vec4(min(col,vec3(60.)),T); }`;

// brume d'horizon : couleur du ciel, floutée, selon la direction — les lointains s'y fondent
const F_HZ = /* glsl */`varying vec2 vUv; uniform sampler2D tMap,tOld; uniform float uMx; void main(){ float el=vUv.y*vUv.y*.6; vec3 c=vec3(0.); float s=0.; for(int i=-4;i<=4;i++)for(int j=0;j<4;j++){ float e=max(el,.012)+float(j)*.035,w=exp(-float(i*i)*.14)*exp(-float(j)*.5); vec3 q=texture2D(tMap,vec2(vUv.x+float(i)*.011,sqrt(e/1.5707963))).rgb; q*=min(1.,3.2/max(max(q.r,q.g),max(q.b,.001))); c+=q*w; s+=w; } gl_FragColor=vec4(mix(texture2D(tOld,vUv).rgb,c/s,uMx),1.); }`;

// ---------- Voûte ----------
const V_SKY = 'varying vec3 vD; void main(){ vD=(modelMatrix*vec4(position,0.)).xyz; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+vD,1.); gl_Position=p.xyww; }';
const F_SKY = /* glsl */`varying vec3 vD; uniform sampler2D tA,tB,tHaze; uniform float uMix,uNight,uT,uFl; uniform vec2 uRes; uniform vec3 uS,uSC,uM,uMC;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h3(vec3(i,1.)).x,h3(vec3(i+vec2(1,0),1.)).x,f.x),mix(h3(vec3(i+vec2(0,1),1.)).x,h3(vec3(i+vec2(1,1),1.)).x,f.x),f.y); }
// lissage cubique en 4 lectures : les bords des nuages restent doux même avec un petit panorama
vec4 S(sampler2D t,vec2 uv){ vec2 p=uv*uRes-.5,f=fract(p); p-=f; vec2 e=1.-f,w0=e*e*e/6.,w1=2./3.-.5*f*f*(2.-f),w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(p-.5+w1/g0)/uRes,b=(p+1.5+w3/g1)/uRes;
  return (texture2D(t,a)*g0.x+texture2D(t,vec2(b.x,a.y))*g1.x)*g0.y+(texture2D(t,vec2(a.x,b.y))*g0.x+texture2D(t,b)*g1.x)*g1.y; }
void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,0.,1.)); vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,sqrt(el/1.5707963));
  #ifndef ENV
  { vec2 q=uv*uRes*.42; vec2 w=vec2(n2(q),n2(q+19.7))-.5+(vec2(n2(q*2.7+7.),n2(q*2.7+31.))-.5)*.5; uv+=w*2.6/uRes; } // franges cotonneuses
  #endif
  vec4 c=mix(S(tA,uv),S(tB,uv),uMix); float T=c.a*c.a;
  #ifndef ENV
  if(d.y>-.03){ float k=dot(d,uS); c.rgb+=uSC*(smoothstep(.999955,.999972,k)*95.+pow(max(k,0.),5200.)*3.2+pow(max(k,0.),900.)*.22)*T;
    if(uNight>.02){ float hx=smoothstep(.0,.16,d.y);
      vec3 mx=normalize(cross(uM,vec3(0.,1.,0.))),my=cross(mx,uM); vec2 q=vec2(dot(d,mx),dot(d,my))/.018; float r2=dot(q,q); if(dot(d,uM)>0.){ if(r2<1.){ vec3 n=vec3(q,sqrt(1.-r2)); float m=n2(q*2.1+3.)*.6+n2(q*4.7)*.4; float li=smoothstep(-.12,.5,dot(n,normalize(vec3(.45,.25,.86)))); c.rgb=mix(c.rgb,uMC*(.55+.45*smoothstep(.3,.62,m))*li*2.6,T*smoothstep(1.,.93,r2)); T*=smoothstep(.93,1.,r2); } c.rgb+=uMC*.05*exp(-sqrt(r2)*.33)*c.a; }
      vec3 p=d*150.,i=floor(p),r=h3(i+3.); if(r.x>.988){ vec3 o=normalize(i+.3+.4*h3(i+9.)); float a=length(d-o)*150.,w=max(fwidth(a),.05); float b=pow(r.y,12.)*1.7+.05; b*=.8+.2*sin(uT*(3.+r.z*5.)+r.y*40.); c.rgb+=mix(vec3(1.,.82,.66),vec3(.75,.86,1.),r.z)*b*exp(-a*a/(w*w*.55+.0008))*.55*uNight*T*hx; }
      vec2 g=vec2(dot(d,normalize(vec3(.42,.36,-.83))),0.); float mw=exp(-g.x*g.x*22.); if(mw>.02){ vec2 w=d.xz*5.+d.y*3.; float n=n2(w*1.3)*.5+n2(w*3.1)*.3+n2(w*7.3)*.2; c.rgb+=vec3(.0105,.0115,.0165)*mw*smoothstep(.3,.75,n)*uNight*T*hx; } } }
  #endif
  c.rgb=mix(texture2D(tHaze,vec2(uv.x,0.)).rgb,c.rgb,smoothstep(-.004,.028,d.y)); c.rgb+=uFl*vec3(.16,.19,.26)*(1.-T*.7);
  gl_FragColor=vec4(c.rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SIZES = { high: [2048, 512, 60, 5, 96], medium: [1280, 352, 36, 4, 88], low: [896, 232, 22, 3, 77] }; // l, h, pas, pas de lumière, tranches

export class Atmos {
  constructor(r, q) {
    this.r = r; this.U = { uMie: { value: 2 }, uDust: { value: 0 } };
    this.tr = target(256, 64); this.ms = target(32, 32); this.sv = target(192, 144); this.sv.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.mTr = passMat(F_TR, { ...this.U }); this.mMs = passMat(F_MS, { ...this.U, tTr: { value: this.tr.texture } }); this.mSv = passMat(F_SV, { ...this.U, tTr: { value: this.tr.texture }, tMs: { value: this.ms.texture }, uEl: { value: 0 } });
    const V = v => ({ value: v }), v3 = (x = 0, y = 0, z = 0) => V(new THREE.Vector3(x, y, z)), c3 = () => V(new THREE.Color(0, 0, 0));
    this.S = v3(0, 1, 0);
    this.m = { tSky: V(this.sv.texture), uS: this.S, t3: V(null), uL: v3(0, 1, 0), uLC: c3(), uAT: c3(), uAB: c3(), uW: v3(), uK: V(K), uNight: V(0), uCi: V(0.4), uGlow: V(1), uHz: V(0.045), uFl: V(0), uGr: V(0), uCl: V(new THREE.Vector4(0.4, 1, 1, 2.8)) };
    this.hz = [target(96, 12), target(96, 12)]; for (const t of this.hz) t.texture.wrapS = THREE.RepeatWrapping; this.mHz = passMat(F_HZ, { tMap: V(null), tOld: V(null), uMx: V(1) }); this.haze = Z.zHaze; this.haze.value = this.hz[0].texture;
    this.u = { tA: V(null), tB: V(null), tHaze: this.haze, uMix: V(0), uNight: this.m.uNight, uT: V(0), uFl: V(0), uRes: V(new THREE.Vector2(1, 1)), uS: this.S, uSC: c3(), uM: v3(-0.52, 0.72, 0.46), uMC: V(new THREE.Color(0.8, 0.86, 1)), zTone: Z.zTone, zTint: Z.zTint };
    const mk = (o = {}) => new THREE.ShaderMaterial({ vertexShader: V_SKY, fragmentShader: F_SKY, uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, ...o });
    const g = new THREE.IcosahedronGeometry(10, 3); this.mesh = new THREE.Mesh(g, mk()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 900; this.env = new THREE.Mesh(g, mk({ defines: { ENV: 1 }, toneMapped: false })); this.env.frustumCulled = false;
    this.key = ''; this.slice = 0; this.tier(q); this.noise(q === 'high' ? 96 : 64);
  }
  noise(n) { const t = this.n3 = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; const m = passMat(F_N3, { uZ: { value: 0 } }); for (let i = 0; i < n; i++) { m.uniforms.uZ.value = (i + 0.5) / n; runPass(this.r, m, t, i); } m.dispose(); this.m.t3.value = t.texture; }
  tier(q) {
    if (this.q === q) return; this.q = q; const [w, h, s, l, n] = SIZES[q]; for (const k of ['A', 'B', 'N']) { if (this[k]) this[k].dispose(); this[k] = target(w, h); this[k].texture.wrapS = THREE.RepeatWrapping; } this.n = n; this.u.uRes.value.set(w, h);
    if (this.mMap) this.mMap.dispose(); this.mMap = passMat(F_MAP, this.m, { STEPS: s, LSTEPS: l, SIG: '26.' }); this.full = true;
  }
  // couleur du soleil après traversée de l'air (même physique que les textures)
  sunColor(el, out) {
    const mie = this.U.uMie.value, du = this.U.uDust.value, r = RG + 0.02, mu = Math.sin(el), b = r * mu, d = -b + Math.sqrt(b * b - (r - RT) * (r + RT)); let x = 0, y = 0, z = 0, t0 = 0;
    for (let i = 1; i <= 40; i++) { const q = i / 40, t1 = d * q * q, t = (t0 + t1) / 2, dt = t1 - t0; t0 = t1; const h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG), R = Math.exp(-h / 8), M = 4.44e-3 * mie * Math.exp(-h / 1.2), O = Math.max(0, 1 - Math.abs(h - 25) / 15), D = du * Math.exp(-h / 1.5); x += (5.802e-3 * R + M + 0.441 * D + 0.65e-3 * O) * dt; y += (13.558e-3 * R + M + 0.412 * D + 1.881e-3 * O) * dt; z += (33.1e-3 * R + M + 0.375 * D + 0.085e-3 * O) * dt; }
    const k = THREE.MathUtils.smoothstep(el, -0.02, 0.02); return out.setRGB(Math.exp(-x) * k, Math.exp(-y) * k, Math.exp(-z) * k);
  }
  lut(force) { const k = this.U.uMie.value.toFixed(2) + this.U.uDust.value.toFixed(2); if (k !== this.key) { this.key = k; runPass(this.r, this.mTr, this.tr); runPass(this.r, this.mMs, this.ms); force = true; } const el = Math.asin(THREE.MathUtils.clamp(this.S.value.y, -1, 1)); if (force || Math.abs(el - this.mSv.uniforms.uEl.value) > 0.0025) { this.mSv.uniforms.uEl.value = el; runPass(this.r, this.mSv, this.sv); } }
  update(dt, force) {
    this.u.uT.value = (this.u.uT.value + dt) % 1000; const [w, h] = SIZES[this.q], H = Math.ceil(h / this.n); force = force || this.full;
    if (force) { this.full = false; this.lut(true); runPass(this.r, this.mMap, this.A); this.slice = 0; this.u.tA.value = this.A.texture; this.u.tB.value = this.A.texture; this.u.uMix.value = 1; this.haz(1); return true; }
    if (this.slice === 0) this.lut(); // tranche suivante du prochain panorama, pendant que l'ancien se fond dans le courant
    runPass(this.r, this.mMap, this.N, 0, [0, this.slice * H, w, H]); this.slice++; this.u.uMix.value = Math.min(1, this.slice / this.n * 1.02);
    if (this.slice * H >= h) { this.slice = 0; const [a, b, n] = [this.A, this.B, this.N]; this.A = n; this.B = a; this.N = b; this.u.tA.value = this.B.texture; this.u.tB.value = this.A.texture; this.u.uMix.value = 0; this.haz(0.5); return true; } return false;
  }
  haz(k) { const [a, b] = this.hz, m = this.mHz.uniforms; m.tMap.value = this.A.texture; m.tOld.value = a.texture; m.uMx.value = k; runPass(this.r, this.mHz, b); this.hz = [b, a]; this.haze.value = b.texture; }
}
