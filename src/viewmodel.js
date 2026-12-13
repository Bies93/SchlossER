import {egoAssets,EQUIPMENT as style} from './ego-assets.js';
import {makeEgoBody} from './ego-body.js';
import {weaponWorld} from './ego-projectiles.js';
import {recoilSpring,weaponAction} from './weapon-action.js';
import {fistPhase,meleeAction,MELEE} from './melee-action.js';
import {egoLighting} from './ego-lighting.js';
import {archiveShotFX} from './ego-archive-fx.js';

export function makeViewmodel(T,scene,camera,player,world,floorHeight,canvas,isActive,refresh,equipmentAllowed=()=>true,
  creatures=null,onFire=()=>{},onContact=()=>{},onAction=()=>{},query,context,hud){
  const stage=new T.Scene(),eye=new T.PerspectiveCamera(53,1,.045,6);
  const lights=egoLighting(T,stage,scene,camera,context);
  const hands=new T.Group(),held=new T.Group();hands.add(held);stage.add(hands);
  const rig=egoAssets(T),{cap,punchSleeve,punchCuff}=rig.geometry,{frame,sleeve,cuff}=rig.materials;
  const body=makeEgoBody(T,player.body),V=(...a)=>new T.Vector3(...a),axis=V(0,1,0),linkDir=V();
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  function link(node,a,b,width,depth){
    node.position.copy(a).lerp(b,.5);
    linkDir.subVectors(b,a);const length=linkDir.length();
    node.scale.set(width,length*.52,depth);node.quaternion.setFromUnitVectors(axis,linkDir.normalize());
  }
  const arms=[-1,1].map(side=>({side,forearm:mesh(hands,cap,sleeve),wrap:mesh(hands,punchCuff,cuff),
    boxing:mesh(hands,punchSleeve,sleeve),hem:mesh(hands,punchCuff,cuff),wrist:V(),elbow:V(),end:V()}));
  const devices=rig.devices,fists=rig.fists;
  held.add(...devices.map(d=>d.root),...rig.hands.map(p=>p.group));hands.add(fists.group);fists.group.visible=false;
  const rangeObjects=new T.Group();rangeObjects.name='Treffer und Übungsmarken';rangeObjects.userData.noSceneQuery=true;scene.add(rangeObjects);
  const anchors=[[57.1,47.7],[62.5,49.2],[65.7,53.7]].map(([x,z])=>{
    const y=floorHeight(x,z),center=V(x,y+.88,z);
    const stand=mesh(rangeObjects,new T.CylinderGeometry(.046,.10,.85,10),frame,x,y+.42,z);
    stand.name='Treffermarke';
    const surface=new T.MeshStandardMaterial({color:0x737a64,roughness:.52,metalness:.39,emissive:0xb17d4b,emissiveIntensity:.095});
    const face=mesh(rangeObjects,new T.IcosahedronGeometry(.123,1),surface,x,center.y,z);
    return {face,timer:0,sphere:new T.Sphere(center,.14)};
  });
  const fx=weaponWorld(T,rangeObjects,world,floorHeight,creatures,rig.bolt,anchors,onContact,query,context,hitFeedback);
  const trails=[archiveShotFX(T,stage),archiveShotFX(T,stage)];
  function clearEffects(){lights.reset();for(const t of trails)t.clear();}
  const brass=new T.MeshStandardMaterial({color:0xb99a56,metalness:.68,roughness:.40});
  const casing=new T.CylinderGeometry(.0048,.0063,.028,9);
  const tube=new T.CylinderGeometry(.0048,.006,.022,9);
  const spentHull=new T.MeshStandardMaterial({color:0x884032,roughness:.62});
  const cases=Array.from({length:8},()=>{
    const o=new T.Group(),head=mesh(o,casing,brass),hull=mesh(o,tube,spentHull,0,.004,0);
    stage.add(o);o.visible=false;
    return {o,head,hull,v:V(),age:1};
  });
  lights.collect();
  let caseCursor=0;
  function eject(n){
    if(reduced)return;
    const c=cases[caseCursor++%cases.length],big=n.kind==='shotgun';
    c.age=0;c.o.visible=true;c.o.scale.set(big?1.7:1,big?2:n.kind==='pistol'?.65:1,big?1.7:1);
    c.hull.visible=big;c.head.scale.y=big?.24:1;c.head.position.y=big?-.010:0;
    c.o.position.set(big?.064:.043,.027,n.kind==='aug'?.135:n.kind==='pistol'?-.092:-.172);
    c.o.position.applyQuaternion(held.quaternion).add(held.position);
    c.o.rotation.set(.8,0,-.4);c.v.set(.77,.44+(serial%3)*.055,.14);
    const drift=Math.sin(serial*3.89);
    c.v.x+=.105*drift;
    c.v.z=(n.kind==='aug'?.035:.14)+.09*Math.cos(serial*2.39);
    c.o.rotation.y=serial*2.39;
    c.spin=(big?9:15)+drift*4;
  }
  const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
  const relax=(v,d,k,dt)=>v+(d-v)*(1-Math.exp(-k*dt));
  const states=style.map(weaponAction),previous=player.body.position.clone(),deltaPos=V();
  let previousPitch=camera.parent.rotation.x,pitchLag=0,landImpulse=0;
  const dropSpring=recoilSpring(13),kickback=recoilSpring(20),tiltSpring=recoilSpring(17),pitchSpring=recoilSpring(15),
    yawSpring=recoilSpring(17),rollSpring=recoilSpring(19);
  const projector=new T.Raycaster(),headQ=new T.Quaternion(),origin=V(),muzzle=V(),contact=V(),sightAnchor=V();
  const screen=new T.Vector2(),aimScreen=new T.Vector2();
  const meleeDir=V();
  const melee=meleeAction(T,query,creatures,context,(at,kind,material)=>{
    if(kind!=='solid')hitFeedback(kind);
    else fx.dustAt(at,camera.getWorldDirection(meleeDir),context().layer,material);
    onContact(at,'melee',material);
    pitchSpring.push(kind==='solid'?.24:.37);rollSpring.push(melee.side*.27);
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,owned=[-1,...style.flatMap((spec,i)=>spec.starter?[i]:[])],
    names=style.map(n=>n.label.split(' · ').at(-1));
  let selected=-1,pending=-1,swap=null,aiming=false,ads=0,holster=0,t0=null,step=0,clock=0;
  let moving=0,running=0,strafe=0,inertia=0,previousYaw=player.body.rotation.y,wheel=0,wheelAt=0,wheelStepAt=-1000;
  let wasPermitted=false,serial=0,leftHeld=false,touchHeld=false,burst=0,lastShot=-Infinity,dryLatched=false;
  let wall=0,nextWall=-Infinity,wallDistance=Infinity,hitUntil=0,hitType='',noticeUntil=0,notice='';
  function hitFeedback(kind){
    if(clock<hitUntil&&hitType!=='body'&&kind==='body')return;
    hitType=kind;hitUntil=clock+(kind==='body'?.145:.22);
  }
  function setData(el,key,value){
    if(value===null){if(key in el.dataset)delete el.dataset[key];}
    else if(el.dataset[key]!==value)el.dataset[key]=value;
  }
  function paintHud(isArmed,visual,action){
    if(!hud)return;
    setData(hud.root,'armed',isArmed?'yes':null);
    setData(hud.root,'melee',fists.group.visible?'yes':null);
    setData(hud.root,'aim',ads>.7?'yes':null);
    setData(hud.root,'optic',isArmed&&devices[selected].optic&&ads>.94?'yes':null);
    setData(hud.root,'hit',clock<hitUntil?hitType:null);
    setData(hud.root,'state',isArmed?visual.phase:null);
    setData(hud.root,'wall',wallDistance<.36?'yes':null);
    if(!isArmed)return;
    const message=clock<noticeUntil?notice:visual.phase==='reloading'?(style[selected].kind==='bow'?'Wird gespannt':'Wird nachgeladen'):
      visual.phase==='empty'?(action.reserve?'Ladebereit':'Keine Reserve'):wallDistance<.36?'Mündung blockiert':'';
    const assign=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
    assign(hud.weapon,names[selected]);assign(hud.rounds,String(action.rounds));assign(hud.reserve,String(action.reserve));
    assign(hud.status,message);
    const p=visual.reload<0?0:visual.reload;
    const value=p.toFixed(3);
    if(hud.root.style.getPropertyValue('--reload')!==value)hud.root.style.setProperty('--reload',value);
  }
  function clearRecoil(){for(const s of [kickback,tiltSpring,pitchSpring,yawSpring,rollSpring,dropSpring])s.clear();burst=0;}
  function display(n){
    selected=n;devices.forEach((d,i)=>{d.root.visible=rig.hands[i].group.visible=i===n;});
  }
  function showArms(armed,fighting){
    for(const a of arms){a.forearm.visible=a.wrap.visible=armed;a.boxing.visible=a.hem.visible=fighting;}
  }
  function select(n){
    if(!swap&&selected===n)return;
    leftHeld=touchHeld=dryLatched=false;
    melee.cancel();fists.group.visible=false;
    states[selected]?.cancel();
    if(n<0)aiming=false;
    pending=n;
    onAction(style[n>=0?n:selected]?.kind,n<0?'holster':'equip');
    if(!swap)swap={at:clock,shown:false,down:selected<0?0:.109,up:n<0?0:.176};
    else if(swap.shown)swap={at:clock,shown:false,down:.080,up:n<0?0:.160};
    // A change while still lowering replaces the destination only.
    else swap.up=n<0?0:.176;
    clearRecoil();wall=0;wallDistance=Infinity;nextWall=-Infinity;noticeUntil=0;clearEffects();refresh();
  }
  display(selected);
  function syncProjection(){
    const fov=(camera.aspect<.8?61:54)-ads*4;
    if(eye.fov!==fov||eye.aspect!==camera.aspect){eye.aspect=camera.aspect;eye.fov=fov;eye.updateProjectionMatrix();}
    const base=camera.userData.baseFov;
    if(base){
      const worldFov=base*(1-ads*(style[selected]?.kind==='aug'?.25:selected===0?.20:.15));
      if(Math.abs(camera.fov-worldFov)>.045){camera.fov=worldFov;camera.updateProjectionMatrix();}
    }
  }
  function measureWall(n){
    if(!query)return Infinity;
    projector.setFromCamera(aimScreen.set(0,0),camera);
    return query.trace(projector.ray,n.kind==='pistol'?.70:.94,context?.().mask??1,.065);
  }
  function fire(){
    if(!isActive()||swap||!equipmentAllowed())return false;
    if(selected<0){
      if(!melee.begin(clock))return false;
      onFire('melee',selected,melee.side);rollSpring.push(melee.side*.12);refresh();return true;
    }
    const n=style[selected],weapon=states[selected];
    if(!weapon.rounds&&dryLatched)return false;
    camera.updateWorldMatrix(true,false);
    wallDistance=measureWall(n);
    if(wallDistance<.36){notice='Mündung blockiert';noticeUntil=clock+.23;return false;}
    const result=weapon.fire(clock);
    if(result==='dry'){
      dryLatched=true;onAction(n.kind,'dry');notice='Keine Reserve';noticeUntil=clock+.58;refresh();
    }
    if(result!=='fire')return false;
    if(clock-lastShot>.28)burst=0;
    lastShot=clock;serial++;burst++;
    const side=n.automatic?[.08,.24,.36,.63,.32,-.54,-.72,-.36][Math.min(burst-1,7)]*(burst>8?Math.cos((burst-8)*.49):1):
      (serial%2?.45:-.42);
    const brace=(1-ads*.24)*(1-(player.motion.crouch??0)*.17);
    kickback.push(n.recoil*52*brace);tiltSpring.push(n.recoil*48*brace);
    pitchSpring.push(n.recoil*(n.kind==='shotgun'?24:19)*brace);yawSpring.push(n.recoil*11*side*brace);
    rollSpring.push(n.recoil*16*side*brace);
    onFire(n.kind,selected,0);
    syncProjection();camera.updateWorldMatrix(true,false);camera.getWorldPosition(origin);
    aimScreen.set(0,0);
    projector.setFromCamera(aimScreen,camera);
    if(n.kind==='bow'){
      // Convert viewmodel muzzle pixels to world space at the same camera depth.
      muzzle.fromArray(n.emit).applyQuaternion(held.quaternion).add(held.position);
      muzzle.x*=eye.projectionMatrix.elements[0]/camera.projectionMatrix.elements[0];
      muzzle.y*=eye.projectionMatrix.elements[5]/camera.projectionMatrix.elements[5];
      muzzle.applyQuaternion(camera.getWorldQuaternion(headQ)).add(origin);
      fx.launch(origin,muzzle,projector.ray.direction,n);
    }else{
      if(n.kind!=='shotgun'&&n.kind!=='archive')eject(n);
      trails[serial%2].fire(n.emit,held,serial,reduced,n.kind);
      muzzle.fromArray(n.emit).applyQuaternion(held.quaternion).add(held.position);
      if(!reduced)lights.pulse(muzzle,n.motion.glow);
      fx.beginVolley();let nearest=Infinity,material;
      for(let i=0;i<n.pattern;i++){
        const az=(i-1)*Math.PI*.5+serial*2.39996,
          fan=(n.pattern===1?.56:i===0?0:i%2?.82:1)*n.spread*(1-ads*.55)*
            (1+.71*running-.22*(player.motion.crouch??0)+(n.automatic?Math.min(burst-1,9)*.13:0));
        screen.set(aimScreen.x+Math.cos(az)*fan,aimScreen.y+Math.sin(az)*fan*camera.aspect);
        projector.setFromCamera(screen,camera);
        const hit=fx.pellet(projector.ray,n);
        if(hit&&hit.distance<nearest){nearest=hit.distance;material=hit.material;projector.ray.at(nearest,contact);}
      }
      fx.endVolley(n);
      if(nearest!==Infinity)onContact(contact,n.kind,material);
    }
    refresh();return true;
  }
  function reload(){
    if(!isActive()||selected<0||swap||!equipmentAllowed())return false;
    if(!states[selected].reload(clock))return false;
    dryLatched=false;noticeUntil=0;refresh();return true;
  }
  function cycle(direction=1){
    if(!isActive()||!equipmentAllowed())return;
    const current=swap?pending:selected;
    select(owned[(owned.indexOf(current)+Math.sign(direction)+owned.length)%owned.length]);
  }
  const touchReady=()=>isActive()&&!swap&&equipmentAllowed();
  function touchTrigger(pressed){
    if(!pressed){touchHeld=false;dryLatched=false;return false;}
    if(touchHeld||!touchReady())return false;
    touchHeld=true;dryLatched=false;fire();
    return true;
  }
  const relevant=e=>isActive()&&(document.pointerLockElement===canvas||e.target===canvas);
  window.addEventListener('mousedown',e=>{
    if(e.sourceCapabilities?.firesTouchEvents||document.body.dataset.input==='touch'||!relevant(e)||!equipmentAllowed())return;
    if(e.button===2&&selected>=0){e.preventDefault();aiming=true;refresh();}
    else if(e.button===0&&!leftHeld){
      leftHeld=selected>=0&&!swap;dryLatched=false;fire();
    }
  });
  window.addEventListener('mouseup',e=>{if(e.button===0)leftHeld=false;if(e.button===2){aiming=false;refresh();}});
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyR'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&isActive()&&
      !e.target.closest?.('button,input,select,textarea,a')){e.preventDefault();reload();}
  });
  window.addEventListener('pointercancel',()=>{leftHeld=aiming=false;refresh();});
  window.addEventListener('blur',()=>{leftHeld=touchHeld=aiming=false;});
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)leftHeld=aiming=false;});
  canvas.addEventListener('contextmenu',e=>{if(isActive())e.preventDefault();});
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||document.body.dataset.input==='touch'||!relevant(e)||!e.deltaY||!equipmentAllowed())return;
    e.preventDefault();
    const now=performance.now(),raw=e.deltaY*(e.deltaMode===1?17:e.deltaMode===2?120:1);
    if(now-wheelAt>160||Math.sign(wheel)!==Math.sign(raw))wheel=0;
    wheelAt=now;wheel+=Math.max(-110,Math.min(110,raw));
    if(Math.abs(wheel)<39||now-wheelStepAt<108)return;
    const sign=Math.sign(wheel);
    wheel=0;wheelStepAt=now;cycle(sign);
  },{passive:false});
  function update(now){
    const elapsed=t0===null?0:Math.max(0,(now-t0)/1000),dt=Math.min(.05,elapsed);t0=now;clock+=Math.min(.12,elapsed);
    deltaPos.subVectors(player.body.position,previous);previous.copy(player.body.position);
    const delta=Math.hypot(deltaPos.x,deltaPos.z),speed=player.motion?.speed??delta/Math.max(dt,.001),yaw=player.body.rotation.y;
    const grounded=player.motion?.grounded??true,landing=player.motion?.land??0;
    const relative=(deltaPos.x*Math.cos(yaw)-deltaPos.z*Math.sin(yaw))/Math.max(.001,dt);
    const dyaw=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw));previousYaw=yaw;
    moving=relax(moving,grounded?Math.min(1,speed/2.75):0,12,dt);
    running=relax(running,T.MathUtils.clamp((speed-3.28)/2.5,0,1),9,dt);
    strafe=relax(strafe,T.MathUtils.clamp(relative/3.3,-1,1),11,dt);
    inertia=relax(inertia,T.MathUtils.clamp(dyaw/Math.max(.001,dt),-4,4),18,dt);
    if(grounded)step+=delta*(5.04-running*.80);
    const permitted=equipmentAllowed(),transition=!!swap;
    if(!permitted&&wasPermitted){leftHeld=touchHeld=aiming=false;fx.clear();melee.cancel();clearEffects();}
    wasPermitted=permitted;
    holster=0;
    if(swap){
      const age=clock-swap.at;
      if(age>=swap.down&&!swap.shown){display(pending);swap.shown=true;}
      if(age>=swap.down+swap.up){display(pending);swap=null;}
      else holster=age<swap.down?smooth(age/swap.down):1-smooth((age-swap.down)/swap.up);
    }
    const index=Math.max(0,selected),n=style[index],device=devices[index],pose=rig.hands[index];
    const action=states[index],armed=selected>=0&&permitted&&isActive();
    const wasMelee=fists.group.visible;
    const fistAge=melee.age(clock),fighting=permitted&&isActive()&&selected<0&&!swap&&fistAge<MELEE.duration;
    fists.group.visible=fighting;
    showArms(selected>=0,fighting);
    if(armed){
      action.update(clock,cue=>{
        onAction(n.kind,cue);
        if((cue==='open'&&n.kind==='shotgun')||cue==='archive-open')eject(n);
      });
      if(clock>=nextWall){
        nextWall=clock+.085;camera.updateWorldMatrix(true,false);wallDistance=measureWall(n);
      }
    }
    const visual=action.visual(clock);
    let age=visual.age;
    const loading=visual.reload>=0?smooth(visual.reload/.16)*(1-smooth((visual.reload-.83)/.17)):0;
    const handling=loading||(n.kind==='shotgun'?.57*smooth((age-.12)/.18)*(1-smooth((age-.59)/.16)):0);
    wall=relax(wall,armed?1-smooth((wallDistance-.25)/.57):0,17,dt);
    const motion=n.motion;
    const pitch=camera.parent.rotation.x;
    pitchLag=relax(pitchLag,T.MathUtils.clamp((pitch-previousPitch)/Math.max(dt,.001),-3,3),13,dt);
    previousPitch=pitch;
    if(landing>landImpulse)dropSpring.push((landing-landImpulse)*.64*n.weight);
    landImpulse=landing;
    const oldAds=ads,aim=aiming&&permitted&&!swap&&selected>=0?1:0;
    const targetAds=aim*(1-handling*.94)*(1-running*.67)*(1-wall);
    ads=relax(ads,targetAds,aim?motion.focus:motion.focus*.84,dt);
    if(Math.abs(ads-targetAds)<.00005)ads=targetAds;
    const drop=dropSpring.step(dt),kick=kickback.step(dt,motion.returnRate),rise=tiltSpring.step(dt,motion.returnRate*.9),punch=pitchSpring.step(dt),yawKick=yawSpring.step(dt),roll=rollSpring.step(dt);
    const comfort=reduced?.20:1,rest=1-ads,
      sway=Math.sin(step)*moving*(1-ads*.95)*n.weight,bob=Math.cos(step*2)*moving*(1-ads*.95)*n.weight;
    const breath=Math.sin(clock*2.04)*.0035*comfort*(1-.90*ads);
    const lookDown=smooth((-camera.parent.rotation.x-.78)/.52)*rest;
    camera.position.y=(bob*.013*(1+running*.35)-landing*.035)*comfort;
    camera.rotation.set(punch*comfort,yawKick*comfort,strafe*.007*comfort+roll*.32*comfort);
    syncProjection();
    if(fighting){
      melee.step(clock,camera);
      const {coil,reach,weight}=fistPhase(fistAge);
      for(const [i,a] of arms.entries()){
        const node=fists.nodes[i],attack=a.side===melee.side,q=attack?reach:reach*.09,c=attack?coil:0;
        node.position.set(a.side*(.244-.202*q+.066*c)+strafe*.025,
          -.226+(1-weight)*-.38+.119*q-.024*c+bob*.013*comfort,
          -.465-.665*q+.071*c);
        node.rotation.set(-.10+q*.40+c*.23,-a.side*(.23-q*.09),a.side*(.53-q*.48+c*.13));
        a.wrist.copy(fists.wrists[i]).applyQuaternion(node.quaternion).add(node.position);
        a.elbow.set(a.side*(.344+.024*c-.069*q),-.519+(1-weight)*-.26-.017*c+.096*q,-.167-.366*q);
        a.end.copy(a.wrist).lerp(a.elbow,.103);
        link(a.boxing,a.elbow,a.end,.175,.157);
        a.hem.position.copy(a.wrist).lerp(a.elbow,.107);
        a.hem.scale.set(.104,.055,.097);a.hem.quaternion.copy(a.boxing.quaternion);
      }
    }
    if(selected>=0){
    held.rotation.set(-.039*rest+sway*.020*comfort+rise*1.31-holster*.74-lookDown*.26-handling*.141+breath-wall*.48,
      n.yaw*rest+inertia*.008*rest+sway*.011*comfort+.069*handling+yawKick*1.7+wall*.12,
      -strafe*.037*rest+holster*.23+running*.105*rest-.025*rest-.12*handling+roll*1.3);
    const aug=n.kind==='aug',cant=loading,run=running*rest*comfort*(1-loading);
    const seat=n.kind==='bow'?.87:n.kind==='shotgun'?.66:n.kind==='rifle'?.71:n.kind==='pistol'?.726:.66;
    const settle=smooth((visual.reload-seat+.04)/.04)-smooth((visual.reload-seat)/.109);
    held.rotation.z+=(motion.roll+.12)*cant-.047*settle+run*motion.sprint;
    held.rotation.y+=(aug?.21:n.kind==='pistol'?.19:.075)*cant-run*motion.sprint*.84;
    held.rotation.x+=.027*settle-run*.081-(pitchLag*.014+drop*1.35)*comfort*rest;
    sightAnchor.fromArray(n.sight).applyQuaternion(held.quaternion);
    held.position.set((n.hold[0]+running*.042)*rest+sway*.013*comfort*rest-inertia*.005*rest-sightAnchor.x*ads,
      n.hold[1]*rest-sightAnchor.y*ads+(bob*.012*comfort-landing*.020*comfort-(grounded?0:.032))*rest-
      running*.070*rest-holster*.41-lookDown*.19+breath*.8-wall*.071,
      n.hold[2]+ads*.052+kick+holster*.020+wall*.08);
      held.position.x-=(aug?.126:n.kind==='pistol'?.085:.061)*cant+run*.032;
      held.position.y+=motion.lift*cant-drop*comfort-.008*settle;
      held.position.z+=(aug?.039:0)*ads-motion.reach*cant+.032*run;
      device.animate(age,visual,ads);
      const reach=smooth(visual.reload/.22)-smooth((visual.reload-.77)/.23);
      pose.release(device.release??(.72*Math.sin(Math.PI*reach)+.22*reach));
      const support=pose.nodes[0];
      support.position.fromArray(n.fore).add(device.left);
      if(device.handTurn)support.rotation.copy(device.handTurn);
      else{
        const movingHand=n.kind==='shotgun'?loading:handling;
        support.rotation.set(-.29*movingHand,.16*movingHand,-.25*movingHand);
        support.position.x-=.052*Math.sin(Math.PI*reach);
      }
      for(const [i,a] of arms.entries()){
        const node=pose.nodes[i];
        a.wrist.copy(pose.wrists[i]).applyQuaternion(node.quaternion).add(node.position).applyQuaternion(held.quaternion).add(held.position);
        a.elbow.set(a.side*(i===1?.277:.251)+.128*rest,-.428+bob*.020*comfort-holster*.16,-.226);
        a.end.copy(a.wrist).lerp(a.elbow,.042);
        link(a.forearm,a.elbow,a.end,.128,.111);a.wrap.position.copy(a.wrist).lerp(a.elbow,.067);
        a.wrap.scale.set(.094,.052,.090);
        a.wrap.quaternion.copy(a.forearm.quaternion);
      }
    }
    const changingBody=body.update({step,moving,running,strafe,grounded,landing,pitch:camera.parent.rotation.x,crouch:player.motion.crouch});
    let effect=permitted&&fx.tick(dt);
    for(const t of trails)if(t.update(dt))effect=true;
    if(armed||fighting)lights.tick(dt);
    if(armed&&(leftHeld||touchHeld)&&n.automatic&&visual.phase!=='cycling'&&visual.phase!=='reloading'&&fire()){age=0;effect=true;}
    for(const c of cases){
      if(!c.o.visible)continue;
      c.age+=dt;effect=true;
      if(c.age>.33){c.o.visible=false;continue;}
      c.o.position.addScaledVector(c.v,dt);c.o.position.y-=2.35*dt*dt;c.v.y-=4.7*dt;
      c.o.rotation.x+=dt*c.spin;c.o.rotation.z-=dt*(c.spin+4);
    }
    paintHud(armed,action.visual(clock),action);
    if(armed&&(age<n.recovery||visual.reload>=0||wall>.001))effect=true;
    const breatheFrame=permitted&&selected>=0&&!reduced&&Math.floor(clock*24)!==Math.floor((clock-dt)*24);
    return changingBody||Math.abs(drop)+Math.abs(pitchLag)>.0005||delta>.0001||moving>.001||Math.abs(inertia)>.003||Math.abs(oldAds-ads)>.0003||
      Math.abs(kick)+Math.abs(rise)+Math.abs(punch)+Math.abs(yawKick)+Math.abs(roll)>.0001||effect||
      transition||breatheFrame||fighting||wasMelee;
  }
  function draw(renderer){
    if(!isActive()||selected<0&&!fists.group.visible||!equipmentAllowed())return;
    syncProjection();
    lights.render(renderer,eye);
  }
  const preset=lights.preset;
  function stop(){
    leftHeld=touchHeld=aiming=false;ads=0;t0=null;pitchLag=landImpulse=0;previousPitch=camera.parent.rotation.x;moving=running=strafe=inertia=0;wheel=0;swap=null;holster=wall=0;display(pending);
    states[selected]?.cancel();melee.cancel();fists.group.visible=false;clearRecoil();noticeUntil=hitUntil=0;dryLatched=false;
    for(const c of cases)c.o.visible=false;
    camera.position.y=0;camera.rotation.set(0,0,0);syncProjection();clearEffects();refresh();
  }
  function collect(index){
    if(!style[index]||owned.includes(index))return false;
    owned.push(index);owned.sort((a,b)=>a-b);onAction(style[index].kind,'equip');return true;
  }
  // Keep the first-person normals pass local to the camera. Copies get
  // their own world layer later when a room or character attaches them.
  function worldCopy(model){
    model.traverse(o=>{o.layers.set(0);if(o.isMesh)o.castShadow=o.receiveShadow=false;});
    return model;
  }
  function pickupModel(index,{loaded=true}={}){
    const device=devices[index];
    const replica=device.replica?.();
    (replica??device).animate(10,{loaded});
    const copy=replica?.root??device.root.clone();copy.visible=true;return worldCopy(copy);
  }
  function collectDrop(index,ammo){
    if(!style[index])return null;
    const known=owned.includes(index);
    const count=states[index].receiveDrop(known,ammo);
    if(!count)return null;
    if(!known)collect(index);
    else onAction(style[index].kind,'equip');
    refresh();
    return {weapon:!known,count};
  }
  async function prepare(r){
    const vp=r.getViewport(new T.Vector4()),sc=r.getScissor(new T.Vector4()),test=r.getScissorTest(),meshes=[];
    const hideEffects=trails.map(t=>t.warmup());lights.aim();
    for(const d of devices)d.root.visible=true;
    for(const p of rig.hands)p.group.visible=true;
    showArms(true,true);fists.group.visible=true;cases[0].o.visible=true;
    stage.traverse(o=>{if(o.isMesh){meshes.push([o,o.frustumCulled]);o.frustumCulled=false;}});
    try{
      await r.compileAsync(stage,eye);
      r.setViewport(0,0,32,32);r.setScissor(0,0,32,32);r.setScissorTest(true);lights.render(r,eye);
    }finally{
      display(selected);showArms(selected>=0,false);fists.group.visible=false;for(const hide of hideEffects)hide();cases[0].o.visible=false;for(const [o,v] of meshes)o.frustumCulled=v;
      r.setViewport(vp);r.setScissor(sc);r.setScissorTest(test);
    }
  }
  update(performance.now());
  return {update,draw,preset,setQuality:lights.setQuality,stop,collect,collectDrop,pickupModel,prepare,cycle,touchTrigger,touchReady,reload,
    survivalKit(kit){
      for(const [i,spec] of style.entries()){
        if(!kit[spec.kind])continue;
        if(!owned.includes(i))owned.push(i);
        states[i].resetTo(...kit[spec.kind]);
      }
      owned.sort((a,b)=>a-b);swap=null;aiming=false;ads=0;clearRecoil();
      display(style.findIndex(spec=>spec.kind==='pistol'));pending=selected;
      refresh();
    },
    giveSupply(crate){
      for(const [i,spec] of style.entries())if(crate[spec.kind]&&owned.includes(i))states[i].addReserve(crate[spec.kind]);
      if(selected>=0)onAction(style[selected].kind,'equip');refresh();
    },
    playerHit(side){pitchSpring.push(.63);yawSpring.push(side*.26);rollSpring.push(side*.48);},
    // Compact animation channels for the other players' world-space rigs.
    appearance(){
      const v=states[selected]?.visual(clock);
      return [selected,ads,v?.reload??-1,Number(!!v?.loaded),holster,wall];
    },
    replica(index){
      const copy=devices[index].replica();
      worldCopy(copy.root);copy.root.visible=true;
      return copy;
    },
    npcWeapon(kind){
      const i=style.findIndex(n=>n.kind===kind);
      const device=devices[i].replica();worldCopy(device.root);
      return {device,spec:style[i],bolt:kind==='bow'?rig.bolt.clone():null};
    },
    hasWeapon:()=>selected>=0&&!swap,
    canReload:()=>selected>=0&&touchReady()&&!states[selected].isLoading&&states[selected].rounds<states[selected].capacity&&states[selected].reserve>0,
    restock(){
      let count=0;
      for(const i of owned)if(i>=0)count+=states[i].restock();
      if(count){onAction(style[selected]?.kind,'equip');notice='Reserve aufgefüllt';noticeUntil=clock+1.2;refresh();}
      return count>0;
    },
    selectionName:()=>names[swap?pending:selected]??'Ohne Waffe',
    grantBowBolts(count){states[0].addReserve(count);refresh();},
    clearShots:fx.clear,showPrewarmShots:fx.showPrewarm,bodyLayer:body.layer};
}
