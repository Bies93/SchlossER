import {FESTIVAL} from './festival-layout.js';

// Single outdoor clock for foliage, water, sky, motes and falling rain.
// Keep the uniforms themselves stable across material recompiles.
export const air={value:0},rain={value:0},mist={value:0},moonlight={value:0};
export const seasons=Object.freeze({
  fair:{rain:0,mist:0},shower:{rain:1,mist:.32},haze:{rain:0,mist:1}
});
export function setWeather(id){
  if(!Object.hasOwn(seasons,id))return false;
  rain.value=seasons[id].rain;mist.value=seasons[id].mist;
  return true;
}
export function outdoors(x,z){
  return !(Math.abs(x)<32.4&&Math.abs(z)<9.3||Math.abs(x)<7.1&&Math.abs(z)<12.36||
    Math.abs(x-FESTIVAL.x)<FESTIVAL.halfX&&Math.abs(z-FESTIVAL.z)<FESTIVAL.halfZ);
}
export const windCode=`
 uniform float airTime,summerRain;
 float parkWind(vec2 xz){
   float phase=dot(xz,vec2(.284,-.162));
   float wave=sin(phase-airTime*1.72)+.37*sin(phase*2.7-airTime*2.97);
   float gust=.56+.44*sin(phase*.33-airTime*.62);
   return (wave*gust+.28+summerRain*.65)*(1.+summerRain*.38);
 }`;
export function windShader(shader){
  shader.uniforms.airTime=air;shader.uniforms.summerRain=rain;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+windCode);
}
