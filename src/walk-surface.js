// The terrain outside the procedural garden is static. Keep the original
// triangle winding, side tests and downward ray, but test only the local tile.
export function walkSurface(T,meshes,ground){
  const cells=new Map(),cell=x=>Math.floor(x/4),id=(i,j)=>i*65536+j;
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),point=new T.Vector3();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(const mesh of meshes){
    const g=mesh.geometry,positions=g.attributes.position,index=g.index;
    const vertices=new Float64Array(positions.count*3);
    for(let i=0;i<positions.count;i++)a.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).toArray(vertices,3*i);
    const side=mesh.material.side;
    for(let i=0;i<(index?.count??positions.count);i+=3){
      const offset=j=>3*(index?index.getX(i+j):i+j);
      const start=offset(side===T.BackSide?2:0),mid=offset(1),end=offset(side===T.BackSide?0:2);
      a.fromArray(vertices,start);b.fromArray(vertices,mid);c.fromArray(vertices,end);
      const tri={vertices,start,mid,end,oneSide:side!==T.DoubleSide};
      const xmax=cell(Math.max(a.x,b.x,c.x)),zmax=cell(Math.max(a.z,b.z,c.z));
      for(let x=cell(Math.min(a.x,b.x,c.x));x<=xmax;x++)for(let z=cell(Math.min(a.z,b.z,c.z));z<=zmax;z++){
        const key=id(x,z);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(tri);
      }
    }
  }
  return (x,z)=>{
    const entries=cells.get(id(cell(x),cell(z)));
    if(!entries)return ground.position.y;
    ray.origin.set(x,2,z);
    let y=-Infinity;
    for(const {vertices,start,mid,end,oneSide} of entries){
      a.fromArray(vertices,start);b.fromArray(vertices,mid);c.fromArray(vertices,end);
      if(ray.intersectTriangle(a,b,c,oneSide,point)&&point.y>=-1)y=Math.max(y,point.y);
    }
    return y===-Infinity?ground.position.y:y;
  };
}
