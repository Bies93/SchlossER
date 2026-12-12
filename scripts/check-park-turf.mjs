import assert from 'node:assert/strict';
import * as T from 'three';
import {plantParkTurf,bakeTurf,turfTiles,TURF_PROFILES,turfTriangleCap,turfBoxDist} from '../src/park-turf.js';
const root=new T.Group();
const coverage=(x,z)=>x>=-30&&x<=30&&z>=-100&&z<=-25&&Math.abs(x)>.95?1:0;
const roots=[{x:7,z:-45,r:.83}],bits=bakeTurf({coverage,roots});
const update=plantParkTurf(T,root,coverage,()=>0,roots,bits);
const meshes=root.children[0].children;
assert.equal(meshes.length,0);
const grids=turfTiles(coverage,roots,bits);
assert.deepEqual(grids,turfTiles(coverage,roots,null));
const coverSites=new Set(),fineSites=[];
for(const [layer,bins] of grids.entries())for(const {values} of bins){
  for(let i=0;i<values.length;i+=6){
    const x=values[i],z=values[i+1];
    assert.ok(Math.abs(x)>.949&&Math.hypot(x-7,z+45)>.829);
    const id=x+':'+z;
    if(layer===0)coverSites.add(id);else fineSites.push(id);
  }
}
assert.ok(fineSites.length>0&&fineSites.every(p=>coverSites.has(p)));
assert.ok(coverSites.size>36000); // roughly 10 independent patches / m² before paths and exclusions
let previous=0;
for(const [preset,profile] of Object.entries(TURF_PROFILES)){
  assert.ok(profile.fine.end<profile.base.end);
  let peak=0;
  const cap=turfTriangleCap(profile);
  for(const [x,z] of [[0,-65],[8,-45],[19,-59],[-22,-87],[0,-20]]){
    update({x,z},preset);
    const sum=meshes.filter(m=>m.visible).reduce((n,m)=>n+m.geometry.index.count*m.count/3,0);
    assert.ok(sum>0&&sum<=cap);peak=Math.max(peak,sum);
  }
  assert.ok(peak>previous);previous=peak;
  console.log('Rasen '+preset+': '+peak+'/'+cap+' Dreiecke vor Kameraculling (dichter Test).');
}
const count=()=>meshes.reduce((n,m)=>n+(m.visible?m.count:0),0);
update({x:0,z:-65},'fast');const fast=count();
update({x:0,z:-65},'high');assert.ok(count()>fast);
update({x:200,z:200});assert.ok(meshes.every(m=>!m.visible));
assert.equal(turfBoxDist({minX:0,maxX:7,minZ:0,maxZ:7},9,-1),5);
console.log('Rasen: Ausschlüsse und unabhängige Schichten geprüft.');

const p=new T.Vector3(),m=new T.Matrix4(),fineSet=new Set(fineSites);
for(let i=0;i<40;i++){
  update({x:i%2?7:-18,z:i%2?-45:-88},'high');
  for(const mesh of meshes)if(mesh.visible){
    assert.ok(!mesh.castShadow&&mesh.userData.noSceneQuery&&!mesh.material.transparent);
    mesh.computeBoundingSphere();
    for(let j=0;j<mesh.count;j++){
      mesh.getMatrixAt(j,m);p.setFromMatrixPosition(m);
      assert.ok((mesh.material.map?coverSites:fineSet).has(p.x+':'+p.z));
      assert.ok(mesh.boundingSphere.containsPoint(p));
    }
  }
}
assert.ok(meshes.length<grids[0].length);
