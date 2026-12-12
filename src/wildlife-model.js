import {randomSource} from './surface-detail.js';

// Directional undercoat and longer guard hairs. The UV seam of each loft
// lies on the underside. Hair runs along the length of the form.
function fur(T){
  const n=512,data=new Uint8Array(n*n*4),rand=randomSource(23729);
  for(let i=0;i<n*n;i++){
    const c=161+rand()*53;
    data.set([c,c,c,255],i*4);
  }
  for(let i=0;i<62000;i++){
    const x=rand()*n,y=rand()*n,w=rand()-.5,h=3+rand()**3*25;
    const c=rand()<.31?49+rand()*86:190+rand()*65;
    for(let j=0;j<h;j++){
      const t=j/h,k=4*(((y+j|0)%n)*n+((x+w*j*.32+n|0)%n));
      const d=data[k]+(c-data[k])*(1-t)*.94;
      data[k]=data[k+1]=data[k+2]=d;
    }
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex;
}

function coat(T,map,tint){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,color:tint,side:T.DoubleSide});
  material.onBeforeCompile=s=>{
    s.uniforms.coatTexture={value:map};
    s.vertexShader='attribute float velvet; varying vec3 nap;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n nap=vec3(uv,velvet);');
    s.fragmentShader='uniform sampler2D coatTexture; varying vec3 nap;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float hair=texture2D(coatTexture,nap.xy).r;
        float fleck=texture2D(coatTexture,nap.xy*vec2(.34,.27)+.51).r;
        diffuseColor.rgb*=mix(1.,max(.2,1.+(hair-.735)*1.32+(fleck-.735)*.56),max(0.,nap.z));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.15,max(0.,-nap.z));')
      .replace('#include <opaque_fragment>',`float rim=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=diffuseColor.rgb*(max(nap.z,0.)*.29*rim*rim+.027);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'park-coat-v1';
  return material;
}

// A single indexed skin per animal, including the eyes, feet and ear linings.
// Bone positions below are absolute in the rest pose. +Z points forward.
function anatomy(T,hare,buck,near){
  const bones=[],pos=[],uv=[],velvet=[],col=[],joint=[],weights=[],indices=[];
  const rgb=c=>new T.Color(c),tau=2*Math.PI;
  const bone=(name,parent,x,y,z)=>{bones.push({name,parent,x,y,z});return bones.length-1;};
  const H=hare?.169:.634;
  const body=bone('body',-1,0,H,0);
  const neck=bone('neck',body,0,hare?.196:.704,hare?.112:.284);
  const head=bone('head',neck,0,hare?.298:1.027,hare?.192:.508);
  const tail=bone('tail',body,0,hare?.161:.674,hare?-.238:-.428);
  const nose=bone('nose',head,0,hare?.278:.971,hare?.29:.706);
  const tan=rgb(hare?0x96704e:0xbd7140),dark=rgb(hare?0x47372f:0x69402c),cream=rgb(0xffefd0);
  const soot=rgb(0x28201e),black=rgb(0x100e0d),rust=rgb(0xb87559),white=rgb(0xfff9df);
  const mix=(a,b,t)=>a.clone().lerp(b,Math.min(1,Math.max(0,t)));
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  function put(x,y,z,c,b,u,v,f){
    pos.push(x,y,z);uv.push(u,v);velvet.push(f);
    col.push(c.r,c.g,c.b);
    if(typeof b==='number'){joint.push(b,0,0,0);weights.push(1,0,0,0);}
    else{joint.push(b[0],b[1],0,0);weights.push(1-b[2],b[2],0,0);}
  }
  // Loft through measured cross sections [height, forward, half-width, depth, lateral].
  function loft(axis,rows,paint,skin,n=14,f=1){
    const steps=near?2:1,segments=near?n:Math.max(5,Math.round(n*.53));
    const cat=(a,b,c,d,t)=>b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
    let distance=0,previous;
    for(let i=0;i<=(rows.length-1)*steps;i++){
      const q=i/steps,k=Math.floor(q);
      const get=(r,j)=>rows[Math.min(rows.length-1,Math.max(0,r))][j]??0;
      const at=j=>cat(get(k-1,j),get(k,j),get(k+1,j),get(k+2,j),q-k);
      const y=at(0),z=at(1),w=Math.max(.00025,at(2)),d=Math.max(.00025,at(3)),x=at(4);
      if(previous)distance+=Math.hypot(x-previous.x,y-previous.y,z-previous.z);
      previous={x,y,z};
      for(let j=0;j<=segments;j++){
        const a=tau*j/segments,s=Math.sin(a),c=-Math.cos(a);
        const X=x+s*w,Y=y+(axis==='z'?c*d:0),Z=z+(axis==='z'?0:c*d);
        const b=typeof skin==='function'?skin(Y,Z,q):skin;
        const tint=typeof paint==='function'?paint(s,c,X,Y,Z,q):paint;
        const id=pos.length/3;
        put(X,Y,Z,tint,b,j/segments*(hare?.85:1.8),distance*(hare?3.4:2.1),f);
        if(i&&j){
          const l=id-segments-1;
          const forward=axis==='z'?rows.at(-1)[1]>rows[0][1]:rows.at(-1)[0]<rows[0][0];
          if(forward)indices.push(l-1,l,id,l-1,id,id-1);
          else indices.push(l-1,id,l,l-1,id-1,id);
        }
      }
    }
  }
  function oval(b,x,y,z,w,h,d,paint,f=1,n=10){
    const m=near?5:3;
    loft('z',Array.from({length:m+1},(_,i)=>{
      const a=i*Math.PI/m,r=Math.sin(a);return [y,z-d*Math.cos(a),r*w,r*h,x];
    }),paint,b,n,f);
  }
  function branch(b,points,paint,f=.25,n=7){
    const line=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const m=(points.length-1)*(near?3:1),sides=near?n:5;
    const frames=line.computeFrenetFrames(m,false);
    for(let i=0;i<=m;i++){
      const t=i/m,q=t*(points.length-1),k=Math.min(points.length-2,Math.floor(q));
      const p=line.getPointAt(t),r=T.MathUtils.lerp(points[k][3],points[k+1][3],q-k);
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides,P=p.clone().addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r);
        const id=pos.length/3,l=id-sides-1;
        put(P.x,P.y,P.z,typeof paint==='function'?paint(t):paint,b,j/sides,t,f);
        if(i&&j)indices.push(l-1,l,id,l-1,id,id-1);
      }
    }
  }
  function pelt(s,c,x,y,z){
    let color=mix(tan,dark,smooth(.21,1,c)*(hare?.86:.47));
    if(!hare)color=mix(color,cream,smooth(.354,.443,-z)*smooth(.63,.77,1.43-y)*.94);
    return mix(color,cream,smooth(.54,.91,-c)*.92);
  }
  loft('z',hare?[
    [.167,-.262,.007,.012],[.183,-.23,.072,.089],[.183,-.158,.098,.132],[.176,-.068,.094,.133],
    [.155,.044,.079,.102],[.162,.118,.071,.089],[.169,.165,.052,.068],[.182,.169,.018,.042],[.205,.15,.003,.006]
  ]:[
    [.646,-.481,.018,.039],[.634,-.442,.101,.137],[.641,-.356,.152,.184],[.638,-.24,.148,.178],
    [.64,-.122,.132,.155],[.619,.043,.15,.182],[.626,.208,.153,.202],[.636,.309,.139,.184],
    [.646,.394,.096,.142],[.663,.421,.058,.094],[.708,.402,.007,.034]
  ],pelt,body,22);
  loft('y',hare?[
    [.15,.101,.06,.073],[.212,.129,.072,.081],[.265,.167,.065,.074],[.315,.187,.055,.048]
  ]:[
    [.56,.291,.122,.104],[.681,.302,.141,.15],[.756,.327,.122,.148],[.854,.376,.092,.112],
    [.97,.45,.071,.092],[1.046,.492,.069,.077],[1.082,.514,.032,.037]
  ],(s,c,x,y)=>mix(mix(tan,dark,smooth(.12,1,-c)*.75),cream,smooth(.42,.93,c)*(hare?.8:smooth(.78,.97,y)*.92)),
    y=>[body,neck,smooth(hare?.166:.601,hare?.246:.792,y)],16);
  loft('z',hare?[
    [.307,.143,.004,.014],[.313,.17,.052,.062],[.312,.206,.068,.071],[.308,.247,.061,.064],
    [.295,.278,.043,.049],[.278,.311,.031,.028],[.279,.331,.017,.017],[.28,.334,.003,.004]
  ]:[
    [1.052,.417,.01,.026],[1.059,.461,.068,.086],[1.057,.51,.092,.106],[1.043,.567,.086,.102],
    [1.017,.61,.07,.081],[.989,.667,.051,.056],[.969,.714,.047,.044],[.968,.742,.025,.024],[.971,.744,.005,.009]
  ],(s,c,x,y,z)=>{
    const bridge=smooth(hare?.255:.565,hare?.313:.746,z);
    const top=mix(tan,dark,.24+.53*smooth(.0,.8,c));
    const stripe=smooth(.3,.82,c)*smooth(hare?.20:.50,hare?.28:.65,z);
    return mix(mix(top,soot,bridge*.4+stripe*.48),cream,smooth(.38,.84,-c)*.88);
  },head,22);
  const F=hare?[.061,.322,.232]:[.083,1.057,.559];
  const R=hare?.0135:.016;
  for(const s of [-1,1]){
    const [x,y,z]=F;
    const eye=bone('eye'+s,head,x*s,y,z);
    oval(eye,(x-.004)*s,y,z,R*.62,R*1.31,R*1.76,mix(cream,tan,.73),.6,12);
    oval(eye,x*s,y,z,R*.63,R*1.14,R*1.47,soot,0);
    oval(eye,(x+.001)*s,y,z,R*.62,R*.96,R*1.16,rgb(hare?0x855627:0x673c1c),-.65,14);
    oval(eye,(x+.0035)*s,y,z+.001,R*.48,R*(hare?.72:.51),R*.97,black,-1,12);
    if(near){
      oval(eye,(x+.009)*s,y+.003,z+.004,.0016,.0021,.0024,white,0,7);
      branch(head,[[s*(x-.008),y+.015,z-.019,.001],[s*(x+.002),y+.019,z,.003],[s*(x-.009),y+.012,z+.025,.0001]],dark);
    }
    const ear=bone('ear'+s,head,s*(hare?.031:.06),hare?.362:1.112,hare?.185:.478);
    const rows=hare?[
      [.344,.184,.012,.017,.029],[.386,.174,.022,.021,.039],[.45,.155,.026,.015,.054],
      [.501,.141,.019,.011,.061],[.527,.137,.009,.006,.064],[.534,.136,.001,.001,.065]
    ]:[
      [1.085,.47,.021,.018,.054],[1.133,.454,.034,.027,.093],[1.183,.432,.049,.024,.139],
      [1.23,.413,.041,.018,.179],[1.26,.397,.022,.011,.21],[1.275,.39,.001,.001,.235]
    ];
    loft('y',rows.map(([y,z,w,d,x])=>[y,z,w,d,x*s]),(u,c,X,Y,Z,t)=>{
      const edge=mix(tan,cream,smooth(.52,.9,Math.abs(u)));
      const inner=mix(edge,mix(soot,rust,.68),smooth(.19,.62,c)*smooth(0,1.3,t));
      return mix(inner,hare?soot:dark,smooth(hare?2.54:3.72,hare?3.87:4.68,t));
    },ear,14);
    if(hare){
      oval(nose,s*.017,.269,.31,.018,.017,.019,mix(cream,tan,.39));
      if(near)for(let i=0;i<6;i++)branch(nose,[[s*.024,.264+.002*i,.323,.00061],[s*.064,.259+.005*i,.34,.00044],[s*(.092+.007*i),.245+.011*i,.327,.0001]],i%2?dark:cream,0,3);
    }else{
      oval(nose,s*.021,.951,.717,.026,.017,.022,cream);
      oval(nose,s*.022,.977,.753,.009,.006,.004,black,-.72);
    }
    if(buck){
      const tine=t=>mix(rgb(0x543a27),rgb(0xe2cca1),smooth(.26,1,t));
      oval(head,.045*s,1.135,.505,.027,.028,.027,dark);
      branch(head,[[s*.045,1.131,.505,.02],[s*.065,1.209,.481,.015],[s*.08,1.279,.45,.012],[s*.115,1.34,.476,.008],[s*.141,1.391,.50,.0007]],tine);
      branch(head,[[s*.068,1.221,.476,.012],[s*.085,1.256,.524,.008],[s*.089,1.295,.551,.0006]],tine);
      branch(head,[[s*.091,1.296,.454,.011],[s*.109,1.326,.411,.006],[s*.12,1.343,.388,.0005]],tine);
      if(near)for(let i=0;i<15;i++)oval(head,s*(.053+.018*Math.sin(i*2.4)),1.158+.002*i,.497+.018*Math.cos(i*2.4),.004,.006,.006,dark,.5,6);
    }
  }
  if(hare)oval(nose,0,.28,.333,.011,.007,.005,rgb(0x563832),-.32);
  else oval(nose,0,.972,.739,.038,.023,.019,soot,-.68,16);
  const lip=hare?[.019,.259,.324]:[.036,.945,.733];
  branch(nose,[[-1,0,-1],[0,-1,1],[1,0,-1]].map(([x,y,z])=>[lip[0]*x,lip[1]+.002*y,lip[2]+.006*z,.0017]),soot);
  if(hare)oval(tail,0,.171,-.257,.036,.047,.061,(s,c)=>mix(cream,soot,smooth(.0,.74,c)));
  else oval(tail,0,.677,-.468,.047,.069,.028,cream);

  const legs=[];
  for(const rear of [false,true])for(const s of [-1,1]){
    const x=s*(hare?rear?.072:.044:rear?.105:.102),id=(rear?'rear':'front')+s;
    const anchors=hare?(rear?[[.191,-.16],[.09,-.071],[.032,-.214]]:[[.169,.101],[.084,.093],[.029,.142]]):
      rear?[[.638,-.297],[.412,-.213],[.231,-.356]]:[[.653,.257],[.423,.208],[.225,.29]];
    const [a,b,c]=anchors;
    const upper=bone('upper'+id,body,x,...a),lower=bone('lower'+id,upper,x,...b),ankle=bone('ankle'+id,lower,x,...c);
    const foot=bone('foot'+id,ankle,x,hare?.023:.058,hare?c[1]:c[1]+.016);
    legs.push({upper,lower,ankle,foot,rear,s,a,b,c});
    const rows=hare?rear?[
      [.266,-.15,.006,.02],[.201,-.15,.052,.086],[.138,-.137,.061,.099],[.092,-.115,.051,.082],[.079,-.096,.037,.048],
      [.06,-.142,.022,.041],[.031,-.209,.018,.02],[.021,-.211,.012,.014]
    ]:[
      [.207,.108,.008,.022],[.154,.1,.027,.039],[.092,.093,.017,.024],[.054,.126,.012,.017],[.02,.148,.012,.016]
    ]:rear?[
      [.772,-.304,.014,.032],[.69,-.299,.063,.125],[.574,-.307,.073,.131],[.468,-.258,.06,.113],
      [.412,-.221,.045,.072],[.36,-.278,.036,.055],[.259,-.352,.024,.044],[.223,-.356,.024,.03],
      [.185,-.35,.016,.019],[.091,-.346,.015,.017],[.068,-.341,.021,.022],[.04,-.329,.014,.02]
    ]:[
      [.751,.25,.012,.045],[.658,.269,.055,.098],[.551,.265,.059,.089],[.446,.218,.035,.053],
      [.394,.224,.029,.043],[.305,.265,.018,.027],[.239,.29,.02,.025],[.21,.29,.017,.019],
      [.101,.299,.013,.017],[.072,.302,.018,.022],[.046,.316,.012,.017]
    ];
    const band=hare?.021:.045;
    loft('y',rows.map(r=>[...r,x]),(u,v,X,Y)=>{
      const base=mix(dark,tan,smooth(0,hare?.09:.3,Y));
      return mix(base,cream,smooth(.18,.93,-u*s)*.56);
    },y=>y>b[0]+band?[body,upper,1-smooth(a[0]-.04,a[0]+.1,y)]:
        y>c[0]+band?[upper,lower,1-smooth(b[0]-band,b[0]+band,y)]:
        [lower,ankle,1-smooth(c[0]-band,c[0]+band,y)],12);
    if(hare){
      const size=rear?.071:.038;
      oval(foot,x,.021,c[1]+size*.72,.021,.018,size,mix(cream,tan,.45));
      if(near)for(const d of [-1,0,1])oval(foot,x+d*.009,.019,c[1]+size*1.52,.008,.01,.015,cream);
    }else{
      for(const d of [-1,1])loft('z',[
        [.03,c[1]-.006,.005,.009],[.034,c[1]+.016,.01,.031],[.024,c[1]+.046,.011,.021],[.012,c[1]+.061,.007,.01]
      ].map(r=>[...r,x+.0095*d]),soot,foot,9,0);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,array,size] of [['position',pos,3],['uv',uv,2],['color',col,3],['velvet',velvet,1],['skinWeight',weights,4]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4));geo.setIndex(indices);geo.computeVertexNormals();
  // Smooth the longitude seam while retaining the separate UV endpoints.
  const norm=geo.attributes.normal,edge=new Map(),normal=new T.Vector3();
  for(let i=0;i<norm.count;i++)if(uv[2*i]===0||uv[2*i]>=(hare?.85:1.8)){
    const k=pos.slice(i*3,i*3+3).map(v=>Math.round(v*1e5)).join(',');
    const j=edge.get(k);
    if(j==null)edge.set(k,i);
    else{
      normal.fromBufferAttribute(norm,j).add(new T.Vector3().fromBufferAttribute(norm,i)).normalize();
      for(const id of [i,j])norm.setXYZ(id,...normal);
    }
  }
  return {geo,bones,legs,H};
}

export function wildlifeModels(T){
  const map=fur(T),bank=new Map(),mats=new Map();
  return function create(hare,buck,tint){
    const type=hare?'Feldhase':buck?'Rehbock':'Ricke';
    if(!bank.has(type))bank.set(type,[anatomy(T,hare,buck,false),anatomy(T,hare,buck,true)]);
    if(!mats.has(tint))mats.set(tint,coat(T,map,tint));
    const [low,high]=bank.get(type),{bones,legs,H}=low;
    const mesh=new T.SkinnedMesh(low.geo,mats.get(tint));mesh.name=type;
    const joints={},tree=bones.map(b=>{const node=new T.Bone();node.name=b.name;joints[b.name]=node;return node;});
    bones.forEach(({parent,x,y,z},i)=>{
      const origin=bones[parent],target=tree[i];
      target.position.set(x,y,z);
      if(origin)target.position.sub(origin);
      (tree[parent]??mesh).add(target);
    });
    mesh.bind(new T.Skeleton(tree));mesh.receiveShadow=true;mesh.userData.noSceneQuery=true;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,H,0),hare?.57:1.43);
    return {mesh,joints,tree,legs,H,detail(near){mesh.geometry=near?high.geo:low.geo;}};
  };
}
