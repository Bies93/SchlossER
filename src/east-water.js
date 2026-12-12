import {WILLOWS,weepingWillows} from './east-willow.js';
import {POND} from './east-plan.js';
import {randomSource} from './surface-detail.js';
import {air,moonlight} from './climate.js';
import {carpentry} from './berg-props.js';
import {rainOnSurface} from './wet-surface.js';

// Bake a cylindrical canopy mask from actual tree positions. Moving waves
// sample it at the reflected elevation without a second garden render.
function skyline(T,sites){
  const c=document.createElement('canvas'),rand=randomSource(43203);
  c.width=1024;c.height=192;
  const g=c.getContext('2d');
  for(const {x,z,h} of sites){
    const dx=x-POND.x,dz=z-POND.z,d=Math.hypot(dx,dz);
    if(d>87||d<5)continue;
    const u=512+Math.atan2(dx,dz)*1024/(Math.PI*2);
    const y=192*Math.atan2(h,d)/1.57,w=Math.atan2(h*.32,d)*151;
    for(const a of [-1024,0,1024]){
      if(u+a+w<0||u+a-w>1024)continue;
      g.fillStyle='rgba(255,255,255,'+(.71-.38*d/87)+')';
      g.fillRect(u+a-w*.032,192-y*.68,w*.064,y*.68);
      for(let j=0;j<8;j++){
        const off=(rand()-.5)*w*2;
        g.fillRect(u+a+off,192-y*(.085+rand()*.08),.31*w,.18*y);
      }
      for(let j=0;j<68;j++){
        const angle=j*2.4,r=Math.sqrt(rand());
        g.beginPath();g.ellipse(u+a+Math.sin(angle)*r*w,192-y*(.74+.23*r*Math.cos(angle)),w*(.09+rand()*.21),y*(.05+rand()*.1),0,0,Math.PI*2);g.fill();
      }
    }
  }
  const map=new T.CanvasTexture(c);map.wrapS=T.RepeatWrapping;return map;
}

export function rippledWater(T,m,origin,pondMap=null){
  m.onBeforeCompile=s=>{
    rainOnSurface(s);
    Object.assign(s.uniforms,{waterOrigin:{value:new T.Vector2(...origin)},pondNight:moonlight});
    if(pondMap)s.uniforms.skyline={value:pondMap};
    s.vertexShader='varying vec3 waterAt;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nwaterAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 waterAt;uniform vec2 waterOrigin;uniform float pondNight;'+
      (pondMap?'uniform sampler2D skyline;':'')+'\n'+s.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 q=waterAt.xz-waterOrigin;
        float len=length(q);
        vec2 wave=q+.086*sin(q.yx*vec2(1.7,2.1)+rainTime*.57)+.27*sin(q*1.12-rainTime*.46);
        vec2 slope=.019*sin(mat2(6.31,9.4,-7.8,12.41)*wave+rainTime*1.76)
          +.012*sin(mat2(-18.1,14.4,11.31,27.2)*wave-rainTime*3.1)
          +.009*sin(mat2(-32.,35.,31.,-23.)*wave+rainTime*4.01);
        slope+=rainSlope(waterAt.xz,length(vViewPosition));
        slope+=q/max(len,.05)*exp(-len*1.72)*.119*sin(len*51.-rainTime*6.4);
        vec3 surfaceN=normalize(vec3(slope.x,1.,slope.y));
        normal=mat3(viewMatrix)*surfaceN;`)
      .replace('#include <opaque_fragment>',`
        vec3 ray=normalize(waterAt-cameraPosition),refl=reflect(ray,surfaceN);
        float fresnel=pow(1.-clamp(-dot(ray,surfaceN),0.,1.),3.);
        ${pondMap?`vec2 skyUV=vec2(.5+atan(refl.x,refl.z)/6.2831853,asin(clamp(refl.y,0.,1.))/1.571);
          float trees=texture2D(skyline,skyUV).a;
          vec3 sky=mix(vec3(.62,.49,.42),vec3(.18,.37,.61),smoothstep(.0,.56,refl.y));
          sky=mix(sky,vec3(.36,.44,.49),rainLoad*.68);
          vec3 shade=mix(sky,vec3(.027,.054,.03),trees*.94);
          outgoingLight=mix(outgoingLight*.51,shade*(1.-pondNight*.91),.14+.59*fresnel);
          outgoingLight+=vec3(.78,.54,.27)*pow(max(0.,dot(normalize(vec3(-.85,.32,.54)),refl)),340.)*(1.-pondNight)*(1.-rainLoad);
        `:`outgoingLight+=vec3(.089,.146,.153)*(.19+fresnel)*(1.-pondNight*.81);
          outgoingLight+=vec3(.19)*exp(-len*8.)*(1.-pondNight*.76);`}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>pondMap?'east-lake-v1':'east-spring-v1';
  return m;
}

export function runningWater(T,g,points){
  const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),26,.014,7,false);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:air,night:moonlight},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float time,night;
      void main(){
        float bead=.5+.5*sin(v.x*127.-time*19.+v.y*8.);
        gl_FragColor=vec4(vec3(.91,1.12,1.17)*(.56+.42*bead)*(1.-night*.75),.43+bead*.39);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const flow=new T.Mesh(geometry,material);flow.userData.noSceneQuery=true;g.add(flow);
}

export function eastWater(T,root,world,height,sites,flora,m){
  const {x:X,z:Z,rx,rz,level}=POND,rand=randomSource(62175),tau=2*Math.PI;
  const pond=new T.Group();pond.name='Seerosenteich';root.add(pond);
  const material=rippledWater(T,new T.MeshStandardMaterial({color:0x315e4d,roughness:.19,metalness:.22}),[52,-198],skyline(T,[...sites,...WILLOWS]));
  const g=new T.PlaneGeometry(29,37);g.rotateX(-Math.PI*.5);
  const water=new T.Mesh(g,material);water.position.set(X,level,Z);water.receiveShadow=true;water.userData.noSceneQuery=true;pond.add(water);
  const k=carpentry(T,pond,m);
  weepingWillows(T,pond,k,world,height);
  const shore=[];
  function edge(a){
    let lo=.5,hi=1.39;
    const x=rx*Math.cos(a),z=rz*Math.sin(a);
    for(let i=0;i<11;i++){
      const d=(lo+hi)/2;
      if(height(X+d*x,Z+d*z)<level)lo=d;else hi=d;
    }
    return [X+x*hi,Z+z*hi];
  }
  for(let i=0;i<96;i++){
    const [x,z]=edge(i*tau/96);
    shore.push([x,z]);
    if(z>Z-3&&z<Z+3&&x<X)continue;
    const r=.175+.32*rand();
    if(i%4||x<51)k.oval(i%3?'rock':'stone',x,level-.058,z,r,r*(.31+rand()*.46),r*.78);
    const t=i*.81;
    const dx=(x-X)/rx,dz=(z-Z)/rz;
    if(i%5!==0)for(let j=0;j<4;j++){
      const u=x+dx*(.18+rand()*.67)+rand()*.34,v=z+dz*(.25+rand()*.83)+rand()*.33,h=height(u,v);
      flora.add('tuft',u,h,v,.77+rand()*1.34,j%2?0x5c812d:0x9aaa54,j+t);
      if(j===0)flora.add('fern',u,h,v,.62+rand(),i%2?0x799644:0x44622b,t);
      if(i%7===0)flora.add('spire',u,h,v,.96+rand()*.51,j%2?0xe8c05c:0xed92b2,t+j);
    }
    if(Math.sin(t*.57)>.04)for(let j=0;j<5;j++){
      const u=x+rand()-.5,v=z+rand()-.5,h=height(u,v),scale=.54+rand()*.59;
      flora.add('reed',u,h-.046,v,scale,j%2?0x8b9b41:0x446537,t+j);
      if(j===0){
        k.tube('rush',[[u,h,v],[u+.038,h+.96*scale,v]],.011,1,4);
        k.oval('bark',u+.038,h+.99*scale,v,.021,.113,.021);
      }
    }
    if(i%8===1)for(let j=0;j<16;j++){
      const a=j*2.4,r=Math.sqrt(rand())*1.41,u=x-1.68*dx+r*Math.cos(a),v=z-1.68*dz+r*Math.sin(a);
      if(height(u,v)>level-.02)continue;
      flora.add('lily',u,level+.009*j/16,v,.52+rand()*.9,j%2?0x6a8a43:0x4d7132,a);
      if(j===0||j===5)flora.add('rose',u,level+.016,v,.71,j?0xffead5:0xff9fa9,t);
    }
  }
  // Triangular sectors follow the actual, non-convex waterline. The planked
  // overlook has its own support surface and a solid rail at the water end.
  const offDeck=p=>!(p.x>41.8&&p.x<47.01&&Math.abs(p.z-Z)<2.78);
  for(let i=0;i<shore.length;i++)world.polygon([[X,Z],shore[i],shore[(i+1)%shore.length]],offDeck);
  world.support([[41.8,Z-2.78],[47.02,Z-2.78],[47.02,Z+2.78],[41.8,Z+2.78]],.169,undefined,null);
  for(let i=0;i<30;i++){
    const x=41.87+i*.174;
    k.box(i%4?'oak':'cedar',x,.13,Z,.167,.078,5.56);
    for(const z of [-2.49,2.49])k.box('iron',x,.17,Z+z,.019,.005,.019);
  }
  for(const z of [-2.55,0,2.55])k.box('bark',44.4,-.01,Z+z,5.21,.2,.17);
  const posts=[[42.59,-2.61],[44.64,-2.61],[46.83,-2.61],[46.83,-.89],[46.83,.89],[46.83,2.61],[44.64,2.61],[42.59,2.61]];
  posts.forEach(([x,z],i)=>{
    k.cyl('oak',x,.28,Z+z,.079,1.73);k.cyl('brass',x,1.137,Z+z,.086,.061);
    for(const y of [.23,.93])k.cyl('iron',x,y,Z+z,.086,.083);
    if(i){
      const [u,v]=posts[i-1];
      for(const y of [.57,1.01])k.tube('rope',[[x,y,Z+z],[(u+x)/2,y-.152,Z+(v+z)/2],[u,y,Z+v]],.025,8,6);
      world.box(Math.min(u,x)-.068,Z+Math.min(z,v)-.068,Math.max(u,x)+.068,Z+Math.max(z,v)+.068);
    }
  });
  k.flush('Teich · Ufersteine, Rohrkolben und Eichensteg');
  return pond;
}
