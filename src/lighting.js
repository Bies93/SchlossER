import {air,rain,mist,moonlight} from './climate.js';
import {addFixtures} from './street-light.js';
import {randomSource} from './surface-detail.js';
import {bakeMoon,bakeStars} from './sky-maps.js';

export const DEFAULT_LIGHT='dusk';
export const LIGHTING = Object.freeze({
  dusk:{sky:0x436d9e,horizon:0xffac74,fog:0xd9b7a0,cloud:0xffd5b6,fogDensity:.00313,
    direction:[-.85,.32,.54],disc:0xffc578,angular:.0084,aura:.49,stars:0,clouds:.39,
    key:0xffd5a5,power:3.21,fill:0xb5d2fd,bounce:0x99917a,hemi:1.16,
    exposure:1.02,env:'dusk',reflection:.65,lamps:.53,window:.37,shadow:[77,58,.037]},
  night:{sky:0x09172d,horizon:0x44597e,fog:0x3c5173,cloud:0x657da2,fogDensity:.0034,
    direction:[-.46,.54,-.71],disc:0xeaf1ff,angular:.013,aura:.056,stars:1,clouds:.23,
    key:0xb6cefc,power:.79,fill:0xadc6ec,bounce:0x69667a,hemi:.727,
    exposure:1.034,env:'night',reflection:.356,lamps:1,window:.85,shadow:[70,62,.036]}
});

const SKY = `
 varying vec3 ray;
 uniform vec3 topTint,horizonTint,cloudTint,discTint,celestial;
 uniform float discSize,aura,starLevel,cloudCover,skyTime,summerRain,haze;
 uniform sampler2D cloudField,starsMap,moonMap;
 float clouds(vec2 p){return texture2D(cloudField,p*.086).r;}
 void main(){
   vec3 v=normalize(ray);
   float h=max(v.y,0.),toward=max(dot(v,celestial),0.),night=starLevel;
   vec2 compass=normalize(v.xz+vec2(.00001)),sunward=normalize(celestial.xz);
   float eastwest=.5+.5*dot(compass,sunward);
   vec3 away=mix(horizonTint,topTint,mix(.63,.39,night));
   vec3 horizon=mix(away,horizonTint,pow(eastwest,.86));
   vec3 col=mix(horizon,topTint,pow(h,.51));
   float bank=exp(-h*6.4);
   float glow=exp2(-(1.-toward)*mix(29.,88.,night));
   float coreGlow=exp2(-(1.-toward)*mix(185.,560.,night));
   col+=discTint*aura*(glow*.73+coreGlow*mix(.89,.39,night)+pow(eastwest,5.)*bank*.22);
   col=mix(col,mix(horizon,topTint,night*.15),smoothstep(.015,.37,-v.y)*.91);

   // Lower banks are broad and lit on their sunward side. The high ice
   // wisps have a different scale, direction and much less opacity.
   vec2 drift=vec2(.018,-.009)*skyTime;
   vec2 p=(vec2(v.x+v.z*.31,v.z-v.x*.22)/max(.22,v.y+.31))*vec2(2.8,2.1)+drift;
   float f=clouds(p+vec2(clouds(p*.76),clouds(p*.83+3.1))*.69),level=.59-cloudCover*.37;
   float folds=clouds(p*3.48+drift*.55+f*.41);
   float thread=clouds(p*9.68-drift*.32);
   f+=(folds-.5)*.24+(thread-.5)*.117;
   float coverage=smoothstep(level-.044,level+.212,f)*smoothstep(.018,.16,h);
   float rim=smoothstep(-.17,.20,f-clouds(p+sunward*.212));
   vec3 under=mix(col*.56,topTint*.43,.38);
   vec3 warm=mix(cloudTint,discTint,.14*glow)*mix(.64,.37,night)*(1.+glow*.51);
   float back=clouds(p+.39*sunward);
   float edgeLight=exp(-19.*abs(f-level-.07))*(.21+glow*1.6);
   float scatter=smoothstep(-.07,.23,f-back)*(.35+folds*.65);
   vec3 bankColor=mix(under*.77,warm,mix(.12,.79,rim)+.16*scatter);
   bankColor+=warm*(coverage*.097+.048+edgeLight*(1.-summerRain));
   bankColor*=.84+.23*folds+.09*thread;
   bankColor=mix(bankColor,vec3(.145,.188,.243)*mix(1.,.113,night),summerRain*.65);
   vec2 hi=vec2(p.x*.95+p.y*.32,p.y*3.5)-drift*.54+31.;
   float veil=smoothstep(.535,.805,clouds(hi))*smoothstep(.10,.38,h)*(1.-coverage*.82);
   vec3 highColor=mix(topTint,cloudTint,mix(.36,.14,night));

   if(night>.5&&v.y>.04){
     float longitude=atan(v.z,v.x)/6.2831853+.5;
     col+=texture2D(starsMap,vec2(longitude,h)).rgb*.364*smoothstep(.04,.36,h)
       *(1.-coverage*.94)*(1.-veil*.78)*(1.-coreGlow*.86);
   }
   col=mix(col,highColor,veil*mix(.38,.20,night));
   col=mix(col,bankColor,coverage*mix(.81,.69,night));
   float sunBand=exp(-h*8.6)*pow(eastwest,6.);
   col+=vec3(1.,.50,.19)*sunBand*(1.-night)*.33;
   float belt=exp(-abs(v.y)*mix(9.,3.2,haze));
   vec3 horizonFog=mix(mix(vec3(.77,.59,.444),vec3(.33,.391,.46),summerRain),vec3(.053,.081,.15),night);
   col=mix(col,horizonFog,clamp(belt*(.21+haze*.70)+summerRain*.25,0.,.94));
   col+=discTint*exp(-abs(1.-toward)*920.)*aura*(1.-coverage)*(1.-summerRain);
   vec3 du=normalize(cross(vec3(0.,1.,0.),celestial)),dv=cross(celestial,du);
   vec2 disk=vec2(dot(v,du),dot(v,dv))/discSize;
   float radius=length(disk),aa=clamp(fwidth(radius)*.65,.013,.28);
   float body=(1.-smoothstep(1.-aa,1.+aa,radius))*step(.0,dot(v,celestial));
   if(body>0.){
     float surface=night>.5?.093+1.13*texture2D(moonMap,disk*.5+.5).r:3.7;
     col+=discTint*body*surface*(1.-coverage*.94)*(1.-summerRain*.94);
   }
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;

function cloudNoise(T){
  // Tile the noise once. The full-screen shader can then layer and light
  // it with texture reads, rather than repeating the lattice per pixel.
  const size=384,rng=randomSource(78238),out=new Uint8Array(size*size);
  const layers=[8,17,36,72].map((n,i)=>[n,[.52,.28,.14,.06][i],Float32Array.from({length:n*n},rng)]);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let value=0;
    for(const [n,gain,grid] of layers){
      const a=(x+.5)*n/size,b=(y+.5)*n/size,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
      const U=u*u*(3-2*u),V=v*v*(3-2*v),row=j*n,next=((j+1)%n)*n,right=(i+1)%n;
      const p=grid[row+i]+U*(grid[row+right]-grid[row+i]);
      const q=grid[next+i]+U*(grid[next+right]-grid[next+i]);
      value+=(p+V*(q-p))*gain;
    }
    out[y*size+x]=Math.round(value*255);
  }
  const t=new T.DataTexture(out,size,size,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Small procedural HDR maps for reflections, matching the sky palette.
function ambientMap(T, preset){
  const width=256,height=128,pixels=new Uint16Array(width*height*4),half=T.DataUtils.toHalfFloat;
  const sky=new T.Color(preset.sky),horizon=new T.Color(preset.horizon),
    ground=new T.Color(preset.bounce).multiplyScalar(preset.env==='night'?.12:.28),
    disc=new T.Color(preset.disc),axis=new T.Vector3(...preset.direction).normalize(),color=new T.Color();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const s=(x+.5)/width*Math.PI*2-Math.PI, t=(y+.5)/height*Math.PI-Math.PI/2,h=Math.sin(t),r=Math.cos(t);
    color.copy(horizon).lerp(h>=0?sky:ground,Math.pow(Math.abs(h),.57));
    const toward=Math.max(0,Math.cos(s)*r*axis.x+h*axis.y+Math.sin(s)*r*axis.z);
    const glow=preset.aura*(Math.pow(toward,12)+3.*Math.pow(toward,95)+22.*Math.pow(toward,940));
    // A darker broken tree line in glossy stone, glass and wet paving.
    const tree=.045+.029*Math.sin(s*9)+.020*Math.sin(s*37)+.012*Math.cos(s*63);
    const line=1-T.MathUtils.smoothstep(h,tree-.013,tree+.015);
    color.lerp(ground,line*.81*(1-T.MathUtils.smoothstep(-h,.08,.42)));
    color.r+=disc.r*glow;color.g+=disc.g*glow;color.b+=disc.b*glow;
    pixels.set([half(color.r),half(color.g),half(color.b),half(1)],(y*width+x)*4);
  }
  const texture=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType);
  texture.colorSpace=T.LinearSRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function makeLighting(T, renderer, scene, world, floorHeight){
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const reflections={};
  const cloudField=cloudNoise(T);
  const uniforms={
    topTint:{value:new T.Color()},horizonTint:{value:new T.Color()},cloudTint:{value:new T.Color()},
    discTint:{value:new T.Color()},celestial:{value:new T.Vector3()},
    discSize:{value:0},aura:{value:0},starLevel:{value:0},cloudCover:{value:0},skyTime:air,summerRain:rain,haze:mist,
    cloudField:{value:cloudField},starsMap:{value:cloudField},moonMap:{value:cloudField}
  };
  const sky=new T.Mesh(new T.SphereGeometry(860,36,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,uniforms,
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader:SKY
  }));
  // Draw only where opaque geometry left the depth buffer clear.
  sky.renderOrder=9000;sky.userData.noSceneQuery=true;
  const hemi=new T.HemisphereLight(), key=new T.DirectionalLight();
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);
  scene.fog=new T.FogExp2();scene.add(sky,hemi,key,key.target);
  const fixtures=addFixtures(T,scene,world,floorHeight);
  const axis=new T.Vector3(), right=new T.Vector3(), up=new T.Vector3(0,1,0), planeUp=new T.Vector3();
  const center=new T.Vector3(), focus=new T.Vector3();
  const windows=[];
  let state=LIGHTING[DEFAULT_LIGHT], id=DEFAULT_LIGHT, needsAnchor=true;
  function applyLighting(name){
    if(!Object.hasOwn(LIGHTING,name))return false;
    state=LIGHTING[name];id=name;needsAnchor=true;
    const wet=rain.value,veil=mist.value,night=name==='night';
    moonlight.value=night?1:0;
    if(!reflections[state.env])reflections[state.env]=ambientMap(T,state);
    if(state.stars&&uniforms.starsMap.value===cloudField){
      uniforms.starsMap.value=bakeStars(T);uniforms.moonMap.value=bakeMoon(T);
    }
    scene.environment=reflections[state.env];scene.environmentIntensity=state.reflection*(1+wet*.09);
    renderer.toneMappingExposure=state.exposure*(1+wet*.055);
    scene.fog.color.setHex(state.fog).lerp(new T.Color(night?0x405273:0x9caabb),wet*.88);
    scene.fog.density=state.fogDensity+veil*.0061+wet*.00335;
    hemi.color.setHex(state.fill);hemi.groundColor.setHex(state.bounce);hemi.intensity=state.hemi*(1+wet*.24+veil*.076);
    key.color.setHex(state.key).lerp(new T.Color(0xd0dfee),wet*.79);
    key.intensity=state.power*(1-wet*.65-veil*.15);
    axis.set(...state.direction).normalize();
    right.crossVectors(up,axis).normalize();planeUp.crossVectors(axis,right).normalize();
    const [w,h,bias]=state.shadow;
    Object.assign(key.shadow.camera,{left:-w,right:w,top:h,bottom:-h,near:2,far:395});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=bias;key.shadow.bias=-.000102;
    uniforms.topTint.value.setHex(state.sky);uniforms.horizonTint.value.setHex(state.horizon);
    uniforms.cloudTint.value.setHex(state.cloud);uniforms.discTint.value.setHex(state.disc);
    uniforms.celestial.value.copy(axis);
    uniforms.discSize.value=state.angular;uniforms.aura.value=state.aura*(1-wet*.86);
    uniforms.starLevel.value=state.stars;uniforms.cloudCover.value=state.clouds+wet*.83;
    fixtures.setLevel(state.lamps);
    for(const m of windows)m.emissiveIntensity=state.window;
    return true;
  }
  function update(player){
    sky.position.set(player.x,player.y,player.z);
    if(needsAnchor||Math.abs(center.x-player.x)>28||Math.abs(center.z-player.z)>28){
      center.set(Math.round(player.x/40)*40,0,Math.round(player.z/40)*40);focus.copy(center);
      // Snap in the light's projection, not in world coordinates alone.
      const [w,h]=state.shadow,snap=(v,n)=>Math.round(v/n)*n;
      const u=focus.dot(right),v=focus.dot(planeUp);
      const size=key.shadow.mapSize.x;
      focus.addScaledVector(right,snap(u,2*w/size)-u).addScaledVector(planeUp,snap(v,2*h/size)-v);
      key.target.position.copy(focus);key.position.copy(focus).addScaledVector(axis,176);
      renderer.shadowMap.needsUpdate=true;needsAnchor=false;
    }
    fixtures.update(player);
  }
  function setShadowSize(size){
    if(key.shadow.mapSize.x===size)return;
    key.shadow.map?.dispose();key.shadow.map=null;
    key.shadow.mapSize.set(size,size);needsAnchor=true;
  }
  return {sun:key,applyLighting,setShadowSize,update,registerWindows(material){windows.push(material);material.emissiveIntensity=state.window;},get id(){return id}};
}
