import {sharedSet,randomSource} from './surface-detail.js';
import {FESTIVAL as F,FESTIVAL_ENDS,FESTIVAL_PENDANTS} from './festival-layout.js';

// A removable board floor spans the slight fall of the lawn. Props, feet
// and player height share this top plane.
export const festivalDeck=(height)=>height(F.x,F.z)+.068;
export const onDeck=(x,z)=>Math.abs(x-F.x)<=6.125&&Math.abs(z-F.z)<=4.96;

export function festivalInterior(T,root,k,m,pad){
  const rand=randomSource(6733),pi=Math.PI;
  const wood=sharedSet(T,'fineOak',512),weave=sharedSet(T,'canvas',512);
  const surface=(color,textures,roughness=.78)=>new T.MeshStandardMaterial({color,...textures,roughness});
  m.pine=surface(0x3c5a50,weave);m.walnut=surface(0x975e3c,wood);
  m.cream=surface(0xffe6bc,weave);m.ochre=surface(0xd9a249,weave);
  m.leaf=new T.MeshStandardMaterial({color:0x507340,side:T.DoubleSide});
  m.sage=new T.MeshStandardMaterial({color:0x7d9439,side:T.DoubleSide});
  m.petals=new T.MeshStandardMaterial({color:0xc23839,side:T.DoubleSide});
  const B=k.box,R=k.round;
  for(const [j,color] of [0xb89672,0xaa8161,0xcba884].entries()){
    const mat=surface(color,wood,.73);
    mat.onBeforeCompile=sh=>{
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 boardP;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nboardP=position.xz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 boardP;
        float contact(vec2 at, vec2 extent){
          return 1.-smoothstep(.0,.54,length(max(abs(boardP-at)-extent,vec2(0.))));
        }`).replace('#include <color_fragment>',`#include <color_fragment>
          float shade=contact(vec2(0.,-2.92),vec2(.83,.37))+contact(vec2(-4.6,-.67),vec2(.88,1.19))
            +contact(vec2(4.55,2.52),vec2(.27))+contact(vec2(1.77,-3.25),vec2(.8,.3));
          for(int i=0;i<2;i++){
            float s=i==0?-1.:1.;
            shade+=contact(vec2(s*1.82,1.94),vec2(1.09,.77))*.60;
            shade+=contact(vec2(s*3.46,4.07),vec2(.96,.14))*.51;
          }
          float border=smoothstep(4.37,5.,abs(boardP.y));
          diffuseColor.rgb*=1.-min(.66,shade*.58+border*.33);
        `);
    };
    mat.customProgramCacheKey=()=> 'festival-dielen-v1';
    m['deck'+j]=mat;
  }
  B('dark',0,-.074,0,12.25,.126,9.92);
  for(let j=0;j<52;j++){
    const z=(j+.5)*9.92/52-4.96;
    for(let a=-6.125;a<6.12;){
      const b=Math.min(6.125,a+(a===-6.125?1.18+(j%3)*1.14:3.98));
      B('deck'+Math.floor(rand()*3),(a+b)/2,-.013,z,b-a-.003,.026,9.92/52-.003);
      a=b;
    }
  }
  for(const s of [-1,1])B('brushed',s*6.112,-.022,0,.033,.055,9.93);
  for(const {left,right,z} of Object.values(FESTIVAL_ENDS)){
    const sign=Math.sign(z);
    for(const [a,b] of [[-6.12,left],[right,6.12]]){
      const w=b-a,n=Math.ceil(w/.195);
      for(let j=0;j<n;j++){
        const x=a+(j+.5)*w/n;
        B(j%4?'pine':'green',x,.349,z,w/n-.005,.698,.116);
      }
      for(const h of [.072,.653,.744])B(h===.744?'brass':'walnut',(a+b)/2,h,z,w,h===.744?.023:.08,.171);
      for(const x of [a+.069,b-.069])R('walnut',x,1.475,z,.123,2.95,.16,.012);
    }
    for(const s of [-1,1]){
      const zz=z+s*.103;
      B('walnut',0,2.941,zz,12.26,.146,.11);
      B('brass',0,2.883,zz+s*.063,12.24,.022,.028);
      for(let i=0;i<34;i++){
        const x=-6.12+i*.36,mat=i%2?'cream':'pine';
        for(let l=0;l<5;l++){
          const a=x+l*.072,b=a+.072;
          const pt=(u,t)=>[u,2.89-t*(.114+.057*Math.sin(pi*(u-x)/.36)),zz+s*(.064+.017*t)];
          const v=[pt(a,1),pt(b,1),pt(b,0),pt(a,0)];
          k.quad(mat,...(s===1?v:v.reverse()));
        }
      }
    }
    for(const side of [-1,1]){
      const x=side*5.79;
      k.tube('walnut',[[x,2.82,z+.071],[side*4.86,3.271,z+.071]],.049,1,7);
    }
  }
  for(const s of [-1,1]){
    for(const z of [-4.72,-1.60,1.54,4.72]){
      const x=5.94*s;
      R('walnut',x,1.477,z,.169,2.952,.164,.015);
      for(const y of [.15,.38,2.303,2.703])B('brass',x,y,z,.19,.042,.182);
    }
    for(const z of [-3.02,0,3.02]){
      B('walnut',s*5.934,2.879,z,.191,.171,3.08);
      for(const dx of [-1,1])
        k.tube('walnut',[[s*5.94,2.241,z+dx*1.444],[s*5.94,2.869,z+dx*.75]],.054,1,8);
    }
  }
  // Slatted oak backdrop, acoustic curtains and console task lights.
  for(let j=0;j<33;j++){
    const x=-2.24+j*.142;
    B(j%4===0?'plankAlt':'walnut',x,1.37,-4.841,.134,2.74,.073);
  }
  for(const y of [.201,2.554])B('endgrain',.01,y,-4.78,4.67,.121,.094);
  for(const s of [-1,1])for(let i=0;i<14;i++){
    const z=-4.85+i*.168;
    B(i%2?'green':'pine',s*6.01,1.361,z,.059,2.716,.162);
  }
  for(const [x,z] of FESTIVAL_PENDANTS){
    const y=2.561+Math.abs(x)*.038;
    k.tube('cable',[[x,4.64-Math.abs(x)*.293,z],[x,y+.135,z]],.009,1,6);
    k.cyl('brass',x,y+.137,z,.045,.135);
    k.profile('pine',x,y,z,[[.048,.14],[.109,.117],[.147,.052],[.246,-.031],[.245,-.044],[.197,-.037],[.09,.046]],{segments:24});
    k.ring('brass',x,y-.041,z,.232,.232,.116,pi/2);
    k.oval('led',x,y-.034,z,.074,.091,.074);
  }
  // Repeated planters outside the tent, leaving both entrance spans clear.
  for(const x of [-5.62,-1.89,1.89,5.62]){
    const z=5.352;
    pad(x,z,.264);
    k.profile('walnut',x,-.098,z,[[0,0],[.202,0],[.266,.244],[.255,.474],[.218,.482],[.207,.428],[0,.41]]);
    for(const h of [.04,.322])k.ring('iron',x,h,z,.239,.239,.21,pi/2);
    k.cyl('dark',x,.338,z,.215,.024);
    for(let j=0;j<46;j++){
      const a=j*2.3999,r=.12+rand()*.223,b=x+Math.sin(a)*r,d=z+Math.cos(a)*r,h=.46+rand()*.32;
      const u=Math.cos(a)*.042,v=-Math.sin(a)*.042;
      const mid=[(x+b)*.5,.4+(h-.4)*.57,(z+d)*.5];
      for(const s of [-1,1]){
        const tip=[b+u*s*1.77,h-.092,d+v*s*1.77];
        k.quad(j%3?'leaf':'sage',[x,.333,z],mid,[b,h,d],[b-u*s,h-.09,d-v*s],.39);
        k.quad(j%4?'sage':'leaf',mid,[b-u*s*.31,h-.11,d-v*s*.31],tip,[b+u*s*.76,h-.145,d+v*s*.76],.19);
      }
      if(j%2){
        const bloom=j%5?'petals':'cream';
        const pt=(a,r,y)=>[b+r*Math.cos(a),h+y-.57*r*Math.sin(a),d+r*Math.sin(a)];
        for(let l=0;l<7;l++){
          const a=l*2*pi/7;
          k.quad(bloom,[b,h-.012,d],pt(a-.54,.036,.009),pt(a,.052,.019),pt(a+.54,.036,.009),.11);
        }
        k.oval('ochre',b,h+.005,d,.014,.014,.015);
      }
    }
  }
}
