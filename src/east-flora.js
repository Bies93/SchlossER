import {windShader,rain} from './climate.js';
import {randomSource} from './surface-detail.js';
import {eastReserve} from './east-plan.js';
import {monumentClear} from './park-monuments.js';
import {insidePerimeter,BENCH_SITES} from './world-layout.js';
import {festivalClear} from './festival-layout.js';
const tau=2*Math.PI;

// Low branching sprays with individually folded leaves. No transparent
// billboards, and the same instanced geometry serves a whole bed.
function form(T,name,far=false){
  const pos=[],color=[],idx=[],rng=randomSource(7712+name.length);
  const V=(...a)=>new T.Vector3(...a);
  function vertex(p,r,g,b){
    pos.push(...p);color.push(r,g,b);return pos.length/3-1;
  }
  function blade(a,b,w,shade,lift=0,turn=0){
    const c=b.clone().lerp(a,.45);c.y+=lift;
    const d=b.clone().sub(a);
    const l=V(-d.z,.01,d.x).normalize().applyAxisAngle(V(0,1,0),turn).multiplyScalar(w);
    if(far){
      // Retain the same envelope and colours while merging folds and petals.
      const k=vertex(a,shade*.55,shade*.59,shade*.52);
      if(name==='spire'||name==='rose'){
        vertex(b.clone().add(l),shade*1.03,shade,.93*shade);
        vertex(b.clone().sub(l),shade*.86,shade*.9,shade*.77);
        idx.push(k,k+1,k+2);
      }else{
        l.multiplyScalar(1.18);
        vertex(c.clone().add(l),shade*.94,shade*.95,shade*.84);
        vertex(c.clone().sub(l),shade*.88,shade*.91,shade*.82);
        vertex(b,shade*1.14,shade*1.07,shade*.86);
        idx.push(k,k+1,k+2,k+1,k+3,k+2);
      }
      return;
    }
    const k=vertex(a,shade*.46,shade*.48,shade*.4);
    vertex(c.clone().add(l),shade*.89,shade*.9,shade*.74);
    vertex(c.clone().add(V(0,w*.35,0)),shade,shade,shade);
    vertex(c.clone().sub(l),shade*.7,shade*.76,shade*.8);
    vertex(b,shade*1.14,shade*1.07,shade*.86);
    idx.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
  }
  function blossom(p,r,n,angle){
    for(let i=0;i<n;i++){
      const a=i*tau/n+angle;
      blade(p,V(p.x+r*Math.cos(a),p.y+r*(.29+rng()*.49),p.z+r*Math.sin(a)),r*.39,.83+rng()*.34);
    }
    const k=vertex(p.clone().add(V(-r*.21,r*.2,0)),1.6,1.3,.27);
    vertex(p.clone().add(V(r*.26,r*.23,r*.22)),1.9,1.35,.24);
    vertex(p.clone().add(V(.0,r*.31,-r*.27)),1.8,1.54,.21);
    idx.push(k,k+1,k+2);
  }
  if(name==='fern')for(let j=0;j<7;j++){
    if(far&&(j===2||j===5))continue;
    const a=2.4*j,x=Math.cos(a),z=Math.sin(a),s=.63+rng()*.44;
    const at=(t,u=0)=>V(s*(x*t*.54-z*u),s*(.53*t+.155*Math.sin(t*4.4)),s*(z*t*.54+x*u));
    for(let i=0;i<8;i++){
      const t=i/8,w=.102*Math.sin((t+.1)*2.65);
      blade(at(t),at(t+.13),.006,.67+t*.22);
      if(i)for(const d of [-1,1])blade(at(t),at(t+.145,w*d),.026,.61+t*.43,.016);
    }
  }else if(name==='foliage'){
    for(let i=0;i<13;i++){
      if(far&&i%3===2)continue;
      const a=i*2.3999,r=.16+rng()*.268,x=Math.cos(a),z=Math.sin(a),s=.49+rng()*.5;
      const branch=(t,w=0)=>V(x*r*t-z*w,s*(t*.53+.149*Math.sin(2.64*t))+w*.13,z*r*t+x*w);
      blade(branch(0),branch(.98),.009,.61,.094);
      for(const d of [-1,1])for(let j=0;j<3;j++){
        const t=.39+j*.215,w=d*(.087+rng()*.051);
        blade(branch(t),branch(t+.23,w),.057,.72+rng()*.42,.072);
      }
      blade(branch(.82),branch(1.25),.064,1.19,.084);
    }
  }else if(name==='tuft'||name==='reed'){
    const reed=name==='reed',n=reed?9:6;
    for(let i=0;i<n;i++){
      const a=i*2.3999,r=(reed?.218:.126)*Math.sqrt((i+.4)/n);
      const x=Math.cos(a),z=Math.sin(a),h=reed?.68+rng()*.73:.16+rng()*.29;
      blade(V(x*r*.53,0,z*r*.53),V(x*r,h,z*r),reed?.026:.011,.59+rng()*.45,reed?.018:.072);
    }
  }else if(name==='rose'){
    for(let i=0;i<3;i++)blossom(V(.077*Math.sin(i*2.4),.065*i,.082*Math.cos(i*2.4)),.112-.018*i,7,i*.4);
  }else if(name==='spire'){
    for(let i=0;i<8;i++){
      const a=i*2.4;
      if(i===0)blade(V(0,0,0),V(.001,.674,0),.006,.41);
      blossom(V(.029*Math.cos(a),.35+i*.042,.029*Math.sin(a)),.046-i*.0027,4,a);
    }
  }else if(name==='leaf'){
    blade(V(0,.01,0),V(.11,.014,.032),.041,1,.009);
  }else if(name==='lily'){
    const k=vertex(V(0,.008,0),.67,.76,.62);
    for(let i=0;i<=12;i++){
      const a=tau*i/12.77;
      vertex(V(Math.sin(a)*.193,.007+Math.sin(5*a)*.006,Math.cos(a)*.179),.99,1,.78);
      if(i)idx.push(k,k+i,k+i+1);
    }
  }else{
    blade(V(0,-.441,0),V(.001,0,0),.006,.46);
    blossom(V(0,0,0),.073,7,.47);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx);g.computeVertexNormals();
  // Broad upward-facing normals soften back faces of the two-sided blades.
  const norm=g.attributes.normal,v=V();
  for(let i=0;i<norm.count;i++){
    v.fromBufferAttribute(norm,i);if(v.y<0)v.negate();
    v.y+=.86;norm.setXYZ(i,...v.normalize());
  }
  return g;
}

export function eastFlora(T,parent){
  const buckets=new Map(),assets=new Map(),pose=new T.Object3D(),color=new T.Color(),groups=[];
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.customProgramCacheKey=()=> 'woodland-frond-v2';
  material.onBeforeCompile=s=>{
    windShader(s);
    s.vertexShader='attribute float gardenRadius;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float farEnd=length(origin-cameraPosition);
      float bend=position.y*position.y;
      transformed.xz+=parkWind(origin.xz)*vec2(.044,-.024)*bend;
      transformed*=1.-smoothstep(gardenRadius*.79,gardenRadius,farEnd);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    // Fluttering leaves and downward-facing petals transmit skylight.
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=reflectedLight.indirectDiffuse*.43;
      #include <opaque_fragment>`);
    s.uniforms.plantRain=rain;
    s.fragmentShader='uniform float plantRain;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=1.-plantRain*.22;');
  };
  function add(name,x,y,z,size,tone,yaw=0,lean=0,stretch=1){
    const cell=36,a=Math.floor(x/cell),b=Math.floor(z/cell),key=name+':'+a+':'+b;
    if(!buckets.has(key))buckets.set(key,{name,items:[]});
    buckets.get(key).items.push([x,y,z,size,tone,yaw,lean,stretch]);
  }
  function finish(){
    for(const {name,items} of buckets.values()){
      if(!assets.has(name))assets.set(name,form(T,name));
      const m=new T.InstancedMesh(assets.get(name),material,items.length);
      m.name='Ostgarten · '+name;m.receiveShadow=true;m.userData.fixedInstances=true;
      m.userData.noSceneQuery=m.userData.plantTile=true;m.userData.cluster=12;
      // Neighbours share frustum and detail decisions in plantBatches.
      items.sort((a,b)=>Math.floor(a[0]/4)-Math.floor(b[0]/4)||a[2]-b[2]);
      items.forEach(([x,y,z,size,tone,yaw,lean,stretch],i)=>{
        pose.position.set(x,y,z);pose.scale.set(size,size*stretch,size);
        pose.rotation.set(lean,yaw,0,'YXZ');pose.updateMatrix();
        m.setMatrixAt(i,pose.matrix);m.setColorAt(i,color.setHex(tone));
      });
      m.computeBoundingSphere();m.boundingSphere.radius+=.35;
      const range=name==='leaf'?24:name==='tuft'?37:name==='fern'||name==='spire'||name==='flower'?44:69;
      if(!m.geometry.attributes.gardenRadius)m.geometry.setAttribute('gardenRadius',new T.BufferAttribute(new Float32Array(m.geometry.attributes.position.count).fill(range),1));
      if(['fern','foliage','spire','rose'].includes(name)){
        const key=name+'-distance';
        if(!assets.has(key)){
          const far=form(T,name,true);
          far.setAttribute('gardenRadius',new T.BufferAttribute(new Float32Array(far.attributes.position.count).fill(range),1));
          assets.set(key,far);
        }
        m.userData.cluster=6;m.userData.farPlant=assets.get(key);
      }
      // Cull with the true instance bounds, including partial edge tiles.
      // No eastern detail should cost a draw at the Hugenottenbrunnen.
      const bounds=new T.Box3();
      for(const [u,,v] of items)bounds.expandByPoint(pose.position.set(u,0,v));
      groups.push({mesh:m,min:bounds.min,max:bounds.max,r2:(range+1)**2});parent.add(m);
    }
    buckets.clear();
  }
  function update(p){
    for(const {mesh,min,max,r2} of groups){
      const dx=Math.max(0,min.x-p.x,p.x-max.x),dz=Math.max(0,min.z-p.z,p.z-max.z);
      mesh.visible=dx*dx+dz*dz<r2;
    }
  }
  return {add,finish,update};
}

export function plantGlades(flora,height,network,sites){
  const rand=randomSource(29174),G=[0x799237,0x59742c,0x466428,0x668449,0x879941],tone=()=>G[Math.floor(rand()*G.length)];
  const free=(x,z)=>z< -96&&insidePerimeter(x,z)&&!eastReserve(x,z,.58)&&!monumentClear(x,z,.45)&&!festivalClear(x,z,1.6)&&
    !BENCH_SITES.some(([u,v])=>(x-u)**2+(z-v)**2<1.6);
  for(const tree of sites){
    if(tree.backdrop||tree.z> -98)continue;
    for(let i=0;i<12;i++){
      const a=rand()*tau,d=.7+rand()*2.36,x=tree.x+Math.cos(a)*d,z=tree.z+Math.sin(a)*d;
      if(!free(x,z)||network.edge(x,z)<.31)continue;
      if(i===0)flora.add('fern',x,height(x,z),z,.75+rand()*.65,tone(),a);
      else if(i<3)flora.add('tuft',x,height(x,z),z,1+rand(),tone(),a);
      else flora.add('leaf',x,height(x,z),z,.71+rand()*.89,[0xa88239,0x87602d,0x976440,0x604a23][i%4],a);
    }
  }
  // Light pools of meadow flowers between the avenues. Preserve the long
  // views through the centres of the clearings and across the pond.
  for(let j=0;j<124;j++){
    const X=rand()*132-66,Z=-103-rand()*143;
    if(!free(X,Z)||network.edge(X,Z)<1)continue;
    const bloom=[0x9a81e7,0xb0a1f2,0xefd594,0xf5c54a,0xf5eee0,0xef9baa][j%6];
    for(let i=0;i<22;i++){
      const angle=rand()*tau,x=X+Math.sin(angle)*3.45*rand(),z=Z+Math.cos(angle)*1.95*rand();
      if(!free(x,z)||network.edge(x,z)<.23)continue;
      const w=.69+rand()*.71;
      flora.add('tuft',x,height(x,z),z,w,tone(),angle);
      if(i%3===0)flora.add('spire',x,height(x,z),z,w*.86,bloom,angle);
      else if(i%2===0)flora.add('flower',x,height(x,z)+w*.23,z,w*.54,bloom,angle);
    }
  }
  for(const s of [-1,1])for(let i=0;i<42;i++){
    const z=-217-i*.34,x=-6.93+s*(2.76+rand()*.74)+.86*(i/42);
    if(network.edge(x,z)<.21)continue;
    flora.add('tuft',x,height(x,z),z,1.2,tone(),i);
    flora.add('spire',x,height(x,z),z,.8+rand()*.55,i%4?0xaa8ee5:0xe9e6d9,i);
  }
}
