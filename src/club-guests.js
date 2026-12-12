import {createHuman,humansAvailable} from './human-character.js';

const cast=[
  ['clubAda','Ada · Nachtprogramm',14.72,-12.45, .65],
  ['clubMira','Mira · Disco-Finger',17.90,-12.78,-.50],
  ['clubNiko','Niko · Seitenschritt',15.42,-9.68,.47],
  ['clubSami','Sami · Shuffle',18.92,-10.93,-.82],
  ['clubVeit','Veit · Letzter Tanz',14.41,-8.02,2.30]
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function clubGuests(T,root,hit,floor,still){
  if(!humansAvailable(T))return ()=>{};
  const geo=new T.PlaneGeometry(1.11,1.07);geo.rotateX(-Math.PI/2);
  function contact(feet){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{feet:{value:feet}},
      vertexShader:'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q; uniform vec3 feet[2];
        float footprint(vec3 f){vec2 off=(q-f.xy)*vec2(11.,6.);return exp(-dot(off,off))*(1.-f.z*.71);}
        void main(){float a=.29*(1.-smoothstep(.045,.5,length(q)));
          a+=.68*max(footprint(feet[0]),footprint(feet[1]));
          gl_FragColor=vec4(.014,.011,.021,a);}`});
    const shadow=new T.Mesh(geo,m);shadow.renderOrder=3;shadow.userData.noSceneQuery=true;return shadow;
  }
  const group=new T.Group();group.name='Hopfenamt · Fünf Stammgäste';root.add(group);
  const guests=cast.map(([id,name,x,z,yaw],i)=>{
    const model=createHuman(T,id),feet=[new T.Vector3(),new T.Vector3()],shadow=contact(feet);model.actor.name=name;
    model.actor.position.set(x,model.groundedY(floor+.039),z);model.actor.rotation.y=yaw;
    shadow.position.set(x,floor+.055,z);shadow.rotation.y=yaw;
    group.add(model.actor,shadow);
    model.npcInfo.shadow=shadow;
    hit(x-.21,x+.21,z-.19,z+.19,model.alive);
    const activity=still?.24:1;model.dance(0,i*.713,i,0,activity,feet);
    return {model,feet,shadow,x,z,yaw,i,look:0,last:-Infinity,activity};
  });
  let elapsed=0,acc=0;
  return (dt,visitor,phase)=>{
    elapsed+=dt;acc+=dt;
    if(acc<1/(still?12:48))return;
    acc=0;
    const beat=phase??elapsed*(128*44100/2454261);
    for(const a of guests){
      if(!a.model.controllable())continue;
      const dx=visitor.x-a.x,dz=visitor.z-a.z,d=Math.hypot(dx,dz),
        off=Math.atan2(dx,dz)-a.yaw,angle=Math.atan2(Math.sin(off),Math.cos(off));
      if(d>8.5&&elapsed-a.last<.085)continue;
      const dtPose=Math.min(.115,elapsed-a.last);a.last=elapsed;
      const target=d<3.6&&Math.abs(angle)<.99?angle:0;
      a.look+=(target-a.look)*(1-Math.exp(-dtPose*5.5));
      const actor=a.model.actor;
      actor.rotation.y=a.yaw+a.look*.31+(!still?Math.sin((beat*.5+a.i)*Math.PI)*.13:0);
      a.shadow.rotation.y=actor.rotation.y;
      const pause=(elapsed+a.i*4.71)%24>21.1;
      a.activity+=((still||pause||d<.93?.24:1)-a.activity)*(1-Math.exp(-dtPose*3.7));
      a.model.dance(elapsed,beat+a.i*.713,a.i,clamp(a.look*.69,-.72,.72),a.activity,a.feet);
    }
  };
}
