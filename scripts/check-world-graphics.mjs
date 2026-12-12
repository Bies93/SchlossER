import assert from 'node:assert/strict';
import * as T from 'three';
import {worldFinish} from '../src/world-finish.js';
import {air,mist,rain,outdoors,setWeather} from '../src/climate.js';
import {parkAir} from '../src/park-air.js';
import {plazaPaving} from '../src/plaza-paving.js';
import {FESTIVAL} from '../src/festival-layout.js';

assert(!outdoors(0,0)&&!outdoors(-21,4)&&!outdoors(FESTIVAL.x,FESTIVAL.z));
assert(outdoors(8,43)&&outdoors(4,-22));
const scene=new T.Scene(),advance=parkAir(T,scene),ribbons=scene.children[0];
assert(setWeather('fair'));
advance(1,true,'fast');
assert(!ribbons.visible&&air.value===1);
const paving=plazaPaving(new T.MeshStandardMaterial());
const shader={...T.ShaderLib.standard,uniforms:{}};
paving.onBeforeCompile(shader);
assert.equal(shader.uniforms.rainLoad.value,0);
assert(setWeather('shower'));
assert.equal(shader.uniforms.rainLoad.value,1);
advance(.25,true,'normal');
const n=ribbons.geometry.instanceCount;
assert(n>0&&n<=ribbons.geometry.attributes.seed.count&&ribbons.visible);
advance(0,false,'normal');assert(!ribbons.visible);
assert(setWeather('haze')&&!setWeather('__proto__'));
assert.equal(rain.value,0);assert.equal(mist.value,1);
setWeather('fair');

let w=1280,h=720,destination=null,output=[],available=true;
const camera=new T.PerspectiveCamera(65,16/9,.08,1250);
const renderer={
  extensions:{has:()=>available},capabilities:{maxSamples:4},
  getContext:()=>({getInternalformatParameter:()=>[4],checkFramebufferStatus:()=>1,FRAMEBUFFER_COMPLETE:1}),
  shadowMap:{needsUpdate:true},
  getDrawingBufferSize:s=>s.set(w,h),setRenderTarget:t=>destination=t,
  render:()=>{assert.equal(renderer.shadowMap.needsUpdate,false);output.push(destination);}
};
const pass=worldFinish(T,renderer);
pass.begin(camera,'normal',false,true);
assert(destination?.depthTexture&&destination.samples===4&&destination.width===w);
pass.present();
assert.equal(output.length,2);
assert.equal(output[0].width,320);
assert(output[1]===null&&renderer.shadowMap.needsUpdate);
for(const [quality,allow] of [['normal',false],['fast',true]]){
  pass.begin(camera,quality,false,allow);pass.present();
  assert.equal(destination,null);assert.equal(pass.target,null);
}
w=3840;h=2160;
pass.begin(camera,'high',true,true);assert.equal(pass.target,null);
w=1920;h=1080;
pass.begin(camera,'high',true,true);pass.present();
assert.equal(pass.target.width,1920);pass.reset();
available=false;
const direct=worldFinish(T,renderer);
direct.begin(camera,'normal',false,true);direct.present();
assert(!direct.supported&&!destination);
console.log('OK: outdoor weather, wet paving, HDR composition, shadow state, resize and fallback');
