// Lumière commune à toutes les matières du jeu : ombre des immeubles à toute distance, part de ciel visible dans chaque rue,
// rebond chaud du sol au soleil, nappes des lampadaires, reflets masqués par les façades, brume atmosphérique et rendu « pellicule ».
import * as THREE from 'three';

const half = (a) => { const t = new THREE.DataTexture(new Uint16Array(a.map(THREE.DataUtils.toHalfFloat)), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
export const NEUTRAL = half([-50, 1, 0.6, 0]), DARK = half([0, 0, 0, 0]);
const V = v => ({ value: v }), C = () => V(new THREE.Color(0, 0, 0));
export const Z = {
  zT1: V(NEUTRAL),                              // R hauteur d'ombre, V ciel visible, B sol ensoleillé alentour
  zT2: V(DARK),                                 // RVB lumière des lampadaires, A hauteur du bâti
  zOrg: V(new THREE.Vector4(0, 0, 0, 0)),       // origine et échelle des deux cartes
  zGeo: V(new THREE.Vector4(3, 9, 0, 0)),       // décalage le long de la normale (m), hauteur moyenne du bâti, force des lampadaires, ombres lointaines
  zBnc: C(), zFac: C(), zSkyI: V(1),            // rebond du sol, lumière renvoyée par les façades
  zFeu: V(new THREE.Vector4(0, 0, 0, 0)),       // une lampe-tempête : position dans la ville et force (force négative : éclairage de cinéma, plus doux et plus court ; au-delà de 20 : projecteur de scène, plus blanc et plus large)
  zHaze: V(DARK), zAir: V(new THREE.Vector4(0.0006, 0.012, 900, 0)), // densité, décroissance avec l'altitude, distance de fondu
  zTone: V(new THREE.Vector4(1.3, 1.3, 1.05, 0)), zTint: V(new THREE.Vector3(1, 1, 1)), zRef: V(0), // contraste, saturation, gain, voile ; reflets de ville
};
export const bind = sh => { Object.assign(sh.uniforms, Z); return sh; };

const PARS = /* glsl */`
uniform sampler2D zT1,zT2; uniform vec4 zOrg,zGeo,zFeu; uniform vec3 zBnc,zFac; uniform float zRef;
vec4 zzT(vec3 p,vec3 n){ return texture2D(zT1,(p.xz+n.xz*zGeo.x-zOrg.xy)*zOrg.zw); }
`;

export function installShading(tier) {
  const S = THREE.ShaderChunk; if (S.__zion) return; S.__zion = 1; const HQ = tier === 'high';
  THREE.Material.prototype.onBeforeCompile = function (sh) { if (!this.isShaderMaterial) bind(sh); };

  // ---------- brume : appliquée en lumière réelle, avant le passage en couleurs d'écran ----------
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vZw;\n#endif';
  S.fog_vertex = '#ifdef USE_FOG\n vZw=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
  S.fog_pars_fragment = '#ifdef USE_FOG\n varying vec3 vZw; uniform sampler2D zHaze; uniform vec4 zAir;\n#endif';
  S.fog_fragment = '';
  S.project_vertex += '\n#ifdef ZMER\n gl_Position.z=min(gl_Position.z,gl_Position.w*.999995);\n#endif'; // la mer va jusqu'à l'horizon, au-delà de la portée de la caméra
  S.envmap_physical_pars_fragment = S.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', '$&\n#ifdef ZEAU\n reflectVec.y=abs(reflectVec.y)+.015; reflectVec=normalize(reflectVec);\n#endif');
  S.tonemapping_fragment = /* glsl */`#ifdef USE_FOG
  { float zd=length(vZw); vec3 zv=vZw/max(zd,1e-3); float zq=zv.y*zAir.y, zi=zAir.x*exp(-max(cameraPosition.y,0.)*zAir.y)*(abs(zq)>1e-4?(1.-exp(-min(zd*zq,40.)))/zq:zd);
    float zf_=1.-exp(-zi); 
    #ifdef ZMER
     zf_=max(zf_,smoothstep(3200.,5000.,zd));
    #else
     zf_=max(zf_,smoothstep(zAir.z*.8,zAir.z,zd));
    #endif
    vec3 zh_=texture2D(zHaze,vec2(atan(zv.z,zv.x)*.15915494+.5,sqrt(clamp(zv.y,0.,.6)/.6))).rgb; 
    #ifdef ZPREM
     gl_FragColor.rgb=mix(gl_FragColor.rgb,zh_*gl_FragColor.a,zf_);
    #else
     gl_FragColor.rgb=mix(gl_FragColor.rgb,zh_,zf_);
    #endif
 }
  #endif\n` + S.tonemapping_fragment;

  // ---------- pellicule ----------
  S.tonemapping_pars_fragment = S.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', /* glsl */`uniform vec4 zTone; uniform vec3 zTint;
  vec3 CustomToneMapping( vec3 color ) {
    const mat3 A=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));
    const mat3 B=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
    color*=toneMappingExposure*zTint; color=A*(LINEAR_SRGB_TO_LINEAR_REC2020*color); color=(log2(max(color,1e-10))+12.47393)/16.500; color=agxDefaultContrastApprox(clamp(color,0.,1.));
    color=pow(max(color*zTone.z+zTone.w,0.),vec3(zTone.x)); float l=dot(color,vec3(.2126,.7152,.0722)); color=l+zTone.y*(color-l);
    color=B*color; color=pow(max(vec3(0.),color),vec3(2.2)); return clamp(LINEAR_REC2020_TO_LINEAR_SRGB*color,0.,1.); }`);

  // ---------- lumière ----------
  S.lights_pars_begin = PARS + S.lights_pars_begin;
  S.lights_fragment_begin = S.lights_fragment_begin
    .replace('IncidentLight directLight;', /* glsl */`IncidentLight directLight;
    vec3 zzP=((vec4(geometryPosition,1.)-viewMatrix[3])*viewMatrix).xyz, zzN=transformNormalByInverseViewMatrix(geometryNormal,viewMatrix), zzG=transformNormalByInverseViewMatrix(nonPerturbedNormal,viewMatrix); vec4 zzA=zzT(zzP,zzG);
    float zzS=1.-smoothstep(.2,1.1,zzA.r-max(zzP.y,0.)), zzF=1.;`)
    // le soleil est la première lumière directionnelle : ombre fine près du joueur, carte d'ombre de la ville au-delà
    .replace(/(directionalLightShadow = directionalLightShadows\[ i \];[\s\S]*?: 1\.0;)/, /* glsl */`$1
		{ vec3 zc=vDirectionalShadowCoord[ i ].xyz/vDirectionalShadowCoord[ i ].w; vec2 ze=abs(zc.xy*2.-1.); if(receiveShadow) zzF=smoothstep(.84,.98,max(ze.x,ze.y)); }`)
    .replace(/(getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?#endif)/, `$1\n		directLight.color*=mix(1.,zzS,zzF);`);
  S.lights_fragment_maps = S.lights_fragment_maps + /* glsl */`
  #if defined( RE_IndirectDiffuse )
  { float zv=mix(zzA.g,1.,clamp(zzP.y/zGeo.y,0.,1.)*.85), zu=.5+.5*zzN.y; irradiance*=mix(.3,1.,zv); iblIrradiance=iblIrradiance*mix(.16,1.,zv)+zFac*(1.-zv)*(1.-.35*zzN.y);
    iblIrradiance+=zBnc*zzA.b*(1.-zu*.82)*(1.-.55*clamp(zzP.y/26.,0.,1.));
    if(zGeo.z>.004){ vec3 zl=texture2D(zT2,(zzP.xz+zzG.xz*2.6-zOrg.xy)*zOrg.zw).rgb*zGeo.z; float zy=zzP.y; iblIrradiance+=zl*(zzN.y>0.?mix(.62,1.,zzN.y):mix(.62,.2,-zzN.y))*(1.-smoothstep(4.6,9.5,zy)); }
    if(abs(zFeu.w)>.004){ vec3 zf=zFeu.xyz-zzP; float zd=dot(zf,zf),zl=.22+.78*max(0.,dot(zf*inversesqrt(zd+1e-4),zzN)); iblIrradiance+=zFeu.w>20.?vec3(1.,.8,.58)*(zFeu.w-20.)*zl/(1.+zd*.045):zFeu.w>0.?vec3(1.,.55,.23)*zFeu.w*zl/(1.+zd*.5):vec3(1.,.72,.47)*-zFeu.w*zl/(1.+zd*zd*1.6); } }
  #endif
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  { vec3 zr=transformNormalByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix);
    #ifdef ZEAU
     zr.y=abs(zr.y)+.015; zr=normalize(zr);
    #endif
    float zv=mix(zzA.g,1.,clamp(zzP.y/zGeo.y,0.,1.)*.85), zs=sqrt(clamp(1.-zv,0.,1.)), zw=.08+material.roughness*.5, zo=smoothstep(zs-zw-.06,zs+zw,zr.y); vec3 zc=zFac*.33+zBnc*zzA.b*.2+texture2D(zT2,(zzP.xz+zr.xz*6.-zOrg.xy)*zOrg.zw).rgb*zGeo.z*.16;
    ${HQ ? /* glsl */`if(zRef>.5&&material.roughness<.32){ float t=1.2; zo=1.; vec3 q; for(int i=0;i<16;i++){ q=zzP+zzN*.6+zr*t; if(q.y>70.) break; float h=texture2D(zT2,(q.xz-zOrg.xy)*zOrg.zw).a; if(h>q.y+.4){ float up=clamp((h-q.y)/h,0.,1.); vec4 s=texture2D(zT1,(q.xz-zr.xz*5.-zOrg.xy)*zOrg.zw); float wi=step(.45,fract(q.y*.32))*step(.35,fract((q.x+q.z)*.29)); zc=(zFac*.42+zBnc*s.b*.34+zFac*1.6*(1.-smoothstep(.2,1.,s.r-q.y)))*mix(1.,.45,wi*(1.-material.roughness*3.))+texture2D(zT2,(q.xz-zr.xz*4.-zOrg.xy)*zOrg.zw).rgb*zGeo.z*.3*(1.-smoothstep(3.,8.,q.y)); zo=smoothstep(110.,170.,t)*.6; break; } t*=1.34; } }` : ''}
    #ifdef ZMER
     zo=1.;
    #endif
    zc=max(zc,vec3(0.)); radiance=mix(zc,radiance,zo);
    #ifdef USE_CLEARCOAT
      clearcoatRadiance=mix(zc,clearcoatRadiance,zo);
    #endif
  }
  #endif
  `;
}
