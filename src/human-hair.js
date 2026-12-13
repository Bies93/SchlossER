import {scalpFitter} from './scalp-fit.js';
import {randomSource} from './surface-detail.js';

const PI=Math.PI,TAU=2*PI,{sin,cos,abs}=Math;
const profiles={
  // length below the ear, crown volume, part, wave amplitude (millimetres except part)
  guestSabine:[89,11,.33,5],festAnni:[164,17,-.38,10],bergLeni:[119,14,.12,7],
  guestMarlene:[69,15,-.43,4],guestRike:[28,13,.44,5],guestLotte:[143,12,.06,4],
  guestEdda:[0,14,.55,2],plazaVroni:[94,14,-.27,5],plazaIsolde:[121,18,.27,9],
  bergDora:[40,13,-.34,6],labHedwig:[34,9,.4,2],labOrderly:[0,13,-.47,2],
  clubAda:[179,17,.15,9],clubMira:[68,11,-.39,3],cloneAlma:[0,10,-.27,1],
  crownDrone:[77,11,.29,3],crownMedic:[26,10,.37,4],
  marcel:[0,9,.03,1],niklas:[0,18,-.44,2],guestJona:[0,26,.36,5],
  festZwanni:[0,27,-.23,6],bergUdo:[16,21,-.51,4],labPatient:[0,19,-.4,2],
  labAuer:[0,9,.46,1],orbPriest:[0,8,-.25,1],clubVeit:[21,23,-.52,5],
  clubNiko:[0,17,.43,2],festKalle:[0,12,-.29,1],bergFritz:[0,23,.5,3],
};
// Different fringe lengths above the brow, measured on the scalp arc.
const fringe={guestSabine:.26,clubAda:.23,guestRike:.33,bergDora:.34,bergLeni:.16,
  guestEdda:.29,guestJona:.20,festAnni:.08,guestLotte:.17,plazaIsolde:.27,labHedwig:.25,
  crownDrone:.35,cloneAlma:.05,labOrderly:.35,clubMira:.34,festZwanni:.31,clubVeit:.29,
  labPatient:.19,plazaVroni:.20,clubNiko:.17,guestBruno:.11,chapterMatthias:.15};
const dyes={
  niklas:0x9c4929,base:0x49332b,clubNiko:0x432d24,clubSami:0x302425,
  labPatient:0xca975b,guestBruno:0x99938c,clubVeit:0xa4927f,
  labAuer:0x918479,orbPriest:0x756f69,bergFritz:0xc5934a,labHedwig:0x996145,
  guestSabine:0x94452f,guestJona:0x694a32,festAnni:0x795133,marcel:0x482d21,
};

// The field belongs to the source head. Sample it once, even for a crowd
// sharing the same skull. Both the cap and the free locks follow this field.
const fields=new WeakMap();
function scalpField(T,skin,center){
  if(fields.has(skin))return fields.get(skin);
  const fit=scalpFitter(T,skin,center),dir=new T.Vector3(),rows=13,n=40;
  const radius=new Float32Array((rows+1)*n);
  for(let i=0;i<n;i++)for(let j=0;j<=rows;j++){
    const a=TAU*i/n,b=2.55*j/rows;
    dir.set(sin(a)*sin(b),cos(b),cos(a)*sin(b));
    radius[j*n+i]=fit(dir);
  }
  const field=(a,b)=>{
    const x=(a/TAU+2)%1*n,i=Math.floor(x),k=(i+1)%n;
    const y=Math.min(rows-.001,b/2.55*rows),j=Math.floor(y)*n;
    const at=l=>radius[l+i]+(x-i)*(radius[l+k]-radius[l+i]);
    return T.MathUtils.lerp(at(j),at(j+n),y-Math.floor(y));
  };
  fields.set(skin,field);return field;
}

// Layered hair with an off-centre part and tapering offshoots. Continuous
// strands use the same material, skeleton and draw call as the former haircut.
export function haircut(T,id,seed,skin,mesh,rest,bones){
  const rand=randomSource(seed),sm=T.MathUtils.smoothstep,eye=rest.get('eye_l').at;
  const center=rest.get('head').at.clone();center.y=eye.y+.018;center.z+=.005;
  const radius=scalpField(T,skin.geometry,center);
  const older=skin.material.name.includes('old'),coils=skin.material.name.includes('african');
  const [length,volume,part,wave]=profiles[id]??[0,coils?9+seed%14:8+seed%10,seed%2?.39:-.38,coils?5:1+seed%3];
  const positions=[],uv=[],colors=[],edge=[],indices=[],joints=[],weights=[];
  const joint=n=>mesh.skeleton.bones.indexOf(bones.get(n)),head=joint('head'),neck=joint('neck_01');
  function vertex(p,u,v,c,fade=0){
    edge.push(fade);
    positions.push(p.x,p.y,p.z);uv.push(u,v);colors.push(c,c,c);
    const bend=.42*sm(eye.y-p.y,.065,.185);
    joints.push(head,neck,0,0);weights.push(1-bend,bend,0,0);
  }
  const bangs=fringe[id]??0;
  const n=80,steps=14,ends=length?8:0,turn=seed%31,parted=length>25;
  function point(a,t,lift=0){
    const k=Math.acos(cos(a)),mid=Math.acos(cos(a-part)),b=Math.min(1,t),fall=t-b;
    const swept=sm(Math.acos(cos(a-part)),.04,.67)*(1-sm(k,.66,1.14));
    const hairline=coils?1.19+.016*sin(11*a):bangs*(.33+.67*swept)+(older?.976:parted?1.20:1.105)+.041*cos(6*a+part)+.024*sin(9*a)
      +.011*sin(a*22+turn)+.007*cos(a*35)-.044*(1-sm(mid,.0,.13));
    const edge=hairline+(1.64-hairline)*sm(k,.58,1.3)+.18*sm(k,1.14,1.30)
      -.235*sm(k,1.32,1.51)+.64*sm(k,1.53,2.52);
    // Flow outwards from the part, then down around the ear.
    const delta=coils?.045:parted?.56*Math.sin(a-part*1.6):-part*1.17*cos(a);
    const angle=a+sin(PI*b)*delta+.035*sin(2*b*PI+turn)*sin(3*a);
    const theta=.001+edge*b,split=1-sm(mid,.015,.15);
    const front=1-sm(k,.56,1.8),root=sm(b,.72,1);
    const tuft=.18*sin(12*a+4*t+turn)+.075*sin(26*a+7*t)+.06*cos(39*a+6*t);
    const swell=(volume*(length?.00094:.00078)*(.92+.08*cos(a*2)))*(1+.31*front*sin(PI*b)+tuft*sm(b,0,.58)-.44*split*front*sm(b,.21,.53));
    const skirt=sm(k,.82,1.47),hem=length?skirt:0;
    const frizz=coils?.0032*sin(22*a+t*31)*cos(34*t+sin(7*a))+.002*sin(17*a+29*t):0;
    const fringeLift=bangs*.034*front*root*(.55+.45*swept);
    const volumeSide=coils?(1-.78*sm(k,.69,1.61)*sm(t,.34,.92)):1;
    const thickness=.0032+fringeLift+(swell+frizz)*(1-root*(.97-.84*hem))*volumeSide;
    const r=radius(angle,theta)+thickness+lift;
    const waveD=wave*.001*sin(a*16+turn+fall*8.2+b*4);
    const flare=hem*fall*(.014+.015*sin(PI*fall)+waveD)+hem*waveD*root;
    const d=r*sin(theta)+flare;
    const y=r*cos(theta)-fall*(hem*(length*.001+.012*sin(13*a)+.006*sin(29*a))+.002);
    return new T.Vector3(center.x+d*sin(angle),center.y+y,center.z+d*cos(angle)-fall*hem*.018);
  }
  for(let j=0;j<=steps+ends;j++)for(let i=0;i<=n;i++){
    const a=i*TAU/n,t=j<=steps?j/steps:1+(j-steps)/ends;
    const c=(.89+.10*sin(a*17+turn)+.068*cos(a*31))*(.65+.43*sm(t,0,.5));
    const skirt=length?sm(Math.acos(cos(a)),.82,1.47):0;
    const fade=sm(t,.871,1)*(1-skirt)+sm(t,1.82,2)*skirt;
    vertex(point(a,t),i/n*6,t,c*(1-.41*fade),fade);
    const p=j*(n+1)+i;
    if(j&&i)indices.push(p-n-2,p-n-1,p-1,p-1,p-n-1,p);
  }
  // Narrow shingled ribbons catch the grazing light and break up the outline.
  const count=length?178:147;
  for(let i=0;i<count;i++){
    const a=TAU*(i+rand())/count,front=1-sm(Math.acos(cos(a)),.63,1.33);
    const fall=length?sm(Math.acos(cos(a)),.81,1.33):0;
    const fine=i%3!==0,offset=rand(),half=(fine?.005:.024)*(.5+rand());
    const from=.13+rand()*.63,to=1+fall*(.85+rand()*.22)+(.035+.088*rand())*front;
    const shift=(rand()-.5)*.136,arch=(fine?.006:.003)*(.6+rand())+wave*.00047;
    const c=.63+rand()*.86,rows=fall?9:6;
    for(let j=0;j<=rows;j++){
      const s=j/rows,t=from+(to-from)*s,angle=a+shift*sin(s*3.9);
      const h=arch*sin(s*PI)-.002*(1-s)+.0023*s+(coils?.002*sin(s*17):0);
      const width=half*(1-.98*sm(s,.42,1));
      for(const side of [-1,1])vertex(point(angle+width*side,t,h),offset+width*side,t,c*(.66+.48*s));
      const p=positions.length/3-1;
      if(j)indices.push(p-3,p-2,p-1,p-1,p-2,p);
    }
  }
  if(bangs){
    // Curved lengths from the part follow the forehead. Individual ends
    // finish at different heights, above the animated upper eyelids.
    for(let i=0;i<36;i++){
      const side=Math.sign(part),start=(rand()-.34)*.56,span=rand()*.65+.20;
      const end=1.+rand()*.056,w=i%3?.009:.041,tuft=.61+rand()*.87;
      for(let j=0;j<=7;j++){
        const s=j/7,t=.61+(end-.61)*s;
        const a=part-side*(start+span*sm(s,.07,1));
        const half=w*(1-.98*sm(s,.51,1));
        const height=.009*sin(s*PI)-.0006+.0026*s;
        for(const sign of [-1,1]){
          const v=point(a+half*sign,t,height);
          v.y-=bangs*(.022+.009*sin(i))*s*s;
          if(s>.76)v.y=Math.max(eye.y+.019+.005*cos(i),v.y);
          vertex(v,i*.117+half*sign,t,tuft);
        }
        const p=positions.length/3-1;
        if(j)indices.push(p-3,p-2,p-1,p-1,p-2,p);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setAttribute('cutEdge',new T.Float32BufferAttribute(edge,1));
  g.setIndex(indices.reverse());g.computeVertexNormals();
  // Retain only the rooted edge for the soft shadow cast onto the forehead.
  const contour=[];
  for(let i=0;i<n;i++){
    const a=TAU*i/n;
    if(cos(a)>.046)contour.push(point(a,1));
  }
  g.userData.hairline=contour;
  // Close the lighting seam where the strand coordinates wrap.
  const normal=g.attributes.normal,v=new T.Vector3(),w=new T.Vector3();
  for(let j=0;j<=steps+ends;j++){
    const a=j*(n+1),b=a+n;
    v.fromBufferAttribute(normal,a).add(w.fromBufferAttribute(normal,b)).normalize();
    normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z);
  }
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

// Mipmapped density and strand direction keep the fine comb lines from
// shimmering in the distance. Use a single shared texture for the whole cast.
const textures=new Map();
function comb(T,coils){
  if(textures.has(coils))return textures.get(coils);
  const w=512,h=128,rand=randomSource(173),data=new Uint8Array(w*h*4);
  const a=Array.from({length:w},rand);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x*TAU/w,v=y*TAU/h;
    const k=x+3.1*sin(v+u*5)+1.4*cos(2*v+11*u)+.62*sin(4*v+u*23);
    const j=Math.floor(k),f=k-j,i=(y*w+x)*4;
    const density=coils?
      .17+.14*cos(u*21+1.9*sin(v*15+u*4))+.09*sin(v*23+u*29)+.36*(rand()-.5):
      .34*(a[(w+j)%w]*(1-f)+a[(w+j+1)%w]*f)+.134*sin(k*.3927)+.08*cos(4*u+v)+.04*sin(44*u-v);
    data[i]=data[i+1]=data[i+2]=Math.max(28,Math.min(255,131+207*density));data[i+3]=255;
  }
  const fibers=new T.DataTexture(data,w,h);
  fibers.wrapS=fibers.wrapT=T.RepeatWrapping;fibers.magFilter=T.LinearFilter;
  fibers.minFilter=T.LinearMipmapLinearFilter;fibers.generateMipmaps=true;fibers.anisotropy=4;fibers.needsUpdate=true;
  textures.set(coils,fibers);return fibers;
}

export function hairMaterial(T,id,m,dye){
  m.color.setHex(dyes[id]??dye??0x543a2d);
  m.map=comb(T,m.name.includes('afro')&&/^(clubSami|cloneB|crownFlesh|crownSleeper)/.test(id));m.roughness=.65;m.vertexColors=true;m.side=T.DoubleSide;
  m.alphaTest=0;m.transparent=false;m.depthWrite=true;
  m.customProgramCacheKey=()=>id==='labPatient'?'hair-labPatient-1':'hair-fibres-1';
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float cutEdge; varying float feather;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfeather=cutEdge;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float feather;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float density=texture2D(map,vMapUv).g;
        if(feather>.47+density*.51)discard;
      `);
  };
  hairSheen(m);
}

// The stand and Grey have separate moving hair. Keep their vertex animation
// and comb direction and share the same directional highlights.
export function hairSheen(m){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-silk';
  m.onBeforeCompile=shader=>{
    before.call(m,shader);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 dxHair=dFdx(-vViewPosition),dyHair=dFdy(-vViewPosition);
        vec3 alongHair=dxHair*dFdy(vMapUv.x)-dyHair*dFdx(vMapUv.x);
        alongHair*=inversesqrt(max(1.e-19,dot(alongHair,alongHair)));
        float shaft=texture2D(map,vMapUv).g-.68;
        normal=normalize(normal+cross(normal,alongHair)*shaft*.49);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 viewHair=normalize(vViewPosition);
        float edgeHair=1.-clamp(abs(dot(normal,viewHair)),0.,1.);
        float combDot=dot(alongHair,normalize(viewHair+vec3(-.25,.78,.28)));
        float glimmer=pow(max(0.,1.-combDot*combDot),15.);
        vec3 softHair=sqrt(max(outgoingLight,vec3(0.)));
        outgoingLight=outgoingLight*(.86+.25*shaft)+softHair*
          ((.049+.19*shaft)*glimmer+.082*edgeHair*edgeHair)*smoothstep(-.8,.56,normal.y);
        #include <opaque_fragment>`);
  };
}
