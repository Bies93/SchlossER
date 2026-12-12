// Original painted accents for the two portals, alliance arms and clock.
export function facadeArt(T,root,p){
  function sheet(name,x,y,d,w,h,W,H,draw){
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const g=c.getContext('2d');draw(g,W,H);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const m=new T.MeshStandardMaterial({map:tex,alphaTest:.24,roughness:.65,emissiveMap:tex,
      emissive:0xfff3cf,emissiveIntensity:.13});
    const geo=new T.PlaneGeometry(w,h,/wappen/i.test(name)?24:1,1);
    const pos=geo.attributes.position;
    if(pos.count>4){
      for(let j=0;j<pos.count;j++)pos.setZ(j,-.204*pos.getX(j)**2);
      geo.computeVertexNormals();
    }
    const mesh=new T.Mesh(geo,m);
    const a=p(x,y,d),b=p(x,y,d+1);
    mesh.position.set(...a);mesh.rotation.y=Math.atan2(b[0]-a[0],b[2]-a[2]);
    mesh.name=name;mesh.receiveShadow=true;root.add(mesh);
  }
  function arms(x,y,d,w,h,geo=false){
    sheet(geo?'Bekröntes Wappen':'Allianzwappen',x,y,d,w,h,768,832,g=>{
      const path=(str,fill,stroke,width=6)=>{
        const shape=new Path2D(str);
        if(fill){g.fillStyle=fill;g.fill(shape);}
        if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke(shape);}
      };
      g.translate(384,38);
      const gold=g.createLinearGradient(-230,60,220,570);
      ['#876028','#efc053','#fff1ad','#a87821','#f1d089'].forEach((a,i)=>gold.addColorStop(i*.25,a));
      path('M-246 117 Q-143 134 0 70 Q152 135 246 117 L249 436 Q205 578 0 663 Q-210 576 -249 436Z','#ede4d3',gold,21);
      path('M-217 142 Q-102 146 0 102 Q123 147 217 142 L221 427 Q198 554 0 631 Q-188 548 -221 426Z','#f4eedd','#8a7648',5);
      if(geo){
        g.save();g.clip(new Path2D('M-213 146 L213 146 L215 421 Q179 532 0 622 Q-184 538 -215 419Z'));
        for(let i=0;i<6;i++)for(let j=0;j<7;j++){
          g.fillStyle=(i+j)%2?'#465e87':'#ece9da';
          g.beginPath();g.moveTo(-362+i*105,132+j*86);g.lineTo(-232+i*105,132+j*86);
          g.lineTo(-153+i*105,218+j*86);g.lineTo(-283+i*105,218+j*86);g.fill();
        }
        // Quartered field and central lozenges, framed by the stone mantle.
        g.fillStyle='#452e27';g.fillRect(-219,132,220,236);
        g.fillStyle='#702f28';g.fillRect(1,132,222,236);
        path('M0 271 L31 339 L73 269 L112 339 L151 271 L184 339 L230 275 L230 375 L0 375Z','#eee5d0');
        for(const [x,y] of [[-114,245],[94,428]]){
          g.save();g.translate(x,y);
          path('M-16 -46 L-59 -56 L-45 -77 L-9 -68 L9 -87 L29 -49 Q5 -33 29 1 Q50 21 51 -13 C15 -47 94 -104 70 -53 C41 -16 97 23 43 39 L55 74 L4 74 L20 58 L-1 35 L-39 76 L-66 70 L-41 51 L-17 8 L-63 25 L-72 7 L-29 -11 L-62 -15 L-71 -36 L-29 -30Z',gold);
          g.restore();
        }
        path('M-69 271 L69 271 L66 403 Q0 490 -66 403Z','#eae7cf',gold);
        for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
          g.fillStyle='#284f86';const x=i*41,y=308+j*63;
          g.beginPath();g.moveTo(x-19,y);g.lineTo(x-12,y-32);g.lineTo(x+19,y);g.lineTo(x+12,y+32);g.fill();
        }
        g.restore();
      }
      for(const s of [-1,1]){
        g.save();g.scale(s,1);
        path('M13 678 C280 577 302 432 271 304 C350 450 321 512 238 523 Q225 605 13 678',gold,'#986d2d');
        path('M239 252 Q340 397 322 145 C254 180 230 47 157 83 Q55 144 0 73 C124 250 210 60 239 252','#f3eee1','#af9873');
        path('M239 120 Q336 131 290 261 L321 376 L286 349 L267 393 L250 210Z',gold,'#856735');
        for(let j=0;j<11;j++){
          const a=j/10;
          g.beginPath();g.arc(30+a*195,592-134*a*a,9,0,Math.PI*2);g.fillStyle=gold;g.fill();
        }
        g.restore();
        if(geo)continue;
        g.save();g.translate(s*108,337);g.scale(.78,.84);
        const ink=s<0?'#14202a':'#aa3326';
        for(const side of [-1,1]){
          g.save();g.scale(side,1);
          path('M0 16 Q68 -113 119 -113 Q84 -73 94 -47 Q45 -13 20 57Z',ink);
          for(let j=0;j<7;j++){
            g.save();g.translate(104-j*11,-86+j*13);
            path('M0 0 Q28 30 18 115 Q-2 86 -10 15Z',ink,'#eee2bf',1.7);g.restore();
          }
          path('M6 38 L76 110 M75 93 L79 128 M57 116 L89 109',null,'#b48628',9);
          path('M0 54 Q69 130 27 161 L0 131Z',ink);
          g.restore();
        }
        path('M-8 -123 Q-53 -90 -30 20 L0 87 Q67 12 7 -90 L45 -101 L24 -120Z',ink);
        path('M-18 -126 L-26 -151 L-5 -139 L6 -160 L14 -141 L30 -151 L25 -128Z',gold);
        path('M30 -115 L63 -108 L39 -98Z',gold);
        g.restore();
      }
      path('M-113 24 Q0 -42 113 24 L102 80 Q0 106 -102 80Z','#882e25',gold,15);
      for(let j=-2;j<=2;j++)path('M'+(j*45)+' 76 Q'+(j*72)+' 3 0 -7',null,gold,12);
      path('M-104 79 Q0 93 104 79',null,gold,18);
    });
  }
  function clock(x,y,d,size){
    sheet('Uhr am Dachreiter',x,y,d,size,size,512,512,g=>{
      g.translate(256,256);
      const disk=(r,c)=>{g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();};
      disk(250,'#897043');disk(238,'#1c272d');
      g.fillStyle='#ffe2a1';g.font='bold 54px Georgia';g.textAlign='center';g.textBaseline='middle';
      for(let i=0;i<60;i++){
        g.fillRect(-2,-229,i%5?3:6,i%5?9:18);
        if(i%5===0)g.fillText(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-167);
        g.rotate(Math.PI/30);
      }
      for(const [angle,L] of [[-.94,134],[1.06,197]]){
        g.save();g.rotate(angle);g.beginPath();g.moveTo(0,-L);g.lineTo(13,-63);g.lineTo(0,42);g.lineTo(-13,-63);g.fill();g.restore();
      }
      disk(18,'#d7aa56');
    });
  }
  function text(label,x,y,d,w,h,sign=false){
    sheet(label,x,y,d,w,h,1024,144,(g,W,H)=>{
      if(sign){
        g.fillStyle='#263a42';g.fillRect(0,0,W,H);g.strokeStyle='#e2c182';g.lineWidth=5;g.strokeRect(9,9,W-18,H-18);
      }
      g.font='bold 99px Georgia';g.textAlign='center';g.textBaseline='middle';
      g.fillStyle=sign?'#ffebc5':'#392f23';g.fillText(label,W/2,H*.54,W-56);
    });
  }
  return {arms,clock,text};
}
