import {capital} from './garden-facades.js';
import {facadeArt} from './university-art.js';
import {orangeryCarvings} from './orangery-carving.js';

export function universityDetails(T,root,kit,bar,geo){
  const {box:B,quad,geometry}=kit;
  const pi=Math.PI;
  const profile=(p,m,x,y,d,rows,n=22)=>{
    const g=new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),n);
    geometry(m,g,new T.Matrix4().makeTranslation(...p(x,y,d)));g.dispose();
  };
  function porticoColumn(p,x,d,base,top,r){
    const H=top-base,body=H-1.6*r;
    profile(p,'trim',x,base,d,[[1.31,0],[1.32,.19*r],[1.14,.28*r],[1.16,.38*r],[1.09,.53*r],
      [.99,.67*r],[1.03,body*.213],[.927,body-.35*r],[.96,body-.23*r],[1.05,body-.16*r],[1,body]].map(([k,y])=>[k*r,y]));
    for(let i=1;i<=5;i++){
      const R=(1.03-i*.016)*r;
      profile(p,'joint',x,base+i*body/6,d,[[R,0],[R,.009]],20);
    }
    capital(kit,p,x,base+body,d,r,'trim','cream','joint');
  }
  function cornice(p,l,r,y,d,thick=.18){
    for(const [a,b,v,m] of [[-.216,-.177,-.104,'joint'],[-.175,-.082,-.071,'stone'],
      [-.083,-.021,.001,'trim'],[-.023,.053,.048,'cream'],[.052,.074,.061,'iron']])
      B(m,p,l,r,y+a,y+b,d-thick,d+v);
    const count=Math.floor((r-l)/.272);
    for(let j=0;j<count;j++){
      const a=l+(j+.50)*(r-l)/count;
      B('trim',p,a-.055,a+.055,y-.187,y-.078,d-.121,d-.023);
    }
  }
  function edges(p,l,r,h){
    cornice(p,l-.161,r+.161,h-.269,.302,.39);
    for(const x of [l+.132,r-.132]){
      B('joint',p,x-.057,x+.057,.19,h-.387,.075,.174);
      B('pipe',p,x-.034,x+.033,.20,h-.387,.164,.202);
      for(let y=.32;y<h-.41;y+=1.69)B('iron',p,x-.066,x+.066,y,y+.048,.036,.219);
      B('iron',p,x-.092,x+.092,h-.596,h-.372,.062,.223);
    }
  }
  function screen(p,u,b,y,w,arch,door,pediment){
    const l=u-w/2,r=u+w/2,H=y-b,frame=geo?'sage':'walnut';
    for(const x of [l,r]){
      const s=x===l?-1:1;
      B('stone',p,x+s*.126-.024,x+s*.126+.024,b-.034,y+.025,.003,.085);
      B('cream',p,x+s*.101-.012,x+s*.101+.012,b,y,.055,.091);
      for(const h of [.11,.75])B('iron',p,x-.022,x+.022,b+H*h,b+H*h+.089,-.085,-.037);
    }
    if(arch>.25){
      const at=(a,q,d)=>p(u+Math.cos(a)*(w*.5+q),y+Math.sin(a)*(arch+q),d);
      for(let i=0;i<20;i++){
        const a=i*pi/20,c=(i+1)*pi/20;
        for(const [k,q,d,m] of [[-.014,.019,-.046,frame],[.026,.061,.092,'cream'],[.11,.15,.087,'trim']])
          quad(m,at(c,k,d),at(a,k,d),at(a,q,d),at(c,q,d),1.2);
      }
      for(const s of [-1,1]){
        bar(frame,p,u,y,u+s*w*.351,y+arch*.697,.034,-.107,-.068);
        B('trim',p,u+s*w*.5-.158,u+s*w*.5+.158,y-.061,y+.032,-.122,.164);
      }
      B('trim',p,u-.103,u+.103,y+arch-.038,y+arch+.201,.043,.144);
      B('cream',p,u-.065,u+.065,y+arch-.012,y+arch+.16,.137,.174);
    }else if(!arch){
      B('joint',p,l-.155,r+.155,y+.08,y+.108,.046,.09);
      B('trim',p,l-.171,r+.171,y+.104,y+.169,.024,.153);
      if(!pediment)B('cream',p,l-.206,r+.206,y+.165,y+.21,-.014,.199);
      if(!geo){
        for(const x of [l-.085,r+.085]){
          B('trim',p,x-.094,x+.094,y-.259,y+.101,.043,.118);
          B('cream',p,x-.104,x+.104,y-.029,y+.026,.098,.155);
          for(let j=-1;j<2;j++)B('joint',p,x+j*.046-.009,x+j*.046+.009,y-.23,y-.077,.115,.121);
        }
      }
    }
    if(door){
      for(const s of [-1,1]){
        const x=u+s*w*.25,a=w*.194;
        for(const [Y,Z] of [[b+.108,b+.599],[b+.697,y-.385]]){
          B(frame,p,x-a,x+a,Y,Z,-.124,-.078);
          B('dark',p,x-a+.037,x+a-.037,Y+.038,Z-.036,-.077,-.071);
          B(Y>b+.3?'glass':frame,p,x-a+.059,x+a-.059,Y+.06,Z-.058,-.07,-.057);
          if(Y>b+.3){
            for(let j=1;j<4;j++)B(frame,p,x-a,x+a,Y+(Z-Y)*j/4-.014,Y+(Z-Y)*j/4+.014,-.058,-.031);
            B(frame,p,x-.019,x+.019,Y,Z,-.056,-.03);
          }
        }
        const grip=u+s*.081;
        B('bronze',p,grip-.026,grip+.026,1.005,1.36,-.081,-.042);
        B('gold',p,grip-.014,grip+.014,1.048,1.32,-.047,.018);
      }
      B(frame,p,l,r,y-.331,y-.013,-.106,-.042);
      B('cream',p,l,r,y-.064,y-.014,-.039,.016);
      B('bronze',p,l,r,b,b+.084,-.082,-.022);
    }else{
      const count=geo&&H>1?5:H>1.92?3:2;
      for(let j=1;j<count;j++){
        const Y=b+j*H/count,t=j===count-1?.026:.012;
        B(frame,p,l,r,Y-t,Y+t,-.102,-.059);
      }
      for(const x of [u,l+.043,r-.043])B(frame,p,x-.023,x+.023,b,y,-.101,-.053);
      if(geo&&H>1)for(const x of [u-w*.25,u+w*.25])B(frame,p,x-.014,x+.014,b,y,-.093,-.064);
      B('cream',p,l-.146,r+.146,b-.036,b+.019,.057,.198);
      for(const x of [l+.11,r-.11])B('trim',p,x-.065,x+.065,b-.194,b-.035,.013,.124);
    }
  }
  // Light city bikes leaning against the plinth, clear of the stairway.
  function bicycle(p,u,D,y,paint,tilt){
    const at=(x,h,v=0)=>p(u+x,y+h,D+v+x*tilt-h*.143);
    const rod=(m,a,b,r)=>bar(m,at,a[0],a[1],b[0],b[1],r,-r*.5,r*.5);
    function ring(x,h,R,r,m){
      const g=new T.TorusGeometry(R,r,6,36),mat=new T.Matrix4();
      mat.makeRotationY(-Math.PI*.5-tilt).multiply(new T.Matrix4().makeRotationX(-.143));
      mat.setPosition(...at(x,h));geometry(m,g,mat);g.dispose();
    }
    for(const x of [-.541,.541]){
      ring(x,.349,.329,.021,'dark');ring(x,.349,.302,.008,'pipe');
      for(let j=0;j<12;j++){
        const a=j*pi/12,q=.304*Math.cos(a),r=.304*Math.sin(a);
        rod('pipe',[x-q,.349-r],[x+q,.349+r],.0035);
      }
      ring(x,.349,.028,.012,'iron');
    }
    const hub=[-.068,.307],head=[.414,.724],seat=[-.21,.792],rear=[-.541,.349];
    for(const [a,b] of [[hub,head],[hub,seat],[head,seat],[seat,rear],[hub,rear],[head,[.541,.349]]])rod(paint,a,b,.033);
    rod('pipe',seat,[-.235,.923],.024);rod('pipe',head,[.368,.969],.027);
    B('dark',at,-.347,-.119,.897,.951,-.075,.075);
    B('pipe',at,.345,.39,.961,.987,-.278,.278);
    for(const s of [-1,1]){
      B('dark',at,.295,.397,.953,.994,s*.221-.054,s*.221+.054);
      B('iron',at,-.122,-.031,.289+s*.107,.322+s*.107,s*.114-.052,s*.114+.052);
    }
    ring(hub[0],hub[1],.093,.012,'iron');
    rod('iron',[-.545,.309],[-.075,.224],.012);rod('iron',[-.545,.387],[-.075,.402],.012);
    rod('pipe',[-.532,.366],[-.644,.743],.015);
    B('iron',at,-.773,-.329,.729,.752,-.076,.076);
    B('pearl',at,.427,.507,.773,.838,-.027,.027);
  }
  function geology(p){
    const art=facadeArt(T,root,p);
    bicycle(p,-6.69,.357,.008,'copper',.106);
    for(const x of [-4.108,-1.37,1.37,4.108]){
      const pair=Math.abs(x)<2,w=pair?.436:.28;
      B('base',p,x-w,x+w,.014,.683,.016,.732);
      B('trim',p,x-w-.048,x+w+.048,.61,.739,.04,.777);
      B('trim',p,x-w-.044,x+w+.044,.112,.206,.04,.774);
      for(const delta of pair?[-.194,.194]:[0])porticoColumn(p,x+delta,.522,.73,4.529,.161);
      B('stone',p,x-w-.018,x+w+.018,4.478,4.824,.107,.788);
      B('cream',p,x-w-.051,x+w+.051,4.527,4.58,.083,.82);
    }
    cornice(p,-4.654,4.654,4.994,.765,.43);
    for(const x of [-2.72,0,2.72]){
      if(x!==0)for(let j=-3;j<=3;j++)B('iron',p,x+j*.169-.009,x+j*.169+.009,2.515,3.291,-.06,-.032);
      B('trim',p,x-.145,x+.145,4.03,4.281,.218,.441);
      for(let i=0;i<5;i++)B('cream',p,x-.103+i*.047,x-.087+i*.047,4.069,4.238,.44,.47);
    }
    B('sage',p,-.789,.789,3.037,3.316,-.035,.035);
    art.text('GEOLOGISCHES INSTITUT',0,3.184,.042,1.54,.195);
    B('sage',p,-.793,.793,2.891,3.037,-.091,.02);
    art.text('SCHLOSSGARTEN 5',0,2.959,.026,1.05,.102);
    for(const s of [-1,1]){
      bar('cream',p,2.118*s,5.096,0,6.037,.075,.673,.817);
      bar('stone',p,2.077*s,4.954,0,5.891,.061,.664,.757);
      for(let i=0;i<7;i++){
        const x=s*(.451+.192*i),y=5.744-i*.086;
        B('trim',p,x-.041,x+.041,y-.09,y+.038,.676,.737);
      }
      for(let i=0;i<6;i++)bar('trim',p,s*(.42+.104*i),5.14,s*(.51+.132*i),5.45-.05*i,.073,.642,.785);
    }
    B('stone',p,-.407,.407,5.069,5.936,.51,.804);
    for(const s of [-1,1]){
      bar('stone',p,s*.064,5.978,s*.472,5.711,.122,.704,.838);
      bar('trim',p,s*.477,5.711,s*.531,5.247,.137,.709,.839);
      bar('cream',p,s*.436,5.701,s*.497,5.34,.036,.817,.86);
    }
    profile(p,'bronze',0,6.072,.695,[[.142,0],[.164,.036],[.136,.069],[.169,.144],[.086,.199],[.032,.22],[.022,.272]],16);
    art.arms(0,5.568,.895,1.158,1.252,true);
    B('bronze',p,4.408,4.793,1.27,1.669,.003,.083);
    B('dark',p,4.421,4.78,1.292,1.649,.081,.097);
    art.text('UB · 12GL',4.60,1.54,.102,.35,.096,true);
    art.text('GEOLOGIE',4.60,1.401,.102,.35,.09,true);
    for(let j=-1;j<=1;j++){
      const a=j*3.14;
      B('base',p,a-1.56,a+1.56,-.043,.044,.193,1.152);
      B('trim',p,a-1.56,a+1.56,.039,.061,.875,1.16);
    }
  }
  function college(p){
    const sculpture=orangeryCarvings(T,root,true),art=facadeArt(T,root,p);
    bicycle(p,-4.55,1.947,.006,'iron',.041);
    bicycle(p,-4.79,2.339,.006,'bronze',-.064);
    for(const s of [-1,1]){
      const x=s*4.616;
      // The stone end bays have a small triangular hood within a blind arch.
      B('trim',p,x-.854,x+.854,2.52,2.65,-.087,.17);
      bar('cream',p,x-.84,2.62,x,3.027,.073,.06,.20);
      bar('cream',p,x+.84,2.62,x,3.027,.073,.06,.20);
      for(const j of [0,1]){
        const u=s*(3.865+1.50*j);
        profile(p,'bronze',u,1.187,1.339,[[.117,0],[.119,.041],[.064,.085],[.059,.197],[.034,.254],
          [.03,.685],[.065,.711],[.055,.772],[.12,.831],[.095,.853]],16);
        const orb=new T.SphereGeometry(.162,16,12);
        geometry('pearl',orb,new T.Matrix4().makeTranslation(...p(u,2.126,1.339)));orb.dispose();
        profile(p,'bronze',u,2.265,1.339,[[.089,0],[.063,.036],[.022,.052],[.012,.094]],16);
      }
    }
    for(let i=0;i<6;i++){
      const x=-5.75+i*2.30;
      B('stone',p,x-.31,x+.31,3.76,4.305,.03,.631);
      B('cream',p,x-.348,x+.348,4.251,4.362,.022,.676);
      porticoColumn(p,x,.337,4.339,10.48,.268);
      B('trim',p,x-.415,x+.415,10.396,10.938,-.034,.724);
      B('cream',p,x-.469,x+.469,10.832,10.951,.057,.781);
      B('stone',p,x-.301,x+.301,10.941,11.114,.011,.64);
      sculpture.season({p},x,11.105,.298,i);
      if(i===5)continue;
      for(let j=0;j<7;j++){
        const U=x+.445+j*.235;
        profile(p,'trim',U,3.83,.461,[[.096,0],[.102,.044],[.063,.073],[.091,.139],[.062,.224],[.046,.335],[.092,.394],[.095,.461]],10);
      }
    }
    for(const y of [7.207,10.281]){
      sculpture.mask({p},0,y,.27);
      for(const s of [-1,1]){
        bar('trim',p,.736*s,y-.216,0,y+.142,.091,.065,.253);
        bar('cream',p,.792*s,y-.203,0,y+.193,.055,.091,.272);
      }
    }
    sculpture.finish();
    cornice(p,-6.14,6.14,10.84,.641,.71);
    cornice(p,-6.17,6.17,3.781,.561,.63);
    B('stone',p,-.795,.795,11.353,12.795,.036,.144);
    B('trim',p,-.89,.89,12.746,12.824,.042,.208);
    art.text('FRIDERICIANA',0,12.361,.15,1.443,.223);
    art.text('ALEXANDRINA',0,12.087,.15,1.443,.223);
    art.text('MDCCXLIII',0,11.742,.15,1.088,.18);
    // Balustrades at the two ends of the landing.
    for(const side of [-1,1]){
      const u=side*4.616;
      B('base',p,u-.842,u+.842,-.041,.435,.048,1.595);
      for(let j=0;j<6;j++)profile(p,'trim',u-.598+j*.24,.44,1.34,
        [[.095,0],[.082,.084],[.055,.128],[.087,.24],[.048,.418],[.073,.541],[.085,.658]],12);
      for(const s of [-1,1])B('stone',p,u+s*.76-.107,u+s*.76+.107,.366,1.192,1.169,1.52);
      B('trim',p,u-.929,u+.929,1.069,1.197,1.116,1.557);
    }
    // Project the clock above the roll of the mansard, with a returned dial.
    B('walnut',p,-1.11,1.11,16.43,19.24,-7.55,-5.392);
    for(const y of [17.12,17.33,19.22])B('trim',p,-1.21,1.21,y,y+.094,-7.64,-5.32);
    for(const x of [-.97,.97])B('copper',p,x-.097,x+.097,17.35,19.23,-7.49,-5.306);
    for(let i=0;i<5;i++)B('iron',p,-.771,.771,17.11+i*.079,17.15+i*.079,-5.446,-5.282);
    for(const [m,r,t,d] of [['copper',.899,.072,-5.315],['bronze',.815,.032,-5.245]]){
      const bezel=new T.TorusGeometry(r,t,6,36);
      geometry(m,bezel,new T.Matrix4().makeRotationY(-pi*.5).setPosition(...p(0,18.308,d)));bezel.dispose();
    }
    art.clock(0,18.308,-5.223,1.65);
    for(const s of [-1,1])artSide(s);
    function artSide(s){
      const side=(u,y,v)=>p(s*(1.12+v),y,-6.46-s*u);
      facadeArt(T,root,side).clock(0,18.308,.017,1.60);
    }
    profile(p,'slate',0,19.29,-6.46,[[1.586,0],[1.36,.15],[1.073,.34],[.89,.719],[.625,.97],[.242,1.32],[.144,1.56]],8);
    profile(p,'bronze',0,20.78,-6.46,[[.146,0],[.104,.137],[.17,.304],[.084,.433],[.043,.784],[.024,1.12]],14);
  }
  return {screen,edges,geology,college};
}
