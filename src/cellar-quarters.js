import {LAB,LAB_CELLS} from './lab-layout.js';
import {fittings} from './cellar-furnishings.js';
const pi=Math.PI,F=LAB.floor;

// Turn the cloth over the actual edge of the mattress. Continuous UVs are
// important here, especially on the check blankets seen down the long aisle.
export function bedding(T,kit,x,z,top,index,wide=false){
  const half=wide?1.102:.439,end=wide?1.158:.991,head=wide?-.49:.47,sign=wide?-1:1;
  const {k,obj,dress:{rod}}=kit;
  const point=(u,v)=>{
    const a=2*u-1,d=2.14*Math.max(0,Math.abs(a)-.804),b=Math.max(0,v-.895)*6.8;
    const cross=Math.sin(v*18+index+a*8)*Math.cos(a*7-index);
    const layer=(.004+Math.abs(a)*.008)*cross+.004*Math.sin(22*a+5*v)+.018*Math.exp(-((v-.098)**2)*570);
    const px=Math.sign(a)*(half*Math.min(1,Math.abs(a)*1.233)+.012*Math.sin(d*3.1));
    const pz=(head-sign*(end+Math.abs(head))*Math.min(1,v/.895))+.013*Math.cos(a*7+index);
    const turn=Math.min(1,Math.max(d*2.39,b*1.41));
    return [x+px+Math.sign(a)*turn*.014*cross,F+top+layer-turn**1.25*(wide?.262:.154),z+pz];
  };
  const n=wide?46:22,m=29;
  const g=new T.PlaneGeometry(1,1,n,m),p=g.attributes.position;
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)p.setXYZ(j*(n+1)+i,...point(wide?i/n:1-i/n,j/m));
  g.computeVertexNormals();
  // Plane rows run from the head toward the foot of the bed.
  const key=wide?'plum':index%5===3?'cellBlanket':index<8?'infCloth':'slateBlue';
  k.geometry(key,g,new T.Matrix4());g.dispose();
  for(const t of [.079,.116,.901]){
    let a=point(0,t);
    for(let i=1;i<=n;i++){
      const b=point(i/n,t);
      rod(wide?'brocade':'fileLinen',a,b,t===.079?.008:.004);a=b;
    }
  }
  for(const s of wide?[-.523,.523]:[0]){
    const pillow=new T.BoxGeometry(1,1,1,14,2,9),pos=pillow.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i)*2,v=pos.getZ(i)*2,t=pos.getY(i)*2;
      const puff=Math.pow(Math.max(0,(1-u*u)*(1-v*v)),.44);
      const seam=.006*Math.cos(u*31+v*5)*Math.abs(v)**4;
      pos.setXYZ(i,u*(1-.094*v*v),t*(.107+.87*puff)+seam*8+.042*Math.sin(u*11+index),v*(1-.103*u*u));
    }
    pillow.computeVertexNormals();
    obj('infSheet',pillow,x+s,F+top+(wide?.087:.065),z+sign*(wide?.801:.727),wide?.465:.362,wide?.129:.092,wide?.258:.187,
      -.08*sign,.093*Math.sin(index+s*3),0);
    pillow.dispose();
  }
}

export function quarters(T,kit,id){
  const {put,cyl,ball,bar,face,clock,filing,radiator,cage,pendant,vent,lamps,finish}=fittings(T,kit);
  const [x0,x1,z0,z1]=LAB_CELLS[id];
  function luggage(x,z,mat,h=.026){
    put(mat,x,h+.126,z,.668,.249,.411);
    put('darkWood',x,h+.191,z,.671,.023,.416);
    for(const dx of [-.208,.208]){
      put('leather',x+dx,h+.133,z,.051,.268,.422);
      put('brass',x+dx,h+.174,z+.218,.064,.043,.018);
    }
    for(const dx of [-.076,.076])bar('brass',x+dx,h+.15,z+.21,x+dx,h+.15,z+.258,.009);
    bar('darkWood',x-.086,h+.15,z+.261,x+.086,h+.15,z+.261,.015);
  }
  function hooks(x,z,n){
    const {box,line,button}=face(x,1.744,z,pi);
    box('wood',0,0,.042,n*.308,.158,.076);
    for(let j=0;j<n;j++){
      const u=(j+.5-n*.5)*.303;
      button('brass',u,0,.08,.046,.023);
      line('copper',u,0,.084,u,-.034,.177,.015);line('brass',u,-.034,.177,u,.027,.207,.013);
      if(j%3===0)continue;
      line('leather',u-.052,-.208,.156,u,.034,.165,.014);
      line('leather',u+.052,-.208,.156,u,.034,.165,.014);
      box(j%2?'fileLinen':'slateBlue',u,-.351,.126,.216,.337,.119);
      box('leather',u,-.306,.189,.206,.091,.022);
      button('brass',u,-.323,.199,.018,.009);
    }
  }
  if(id==='southVest'){
    hooks(32.16,z1-.022,5);radiator(x1-.02,-6.376,-pi/2,24);clock(x1-.024,1.96,-4.73,-pi/2);
    cage(33.58,z0+.025,0);vent(34.15,2.489,z0+.015,0,.98,.437);
    luggage(32.29,-3.762,'slateBlue',.481);
  }
  if(id==='southSpine'){
    filing(34.896,1.55,-13.21,-pi/2,9,2);radiator(x1-.021,-10.475,-pi/2,26);
    for(const z of [-9.461,-13.076,-16.77])cage(x0+.021,z,pi/2);
    clock(x1-.022,1.88,-15.685,-pi/2,.345);
    for(const z of [-10.875,-15.135]){
      put('logeCloth',31.844,.005,z,3.55,.009,1.606);
      for(const d of [-.706,.706])put('brocade',31.844,.012,z+d,3.523,.004,.031);
    }
  }
  if(id==='southBarracksA'||id==='southBarracksB'){
    const night=id==='southBarracksB',des=night?26.27:27.04;
    const bunks=night?[21.12,23.05,24.96]:[19.67,21.65,23.64,25.64];
    for(const [j,x] of bunks.entries()){
      const z=z0+1.15;
      if(j%2||night)luggage(x,z+.609,j%2?'leather':'green');
      const f=face(x,2.56,z0+.02);
      f.box('darkWood',0,0,.052,.722,.257,.081);
      f.box('brass',0,0,.096,.65,.199,.013);
      kit.dress.plaque((night?'N · ':'F · ')+String((night?9:1)+j*2).padStart(2,'0')+' / '+String((night?10:2)+j*2).padStart(2,'0'),[],x,2.56,z0+.126,.613,.158,0,'blue',0,false);
      for(const s of [-1,1]){
        const X=x+s*.433;
        for(const y of [2.072,2.197])bar('gunmetal',X,y,z-.97,X,y,z+.178,.017);
        bar('gunmetal',X,1.819,z+.178,X,2.21,z+.178,.02);
      }
      for(const h of [.455,1.767]){
        const X=x+.428;
        for(const dz of [-.73,-.37,.07,.421,.778])bar('iron',x-.43,h-.113,z+dz,X,h-.113,z+dz,.012);
        put('brass',X+.021,h-.028,z+.58,.038,.071,.152);
      }
      if(j%2===0){
        const q=face(x+.436,0,z-.53,pi/2);
        q.box(j===0?'fileLinen':'logeCloth',0,1.825,.049,.428,.72,.061);
        for(const h of [1.50,1.541])q.box('brocade',0,h,.083,.423,.013,.008);
      }
    }
    hooks(night?23.95:23.36,z1-.026,night?7:10);
    clock(x0+.013,2.555,(z0+z1)*.5,pi/2);
    cage(des-1.11,z1-.04,pi,night?'red':'ivory');
    vent(28.291,2.25,z0+.015,0,1.303,.515);
    const x=des+.568,z=z1-.611;
    cyl('gunmetal',x,.963,z,.124,.045);
    bar('brass',x,.969,z,x,1.399,z,.018);
    bar('brass',x,1.377,z,x-.197,1.481,z-.088,.018);
    ball('green',x-.209,1.45,z-.1,.166,.097,.128);
    ball('barGlow',x-.21,1.413,z-.10,.145,.063,.104);
  }
  if(id==='southMess'){
    // Enamel shades above dining places; a stainless hood above the hotplate.
    for(const x of [25.991,27.979])pendant(x,-20.202,2.274,.339);
    lamps(34.23,-21.01,2.567,.925);
    put('wardSteel',34.382,2.43,-22.752,1.017,.204,1.33);
    put('gunmetal',34.382,2.328,-22.752,.922,.049,1.217);
    put('edge',34.612,2.91,-22.752,.412,.803,.697);
    for(let i=0;i<15;i++)put('gray',34.369,2.294,-23.269+i*.074,.867,.018,.036);
    vent(34.879,2.536,-19.406,-pi/2,1.619,.457);
    clock(22.219,2.005,-20.215,pi/2,.29);
    radiator(22.22,-24.331,pi/2,23);
    // Long service hatch and warming shelf on the rear wall.
    const hatch=face(28.595,1.721,z0+.028);
    hatch.box('iron',0,0,.055,2.433,1.434,.071);
    for(let j=0;j<14;j++){
      hatch.box('edge',0,.622-j*.067,.114,2.326,.054,.072);
      hatch.box('gunmetal',0,.642-j*.067,.158,2.337,.014,.026);
    }
    hatch.box('wardSteel',0,-.685,.187,2.499,.066,.379);
    hatch.box('ivory',0,-.319,.123,2.25,.034,.079);
    for(const u of [-.858,-.339,.261,.756]){
      for(let i=0;i<5;i++){
        cyl('porcelain',28.595+u,1.093+i*.028,z0+.219,.159,.027);
        cyl('wardEnamel',28.595+u,1.106+i*.028,z0+.219,.132,.013);
      }
    }
    const rail=face(27.875,1.491,-17.269,pi);
    rail.box('wood',0,0,.071,1.943,.113,.124);
    for(let j=0;j<6;j++){
      const u=(j-2.5)*.309;
      rail.button('brass',u,0,.131,.035,.086);
      rail.line('wardSteel',u,0,.18,u,-.311,.18,.012);
      rail.button(j%2?'copper':'iron',u,-.381,.111,.135,.091);
      rail.button('gunmetal',u,-.381,.201,.106,.007);
    }
    for(const z of [-20.07,-20.42])for(const x of [25.417,28.432])
      ball('fileKraft',x,.977,z,.077,.055,.091);
  }
  if(id==='southPrivate'){
    // Brass canopy rail with scalloped borders, fixed to the ceiling.
    for(const x of [16.68,18.96])for(const z of [-25.06,-22.74]){
      bar('brass',x,2.53,z,x,3.323,z,.021);ball('brass',x,2.527,z,.067,.067,.067);
    }
    for(const x of [16.68,18.96])bar('brass',x,2.568,-25.06,x,2.568,-22.74,.026);
    for(const z of [-25.06,-22.74])bar('brass',16.68,2.568,z,18.96,2.568,z,.026);
    const cloth=(u,v)=>[16.68+u*2.28,F+2.56-v*(.083+.157*Math.abs(Math.sin(u*3*pi))),-22.729+.042*Math.sin(u*86)];
    for(let i=0;i<69;i++){
      const u=i/69,v=(i+1)/69;
      kit.k.quad('plum',cloth(u,0),cloth(u,1),cloth(v,1),cloth(v,0),.44);
      kit.dress.rod('brocade',cloth(u,1),cloth(v,1),.012);
    }
    const mirror=face(16.936,1.774,z1-.031,pi);
    mirror.button('wood',0,0,0,.657,.071);mirror.button('brass',0,0,.071,.596,.039);
    mirror.button('glassDark',0,0,.119,.559,.015);
    for(let i=0;i<18;i++)mirror.button('barGlow',.62*Math.cos(i*pi/9),.62*Math.sin(i*pi/9),.092,.024,.016);
    for(const [i,t] of [16.965,17.114,17.249].entries()){
      cyl(i%2?'beerGlass':'wardGlass',t,.992,-19.626,.04,.143);cyl('brass',t,1.083,-19.626,.027,.045);
    }
    radiator(22.18,-24.61,-pi/2,17);
  }
  finish();
}
