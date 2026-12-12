import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {installHumans,namedHumans} from '../src/human-character.js';
import {addPalaceLab} from '../src/palace-lab.js';
import {LAB,LAB_CELLS,LAB_CUT,LAB_LINKS,LAB_LAYER,CLUB_FLOOR,labFloorAt,labCeilingAt} from '../src/lab-layout.js';
import {BIES_DISPLAY_TEXT} from '../src/lab-bies-display.js';
import {WARD_CHAIR} from '../src/lab-ward-layout.js';
import {npcFocus} from '../src/npc-focus.js';
import {createPlayer} from '../src/player.js';
import {addSchlossplatz} from '../src/schlossplatz.js';
import {gardenTurfInput} from '../src/garden.js';
import {NPC_VOICE_FILES} from '../src/npc-voice-assets.js';
import {createGroundWorld,addFixedColliders,PLAYER} from '../src/world-layout.js';

// Exercise the real room, atlas and rig construction without a GPU.
const text=[];
const grad={addColorStop(){}},noop=()=>{};
globalThis.Path2D??=class {};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close:noop});
globalThis.document={createElement:()=>{
  const canvas={width:300,height:150};
  const context=new Proxy({canvas,fillText(value){text.push(value);},measureText:s=>({width:String(s).length*8}),
    createLinearGradient:()=>grad,createRadialGradient:()=>grad,createPattern:()=>null,
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
  {get:(target,key)=>target[key]??noop});
  canvas.getContext=()=>context;return canvas;
}};
const glb=await readFile(new URL('../assets/human-cast.glb',import.meta.url));
const {scene:humans}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'');
installHumans(T,humans);
const scene=new T.Scene(),parent=new T.Group();scene.add(parent);
const world=createGroundWorld();
addFixedColliders(world);
addSchlossplatz(T,scene,world);
for(const {x,z,collision} of gardenTurfInput(T).roots)world.circle(x,z,collision);
const lab=addPalaceLab(T,parent,world,{oak:new T.MeshStandardMaterial()});
const renderer={getViewport:v=>v.set(0,0,40,40),getScissor:v=>v.set(0,0,40,40),getScissorTest:()=>false,
  shadowMap:{needsUpdate:false},setViewport:noop,setScissor:noop,setScissorTest:noop,compileAsync:async()=>{},render:noop};
await lab.prepare(renderer,scene);
// The lime and the bench above the Sudwerk entrance share its X/Z coordinates.
const [,,,edge,left,right]=LAB_LINKS.find(([a,b])=>a==='maltLock'&&b==='brewery');
const middle=(left+right)/2;
const walker=createPlayer(T,new T.PerspectiveCamera(),world,(x,z,y)=>labFloorAt(x,z,y)??0,undefined,labCeilingAt);
for(const x of [middle,left+PLAYER.radius+.05,right-PLAYER.radius-.05]){
  for(const dir of [1,-1]){
    walker.relocate({x,y:LAB.floor,z:edge-dir*2.52,yaw:dir===1?Math.PI:0,pitch:0});
    const keys=new Set(['KeyW']);
    for(let i=0;i<=114;i++)walker.tick(i*1000/60,keys,{x:0,y:0});
    const end=walker.body.position;
    assert.ok((end.z-edge)*dir>2.42&&Math.abs(end.x-x)<.001&&end.y===LAB.floor,
      'Sudwerk crossing blocked at '+end.toArray()+' from x='+x+' direction='+dir);
  }
}
for(const [x,z] of [[-22.3,21.8],[-22.58,23.74]]){
  assert(world.blocked(x,z,0)&&!world.blocked(x,z,LAB.floor));
}
assert(world.blocked(left-.08,edge,LAB.floor)&&world.blocked(right+.08,edge,LAB.floor));
assert(world.blocked(-21.72,27.39,LAB.floor));
for(const x of [LAB_CUT.left+.5,LAB_CUT.right-.5]){
  const y=labFloorAt(x,(LAB_CUT.back+LAB_CUT.front)/2,LAB.floor);
  assert(world.blocked(x,LAB_CUT.back,y)&&world.blocked(x,LAB_CUT.front,y));
}
console.log('Sudwerk 05 in beiden Richtungen auf drei Spuren, Schlossplatz und Treppenwände geprüft.');
const board=scene.getObjectByName(BIES_DISPLAY_TEXT.headline);
assert.ok(board?.layers.isEnabled(LAB_LAYER)&&board.material.map.image.width>=1024);
for(const heading of ['Maximaler Leistung','vs. Durchschnitt','TOBIAS BIES','DURCHSCHNITT','RABENPROTOKOLL'])
  assert.ok(text.includes(heading),'Die Tafel enthält '+heading);
const bies=namedHumans(T).find(n=>n.id==='labPatient');
assert.equal(bies.name,'Tobias Bies');
assert.ok(bies.reactionOnly&&bies.stageDirection&&!bies.choices&&bies.actor.layers.isEnabled(LAB_LAYER));
assert.ok(Math.abs(bies.actor.position.x-WARD_CHAIR.x)<.04&&Math.abs(bies.actor.position.z-WARD_CHAIR.z)<.04);
for(const id of ['labAuer','labPatient']){
  const clip=await readFile(new URL('../assets/npc-voices/'+NPC_VOICE_FILES[id],import.meta.url));
  assert.ok(clip.length>4000&&clip.toString('ascii',0,3)==='ID3');
}

const doctor=namedHumans(T).find(n=>n.id==='labAuer'),p=doctor.actor.position.clone().add(new T.Vector3(1,0,0));
const quote=lab.staffTalk(p,new T.Vector3(-1,0,0));
assert.equal(quote.line,'Seit Bies hier ist, terrorisieren uns Raben!');
doctor.hostile=true;assert.equal(lab.target(p,new T.Vector3(-1,0,0)),null);
const patientPos=new T.Vector3(WARD_CHAIR.x+1.28,LAB.floor,WARD_CHAIR.z);
lab.update(.1,patientPos);
const camera=new T.PerspectiveCamera(60,1,.05,80);
camera.position.copy(patientPos).add(new T.Vector3(0,1.42,0));
camera.lookAt(bies.head.getWorldPosition(new T.Vector3()));
const label={hidden:true,textContent:''};
const focus=npcFocus(T,scene,camera,{position:patientPos},label,()=>1<<LAB_LAYER,{trace:()=>Infinity});
assert.equal(focus.sample(100,true)?.id,'labPatient');
assert.equal(focus.target()?.label,'Reaktion prüfen');
const scream=focus.use('labPatient',100);
assert.ok(scream.reactionOnly&&scream.stageDirection&&!scream.choices&&scream.speakFor);
console.log('Bies-Sitz, Leistungstafel, Schrei-Interaktion und Auers Raben-Zeile in der echten Kellerstruktur geprüft.');

// Access from the cells is opaque only at full closure. A stationary camera
// must see the next room as soon as the door starts moving.
const floor=id=>scene.getObjectByName('Steinmetzarbeit · '+id);
for(const id of Object.keys(LAB_CELLS)){
  if(['stairs','southStair','clubStair'].includes(id))continue;
  const mesh=floor(id);
  assert.ok(mesh?.layers.isEnabled(LAB_LAYER),id);
  assert.equal(mesh.position.y,id==='hopClub'?CLUB_FLOOR:LAB.floor);
}
const guard=new T.Vector3(-18.31,LAB.floor,38.85);
lab.update(.04,guard);
const door=lab.target(guard,new T.Vector3(0,0,1));
assert.equal(door.id,'lab-ward-door');
assert.equal(floor('infirmary').parent.visible,false);
door.target=1;lab.update(.005,guard);
assert.equal(floor('infirmary').parent.visible,true);
lab.update(.93,guard);
assert.ok(!world.blocked(-18.31,40.12,LAB.floor));
door.target=0;lab.update(.93,guard);
assert.ok(world.blocked(-18.31,40.12,LAB.floor));
assert.equal(floor('infirmary').parent.visible,false);
lab.update(.04,new T.Vector3(-18.31,LAB.floor,41.27));
assert.ok(scene.getObjectByName('Stahltür · Behandlungsstation').parent.visible);
let y=LAB.floor;
for(const d of [1,-1])for(let i=0;i<=142;i++){
  const x=27.95+d*(3.55-i*.05),z=-4.49,h=labFloorAt(x,z,y);
  assert.ok(h!==null&&Math.abs(h-y)<.21&&labCeilingAt(x,z,h)-h>2.08&&!world.blocked(x,z,h),'Kellertreppe '+x);
  y=h;
}
assert.equal(labFloorAt(21,-11,CLUB_FLOOR),CLUB_FLOOR);
assert.equal(labFloorAt(21,-11,LAB.floor),LAB.floor);
const guests=scene.getObjectByName('Hopfenamt · Fünf Stammgäste');
assert.equal(guests.children.filter(c=>c.userData.namedNpc).length,5);
for(let i=0;i<8;i++)lab.update(.04,new T.Vector3(16,CLUB_FLOOR,-11),true,(127.7+i*.1)%128);
scene.updateMatrixWorld(true);
guests.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),o.name));
console.log('Beide Flügel, Kliniktür, Etagenwechsel und Tanzgruppe geprüft.');
