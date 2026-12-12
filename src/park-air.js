import {FESTIVAL} from './festival-layout.js';
import {randomSource} from './surface-detail.js';
import {rain,air,mist,moonlight} from './climate.js';

export function parkAir(T,scene){
  const rng=randomSource(71967),count=2350;
  const g=new T.InstancedBufferGeometry();
  // One camera-facing ribbon per sample. Modulo wraps whole world cells
  // outside the fade radius so drops never follow camera rotation or motion.
  g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));
  g.setIndex([0,1,2,0,2,3]);
  const data=Float32Array.from({length:count*4},rng);
  g.setAttribute('seed',new T.InstancedBufferAttribute(data,4));
  const mat=new T.ShaderMaterial({
    uniforms:{airTime:air,summerRain:rain,haze:mist,night:moonlight,
      tent:{value:new T.Vector4(FESTIVAL.x,FESTIVAL.z,FESTIVAL.halfX+.14,FESTIVAL.halfZ+.14)}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 seed;
      uniform vec4 tent;
      uniform float airTime,summerRain,haze,night;
      varying vec2 cell;
      varying vec4 tint;
      void main(){
        float wet=summerRain;
        vec2 shift=vec2(1.46,-.57);
        float speed=7.6+seed.w*3.1;
        float fall=fract(seed.y-airTime*speed/9.);
        float idle=airTime*.72+seed.y*24.;
        vec2 dryPath=shift*airTime*.21+vec2(cos(idle*.55),sin(idle*.71))*.42;
        vec2 path=seed.xz*26.+mix(dryPath,shift*airTime,wet);
        vec2 offset=mod(path-cameraPosition.xz+13.,26.)-13.;
        vec2 xz=cameraPosition.xz+offset;
        float y=mix(.26+seed.y*3.88+sin(idle*.9)*.26,fall*9.-.04,wet);
        vec3 p=vec3(xz.x,y,xz.y);
        float d=distance(cameraPosition,p);
        float fade=smoothstep(.64,2.,d)*(1.-smoothstep(8.3,12.85,d));
        if((abs(xz.x)<32.4&&abs(xz.y)<9.4)||(abs(xz.x)<7.1&&abs(xz.y)<12.4)||
          all(lessThan(abs(xz-tent.xy),tent.zw)))fade=0.;
        vec4 v=viewMatrix*vec4(p,1.);
        float width=mix(.0026+.0047*seed.w,.0018+.00061*d,wet);
        cell=vec2(position.x,position.y*2.-1.);
        v.x+=width*position.x;
        if(wet>.5){
          v.xyz+=mat3(viewMatrix)*vec3(-shift.x,speed,-shift.y)*position.y*.016;
          tint=vec4(mix(vec3(.64,.73,.81),vec3(.39,.49,.68),night),
            .33*fade*smoothstep(-.04,.17,y)*(1.-smoothstep(7.,8.85,y)));
        }else{
          v.y+=width*cell.y;
          float pulse=sin(idle*1.84)*.5+.5;
          float lawn=1.-smoothstep(-18.,-12.,xz.y);
          tint=vec4(mix(vec3(1.58,1.22,.64),vec3(2.4,1.94,.72),night),
            fade*(.10+.56*pulse*pulse)*mix(.33,1.,lawn)*(1.-haze*.85)*(1.-night*(1.-lawn)));
        }
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 cell;
      varying vec4 tint;
      void main(){
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.07,1.,dot(cell,cell))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const drift=new T.Mesh(g,mat);
  drift.name='Schlossgarten · Schwebeteilchen und Sommerregen';
  drift.visible=false;drift.frustumCulled=false;drift.renderOrder=5;
  drift.userData.noSceneQuery=true;scene.add(drift);
  return function update(dt,visible,quality){
    air.value+=dt;
    drift.visible=visible&&(rain.value>0||quality!=='fast'&&mist.value<.9);
    g.instanceCount=rain.value?(quality==='high'?count:quality==='normal'?1680:940):114;
  };
}
