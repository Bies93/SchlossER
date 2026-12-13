import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {installHumans} from '../src/human-character.js';
import {collisionWorld} from '../src/collision.js';
import {addFixedColliders,BOUNDS,PLAYER,SPAWN,insidePerimeter} from '../src/world-layout.js';
import {sceneQuery} from '../src/scene-query.js';
import {ghoulRound,ghoulSwing} from '../src/ghoul-round.js';
import {SUPPLY_CRATES,SURVIVAL_KIT,GHOUL_LIMIT,survivalWave,survivalEnemy} from '../src/ghoul-survival.js';
import {EQUIPMENT} from '../src/ego-assets.js';
import {weaponAction} from '../src/weapon-action.js';

globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(o,k)=>o[k]??(()=>{})})})};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=await readFile(new URL('../assets/human-cast.glb',import.meta.url));
const {scene:asset}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
installHumans(T,asset);
const scene=new T.Scene(),world=collisionWorld(BOUNDS,PLAYER.radius,insidePerimeter),floor=()=>0;
addFixedColliders(world);
for(const spec of EQUIPMENT){
  const action=weaponAction(spec),kit=SURVIVAL_KIT[spec.kind];assert.ok(kit);
  action.fire(0);action.resetTo(...kit);assert.deepEqual([action.rounds,action.reserve],kit);
  action.addReserve(2);assert.equal(action.reserve,kit[1]+2);
}
const p=new T.Vector3(SPAWN.x,0,SPAWN.z),counts=[],sfx=[],events=[],statuses=[];
let damage=0;
const game=ghoulRound(T,scene,world,floor,(text,kind)=>events.push({text,kind}),(kind,at,variant)=>sfx.push({kind,variant}),
  {hurt:n=>damage+=n,hud:s=>statuses.push(s)});
const enemies=()=>scene.getObjectByName('Schlossgarten · Ghoule').children.filter(o=>o.name.startsWith('Trachtghoul')||o.name.startsWith('Kommunenghoul'));
assert.equal(game.status().allocated,0,'Normalspiel lädt keine Ghoul-Outfits');
assert.ok(!world.blocked(p.x,p.z,0));
await game.prepare({compileAsync:async()=>{}},new T.PerspectiveCamera());
assert.equal(enemies().length,5);
assert.ok(!game.inside(p)&&!game.begin(p));
game.tick(0,p);game.tick(6000,p);
assert.equal(game.status().state,'idle','Am gemeinsamen Startpunkt läuft kein Countdown');
p.set(0,0,-25.7);
const cast=enemies();
for(const part of ['Dornenkrone','Unterkiefer','Wurzelmantel','Hornkrallen']){
  const meshes=cast.map(o=>o.getObjectByName('Nachtgarten · '+part));
  assert(meshes.every(m=>m?.isMesh&&m.geometry.index.count>0));
  assert.equal(meshes[0].geometry,meshes[4].geometry);
  assert.notEqual(meshes[0].parent,meshes[4].parent);
  if(part==='Hornkrallen')assert.notEqual(meshes[0].skeleton,meshes[4].skeleton);
}
for(const t of [.28,.39,.49]){
  assert(ghoulSwing(0,t)===0);assert(ghoulSwing(t*.5,t)<0);
  assert.equal(ghoulSwing(t,t),1);assert.equal(ghoulSwing(t+.26,t),0);
}
assert.ok(game.begin(p));
const query=sceneQuery(T,scene,null);query.build();
const camera=new T.PerspectiveCamera(),ray=new T.Ray(),center=new T.Vector3(),a=new T.Vector3();
const crate=scene.getObjectByName('Parkdepot · Munitionskiste');
const aimAtDepot=()=>{
  camera.position.copy(crate.position).add(new T.Vector3(0,1.67,1.15));
  camera.lookAt(crate.position.x,crate.position.y+.22,crate.position.z);
  return game.supplyTarget(camera,query);
};
const firstDepot=aimAtDepot();assert.equal(firstDepot?.crate,true);
assert.deepEqual(game.collect(firstDepot).ammo,SUPPLY_CRATES[0].ammo);
assert.equal(game.collect(firstDepot),null);
const seen=new Set(),find=()=>{
  for(const body of enemies()){
    center.copy(body.position);center.y+=1.13;
    for(let i=0;i<8;i++){
      const bearing=i*Math.PI/4;
      a.set(Math.sin(bearing),0,Math.cos(bearing));ray.set(center.clone().addScaledVector(a,.94),a.negate());
      const hit=game.nearest(ray,1.8,.025);
      if(hit&&!seen.has(hit.actor.id))return hit;
    }
  }
  return null;
};
let time=0;
const step=(duration,surface=true)=>{for(let n=0;n<duration;n+=.05)game.tick(time+=50,p,surface);};
step(6,false);assert.equal(game.status().state,'ready');
step(6);assert.equal(game.status().total,5);
assert.equal(survivalEnemy(1,0).kind,'walker');
const first=game.status();assert.equal(first.state,'running');
const before=damage;
step(22);assert.ok(damage>before,'Ghoul-Angriffe ziehen tatsächlich Gesundheit ab');
for(let level=1;level<=7;level++){
  const {total}=survivalWave(level);assert.equal(game.status().standing,total);counts.push(total);
  const kinds=new Set();seen.clear();
  for(let i=0;i<total;i++){
    const hit=find();assert.ok(hit,`Jeder aktive Ghoul hat erreichbare Trefferzonen (Welle ${level}, Treffer ${i+1}/${total}, sichtbar: ${enemies().filter(e=>e.visible).length})`);
    seen.add(hit.actor.id);kinds.add(hit.actor.stats.kind);
    assert.ok(game.damage(hit.actor,900,0xf4c26d,hit.point,new T.Vector3(0,0,1)));assert.equal(hit.actor.alive,false);
    assert.ok(!game.damage(hit.actor,900,0xffffff,hit.point));
  }
  assert.equal(game.status().state,'break');
  if(level===1)assert.deepEqual([...kinds],['walker']);
  if(level===2)assert.ok(kinds.has('runner'));
  if(level>=3)assert.ok(kinds.has('brute'));
  step(1.7);
  if(level===1){
    assert.equal(aimAtDepot(),firstDepot,'Das Depot wird im nächsten Nachschubfenster wieder geöffnet');
    let item=null;
    for(const enemy of enemies()){
      const position=enemy.position;
      camera.position.copy(position).add(new T.Vector3(.2,.8,1.15));
      camera.lookAt(position.x,position.y+.09,position.z);
      item=game.supplyTarget(camera,query);
      if(item&&!item.crate)break;
    }
    assert.ok(item&&!item.crate,'Ghoul hinterlässt sichtbaren Nachschub');
    assert.ok(Object.values(game.collect(item).ammo).every(x=>x>0));assert.equal(game.collect(item),null);
  }
  step(survivalWave(level).breakTime+3.7);
  assert.equal(game.status().level,level+1);
}
assert.deepEqual(counts,[5,8,11,14,17,20,20]);assert.equal(game.status().allocated,GHOUL_LIMIT);
assert.ok(events.some(e=>e.kind==='won')&&sfx.some(e=>e.kind==='wave'));
game.restart();assert.equal(game.status().level,0);assert.ok(game.begin(p));step(6);
assert.equal(game.status().total,5);assert.equal(game.status().allocated,GHOUL_LIMIT,'vorbereitete Rigs werden wiederverwendet');
game.restart();assert.ok(game.begin(p));
for(let i=0;i<8;i++)game.tick(time+=500,p,true);
assert.equal(game.status().state,'running','Bei niedriger Bildrate läuft der Countdown in Echtzeit weiter');
console.log('Ghoul-Survival: alle Startwaffen, echte Angriffe, 7 Wellen, Gegnertypen, einmalige Beute und Neustart geprüft.');
