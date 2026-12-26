// Passe d'image de la haute qualité : reflets réels sur les lagunes, les flaques, la route mouillée et le sable lavé par les vagues,
// rayons du soleil entre les immeubles et les arbres, et mise au point de la caméra dans les scènes filmées.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, ptex, NOISE } from './surface.js';
import { Z } from './shading.js';
import { HOULE, ONDE, eauVide } from './eau.js';

const V = v => ({ value: v }), VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const COMMUN = /* glsl */`varying vec2 vUv; uniform sampler2D tD,tZ; uniform mat4 mPI,mW,mPV; uniform vec3 zCam; uniform vec2 zPx,zAB;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lin(float z){ return zAB.y/(z*2.-1.+zAB.x); }
vec3 monde(vec2 uv,float z){ vec4 p=mPI*vec4(uv*2.-1.,z*2.-1.,1.); return (mW*vec4(p.xyz/p.w,1.)).xyz; }`;

// 1. copie à demi-taille (sert aux reflets flous et à la mise au point) + rayons du soleil dans la couche alpha
const RAYONS = COMMUN + /* glsl */`
uniform sampler2DShadow tS; uniform sampler2D zT1; uniform vec4 zOrg; uniform mat4 mS; uniform vec3 zSun; uniform vec4 zRay; uniform float zT;
void main(){ vec3 c=min(texture2D(tD,vUv).rgb,vec3(40.)); float a=.62;
  if(zRay.x>1e-6){ float z=texture2D(tZ,vUv).r; vec3 P=monde(vUv,z), v=P-zCam; float L=length(v); v/=L; L=min(L,zRay.y); float j=ign(gl_FragCoord.xy), dl=L/14., w=0.; a=0.;
    for(int i=0;i<14;i++){ float t=(float(i)+j)*dl; vec3 q=zCam+v*t; vec4 s=mS*vec4(q,1.); vec3 u=s.xyz/s.w; vec2 b=abs(u.xy*2.-1.); float l;
      if(max(b.x,b.y)<.98&&u.z<1.) l=texture(tS,vec3(u.xy,u.z-.0012)); else l=1.-smoothstep(-.5,1.5,texture2D(zT1,(q.xz-zOrg.xy)*zOrg.zw).r-max(q.y,0.));
      float k=exp(-max(q.y,0.)*.03); a+=l*k; w+=k; } a/=max(w,1e-4); }
  if(any(isnan(c))||any(isinf(c))) c=vec3(0.); gl_FragColor=vec4(c,a>=0.?min(a,1.):.62); }`;

// 2. image finale
const FINAL = COMMUN + /* glsl */`
uniform sampler2D tH,tN,tR,zEau,zTer; uniform vec4 zEo,zTo,zRiv; uniform vec3 zSunC,zSun; uniform vec3 zOn; uniform vec4 zRay; uniform float zEx; uniform float zWet,zT,zRain,zFoc,zDof,zAfr; ${NOISE}${HOULE}
float riv(float x){ float u=clamp((x-zRiv.x)*zRiv.y,0.,zRiv.z); int i=int(u); return mix(texelFetch(tR,ivec2(i,0),0).r,texelFetch(tR,ivec2(min(i+1,int(zRiv.z)),0),0).r,u-float(i)); }
void main(){
  float z=texture2D(tZ,vUv).r; vec4 h0=textureLod(tH,vUv,1.6); vec3 c=texture2D(tD,vUv).rgb, P=monde(vUv,z), v=P-zCam; vec3 ng=normalize(cross(dFdx(P),dFdy(P))); float d=length(v), j=ign(gl_FragCoord.xy); v/=d;
  float m=0., flou=0.; vec3 n=vec3(0.,1.,0.);
  if(z<.99999&&d<240.&&P.y<.17&&P.y>-1.15&&abs(ng.y)>.72){
    // lagune ou fleuve
    if(zOn.x>.5){ float e=texture2D(zEau,(P.xz-zEo.xy)*zEo.zw).r; if(e>.36&&P.y>-.1&&P.y<.075){ if(zAfr>.5) e+=(zf(P.xz*.42)-.5)*.2; else e=1.; m=zAfr>.5?smoothstep(.45,.56,e):step(.01,P.y);
      float ve=smoothstep(.42,.66,zf(P.xz*.017+zT*.013)); vec3 a=texture2D(tN,P.xz*.11+zT*vec2(.008,.013)).xyz*2.-1., b=texture2D(tN,P.xz*.037-zT*vec2(.006,.004)).xyz*2.-1.; vec2 s=(a.xy*.6+b.xy*.6)*mix(.03,.12,ve)*(1.+zRain); n=normalize(vec3(s.x,1.,s.y)); flou=ve*1.5; } }
    // flaques et chaussée mouillée
    if(zWet>.02&&m<.02&&P.y>-.06){ float f=zf(P.xz*.13+19.), du=1.; if(zAfr>.5){ vec4 r=texture2D(zTer,(P.xz-zTo.xy)*zTo.zw); du=smoothstep(.35,.65,r.a); f+=(1.-du)*smoothstep(.3,.7,r.r)*.12; }
      float pu=mix(smoothstep(.45,.4,f),smoothstep(.55,.5,f),du)*zWet; m=max(pu,du*.42*zWet); flou=mix(4.2,.3+zRain*1.2,pu); vec2 s=texture2D(tN,P.xz*.9+zT*vec2(.05,.03)).xy*2.-1.; n=normalize(vec3(s.x*.035*(1.+zRain*2.),1.,s.y*.035*(1.+zRain*2.))); }
    // sable lavé par la vague : miroir qui sèche
    if(zOn.y>.5&&P.y<-.02){ float vs=P.z-riv(P.x); if(vs<4.&&vs>-12.){ float ph=phase(vs,P.x,zT), m0=floor(ph-.5), u=ph-.5-m0, a2=force(m0,P.x), r=sin(3.14159*pow(u,.55)), lob=vn(P.x*.3+m0*5.)*1.9+vn(P.x*1.1+m0*3.)*.7+vn(P.x*3.9+m0)*.25-1.4, R=1.6+6.2*a2, e=.4-(R+lob)*r; float nap=smoothstep(e-.04,e+.3,vs);
      m=max(nap*smoothstep(4.,1.,vs)*.95,smoothstep(-9.6,-6.2,vs+lob*.55)*smoothstep(1.,.15,u)*.85); flou=mix(1.6+u*2.,.6,nap); n=normalize(vec3(0.,1.,.095*sqrt(max(vs+15.,0.)/15.))); } }
  }
  if(m>.015){ vec3 R=reflect(v,n); R.y=max(R.y,.012); float fr=1.-clamp(-v.y,0.,1.); fr*=fr; float F=.02+.98*fr*fr*(1.-clamp(-v.y,0.,1.)); F=1.-(1.-F)*(1.-F); F*=m;
    if(F>.012){ float t=.1+.25*j, dt=t, ok=0.; vec2 h=vec2(0.); vec3 O=P+vec3(0.,.03,0.);
      for(int i=0;i<42;i++){ vec4 s=mPV*vec4(O+R*t,1.); if(s.w<.05) break; vec2 uv=s.xy/s.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break; float zs=texture2D(tZ,uv).r, ds=lin(zs);
        if(s.w>ds+.03&&zs<.99999&&s.w-ds<dt*1.9+.45){ float a=t-dt,b=t; for(int k=0;k<5;k++){ float q=.5*(a+b); s=mPV*vec4(O+R*q,1.); uv=s.xy/s.w*.5+.5; if(s.w>lin(texture2D(tZ,uv).r)+.01) b=q; else a=q; } h=uv; t=b; ok=step(texture2D(tZ,uv).r,.99999); break; }
        dt=.12+t*.135; t+=dt; }
      if(ok<.5){ vec4 s=mPV*vec4(R,0.); if(s.w>1e-3){ vec2 uv=s.xy/s.w*.5+.5; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.&&texture2D(tZ,uv).r>.99999){ h=uv; t=70.; ok=.85; } } } // rien sur le chemin : c'est le ciel qui se reflète
      if(ok>.5){ vec2 b=smoothstep(vec2(0.),vec2(.07),h)*smoothstep(vec2(1.),vec2(.93),h); float K=t/(t+d), lo=min(max(flou,.9)+log2(1.+t*.02),5.); vec3 q=vec3(0.); float w=0.; for(int k=-2;k<3;k++){ float g=1.-abs(float(k))*.28; q+=textureLod(tH,h+vec2(0.,float(k)*(.0035+.011*step(2.5,flou))*min(flou,4.)*K*1.6),lo).rgb*g; w+=g; } c=mix(c,q/w,clamp(F*ok*b.x*b.y,0.,1.)); } } }
  // mise au point : le fond et le premier plan se fondent, le visage reste net
  if(zDof>.004){ float Z0=lin(z), c0=clamp(zDof*abs(Z0-zFoc)/Z0,0.,1.), Rm=zPx.y*.0125; vec3 a=c; float w=1.; for(int i=0;i<26;i++){ float r=sqrt((float(i)+.5)/26.), th=float(i)*2.399963+j*6.2832; vec2 uv=vUv+vec2(cos(th),sin(th))*r*Rm/zPx; float zi=lin(texture2D(tZ,uv).r), ci=clamp(zDof*abs(zi-zFoc)/zi,0.,1.); if(zi>Z0) ci=min(ci,c0*1.6); float k=smoothstep(r-.12,r+.04,ci); a+=textureLod(tH,uv,.6).rgb*k; w+=k; } c=a/w; }
  // rayons : l'air au soleil s'éclaire, l'air à l'ombre se creuse, sans voiler toute l'image
  if(zRay.x>1e-4){ float g=dot(v,zSun), h=.55, q=(1.-h)*(1.-h)/(1.+h*h-2.*h*g); vec3 b=c; c+=zSunC*zRay.x*(.12+.88*pow(q,1.5))*(1.-exp(-min(d,zRay.y)*.02))*(h0.a-.62); c=max(c,b*(1.-.26*(1.-exp(-d*.009)))); }
  // éclats : le soleil et ses reflets restent brillants sans noyer l'image dans le halo
  float lm=max(c.r,max(c.g,c.b)), cp=3.2*zEx; if(lm>cp) c*=(cp+(lm-cp)/(1.+(lm-cp)/(cp*1.6)))/lm;
  if(any(isnan(c))||any(isinf(c))) c=h0.rgb;
  gl_FragColor=vec4(c,1.); }`;

const VIDE = eauVide(), RIEN = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); RIEN.needsUpdate = true;
export class Reflets extends Pass {
  constructor(G, camera) {
    super(); this.G = G; this.cam = camera; this.foc = 4; this.dof = 0; const com = { tD: V(null), tZ: V(null), mPI: V(null), mW: V(null), mPV: V(new THREE.Matrix4()), zCam: V(new THREE.Vector3()), zPx: V(new THREE.Vector2(1, 1)), zAB: V(new THREE.Vector2()), zT: U.time };
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...com, ...u }, depthTest: false, depthWrite: false, toneMapped: false }); this.c = com;
    this.u1 = { tS: V(null), zT1: Z.zT1, zOrg: Z.zOrg, mS: V(new THREE.Matrix4()), zSun: U.sun, zRay: V(new THREE.Vector4(0, 90, 0, 0)) }; this.u2 = { zCal: ONDE.zCal, tH: V(null), tN: V(ptex('water_n')), tR: V(RIEN), zEau: V(null), zTer: V(null), zEo: V(null), zTo: V(null), zRiv: V(new THREE.Vector4()), zSunC: V(new THREE.Color()), zOn: V(new THREE.Vector3()), zWet: U.wet, zRain: U.rain, zFoc: V(4), zDof: V(0), zAfr: V(1), zSun: U.sun, zRay: this.u1.zRay, zEx: U.ex };
    this.q1 = new FullScreenQuad(mk(RAYONS, this.u1)); this.q2 = new FullScreenQuad(mk(FINAL, this.u2));
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  }
  setSize(w, h) { this.half.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.c.zPx.value.set(w, h); }
  render(r, wb, rb) {
    const c = this.c, u = this.u1, f = this.u2, w = this.G.world, sky = this.G.sky, cam = this.cam, e = cam.projectionMatrix.elements, W = this.G.weather, ex = r.toneMappingExposure || 1;
    c.tD.value = rb.texture; c.tZ.value = this.depth(); c.mPI.value = cam.projectionMatrixInverse; c.mW.value = cam.matrixWorld; c.mPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); c.zCam.value.setFromMatrixPosition(cam.matrixWorld); c.zAB.value.set(e[10], e[14]);
    // rayons : discrets à midi, larges à l'aube et le soir, denses sous l'harmattan
    const s = sky.sun, sh = s.shadow, y = sky.dir.y, bas = 1 - Math.min(1, Math.max(0, (y - 0.12) / 0.5)); u.tS.value = sh.map ? sh.map.depthTexture : null; u.mS.value.copy(sh.matrix); u.zRay.value.x = sh.map && !(this.G.night > 0.75) ? (0.1 + bas * 0.42 + W.dust * 0.5) * (1 - W.cloud * 0.4) * Math.min(1, s.intensity / 1.5) : 0; u.zRay.value.y = 95; f.zSunC.value.copy(s.color).multiplyScalar(1 / ex);
    const eau = w && w.eau, ok = eau && eau.D; f.zEau.value = (ok ? w.eauU : VIDE).zEau.value; f.zEo.value = (ok ? w.eauU : VIDE).zEo.value; f.zTer.value = w ? w.terU.zTer.value : RIEN; f.zTo.value = w ? w.terU.zTo.value : VIDE.zEo.value; f.zAfr.value = w && w.afr && w.ter ? 1 : 0; f.zOn.value.set(ok ? 1 : 0, eau && eau.rivT ? 1 : 0, 0); if (eau && eau.rivT) { f.tR.value = eau.rivT; f.zRiv.value.copy(eau.rivU); } else f.tR.value = RIEN; f.zFoc.value = this.foc; f.zDof.value = this.dof;
    const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.half); this.q1.render(r); f.tH.value = this.half.texture; r.setRenderTarget(this.renderToScreen ? null : wb); this.q2.render(r); r.autoClear = ac;
  }
  depth() { const a = this.G.fx.ao; return a ? a.beautyRenderTarget.depthTexture : null; }
  dispose() { this.half.dispose(); this.q1.material.dispose(); this.q2.material.dispose(); this.q1.dispose(); this.q2.dispose(); }
}
