import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {surfaceVisibility} from '../src/surface-visibility.js';
import {viewRanges} from '../src/view-ranges.js';
import {guardLocalLights} from '../src/local-light-budget.js';
import {makeFountain} from '../src/fountain.js';

guardLocalLights(T);
const chunk=T.ShaderChunk.lights_fragment_begin;
for(const light of ['pointLight','spotLight'])assert(chunk.includes(light+'.color != vec3( 0.0 )'));
guardLocalLights(T);
assert.equal(chunk,T.ShaderChunk.lights_fragment_begin);

// Compare the filtered index with the original, including repeated frames,
// GPU upload ranges, empty draws, re-entry and both types of source buffer.
for(const indexed of [true,false]){
  const g=new T.BufferGeometry(),array=[],ix=[];
  for(let n=0;n<12;n++)for(let j=0;j<320;j++){
    const x=n*10,y=j*.01;
    array.push(x,y,0,1, x+.2,y,0,1, x,y+.2,0,1);
    const a=ix.length;ix.push(a,a+1,a+2);
  }
  const vertices=new T.InterleavedBuffer(new Float32Array(array),4);
  g.setAttribute('position',new T.InterleavedBufferAttribute(vertices,3,0));
  if(indexed)g.setIndex(ix);
  const object=new T.Mesh(g,new T.MeshStandardMaterial());
  object.name='ERL_SANDSTONE_CUT';
  object.position.set(1,0,-12);
  const child=new T.Mesh(new T.BoxGeometry());object.add(child);
  object.updateMatrixWorld(true);
  const ranges=viewRanges(T);ranges.prepare(object);
  let gpu;
  for(const [low,high] of [[20,90],[20,90],[20,50],[30,50],[200,250],[-5,200],[80,100],[-5,70],[25,70]]){
    assert(ranges.retain(object,b=>b.max.x<low||b.min.x>high));
    assert(child.visible);
    const part=object.geometry;
    if(part!==g){
      assert.equal(part.attributes.position,g.attributes.position);
      const attr=part.index;
      gpu??=attr.array.slice();
      for(const {start,count} of attr.updateRanges)gpu.set(attr.array.subarray(start,start+count),start);
      attr.clearUpdateRanges();
      const out=gpu.subarray(0,part.drawRange.count);
      let offset=0;
      for(let i=0;i<ix.length;i++){
        const x=1+g.attributes.position.getX(i);
        if(out[offset]===i)offset++;
        else assert(x<low||x>high,'lost an in-view vertex');
      }
      assert.equal(offset,out.length);
    }
    ranges.restore();assert.equal(object.geometry,g);
  }
}

// A long flower bed may cross the camera edge. The original transforms and
// colours must return for a shadow refresh and after turning around.
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.7,.08,1250);
const doors={west:{progress:0},east:{progress:0}};
const geometry=new T.BoxGeometry(.2,.3,.2),material=new T.MeshLambertMaterial();
const plants=[];
for(let n=0;n<2;n++){
  const tile=new T.InstancedMesh(geometry,material,12);
  tile.name='Sommerbeet · Rot / 1';tile.userData.plantTile=tile.userData.fixedInstances=true;
  for(let i=0;i<12;i++){
    tile.setMatrixAt(i,new T.Matrix4().makeTranslation(n,0,i<6?-54:-38));
    tile.setColorAt(i,new T.Color(i<6?0xff0000:0x00ff00));
  }
  plants.push(tile);scene.add(tile);
}
function visit(view,shadow=false){
  camera.updateMatrixWorld(true);
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  view.begin(camera,frustum,1,0,shadow);view.update(scene,camera);
}
camera.position.set(0,1.67,-47);
const beds=surfaceVisibility(T,doors,null);
for(const direction of [-1,1,-1]){
  camera.lookAt(0,1,-47+direction*8);
  visit(beds);
  const batch=scene.children.at(-1).children[0];
  assert(batch.visible&&batch.count===12);
  for(let i=0;i<12;i++)assert.equal(batch.instanceColor.array[i*3+(direction>0?1:0)],1);
  beds.restore();visit(beds,true);
  assert(!batch.visible&&plants.every(p=>p.visible&&p.count===12));beds.restore();
}
scene.clear();

// Front and rear details share one finish. Even with both doors shut,
// thin reveals can expose pixels of the far side through the front arch.
const shell=new T.PlaneGeometry(6,4,64,64),positions=shell.attributes.position;
for(let i=0;i<positions.count;i++)positions.setZ(i,positions.getY(i)<0?-11:11);
const reveal=new T.Mesh(shell,material);
reveal.name='ERL_SANDSTONE_CUT';reveal.position.y=2;scene.add(reveal);
scene.updateMatrixWorld(true);
const gate=surfaceVisibility(T,doors,null);
camera.position.set(0,1.67,43);camera.lookAt(0,2,0);
visit(gate);assert.equal(reveal.geometry,shell);assert(reveal.visible);gate.restore();
camera.position.z=0;camera.lookAt(0,1.67,-12);
for(let i=0;i<2;i++){
  visit(gate);
  assert(reveal.visible&&reveal.geometry.drawRange.count<shell.index.count);
  gate.restore();assert.equal(reveal.geometry,shell);
}
camera.position.z=43;camera.lookAt(0,2,0);
visit(gate);assert.equal(reveal.geometry,shell);gate.restore();
scene.clear();

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function asset(name){
  const buf=await readFile(new URL('../assets/'+name+'.glb',import.meta.url));
  return (await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')).scene;
}
const sculptures=await asset('skulpturen'),cast=await asset('human-cast');
scene.add(sculptures);
const fountain=makeFountain(T,scene,sculptures,null,cast);
scene.updateMatrixWorld(true);
const faces=scene.getObjectByName('Brunnen · Köpfe der Träger und Stifter');
const view=surfaceVisibility(T,doors,null,fountain.cover);
const all=faces.instanceMatrix,count=faces.count;
const matrix=new T.Matrix4(),v=new T.Vector3(),probe=new T.Raycaster(),rocks=[];
scene.traverseVisible(o=>{if(o.isMesh&&/Rock_layer/.test(o.name))rocks.push(o);});
let hidden=0;
for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  camera.position.set(19*Math.sin(angle),1.68,-47+19*Math.cos(angle));camera.lookAt(0,2,-47);
  visit(view);
  const subset=Array.from({length:faces.count},(_,j)=>new T.Matrix4().fromArray(faces.instanceMatrix.array,j*16));
  view.restore();assert.equal(faces.instanceMatrix,all);assert.equal(faces.count,count);
  for(let j=0;j<count;j++){
    faces.getMatrixAt(j,matrix);
    if(subset.some(m=>m.equals(matrix)))continue;
    hidden++;
    // Test actual vertices from the omitted head against the final rocks.
    for(let k=0;k<faces.geometry.index.count;k+=817){
      v.fromBufferAttribute(faces.geometry.attributes.position,faces.geometry.index.getX(k)).applyMatrix4(matrix).sub(camera.position);
      probe.far=v.length();probe.set(camera.position,v.normalize());
      assert(probe.intersectObjects(rocks,false).length>0,'uncovered sculpture removed');
    }
  }
  visit(view,true);assert.equal(faces.count,count);view.restore();
}
assert(hidden>0);
const fake={
  shadowMap:{needsUpdate:true},autoClear:true,getRenderTarget(){return null;},getClearAlpha(){return 1;},
  getClearColor(){},setClearColor(){},setRenderTarget(t){this.target=t;},calls:0,programs:0,
  compile(s,c){
    assert.equal(this.target.width,576);assert(c.position.y<.379);
    assert(s.children.some(o=>o.isDirectionalLight));
    assert(!this.shadowMap.needsUpdate);
    this.programs++;
  },
  render(s,c){
    this.calls++;assert(!this.shadowMap.needsUpdate);
    assert.equal(this.target.width,576);
    const {x,y,z,w}=this.target.scissor;
    assert(x>=0&&y>=0&&z>0&&w>0&&x+z<=576&&y+w<=360);
    assert(c.position.y<.379);
  }
};
camera.position.set(0,1.67,-23);camera.lookAt(0,1,-47);
fountain.reflect(fake,camera,'normal');fountain.reflect(fake,camera,'normal');
assert.equal(fake.calls,1);assert(fake.shadowMap.needsUpdate&&fake.target===null);
assert.equal(fake.programs,0);
fountain.invalidateMirror();fountain.reflect(fake,camera,'fast',true);
assert.equal(fake.programs,0);assert.equal(fake.calls,1);
fountain.reflect(fake,camera,'normal',true);
assert.equal(fake.programs,1);assert.equal(fake.calls,2);
assert(fake.shadowMap.needsUpdate&&fake.target===null);
camera.lookAt(0,100,-23);
fountain.invalidateMirror();fountain.reflect(fake,camera,'normal');assert.equal(fake.calls,2);
console.log('OK: local lights, partial draws, flower beds, fountain visibility and reflection state');
