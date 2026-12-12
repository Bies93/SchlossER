import {wildlifeModels} from './wildlife-model.js';
import {animateWildlife} from './wildlife-motion.js';
import {randomSource} from './surface-detail.js';
import {festivalClear} from './festival-layout.js';
import {distanceToPerimeter} from './world-layout.js';
import {monumentClear} from './park-monuments.js';

const deer=[[-11,-131],[-15,-128],[26,-171],[-30,-201],[9,-230]];
const hares=[[-9,-109],[11,-140],[-45,-151],[52,-165],[-23,-183],[17,-198],[-46,-216],[32,-227],[-23,-235],[2,-245]];
const angle=d=>Math.atan2(Math.sin(d),Math.cos(d));
const approach=(a,b,k)=>a+Math.max(-k,Math.min(k,b-a));
function shade(T,root,hare){
  const g=new T.PlaneGeometry(hare?.46:1.04,hare?.72:1.57);g.rotateX(-Math.PI/2);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{strength:{value:.44}},
    vertexShader:'varying vec2 v;void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float strength;void main(){float a=1.-smoothstep(.0,1.,dot(v,v));gl_FragColor=vec4(.019,.012,.007,a*a*strength);}'});
  const shadow=new T.Mesh(g,m);root.add(shadow);return shadow;
}

export function parkWildlife(T,parent,world,height,habitat){
  const root=new T.Group();root.name='Ostgarten · Wildwechsel';root.visible=false;root.userData.noSceneQuery=true;parent.add(root);
  const create=wildlifeModels(T),rng=randomSource(38461),animals=[],bag={deer:0,hares:0};
  const tint=[0xfff1de,0xeed4b9,0xdac6ae,0xfffcf4,0xe6d5bd];
  let notify,sound;
  function clear(x,z){
    return z< -97&&z> -249&&x> -71&&x<69&&!festivalClear(x,z,2)&&
      !monumentClear(x,z,.65)&&!habitat(x,z,.74)&&!world.blocked(x,z,0);
  }
  for(const hare of [false,true])for(const [i,[X,Z]] of (hare?hares:deer).entries()){
    let x=X,z=Z;
    for(let n=1;n<500;n++){
      if(clear(x,z)&&distanceToPerimeter(x,z)>2&&animals.every(a=>(a.x-x)**2+(a.z-z)**2>3))break;
      x=X+.37*Math.sqrt(n)*Math.cos(n*2.4);z=Z+.37*Math.sqrt(n)*Math.sin(n*2.4);
    }
    const rig=create(hare,!hare&&(i===0||i===3),tint[i%tint.length]);
    root.add(rig.mesh);
    const yaw=rng()*4-2;
    const a={id:(hare?'hare':'roe')+i,hare,rig,shadow:shade(T,root,hare),x,z,homeX:x,homeZ:z,yaw,
      heading:yaw,age:0,seed:rng()*6.28,ground:height(x,z),scale:.925+rng()*.16,flank:i%2?-1:1,
      alive:true,down:0,step:rng(),speed:0,desired:0,look:0,alert:0,alarm:0,graze:rng(),state:'feed',
      decision:rng()*4,rethink:0,clock:0,near:false};
    animals.push(a);animateWildlife(a);
  }
  const owns=n=>animals.includes(n);
  function startle(p,radius){
    for(const a of animals){
      if(!a.alive||(p.x-a.x)**2+(p.z-a.z)**2>radius*radius)continue;
      a.alarm=Math.max(a.alarm,2.4+rng()*1.7);a.rethink=0;
    }
  }
  function steer(a,p){
    const flight=a.state==='flee';
    const base=flight?Math.atan2(a.x-p.x,a.z-p.z):Math.hypot(a.homeX-a.x,a.homeZ-a.z)>9?
      Math.atan2(a.homeX-a.x,a.homeZ-a.z):a.yaw+(rng()-.5)*2.1;
    const aim=base+(rng()-.5)*(a.hare?1.04:.46);
    let best=-Infinity;
    for(let k=0;k<11;k++){
      const dir=aim+(k%2?1:-1)*Math.ceil(k/2)*.61,s=Math.sin(dir),c=Math.cos(dir);
      let dist=0;
      for(let j=1;j<=9;j++){
        const d=j*(flight?.64:.42),x=a.x+s*d,z=a.z+c*d;
        if(!clear(x,z)||animals.some(b=>a!==b&&b.alive&&(b.x-x)**2+(b.z-z)**2<.68))break;
        dist=d;
      }
      const score=dist-.39*Math.abs(angle(dir-a.yaw))-.38*k;
      if(score>best){a.heading=dir;best=score;}
      if(k===0&&dist>=(flight?5.7:3.7))break;
    }
    a.rethink=flight?.37+rng()*.15:1.3+rng()*.5;
  }
  function advance(a,dt,p,distance){
    a.age+=dt;
    if(!a.alive)return;
    a.alarm=Math.max(0,a.alarm-dt);a.rethink-=dt;a.decision-=dt;
    const previous=a.state;
    if(distance<(a.hare?5.2:7.8))a.alarm=Math.max(a.alarm,1.3);
    if(a.alarm>0)a.state='flee';
    else if(previous==='flee'||distance<(a.hare?9.8:15)){
      a.state='listen';a.decision=1.1;
    }else if(a.decision<=0){
      a.state=previous==='walk'?'feed':rng()<.74?'walk':'listen';
      a.decision=a.state==='walk'?2+rng()*3:2.1+rng()*6.4;
    }
    const flee=a.state==='flee',moving=flee||a.state==='walk';
    if(flee&&previous!=='flee'){
      sound?.(a.hare?'grass':'dash',a);
      if(!a.hare)for(const peer of animals)if(peer!==a&&!peer.hare&&peer.alive&&Math.hypot(a.x-peer.x,a.z-peer.z)<7)
        peer.alarm=Math.max(peer.alarm,1.75);
    }
    a.alert=approach(a.alert,a.state==='listen'||flee?1:0,dt*4);
    a.graze=approach(a.graze,a.state==='feed'?1:0,dt*(moving?4:1.25));
    if(moving&&(a.rethink<=0||previous!==a.state))steer(a,p);
    const facing=Math.atan2(p.x-a.x,p.z-a.z);
    const goal=moving?a.heading:a.state==='listen'?facing:a.yaw;
    const turn=angle(goal-a.yaw);
    a.yaw+=approach(0,turn,dt*(moving?(a.hare?6.8:4.7):.66));
    a.look=approach(a.look,a.state==='listen'?Math.max(-1,Math.min(1,turn)):0,dt*3);
    a.desired=(flee?(a.hare?5.3:6.25):moving?(a.hare?.88:1.03):0)*Math.max(0,Math.cos(turn*.82));
    a.speed=approach(a.speed,a.desired,dt*(flee?9.5:5.7));
    const last=a.step;
    if(a.speed>.01||a.hare&&last%1<.63){
      const rate=a.hare?1.78+a.speed*.48:Math.min(3.21,a.speed/(.72+.202*a.speed));
      a.step+=dt*rate;
    }
    if(a.speed<.01)return;
    const stride=a.speed*dt*(a.hare?(a.step%1<.61?1.58:.094):1);
    const dx=Math.sin(a.yaw),dz=Math.cos(a.yaw),lead=stride+(a.hare?.27:.62);
    const x=a.x+dx*stride,z=a.z+dz*stride;
    if(clear(x,z)&&clear(a.x+dx*lead,a.z+dz*lead)&&
       !animals.some(b=>b!==a&&b.alive&&(x-b.x)**2+(z-b.z)**2<(a.hare&&b.hare?.17:.67))){
      a.x=x;a.z=z;a.ground=height(x,z);
    }else{a.speed=0;a.rethink=0;}
    if(!a.hare&&distance<14&&Math.floor(last*2)!==Math.floor(a.step*2))sound?.('hoof',a);
  }
  function update(dt,p,surface){
    if(bag.deer||bag.hares)for(const a of animals)if(!a.alive&&a.down<38)a.down+=dt;
    root.visible=surface&&p.z< -24;
    if(!root.visible)return false;
    let active=false;
    for(const a of animals){
      const dist=Math.hypot(p.x-a.x,p.z-a.z);
      const visible=dist<(a.hare?54:79)&&a.down<38;
      a.rig.mesh.visible=a.shadow.visible=visible;
      if(!visible)continue;
      if(a.down>1&&a.down<35&&a.resting)continue;
      a.clock+=dt;
      if(a.clock<(dist>38?1/9:dist>21?1/17:0))continue;
      if(a.down>1)a.resting=true;
      active=true;
      while(a.clock>1e-6){
        const t=Math.min(a.clock,.036);advance(a,t,p,dist);a.clock-=t;
      }
      a.near=dist<(a.hare?10:17)+(a.near?2:0);
      a.rig.detail(a.near);animateWildlife(a);
    }
    return active;
  }
  // Test the current pose only after the cheap bounding sphere. The shared
  // resolver compares this with the other actors and the static world.
  const caster=new T.Raycaster(),hits=[],bounds=new T.Sphere();
  function nearest(ray,limit){
    if(!root.visible)return null;
    let best=null;caster.ray.copy(ray);
    for(const a of animals){
      const mesh=a.rig.mesh;
      if(!a.alive||!mesh.visible)continue;
      bounds.center.set(a.x,a.ground+a.rig.H*a.scale,a.z);bounds.radius=(a.hare?.57:1.43)*a.scale;
      if(!ray.intersectsSphere(bounds)||bounds.center.distanceToSquared(ray.origin)>(limit+bounds.radius)**2)continue;
      mesh.updateMatrixWorld(true);
      hits.length=0;caster.far=limit;mesh.raycast(caster,hits);
      for(const h of hits)if(h.distance<limit){
        limit=h.distance;best={actor:a,distance:limit,point:h.point,head:false,region:'wildlife'};
      }
    }
    return best;
  }
  function damage(a){
    if(!a.alive)return false;
    a.alive=false;a.down=.001;a.alert=0;
    startle(a,14);sound?.('grass',a);
    bag[a.hare?'hares':'deer']++;
    const done=bag.deer===deer.length&&bag.hares===hares.length;
    notify?.((done?'Jagd abgeschlossen':a.rig.mesh.name)+' · Rehe '+bag.deer+'/'+deer.length+' · Hasen '+bag.hares+'/'+hares.length);
    return true;
  }
  return {animals,bag,update,nearest,owns,damage,startle,bind(info,cue){notify=info;sound=cue;}};
}
