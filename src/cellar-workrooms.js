import {CELL_BAYS} from './lab-ward-layout.js';
import {fittings} from './cellar-furnishings.js';

const pi=Math.PI;
export function workrooms(T,kit,id){
  const {put,cyl,ball,bar,face,clock,filing,radiator,cage,pendant,vent,lamps,hose,finish}=fittings(T,kit);
  const {dress:{fastener}}=kit;
  function callBox(x,z,a,key){
    const {box,p,line,button}=face(x,1.42,z,a);
    box('iron',0,0,.053,.29,.581,.112);
    box('green',0,0,.115,.261,.554,.044);
    for(let i=0;i<6;i++)box('gasket',0,.055+i*.024,.141,.15,.011,.008);
    for(const u of [-.061,.061]){
      button('brass',u,-.123,.133,.04,.019);
      button(u<0?key:'gasket',u,-.123,.15,.030,.021);
    }
    for(const u of [-.109,.109])for(const v of [-.236,.236])fastener(p,u,v,.138,.011);
    line('iron',0,.29,.064,0,1.799,.064,.022);
    for(const v of [.43,.98,1.51])box('edge',0,v,.046,.078,.035,.092);
  }
  function frameLamp(x,z,a,w){
    const {box}=face(x,2.52,z,a);
    box('gunmetal',0,0,.076,w,.089,.15);
    box('cold',0,-.055,.084,w-.117,.032,.11);
    for(let i=0;i<9;i++)box('edge',(i-4)*w*.098,-.047,.078,.012,.08,.17);
  }
  // Old recorder with two cut-out reels and a window over the tape path.
  function recorder(x,y,z,a){
    const {box,button,line}=face(x,y,z,a);
    box('darkWood',0,0,.062,.676,.472,.128);box('gunmetal',0,0,.131,.635,.426,.018);
    for(const u of [-.15,.15]){
      button('gasket',u,.045,.139,.118,.043);button('gray',u,.045,.182,.128,.01);
      button('brass',u,.045,.19,.021,.017);
      for(let j=0;j<5;j++){
        const angle=j*pi*.4+u*4;
        button('iron',u+.075*Math.cos(angle),.045+.075*Math.sin(angle),.193,.032,.004);
      }
      line('leather',u+Math.sign(u)*.102,.021,.158,u*.69,-.118,.158,.005);
    }
    box('gasket',0,-.11,.164,.186,.06,.054);
    for(let i=-3;i<=3;i++)box(i===3?'rust':'porcelain',i*.053,-.170,.15,.041,.039,.037);
    for(const u of [-.25,.25])button('brass',u,-.142,.14,.026,.031);
  }
  if(id==='chambers'){
    // Mantles, graduated sight rails and braided feeds on the three glass bays.
    for(const [i,x] of [-17,-13.45,-9.9].entries()){
      const z=2.37,lit=i===2?'gasket':'cold';
      for(const sign of [-1,1]){
        const X=x+sign*.49;
        bar('iron',X,.383,z+.387,X,2.77,z+.387,.051);
        bar(lit,X,.49,z+.331,X,2.56,z+.331,.018);
        for(let j=0;j<18;j++){
          const y=.58+j*.107;
          bar('brass',X,y,z+.312,X-sign*(j%4?.04:.101),y,z+.312,.007);
        }
        hose(sign>0?'copperDark':'gasket',[[x+sign*.54,2.98,z+.32],[x+sign*.88,3.106,z+.50],
          [x+sign*1.014,2.731,z+.484],[x+sign*.968,1.072,z+.25],[x+sign*.79,.191,z+.155]],.048);
        for(let j=0;j<3;j++){
          put('gray',x+sign*.929,2.73+j*.071,z+.41,.119,.022,.171);
        }
      }
      for(let n=0;n<36;n++){
        const a=n*pi/18;
        put(n%6?'gunmetal':'brass',x+.852*Math.sin(a),2.946,z+.852*Math.cos(a),.062,.193,.037,a);
      }
      cyl('gunmetal',x,.387,z,.71,.043);
      for(let j=-4;j<=4;j++)put('edge',x,.413,z+j*.119,1.28-j*j*.028,.014,.025);
      cyl('iron',x,2.731,z,.37,.09);cyl(lit,x,2.673,z,.29,.041);
    }
    // Drawers facing the stairs, toe kicks and handle returns.
    for(const [x,z,w] of [[-15.635,-5.835,1.03],[-12.45,-4.83,1.078]]){
      const f=face(x-1.153,.54,z,-pi/2);
      for(const v of [-.238,0,.238]){
        f.box('gunmetal',0,v,.108,w*.79,.221,.044);
        f.box('green',0,v,.136,w*.75,.195,.015);
        for(const u of [-.125,.125])f.line('brass',u,v,.142,u,v,.18,.012);
        f.line('edge',-.125,v,.18,.125,v,.18,.013);
      }
      put('iron',x,.097,z,2.25,.18,w-.055);
    }
    lamps(-15.53,-5.79,2.73,1.64);
    vent(-13.1,2.39,-7.41,0,2.19,.46);
    clock(-9.57,1.93,-7.41,0,.326);callBox(-20.75,-3.38,pi/2,'cold');
    cage(-6.363,-5.31,-pi/2,'cold');
    filing(-18.46,1.38,-7.405,0,7,2);
  }else if(id==='lock'||id==='maltLock'||id==='ward'){
    if(id==='lock'){
      cage(-9.02,4.76,pi/2,'red');vent(-7.022,2.32,5.55,-pi/2,1.23,.51);
      hose('gasket',[[-7.116,1.76,5.92],[-7.189,2.04,5.13],[-7.157,2.37,4.84],[-7.147,2.95,4.84]],.022);
    }else if(id==='maltLock'){
      cage(-21.00,20.05,-pi/2);cage(-23.86,22.17,pi/2);
      vent(-21,2.29,21,-pi/2,.83,.49);
    }else{
      clock(-16.326,2.054,31.42,-pi/2);callBox(-20.36,30.50,pi/2,'red');
      filing(-16.35,1.51,32.42,-pi/2,3);
    }
  }else if(id==='spine'||id==='return'||id==='ritesPass'){
    const cross=id==='spine',ritual=id==='ritesPass';
    const X=cross?7.27:ritual?-11.135:-24.954,rot=cross?0:pi/2;
    const at=(fn,u,...v)=>cross?fn(u,X,rot,...v):fn(X,u,rot,...v);
    for(const u of cross?[-19.92,-13.73,-9.47]:ritual?[32.77,35.04,39.46,41.25]:[.693,2.77,6.21]){
      at(cage,u,ritual?'barGlow':cross?'cold':'red');
      const p=cross?face(u,0,X,rot):face(X,0,u,rot);
      for(const v of [.32,2.49])p.line('gunmetal',0,v,.04,0,v>.9?3.18:1.398,.04,.025);
    }
    at(callBox,cross?-12.5:ritual?40.48:4.72,'cold');
    if(ritual){
      radiator(-5.90,39.45,-pi/2,23);
      vent(-5.898,2.19,33.67,-pi/2,1.67,.59);
      for(const z of [34.46,38.52]){
        put('copperDark',-8.52,2.89,z,5.02,.224,.165);
        for(const x of [-10.54,-6.58])put('brass',x,2.89,z,.144,.25,.183);
      }
    }else if(cross)vent(-14.97,2.49,9.653,pi,1.65,.45);
    else vent(-24.952,2.486,1.74,pi/2,.869,.397);
  }else if(id==='archive'||id==='nameFiles'||id==='ritesAccess'){
    if(id==='archive'){
      filing(-15.738,1.18,10.64,pi/2,6,3);filing(-9.461,1.07,12.88,-pi/2,9,2);
      clock(-9.47,2.23,12.93,-pi/2);pendant(-13.80,11.86,2.29,.336);
      radiator(-14.34,9.705,0,21);
    }else if(id==='nameFiles'){
      filing(-11.98,1.43,68.38,pi,13,2);pendant(-13.36,67.1,2.32,.236);
      radiator(-7.58,68.379,pi,29);clock(-4.18,1.89,68.373,pi);
    }else{
      filing(-17.377,1.02,59.594,pi,10,3);cage(-16,58.951,-pi/2,'red');
      callBox(-19.1,56.89,pi/2,'red');
    }
  }else if(id==='plant'){
    vent(-25.93,2.03,7.90,pi/2,1.58,.796);
    cage(-20.749,12.98,-pi/2,'red');
    for(let i=0;i<2;i++){
      const z=9.43+i*2.18;
      hose('gasket',[[-25.05,2.362,z+.40],[-24.93,2.731,z+.635],[-25.13,2.95,z+.73],[-25.68,2.82,z+.577],[-25.86,1.2,z+.645]],.039);
      for(let j=0;j<22;j++){
        const angle=j*pi/11;
        cyl('brass',-25.13+i*.05+.589*Math.sin(angle),.271,z+.589*Math.cos(angle),.032,.034);
      }
    }
    callBox(-21.304,13.835,pi,'cold');
  }else if(id==='observation'){
    recorder(-24.938,1.68,-2.61,pi/2);clock(-23.951,2.094,-3.663);
    frameLamp(-22.15,-3.394,0,1.836);
    for(let i=0;i<4;i++){
      const x=-22.76+i*.33;
      hose('gasket',[[x,.55,-3.14],[x,.71,-3.17],[x+.06,.74,-3.29],[x+.06,.73,-3.54]],.031);
    }

  }else if(id==='brewery'){
    for(const [i,x] of [-24.39,-21.72].entries()){
      const z=i?27.39:27.68,s=i?.9:1;
      for(let j=0;j<24;j++){
        const a=j*pi/12,X=x+Math.sin(a)*.966*s,Z=z+Math.cos(a)*.966*s;
        for(const h of [.90,1.58])ball('brass',X,h,Z,.024,.024,.024);
        cyl('gray',x+Math.sin(a)*.882*s,1.993,z+Math.cos(a)*.882*s,.031,.037);
      }
      for(const dx of [-.17,.17])bar('brass',x+dx,2.262,z-.374*s,x+dx,2.333,z-.374*s,.023);
      bar('wood',x-.19,2.333,z-.374*s,x+.19,2.333,z-.374*s,.038);
    }
    vent(-19.27,2.42,22.78,0,2.16,.65);cage(-17.055,22.781,0);
    clock(-20.12,2.09,30.12,pi,.322);
  }else if(id==='beerLab'){
    lamps(-12.15,25.72,2.46,1.59);filing(-15.168,1.24,23.19,0,6,2);
    frameLamp(-11.32,28.648,pi,1.19);clock(-14.97,2.17,28.68,pi);
  }else if(id==='cells'){
    for(const [j,[a,b]] of CELL_BAYS.entries()){
      const z=(a+b)/2;vent(-24.53,2.35,z,pi/2,1.24,.322);
      for(const h of [.067,2.353]){
        const p=face(-21.268,h,z,pi/2);
        for(const u of [-.83,-.63,.628,.819])fastener(p.p,u,0,.013,.022,true);
      }
      // Individual reading lights, trays and the little personal effects left on them.
      cage(-23.34,a+.021,0,j===1?'red':'ivory');
      const {box}=face(-22.47,1.13,a+.02,0);
      box('iron',0,0,.132,.649,.033,.24);
      for(const u of [-.238,.238])box('gray',u,-.081,.039,.026,.164,.078);
      for(let i=0;i<j+1;i++)put(i%2?'bookB':'fileLinen',-22.58,1.171+.043*i,a+.146,.305,.04,.183,i*.063);
      cyl('wardSteel',-22.273,1.208,a+.153,.054,.12);cyl('gasket',-22.273,1.269,a+.153,.046,.003);
    }
    callBox(-16.326,38.99,-pi/2,'red');clock(-16.33,2.16,35.22,-pi/2);
    for(const z of [34.52,38.79])lamps(-19.46,z,2.849,1.58,'gunmetal');
  }else if(id==='infirmary'){
    for(const [i,x] of [-22.12,-17.05].entries()){
      const s=i?1:-1;
      for(const [j,z] of [44.92,49.29].entries()){
        const X=x+s*.324;
        put('wardSteel',X,2.729,z,.029,1.124,.028);
        put('green',X,2.348,z,.053,.432,.494);
        put('wardEnamel',X-s*.034,2.348,z,.02,.393,.448);
        // Stencilled bay letters, unique on both sides of the aisle.
        const yaw=-s*pi*.5;
        kit.dress.plaque(['A','C','B','D'][i*2+j],[],X-s*.049,2.349,z,.382,.285,yaw,'blue',0,false);
        const wx=i?-13.625:-27.626;
        if(i||!j){
          callBox(wx,z+(j?-1.022:1.291),yaw,j?'red':'cold');
          vent(wx,2.554,z+.082,yaw,1.367,.347);
        }
        for(const d of [-.09,.09])put('wardSteel',x-s*.035,.015,z+d,.047,.012,.109);
      }
    }
    // Suspended light rail gives the central aisle a continuous visual axis.
    for(const z of [43.45,47.02,50.69])lamps(-19.412,z,2.965,2.579);
    for(const x of [-20.36,-18.462]){
      bar('wardSteel',x,3.108,41.62,x,3.108,52.21,.021);
      for(const z of [41.62,45.21,48.69,52.21])bar('iron',x,3.108,z,x,3.318,z,.016);
    }
    clock(-20.58,2.095,40.151,0,.292);radiator(-15.512,40.142,0,27);
    for(const [x,z,rot] of [[-24.72,44.9,1],[-15.32,44.85,-1]]){
      const X=x+.634*rot;
      bar('wardSteel',X,3.32,z,X,2.884,z,.057);
      bar('wardSteel',X,2.884,z,x,2.762,z+.131,.044);
      for(const [m,w,h,y] of [['wardSteel',.237,.147,2.72],['wardEnamel',.324,.11,2.611],['gunmetal',.284,.033,2.54]])
        cyl(m,x,y,z+.131,w,h);
      for(let i=0;i<6;i++)cyl('ivory',x+.181*Math.cos(i*pi/3),2.515,z+.131+.181*Math.sin(i*pi/3),.065,.024);
      cyl('wardSteel',x,2.486,z+.131,.029,.178);
    }
  }else if(id==='registry'){
    for(let i=0;i<3;i++){
      const x=-13.35+i*2.03;
      pendant(x,57.79,2.28,.215);
      const f=face(x,0,58.437,pi);
      f.box('brass',0,1.46,0,1.802,.022,.07);
      for(const u of [-.677,.677])f.box('brass',u,2.105,0,.024,1.176,.073);
      f.box('brass',0,2.463,0,1.809,.021,.07);
      for(let j=-4;j<=4;j++)f.box('gunmetal',j*.18,2.592,0,.015,.243,.073);
    }
    filing(-9.78,1.41,62.07,pi,11,3);radiator(-2.187,56.63,-pi/2,30);
  }else if(id==='tasting'){
    for(const x of [-6.97,-5.44,-3.91])pendant(x,27.61,2.26,.288,'copper');
    for(const z of [24.36,29.873]){
      const f=face(-1.605,1.87,z,-pi/2);
      f.button('darkWood',0,0,.025,.59,.117);f.button('copper',0,0,.145,.532,.021);
      f.button('wood',0,0,.167,.484,.012);
      for(let i=-2;i<=2;i++)f.box('darkWood',0,i*.155,.181,.944-Math.abs(i)*.111,.012,.007);
      f.button('brass',0,-.239,.184,.073,.059);
      f.line('brass',0,-.239,.23,0,-.239,.366,.032);f.line('brass',0,-.239,.36,0,-.339,.36,.027);
      f.box('brass',0,.011,.189,.55,.172,.042);
      kit.dress.plaque(z<26?'B · 05':'F · 05',[],-1.823,1.887,z,.51,.144,-pi/2,'cream',0,false);
    }
  }
  finish();
}
