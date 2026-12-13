import {randomSource} from './surface-detail.js';

// Work in the same metre-scale bind space as the relative expression targets.
// Keep UVs, morph buffers, skin weights and indices shared with the GLB.
function surface(T,base){
  const g=new T.BufferGeometry();
  g.setIndex(base.index);
  for(const [name,attr] of Object.entries(base.attributes))
    g.setAttribute(name,name==='position'||name==='normal'?attr.clone():attr);
  g.morphAttributes=base.morphAttributes;g.morphTargetsRelative=base.morphTargetsRelative;
  return g;
}

const bell=x=>Math.exp(-x*x);
const fingers=['index','middle','ring','pinky','thumb'];

// Pack hand relief, blood flow, nail bed and superficial veins into one
// normalized attribute. It stays registered as the individual fingers bend.
const handMaps=new WeakMap();
function hands(T,mesh,rest,bones){
  const base=mesh.geometry;
  if(handMaps.has(base))return handMaps.get(base);
  const {position:p,skinIndex,normal}=base.attributes,sm=T.MathUtils.smoothstep;
  const data=new T.Uint8BufferAttribute(new Uint8Array(4*p.count),4,true);
  const v=new T.Vector3(),n=new T.Vector3(),q=new T.Vector3();
  for(let i=0;i<p.count;i++)data.setX(i,.5);
  for(const [side,sign] of [['l',1],['r',-1]]){
    const at=part=>rest.get(part+'_'+side).at,origin=at('hand');
    const long=at('middle_01').clone().sub(origin).normalize();
    const back=long.clone().cross(at('index_01').clone().sub(at('pinky_01'))).normalize().multiplyScalar(-sign);
    const across=long.clone().cross(back).multiplyScalar(sign);
    const byBone=new Map();
    const joints=[];
    for(const finger of fingers){
      const ids=[1,2,3].map(k=>finger+'_0'+k);
      for(const [i,id] of ids.entries()){
        const center=at(id),start=at(i?ids[i-1]:'hand');
        const axis=center.clone().sub(start).normalize();
        const nailSide=finger==='thumb'?across:back;
        const wide=axis.clone().cross(nailSide).normalize();
        const top=wide.clone().cross(axis).normalize();
        const joint={axis,center,top,wide,index:i,thumb:finger==='thumb',small:finger==='pinky'};
        joints.push(joint);byBone.set(mesh.skeleton.bones.indexOf(bones.get(id+'_'+side)),joint);
      }
    }
    const palmLength=at('middle_01').distanceTo(origin);
    for(let i=0;i<p.count;i++){
      if(sign*p.getX(i)<sign*origin.x-.079)continue;
      v.fromBufferAttribute(p,i);q.subVectors(v,origin);
      const u=q.dot(across)/palmLength,t=q.dot(long)/palmLength;
      if(t<-.5||t>2.25)continue;
      n.fromBufferAttribute(normal,i);
      const dorsal=sm(n.dot(back),-.18,.58),palm=1-dorsal;
      let red=0,relief=0,nail=0;
      for(const j of joints){
        q.subVectors(v,j.center);
        const d=q.lengthSq();
        if(d>.0018)continue;
        const joint=Math.exp(-d/(j.index?.000189:.0004));
        red+=joint*(j.index?.63:.94);
        const along=q.dot(j.axis),groove=bell(along/.0026)+.42*bell((along-.004)/.0021);
        relief+=joint*(.125*dorsal-groove*(.29+.17*palm));
      }
      const digit=byBone.get(skinIndex.getX(i));
      if(digit?.index===2){
        q.subVectors(v,digit.center);
        const scale=palmLength/.114*(digit.small?.82:digit.thumb?1.12:1);
        const x=q.dot(digit.wide)/scale,y=q.dot(digit.axis)/scale;
        const shape=Math.pow(x/.0066,4)+Math.pow((y-.017)/.009,4);
        nail=(1-sm(shape,.55,2.4))*sm(n.dot(digit.top),.20,.79);
        red+=sm(y,.008,.024)*.66;
      }
      const fade=sm(t,-.46,.06)*(1-sm(t,.71,1.08));
      const cord=sinCurve(u-.027*Math.sin(t*7.4)+.034*t,t);
      const crease=bell((t-.72-.34*u+.71*u*u)/.027)+.63*bell((t-.55+.39*u+.29*u*u)/.035)
        +.83*bell((u-.35+.43*bell((t-.35)/.31))/.027);
      const vein=fade*dorsal*cord;
      relief+=fade*(.065*dorsal*Math.cos(u*34.+t*1.7)-.32*palm*crease)+vein*.054;
      data.setXYZW(i,Math.max(0,Math.min(1,.5+relief)),Math.min(1,red),nail,Math.min(1,vein));
    }
  }
  handMaps.set(base,data);return data;
}
function sinCurve(x,t){
  return bell((x-.10)/.026)+.82*bell((x+.17-.056*t)/.022)+.8*bell((x+.19-.62*t)/.021)*bell((t-.26)/.22);
}

export function sculptFace(T,skin,rest,bones,seed,hairline){
  const g=surface(T,skin.geometry),p=g.attributes.position;
  const hand=hands(T,skin,rest,bones).clone();
  g.setAttribute('handDetail',hand);
  const eye=rest.get('eye_l').at,sm=T.MathUtils.smoothstep,random=randomSource(seed*5489);
  const vary=()=>random()*2-1;
  const jaw=vary(),chin=vary(),length=vary(),cheek=vary(),width=vary(),nose=vary(),tip=vary();
  const lip=vary(),mouth=vary(),slope=vary(),asym=vary(),nostril=vary();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=y-eye.y,d=z-eye.z,a=Math.abs(x);
    if(hairline&&h>-.018&&d>-.082&&a<.082){
      let nearest=.0025;
      for(const root of hairline){
        const dist=(x-root.x)**2+(y-root.y)**2+(z-root.z)**2;
        if(dist<nearest)nearest=dist;
      }
      const shade=.48*Math.exp(-nearest/.00024)+.14*Math.exp(-nearest/.00066);
      hand.setX(i,Math.max(.044,.5-shade));
    }
    if(h<-.14||h>.026||d<-.071||a>.082)continue;
    const mask=sm(d,-.071,-.014)*sm(h,-.14,-.095)*(1-sm(h,-.018,.015))*(1-sm(a,.062,.082));
    const lower=1-sm(h,-.093,-.035),chinMask=bell((h+.103)/.022)*bell(x/.031);
    const malar=bell((h+.034)/.017)*bell((a-.049)/.025);
    const noseMask=bell((h+.036)/.016)*bell(x/.015);
    const bridge=bell(x/.008)*bell((h+.018)/.028);
    const mouthMask=bell((h+.069)/.015)*bell(x/.031);
    const dx=x*(jaw*.139*lower+malar*.094*width+.19*mouth*mouthMask+.234*nostril*noseMask)+asym*(.0028*noseMask+.0015*lower);
    const dy=.008*length*lower+.0038*tip*noseMask+.0038*slope*mouthMask*sm(a,.009,.025)+asym*x*.032*lower;
    const dz=.006*cheek*malar+.0068*chin*chinMask+.004*lip*mouthMask+.0058*nose*noseMask+.004*tip*bridge;
    p.setXYZ(i,x+dx*mask,y+dy*mask,z+dz*mask);
  }
  // Soften the low-poly outline under the chin without changing the eyelids
  // or altering the joint seams at the neck and wrists.
  const sums=new Float32Array(p.count*4),index=g.index.array;
  for(let j=0;j<index.length;j+=3)for(let k=0;k<3;k++){
    const i=index[j+k],v=index[j+(k+1)%3];
    if(p.getY(i)>eye.y-.042||p.getY(i)<eye.y-.13)continue;
    sums[4*i]+=p.getX(v);sums[4*i+1]+=p.getY(v);sums[4*i+2]+=p.getZ(v);sums[4*i+3]++;
  }
  for(let i=0;i<p.count;i++){
    const count=sums[4*i+3];if(!count)continue;
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const blend=.38*sm(z,eye.z-.055,eye.z-.01)*(1-sm(y,eye.y-.092,eye.y-.048))
      *sm(y,eye.y-.13,eye.y-.114)*sm(Math.abs(x),.019,.035);
    p.setXYZ(i,x+(sums[4*i]/count-x)*blend,y+(sums[4*i+1]/count-y)*blend,z+(sums[4*i+2]/count-z)*blend);
  }
  // Keep the baked split normals along the UV seams and around the moving
  // eyelids. Only the sculpted features need a new shading normal.
  g.computeVertexNormals();
  const baseNormal=skin.geometry.attributes.normal,out=g.attributes.normal;
  const normal=new T.Vector3(),changed=new T.Vector3();
  for(let i=0;i<p.count;i++){
    const blend=.68*sm(p.getZ(i),eye.z-.057,eye.z)*sm(eye.y-p.getY(i),.013,.028);
    normal.fromBufferAttribute(baseNormal,i).lerp(changed.fromBufferAttribute(out,i),blend).normalize();
    out.setXYZ(i,normal.x,normal.y,normal.z);
  }
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}
