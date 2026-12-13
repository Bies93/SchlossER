import {randomSource} from './surface-detail.js';

// One tile for pores / stubble, twill, and skin mottling. Texture filtering
// removes the subpixel detail progressively on distant characters.
let relief;
export function detailTile(T){
  if(relief)return relief;
  const n=256,data=new Uint8Array(n*n*4),rand=randomSource(61724);
  const channel=()=>Float32Array.from({length:n*n},rand);
  const dust=channel(),patch=channel(),fiber=channel();
  function sample(field,x,y){return field[(x&255)+n*(y&255)];}
  const byte=v=>Math.min(255,Math.max(0,Math.round(v)));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+y*n;
    let pit=0,hair=0;
    for(let b=-3;b<=3;b++)for(let a=-2;a<=2;a++){
      const d=sample(dust,x+a,y+b);
      if(d<.039)pit+=Math.exp(-.84*(a*a+b*b))*(1-14*d);
      if(d>.974)hair+=Math.exp(-((a+b*.29)**2)-.22*b*b);
    }
    const u=x*Math.PI/4,v=y*Math.PI/4;
    const yarn=Math.sin(u+fiber[x]*.43)*Math.sin(v+fiber[n+y]*.41);
    const twill=Math.sin((u-v)*.5)*.51+.27*yarn+.18*Math.cos(2*u+v)+.42*(fiber[i]-.5);
    data[4*i]=byte(144+53*(patch[i]-.5)-147*pit);
    data[4*i+1]=byte(128+118*twill);
    data[4*i+2]=byte(hair*228);
    data[4*i+3]=byte(255*patch[i]);
  }
  relief=new T.DataTexture(data,n,n);
  relief.wrapS=relief.wrapT=T.RepeatWrapping;relief.generateMipmaps=true;
  relief.minFilter=T.LinearMipmapLinearFilter;relief.magFilter=T.LinearFilter;
  relief.anisotropy=4;relief.needsUpdate=true;
  return relief;
}

function bindPosition(shader,decl=''){
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 portraitP;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nportraitP=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 portraitP;\n'+decl);
}

export function cornea(T,m,eye,seed){
  const iris=new T.Color(eye.y>1.68?0x62402c:[0x815232,0x53756d,0x986937,0x52728c,0x697446,0x67402f,0x5b625b][seed%7]);
  m.map=null;m.roughness=.235;
  m.customProgramCacheKey=()=> 'human-iris-1';
  m.onBeforeCompile=shader=>{
    const uniforms=shader.uniforms??={};
    uniforms.irisColor={value:iris};uniforms.eyeCenter={value:eye};
    bindPosition(shader,'uniform vec3 irisColor,eyeCenter;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 corneaP=(portraitP.xy-vec2(sign(portraitP.x)*eyeCenter.x,eyeCenter.y-.00068))/.00618;
      float radius=length(corneaP);
      float angle=atan(corneaP.y,corneaP.x+.00001);
      float anti=min(.36,max(.025,fwidth(radius)*.6));
      float iris=1.-smoothstep(.955-anti,.955+anti,radius);
      float pupil=1.-smoothstep(.455-anti,.455+anti,radius);
      float radial=.14*cos(angle*35.+2.8*sin(angle*11.)+radius*7.)+.12*cos(angle*61.+sin(angle*23.+radius*3.));
      vec3 pigment=irisColor*(1.+radial*(1.-smoothstep(.04,.19,anti))+.24*cos(radius*24.));
      pigment=mix(pigment,vec3(.29,.145,.05),.37*(1.-smoothstep(.41,.66,radius)));
      pigment*=1.-.77*smoothstep(.70,.98,radius);
      pigment=mix(pigment,vec3(.003,.002,.003),pupil);
      vec3 white=mix(vec3(.414,.405,.379),vec3(.26,.193,.173),smoothstep(1.25,2.38,radius));
      diffuseColor.rgb=mix(white,pigment,iris)*(1.-.55*smoothstep(-.33,.79,corneaP.y));
    `).replace('#include <opaque_fragment>',`
      float eyeLight=dot(irradiance,vec3(.27,.58,.15));
      vec2 reflection=corneaP-.28*normalize(vViewPosition).xy;
      vec2 spot=reflection-vec2(-.34,.32),pin=reflection-vec2(.42,.18);
      float glint=exp(-dot(spot,spot)*63.)+.39*exp(-dot(pin,pin)*140.);
      float skyBand=smoothstep(.018,.28,reflection.y)*(1.-smoothstep(.37,.95,reflection.y));
      outgoingLight+=vec3(.85,.94,1.)*(glint*.79+.048*skyBand)*iris*
        clamp(eyeLight*1.4,.0,1.);
      #include <opaque_fragment>`);
  };
}

export function brows(T,m,id,dye){
  m.color.setHex(id==='niklas'?0x865037:dye??0x604238);
  m.transparent=true;m.opacity=.97;m.alphaTest=.09;m.depthWrite=false;m.forceSinglePass=true;
  m.customProgramCacheKey=()=> 'human-brow-1';
  m.onBeforeCompile=shader=>{
    bindPosition(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float alongBrow=abs(portraitP.x)+portraitP.y*.63+portraitP.z*.15;
      float fineBrow=sin(alongBrow*4800.)*.29+.17*cos(alongBrow*3130.);
      float bw=1.-smoothstep(.00035,.0016,fwidth(alongBrow));
      diffuseColor.rgb+=diffuse*.46;
      diffuseColor.a*=.87+bw*fineBrow;
    `);
  };
}

const beards={
  guestJona:.74,festZwanni:.32,festRudi:.37,labPrisoner:.89,guestBruno:.55,clubNiko:.23,clubSami:.32,
  gardenHannes:.71,bergWirt:.66,bergUdo:.56,labSepp:.48,marcel:.33,grey:.6,plazaAnton:.57,
  plazaEberwin:.38,crownWitness:.81,crownQuartermaster:.61,chapterMatthias:.37,chapterKonrad:.42,hubert:.34
};
export function complexion(T,shader,m,id,seed,eye){
  const age=id==='grey'||m.name.includes('old')?.92:id==='bergDora'||id==='infoGrete'?.78:.09+(seed%13)*.013;
  const female=m.name.includes('female'),dark=m.name.includes('african');
  if(dark)m.color.multiplyScalar(1.48);
  const mouth=female?.060:dark?.070:m.name.includes('old')?.072:.069;
  const uniforms=shader.uniforms??={};
  uniforms.portraitTile={value:detailTile(T)};
  uniforms.eyeOrigin={value:eye};
  uniforms.features={value:new T.Vector4(age,beards[id]??0,mouth,seed%251/251)};
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\nattribute vec4 handDetail; varying vec4 dermis;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\ndermis=handDetail;');
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
       varying vec4 dermis;
       uniform vec4 features;
       uniform vec3 eyeOrigin;
       uniform sampler2D portraitTile;
       float softSpot(vec2 p){return exp(-dot(p,p));}
    `)
    .replace('#include <roughnessmap_fragment>',`
      // Unwrap the cheeks outwards to keep the stubble short at grazing angles.
      float jawArc=castP.x-clamp(castP.x*32.,-1.,1.)*(castP.z-eyeOrigin.z)*.74;
      vec2 microUV=vec2(jawArc,castP.y+.12*castP.z)*14.+features.w;
      vec4 microSkin=texture2D(portraitTile,microUV);
      float warmth=dermis.g,nail=dermis.b;
      float age=features.x,beard=features.y;
      float fMask=smoothstep(eyeOrigin.z-.034,eyeOrigin.z+.004,castP.z)*
        (1.-smoothstep(.068,.086,abs(castP.x)));
      vec2 f=vec2(abs(castP.x),castP.y-eyeOrigin.y);
      vec2 orbit=f-vec2(eyeOrigin.x,-.001);
      float socket=softSpot(orbit*vec2(46.,72.));
      float cheek=softSpot((f-vec2(.047,-.031))*vec2(46.,49.));
      float nose=softSpot((f-vec2(.0,-.033))*vec2(69.,50.));
      float lip=softSpot((f+vec2(0.,features.z))*vec2(46.,129.));
      float flush=fMask*min(1.,.86*cheek+.68*nose+.51*lip);
      float ear=smoothstep(.062,.076,f.x)*smoothstep(-.067,-.03,f.y)*(1.-smoothstep(.002,.033,f.y));
      float throat=softSpot((f+vec2(.0,.137))*vec2(16.,32.))*smoothstep(.024,.083,castP.z);
      float lidCrease=softSpot(vec2(orbit.x*62.,(orbit.y+.012-19.*orbit.x*orbit.x)*724.));
      float lid=softSpot(vec2(orbit.x*76.,(orbit.y+.005-19.*orbit.x*orbit.x)*931.));
      float fold=softSpot(vec2((f.x-.026+.47*(f.y+.057))*418.,(f.y+.062)*61.));
      float browBand=softSpot((f-vec2(.015,.039))*vec2(25.,73.));
      float tension=cos(1130.*(f.y+2.6*f.x*f.x)+sin(f.x*153.+features.w*23.)*.67);
      float detail=1.-smoothstep(.0008,.0048,castD);
      float crease=age*fMask*(lidCrease*.36+fold*.23+browBand*tension*.089)*detail;
      float lipExclude=1.-smoothstep(.007,.013,abs(f.y+features.z));
      float line=-features.z+.013+smoothstep(.027,.069,f.x)*.044+.005*castFine;
      line+=.006*softSpot(vec2((f.x-.011)*101.,0.));
      float beardMask=beard*fMask*(1.-smoothstep(line-.014,line+.004,f.y))*smoothstep(-.132,-.104,f.y)
        *(1.-lipExclude*(1.-smoothstep(.021,.029,f.x)));
      float fleck=smoothstep(.23,.89,microSkin.b)*detail;
      float grain=(microSkin.r-.52);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.11,.79,.78),flush+.39*ear+.54*warmth);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.75,.73),dermis.a*.72);
      diffuseColor.rgb*=1.-fMask*(socket*.20+lid*.28+lip*.09)-crease-.29*throat;
      diffuseColor.rgb*=vec3(1.+grain*.25+castFine*.069+(dermis.r-.502)*.77);
      vec3 stubble=mix(vec3(.051,.026,.018),vec3(.145,.125,.11),age*.71);
      float bristles=clamp(beardMask*(.79+.41*fleck+castFine*.37),0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,stubble*(.94+.65*grain-.22*fleck),bristles);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.19,.79,.80)+vec3(.092,.062,.06),nail);
      diffuseColor.rgb*=mix(vec3(.94,.97,.99),vec3(1.015,.96,.91),features.w);
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor-.104-fMask*(.14*nose+.193*lip+.06*cheek+.13*lid)
        +castFine*.19-grain*.25-.244*nail,.3,.81);
    `)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float skinHeight=(.23*grain+.031*castFine-.6*crease+.56*(dermis.x-.5)+.19*dermis.a+.086*nail+.093*fleck*beardMask);
      vec2 perturbation=vec2(dFdx(skinHeight),dFdy(skinHeight));
      normal=normalize(normal-vec3(perturbation,0.)*(1.-nail*.71));
    `)
    .replace('#include <opaque_fragment>',`
      float velvet=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 bounce=max(vec3(0.),reflectedLight.indirectDiffuse);
      outgoingLight+=bounce*(vec3(.25,.112,.066)*velvet+vec3(.137,.054,.047)*flush+
        vec3(.51,.119,.067)*ear+vec3(.046,.089,.114)*socket*fMask);
      #include <opaque_fragment>`);
}
