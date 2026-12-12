import assert from 'node:assert/strict';
import * as T from 'three';
import {gardenPlan} from '../src/garden.js';
import {gardenTerrain} from '../src/garden-ground.js';
import {treePlan} from '../src/vegetation.js';
import {BOUNDS,PLAYER,PARK_FLOOR,insidePerimeter,LAMP_SITES,BENCH_SITES} from '../src/world-layout.js';
import {collisionWorld} from '../src/collision.js';
import {addEastGarden} from '../src/east-garden.js';
import {addParkMonuments} from '../src/park-monuments.js';
import {POND,eastReserve} from '../src/east-plan.js';
import {parkWildlife} from '../src/park-wildlife.js';
import {surfaceVisibility} from '../src/surface-visibility.js';
import {combatTargets} from '../src/combat-targets.js';

const {sites,network,coverage}=gardenPlan(T);
const {height}=gardenTerrain(T,PARK_FLOOR);
const scene=new T.Scene(),world=collisionWorld(BOUNDS,PLAYER.radius,insidePerimeter);
for(const {x,z,collision} of treePlan(T,sites,height).roots)world.circle(x,z,collision);
for(const {x,z} of LAMP_SITES)world.circle(x,z,.13);
for(const [x,z] of BENCH_SITES)world.circle(x,z,1.05);
assert(!sites.some(o=>eastReserve(o.x,o.z)));
assert(height(POND.x,POND.z)<POND.level-.29);
assert.equal(coverage(POND.x,POND.z),0);

// Only canvas drawing is stubbed. Build the actual scene meshes, colliders,
// animal skins and path layout without requiring a browser or GPU.
const context=new Proxy({}, {get:()=>()=>{}});
globalThis.document={createElement:()=>({getContext:()=>context})};
addParkMonuments(T,scene,world,height,()=>new T.MeshStandardMaterial());
const park=addEastGarden(T,scene,world,height,network,sites);
delete globalThis.document;
park.update({x:0,z:-47});
assert(!scene.children.some(o=>o.visible&&o.name.startsWith('Ostgarten · ')));
park.update({x:-6,z:-233});
assert(scene.getObjectByName('Östliches Belvedere').visible);
function walk(x,z,dx,dz){
  const p={x,z,feet:height(x,z)};
  for(let i=0;i<120;i++){
    world.move(p,dx/120,dz/120);
    const y=height(p.x,p.z);
    const floor=world.standingHeight(p,y,p.feet+PLAYER.maxStep);
    assert(Math.abs(floor-p.feet)<PLAYER.maxStep);
    p.feet=floor;
  }
  return p;
}
assert(world.blocked(POND.x,POND.z));
for(let i=0;i<32;i++){
  const a=i*Math.PI/16,u=Math.sin(a),v=Math.cos(a);
  const x=POND.x+u*15,z=POND.z+v*18;
  if(world.blocked(x,z))continue;
  const p=walk(x,z,-u*15,-v*18);
  assert(height(p.x,p.z)>=POND.level-.005||p.feet>.16,'entered the pond');
}
const pier=walk(41,-201,4.7,0);
assert(Math.abs(pier.x-45.7)<.01&&pier.feet===.169);
assert(walk(41,-201,9,0).x<46.7);
assert.equal(walk(-6,-229,0,-6).feet,.151);
assert(walk(-6,-229,0,-12).z< -240.9);
assert(walk(-36,-121,0,-18).z< -138.9);

const herd=parkWildlife(T,scene,world,height,eastReserve);
const visibility=surfaceVisibility(T,{west:{progress:0},east:{progress:0}});
scene.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(67,1.78,.024,850);
for(const [x,z,u,v] of [[0,-47,0,-103],[-36,-117,-36,-130],[40,-195,56,-201],[-6,-222,-6,-235]]){
  camera.position.set(x,1.67,z);camera.lookAt(u,1.27,v);
  camera.updateMatrixWorld();
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  park.update(camera.position);
  visibility.begin(camera,frustum,1,0,false);
  visibility.update(scene,camera);
  let plantCount=0,triangles=0;
  scene.traverseVisible(o=>{
    if(!o.isMesh||o.frustumCulled&&!frustum.intersectsObject(o))return;
    if(o.userData.plantTile||o.name.startsWith('Ostgarten · '))plantCount++;
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);
  });
  assert(plantCount<=12);
  if(z===-47)assert.equal(plantCount,0);
  else assert(plantCount>0);
  if(z===-117)assert(triangles<300000);
  console.log('Parkausschnitt',x,z,plantCount,'Pflanzengruppen,',triangles,'Dreiecke');
  visibility.restore();
}
const targets=combatTargets(T,null,{nearest:()=>null},world,height,null,null,null,herd);
const events=[];
herd.bind(text=>events.push(text));
const check=a=>{
  assert(insidePerimeter(a.x,a.z)&&!eastReserve(a.x,a.z,.5)&&!world.blocked(a.x,a.z),a.id+' blocked');
  assert.equal(height(a.x,a.z),a.ground);
  assert(a.rig.tree.every(o=>o.quaternion.toArray().every(Number.isFinite)));
};
assert.equal(herd.animals.filter(a=>a.hare).length,10);
assert.equal(herd.animals.filter(a=>!a.hare).length,5);
for(const a of herd.animals){
  check(a);
  const {x,z}=a,p={x:x+2,z};
  herd.startle(p,6);
  for(let i=0;i<90;i++){
    herd.update(1/30,p,true);
    if(i===2)assert.equal(a.state,'flee');
    for(const other of herd.animals)check(other);
  }
  assert(Math.hypot(a.x-x,a.z-z)>1,a.id+' stuck');
}
for(const a of herd.animals){
  const p={x:a.x+3,z:a.z};
  herd.update(.033,p,true);
  const ray=new T.Ray(new T.Vector3(a.x+1.23,a.ground+a.rig.H*a.scale,a.z),new T.Vector3(-1,0,0));
  assert.equal(targets.nearest(ray,.48,1),null);
  assert.equal(targets.nearest(ray,2,2),null);
  const hit=targets.nearest(ray,2,1);
  assert.equal(hit?.actor?.id,a.id);
  herd.update(.033,p,false);
  assert.equal(targets.nearest(ray,2,1),null);
  assert(targets.damage(hit.actor,1));
  assert(!targets.damage(hit.actor,1));
}
herd.update(39,{x:0,z:30},false);
herd.update(.033,{x:-5,z:-190},true);
assert(herd.animals.every(a=>!a.alive&&!a.rig.mesh.visible&&!a.shadow.visible));
assert.deepEqual(herd.bag,{deer:5,hares:10});
assert.equal(events.length,15);
assert(events.at(-1).includes('abgeschlossen'));
console.log('Ostgarten: Ufer, Steg, Laube, Pavillon, Wildwechsel, Flucht und 15 eindeutige Treffer geprüft.');
