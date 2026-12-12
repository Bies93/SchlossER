// The individually modelled boulders are closed, opaque solids. Recover an
// interior sphere for each from its source triangles, before the weathering
// pass. No camera readback or visibility decisions from previous frames.
export function stoneCores(T,rocks){
  const cores=[],tri=new T.Triangle(),v=new T.Vector3(),probe=new T.Ray();
  probe.direction.set(.417,.821,.357).normalize();
  for(const rock of rocks){
    const g=rock.geometry,p=g.attributes.position;
    if(!g.index||rock.material.transparent||rock.material.side!==T.DoubleSide)continue;
    const points=[],byPosition=new Map(),edges=new Map(),parents=[];
    function point(i){
      v.fromBufferAttribute(p,i).applyMatrix4(rock.matrixWorld);
      const key=v.x+','+v.y+','+v.z;
      let id=byPosition.get(key);
      if(id===undefined){
        id=points.length;byPosition.set(key,id);points.push(v.clone());parents.push(id);
      }
      return id;
    }
    function root(i){
      while(parents[i]!==i)i=parents[i];
      return i;
    }
    function edge(i,j){
      const key=Math.min(i,j)*p.count+Math.max(i,j);
      edges.set(key,(edges.get(key)??0)+1);
      parents[root(i)]=root(j);
    }
    const ids=g.index.array.map(point);
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i],b=ids[i+1],c=ids[i+2];
      edge(a,b);edge(b,c);edge(c,a);
    }
    if([...edges.values()].some(n=>n!==2))continue;
    const solids=new Map();
    for(const i of ids){
      const id=root(i);
      if(!solids.has(id))solids.set(id,[]);
      solids.get(id).push(points[i]);
    }
    for(const vertices of solids.values()){
      const center=new T.Box3().setFromPoints(vertices).getCenter(probe.origin);
      let radius=Infinity,hits=0;
      for(let j=0;j<vertices.length;j+=3){
        tri.set(vertices[j],vertices[j+1],vertices[j+2]);
        if(probe.intersectTriangle(tri.a,tri.b,tri.c,false,v))hits++;
        radius=Math.min(radius,tri.closestPointToPoint(center,v).distanceTo(center));
      }
      // cutRoughStone offsets the interior of a face by at most
      // (.036+.042+.051)*21/27 metres. Leave an extra seam margin.
      if(hits%2&&radius>.32)cores.push(new T.Sphere(center.clone(),radius-.12));
    }
  }
  return cores;
}

// Project the inscribed disks onto a vertical square through the fountain.
// A cell is covered only when its entire area lies inside one disk. Test
// padded boxes against the furthest depth of every cell they span.
export function stoneCover(T,cores,center){
  const N=96,scale=N/9,depth=new Float32Array(N*N);
  const pos=new T.Vector3(Infinity,Infinity,Infinity);
  let d,fx,fz,valid=false;
  function update(eye){
    if(pos.equals(eye))return;
    pos.copy(eye);
    d=Math.hypot(pos.x,center-pos.z);valid=cores.length>0&&d>8&&d<105&&Math.abs(pos.y)<12;
    if(!valid)return;
    fx=-pos.x/d;fz=(center-pos.z)/d;
    depth.fill(Infinity);
    for(const {center:p,radius} of cores){
      const z=fx*(p.x-pos.x)+fz*(p.z-pos.z),k=d*scale/z;
      const x=N/2+k*(fx*(p.z-pos.z)-fz*(p.x-pos.x));
      const y=scale*(pos.y+.65)+k*(p.y-pos.y),r=radius*k;
      const left=Math.max(0,Math.floor(x-r)),right=Math.min(N,Math.ceil(x+r));
      for(let i=Math.max(0,Math.floor(y-r));i<Math.min(N,y+r);i++){
        const dy=Math.abs(i+.5-y)+.5;
        for(let j=left;j<right;j++){
          const dx=Math.abs(j+.5-x)+.5;
          if(dx*dx+dy*dy<r*r)depth[i*N+j]=Math.min(depth[i*N+j],z);
        }
      }
    }
  }
  function hides({min:a,max:b}){
    if(!valid)return false;
    const x0=a.x-pos.x,x1=b.x-pos.x,z0=a.z-pos.z,z1=b.z-pos.z;
    const near=fx*(fx<0?x1:x0)+fz*(fz<0?z1:z0);
    if(near<d-4)return false;
    const far=fx*(fx<0?x0:x1)+fz*(fz<0?z0:z1);
    const u=d*scale/near,v=d*scale/far;
    const l=fx*(fx<0?z1:z0)-fz*(fz>0?x1:x0),r=fx*(fx<0?z0:z1)-fz*(fz>0?x0:x1);
    const left=Math.floor(N/2+l*(l<0?u:v)),right=Math.floor(N/2+r*(r>0?u:v));
    if(left<0||right>=N)return false;
    const y=scale*(pos.y+.65);
    const lo=Math.floor(y+(a.y-pos.y)*(a.y<pos.y?u:v)),hi=Math.floor(y+(b.y-pos.y)*(b.y>pos.y?u:v));
    if(lo<0||hi>=N)return false;
    for(let i=lo;i<=hi;i++)for(let j=left;j<=right;j++)if(depth[i*N+j]>=near-.03)return false;
    return true;
  }
  return {update,hides};
}
