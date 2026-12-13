import {windShader,rain,air} from './climate.js';
import {randomSource, repeatSet} from './surface-detail.js';
import {UPPER_ENTRY} from './palace-openings.js';
import {plantParkTurf} from './park-turf.js';

const TAU=Math.PI*2,CELL=32;
function put(bins,x,z,record,size=CELL){
  const i=Math.floor(x/size),j=Math.floor(z/size),key=i+':'+j;
  if(!bins.has(key))bins.set(key,{x:(i+.5)*size,z:(j+.5)*size,records:[]});
  bins.get(key).records.push(record);
}

// One texture with four independent sprays and padded transparent borders.
function leafAtlas(T){
  const size=1024,tile=size/2,canvas=document.createElement('canvas'),rng=randomSource(18377);
  canvas.width=canvas.height=size;const c=canvas.getContext('2d');
  for(let variant=0;variant<4;variant++){
    const oak=variant<2,thin=variant%2===0;
    c.save();c.translate((variant%2)*tile,Math.floor(variant/2)*tile);
    c.beginPath();c.rect(12,12,tile-24,tile-24);c.clip();
    const stems=thin?8:14;
    for(let k=0;k<stems;k++){
      const a=(k/(stems-1)-.5)*3.68+(rng()-.5)*.49,
        x=251+(rng()-.5)*(thin?145:235),y=323+(rng()-.5)*(thin?136:233),len=114+rng()*128;
      const ux=Math.sin(a),uy=-Math.cos(a),bow=thin?13:20;
      c.strokeStyle=oak?'#64523b':'#777451';c.lineWidth=thin?1.35:1.9;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+ux*len*.50+uy*bow,y+uy*len*.50-ux*bow,x+ux*len,y+uy*len);c.stroke();
      for(let j=0;j<(thin?10:13);j++){
        const t=.17+j*(thin?.078:.063),side=j%2?-1:1;
        const stalk=2*bow*t*(1-t)+side*3.6;
        c.save();c.translate(x+ux*len*t+uy*stalk,y+uy*len*t-ux*stalk);
        c.rotate(a+side*(.52+rng()*1.02));
        const l=(24+rng()*41)*(1.16-t*.36),h=l*(oak?.31:.34),hue=(oak?72:82)+rng()*28,
          sat=28+rng()*22,lum=28+t*9+rng()*17;
        const tone=c.createLinearGradient(-h,0,h,-l*.74);
        tone.addColorStop(0,'hsl('+hue+' '+sat+'% '+(lum*.71)+'%)');
        tone.addColorStop(.46,'hsl('+hue+' '+sat+'% '+(lum*1.11)+'%)');
        tone.addColorStop(.63,'hsl('+(hue+3)+' '+sat+'% '+(lum*.93)+'%)');
        tone.addColorStop(1,'hsl('+(hue+7)+' '+sat+'% '+(lum*.96)+'%)');c.fillStyle=tone;
        c.beginPath();c.moveTo(0,0);
        if(oak){
          for(let s=1;s<=12;s++){
            const q=s/12,b=Math.pow(Math.sin(q*Math.PI),.68)*(s%2?.70:1);c.lineTo(-h*b,-l*q);
          }
          for(let s=11;s>0;s--){
            const q=s/12,b=Math.pow(Math.sin(q*Math.PI),.68)*(s%2?.71:1);c.lineTo(h*b,-l*q);
          }
        }else{
          c.bezierCurveTo(-h*.23,l*.15,-h*1.61,-l*.44,0,-l);
          c.bezierCurveTo(h*1.43,-l*.47,h*.39,l*.13,0,0);
        }
        c.closePath();c.fill();
        // Catch light along one edge and shade the opposite fold.
        c.save();c.clip();c.strokeStyle='rgba(232,227,155,.36)';c.lineWidth=2.2;
        c.beginPath();c.moveTo(-h*.91,-l*.40);c.quadraticCurveTo(-h*.74,-l*.76,0,-l);c.stroke();
        c.restore();c.save();c.clip();c.strokeStyle='rgba(38,59,19,.22)';c.lineWidth=1.7;c.stroke();c.restore();
        c.strokeStyle='rgba(213,214,155,.38)';c.lineWidth=.85;
        c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(-h*.095,-l*.52,0,-l*.92);
        for(let v=1;v<=3;v++){
          const y=-l*(.13+v*.15),w=h*(.78-v*.09);
          c.moveTo(-w,y-l*.17);c.lineTo(-h*.04,y);c.lineTo(w,y-l*.17);
        }c.stroke();c.restore();
      }
    }
    c.restore();
  }
  const {data}=c.getImageData(0,0,size,size);
  for(let i=0;i<data.length;i+=4)if(!data[i+3]){
    data[i]=92;data[i+1]=114;data[i+2]=52;
  }
  const tex=new T.DataTexture(new Uint8Array(data),size,size);
  tex.flipY=true;tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
const buffers=()=>({p:[],n:[],u:[],c:[],idx:[]});
function geometry(T,{p,n,u,c,idx}){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  if(n.length)g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  if(u.length)g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  if(idx.length)g.setIndex(idx);
  if(!n.length)g.computeVertexNormals();
  return g;
}
function treeVariant(T,variant,hero,lite=false){
  const oak=hero?!['spire','court'].includes(hero):variant<3,rng=randomSource(6132+variant*10489+(lite?111728:0)),V=(x,y,z)=>new T.Vector3(x,y,z);
  const bark=buffers(),coarse=buffers(),middle=buffers(),detail=buffers(),twigs=buffers();
  function branch(a,b,r0,r1,sides,part=bark){
    const axis=b.clone().sub(a),length=axis.length();axis.normalize();
    const u=V(0,0,0).crossVectors(axis,Math.abs(axis.y)>.9?V(1,0,0):V(0,1,0)).normalize(),
      v=V(0,0,0).crossVectors(u,axis),offset=part.p.length/3;
    for(let k=0;k<2;k++)for(let j=0;j<=sides;j++){
      const t=j/sides*TAU,radial=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));
      const flare=Math.max(0,1-(k?b:a).y/3.2);
      const r=(k?r1:r0)*(1+.075*Math.cos(t*3+variant)+flare*.145*Math.cos(5*t+variant)
        +.038*Math.sin(7*t+variant*3+a.y*.45));
      part.p.push(...(k?b:a).clone().addScaledVector(radial,r));
      part.n.push(...radial.addScaledVector(axis,(r0-r1)/length).normalize());
      part.u.push(j/sides*(r0>.30?2:1),(k*length+a.y)/1.97);
      const tint=(.81+.19*(.5+.5*Math.cos(t+variant)))*(1-.29*flare);
      part.c.push(tint,tint,tint);
    }
    for(let j=0;j<sides;j++){
      const i=offset+j,u=i+sides+1;part.idx.push(i,u,u+1,i,u+1,i+1);
    }
  }
  function spray(part,origin,size,a,shade,tile){
    const tilt=(rng()-.56)*2.5;
    const u=V(Math.cos(a),0,Math.sin(a)),v=V(Math.sin(a)*Math.sin(tilt),Math.cos(tilt),-Math.cos(a)*Math.sin(tilt));
    const raw=u.clone().cross(v);
    const normal=raw.clone().multiplyScalar(.46).add(V(origin.x*.079,.59,origin.z*.079)).normalize();
    const i=part.p.length/3,x=(tile%2)*.5,y=(1-Math.floor(tile/2))*.5,pad=.009;
    const uv=[[x+pad,y+pad],[x+.5-pad,y+pad],[x+.5-pad,y+.5-pad],[x+pad,y+.5-pad]];
    const folded=part===detail||(part===middle&&size>2.08);
    const knots=folded?[[-1,-1],[0,-1],[1,-1],[-1,1],[0,1],[1,1]]:[[-1,-1],[1,-1],[1,1],[-1,1]];
    // Baked inner shade + crown rim. No new lights or per-frame colour work.
    const edge=T.MathUtils.smoothstep(Math.hypot(origin.x,origin.z),1.15,5.55);
    const crown=T.MathUtils.smoothstep(origin.y,h*.46,h*.99);
    const sideLight=(.5+.5*Math.cos(Math.atan2(origin.z,origin.x)-2.28))*(.30+.70*edge);
    const lift=.35+.44*edge+.29*crown+.13*sideLight,young=.36*edge+.43*crown+.21*sideLight;
    for(const [a,b] of knots){
      const bend=folded&&a===0?.108*size:0;
      part.p.push(...origin.clone().addScaledVector(u,a*size*.5).addScaledVector(v,b*size*.5).addScaledVector(raw,bend));
      part.n.push(...normal.clone().addScaledVector(u,-a*.26).normalize());
      part.u.push(uv[0][0]+(uv[1][0]-uv[0][0])*(a*.5+.5),uv[0][1]+(uv[2][1]-uv[0][1])*(b*.5+.5));
      const light=shade*lift*(.87+.15*(b*.5+.5)+(folded&&a===0?.048:0));
      part.c.push(light*((oak?.86:.77)+.31*young),light*(.95+.10*young),light*((oak?1.13:1.22)-.29*young));
    }
    if(folded)part.idx.push(i,i+1,i+4,i,i+4,i+3,i+1,i+2,i+5,i+1,i+5,i+4);
    else part.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  const h=oak?14.1:16.8,root=(oak?.55:.43)*(hero?1.18:1),phase=rng()*TAU;
  // A low sweep followed by a counter-bend, preserving the climbable tree.
  const bow=t=>hero==='court'?0:Math.sin(t*5.7)*(.29+.27*Math.cos(phase+t*6.));
  const at=t=>V(bow(t)*Math.cos(phase)+Math.sin(phase+t*2)*t*.91+(hero==='sweep'?2.32:hero==='fork'?-1.37:hero==='bank'?-2.87:hero==='court'?1.04:.26)*t*Math.abs(t),
    -.18+h*t,Math.cos(phase+t*2)*t*.66+bow(t)*Math.sin(phase));
  if(hero==='court'){
    // The accessible knot and its hollow use this exact trunk profile.
    const rads=[root*1.28,root*.77,root*.60,root*.44,root*.29,root*.17,.035];
    for(let j=0;j<6;j++)branch(at(j/6-.006),at((j+1)/6+.007),rads[j],rads[j+1],j<2?22:13);
  }else{
    // One skin across the bends. Neighbouring sections share rings, including
    // their normals, grain and vertex colours, right up to the crown.
    const profile=[[-.006,1.42],[.045,.99],[.12,.808],[.245,.72],[.39,.556],[.51,.446],
      [.66,.317],[.813,.202],[1.007,.064]];
    const sides=lite?7:hero?18:12;
    for(let i=0;i<profile.length;i++){
      const [t,width]=profile[i],center=at(t),flare=Math.max(0,1-t*6.4);
      const axis=at(t+.022).sub(at(t-.022)).normalize();
      for(let j=0;j<=sides;j++){
        const a=j*TAU/sides+phase+t*.48,flute=Math.cos(5*a+phase+t*2);
        const radial=V(Math.sin(a),0,-Math.cos(a));
        const radius=root*width*(1+.064*Math.sin(a*3+variant)+(.028+.15*flare)*flute);
        const point=center.clone().addScaledVector(radial,radius);
        const n=radial.addScaledVector(axis,-radial.dot(axis)+.047+flare*.27).normalize();
        const value=(.88+.09*Math.sin(a+variant))*(1-.35*flare)*(.95+.06*flute);
        bark.p.push(...point);bark.n.push(...n);bark.c.push(value,value,value);
        bark.u.push(2*j/sides,point.y/2.09);
        if(i>0&&j<sides){
          const q=i*(sides+1)+j,b=q-sides-1;
          bark.idx.push(b,q,q+1,b,q+1,b+1);
        }
      }
    }
  }
  // Tapered runners fork at the soil line. No new materials or draw calls.
  if(!lite)for(let i=0;i<7;i++){
    const a=phase+i*2.3999,span=root*(1.71+.53*Math.cos(i*13.4));
    const fork=V(span*Math.sin(a),.017,span*Math.cos(a));
    const base=V(.51*root*Math.sin(a),.30+.09*Math.sin(i),.51*root*Math.cos(a));
    branch(fork,base,.049,root*.295,7);
    for(const side of [-1,1]){
      const end=fork.clone().add(V(.52*Math.sin(a+side*.49),-.079,.42*Math.cos(a+side*.49)));
      branch(end,fork,.008,.047,5);
    }
  }
  for(let j=0;j<(hero?8:lite?4:6);j++){
    const a=phase+j*(hero?2.39:TAU/6)+(rng()-.5)*.51,d=root*(1.25+rng()*(hero?1.94:1.2));
    const x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(hero){
      const p=V(x*.51-z*.14,.107,z*.58+x*.12),q=V(x*.20,.35,z*.19);
      branch(V(x,-.069,z),p,.027,root*.15,7);
      branch(p,q,root*.16,root*.249,8);branch(q,V(0,.63+rng()*.54,0),root*.251,root*.326,9);
    }else{
      const foot=V(x*.58-z*.09,.065,z*.58+x*.09),join=at((.87+rng()*.35)/h);
      join.x+=x*.13;join.z+=z*.13;
      branch(V(x,-.067,z),foot,.025,root*.235,5);
      branch(foot,join,root*.24,root*.56,lite?5:7);
    }
  }
  if(lite){
    for(let t=0;t<5;t++){
      const count=[4,6,7,6,4][t],r0=(oak?5.94:4.56)*Math.sin((.18+t*.176)*Math.PI)**.63;
      for(let j=0;j<count;j++){
        const a=j*TAU/count+t*2.37+phase+(rng()-.5)*.72,r=r0*(.78+rng()*.39);
        const A=at(.335+t*.12+.047*Math.sin(phase+j*4.28+t*3.1)),c=V(Math.cos(a),0,Math.sin(a));
        const bend=.39*Math.sin(phase+2.7*j+t);
        const B=c.clone().multiplyScalar(r*.55).add(V(A.x*.76+bend*c.z,A.y+1.04+bend,A.z*.76-bend*c.x));
        const C=c.clone().multiplyScalar(r).add(V(A.x*.57,A.y+2.69+rng()*1.1,A.z*.55));
        const mass=B.clone().lerp(C,.69);
        branch(A,B,root*(.29-t*.031),root*.086,5);branch(B,C,root*.086,.015,5);
        const base=oak?0:2,wide=3.15+rng()*1.38;
        for(let k=0;k<3;k++){
          const q=mass.clone().add(V((rng()-.5)*.92,(rng()-.5)*1.04,(rng()-.5)*.93));
          spray(coarse,q,wide*(1-k*.076),a+k*1.34,.83+rng()*.24,base+(k%2?0:1));
        }
        spray(middle,C.clone().addScaledVector(c,.51),1.80+rng()*.84,a+1.42,.91+rng()*.19,base);
      }
    }
    return [bark,coarse,middle,detail,twigs].map(b=>geometry(T,b));
  }
  const tiers=oak?5:6;
  for(let tier=0;tier<tiers;tier++){
    const t=tier/(tiers-1),count=tier===tiers-1?3:oak?5:4;
    const rC=(oak?6.1:4.5)*Math.pow(Math.sin((t*.79+.13)*Math.PI),oak?.53:.78);
    for(let j=0;j<count;j++){
      const start=at(.31+t*.50+(rng()-.5)*.178+.035*Math.sin(phase*2+3.1*j+tier));
      const a=phase+j*TAU/count+tier*1.29+(rng()-.5)*1.02;
      const reach=hero==='sweep'?1+.34*Math.cos(a):hero==='spire'?.82:hero==='fork'?1+.21*Math.cos(a*2+.6):
        hero==='bank'?1.15+.29*Math.cos(a-.71):hero==='court'?.93+.26*Math.cos(a+1.26):1;
      const lobe=1+.14*Math.cos(a*3+phase+t*.65)+.093*Math.sin(2*a-tier*.72);
      const r=rC*(.58+rng()*.52)*reach*lobe;
      const crotch=a+.33*Math.sin(j*3.75+tier+phase);
      const elbow=V(start.x+Math.cos(crotch)*r*.45,start.y+.14+rng()*1.23,start.z+Math.sin(crotch)*r*.45);
      const rise=hero==='spire'?2.45:hero==='fork'&&tier>1?2.01:hero==='bank'?.67:1.18;
      const tip=V(Math.cos(a)*r+start.x*.6,start.y+rise+rng()*1.75,Math.sin(a)*r),thick=root*(.37-.22*t)*(.81+rng()*.4);
      const k=elbow.clone().lerp(tip,.49).add(V(.32*Math.sin(a),-.39+.74*rng(),-.33*Math.cos(a)));
      if(tier<2){
        // Give the large lower limbs a raised collar and a sag before the tip.
        const crook=start.clone().lerp(elbow,.44);
        crook.x+=.145*Math.sin(a);crook.z-=.145*Math.cos(a);
        crook.y+=.21*Math.sin(a*3)+.075;
        branch(start,crook,thick*1.14,thick*.79,7);
        branch(crook,elbow,thick*.81,thick*.57,6);
      }else branch(start,elbow,thick,thick*.57,6);
      branch(elbow,k,thick*.57,thick*.34,6);branch(k,tip,thick*.34,.022,5);
      for(let b=0;b<3;b++){
        const d=(b===1?-1:1)*(.40+rng()*.59),pos=b===2?k.clone().lerp(tip,.29):elbow.clone().lerp(k,b*.71);
        const q=pos.clone().add(V(Math.cos(a+d)*(1.13+rng()*1.25),.43+rng()*.95,Math.sin(a+d)*(1.13+rng()*1.25)));
        branch(pos,q,thick*.27,.011,5,twigs);
        if(hero||b===0){
          const fork=q.clone().lerp(pos,.34);
          for(const side of [-1,1]){
            const end=q.clone().add(V(.57*Math.cos(a+d+side*.86),.27+.16*side,.61*Math.sin(a+d+side*.86)));
            branch(fork,end,.021,.006,4,twigs);
          }
        }
        for(let g=0;g<4;g++){
          const silhouette=(g===0||g===1&&b===2);
          const mass=q.clone().add(V((rng()-.5)*1.90,(rng()-.47)*1.90,(rng()-.5)*1.90));
          if(g===0)mass.lerp(elbow,.36);
          else if(g===1)mass.lerp(tip,.18);
          spray(silhouette?coarse:middle,mass,
            (silhouette?2.62:1.69)+rng()*.87,a+g*1.90,.77+rng()*.39,(oak?0:2)+((g===0||g===2)?1:0));
        }
        for(let g=0;g<2;g++)spray(detail,q.clone().add(V((rng()-.5)*1.76,(rng()-.45)*1.54,(rng()-.5)*1.76)),
          .79+rng()*.87,a+g*1.95,.80+rng()*.36,(oak?0:2)+(g%2));
      }
      for(let k=0;k<4;k++)spray(k<2?coarse:middle,tip.clone().add(V((rng()-.5)*1.85,(rng()-.5)*1.7,(rng()-.5)*1.85)),
        (k<2?2.65:1.64)+rng()*.79,a+k*1.61,.86+rng()*.34,(oak?0:2)+(k%2));
    }
  }
  for(let i=0;i<16;i++){
    const a=i*2.399,r=1.05+rng()*.76;
    spray(i%2?middle:coarse,V(Math.cos(a)*r,h+(.3-rng())*1.54,Math.sin(a)*r),1.74+rng()*.86,a,.90+rng()*.25,oak?1:3);
  }
  return [bark,coarse,middle,detail,twigs].map(b=>geometry(T,b));
}
function batch(T,parent,list,g,mat,name,cast=false){
  const mesh=new T.InstancedMesh(g,mat,list.length),o=new T.Object3D();
  list.forEach(({x,y,z,sx,sy,sz,yaw,tint},i)=>{
    o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=yaw;
    o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(tint)mesh.setColorAt(i,tint);
  });
  mesh.userData.fixedInstances=mesh.userData.plantTile=true;
  if(mat.userData.fadeEnd){
    mesh.userData.fadeEnd=mat.userData.fadeEnd;
    mesh.userData.roots=list.map(({x,z})=>({x,z}));
  }
  mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);
  return mesh;
}
function fade(material,near,far){
  material.userData.fadeEnd=far;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float erlDetail;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 place = (modelMatrix * instanceMatrix * vec4(0,0,0,1)).xyz;
        erlDetail = 1.0 - smoothstep(${near.toFixed(1)},${far.toFixed(1)},distance(cameraPosition.xz,place.xz));
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float erlDetail;')
      .replace('#include <alphatest_fragment>','diffuseColor.a *= erlDetail;\n#include <alphatest_fragment>');
  };
  material.customProgramCacheKey=()=> 'erl-fade-leaf-'+near+'-'+far;
}
function airyLeaf(T,material,sway){
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
    prior(shader);
    windShader(shader);
    shader.uniforms.erlCanopyTime=sway;
    shader.uniforms.rainShade=rain;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float erlCanopyTime;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 erlSeed=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        float twig=dot(position,vec3(.39,.38,.53));
        float fern=sin(dot(erlSeed.xz,vec2(.31,.19))+erlCanopyTime*1.24+twig);
        float trunk=.117+.883*smoothstep(2.4,15.5,position.y);
        float gust=parkWind(erlSeed.xz+position.xz*.26);
        float wind=(1.-smoothstep(1420.,7700.,dot(cameraPosition.xz-erlSeed.xz,cameraPosition.xz-erlSeed.xz)))*trunk;
        transformed.x+=(fern*.067+gust*.147)*wind;
        transformed.y+=cos(twig*2.37-airTime*2.9)*.036*wind;
        transformed.z-=gust*.063*wind;
        transformed.z+=cos(twig*.81+erlCanopyTime*1.09+erlSeed.x*.21)*wind*.10;
      `);
    shader.fragmentShader=shader.fragmentShader
      // Cards represent leaf clusters. Their normals describe the curved canopy
      // on both sides, so the back of a card must not face straight down.
      .replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))
      .replace('#include <common>','#include <common>\nuniform float rainShade;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=mix(vec3(1.02,1.015,.979),vec3(.72,.814,.759),rainShade);
      `).replace('#include <lights_lambert_pars_fragment>',
      T.ShaderChunk.lights_lambert_pars_fragment.replace(
        'vec3 irradiance = dotNL * directLight.color;',
        `float pass = max(0.0,-dot(geometryNormal,directLight.direction));
        float transmission=pow(max(0.,dot(-geometryViewDir,directLight.direction)),6.);
        vec3 irradiance=(vec3(dotNL)+pass*vec3(.41,.44,.19)
          +transmission*(.13+.49*pass)*vec3(1.35,1.04,.34))*directLight.color;`
      ));
  };
  material.customProgramCacheKey=()=>key+'-leaf-depth-v3';
}
function undergrowth(T){
  const dst=buffers(),r=randomSource(31855);
  for(let i=0;i<24;i++){
    const a=i*2.39996+(r()-.5)*.57,rx=Math.cos(a),rz=Math.sin(a);
    const rad=.24+r()*.57,cy=.24+(1-rad*.57)*r()*.74;
    const span=.27+r()*.36,tilt=.25+r()*.52;
    const x=rx*rad,z=rz*rad,idx=dst.p.length/3,j=i%5===0?0:1;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      dst.p.push(x+rz*u*span+rx*v*span*tilt,cy+v*span*.67,z-rx*u*span+rz*v*span*tilt);
      dst.u.push(j*.5+.012+(u*.5+.5)*.476,.512+(v*.5+.5)*.476);
      const k=.77+v*.09;dst.c.push(k*.95,k,k*.87);
      dst.n.push(rx*.36,.86,rz*.36);
    }
    dst.idx.push(idx,idx+1,idx+2,idx,idx+2,idx+3);
  }
  return geometry(T,dst);
}

function buildUpperKnot(T,group,record,trunk,wood){
  const {x,y,z,sx,sy,sz,yaw,tint}=record;
  const outward=new T.Vector3(-x,0,-47-z).normalize();
  const mat=wood.clone();mat.vertexColors=false;mat.color.copy(tint);mat.side=T.DoubleSide;
  const sample=new T.Mesh(trunk,mat);
  sample.position.set(x,y,z);sample.scale.set(sx,sy,sz);sample.rotation.y=yaw;sample.updateMatrixWorld(true);
  const origin=new T.Vector3(x,y+1.35,z).addScaledVector(outward,2.1);
  const hit=new T.Raycaster(origin,outward.clone().negate(),0,2.1).intersectObject(sample,false)[0];
  const center=hit?.point??origin.addScaledVector(outward,-2.1+.45*Math.max(sx,sz));
  const node=new T.Group();node.name='Linde · blühender Astansatz';
  node.userData.noSceneQuery=true;node.position.copy(center).addScaledVector(outward,-.020);
  node.rotation.y=Math.atan2(outward.x,outward.z);group.add(node);
  mat.color.lerp(new T.Color(0xbfb198),.16);
  const bend=(a,b,c)=>new T.Vector3(.104*a+.019*b,.139*b,.083*c*(1+.10*a-.12*b));
  const r=new T.SphereGeometry(1,18,12),uv=r.attributes.uv,pos=r.attributes.position;
  for(let j=0;j<pos.count;j++){
    const a=pos.getX(j),b=pos.getY(j),c=pos.getZ(j);
    pos.setXYZ(j,...bend(a,b,c));
    uv.setXY(j,.33+a*.033,.68+b*.075);
  }
  pos.needsUpdate=true;uv.needsUpdate=true;r.computeVertexNormals();
  const woodKnot=new T.Mesh(r,mat);woodKnot.receiveShadow=true;node.add(woodKnot);
  const seam=mat.clone();seam.color.multiplyScalar(.61);
  for(let k=0;k<2;k++){
    const points=Array.from({length:15},(_,j)=>{
      const t=1.05+k*.54+j*.26;
      const a=Math.cos(t)*(.34+k*.19)+.085,b=Math.sin(t)*(.45+k*.14);
      return bend(a,b,Math.sqrt(1-a*a-b*b)).add(new T.Vector3(0,0,.0015));
    });
    const ridge=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.0025+k*.0007,4,false),k?mat:seam);
    ridge.receiveShadow=true;node.add(ridge);
  }
  // A single, pale blossom on a curved stem; both gently catch close-range light.
  const green=new T.MeshStandardMaterial({color:0x647441,roughness:.91});
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const stem=new T.CatmullRomCurve3([V(-.025,.055,.062),V(.009,.092,.098),V(.046,.146,.123),V(.037,.193,.141)]);
  const stalk=new T.Mesh(new T.TubeGeometry(stem,12,.005,6,false),green);node.add(stalk);
  const bloom=new T.Group();bloom.name='Linde · helle Blüte';bloom.position.copy(stem.getPoint(1));bloom.rotation.set(-.18,-.26,.16);node.add(bloom);
  const unit=new T.SphereGeometry(1,12,8),pose=new T.Object3D();
  const leaflets=new T.InstancedMesh(unit,green,2);
  for(const [i,t] of [.39,.62].entries()){
    pose.position.copy(stem.getPoint(t)).add(V(i?.021:-.024,.006,.012));
    pose.rotation.set(.28,i?.42:-.36,i?-1.05:.93);pose.scale.set(.012,.028,.0046);
    pose.updateMatrix();leaflets.setMatrixAt(i,pose.matrix);
  }
  node.add(leaflets);
  const petals=new T.InstancedMesh(unit,new T.MeshStandardMaterial({color:0xffffff,roughness:.82}),5);
  for(let j=0;j<5;j++){
    const a=j*TAU/5;
    pose.position.set(-Math.sin(a)*.028,Math.cos(a)*.028,.008);
    pose.rotation.set(.23,0,a);pose.scale.set(.016,.028,.0068);
    pose.updateMatrix();petals.setMatrixAt(j,pose.matrix);
    petals.setColorAt(j,new T.Color(j%2?0xf5d9c1:0xffebc8));
  }
  const heart=new T.Mesh(unit,new T.MeshStandardMaterial({color:0xd9a450,roughness:.95}));
  heart.position.z=.014;heart.scale.set(.013,.013,.012);bloom.add(petals,heart);
}

const heroes=['sweep','spire','fork','bank','court'];
export function treePlan(T,treeSites,height){
  const rng=randomSource(42274);
  const treeBins=new Map(),roots=[];
  const tones={wine:[1.47,.40,.65],deep:[.79,.93,1.05],fresh:[1.12,1.10,.88]};
  for(const {x,z,h,species,hero,backdrop=false,infill=false,tone} of treeSites){
    const oak=species==='oak',i=infill?11+(oak?0:1):hero?6+heroes.indexOf(hero):(oak?0:3)+Math.floor(rng()*3),s=h/(oak?14.1:16.8);
    const sx=s*((infill?.93:.84)+rng()*.28),sz=s*((infill?.92:.86)+rng()*.26);
    const tint=new T.Color().setRGB(.82+rng()*.20,.85+rng()*.17,.73+rng()*.27);
    const leaf=tone?tint.clone().multiply(new T.Color().setRGB(...tones[tone])):tint;
    const record={x,y:backdrop?-.24:height(x,z),z,sx,sy:s,sz,yaw:hero?Math.PI*.17:rng()*TAU,tint,i,backdrop,infill,leaf};
    put(treeBins,x,z,record);

    if(!backdrop){
      const r=(species==='oak'?.73:.57)*Math.max(sx,sz)*(hero?1.16:1);
      roots.push({x,z,r:r+.34,collision:r});
    }
  }
  return {treeBins,roots,rng};
}

export function plantGarden(T,group,world,treeSites,coverage,height,shrubSites=[],turfBits){
  const parts=[],{treeBins,roots,rng}=treePlan(T,treeSites,height);
  for(const {x,z,collision} of roots)world.circle(x,z,collision);
  const shapes=[...Array.from({length:6},(_,i)=>treeVariant(T,i)),
    ...heroes.map((hero,i)=>treeVariant(T,6+i,hero)),treeVariant(T,1,null,true),treeVariant(T,4,null,true)];
  const leaf=new T.MeshLambertMaterial({map:leafAtlas(T),alphaTest:.30,alphaToCoverage:true,
    side:T.DoubleSide,vertexColors:true});
  const wood=new T.MeshStandardMaterial({...repeatSet(T,'bark',512),roughness:1,vertexColors:true});
  wood.normalScale.setScalar(.96);
  wood.customProgramCacheKey=()=> 'park-bark-relief-v4';
  wood.onBeforeCompile=shader=>{
    shader.uniforms.woodRain=rain;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 barkPos;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nbarkPos=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 barkPos; uniform float woodRain;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float footShade=1.-smoothstep(.0,1.86,barkPos.y);
        vec2 barkUv=vMapUv*vec2(1.63,.66)+vec2(.17,.61);
        vec3 wideBark=texture2D(map,barkUv).rgb;
        float barkPatch=smoothstep(.053,.21,wideBark.g+.035*sin(barkPos.x*17.+barkPos.y*3.));
        float moss=footShade*barkPatch*(.31+.46*smoothstep(-.4,.28,barkPos.z));
        float lichen=smoothstep(.094,.14,wideBark.g)*smoothstep(.043,.085,diffuseColor.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.235,.254,.153),lichen*.75);
        diffuseColor.rgb*=mix(vec3(.94,.94,.96),vec3(1.28,1.16,.94),barkPatch);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.094,.119,.041)*(.51+wideBark.g*3.),moss);
        diffuseColor.rgb*=(1.-.23*woodRain)*(.57+.43*smoothstep(.0,.56,barkPos.y));
      `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor-.29*woodRain,.46,.99);');
  };
  const nearLeaf=leaf.clone(),midLeaf=leaf.clone();
  fade(nearLeaf,23,43);fade(midLeaf,58,86);
  const sway=air;
  for(const m of [leaf,nearLeaf,midLeaf])airyLeaf(T,m,sway);
  for(const bin of treeBins.values())for(const record of bin.records){
    if(!record.backdrop&&record.x===UPPER_ENTRY.treeX&&record.z===UPPER_ENTRY.treeZ)
      buildUpperKnot(T,group,record,shapes[record.i][0],wood);
  }
  for(const bin of treeBins.values())for(let i=0;i<shapes.length;i++){
    const list=bin.records.filter(o=>o.i===i);if(!list.length)continue;
    const [trunk,coarse,middle,detail,twigs]=shapes[i],near=list.filter(o=>!o.backdrop);
    batch(T,group,list,trunk,wood,'Bäume · Wurzel und Astgerüst',near.length>0);
    const foliated=list.map(p=>({...p,tint:p.leaf}));
    batch(T,group,foliated,coarse,leaf,i>=11?'Waldgürtel · Kronendach':'Bäume · Kronen',near.length>0);
    if(near.length){
      const close=foliated.filter(p=>!p.backdrop);
      if(i>=11){
        parts.push({x:bin.x,z:bin.z,dist:67,fast:42,meshes:[batch(T,group,close,middle,nearLeaf,'Waldgürtel · Blattrand')]});
        continue;
      }
      parts.push({x:bin.x,z:bin.z,dist:117,fast:93,meshes:[batch(T,group,close,middle,midLeaf,'Bäume · Mittlere Kronengruppen')]});
      parts.push({x:bin.x,z:bin.z,dist:72,meshes:[
        batch(T,group,close,detail,nearLeaf,'Bäume · Nahlaub'),
        batch(T,group,near,twigs,wood,'Bäume · Seitenzweige')
      ]});
    }
  }
  if(shrubSites.length){
    const groups=new Map(),g=undergrowth(T);
    for(const [x,z,s] of shrubSites){
      const tone=.81+rng()*.19;
      put(groups,x,z,{x,y:height(x,z),z,sx:s,sy:s*(.74+rng()*.32),sz:s,yaw:rng()*TAU,
        tint:new T.Color().setRGB(tone*.95,tone,tone*.91)});
    }
    for(const bin of groups.values())parts.push({x:bin.x,z:bin.z,dist:93,meshes:[
      batch(T,group,bin.records,g,leaf,'Parkrand · lockeres Unterholz')
    ]});
  }
  const turf=coverage?plantParkTurf(T,group,coverage,height,roots,turfBits):()=>{};
  let lastX=Infinity,lastZ=Infinity,lastQuality;
  return (position,time,quality)=>{
    turf(position,quality);
    if(lastQuality===quality&&Math.abs(position.x-lastX)+Math.abs(position.z-lastZ)<.48)return;
    lastX=position.x;lastZ=position.z;lastQuality=quality;
    for(const p of parts){
      const radius=quality==='fast'?(p.fast??p.dist*.91):p.dist;
      const visible=(p.x-position.x)**2+(p.z-position.z)**2<radius**2;
      for(const m of p.meshes)m.visible=visible;
    }
  };
}
