import assert from 'node:assert/strict';
import * as T from 'three';
import {surfaceVisibility,behindPalace} from '../src/surface-visibility.js';
import {addPortalFacade,palaceMaterials} from '../src/palace-facade.js';
import {PORTALS} from '../src/palace-openings.js';
import {triangleQuery,triangleIntersection} from '../src/triangle-query.js';
import {sceneQuery} from '../src/scene-query.js';
import {walkSurface} from '../src/walk-surface.js';
import {frameBudget} from '../src/frame-budget.js';
import {roomPreload,queueRoom} from '../src/room-preload.js';

const vec=(x,y,z)=>new T.Vector3(x,y,z);
const box=new T.Box3(vec(-3,0,-45),vec(3,12,-39));
assert(behindPalace(vec(2,1.67,25),box,false));
assert(!behindPalace(vec(2,1.67,25),box,true));
assert(!behindPalace(vec(55,1.67,25),box,false));
assert(!behindPalace(vec(0,8,25),box,false));
box.max.y=60;
assert(!behindPalace(vec(2,1.67,25),box,false));

const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.7,.08,500);
const doors={west:{progress:0},east:{progress:0}};
const view=surfaceVisibility(T,doors,null);
const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
const outside=new T.Mesh(geometry,material),hall=new T.Mesh(geometry,material);
outside.position.z=-33;outside.userData.palaceZone='outside';
hall.userData.palaceZone='hall';hall.castShadow=true;
scene.add(outside,hall);
const tiles=[-1,1].map(x=>{
  const tile=new T.InstancedMesh(geometry,material,1);
  tile.setMatrixAt(0,new T.Matrix4().makeTranslation(x,1,16));
  tile.setColorAt(0,new T.Color(x===1?0x112233:0x555544));
  tile.userData.plantTile=tile.userData.fixedInstances=true;
  scene.add(tile);return tile;
});
function draw(z,mask=1,shadow=false){
  camera.position.set(0,1.6,z);camera.updateMatrixWorld();
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  view.begin(camera,frustum,mask,0,shadow);view.update(scene,camera);
}
for(let i=0;i<2;i++){
  draw(26);
  assert(!hall.visible&&!outside.visible);
  const batch=scene.children.at(-1).children[0];
  assert(batch.visible&&batch.count===2&&tiles.every(o=>!o.visible));
  assert.deepEqual(batch.instanceColor.array,Float32Array.from(tiles.flatMap(o=>Array.from(o.instanceColor.array))));
  const version=batch.instanceMatrix.version;
  view.restore();
  assert(hall.visible&&outside.visible&&!batch.visible&&tiles.every(o=>o.visible));
  assert.equal(version,1);
}
draw(26,1,true);assert(hall.visible&&tiles.every(o=>o.visible));view.restore();
draw(26,3);assert(hall.visible&&outside.visible);view.restore();
draw(8);assert(hall.visible&&!outside.visible);view.restore();
doors.west.progress=.01;
draw(26);assert(hall.visible&&!outside.visible);view.restore();
doors.east.progress=1;
draw(26);assert(hall.visible&&outside.visible);view.restore();
draw(8);assert(hall.visible&&outside.visible);view.restore();

// Looking through one open entrance must show the other door and arch
// continuously, even before the camera crosses the threshold.
for(const [entry,exit] of [['west','east'],['east','west']]){
  const world=new T.Scene(),leaves=addPortalFacade(T,world,palaceMaterials(T,()=>material));
  const state={[entry]:{progress:1},[exit]:{progress:0}};
  const visibility=surfaceVisibility(T,state,null),sign=PORTALS[entry].side;
  const far=new T.Mesh(geometry,material);
  far.position.set(0,1.6,-sign*36);far.userData.palaceZone='outside';world.add(far);
  const frame=world.children.filter(o=>o.name.startsWith('Gartenportal ·'));
  const stop=new T.Mesh(geometry,material);
  stop.scale.set(2*PORTALS[exit].half,PORTALS[exit].spring+PORTALS[exit].rise,.012);
  stop.position.set(0,1.6,PORTALS[exit].z);world.add(stop);
  const panels=leaves[exit].flatMap(l=>l.mesh.children);
  const sight=new T.Raycaster();
  assert(panels.length&&frame.length);
  if(exit==='east')panels.push(...frame);
  for(const l of leaves[entry])l.mesh.rotation.y=l.closed-l.sign*1.57;
  for(const progress of [0,.03,.5,1]){
    state[exit].progress=progress;
    stop.visible=progress===0;
    for(const l of leaves[exit])l.mesh.rotation.y=l.closed-l.sign*progress*1.57;
    for(const z of [26,16,13.4,12.86,12.84,12,11,8,2]){
      camera.position.set(.13,1.68,sign*z);camera.lookAt(0,1.68,PORTALS[exit].z);
      camera.updateMatrixWorld();
      const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      visibility.begin(camera,f,1,0,false);visibility.update(world,camera);
      for(const o of panels){
        assert(o.visible,entry+' → '+exit+' at '+z+' m, progress '+progress+' lost '+o.name);
      }
      assert.equal(stop.visible,progress===0);
      if(progress===0||progress===1){
        // The camera is offset from the seam, so both rays hit real wood.
        for(const x of [-.48,.48]){
          sight.set(camera.position,vec(x,1.68,PORTALS[exit].z).sub(camera.position).normalize());
          const hit=sight.intersectObjects(panels,false).some(h=>h.object.visible&&h.object.parent.visible);
          assert.equal(hit,progress===0);
        }
      }
      if(z>=13.4)assert.equal(far.visible,progress>0);
      visibility.restore();
      assert.equal(stop.visible,progress===0);
      assert(far.visible);
    }
  }
}

const ground={position:{y:-.5}},floor=new T.Mesh(new T.PlaneGeometry(20,18,16,16),material);
floor.rotation.x=-1.52;floor.position.set(.2,.07,-3);floor.updateMatrixWorld();
const sample=walkSurface(T,[floor],ground),down=new T.Raycaster(vec(0,2,0),vec(0,-1,0),0,3);
for(let x=-11;x<=11;x+=.73)for(let z=-13;z<=8;z+=.91){
  down.ray.origin.set(x,2,z);
  assert(Math.abs(sample(x,z)-(down.intersectObject(floor)[0]?.point.y??ground.position.y))<1e-6);
}

const sphere=new T.SphereGeometry(1,28,21),intersect=triangleIntersection(T);
for(const g of [sphere,sphere.toNonIndexed()]){
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  mesh.scale.set(1.7,1.1,.8);mesh.position.set(1,1,-2);mesh.rotation.set(.16,.27,.39);mesh.updateMatrixWorld();
  const tree=triangleQuery(T,g);
  for(let i=0;i<80;i++){
    const ray=new T.Raycaster(vec(i*.055-1,.93,2),vec(.04,.01,-1).normalize(),i%3===0?4:0,i%5===0?2:10);
    const expected=ray.intersectObject(mesh)[0]?.distance??Infinity;
    const hit=any=>intersect(tree,ray.ray,mesh.matrixWorld,ray.near,ray.far,any);
    const distance=hit(false);
    assert(distance===expected||Math.abs(distance-expected)<1e-6);
    assert.equal(isFinite(hit(true)),isFinite(expected));
  }
}

const indexedScene=new T.Scene();
indexedScene.add(new T.Mesh(sphere,material));
const query=sceneQuery(T,indexedScene,null);
await query.build(async()=>{});
assert(Math.abs(query.trace(new T.Ray(vec(0,0,3),vec(0,0,-1)),5,1)-2)<.01);

const idle=[];
globalThis.window={addEventListener(){},requestIdleCallback:f=>idle.push(f)};
globalThis.document={hidden:false};globalThis.devicePixelRatio=2;
let ratio=0,target=null,prepared=0;
const renderer={info:{},getRenderTarget:()=>target,setRenderTarget:t=>target=t,
  async compileAsync(temp){
    assert.equal(target,1);assert(temp.children.length<=13);
    prepared+=temp.children.filter(o=>o.isMesh).length;
  }};
const mode={value:'free'},budget=frameBudget(renderer,{},mode,()=>{},r=>ratio=r);
for(const limit of [30,45,60]){
  mode.value=limit===60?'free':String(limit);budget.configure(1.35);
  let frames=0;
  for(let i=0;i<600;i++)if(!budget.skip(100+i*1000/60))frames++;
  assert.equal(frames,10*limit);
}
mode.value='adaptive';budget.configure(1.35);
for(let i=0;i<600;i++)budget.tick(100+i*50);
assert.equal(ratio,1);
for(let i=0;i<1750;i++)budget.tick(30100+i*16);
assert.equal(ratio,1.35);

const room=new T.Group();scene.add(room);
room.add(new T.PointLight());
for(let i=0;i<31;i++)room.add(new T.Mesh(geometry,material.clone()));
const preload=roomPreload(renderer);
assert(queueRoom(renderer,T,scene,camera,[room],1));preload.run();
while(idle.length)await idle.shift()();
assert.equal(prepared,31);assert.equal(target,null);

// While playing, a timeout is not a license to compile an entire room.
// A turn should yield to the new view even when the idle timeout expired.
let live=true;
const delayed=roomPreload(renderer,()=>null,()=>live);
assert(queueRoom(renderer,T,scene,camera,[room],1));delayed.run();
await idle.shift()({timeRemaining:()=>0});assert.equal(prepared,32);
await idle.shift()({timeRemaining:()=>12});assert.equal(prepared,35);
camera.rotation.y+=Math.PI;camera.updateMatrixWorld();delayed.observeCamera(camera);
await idle.shift()({timeRemaining:()=>0});assert.equal(prepared,35);
live=false;
await new Promise(resolve=>setTimeout(resolve,200));
while(idle.length)await idle.shift()();
assert.equal(prepared,62);assert.equal(target,null);
assert(room.parent===scene&&room.children.every(o=>o.parent===room));
console.log('OK: visibility, batches, ground, triangle queries, frame pacing and room compilation');
