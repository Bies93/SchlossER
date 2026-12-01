import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {SUPPLY_CRATES,AMMO_LABELS,ghoulDrop} from './ghoul-survival.js';
import {sharedSet} from './surface-detail.js';

const MAX_DROPS=28;
export function ghoulSupplies(T,root,world,floorAt){
  const green=new T.MeshStandardMaterial({color:0x778163,roughness:.84,...sharedSet(T,'enamel',128)});
  const iron=new T.MeshStandardMaterial({color:0x45473c,roughness:.77,metalness:.34});
  const marker=new T.MeshStandardMaterial({color:0xc2a15d,roughness:.68,emissive:0x875519,emissiveIntensity:.23});
  const v=(...p)=>new T.Vector3(...p),target=v(),eye=v(),look=v(),delta=v(),ray=new T.Ray(),dummy=new T.Object3D();
  const drops=[],crates=[];
  const parcel=new RoundedBoxGeometry(.225,.108,.154,2,.014),straps=new T.BoxGeometry(.061,.112,.159);
  parcel.translate(0,.068,0);straps.translate(0,.069,0);
  const wear=[new T.InstancedMesh(parcel,green,MAX_DROPS),new T.InstancedMesh(straps,marker,MAX_DROPS)];
  for(const o of wear){o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(o);}

  const label=document.createElement('canvas');label.width=256;label.height=96;
  const c=label.getContext('2d');c.fillStyle='#beab77';c.fillRect(0,0,256,96);c.strokeStyle='#403c29';c.lineWidth=3;
  c.strokeRect(7,7,242,82);c.fillStyle='#3e3a27';c.textAlign='center';c.font='bold 34px monospace';c.fillText('NACHSCHUB',128,44);
  c.font='19px monospace';c.fillText('SCHLOSSGARTEN',128,71);
  const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
  const signMat=new T.MeshStandardMaterial({map,roughness:.94,emissive:0x6a5424,emissiveIntensity:.22});
  const boxGeo=new RoundedBoxGeometry(1,1,1,1,.038);
  const box=(group,m,w,h,d,x,y,z)=>{const o=new T.Mesh(boxGeo,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.receiveShadow=true;group.add(o);return o;};
  for(const [i,spec] of SUPPLY_CRATES.entries()){
    let [x,z]=spec.at;
    for(let n=0;world.blocked(x,z)&&n<36;n++){
      const a=n*2.39996323,r=1.0+.11*n;x=spec.at[0]+Math.cos(a)*r;z=spec.at[1]+Math.sin(a)*r;
    }
    if(world.blocked(x,z))continue;
    const y=floorAt(x,z),g=new T.Group();g.name='Parkdepot · Munitionskiste';g.position.set(x,y,z);g.visible=false;root.add(g);
    box(g,green,.72,.262,.44,0,.131,0);
    for(const s of [-1,1]){
      box(g,iron,.043,.262,.458,s*.300,.139,0);
      box(g,iron,.038,.254,.046,s*.258,.154,.219);
      box(g,marker,.044,.061,.022,s*.271,.235,.244);
      box(g,iron,.022,.036,.027,s*.271,.239,.251);
      box(g,iron,.758,.032,.033,0,.04,s*.205);
    }
    const cover=box(g,green,.742,.066,.466,0,.273,-.008);
    box(cover,iron,.05,.22,.71,-.36,.51,0);
    box(cover,iron,.05,.22,.71,.36,.51,0);
    const topSign=new T.Mesh(new T.PlaneGeometry(.415,.37),signMat);
    topSign.position.set(0,.505,-.11);topSign.rotation.x=-Math.PI*.5;cover.add(topSign);
    const sign=new T.Mesh(new T.PlaneGeometry(.315,.118),signMat);sign.position.set(0,.144,.222);g.add(sign);
    const item={id:'survival-crate-'+i,action:'survival-ammo',label:'Nachschub aufnehmen',ammo:spec.ammo,
      position:v(x,y+.22,z),group:g,cover,live:false,crate:true};
    crates.push(item);
    world.box?.(x-.35,z-.22,x+.35,z+.22,p=>g.visible&&Math.abs(p.y-y)<.60);
  }
  let serial=0;
  const labels=ammo=>Object.entries(ammo).map(([kind,n])=>'+'+n+' '+AMMO_LABELS[kind]).join(' · ');
  function drawPacks(){
    for(const [i,item] of drops.entries()){
      dummy.position.copy(item.position);dummy.position.y-=.088;
      dummy.rotation.set(0,item.yaw,0);dummy.updateMatrix();
      for(const o of wear)o.setMatrixAt(i,dummy.matrix);
    }
    for(const o of wear){o.count=drops.length;o.instanceMatrix.needsUpdate=true;}
  }
  function openCrate(c,open){
    c.live=!open;c.cover.rotation.x=open?-.68:0;c.cover.position.y=open?.374:.273;
    c.cover.position.z=open?-.112:-.008;
  }
  return {
    reset(){
      drops.length=0;drawPacks();
      for(const c of crates){c.group.visible=true;openCrate(c,false);}
    },
    refill(wave){
      if(crates.length)openCrate(crates[(wave-1)%crates.length],false);
      for(let i=drops.length-1;i>=0;i--)if(drops[i].wave+2<wave)drops.splice(i,1);
      drawPacks();
    },
    drop(p,wave,id){
      let x=p.x,z=p.z;
      for(let i=0;i<9;i++){
        const a=i/8*Math.PI*2,idX=p.x+Math.cos(a)*.5,idZ=p.z+Math.sin(a)*.5;
        if(!world.blocked(idX,idZ)){x=idX;z=idZ;break;}
      }
      if(drops.length>=MAX_DROPS)drops.shift();
      drops.push({id:'survival-loot-'+(++serial),wave,action:'survival-ammo',label:'Munition aufnehmen',
        ammo:ghoulDrop(wave,id),position:v(x,floorAt(x,z)+.088,z),yaw:serial*2.39996,live:true});drawPacks();
    },
    target(camera,query){
      camera.getWorldPosition(eye);camera.getWorldDirection(look);
      let best=-Infinity,hit=null;
      for(const pile of [crates,drops])for(const item of pile){
        if(!item.live||item.group?.visible===false)continue;
        target.copy(item.position);delta.subVectors(target,eye);const d=delta.length();
        if(d>3.1||d<.10)continue;
        const a=delta.dot(look)/d,score=a-d*.083;
        if(a<.68||score<=best||query.trace(ray.set(eye,delta.divideScalar(d)),d-.18,1,.035,true)!==Infinity)continue;
        best=score;hit=item;
      }
      return hit;
    },
    collect(item){
      if(!item?.live)return null;
      if(item.crate){if(!crates.includes(item))return null;openCrate(item,true);}
      else {const i=drops.indexOf(item);if(i<0)return null;item.live=false;drops.splice(i,1);drawPacks();}
      return {ammo:item.ammo,label:labels(item.ammo)};
    }
  };
}
