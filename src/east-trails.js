import {carpentry} from './berg-props.js';
import {POND,shore,ROTUNDA,ROSES,eastReserve} from './east-plan.js';
import {REITER,RUECKERT,monumentClear} from './park-monuments.js';
import {DELPHIN,SCHREBER} from './park-plan.js';
import {randomSource} from './surface-detail.js';
import {insidePerimeter,distanceToPerimeter} from './world-layout.js';
import {festivalClear} from './festival-layout.js';
import {air,moonlight,rain} from './climate.js';

// Project the actual Catmull-Rom paths into a west-facing enamel field map.
function guide(T,network,x,z){
  const c=document.createElement('canvas');c.width=1024;c.height=768;
  const g=c.getContext('2d'),green='#1d3b36',ivory='#ffedc5',gold='#e3bd78';
  g.fillStyle=green;g.fillRect(0,0,1024,768);
  for(const d of [10,17]){g.lineWidth=d===10?4:1;g.strokeStyle=gold;g.strokeRect(d,d,1024-2*d,768-2*d);}
  const label=(title,X,Y,font,color=ivory)=>{g.fillStyle=color;g.font=font;g.fillText(title,X,Y);};
  label('SCHLOSSGARTEN',53,85,'bold 54px Georgia');
  label('O S T G A R T E N',700,81,'bold 28px Georgia',gold);
  g.save();g.beginPath();g.rect(53,115,581,599);g.clip();
  g.fillStyle='#748955';g.fillRect(53,115,581,599);
  const X=u=>344+3.68*u,Y=v=>105+(v+257)*3.68;
  g.lineJoin=g.lineCap='round';g.strokeStyle='#e8d8ae';
  for(const p of network.paths){
    g.beginPath();g.lineWidth=p.width*3.1;
    for(const v of p.vertices)g.lineTo(X(v.x),Y(v.z));
    g.stroke();
  }
  g.beginPath();
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40,u=Math.cos(a)*POND.rx,v=Math.sin(a)*POND.rz;
    const r=2-shore(POND.x+u,POND.z+v);
    g.lineTo(X(POND.x+u*r),Y(POND.z+v*r));
  }
  g.fillStyle='#468798';g.fill();
  g.restore();
  const dot=(u,v,r,color)=>{
    g.beginPath();g.arc(u,v,r,0,Math.PI*2);g.fillStyle=color;g.fill();
    g.lineWidth=2;g.strokeStyle=ivory;g.stroke();
  };
  const labels=[['Schrebersäule',SCHREBER],['Rückert-Brunnen',RUECKERT],['Rosenlaube',ROSES],['Reiterdenkmal',REITER],
    ['Seerosenbucht',[POND.x,POND.z]],['Delphin-Brünnlein',DELPHIN],['Belvedere',ROTUNDA]];
  for(const [i,[name,[u,v]]] of labels.entries()){
    const y=158+52*i;
    dot(X(u),Y(v),17,green);dot(680,y,17,green);
    g.textAlign='center';
    for(const [U,V] of [[X(u),Y(v)],[680,y]])label(String(i+1),U,V+9,'bold 25px Georgia');
    g.textAlign='left';label(name,709,y+9,'bold 27px Georgia');
  }
  dot(X(x),Y(z),12,'#b83229');dot(680,553,12,'#b83229');
  label('Ihr Standort',709,563,'bold 28px Georgia',gold);
  label('WILDWECHSEL',662,646,'bold 24px Georgia',gold);
  label('Rehe und Feldhasen',662,690,'26px Georgia');
  const map=new T.CanvasTexture(c);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(1.42,1.065),new T.MeshStandardMaterial({map,roughness:.48,emissiveMap:map,emissive:0x58544e,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
}

export function trailDetails(T,area,m,world,height,network,sites,flora){
  for(const [x,z] of [[-4.28,-103.01],[-12.98,-164],[38,-185.7]]){
    const g=area('Wanderkarte · Ostgarten',[x,z],49),k=carpentry(T,g,m),y=height(x,z);
    const board=guide(T,network,x,z);
    for(const s of [-1,1]){
      const u=x+s*.837;
      k.box('iron',u,y+1,z,.103,2.18,.103);k.box('stone',u,y+.155,z,.255,.43,.255);
      k.oval('brass',u,y+2.106,z,.071,.104,.071);
      for(const h of [.84,1.897])k.box('brass',u,y+h,z,.13,.048,.134);
      const sign=s>0?board:board.clone();sign.position.set(x,y+1.359,z+s*.068);sign.rotation.y=s<0?Math.PI:0;g.add(sign);
    }
    k.box('cedar',x,y+1.359,z,1.66,1.18,.116);
    k.box('copper',x,y+2.02,z,1.97,.087,.38);
    for(const h of [.777,1.937])k.box('brass',x,y+h,z,1.56,.025,.14);
    world.box(x-.911,z-.099,x+.911,z+.099);k.flush('Emaillierter Gartenplan');
  }
  // Small-scale habitats sit on root-free soil, away from lawns around
  // events, entrances, monuments and the walkable path network.
  const rand=randomSource(934461),occupied=[];
  for(const {x:X,z:Z,h,backdrop} of sites){
    if(backdrop||Z> -112||rand()>.21||occupied.length>=19)continue;
    const x=X+1.68,z=Z+1.39;
    if(!insidePerimeter(x,z)||distanceToPerimeter(x,z)<2||network.edge(x,z)<1.64||world.blocked(x,z)||
       festivalClear(x,z,2)||monumentClear(x,z,2)||eastReserve(x,z,2)||
       occupied.some(([u,v])=>(x-u)**2+(z-v)**2<128))continue;
    occupied.push([x,z]);
    const y=height(x,z),g=area('Waldboden · Totholz und Baumpilze',[x,z],42),k=carpentry(T,g,m);
    const r=.161+rand()*.16,t=.29+rand()*.19;
    k.profile('bark',x,y,z,[[r*1.6,-.08],[r*1.42,.046],[r*1.04,t*.64],[r,t]],{segments:13});
    k.cyl('cedar',x,y+t-.018,z,r,.038);
    for(let i=0;i<3;i++)k.cyl(i%2?'cedar':'oak',x+.014,y+t+.002+i*.001,z,r*(.83-.24*i),.004);
    for(let i=0;i<7;i++){
      const a=i*2.4,u=Math.sin(a),v=Math.cos(a);
      k.tube('bark',[[x+u*r*.84,y+t*.65,z+v*r*.84],[x+u*1.38*r,y+.085,z+v*r*1.38],[x+u*r*2.51,y-.025,z+v*r*2.51]],.056,4,5);
      const X=x+u*.72,Z=z+v*.72;
      flora.add(i%3?'tuft':'fern',X,height(X,Z),Z,.98,0x538336,a);
    }
    for(let i=0;i<6;i++){
      const a=i*.48,u=x+Math.sin(a)*r*1.14,v=z+Math.cos(a)*r*1.14;
      const s=.053+rand()*.065;
      k.profile(i%2?'clay':'oak',u,y+.118+i*.039,v,[[0,-.013],[s,-.009],[s,.008],[s*.65,.024],[0,.029]],{segments:9});
    }
    if(h>15.5){
      const u=x-.94,v=z+.42;
      k.box('cedar',u,y+.887,v,.066,1.92,.066);
      k.box('oak',u,y+1.898,v,.284,.395,.243);
      k.cyl('iron',u,y+1.952,v+.122,.048,.014,Math.PI*.5);
      k.cyl('cedar',u,y+1.862,v+.167,.009,.106,Math.PI*.5);
      k.round('copper',u,y+2.111,v,.39,.044,.39,.007,.21);
      world.circle(u,v,.054);
    }
    world.circle(x,z,r);k.flush('Unterholz');
  }
}

// A single draw for small tortoiseshells visiting the flowers. Fold the
// paired wings about the body axis while each insect circles its patch.
export function butterflies(T,parent){
  const pos=[],tint=[];
  for(const s of [-1,1])for(const j of [0,1]){
    const z=j?.002:-.014,r=j?.036:.024;
    for(let i=0;i<12;i++){
      const point=a=>[s*(r*.69+Math.sin(a)*r*.69),0,z+(j?.022:.014)*Math.cos(a)];
      pos.push(s*r*.58,0,z,...point(i*Math.PI/6),...point((i+1)*Math.PI/6));
      tint.push(1,.48,.12,.17,.07,.034,i%3?.18:.88,i%3?.08:.72,.055);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=s=>{
    s.uniforms.flutter=air;
    s.vertexShader='uniform float flutter;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 hub=instanceMatrix[3].xyz;
      float t=flutter+hub.z*2.75;
      float a=.34+sin(t*37.)*.77;
      transformed.y+=abs(position.x)*sin(a);
      transformed.x*=cos(a);
      transformed.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*transformed.xz;
      transformed+=vec3(cos(t)*.67,.17*sin(2.83*t)+.104*sin(t*4.11),sin(t)*.56);
    `);
  };
  const locations=[[-35,-122],[-37,-139],[-36,-127],[-10,-161],[-2,-233],[-9,-222],[45,-196],[47,-207],
    [64,-209],[53,-188],[-19,-103],[17,-119],[-4,-204],[-12,-208],[-31,-158],[21,-188]];
  const mesh=new T.InstancedMesh(geo,mat,locations.length),pose=new T.Matrix4();
  mesh.name='Kleiner Fuchs · Blütenbesuch';mesh.userData.noSceneQuery=true;parent.add(mesh);
  locations.forEach(([x,z],i)=>mesh.setMatrixAt(i,pose.makeTranslation(x,.69+(i%4)*.134,z)));
  mesh.computeBoundingSphere();mesh.boundingSphere.radius+=1.2;
  return p=>{mesh.visible=rain.value<.28&&moonlight.value<.5&&p.z< -82;};
}
