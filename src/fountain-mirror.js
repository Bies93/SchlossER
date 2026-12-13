// A separate opaque pass keeps the reflected scene small. No UI, interior,
// spray, player or recursive water draws. Reuse the projection between updates.
import {rain,moonlight} from './climate.js';
import {viewRanges} from './view-ranges.js';
import {stoneCover} from './stone-cover.js';
export function fountainMirror(T,scene,level,center,cores=[]){
  const view=new T.Scene(),eye=new T.PerspectiveCamera(),clip=new T.Matrix4(),vp=new T.Matrix4();
  const cameraPos=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3();
  const bounds=new T.Box3(new T.Vector3(-13.90,level-.005,center-9.15),new T.Vector3(13.90,level+.005,center+9.15));
  const frustum=new T.Frustum(),ranges=viewRanges(T),hidden=[];
  // The reflected camera clips the part of the stones under water.
  const cover=stoneCover(T,cores.filter(s=>s.center.y-s.radius>level),center);
  const blocked=b=>b.max.y<level-.002||!frustum.intersectsBox(b)||cover.hides(b);
  const uniforms={poolImage:{value:null},poolClip:{value:clip},poolEnabled:{value:0}};
  const lastPos=new T.Vector3(),lastDir=new T.Vector3();
  let target,last=-Infinity,previous,hemi,sun,high;
  function build(){
    const stone=new T.MeshLambertMaterial({color:0xb1a28e,side:T.DoubleSide});
    const wall=new T.MeshLambertMaterial({color:0xc2b3a5});
    const dark=new T.MeshLambertMaterial({color:0x343737});
    const canopy=new T.MeshLambertMaterial({color:0x34472a,side:T.DoubleSide});
    for(const m of [stone,wall,dark,canopy]){
      m.onBeforeCompile=s=>{
        s.vertexShader='varying float poolY;\n'+s.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          #ifdef USE_INSTANCING
            poolY=(modelMatrix*instanceMatrix*vec4(transformed,1.)).y;
          #else
            poolY=(modelMatrix*vec4(transformed,1.)).y;
          #endif`);
        s.fragmentShader='varying float poolY;\n'+s.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\nif(poolY<'+level.toFixed(3)+') discard;');
      };
    }
    hemi=new T.HemisphereLight(0xfff1de,0x897566,1.67);sun=new T.DirectionalLight(0xffe6c6,1.86);
    sun.position.set(-.85,.29,.54);view.add(hemi,sun);
    const box=new T.Box3();
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.isSkinnedMesh)return;
      const name=o.name;
      let m;
      if(/^Hugenottenbrunnen_|^Brunnen · /.test(name))m=stone;
      else if(/^ERL_SANDSTONE$|^ERL_STATUE$|^Gartenfassade/.test(name))m=wall;
      else if(/^ERL_GLASS$|^ERL_WOOD$|^Schloss · Schiefer/.test(name))m=dark;
      else if(name==='Bäume · Kronen'&&o.isInstancedMesh){
        if(!o.boundingBox)o.computeBoundingBox();
        box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);
        if(box.max.z<center-60||box.min.z>0||box.min.x>55||box.max.x< -55)return;
        if(!canopy.map&&o.material.map){
          canopy.color.setHex(0xb7c19a);canopy.map=o.material.map;canopy.alphaTest=.28;
        }
        m=canopy;
      }
      if(!m)return;
      const copy=o.isInstancedMesh?o.clone(false):new T.Mesh(o.geometry,m);
      copy.name=name;copy.material=m;copy.castShadow=copy.receiveShadow=false;
      copy.matrix.copy(o.matrixWorld);copy.matrixAutoUpdate=false;view.add(copy);
    });
    view.updateMatrixWorld(true);
    view.traverse(ranges.prepare);
    target=new T.WebGLRenderTarget(512,320);
    target.scissorTest=true;
    uniforms.poolImage.value=target.texture;
  }
  // Limit drawing to the part sampled by the entire pool, including all
  // displacements, blur taps and filtering. Keep the original projection for
  // reprojection between refreshes. If the pool straddles the camera use
  // the full target, as an extreme can then occur along a clipped edge.
  const crop=new T.Matrix4(),point=new T.Vector4();
  function restrict(){
    const {width:w,height:h}=target;
    let x0=1,y0=1,x1=0,y1=0;
    for(const x of [bounds.min.x,bounds.max.x])for(const z of [bounds.min.z,bounds.max.z]){
      point.set(x,level,z,1).applyMatrix4(clip);
      if(point.w<=.01){target.scissor.set(0,0,w,h);frustum.setFromProjectionMatrix(clip);return;}
      const u=.5+.5*point.x/point.w,v=.5+.5*point.y/point.w;
      x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
    }
    const wave=.38+.16*rain.value,dx=.24*wave+.012,dy=.54*wave+.015;
    const left=Math.max(0,Math.floor(w*(x0-dx))),bottom=Math.max(0,Math.floor(h*(y0-dy)));
    const right=Math.min(w,Math.ceil(w*(x1+dx))),top=Math.min(h,Math.ceil(h*(y1+dy)));
    const width=right-left,height=top-bottom;
    target.scissor.set(left,bottom,width,height);
    crop.set(w/width,0,0,(w-left-right)/width,0,h/height,0,(h-bottom-top)/height,0,0,1,0,0,0,0,1);
    frustum.setFromProjectionMatrix(crop.multiply(clip));
  }
  const oldColor=new T.Color();
  function reflect(renderer,camera,quality,prepare=false){
    camera.updateWorldMatrix(true,false);camera.getWorldPosition(cameraPos);
    const d=Math.hypot(cameraPos.x,cameraPos.z-center),now=performance.now();
    if(quality==='fast'||d>44||cameraPos.y<=level||
       !frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsBox(bounds)){
      uniforms.poolEnabled.value=0;return;
    }
    if(!target)build();
    const sharp=quality==='high';
    if(high!==sharp){
      high=sharp;previous=undefined;
      const w=sharp?896:576;
      target.setSize(w,Math.round(w*.625));
    }
    uniforms.poolEnabled.value=1-T.MathUtils.smoothstep(d,30,44);
    camera.getWorldDirection(forward);
    const stable=previous===camera.aspect&&lastDir.dot(forward)>.99996&&lastPos.distanceToSquared(cameraPos)<.0008;
    if(stable||(now-last<(quality==='high'?42:94)&&lastDir.dot(forward)>.97&&previous===camera.aspect))return;
    const night=moonlight.value>.5;
    sun.position.set(...(night?[-.46,.54,-.71]:[-.85,.32,.54]));
    sun.color.setHex(night?0xa9c8ff:0xffd4ae);
    sun.intensity=(night?1.09:2.33)*(1.-rain.value*.72);
    hemi.color.setHex(night?0xc2d6ff:0xd3e0fa);
    hemi.intensity=(night?1.14:1.55)*(1.+rain.value*.18);
    previous=camera.aspect;last=now;lastDir.copy(forward);lastPos.copy(cameraPos);
    eye.position.copy(cameraPos);eye.position.y=2*level-cameraPos.y;forward.y*=-1;
    up.setFromMatrixColumn(camera.matrixWorld,1);up.y*=-1;eye.up.copy(up);
    eye.lookAt(forward.add(eye.position));eye.fov=Math.min(120,camera.fov*1.14);
    eye.aspect=camera.aspect;eye.near=.04;eye.far=150;eye.updateProjectionMatrix();eye.updateMatrixWorld();
    clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    const prior=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),pending=renderer.shadowMap.needsUpdate;
    renderer.getClearColor(oldColor);
    try{
      renderer.shadowMap.needsUpdate=false;
      restrict();cover.update(eye.position);
      for(const o of view.children)if(o.isMesh&&!ranges.retain(o,blocked)){
        o.visible=false;hidden.push(o);
      }
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);
      // The opposite bank can introduce a material variant outside this
      // reflection's scissor. Compile it under the mirror's own lights.
      if(prepare)renderer.compile(view,eye);
      if(!renderer.autoClear)renderer.clear();
      renderer.render(view,eye);
    }finally{
      ranges.restore();
      for(const o of hidden)o.visible=true;
      hidden.length=0;
      renderer.setRenderTarget(prior);renderer.setClearColor(oldColor,alpha);renderer.shadowMap.needsUpdate=pending;
    }
  }
  return {uniforms,reflect,invalidate(){previous=undefined;last=-Infinity;}};
}
