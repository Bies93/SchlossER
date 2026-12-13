// The palace hides the plaza behind the player and most of the park. Visit
// their render lists while the loading screen is up, without moving the player
// or ticking the simulation. Three compiles shaders for the current target,
// but only a real draw also binds vertex buffers, uniforms and texture maps.
const turn=Math.PI*2/3;

function withTarget(renderer,target,run){
  const before=renderer.getRenderTarget();
  try{
    if(target!==before)renderer.setRenderTarget(target);
    return run();
  }finally{
    if(target!==before)renderer.setRenderTarget(before);
  }
}

// Submit one primitive per mesh, using its original GPU buffers. Do not
// rasterise another full-size frame or rebuild the directional shadow map.
function drawSamples(T,r,scene,eye,target){
  const viewport=r.getViewport(new T.Vector4()),scissor=r.getScissor(new T.Vector4());
  const test=r.getScissorTest(),clear=r.autoClear,shadow=r.shadowMap;
  const auto=shadow.autoUpdate,refresh=shadow.needsUpdate;
  try{
    shadow.needsUpdate=shadow.autoUpdate=r.autoClear=false;
    withTarget(r,target,()=>{
      r.setViewport(0,0,2,2);
      r.setScissor(0,0,2,2);r.setScissorTest(true);
      r.render(scene,eye);
    });
  }finally{
    r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(test);
    shadow.autoUpdate=auto;shadow.needsUpdate=refresh;r.autoClear=clear;
  }
}

// A fence lets the driver finish deferred linking and uploads while the UI
// can still paint. Avoid blocking readbacks and unbounded waits on lost GPUs.
async function drain(r,yieldFrame,cancelled){
  const gl=r.getContext();
  if(!gl.fenceSync||cancelled()||document.hidden)return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return;
  try{
    gl.flush();
    const until=performance.now()+4000;
    while(!cancelled()&&!document.hidden&&performance.now()<until&&
      gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await yieldFrame();
  }finally{gl.deleteSync(fence);}
}

// Compile the actual depth variants, including alpha-tested leaves and
// instanced stonework. A temporary wide shadow covers every garden sector
// without moving the sun or overwriting the full-resolution plaza shadow.
function prepareSun(r,scene,eye,visibility,sun){
  const original=sun.shadow,pending=r.shadowMap.needsUpdate;
  const sample=original.clone();
  sample.mapSize.set(8,8);
  Object.assign(sample.camera,{left:-600,right:600,top:600,bottom:-600,near:-600,far:900});
  sample.camera.updateProjectionMatrix();
  try{
    sun.shadow=sample;r.shadowMap.needsUpdate=true;
    visibility.drawSun(r,scene,eye,sun);
  }finally{
    sun.shadow=original;r.shadowMap.needsUpdate=pending;
    sample.dispose();
  }
}

export async function prepareOutdoors(T,r,scene,camera,{spawn,garden,fountain,visibility,quality,sun,target,yieldFrame,
  cancelled=()=>false,progress=()=>{}}){
  const eye=new T.PerspectiveCamera(104,2.4,camera.near,camera.far);
  const view=new T.Frustum(),vp=new T.Matrix4(),point=new T.Vector3();
  const drawn=new WeakMap(),stage=new T.Scene(),parallel=r.extensions.has('KHR_parallel_shader_compile');
  const plans=[
    ['Schlossplatz',spawn.x,spawn.z,[Math.PI,Math.PI-turn,Math.PI+turn]],
    ['Schlossgarten',0,-19,[0,turn,-turn],true],
    ['Hugenottenbrunnen',0,-68,[Math.PI,0],true],
    ['Ostgarten',-4,-115,[0,-turn]],
    ['Seerosenteich',40,-195,[-turn,0,turn]]
  ];
  async function sample(){
    view.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
    visibility.begin(eye,view,1,0,false);
    const hidden=[],ranges=new Map(),instances=[];
    function limit(range){
      if(range.count<=3)return;
      ranges.set(range,range.count);range.count=3;
    }
    try{
      visibility.update(scene,eye);
      scene.traverseVisible(o=>{
        if(!eye.layers.test(o.layers)||!(o.isMesh||o.isLine||o.isPoints)||
           o.frustumCulled&&!view.intersectsObject(o))return;
        const g=o.geometry;
        // A visibility pass may substitute a separate partial index on the
        // same object. It needs its own first upload.
        if(!o.children.length&&drawn.get(o)===g){
          hidden.push(o);o.visible=false;return;
        }
        drawn.set(o,g);
        if(parallel&&!o.children.length)stage.children.push(o);
        if(o.isInstancedMesh){instances.push([o,o.count]);o.count=Math.min(o.count,1);}
        if(Array.isArray(o.material))g.groups.forEach(limit);
        else limit(g.drawRange);
      });
      if(stage.children.length){
        // Original parents, transforms and scene lights remain intact.
        await withTarget(r,target,()=>r.compileAsync(stage,eye,scene));
      }
      if(!cancelled())drawSamples(T,r,scene,eye,target);
    }finally{
      stage.children.length=0;
      for(const [range,count] of ranges)range.count=count;
      for(const [o,count] of instances)o.count=count;
      for(const o of hidden)o.visible=true;
      visibility.restore();
    }
  }
  try{
    for(const [label,x,z,angles,mirror] of plans){
      if(cancelled())return;
      progress(label);await yieldFrame();
      if(cancelled())return;
      point.set(x,garden.heightAt(x,z)??spawn.y,z);
      garden.update(point,performance.now(),quality);
      garden.wildlife.update(0,point,true);
      eye.position.copy(point);eye.position.y+=spawn.eyeHeight;
      for(const yaw of angles){
        eye.rotation.set(-.12,yaw,0,'YXZ');eye.updateMatrixWorld(true);
        fountain.syncView?.(eye);
        // This is a separate linear pass with its own shaders and framebuffer.
        if(mirror&&yaw===angles[0])fountain.reflect?.(r,eye,quality,true);
        await sample();
        if(cancelled())return;
      }
    }
    progress('Gartenschatten');await yieldFrame();
    if(cancelled())return;
    prepareSun(r,scene,eye,visibility,sun);
    await drain(r,yieldFrame,cancelled);
  }finally{
    garden.update(spawn,performance.now(),quality);
    garden.wildlife.update(0,spawn,true);
    fountain.syncView?.(camera);fountain.invalidateMirror?.();
    scene.traverseVisible(o=>{if(o.isLOD&&o.autoUpdate)o.update(camera);});
  }
}
