import {carpentry,storyCard} from './berg-props.js';
import {sharedSet,randomSource} from './surface-detail.js';
import {eastFlora,plantGlades} from './east-flora.js';
import {eastWater} from './east-water.js';
import {butterflies,trailDetails} from './east-trails.js';
import {ROTUNDA,ROSES} from './east-plan.js';
import {REITER,RUECKERT} from './park-monuments.js';
import {DELPHIN,SCHREBER} from './park-plan.js';
const tau=2*Math.PI;

function finishes(T){
  const mat=(color,key,roughness=.82,metalness=0,extra={})=>new T.MeshStandardMaterial({
    ...(key?sharedSet(T,key,256):{}),color,roughness,metalness,...extra});
  return {
    rock:mat(0x696657,'bedrock'),stone:mat(0xdbbd91,'stairStone'),slate:mat(0x525b59,'galleryStone'),
    iron:mat(0x233d38,'enamel',.53,.39),brass:mat(0xd8a355,null,.37,.59),
    copper:mat(0x52847a,'enamel',.62,.34,{side:T.DoubleSide}),
    glass:{material:mat(0x9bd5c5,null,.23,.17,{side:T.DoubleSide,transparent:true,opacity:.59,depthWrite:false}),cast:false},
    pearl:mat(0xfad491,null,.5,.13,{emissive:0xffae51,emissiveIntensity:.64}),
    rope:mat(0xb99c73,'canvas'),rush:mat(0x728133),bark:mat(0x58432c,'bark'),
    oak:mat(0xa17850,'fineOak'),cedar:mat(0x886141,'fineOak'),clay:mat(0xb56943,'stairStone')
  };
}

function urn(k,flora,world,x,y,z,seed){
  k.profile('clay',x,y,z,[[.28,0],[.28,.107],[.204,.14],[.182,.23],[.32,.37],[.389,.58],[.405,.59],[.405,.665],[.35,.67],[.34,.6]]);
  k.cyl('bark',x,y+.588,z,.36,.033);
  k.cyl('stone',x,y+.53,z,.385,.045);
  world.circle(x,z,.37);
  for(let i=0;i<9;i++){
    const a=seed+i*2.4,u=x+Math.sin(a)*.235,v=z+Math.cos(a)*.235;
    flora.add('foliage',u,y+.57,v,.49,i%2?0x527136:0x344c25,a,.41);
    flora.add('rose',u,y+.84+.07*Math.sin(a*4),v,.64,i%3?0xcd425a:0xf9b599,a,.59);
  }
}

// Eight bays. Leave the axial approaches open, with two curved benches
// following the inside of the side bays. Angles start on the +Z axis.
function belvedere(T,g,m,world,flora){
  const k=carpentry(T,g,m),[x,z]=ROTUNDA,A=tau/8;
  const at=(a,r,y)=>[x+Math.sin(a)*r,y,z+Math.cos(a)*r];
  const arc=(a,b,r,y)=>Array.from({length:9},(_,i)=>at(a+(b-a)*i/8,r,y));
  const footprint=Array.from({length:64},(_,i)=>{const [u,,v]=at(i*tau/64,3.98,0);return [u,v];});
  world.support(footprint,.151,undefined,null);
  k.profile('slate',x,0,z,[[4.08,-.13],[4.08,.054],[4.02,.089],[3.96,.089],[3.96,.126],[3.905,.148],[0,.148]],{segments:64});
  // Radial stone paving with a two-colour compass rose.
  for(let j=0;j<64;j++){
    const a=tau*j/64,b=tau*(j+1)/64;
    for(const [r,s,key] of [[.13,1.94,'stone'],[1.965,2.025,'brass'],[2.05,3.24,'stone'],[3.32,3.84,'stone']])
      k.quad(key,at(a,r,.151),at(a,s,.151),at(b-.002,s,.151),at(b-.002,r,.151),1.25);
  }
  for(let i=0;i<16;i++){
    const a=i*tau/16,tip=at(a,i%2?1.27:1.885,.154),origin=at(a,0,.154);
    for(const s of [-1,1]){
      const flank=at(a+s*tau/32,.615,.154);
      k.quad(s>0?'slate':'brass',origin,s>0?tip:flank,s>0?flank:tip,origin);
    }
  }
  k.cyl('brass',x,.154,z,.184,.01);
  const post=[[.197,.148],[.197,.25],[.156,.3],[.142,.86],[.17,.93],[.159,1.01],[.095,1.075],
    [.079,2.91],[.104,2.96],[.104,3.14],[.16,3.23],[.214,3.29],[.214,3.4]];
  for(let i=0;i<8;i++){
    const a=(i-.5)*A,b=a+A,[u,,v]=at(a,3.24,0);
    k.profile('iron',u,0,v,post,{segments:16});world.circle(u,v,.17);
    for(const [y,r] of [[.31,.16],[.88,.153],[1.04,.131],[2.98,.114],[3.25,.182]])k.cyl('brass',u,y,v,r,.032);
    for(const d of [-1,1]){
      const P=(f,h)=>at(a+d*f*A,3.24,h);
      k.tube('iron',[P(0,2.14),P(.048,2.52),P(.19,2.93),P(.34,3.09),P(.5,3.14)],.038,12);
      k.tube('iron',[P(.015,3.34),P(.183,3.03),P(.28,3.19),P(.195,3.27),P(.173,3.19)],.024,14);
      k.tube('brass',[P(.02,2.71),P(.105,2.86),P(.087,3.05),P(.035,3.004)],.015,10,5);
    }
    const [U,,V]=at(a+A*.5,3.24,0);
    k.oval('brass',U,3.225,V,.084,.173,.084);
    if(i===2||i===6){
      for(const [r,y] of [[2.74,.583],[2.87,.583],[3,.583],[3.13,.583],[3.17,.73],[3.2,.87],[3.22,1.01]])
        k.tube('oak',arc(a+.05,b-.05,r,y),.057,18,8);
      for(const d of [-.245,.245]){
        const mid=a+A*.5+d;
        k.tube('iron',[at(mid,2.72,.16),at(mid,2.77,.52),at(mid,3.1,.52),at(mid,3.245,1.054)],.044,10);
        k.tube('iron',[at(mid,3.11,.16),at(mid,3.1,.51)],.042,1);
      }
      for(let j=0;j<6;j++){
        const [X,,Z]=at(a+.075+j*(A-.15)/5,2.96,0);world.circle(X,Z,.265);
      }
    }
  }
  k.profile('iron',x,0,z,[[3.12,3.42],[3.12,3.34],[3.41,3.34],[3.63,3.47],[3.84,3.47],[3.84,3.55],[3.12,3.55],[3.12,3.42]],{segments:64});
  k.profile('brass',x,0,z,[[3.84,3.51],[3.875,3.53],[3.845,3.571]],{segments:64});
  const roof=[[3.89,3.57],[3.52,3.66],[3.14,3.89],[2.85,4.2],[2.53,4.61],[2.06,5.04],[1.48,5.31],[.82,5.49],[.51,5.52]];
  for(let i=0;i<48;i++){
    const a=tau*i/48,b=tau*(i+1)/48;
    for(let j=1;j<roof.length;j++){
      const lo=roof[j-1],hi=roof[j];
      k.quad(i%3===1&&j>2&&j<7?'glass':'copper',at(a,...lo),at(b,...lo),at(b,...hi),at(a,...hi),2.75);
    }
    k.tube('iron',roof.map(([r,y])=>at(a,r,y+.012)),.027,16,5);
  }
  k.profile('iron',x,0,z,[[.64,5.47],[.64,5.55],[.54,5.59],[.504,5.96],[.61,6.03],[.61,6.084],[.48,6.12],[.32,6.35],[.094,6.48],[.055,6.78],[0,7.23]]);
  k.cyl('pearl',x,5.787,z,.538,.31);
  for(let j=0;j<12;j++)k.cyl('brass',...at(j*tau/12,.54,5.795),.028,.432);
  k.oval('brass',x,6.63,z,.141,.161,.141);
  k.cyl('iron',x,4.535,z,.022,2.04);
  k.oval('pearl',x,3.27,z,.209,.301,.209);
  k.profile('brass',x,0,z,[[.258,3.443],[.255,3.49],[.078,3.58],[0,3.64]]);
  for(let j=0;j<6;j++){
    const a=j*tau/6;k.tube('brass',[at(a,.23,3.46),at(a,.208,3.19),at(a,0,2.939)],.014,8,4);
  }
  for(const s of [-1,1])for(const d of [-1,1])urn(k,flora,world,x+2.42*s,.15,z+d*2.473,d+s);
  k.flush('Belvedere · Arkaden, Kupferdach und Windrose');
}


function pergola(T,g,m,world,flora,height){
  const k=carpentry(T,g,m),[X,Z]=ROSES,rand=randomSource(18912);
  for(const s of [-1,1]){
    const x=X+s*1.93;
    k.box('cedar',x,3.012,Z,.212,.244,15.28);
    k.box('oak',x,3.135,Z,.236,.065,15.5);
    for(let i=0;i<6;i++){
      const z=Z-6.95+i*2.78;
      k.box('stone',x,.129,z,.545,.46,.545);
      k.box('stone',x,1.56,z,.389,2.4,.389);
      for(const [w,y,h] of [[.579,.383,.099],[.48,.46,.056],[.45,2.52,.055],[.487,2.73,.149],[.607,2.847,.093]])
        k.box('stone',x,y,z,w,h,w);
      world.box(x-.258,z-.258,x+.258,z+.258);
      const curve=Array.from({length:13},(_,j)=>[x+.293*Math.sin(i+j*1.43),.069+j*.257,z+.293*Math.cos(i+j*1.43)]);
      k.tube('bark',curve,.045,34,6);
      k.tube('cedar',[[x,2.19,z],[x-s*.47,2.82,z],[x-s*.917,3.08,z]],.092,8,7);
      for(let j=0;j<curve.length;j++){
        const [u,y,v]=curve[j];
        flora.add('foliage',u,y-.139,v,.597+rand()*.31,j%2?0x4c702c:0x5c853f,i+j);
        if(j>0)flora.add('rose',u+(u-x)*.64,y+.053,v+(v-z)*.64,.52+rand()*.62,
          (i+j)%3?0xca364f:0xff9f9e,j,1.04);
      }
      if(i===5)continue;
      for(let j=1;j<=6;j++){
        k.box('oak',x,1.448,z+.1+j*.368,.047,2.062,.037);
        k.box('cedar',x+.028, .258+j*.364,z+1.39,.039,.037,2.413);
      }
      world.box(x-.058,z+.19,x+.058,z+2.59);
      k.tube('bark',[[x,.38,z+.34],[x+.164,1.427,z+.64],[x-.134,1.981,z+1.72],[x,2.93,z+2.31]],.035,15);
      for(let j=0;j<9;j++){
        const v=z+.33+j*.279,h=.96+Math.sin(j*.19)*1.62;
        flora.add('foliage',x,h-.3,v,.86,j%2?0x4d7136:0x386127,i+j);
        flora.add('rose',x-s*.24,h,v,.81,j%4?0xf68386:0xeecccc,j,.91);
      }
      if((s===1&&i===2)||(s===-1&&(i===1||i===3))){
        const y=height(x,z+1.39),u=x-s*.43;
        for(let j=0;j<5;j++)k.box('oak',u+(j-2)*.103,y+.477,z+1.39,.095,.049,2.16);
        for(let j=0;j<3;j++)k.box('oak',x-s*.16,y+.653+.119*j,z+1.39,.045,.099,2.16);
        for(const v of [z+.531,z+2.249]){
          k.box('iron',u,y+.43,v,.553,.071,.058);
          k.box('iron',x-s*.141,y+.452,v,.051,.994,.055);
          k.box('iron',u-s*.18,y+.201,v,.067,.5,.067);
        }
        world.box(u-.28,z+.31,u+.28,z+2.47);
      }else for(let j=0;j<8;j++){
        const v=z+.33+j*.307;
        flora.add('fern',x,height(x,v),v,.84,j%2?0x66943d:0x55803d,j);
      }
    }
    for(const d of [-1,1]){
      const z=Z+7.61*d;urn(k,flora,world,x,height(x,z),z,d);
    }
  }
  for(let i=0;i<26;i++){
    const z=Z+(i-12.5)*.568;
    k.box('oak',X,3.227,z,5.21,.163,.116);
    for(const s of [-1,1])k.box('iron',X+s*2.314,3.23,z,.077,.172,.12);
    if(i%5===2)continue;
    const wave=1.6*Math.sin(i*.62);
    for(let j=-5;j<=5;j++){
      const x=X+j*.47+rand()*.12;
      if(Math.abs(x-X-wave)<.67&&i>1&&i<24)continue;
      const v=z+rand()*.25;
      flora.add('foliage',x,3.113+rand()*.14,v,1.09+rand()*.49,j%3?0x43652d:0x749242,i+j,rand()*.52,.69);
      if(rand()<.82)flora.add('spire',x,3.246,v,.83+rand()*.43,
        j%3?0xaa8ce7:0xd9c4fa,i+j,Math.PI+rand()*.52-.26,.83+rand()*.51);
    }
  }
  k.flush('Rosenlaube · Sandstein, Eichenholz und Blauregen');
}

// Flower borders follow the monument plinths, with gaps at path crossings.
function borders(flora,network,height){
  const rng=randomSource(82156);
  for(const [[X,Z],rx,rz,tone] of [[REITER,2.42,3.064,0xc73a58],[RUECKERT,2.18,1.84,0x8997ea],
    [DELPHIN,4.14,3.34,0xf5c751],[SCHREBER,1.494,1.41,0xe688be]]){
    const count=Math.floor(tau*rx/.22);
    for(let i=0;i<count;i++){
      const a=i*tau/count,r=rng()*.49;
      if(Math.abs(Math.cos(a))<.32||Math.abs(Math.sin(a))<.21)continue;
      const x=X+Math.sin(a)*(rx+r),z=Z+Math.cos(a)*(rz+r),y=height(x,z);
      if(network.edge(x,z)<.183)continue;
      flora.add('tuft',x,y,z,1.41,0x557c31,a);
      flora.add(i%4?'flower':'spire',x,y+(i%4?.29:0),z,i%4?.73:.88,i%5?tone:0xffeed9,i);
      if(i%3===0)flora.add('fern',x,y,z,.72,0x60843c,a);
    }
  }
}

export function addEastGarden(T,parent,world,height,network,sites){
  const m=finishes(T),flora=eastFlora(T,parent),areas=[];
  function area(name,[x,z],range){
    const g=new T.Group();g.name=name;parent.add(g);areas.push({g,x,z,r2:range*range});return g;
  }
  belvedere(T,area('Östliches Belvedere',ROTUNDA,148),m,world,flora);
  pergola(T,area('Rosenlaube',ROSES,82),m,world,flora,height);
  eastWater(T,area('Seerosenbucht',[56,-201],117),world,height,sites,flora,m);
  borders(flora,network,height);
  plantGlades(flora,height,network,sites);
  trailDetails(T,area,m,world,height,network,sites,flora);
  const flutter=butterflies(T,parent);
  flora.finish();
  return {update(p){
    flora.update(p);flutter(p);
    for(const {g,x,z,r2} of areas)g.visible=(p.x-x)**2+(p.z-z)**2<r2;
  }};
}

