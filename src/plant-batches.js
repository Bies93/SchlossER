// Originals remain intact for shadow maps and reflections. Keep a single
// upload per species and detail level, even when only part of a bed is seen.
export function plantBatches(T,scene){
  const root=new T.Group(),identity=new T.Matrix4(),sets=new Map(),lookup=new WeakMap();
  const matrix=new T.Matrix4(),box=new T.Box3();
  root.name='Garten · sichtbare Pflanzengruppen';
  scene.traverse(o=>{
    if(!o.userData.plantTile||!o.instanceColor||!o.matrixWorld.equals(identity))return;
    const key=o.geometry.id+'/'+o.material.id;
    if(!sets.has(key))sets.set(key,{sources:[],capacity:0,list:[],last:[]});
    const group=sets.get(key);
    group.capacity+=o.count;group.sources.push(o);
  });
  const groups=[];
  function batch(g,first,geometry){
    const mesh=new T.InstancedMesh(geometry,first.material,g.capacity);
    mesh.name=first.name;mesh.frustumCulled=false;mesh.visible=false;
    mesh.receiveShadow=first.receiveShadow;mesh.userData.noSceneQuery=true;
    mesh.setColorAt(0,new T.Color());
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    root.add(mesh);g.mesh=mesh;groups.push(g);
  }
  for(const g of sets.values()){
    const first=g.sources[0];
    if(g.sources.length<2&&!first.userData.farPlant)continue;
    batch(g,first,first.geometry);
    if(first.userData.farPlant){
      g.far={capacity:g.capacity,list:[],last:[]};
      batch(g.far,first,first.userData.farPlant);
    }
    if(!first.geometry.boundingBox)first.geometry.computeBoundingBox();
    // Consecutive flowers grow together along the path. Trees are further
    // apart and their individual distance fade already exists in the shader.
    const stride=first.userData.cluster??(first.name.startsWith('Sommerbeet')?6:1);
    for(const o of g.sources){
      const parts=[];
      for(let start=0;start<o.count;start+=stride){
        const bounds=new T.Box3(),end=Math.min(start+stride,o.count);
        for(let i=start;i<end;i++){
          o.getMatrixAt(i,matrix);
          bounds.union(box.copy(o.geometry.boundingBox).applyMatrix4(matrix));
        }
        // Include maximum displacement in gusts and rain.
        bounds.expandByScalar(.72);
        parts.push({bounds,count:end-start,root:o.userData.roots?.[start],
          matrices:o.instanceMatrix.array.subarray(start*16,end*16),
          colors:o.instanceColor.array.subarray(start*3,end*3)});
      }
      lookup.set(o,{g,parts});
    }
  }
  scene.add(root);
  function collect(o,blocked,eye){
    const entry=lookup.get(o);
    if(!entry)return false;
    const {g,parts}=entry,end=o.userData.fadeEnd;
    for(const part of parts){
      const p=part.root;
      if(p&&end&&(p.x-eye.x)**2+(p.z-eye.z)**2>(end+.05)**2)continue;
      if(parts.length>1&&blocked(part.bounds))continue;
      const target=g.far&&part.bounds.distanceToPoint(eye)>7.8?g.far:g;
      target.list.push(part);
    }
    return true;
  }
  function finish(castShadow=false){
    for(const g of groups){
      const {list,last,mesh}=g;
      if(!list.length)continue;
      if(list.length!==last.length||list.some((part,i)=>part!==last[i])){
        let count=0;
        for(const part of list){
          mesh.instanceMatrix.array.set(part.matrices,count*16);
          mesh.instanceColor.array.set(part.colors,count*3);
          count+=part.count;
        }
        mesh.count=count;
        for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
          attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
        }
        g.last=list;g.list=last;
      }
      mesh.castShadow=castShadow;mesh.visible=true;
    }
  }
  function restore(){
    for(const g of groups){g.mesh.visible=g.mesh.castShadow=false;g.list.length=0;}
  }
  return {collect,finish,restore};
}
