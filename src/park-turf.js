import {windShader,rain} from './climate.js';
import {randomSource} from './surface-detail.js';

// One independent cover layer (four tris per patch), plus folded leaves up close.
// Only the near layer pays for individual blade geometry. Neither casts shadows.
const STEP=.31,CELL=7.5;
export const TURF_PROFILES={
  fast:{base:{fade:8,end:16,max:6400},fine:{fade:3.6,end:6.2,max:440}},
  normal:{base:{fade:12,end:20,max:11600},fine:{fade:5.0,end:8.4,max:780}},
  high:{base:{fade:15,end:24,max:16600},fine:{fade:6.5,end:10.4,max:1220}}
};
const BLADES=7;
export const turfTriangleCap=({base,fine})=>base.max*4+fine.max*BLADES*3;

function coverTexture(T){
  const w=256,h=96,pixels=new Uint8Array(w*h*4),rng=randomSource(8041);
  // RGB dilation avoids dark edges when the cutouts are minified.
  for(let i=0;i<pixels.length;i+=4)pixels.set([104,133,66],i);
  for(let j=0;j<2;j++)for(let i=0;i<20;i++){
    const x=18+(i+rng()*.87)*10.6+(j-.5)*5.3,base=rng()*3.0;
    const H=(23+rng()*62)*(j===1?1:.84),W=1.09+rng()*1.78,lean=(rng()-.5)*(17+H*.61);
    const warm=rng(),tone=rng();
    for(let y=Math.ceil(base);y<base+H;y++){
      const q=(y-base)/H,c=x+lean*q*q+(j-.5)*2*q;
      const flag=(i+3*j)%7===0;
      const wid=W*Math.pow(1-q,.64)*(.59+.73*Math.min(1,q*5))
        +(flag?Math.max(0,1-Math.abs(q-.61)*3)*1.48:0);
      for(let u=Math.max(0,Math.floor(c-wid-1));u<=Math.min(w-1,Math.ceil(c+wid+1));u++){
        const a=Math.max(0,Math.min(1,wid+.55-Math.abs(u-c)));
        if(!a)continue;
        const idx=(y*w+u)*4,alpha=pixels[idx+3]/255,out=a+alpha*(1-a);
        const rib=(1-Math.min(1,Math.abs(u-c)/Math.max(.9,wid)))*5;
        const l=28*q+15*tone+rib-11*(1-q)**4;
        const rgb=[79+l+warm*17,110+l*.94+warm*11,59+l*.53+warm*11];
        for(let k=0;k<3;k++)pixels[idx+k]=(rgb[k]*a+pixels[idx+k]*alpha*(1-a))/out;
        pixels[idx+3]=out*255;
      }
    }
  }
  // Low clover leaves baked into the tuft, at no cost in geometry.
  for(const [x,y,a] of [[43,15,.9],[169,24,1.3],[222,11,.05]]){
    for(let i=0;i<3;i++){
      const c=Math.cos(a+i*2.0944),s=Math.sin(a+i*2.0944);
      for(let v=-10;v<=10;v++)for(let u=-10;u<=10;u++){
        const along=u*c+v*s,cross=u*s-v*c;
        if((along-5)**2/23+cross*cross/12>1)continue;
        const t=along*3+(Math.abs(cross)<.5?17:0)-(cross<0?6:0);
        pixels.set([65+t,115+t,52+.7*t,255],((y+v)*w+x+u)*4);
      }
    }
  }
  const map=new T.DataTexture(pixels,w,h);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

function coverGeometry(T){
  const p=[],normal=[],uv=[],idx=[];
  for(const a of [0,Math.PI*.48]){
    const c=Math.cos(a),s=Math.sin(a),offset=p.length/3;
    for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
      p.push(c*x*.235-s*y*.038,y*.146,s*x*.235+c*y*.038);
      normal.push(-s*.14,1,c*.14);uv.push((x+1)*.5,y);
    }
    idx.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);return g;
}

function bladeGeometry(T,seed){
  const p=[],norm=[],color=[],index=[],rng=randomSource(seed);
  for(let i=0;i<BLADES;i++){
    const a=i*2.39996+rng()*.52,c=Math.cos(a),s=Math.sin(a),r=.024+rng()*.158;
    const x=c*r,z=s*r,h=.067+rng()*.064,w=.004+rng()*.0037;
    const bx=c*(.017+rng()*.039)+.014,bz=s*(.019+rng()*.046)+.009;
    // Thin folded ribbon, slightly wider through its lower third.
    const X=-s*w,Z=c*w,offset=p.length/3;
    const rows=[[x-X,0,z-Z],[x+X,0,z+Z],
      [x+X*.69+bx*.30,h*.53,z+Z*.69+bz*.30],[x-X*.72+bx*.27,h*.50,z-Z*.72+bz*.27],[x+bx,h,z+bz]];
    const tone=.88+rng()*.23;
    for(const [j,row] of rows.entries()){
      p.push(...row);
      const last=j===rows.length-1;
      norm.push(bx*(last?6:3)+(j===1?.09:-.05)*s,.92,bz*(last?6:3)+(j===1?-.09:.05)*c);
      const v=tone*(last?1.21:j===0?.72:j===1?.84:1.03);
      color.push(v*(last?1.071:1),v,v*(last?.85:1.02));
    }
    for(const j of [0,1,2,0,2,3,3,2,4])index.push(offset+j);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(index);return g;
}
function grassMaterial(T,map,range){
  const m=new T.MeshLambertMaterial({
    side:T.DoubleSide,map,color:map?0xffffff:0x739650,vertexColors:!map,alphaTest:map?.29:0,alphaToCoverage:!!map
  });
  m.onBeforeCompile=sh=>{
    windShader(sh);sh.uniforms.wetGrass=rain;
    sh.uniforms.erlTurfRange=range;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 erlTurfRange;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       vec2 turfOffset=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz-cameraPosition.xz;
       float growth=1.-smoothstep(erlTurfRange.x,erlTurfRange.y,dot(turfOffset,turfOffset));
       transformed.y*=growth;
       float bend=parkWind(turfOffset+cameraPosition.xz)*transformed.y*transformed.y;
       transformed.xz+=bend*vec2(1.82,-.69);
       transformed.y*=1.-summerRain*.072;
       transformed.xz*=smoothstep(0.,${map?'.30':'.66'},growth);
    `);
    // Treat both sides as upward-facing vegetation for diffuse lighting.
    // Flipping this authored normal down on back faces caused dark spikes.
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float wetGrass;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=mix(vec3(.72,.79,.99),vec3(.50,.62,.75),wetGrass);
      `).replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  m.customProgramCacheKey=()=>map?'park-turf-cover-v2':'park-turf-blades-v4';
  return m;
}
export const turfBoxDist=(b,x,z)=>{
  const a=Math.max(b.minX-x,0,x-b.maxX),c=Math.max(b.minZ-z,0,z-b.maxZ);
  return a*a+c*c;
};
// One bit per location. The same generator consumes exactly the same random
// numbers in the offline bake and the browser, including rejected samples.
function scatter(coverage,roots,bits,emit){
  const seed=randomSource(322548),rootGrid=new Map();
  const id=(x,z)=>Math.floor(x/CELL)+':'+Math.floor(z/CELL);
  for(const t of roots){
    for(let z=Math.floor((t.z-t.r)/CELL);z<=Math.floor((t.z+t.r)/CELL);z++)
      for(let x=Math.floor((t.x-t.r)/CELL);x<=Math.floor((t.x+t.r)/CELL);x++){
        const key=x+':'+z;
        if(!rootGrid.has(key))rootGrid.set(key,[]);
        rootGrid.get(key).push(t);
      }
  }
  let index=0;
  for(let row=0,z=-256;z<=-17;z+=STEP,row++)for(let x=-75;x<=75;x+=STEP,index++){
    const a=x+(row%2)*.5*STEP+(seed()-.5)*STEP*.65,b=z+(seed()-.5)*STEP*.69;
    const chance=seed();
    if(bits){
      if(!(bits[index>>3]&(1<<(index&7))))continue;
    }else{
      if(chance>coverage(a,b))continue;
      if(rootGrid.get(id(a,b))?.some(t=>(a-t.x)**2+(b-t.z)**2<t.r**2))continue;
    }
    const formal=(Math.abs(a)<32&&b>-74)||(a< -35&&a> -65&&b> -85&&b< -26);
    const ripple=Math.sin(a*1.63+b*.96)*Math.sin(b*.69-a*.33);
    const w=.76+seed()*.53,h=((formal?.58:.62)+seed()*(formal?.38:.53))*(1+ripple*(formal?.14:.24));
    const yaw=(seed()<.66?(Math.floor((a+b*.045)/4.85)&1)*Math.PI:seed()*Math.PI*2)+(seed()-.5)*2.12+ripple*.64;
    const tint=Math.floor(seed()*7),fine=seed()<.46;
    emit(index,a,b,w,h,yaw,tint,fine);
  }
  return index;
}
export function bakeTurf({coverage,roots}){
  const bytes=new Uint8Array(Math.ceil((Math.ceil(150/STEP)+1)*(Math.ceil(239/STEP)+1)/8));
  const n=scatter(coverage,roots,null,i=>{bytes[i>>3]|=1<<(i&7);});
  return bytes.slice(0,Math.ceil(n/8));
}

// Keep the full layout in compact CPU tiles. Only the small ring around the
// viewer needs instance matrices, GPU buffers or nodes in the scene graph.
export function turfTiles(coverage,roots,bits){
  const grids=[new Map(),new Map()];
  function add(j,key,x,z,w,h,yaw,tint){
    const map=grids[j];
    let b=map.get(key);
    if(!b){b={minX:x,maxX:x,minZ:z,maxZ:z,values:[],n:0,mesh:null,dist:0};map.set(key,b);}
    b.minX=Math.min(x,b.minX);b.maxX=Math.max(x,b.maxX);
    b.minZ=Math.min(z,b.minZ);b.maxZ=Math.max(z,b.maxZ);
    b.values.push(x,z,w,h,yaw,tint);b.n++;
  }
  scatter(coverage,roots,bits,(_,x,z,w,h,yaw,tint,fine)=>{
    const key=Math.floor(x/CELL)*128+Math.floor(z/CELL);
    add(0,key,x,z,w,h,yaw,tint);
    if(fine)add(1,key,x,z,w,h*1.06,yaw+1.53,tint);
  });
  return grids.map(map=>Array.from(map.values(),b=>{b.values=Float32Array.from(b.values);return b;}));
}

export function plantParkTurf(T,parent,coverage,height,roots,bits){
  const root=new T.Group();root.name='Schlossrasen · kurze Halme und Nahdetail';parent.add(root);
  const grids=turfTiles(coverage,roots,bits);
  const tints=[0xf4fbef,0xfff7ee,0xf0f9f1,0xfaf7e3,0xe9f0e5,0xe9f6f0,0xfffaeb].map(c=>new T.Color(c));
  const pose=new T.Object3D(),layers=['base','fine'].map((name,j)=>{
    const range={value:new T.Vector2()},g=j?bladeGeometry(T,142891):coverGeometry(T),
      material=grassMaterial(T,j?null:coverTexture(T),range);
    const bins=grids[j],capacity=bins.reduce((n,b)=>Math.max(n,b.n),1),free=[];
    function assign(bin){
      let mesh=free.pop();
      if(!mesh){
        mesh=new T.InstancedMesh(g,material,capacity);
        mesh.name=j?'Rasen · dichtes Nahdetail':'Rasen · Grundhalme';
        mesh.receiveShadow=true;mesh.userData.noSceneQuery=true;root.add(mesh);
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      }
      const a=bin.values;
      mesh.count=bin.n;
      for(let i=0,k=0;i<bin.n;i++,k+=6){
        pose.position.set(a[k],height(a[k],a[k+1])-.008,a[k+1]);
        pose.rotation.y=a[k+4];pose.scale.set(a[k+2],a[k+3],a[k+2]);pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,tints[a[k+5]]);
      }
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();bin.mesh=mesh;
    }
    return {bins,name,range,visible:[],candidates:[],free,assign};
  });
  let lastX=Infinity,lastZ=Infinity,lastQuality;
  return (p,quality='normal')=>{
    const profile=TURF_PROFILES[quality]??TURF_PROFILES.normal;
    if(lastQuality===profile&&Math.abs(p.x-lastX)+Math.abs(p.z-lastZ)<.38)return;
    lastQuality=profile;lastX=p.x;lastZ=p.z;
    for(const {bins,name,range,visible,candidates,free,assign} of layers){
      const lod=profile[name];range.value.set(lod.fade**2,lod.end**2);
      for(const b of visible)b.draw=0;
      candidates.length=0;
      for(const b of bins){
        b.dist=turfBoxDist(b,p.x,p.z);
        if(b.dist<=(lod.end+.50)**2)candidates.push(b);
      }
      candidates.sort((a,b)=>a.dist-b.dist);
      let remaining=lod.max,count=0;
      for(const b of candidates){
        if(remaining<=0)break;
        b.draw=Math.min(remaining,b.n);remaining-=b.draw;count++;
      }
      for(const b of visible)if(!b.draw){
        b.mesh.visible=false;free.push(b.mesh);b.mesh=null;
      }
      visible.length=0;
      for(let i=0;i<count;i++){
        const b=candidates[i];
        if(!b.mesh)assign(b);
        b.mesh.count=b.draw;b.mesh.visible=true;visible.push(b);
      }
    }
  };
}
