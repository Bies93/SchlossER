import {rippledWater,runningWater} from './east-water.js';
import {storyCard} from './berg-props.js';
import {architectureKit} from './architecture-kit.js';
import {ageMasonry} from './surface-detail.js';
import {SCHREBER,DELPHIN} from './park-plan.js';

// OSM 568556985, 566152987; compressed scene coordinates. These also
// define planting exclusions for the gravel apron and monument clearing.
export const RUECKERT=[14.7,-119.4];
export const REITER=[-6.15,-164.1];
export function monumentClear(x,z,pad=0){
  return Math.hypot(x-RUECKERT[0],z-RUECKERT[1])<2.45+pad||
    Math.hypot(x-REITER[0],z-REITER[1])<3.2+pad||
    Math.hypot(x-SCHREBER[0],z-SCHREBER[1])<1.54+pad||
    Math.hypot((x-DELPHIN[0])*.70,z-DELPHIN[1])<3.15+pad;
}

export function addParkMonuments(T,root,world,height,finish){
  const stone=(name,tone,weather)=>{
    const m=finish(name).clone();m.vertexColors=false;m.color.setHex(tone);ageMasonry(m,weather);return m;
  };
  const dressed=stone('SANDSTONE_CUT',0xbebcb0,.33),sculpture=stone('FOUNTAIN_STONE',0xb3ae97,.56);
  const darker=stone('SANDSTONE_DARK',0x999a8d,.47);
  const iron=new T.MeshStandardMaterial({color:0x414741,roughness:.76,metalness:.36});
  const water=new T.MeshPhysicalMaterial({color:0x454c38,roughness:.21,metalness:.17,ior:1.33,envMapIntensity:.83});
  const materials={dressed,sculpture,darker,iron,water:{material:water,cast:false}};
  const frame=(x,z,angle)=>{
    const c=Math.cos(angle),s=Math.sin(angle),h=height(x,z);
    return (u,y,d)=>[x+c*u-s*d,y+h,z+s*u+c*d];
  };
  const show=(name,draw)=>{
    const g=new T.Group();g.name=name;root.add(g);
    const k=architectureKit(T,g,materials);draw(k,g);k.flush(name);
  };
  const glob=new T.SphereGeometry(1,16,10),rot=new T.Quaternion(),vec=new T.Vector3();
  const matrix=new T.Matrix4(),scale=new T.Vector3();
  function ball(kit,m,p,x,y,z,w,h,d,a=0){
    rot.setFromAxisAngle(vec.set(0,0,1),a);
    kit.geometry(m,glob,matrix.compose(new T.Vector3(...p(x,y,z)),rot,scale.set(w,h,d)));
  }
  show('Rückert-Brunnen · steinerne Nische (1904)',(kit,g)=>{
    const p=frame(...RUECKERT,-2.86),{box,quad}=kit;
    const collar=(u,y,r,h)=>{
      const col=new T.CylinderGeometry(r*.97,r,h,16),at=p(u,y,.015);
      kit.geometry('dressed',col,matrix.makeTranslation(...at));
      col.dispose();
    };
    box('darker',p,-1.60,1.60,-.12,.075,-1.43,1.04);
    box('dressed',p,-1.55,1.55,.075,.16,-1.39,1.00);
    box('darker',p,-1.14,1.14,.16,.77,-.98,-.83);
    box('dressed',p,-1.06,1.06,.16,.59,.09,.31);
    for(const s of [-1,1]){
      box('dressed',p,s===1?1.00:-1.40,s===1?1.40:-1.00,.16,.62,-1.18,.78);
      box('dressed',p,s===1?1.01:-1.42,s===1?1.42:-1.01,.61,.67,-1.17,.79);
      collar(s*.986,.66,.221,.12);collar(s*.986,1.08,.19,.85);collar(s*.986,1.49,.227,.13);
      box('dressed',p,s===1?1.12:-1.23,s===1?1.23:-1.12,.58,1.93,-1.21,-.19);
    }
    box('darker',p,-1.23,1.23,.48,2.041,-1.27,-1.10);
    const [x,,z]=p(0,.366,-.36);
    rippledWater(T,water,[x,z]);
    runningWater(T,g,Array.from({length:12},(_,i)=>{
      const t=i/11;return p(0,.91+.08*t-.626*t*t,-.98+.62*t);
    }));
    box('water',p,-1.00,1.00,.36,.366,-1.089,.084);
    ball(kit,'iron',p,0,.91,-1.085,.096,.096,.038);
    box('iron',p,-.027,.027,.89,.931,-1.08,-.985);
    const inner=t=>p(Math.cos(t)*.815,1.48+.73*Math.sin(t),.158),
      outer=(t,depth)=>p(Math.cos(t)*1.31,1.65+Math.pow(Math.max(0,Math.sin(t)),.68)*.96,depth);
    for(let i=0;i<20;i++){
      const a=i*Math.PI/20,b=(i+1)*Math.PI/20,p0=inner(a),p1=inner(b),q0=outer(a,.178),q1=outer(b,.178);
      quad('dressed',p1,p0,q0,q1,1.55);
      quad('darker',p0,p1,p(Math.cos(b)*.815,p1[1]-height(...RUECKERT),-1.10),
        p(Math.cos(a)*.815,p0[1]-height(...RUECKERT),-1.10),1.45);
      quad('dressed',q1,q0,outer(a,-1.32),outer(b,-1.32),1.55);
    }
    // A narrow cut edge emphasizes the soft, recurved arch profile.
    for(const depth of [.185,-1.31]){
      const rail=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:21},(_,i)=>new T.Vector3(...outer(i*Math.PI/20,depth)))),28,.041,7);
      kit.geometry('darker',rail,matrix.identity());rail.dispose();
    }
    const c=document.createElement('canvas');c.width=512;c.height=80;
    const ctx=c.getContext('2d');ctx.font='bold 48px Georgia';ctx.textAlign='center';
    ctx.fillStyle='#b3ae98';ctx.fillText('RÜCKERT-BRUNNEN',257,57,492);
    ctx.fillStyle='#797664';ctx.fillText('RÜCKERT-BRUNNEN',256,55,492);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const label=new T.Mesh(new T.PlaneGeometry(1.51,.236),new T.MeshStandardMaterial({map,transparent:true,alphaTest:.044,roughness:1,depthWrite:false}));
    label.position.set(...p(0,2.352,.188));label.rotation.y=2.86;label.receiveShadow=true;g.add(label);
    const poly=[p(-1.58,0,-1.40),p(1.58,0,-1.40),p(1.58,0,.99),p(-1.58,0,.99)];
    world.polygon(poly.map(([x,,z])=>[x,z]));
  });

  // Distant sculptural cues from the local stone monument, not a scan:
  // one joined silhouette, raised forelegs, a hanging mane and draped rider.
  show('Reiterdenkmal Christian Ernst · Sandsteinsilhouette',(kit,g)=>{
    const p=frame(...REITER,Math.PI*.56),{box}=kit;
    for(const [x,z,base,top] of [[1.82,1.28,-.13,.17],[1.74,1.19,.17,.30],
      [1.64,1.12,.30,.47],[1.52,1.01,.47,.60],[1.37,.90,.60,1.95],
      [1.53,1.03,1.95,2.10],[1.69,1.13,2.10,2.27],[1.61,1.06,2.27,2.45]]){
      box(top<.6?'darker':'dressed',p,-x,x,base,top,-z,z);
    }
    for(const s of [-1,1]){
      const [x,y,z]=p(0,1.26,s*.939);
      const plaque=storyCard(T,g,{title:'CHRISTIAN ERNST',sub:'MARKGRAF VON BRANDENBURG-BAYREUTH',
        x,y,z,yaw:-Math.PI*.56+(s<0?Math.PI:0),width:1.75,height:.59,paper:'#3c4a3e',ink:'#ead4a1',small:true});
      Object.assign(plaque.material,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
      box('darker',p,-1.05,1.05,.83,1.69,s*.906-.021,s*.906+.019);
      box('dressed',p,-1.01,1.01,.88,1.65,s*.906-.026,s*.906+.027);
    }
    // Tapered lofts have smooth normals and controlled oval sections, so
    // thighs, mane and robe blend instead of reading as primitive cylinders.
    function loft(stations,m='sculpture',ribs=11){
      const path=new T.CatmullRomCurve3(stations.map(s=>new T.Vector3(...s.slice(0,3))));
      const n=Math.max(stations.length*4,10),pos=[],uv=[],indices=[];
      const center=new T.Vector3(),t=new T.Vector3(),lateral=new T.Vector3(),up=new T.Vector3(),side=new T.Vector3(0,0,1);
      for(let i=0;i<=n;i++){
        const v=i/n;path.getPoint(v,center);path.getTangent(v,t);
        lateral.copy(side).addScaledVector(t,-side.dot(t)).normalize();
        up.copy(lateral).cross(t).normalize();
        const idx=Math.min(stations.length-2,Math.floor(v*(stations.length-1))),k=v*(stations.length-1)-idx;
        const a=T.MathUtils.lerp(stations[idx][3],stations[idx+1][3],k),b=T.MathUtils.lerp(stations[idx][4],stations[idx+1][4],k);
        for(let j=0;j<=ribs;j++){
          const w=j/ribs*Math.PI*2,dx=Math.cos(w)*a,dy=Math.sin(w)*b;
          const q=center.clone().addScaledVector(up,dx).addScaledVector(lateral,dy);
          pos.push(...p(q.x,q.y,q.z));uv.push(j/ribs*1.26,v*1.93);
          if(i&&j){const s=i*(ribs+1)+j,prev=s-ribs-1;indices.push(prev-1,s,s-1,prev-1,prev,s);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();
      const normals=g.attributes.normal;
      for(let i=0;i<=n;i++){
        const a=i*(ribs+1),b=a+ribs;
        const q=new T.Vector3().fromBufferAttribute(normals,a).add(new T.Vector3().fromBufferAttribute(normals,b)).normalize();
        normals.setXYZ(a,q.x,q.y,q.z);normals.setXYZ(b,q.x,q.y,q.z);
      }
      kit.geometry(m,g,matrix.identity());g.dispose();
    }
    loft([[-1.35,3.42,0,.012,.016],[-1.08,3.64,0,.41,.41],[-.68,3.66,0,.46,.447],[0,3.73,0,.37,.337],[.61,3.88,0,.43,.344],[.91,3.97,0,.24,.26],[1.04,3.95,0,.015,.012]]);
    loft([[.41,3.65,0,.19,.17],[.69,4.05,0,.30,.30],[.71,4.50,0,.29,.205],[.87,4.72,.015,.204,.15],[1.06,4.70,.039,.125,.109]]);
    loft([[.74,4.67,.021,.07,.084],[.99,4.70,.048,.206,.151],[1.20,4.55,.068,.173,.125],[1.35,4.30,.070,.112,.098],[1.42,4.255,.071,.057,.071],[1.46,4.235,.071,.013,.016]]);
    for(const s of [-1,1]){
      loft([[.93,4.65,s*.117,.064,.05],[.94+s*.029,4.85,s*.119,.067,.041],[1.00+s*.024,4.99,s*.131,.009,.012]],'sculpture',8);
      ball(kit,'darker',p,1.109,4.643,s*.177,.073,.041,.019,.21);
      ball(kit,'sculpture',p,1.076,4.658,s*.172,.092,.026,.033,.29);
      ball(kit,'darker',p,1.391,4.303,s*.14,.042,.032,.017,-.43);
      loft([[-.92,3.72,s*.265,.20,.18],[-.907,3.28,s*.29,.237,.172],[-1.09,2.95,s*.29,.11,.10],[-.98,2.55,s*.292,.082,.080],[-.86,2.51,s*.290,.092,.105],[-.84,2.48,s*.294,.012,.015]]);
      const offset=s*.14;
      loft([[.64,3.81,s*.241,.19,.15],[.81,3.44,s*.272,.126,.103],[1.23+offset,3.27+s*.12,s*.284,.096,.074],[1.36+offset,2.99+s*.17,s*.31,.073,.062],[1.28+offset,2.86+s*.18,s*.31,.082,.088],[1.25+offset,2.83+s*.19,s*.31,.012,.013]]);
      // The stone stirrup and hanging boot follow distinctly different
      // contours from the horse's legs.
      loft([[-.29,4.29,s*.257,.177,.16],[.035,4.02,s*.428,.135,.115],[.146,3.67,s*.422,.101,.096],[.31,3.55,s*.429,.076,.089],[.43,3.555,s*.421,.026,.026]]);
      loft([[-.22,4.82,s*.194,.14,.13],[-.11,4.562,s*.247,.12,.095],[.112,4.40,s*.295,.077,.08],[.37,4.45,s*.251,.062,.069],[.405,4.465,s*.247,.031,.038]]);
      loft([[.39,4.453,s*.253,.018,.026],[.73,4.351,s*.166,.020,.020],[1.15,4.303,s*.151,.020,.022],[1.347,4.385,s*.153,.016,.025]],'darker',7);
    }
    loft([[-.37,4.11,0,.113,.201],[-.27,4.43,0,.239,.275],[-.205,4.75,0,.223,.277],[-.17,5.002,0,.145,.184],[-.117,5.071,0,.087,.087]]);
    ball(kit,'sculpture',p,-.10,5.174,0,.149,.204,.138,-.18);
    ball(kit,'sculpture',p,.02,5.179,-.01,.067,.113,.094,-.15);
    loft([[-.17,5.37,0,.017,.035],[-.245,5.29,0,.092,.121],[-.294,5.085,0,.107,.157],[-.357,4.966,0,.05,.16]],'darker',10);
    loft([[-.27,4.90,0,.116,.23],[-.48,4.68,.01,.17,.285],[-.64,4.41,.08,.13,.317],[-.69,4.21,.17,.048,.24],[-.71,4.13,.23,.012,.038]]);
    for(let i=0;i<5;i++){
      const z=(i-2)*.071;
      loft([[-.285,4.89,z*.67,.021,.027],[-.534,4.62,z*1.53,.038,.043],
        [-.666,4.38,.07+z*1.74,.044,.047],[-.724,4.14,.16+z*1.36,.013,.017]],'dressed',7);
    }
    for(let i=0;i<6;i++){
      const z=(i-2.5)*.045,w=.041+i%2*.029;
      loft([[-1.25,3.67,z,.035,.033],[-1.41,3.45,z+.038,w,.043],[-1.45,3.23,z-.023,w,.038],
        [-1.36,2.94,z+.022,w,.039],[-1.47,2.74,z-.023,.054,.037],[-1.38,2.51,z+.015,.028,.024]],i%3?'sculpture':'darker',8);
      loft([[.90,4.82,z,.027,.026],[.73,4.743,z,.045,.057],[.55,4.57,z,.042,.054],
        [.45,4.28,z,.047,.066],[.34,4.10,z,.015,.038]],i%2?'sculpture':'darker',8);
    }
    // Low drapery and the underlying carved mass tie the raised hooves
    // securely into the original one-stone composition.
    loft([[-1.43,2.55,.30,.025,.039],[-1.02,2.57,.35,.12,.23],[-.60,2.69,.37,.19,.34],
      [-.27,2.84,.29,.237,.367],[.29,2.71,.27,.237,.39],[.81,2.59,.17,.105,.26],[1.30,2.54,0,.037,.063]]);
    ball(kit,'sculpture',p,.40,2.83,.348,.198,.202,.14,-.18);
    ball(kit,'sculpture',p,-.35,2.78,-.342,.154,.193,.127,.37);
    world.box(REITER[0]-1.52,REITER[1]-1.93,REITER[0]+1.52,REITER[1]+1.93);
  });
  // FAU's Schreber photo: short urn-like shaft, high inscription block and
  // darker stepped plinth. This model does not embed the source photograph.
  show('Schrebersäule · verwittertes Postament', (kit,g)=>{
    const yaw=.31-Math.PI,p=frame(...SCHREBER,-yaw);
    for(const [r,y,Y] of [[.71,-.046,.081],[.645,.081,.185],[.571,.185,.296],[.501,.296,.962],[.567,.962,1.052],[.604,1.052,1.133]])
      kit.box(y===.296?'sculpture':'dressed',p,-r,r,y,Y,-r,r);
    const v=new T.LatheGeometry([[.353,1.133],[.373,1.178],[.349,1.217],[.312,1.252],[.271,1.294],
      [.290,1.394],[.289,1.740],[.262,1.833],[.249,1.887],[.210,1.952],[.129,1.995],[0,2.010]]
      .map(([x,y])=>new T.Vector2(x,y)),28);
    kit.geometry('sculpture',v,matrix.makeRotationY(yaw).setPosition(...p(0,0,0)));v.dispose();
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=352;
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,352);ctx.textAlign='center';
    const words=['JOHANN CHRISTIAN','VON SCHREBER','1739 – 1810','BOTANIKER'];
    words.forEach((line,i)=>{
      ctx.font=(i<2?'bold 43':'32')+'px Georgia';ctx.fillStyle='#d0bd91b8';ctx.fillText(line,256,79+i*66,455);
      ctx.fillStyle='#4b4337d8';ctx.fillText(line,255,77+i*66,455);
    });
    const labelTex=new T.CanvasTexture(canvas);labelTex.colorSpace=T.SRGBColorSpace;labelTex.anisotropy=4;
    const label=new T.Mesh(new T.PlaneGeometry(.81,.54),new T.MeshStandardMaterial({
      map:labelTex,transparent:true,depthWrite:false,roughness:.97
    }));
    label.rotation.y=yaw;label.position.set(...p(0,.654,.503));label.receiveShadow=true;label.userData.noSceneQuery=true;g.add(label);
    world.circle(...SCHREBER,.72);
  });
  // Oval limestone rim around the small dolphin and horn-bearing putto.
  show('Delphin-Brünnlein · ovales Steinbecken',(kit,g)=>{
    const p=frame(...DELPHIN,0),rx=3.16,rz=2.36,N=72,profile=[
      [1.035,-.03],[1.041,.10],[1.012,.137],[1.013,.334],[1.036,.376],[1.030,.438],
      [1.008,.466],[.951,.471],[.921,.423],[.931,.251],[.887,.195]
    ];
    for(let j=0;j<N;j++){
      const a=Math.PI*2*j/N,b=Math.PI*2*(j+1)/N;
      const pt=(r,y,t,dr=0)=>p(rx*(r+dr)*Math.cos(t),y+(Math.cos(t*9.0)*.004),rz*(r+dr)*Math.sin(t));
      for(let k=1;k<profile.length;k++){
        const [r,y]=profile[k-1],[s,Y]=profile[k];
        const seam=j%6===0?.003:0;
        kit.quad(k>8?'darker':k%5===1?'sculpture':'dressed',pt(s,Y,a+seam),pt(s,Y,b-.001),pt(r,y,b-.001),pt(r,y,a+seam),1.25,j*.219);
      }
    }
    const disk=new T.CircleGeometry(1,72);disk.rotateX(-Math.PI*.5);disk.scale(rx*.929,1,rz*.929);
    const pool=new T.Mesh(disk,rippledWater(T,water.clone(),[DELPHIN[0]+1.323,DELPHIN[1]-.087]));pool.position.set(...p(0,.288,0));pool.receiveShadow=true;pool.userData.noSceneQuery=true;g.add(pool);
    const stoneChip=new T.IcosahedronGeometry(1,1);
    for(let i=0;i<12;i++){
      const a=i*2.399,rad=.28+.41*(i/11);
      matrix.makeRotationY(a);matrix.scale(scale.set(.41+i%3*.044,.31+i%4*.072,.42+i%5*.031));
      matrix.setPosition(...p(Math.cos(a)*rad,.38+(i%3)*.035,Math.sin(a)*rad));
      kit.geometry(i%4?'sculpture':'darker',stoneChip,matrix);
    }
    stoneChip.dispose();
    function form(stations,key='sculpture',sides=11){
      const knots=stations.map(a=>new T.Vector3(...a.slice(0,3))),path=new T.CatmullRomCurve3(knots);
      const frame=path.computeFrenetFrames(stations.length*5,false),n=frame.normals.length-1;
      const pos=[],uv=[],ids=[];
      for(let j=0;j<=n;j++){
        const t=j/n,axis=path.getPointAt(t),v=t*(stations.length-1),i=Math.min(Math.floor(v),stations.length-2);
        const ra=T.MathUtils.lerp(stations[i][3],stations[i+1][3],v-i),rb=T.MathUtils.lerp(stations[i][4],stations[i+1][4],v-i);
        for(let k=0;k<=sides;k++){
          const a=k/sides*Math.PI*2,w=axis.clone().addScaledVector(frame.normals[j],Math.cos(a)*ra)
            .addScaledVector(frame.binormals[j],Math.sin(a)*rb);
          pos.push(...p(w.x,w.y,w.z));uv.push(k/sides,t*1.9);
          if(j&&k){const c=j*(sides+1)+k,u=c-sides-1;ids.push(u-1,u,c,u-1,c,c-1);}
        }
      }
      const mesh=new T.BufferGeometry();mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setIndex(ids);mesh.computeVertexNormals();
      kit.geometry(key,mesh,matrix.identity());mesh.dispose();
    }
    // Curved fish body, gaping stone jaw, thick tail and a seated figure.
    form([[.72,.59,0,.06,.12],[.46,.72,0,.31,.28],[.03,.85,0,.30,.32],[-.38,.96,0,.22,.23],
      [-.66,1.16,0,.131,.15],[-.72,1.46,0,.068,.09],[-.53,1.61,0,.025,.047]]);
    ball(kit,'sculpture',p,.57,.688,.038,.238,.179,.24);
    ball(kit,'darker',p,.765,.641,.06,.045,.071,.143,.27);
    form([[.51,.54,0,.091,.138],[.69,.526,.006,.068,.12],[.83,.60,.009,.012,.048]],'dressed',8);
    for(const a of [-1,1]){
      form([[-.648,1.47,0,.089,.059],[-.595,1.57,a*.154,.080,.04],[-.51,1.54,a*.303,.011,.02]],'dressed',8);
      form([[.21,.809,a*.105,.086,.049],[.12,.733,a*.25,.061,.041],[-.036,.641,a*.355,.012,.016]],'dressed',8);
      ball(kit,'darker',p,.478,.790,a*.20,.047,.034,.017);
    }
    ball(kit,'sculpture',p,.010,1.220,0,.178,.315,.155,-.195);
    ball(kit,'dressed',p,.090,1.543,.006,.156,.171,.145,-.14);
    ball(kit,'sculpture',p,.194,1.538,.013,.064,.095,.094,.1);
    for(const a of [-1,1]){
      form([[-.071,1.094,a*.113,.098,.082],[.156,1.009,a*.233,.091,.087],[.275,.843,a*.239,.059,.069],
        [.35,.837,a*.24,.028,.051]],'sculpture',8);
    }
    form([[-.065,1.399,-.11,.070,.062],[-.284,1.305,-.163,.057,.061],[-.510,1.49,-.077,.037,.047]],'dressed',8);
    form([[.097,1.394,.116,.071,.066],[.302,1.365,.167,.055,.062],[.254,1.526,.08,.046,.043]],'dressed',8);
    form([[.219,1.541,.035,.029,.032],[.365,1.554,.072,.04,.04],[.437,1.673,.069,.053,.055],[.379,1.781,.052,.078,.076]],'sculpture',10);
    for(let i=0;i<8;i++){
      const a=i*2.399,gain=i%3;ball(kit,'sculpture',p,.057+Math.cos(a)*.112,1.636+gain*.026,Math.sin(a)*.124,.046,.052,.043);
    }
    runningWater(T,g,Array.from({length:14},(_,i)=>{
      const t=i/13;return p(.373+.95*t,1.793+.48*t-1.984*t*t,.053-.14*t);
    }));
    const stones=Array.from({length:40},(_,i)=>{
      const [x,,z]=p(rx*1.018*Math.cos(i*Math.PI/20),0,rz*1.018*Math.sin(i*Math.PI/20));
      return [x,z];
    });
    world.polygon(stones);
  });
  glob.dispose();
}
