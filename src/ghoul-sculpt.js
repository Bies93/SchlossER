// Bind-space details in millimetres. Each moving part uses one indexed
// surface, including enamel, roots, sockets and the little points of light.
export function carve(T,rng){
  const pos=[],rgb=[],heat=[],ix=[],weights=[],joints=[];
  const X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1),p=new T.Vector3(),a=p.clone(),b=p.clone(),d=p.clone();
  const color=new T.Color();
  // Parallel transport keeps a curved taper from rolling at each bend.
  function strand(path,tint,segments=7,bone=-1){
    const base=pos.length/3;
    for(let i=0;i<path.length;i++){
      const [x,y,z,r,h=r,col=tint,glow=0]=path[i];
      d.fromArray(path[Math.min(path.length-1,i+1)]).sub(p.fromArray(path[Math.max(i-1,0)])).normalize();
      if(!i||Math.abs(a.dot(d))>.98)a.copy(Math.abs(d.x)<.83?X:Z);
      a.addScaledVector(d,-a.dot(d)).normalize();b.crossVectors(d,a);
      color.setHex(col);
      for(let k=0;k<segments;k++){
        const theta=Math.PI*2*k/segments;
        p.set(x,y,z).addScaledVector(a,r*Math.cos(theta)).addScaledVector(b,h*Math.sin(theta));
        pos.push(p.x*.001,p.y*.001,p.z*.001);
        const shade=glow?1:.74+rng()*.39;
        rgb.push(color.r*shade,color.g*shade,color.b*shade);heat.push(glow);
        if(bone>=0){joints.push(bone,0,0,0);weights.push(1,0,0,0);}
        if(i){
          const m=base+i*segments+k,n=base+i*segments+(k+1)%segments;
          ix.push(m-segments,n-segments,n,m-segments,n,m);
        }
      }
    }
  }
  function oval(x,y,z,w,h,depth,tint,tilt=0,glow=0,n=12){
    const start=pos.length,rows=[];
    for(let i=0;i<=7;i++){
      const t=(i/7-.5)*Math.PI;
      rows.push([x,y+h*Math.sin(t),z,w*Math.cos(t),depth*Math.cos(t),tint,glow]);
    }
    strand(rows,tint,n);
    if(tilt)for(let k=start;k<pos.length;k+=3)pos[k+1]+=(pos[k]-x*.001)*tilt;
  }
  // A continuous skinned cloth strip. The selvedge follows the underlying
  // torso joints, while the last two rows break up into uneven hanging tabs.
  function cloth(columns,rows,sample){
    const base=pos.length/3;
    for(let i=0;i<=columns;i++)for(let j=0;j<rows;j++){
      const [x,y,z,tint,bone,next,blend]=sample(i,j);
      pos.push(x*.001,y*.001,z*.001);
      color.setHex(tint).multiplyScalar(.69+rng()*.49);
      rgb.push(color.r,color.g,color.b);heat.push(0);
      joints.push(bone,next,0,0);weights.push(1-blend,blend,0,0);
      if(!i||!j)continue;
      const k=base+i*rows+j;
      ix.push(k-rows-1,k-rows,k,k-rows-1,k,k-1);
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setIndex(ix);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('ember',new T.Float32BufferAttribute(heat,1));
    if(weights.length){
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
    }
    geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
  }
  return {strand,oval,cloth,finish};
}

const charcoal=0x211c1b,root=0x42322b,gum=0x381312,ivory=0xc6ad83,sinew=0x7d4838;
function briar(shape,rng,x,y,z,side,height,radius,ash){
  const bark=ash?0x736251:root,dx=side*height*(.26+.26*rng()),q=height;
  const path=[[x,y,z,radius],[x+dx*.5,y+q*.29,z-.09*q,radius*.84],
    [x+dx*.68,y+q*.58,z-.29*q,radius*.56,radius*.45,bark],
    [x+dx*1.14,y+q*.84,z-.32*q,radius*.29,radius*.23,ash?ivory:0x735139],
    [x+dx*1.25,y+q,z-.48*q,.15,.15,ivory]];
  shape.strand(path,bark,8);
  shape.strand([[x+dx*.58,y+q*.47,z-.2*q,radius*.53],
    [x+dx*1.23,y+q*.52,z-.18*q,radius*.26],[x+dx*1.71,y+q*.67,z-.08*q,.14,.12,0xc0a482]],bark,5);
  for(let k=0;k<3;k++){
    const t=k*2.1,s=radius*Math.cos(t),v=radius*Math.sin(t);
    shape.strand(path.slice(0,4).map(([a,b,c,r],i)=>[a+s*r/radius*.91,b,c+v*r/radius*.92,1.15*r/radius+.1]),k===0?0x89715c:charcoal,4);
  }
}

// Individual broken teeth follow the curve of each jaw. The lower arc
// rotates with the mandible; the top row stays seated below the nose.
function teeth(shape,rng,upper,role){
  const h=upper?-1:1;
  for(let i=-6;i<=6;i++){
    const t=i/6,canine=Math.abs(i)===3||Math.abs(i)===5;
    if(!canine&&rng()<.18&&i!==0)continue;
    const x=(upper?41:38)*t+(upper?0:1.9),y=(upper?-56:-94)+(upper?-7:4)*t*t+rng()*2;
    const z=(upper?32:28)-t*t*22;
    const w=2.65+rng()*.91,len=(canine?19+role*1.35:9+6*rng())*(upper?1:.89);
    const skew=(rng()-.5)*5;
    shape.strand([[x,y-h*6,z-1,w*.86,3.8,0x70412a],[x,y,z,w,4,0xb08a5a],
      [x+skew*.33,y+h*len*.45,z+1,w*.89,3.3,0xe5d2a7],
      [x+skew,y+h*len*.91,z-.6,w*(canine?.32:.73),1.7,ivory],
      [x+skew,y+h*len,z-1.6,.18,.17,0xf5ebca]],ivory,7);
  }
}

export function ghoulSculpt(T,role,rng){
  const skull=carve(T,rng),jaw=carve(T,rng),mantle=carve(T,rng);
  const bone=[0x938872,0x877b72,0xa59980,0x756d63][role],ridge=role===2?0xb7a789:0xa29580;
  const eye=[0xff6419,0xcac580,0xff3514,0xb2c996][role];
  // Throat recedes into the skull. The second throat surface follows the
  // hinge so that the mouth remains dark throughout the whole opening.
  skull.oval(0,-75,-1,48,42,24,0x130809,0,0,22);
  jaw.oval(0,-79,1,42,30,17,0x1b090b,0,0,18);
  skull.strand([[0,-62,9,38,12],[0,-55,12,44,21],[0,-49,5,39,29,bone],[0,-36,-1,25,26,bone]],gum,24);
  jaw.strand([[0,-133,-7,4,4],[0,-123,-4,20,20,bone],[0,-113,-4,34,32,bone],
    [0,-102,-1,42,34,sinew],[0,-95,0,44,33,gum],[0,-91,-1,40,26,0x260f10]],root,24);
  jaw.oval(-2,-93,4,29,8,19,0x522124);
  teeth(skull,rng,true,role);teeth(jaw,rng,false,role);
  for(const s of [-1,1]){
    const tilt=s*(.125+.034*role),x=33*s;
    // Layered orbital cavities and a low, overhanging brow.
    skull.oval(x,1,6,26,20,13,0x251919,tilt,0,18);
    skull.oval(x,-1,10,20,12,11,0x100d0b,tilt);
    skull.oval(x,-2,20,9.4,5.2,3,0x58210e,tilt,.27);
    skull.oval(x,-2,22,4.55,4.3,2.1,eye,tilt,1.31);
    skull.oval(x,-2,24,1.45,2.73,.73,0x140800,tilt);
    skull.oval(x-2,-.4,24.4,1.35,1.25,.4,0xfff3ca,0,2.7,7);
    skull.strand([[s*3,14,18,6],[s*15,12,20,9],[s*32,16,15,12,10,bone],
      [s*48,24,8,13,10,bone],[s*62,37,-12,9],[s*69,44,-34,.44]],bone,10);
    skull.strand([[s*7,6,21,2],[s*17,5,24,2],[s*34,9,21,2],[s*53,17,7,1]],root);
    skull.strand([[s*13,-11,15,2],[s*31,-15,14,4],[s*47,-11,12,6],
      [s*60,-7,5,8],[s*70,-14,-21,2]],bone,9);
    skull.strand([[s*25,-26,10,4],[s*44,-23,10,9,7,ridge],[s*58,-26,3,11],
      [s*66,-34,-13,7],[s*64,-50,-31,2]],bone,9);
    skull.strand([[s*19,-24,14,1],[s*33,-32,14,4],[s*45,-51,7,5],[s*50,-72,-5,.7]],sinew);
    skull.strand([[s*9,13,22,5],[s*11,-10,21,6],[s*15,-31,20,6],[s*22,-44,23,5],[s*33,-49,21,3]],bone,9);
    skull.oval(s*6,-31,25,5.4,11.5,4,0x201412,s*.3);
    skull.strand([[s*3,11,24,2],[s*11,27,25,3],[s*26,47,19,1.6],[s*32,65,13,.4]],root,5);
    // Branching temple fissures and exposed cheek tendons.
    for(let j=0;j<5;j++){
      const v=j*2.15+rng();
      skull.strand([[s*(23+v),-22,15,1],[s*(32+v),-33,13-v*.34,1.7],
        [s*(42+v),-43,11-v*.7,1.1],[s*(46+v),-60,5-v*.81,.18]],j%2?sinew:charcoal,5);
      skull.strand([[s*(24+v),-48,28-v*.6,2.1],[s*(29+v),-56,25-v*.74,1.4],[s*(32+v),-65,22-v,.22]],j%2?gum:root,5);
      jaw.strand([[s*(14+v),-115,24-v*.44,2],[s*(29+v),-96,14-v*.85,3.8],
        [s*(42+v),-79,-3-v,2.9],[s*(49+v),-48,-32,1]],j%2?bone:sinew,6);
    }
    jaw.strand([[s*20,-116,6,7],[s*42,-101,1,11,8,bone],[s*51,-79,-16,9,9,ridge],
      [s*57,-52,-38,6],[s*55,-38,-42,2]],bone,8);
    for(let j=0;j<3;j++){
      const d=j*6;
      skull.strand([[s*(35+d),-8,20-d*.56,1.45],[s*(38+d),-18,18-d*.3,1],
        [s*(37+d),-24,18-d*.36,.98],[s*(44+d),-34,8-d*.54,.5]],root,4);
    }
  }
  skull.strand([[0,27,21,7],[0,2,22,9,9],[0,-17,24,7,10,ridge],[0,-32,27,2]],bone,11);
  // Crusted root beds cross the temples on one side and blend the
  // skull into the crest. Keep the centre of the eyes exposed.
  for(const s of [-1,1]){
    const dominant=s===(role%2?-1:1);
    const n=dominant?18:8;
    for(let i=0;i<n;i++){
      const u=i/n,y=19+u*52,z=22-12*u,r=(dominant?6:3)*(.6+rng());
      const x=6+u*31+rng()*16;
      const tint=[root,0x42322c,0x766050,0x231e19,0x795141][i%5];
      skull.strand([[s*(x-13),y-13,z-2,.3],[s*(x-5),y-3,z+1,r*.48],
        [s*x,y+4,z-3,r*.96],[s*(x+12),y+12,z-10,r],
        [s*(x+23),y+21,z-30,r*1.54],[s*(x+20),y+31,z-62,r*.76],
        [s*(x+31),y+52,z-82,.21]],tint,6);
      if(dominant&&i%3===2)skull.oval(s*(x+7),y+12,z-8,6,7,5,0x634934,.6*s,0,8);
    }
    for(let i=0;i<4;i++){
      const h=i*1.8;
      skull.strand([[s*13,8+h,22,1],[s*22,8+h,26,2],[s*34,13+h,23,1.9],
        [s*44,18+h,17,1.4],[s*56,31+h,8,.4]],i%2?0x564234:bone,5);
    }
    for(let i=0;i<7;i++){
      const x=11+i*4;
      skull.strand([[s*x,-45,29-i*1.4,.7],[s*(x+4),-49,31-i*1.1,1.6],
        [s*(x+5),-55-rng()*3,31-i*1.3,1.1]],i%2?0x48251b:sinew,5);
    }
  }
  // Four distinct crowns: a forked stump, a ragged crest, antler-like
  // side growths and a swept-back mass of fine black shoots.
  for(const s of [-1,1]){
    const count=role===3?6:role===1?4:3;
    for(let i=0;i<count;i++){
      const t=i/count,h=role===2?158:role===1?140:role===3?108:s>0?116:54;
      const x=s*(role===1?12+31*t:44+24*t),y=role===1?67:44-28*t;
      briar(skull,rng,x,y,-20-93*t,s,h*(.65+rng()*.49),role===3?6:role===2?17:11,role===2);
    }
    for(let j=0;j<(role%2?32:10);j++){
      const u=rng(),k=15+rng()*28,z=-116*u;
      skull.strand([[s*(41+u*12),32,z-11,6],[s*(48+u*26),k,z,5.8],
        [s*(60+u*24),k-35,z-6,3],[s*(53+u*32),k-74,z-2,1.9],
        [s*(62+u*41),k-(role%2?236:99)*(1.12-.44*rng()),z-21,.2]],
        j%4===0?0x55483b:0x221f1c,5);
    }
    for(let j=0;j<7;j++){
      const u=j/6,x=s*(65+u*105),y=-24-52*u;
      // Shoulders: knotted roots disappear under a shredded collar.
      const z=4-rng()*85;
      briar(mantle,rng,x,y,z,s,(role===2?142:91)*(1.32-.65*u)*(rng()*.64+.65),15-rng()*3.5,false);
      mantle.strand([[s*42,-5,-55,13],[x,y+28,z,17],[x*1.17,y+18,z-28,14],
        [x*1.21,y-22,z-42,6],[x*1.21,y-95,z-50,.4]],j%3===0?bone:root,7);
    }
    for(let j=0;j<6;j++){
      const x=56+rng()*93,z=33+rng()*21;
      mantle.strand([[s*45,-17,-51,9],[s*x,3-x*.16,-25,11],[s*x,-32,z,9],
        [s*x*.85,-66,z+18,5],[s*x*.68,-89-rng()*96,z+11,.4]],j%4?0x312c26:0x615241,6);
    }
  }
  return {skull:skull.finish(),jaw:jaw.finish(),mantle:mantle.finish()};
}

function shroud(mesh,rig,skin,role,rng){
  const bone=n=>skin.skeleton.bones.indexOf(rig.joint(n));
  const pelvis=bone('pelvis'),lumbar=bone('spine_01'),chest=bone('spine_03');
  const top=rig.restPoint('neck_01').y*1000,hip=rig.restPoint('pelvis').y*1000;
  const slim=role%2===1,scale=slim?.91:1,offset=slim?33:15;
  const base=[0x302a21,0x391b19,0x2d3025,0x1e2b2d][role];
  for(let layer=0;layer<3;layer++){
    const hem=layer===2,cols=hem?94:77;
    const profile=hem?[[179,129,hip+80],[196,149,hip+27],[208,153,hip-20],[219,164,hip-76],[232,195,hip-135]]:
      [[66,65,top+6],[108,85,top-20],[169,110,top-52],[199,134,top-98],
       [189,149,top-146],[180,164,top-215],[177,166,top-259]];
    const count=profile.length,slit=role===2?.06:role===1?.21:.12;
    const edge=Array.from({length:cols+1},(_,i)=>rng()**2*.79+.21*Math.sin(i*.68));
    mesh.cloth(cols,count,(i,j)=>{
      const [width,depth,y]=profile[j],v=j/(count-1),fray=edge[i],k=(i/cols-.5)*2;
      const a=Math.PI+k*(Math.PI-slit*v)+.19*Math.sin(role*2.7+v*.54)+.054*Math.sin(k*7.7+v*1.6);
      const pleat=5*Math.sin(16*a+v*.93)+4*Math.cos(23*a+layer)+2*Math.sin(38*a+v);
      const fold=pleat+rng()*3+(layer===1?10:0);
      const x=Math.sin(a)*(width*scale+fold),z=Math.cos(a)*(depth+fold)+offset-8;
      const cut=hem?(.38-.41*Math.cos(a)+.21*Math.sin(4*a+role)):(layer===1?-.61:.26+.37*Math.sin(5*a+role));
      const d=(hem?182:121)*v**3*(cut+fray);
      const dye=j===count-1?0x181413:j===0||j===1?0x43372d:i%19===1?0x504535:base;
      return [x,y-d+(layer===1?12:0)+.7*pleat,z,dye,hem?pelvis:chest,lumbar,hem?.44*(1-v):v**4*.22];
    });
  }
  // Old brass fastenings and lacing along the torn edge.
  for(let j=0;j<3;j++){
    const y=top-73-j*53,z=[137,164,184][j],x=(role===0?23:-12)-j*3;
    mesh.strand([[x-72,y+14,z-43,2],[x-47,y+7,z-7,5],[x-16,y+1,z+4,6],[x+24,y,z+5,5],[x+57,y+8,z-16,4],[x+84,y+13,z-48,1]],0x684d2e,6,chest);
    mesh.strand([[x-2,y,z-15,4],[x-2,y,z+8,8],[x-2,y,z+14,6],[x-2,y,z+15,.3]],0xa0854c,9,chest);
  }
}

// Claws are bound to the distal phalanges. Twenty instances in a late
// wave still need only one extra skinned draw per character for both hands.
export function shroudAndTalons(T,rig,skin,rng,role){
  const claws=carve(T,rng);
  for(const side of ['l','r']){
    const sign=side==='l'?1:-1;
    const hand=rig.restPoint('hand_'+side);
    const palm=rig.restPoint('middle_01_'+side).sub(hand).cross(
      rig.restPoint('index_01_'+side).sub(rig.restPoint('pinky_01_'+side))).normalize().multiplyScalar(sign);
    for(const f of ['index','middle','ring','pinky','thumb']){
      const n=f+'_03_'+side,bone=skin.skeleton.bones.indexOf(rig.joint(n));
      const at=rig.restPoint(n),d=at.clone().sub(rig.restPoint(f+'_02_'+side)).normalize();
      const l=f==='thumb'?44:f==='middle'?76:51+rng()*16;
      function point(t,c,w,col){
        const p=at.clone().multiplyScalar(1000).addScaledVector(d,l*t).addScaledVector(palm,c);
        return [p.x,p.y,p.z,w,w*.75,col];
      }
      claws.strand([point(-.19,0,1.5,root),point(.03,-1,7,root),point(.3,-3,6,0x211c1a),
        point(.66,1,4,0x645747),point(.87,7,2,0xa18c6c),point(1,19,.12,ivory)],root,7,bone);
    }
  }
  shroud(claws,rig,skin,role,rng);
  return claws.finish();
}
