// Fit a hairstyle to the visible GLB skin in bind space; no run-time raycasts.
export function scalpFitter(T,g,center){
  const {position:p}=g.attributes,index=g.index,count=index?.count??p.count,n=48;
  // Conservative azimuth bounds avoid testing every triangle for each lock.
  const sectors=Array.from({length:n},()=>[]),bin=n/(Math.PI*2);
  const v=new T.Vector3(),h=new T.Vector3(),ray=new T.Ray(center,new T.Vector3());
  for(let i=0;i<count;i+=3){
    const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
    const a=p.getY(ia),b=p.getY(ib),c=p.getY(ic);
    if(Math.max(a,b,c)<center.y-.063||Math.min(a,b,c)<center.y-.16)continue;
    const tri=[ia,ib,ic].map(j=>new T.Vector3().fromBufferAttribute(p,j));
    const x=(tri[0].x+tri[1].x+tri[2].x)/3,z=(tri[0].z+tri[1].z+tri[2].z)/3;
    const distance=Math.hypot(x-center.x,z-center.z),r=Math.max(...tri.map(v=>Math.hypot(v.x-x,v.z-z)));
    if(distance<=r){for(const bucket of sectors)bucket.push(tri);continue;}
    const mid=Math.atan2(x-center.x,z-center.z)*bin,half=Math.asin(r/distance)*bin+.00001;
    for(let k=Math.floor(mid-half);k<=Math.floor(mid+half);k++)sectors[(k+n)%n].push(tri);
  }
  return dir=>{
    const x=.069,y=.095,z=dir.z>0?.099:.100;
    const ellipse=1/Math.hypot(dir.x/x,dir.y/y,dir.z/z);
    let radius=0;
    ray.direction.copy(dir);
    const triangles=sectors[(Math.floor(Math.atan2(dir.x,dir.z)*bin)+n)%n];
    for(const [a,b,c] of triangles)if(ray.intersectTriangle(a,b,c,false,h)){
      v.subVectors(h,center);radius=Math.max(radius,v.dot(dir));
    }
    return radius>0?Math.min(ellipse+.015,Math.max(ellipse-.012,radius)):ellipse;
  };
}
