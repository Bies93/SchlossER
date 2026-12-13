import assert from 'node:assert/strict';
import * as T from 'three';
import {surfaceVisibility} from '../src/surface-visibility.js';

// A sun looking down the -Z axis, the player looking away from the casters.
// Use a narrow light volume to split one merged facade and two tree tiles.
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.8,.08,1250);
const sun=new T.DirectionalLight();
sun.position.set(0,0,20);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:1,far:90});
sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target);
camera.position.set(0,0,10);camera.lookAt(0,0,15);camera.updateMatrixWorld();
const material=new T.MeshStandardMaterial(),geometry=new T.BoxGeometry();
const opaque=new T.Mesh(geometry,material);
opaque.castShadow=true;scene.add(opaque);
const off=new T.Mesh(geometry,material);off.castShadow=true;
off.position.x=30;scene.add(off);
const invisible=new T.Group();invisible.visible=false;
invisible.add(opaque.clone());scene.add(invisible);
const door=new T.Mesh(geometry,material);door.castShadow=true;door.position.x=21;
const trim=opaque.clone();trim.position.x=-20;door.add(trim);scene.add(door);
const sideRoom=opaque.clone();sideRoom.layers.set(3);scene.add(sideRoom);

const wall=new T.PlaneGeometry(32,3,640,12),facade=new T.Mesh(wall,material);
facade.castShadow=true;facade.name='ERL_SANDSTONE';scene.add(facade);
const tiles=[];
for(const dx of [-2,2]){
  const tile=new T.InstancedMesh(geometry,material,2);
  tile.castShadow=true;tile.userData.plantTile=tile.userData.fixedInstances=true;
  tile.setMatrixAt(0,new T.Matrix4().makeTranslation(dx,0,-12));
  tile.setMatrixAt(1,new T.Matrix4().makeTranslation(19,0,-12));
  tile.setColorAt(0,new T.Color(0x113355));tile.setColorAt(1,new T.Color(0x66cc99));
  tile.computeBoundingSphere();tiles.push(tile);scene.add(tile);
}
scene.updateMatrixWorld(true);scene.matrixWorldAutoUpdate=false;
const doors={west:{progress:0},east:{progress:0}},view=surfaceVisibility(T,doors);
let calls=0,fail=false;
const renderer={info:{render:{frame:0}},autoClear:true,shadowMap:{needsUpdate:true},
  render(root,eye){
    calls++;
    assert(eye.isArrayCamera&&eye.cameras.length===0&&!this.autoClear);
    const volume=sun.shadow.getFrustum(),casters=[];
    root.traverseVisible(o=>{
      if(o.isMesh&&o.castShadow&&o.layers.test(eye.layers)&&
         (!o.frustumCulled||volume.intersectsObject(o)))casters.push(o);
    });
    assert(casters.includes(opaque)&&casters.includes(trim)&&casters.includes(facade));
    assert(!casters.includes(off)&&!casters.includes(sideRoom)&&!casters.includes(invisible.children[0]));
    assert(!casters.some(o=>tiles.includes(o)));
    const batches=casters.filter(o=>o.isInstancedMesh);
    assert.equal(batches.length,1);assert.equal(batches[0].count,2);
    const g=facade.geometry;
    assert(g!==wall,'The light should only draw the central facade segments');assert(g.drawRange.count<wall.index.count);
    const indices=new Set(g.index.array.subarray(0,g.drawRange.count));
    for(let i=0;i<wall.attributes.position.count;i++){
      if(Math.abs(wall.attributes.position.getX(i))<=5)assert(indices.has(i));
    }
    if(fail)throw Error('interrupted shadow');
    this.shadowMap.needsUpdate=false;
  }
};
const depth=()=>view.drawSun(renderer,scene,camera,sun);
function checkRestored(){
  assert(renderer.autoClear&&off.visible&&!invisible.visible);
  assert.equal(facade.geometry,wall);
  assert(tiles.every(o=>o.visible&&o.castShadow&&o.count===2));
  assert(scene.children.at(-1).children.every(o=>!o.visible&&!o.castShadow));
}
depth();checkRestored();
depth();assert.equal(calls,1);assert.equal(renderer.info.render.frame,1);
fail=true;renderer.shadowMap.needsUpdate=true;
assert.throws(depth,/interrupted shadow/);checkRestored();
fail=false;depth();checkRestored();
assert.equal(calls,3);
console.log('Sonnenlicht, verdeckte Schattenwerfer, Baumgruppen, Fassaden und Wiederherstellung geprüft.');

