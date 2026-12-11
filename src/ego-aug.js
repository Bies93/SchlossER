// Stylised first-person prop in camera space. Only the visible shell is modelled.
import {weaponSwatch,handledFinish} from './weapon-finishes.js';

function coated(T,color,roughness,metalness,finish,wear){
  const mat=new T.MeshStandardMaterial({color,roughness,metalness,...weaponSwatch(T,finish)});
  mat.normalScale.setScalar(.91);
  return handledFinish(mat,finish,wear);
}

// A thin, blue-green edge reflection. The illuminated mark stays on the
// camera axis and clips naturally to the aperture when the pose changes.
function lens(T,root,[x,y,z]){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{aim:{value:0}},
    vertexShader:`
      varying vec2 local;
      varying vec4 clip;
      void main(){
        local=uv*2.-1.;
        clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`
      uniform float aim;
      varying vec2 local;
      varying vec4 clip;
      void main(){
        vec2 screen=clip.xy/clip.w;
        vec2 px=screen/max(fwidth(screen),vec2(.00001));
        float r=length(local);
        float edge=smoothstep(.71,1.,r);
        float gleam=pow(max(0.,dot(local,vec2(-.52,.85))),5.);
        float band=1.-smoothstep(.0,.32,abs(local.y-.48*local.x-.61));
        vec3 glass=mix(vec3(.016,.11,.14),vec3(.11,.54,.60),gleam+band*.21);
        float a=.052+.52*edge+.37*gleam+.08*band;
        float d=length(px)/max(1.7,.0053/fwidth(screen.y));
        float dotAlpha=(1.-smoothstep(.48,1.08,d)+.65*exp(-d*.82))*smoothstep(.85,.96,aim);
        vec3 red=vec3(1.,.025,.006)+vec3(.0,.26,.06)*(1.-smoothstep(.0,.55,d));
        gl_FragColor=vec4(mix(glass,red,min(1.,dotAlpha)),max(a,min(1.,dotAlpha)));
        #include <colorspace_fragment>
      }`
  });
  const glass=new T.Mesh(new T.CircleGeometry(.043,64),material);
  glass.position.set(x,y,z);glass.renderOrder=2;root.add(glass);
  return material.uniforms.aim;
}

export function augModel(T,spec,assembly,m){
  const A=assembly(spec.label),{profile,box,cyl,sculpt,turned,bezel,bolt,stamp}=A;
  const olive=coated(T,0x747960,.84,.04,'polymer',.22),
    slate=coated(T,0x343b3c,.68,.67,'phosphate',.59),
    smoke=coated(T,0x534b3a,.48,.18,'polymer',.28);
  // Swept olive shell, soft cheek, and contrasting heel.
  sculpt(olive,[
    [-.234,.019,-.019,.022],[-.221,.031,-.032,.032],[-.171,.036,-.039,.038],
    [-.074,.039,-.041,.040],[-.016,.043,-.050,.042],[.045,.049,-.051,.042],
    [.091,.052,-.057,.042],[.122,.053,-.073,.043],[.192,.054,-.082,.044],
    [.238,.054,-.087,.044],[.324,.053,-.106,.045],[.345,.050,-.109,.044]
  ],{power:.61,side:.15,openEnd:true});
  sculpt(m.rubber,[[.345,.050,-.109,.044],[.349,.051,-.110,.045],
    [.364,.050,-.111,.046],[.372,.044,-.107,.042]],{power:.65,side:.14,openStart:true});
  const cheek=coated(T,0x444938,.89,.06,'polymer',.11);
  cheek.map=cheek.map.clone();cheek.normalMap=cheek.normalMap.clone();cheek.roughnessMap=cheek.roughnessMap.clone();
  for(const tex of [cheek.map,cheek.normalMap,cheek.roughnessMap])tex.repeat.set(5,1.3);
  sculpt(cheek,[[.054,.048,.036,.023],[.090,.057,.027,.039],
    [.232,.059,.022,.044],[.324,.058,.024,.044],[.341,.050,.029,.039]],{power:.59});
  // Curved hand opening and integrated grip.
  profile(olive,[[-.197,-.024],[-.174,-.077],[-.145,-.125],[-.112,-.157],[-.072,-.172],
    [.010,-.177],[.051,-.167],[.045,-.099],[.040,-.068],[.070,-.039],[.078,-.018]],.051,0,.006,
    [[[-.179,-.033],[-.153,-.086],[-.118,-.129],[-.076,-.151],[-.015,-.155],
      [-.030,-.070],[-.042,-.053],[-.085,-.037]]]);
  profile(m.recess,[[-.050,-.037],[-.070,-.060],[-.068,-.074],[-.057,-.083],
    [-.052,-.082],[-.058,-.068],[-.040,-.044]],.015,0,.0017);
  for(const s of [-1,1]){
    profile(m.polymer,[[-.018,-.068],[.024,-.062],[.044,-.153],[.004,-.163]],.007,s*.026,.002);
    profile(olive,[[.090,.015],[.112,.028],[.301,.024],[.337,.003],[.333,-.084],[.204,-.061],
      [.117,-.049],[.090,-.026]],.009,s*.040,.003);
    profile(m.polymer,[[.238,-.010],[.315,-.014],[.327,-.035],[.326,-.077],[.274,-.062]],.006,s*.044,.002);
    box(m.recess,[s*.045,.003,.166],[.005,.030,.091],.0012);
    box(slate,[s*.048,.004,.168],[.003,.022,.082],.0007);
    box(m.blue,[s*.05,.009,.166],[.002,.003,.070],.0003);
    for(const [z,y,r] of [[.291,.004,.009],[.224,-.043,.005],[.065,-.010,.011],[-.023,-.010,.006]]){
      const x=z>.1?.046:.042;
      cyl(m.recess,[s*x,y,z],r,.005,'x');bolt([s*(x+.002),y,z],r*.72,m.coat);
    }
    for(let i=0;i<6;i++)box(m.carbon,[s*.041,-.078+i*.020,.357],[.009,.006,.010],.0007);
    box(m.recess,[s*.044,.023,.214],[.003,.003,.195],.0005);
    for(let i=0;i<6;i++)box(cheek,[s*.047,-.030-i*.003,.263+i*.009],[.002,.023,.003],.0004,[.38,0,0]);
  }
  for(const s of [-1,1]){
    box(cheek,[s*.030,.055,.214],[.003,.002,.205],.0007);
    for(let i=0;i<4;i++)box(m.polymer,[s*.024,.058,.12+i*.010],[.009,.002,.003],.0006);
  }
  profile(m.polymer,[[.101,-.044],[.193,-.054],[.204,-.087],[.114,-.080]],.076,0,.004);
  const mag=assembly('AUG A4 · Rauchbraunes Waffelmuster');
  mag.profile(smoke,[[.113,-.061],[.188,-.061],[.181,-.145],[.168,-.212],[.093,-.194],[.107,-.133]],.051,0,.004);
  mag.box(m.rubber,[0,-.205,.13],[.062,.016,.090],.003,[.21,0,0]);
  for(const s of [-1,1]){
    for(let j=0;j<4;j++)mag.box(m.carbon,[s*.026,-.143,.106+j*.021],[.005,.105,.004],.001,[.158,0,0]);
    for(let j=0;j<6;j++)mag.box(m.carbon,[s*.026,-.094-j*.019,.148-j*.003],[.005,.004,.077],.001,[.15,0,0]);
  }
  // Faceted dark upper with bevel highlights and shadowed windows.
  profile(slate,[[-.348,.036],[-.313,.054],[-.031,.057],[.035,.037],[.012,.013],
    [-.158,-.013],[-.248,-.020],[-.322,-.013],[-.349,.004]],.074,0,.0045);
  profile(m.coat,[[-.325,.040],[-.298,.067],[-.036,.068],[.009,.040]],.044,0,.0025,
    [[[-.288,.049],[-.273,.061],[-.212,.061],[-.201,.049]]]);
  box(slate,[0,.068,-.165],[.045,.011,.352],.0018);
  for(let i=0;i<23;i++)box(m.coat,[0,.077,.003-i*.0153],[.055,.009,.010],.0013);
  for(const s of [-1,1]){
    box(m.recess,[s*.037,.028,-.204],[.004,.016,.205],.0009);
    box(m.blue,[s*.039,.023,-.200],[.002,.003,.182],.0005);
    for(let i=0;i<5;i++)box(m.recess,[s*.037,.002,-.31+.024*i],[.005,.009,.016],.0012);
    for(const z of [-.322,-.127,-.043])bolt([s*.038,.015,z],.005,m.coat);
  }
  box(m.recess,[-.043,.024,-.257],[.018,.021,.036],.004);
  box(m.carbon,[-.060,.027,-.250],[.037,.023,.052],.005,[0,.22,.11]);
  for(let i=0;i<5;i++)box(slate,[-.077+i*.0017,.026,-.264+i*.007],[.004,.017,.003],.0006);
  box(slate,[-.040,.015,-.051],[.008,.038,.125],.002);
  stamp('STEYR  AUG A4',-.0443,.016,-.051,.118,.030,'ER  /  SCHLOSSGARTEN');
  turned(slate,[[0,-.578],[.022,-.578],[.023,-.526],[.020,-.521],[.017,-.514],
    [.016,-.407],[.023,-.401],[.023,-.371],[.027,-.368],[.027,-.324],[0,-.324]],[0,.019,0]);
  for(const z of [-.577,-.533,-.398,-.37,-.349])bezel(m.coat,[0,.019,z],.025,.016,.008);
  cyl(m.recess,[0,.019,-.580],.016,.003);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    box(m.recess,[.022*Math.cos(a),.019+.022*Math.sin(a),-.555],[.003,.010,.030],.0006,[0,0,a]);
  }
  // Flared front grip, shaped to the gloved palm.
  box(m.coat,[0,-.019,-.279],[.054,.041,.066],.008);
  turned(olive,[[0,-.071],[.022,-.071],[.026,-.066],[.027,-.057],[.023,-.047],
    [.022,.033],[.027,.049],[.026,.061],[0,.061]],spec.fore,'y',[1,1,1.12],32);
  for(const s of [-1,1])bolt([s*.028,-.019,-.279],.009,m.blue);
  for(let j=0;j<8;j++)bezel(m.polymer,[0,-.133+j*.011,-.279],.025,.020,.003,'y');

  const [,y,z]=spec.sight;
  box(slate,[0,.087,z],[.070,.019,.115],.004);
  for(const s of [-1,1]){
    box(m.carbon,[s*.033,.081,z],[.010,.018,.116],.002);
    for(const d of [-.038,.038])bolt([s*.039,.082,z+d],.006,m.blue);
  }
  turned(slate,[[.042,-.067],[.052,-.067],[.053,-.064],[.053,-.044],[.050,-.040],
    [.050,.025],[.055,.031],[.055,.052],[.051,.056],[.043,.056],[.042,.052],[.042,-.067]],
    spec.sight,'z',[1,1,1],64);
  for(const d of [-.062,-.045,.031,.047])bezel(m.rubber,[0,y,z+d],.0555,.050,.004);
  bezel(m.blue,[0,y,z+.055],.050,.042,.004);
  bezel(m.recess,[0,y,z+.052],.043,.040,.006);
  for(let i=0;i<30;i++){
    const a=2*Math.PI*i/30;
    box(m.carbon,[.055*Math.cos(a),y+.055*Math.sin(a),z+.040],[.002,.005,.012],.0004,[0,0,a]);
  }
  for(const side of ['x','y']){
    const top=side==='y',p=top?[0,y+.055,z-.008]:[-.055,y,z-.008];
    cyl(m.recess,p,.020,.023,side);
    cyl(m.coat,top?[0,y+.066,z-.008]:[-.066,y,z-.008],.018,.006,side);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7,b=.020*Math.cos(a),c=z-.008+.020*Math.sin(a);
      box(slate,top?[b,y+.058,c]:[-.058,y+b,c],top?[.004,.012,.004]:[.012,.004,.004],.0007);
    }
  }
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12;
    box(i===3?m.enamel:m.coat,[.047*Math.cos(a),y+.047*Math.sin(a),z+.0571],
      [i%3===0?.005:.0025,.0017,.0007],.00015,[0,0,a]);
  }
  box(m.enamel,[0,y+.055,z+.041],[.003,.003,.013],.0005);
  box(m.vane,[-.052,y,z+.054],[.004,.009,.005],.001);
  const root=A.build(),pack=mag.build(),left=new T.Vector3(),handTurn=new T.Euler();
  const reticle=lens(T,root,spec.sight);
  root.add(pack);
  const ramp=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  return {root,left,handTurn,animate(age,{reload:t=-1}={},ads=0){
    reticle.value=ads;
    const reach=ramp(.015,.23,t)-ramp(.68,.975,t);
    const pull=ramp(.23,.44,t)-ramp(.47,.66,t);
    const swing=Math.sin(Math.PI*reach);
    this.release=swing+.24*reach;
    pack.position.set(-.057*pull,-.208*pull,.025*pull);
    pack.rotation.set(.15*pull,0,-.18*pull);
    left.set(-.009*reach-.113*swing+pack.position.x-.024*pull,
      -.053*reach-.084*swing+pack.position.y,.425*reach+pack.position.z-.022*pull);
    handTurn.set(.13*reach+.15*pull,-.23*reach-.38*swing,-.18*pull+.18*swing);
  }};
}
