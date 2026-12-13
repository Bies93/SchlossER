import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {NPCS} from '../src/npc-lines.js';
import {installHumans,createHuman} from '../src/human-character.js';

// This check exercises the JS shader-generation callbacks on the real
// skeletons. Image decoding and GLSL compilation are tested in the browser.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=await readFile(new URL('../assets/human-cast.glb',import.meta.url));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
installHumans(T,scene);

let checked=0;
const portraits=new Set(),tiles=new Set();
function checkSkinning(mesh,id){
  const g=mesh.geometry,{position,normal,skinIndex,skinWeight}=g.attributes;
  for(let i=0;i<position.count;i++){
    const total=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
    if(!(Math.abs(1-total)<.002))assert.fail(id+' ungültige Gewichte');
    for(let k=0;k<4;k++)if(!mesh.skeleton.bones[skinIndex.getComponent(i,k)])assert.fail(id+' ungültiger Knochen');
  }
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite),id);
}
for(const id of ['base','ghoulA','ghoulB','ghoulC',...Object.keys(NPCS)]){
  const rig=createHuman(T,id),{actor,costumeScalp}=rig,cloth=[],hair=[];
  actor.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const {material}=o;
    const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    assert.doesNotThrow(()=>material.onBeforeCompile(shader),
      'Shader für '+id+' · '+material.name+' kann nicht erzeugt werden');
    if(/^Cloth/.test(material.name))cloth.push(shader.fragmentShader);
    if(/^Hair/.test(material.name))hair.push(o);
    const g=o.geometry;
    if(id.startsWith('ghoul')){
      assert.ok(!g.attributes.handDetail&&!g.attributes.cut&&!g.attributes.cutEdge);
    }else if(/^Skin/.test(material.name)){
      const detail=g.attributes.handDetail;
      assert.equal(detail.count,g.attributes.position.count);
      const nails=new Set();
      for(let i=0;i<detail.count;i++)if(detail.getZ(i)>.35){
        nails.add(o.skeleton.bones[g.attributes.skinIndex.getX(i)].userData.name);
      }
      assert.equal(nails.size,10,'Nagelbetten aller Finger von '+id);
      assert.ok(g.morphTargetsRelative&&g.morphAttributes.position.length>=4);
      assert.ok(shader.uniforms.features&&shader.fragmentShader.includes('beardMask'));
      tiles.add(shader.uniforms.portraitTile.value);portraits.add(g);checkSkinning(o,id);
    }else if(/^Cloth/.test(material.name)){
      assert.equal(g.attributes.cut.count,g.attributes.position.count);
      assert.ok(shader.fragmentShader.includes('edgeCavity'));
      tiles.add(shader.uniforms.portraitTile.value);
    }else if(/^Eye/.test(material.name)){
      assert.ok(shader.uniforms.irisColor&&shader.fragmentShader.includes('corneaP'));
    }else if((o.visible&&/^Hair/.test(material.name))||/^(Apron|LabCoatCotton)/.test(material.name)){
      checkSkinning(o,id);
    }
    checked++;
  });
  if(id==='guestJona')assert.ok(cloth.some(s=>s.includes('float seamPhase=')));
  if(id==='festZwanni')assert.ok(cloth.some(s=>s.includes('float teeth=')&&!s.includes('float seamPhase=')));
  if(id==='festAnni')assert.ok(cloth.some(s=>s.includes('float jersey=')&&!s.includes('float seamPhase=')));
  if(id==='grey'||id.startsWith('info'))assert.ok(costumeScalp&&hair.length&&hair.every(o=>!o.visible),
    'Die benutzerdefinierte Frisur ersetzt das GLB-Haar vollständig');
  if(id==='labPatient'){
    assert.ok(cloth.some(s=>s.includes('float placket=')&&s.includes('vec3 pants=')),'Bies trägt Hemd und Hose mit separaten dunklen Stoffen');
    assert.ok(hair.some(o=>o.visible&&o.material.customProgramCacheKey().includes('labPatient')),'Bies hat den eigenen Blondton');
  }
  if(id==='clubNiko')assert.ok(hair.some(o=>o.visible),'Niko hat eine sichtbare Frisur');
  if(id==='niklas'){
    const path=(d,out)=>{out.x=0;out.z=d;out.yaw=0;},idle=()=>rig.walk(.7,0,path,0,0,1);
    const hands=['hand_l','hand_r','thumb_01_l','thumb_01_r'].map(n=>rig.joint(n));
    idle();
    const baseline=hands.map(b=>b.quaternion.clone());
    rig.counterPose(.9,1,1,0,0,0);
    assert.ok(hands[1].quaternion.angleTo(baseline[1])>.25,'Kampfpose verwendet eigene Handrotation');
    const prop=rig.counterMount.getWorldQuaternion(new T.Quaternion());
    assert.ok(new T.Vector3(0,0,-1).applyQuaternion(prop).z>.98,'NPC-Prop zeigt nach vorn statt aus der Hand');
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(prop).y>.98,'NPC-Prop liegt aufrecht im Griff');
    idle();
    hands.forEach((b,i)=>assert.ok(b.quaternion.angleTo(baseline[i])<1e-5,'Patrouille setzt Handgelenk und Daumen zurück'));
  }
}
assert.equal(portraits.size,1+Object.keys(NPCS).length);
assert.equal(tiles.size,1,'Der gesamte menschliche Cast teilt sich die Detailtextur');
assert.ok(checked>100);
console.log(checked+' NPC-Materialien erzeugt: Outfits und Niklas’ Griff-/Patrouillenwechsel geprüft.');
