import {carpentry} from './berg-props.js';
import {sharedSet} from './surface-detail.js';
import {HALL,WINGS} from './palace-openings.js';
import {CABINETS} from './south-gallery-exhibits.js';

const pi=Math.PI,tau=2*pi,Y=HALL.floor;
// One contact sheet per room, independent of the moving lamps and shadow-map budget.
function contactSheet(T,parent){
  const pos=[],uv=[],indices=[];
  const place=(x,z,w,d,y=Y+.002)=>{
    const i=pos.length/3;
    for(const [a,b] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      pos.push(x+a*w*.5,y,z+b*d*.5);uv.push(a,b);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  };
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;void main(){
        vec2 a=p*p; float q=length(a);
        gl_FragColor=vec4(.036,.024,.016,.41*(1.-smoothstep(.06,1.,q)));
      }`});
    const mesh=new T.Mesh(geo,mat);mesh.name='Bodenkontakt · Möbel und Sockel';parent.add(mesh);
  }
  return {place,finish};
}

function finishes(T){
  const surface=(color,key,roughness=.74,metalness=0,scale=.24)=>new T.MeshStandardMaterial({
    color,roughness,metalness,...sharedSet(T,key,key==='fineOak'?512:256),normalScale:new T.Vector2(scale,scale)
  });
  const result={
    bronze:surface(0xb78a4b,'cutMetal',.39,.66),gold:surface(0xe5bd73,'cutMetal',.42,.51),
    oak:surface(0x57362a,'fineOak'),edge:surface(0x92603e,'fineOak',.52),
    marble:surface(0xe0ceb1,'galleryStone',.69),green:surface(0x284943,'galleryStone',.44),
    rust:surface(0x8e4838,'galleryStone',.54),teal:surface(0x244844,'canvas',.88),
    wine:surface(0x6a2630,'canvas',.86),shadow:surface(0x322624,'fineOak'),
    shade:new T.MeshStandardMaterial({color:0x165542,roughness:.25,emissive:0x174c2c,emissiveIntensity:.39}),
    lamp:new T.MeshStandardMaterial({color:0xffe6a9,emissive:0xffca74,emissiveIntensity:.88})
  };
  for(const key of ['wine','teal'])result[key].side=T.DoubleSide;
  return result;
}

// Inlaid stone compass, built flush in the crossing. Each point has a light and a dark facet.
function compass(b){
  const point=(r,a,y)=>[r*Math.sin(a),Y+y,r*Math.cos(a)];
  for(let i=0;i<96;i++){
    const a=i*tau/96,c=(i+1)*tau/96;
    for(const [inner,outer,m] of [[0,1.23,'marble'],[1.23,1.26,'bronze'],[1.26,1.47,i%2?'green':'rust'],[1.47,1.5,'gold'],[1.5,1.58,'green']])
      b.quad(m,point(inner,a,.003),point(outer,a,.003),point(outer,c,.003),point(inner,c,.003));
  }
  for(let i=0;i<16;i++){
    const a=i*tau/16,tip=point(i%2?.83:1.21,a,.004),base=point(.092,a,.004);
    for(const s of [-1,1]){
      const flank=point(.405,a+s*pi/16,.004);
      b.quad(s<0?'bronze':'green',base,s<0?flank:tip,s<0?tip:flank,base);
    }
  }
  b.cyl('bronze',0,Y+.005,0,.167,.003);b.cyl('rust',0,Y+.007,0,.131,.002);
}

function vestibule(T,b,shade){
  compass(b);
  for(const side of [-1,1]){
    for(const x of [1.804,2.073])b.box('bronze',side*x,Y+.001,0,.017,.002,22.2);
    for(let i=-12;i<=12;i++)b.round('green',side*1.989,Y+.002,i*.88,.119,.003,.119,.001,0,pi/4);
    for(const z of [-5.71,5.71]){
      const x=side*3.59;
      shade(x,z,1.28,2.65);
      for(const v of [-.753,.753])for(const w of [.153,.507])shade(side*(HALL.half-w),z+v,.33,.32);
      for(const offset of [-.42,.42]){
        b.round('teal',x,.520,z+offset,.39,.035,.824,.027);
        b.round('teal',side*3.747,.793,z+offset,.084,.162,.75,.035);
        for(let i=-3;i<=3;i++)b.oval('bronze',side*3.701,.794,z+offset+i*.09,.009,.009,.009);
      }
      for(const s of [-1,1]){
        const v=z+s*.8;
        b.tube('oak',[[side*3.79,.843,v],[side*3.69,.75,v],[side*3.41,.71,v],[side*3.405,.523,v]],.031);
        b.cyl('gold',side*3.405,.585,v,.037,.023);
        for(const zc of [z+s*1.177,z+s*.687])b.box('bronze',side*3.864,2.097,zc,.017,1.59,.015);
      }
      for(const h of [1.301,2.895])b.box('bronze',side*3.864,h,z,.017,.015,2.37);
      for(const h of [1.52,2.59])b.box('gold',side*3.833,h,z,.018,.016,1.405);
      b.box('bronze',side*3.68,2.845,z,.112,.058,.857);
      b.box('lamp',side*3.679,2.812,z,.084,.013,.78);
      for(const v of [-.28,.28])b.box('bronze',side*3.77,2.846,z+v,.217,.024,.025);
    }
    for(const z of [-8.24,-3.44,3.44,8.24]){
      for(let j=-2;j<=2;j++)b.box('marble',side*3.77,1.758,z+j*.052,.025,2.6,.029);
      for(const y of [.44,3.111,3.268])b.box('bronze',side*3.735,y,z,.047,.015,.443);
      for(const v of [-.144,0,.144])b.oval('gold',side*3.715,3.174,z+v,.019,.046,.039);
    }
    for(const [a,d] of [[-11.06,-1.65],[1.65,11.06]]){
      b.box('green',side*3.822,.15,(a+d)/2,.026,.097,d-a);
      for(const y of [.237,.906,3.296])b.box('bronze',side*3.806,y,(a+d)/2,.035,.017,d-a);
    }
    // Inner door linings stop before the moving leaves.
    for(const z of [-10.99,11.17]){
      b.box('marble',side*1.58,1.57,z,.29,2.99,.178);
      for(const y of [.24,2.92,3.05])b.box('bronze',side*1.58,y,z,.352,.036,.204);
    }
  }
  for(const z of [-8.24,-3.44,3.44,8.24])for(const dz of [-.073,.073]){
    const path=Array.from({length:41},(_,j)=>[3.86*Math.cos(j*pi/40),3.42+1.29*Math.sin(j*pi/40),z+dz]);
    b.tube('gold',path,.012,54);
  }
  for(const z of [-6.05,0,6.05]){
    b.ring('bronze',0,4.758,z,.51,.51,.13,pi/2);
    b.ring('gold',0,4.743,z,.321,.321,.12,pi/2);
    for(let j=0;j<12;j++)b.oval('marble',.407*Math.cos(j*pi/6),4.746,z+.407*Math.sin(j*pi/6),.065,.044,.065);
  }
}

// A different textile in each wing. Fold depth increases above and below the tiebacks.
function drapes(b,sign){
  const fabric=sign<0?'teal':'wine';
  for(const s of [-1,1])for(const u of [9.99,16.65,19.98,23.31,26.64]){
    if(u<10&&s<0)continue;
    const x=sign*u,z=s*WINGS.z;
    b.box('bronze',x,3.662,z-s*.147,2.25,.04,.054);
    for(const edge of [-1,1]){
      b.oval('gold',x+edge*1.13,3.662,z-s*.147,.062,.062,.062);
      const at=(i,j)=>{
        const v=i/20,t=j/18,pull=Math.exp(-((t-.615)**2)/.027),wave=Math.cos(v*tau*4+.35*t);
        return [x+edge*(.506+v*.49+(.30-.28*v)*pull),3.655-t*2.59+t**6*wave*.034,
          z-s*(.183+.061*wave*(1-.66*pull)+.046*Math.sin(t*7)+t*.03)];
      };
      for(let i=0;i<20;i++)for(let j=0;j<18;j++)
        b.quad(fabric,at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),.72);
      const cord=Array.from({length:12},(_,i)=>[x+edge*(.796+i*.021),2.054+.037*Math.cos(i*.55),z-s*(.177+.048*Math.sin(i*pi/11))]);
      b.tube('gold',cord,.015,14);
      b.tube('bronze',[cord[9],[x+edge*.99,1.973,z-s*.23],[x+edge*.972,1.858,z-s*.22]],.008,8);
      b.profile('gold',x+edge*.972,1.754,z-s*.22,[[.036,0],[.016,.087],[.021,.096],[.008,.114]],{segments:10});
    }
  }
}

function partition(b,sign){
  const wood=sign<0?'oak':'marble',accent=sign<0?'teal':'wine';
  for(const dir of [-1,1]){
    const x=sign*(WINGS.partition+(dir===1?.28:0)),forward=sign*dir;
    const relief=(mat,z,y,d,w,h,depth)=>b.box(mat,x+d*forward,y,z,depth,h,w);
    for(const s of [-1,1]){
      for(const u of [1.943,3.66,6.49]){
        const z=s*u;
        relief(wood,z,2.013,.064,.211,3.94,.114);
        for(const k of [-1,1])relief('bronze',z+k*.066,2.06,.124,.012,3.33,.012);
        for(const [y,w,h] of [[.186,.321,.208],[.33,.278,.078],[3.79,.273,.097],[3.926,.353,.145]]){
          relief(wood,z,y,.095,w,h,.166);
          relief('gold',z,y+h*.42,.181,w,.015,.011);
        }
      }
      const z=5.04*s;
      relief(wood,z,.585,.031,2.709,1.007,.065);
      for(const y of [.174,.907,1.057])relief('bronze',z,y,.076,2.751,.025,.026);
      relief(accent,z,2.431,.032,2.403,2.37,.056);
      for(const w of [1.205,1.126]){
        for(const a of [-1,1]){
          relief('gold',z+a*w,2.431,.071,.023,2*w,.028);
          relief('gold',z,2.431+a*w,.071,w*2,.023,.028);
        }
      }
      // Raised compass and scattering of stars in the fabric panels.
      for(let j=0;j<16;j++){
        const a=j*pi/8,r=j%2?.41:.66;
        b.round('bronze',x+forward*.074,2.431+.5*r*Math.cos(a),z+.5*r*Math.sin(a),.024,r,.032,.008,a);
        b.oval('gold',x+forward*.08,2.431+.89*Math.cos(a),z+.89*Math.sin(a),.02,.04,.04);
      }
      for(const r of [.126,.483,.753])b.ring('gold',x+forward*.088,2.431,z,r,r,.114,0,pi/2);
      b.oval('bronze',x+forward*.09,2.431,z,.053,.136,.136);
    }
    relief(wood,0,3.989,.049,15.38,.127,.106);
    relief('gold',0,3.908,.092,15.38,.022,.035);
    for(let j=0;j<21;j++){
      const a=j*pi/20;
      b.oval('bronze',x+forward*.116,2.463+.878*Math.sin(a),1.72*Math.cos(a),.045,.04,.04);
    }
    b.oval('gold',x+forward*.122,3.55,0,.066,.213,.173);
    b.oval(accent,x+forward*.146,3.55,0,.063,.17,.13);
  }
}

function readingLamp(b,x,y,z){
  b.profile('bronze',x,y,z,[[0,0],[.111,0],[.117,.02],[.105,.027],[.09,.038],[.043,.05],[.031,.066],
    [.021,.089],[.012,.12],[.012,.227],[.023,.238],[.014,.263],[0,.263]]);
  b.tube('bronze',[[x-.17,y+.348,z],[x-.144,y+.276,z],[x,y+.251,z],[x+.144,y+.276,z],[x+.17,y+.348,z]],.008);
  b.round('shade',x,y+.354,z,.325,.125,.186,.056);
  b.round('lamp',x,y+.303,z,.306,.022,.172,.011);
  for(const s of [-1,1])b.oval('gold',x+s*.165,y+.354,z,.014,.017,.017);
  b.cyl('bronze',x+.123,y+.218,z+.02,.002,.147);
  b.oval('gold',x+.123,y+.144,z+.02,.006,.011,.006);
}

function reading(b,shade){
  for(const [x,z,w,d] of [[-7.68,2.82,3,1.66],[-8.96,-3.68,1.5,1.55],[-10.06,-3.49,1.16,1.16],[-10.93,5.73,1.6,.98]])
    shade(x,z,w,d);
  for(const x of [-7.68-.78,-7.68+.78])for(const z of [2.53,3.11])shade(x,z,.38,.38);
  readingLamp(b,-8.367,.884,2.818);
  b.cyl('oak',-10.234,.808,-3.582,.037,.003);
  for(const u of [8.38,14.45,17.13,19.81,22.50,25.18]){
    const x=-u,z=u<10?6.12:6.30;
    shade(x,z-.26,3.35,1.55);
    b.box('oak',x,3.476,z-.244,2.714,.062,.811);
    for(const s of [-1,1]){
      const a=x+s*1.206;
      for(const dx of [-.023,0,.023])b.box('edge',a+dx,1.784,z-.592,.012,2.96,.023);
      for(const y of [.229,3.267])b.box('bronze',a,y,z-.586,.101,.038,.049);
    }
    for(let i=0;i<20;i++)b.box('edge',x-1.228+i*.129,3.372,z-.60,.061,.071,.058);
    for(const y of [.24,.76,1.27,1.78,2.29,2.8,3.31]){
      b.box('bronze',x,y-.012,z-.599,2.373,.008,.007);
      b.box('shadow',x,y-.048,z-.512,2.376,.017,.117);
    }
  }
  for(const x of [-18.18,-23.36]){
    const z=-1.55;
    shade(x,z,4.35,2.22);
    readingLamp(b,x-.92,.954,z+.10);
    for(const s of [-1,1]){
      b.box('bronze',x,.898,z+s*.621,3.092,.013,.006);
      b.box('oak',x,.794,z+s*.502,2.823,.108,.073);
      const cz=z+(s>0?1.07:-1.05);
      shade(x,cz,1.084,1.012);
      b.round('teal',x,.533,cz,.57,.057,.424,.028);
      b.round('teal',x,.891,cz+s*.188,.471,.255,.062,.029);
      b.round('edge',x,1.064,cz+s*.221,.651,.058,.086,.016);
      for(const dx of [-1,1]){
        const a=x+dx*1.41,d=z+s*.49;
        shade(a,d,.442,.442);
        b.profile('edge',a,Y,d,[[.079,0],[.078,.047],[.071,.058],[.066,.084],[.072,.125],[.07,.15],[.066,.188]]);
        for(const y of [.142,.576,.784])b.cyl('bronze',a,y,d,.074,.022);
        b.cyl('oak',x+dx*.273,.746,cz+s*.22,.029,.617);
        b.oval('gold',x+dx*.273,1.11,cz+s*.221,.027,.037,.027);
      }
    }
  }
  // Brass moulding on the fixed catalogue wall, leaving its sliding bay and inscription free.
  for(const y of [.33,2.63,2.788])b.box('bronze',-24.081,y,-4.218,6.6,.021,.029);
  for(let i=0;i<9;i++){
    const x=-26.86+i*.68;
    b.box('edge',x,2.429,-4.219,.529,.326,.032);
    b.box('bronze',x,2.428,-4.196,.237,.097,.016);
    b.box('marble',x,2.428,-4.184,.198,.064,.013);
    for(let j=0;j<=i%5;j++)b.box('oak',x+(j-i%5*.5)*.021,2.428,-4.176,.007,.036,.004);
  }
  for(const z of [-1.4,-1.34,1.34,1.4]){
    for(const [a,d] of [[4.29,12.24],[12.88,28.94]])b.box('oak',-(a+d)/2,Y+.001,z,d-a,.002,.021);
  }
}

function collection(b,shade){
  for(const {x,z,w,d} of [...CABINETS,{x:6.37,z:-5.27,w:1.28,d:1.20},{x:7.82,z:-3.26,w:1.04,d:1.01},
    {x:8.65,z:3.06,w:2.23,d:1.32},{x:10.20,z:5.69,w:2.21,d:1.45}]){
    shade(x,z,w+.96,d+.87);shade(x,z,w+.55,d+.49);
    for(const s of [-1,1])for(const k of [-1,1]){
      const a=x+s*(w/2-.025),c=z+k*(d/2-.025);
      b.cyl('bronze',a,.552,c,.036,.688);
      for(const h of [.239,.822]){
        b.cyl('gold',a,h,c,.048,.045);
        b.cyl('oak',a,h+.034,c,.045,.02);
      }
      b.oval('gold',a,.859,c,.046,.054,.046);
      b.oval('bronze',a,.531,c+k*.046,.019,.019,.012);
    }
    if(x<13)continue;
    for(const s of [-1,1]){
      const a=x+s*(w*.5-.076);
      for(const k of [-1,1]){
        const f=z+k*(d*.5-.074);
        b.oval('gold',a,1.435+(f-z)*Math.sign(z)*.21,f,.022,.029,.022);
      }
      b.round('bronze',a,1.43,z,.032,.029,(d-.144)*1.022,.008,-Math.sign(z)*.207);
    }
    const f=z+Math.sign(z)*(d/2-.074);
    b.box('lamp',x,1.39+(d/2-.074)*.21,f-.014*Math.sign(z),w-.251,.012,.021);
    shade(x,z,w-.19,d-.17,1.007);
  }
  shade(11.72,-4.82,1.18,1.43);
  // Slate courses, carved surrounds and clock on the scale model.
  for(const side of [-1,1]){
    const z=3.06+side*.291;
    for(let j=0;j<15;j++){
      const x=8.65-.85+j*.121;
      if(Math.abs(x-8.65)<.205)continue;
      for(let row=0;row<3;row++){
        const y=1.183+row*.18;
        b.box('marble',x,y+.112,z,.077,.009,.017);
        b.box('bronze',x,y+.061,z,.048,.003,.004);
        b.box('marble',x+.052,y+.07,z,.009,.174,.017);
      }
    }
    for(let j=1;j<=6;j++)b.box('shadow',8.65,1.746+j*.019,3.06+side*(.282-j*.039),1.96-j*.061,.003,.01);
    b.oval('bronze',8.65,1.801,3.06+side*.377,.036,.036,.008);
    b.oval('marble',8.65,1.801,3.06+side*.384,.029,.029,.004);
  }
}

export function palaceCraft(T){
  const mats=finishes(T);
  return (parent,sign)=>{
    const b=carpentry(T,parent,mats),sheet=contactSheet(T,parent);
    if(!sign)vestibule(T,b,sheet.place);
    else{
      drapes(b,sign);partition(b,sign);
      if(sign<0)reading(b,sheet.place);
      else collection(b,sheet.place);
    }
    sheet.finish();b.flush(parent.name+' · Kunsthandwerk');
  };
}
