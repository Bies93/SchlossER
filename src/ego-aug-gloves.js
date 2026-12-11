import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weaponSwatch} from './weapon-finishes.js';

// Soft glove silhouettes with continuous fingers, raised leather panels
// and saddle stitches. The two cuffs also drive the existing sleeve rig.
export function augGloves(T,spec){
  const material=(color,finish,roughness)=>new T.MeshStandardMaterial({
    color,roughness,...weaponSwatch(T,finish)
  });
  const canvas=material(0x605e4b,'twill',.95),hide=material(0x393631,'leather',.81),
    pad=material(0x323535,'rubber',.92),thread=material(0xb9a37b,'twill',.91);
  const v=(...p)=>new T.Vector3(...p);
  const group=new T.Group(),nodes=[],fingers=new T.Group(),thumb=new T.Group(),wrists=[v(-.086,-.032,.078),v(.065,-.038,.088)];
  group.name='AUG A4 · Handschuhe';
  for(let i=0;i<2;i++){
    const side=i?1:-1,node=new T.Group(),bins=new Map();
    group.add(node);nodes.push(node);node.position.fromArray(i?spec.grip:spec.fore);
    const point=([x,y,z])=>v(x*side,y,z);
    function add(mat,g){
      if(!bins.has(mat))bins.set(mat,[]);
      bins.get(mat).push(g.index?g.toNonIndexed():g);
    }
    function flush(parent){
      for(const [mat,parts] of bins){
        const mesh=new T.Mesh(mergeGeometries(parts),mat);
        mesh.position.copy(parent.position).negate();
        if(parent===node)mesh.position.set(0,0,0);
        parent.add(mesh);parts.forEach(g=>g.dispose());
      }
      bins.clear();
    }
    function cushion(mat,p,size,angle=0,tilt=0){
      const g=new T.SphereGeometry(1,14,10);
      g.scale(...size);g.rotateX(angle);g.rotateY(tilt*side);g.translate(...point(p).toArray());add(mat,g);
    }
    function line(mat,pts,radius){
      const curve=new T.CatmullRomCurve3(pts.map(point));
      add(mat,new T.TubeGeometry(curve,pts.length*3,radius,6));
    }
    // Sweep an oval section with the tall axis projected onto each
    // normal plane. Repeat the fabric along the length of the glove.
    function sweep(mat,sections){
      const curve=new T.CatmullRomCurve3(sections.map(point)),rows=5*(sections.length-1),cols=20;
      const p=[],uv=[],index=[],up=v(),right=v(),q=v();
      for(let j=0;j<=rows;j++){
        const f=j/rows,k=Math.min(sections.length-2,Math.floor(j/5)),a=sections[k],b=sections[k+1];
        const radius=d=>T.MathUtils.lerp(a[d],b[d],j/5-k);
        const t=curve.getTangent(f),pos=curve.getPoint(f);
        right.crossVectors(v(0,1,0),t).normalize();up.crossVectors(t,right);
        for(let l=0;l<=cols;l++){
          const angle=2*Math.PI*l/cols;
          q.copy(pos).addScaledVector(right,Math.cos(angle)*radius(3)).addScaledVector(up,Math.sin(angle)*radius(4));
          p.push(q.x,q.y,q.z);uv.push(l/cols,f*1.35);
          if(l<cols&&j<rows){
            const h=j*(cols+1)+l;
            index.push(h,h+1,h+cols+1,h+1,h+cols+2,h+cols+1);
          }
        }
      }
      const g=new T.BufferGeometry();g.setIndex(index);
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.computeVertexNormals();
      const n=g.attributes.normal;
      for(let j=0;j<=rows;j++){
        const a=j*(cols+1),b=a+cols;
        q.fromBufferAttribute(n,a).add(up.fromBufferAttribute(n,b)).normalize();
        for(const k of [a,b])n.setXYZ(k,q.x,q.y,q.z);
      }
      add(mat,g);
    }
    const wx=Math.abs(wrists[i].x),wy=wrists[i].y,wz=wrists[i].z;
    sweep(canvas,[[wx,wy,wz,.029,.031],[wx-.008,wy+.006,wz-.012,.031,.034],
      [.050,-.009,.043,.027,.043],[.038,.001,.019,.018,.047],
      [.036,.002,-.006,.015,.045],[.035,.001,-.017,.006,.035],[.034,.001,-.020,0,0]]);
    cushion(pad,[wx,wy,wz],[.033,.034,.027],.3,.16);
    sweep(pad,[[wx+.003,wy-.002,wz+.005,.029,.031],[wx,wy,wz,.034,.036],
      [wx-.008,wy+.005,wz-.013,.035,.038],[wx-.011,wy+.007,wz-.016,.030,.034]]);
    cushion(hide,[.058,-.004,.036],[.016,.040,.026],.14,i?.35:.68);
    line(pad,[[.065,-.030,.027],[.067,-.017,.015],[.063,.004,.012],[.060,.027,.016],[.053,.033,.026]],.002);
    for(let k=0;k<8;k++){
      const y=-.024+k*.007;
      cushion(thread,[.070-Math.abs(y)*.28,y,.023],[.0009,.0021,.00085],-.13);
    }
    // Topstitched wrist tab on the camera-facing side.
    cushion(pad,[wx-.021,wy+.019,wz+.014],[.017,.009,.007],.2,.19);
    for(let k=0;k<4;k++)cushion(thread,[wx-.03+k*.005,wy+.020,wz+.020],[.0014,.002,.0008],.18);
    if(!i){
      flush(node);
      fingers.position.set(-.037,.001,.012);
      thumb.position.set(-.047,.005,.046);
      node.add(fingers,thumb);
    }
    for(let j=0;j<4;j++){
      const y=.033-j*.022,r=[.011,.0116,.0108,.0095][j],z=i?-.013:-.009;
      const end=[-.019,-.026,-.023,-.014][j];
      const path=i&&j===0?
        [[.037,y,.012],[.043,y+.009,-.016],[.039,y+.014,-.044],[.025,y+.012,-.066],[.013,y+.010,-.070]]:
        [[.039,y,.012],[.035,y+.002,z],[.021,y+.003,z-.020],[-.002,y+.004,z-.025],[end,y+.003,z-.014]];
      const [x0,y0,z0]=path.at(-1);
      sweep(hide,[...path.map(([x,h,d],n)=>[x,h,d,r*[1.25,1.12,1.08,.96,.85][n],r*(1.04-.044*n)]),
        [x0-.004,y0,z0+.005,r*.58,r*.58],[x0-.006,y0,z0+.007,0,0]]);
      cushion(pad,[.048,y+.001,.001],[.009,.010,.016],.06,.23);
      line(canvas,[[.044,y+.006,-.007],[.041,y+.007,-.014],[.036,y+.007,-.024]],.0012);
    }
    if(!i)flush(fingers);
    sweep(hide,[[.047,.005,.046,.023,.024],[.032,.021,.044,.020,.019],
      [.006,.034,.039,.017,.016],[-.017,.038,.030,.014,.014],
      [-.030,.039,.012,.013,.012],[-.030,.040,-.004,.010,.010],[-.028,.040,-.011,0,0]]);
    line(canvas,[[.040,.033,.053],[.019,.044,.046],[-.005,.046,.043],[-.023,.047,.030]],.0013);
    flush(i?node:thumb);
  }
  return {group,nodes,wrists,release(amount){
    fingers.rotation.y=.83*amount;
    thumb.rotation.y=-.43*amount;
    thumb.rotation.z=.31*amount;
  }};
}
