// The first-person pass uses its own small shadow frustum. Keep its lighting
// aligned with the palace when the camera turns, even though its eye is fixed.
import {egoContact} from './ego-contact.js';
import {LIGHTING} from './lighting.js';

export function egoLighting(T,stage,world,camera,context){
  const contact=egoContact(T);
  let quality='normal';
  const sky=new T.HemisphereLight(),sun=new T.DirectionalLight(),rim=new T.DirectionalLight(),
    flash=new T.PointLight(0xffac5d,0,1.05,2),bounce=new T.DirectionalLight(0xffe6c6,.4);
  stage.add(sky,sun,sun.target,rim,bounce,flash);
  const keyColor=new T.Color(),warm=new T.Color(0xffce98);
  const inverse=new T.Quaternion(),direction=new T.Vector3(),light=new T.Vector3(),up=new T.Vector3(0,1,0);
  sun.castShadow=true;
  const shadow=sun.shadow;
  shadow.mapSize.set(1024,1024);
  Object.assign(shadow.camera,{left:-.69,right:.69,top:.69,bottom:-.69,near:.18,far:3.85});
  shadow.camera.updateProjectionMatrix();shadow.bias=-.00023;shadow.normalBias=.0011;
  shadow.intensity=.87;
  sun.target.position.set(0,-.12,-.66);
  rim.position.set(1.3,.76,-1.7);bounce.position.set(-.83,.24,1.35);
  let night=false,inside=0,after=0,peak=0;
  function collect(){
    stage.traverse(o=>{
      if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.transparent)return;
      o.castShadow=!o.material.alphaTest;o.receiveShadow=true;
      if(o.castShadow)o.layers.enable(1);
    });
  }
  function preset(id){
    night=id==='night';
    const p=LIGHTING[id]??LIGHTING.dusk;
    direction.fromArray(p.direction).normalize();
    stage.environment=world.environment;
    sky.color.setHex(p.fill);sky.groundColor.setHex(p.bounce);
    keyColor.setHex(p.key);sun.color.copy(keyColor);rim.color.setHex(night?0x9ab8fc:0xc2dcff);
    bounce.color.setHex(night?0x99aee2:0xffe6ce);
  }
  function pulse(point,power){
    flash.position.copy(point);peak=power;after=1;flash.intensity=power;
  }
  function reset(){flash.intensity=after=0;}
  function tick(dt){
    const dark=(context?.()?.layer??0)!==0;
    inside+=((dark?1:0)-inside)*(1-Math.exp(-dt*6));
    if(after>0){
      after=Math.max(0,after-dt*17);
      flash.intensity=peak*after**1.8;
    }
  }
  function aim(){
    camera.getWorldQuaternion(inverse).invert();
    stage.environmentRotation.setFromQuaternion(inverse);
    light.copy(direction).applyQuaternion(inverse);
    // Warm overhead contribution in the cellar, with a continuous transition.
    light.x*=1-.56*inside;light.y+=.21+inside*1.14;light.z*=1-.60*inside;
    light.normalize();
    sun.position.copy(sun.target.position).addScaledVector(light,2.1);
    sky.position.copy(up).applyQuaternion(inverse);
    sky.intensity=(night?.51:.86)*(1-.32*inside);
    sun.color.copy(keyColor).lerp(warm,.69*inside);
    sun.intensity=(night?1.06:2.55)*(1-.18*inside);
    rim.intensity=(night?.78:1.04)*(1-.23*inside);
    bounce.intensity=(night?.35:.60)+.27*inside;
    stage.environmentIntensity=(night?.79:1.08)*(1-.38*inside);
  }
  function render(r,eye){
    const auto=r.autoClear,shadowPending=r.shadowMap.needsUpdate;
    aim();
    try{
      r.autoClear=false;r.clearDepth();
      r.shadowMap.needsUpdate=true;
      r.render(stage,eye);
      contact.draw(r,stage,eye,quality);
    }finally{
      r.autoClear=auto;r.shadowMap.needsUpdate=shadowPending;
    }
  }
  preset('dusk');
  return {preset,render,collect,pulse,reset,tick,aim,setQuality(mode){quality=mode;}};
}
