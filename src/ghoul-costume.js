import {createHuman} from './human-character.js';
import {moonlight,rain} from './climate.js';
import {randomSource} from './surface-detail.js';
import {ghoulSculpt,shroudAndTalons} from './ghoul-sculpt.js';

// Old names are kept as stable scene identifiers for the survival mode.
const outfits=[
  ['ghoulA','Trachtghoul · Der Dornenträger',0x3e392f],
  ['ghoulB','Kommunenghoul · Die Hungernde',0x4c2420],
  ['ghoulC','Trachtghoul · Der Geweihte',0x373831],
  ['ghoulB','Kommunenghoul · Die Nachtweide',0x344348]
];

// A shared, tileable pore and crack field. Evaluated once on demand, sampled
// in the undeformed pose, independent of seams in the imported UV islands.
function weathering(T){
  const n=256,rng=randomSource(10523),data=new Uint8Array(n*n*4);
  const fields=[4,8,16,32,64,128].map(k=>{
    const values=Float32Array.from({length:k*k},()=>rng());
    return (u,v)=>{
      const x=u*k,y=v*k,a=Math.floor(x),b=Math.floor(y);
      const get=(i,j)=>values[(j%k)*k+i%k];
      const blend=(s,t,f)=>s+(t-s)*f*f*(3-2*f);
      return blend(blend(get(a,b),get(a+1,b),x-a),blend(get(a,b+1),get(a+1,b+1),x-a),y-b);
    };
  });
  for(let i=0;i<n*n;i++){
    const u=i%n/n,v=Math.floor(i/n)/n;
    const [a,b,c,d,e,f]=fields.map(field=>field(u,v)),grit=rng();
    const grain=.26*a+.19*b+.19*c+.15*d+.11*e+.06*f+.04*grit;
    const fault=Math.abs(b*.49+c*.30+d*.12+e*.07+f*.02-.52);
    data[4*i]=Math.round(255*grain);
    data[4*i+1]=Math.round(255*Math.exp(-fault*55));
    data[4*i+2]=Math.round(255*(f*.4+e*.19+.41*grit));
    data[4*i+3]=255;
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

function finish(T,noise,part,source,tone){
  const shell=part==='shell',skin=part==='skin',cloth=part==='coat';
  const m=source?source.clone():new T.MeshStandardMaterial({vertexColors:true});
  m.name='Nachtgarten · '+part;m.roughness=shell?.57:skin?.69:.91;
  if(!shell)m.color.setHex(0xffffff);
  m.customProgramCacheKey=()=> 'nachtgarten-1-'+part;
  const tint=new T.Color(tone);
  m.onBeforeCompile=sh=>{
    sh.uniforms.nightH=moonlight;sh.uniforms.wetH=rain;
    sh.uniforms.ghoulWear={value:noise};sh.uniforms.ghoulTint={value:tint};
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 hauntP;
      ${shell?'attribute float ember;varying float hauntGlow;':''}`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      hauntP=position;
      ${shell?'hauntGlow=ember;':''}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D ghoulWear;uniform vec3 ghoulTint;uniform float nightH,wetH;varying vec3 hauntP;
      ${shell?'varying float hauntGlow;':''}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 hp=hauntP;
      vec2 uvH=hp.xy+vec2(.51,-.27)*hp.z;
      vec3 pat=texture2D(ghoulWear,uvH*${cloth?'2.1':'4.6'}).rgb;
      vec3 dust=texture2D(ghoulWear,uvH.yx*10.4).rgb;
      float pits=smoothstep(.55,.74,pat.r+(.5-dust.b)*.26);
      float vein=smoothstep(.16,.71,pat.g+.087*dust.b);
      float fine=(dust.b-.5)*.51+(pat.b-.5)*.29;
      float reliefH=.37*pat.r+.19*fine-.32*vein-.26*pits;
      ${shell?`
        diffuseColor.rgb*=max(.12,.45+.92*pat.r+fine-.83*pits-.61*vein);
      `:`
        float lightH=dot(diffuseColor.rgb,vec3(.27,.58,.15));
        ${skin?`
          vec3 hide=vec3(.205,.173,.145)*(.62+.52*sqrt(lightH)+fine+.63*(pat.r-.44));
          hide=mix(hide,vec3(.074,.042,.034),clamp(.65*pits+.56*vein,0.,1.));
          float runs=texture2D(ghoulWear,uvH*vec2(4.1,1.35)).r;
          hide*=mix(vec3(1.),vec3(.39,.21,.17),smoothstep(.50,.73,runs+pat.g*.15));
          diffuseColor.rgb=hide*mix(vec3(.41,.37,.31),vec3(1.),smoothstep(.15,.68,dust.r));
        `:`
          vec3 textile=ghoulTint*(.31+1.61*sqrt(lightH))*(.16+1.53*pat.r+fine);
          float runoff=texture2D(ghoulWear,uvH*vec2(6.6,1.1)).r;
          float stain=smoothstep(.51,.68,.4*pat.r+.34*runoff+.26*dust.r+.06*sin(hp.y*37.));
          textile=mix(textile,vec3(.061,.014,.009),stain);
          textile*=1.-.7*pits-.19*vein;
          textile+=vec3(.098,.071,.044)*smoothstep(.61,.8,dust.r)*(.27+.6*pat.b);
          diffuseColor.rgb=textile*(.58+.42*smoothstep(.036,.4,hp.y));
          ${cloth?`
            float wornH=smoothstep(.43,.69,dust.r+.15*pat.g-.062*pat.b);
            diffuseColor.rgb*=.48+.85*wornH;
            float hemH=hp.y+.022*runoff+.01*dust.r;
            float splitH=abs(hp.x)-.12;
            float kneeH=length(vec2(splitH*14.,(hemH-.556)*12.));
            float abrasion=1.-smoothstep(.42,.91,kneeH+.38*pat.g-.29*pat.b);
            diffuseColor.rgb+=vec3(.087,.054,.03)*abrasion*pat.r;
            float seamH=abs(abs(hp.x)-.111+.022*sin(hp.y*13.));
            float visibleH=smoothstep(.051,.114,hp.z)*smoothstep(.95,1.17,hp.y);
            diffuseColor.rgb+=vec3(.115,.073,.028)*(1.-smoothstep(.001,.004,seamH))*visibleH*pat.r;
            float ripH=hp.y+.28*hp.x+.009*pat.r+.006*dust.g;
            float rents=smoothstep(.904,.99,cos(89.*ripH))*smoothstep(.53,.73,runoff)*visibleH;
            diffuseColor.rgb*=1.-rents*.94;reliefH-=rents*.41;
          `:''}
        `}
      `}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 dxH=dFdx(-vViewPosition),dyH=dFdy(-vViewPosition),uH=cross(dyH,normal),vH=cross(normal,dxH);
        float detH=dot(dxH,uH);
        normal=normalize(normal*max(abs(detH),1e-10)-sign(detH)*.0011*(dFdx(reliefH)*uH+dFdy(reliefH)*vH));`);
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.17*wetH+.14*fine,.29,.97);`)
      .replace('#include <opaque_fragment>',`
      float rimH=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=nightH*sqrt(max(vec3(0.),diffuseColor.rgb))*vec3(.029,.049,.075)*(.28+rimH*rimH);
      ${shell?'outgoingLight+=vColor.rgb*hauntGlow*1.53;':''}
      #include <opaque_fragment>`);
  };
  return m;
}

// Resculpt the original bind mesh once per template. Preserve the neck,
// scalp and cheek silhouette, carving space for the new movable mouth.
function hollow(mesh,eye){
  const g=mesh.geometry.clone(),p=g.attributes.position;
  const ease=(a,b,x)=>{const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f);};
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)-eye.y,z=p.getZ(i)-eye.z;
    if(Math.abs(x)>.092||y<-.158||z<-.079)continue;
    const u=Math.abs(x);
    const socket=Math.exp(-(((u-.032)/.029)**2+(y/.023)**2));
    const gaunt=1-ease(.039,.069,u);
    const hollow=ease(.024,.068,-y)*gaunt;
    const face=ease(-.076,-.023,z);
    const target=Math.min(z,.017+.017*ease(-.032,.053,y))-.026*socket;
    p.setXYZ(i,x*(1-.18*hollow*face),y+eye.y,eye.z+z+(target-z)*face-.044*hollow*face);
  }
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function ghoulCostumes(T){
  const templates=new Map(),noise=weathering(T),bone=finish(T,noise,'shell',null,0xffffff);
  return function costume(index){
    const role=index%outfits.length,[id,name,tone]=outfits[role],rig=createHuman(T,id);
    rig.actor.name=name;
    const eye=rig.restPoint('eye_l');eye.x=0;
    const neck=rig.restPoint('neck_01');
    let skin,coat,boots;
    rig.actor.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      const label=o.material.name;
      if(/^Skin/.test(label))skin=o;
      else if(/^Cloth/.test(label))coat=o;
      else if(/^Shoes/.test(label))boots=o;
      else o.visible=false;
    });
    let template=templates.get(role);
    if(!template){
      const rng=randomSource(711+role*432);
      template={...ghoulSculpt(T,role,rng),claws:shroudAndTalons(T,rig,skin,rng,role),husk:hollow(skin,eye),
        skin:finish(T,noise,'skin',skin.material,0xffffff),
        coat:finish(T,noise,'coat',coat.material,tone),boots:finish(T,noise,'leather',boots.material,0x382a23)};
      templates.set(role,template);
    }
    skin.geometry=template.husk;skin.material=template.skin;
    coat.material=template.coat;boots.material=template.boots;
    const claws=new T.SkinnedMesh(template.claws,bone);
    claws.name='Nachtgarten · Hornkrallen';claws.bind(skin.skeleton,skin.bindMatrix);
    claws.boundingSphere=skin.boundingSphere.clone();claws.receiveShadow=true;skin.parent.add(claws);
    const skull=rig.costumeMount('head'),torso=rig.costumeMount('spine_03');
    function mount(parent,geo,at,name){
      const mesh=new T.Mesh(geo,bone);mesh.name=name;mesh.receiveShadow=true;
      mesh.position.copy(at);parent.add(mesh);return mesh;
    }
    mount(skull,template.skull,eye,'Nachtgarten · Dornenkrone');
    const hinge=new T.Group();hinge.position.copy(eye);hinge.position.y-=.046;hinge.position.z-=.043;skull.add(hinge);
    mount(hinge,template.jaw,new T.Vector3(0,.046,.043),'Nachtgarten · Unterkiefer');
    const collar=mount(torso,template.mantle,neck,'Nachtgarten · Wurzelmantel');
    rig.snarl=(amount,kind,t)=>{
      const brute=kind==='brute',swift=kind==='runner';
      hinge.rotation.x=-.135+Math.min(1,amount)*.51;
      hinge.rotation.y=.027*Math.sin(5.5*t)*amount;
      collar.scale.set(brute?1.32:swift?.87:1,brute?1.37:swift?.77:1,brute?1.18:1);
      collar.rotation.x=(swift?-.29:-.08)+.033*Math.sin(t*2.41);
    };
    rig.snarl(.3,'walker',0);
    return rig;
  };
}
