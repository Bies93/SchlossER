import {CLUB_FLOOR as F} from './lab-layout.js';

// A fan of fluted brass, velvet returns, practical lights and a 13-channel
// meter on the existing booth. One shared clock drives both lighting effects.
export function stage(T,kit,{bx,cyl,bar,tor,ball}){
  const pi=Math.PI;
  for(const sign of [-1,1]){
    const x=16.63+sign*3.13;
    for(let i=0;i<8;i++){
      const delta=sign*(i-3.5)*.136;
      const h=3.47-Math.max(0,i-2)*.126;
      cyl(i%2?'copperDark':'brass',x+delta,1.24+h*.33,-17.565,.06,h*.66);
      cyl('barGlow',x+delta,1.24+h*.66,-17.565,.047,.052);
    }
    const p=(u,v)=>[16.63+sign*(2.62+u*1.35),F+.156+v*3.512,-17.629+.081*Math.sin(u*48+v*1.3)+.043*Math.cos(u*26)];
    for(let i=0;i<42;i++){
      const u=i/42,U=(i+1)/42;
      for(let j=0;j<4;j++)kit.k.quad('plum',p(u,j/4),p(U,j/4),p(U,(j+1)/4),p(u,(j+1)/4),.496);
      kit.dress.rod('brocade',p(u,.091),p(U,.091),.016);
    }
    for(const z of [-17.316,-16.37]){
      bar('brass',x-1.024,3.682,z,x+1.024,3.682,z,.023);
      for(const d of [-.746,-.33,.33,.746]){
        const v=x+d;
        bar('iron',v,3.68,z,v,3.52,z,.021);cyl('gunmetal',v,3.417,z,.116,.213);
        cyl(sign<0?'cold':'tintedBulb',v,3.301,z,.089,.028);
      }
    }
    const X=16.63+sign*3.04;
    bx('gunmetal',X,.109,-16.501,1.137,.196,.99);
    for(const y of [.289,1.035,1.402]){
      bx('brass',X,y,-16.005,.802,.018,.02);
      for(const dx of [-.37,.37])ball('gray',X+dx,y,-15.977,.016,.016,.018);
    }
    for(let j=0;j<12;j++)bx('iron',X-.408+j*.074,.851,-15.949,.009,1.536,.008);
  }
  for(const z of [-7.42,-10.71,-14]){
    bx('hopOak',24.356,2.214,z,.096,1.543,2.756);
    bx('glassDark',24.286,2.214,z,.057,1.33,2.537);
    for(const u of [-1,1]){
      bx('brass',24.24,2.226,z+u*1.19,.042,1.315,.026);
      bx('barGlow',24.23,2.246,z+u*1.091,.021,.748,.035);
      bx('brass',24.225,2.226+u*.591,z,.045,.02,2.364);
      tor('copper',24.247,2.281,z+u*.835,.09,pi/2);
    }
    for(const u of [-.634,.613]){
      cyl('fileKraft',22.694,.834,z+u*.581,.065,.016);
      cyl('glassDark',22.694,.923,z+u*.581,.049,.165);
      cyl('foam',22.694,1.005,z+u*.581,.044,.009);
    }
  }
  // Slim edge lighting leaves the stair landing and the gaps between tables clear.
  for(const s of [-1,1]){
    bx('brass',16.60,.028,-11+s*3.025,6.634,.05,.034);
    bx('brass',16.60+s*3.315,.028,-11,.034,.05,6.08);
    for(let j=0;j<15;j++){
      bx(j%2?'tintedBulb':'cold',13.51+j*.44,.054,-11+s*3.025,.361,.008,.021);
      bx(j%2?'cold':'tintedBulb',16.60+s*3.315,.054,-13.80+j*.40,.021,.008,.311);
    }
  }
  // Suspended festoon above the public side of the counter.
  for(let i=0;i<30;i++){
    const p=j=>[11.426,3.83-.545*Math.abs(Math.sin(j*pi/15)),-12.59+j*.207];
    const [x,y,z]=p(i);
    bar('gasket',x,y,z,...p(i+1),.012);
    if(i%2===0){
      cyl('brass',x,y-.048,z,.034,.092);ball('barGlow',x,y-.141,z,.052,.072,.052);
    }
  }
  const clock={value:0},eq=new T.Mesh(new T.PlaneGeometry(3.683,.806),new T.ShaderMaterial({
    uniforms:{beat:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float beat;varying vec2 q;
      void main(){
        vec2 st=q*vec2(13.,12.),cell=floor(st),p=abs(fract(st)-.5);
        float bar=.52+.19*sin(beat*1.57079633-cell.x*1.6)+.16*cos(beat*3.14159265+cell.x*.45)+.10*cos(beat*6.2831853);
        float led=1.-smoothstep(bar-.06,bar+.11,cell.y/12.);
        float fill=(1.-smoothstep(.26,.39,p.x))*(1.-smoothstep(.21,.45,p.y));
        vec3 gel=mix(vec3(.018,.58,.54),vec3(.99,.16,.28),smoothstep(.35,.8,q.y));
        gl_FragColor=vec4(gel,(.06+.88*led)*fill);
        #include <colorspace_fragment>
      }`}));
  eq.name='Hopfenamt · Pegelanzeige';eq.position.set(16.65,F+.66,-15.809);eq.userData.noSceneQuery=true;kit.root.add(eq);
  return beat=>{clock.value=beat};
}
