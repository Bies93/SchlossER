import {LAB,LAB_CELLS} from './lab-layout.js';

const y0=LAB.floor,pi=Math.PI,TAU=2*pi;
export function sanctuary(T,kit,id){
  const [x0,x1,z0,z1]=LAB_CELLS[id],chapel=id==='chapel',vault=id==='vault';
  const {k,cylinder,dress:{plane,rod,housing},obj,wheel,root}=kit;
  // The axis runs from the first pew to the altar. No freestanding columns
  // in a walking lane, even where an entrance cuts into the nave from the side.
  const stations=chapel?[-12.52,-9.98,-6.27,-3.48]:vault?[15.58,17.15,18.7]:[-31.44,-29.53,-26.48];
  const center=chapel?(z0+z1)/2:(x0+x1)/2,r=(chapel?z1-z0:x1-x0)*.5;
  for(const s of stations){
    const f=chapel?(u,v,d)=>[s+u,y0+v,center+d]:(u,v,d)=>[center-d,y0+v,s+u];
    const block=(m,w,y,h,v,d)=>k.box(m,f,-w,w,y,y+h,v-d,v+d);
    for(const sign of [-1,1]){
      const z=sign*(r-.076);
      block('ashlar',.14,.02,2.38,z,.085);
      block('fineStone',.208,.015,.25,z,.15);
      block('copperDark',.164,.25,.056,z,.123);
      for(const [y,h,w] of [[2.24,.068,.161],[2.31,.119,.191],[2.43,.052,.223]])
        block(y===2.31?'ashlar':'brass',w,y,h,z,w-.058);
      for(const u of [-.088,.088])rod('fineStone',f(u,.31,z-sign*.082),f(u,2.24,z-sign*.082),.038);
      block('copperDark',.105,1.66,.225,z-sign*.123,.024);
      rod('brass',f(0,1.72,z-sign*.13),f(0,1.75,z-sign*.334),.028);
      for(const [m,y,h,w] of [['brass',1.759,.085,.097],['barGlow',1.918,.244,.065],['brass',2.052,.049,.09],['copper',2.09,.043,.045]])
        cylinder(m,...f(0,y,z-sign*.333),w,h);
      for(const u of [-.057,.057])
        rod('copperDark',f(u,1.797,z-sign*.38),f(u,2.04,z-sign*.38),.009);
    }
    const point=(i,d)=>{const a=i*pi/24;return [2.41+(.75+d)*Math.sin(a),(.987*r+d*.33)*Math.cos(a)]};
    for(let i=0;i<24;i++){
      const [A,Z]=point(i,0),[B,W]=point(i+1,0);
      const rib=(u,y,v)=>f(u,A+(B-A)*v+y,Z+(W-Z)*v);
      // v runs toward -Z, hence the reversed u coordinate.
      k.box(i===11||i===12?'fineStone':'ashlar',(u,y,v)=>rib(-u,y,v),-.125,.125,-.025,.18,0,.997);
      rod('copperDark',f(0,A-.021,Z),f(0,B-.021,W),.036);
      for(const u of [-.106,.106])rod('brass',f(u,A-.034,Z),f(u,B-.034,W),.013);
    }
    block('copperDark',.171,3.015,.232,0,.214);
    block('brass',.189,3.036,.052,0,.242);
  }
  if(vault)return;
  // Suspended bronze corona. The thin tracery casts a silhouette against
  // the illuminated pendants and the high reflection in the font.
  const x=chapel?-6.71:25.7,z=chapel?48.11:-28.44,R=chapel?1.31:.921;
  for(const [mat,h,q] of [['brass',2.691,1],['copperDark',2.762,1],['brass',2.822,1],['copperDark',2.87,.76]]){
    obj(mat,wheel,x,y0+h,z,R*q,R*q,.338,-pi/2);
  }
  const dot=(a,h,r=1)=>[x+R*r*Math.cos(a),y0+h,z+R*r*Math.sin(a)];
  for(let i=0;i<16;i++){
    const a=TAU*i/16;
    rod('brass',dot(a,2.69),dot(a,2.83),.016);
    rod('copper',dot(a,2.81),dot(a,2.87,.76),.016);
    if(!(i%4))rod('copperDark',dot(a,2.81),dot(a,LAB.ceiling-y0,.64),.018);
    if(i%2)continue;
    cylinder('brass',...dot(a,2.66),.063,.075);
    cylinder('barGlow',...dot(a,2.573),.037,.13);
    cylinder('copperDark',...dot(a,2.49),.048,.038);
  }
  // Leaded roundels set into the two blind side walls.
  const pane=new T.CircleGeometry(.602,64);
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');g.translate(256,256);
  const jewel=(cx,cy,w,h,fill)=>{
    g.beginPath();g.ellipse(cx,cy,w,h,0,0,TAU);g.fillStyle=fill;g.fill();g.stroke();
  };
  g.strokeStyle='#241b1b';g.lineWidth=7;
  jewel(0,0,252,252,'#ca904a');jewel(0,0,231,231,'#244849');
  for(let i=0;i<12;i++){
    g.rotate(pi/6);jewel(0,-153,39,76,i%2?'#ab532c':'#5f9d99');
    jewel(0,-174,21,34,i%2?'#ffd289':'#b9e8d0');jewel(0,-243,11,11,'#ffdea2');
  }
  jewel(0,0,101,101,'#b48447');jewel(0,0,90,90,'#323939');
  jewel(0,0,87,46,'#ffdc9b');jewel(0,0,37,43,'#60948b');jewel(0,0,15,37,'#1b2428');
  for(let i=0;i<7600;i++){
    g.fillStyle=i%2?'#fce0ac25':'#15161229';g.fillRect((i*173.12%512)-256,(i*i*39.12%512)-256,2,3);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffe6cc,emissiveIntensity:.67,roughness:.31,metalness:.18});
  for(const sign of [-1,1]){
    const X=chapel?-4.875:center+sign*(r-.055),Z=chapel?center+sign*(r-.055):-28.01;
    const ry=chapel?(sign>0?pi:0):-sign*pi/2,h=1.877;
    const p=plane(X,y0+h,Z,ry),glass=new T.Mesh(pane,material);glass.rotation.y=ry;
    glass.name='Loge · Bleiglas';glass.position.set(...p(0,0,.009));root.add(glass);
    obj('darkWood',wheel,X,y0+h,Z,.664,.664,.83,0,ry);
    obj('brass',wheel,...p(0,0,.046),.615,.615,.32,0,ry);
    housing('ashlar',...p(0,-.766,.026),1.48,.10,.197,ry);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      rod('brass',p(.667*Math.cos(a),.667*Math.sin(a),.045),p(.667*Math.cos(a),.667*Math.sin(a),.083),.022);
    }
  }
  if(!chapel)return;
  // Radial compass in brass and dark slate. Inset flush with the aisle.
  for(let i=0;i<32;i++){
    const a=TAU*i/32,b=TAU*(i+1)/32,m=(a+b)*.5;
    for(const [inner,outer,mat] of [[.72,.76,'brass'],[.76,.862,'vaultWall'],[.862,.895,'brass']]){
      k.quad(mat,dot(a,.004,inner),dot(b,.004,inner),dot(b,.004,outer),dot(a,.004,outer));
    }
    k.triangle(i%2?'copper':'brass',dot(a,.005,.88),dot(b,.005,.88),dot(m,.005,i%4?1.02:1.26),[0,0,1,0,.5,1]);
  }
  const water=new T.Mesh(new T.CircleGeometry(.696,56),new T.ShaderMaterial({
    uniforms:{elapsed:{value:0}},vertexShader:`varying vec2 q;varying vec3 eye;
      void main(){q=position.xy;vec4 p=modelMatrix*vec4(position,1.);eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec2 q;varying vec3 eye;uniform float elapsed;
      void main(){float d=length(q),a=atan(q.y,q.x+.00001);
        float rip=sin(d*46.-elapsed*1.6+sin(a*4.+elapsed*.7)*.4)+.43*sin(q.x*61.+q.y*26.+elapsed*1.1);
        vec3 n=normalize(vec3(cos(a)*rip*.062,1.,-sin(a)*rip*.062)),v=reflect(-normalize(eye),n);
        float fr=pow(1.-clamp(dot(n,normalize(eye)),0.,1.),3.);
        vec3 light=mix(vec3(.009,.06,.062),vec3(.047,.29,.238),1.-d);
        float lamp=pow(max(0.,cos(8.*atan(v.z,v.x))),14.)*smoothstep(.0,.69,v.y);
        gl_FragColor=vec4(light+(.1+.54*fr)*vec3(.57,.84,.83)+lamp*vec3(.84,.65,.36)+.022*rip,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  water.rotation.x=-pi/2;water.position.set(x,y0+.714,z);water.name='Brunnen · Kronleuchter im Wasser';root.add(water);
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    root.userData.turn=dt=>{water.material.uniforms.elapsed.value+=dt};
}
