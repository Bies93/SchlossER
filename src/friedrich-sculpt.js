import {architectureKit} from './architecture-kit.js';

// Relief in monument coordinates. The portrait uses a static copy of the
// project's existing human topology. No skeleton or animation is retained.
export function portraitSource(humans){
  const source=humans?.getObjectByName('clubVeit');
  return source?.children.find(o=>o.isMesh&&o.material.name.startsWith('Skin'))?.geometry;
}

export function sculptFriedrich(T,root,skin,materials,origin){
  const k=architectureKit(T,root,materials),tau=Math.PI*2;
  const V=(...a)=>new T.Vector3(...a),matrix=new T.Matrix4(),unit=new T.SphereGeometry(1,18,12);
  const local=(x,y,z)=>V(x,y,z+origin);
  function oval(m,at,size,rot=[0,0,0]){
    k.geometry(m,unit,matrix.compose(local(...at),new T.Quaternion().setFromEuler(new T.Euler(...rot)),V(...size)));
  }
  function line(mat,rows,r,sides=7,segments=rows.length*2){
    const c=new T.CatmullRomCurve3(rows.map(p=>local(...p)));
    const g=new T.TubeGeometry(c,segments,r,sides);
    k.geometry(mat,g,matrix.identity());g.dispose();
  }
  function surface(mat,w,h,sample,flip=false){
    const xyz=[],ix=[];
    for(let i=0;i<=h;i++)for(let j=0;j<=w;j++){
      const [x,y,z]=sample(j/w,i/h);xyz.push(x,y,z+origin);
      const a=i*(w+1)+j,b=a+w+1;
      if(j<w&&i<h)ix.push(...(flip?[a,b,a+1,b,b+1,a+1]:[a,a+1,b,b,a+1,b+1]));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(ix);geo.computeVertexNormals();
    k.geometry(mat,geo,matrix.identity());geo.dispose();
  }
  function follow(mat,fn,r,n=28){
    line(mat,Array.from({length:n+1},(_,i)=>fn(i/n)),r,6,n);
  }
  if(skin){
    const face=skin.clone(),v=face.attributes.position,old=face.index,ix=[];
    for(let i=0;i<old.count;i+=3){
      const ids=[old.getX(i),old.getX(i+1),old.getX(i+2)];
      if(ids.every(j=>v.getY(j)>1.451&&Math.abs(v.getX(j))<.104))ix.push(...ids);
    }
    face.setIndex(ix);
    for(let j=0;j<v.count;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
      const cheek=Math.exp(-(((y-1.566)/.049)**2+((Math.abs(x)-.038)/.031)**2));
      const brow=Math.exp(-(((y-1.619)/.013)**2+((Math.abs(x)-.032)/.043)**2));
      v.setXYZ(j,x*(2.46+.1*cheek),6.296+(y-1.605)*2.21,
        (z-.059)*2.16+.077+.009*cheek+.010*brow);
    }
    face.computeVertexNormals();
    k.geometry('bronze',face,matrix.makeTranslation(0,0,origin));face.dispose();
    for(const s of [-1,1]){
      oval('chased',[s*.071,6.295,.222],[.033,.028,.025]);
      oval('recess',[s*.069,6.293,.246],[.009,.010,.003]);
      line('recess',[[s*.027,6.329,.255],[s*.060,6.34,.257],[s*.104,6.337,.241],[s*.126,6.323,.212]],.006);
    }
    // Swept crown, scalloped hairline, and paired rolled curls at the ears.
    const wig=(u,t)=>{
      const a=u*tau,front=Math.max(0,Math.cos(a));
      const lift=.08+front*.365-.23*Math.max(0,-Math.cos(a))+.027*Math.sin(5*a);
      const b=-.50+lift+front*.33+t*(Math.PI/2+.50-lift-front*.33);
      const wave=1+.044*Math.cos(23*a+4*t)+.021*Math.sin(13*a-6*t);
      return [.205*Math.sin(a)*Math.cos(b)*wave,6.333+.239*Math.sin(b)+.014*front*Math.cos(a*7),
        .057+.230*Math.cos(a)*Math.cos(b)*wave-.038*t];
    };
    surface('bronze',112,20,wig);
    for(let j=0;j<30;j++)follow('chased',t=>wig((j+.36-.38*t)/30,.012+t*.84),.004,16);
    follow('bronze',u=>wig(u,.005),.007,82);
    for(let i=-6;i<=6;i++){
      const u=i/35;
      follow('bronze',t=>{
        const [x,y,z]=wig(u-.062*t+.018*Math.sin(t*5),.01+.50*t);
        return [x,y+.009*Math.sin(t*7+i*.23),z+.006];
      },.014,18);
    }
    for(const s of [-1,1]){
      oval('bronze',[s*.174,6.303,.046],[.076,.144,.158],[.22,0,.03*s]);
      for(let j=0;j<3;j++){
        const y=6.235+j*.064;
        oval('bronze',[s*(.180+j*.007),y,.065],[.062,.056,.145],[-.16,0,0]);
        oval('bronze',[s*(.185+j*.005),y+.022,.174],[.053,.052,.038]);
        follow('chased',t=>{
          const a=t*tau*1.63,r=.044*(1-t*.87);
          return [s*(.184+.005*j+Math.cos(a)*r),y+.024+Math.sin(a)*r,.196+.016*t];
        },.006,25);
        for(let l=0;l<4;l++)follow('chased',t=>[s*(.202+.041*Math.sin(Math.PI*t)),y+.014*l-.020+.031*t,
          -.057+t*.223],.0045,10);
      }
    }
    oval('bronze',[0,6.205,-.102],[.146,.218,.088]);
  }
  // Seamless raised collar with a knotted silk stock.
  oval('bronze',[0,5.992,.046],[.173,.177,.167]);
  for(let i=0;i<5;i++)follow(i%2?'bronze':'chased',t=>{
    const a=t*tau;
    return [.175*Math.sin(a),5.952+i*.023-.011*Math.cos(a*2+i),.041+.169*Math.cos(a)];
  },.018,32);
  for(const s of [-1,1]){
    oval('chased',[s*.064,5.954,.221],[.071,.037,.021],[0,0,s*.27]);
    line('chased',[[0,5.957,.239],[s*.032,5.886,.259],[s*.041,5.804,.259],[s*.057,5.768,.267]],.016);
  }
  oval('chased',[0,5.952,.249],[.039,.042,.024]);
  // Rounded breastplate with a central crease. The diagonal folded sash
  // is evaluated on the same form so the borders stay attached at all angles.
  const chest=[[4.94,.306,.242],[5.06,.324,.283],[5.22,.309,.271],[5.37,.331,.297],
    [5.59,.406,.326],[5.72,.431,.309],[5.83,.394,.268],[5.94,.242,.216],[5.978,.164,.196]];
  function shape(y){
    let i=1;while(i<chest.length-1&&chest[i][0]<y)i++;
    const a=chest[i-1],b=chest[i],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
    return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  }
  function front(x,y){
    const [w,d]=shape(y);
    return .015+d*Math.sqrt(Math.max(.01,1-(x/w)**2))+.012*Math.exp(-32*Math.abs(x));
  }
  surface('bronze',60,32,(u,t)=>{
    const y=4.94+t*1.038,[w,d]=shape(y),a=tau*u,x=w*Math.sin(a);
    return [x,y,.015+d*Math.cos(a)+.012*Math.exp(-32*Math.abs(x))];
  });
  // Gather the hanging cloth into a rolled shoulder edge and a chased clasp.
  for(let j=0;j<5;j++)line(j%2?'chased':'bronze',[
    [-.166-j*.023,5.935,.122],[-.222-j*.028,5.87,.260],[-.267-j*.033,5.748,.302+.013*j],
    [-.31-j*.034,5.62,.31],[-.313-j*.039,5.44,.276],[-.35-j*.034,5.23,.235]
  ],.042-j*.003,10,20);
  oval('bronze',[-.27,5.782,.321],[.074,.089,.028],[.12,.21,0]);
  follow('chased',t=>[-.27+.063*Math.cos(t*tau),5.782+.078*Math.sin(t*tau),.346],.009,25);
  for(let j=0;j<7;j++){
    const a=j*tau/7;
    oval('chased',[-.27+.029*Math.cos(a),5.782+.038*Math.sin(a),.348],[.014,.028,.012],[0,0,a-Math.PI/2]);
  }
  oval('bronze',[-.27,5.782,.362],[.017,.020,.011]);
  const sash=(u,t)=>{
    const x=-.239+.498*t+.119*(u-.5),y=5.035+.814*t-.123*(u-.5);
    return [x,y,front(x,y)+.036+.008*Math.sin(13*u+5*t)+.004*Math.sin(29*u-4*t)];
  };
  surface('chased',14,42,sash);
  for(const u of [0,.072,.935,1])follow('chased',t=>sash(u,t),.006);
  for(let j=0;j<6;j++)follow(j===0||j===5?'chased':'bronze',t=>{
    const a=t*tau;
    return [(.33+.008*Math.sin(j))*Math.sin(a),5.054+j*.020+.035*Math.sin(a+.33*j),.020+.296*Math.cos(a)];
  },.015,36);
  // A folded mantle with turned hems, a deep inner lining and uneven fall.
  for(const s of [-1,1]){
    const cloak=(u,t)=>{
      const low=3.28+.17*Math.cos(u*5+s)+.37*u+.11*Math.sin(8*u);
      const high=s<0?5.85-.24*u:5.18-.26*u;
      const y=low+(high-low)*t;
      const fold=.035*Math.cos(24*u+3*t+s)+.022*Math.sin(14*u-2*t)+.009*Math.sin(40*u+7*t);
      const x=s*(.355+(.371+.052*Math.sin(3*t))*u-.12*t*t-.078*t**5+.026*Math.sin(9*t+2*u));
      const z=.11+.166*t-.17*u*u+fold-.104*Math.sin(Math.PI*t)+.115*Math.sin(Math.PI*u)
        -(.19+.18*u)*t**9;
      return [x,y,z];
    };
    surface('mantle',42,42,cloak,s<0);
    for(const u of [.012,.042,.969])follow('chased',t=>cloak(u,t),.010,38);
    follow('chased',u=>cloak(u,.001),.012,42);
    for(let j=0;j<19;j++){
      const [x,y,z]=cloak(.07,.025+j*.047);
      oval('bronze',[x,y,z-.006],[.035,.058,.027],[.12,.1,s*.31]);
    }
    // Overlapping rolled sleeve edges and a narrow cuff at the elbow.
    if(s>0)for(let l=0;l<4;l++)follow(l===1?'chased':'bronze',t=>{
      const a=t*tau;
      return [.541+.081*Math.sin(a),5.273+l*.024+.027*Math.sin(a+.17*l),.042+.106*Math.cos(a)];
    },.018,24);
    // Rounded knee plates, raised ridges, scalloped tassets and ankle bands.
    const x=s<0?-.228:.274,z=s<0?.218:.161;
    oval('bronze',[x,4.158,z-.014],[.124,.142,.074]);
    for(const h of [-.125,-.094,.109])follow('chased',t=>[x+.112*Math.sin(Math.PI*(t-.5)),
      4.158+h+.015*Math.cos(t*tau),z-.025+.068*Math.sin(Math.PI*t)],.009,15);
    // Each overlapping plate, its welt and fasteners share one contour.
    // The leg on the viewer's right is set farther back and slopes forward.
    for(let j=0;j<8;j++){
      const plate=(u,t)=>{
        const h=(j+t)/8,a=(u-.5)*2.92;
        const cx=s<0?-.193+.055*h:.273-.118*h;
        const radius=.133+.052*Math.sin(Math.PI*h)+.012*h;
        const depth=s<0?.112+.01*h:.057+.063*h;
        return [cx+radius*Math.sin(a),4.302+.099*(j+t)-.031*Math.cos(a)+s*.014*u,
          depth+(.152+.022*Math.sin(h*Math.PI)+.022*h-.014*t)*Math.cos(a)];
      };
      surface('bronze',22,4,plate);
      follow('chased',u=>plate(u,0),.009,22);
      for(const u of [.115,.885])oval('chased',plate(u,.30),[.012,.013,.012]);
    }
    const ankle=s<0?-.243:.279;
    for(let j=0;j<3;j++)follow('chased',t=>[ankle+.063*Math.sin((t-.5)*Math.PI),3.39+j*.033+.012*Math.sin(4*t),
      (s<0?.154:-.029)+.082*Math.sin(Math.PI*t)],.011,14);
  }
  k.flush('Markgraf · Porträt, Schärpe und Mantelfalten');unit.dispose();
}
