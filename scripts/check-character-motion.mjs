import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {installHumans,createHuman} from '../src/human-character.js';
import {NPCS} from '../src/npc-lines.js';
import {ghoulCostumes} from '../src/ghoul-costume.js';
import {SKINS} from '../src/deathmatch-round.js';
import {EQUIPMENT} from '../src/ego-assets.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const data=await readFile(new URL('../assets/human-cast.glb',import.meta.url));
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
installHumans(T,scene);
const route=(distance,out)=>{out.x=0;out.z=distance;out.yaw=0;};
const point=(rig,n)=>rig.joint(n).getWorldPosition(new T.Vector3()).sub(rig.actor.position);
const ids=['base',...Object.keys(NPCS)];
for(const id of ids){
  const rig=createHuman(T,id),body=rig.actor;
  for(const mode of ['walk','run','approach']){
    const period=mode==='walk'?1.04:mode==='run'?1.68:1.48*body.children[0].scale.y;
    const prev={};
    let correlation=0,arms=0,feet=0;
    for(let i=0;i<=24;i++){
      const d=i*period/24,t=d/(mode==='walk'?1.25:mode==='run'?3.5:2.37);
      body.position.set(0,rig.groundedY(0),d);
      if(mode==='walk')rig.walk(t,d,route,0,0,0);
      else if(mode==='run')rig.run(t,d,route,0,3.5);
      else rig.boxPose(t,d,1,0,1,0);
      const hand=point(rig,'hand_l').z-point(rig,'hand_r').z;
      const foot=point(rig,'foot_l').z-point(rig,'foot_r').z;
      correlation+=hand*foot;arms+=hand*hand;feet+=foot*foot;
      for(const s of ['l','r']){
        const wrist=point(rig,'hand_'+s),elbow=point(rig,'lowerarm_'+s),shoulder=point(rig,'upperarm_'+s);
        const angle=wrist.clone().sub(elbow).angleTo(elbow.clone().sub(shoulder));
        const message=id+' '+mode+' '+s+' '+i;
        assert(angle>.085&&angle<2.1,message+' elbow '+angle);
        assert(wrist.x*(s==='l'?1:-1)>.069,message+' wrist crosses body');
        if(prev[s])assert(wrist.distanceTo(prev[s])<.17,message+' wrist jump');
        prev[s]=wrist;
      }
    }
    const ratio=correlation/Math.sqrt(arms*feet);
    assert(ratio<-.55,id+' '+mode+' arms must oppose the same-side feet: '+ratio);
  }
  for(const lead of [-1,1]){
    const hand=lead===1?'hand_l':'hand_r';
    rig.boxPose(1,1,0,1,lead,0);const home=point(rig,hand);
    rig.boxPose(1,1,0,1,lead,1);const extended=point(rig,hand);
    assert(extended.z>home.z+.28,id+' guard to contact');
  }
}
// The eight player models have different arm lengths. Check the visible
// hand positions in prop space after the complete skeleton has updated.
for(const id of SKINS){
  const rig=createHuman(T,id,{replica:true}),mount=rig.counterMount;
  assert.equal(rig.npcInfo,null);
  for(const spec of EQUIPMENT){
    const gear={device:{left:new T.Vector3()},spec,kick:0,guard:0,jab:0,lead:0,aim:1,lower:0,reload:-1,wall:0};
    for(const [speed,duck,pitch] of [[0,0,0],[4,0,.26],[1,1,-.28]]){
      rig.multiplayerPose(1,.29,speed,pitch,duck,1,gear);
      rig.actor.updateMatrixWorld(true);
      const hand=side=>mount.worldToLocal(rig.joint('index_03_'+side).getWorldPosition(new T.Vector3()));
      const contact=new T.Vector3().fromArray(spec.fore);
      contact.z=Math.max(contact.z,-.34);
      assert.ok(hand('l').distanceTo(contact)<.12,id+' '+spec.kind+' support hand');
      assert.ok(hand('r').distanceTo(new T.Vector3().fromArray(spec.grip))<.12,id+' '+spec.kind+' hand');
    }
  }
}
console.log(SKINS.length+' Deathmatch-Figuren und '+EQUIPMENT.length+' Modelle in drei Haltungen geprüft.');
const dress=ghoulCostumes(T);
for(let slot=0;slot<4;slot++){
  const rig=dress(slot),actor=rig.actor,jaw=actor.getObjectByName('Nachtgarten · Unterkiefer');
  actor.traverseVisible(o=>{
    if(!o.isMesh)return;
    const {position,normal,skinIndex,skinWeight}=o.geometry.attributes;
    for(const a of [position,normal])assert(a.array.every(Number.isFinite));
    if(skinIndex){
      assert.equal(skinIndex.count,position.count);
      assert(skinIndex.array.every(j=>j<o.skeleton.bones.length));
      for(let i=0;i<skinWeight.count;i++)assert(Math.abs(new T.Vector4().fromBufferAttribute(skinWeight,i).manhattanLength()-1)<.01);
    }
  });
  for(const type of ['walker','runner','brute']){
    rig.pose(1,.17,.97,0,0,0,.4,0,0,0,type);
    const neutral=jaw.parent.rotation.x;
    rig.pose(1.3,.29,.02,1,0,0,.4,0,0,0,type);
    assert(jaw.parent.rotation.x>neutral+.14);
    actor.updateMatrixWorld(true);
    actor.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
  }
}
console.log(ids.length+' Figuren mit gegenläufigem Armschwung, kontinuierlichen Handbahnen und beidseitiger Deckung sowie vier Ghoul-Modelle geprüft.');
