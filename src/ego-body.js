import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {randomSource,sharedSet} from './surface-detail.js';

const tau=Math.PI*2,pi=Math.PI;
const cut=[
  [0,.011,.013],[.017,.06,.062],[.047,.091,.092],[.082,.104,.109],[.162,.104,.106],[.265,.097,.098],[.354,.088,.090],
  [.437,.081,.083],[.496,.074,.081],[.545,.071,.080],[.598,.071,.078],[.657,.073,.078],
  [.724,.070,.070],[.803,.063,.063],[.886,.053,.055],[.948,.050,.054],[1,.051,.054]
];
// Interpolate the pattern once. Extra rings carry compressed cloth at the knee and the boot.
const legsProfile=Array.from({length:61},(_,i)=>{
  const t=i/60,k=Math.max(1,cut.findIndex(a=>a[0]>=t)),a=cut[k-1],b=cut[k],f=(t-a[0])/(b[0]-a[0]);
  return [t,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
});
function trouserMap(T){
  const c=document.createElement('canvas');c.width=512;c.height=512;
  const g=c.getContext('2d'),rng=randomSource(38122);
  const tone=g.createLinearGradient(0,0,0,512);
  for(const [t,col] of [[0,'#2d3230'],[.19,'#55584a'],[.41,'#686853'],[.55,'#484e44'],[.82,'#616252'],[1,'#313832']])tone.addColorStop(t,col);
  g.fillStyle=tone;g.fillRect(0,0,512,512);
  for(let i=0;i<512;i+=17){
    g.fillStyle='#18170f21';g.fillRect(i,0,1.3,512);g.fillRect(0,i,512,1.6);
    g.fillStyle='#ddd0b51a';g.fillRect(i+1,0,1,512);g.fillRect(0,i+1,512,1);
  }
  for(let y=0;y<512;y+=3){
    g.fillStyle=y%2?'#d1ccad20':'#202a1f14';g.fillRect(0,y,512,.8);
  }
  for(let i=0;i<15500;i++){
    g.fillStyle=i%6?'#272d2310':'#e7dfc333';g.fillRect(rng()*512,rng()*512,.7+rng()*3,.8+rng());
  }
  const seam=(x,y,h)=>{
    g.fillStyle='#353b30';g.fillRect(x-2,y,4,h);
    for(let j=2;j<h-1;j+=6){
      g.fillStyle='#a39a7b';g.fillRect(x-4,y+j,1,2.8);g.fillRect(x+3,y+j,1,2.8);
    }
  };
  for(const x of [128,383])seam(x,0,512);
  // The front faces straddle the texture seam at the shin. Duplicate the
  // reinforcing knee dart so both sides meet when the leg bends.
  for(const x of [-40,472]){
    const panel=g.createLinearGradient(0,207,0,332);
    for(const [t,col] of [[0,'#242622'],[.09,'#737365'],[.19,'#41483d'],[.4,'#585849'],[.85,'#35392f'],[1,'#242622']])panel.addColorStop(t,col);
    g.fillStyle=panel;g.beginPath();g.roundRect(x-25,207,131,125,18);g.fill();
    for(let i=0;i<4;i++){
      g.fillStyle='#151a1988';g.fillRect(x-12,230+i*6,105,3);
      g.fillStyle='#ccc4a751';g.fillRect(x-12,233+i*6,105,1.6);
    }
    g.strokeStyle='#9b9275';g.lineWidth=1.5;g.setLineDash([3,3]);
    g.beginPath();g.roundRect(x-20,212,121,115,14);g.stroke();g.setLineDash([]);
  }
  for(const x of [160,352]){
    g.fillStyle='#525c50';g.beginPath();g.roundRect(x-25,67,50,71,4);g.fill();
    g.fillStyle='#79816c';g.fillRect(x-27,66,54,15);
    seam(x-21,84,49);seam(x+21,84,49);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

export function makeEgoBody(T,parent){
  const body=new T.Group();body.name='Ego-Körper · Jacke, Hose und Stiefel';parent.add(body);
  const fabric=sharedSet(T,'canvas',128),hide=sharedSet(T,'plaster',256);
  const mat=(color,roughness,extra={})=>new T.MeshStandardMaterial({color,roughness,...extra});
  const weave=sharedSet(T,'canvas',512).normalMap.clone();weave.repeat.set(3,5);weave.needsUpdate=true;
  const pants=mat(0xffffff,.87,{map:trouserMap(T),vertexColors:true,normalMap:weave,normalScale:new T.Vector2(.29,.29)}),
    coat=mat(0x60685c,.91,{...fabric,normalScale:new T.Vector2(.34,.34)}),
    pad=mat(0x474a41,.91,fabric),belt=mat(0x4a4037,.79,{...hide,normalScale:new T.Vector2(.18,.18)}),
    leather=mat(0x56514a,.71,{...hide,normalScale:new T.Vector2(.24,.24)}),
    toe=mat(0x3f423b,.79,{...hide,normalScale:new T.Vector2(.20,.20)}),
    sole=mat(0x2b2e2d,.91),seam=mat(0x9e927b,.94),metal=mat(0x92958a,.49,{metalness:.32});
  const bevel=new RoundedBoxGeometry(1,1,1,2,.138),cyl=new T.CylinderGeometry(1,1,1,8);
  const p=new T.Vector3(),q=new T.Quaternion(),S=new T.Vector3(),Y=new T.Vector3(0,1,0),M=new T.Matrix4();
  function shape(root,geometry,material,x,y,z,w,h,d){
    const o=new T.Mesh(geometry,material);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o;
  }
  function assembly(root){
    const out=new Map();
    const add=(geometry,material,x,y,z,w,h,d,Q)=>{
      const v=geometry.index?geometry.toNonIndexed():geometry.clone();v.clearGroups();
      v.applyMatrix4(M.compose(p.set(x,y,z),Q??q.identity(),S.set(w,h,d)));
      if(!out.has(material))out.set(material,[]);out.get(material).push(v);
    };
    function stitch(material,a,b,r){
      const l=new T.Vector3(...a),d=new T.Vector3(...b).sub(l),n=d.length();
      l.addScaledVector(d,.5);add(cyl,material,...l,r,n,r,q.setFromUnitVectors(Y,d.normalize()));
    }
    return {add,stitch,finish(){
      for(const [m,list] of out){const g=mergeGeometries(list);root.add(new T.Mesh(g,m));for(const v of list)v.dispose();}
    }};
  }
  // Shaped jacket hem and chest. The upper rings recede behind the camera
  // so the front of the belt, knees and both toes are still in the frame.
  const jacket=[
    [.878,.167,.099,.123],[.911,.196,.101,.113],[.964,.189,.108,.104],[1.02,.179,.103,.108],
    [1.10,.175,.096,.139],[1.184,.183,.089,.161],[1.265,.169,.081,.197],[1.335,.142,.072,.223]
  ],jp=[],jt=[],ji=[],section=24;
  for(const [row,[y,w,d,z]] of jacket.entries())for(let i=0;i<=section;i++){
    const a=i*tau/section;
    jp.push(w*Math.sin(a),y+.007*Math.sin(a*3),z+d*Math.cos(a));jt.push(i/section,row/(jacket.length-1));
    if(i&&row){const b=row*(section+1)+i,t=b-section-1;ji.push(t-1,t,b,t-1,b,b-1);}
  }
  const jg=new T.BufferGeometry();jg.setAttribute('position',new T.Float32BufferAttribute(jp,3));
  jg.setAttribute('uv',new T.Float32BufferAttribute(jt,2));jg.setIndex(ji);jg.computeVertexNormals();
  const trunk=new T.Group();body.add(trunk);
  shape(trunk,jg,coat,0,0,0,1,1,1);
  const waist=assembly(trunk);
  // A shaped seat under the hem bridges the animated thigh openings even at full stride.
  const seat=new T.LatheGeometry([[0,.789],[.72,.80],[.95,.842],[1,.901],[.96,.947],[.81,.973],[0,.981]]
    .map(([r,y])=>new T.Vector2(r,y)),44);
  waist.add(seat,pad,0,0,.056,.216,1,.112);seat.dispose();
  const strap=new T.LatheGeometry([[.949,.952],[.992,.952],[1,.957],[1,.995],[.992,1.001],[.949,1.001],[.949,.952]]
    .map(([r,y])=>new T.Vector2(r,y)),52);
  waist.add(strap,belt,0,0,.082,.202,1,.122);strap.dispose();
  for(let i=-9;i<=9;i++){
    const a=i*.144;
    if(i%4===0&&i!==0)waist.add(bevel,pad,.202*Math.sin(a),.976,.082-.123*Math.cos(a),.019,.063,.013,q.setFromAxisAngle(Y,-a));
    else waist.add(cyl,metal,.198*Math.sin(a),1.001,.082-.118*Math.cos(a),.0025,.001,.0025);
  }
  waist.add(bevel,metal,0,.982,-.047,.078,.049,.021);
  waist.add(bevel,pad,0,.982,-.059,.055,.027,.008);
  for(const side of [-1,1]){
    waist.add(bevel,belt,side*.116,.977,.005,.015,.056,.016);
    waist.add(bevel,pad,side*.159,.912,.023,.079,.112,.068);
    waist.add(bevel,coat,side*.159,.943,-.012,.081,.033,.013);
    waist.add(bevel,metal,side*.159,.935,-.019,.015,.016,.008);
  }
  const zip=[[0,1.002,-.008],[0,1.022,0],[0,1.085,.031],[0,1.139,.052],[0,1.182,.065],[0,1.258,.105]];
  for(let i=1;i<zip.length;i++)waist.stitch(pad,zip[i-1],zip[i],.0045);
  waist.add(bevel,metal,0,1.14,.048,.011,.027,.009);
  for(let i=0;i<20;i++)waist.add(bevel,metal,0,1.037+i*.004,.004+i*.00188,.009,.0015,.003);
  for(const side of [-1,1]){
    for(let i=1;i<zip.length;i++){
      const line=zip.slice(i-1,i+1).map(([,y,z])=>[side*.016,y,z-.007]);
      waist.stitch(belt,...line,.0025);
    }
    for(let i=0;i<9;i++)waist.stitch(seam,[side*.126,.906+i*.009,-.013],[side*.126,.91+i*.009,-.013],.0007);
  }
  waist.finish();
  function boot(side){
    const root=new T.Group();root.name='Schnürstiefel';body.add(root);
    const a=assembly(root);
    const shell=(rows,material)=>{
      const points=[],uv=[],index=[],n=24;
      for(let j=0;j<rows.length;j++){
        const [y,w,d,z]=rows[j];
        for(let i=0;i<=n;i++){
          const phi=i*tau/n,x=Math.sin(phi),f=Math.cos(phi);
          points.push(w*Math.sign(x)*Math.abs(x)**.88-side*.009*(1-f)*.5,y,z+d*Math.sign(f)*Math.abs(f)**.89);
          uv.push(i/n,j/(rows.length-1));
          if(j&&i){
            const t=j*(n+1)+i,u=t-n-1;
            index.push(u-1,u,t,u-1,t,t-1);
          }
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
      a.add(g,material,0,0,0,1,1,1);g.dispose();
    };
    shell([[.003,.064,.135,-.064],[.013,.071,.143,-.066],[.037,.073,.146,-.070],[.049,.066,.137,-.073]],sole);
    shell([[.044,.064,.135,-.072],[.063,.067,.133,-.074],[.086,.065,.117,-.062],[.106,.060,.095,-.041],
      [.128,.056,.066,-.003],[.159,.055,.063,.008],[.191,.054,.058,.013],[.213,.053,.053,.011],[.217,.019,.023,.010]],leather);
    shell([[.043,.061,.056,-.156],[.059,.063,.056,-.155],[.079,.057,.05,-.151],[.089,.046,.039,-.149],[.093,.01,.008,-.142],[.094,0,0,-.142]],toe);
    shell([[.17,.055,.061,.006],[.188,.059,.068,.008],[.211,.056,.063,.010],[.215,.049,.058,.010]],toe);
    for(let j=0;j<20;j++){
      const welt=a=>[.068*Math.sin(a)-side*.006,.05,-.071+.139*Math.cos(a)];
      a.stitch(belt,welt(j*tau/20),welt((j+1)*tau/20),.0025);
    }
    for(let j=0;j<6;j++)for(const s of [-1,1])a.add(bevel,sole,s*.049,.009,.038-j*.043,.042,.017,.030);
    for(let j=0;j<6;j++){
      const z=-.038-j*.019,y=.169-j*.016,w=.034-j*.0007;
      for(const s of [-1,1]){
        a.add(cyl,metal,s*w,y-.005,z,.007,.007,.007);
        if(j<5)a.stitch(seam,[s*w,y,z],[-s*(w-.002),y-.016,z-.019],.00265);
      }
    }
    const tie=(s)=>[[-s*.013,.172,-.046],[s*.037,.186,-.023],[s*.061,.174,-.042],[s*.022,.171,-.051]];
    for(const s of [-1,1]){const t=tie(s);for(let j=1;j<t.length;j++)a.stitch(seam,t[j-1],t[j],.0028);}
    for(const s of [-1,1])a.stitch(seam,[s*.059,.044,-.168],[s*.062,.047,-.089],.0022);
    a.finish();return root;
  }
  const n=36;
  const legs=[-1,1].map(side=>{
    const geo=new T.BufferGeometry(),uv=[],idx=[],pattern=[],colors=[],positions=new Float32Array(legsProfile.length*(n+1)*3);
    for(let r=0;r<legsProfile.length;r++)for(let i=0;i<=n;i++){
      const [t,w,d]=legsProfile[r],ph=i*tau/n,dx=Math.sin(ph),dz=-Math.cos(ph);
      const front=Math.max(0,-dz),outside=Math.max(0,side*dx),knee=Math.exp(-((t-.52)**2)/.012);
      const bellows=Math.exp(-((t-.42)**2)/.0019),cuff=Math.exp(-((t-.84)**2)/.005);
      const diagonal=t*99+dx*3.1*side+dz*1.6,crease=Math.sin(diagonal)+.44*Math.sin(t*155+dz*4);
      const fold=crease*(.0017+cuff*.005+bellows*.003+knee*.004*(1-front));
      const pocket=outside**4*T.MathUtils.smoothstep(t,.12,.17)*(1-T.MathUtils.smoothstep(t,.32,.38));
      const flap=Math.exp(-((t-.184)**2)/.00048)*pocket;
      const shade=.91+.08*dx*side+.07*crease-.31*flap-.14*pocket-.15*knee*(1-front);
      colors.push(shade,shade,shade);
      pattern.push([dx*(w+fold+.023*pocket+.011*flap),dz*(d+fold+.025*knee*front**2),dz*bellows*front*.004*Math.sin(t*244)]);
      uv.push(i/n,1-t);
      if(!r&&i>1)idx.push(0,i,i-1);
      if(r&&i){const t=r*(n+1)+i,b=t-n-1;idx.push(b-1,b,t,b-1,t,t-1);}
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
    const o=new T.Mesh(geo,pants);o.frustumCulled=false;body.add(o);
    return {side,geo,pattern,positions,boot:boot(side)};
  });
  let layer=0,lastStep=NaN,lastMoving=0,lastRunning=0,lastStrafe=0,lastLand=0,lastGrounded=true,lastCrouch=0;
  function update({step,moving,running,strafe,grounded,landing,pitch,crouch=0}){
    const before=body.visible;body.visible=pitch<-.52;
    if(!body.visible)return before;
    if(before&&Math.abs(step-lastStep)<.0003&&Math.abs(moving-lastMoving)<.0005&&Math.abs(running-lastRunning)<.001&&
      Math.abs(strafe-lastStrafe)<.001&&Math.abs(landing-lastLand)<.0005&&grounded===lastGrounded&&Math.abs(crouch-lastCrouch)<.0005)return false;
    lastStep=step;lastMoving=moving;lastRunning=running;lastStrafe=strafe;lastLand=landing;lastGrounded=grounded;lastCrouch=crouch;
    trunk.position.set(.009*moving*Math.sin(step),-.45*crouch-.029*landing,.056+.115*crouch);
    trunk.rotation.y=.048*moving*Math.cos(step);
    for(const l of legs){
      const a=step+(l.side<0?0:pi),stride=Math.cos(a)*moving,heel=Math.max(0,Math.sin(a))*moving,
        climb=heel*(.102+running*.046),air=grounded?0:1,x=l.side*.112,
        hip=[x,.949-landing*.029-crouch*.45,.087+crouch*.12],
        knee=[x+l.side*(.018+.046*crouch)+strafe*.024,.509+climb*.52+air*.053-crouch*.232,-.116-stride*.105-air*.09-crouch*.168],
        ankle=[x+l.side*.033+strafe*.051,.134+climb+air*.035,-.218-stride*(.197+running*.077)+air*.025+crouch*.117];
      for(let i=0;i<legsProfile.length;i++){
        const t=legsProfile[i][0],u=t/.52,v=(t-.52)/.48;
        // Smooth both the path and its cross-section through the bent knee.
        const mix=T.MathUtils.smoothstep(t,.42,.62);
        const center=k=>(hip[k]+(knee[k]-hip[k])*u)*(1-mix)+(knee[k]+(ankle[k]-knee[k])*v)*mix;
        const cx=center(0),cy=center(1),cz=center(2);
        const tilt=Math.atan2((hip[2]-knee[2])*(1-mix)+(knee[2]-ankle[2])*mix,
          (hip[1]-knee[1])*(1-mix)+(knee[1]-ankle[1])*mix);
        const sn=Math.sin(tilt),cs=Math.cos(tilt);
        for(let j=0;j<=n;j++){
          const idx=i*(n+1)+j,pos=idx*3,[x,z,ridge]=l.pattern[idx];
          const depth=z+ridge*(1+crouch+heel);
          l.positions[pos]=cx+x;l.positions[pos+1]=cy-depth*sn;l.positions[pos+2]=cz+depth*cs;
        }
      }
      l.geo.attributes.position.needsUpdate=true;l.geo.computeVertexNormals();
      const normals=l.geo.attributes.normal;
      for(let i=0;i<legsProfile.length;i++){
        const a=i*(n+1),b=a+n;
        p.fromBufferAttribute(normals,a).add(S.fromBufferAttribute(normals,b)).normalize();
        normals.setXYZ(a,p.x,p.y,p.z);normals.setXYZ(b,p.x,p.y,p.z);
      }
      l.boot.position.set(ankle[0],ankle[1]-.132,ankle[2]);
      l.boot.rotation.set(-heel*.153+stride*.086,l.side*-.077+strafe*.085,0);
    }
    return true;
  }
  return {update,layer(n){if(n!==layer){layer=n;body.traverse(o=>o.layers.set(n));}}};
}
