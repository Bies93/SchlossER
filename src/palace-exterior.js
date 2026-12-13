import {moonlight,rain} from './climate.js';
import {architectureKit} from './architecture-kit.js';

// Only the palace uses this palette, not the generic sandstone in the park.
export function palaceExterior(T,finish){
  const variants=new Map(),palette={
    SANDSTONE:[0xf0ebe9,.87,.27,0],
    SANDSTONE_CUT:[0xe8e5e4,.82,.29,1],
    SANDSTONE_DARK:[0xcdc9c5,.92,.26,2],
    STATUE:[0xb3b3a7,.87,.31,3],
    WOOD:[0x936e68,.66,.20],
    WOOD_RELIEF:[0x9d7c6d,.63,.21],
    RECESS:[0x292a2b,.96,0],
    LINEN:[0x8d8880,.92,0],
    MORTAR:[0x645c54,.94,0],
    COPPER_PATINA:[0x687b71,.72,0],
    ZINC:[0x96999b,.62,0],
    GLASS:[0x3d4c5e,.32,0]
  };
  return key=>{
    if(!Object.hasOwn(palette,key))return finish(key);
    if(variants.has(key))return variants.get(key);
    const [color,roughness,normal,role]=palette[key],m=finish(key).clone();
    m.color.setHex(color);m.roughness=roughness;m.normalScale.setScalar(normal);
    if(role!==undefined)stoneShader(m,role);
    if(key==='GLASS')glassShader(m);
    if(key==='COPPER_PATINA')m.metalness=.20;
    if(key==='ZINC')m.metalness=.36;
    variants.set(key,m);return m;
  };
}

function positionPatch(shader,normals=false){
  shader.uniforms.erlFacadeNight=moonlight;shader.uniforms.erlFacadeRain=rain;
  const names='varying vec3 palaceP;'+(normals?'varying vec3 palaceN;':'');
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+names)
    .replace('#include <begin_vertex>','#include <begin_vertex>\npalaceP=(modelMatrix*vec4(position,1.)).xyz;'
      +(normals?'palaceN=normalize(mat3(modelMatrix)*normal);':''));
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    ${names}
    uniform float erlFacadeNight,erlFacadeRain;
    float palHash(vec2 p){
      vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float palBell(float x){return exp(-x*x);}
    float palNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(palHash(i),palHash(i+vec2(1,0)),f.x),mix(palHash(i+vec2(0,1)),palHash(i+1.),f.x),f.y);
    }`);
}

function stoneShader(material,role){
  material.onBeforeCompile=shader=>{
    positionPatch(shader,true);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 pn=normalize(palaceN);
      float py=palaceP.y,px=abs(palaceP.x),pz=palaceP.z;
      // Project differently on the returning walls so the coursing does not
      // stretch over the short elevations or over either risalit return.
      float onSide=step(.60,abs(pn.x));
      float chain=mix(palaceP.x,pz+37.,onSide);
      float west=step(0.,pz),pier=smoothstep(8.6,9.18,abs(pz))+smoothstep(32.56,33.1,px);
      float foot=(1.-smoothstep(.19,1.36,py))*min(1.,pier);
      float base=(1.-smoothstep(3.87,4.27,py))*min(1.,pier);
      float repair=west*(1.-smoothstep(6.31,6.84,px))*smoothstep(10.9,11.7,pz);
      float coarse=palNoise(vec2(chain*.38,py*.42));
      float streak=palNoise(vec2(chain*3.2,py*.57));
      float grit=palNoise(vec2(chain,py)*13.4);
      float row=floor(py/.562+.006);
      float block=palHash(vec2(floor(chain/1.10+mod(row,2.)*.5),row));
      float upperRow=floor((py+.08)/.455);
      float upperBlock=palHash(vec2(floor(chain/1.24+mod(upperRow,2.)*.5),upperRow));
      float role=${role.toFixed(1)};
      float tile=mix(upperBlock,block,base);
      // The baked set is a good source of stone grain, but its ochre cast
      // and a buff tint together skewed even blue-lit masonry toward orange.
      float grains=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 warm=vec3(1.035,.978,.922),cool=vec3(.963,.985,1.014),rose=vec3(1.115,.949,.923);
      vec3 stone=mix(cool,warm,smoothstep(.12,.71,tile*.8+coarse*.2));
      stone=mix(stone,rose,smoothstep(.57,.85,tile)*.79);
      float course=(1.-smoothstep(.008,.029,abs(fract(py/.562+.5)-.5)*.562));
      float fineJoint=(1.-smoothstep(.004,.017,abs(fract((py+.08)/.455+.5)-.5)*.455));
      float upright=1.-smoothstep(.17,.55,abs(pn.y));
      // Darken the actual rustication beds in place; don't stamp a second
      // grid onto the window surrounds and projecting profile stones.
      float endJoint=mix(abs(fract(chain/1.24+mod(upperRow,2.)*.5)-.5),
        abs(fract(chain/1.10+mod(row,2.)*.5)-.5),base);
      float closeJoint=1.-smoothstep(.013,.066,fwidth(chain));
      float joint=(base*course*.37+(1.-base)*fineJoint*.14+
        .18*smoothstep(.486,.500,endJoint)*closeJoint)*upright*min(1.,pier);
      if(role>.5)joint*=.29;
      float underEave=smoothstep(15.01,16.31,py)*(1.-smoothstep(16.38,16.61,py));
      float belt=palBell((py-4.55)*4.7)*min(1.,pier);
      float sill=palBell((py-5.88)*6.7)+palBell((py-10.95)*7.8)+palBell((py-1.10)*8.);
      float weather=(underEave*.45+belt*.38+sill*.12)*(1.-repair*.54);
      // The window stools shelter the wall, with a streak of run-off at each end.
      if(abs(pz)>9.1&&px<33.2&&py<16.45&&role<2.5){
        float axis=pz>0.&&px<6.7?min(abs(px-4.895),abs(px-.8)):abs(mod(px-6.66,3.33)-1.665);
        float below=py<2.?1.11-py:py<7.?5.85-py:10.99-py;
        float runoff=palBell((axis-.90)*6.)*smoothstep(-.05,.11,below)*exp(-max(0.,below)*1.6);
        weather+=upright*(.31*runoff*(.3+streak)+.16*sill*(1.-smoothstep(.85,1.14,axis)));
        // Contact under the window stools and beside the projecting pilasters.
        // Match the staggered piers on the returns and the central double bay.
        float opening=1.-smoothstep(.86,1.20,axis);
        float cheek=palBell((axis-.93)*7.4);
        float head=py<4.4?3.77:py<10.05?9.03:14.11;
        float jamb=smoothstep(-.24,.05,-below)*(1.-smoothstep(-.12,.26,py-head));
        float radial=length(vec2(px,max(0.,py-2.53)));
        float portalShade=1.-smoothstep(.03,.38,abs(radial-1.67));
        weather+=upright*(.21*palBell((axis-1.28)*9.)*smoothstep(4.5,5.,py)
          +.22*jamb*cheek+.27*opening*palBell((below-.09)*6.6)
          +.23*portalShade*step(py,4.52));
        weather+=.15*palBell((py-4.34)*7.)+.08*palBell((py-15.72)*3.);
        // A darker damp plinth, with pale mineral traces along the drying front.
        float tide=py-.39-.11*coarse-.063*streak;
        stone*=mix(vec3(.69,.73,.695),vec3(1.),smoothstep(-.23,.32,tide));
        stone+=vec3(.075,.063,.045)*palBell(tide*12.)*streak;
        stone*=mix(vec3(1.015,.995,.934),vec3(1.105,1.026,.916),coarse);
        if(pz<0.){
          float damp=smoothstep(.57,.84,streak*.67+coarse*.33)*(1.-smoothstep(.2,2.4,py));
          stone*=mix(vec3(1.12,1.083,1.028),vec3(.64,.73,.60),damp);
          weather+=.21*palBell((py-10.24)*5.)+.13*palBell((py-14.97)*6.);
          weather+=.17*(1.-smoothstep(.0,.13,abs(length(vec2(px,max(0.,py-2.53)))-1.67)))*step(px,1.8);
        }
      }
      weather+=(base*.038+foot*.24)*(.45+.72*streak);
      float faces=(.86+tile*.23+coarse*.111)*(.958+grit*.086);
      if(role>.5&&role<1.5){
        faces=mix(faces,1.083,.45);
        weather+=.09*max(0.,-pn.y);
        float outerFace=smoothstep(8.95,9.61,abs(pz))+smoothstep(32.85,33.65,px);
        weather+=min(1.,outerFace)*(.13*max(pn.y,0.)+.22*max(-pn.y,0.))*mix(.66,1.25,streak);
      }
      // West carvings are baked into the trim mesh; the garden figures
      // have their own material. Keep the plinth and the crown stone.
      float standCore=max(1.-smoothstep(.49,.61,abs(px-2.64)),1.-smoothstep(.52,.66,abs(px-6.18)));
      float westFigure=smoothstep(18.13,18.54,py)*smoothstep(11.48,11.69,pz)*standCore;
      float carving=smoothstep(18.05,18.45,py)*smoothstep(12.28,12.46,pz)*(1.-smoothstep(.88,1.32,px));
      float patina=role>2.5?1.:role>.5?max(westFigure,carving):0.;
      float crust=smoothstep(.13,.81,.56*coarse+.30*streak+.14*grit);
      vec3 weathered=grains*vec3(.75,.79,.74)*mix(.63,.94,crust);
      weathered*=mix(.77,1.03,clamp(pn.y*.45+.52,0.,1.));
      vec3 body=grains*stone*faces*(1.-clamp(weather+joint,0.,.62))*(1.+repair*.10);
      diffuseColor.rgb=mix(body,weathered,patina*.94);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+coarse*.092-.04+patina*.05-.22*erlFacadeRain,.50,.98);
    `).replace('#include <opaque_fragment>',`
      // Narrow uplights at the piers, feathering together on the cornice.
      // Keep the doors and interior return walls outside the light mask.
      if(erlFacadeNight>.5&&abs(pz)>8.54){
        float central=1.-smoothstep(6.31,7.19,px);
        float spacing=abs(mod(px+3.33,6.66)-3.33);
        float axisLight=mix(spacing,min(abs(px-2.76),abs(px-6.12)),central);
        float shaft=palBell(axisLight/(.39+py*.142));
        float crownLight=palBell((py-16.)*.34)*central;
        float offsetLight=palBell((px-3.1)*.86)*palBell((py-2.1)*.43);
        float reach=smoothstep(.22,1.43,py)*(1.-smoothstep(14.5,20.8,py));
        float riseLight=reach*(.085+.26*central+shaft*(.52+.25*central))+
          .44*crownLight+offsetLight*.87;
        vec3 lightAxis=normalize(vec3(-sign(palaceP.x)*axisLight,-py*.57,sign(pz)*4.4));
        float nLight=max(0.,dot(pn,lightAxis));
        outgoingLight+=diffuseColor.rgb*vec3(1.,.61,.305)*riseLight*(.14+.76*nLight)*(1.-weather*.69);
      }
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'erl-palace-exterior-stone-v6-'+role;
}

function glassShader(mat){
  mat.envMapIntensity=1.09;
  mat.onBeforeCompile=shader=>{
    positionPatch(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       float sheet=palHash(floor(vec2(palaceP.x+palaceP.z*.74,palaceP.y)*vec2(1.64,1.27)));
       vec3 ray=normalize(palaceP-cameraPosition);
       float u=palaceP.x+ray.x*21.+(sheet-.5)*.24;
       float skyline=abs(fract(u*.13)-.5);
       float sky=smoothstep(.04,.087,ray.y+.022*sheet+.09*skyline-.039*palHash(vec2(floor(u*.13),1.)));
       vec3 horizon=mix(vec3(.091,.059,.049),vec3(.17,.234,.32),sky);
       if(palaceP.z< -8.8){
         float foliage=smoothstep(.20,.29,ray.y+.23*palNoise(vec2(u*.18,ray.y*6.))+.065*sheet);
         horizon=mix(vec3(.045,.081,.064),vec3(.245,.321,.401),foliage);
       }
       float front=step(8.7,abs(palaceP.z));
       float axis=mix(palaceP.z,palaceP.x,front);
       float center=1.-step(1.59,abs(axis));
       float bay=mix(floor(axis/3.33)*3.33+1.665,sign(axis)*.775,center);
       float level=step(4.52,palaceP.y)+step(10.36,palaceP.y);
       float room=palHash(vec2(bay+9.3*sign(palaceP.z),level));
       float sill=level<.5?1.19:level<1.5?5.91:11.12;
       float high=(palaceP.y-sill)/(level<.5?2.45:2.87);
       float paneX=(axis-bay)*mix(1.18,1.57,center);
       float deep=1.-.52*smoothstep(.66,1.05,abs(paneX))-.34*smoothstep(.74,1.02,high);
       float behind=paneX+mix(ray.z,ray.x,front)*.33;
       float folds=.74+.11*cos(behind*29.)+.09*cos(behind*51.);
       float drape=smoothstep(.28,.92,room)*smoothstep(.34+room*.18,.75,abs(behind))*folds;
       float blind=step(.78,room)*smoothstep(.58,.65,high+.2*sheet);
       float glare=pow(1.-abs(mix(ray.x,ray.z,front)),3.);
       vec3 interior=mix(vec3(.012,.017,.024),vec3(.145,.105,.069),drape+blind*.36);
       vec3 reflected=horizon*mix(.29,.64,sheet)*mix(.74,1.16,room);
       diffuseColor.rgb=(interior+reflected+diffuseColor.rgb*.24)*max(.23,deep);
       float roomLight=smoothstep(.55,.79,room)*max(.16,deep)*(.43+drape*.62+.4*blind);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor+(sheet-.5)*.16-.07*erlFacadeRain,.16,.43);
    `).replace('#include <opaque_fragment>',`
       outgoingLight+=reflected*(.15+.68*glare)*(1.-.86*erlFacadeNight);
       outgoingLight+=vec3(.16,.074,.025)*roomLight*(1.-erlFacadeNight);
       if(erlFacadeNight>.5){
         float glowBay=roomLight;
         float curtain=.81+.11*cos(38.*palaceP.x)+.067*cos(18.*palaceP.x);
         float bandY=fract((palaceP.y-.42)/5.08);
         float lamp=palBell((bandY-.54)*3.1);
         outgoingLight+=vec3(.78,.414,.166)*glowBay*curtain*(.43+.47*lamp+.12*sheet);
       }
       #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=> 'erl-palace-exterior-skyglass-v6';
}

// The main hipped surface uses four continuous slopes instead of tens of
// thousands of overlapping shingle faces. The width, end hips and ridge
// follow the authored envelope checked against the exterior aerial photos.
export function renewPalaceRoof(T,root,finish){
  for(const name of ['ERL_ROOF_DARK','ERL_ROOF_UNDERLAY_v1']){
    const m=root.getObjectByName(name);if(m){m.visible=false;m.castShadow=false;}
  }
  const guards=root.getObjectByName('ERL_METAL');
  if(guards){
    // Remove only the old rail along the outer cornice, leaving window metal.
    const g=guards.geometry,p=g.attributes.position,idx=g.index,v=new T.Vector3(),keep=[];
    guards.updateWorldMatrix(true,false);
    for(let i=0;i<(idx?.count??p.count);i+=3){
      const ids=[idx?.getX(i)??i,idx?.getX(i+1)??i+1,idx?.getX(i+2)??i+2];
      if(ids.every(j=>{v.fromBufferAttribute(p,j).applyMatrix4(guards.matrixWorld);return v.y>16.48&&Math.abs(v.z)<10;}))continue;
      keep.push(...ids);
    }
    const replacement=g.clone();replacement.setIndex(keep);guards.geometry=replacement;g.dispose();
  }
  const group=new T.Group();group.name='Schloss · Schieferwalmdach und Traufe';root.add(group);
  const slate=finish('ROOF_DARK').clone();slate.color.setHex(0xc7cdd4);slate.vertexColors=false;
  slate.roughness=.77;slate.normalScale.setScalar(.46);slate.envMapIntensity=.65;
  slate.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // Slate holds a diffuse, cool mid-tone even on the slope in shade.
      // Raising the measured texture range keeps its relief out of black.
      diffuseColor.rgb=diffuseColor.rgb*1.32+vec3(.006,.007,.009);
    `);
  };
  slate.customProgramCacheKey=()=> 'erl-palace-slate-v1';
  const edge=new T.MeshStandardMaterial({color:0x454e54,roughness:.72,metalness:.36});
  const gutter=new T.MeshStandardMaterial({color:0x53565a,roughness:.62,metalness:.46});
  const lining=new T.MeshStandardMaterial({color:0x383532,roughness:.87});
  const {triangle,quad,box,flush}=architectureKit(T,group,{slate,edge,gutter,lining});
  const W=33.86,D=9.88,E=16.52,R=20.91,L=23.38;
  const A=[-W,E,D],B=[W,E,D],C=[W,E,-D],F=[-W,E,-D],P=[-L,R,0],Q=[L,R,0];
  const slope=Math.hypot(D,R-E);
  function plane(a,b,c,d,projection){
    const add=(p,q,r)=>triangle('slate',p,q,r,[...projection(p),...projection(q),...projection(r)]);
    add(a,b,c);if(d)add(a,c,d);
  }
  plane(A,B,Q,P,([x,,z])=>[x/4.35,(D-z)*slope/D/4.85]);
  plane(C,F,P,Q,([x,,z])=>[-x/4.35,(D+z)*slope/D/4.85]);
  plane(B,C,Q,null,([x,,z])=>[-z/4.35,(W-x)/4.55]);
  plane(F,A,P,null,([x,,z])=>[z/4.35,(W+x)/4.55]);
  const at=(x,y,z)=>[x,y,z];
  for(const side of [-1,1]){
    const a=side===1?A:C,b=side===1?B:F;
    quad('lining',[a[0],16.245,a[2]],[b[0],16.245,b[2]],b,a,4.4);
    const out=(x,y,d)=>[side*x,y,side*(D+d)];
    box('gutter',out,-W-.035,W+.035,E-.086,E+.011,-.037,.062);
    box('edge',out,-W,W,E-.015,E+.027,.041,.073);
    const gauge=(x,y,z)=>[side*x,y,side*(D-.21+z)];
    box('edge',gauge,-W+.29,W-.29,16.94,16.969,-.014,.014);
    box('edge',gauge,-W+.29,W-.29,16.684,16.706,-.012,.012);
    for(let k=0;k<=168;k++){
      const x=-W+.29+k*(W*2-.58)/168;
      box('edge',gauge,x-.008,x+.008,16.582,16.949,-.009,.009);
    }
    const x=side*W;
    const returnEdge=(z,y,d)=>[x+side*d,y,-side*z];
    box('lining',returnEdge,-D,D,16.245,E,-.086,.001);
    box('gutter',returnEdge,-D,D,E-.078,E+.008,-.036,.060);
  }
  box('edge',at,-L-.02,L+.02,R-.026,R+.042,-.094,.094);
  for(const [a,b] of [[A,P],[B,Q],[C,Q],[F,P]]){
    const u=b[0]-a[0],w=b[2]-a[2],len=Math.hypot(u,w);
    const fold=(s,h,o)=>[a[0]+u*s/len-w/len*o,a[1]+(b[1]-a[1])*s/len+h,a[2]+w*s/len+u/len*o];
    box('edge',fold,.012,len+.012,-.013,.025,-.060,.060);
  }
  flush('Schieferdach');
}
