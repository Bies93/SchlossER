// Original tiles remain available for reflections, shadow maps and authoring.
// Submit the visible subsets together without rebaking any leaves or flowers.
export function plantBatches(T,scene){
  const root=new T.Group(),identity=new T.Matrix4(),sets=new Map(),lookup=new WeakMap();
  root.name='Garten · sichtbare Pflanzengruppen';
  scene.traverse(o=>{
    if(!o.userData.plantTile||!o.instanceColor||!o.matrixWorld.equals(identity))return;
    const key=o.geometry.id+'/'+o.material.id;
    if(!sets.has(key))sets.set(key,{sources:[],capacity:0,list:[],last:[]});
    const group=sets.get(key);
    group.capacity+=o.count;group.sources.push(o);
  });
  const groups=[];
  for(const g of sets.values()){
    if(g.sources.length<2)continue;
    const first=g.sources[0];
    const mesh=new T.InstancedMesh(first.geometry,first.material,g.capacity);
    mesh.name=first.name;mesh.frustumCulled=false;mesh.visible=false;
    mesh.receiveShadow=first.receiveShadow;mesh.userData.noSceneQuery=true;
    mesh.setColorAt(0,new T.Color());
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    root.add(mesh);g.mesh=mesh;groups.push(g);
    for(const o of g.sources)lookup.set(o,g);
  }
  scene.add(root);
  function collect(o){
    const g=lookup.get(o);
    if(!g)return false;
    g.list.push(o);return true;
  }
  function finish(){
    for(const g of groups){
      const {list,last,mesh}=g;
      if(!list.length)continue;
      if(list.length!==last.length||list.some((tile,i)=>tile!==last[i])){
        let count=0;
        for(const o of list){
          mesh.instanceMatrix.array.set(o.instanceMatrix.array,count*16);
          mesh.instanceColor.array.set(o.instanceColor.array,count*3);
          count+=o.count;
        }
        mesh.count=count;
        for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
          attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
        }
        g.last=list;g.list=last;
      }
      mesh.visible=true;
    }
  }
  function restore(){
    for(const g of groups){g.mesh.visible=false;g.list.length=0;}
  }
  return {collect,finish,restore};
}
