import {viewRanges} from './view-ranges.js';
import {plantBatches} from './plant-batches.js';
import {HALL,WINGS,PORTALS} from './palace-openings.js';

// Project the whole padded box onto an opaque cross section of the palace.
// Extremes of each ratio lie on corners. Keep anything straddling a plane,
// grazing the silhouette or possibly seen through aligned open doors.
export function behindPalace(eye,box,through){
  const sign=eye.z>0?1:-1,d=sign*eye.z;
  if(d<12.85||eye.y<.15||eye.y>5.3)return false;
  const {min:a,max:b}=box;
  const near=d-(sign>0?b.z:-a.z),far=d-(sign>0?a.z:-b.z);
  if(near<=d+7.6)return false;
  const t=(d-7.25)/near,u=(d-7.25)/far;
  const left=eye.x+(a.x-eye.x)*(a.x<eye.x?t:u),right=eye.x+(b.x-eye.x)*(b.x>eye.x?t:u);
  if(left< -28.9||right>28.9||through&&(left<=1.68&&right>=-1.68))return false;
  return eye.y+(b.y-eye.y)*(b.y>eye.y?t:u)<13.4&&eye.y+(a.y-eye.y)*(a.y<eye.y?t:u)>.05;
}

export function surfaceVisibility(T,doors,player,cover){
  const portal=(x,z,w,d)=>new T.Box3(new T.Vector3(x-w,-.24,z-d),new T.Vector3(x+w,4.27,z+d));
  const west=portal(0,PORTALS.west.z,1.66,.62),east=portal(0,PORTALS.east.z,1.66,.62);
  const north=portal(-HALL.half,0,.49,1.7),south=portal(HALL.half,0,.49,1.7);
  const ranges=viewRanges(T);
  const hidden=[],bounds=new WeakMap(),eye=new T.Vector3(),actorBox=new T.Box3();
  const pool=new T.Box3(new T.Vector3(-15,-.4,-59),new T.Vector3(15,12,-35));
  let frustum,through,closed,interior,enabled,shadow,mask,seeHall,seeNorth,seeSouth;
  function begin(camera,view,layers,layer,refreshShadow){
    mask=layers;shadow=refreshShadow;frustum=view;
    enabled=layer===0&&layers===1;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const x=Math.abs(eye.x),z=eye.z,az=Math.abs(z);
    interior=eye.y>.3&&eye.y<4.2&&((x<HALL.half&&az<11.38)||(x<WINGS.outer&&az<WINGS.z));
    const seeWest=doors.west.progress>0&&view.intersectsBox(west);
    const seeEast=doors.east.progress>0&&view.intersectsBox(east);
    through=seeWest&&seeEast;
    closed=interior&&!seeWest&&!seeEast;
    // Keep the entire reveal alive while the eye is in either threshold.
    const threshold=x<4.4&&az<12.95;
    seeHall=interior||threshold||(z>11.4&&seeWest)||(z< -11.4&&seeEast);
    seeNorth=seeHall&&(eye.x<=-3.28||view.intersectsBox(north));
    seeSouth=seeHall&&(eye.x>=3.28||view.intersectsBox(south));
  }
  function blocked(b,zone){
    if(!frustum.intersectsBox(b))return true;
    if(zone==='outside'&&closed)return true;
    if(zone&&zone!=='outside')return false;
    if(closed)return b.min.z>12.85||b.max.z< -12.85||b.min.x>30||b.max.x< -30||b.min.y>5.1;
    // The opposite door, its seam and its arch are part of the view
    // through the near entrance, even when the far door blocks the garden.
    if(seeHall&&(eye.z>0?east:west).intersectsBox(b))return false;
    return behindPalace(eye,b,through);
  }
  let checkStones=false;
  function occluded(b){
    // Fine-grained ranges can be visible through tiny gaps in window
    // reveals and the archivolt. Keep the palace test at object granularity.
    return !frustum.intersectsBox(b)||checkStones&&cover.hides(b);
  }
  function rejectMesh(o,zone){
    if(o.children.length||!o.frustumCulled||o.isSkinnedMesh||o.geometry.morphAttributes.position)return false;
    if(zone==='hall'&&!seeHall||zone==='north'&&!seeNorth||zone==='south'&&!seeSouth)return true;
    // Animated instances (water, particles, etc.) supply their own culling.
    const g=o.geometry,source=o.isInstancedMesh?o:g;
    if(o.isInstancedMesh&&!o.userData.fixedInstances)return false;
    if(o.userData.plantTile&&!frustum.intersectsObject(o))return true;
    if(o.userData.fadeEnd){
      let visible=false;
      for(const root of o.userData.roots){
        if((root.x-eye.x)**2+(root.z-eye.z)**2<(o.userData.fadeEnd+.05)**2){visible=true;break;}
      }
      if(!visible)return true;
    }
    const pos=g.attributes.position;
    if(!pos||(pos.data??pos).usage!==T.StaticDrawUsage)return false;
    const version=(pos.data??pos).version;
    let item=bounds.get(o);
    if(!item||item.g!==g||item.version!==version){
      if(version||!source.boundingBox)source.computeBoundingBox();
      if(!source.boundingBox||source.boundingBox.isEmpty())return false;
      item={g,version,local:source.boundingBox.clone(),world:new T.Box3(),matrix:new T.Matrix4()};
      item.matrix.elements[0]=NaN;bounds.set(o,item);
    }
    if(!o.matrixWorld.equals(item.matrix)){
      item.matrix.copy(o.matrixWorld);
      item.world.copy(item.local).applyMatrix4(item.matrix).expandByScalar(o.userData.fixedInstances ? .72 : .12);
    }
    return blocked(item.world,zone);
  }
  function hide(o){hidden.push(o);o.visible=false;}
  function visit(o,zone,actor){
    if(!o.visible)return;
    const children=o.children,active=(o.layers.mask&mask)!==0;
    if(!children.length&&!o.isBone&&!active)return;
    if(o.isSkinnedMesh)o.updateMatrixWorld();
    else o.updateWorldMatrix(false,false);
    if(o.isLOD&&o.autoUpdate&&active)o.update(currentCamera);
    zone=o.userData.palaceZone||zone;
    if(o===player)actor=true;
    if(enabled&&o.userData.namedNpc){
      actor=true;
      if(!shadow){
        actorBox.min.setFromMatrixPosition(o.matrixWorld).addScalar(-3.2);
        actorBox.max.setFromMatrixPosition(o.matrixWorld).addScalar(3.2);
        if(blocked(actorBox,zone)||zone==='hall'&&!seeHall||zone==='north'&&!seeNorth||zone==='south'&&!seeSouth){
          hide(o);return;
        }
      }
    }
    if(enabled&&active&&o.isMesh&&!actor&&(!shadow||!o.castShadow)&&rejectMesh(o,zone)){
      hide(o);return;
    }
    if(enabled&&!shadow&&active&&o.isMesh&&!actor&&
       (!ranges.retain(o,occluded,revision)||o.userData.plantTile&&batches.collect(o,occluded,eye))){
      hide(o);return;
    }
    for(let i=0;i<children.length;i++)visit(children[i],zone,actor);
  }
  // Three r180 draws the shared shadow map once before the individual
  // views of an ArrayCamera. No colour views here. The real camera can
  // subsequently use all the usual occlusion, range and foliage filters.
  const depthEye=new T.ArrayCamera([]);
  depthEye.matrixAutoUpdate=false;
  const lastView=new T.Matrix4(),lastProjection=new T.Matrix4();
  let currentCamera,batches,revision=0,lastCover;
  function prepare(scene){
    if(batches)return;
    scene.traverse(ranges.prepare);
    batches=plantBatches(T,scene);
  }
  function restore(){
    ranges.restore();batches?.restore();
    for(let i=0;i<hidden.length;i++)hidden[i].visible=true;
    hidden.length=0;
  }
  function drawSun(renderer,scene,camera,sun){
    if(!renderer.shadowMap.needsUpdate)return;
    prepare(scene);
    sun.updateWorldMatrix(true,false);sun.target.updateWorldMatrix(true,false);
    sun.shadow.updateMatrices(sun);
    const light=sun.shadow.getFrustum(),outside=box=>!light.intersectsBox(box);
    // The light sees casters behind the player and behind the palace.
    // Only clip static triangles to the light's own orthographic volume.
    // Keep parent meshes alive for their children (e.g. window reveals).
    function caster(o){
      if(!o.visible)return;
      const active=depthEye.layers.test(o.layers);
      if(!active&&!o.children.length&&!o.isBone)return;
      if(o.isSkinnedMesh)o.updateMatrixWorld();
      else o.updateWorldMatrix(false,false);
      if(o.isLOD&&o.autoUpdate&&active)o.update(camera);
      if(active&&o.isMesh){
        if(!o.castShadow||o.frustumCulled&&!light.intersectsObject(o)){
          if(!o.children.length){hide(o);return;}
        }else if(!o.customDepthMaterial&&!o.material.displacementMap){
          const tile=o.userData.plantTile&&o.userData.fixedInstances&&!o.userData.fadeEnd&&!o.userData.farPlant;
          if(!ranges.retain(o,outside)||tile&&batches.collect(o,outside,eye)){
            hide(o);return;
          }
        }
      }
      for(const child of o.children)caster(child);
    }
    const clear=renderer.autoClear;
    try{
      depthEye.matrix.copy(camera.matrixWorld);depthEye.matrixWorldNeedsUpdate=true;
      depthEye.zoom=camera.zoom;
      caster(scene);batches.finish(true);
      renderer.autoClear=false;
      renderer.render(scene,depthEye);
      // r180 tags shadow uploads with the NEXT colour pass's frame ID.
      // Give the camera a fresh upload ID so it uses its own instance
      // matrices for the trees and carved figures, even without a mirror.
      renderer.info.render.frame++;
    }finally{
      renderer.autoClear=clear;
      restore();
    }
  }
  return {
    begin,drawSun,restore,
    update(scene,camera){
      prepare(scene);
      checkStones=!!cover&&enabled&&!shadow&&!blocked(pool);
      if(checkStones)cover.update(eye);
      // Wind, water and NPCs still animate when the observer stands still.
      // Object and portal checks still run on every frame.
      if(lastCover!==checkStones||!lastView.equals(camera.matrixWorld)||!lastProjection.equals(camera.projectionMatrix)){
        lastView.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix);
        lastCover=checkStones;revision++;
      }
      currentCamera=camera;visit(scene,null,false);batches.finish();
    },
    poolVisible(){return !enabled||!blocked(pool,null);}
  };
}
