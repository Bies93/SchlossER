import {rainOnSurface} from './wet-surface.js';
import {stoneCover} from './stone-cover.js';
import {fountainMirror} from './fountain-mirror.js';
import {fountainRelief} from './fountain-relief.js';
import {LIGHTING} from './lighting.js';
import {LAMP_SITES} from './world-layout.js';
import {addFountainCarving} from './fountain-carving.js';
import {addFountainFind} from './fountain-quest.js';

const CY=-47,Y=.379,STADIUM=4.75,R=9.129;
const streams=[
  [-9.15,-47.10,-.31,.42,4.59],[9.13,-47.0,.29,.47,4.76],
  [-9.25,-46.92,-.63,1.03,.45],[9.15,-47.15,.73,-.92,.54],
  [-9.06,-47.10,.44,-.93,.39],[9.13,-46.91,-.49,1.08,.43]
];
// Narrow spillways below the four stone shells, with separate take-off
// velocities for the sheets that break away at the lip.
for(let j=0;j<4;j++)for(const n of [-1,0,1]){
  const a=j*Math.PI/2,s=Math.sin(a),c=Math.cos(a),r=1.53-.19*Math.abs(n);
  streams.push([3.17*s+n*.072*c,CY+3.17*c-n*.072*s,r*s+n*.123*c,r*c-n*.123*s,0,4.024]);
}

export function makeFountain(T,scene,original,quest,humans){
  if(!original)return {tick:()=>false,setPreset(){}};
  const group=new T.Group();group.name='Hugenottenbrunnen · Wasserregie';
  let basinFound=false;
  original.traverse(o=>{
    if(!o.isMesh)return;
    if(/Fountain_water/i.test(o.name))basinFound=true;
    if(/Fountain_water|Water_jets|Aerated_spray/i.test(o.name)){
      o.visible=false;o.castShadow=false;o.receiveShadow=false;
    }
  });
  if(!basinFound)return {tick:()=>false,setPreset(){}};
  scene.add(group);
  const find=quest?addFountainFind(T,group,Y,quest):null;
  const cores=addFountainCarving(T,group,original,CY,Y);
  fountainRelief(T,group,original,CY,humans);
  const t={value:0}, lamps={value:0}, night={value:0}, tint={value:new T.Color(0xd8e7e4)};
  const lightSites=LAMP_SITES.filter(p=>Math.abs(p.x)<19&&p.z<-50&&p.z>-68).slice(0,2);
  const lm=lightSites.map(p=>new T.Vector3(p.x,3.21,p.z));
  while(lm.length<2)lm.push(new T.Vector3(18.0,3.21,-62.0));
  const edge=new T.Shape();
  edge.moveTo(-STADIUM,-R);edge.lineTo(STADIUM,-R);
  edge.absarc(STADIUM,0,R,-Math.PI/2,Math.PI/2,false);edge.lineTo(-STADIUM,R);
  edge.absarc(-STADIUM,0,R,Math.PI/2,Math.PI*1.5,false);edge.closePath();
  const geo=new T.ShapeGeometry(edge,45);geo.rotateX(-Math.PI/2);
  const mirror=fountainMirror(T,scene,Y,CY,cores);
  const surface=new T.MeshPhysicalMaterial({color:0x40655f,roughness:.168,metalness:0,ior:1.333,envMapIntensity:.74});
  surface.onBeforeCompile=s=>{
    rainOnSurface(s);
    Object.assign(s.uniforms,mirror.uniforms);
    s.uniforms.erlWaterTime=t;s.uniforms.erlLamp=lamps;s.uniforms.erlNight=night;
    s.uniforms.erlLumA={value:lm[0]};s.uniforms.erlLumB={value:lm[1]};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 erlWaterWorld;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nerlWaterWorld=(modelMatrix*vec4(position,1.0)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 erlWaterWorld;
      uniform float erlWaterTime,erlLamp,erlNight;
      uniform vec3 erlLumA,erlLumB;
      uniform sampler2D poolImage;
      uniform float poolEnabled;
      uniform mat4 poolClip;
      float poolHash(vec2 q){
        vec3 a=fract(vec3(q.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float poolNoise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(poolHash(i),poolHash(i+vec2(1.,0.)),f.x),
          mix(poolHash(i+vec2(0.,1.)),poolHash(i+1.),f.x),f.y);
      }
      vec2 rings(vec2 p,vec2 origin,float k){
        vec2 q=p-origin;
        float r=length(q), phase=r*30.0-erlWaterTime*7.8+k;
        return q/max(.07,r)*cos(phase)*exp(-r*1.12)*.152*smoothstep(.025,.22,r);
      }
      float glint(vec3 reflected, vec3 light, float wav){
        vec3 a=normalize(light-erlWaterWorld);
        return pow(max(dot(reflected,a),0.0),mix(95.0,240.0,wav)) *
          (1.0-smoothstep(11.0,22.0,length(light-erlWaterWorld)));
      }`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 p=erlWaterWorld.xz;
        vec2 q=vec2(max(0.0,abs(p.x)-4.75),p.y+47.0);
        float rim=smoothstep(7.74,9.16,length(q));
        float line=smoothstep(9.045,9.129,length(q));
        float bed=poolNoise(p*1.94)*.6+poolNoise(p*5.2)*.4;
        float shoal=poolNoise(p*4.3+bed+vec2(.31,-.23)*erlWaterTime);
        float rill=poolNoise(p*6.92-shoal+vec2(-.21,.31)*erlWaterTime);
        float caustic=(1.-smoothstep(.0,.055,abs(shoal-rill*.67-.187)))*(1.-rainLoad*.68);
        float collar=smoothstep(.86,.995,rim)*(1.-line);
        float froth=smoothstep(.53,.87,rill)*collar;
        float basinLight=smoothstep(4.5,8.7,length(q));
        diffuseColor.rgb*=(.71+.52*bed+.19*caustic);
        float stoneBank=smoothstep(2.2,4.8,length(vec2(p.x,(p.y+47.)*1.2)));
        diffuseColor.rgb*=mix(vec3(.72,.83,.72),vec3(1.025,1.06,.96),stoneBank);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.101,.143,.106),rim*(.33+bed*.28));
        diffuseColor.rgb*=vec3(1.0-line*.34)*(1.0-.38*erlNight);
        diffuseColor.rgb*=mix(vec3(.64,.86,1.04),vec3(1.09,1.07,.91),basinLight);
        diffuseColor.rgb+=vec3(.31,.38,.32)*froth;
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 pW=erlWaterWorld.xz;
        vec2 drift=vec2(.16,.29)*erlWaterTime;
        vec2 field=pW*vec2(1.7,2.1)+drift;
        vec2 wind=vec2(poolNoise(field),poolNoise(field.yx+3.7))-.5;
        vec2 wave=.046*wind+.027*(vec2(shoal,poolNoise(field*3.4-drift*2.))-.5);
        wave+=.009*cos(vec2(dot(pW,vec2(6.1,13.2)),dot(pW,vec2(-16.7,5.3)))+wind*3.+erlWaterTime*1.75);
        wave+=rings(pW,vec2(-9.46,-46.68),.7)+rings(pW,vec2(9.42,-46.53),2.3);
        wave+=rings(pW,vec2(-9.88,-45.89),4.1)*.54+rings(pW,vec2(9.88,-48.07),1.0)*.54;
        wave+=rings(pW,vec2(-8.62,-48.03),.4)*.5+rings(pW,vec2(8.64,-45.83),2.6)*.5;
        wave+=.47*(rings(pW,vec2(0.,-42.30),.1)+rings(pW,vec2(0.,-51.70),2.1)
          +rings(pW,vec2(4.70,-47.),1.8)+rings(pW,vec2(-4.70,-47.),4.3));
        wave+=rainSlope(pW,length(vViewPosition))+.023*rainLoad*wind;
        wave+=vec2(.74,-.41)*.013*cos(dot(pW,vec2(4.61,-2.61))-erlWaterTime*2.7+shoal);
        wave*=1.-.39*line;
        vec3 waterNormal=normalize(vec3(-wave.x,1.0,-wave.y));
        normal=normalize(mat3(viewMatrix)*waterNormal);
      `)
      .replace('#include <opaque_fragment>',`vec3 reflection=reflect(normalize(erlWaterWorld-cameraPosition),waterNormal);
        float sparkle=glint(reflection,erlLumA,.65)+glint(reflection,erlLumB,.43);
        vec4 mirrorP=poolClip*vec4(erlWaterWorld,1.);
        vec2 uvPool=mirrorP.xy/max(.01,mirrorP.w)*.5+.5+wave*vec2(.24,.54);
        float edgeFade=1.-smoothstep(.437,.5,max(abs(uvPool.x-.5),abs(uvPool.y-.5)));
        vec4 reflected=texture2D(poolImage,uvPool);
        vec2 spread=vec2(.00062,.00142)*(1.+2.8*rainLoad+length(wave)*4.);
        reflected=.57*reflected+.215*(texture2D(poolImage,uvPool+spread)+texture2D(poolImage,uvPool-spread));
        float grazing=pow(1.-clamp(dot(waterNormal,normalize(cameraPosition-erlWaterWorld)),0.,1.),3.);
        vec3 image=reflected.rgb*(1.-.74*erlNight);
        vec3 lake=outgoingLight*.37+vec3(.013,.054,.058)*(1.-.81*erlNight);
        outgoingLight=mix(outgoingLight,vec3(.033,.137,.148)*(1.-.87*erlNight),.39);
        outgoingLight=mix(outgoingLight,lake*(1.-.44*grazing)+image*(.29+.48*grazing),
          reflected.a*edgeFade*poolEnabled);
        vec3 raySun=normalize(mix(vec3(-.85,.32,.54),vec3(-.46,.54,-.71),erlNight));
        float glitter=pow(max(0.,dot(raySun,reflection)),645.)*(1.-rainLoad*.88);
        outgoingLight+=mix(vec3(2.4,1.33,.58),vec3(.31,.48,.83),erlNight)*glitter*stoneBank;
        outgoingLight+=vec3(.023,.031,.028)*caustic*(1.-grazing)*(.42+.52*bed)*(1.-.82*erlNight);
        // Aerated water around the two main side jets. Reuse the moving
        // caustic field for foam breakup even on the fast renderer.
        float splash=length(vec2(abs(p.x)-9.44,p.y+46.6));
        float lace=(1.-smoothstep(.17,.95,splash+shoal*.25))*(.13+.48*smoothstep(.39,.8,rill));
        outgoingLight+=vec3(.68,.81,.83)*(lace+froth*.23)*(1.-.88*erlNight);
        outgoingLight*=(.66+.34*stoneBank)*(1.-.32*line);
        outgoingLight+=vec3(1.0,.48,.21)*sparkle*erlLamp*.68;
        #include <opaque_fragment>`);
  };
  surface.customProgramCacheKey=()=> 'erl-fountain-water-v4';
  const water=new T.Mesh(geo,surface);water.position.set(0,Y,CY);
  water.name='Becken · Wellen und Reflexion';water.receiveShadow=true;group.add(water);

  function position(j,u,out=new T.Vector3()){
    const [x,z,dx,dz,h,lip]=streams[j];
    const y=lip?lip-(lip-Y-.01)*u*u:Y+.014+4*h*u*(1-u);
    return out.set(x+dx*u,y,z+dz*u);
  }
  const jetMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:t,tint},
    vertexShader:`varying vec2 v;varying vec3 N,V;void main(){v=uv;
      vec4 p=modelViewMatrix*vec4(position,1.);V=-p.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float time;uniform vec3 tint;varying vec2 v;varying vec3 N,V;
      void main(){float f=1.-abs(dot(normalize(N),normalize(V)));
      float beads=.57+.43*pow(.5+.5*sin(v.x*188.-time*24.0+v.y*11.),3.);
      float wake=smoothstep(.0,.017,v.x)*(1.-smoothstep(.92,1.,v.x));
      gl_FragColor=vec4(tint*(.82+.67*f),wake*beads*(.42+f*.41));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const jets=[];
  for(let j=0;j<streams.length;j++){
    const curve=new T.CatmullRomCurve3(Array.from({length:22},(_,i)=>position(j,i/21)));
    const m=new T.Mesh(new T.TubeGeometry(curve,j<2?41:20,j===0?.034:j===1?.038:j<6?.016:j%3===1?.022:.010,6,false),jetMat);
    m.name='Wasserstrahl '+(j+1);m.renderOrder=2;group.add(m);jets.push(m);
  }
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:0xd9ebeb,transparent:true,opacity:.65,depthWrite:false}),438);
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled=false;drops.renderOrder=3;group.add(drops);
  // Soft spray particles drift away from each jet as they fall. Their
  // size is in world units so they do not fill the screen at the rim.
  const sprayGeo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const seeds=[];
  for(let i=0;i<320;i++){
    const [x,z,,,h]=streams[i%2];
    seeds.push(x,z,h,i*.61803398875%1);
  }
  sprayGeo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
  sprayGeo.instanceCount=seeds.length/4;
  const spray=new T.Mesh(sprayGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:t,tint},
    vertexShader:`attribute vec4 seed;
      uniform float time;
      varying vec2 coord;
      varying float strength;
      void main(){
        float phase=seed.w*137.;
        float u=fract(time*(.51+.16*fract(phase)) + seed.w);
        float jet=fract(seed.w*23.);
        float lift=4.*u*(1.-u)*seed.z*(.05+.94*jet*jet);
        float radius=(.035+u*.88)*(1.-jet*.63);
        vec2 lateral=vec2(cos(phase),sin(phase))*radius+vec2(sign(seed.x)*.28,.47)*u;
        vec4 v=modelViewMatrix*vec4(seed.x+lateral.x,.39+lift,seed.y+lateral.y,1.);
        v.xy+=position.xy*vec2(.41,.64)*(.55+.97*u);
        gl_Position=projectionMatrix*v;coord=uv*2.-1.;
        strength=.086*(1.-.49*jet)*smoothstep(0.,.04,u)*(1.-smoothstep(.88,1.,u));
      }`,
    fragmentShader:`varying vec2 coord;
      varying float strength;
      uniform vec3 tint;
      void main(){
        float a=max(0.,1.-dot(coord,coord));
        gl_FragColor=vec4(tint,a*a*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  spray.name='Feiner Sprühnebel';spray.renderOrder=3;spray.frustumCulled=false;
  spray.userData.noSceneQuery=true;group.add(spray);
  const foamMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:t,tint},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time;uniform vec3 tint;void main(){
      vec2 p=(v-.5)*2.0;float d=length(p),a=atan(p.x,p.y);
      float noise=.5+.5*sin(a*13.0+d*39.0+time*4.8)*sin(p.y*37.0-p.x*42.0);
      float ripple=pow(.5+.5*cos(d*24.-time*5.8),7.)*(.36+noise*.64);
      float cone=(1.0-smoothstep(.12,.99,d))*max(noise*.26,ripple);
      gl_FragColor=vec4(tint,cone*.49);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const square=new T.PlaneGeometry(1,1);square.rotateX(-Math.PI/2);
  const foam=new T.InstancedMesh(square,foamMat,streams.length),dummy=new T.Object3D();
  for(let j=0;j<streams.length;j++){
    const end=position(j,1),s=j<2?2.16:j<6?.92:j%3===1?1.31:.56;
    dummy.position.set(end.x,Y+.011,end.z);dummy.scale.set(s,1,s*.83);dummy.updateMatrix();foam.setMatrixAt(j,dummy.matrix);
  }
  foam.computeBoundingSphere();foam.renderOrder=1;group.add(foam);
  const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(0,2,CY),17);
  let elapsed=0,last=null,lastPaint=-1;
  // Drops never rotate. Keep their static scale and the homogeneous
  // component in place instead of composing 438 full transforms per tick.
  const dropPoint=new T.Vector3(),matrices=drops.instanceMatrix.array;
  const radii=Float64Array.from({length:drops.count},(_,i)=>.006+.014*((i*31%97)/97));
  for(let i=0;i<drops.count;i++)matrices[16*i]=matrices[16*i+10]=radii[i];
  function updateDrops(now){
    for(let i=0;i<drops.count;i++){
      const j=i<294?i%2:i%streams.length,u=(now*(j<2?.56:1.19)+i*.6180339)%1;
      const p=position(j,u,dropPoint),phase=i*2.39896+u*3.6,arc=Math.sin(u*Math.PI),k=arc*(j<2?.09+.33*u:.105);
      if(j<2)p.y-=.91*arc*((i*73%101)/101)**2;
      const m=i*16;
      matrices[m+5]=radii[i]*(1.11+u*1.24);
      matrices[m+12]=p.x+Math.sin(phase)*k;
      matrices[m+13]=p.y+Math.sin(phase*3.7)*.11*arc;
      matrices[m+14]=p.z+Math.cos(phase*1.57)*k;
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  updateDrops(0);
  function syncView(camera){
    camera.updateWorldMatrix(true,false);
    const d=Math.hypot(camera.matrixWorld.elements[12],camera.matrixWorld.elements[14]-CY);
    drops.visible=d<46;foam.visible=d<61;spray.visible=d<57;
    jets.forEach((m,i)=>m.visible=i<2||d<67);
    return d;
  }
  return {
    find,cover:stoneCover(T,cores,CY),
    reflect:mirror.reflect,invalidateMirror:mirror.invalidate,
    syncView,
    setPreset(id){
      lamps.value=LIGHTING[id]?.lamps??0;night.value=id==='night'?1:0;
      tint.value.setHex(id==='night'?0x748da0:0xebf4fa);
      drops.material.color.copy(tint.value);
    },
    stop(){last=null},
    tick(time,camera){
      const d=syncView(camera);
      if(d>86||!frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(bounds)){
        last=null;return false;
      }
      if(last===null)last=time;
      elapsed+=Math.min(.10,(time-last)*.001);last=time;
      if(time-lastPaint<38)return false;
      lastPaint=time;t.value=elapsed;
      if(d<46)updateDrops(elapsed);
      return true;
    }
  };
}
