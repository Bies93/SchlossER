import {detailTile} from './human-detail.js';

const fitted=new WeakMap(),{sin,cos,abs}=Math;
const peak=x=>Math.exp(-x*x);

// Find the pattern pieces from their UV splits. A waistcoat covering a
// waistband has two different heights at the same point on the texture.
function panels(g){
  const p=g.attributes.position,n=p.count,idx=g.index.array;
  const parent=Int32Array.from({length:n},(_,i)=>i),edges=new Set();
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
    const a=idx[i+k],b=idx[i+(k+1)%3],edge=Math.min(a,b)*n+Math.max(a,b);
    if(edges.has(edge))edges.delete(edge);else edges.add(edge);
    parent[root(a)]=root(b);
  }
  const hem=new Float32Array(n).fill(.058),low=new Float32Array(n).fill(10),size=new Uint16Array(n);
  for(const key of edges)hem[Math.floor(key/n)]=hem[key%n]=0;
  for(let i=0;i<n;i++){
    const k=root(i);size[k]++;low[k]=Math.min(p.getY(i),low[k]);
  }
  // Propagate distance to a cut edge over the first few rings of vertices.
  for(let j=0;j<3;j++)for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
    const a=idx[i+k],b=idx[i+(k+1)%3];
    if(hem[a]===hem[b])continue;
    const d=Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b));
    hem[b]=Math.min(hem[b],hem[a]+d);
    hem[a]=Math.min(hem[a],hem[b]+d);
  }
  return i=>{
    const k=root(i);
    return {upper:low[k]>.78,edge:size[k]<40?.058:hem[i]};
  };
}

// Gathered silk wings and a separate centre knot on the original chest joint.
function bowTie(T,src){
  const center=src.boundingBox.getCenter(new T.Vector3()),v=new T.Vector3();
  const g=new T.SphereGeometry(1,24,16),p=g.attributes.position;
  const joint=src.attributes.skinIndex.getX(0),joints=[],weights=[],positions=[],indices=[];
  for(const s of [-1,0,1]){
    const offset=positions.length/3;
    for(let i=0;i<p.count;i++){
      const {x,y,z}=v.fromBufferAttribute(p,i);
      if(s){
        const t=.5+.5*x,gather=sin(y*7.+t*.84)*.0027*(1-t);
        positions.push(center.x+s*(.021+.021*x),center.y+y*(.011+.009*t)-.002*t,
          .124+z*(.005+.004*t)+gather-.006*t-y*.003);
      }else{
        positions.push(center.x+.010*x,center.y+.011*y,.129+.008*z-y*.0036);
      }
      joints.push(joint,0,0,0);weights.push(1,0,0,0);
    }
    const idx=g.index.array;
    for(let i=0;i<idx.length;i++)indices.push(offset+idx[s<0?idx.length-1-i:i]);
  }
  const knot=new T.BufferGeometry();
  knot.setIndex(indices);knot.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  knot.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  knot.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  knot.computeVertexNormals();knot.computeBoundingBox();knot.computeBoundingSphere();
  return knot;
}

export function fitClothes(T,mesh,rest){
  const src=mesh.geometry,name=mesh.material.name;
  if(fitted.has(src))return fitted.get(src);
  if(name==='BowSilk'){
    const bow=bowTie(T,src);fitted.set(src,bow);return bow;
  }
  const cloth=/^Cloth/.test(name),apron=/^Apron/.test(name),shoe=/^Shoes/.test(name);
  if(!cloth&&!apron&&!shoe&&!/^(LabCoatCotton|RitualCloth)/.test(name))return src;
  const g=new T.BufferGeometry();
  g.setIndex(src.index);
  for(const [key,a] of Object.entries(src.attributes))
    g.setAttribute(key,key==='position'||key==='normal'?a.clone():a);
  const {position:p,normal}=g.attributes,sm=T.MathUtils.smoothstep;
  const knee=rest.get('calf_l').at.y,elbow=rest.get('lowerarm_l').at,hip=rest.get('pelvis').at.y;
  const coat=name==='LabCoatCotton',bib=apron&&p.count<10;
  const draped=coat||(apron&&!bib);
  const indexOf=n=>mesh.skeleton.bones.findIndex(b=>(b.userData.name??b.name)===n);
  const pelvis=indexOf('pelvis'),left=indexOf('thigh_l'),right=indexOf('thigh_r');
  if(draped){
    g.setAttribute('skinIndex',src.attributes.skinIndex.clone());
    g.setAttribute('skinWeight',src.attributes.skinWeight.clone());
  }
  const cuts=cloth?panels(g):null,detail=cloth?new T.Uint8BufferAttribute(new Uint8Array(4*p.count),4,true):null;
  const skirt=name.includes('female_elegant'),overalls=name.includes('worksuit');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=abs(x);
    if(cloth){
      const {upper,edge}=cuts(i);
      const arm=sm(a,.171,.245)*sm(y,hip,hip+.085);
      const elbowD=(a-elbow.x)*.69-(y-elbow.y)*.47+(z-elbow.z)*.46;
      const waist=peak((y-hip-.104)/.112)*(1-arm);
      const flex=peak((y-knee-.024)/.097)+.83*peak((y-.174)/.079);
      const leg=skirt?0:1-sm(y,hip-.158,hip+.05);
      const roll=sin(103*y+34*a+sin(25*z+12*y)*1.6)+.52*cos(193*y-18*x+z*27);
      const bend=sin(125*elbowD+z*42)+.45*sin(209*elbowD-x*35);
      const fullness=(leg*flex*.78+waist*.61)*roll+.82*arm*peak(elbowD/.12)*bend;
      // Preserve the seams. Displace along a continuous radial direction,
      // independent of split normals at adjacent pattern pieces.
      const offset=fullness*.0029;
      const legX=rest.get('calf_l').at.x;
      const outward=(x-Math.sign(x)*legX*leg)*9.1;
      const hemEase=peak((y-.18)/.06)*leg;
      p.setXYZ(i,x+offset*outward*(1-arm)+.003*hemEase*outward,y+offset*.47*arm,
        z+offset*(z-.017)*9+.003*hemEase*Math.sign(z-.021));
      const top=overalls?sm(y,hip+.005,hip+.038):Number(upper);
      detail.setXYZW(i,top,edge/.058,Math.max(0,Math.min(1,.5+.28*fullness)),arm);
    }else if(shoe){
      // Tuck tall sock cuffs under trouser legs.
      const ankle=rest.get('foot_l').at,shrink=.23*sm(y,.111,.16);
      p.setXYZ(i,x-(x-Math.sign(x)*ankle.x)*shrink,y,z-(z-ankle.z)*shrink);
    }else if(bib){
      p.setXYZ(i,x*1.14,y,z+.018+.003*cos(x*62+y*12));
    }else if(draped){
      // These loose panels were rigidly weighted to the pelvis. Follow the
      // thighs below the hip with a soft transition over the centre fold.
      const bend=1-sm(y,hip-.34,hip+.014),side=sm(x,-.084,.084);
      const follow=bend*(.72+.24*sm(a,.018,.088));
      g.attributes.skinIndex.setXYZW(i,pelvis,left,right,0);
      g.attributes.skinWeight.setXYZW(i,1-follow,follow*side,follow*(1-side),0);
      const fold=.006*cos(x*103+2*sin(8*y));
      if(coat){
        const flare=1-sm(y,.51,1.04);
        const round=Math.sign(z)*(.029*sm(a,.05,.148)+.019*flare);
        p.setXYZ(i,x*(1.12+.17*flare),y,z*1.28+round+.017+fold);
      }else{
        p.setXYZ(i,x*(1.14+.15*bend),y,.202-.036*(a/.17)**4+fold+.014*bend);
      }
    }else{
      const swing=1-sm(y,.51,1.04);
      p.setXYZ(i,x*(1.09+.18*swing),y,z*(1.26+.26*swing)+.009);
    }
  }
  if(cloth)g.setAttribute('cut',detail);
  if(!shoe){
    g.computeVertexNormals();
    const before=src.attributes.normal,v=new T.Vector3(),w=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(before,i).lerp(w.fromBufferAttribute(normal,i),cloth?.58:.76).normalize();
      normal.setXYZ(i,v.x,v.y,v.z);
    }
  }
  g.computeBoundingBox();g.computeBoundingSphere();fitted.set(src,g);return g;
}

// Preserve each role's embroidery, palette and patches. All roles use the
// same filtered weave and relief pass, including the separate coat skirts.
export function textiles(T,shader,m){
  const cloth=/^Cloth/.test(m.name),knit=/female_casual/.test(m.name),suited=/elegant/.test(m.name);
  const uniforms=shader.uniforms??={};
  uniforms.portraitTile={value:detailTile(T)};
  uniforms.weaveStyle={value:new T.Vector2(knit?1:0,suited?1:0)};
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\nvarying vec4 panel;'+(cloth?'attribute vec4 cut;':''))
    .replace('#include <begin_vertex>','#include <begin_vertex>\npanel='+(cloth?'cut':'vec4(1.,1.,.5,0.)')+';');
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
       varying vec4 panel;
       uniform vec2 weaveStyle;
       uniform sampler2D portraitTile;
    `)
    .replace('#include <roughnessmap_fragment>',`
      float clarity=1.-smoothstep(.0012,.012,castD);
      float weaveScale=mix(4.7,3.8,weaveStyle.x*panel.x);
      vec2 threadUV=(castP.xy+castP.z*vec2(.59,-.34))*weaveScale;
      vec4 twill=texture2D(portraitTile,threadUV);
      float filament=twill.g-.50;
      float fray=twill.a-.50;
      float edgeDist=panel.y*.058;
      float edgeCavity=1.-smoothstep(.0007,.0039,edgeDist);
      float facing=smoothstep(.002,.0038,edgeDist)*(1.-smoothstep(.0065,.011,edgeDist));
      float stitch=1.-smoothstep(.00046,.0013,abs(edgeDist-.0051));
      float dash=.49+.46*cos(1250.*(castP.y+castP.x*.81+castP.z*.64));
      float seam=clarity*(facing*.103+stitch*dash*.35-edgeCavity*.31);
      float cuff=panel.w*panel.x;
      float press=(panel.z-.5)*.49;
      float fibreLift=filament*(.27+.11*weaveStyle.x)+fray*.077;
      float wear=max(cuff,.66*(1.-panel.x));
      float fabricLight=1.+press+fibreLift+seam+.115*wear*castFine;
      diffuseColor.rgb*=max(.41,fabricLight);
      diffuseColor.rgb+=vec3(.023,.021,.019)*stitch*dash*clarity;
      ${m.name==='ApronCanvas'?`
        float bibY=abs(castP.y-.968);
        vec2 pocket=abs(castP.xy-vec2(.042,.815))-vec2(.084,.066);
        float lipDist=abs(max(pocket.x,pocket.y));
        float lip=1.-smoothstep(.0012,.0038,lipDist);
        float sash=1.-smoothstep(.011,.013,bibY);
        diffuseColor.rgb*=1.-sash*.34-.32*lip+.28*lip*dash;
        diffuseColor.rgb+=vec3(.042,.034,.027)*(1.-smoothstep(.0,.004,abs(bibY-.011)));
      `:''}
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.83-.13*weaveStyle.y-.10*seam-.25*fibreLift+.066*castFine,.51,.984);
    `)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float relief=fibreLift*.34+seam*.51+press*.26;
      normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.));
    `)
    .replace('#include <opaque_fragment>',`
      float nap=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
      outgoingLight+=sqrt(max(vec3(0.),reflectedLight.indirectDiffuse))*(.089+.041*weaveStyle.x)*nap;
      #include <opaque_fragment>`);
}

export function shoemaker(T,m,id,seed){
  const key=m.customProgramCacheKey(),before=m.onBeforeCompile;
  const leather=[0x372927,0x443933,0x553836,0x723e2a,0x49332b,0x2d3034,0x413136];
  const tint=new T.Color(leather[seed%leather.length]);
  const boot=id==='hubert'||id==='labPatient'||m.name.includes('shoes03');
  m.customProgramCacheKey=()=>key+'-leather-1';
  m.onBeforeCompile=shader=>{
    before.call(m,shader);
    const uniforms=shader.uniforms??={};
    uniforms.shoeDye={value:tint};uniforms.shoeMix={value:boot?.21:.84};uniforms.portraitTile={value:detailTile(T)};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 shoeP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nshoeP=position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 shoeP; uniform vec3 shoeDye; uniform float shoeMix; uniform sampler2D portraitTile;')
      .replace('#include <roughnessmap_fragment>',`
        float polish=1.-smoothstep(.105,.156,shoeP.y);
        float shoeGrain=texture2D(portraitTile,(shoeP.xz+shoeP.y*vec2(.43,.88))*7.).r-.51;
        float welt=1.-smoothstep(.001,.0035,abs(shoeP.y-.025));
        float valueShoe=dot(diffuseColor.rgb,vec3(.21,.72,.07));
        diffuseColor.rgb=mix(diffuseColor.rgb,shoeDye*(.31+valueShoe*3.7),shoeMix*polish);
        diffuseColor.rgb*=.74+.26*polish+.43*shoeGrain-.39*welt;
        diffuseColor.rgb+=vec3(.026,.019,.012)*welt;
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.89,.46,polish)+.18*shoeGrain;
      `);
  };
}
