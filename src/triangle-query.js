// Per-geometry index for the larger material batches. Leaves retain the
// original triangles (including holes); the index is never used for drawing.
export function triangleQuery(T,g){
  const vertices=g.attributes.position,index=g.index;
  const count=Math.floor((index?.count??vertices.count)/3),stride=9;
  if(count<144)return null;
  const ids=count<=65535?new Uint16Array(count):new Uint32Array(count);
  // Packed nodes: six bounds and two child offsets, or a negative leaf
  // offset and its exclusive end. IDs still reference the original triangles.
  let nodes=new Float32Array(8*Math.ceil(count/4)),used=0;
  let info=new Float32Array(count*stride);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function vertex(i,out){out.fromBufferAttribute(vertices,index?index.getX(i):i);}
  for(let i=0;i<count;i++){
    vertex(i*3,a);vertex(i*3+1,b);vertex(i*3+2,c);
    ids[i]=i;const j=i*stride;
    info[j]=Math.min(a.x,b.x,c.x);info[j+1]=Math.min(a.y,b.y,c.y);info[j+2]=Math.min(a.z,b.z,c.z);
    info[j+3]=Math.max(a.x,b.x,c.x);info[j+4]=Math.max(a.y,b.y,c.y);info[j+5]=Math.max(a.z,b.z,c.z);
    info[j+6]=(a.x+b.x+c.x)/3;info[j+7]=(a.y+b.y+c.y)/3;info[j+8]=(a.z+b.z+c.z)/3;
  }
  function build(start,end,depth){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    const low=[...lo],high=[...hi];
    for(let i=start;i<end;i++){
      const j=ids[i]*stride;
      for(let k=0;k<3;k++){
        lo[k]=Math.min(lo[k],info[j+k]);hi[k]=Math.max(hi[k],info[j+3+k]);
        low[k]=Math.min(low[k],info[j+6+k]);high[k]=Math.max(high[k],info[j+6+k]);
      }
    }
    const node=used;used+=8;
    if(used>nodes.length){
      const larger=new Float32Array(nodes.length*2);larger.set(nodes);nodes=larger;
    }
    let spread=0,axis=0;
    for(let k=0;k<3;k++){
      nodes[node+k]=lo[k]-.00004;nodes[node+3+k]=hi[k]+.00004;
      const d=high[k]-low[k];if(d>spread){spread=d;axis=k;}
    }
    nodes[node+6]=-start-1;nodes[node+7]=end;
    if(end-start<=16||depth>=24||spread<.00004)return node;
    const mid=(high[axis]+low[axis])*.5;let split=start;
    for(let i=start;i<end;i++)if(info[ids[i]*stride+6+axis]<mid){
      const id=ids[split];ids[split++]=ids[i];ids[i]=id;
    }
    if(split===start||split===end)return node;
    const left=build(start,split,depth+1),right=build(split,end,depth+1);
    nodes[node+6]=left;nodes[node+7]=right;
    return node;
  }
  build(0,count,0);
  info=null;
  return {nodes:nodes.slice(0,used),ids,vertex};
}

export function triangleIntersection(T){
  const local=new T.Ray(),target=new T.Vector3(),inverse=new T.Matrix4();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),queue=[],distances=[],box=new T.Box3();
  return (tree,source,matrix,near,far,any)=>{
    inverse.copy(matrix).invert();
    local.origin.copy(source.origin).applyMatrix4(inverse);
    // Keep world-metre parametrization even under non-uniform scale.
    local.direction.copy(source.origin).add(source.direction).applyMatrix4(inverse).sub(local.origin);
    const invLen=1/local.direction.lengthSq();let nearest=Infinity;
    const nodes=tree.nodes;
    function enter(n){
      box.min.fromArray(nodes,n);box.max.fromArray(nodes,n+3);
      if(box.containsPoint(local.origin))return 0;
      if(!local.intersectBox(box,target))return Infinity;
      return target.sub(local.origin).dot(local.direction)*invLen;
    }
    function push(n,d){if(Number.isFinite(d)&&d<=far){queue.push(n);distances.push(d);}}
    queue.length=distances.length=0;push(0,enter(0));
    while(queue.length){
      const n=queue.pop();if(distances.pop()>far)continue;
      const left=nodes[n+6],right=nodes[n+7];
      if(left>=0){
        const dl=enter(left),dr=enter(right);
        if(dl<dr){push(right,dr);push(left,dl);}else{push(left,dl);push(right,dr);}
        continue;
      }
      for(let i=-1-left;i<right;i++){
        const j=tree.ids[i]*3;
        tree.vertex(j,a);tree.vertex(j+1,b);tree.vertex(j+2,c);
        if(!local.intersectTriangle(a,b,c,false,target))continue;
        const d=target.sub(local.origin).dot(local.direction)*invLen;
        if(d>=near&&d<=far){nearest=far=d;if(any)return d;}
      }
    }
    return nearest;
  };
}
