// Only static, opaque architecture. Keep source vertex attributes, triangle
// order and one draw per finish. A second index is used only for partial
// views, never for shadows, collision tests or another camera.
const architecture=/^(ERL_|Einfriedung \/ |Orangerie · |Kollegienhaus · |Fernkulisse · |Gartenfassade|Schlossportale · |Brunnen · |Hugenottenbrunnen_|Uehlfelder Festival · )/;

function partition(T,object){
  const g=object.geometry,p=g.attributes.position,source=g.index;
  const length=source?.count??p.count;
  if(length<3000*3||g.drawRange.start||g.drawRange.count<length||g.morphAttributes.position||
     (p.data??p).usage!==T.StaticDrawUsage||g.isInstancedBufferGeometry)return;
  // Adjacent triangles in the authored meshes usually belong to the same
  // window, fence segment or piece of stone. Split longer runs at gaps.
  const chunks=[],v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  const detailed=/^(Brunnen · |Hugenottenbrunnen_|Uehlfelder Festival · )/.test(object.name);
  const gap=detailed?.48:4,limit=3*(detailed?96:192);
  let start=0;
  function close(end){
    const bounds=new T.Box3(a.clone(),b.clone()).applyMatrix4(object.matrixWorld).expandByScalar(.012);
    chunks.push({start,end,bounds,show:true});start=end;
    a.setScalar(Infinity);b.setScalar(-Infinity);
  }
  a.setScalar(Infinity);b.setScalar(-Infinity);
  for(let i=0;i<length;i++){
    v.fromBufferAttribute(p,source?source.getX(i):i);
    if(i-start>=limit||i%3===0&&i-start>=48&&
       (v.x<a.x-gap||v.x>b.x+gap||v.z<a.z-gap||v.z>b.z+gap||v.y<a.y-gap||v.y>b.y+gap))close(i);
    a.min(v);b.max(v);
  }
  close(length);
  return {chunks,length,source,keepChildren:object.children.length>0,original:g,matrix:object.matrixWorld.clone(),partial:null};
}

function select(T,record,blocked){
  const {chunks,length,original,source}=record;
  let count=0,dirty=-1,offset=0;
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i],show=!blocked(c.bounds);
    if(show!==c.show){
      if(dirty<0){dirty=i;offset=count;}
      c.show=show;
    }
    if(show)count+=c.end-c.start;
  }
  // A cut facade owns separate meshes for the reveals of its openings.
  // Never hide a child merely because the parent's own index is empty.
  if(!count&&!record.keepChildren||count>length*.94){
    record.valid=false;
    return count?original:null;
  }
  if(!record.partial){
    const g=record.partial=new T.BufferGeometry();
    for(const key in original.attributes)g.setAttribute(key,original.attributes[key]);
    g.boundingSphere=original.boundingSphere;g.boundingBox=original.boundingBox;
    const Index=original.attributes.position.count>=65535?Uint32Array:Uint16Array;
    g.setIndex(new T.BufferAttribute(new Index(length),1).setUsage(T.DynamicDrawUsage));
  }
  const g=record.partial;
  if(!record.valid){dirty=offset=0;record.valid=true;}
  if(dirty>=0){
    // Coalesce adjacent runs and leave an unchanged prefix on the GPU.
    const out=g.index.array,first=offset;
    for(let i=dirty;i<chunks.length;i++){
      if(!chunks[i].show)continue;
      const start=chunks[i].start;
      while(i+1<chunks.length&&chunks[i+1].show)i++;
      const end=chunks[i].end;
      if(source){
        out.set(source.array.subarray(start,end),offset);
        offset+=end-start;
      }else for(let j=start;j<end;j++)out[offset++]=j;
    }
    if(count>first){
      g.index.addUpdateRange(first,count-first);g.index.needsUpdate=true;
    }
    g.setDrawRange(0,count);
  }
  return g;
}

// The faces use a subset of the portrait index. Bounds computed from the
// complete position buffer would also include the rest of the human body.
function figures(T,o){
  const local=new T.Box3(),v=new T.Vector3(),matrix=new T.Matrix4(),parts=[];
  const g=o.geometry,all=o.instanceMatrix;
  for(const id of g.index.array)local.expandByPoint(v.fromBufferAttribute(g.attributes.position,id));
  const selected=new T.InstancedBufferAttribute(new Float32Array(all.array.length),16).setUsage(T.DynamicDrawUsage);
  const count=o.count;
  let previous=-1,visible=0;
  for(let i=0;i<count;i++){
    o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);
    parts.push({bounds:local.clone().applyMatrix4(matrix).expandByScalar(.012),
      transform:all.array.subarray(i*16,i*16+16)});
  }
  function filter(blocked){
    let mask=0;
    for(let i=0;i<count;i++)if(!blocked(parts[i].bounds))mask|=1<<i;
    if(!mask)return false;
    if(mask!==previous){
      visible=0;
      for(let i=0;i<count;i++)if(mask&(1<<i))selected.array.set(parts[i].transform,16*visible++);
      previous=mask;selected.needsUpdate=true;
    }
    o.count=visible;o.instanceMatrix=selected;
    return true;
  }
  return {filter,restore(){o.instanceMatrix=all;o.count=count;}};
}

export function viewRanges(T){
  const data=new WeakMap(),swapped=[];
  function prepare(object){
    if(object.userData.carvedFigures&&object.count<32){
      data.set(object,figures(T,object));return;
    }
    if(!object.isMesh||object.isInstancedMesh||object.isSkinnedMesh||
       !architecture.test(object.name)||Array.isArray(object.material)||object.material.transparent||
       !object.frustumCulled||data.has(object))return;
    const entry=partition(T,object);
    if(entry)data.set(object,entry);
  }
  function retain(object,blocked,revision){
    const entry=data.get(object);
    if(entry?.filter){
      if(!entry.filter(blocked))return false;
      swapped.push(object);return true;
    }
    if(!entry||entry.original!==object.geometry||!entry.matrix.equals(object.matrixWorld))return true;
    if(revision===undefined||entry.revision!==revision){
      entry.geometry=select(T,entry,blocked);
      entry.revision=revision;
    }
    const g=entry.geometry;
    if(!g)return false;
    if(g!==entry.original){swapped.push(object);object.geometry=g;}
    return true;
  }
  function restore(){
    for(const o of swapped){
      const entry=data.get(o);
      if(entry.restore)entry.restore();else o.geometry=entry.original;
    }
    swapped.length=0;
  }
  return {prepare,retain,restore};
}
