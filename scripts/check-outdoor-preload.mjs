import assert from 'node:assert/strict';
import * as T from 'three';
import {surfaceVisibility} from '../src/surface-visibility.js';
import {prepareOutdoors} from '../src/outdoor-preload.js';

globalThis.document={hidden:false};
// Exercise the same culling and instance batching as normal gameplay. Do
// not assume that a warmup which finished all its passes is the only exit.
async function exercise(mode){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.8,.08,1250);
  const spawn=Object.assign(new T.Vector3(8,0,43),{eyeHeight:1.67});
  camera.position.copy(spawn);camera.position.y+=spawn.eyeHeight;
  camera.rotation.y=.19;camera.updateMatrixWorld();
  const original=camera.matrixWorld.clone(),visibility=surfaceVisibility(T,{west:{progress:0},east:{progress:0}});
  const shared=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
  const rear=new T.Mesh(shared,mat),west=new T.Mesh(shared,mat),east=new T.Mesh(shared,mat);
  rear.position.set(8,2,68);west.position.set(-49,1,-17);east.position.set(48,1,-19);
  const fountainMesh=new T.InstancedMesh(shared,mat,7);
  fountainMesh.position.set(0,1.1,-47);
  const below=new T.Mesh(shared,mat);
  below.layers.set(3);below.position.set(0,-2,-18);
  const closed=new T.Mesh(shared,mat);closed.visible=false;
  const sun=new T.DirectionalLight();
  sun.position.set(-80,50,45);sun.castShadow=true;
  const plaza=sun.shadow;
  fountainMesh.castShadow=below.castShadow=true;
  scene.add(sun,sun.target,rear,west,east,fountainMesh,below,closed);scene.updateMatrixWorld(true);
  const initialRange={...shared.drawRange},seen=new Set(),prepared=new Set();
  const viewport=new T.Vector4(1,2,735,481),scissor=new T.Vector4(5,2,205,202);
  const hdr=mode==='direct'?null:{};
  let bound=null,test=false,draws=0,mirrors=0,drained=false,stopped=false,location,clock=0;
  let polls=0,painted=false,depth=0,released=false;
  const gl={TIMEOUT_EXPIRED:1,fenceSync:()=>({}),flush(){},deleteSync(){drained=true;},
    clientWaitSync(fence,flags,timeout){
      assert.equal(timeout,0);
      return ++polls===1?gl.TIMEOUT_EXPIRED:0;
    }};
  const r={info:{render:{frame:0}},autoClear:true,shadowMap:{autoUpdate:true,needsUpdate:true},
    getContext:()=>gl,extensions:{has:()=>mode!=='direct'},
    getRenderTarget:()=>bound,setRenderTarget:t=>bound=t,
    getViewport:v=>v.copy(viewport),setViewport:(...v)=>v.length===1?viewport.copy(v[0]):viewport.set(...v),
    getScissor:v=>v.copy(scissor),setScissor:(...v)=>v.length===1?scissor.copy(v[0]):scissor.set(...v),
    getScissorTest:()=>test,setScissorTest:v=>test=v,
    async compileAsync(list,eye,src){
      assert.equal(src,scene);assert.equal(bound,hdr);
      for(const o of list.children){assert.equal(o.parent,scene);prepared.add(o);}
      if(mode==='cancel')stopped=true;
      if(mode==='compile failure')throw Error('compile failure');
    },
    render(src,eye){
      if(eye.isArrayCamera){
        depth++;
        assert.equal(eye.cameras.length,0);assert.equal(src,scene);
        assert.notEqual(sun.shadow,plaza);assert.equal(sun.shadow.mapSize.x,8);
        assert(!r.autoClear&&r.shadowMap.needsUpdate);
        assert(fountainMesh.visible&&fountainMesh.count===7);
        assert.deepEqual(shared.drawRange,initialRange);
        sun.shadow.map={dispose(){released=true;}};
        r.shadowMap.needsUpdate=false;
        if(mode==='shadow failure')throw Error('shadow failure');
        return;
      }
      draws++;
      assert.equal(src,scene);assert.notEqual(eye,camera);
      assert.equal(bound,hdr);assert(test&&!r.autoClear&&!r.shadowMap.needsUpdate&&!r.shadowMap.autoUpdate);
      assert.equal(viewport.z,2);
      const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
      src.traverseVisible(o=>{
        if(!o.isMesh||!o.layers.test(eye.layers)||!f.intersectsObject(o))return;
        assert(o.geometry.drawRange.count<=3);
        if(o.isInstancedMesh)assert.equal(o.count,1);
        seen.add(o);
      });
      if(mode==='render failure')throw Error('render failure');
    }
  };
  const garden={heightAt:()=>0,update(p){location=p;},wildlife:{update(dt){clock+=dt;}}};
  const fountain={syncView(){},reflect(){mirrors++;},invalidateMirror(){}};
  const run=()=>prepareOutdoors(T,r,scene,camera,{spawn,garden,fountain,visibility,sun,quality:'normal',target:hdr,
    cancelled:()=>stopped,yieldFrame:async()=>{if(polls===1)painted=true;}});
  if(mode.endsWith('failure'))await assert.rejects(run,new RegExp(mode));
  else await run();
  assert.equal(bound,null);assert(!test&&r.autoClear&&r.shadowMap.autoUpdate&&r.shadowMap.needsUpdate);
  assert.deepEqual(viewport.toArray(),[1,2,735,481]);assert.deepEqual(scissor.toArray(),[5,2,205,202]);
  assert.equal(location,spawn);assert.equal(clock,0);assert(camera.matrixWorld.equals(original));
  assert.equal(fountainMesh.count,7);assert.deepEqual(shared.drawRange,initialRange);
  assert(!closed.visible&&rear.visible&&east.visible&&west.visible&&fountainMesh.visible);
  assert.equal(sun.shadow,plaza);assert.equal(plaza.map,null);
  assert.equal(depth,mode==='hdr'||mode==='direct'||mode==='shadow failure'?1:0);
  assert.equal(released,depth===1);
  if(mode==='cancel')assert.equal(draws,0);
  if(mode==='hdr'||mode==='direct'){
    assert(drained&&painted&&polls===2&&draws>0&&mirrors===2);
    for(const o of [west,east,rear,fountainMesh])assert(seen.has(o));
    assert(!seen.has(closed)&&!seen.has(below));
    if(mode==='hdr')assert(prepared.has(rear)&&prepared.has(fountainMesh)&&!prepared.has(below));
    else assert.equal(prepared.size,0);
  }
}
for(const mode of ['hdr','direct','cancel','compile failure','render failure','shadow failure'])await exercise(mode);
console.log('Außenansichten, Ebenen, HDR, direkte Ausgabe, Abbruch und Wiederherstellung geprüft.');
