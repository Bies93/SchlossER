import {randomSource} from './surface-detail.js';
import {insidePerimeter} from './world-layout.js';
import {hitZoneQuery} from './npc-hit-zones.js';
import {planCollapse} from './npc-collapse.js';
import {ghoulCostumes} from './ghoul-costume.js';
import {ghoulSupplies} from './ghoul-supplies.js';
import {survivalWave,survivalEnemy} from './ghoul-survival.js';

export const GHOUL_COUNT=5;
const anchors=[[-11.8,-30.2],[16.1,-33.6],[-24.7,-53.4],[22.5,-61.7],[31.0,-83.4]];
const MINX=-70,MAXX=70,MINZ=-249,MAXZ=-18.7,CELL=2.35;
const W=Math.floor((MAXX-MINX)/CELL)+1,H=Math.floor((MAXZ-MINZ)/CELL)+1;
const here=(x,z)=>x>=MINX&&x<=MAXX&&z>=MINZ&&z<=MAXZ;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
const ease=x=>{const f=clamp(x,0,1);return f*f*(3-2*f);};
// The pose peaks on the same tick as the existing contact check. Leave
// time to read the wind-up, then follow through and recover separately.
export function ghoulSwing(age,windup){
  const u=age/windup;
  if(u<.55)return -ease(u/.55);
  if(u<1)return 2*ease((u-.55)/.45)-1;
  return 1-ease((age-windup-.025)/.235);
}
const angular=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Small cached route grid on the game collision surface. A clear local line
// needs no search; routes are recomputed only on a staggered timer.
function gardenRoutes(world){
  const free=new Uint8Array(W*H),cost=new Float32Array(W*H),prev=new Int32Array(W*H),done=new Uint8Array(W*H);
  const cell=(x,z)=>clamp(Math.round((z-MINZ)/CELL),0,H-1)*W+clamp(Math.round((x-MINX)/CELL),0,W-1);
  const center=i=>[MINX+(i%W)*CELL,MINZ+Math.floor(i/W)*CELL];
  function usable(x,z){return here(x,z)&&insidePerimeter(x,z)&&!world.blocked(x,z)}
  function clear(ax,az,bx,bz){
    const d=Math.hypot(bx-ax,bz-az),steps=Math.max(1,Math.ceil(d/.57));
    for(let i=1;i<=steps;i++){
      const t=i/steps;
      if(!usable(mix(ax,bx,t),mix(az,bz,t)))return false;
    }return true;
  }
  function ok(i){
    if(!free[i])free[i]=usable(...center(i))?1:2;
    return free[i]===1;
  }
  function closest(x,z){
    const mid=cell(x,z),col=mid%W,row=Math.floor(mid/W);
    let best=-1,min=Infinity;
    for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
      const xx=col+k,zz=row+j,n=zz*W+xx;
      if(xx<0||xx>=W||zz<0||zz>=H||!ok(n))continue;
      const end=center(n),r=Math.hypot(end[0]-x,end[1]-z);
      if(r<min&&clear(x,z,...end)){min=r;best=n}
    }
    return best;
  }
  function route(ax,az,bx,bz){
    if(clear(ax,az,bx,bz))return [[bx,bz]];
    const start=closest(ax,az),end=closest(bx,bz);
    if(start<0||end<0)return [];
    const [goalX,goalZ]=center(end);
    const score=i=>{const [x,z]=center(i);return cost[i]+Math.hypot(x-goalX,z-goalZ)};
    prev.fill(-1);done.fill(0);cost.fill(Infinity);cost[start]=0;
    const open=[start];let budget=0;
    while(open.length&&budget++<510){
      let at=0,val=Infinity;
      for(let i=0;i<open.length;i++){const v=score(open[i]);if(v<val){val=v;at=i}}
      const id=open.splice(at,1)[0];
      if(done[id])continue;done[id]=1;
      if(id===end){
        const out=[];let k=id;
        while(k>=0){out.push(center(k));k=prev[k]}
        out.reverse();out.push([bx,bz]);
        while(out.length>1&&clear(ax,az,...out[1]))out.shift();
        return out;
      }
      const x=id%W,z=Math.floor(id/W);
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1]]){
        const u=x+dx,v=z+dz,n=v*W+u;
        if(u<0||u>=W||v<0||v>=H||done[n]||!ok(n))continue;
        const travel=cost[id]+CELL*(dx&&dz?Math.SQRT2:1);
        if(travel>=cost[n]||!clear(...center(id),...center(n)))continue;
        cost[n]=travel;prev[n]=id;open.push(n);
      }
    }
    return [];
  }
  return {clear,route,usable};
}

export function ghoulRound(T,scene,world,floorHeight,notify,voice=()=>{},{hurt=()=>{},hud=()=>{}}={}){
  const nav=gardenRoutes(world),root=new T.Group();root.name='Schlossgarten · Ghoule';root.userData.noSceneQuery=true;scene.add(root);
  const rng=randomSource(238019),V=(a,b,c)=>new T.Vector3(a,b,c),point=V(0,0,0),motionStep={x:0,y:0,z:0};
  const trace=hitZoneQuery(T),zone={};
  const dust=new T.SphereGeometry(1,6,4);
  const groundGeometry=new T.PlaneGeometry(1,1);groundGeometry.rotateX(-Math.PI/2);
  const shadowMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{},
    vertexShader:'varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){float v=1.-smoothstep(.02,.49,length(q));gl_FragColor=vec4(.025,.026,.024,v*.30);}'
  });
  const pool=[];
  let state='idle',clock=0,cueClock=0,last=null,standing=0,cooldown=0,pulseSerial=0,level=0,total=0,nextAt=0,warmAt=0,paused=false,
    makeRig,supply,snapshot='';
  const inside=(p)=>p.y>-.64&&here(p.x,p.z)&&insidePerimeter(p.x,p.z);
  function report(){
    const timer=Math.max(0,Math.ceil(nextAt-cueClock)),code=[state,level,standing,total,timer,paused].join(':');
    if(code===snapshot)return;snapshot=code;
    hud({phase:state,level,standing,total,timer,paused});
  }
  function allocate(count){
    makeRig??=ghoulCostumes(T);supply??=ghoulSupplies(T,root,world,floorHeight);
    for(let i=pool.length;i<count;i++){
      const rig=makeRig(i),shadow=new T.Mesh(groundGeometry,shadowMat);
      shadow.name='Ghoul · Bodenkontakt';shadow.scale.set(1.04,1,1.03);shadow.renderOrder=1;
      rig.shadow(false);rig.actor.visible=shadow.visible=false;root.add(rig.actor,shadow);
      const sparks=new T.InstancedMesh(dust,new T.MeshBasicMaterial({color:0x9bad5b,transparent:true,
        opacity:.62,depthWrite:false}),11);
      sparks.frustumCulled=false;sparks.visible=false;sparks.renderOrder=3;
      root.add(sparks);
      pool.push({rig,shadow,sparks,id:i,origin:[0,0],sparkOrigin:V(0,0,0),health:0,alive:false,alert:false,mode:'reserve',phase:rng(),
        motion:0,v:0,flinch:0,tAttack:-1,lastAttack:-7,vanished:false,cached:null,path:[],planAt:0,
        gait:.96+rng()*.09,seed:rng()*TAU,birth:0,poseAt:0});
    }
  }
  function safeAnchor(x,z,p,taken){
    for(let i=0;i<193;i++){
      const a=i*2.39996,r=i===0?0:.755*Math.sqrt(i);
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
      if(Math.hypot(p.x-u,p.z-v)<7.3||!nav.usable(u,v)||taken.some(t=>Math.hypot(t[0]-u,t[1]-v)<3.7))continue;
      return [u,v];
    }
    return null;
  }
  function wave(p){
    const next=level+1,w=survivalWave(next);
    const starts=[];
    for(let i=0;i<w.total;i++){
      const a=i*2.39996323+next*1.263,r=16+i%4*3.2;
      const q=safeAnchor(clamp(p.x+Math.cos(a)*r,MINX+1,MAXX-1),clamp(p.z+Math.sin(a)*r,MINZ+1,MAXZ-1),p,starts)
        ??safeAnchor(...anchors[i%anchors.length],p,starts);
      if(!q)return false;
      starts.push(q);
    }
    allocate(w.total);level=next;
    state='running';total=standing=starts.length;cooldown=clock+.65;nextAt=cueClock;
    for(const [i,g] of pool.entries()){
      if(i>=total){g.health=0;g.alive=false;g.mode='reserve';g.rig.actor.visible=g.shadow.visible=g.sparks.visible=false;continue;}
      const [x,z]=starts[i];
      g.stats=survivalEnemy(level,i);g.origin=[x,z];g.health=g.stats.health;g.alive=true;g.alert=true;g.mode='emerge';g.motion=g.v=g.flinch=0;
      g.lead=i%2?1:-1;g.planAt=clock+i*.11;g.birth=clock+i*.15;g.vanished=false;g.direct=false;g.poseAt=0;
      g.nextVoice=clock+1.9+i*.54;
      g.tAttack=-1;g.lastAttack=clock-6;g.attackDone=false;g.cached=null;g.impact=null;g.path.length=0;
      const o=g.rig.actor;g.rig.resetGhoulPose();
      o.scale.setScalar(g.gait*g.stats.scale);o.position.set(x,g.rig.groundedY(floorHeight(x,z)),z);o.rotation.y=Math.atan2(p.x-x,p.z-z);
      o.visible=false;g.shadow.visible=false;g.sparks.visible=false;
      g.rig.pose(clock,g.phase,0,0,0,0,g.seed,0,0,0,g.stats.kind,g.lead,1);
    }
    notify(`Welle ${level} · ${w.title}`,'start');voice('wave',p);report();
    return true;
  }
  function begin(p){
    if(!inside(p)||state!=='idle')return false;
    allocate(GHOUL_COUNT);supply.reset();state='ready';nextAt=cueClock+3.1;report();return true;
  }
  function nearest(ray,limit,radius=0){
    if(state!=='running')return null;
    let best=limit,candidate=null;
    for(const g of pool){
      if(g.health<=0||g.mode==='emerge'||!g.rig.actor.visible)continue;
      const a=g.rig.actor.position;
      if((ray.origin.x-a.x)**2+(ray.origin.z-a.z)**2>(limit+1.4)**2)continue;
      if(trace(g.cached??=g.rig.hitShapes(),ray,best,zone,radius)&&zone.distance<best){
        best=zone.distance;candidate={actor:g,distance:best,point:ray.at(best,point).clone(),head:zone.head};
        if(radius)candidate.core=zone.core.clone();
      }
    }
    return candidate;
  }
  function damage(g,n,color,impactPoint,incoming){
    if(state!=='running'||g.health<=0||g.mode==='emerge'||!Number.isFinite(n)||n<=0)return false;
    g.health=Math.max(0,g.health-n);g.alert=true;g.flinch=.26;g.planAt=clock;
    voice(g.health===0?'down':'hit',g.rig.actor.position,g.stats.kind);
    g.sparks.material.color.setHex(color);g.impact=clock;g.serial=++pulseSerial;
    if(impactPoint)g.sparkOrigin.copy(impactPoint);
    else {g.sparkOrigin.copy(g.rig.actor.position);g.sparkOrigin.y+=1.18}
    if(g.health===0){
      standing--;g.alive=false;g.mode='down';g.tAttack=-1;g.v=0;g.dropped=false;
      g.rig.reaction(g.sparkOrigin,planCollapse(g.rig.actor,g.sparkOrigin,incoming,world,floorHeight),incoming);
      if(standing===0){
        state='break';nextAt=cueClock+survivalWave(level).breakTime;warmAt=cueClock+.38;
        supply.refill(level);notify(`Welle ${level} geschafft · Nachschub sichern`,'won');voice('clear',g.rig.actor.position);
      }
      report();
    }else if(g.tAttack>=0){
      g.tAttack=-1;g.lastAttack=clock-.18;
    }
    return true;
  }
  const o=new T.Object3D();
  function effect(g){
    if(g.impact==null){g.sparks.visible=false;return false}
    const a=g.sparkOrigin,age=clock-g.impact,duration=g.health<=0?.69:.24;
    g.sparks.visible=age>=0&&age<duration;
    if(!g.sparks.visible)return false;
    const k=age/duration;
    for(let i=0;i<g.sparks.count;i++){
      const t=i*2.399+g.serial*.43,d=(.111+i*.012)+(g.health<=0?.58:.26)*k;
      o.position.set(a.x+Math.cos(t)*d,a.y+.28*k+Math.sin(i*2.6)*.16,
        a.z+Math.sin(t)*d);
      o.scale.setScalar((.017+i%3*.007)*(1-k*.83));o.updateMatrix();g.sparks.setMatrixAt(i,o.matrix);
    }
    g.sparks.material.opacity=(1-k)*.71;g.sparks.instanceMatrix.needsUpdate=true;
    return true;
  }
  function stop(){last=null}
  function tick(time,p,eligible=true){
    const elapsed=last===null?0:Math.max(0,(time-last)/1000);
    const dt=Math.min(.082,elapsed);last=time;clock+=dt;
    if(!pool.length)return false;
    const tracking=eligible&&inside(p);paused=!tracking&&state!=='idle';
    // HUD seconds remain close to wall time on slower GPUs, without jumping
    // through an entire break after a hidden browser tab resumes.
    if(tracking)cueClock+=Math.min(elapsed,1);
    if(state==='break'&&cueClock>=warmAt&&pool.length<survivalWave(level+1).total){
      allocate(pool.length+1);warmAt=cueClock+.20;
    }
    if(tracking&&(state==='ready'||state==='break')&&cueClock>=nextAt&&!wave(p))nextAt=cueClock+1;
    const motionState=state==='running',nearPlayer=g=>Math.hypot(g.rig.actor.position.x-p.x,g.rig.actor.position.z-p.z);
    let dirty=false;
    let reroutes=1;
    for(const g of pool){
      g.cached=null;
      const a=g.rig.actor,at=a.position;
      if(g.mode==='reserve')continue;
      if(g.mode==='emerge'){
        if(!motionState||!tracking||clock<g.birth)continue;
        const t=clamp((clock-g.birth)/.54,0,1);
        a.visible=true;g.shadow.visible=true;
        g.rig.pose(clock,g.phase,0,0,0,0,g.seed,0,0,0,g.stats.kind,g.lead,1-ease(t));
        if(t>=1)g.mode='roam';
        g.shadow.position.copy(at);g.shadow.position.y+=.012-g.rig.groundedY(0);dirty=true;continue;
      }
      if(g.mode==='down'){
        if(g.vanished)continue;
        dirty=g.rig.reactionTick(dt,a.visible)||dirty;
        a.visible=true;g.shadow.visible=false;g.vanished=!g.rig.isReacting();
        if(!g.dropped&&(g.vanished||clock-g.impact>.64)){g.dropped=true;supply.drop(at,level,g.id);}
        effect(g);dirty=true;continue;
      }
      if(!motionState){if(a.visible){a.visible=g.shadow.visible=g.sparks.visible=false;dirty=true}continue}
      if(!tracking)continue;
      const distance=nearPlayer(g),previousX=at.x,previousZ=at.z;
      if(distance>113&&!g.alert)continue; // no idle animation far from the current walk
      a.visible=g.shadow.visible=distance<77;
      if(tracking&&distance<32)g.alert=true;
      if(distance<21&&clock>=g.nextVoice){
        voice('idle',at,g.stats.kind);g.nextVoice=clock+8+rng()*5.1;
      }
      const chase=tracking&&g.alert,
        goalX=chase?p.x:g.origin[0]+Math.sin(clock*.39+g.seed)*1.57,
        goalZ=chase?p.z:g.origin[1]+Math.sin(clock*.23+g.seed+1.2)*1.82;
      let attack=0,go=chase?g.stats.speed*(.96+g.seed*.016):.57;
      const clearBite=chase&&distance<1.74&&Math.abs(p.y-at.y)<.62&&nav.clear(at.x,at.z,p.x,p.z);
      if(g.tAttack<0&&clearBite&&clock-g.lastAttack>g.stats.recover&&g.flinch<=0){
        g.tAttack=clock;g.attackDone=false;g.lead=-g.lead;
        voice('attack',at,g.stats.kind);
      }
      if(g.tAttack>=0){
        const age=clock-g.tAttack;
        attack=ghoulSwing(age,g.stats.windup);
        go=0;
        if(age>=g.stats.windup&&!g.attackDone){
          g.attackDone=true;
          if(clearBite&&clock>=cooldown){
            cooldown=clock+.62;hurt(g.stats.damage,at);
          }
        }
        if(age>g.stats.windup+.26){g.lastAttack=clock;g.tAttack=-1}
      }else if(clearBite)go=0;
      if(distance<1.02)go=0;
      if(g.flinch>0){g.flinch=Math.max(0,g.flinch-dt);go*=.29}
      g.v+=(go-g.v)*(1-Math.exp(-dt*9));
      if(!chase)g.direct=false;
      if(clock>=g.planAt){
        g.direct=chase&&nav.clear(at.x,at.z,goalX,goalZ);
        if(g.direct){g.path.length=0;g.planAt=clock+.62+g.id*.045;}
        else if(reroutes>0){reroutes--;g.path=nav.route(at.x,at.z,goalX,goalZ);g.planAt=clock+1.13+g.id*.053;}
        else g.planAt=clock+.055+g.id*.008;
      }
      while(g.path.length&&Math.hypot(g.path[0][0]-at.x,g.path[0][1]-at.z)<.39)g.path.shift();
      const waypoint=g.direct?[goalX,goalZ]:(g.path[0]??(chase?null:[goalX,goalZ]));
      let dx=(waypoint?.[0]??at.x)-at.x,dz=(waypoint?.[1]??at.z)-at.z,d=Math.hypot(dx,dz),size=Math.min(dt*g.v,d);
      if(d>.001&&size>0){
        dx*=size/d;dz*=size/d;
        for(const other of pool){
          if(other===g||other.health<=0||!other.rig.actor.visible)continue;
          const q=other.rig.actor.position,away=Math.hypot(at.x-q.x,at.z-q.z);
          if(away>.01&&away<.94){
            const k=dt*.69*(.94-away)/away;
            dx+=(at.x-q.x)*k;dz+=(at.z-q.z)*k;
          }
        }
        const next=motionStep;next.x=at.x;next.y=at.y;next.z=at.z;
        world.move(next,dx,dz);
        if(nav.usable(next.x,next.z)){
          at.set(next.x,g.rig.groundedY(floorHeight(next.x,next.z)),next.z);
        }
      }
      const moved=Math.hypot(at.x-previousX,at.z-previousZ);
      const heading=chase&&(g.tAttack>=0||distance<2.2)?Math.atan2(p.x-at.x,p.z-at.z):
        moved>.001?Math.atan2(at.x-previousX,at.z-previousZ):a.rotation.y;
      a.rotation.y+=angular(a.rotation.y,heading)*(1-Math.exp(-dt*8));
      g.phase=(g.phase+moved/g.rig.strideLength(g.stats.kind))%1;
      g.motion+=(clamp(moved/Math.max(.001,dt)/1.48,0,1)-g.motion)*(1-Math.exp(-dt*11));
      if(a.visible&&clock>=g.poseAt){
        const look=clamp(angular(a.rotation.y,Math.atan2(p.x-at.x,p.z-at.z)),-.57,.57);
        g.rig.pose(clock,g.phase,g.motion,attack,g.flinch/.26,0,g.seed,0,look,0,g.stats.kind,g.lead,0,ease((6.3-distance)/4.3));
        g.poseAt=clock+(distance>33?.092:distance>20?.048:0);
      }
      g.shadow.position.copy(at);g.shadow.position.y+=.011-g.rig.groundedY(0);g.shadow.rotation.y=a.rotation.y;
      if(a.visible){effect(g);dirty=true;}else g.sparks.visible=false;
    }
    report();return dirty;
  }
  function prepare(renderer,camera,target=null){
    allocate(GHOUL_COUNT);
    // No visibility or viewport changes: the normal garden render may run
    // while this optional cast's shaders finish compiling.
    const warmCamera=camera.clone();warmCamera.layers.set(0);
    if(!target)return renderer.compileAsync(root,warmCamera,scene);
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);
      return renderer.compileAsync(root,warmCamera,scene);
    }finally{renderer.setRenderTarget(previous);}
  }
  function restart(){
    for(const g of pool){g.health=0;g.alive=false;g.mode='reserve';g.rig.actor.visible=g.shadow.visible=g.sparks.visible=false;}
    state='idle';level=total=standing=0;last=null;paused=false;nextAt=cueClock;snapshot='';
  }
  return {begin,tick,stop,restart,nearest,damage,inside,prepare,
    supplyTarget:(camera,query)=>state!=='idle'?supply?.target(camera,query):null,
    collect:item=>supply?.collect(item),status:()=>({state,level,standing,total,allocated:pool.length})};
}
