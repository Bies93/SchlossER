// A separate opaque pass keeps the reflected scene small. No UI, interior,
// spray, player or recursive water draws. Reuse the projection between updates.
import {rain,moonlight} from './climate.js';
export function fountainMirror(T,scene,level,center){
  const view=new T.Scene(),eye=new T.PerspectiveCamera(),clip=new T.Matrix4(),vp=new T.Matrix4();
  const cameraPos=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3();
  const bounds=new T.Sphere(new T.Vector3(0,level,center),14.1),frustum=new T.Frustum();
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
      copy.material=m;copy.castShadow=copy.receiveShadow=false;
      copy.matrix.copy(o.matrixWorld);copy.matrixAutoUpdate=false;view.add(copy);
    });
    target=new T.WebGLRenderTarget(512,320);
    uniforms.poolImage.value=target.texture;
  }
  const oldColor=new T.Color();
  function reflect(renderer,camera,quality){
    camera.updateWorldMatrix(true,false);camera.getWorldPosition(cameraPos);
    const d=Math.hypot(cameraPos.x,cameraPos.z-center),now=performance.now();
    if(quality==='fast'||d>44||cameraPos.y<=level||
       !frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(bounds)){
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
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(view,eye);
    }finally{
      renderer.setRenderTarget(prior);renderer.setClearColor(oldColor,alpha);renderer.shadowMap.needsUpdate=pending;
    }
  }
  return {uniforms,reflect,invalidate(){previous=undefined;last=-Infinity;}};
}
