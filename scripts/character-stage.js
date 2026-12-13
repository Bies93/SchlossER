import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createHuman,installHumans} from '../src/human-character.js';
import {ghoulCostumes} from '../src/ghoul-costume.js';
import {ghoulSwing} from '../src/ghoul-round.js';
import {survivalEnemy} from '../src/ghoul-survival.js';
import {boxingClock} from '../src/npc-boxing.js';
import {NPCS} from '../src/npc-lines.js';
import {greyHair} from '../src/grey-effects.js';
import {standOutfits} from '../src/plaza-info-outfits.js';
import {dressMarcel} from '../src/plaza-marcel.js';
import {moonlight} from '../src/climate.js';

const $=id=>document.getElementById(id);
async function start(){
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('data:application/octet-stream;base64,'+$('actors').textContent);
  installHumans(T,gltf.scene);
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(36,1,.02,55),r=new T.WebGLRenderer({antialias:true});
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.18;
  r.setPixelRatio(Math.min(1.45,devicePixelRatio));$('view').append(r.domElement);
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  const sun=new T.DirectionalLight(0xffdfb8,2.52),rim=new T.DirectionalLight(0x9fd6e7,2.38);
  sun.position.set(-2.2,3.8,3.2);rim.position.set(1.4,2.7,-3.3);
  const sky=new T.HemisphereLight(0xdee8f2,0xa18772,1.26);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.006;
  Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.1,far:10});
  sun.shadow.camera.updateProjectionMatrix();scene.add(sun,rim,sky);
  const stone=new T.MeshStandardMaterial({color:0x434945,roughness:.78});
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),stone);
  floor.rotation.x=-Math.PI*.5;floor.receiveShadow=true;scene.add(floor);
  const ring=new T.Mesh(new T.RingGeometry(1.015,1.021,120),new T.MeshBasicMaterial({color:0x84775f}));
  ring.rotation.x=-Math.PI*.5;ring.position.y=.002;scene.add(ring);
  const dress=ghoulCostumes(T),units=new Map(),mode=$('motion'),choice=$('character');
  const stand=standOutfits(T),dressUpdates=new Map(),detail=$('detail');
  const people=choice.querySelector('optgroup[label="Menschen"]');
  for(const [id,person] of Object.entries(NPCS).sort((a,b)=>a[1].name.localeCompare(b[1].name,'de')))
    people.append(new Option(person.name,id));
  choice.value='niklas';mode.value='portrait';detail.value='head';
  function human(id){
    const rig=createHuman(T,id);
    if(id==='grey')dressUpdates.set(rig,greyHair(T,rig));
    if(id.startsWith('info'))dressUpdates.set(rig,stand(rig,['infoHeide','infoLuisa','infoGrete'].indexOf(id)));
    if(id==='marcel'){
      const braid=dressMarcel(T,rig);
      dressUpdates.set(rig,t=>{braid.rotation.x=.026*Math.sin(t*2.14);braid.rotation.z=.021*Math.sin(t*1.72);});
    }
    return rig;
  }
  const route=(z,out)=>{out.x=0;out.z=z-distance;out.yaw=0;};
  let unit,time=0,previous=0,distance=0,angle=-.36,tilt=.085,zoom=1,monster,kind,paused=false,clock;
  let dirty=true;
  function light(){
    dirty=true;
    const night=$('night').checked;
    moonlight.value=night?1:0;sky.intensity=night?.74:1.26;
    sun.intensity=night?.84:2.52;sun.color.setHex(night?0xa9c8ff:0xffdfb8);
    scene.background=new T.Color(night?0x101720:0x2d3536);
    scene.fog=new T.FogExp2(scene.background,.133);
  }
  function resize(){
    dirty=true;
    const w=$('view').clientWidth,h=$('view').clientHeight;
    r.setSize(w,h,false);eye.aspect=w/h;eye.updateProjectionMatrix();
  }
  function choose(){
    dirty=true;
    const id=choice.value;
    if(unit)scene.remove(unit.actor);
    monster=id.startsWith('g-');
    if(!units.has(id))units.set(id,monster?dress(Number(id.slice(2))):human(id));
    unit=units.get(id);unit.shadow(true);scene.add(unit.actor);
    kind=['walker','runner','brute','walker'][Number(id.slice(2))];
    unit.actor.scale.setScalar(kind==='brute'?1.12:kind==='runner'?.94:1);
    unit.actor.position.set(0,unit.groundedY(0),0);
    for(const option of mode.options)option.disabled=monster&&['walk','run','portrait'].includes(option.value);
    if(mode.selectedOptions[0].disabled)mode.value='chase';
    $('kind').textContent=monster?({walker:'Schleicher',brute:'Koloss',runner:'Läufer'})[kind]:'Schlossbewohner';
    detail.options[2].disabled=monster;
    if(monster&&detail.value==='hand')detail.value='head';
    time=distance=0;clock=boxingClock();clock.start();
  }
  function pose(dt){
    const t=time+=dt,attack=mode.value==='attack',phase=t%1.48;
    if(monster){
      const stats=kind==='runner'?survivalEnemy(2,3):kind==='brute'?survivalEnemy(3,3):survivalEnemy(1,0);
      distance+=dt*stats.speed;
      unit.pose(t,distance/unit.strideLength(kind),attack?.03:1,attack?ghoulSwing(phase,stats.windup):0,
        0,0,1.37,0,0,0,kind,Math.floor(t/1.48)%2?1:-1,0,attack?1:.42);
    }else if(mode.value==='portrait'){
      unit.pose(t,0,0,0,0,0,.4);
    }else if(attack){
      clock.tick(dt,()=>{});if(clock.mode==='guard')clock.start();
      unit.boxPose(t,0,0,1,clock.side,clock.extension());
    }else if(mode.value==='walk'){
      distance+=dt*1.14;unit.walk(t,distance,route,0,0,0);
    }else if(mode.value==='run'){
      distance+=dt*3.35;unit.run(t,distance,route,0,3.35);
    }else{
      distance+=dt*2.37;unit.boxPose(t,distance,1,0,1,0);
    }
  }
  const point=new T.Vector3(),offset=new T.Vector3();
  function render(now){
    requestAnimationFrame(render);
    if(document.hidden||!dirty&&(paused||now-previous<1000/45-.5))return;
    dirty=false;
    const dt=previous?Math.min(.066,(now-previous)/1000):0;previous=now;
    pose(paused?0:dt*($('slow').checked?.28:1));
    dressUpdates.get(unit)?.(time,.3);
    const head=detail.value==='head',hand=detail.value==='hand';
    if(hand)unit.joint('middle_01_l').getWorldPosition(point);
    else if(head)unit.joint('head').getWorldPosition(point);
    else point.set(0,1.02,0);
    const distanceToModel=hand?.47:head?(monster?.9:.69):3.72;
    offset.setFromSphericalCoords(distanceToModel*zoom*Math.max(1,.70/eye.aspect),Math.PI*.5-tilt,angle+(hand?1.57:0));
    eye.position.copy(point).add(offset);eye.lookAt(point);r.render(scene,eye);
    if(!document.body.dataset.finished)document.body.dataset.finished='true';
  }
  function toggle(){dirty=true;previous=0;paused=!paused;$('pause').textContent=paused?'Abspielen':'Pause';}
  choice.onchange=mode.onchange=choose;$('night').onchange=light;$('pause').onclick=toggle;
  $('detail').onchange=()=>{zoom=1;dirty=true;};
  const canvas=r.domElement;
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    dirty=true;angle-=.009*e.movementX;tilt=T.MathUtils.clamp(tilt+.005*e.movementY,-.23,1.14);
  };
  canvas.onwheel=e=>{e.preventDefault();dirty=true;zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.0009),.61,1.6);};
  $('reset').onclick=()=>{dirty=true;angle=-.36;tilt=.085;zoom=1;};
  new ResizeObserver(resize).observe($('view'));resize();light();choose();
  $('loading').remove();requestAnimationFrame(render);
}
start().catch(e=>{document.body.textContent=e.message;console.error(e);});
