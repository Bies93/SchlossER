// Queue material programs of normally closed rooms. The queue is consumed
// after the first playable frame, without taking any object out of the world.
const pending=new WeakMap();

export function queueRoom(renderer,T,source,camera,roots,target=null){
  const enqueue=pending.get(renderer);
  if(!enqueue)return false;
  const lights=[],meshes=[],seen=new Set();
  for(const root of roots)root.traverse(o=>{
    if(!camera.layers.test(o.layers))return;
    if(o.isLight){lights.push(o);return;}
    if(!(o.isMesh||o.isSprite||o.isLine||o.isPoints))return;
    const m=o.material;
    if(!Array.isArray(m)){
      const key=[m.id,o.type,!!o.isInstancedMesh,!!o.instanceColor,!!o.geometry.attributes.color,!!o.geometry.attributes.tangent,
        !!o.geometry.morphAttributes.position].join('/');
      if(seen.has(key))return;
      seen.add(key);
    }
    meshes.push(o);
  });
  const scene=new T.Scene(),eye=camera.clone();
  // compileAsync reads lights/materials but doesn't draw or update transforms.
  // Non-owning references avoid cloning rigs and keep original parents intact.
  scene.children=lights.slice();
  enqueue({source,scene,eye,meshes,offset:0,lightCount:lights.length,target});
  return true;
}

export function roomPreload(renderer,getFrame=()=>null,playing=()=>false){
  const work=[];
  pending.set(renderer,task=>work.push(task));
  let cancelled=false,quietUntil=0,dx=0,dy=0,dz=0;
  // A timed-out idle callback can fire in the middle of a fast camera
  // sweep. Defer closed rooms until after the newly visible world has drawn.
  function observeCamera(camera){
    if(cancelled||!work.length)return;
    const m=camera.matrixWorld.elements;
    if((m[8]-dx)**2+(m[9]-dy)**2+(m[10]-dz)**2>.000016){
      quietUntil=performance.now()+240;
      dx=m[8];dy=m[9];dz=m[10];
    }
  }
  const idle=callback=>{
    if(window.requestIdleCallback)window.requestIdleCallback(callback,{timeout:420});
    else setTimeout(callback,70);
  };
  async function step(deadline){
    if(cancelled||!work.length)return;
    const inGame=playing();
    if(document.hidden||inGame&&performance.now()<quietUntil){
      setTimeout(()=>{if(!cancelled)idle(step);},document.hidden?500:160);
      return;
    }
    const task=work[0],{source,eye,scene,meshes,lightCount,target}=task;
    scene.environment=source.environment;scene.environmentIntensity=source.environmentIntensity;
    scene.environmentRotation.copy(source.environmentRotation);scene.fog=source.fog;
    // With no idle budget, advance by a single material on timeout.
    // The main menu and pause screen can use the full batch.
    const batch=inGame?((deadline?.timeRemaining()??0)>=8?3:1):12;
    const end=Math.min(task.offset+batch,meshes.length);
    for(;task.offset<end;task.offset++)scene.children.push(meshes[task.offset]);
    try{
      const previous=renderer.getRenderTarget();
      const destination=target??getFrame();
      let compiled;
      try{
        if(destination)renderer.setRenderTarget(destination);
        compiled=renderer.compileAsync(scene,eye);
      }finally{if(destination)renderer.setRenderTarget(previous);}
      await compiled;
    }catch(error){
      console.warn('Raum wird beim Betreten vorbereitet.',error);
      task.offset=meshes.length;
    }finally{
      scene.children.length=lightCount;
    }
    if(task.offset===meshes.length)work.shift();
    if(work.length&&!cancelled)idle(step);
  }
  return {
    observeCamera,
    run(){pending.delete(renderer);idle(step);},
    cancel(){pending.delete(renderer);cancelled=true;work.length=0;}
  };
}
