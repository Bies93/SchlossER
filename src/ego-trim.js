// Silhouette, layered inlays and hardware in the first-person camera.
// Merge the detail with each parent's existing material batches.
export function vesperTrim(T,A,m){
  const {box,bolt,profile,cyl}=A;
  // Chamfered open window. Model the aperture as a hole so it remains
  // open at oblique angles during the draw animation.
  const path=(x,y,r)=>{
    const shape=new T.Shape();
    const points=[[-x,-y+r],[-x+r,-y],[x-r,-y],[x,-y+r],[x,y-r],[x-r,y],[-x+r,y],[-x,y-r]];
    for(const [i,p] of points.entries())shape[i?'lineTo':'moveTo'](...p);
    shape.closePath();return shape;
  };
  function hood(mat,w,h,opening,height,z,depth){
    const s=path(w,h,.017);
    s.holes.push(path(opening,height,.011));
    const g=new T.ExtrudeGeometry(s,{depth,bevelThickness:.001,bevelSize:.001,bevelSegments:2});
    A.add(g,mat,[0,.151,z]);g.dispose();
  }
  hood(m.coat,.056,.049,.043,.037,-.195,.049);
  hood(m.recess,.052,.045,.042,.036,-.145,.004);
  hood(m.blue,.054,.047,.044,.038,-.201,.005);
  box(m.recess,[0,.093,-.159],[.081,.019,.137],.004);
  box(m.coat,[0,.103,-.154],[.090,.023,.126],.005);
  box(m.carbon,[0,.101,-.091],[.071,.018,.009],.002);
  for(const s of [-1,1]){
    box(m.recess,[s*.049,.102,-.165],[.013,.028,.080],.003);
    for(const z of [-.138,-.186])bolt([s*.056,.102,z],.005,m.coat);
    for(let i=0;i<5;i++)box(m.carbon,[s*.057,.139+i*.008,-.180],[.003,.003,.021],.0006);
    box(m.blue,[s*.018,.102,-.085],[.025,.013,.005],.001);
    box(m.enamel,[s*.018,.102,-.082],[.008,.0014,.001],.0002);
    profile(m.recess,[[.048,.052],[.066,.042],[.083,.015],[.081,-.033],[.066,-.037],[.056,-.014]],
      .011,s*.039,.002);
    bolt([s*.046,.016,.067],.007,m.coat);
  }
  box(m.enamel,[.018,.102,-.082],[.0014,.008,.001],.0002);
  box(m.ochre,[-.057,.115,-.156],[.003,.007,.023],.0007);
  for(let i=0;i<5;i++){
    box(m.coat,[0,.085,-.068+i*.021],[.055,.009,.012],.0015);
    box(m.recess,[0,.081,-.058+i*.021],[.047,.006,.007],.001);
  }
  box(m.recess,[0,.013,.071],[.078,.075,.016],.004);
  box(m.coat,[0,.017,.081],[.061,.051,.011],.004);
  for(let j=0;j<4;j++)box(m.carbon,[0,.003+j*.009,.087],[.049,.004,.003],.0006);
  cyl(m.ochre,[-.043,.044,.070],.004,.004,'x');
}

export function windTrim(A,m){
  const {bezel,box,cyl}=A;
  box(m.blue,[0,.077,-.145],[.066,.030,.110],.005);
  box(m.brass,[0,.089,-.146],[.063,.004,.112],.001);
  bezel(m.blue,[0,.129,-.150],.042,.031,.109);
  for(const z of [-.207,-.097]){
    bezel(m.brass,[0,.129,z],.043,.033,.007);
    bezel(m.recess,[0,.129,z+.004],.039,.030,.004);
  }
  for(const z of [-.184,-.119])bezel(m.coat,[0,.129,z],.046,.041,.016);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    box(m.brass,[.042*Math.cos(a),.129+.042*Math.sin(a),-.105],[.003,.003,.010],.0006,[0,0,a]);
  }
  for(const s of [-1,1]){
    cyl(m.brass,[s*.044,.129,-.150],.011,.010,'x');
    A.bolt([s*.050,.129,-.150],.006,m.blue);
    box(m.brass,[s*.021,.048,-.008],[.002,.003,.145],.0006);
    for(let i=0;i<4;i++)cyl(m.brass,[s*.027,.047,.036-i*.031],.003,.004,'y');
  }
  // Narrow leather saddle over the top of the wood.
  A.sculpt(m.hide,[[.075,.042,.016,.022],[.112,.045,.002,.044],[.155,.044,-.001,.047],
    [.186,.040,-.009,.048],[.218,.032,-.019,.044],[.235,.023,-.026,.040]],{power:.61});
  for(const s of [-1,1])for(let i=0;i<10;i++)
    box(m.string,[s*.020,.045-i*i*.000145,.118+i*.010],[.0015,.002,.005],.0003,[.11,0,0]);
}

export function windWing(W,s,m){
  // Segmented brass fillets follow the curve and move with each limb.
  const path=[[.064,-.446],[.133,-.463],[.183,-.501],[.245,-.540],[.312,-.560],[.36,-.558]];
  for(let j=1;j<path.length;j++){
    const [x,z]=path[j-1],[u,v]=path[j],a=Math.atan2(z-v,s*(u-x));
    W.box(m.brass,[s*(x+u)/2,.022,(z+v)/2],[Math.hypot(u-x,v-z)+.002,.0025,.005],.0006,[0,a,0]);
    W.cyl(m.coat,[s*x,.022,z],.007,.006,'y');
    W.cyl(m.brass,[s*x,.026,z],.003,.003,'y');
  }
  W.bezel(m.brass,[s*.374,.027,-.549],.043,.039,.005,'y');
  W.bezel(m.recess,[s*.374,.032,-.549],.016,.009,.005,'y');
}

export function almaTrim(S,A,m){
  // Rounded inset end cap with horizontal machining and enamel dots.
  S.box(m.recess,[0,.038,.078],[.052,.059,.006],.0014);
  S.box(m.coat,[0,.038,.081],[.045,.053,.005],.0012);
  for(let j=0;j<8;j++)S.box(m.blue,[0,.016+j*.0058,.084],[.039,.0021,.0018],.0004);
  S.cyl(m.recess,[0,.041,.085],.009,.004);
  S.cyl(m.pistolSlide,[0,.041,.087],.006,.002);
  S.cyl(m.ochre,[0,.041,.088],.0023,.001);
  S.box(m.recess,[0,.077,-.089],[.034,.004,.095],.001);
  S.box(m.blue,[0,.079,-.09],[.026,.002,.082],.0005);
  for(let i=0;i<5;i++)S.box(m.coat,[0,.078,-.021+i*.008],[.043,.003,.004],.0007);
  for(const s of [-1,1]){
    S.box(m.recess,[s*.026,.066,-.098],[.006,.009,.249],.0015);
    S.box(m.coat,[s*.031,.054,-.120],[.004,.004,.139],.001);
    A.box(m.recess,[s*.031,-.017,-.057],[.004,.024,.044],.001);
    A.bolt([s*.034,-.017,-.057],.006,m.blue);
  }
  A.sculpt(m.rubber,[[.059,-.012,-.048,.021],[.075,-.010,-.061,.030],[.090,-.017,-.069,.029],
    [.099,-.025,-.054,.024]],{power:.60});
  for(let i=0;i<5;i++)A.box(m.carbon,[0,-.026-i*.006,.099],[.035,.002,.002],.0004);
}

export function amberTrim(A,m){
  const {box,cyl,bezel,profile}=A;
  // Tapered, ribbed spine and a polished transition into the stock.
  box(m.coat,[0,.051,-.409],[.021,.008,.427],.0017);
  for(let i=0;i<8;i++)box(m.blue,[0,.046,-.251-i*.051],[.018,.014,.017],.002);
  box(m.coat,[0,.058,-.084],[.045,.008,.187],.0019);
  for(let i=0;i<13;i++)box(m.recess,[0,.062,.010-i*.014],[.032,.002,.005],.0004);
  box(m.blue,[0,.015,.057],[.092,.057,.020],.004);
  box(m.recess,[0,.012,.068],[.081,.047,.008],.002);
  box(m.brass,[0,.018,.073],[.057,.002,.002],.0004);
  for(const s of [-1,1]){
    profile(m.brass,[[.047,.017],[.038,.033],[.031,.033],[.039,.017],[.040,-.026],[.047,-.026]],.002,s*.049,.0005);
    cyl(m.raw,[s*.029,.024,.073],.004,.003);
    box(m.lamp,[s*.014,.082,-.081],[.004,.003,.002],.0004);
  }
  bezel(m.blue,[0,.024,-.594],.025,.021,.017);
  box(m.blue,[0,.063,-.631],[.020,.020,.028],.003);
  cyl(m.ochre,[0,.081,-.625],.003,.021);
  A.sculpt(m.hide,[[.137,.038,.010,.030],[.153,.045,-.012,.046],[.196,.041,-.020,.050],
    [.238,.031,-.034,.052],[.257,.020,-.039,.050]],{power:.68});
  for(const s of [-1,1])for(let i=0;i<10;i++){
    const z=.155+i*.009;
    box(m.string,[s*.020,.043-i*.00064-i*i*.00009,z],[.0014,.002,.0049],.0004,[.17,0,0]);
  }
}
