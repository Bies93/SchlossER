import {architectureKit} from './architecture-kit.js';
import {randomSource,sharedSet} from './surface-detail.js';

export const PLAZA_TREES=[-1,1].flatMap(side=>[21.8,31.4,41].map((z,i)=>({
  x:side*22.3,z,h:9.6+i*.54+side*.23,species:'lime',tone:i===1?'fresh':undefined
})));

export function addSchlossplatz(T,scene,world){
  const root=new T.Group();root.name='Schlossplatz · Linden und Stadtmobiliar';scene.add(root);
  root.position.y=-.046;
  const mat=(color,roughness=.74,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const oak=mat(0xe4cbb2,.82,0);Object.assign(oak,sharedSet(T,'wood',512));
  // Broad contact shade remains visible when dynamic shadows are disabled.
  const contact=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`varying vec2 v;
      void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){float a=1.-smoothstep(.0,1.,length(v));gl_FragColor=vec4(.019,.015,.013,.59*a*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const patch=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  function shade(x,z,w,d){
    k.geometry('shadow',patch,matrix.makeScale(w,1,d).setPosition(x,.007,z));
  }
  const k=architectureKit(T,root,{
    shadow:{material:contact,cast:false},tyre:mat(0x272528,.94,0),iron:mat(0x454947,.65,.49),oak,
    steel:mat(0xb9c2c3,.38,.72),blue:mat(0x325d74,.41,.42),wine:mat(0x923931,.43,.32),
    leaf:new T.MeshStandardMaterial({color:0xb98c4e,side:T.DoubleSide}),
    inset:{material:mat(0x302b26,.98,0),cast:false}
  });
  const matrix=new T.Matrix4(),vec=(...p)=>new T.Vector3(...p),up=vec(0,1,0),rot=new T.Quaternion();
  const rod=new T.CylinderGeometry(1,1,1,7),sphere=new T.SphereGeometry(1,10,7);
  const circle=(r,w,n=32)=>new T.TorusGeometry(r,w,7,n);
  const tyre=circle(.329,.020,44),rim=circle(.304,.011,44),gear=circle(.084,.008,20);
  function bar(key,a,b,r){
    const from=vec(...a),to=vec(...b),dir=to.clone().sub(from),len=dir.length();
    k.geometry(key,rod,matrix.compose(from.lerp(to,.5),rot.setFromUnitVectors(up,dir.normalize()),vec(r,len,r)));
  }
  function bike(x,z,sign,angle,paint){
    const p=(u,y,v=0)=>[x+sign*u*Math.cos(angle)-v*Math.sin(angle),y,z+sign*u*Math.sin(angle)+v*Math.cos(angle)];
    const tube=(key,a,b,r)=>bar(key,p(...a),p(...b),r);
    const hoop=(key,g,a)=>k.geometry(key,g,matrix.makeRotationY(-angle).setPosition(...p(...a)));
    const wheels=[-.54,.54];
    for(const u of wheels){
      const [wx,,wz]=p(u,0);
      shade(wx,wz,.32,.13);
      hoop('tyre',tyre,[u,.35]);hoop('steel',rim,[u,.35]);
      tube('iron',[u,.35,-.072],[u,.35,.072],.024);
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10;
        tube('steel',[u,.35,j%2?.052:-.052],[u+.303*Math.cos(a),.35+.303*Math.sin(a)],.0021);
      }
    }
    const hub=[-.11,.30],seat=[-.24,.788],top=[.372,.791],head=[.41,.63];
    for(const [a,b] of [[hub,seat],[top,head],[hub,head],[seat,paint==='blue'?top:head]])tube(paint,a,b,.018);
    for(const s of [-1,1]){
      const rear=[-.54,.35,s*.054];
      for(const a of [hub,seat])tube(paint,rear,a,.010);
      tube(paint,head,[.54,.35,s*.048],.013);
      tube('steel',[.358,.99,0],[.28,1.04,s*.255],.013);
      tube('tyre',[.30,1.03,s*.152],[.28,1.04,s*.264],.019);
      tube('iron',hub,[-.11+.106*s,.30+s*.102,.083*s],.011);
      tube('tyre',[-.11+.106*s,.30+s*.102,.083*s],[-.11+.106*s,.30+s*.102,.17*s],.019);
      tube('iron',[-.11,.30+s*.080,.065],[-.54,.35+s*.035,.065],.005);
    }
    hoop('steel',gear,[-.11,.30,.065]);
    tube('steel',top,[.358,.99],.015);tube('steel',seat,[-.27,.91],.015);
    k.geometry('tyre',sphere,matrix.makeRotationY(-angle).scale(vec(.126,.038,.077)).setPosition(...p(-.24,.93)));
    tube('iron',[-.23,.312],[-.35,0,-.17],.009);
    world.box(x-.82,z-.23,x+.82,z+.23);
  }
  for(const side of [-1,1]){
    for(const x of [2.27,4.90,8.33,15,24.98,31.63]){
      const z=x<6?13.07:10.22;
      world.circle(side*x,z,.268);shade(side*x,z,.72,.68);
    }
    for(const x of [11.8,19.5]){
      const a=side*x;
      for(const dx of [-.40,.40])bar('iron',[a+dx,0,10.82],[a+dx,.77,10.82],.031);
      bar('iron',[a-.43,.77,10.82],[a+.43,.77,10.82],.031);
      world.box(a-.43,10.78,a+.43,10.86);
      bike(a,11,side,side*.114,x<15?'wine':'blue');
      if(x>15)bike(a+.25,10.58,-side,-.16,'wine');
    }
    const xyz=(x,y,z)=>[x,y,z];
    for(const x of [5,14,23,32])for(const z of [16.6,45.4]){
      const a=side*x;
      k.box('inset',xyz,a-.34,a+.34,0,.005,z-.183,z+.183);
      for(let j=-7;j<=7;j++)k.box('iron',xyz,a+j*.045-.012,a+j*.045+.012,.004,.013,z-.18,z+.18);
      for(const d of [-.18,0,.18])k.box('iron',xyz,a-.34,a+.34,.005,.014,z+d-.012,z+d+.012);
    }
  }
  const rng=randomSource(1184);
  for(const {x,z} of PLAZA_TREES){
    const p=(u,h,v)=>[x+u,h,z+v];
    shade(x,z,2.4,2.4);
    k.box('inset',p,-.91,.91,0,.007,-.91,.91);
    for(const s of [-1,1]){
      k.box('iron',p,-.917,.917,.006,.02,s*.889-.028,s*.889+.028);
      k.box('iron',p,s*.889-.028,s*.889+.028,.006,.02,-.91,.91);
      for(let j=-13;j<=13;j++){
        const u=j*.064,d=Math.sqrt(Math.max(.0001,.205-u*u));
        k.box('iron',p,u-.017,u+.017,.006,.016,s<0?-.878:d,s<0?-d:.878);
      }
    }
    for(let i=0;i<42;i++){
      const a=rng()*6.283,r=.81+rng()**2*2.85,u=r*Math.cos(a),v=r*Math.sin(a),b=rng()*6.28;
      const tip=(t,w,h)=>p(u+t*Math.cos(b)-w*Math.sin(b),.021+h,v+t*Math.sin(b)+w*Math.cos(b));
      k.quad('leaf',tip(-.065,0,0),tip(0,.034,.007),tip(.05,0,.005),tip(.01,-.028,.002));
    }
    if(z>40)continue;
    const dx=Math.sign(x)*.28;
    const bench=(u,y,v)=>p(dx+Math.sign(x)*v,y,1.94-Math.sign(x)*u);
    for(let j=0;j<5;j++){
      const d=j*.093;
      k.box('oak',bench,-1.07,1.07,.425,.472,d-.24,d-.16);
      k.box('oak',bench,-1.07,1.07,.56+d,.637+d,.18+d*.25,.222+d*.25);
    }
    for(const u of [-.84,.84]){
      for(const d of [-.157,.159])bar('iron',bench(u,0,d),bench(u,.41,d*.86),.039);
      bar('iron',bench(u,.4,-.23),bench(u,.4,.213),.036);
      bar('iron',bench(u,.376,.192),bench(u,.996,.351),.035);
      bar('iron',bench(u,.41,-.16),bench(u,.675,-.182),.021);
      bar('iron',bench(u,.675,-.182),bench(u,.675,.25),.025);
    }
    shade(x+dx,z+1.94,.78,1.83);
    world.box(x+dx-.268,z+.87,x+dx+.268,z+3.01);
  }
  k.flush('Schlossplatz');
  for(const g of [rod,sphere,tyre,rim,gear,patch])g.dispose();
}
