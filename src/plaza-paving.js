import {rainOnSurface} from './wet-surface.js';
// The existing plaza mesh contains the basement and passage cutouts.
// Keep its triangles intact so raycasts and the walking surface still agree.
// A single-channel contact field for the whole square, with a matching
// footprint on the sidewalks. Coordinates here match the perimeter meshes.
function courtShade(T,edges,trees){
  const c=document.createElement('canvas');c.width=1024;c.height=704;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.setTransform(6.4,0,0,6.4,512,128);g.lineCap='round';g.lineJoin='round';
  function contact(points,falloff){
    g.beginPath();g.moveTo(...points[0]);for(const pt of points.slice(1))g.lineTo(...pt);
    for(const [w,a] of falloff){g.strokeStyle='rgba(255,255,255,'+a+')';g.lineWidth=w;g.stroke();}
  }
  function shade(x,z,r,a){
    const fill=g.createRadialGradient(x,z,0,x,z,r);
    fill.addColorStop(0,'rgba(255,255,255,'+a+')');
    fill.addColorStop(.42,'rgba(255,255,255,'+(a*.52)+')');
    fill.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=fill;g.fillRect(x-r,z-r,r*2,r*2);
  }
  const front=[[10,.04],[6,.072],[4,.086],[2.5,.10],[1.55,.14],[.9,.15],[.45,.29]];
  for(const {a,b,type} of edges)if(type==='house'||type==='annex')contact([a,b],front);
  contact([[-33.3,-9.25],[-33.3,9.25],[-6.66,9.25],[-6.66,12.20],[6.66,12.20],[6.66,9.25],[33.3,9.25],[33.3,-9.25]],front);
  for(const s of [-1,1]){
    for(const x of [2.27,4.90,8.33,15,24.98,31.63])shade(x*s,x<6?13.07:10.22,.93,.36);
    for(const x of [11.8,19.5])contact([[s*x-1,11],[s*x+1,11]],[[1.7,.1],[.63,.19]]);
    shade(s*4.18,66.65,1.52,.72);
  }
  for(const {x,z} of trees){shade(x,z,5.3,.22);shade(x,z,1.9,.44);}
  shade(0,31,5.9,.33);shade(0,66.65,8.5,.37);
  const bytes=g.getImageData(0,0,c.width,c.height).data,alpha=new Uint8Array(c.width*c.height);
  for(let i=0;i<alpha.length;i++)alpha[i]=bytes[4*i+3];
  const tex=new T.DataTexture(alpha,c.width,c.height,T.RedFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function shadeCourt(T,edges,trees,plaza,walk){
  const field=courtShade(T,edges,trees);
  plazaPaving(plaza,field);
  walk.onBeforeCompile=shader=>{
    shader.uniforms.squareShade={value:field};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 streetUV;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstreetUV=(position.xz+vec2(80.,20.))/vec2(160.,110.);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D squareShade;varying vec2 streetUV;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.-texture2D(squareShade,streetUV).r;');
  };
  walk.customProgramCacheKey=()=> 'markt-gehweg-2';
}

export function plazaPaving(m,field=null){
  m.normalScale.setScalar(.60);
  m.customProgramCacheKey=()=> 'schlossplatz-granit-2';
  m.onBeforeCompile=shader=>{
    rainOnSurface(shader);
    shader.uniforms.squareShade={value:field};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 platz;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nplatz=position.xz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 platz;
      uniform sampler2D squareShade;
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
        float inner=step(10.,platz.y)*step(platz.y,46.6)*step(court.x,44.);
        vec2 pool=platz-vec2(0.,66.65);
        float radius=length(pool);
        float market=1.-smoothstep(6.78,6.80,radius);
        float region=max(inner,market);
        float contact=texture2D(squareShade,(platz+vec2(80.,20.))/vec2(160.,110.)).r;
        float belt=abs(max(court.x-34.,court.y-14.4));
        float margin=1.-step(.33,belt);
        float walk=1.-step(16.27,platz.y);
        float pad=1.-step(.26,max(court.x-1.82,court.y-1.65));
        float fine=1.-max(max(walk,margin),pad);
        vec2 size=mix(vec2(.62,.36),vec2(.237,.182),fine);
        vec2 tile=platz/size;
        // Concentric courses around the Paulibrunnen. Integer key counts
        // close every circle at its seam, including the staggered courses.
        float border=0.;
        if(market>0.){
          float course=floor((radius-4.16)/.22);
          float count=round(6.283185*(4.27+course*.22)/.253);
          tile=vec2(atan(pool.y,pool.x+.00001)*.15915494*count,(radius-4.16)/.22);
          size=vec2(.253,.22);
          border=max(1.-smoothstep(.072,.086,abs(radius-6.57)),1.-smoothstep(.058,.071,abs(radius-5.04)));
        }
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
        block=mix(.5,block,.21+.79*nearFade);
        float tonal=dot(diffuseColor.rgb,vec3(.21,.72,.07));
        vec3 stone=mix(vec3(.84,.90,.96),vec3(1.09,1.02,.92),block);
        float line=abs(max(court.x-3.23,court.y-3.08));
        float surround=(1.-smoothstep(.105,.129,line))*inner;
        float outer=(1.-smoothstep(.032,.050,abs(line-.23)))*inner;
        stone=mix(stone,vec3(.46,.51,.55),max(max(margin*.88,border),surround));
        stone*=1.+.21*outer;
        stone*=mix(vec3(1.),vec3(1.09,1.015,.91),market);
        float strip=1.-smoothstep(.025,.073,abs(belt-.34));
        float soil=exp(-max(0.,max(court.x-1.15,court.y-1.08))*2.7);
        float traffic=smoothstep(1.6,4.6,court.x+.8*across);
        float scale=(.89+.22*across)*(.84+.31*block)*(.91+.18*aggregate);
        // Chipped shoulders and mineral flecks sit inside the sawn joints.
        float chip=nearFade*(1.-smoothstep(.006,.026,joint))*smoothstep(.57,.87,aggregate);
        float fleck=smoothstep(.71,.95,aggregate)*nearFade;
        float seamMoss=(1.-mortar)*smoothstep(.48,.81,across)*nearFade;
        float wearBand=smoothstep(.07,.58,abs(court.x-2.44));
        float low=clamp(.65*across+.24*worn(platz*1.48)+.11*aggregate,0.,1.);
        float film=rainLoad*region*smoothstep(.39,.694,low+.09*(1.-wearBand)+.042*(1.-block));
        vec3 granite=stone*mix(.246,tonal,.19)*scale*(.456+.544*mortar);
        granite=granite*(1.-.24*chip+.16*fleck)*mix(vec3(1.),vec3(.69,.78,.51),seamMoss*.73);
        granite*=mix(vec3(1.),vec3(.69,.745,.79),rainLoad*.68+film*.32);
        granite*=vec3(1.05,1.,.923);
        granite*=1.-.52*soil-.23*strip-.073*traffic;
        float splash=1.-smoothstep(4.05,4.98,radius+.36*(across-.5));
        granite*=mix(vec3(1.),vec3(.52,.61,.58),splash);
        diffuseColor.rgb=mix(diffuseColor.rgb,granite,region)*(1.-contact);
        diffuseColor.rgb*=1.-.48*exp(-abs(radius-4.13)*6.);
        diffuseColor.rgb*=1.-.20*(1.-smoothstep(.0,.19,max(court.x-1.81,court.y-1.64)));
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,clamp(.65+.16*block+.14*(1.-mortar)+.085*traffic,.58,.96),region);
        roughnessFactor=mix(roughnessFactor,mix(.51,.153,film)*(.88+.19*aggregate),rainLoad*region);
        roughnessFactor=mix(roughnessFactor,.38+.13*aggregate,splash*.76);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,region*.84));
        float relief=region*nearFade*((.0047*sett+.0011*aggregate+.0012*block-.0017*chip)*(1.-.86*film));
        vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
        vec3 sx=cross(py,normal),sy=cross(normal,px);
        float det=dot(px,sx);
        normal=normalize(normal-sign(det)*(dFdx(relief)*sx+dFdy(relief)*sy)/max(abs(det),.0000001));
        vec2 wetSlope=rainSlope(platz,length(vViewPosition));
        normal=normalize(mix(normal,nonPerturbedNormal,film*.67)+mat3(viewMatrix)*vec3(wetSlope.x,0.,wetSlope.y)*film);
      `);
  };
  return m;
}
