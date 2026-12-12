import {randomSource} from './surface-detail.js';
import {windShader} from './climate.js';

export const WILLOWS=[{x:54.21,z:-216.48,h:10.1},{x:63.48,z:-188.43,h:8.64}];

// Each spray has its own drooping leaders, pointed leaves and pale reverses.
// Two variants share one cutout texture. The ribs stay anchored in gusts.
function fronds(T){
  const c=document.createElement('canvas'),rng=randomSource(85021);
  c.width=1024;c.height=1024;
  const g=c.getContext('2d');
  for(const off of [0,512]){
    g.save();g.translate(off,0);g.beginPath();g.rect(6,5,500,1013);g.clip();
    for(let i=0;i<19;i++){
      const len=(i===9?1:.32+rng()*.66)*975,dir=(i-9)/9;
      const dx=dir*186,phase=rng()*6.28,root=256+dir*13;
      const X=t=>root+dx*(1-(1-t)**4)+Math.sin(7*t+phase)*21*t;
      const Y=t=>8+t*len;
      g.beginPath();g.strokeStyle='#747544';g.lineWidth=2.65;
      for(let j=0;j<=32;j++)g.lineTo(X(j/32),Y(j/32));
      g.stroke();
      for(let j=0;j<len/15;j++){
        const t=j*15/len,x=X(t),y=Y(t),s=j%2?1:-1;
        const w=s*(12+rng()*32)*(1-.32*t),h=29+rng()*47;
        g.fillStyle=['#a2b468','#95aa50','#c2c884','#749447','#6c8c42','#566d32'][Math.floor(rng()*6)];
        g.beginPath();g.moveTo(x,y);
        g.quadraticCurveTo(x+w*.96+9,y+h*.32,x+w,y+h);
        g.quadraticCurveTo(x+w*.69-9,y+h*.44,x,y);g.fill();
      }
    }
    g.restore();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.39,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    windShader(s);
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float droop=1.-uv.y;
      float breeze=parkWind(position.xz*.58+position.yy*.26);
      transformed.xz+=droop*droop*breeze*vec2(.31,-.17);
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  return mat;
}

export function weepingWillows(T,group,kit,world,height){
  const rand=randomSource(67034),V=(...v)=>new T.Vector3(...v),pos=[],uv=[],norm=[],colors=[],indices=[];
  function veil(root,a,length,width){
    const variant=rand()<.5?0:.5,hue=.68+rand()*.35;
    for(let i=0;i<=7;i++){
      const t=i/7,along=length*(.23*(1-(1-t)**5)+.035*Math.sin(t*5));
      const y=root.y-length*(t-.099*Math.sin(t*3.14));
      for(const s of [-1,1]){
        const w=width*s,angle=a+t*.35,idx=pos.length/3,brightness=hue*(.86+t*.23);
        pos.push(root.x+Math.sin(a)*along+Math.cos(angle)*w,y,root.z+Math.cos(a)*along-Math.sin(angle)*w);
        norm.push(Math.sin(a)*.56,.83,Math.cos(a)*.56);colors.push(brightness*.81,brightness,brightness*.91);
        uv.push(variant+(s>0?.497:.003),1-t);
        if(i&&s>0)indices.push(idx-3,idx-1,idx,idx-3,idx,idx-2);
      }
    }
  }
  for(const {x,z,h} of WILLOWS){
    const y=height(x,z),scale=h/10;
    const point=(a,r,t)=>V(x+Math.sin(a)*r*scale,y+t*scale,z+Math.cos(a)*r*scale);
    world.circle(x,z,.644*scale);
    kit.profile('bark',x,y,z,[[.8,-.25],[.674,.181],[.45,1.123],[.436,2.52],[.387,3.35],[.017,4.048]],{segments:13});
    for(let i=0;i<12;i++){
      const a=i*2.4,r=2.28+rand()*2.13,Y=5.56+rand()*3.92;
      const root=point(a,.084,1.7+rand()),elbow=point(a+.38,.89,4.15);
      const head=point(a,r*.69,Y);
      kit.tube('bark',[[...root],[...elbow],[...head]],scale*(.128+rand()*.074),8,7);
      kit.tube('bark',[[...point(a,.25,1.13)],[...point(a,.668,.148)],[...point(a,1+rand()*.76,-.09)]],.144,7,6);
      for(let j=0;j<5;j++){
        const dir=a+(j-2)*.247,top=point(dir,r*(.75+rand()*.31),Y+.09+rand()*.83);
        kit.tube('bark',[[...head],[...head.clone().lerp(top,.52).add(V(0,.27,0))],[...top]],.051,5,5);
        for(let l=0;l<3;l++){
          const length=scale*(Y-1)*(.46+rand()*.51);
          veil(top,dir+(l-1)*1.61,length,.49+rand()*.46);
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['normal',norm,3],['color',colors,3]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,size));
  geometry.setIndex(indices);geometry.computeBoundingSphere();geometry.boundingSphere.radius+=1;
  const mesh=new T.Mesh(geometry,fronds(T));
  mesh.name='Seerosenteich · Weidenzweige';mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.noSceneQuery=true;group.add(mesh);
}
