import {ageMasonry,randomSource,sharedSet} from './surface-detail.js';
import {architectureKit} from './architecture-kit.js';

// A shared, tileable treeline. Each pane projects its own reflected ray onto
// the opposite side of the garden instead of showing the same static image.
const horizons=new WeakMap();
function skyline(T){
  if(horizons.has(T))return horizons.get(T);
  const c=document.createElement('canvas'),rand=randomSource(4715);
  c.width=2048;c.height=512;
  const g=c.getContext('2d'),sky=g.createLinearGradient(0,0,0,512);
  for(const [t,col] of [[0,'#5279a9'],[.47,'#bdd6eb'],[.65,'#efddbe'],[.67,'#719053'],[1,'#243527']])sky.addColorStop(t,col);
  g.fillStyle=sky;g.fillRect(0,0,2048,512);
  const disk=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,6.284);g.fill();};
  for(let i=0;i<320;i++){
    const x=rand()*2048,y=rand()*251;
    g.fillStyle='#fffbec0c';g.beginPath();g.ellipse(x,y,rand()*94,rand()*11,0,0,6.284);g.fill();
  }
  for(let i=0;i<16;i++){
    const x=i*128,h=50+rand()*53;
    g.fillStyle='#877d70';g.fillRect(x,336-h,128,h);
    g.fillStyle='#534d47';g.fillRect(x,321-h,128,15);
    for(let j=0;j<6;j++)for(let k=0;k<2;k++)g.fillRect(x+6+21*j,344-h+k*27,9,16);
  }
  for(let i=0;i<22;i++){
    const x=rand()*2048,r=35+rand()*70,Y=309-r*(1.3+rand());
    const seed=rand();
    for(const offset of [-2048,0,2048]){
      if(x+offset< -175||x+offset>2223)continue;
      const random=randomSource(123+Math.floor(seed*10000));
      g.fillStyle='#332f28';g.fillRect(x+offset-r*.053,Y,r*.106,344-Y);
      for(let j=0;j<45;j++){
        const a=random()*6.284,d=Math.sqrt(random())*r;
        const u=x+offset+Math.cos(a)*d,v=Y+Math.sin(a)*d*.92;
        g.fillStyle=['#243323','#31462b','#162925','#4b5c3a'][j%4];
        disk(u,v,.21*r);
        for(let l=0;l<25;l++)disk(u+(random()-.5)*r*.61,v+(random()-.5)*r*.62,1+random()*5);
      }
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4;
  horizons.set(T,map);return map;
}
export function gardenGlass(T,color,lit=false){
  const mat=new T.MeshStandardMaterial({color,roughness:.245,metalness:.18,
    emissive:lit?0xe5a159:0x000000,emissiveIntensity:0});
  const map=skyline(T);
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gardenSky={value:map};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 gardenP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ngardenP=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 gardenP;
      uniform sampler2D gardenSky;`).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 incident=normalize(gardenP-cameraPosition);
      vec3 n=normalize(cross(dFdx(gardenP),dFdy(gardenP)));
      vec3 ray=reflect(incident,n);
      float u=gardenP.z+.72*gardenP.x;
      float grain=sin(u*9.+gardenP.y*3.)*.00034+sin(gardenP.y*14.-u*5.)*.00018;
      vec3 hit=gardenP+ray*31.;
      float phase=(hit.z+.62*hit.x)/89.+grain;
      vec3 view=texture2D(gardenSky,vec2(phase,.305+hit.y*.021+grain*.7)).rgb;
      float fresnel=pow(1.-abs(dot(incident,n)),3.);
      float stripe=sin(u*31.+sin(gardenP.y*3.2)*.82);
      float fold=.86+.14*stripe;
      float fade=smoothstep(.12,3.8,gardenP.y);
      diffuseColor.rgb=diffuseColor.rgb*fold*.42+view*vec3(.69,.85,.98)*(.18+.21*fade+.29*fresnel);
      `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
       totalEmissiveRadiance*=fold*(.19+.23*smoothstep(.03,.46,abs(fract(u*.73)-.5))); `);
  };
  mat.customProgramCacheKey=()=> 'garten-reflexion-v2';
  return mat;
}

// World-aligned courses remain continuous through window bays and corners.
export function facadeStone(material,ochre=false){
  ageMasonry(material,.35,ochre?0:.32);
  const apply=material.onBeforeCompile;
  material.onBeforeCompile=sh=>{
    apply(sh);
    sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
      float run=erlWorld.x+erlWorld.z;
      float level=erlWorld.y;
      float streak=erlNoise(vec2(run*5.,level*.45));
      float wash=erlNoise(vec2(run*.52,level*.37))*.47+irregular*.26+streak*.27;
      diffuseColor.rgb*=.79+.41*wash;
      ${ochre?`
        float shadow=1.-smoothstep(0.,.52,abs(level-5.93));
        float dx=abs(erlWorld.z+47.);
        float piers=min(abs(dx-5.7),abs(dx-2.));
        shadow+=.92*(1.-smoothstep(.20,.80,piers))*smoothstep(-60.,-59.1,erlWorld.x)*
          (1.-smoothstep(-59.1,-58.72,erlWorld.x));
        shadow+=.63*(1.-smoothstep(.0,.27,abs(level-3.77)))*smoothstep(6.,7.,dx);
        diffuseColor.rgb*=1.-.33*shadow-.24*(1.-smoothstep(0.,.56,level));
      `:`
        float course=(level-.04)/.473;
        vec2 st=vec2(run/1.065+floor(course)*.5,course);
        vec2 dist=(.5-abs(fract(st)-.5));
        vec2 aa=min(vec2(.20),fwidth(vec2(run/1.065,course)));
        vec2 joint=1.-smoothstep(vec2(.001),vec2(.009,.021)+aa,dist);
        float seam=max(joint.x,joint.y)*(1.-smoothstep(.07,.22,aa.y));
        float blockHue=erlHash(floor(st));
        float seamY=erlWorld.z<-80.?3.7:3.47;
        float contact=(1.-smoothstep(.008,.33,abs(level-seamY+.16)));
        if(erlWorld.z<-80.){
          contact+=1.-smoothstep(.01,.27,abs(level-7.27));
          contact+=1.-smoothstep(.02,.39,abs(level-10.50));
        }else{
          contact+=1.-smoothstep(.01,.41,abs(level-6.99));
        }
        diffuseColor.rgb*=1.-.35*contact;
        diffuseColor.rgb*=mix(vec3(.92,.90,.88),vec3(1.05,1.047,1.03),blockHue)*(1.-.29*seam);
      `}
      #include <roughnessmap_fragment>`);
  };
  material.customProgramCacheKey=()=> 'park-cut-stone-'+ochre;
}

// Fine fluting on the capitals and carved leaf tips, in facade coordinates.
export function capital(kit,p,x,y,d,r,stone,light,shade){
  const {box,quad}=kit;
  for(const [h,w,t,m] of [[0,1.06,.12,shade],[.12,1.16,.14,light],[1.27,1.32,.16,stone],[1.43,1.48,.15,light]])
    box(m,p,x-r*w,x+r*w,y+h*r,y+(h+t)*r,d-w*r,d+w*r);
  for(let i=0;i<12;i++){
    const at=(u,h,depth)=>p(x+r*Math.sin((i+u)*Math.PI/6)*depth,y+h*r,d+r*Math.cos((i+u)*Math.PI/6)*depth);
    for(const [a,b,c,e] of [[.22,.55,1.05,1.18],[.55,1.01,1.18,1.32],[1.01,1.29,1.32,1.56]]){
      const w=a>.9?.21:.44;
      for(const s of [-1,1]){
        const v=[at(0,a,c+.12),at(s*w,a,c),at(s*w,b,e),at(0,b,e+.12)];
        quad(s===1?light:stone,...(s===1?v:v.reverse()),.55);
      }
    }
  }
}

// Phoenix palms in coopered tubs at the lawn edge. Fronds are bent along
// their individual spines, with paired tapering leaflets, never billboards.
export const palmSites=[[-55.04,-39.55,1.03],[-55.04,-54.45,.98],[-52.6,-32.95,.87],[-52.6,-61.05,.90],
  [66.97,-119.34,.94],[67.22,-107.36,1]];
export function summerPalms(T,group,world,height){
  const rand=randomSource(828883),wood=sharedSet(T,'fineOak',512);
  const leaf=c=>new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:.78});
  const mat={
    oak:new T.MeshStandardMaterial({...wood,color:0x926038}),bark:new T.MeshStandardMaterial({...wood,color:0x593a24}),
    band:new T.MeshStandardMaterial({color:0xb9a376,metalness:.56,roughness:.46}),
    shade:leaf(0x213f26),green:leaf(0x406132),tips:leaf(0x708741)
  };
  const kit=architectureKit(T,group,mat),{quad,triangle}=kit,pi=Math.PI;
  const shadow=new T.InstancedMesh(new T.PlaneGeometry(1.96,1.96),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;
      void main(){ q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 q;
      void main(){gl_FragColor=vec4(.031,.023,.019,.61*(1.-smoothstep(.115,.495,length(q))));}`
  }),palmSites.length);
  shadow.name='Palmen · Bodenkontakt';group.add(shadow);
  let slot=0;
  for(const [x,z,S] of palmSites){
    const y=height(x,z)-.023;
    world.circle(x,z,.495*S);
    shadow.setMatrixAt(slot++,new T.Matrix4().makeRotationX(-pi*.5).setPosition(x,y+.043,z));
    const at=(a,h,r)=>[x+S*r*Math.sin(a),y+S*h,z+S*r*Math.cos(a)];
    for(let j=0;j<20;j++){
      const a=j*pi/10,b=a+pi/10;
      for(const [h,H,r,R,m] of [[0,.89,.356,.47,'oak'],[.89,.83,.47,.424,'oak'],[.83,.832,.424,0,'bark'],
        [.84,1.64,.195,.276,'bark'],...[.113,.515,.791].map(h=>[h,h+.046,.37+h*.13,.378+h*.13,'band'])]){
        const gap=m==='oak'?.007:0;
        quad(m,at(a,h,r),at(b-gap,h,r),at(b-gap,H,R),at(a,H,R),.77);
      }
      for(let k=0;k<4;k++){
        const h=.88+k*.179+rand()*.06,A=a+k*.17,r=.20+k*.018;
        quad(j%4?'bark':'oak',at(A,h,r),at(A+.21,h+.082,r+.041),at(A,h+.228,r+.072),at(A-.21,h+.082,r+.041),.34);
      }
    }
    const offset=rand()*6.28;
    for(let j=0;j<30;j++){
      const a=offset+j*2.39996,u=j/30,L=1.71-u*1.32+rand()*.25,H=.49+1.68*u+rand()*.24;
      const pt=(t,w=0,bend=0)=>at(a+w/(.37+t*L),1.46+H*t+(.44-.30*u)*4*t*(1-t)-bend,t*L+.034);
      for(let i=0;i<16;i++){
        const t=i/16,T=(i+1)/16;
        quad('green',pt(t,-.013),pt(t,.013),pt(T,.011),pt(T,-.011));
        if(i<2)continue;
        for(const s of [-1,1]){
          const W=(.23+.085*rand())*Math.sin(pi*(t-.055))**.56;
          const m=['shade','green','green','tips'][(i+j)%4];
          triangle(m,pt(t),pt(T),pt(t+.111,W*s,.102*rand()+W*.51),[0,0,.2,0,1,1]);
        }
      }
    }
  }
  kit.flush('Sommerbepflanzung · Kübelpalmen');
}
