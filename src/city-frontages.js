import {CITY_FRONTAGES,PERIMETER} from './world-layout.js';

// Composed frontages for the compressed square, not individual surveys.
const plaster=[0xe9d4ad,0xeee9da,0xb6c9bf,0xe1b4a1,0xeee0bf,0xc3cdd0,0xdfb57b,0xc2b3aa,0xe9cebf];
const limestone=[0xe4d7bf,0xf2e5ce,0xe0cdb6,0xe9ded0];
const painted=[0xbfc0b4,0xc9c1aa,0x8f9b8a,0x8a7d6e,0xc9c2b7];
const timber=[0x524239,0x4d5651,0x695044,0x57604c];
const clay=[0xf1cdb6,0xe0b699,0xbca9a2,0xe8c5a5,0xbcae9f];
const slate=[0xb8b7ba,0xaaa9ae,0xbfb9b4];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pick=(array,k)=>array[((k%array.length)+array.length)%array.length];

export function miterInset(a,b){
  const u=[a.b[0]-a.a[0],a.b[1]-a.a[1]],v=[b.b[0]-b.a[0],b.b[1]-b.a[1]];
  const norm=Math.hypot(...u)*Math.hypot(...v),cross=(u[0]*v[1]-u[1]*v[0])/norm;
  const dot=(u[0]*v[0]+u[1]*v[1])/norm;
  // Inner corner of the square: stop the exterior footprints at the
  // bisector instead of letting one back wall fill the next house's niches.
  return cross<-.015?clamp(-cross/(1+dot),0,1.8):0;
}

export function frontageFrame(edge,f){
  const join=e=>e.type==='house'||e.type==='annex';
  const n=PERIMETER.length,a=PERIMETER[(edge.id+n-1)%n],b=PERIMETER[(edge.id+1)%n];
  const start=join(a)?miterInset(a,edge):0,end=join(b)?miterInset(edge,b):0;
  return {...f,point(u,y,d){
    if(d<0)u=clamp(u,Math.min(-d*start,f.len*.435),f.len-Math.min(-d*end,f.len*.435));
    return f.point(u,y,d);
  }};
}

export function addCityFrontage(T,edge,frame,kit){
  const {box,quad,block,groundY,lettering}=kit,{len:L}=frame,{id}=edge,annex=edge.type==='annex';
  const f=frontageFrame(edge,frame),p=f.point,c=h=>new T.Color(h);
  const b=(m,l,r,y,h,z0,z1,t)=>{if(r-l>.001&&h-y>.001&&z1-z0>.0001)box(f,m,l,r,y,h,z0,z1,t)};
  const surf=(m,l,r,y,h,d,t)=>{if(r-l>.001&&h-y>.001)quad(m,p(l,y,d),p(r,y,d),p(r,h,d),p(l,h,d),t)};
  const tri=(m,a,b,d,t)=>quad(m,a,b,d,d,t);
  const metal=c(0x8a8170),slotDark=c(0x615953);
  const types=CITY_FRONTAGES[id]??Array.from({length:Math.max(1,Math.round(L/11))},(_,k)=>k%2?'plaster':'stone');
  const weights=types.map((style,i)=>style==='civic'?1.26:.81+((id*17+i*19)%13)*.036+(style==='corner'?.16:0));
  const sum=weights.reduce((a,q)=>a+q,0);

  // Displays have their own parallax behind the reflection plane.
  function display(lo,hi,y,h,d,id){
    const dark=c(0x382e27),oak=c(0x8c6549),gilt=c(0xcfaa68);
    const back=d-.087,w=hi-lo;
    quad('sash',p(lo,y,back),p(hi,y,back),p(hi,h,back),p(lo,h,back),c(0x503b2e),0,0,c(0x231e21));
    for(let i=0;i<2;i++){
      const Y=y+.146+i*.551;
      b('sash',lo,hi,Y-.055,Y,back+.002,d-.013,oak);
      surf('trimLine',lo,hi,Y-.022,Y-.011,d-.012,gilt);
      const n=Math.floor(w/(id===1?.108:.195));
      for(let j=0;j<n;j++){
        const a=lo+(j+.50)*w/n,t=(j*7+i*13+id)%11,H=.178+t*.017;
        const tint=c([0x95764c,0x844a39,0x4c6455,0xc0ad88,0x65594f,0x3e555a][t%6]);
        if(id===1||id===6){
          const half=w/n*.461;
          b('sash',a-half,a+half,Y,Y+H,back+.007,d-.034,tint);
          for(const y0 of [Y+.044,Y+H-.053])surf('sash',a-half,a+half,y0,y0+.012,d-.028,gilt);
        }else if(id===2||id===5||id===7){
          const top=Y+H*.69;
          b('sash',a-.057,a+.057,Y,top,back+.014,d-.025,tint);
          b('sash',a-.029,a+.029,top,Y+H,back+.021,d-.041,tint);
          b('trimLine',a-.034,a+.034,Y+H-.018,Y+H+.016,back+.017,d-.033,gilt);
          surf('sash',a-.051,a+.05,Y+.036,top-.036,d-.022,c(0xdfcea6));
        }else{
          const top=Y+.078+.015*(t%3);
          b('sash',a-.069,a+.069,Y,top,back+.006,d-.039,tint);
          for(let k=0;k<4;k++){
            const x=a+.052*Math.sin(7*t+2*k),u=top+.077+H*(.2+.22*Math.cos(k));
            const z=d-.03-.008*k;
            tri('sash',p(a-.043,top,z),p(a+.043,top,z),p(x,u,z),c(0x67734b));
            quad('sash',p(x-.037,u,z),p(x,u-.029,z),p(x+.041,u,z),p(x,u+.038,z),k%2?gilt:c(0xd89a80));
          }
        }
      }
    }
    for(const a of [lo+w*.25,lo+w*.75]){
      b('trimLine',a-.009,a+.009,h-.31,h,back+.03,d-.045,dark);
      b('litGlass',a-.066,a+.066,h-.446,h-.323,back+.014,d-.034,c(0xffdfac));
      b('trimLine',a-.089,a+.089,h-.34,h-.288,back+.01,d-.025,gilt);
    }
  }

  function leadGlass(lo,hi,low,high,d,palette,warm,decor=true){
    const exposed=palette.shop!=null?'shopGlass':warm?'litGlass':'glass',half=(hi-lo)*.5,center=lo+half,hh=high-low;
    const tint=c(warm?0xb6a086:palette.sky);
    // Planes for sash detail, genuine reveal/sill mass elsewhere. This
    // keeps the window subdivisions legible at scale without dozens of cubes.
    if(palette.shop!=null)display(lo,hi,low,high,d,palette.shop);
    else surf('interior',lo,hi,low,high,d-.009,slotDark);
    surf(exposed,lo+.035,hi-.035,low+.032,high-.030,d,tint);
    if(decor&&palette.curtains&&palette.shop==null){
      const soft=c(warm?0xb6a178:palette.curtains);
      surf(warm?'litGlass':'glass',lo+.04,lo+half*.42,low+hh*.12,high-.042,d+.003,soft);
      surf(warm?'litGlass':'glass',hi-half*.33,hi-.041,low+hh*.11,high-.041,d+.003,soft);
    }
    const paint=c(palette.frame),border=Math.min(.073,half*.181),mid=decor?.049:.037;
    for(const [a,z] of [[lo,lo+border],[hi-border,hi]])
      surf('sash',a,z,low,high,d+.025,paint);
    for(const [bottom,head] of [[low,low+.064],[high-.062,high]])
      surf('sash',lo,hi,bottom,head,d+.026,paint);
    surf('sash',center-mid*.51,center+mid*.51,low,high,d+.028,paint);
    const trans=low+hh*(decor?.59:.63);
    surf('sash',lo,hi,trans-.023,trans+.024,d+.030,paint);
    if(decor){
      const cream=paint.clone().lerp(c(0xfff1d8),.28);
      for(const x of [lo+.023,hi-.054,center-.016])
        b('sash',x,x+.031,low+.031,high-.036,d+.016,d+.056,cream);
      surf('trimLine',lo+.023,hi-.023,high-.091,high-.063,d+.029,slotDark);
      for(const frac of [.29,.81]){
        const y=low+frac*hh;
        if(!palette.grid||frac>.5)surf('sash',lo+.03,hi-.03,y-.008,y+.008,d+.024,paint);
      }
    }
    if(decor&&palette.grid){
      const extra=low+hh*.30;
      surf('sash',lo,hi,extra-.014,extra+.014,d+.030,paint);
    }
  }

  function surround(lo,hi,y,h,face,reveal,style,stone,palette,warm,shutters=false){
    const jamb=style==='formal'?.116:style==='shop'?.122:.076;
    const depth=face+(style==='formal'?.096:.055);
    for(const [a,r] of [[lo-jamb,lo+.003],[hi-.003,hi+jamb]])
      b('houseStone',a,r,y-.019,h+.013,reveal-.002,depth,stone);
    const sill=(style==='formal'?.195:style==='shop'?.174:.137)+face;
    b('houseStone',lo-jamb-.035,hi+jamb+.035,y-.093,y+.005,reveal+.03,sill,stone);
    b('lintel',lo-jamb-.018,hi+jamb+.018,y-.112,y-.080,face-.04,sill-.022,stone);
    b('houseStone',lo-jamb-.012,hi+jamb+.012,h,h+(style==='formal'?.157:.100),reveal,depth,stone);
    if(style==='formal'){
      b('lintel',lo-jamb-.069,hi+jamb+.069,h+.132,h+.169,face-.021,depth+.053,stone);
      b('houseStone',lo-jamb-.045,hi+jamb+.045,h+.169,h+.204,face+.014,depth+.081,stone);
      surf('trimLine',lo-.014,hi+.014,y-.167,y-.153,face+.006,slotDark);
    }
    if(shutters){
      const stain=c(palette.shutter),w=Math.min(.38,(hi-lo)*.42);
      for(const [a,r] of [[lo-jamb-w-.035,lo-jamb-.024],[hi+jamb+.024,hi+jamb+w+.035]]){
        const z=face+.020;
        b('sash',a,r,y+.025,h-.030,z,z+.052,stain);
        for(const u of [a+.018,r-.039])surf('sash',u,u+.024,y+.050,h-.054,z+.057,stain.clone().multiplyScalar(1.23));
        for(let v=y+.111;v<h-.10;v+=.092){
          const shade=stain.clone().multiplyScalar(1.43);
          quad('sash',p(a+.041,v,z+.068),p(r-.044,v,z+.068),p(r-.044,v+.062,z+.054),p(a+.041,v+.062,z+.054),shade);
        }
        for(const yy of [y+.20,y+(h-y)*.52,h-.18])surf('trimLine',a+.025,r-.025,yy,yy+.031,z+.058,stain.clone().multiplyScalar(.64));
      }
    }
    leadGlass(lo,hi,y+.012,h-.010,reveal,palette,warm,style!=='dormer');
  }

  function windowDress(lo,hi,y,h,face,dress,formal,variant){
    const x=(lo+hi)*.5,w=hi-lo,d=face+.12;
    const dark=c(0x383934);
    if(formal){
      const top=h+.216;
      for(const s of [-1,1]){
        const a=x+s*(w*.5+.17);
        quad('lintel',p(a,top,d),p(x,top+.248,d),p(x,top+.332,d+.06),p(a,top+.077,d+.06),dress);
        quad('lintel',p(a,top+.077,d+.06),p(x,top+.332,d+.06),p(x,top+.248,d),p(a,top,d),dress);
        const u=x+s*(w*.5+.007);
        b('houseStone',u-.052,u+.052,y-.229,y-.09,face,d+.024,dress);
      }
      b('houseStone',x-.065,x+.065,h-.048,h+.214,face+.084,d+.084,dress);
    }
    if(variant%4===0){
      b('trimLine',lo-.047,hi+.047,y-.018,y+.024,d-.119,d+.199,dark);
      for(const v of [.09,.376,.435])b('trimLine',lo-.052,hi+.052,y+v,y+v+.022,d+.151,d+.179,dark);
      for(let j=0;j<=9;j++){
        const a=lo-.03+(w+.06)*j/9;
        b('trimLine',a-.009,a+.009,y+.023,y+.443,d+.153,d+.174,dark);
        if(j%3===0)b('trimLine',a-.022,a+.022,y+.339,y+.389,d+.143,d+.187,metal);
      }
    }else if(variant%4===1){
      const pot=c(variant%3?0x865438:0x445850);
      b('sash',lo+.012,hi-.012,y-.004,y+.121,d-.09,d+.145,pot);
      b('sash',lo-.012,hi+.012,y+.116,y+.15,d-.105,d+.161,pot.clone().multiplyScalar(1.37));
      for(let j=0;j<20;j++){
        const a=lo+(j+.35)*w/20,hh=y+.217+.058*Math.sin(variant+j*2.7),v=d+.084+.079*Math.cos(j*2.38);
        const foliage=c([0x456331,0x657635,0x364929][j%3]);
        quad('sash',p(a-.049,y+.133,v),p(a+.046,y+.134,v),p(a+.089,hh+.068,v+.078),p(a-.04,hh+.014,v+.089),foliage);
        if(j%3){
          const col=c(variant%2&&j%5?0xaf2433:j%4?0xe46775:0xffe6d4);
          quad('sash',p(a-.047,hh,v+.082),p(a,hh-.04,v+.088),p(a+.054,hh+.017,v+.075),p(a,hh+.069,v+.06),col);
        }
      }
    }
  }

  function bracketSign(x,base,span,trade,wood){
    // Project the same shop identity along the pedestrian's sightline.
    const dark=c(0x363735),brass=c(0xce9b56),d=.22,far=d+span;
    b('trimLine',x-.053,x+.053,base+.17,base+.59,.026,.13,dark);
    b('trimLine',x-.021,x+.021,base+.47,base+.506,.11,far+.079,dark);
    for(const z of [d+.14,far-.14]){
      b('trimLine',x-.012,x+.012,base+.235,base+.47,z-.013,z+.013,dark);
      b('trimLine',x-.023,x+.023,base+.413,base+.45,z-.022,z+.022,brass);
    }
    const a=base+.49;
    for(const side of [-1,1]){
      const point=(u,y,v)=>p(x+side*v,y,d+span*.5-side*u);
      const end=side*(span*.5+.085);
      tri('trimLine',point(0,a,.018),point(end,a,.018),point(end,a+.155,.018),dark);
      lettering.label(point,0,base+.03,.043,span-.057,.207,trade);
    }
    b('sash',x-.037,x+.037,base+.012,base+.249,d,far,wood);
    for(const y of [base,base+.25])b('trimLine',x-.047,x+.047,y,y+.019,d-.016,far+.016,brass);
  }

  function portal(lo,hi,face,depth,head,style,stone,wood,wall){
    const m=(lo+hi)*.5,w=(hi-lo)*.5,rise=style==='round'?.48:0;
    const spring=head-rise,base=.038;
    b('interior',lo,hi,base,spring,depth-.049,depth,slotDark);
    b('doors',lo+.044,hi-.044,base+.035,spring-.035,depth+.005,depth+.049,wood);
    for(const [a,z] of [[lo+.102,m-.055],[m+.055,hi-.102]]){
      for(const [bot,top] of [[base+.18,base+.77],[base+.89,spring-.17]]){
        if(top<=bot)continue;
        b('doors',a,z,bot,top,depth+.035,depth+.072,wood.clone().multiplyScalar(1.22));
        surf('doors',a+.048,z-.048,bot+.041,top-.046,depth+.075,wood.clone().multiplyScalar(1.04));
        surf('trimLine',a+.036,z-.036,bot+.038,bot+.061,depth+.077,c(0xba8861));
        surf('sash',a+.041,z-.041,top-.075,top-.047,depth+.077,c(0x34251f));
      }
    }
    for(const a of [m-.093,m+.093]){
      b('trimLine',a-.026,a+.026,.845,1.121,depth+.067,depth+.093,c(0x99753f));
      b('trimLine',a-.012,a+.012,.889,1.085,depth+.091,depth+.155,c(0xc8a86f));
    }
    b('trimLine',m-.16,m+.16,.571,.621,depth+.075,depth+.096,metal);
    b('sash',lo+.037,hi-.037,base+.051,base+.107,depth+.039,depth+.083,metal);
    b('base',lo-.135,hi+.135,-.021,.062,depth-.043,face+.247,stone);
    for(const [a,r] of [[lo-.142,lo+.009],[hi-.009,hi+.142]]){
      b('houseStone',a,r,base,style==='round'?spring:head+.023,depth,face+.106,stone);
      b('lintel',a-.017,r+.017,base,base+.162,face-.011,face+.134,stone);
    }
    if(style!=='round'){
      b('houseStone',lo-.173,hi+.173,head-.023,head+.149,depth,face+.102,stone);
      b('lintel',lo-.214,hi+.214,head+.137,head+.191,face-.018,face+.171,stone);
      return;
    }
    const cap=head+.192,pt=(a,outer,z)=>p(m+(w+outer*.145)*Math.cos(a),spring+(rise+outer*.149)*Math.sin(a),z);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/14,g=(i+1)*Math.PI/14,innerA=pt(a,0,face+.006),innerB=pt(g,0,face+.006);
      const A=pt(a,0,depth+.006),B=pt(g,0,depth+.006);
      quad('houseStone',pt(a,0,face+.107),pt(a,1,face+.107),pt(g,1,face+.107),pt(g,0,face+.107),
        i===6||i===7?stone.clone().multiplyScalar(1.14):stone);
      quad('houseStone',B,A,innerA,innerB,stone.clone().multiplyScalar(.88));
      tri('glass',p(m,spring,depth+.009),A,B,c(0x576672));
      const x1=m+w*Math.cos(a),x2=m+w*Math.cos(g);
      quad('stucco',innerB,innerA,p(x1,cap,face+.006),p(x2,cap,face+.006),wall);
      if(i%3===1)surf('sash',x2-.017,x2+.017,spring+.021,Math.min(head-.015,spring+rise*Math.sin(g)),depth+.022,wood);
    }
    surf('sash',lo,hi,spring-.048,spring+.024,depth+.025,wood);
    b('houseStone',m-.071,m+.071,head-.012,head+.177,face+.081,face+.149,stone);
  }

  function dormer(x,w,foot,roofY,z,roof,roofTint,stone,style,warm){
    const half=w*.5,l=x-half,r=x+half,base=foot+.126,head=roofY-.125,depth=z-.105;
    // Both side returns and a real roof tie to the slope behind the opening.
    b('stucco',l,r,foot,roofY,z-.58,depth-.011,stone);
    for(const [a,b0] of [[l,l+.120],[r-.120,r]])b('houseStone',a,b0,foot,roofY,z-.27,z+.036,stone);
    b('stucco',l+.11,r-.11,foot,base,z-.21,z+.014,stone);
    const pale=c(0xcdc3ad),pane={frame:0xb5afa1,sky:0x667d90,curtains:0,grid:false};
    leadGlass(l+.118,r-.118,base,head,depth,pane,warm,false);
    b('houseStone',l-.038,r+.038,head,roofY-.015,z-.23,z+.066,stone);
    b('lintel',l-.065,r+.065,roofY-.055,roofY+.009,z-.26,z+.088,pale);
    const r0=z+.116,r1=z-.71,tip=roofY+(style==='crest'?.30:.23);
    tri('houseStone',p(l-.054,roofY,r0),p(r+.054,roofY,r0),p(x,tip,r0),stone);
    quad(roof,p(l-.074,roofY,r0+.035),p(x,tip+.014,r0+.035),p(x,tip+.024,r1),p(l-.074,roofY,r1),roofTint);
    quad(roof,p(x,tip+.014,r0+.035),p(r+.074,roofY,r0+.035),p(r+.074,roofY,r1),p(x,tip+.024,r1),roofTint);
    b('houseStone',l-.026,r+.026,base-.076,base,z-.129,z+.113,stone);
  }

  function roofForm(l,r,y,peak,depth,style,roof,roofTint,wallTint){
    const front=.236,back=-depth-.184,over=.077,w=r-l;
    const a=p(l-over,y,front),d=p(l-over,y,back),g=p(r+over,y,back),e=p(r+over,y,front);
    const hip=style==='gable'?0:style==='mansard'?w*.17:Math.min(1.31,w*.23);
    const apex=(y,z)=>[p(l+hip,y,z),p(r-hip,y,z)];
    const ridge=-depth*.52,[u,v]=apex(peak,ridge);
    if(style==='mansard'){
      const turn=y+(peak-y)*.63,k=-depth*.22,h=-depth*.81,j=Math.min(.75,w*.09);
      const A=p(l+j,turn,k),B=p(r-j,turn,k),C=p(r-j,turn,h),D=p(l+j,turn,h);
      quad(roof,a,e,B,A,roofTint);tri(roof,B,C,v,roofTint);quad(roof,B,e,g,C,roofTint);
      quad(roof,g,d,D,C,roofTint);quad(roof,d,a,A,D,roofTint);
      quad(roof,A,B,v,u,roofTint);quad(roof,C,D,u,v,roofTint);tri(roof,D,A,u,roofTint);
      b('trimLine',l+j,r-j,turn-.017,turn+.017,k-.029,k+.025,c(0x918073));
    }else{
      quad(roof,a,e,v,u,roofTint);quad(roof,g,d,u,v,roofTint);
      const end=style==='gable'?'stucco':roof;
      const tint=style==='gable'?wallTint:roofTint;
      tri(end,d,a,u,tint);tri(end,e,g,v,tint);
    }
    // Ridge caps and individually spaced chimney pots break up the roofline.
    b('trimLine',l+hip-.043,r-hip+.043,peak-.018,peak+.072,ridge-.089,ridge+.089,roofTint.clone().multiplyScalar(.69));
    if(w>5.6){
      const x=l+w*.68,cw=w>12?.58:.43,z=-depth*.57;
      b('houseStone',x-cw/2,x+cw/2,peak-.75,peak+.49,z-.42,z+.023,c(0xbfa793));
      b('trimLine',x-cw/2-.068,x+cw/2+.068,peak+.44,peak+.548,z-.48,z+.074,metal);
      for(const side of [-1,1]){
        const u=x+cw*.214*side,top=peak+.78+.033*side;
        b('tileRoof',u-.078,u+.078,peak+.544,top,z-.273,z-.11,c(0xcb8865));
        b('trimLine',u-.092,u+.092,top-.036,top+.018,z-.286,z-.098,slotDark);
      }
    }
  }

  let l=0;
  for(const [i,type] of types.entries()){
    const r=i===types.length-1?L:l+weights[i]*L/sum,w=r-l,seed=id*13+i*23;
    const civic=type==='civic',ornate=civic||type==='corner'||type==='stone',shop=type==='shop'||(!annex&&type==='plaster'&&seed%3===1);
    const g=civic?3.43:shop?3.29:3.10+(seed%3)*.145,floors=annex?2:civic||type==='corner'||seed%5<3?3:2;
    const upper=(civic?2.71:2.44)+(seed%5)*.083,yTop=g+(floors-1)*upper+.078;
    const dep=(civic?8.2:6.75)+(seed%3)*.91,wall=c(civic?0xe1d7c5:pick(plaster,seed+i*3)),dress=c(civic?0xc7ae8d:pick(limestone,seed));
    const sock=c(0xb7a894),wood=c(pick(timber,seed)),roofStyle=civic||type==='corner'?'mansard':seed%5===0?'gable':'hip';
    const roof=(type==='stone'&&seed%3!==1)?'roof':'tileRoof',roofTint=c(pick(roof==='roof'?slate:clay,seed));
    const bays=civic?Math.max(3,2*Math.round(w/5)-1):clamp(Math.round((w-.35)/(shop?2.59:2.34)),1,7);
    const center=Math.floor(bays/2),entry=civic?center:((seed%4===1)?0:bays-1);
    block(frame,l,r,-dep,.075);
    b('stucco',l,r,groundY,yTop,-dep,-.402,wall);
    // The rows are laid around genuinely open, shadowed reveals. Sash
    // placement and door axes now share the same building grid.
    const step=w/bays,formal=ornate&&(w>4.2||civic);
    const business=type==='plaster'?(id===7?4:(3*id+2*i+1)%8):(id+i*5)%8;
    if(shop){
      const x=(l+r)/2,span=Math.min(w-.49,4.02),tint=c([0x2d4640,0x354054,0x5c4235,0x654139][seed%4]);
      b('sash',l+.063,r-.063,2.77,3.257,.05,.152,tint);
      for(const h of [2.755,3.231])b('trimLine',l+.044,r-.044,h,h+.045,.119,.191,c(0xb39455));
      lettering.label(p,x,2.79,.156,span,.43,business);
      if(step>1.91&&w>4.6)bracketSign(l+(entry+.5)*step,2.335,1.05,business,tint);
    }
    const houseNo=(id*3+i*2)%64;
    const numberX=l+(entry+.5)*step+(entry===0?1:-1)*Math.min(step*.475,civic?1.14:1.034);
    if(w>5.2&&step>2.1){
      const x=numberX,d=civic?.185:.022,iron=c(0x343632);
      b('trimLine',x-.065,x+.065,2.14,2.49,d,d+.075,iron);
      b('trimLine',x-.021,x+.021,2.43,2.47,d+.073,d+.315,iron);
      b('litGlass',x-.083,x+.083,2.152,2.386,d+.156,d+.319,c(0xffdda1));
      for(const y of [2.128,2.377])b('trimLine',x-.112,x+.112,y,y+.034,d+.126,d+.349,iron);
      for(const a of [x-.083,x+.083])b('trimLine',a-.01,a+.01,2.15,2.38,d+.31,d+.336,iron);
      b('trimLine',x-.059,x+.059,2.406,2.434,d+.174,d+.309,metal);
    }
    lettering.label(p,numberX,1.9,civic?.206:.068,.216,.216,houseNo,true);
    for(let row=0;row<floors;row++){
      const bottom=row===0?groundY:g+(row-1)*upper,end=row===0?g:row===floors-1?yTop:bottom+upper;
      for(let j=0;j<bays;j++){
        const a=l+j*step,z=l+(j+1)*step,mid=(a+z)/2,central=civic&&Math.abs(j-center)<=1;
        const face=.022+(central?.163:0),reveal=face-(row===0?.31:.23);
        const door=row===0&&j===entry,arch=door&&(civic||formal&&seed%3!==1);
        const paneWidth=door?Math.min(step*.60,civic?1.61:1.31):shop&&row===0?Math.min(step*.71,1.82):Math.min(step*.57,civic?1.29:1.15);
        const lo=mid-paneWidth/2,hi=mid+paneWidth/2;
        const y=row===0?(door?.036:shop?.67:.94):bottom+(row===1?.438:.412),
          h=row===0?(door?(arch?2.77:2.46):shop?2.61:2.38):bottom+(row===1?1.985:Math.min(1.89,upper-.43));
        const cap=arch?h+.192:h;
        // Bake contact shading below the string courses and stone sills
        // into the front face. The sides of each reveal stay closed.
        const solid=(x,r,u,v)=>{
          if(r-x<.001||v-u<.001)return;
          const at=(a,h)=>p(a,h,face),back=(a,h)=>p(a,h,-.413);
          const shade=wall.clone().multiplyScalar(.69);
          // Only the opening and genuine wall returns need side faces.
          // Coincident side walls between adjoining bays produced bright seams.
          if(x===a){
            quad('stucco',at(lo,y),back(lo,y),back(lo,cap),at(lo,cap),shade);
            if(j===0||central)quad('stucco',back(x,u),at(x,u),at(x,v),back(x,v),shade);
          }else if(r===z){
            quad('stucco',back(hi,y),at(hi,y),at(hi,cap),back(hi,cap),shade);
            if(j===bays-1||central)quad('stucco',at(r,u),back(r,u),back(r,v),at(r,v),shade);
          }else if(v===y)quad('stucco',at(x,v),at(r,v),back(r,v),back(x,v),wall);
          else quad('stucco',back(x,u),back(r,u),at(r,u),at(x,u),shade);
          const eave=v===yTop,top=Math.max(u,v-(eave?.24:v===y?.102:.04)),band=Math.max(u,top-(eave?.43:.235));
          const strip=(a,h,base,tip)=>{
            if(h-a>.0001)quad('stucco',at(x,a),at(r,a),at(r,h),at(x,h),base,x,a,tip);
          };
          const deep=wall.clone().multiplyScalar(eave?.24:.42);
          strip(u,band,row===0&&u===groundY?shade:wall,wall);
          strip(band,top,wall,deep);
          strip(top,v,deep,deep);
        };
        solid(a,lo,bottom,end);solid(hi,z,bottom,end);
        solid(lo,hi,bottom,y);solid(lo,hi,cap,end);
        if(row===0){
          const plinth=(x,q)=>b('houseStone',x,q,groundY,.43,-.192,face+.037,sock);
          plinth(a,lo);plinth(hi,z);if(!door)plinth(lo,hi);
          if(formal)for(const y0 of [.61,1.12,1.62,2.12,2.61]){
            surf('trimLine',a,lo-.168,y0,y0+.015,face+.002,slotDark);
            surf('trimLine',hi+.168,z,y0,y0+.015,face+.002,slotDark);
          }
        }
        if(door){portal(lo,hi,face,reveal,h,arch?'round':'plain',dress,wood,wall);continue}
        const palette={shop:shop&&row===0?business:null,frame:pick(painted,seed),sky:pick([0x748491,0x687a8b,0x53616d,0x657172],seed+j*3+row),
          shutter:pick(timber,seed+1),curtains:(seed+j*5+row*3)%7<2?0xa3a399:0,grid:(row!==0&&formal)||shop&&row===0};
        const warm=(seed*17+row*5+j*7)%19<(shop&&row===0?8:3);
        const shutters=!formal&&row>0&&step>1.72&&(seed+row)%4<2;
        surround(lo,hi,y,h,face,reveal,shop&&row===0?'shop':formal?'formal':'regular',dress,palette,warm,shutters);
        if(row>0)windowDress(lo,hi,y,h,face,dress,formal&&row===1&&upper>2.44,seed+row*4+(j%2===0?0:1));
        if(shop&&row===0&&step>1.55){
          b('sash',a+.103,z-.102,2.82,3.025,face-.017,face+.087,wood);
          b('houseStone',a+.083,z-.087,3.014,3.083,face-.08,face+.118,dress);
          if(w>3.32){
            const a0=lo-.13,r0=hi+.13,z1=face+.93,z0=face+.028;
            quad('canvasAwning',p(a0,2.87,z0),p(a0,2.66,z1),p(r0,2.66,z1),p(r0,2.87,z0),wood);
            for(let j=0;j<7;j++){
              const ax=a0+(r0-a0)*j/7,bx=ax+(r0-a0)/7;
              const tint=j%2?wood:c(0xe4cfae);
              surf('canvasAwning',ax,bx,2.465,2.66,z1,tint);
              for(let k=0;k<5;k++){
                const v=t=>p(ax+(bx-ax)*t,2.465-.064*Math.sin(t*Math.PI),z1);
                quad('canvasAwning',v(k/5),v((k+1)/5),p(ax+(bx-ax)*(k+1)/5,2.466,z1),p(ax+(bx-ax)*k/5,2.466,z1),tint);
              }
            }
            for(let k=0;k<7;k+=2){
              const s=a0+(r0-a0)*k/7,t=a0+(r0-a0)*(k+1)/7,stripe=c(0xcdbea2);
              quad('canvasAwning',p(s,2.873,z0+.003),p(s,2.663,z1+.004),p(t,2.663,z1+.004),p(t,2.873,z0+.003),stripe);
            }
          }
        }
      }
    }
    // Turn the window rhythm around the exposed ends at street openings.
    for(const s of [-1,1]){
      if(s<0?i!==0:i!==types.length-1)continue;
      const next=PERIMETER[(id+s+PERIMETER.length)%PERIMETER.length];
      if(next.type==='house'||next.type==='annex')continue;
      const end={point:(u,y,d)=>p((s>0?r:l)+s*d,y,-dep*.5-s*u)};
      for(let j=0;j<floors;j++)for(const u of [-dep*.3,0,dep*.3]){
        const low=j?g+(j-1)*upper+.48:.91,high=low+1.43;
        box(end,'houseStone',u-.61,u+.61,low-.088,high+.11,-.014,.042,dress);
        box(end,'glass',u-.502,u+.502,low,high,.04,.055,c(0x697280));
        box(end,'sash',u-.026,u+.026,low,high,.053,.092,dress);
        box(end,'sash',u-.51,u+.51,low+.84,low+.887,.054,.091,dress);
        box(end,'lintel',u-.664,u+.664,low-.098,low-.012,.028,.204,dress);
      }
    }
    const trimAt=[g-.049,...(formal&&floors===3?[g+upper-.061]:[])];
    for(const row of trimAt){
      b('houseStone',l,r,row,row+.071,-.199,civic?.248:.103,dress);
      if(formal)b('lintel',l,r,row+.067,row+.105,-.068,civic?.272:.133,dress);
    }
    if(w>4.5&&formal){
      for(const x of civic?[l+(center-1)*step+.078,l+(center+2)*step-.078]:[l+.118,r-.118]){
        const ww=civic?.15:.094;
        if(civic)b('houseStone',x-ww,x+ww,3.46,yTop-.14,.123,.265,dress);
        else for(let y=.47,q=0;y<g-.148;y+=.4,q++){
          const half=q%2===0?.185:.143;
          b('houseStone',x-half,x+half,y,y+.366,-.118,.112,dress);
        }
        b('lintel',x-ww-.040,x+ww+.040,yTop-.322,yTop-.182,.038,civic?.287:.177,dress);
      }
    }
    if(w>3.75){
      const x=civic?r-.254:seed%2?l+.132:r-.214,pipe=c(seed%3?0x777a76:0x688076);
      b('trimLine',x-.042,x+.042,.041,.86,.064,.156,c(0x4f524d));
      b('trimLine',x-.089,x+.089,yTop-.32,yTop-.091,.060,.206,pipe);
      surf('sash',x-.093,x+.094,.47,yTop-.28,.026,c(0x766957));
      b('trimLine',x-.034,x+.035,.22,yTop-.132,.071,.142,pipe);
      for(const y of [.77,g+.22,yTop-.475])
        b('trimLine',x-.051,x+.050,y,y+.045,.037,.147,pipe.clone().multiplyScalar(.80));
    }
    // Eave shadow, moulded cornice and gutter remain distinct at night.
    b('houseStone',l,r,yTop-.236,yTop-.159,-.226,civic?.265:.112,dress);
    b('lintel',l,r,yTop-.164,yTop-.074,-.229,civic?.298:.176,dress);
    b('houseStone',l-.031,r+.031,yTop-.071,yTop+.009,-.213,civic?.329:.211,dress);
    b('trimLine',l-.025,r+.025,yTop+.006,yTop+.083,.168,.232,metal);
    const eave=yTop+.059,peak=eave+(roofStyle==='mansard'?(civic?2.95:2.47):1.53+(seed%5)*.21);
    roofForm(l,r,eave,peak,dep,roofStyle,roof,roofTint,wall);
    if(civic){
      const x=(l+r)*.5,span=Math.min(w*.285,4.12),y=eave-.014,crest=y+1.45,d=.346;
      const rim=c(0xe0d0b5);
      tri('houseStone',p(x-span,y,d),p(x+span,y,d),p(x,crest,d),wall.clone().lerp(dress,.28));
      for(const s of [-1,1]){
        const a=p(x+s*span,y-.027,d+.051),g=p(x,crest-.029,d+.051),q=p(x,crest+.118,d+.051),t=p(x+s*span,y+.103,d+.051);
        if(s<0)quad('lintel',a,g,q,t,rim);else quad('lintel',g,a,t,q,rim);
        const badge=(a,v)=>p(x+s*(.48+(1-v)*1.30),y+.43+Math.sin(v*Math.PI)*.12+a,d+.030);
        for(let j=0;j<8;j++){
          const a=j/8,b=(j+1)/8;
          const A=badge(0,a),B=badge(0,b),C=badge(.049,b),D=badge(.049,a);
          if(s>0)quad('lintel',B,A,D,C,rim);else quad('lintel',A,B,C,D,rim);
        }
      }
      b('houseStone',x-span-.068,x+span+.068,y-.088,y+.025,.219,d+.095,rim);
      const ob=(a,rx,ry)=>p(x+Math.cos(a)*rx,y+.499+Math.sin(a)*ry,d+.041);
      for(let n=0;n<16;n++){
        const a=n*Math.PI/8,e=(n+1)*Math.PI/8;
        quad('lintel',ob(a,.279,.235),ob(a,.354,.286),ob(e,.354,.286),ob(e,.279,.235),rim);
      }
    }
    if(w>4.5){
      const trim=c(0xcabba0);
      for(let a=l+.26;a<r-.15;a+=.42)b('lintel',a-.048,a+.048,yTop-.282,yTop-.165,.065,.176,trim);
      if(seed%3===0||annex){
        const x=(l+r)*.5,y=eave+.012,half=Math.min(1.78,w*.289),d=.243;
        b('stucco',x-half,x+half,y,y+.72,-1.67,d,wall);
        tri('stucco',p(x-half,y+.72,d),p(x+half,y+.72,d),p(x,y+1.91,d),wall);
        for(const s of [-1,1]){
          const a=x+s*(half+.126);
          const A=p(a,y+.697,d+.082),B=p(x,y+1.949,d+.082),C=p(x,y+1.949,-2.36),D=p(a,y+.697,-2.36);
          if(s>0)quad(roof,B,A,D,C,roofTint);else quad(roof,A,B,C,D,roofTint);
          b('houseStone',x+s*half-.073,x+s*half+.073,y,y+.79,.153,.283,dress);
          const t=p(a,y+.59,d+.082),u=p(x,y+1.821,d+.082);
          if(s>0)quad('lintel',u,t,A,B,dress);else quad('lintel',t,u,B,A,dress);
        }
        b('houseStone',x-.49,x+.49,y+.11,y+.21,d,d+.136,dress);
        leadGlass(x-.373,x+.373,y+.209,y+1.113,d+.012,{frame:0xf0dcbd,sky:0x536069},seed%2===1,false);
      }
    }
    if(w>6.95&&seed%3!==0&&!annex){
      const n=civic?Math.min(5,bays):roofStyle==='mansard'?2:seed%4===0?2:1;
      for(let j=0;j<n;j++){
        if(civic&&j===Math.floor(n/2))continue;
        const x=l+w*(j+1)/(n+1),mansard=roofStyle==='mansard',z=-dep*(mansard?.111:.151);
        const sill=eave+(peak-eave)*(mansard?.30:.337),head=sill+(civic?.91:.78);
        dormer(x,Math.min(.98,w/(n+1)*.59),sill,head,z,roof,roofTint,dress,civic?'crest':'plain',(seed+j*3)%9===1);
      }
    }
    l=r;
  }
  // Same apron footprint and downward-height query as before.
  const outside=frame.point;
  quad('walk',outside(.08,-.014,.01),outside(L-.08,-.014,.01),outside(L-.08,-.015,1.15),outside(.08,-.015,1.15));
  quad('curbstone',outside(.08,-.015,1.15),outside(L-.08,-.015,1.15),outside(L-.08,-.046,1.32),outside(.08,-.046,1.32));
}
