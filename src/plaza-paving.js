// The existing plaza mesh contains the basement and passage cutouts.
// Keep its triangles intact so raycasts and the walking surface still agree.
export function plazaPaving(m){
  m.normalScale.setScalar(.60);
  m.customProgramCacheKey=()=> 'schlossplatz-granit-1';
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 platz;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nplatz=position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 platz;
      float pebble(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float worn(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(pebble(i),pebble(i+vec2(1.,0.)),f.x),mix(pebble(i+vec2(0.,1.)),pebble(i+1.),f.x),f.y);
      }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 court=abs(platz-vec2(0.,31.));
        float region=step(10.,platz.y)*step(platz.y,46.6)*step(court.x,44.);
        float belt=abs(max(court.x-34.,court.y-14.4));
        float margin=1.-step(.33,belt);
        float walk=1.-step(16.27,platz.y);
        float pad=1.-step(.26,max(court.x-1.82,court.y-1.65));
        float fine=1.-max(max(walk,margin),pad);
        vec2 size=mix(vec2(.62,.36),vec2(.237,.182),fine);
        vec2 tile=platz/size;
        float across=worn(platz*vec2(.4,.57));
        float aggregate=worn(platz*32.);
        tile+=.046*(vec2(aggregate,worn(platz*19.))-.5)*fine;
        float row=floor(tile.y);
        tile.x+=mod(row,2.)*.5+.32*pebble(vec2(row,3.2));
        vec2 unit=fract(tile),edge=min(unit,1.-unit)*size;
        float block=pebble(floor(tile));
        float nearFade=1.-smoothstep(.050,.174,max(length(dFdx(platz)),length(dFdy(platz))));
        float joint=min(edge.x,edge.y);
        float blur=min(.034,.32*max(length(fwidth(platz)),.001));
        float sett=smoothstep(.002-blur,.011+blur,joint);
        float mortar=mix(.88,sett,nearFade);
        float tonal=dot(diffuseColor.rgb,vec3(.21,.72,.07));
        vec3 stone=mix(vec3(.84,.90,.96),vec3(1.09,1.02,.92),block);
        stone=mix(stone,vec3(.62,.64,.65),margin*.88);
        float strip=1.-smoothstep(.025,.073,abs(belt-.34));
        float soil=exp(-max(0.,max(court.x-1.15,court.y-1.08))*2.7);
        float traffic=smoothstep(1.6,4.6,court.x+.8*across);
        float scale=(.89+.22*across)*(.84+.31*mix(.5,block,nearFade))*(.91+.18*aggregate);
        vec3 granite=stone*mix(.253,tonal,.10)*scale*(.51+.49*mortar);
        granite*=vec3(1.05,1.,.923);
        granite*=1.-.52*soil-.23*strip-.073*traffic;
        diffuseColor.rgb=mix(diffuseColor.rgb,granite,region);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,clamp(.65+.16*block+.14*(1.-mortar)+.085*traffic,.58,.96),region);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,region*.84));
        float relief=region*nearFade*(.0038*sett+.0007*aggregate+.0007*block);
        vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
        vec3 sx=cross(py,normal),sy=cross(normal,px);
        float det=dot(px,sx);
        normal=normalize(normal-sign(det)*(dFdx(relief)*sx+dFdy(relief)*sy)/max(abs(det),.0000001));
      `);
  };
  return m;
}
