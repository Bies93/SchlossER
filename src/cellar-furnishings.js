import {LAB} from './lab-layout.js';

const F=LAB.floor,pi=Math.PI;
// All fittings here are part of the owning room's batches. Work in a local
// frame facing the viewer so a cabinet can also be fitted on an end wall.
export function fittings(T,kit){
  const {k,dress:{plane,rod,fastener,housing},obj,cylinder}=kit;
  const glow=[];
  const round=new T.SphereGeometry(1,12,8),disc=new T.CylinderGeometry(1,1,1,28);
  const ball=(m,x,y,z,w,h,d)=>obj(m,round,x,F+y,z,w,h,d);
  const put=(m,x,y,z,w,h,d,a=0)=>housing(m,x,F+y,z,w,h,d,a);
  const bar=(m,x,y,z,X,Y,Z,r)=>rod(m,[x,F+y,z],[X,F+Y,Z],r);
  const cyl=(m,x,y,z,r,h)=>cylinder(m,x,F+y,z,r,h);
  function face(x,y,z,a=0){
    const p=plane(x,y+F,z,a);
    const box=(m,u,v,d,w,h,b)=>k.box(m,p,u-w/2,u+w/2,v-h/2,v+h/2,d-b/2,d+b/2);
    const line=(m,u,v,d,U,V,D,r)=>rod(m,p(u,v,d),p(U,V,D),r);
    const button=(m,u,v,d,r,t)=>rod(m,p(u,v,d),p(u,v,d+t),r,disc);
    return {p,box,line,button};
  }
  function clock(x,y,z,a=0,r=.246){
    const {button,line}=face(x,y,z,a);
    button('gunmetal',0,0,0,r,.067);button('brass',0,0,.066,r*.93,.012);
    button('porcelain',0,0,.078,r*.875,.008);
    const hand=(b,s,t,d,w,m='iron')=>line(m,s*r*Math.sin(b),s*r*Math.cos(b),d,t*r*Math.sin(b),t*r*Math.cos(b),d,w*r);
    for(let i=0;i<60;i++)hand(i*pi/30,i%5?.776:.676,.823,.087,i%5?.009:.022);
    hand(-.45,-.08,.46,.095,.037);hand(.837,-.12,.665,.101,.023);hand(4.21,-.24,.75,.107,.012,'rust');
    button('brass',0,0,.106,r*.066,.017);
  }
  function filing(x,y,z,a,n,rows=1){
    const {box,button}=face(x,y,z,a),span=n*.238;
    box('darkWood',0,rows*.17,.026,span+.11,.34*rows+.055,.057);
    for(let i=0;i<=rows;i++)box('wood',0,.34*i,.154,span+.124,.034,.318);
    for(let i=0;i<=n;i++)box('wood',(i-n/2)*.238,.17*rows,.142,.019,rows*.34,.279);
    for(let row=0;row<rows;row++)for(let j=0;j<n;j++){
      const u=(j+.5-n/2)*.238,v=row*.34+.029,index=j+row*n;
      if(index%6===4)continue;
      if(index%4===0){
        for(let l=0;l<=index%3+2;l++)box(l%2?'fileKraft':'paper',u,v+l*.035,.161,.191,.031,.198+.03*Math.sin(l));
      }else{
        const d=.19+.021*Math.sin(index);
        box(['bookC','fileLinen','leather'][index%3],u,v+.116,d,.175,.236,.214);
        box('paper',u,v+.162,d+.109,.131,.067,.006);
        box('iron',u,v+.165,d+.113,.093,.008,.003);
        button('brass',u,v+.064,d+.104,.023,.013);button('iron',u,v+.064,d+.117,.015,.003);
      }
    }
  }
  function radiator(x,z,ry,n=16){
    const {box,line}=face(x,0,z,ry);
    const w=n*.068;
    for(const y of [.196,.675])line('gunmetal',-w*.56,y,.117,w*.56,y,.117,.037);
    for(let i=0;i<n;i++){
      const u=(i+.5)*.068-w*.5;
      box('wardEnamel',u,.44,.121,.046,.576,.128);
      box('edge',u,.44,.18,.017,.54,.028);
    }
    for(const u of [-.38*w,.38*w])box('iron',u,.44,.05,.058,.357,.09);
    line('copper',w*.55,.08,.105,w*.55,.695,.105,.021);
    line('brass',w*.55,.656,.105,w*.55,.656,.202,.036);
    line('porcelain',w*.55,.656,.20,w*.55,.656,.255,.031);
  }
  function cage(x,y,z,a=0,key='barGlow'){
    const {box,line,p}=face(x,y,z,a);
    glow.push({p,color:key==='red'?0xff4a29:key==='cold'?0x83ffec:0xffc079});
    box('gunmetal',0,0,.036,.212,.459,.084);
    box(key,0,0,.086,.128,.33,.063);
    for(const v of [-.175,0,.175]){
      line('iron',-.09,v,.132,.09,v,.132,.011);
      for(const u of [-.09,.09])line('iron',u,v,.044,u,v,.134,.009);
    }
    for(const u of [-.074,0,.074])line('brass',u,-.18,.134,u,.18,.134,.006);
    for(const v of [-.2,.2])fastener(p,0,v,.079,.014);
  }
  function pendant(x,z,y,r,m='green'){
    const shade=new T.LatheGeometry([[.001,.39],[.57,.39],[.89,.215],[1,.09],[1,.0],[.95,.0],[.87,.13],[.52,.324],[0,.32]]
      .map(([u,v])=>new T.Vector2(r*u,r*v)),24);
    obj(m,shade,x,F+y,z,1,1,1);shade.dispose();
    cyl('brass',x,y+r*.46,z,r*.227,.108);
    bar('iron',x,y+r*.46,z,x,LAB.ceiling-F,z,.017);
    cyl('darkWood',x,LAB.ceiling-F-.038,z,.102,.076);
    ball('ivory',x,y+.027,z,.092,.096,.092);
    cyl('brass',x,y-.003,z,r,.018);cyl('ivory',x,y-.016,z,.88*r,.012);
  }
  function vent(x,y,z,ry,w,h){
    const {box,p}=face(x,y,z,ry);
    box('gunmetal',0,0,.034,w,h,.067);box('gasket',0,0,.074,w-.077,h-.079,.019);
    for(let u=-w*.5+.086;u<w*.5-.056;u+=.072)box('iron',u,0,.089,.015,h-.085,.026);
    for(let v=-h*.5+.088;v<h*.5-.072;v+=.068)box('gray',0,v,.105,w-.11,.023,.03);
    for(const u of [-1,1])for(const v of [-1,1])fastener(p,u*(w*.5-.027),v*(h*.5-.026),.066,.015);
  }
  function lamps(x,z,h,w,m='wardEnamel'){
    for(const dx of [-.35,.35])bar('iron',x+w*dx,h,z,x+w*dx,LAB.ceiling-F,z,.016);
    put(m,x,h,z,w,.071,.328);put('gunmetal',x,h-.04,z,w-.051,.028,.29);
    for(const off of [-.076,.076])bar('cold',x-w*.46,h-.081,z+off,x+w*.46,h-.081,z+off,.027);
    for(const dx of [-.47,.47])put(m,x+w*dx,h-.065,z,.071,.09,.282);
    for(let i=-5;i<=5;i++)put('edge',x+w*i*.081,h-.108,z,.013,.058,.281);
  }
  function hose(mat,points,r){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,F+y,z)));
    const g=new T.TubeGeometry(path,Math.max(9,points.length*3),r,6,false);
    k.geometry(mat,g,new T.Matrix4());g.dispose();
  }
  function finish(){
    disc.dispose();round.dispose();
    if(!glow.length)return;
    const g=new T.BufferGeometry(),positions=[],colors=[];
    // A soft spill directly on the backing wall, batched across all the
    // corridor lamps and occluded by the cages, brackets and signs.
    for(const {p,color} of glow){
      const tint=new T.Color(color);
      for(let j=0;j<20;j++){
        const point=(i,r)=>p(Math.cos(i*pi/10)*r*.477,Math.sin(i*pi/10)*r*.719,.008);
        const emit=(i,r)=>{positions.push(...point(i,r));const k=(1-r)**3*.37;colors.push(k*tint.r,k*tint.g,k*tint.b)};
        for(let l=0;l<4;l++){
          const a=l*.25,b=a+.25;emit(j,a);emit(j,b);emit(j+1,b);
          if(l){emit(j,a);emit(j+1,b);emit(j+1,a)}
        }
      }
    }
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const pool=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.58,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    pool.name='Käfigleuchten · Streulicht';pool.userData.noSceneQuery=true;kit.root.add(pool);
  }
  return {put,cyl,ball,bar,face,clock,filing,radiator,cage,pendant,vent,lamps,hose,finish};
}
