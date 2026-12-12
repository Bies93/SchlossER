import {architectureKit} from './architecture-kit.js';
import {randomSource} from './surface-detail.js';
import {portraitSource} from './friedrich-sculpt.js';

// Coordinates relative to the centre of the pool. Reuse the same carvings
// around all four sides, with the original groups and their poses intact.
export function fountainRelief(T,root,source,center,humans){
  const base=source.getObjectByName('Hugenottenbrunnen_ERL5_Brunnen_carved_stone');
  if(!base)return;
  const rand=randomSource(4251),tau=2*Math.PI,V=(...a)=>new T.Vector3(...a);
  function stone(color){
    const m=base.material.clone();
    m.onBeforeCompile=base.material.onBeforeCompile;m.customProgramCacheKey=base.material.customProgramCacheKey;
    m.color.setHex(color);m.side=T.DoubleSide;return m;
  }
  const k=architectureKit(T,root,{light:stone(0xc5b7a0),cut:stone(0xaa9b81),dark:stone(0x756950)});
  // Replace the elliptical stone lip with individual blocks on the same
  // two arcs and tangents as the pool, liner and existing walk boundary.
  const g=base.geometry,indices=g.index,positions=g.attributes.position,keep=[];
  for(let i=0;i<indices.count;i+=3){
    const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);
    if(Math.hypot(positions.getX(a),positions.getZ(a)-center)<7)keep.push(a,b,c);
  }
  g.setIndex(keep);g.computeBoundingSphere();
  const inset=source.getObjectByName('Hugenottenbrunnen_ERL4_Brunnen_damp_recesses');
  if(inset){inset.visible=false;inset.castShadow=false;inset.userData.noSceneQuery=true;}
  const profile=[[9.135,.338],[9.135,.512],[9.101,.533],[9.101,.61],[9.137,.655],[9.758,.655],
    [9.804,.623],[9.804,.57],[9.779,.538],[9.715,.518],[9.702,.469],[9.667,.432],
    [9.667,.248],[9.721,.201],[9.778,.195],[9.813,.155],[9.813,-.05]];
  function coping(fn,count){
    for(let i=0;i<count;i++){
      const tone=rand()>.76?'light':'cut',lift=rand()*.007;
      const at=(j,t)=>{
        const [r,y]=profile[j];
        return fn((i+.005+t*.99)/count,r,y+lift);
      };
      for(let j=1;j<profile.length;j++){
        const key=j===9||j===13?'dark':tone;
        for(let l=0;l<4;l++)k.quad(key,at(j-1,l/4),at(j,l/4),at(j,(l+1)/4),at(j-1,(l+1)/4));
        for(const t of [0,1])k.triangle('dark',at(j-1,t),at(j,t),fn((i+t)/count,9.42,.328),[0,0,1,1,0,1]);
      }
    }
  }
  for(const s of [-1,1]){
    coping((t,r,y)=>[s*(9.5*t-4.75),y,center+s*r],7);
    coping((t,r,y)=>[s*(4.75+r*Math.sin(t*Math.PI)),y,center+s*r*Math.cos(t*Math.PI)],22);
  }
  const oval=new T.SphereGeometry(1,10,7),matrix=new T.Matrix4(),q=new T.Quaternion();
  const rock=new T.IcosahedronGeometry(1,2),rp=rock.attributes.position;
  for(let i=0;i<rp.count;i++){
    const x=rp.getX(i),y=rp.getY(i),z=rp.getZ(i);
    const scale=1+.088*Math.sin(6*x+7*y+3*z)+.075*Math.cos(6*y-3*z);
    rp.setXYZ(i,x*scale,y*scale,z*scale);
  }
  rock.computeVertexNormals();
  let angle=0;
  const point=([x,y,z])=>[x*Math.cos(angle)+z*Math.sin(angle),y,center+z*Math.cos(angle)-x*Math.sin(angle)];
  function stamp(key,g,p,size,yaw=0,roll=0,pitch=0){
    q.setFromEuler(new T.Euler(pitch,angle+yaw,roll,'YXZ'));
    k.geometry(key,g,matrix.compose(V(...point(p)),q,V(...size)));
  }
  function line(key,pts,r,n=13){
    const curve=new T.CatmullRomCurve3(pts.map(p=>V(...point(p))));
    const g=new T.TubeGeometry(curve,n,r,6,false);
    k.geometry(key,g,matrix.identity());g.dispose();
  }
  function scroll(x,y,z,s,r){
    const points=Array.from({length:24},(_,j)=>{
      const a=j*.33,rad=r*(1-j/27);
      return [x+s*rad*Math.sin(a),y+rad*Math.cos(a),z+j*.002];
    });
    line('cut',points,r*.20,25);
    line('light',points.map(([x,y,z])=>[x,y,z+r*.18]),r*.05,25);
  }
  // Folded, deeply undercut foliage. Each lobe grows from the spine
  // with an arched cross section and a slightly turned-back tip.
  function leaf(x,y,z,w,h,bend,depth){
    const pos=[],ix=[];
    for(let i=0;i<=14;i++){
      const t=i/14,f=Math.sin(Math.PI*t),lobe=.84+.16*Math.cos(t*22);
      for(let j=0;j<=6;j++){
        const u=(j-3)/3;
        pos.push(...point([x+bend*t*t+u*w*(.045+Math.pow(f,.68)*lobe),
          y+t*h-.11*h*Math.abs(u)*f,z+depth*f+.05*t+w*(.38-.63*Math.abs(u))*f]));
        const a=i*7+j;
        if(i<14&&j<6)ix.push(a,a+1,a+7,a+7,a+1,a+8);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
    k.geometry('cut',geo,matrix.identity());geo.dispose();
  }
  function medallion(y,z,w,h){
    const at=(u,v,d)=>[u*w,y+v*h,z+d];
    stamp('dark',oval,at(0,0,.005),[w*.96,h*.97,.073]);
    for(const scale of [1,.89]){
      const ovalPts=Array.from({length:33},(_,i)=>at(scale*Math.sin(i*tau/32),scale*Math.cos(i*tau/32),.072));
      line(scale===1?'light':'cut',ovalPts,scale===1?.036:.021,35);
    }
    // A foliate cartouche with a central plume and turned scrolls.
    for(const s of [-1,1]){
      const arc=[[0,-.55],[s*.08,-.13],[s*.42,.09],[s*.49,.30],[s*.36,.44],[s*.18,.28],[s*.30,.22]];
      line('light',arc.map(([u,v])=>at(u,v,.109)),w*.058,18);
      const leafAt=at(s*.01,-.53,.1);
      leaf(...leafAt,.085,h*.52,s*w*.42,.031);
    }
    stamp('cut',oval,at(0,.28,.119),[w*.121,h*.33,.064]);
    stamp('light',oval,at(0,-.165,.135),[w*.235,h*.058,.045]);
    for(const s of [-1,1]){
      scroll(s*w*.94,y+h*.68,z+.076,s,.13);
      for(let j=0;j<3;j++)leaf(s*w*.92,y-h*.45+j*.24,z+.02,.109,.42,s*(.17+.08*j),.115);
      for(let j=0;j<9;j++){
        const a=j*.255+.38;
        stamp('cut',oval,at(s*.81*Math.sin(a),.81*Math.cos(a),.084),[.034,.036,.035]);
      }
    }
  }
  function drapery(x,sign){
    // Full round folds flow from the belt over the knees, with a pulled-up
    // hem on the load-bearing leg and a deep shadow under the outer fold.
    const pos=[],ix=[],n=48;
    for(let i=0;i<=18;i++){
      const u=i/18;
      for(let j=0;j<=n;j++){
        const a=tau*j/n,pleat=.026*Math.cos(12*a+2.7*u)+.021*Math.sin(7*a-4*u);
        const hem=1.44+.27*Math.sin(a)*sign+.12*Math.cos(3*a+u)+.064*Math.sin(7*a);
        const w=.41-.212*u+.036*Math.sin(Math.PI*u)+pleat;
        pos.push(...point([x+w*Math.sin(a),hem*(1-u)+2.474*u,2.748+(.256-.078*u+pleat)*Math.cos(a)]));
        const l=i*(n+1)+j;
        if(j<n&&i<18)ix.push(l,l+1,l+n+1,l+1,l+n+2,l+n+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
    k.geometry('cut',g,matrix.identity());g.dispose();
    for(const s of [-1,1]){
      const leg=x+s*.269;
      stamp('cut',oval,[leg,1.506,2.713],[.098,.361,.110],0,-s*.06);
      stamp('cut',oval,[leg-s*.049,1.81,2.739],[.134,.294,.127],0,s*.14);
      stamp('cut',oval,[leg+s*.022,1.104,2.819],[.102,.098,.195],s*.21);
      stamp('light',oval,[x+s*.345,3.027,2.75],[.137,.191,.146],0,-s*.64);
    }
    for(let j=0;j<3;j++){
      const row=Array.from({length:15},(_,i)=>{
        const a=i/14*Math.PI;
        return [x+.234*Math.cos(a),2.356+j*.037+.042*Math.cos(a),2.746+.212*Math.sin(a)];
      });
      line(j===1?'dark':'cut',row,.023,16);
    }
    stamp('light',oval,[x,2.396,2.971],[.065,.071,.036]);
  }
  // Use only the face of the unposed library mesh, as a single shared
  // instance buffer. The raised heads are tilted independently of the torsos.
  const skin=portraitSource(humans),heads=[];
  function head(x,y,z,size,yaw,tilt){
    const a=angle+yaw;
    q.setFromEuler(new T.Euler(tilt,a,0,'YXZ'));
    heads.push(matrix.compose(V(...point([x,y,z])),q,V(size,size,size)).clone());
    stamp('cut',oval,[x,y+.065*size,z-.033*size],[.108*size,.117*size,.125*size],yaw);
    for(let j=0;j<9;j++){
      const b=j*.54-.59;
      stamp('cut',oval,[x+size*.095*Math.cos(b),y+size*(.04+rand()*.041),z-size*(.026+.086*Math.sin(b))],
        [size*.034,size*.069,size*.049],yaw,b*.2);
    }
  }
  for(let i=0;i<4;i++){
    angle=i*tau/4;
    medallion(4.97,2.327,.57,.79);medallion(6.84,1.447,.46,.575);
    for(const s of [-1,1]){
      const x=s*.581;
      drapery(x,s);
      if(skin)head(x,3.349,2.806,1.57,-s*.2,-.18);
      // Mantle folds, gathered sash and an incised shell rim.
      for(let j=0;j<5;j++){
        const d=(j-2)*.043;
        line(j%2?'cut':'light',[[x-s*.23,3.046+d,2.76],[x-s*.12,2.915+d,2.977],
          [x+s*.084,2.759+d,2.984],[x+s*.23,2.61+d,2.847]],.029);

      }
      for(let j=0;j<7;j++){
        const a=j*.213;
        stamp('light',oval,[s*1.044*Math.sin(a),4.013+.033*Math.sin(j*2.4),2.84+.36*Math.cos(a)],[.085,.06,.082]);
      }
      scroll(s*.832,4.54,2.36,s,.218);
      for(let j=0;j<4;j++)leaf(s*.715,4.12+j*.254,2.275-j*.055,.146,.535,s*(.3+j*.066),.18);
    }
    // Undercut stones connect the consoles and the low figures to the pool.
    for(let j=-4;j<=4;j++){
      const x=j*.453;
      stamp(j%3?'cut':'dark',rock,[x,.408+rand()*.106,3.396-x*x*.115],
        [.42+rand()*.23,.21+rand()*.19,.39+rand()*.22],rand(),rand()*.32);
    }
    for(const s of [-1,1]){
      stamp('cut',rock,[s*.562,.786,2.964],[.614,.417,.542],s*.34,s*.31);
      for(let j=0;j<3;j++)
        leaf(s*.45,.525,3.531,.12,.325+j*.126,s*(.269-j*.112),.09);
    }
    // Rock spurs anchor the diagonal groups and break up the large planes.
    angle+=Math.PI/4;
    for(let j=0;j<5;j++){
      const y=1.5+j*.804,z=3.17-j*.231;
      for(const s of [-1,1]){
        const x=s*(.47+rand()*.32);
        stamp('cut',rock,[x,y+.24,z-.296],[.498,.519,.481],j*.5,s*.436);
        leaf(x,y,z,.192,.76+rand()*.31,-s*.18,.209);
        leaf(x,y+.046,z-.074,.154,.53,s*.314,.162);
        scroll(x,y+.11,z+.066,s,.165);
      }
    }
  }
  rock.dispose();
  angle=0;
  // A continuous folding stone backing joins the upper escutcheon to
  // the summit, including the side return behind the standing figure.
  stamp('cut',oval,[.01,8.873,-.398],[.351,1.60,.31],0,-.078);
  for(const s of [-1,1])for(let j=0;j<4;j++){
    const x=s*(.166+j*.068);
    line('cut',[[x,7.381,-.305],[x+s*.083,7.93,-.33],[x-.03,8.93,-.415],[x,9.78,-.31]],.066);
  }
  for(const s of [-1,1]){
    line('cut',[[s*.34,7.36,-.17],[s*.38,8.48,-.395],[s*.269,9.78,-.498],[.36+s*.24,10.48,-.61]],.114);
    leaf(s*.18,9.47,-.328,.18,1.27,s*.49,.14);
    scroll(.36+s*.45,10.367,-.47,s,.207);
  }
  medallion(10.714,-.47,.394,.57);
  angle=Math.PI;medallion(10.714,.753,.394,.57);
  angle=0;
  if(skin){
    head(.012,9.975,.114,1.62,-.13,.067);
    for(const [x,y,z] of [[-3.1,1.93,1.79],[-2.19,2.365,2.885],[1.47,1.85,3.08],[2.86,2.38,2.14],
      [-3.06,1.85,-1.416],[-1.92,2.298,-2.636],[.988,1.85,-2.975],[2.55,2.313,-2.025]]){
      const yaw=Math.atan2(x,z);
      head(x+.035*Math.sin(yaw),y,z+.035*Math.cos(yaw),1.115,yaw,-.035);
    }
    const face=skin.clone(),v=face.attributes.position,old=face.index,ix=[];
    for(let j=0;j<old.count;j+=3){
      const ids=[old.getX(j),old.getX(j+1),old.getX(j+2)];
      if(ids.every(a=>v.getY(a)>1.463&&Math.abs(v.getX(a))<.104))ix.push(...ids);
    }
    face.morphAttributes={};
    face.deleteAttribute('skinIndex');face.deleteAttribute('skinWeight');
    face.setIndex(ix);face.translate(0,-1.602,-.042);face.computeVertexNormals();
    const figures=new T.InstancedMesh(face,stone(0xb8ab96),heads.length);
    heads.forEach((m,i)=>figures.setMatrixAt(i,m));figures.castShadow=figures.receiveShadow=true;
    figures.userData.fixedInstances=figures.userData.carvedFigures=true;
    figures.name='Brunnen · Köpfe der Träger und Stifter';root.add(figures);
  }
  k.flush('Brunnen · Akanthus, Faltenwurf und Kartuschen');oval.dispose();
}
