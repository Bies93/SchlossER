import {rain,air} from './climate.js';

// Small waves from separate, free-running raindrops. The rings decay inside
// each cell and fade into the roughness term beyond the resolving distance.
export function rainOnSurface(shader){
  shader.uniforms.rainLoad=rain;shader.uniforms.rainTime=air;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    uniform float rainLoad,rainTime;
    vec2 rainSlope(vec2 p,float dist){
      if(rainLoad<.01||dist>13.)return vec2(0.);
      vec2 uv=p*2.9;
      vec3 r=fract(floor(uv).xyx*vec3(.1031,.1030,.0973));
      r+=dot(r,r.yzx+33.33);
      vec3 jitter=fract((r.xxy+r.yzz)*r.zyx);
      vec2 q=fract(uv)-.5-(jitter.xy-.5)*.24;
      float radius=length(q),age=fract(rainTime*(.93+jitter.y)+jitter.z);
      float x=radius-age*.46;
      float ring=cos(x*79.)*exp(-abs(x)*16.)*(1.-smoothstep(.05,.81,age));
      return q/max(radius,.015)*ring*.139*(1.-smoothstep(.29,.375,radius))
        *(1.-smoothstep(4.,13.,dist))*rainLoad;
    }
  `);
}
