import {sharedSet} from './surface-detail.js';
import {LAB,LAB_CELLS,CLUB_FLOOR} from './lab-layout.js';

// Floor colour, bond and edge inlay. Dimensions in metres, independent of the room size.
const stone=[0xa09787,.84,.59,.5,0], works=[0x868986,.87,.87,0,0],
  clinic=[0xbabab0,.52,.52,0,1], brass=[0x928473,.73,.73,0,2],
  slate=[0x686b66,.92,.62,.5,0], boards=[0xb28b6b,1.66,.178,.5,2];
const paving={
  chambers:[0x929d97,.76,.76,0,1],lock:slate,spine:works,archive:stone,plant:slate,return:slate,observation:clinic,
  vault:brass,maltLock:stone,brewery:[0x966d50,.52,.34,.5,0],beerLab:clinic,ward:works,cells:slate,
  infirmary:clinic,ritesAccess:stone,registry:[0xbfb099,.60,.60,0,1],nameFiles:stone,chapel:brass,ritesPass:stone,
  tasting:boards,southVest:stone,southSpine:[0xa59580,.57,.57,0,2],southBarracksA:boards,southBarracksB:boards,
  southMess:[0xb6b29f,.46,.46,0,1],southPrivate:boards,southShrine:brass,hopClub:[0x846956,.48,.32,.5,2]
};
export function cellarFinishes(T,M){
  const stone=sharedSet(T,'cellarStone',512),lime=sharedSet(T,'cellarLime',256),
    textile=sharedSet(T,'cellarWeave',256),satin=sharedSet(T,'cutMetal',256);
  const surface=(names,tex,strength,roughness)=>{
    for(const key of names.split(' ')){
      const m=M[key];Object.assign(m,tex);
      m.normalScale.setScalar(strength);m.roughness=roughness;
    }
  };
  surface('iron gray edge wardSteel brass copper copperDark',satin,.31,.89);
  surface('concrete plaster civicWall archiveWall',lime,.67,.95);
  surface('cellCoat vaultWall riteWall',stone,.76,.96);
  surface('slateBlue infPad logeCloth infCloth infClothPale cellBlanket cloth apron brocade',textile,.52,.98);
  surface('wardBoneEnamel porcelain ceramic',sharedSet(T,'enamel',256),.15,.62);
  surface('bookA bookB bookC leather canvas',sharedSet(T,'canvas',128),.36,.91);
  M.labTileWall.roughness=.69;
  M.copper.color.setHex(0xc78252);M.copperDark.color.setHex(0x916045);M.brass.color.setHex(0xd0a36b);
  M.iron.color.setHex(0x424845);M.cellCoat.color.setHex(0x666862);M.riteWall.color.setHex(0x927966);
  M.green.color.setHex(0x45675e);M.civicWall.color.setHex(0xb9c0b3);
  M.ashlar=new T.MeshStandardMaterial({color:0xb5a189,roughness:.98,...stone,normalScale:new T.Vector2(.74,.74)});
  M.soffit=new T.MeshStandardMaterial({color:0x9b9b8e,roughness:.99,...lime,normalScale:new T.Vector2(.44,.44)});
  M.ivory.material.emissiveIntensity=1.36;M.cold.material.emissiveIntensity=1.13;
  M.barGlow.material.emissiveIntensity=1.5;
}

// Project the static triangles once. A low bench casts a denser penumbra
// than a desk. Actors, moving leaves and overhead pipework don't leave ghosts.
function shadows(T,root,x0,x1,z0,z1,Y){
  const W=Math.ceil((x1-x0)*32),H=Math.ceil((z1-z0)*32),sx=W/(x1-x0),sz=H/(z1-z0);
  const mask=new Float32Array(W*H),tmp=new Float32Array(W*H);
  for(const mesh of root.children){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.material.transparent||!mesh.material.isMeshStandardMaterial)continue;
    const {index,attributes:{position:p}}=mesh.geometry,idx=index?.array,n=idx?.length??p.count;
    // The architecture kit already writes positions in room coordinates.
    if(mesh.position.lengthSq()!==0)continue;
    for(let i=0;i<n;i+=3){
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
      const h=(p.getY(a)+p.getY(b)+p.getY(c))/3-Y;
      if(h<.046||h>1.82)continue;
      const ax=(p.getX(a)-x0)*sx,az=(p.getZ(a)-z0)*sz,
        bx=(p.getX(b)-x0)*sx,bz=(p.getZ(b)-z0)*sz,cx=(p.getX(c)-x0)*sx,cz=(p.getZ(c)-z0)*sz;
      const u=bx-ax,v=bz-az,s=cx-ax,t=cz-az,area=u*t-s*v;
      if(Math.abs(area)<.06)continue;
      const l=Math.max(0,Math.floor(Math.min(ax,bx,cx))),r=Math.min(W,Math.ceil(Math.max(ax,bx,cx))),
        start=Math.max(0,Math.floor(Math.min(az,bz,cz))),end=Math.min(H,Math.ceil(Math.max(az,bz,cz)));
      const opacity=1/(1+h*1.14);
      for(let z=start;z<end;z++)for(let x=l;x<r;x++){
        const dx=x+.5-ax,dz=z+.5-az,k=(dx*t-dz*s)/area,j=(dz*u-dx*v)/area;
        if(k>=0&&j>=0&&k+j<=1)mask[z*W+x]=Math.max(mask[z*W+x],opacity);
      }
    }
  }
  // Two scales, separable running sums. A single filtered R8 lookup in game.
  function blur(src,dst,rows,length,stride,jump,r){
    for(let j=0;j<rows;j++){
      const base=j*jump;let sum=0;
      for(let i=-r;i<length;i++){
        if(i+r<length)sum+=src[base+(i+r)*stride];
        if(i-r>0)sum-=src[base+(i-r-1)*stride];
        if(i>=0)dst[base+i*stride]=sum/(2*r+1);
      }
    }
  }
  const soften=r=>{blur(mask,tmp,H,W,1,W,r);blur(tmp,mask,W,H,W,1,r)};
  soften(1);const fine=mask.slice();soften(4);soften(5);
  const data=new Uint8Array(W*H);
  for(let i=0;i<data.length;i++)data[i]=Math.round(255*Math.max(.19,1-.56*fine[i]-.65*mask[i]));
  const tex=new T.DataTexture(data,W,H,T.RedFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function layFloor(T,root,id){
  const [x0,x1,z0,z1]=LAB_CELLS[id],Y=id==='hopClub'?CLUB_FLOOR:LAB.floor;
  const [color,w,h,offset,border]=paving[id],plank=paving[id]===boards;
  const map=shadows(T,root,x0,x1,z0,z1,Y);
  // Cloth rugs sit a centimetre above the paving. Sample the same contact
  // field at their vertices, so table legs and bed frames remain grounded.
  for(const rug of root.children){
    if(!rug.userData.cellarRug)continue;
    const pos=rug.geometry.attributes.position,fade=new Uint8Array(pos.count*3);
    const {width,height,data}=map.image;
    for(let i=0;i<pos.count;i++){
      const u=(pos.getX(i)+rug.position.x-x0)/(x1-x0);
      const v=(pos.getZ(i)+rug.position.z-z0)/(z1-z0);
      const shade=data[Math.floor(v*height)*width+Math.floor(u*width)];
      fade.fill(shade,3*i,3*i+3);
    }
    rug.geometry.setAttribute('color',new T.BufferAttribute(fade,3,true));
  }
  const material=new T.MeshStandardMaterial({color,roughness:plank?.83:border?.75:1,
    ...sharedSet(T,plank?'fineOak':paving[id]===stone||paving[id]===brass?'galleryStone':'cellarTerrazzo',512),
    normalScale:new T.Vector2(.63,.63)});
  material.onBeforeCompile=shader=>{
    shader.uniforms.cellarMask={value:map};
    shader.uniforms.paving={value:new T.Vector4(w,h,offset,border)};
    shader.uniforms.extent={value:new T.Vector2(x1-x0,z1-z0)};
    shader.vertexShader='varying vec2 plan;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n plan=uv;');
    shader.fragmentShader='varying vec2 plan; uniform vec2 extent; uniform vec4 paving; uniform sampler2D cellarMask;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 st=plan*extent;
        vec2 tile=(st-.5*extent)/paving.xy+.5;
        tile.x+=mod(floor(tile.y),2.)*paving.z;
        vec2 joint=(.5-abs(fract(tile)-.5))*paving.xy;
        float seam=min(joint.x,joint.y);
        vec2 fw=max(vec2(.001),fwidth(st));
        float aa=min(.051,.5*fwidth(min(min(st.x,extent.x-st.x),min(st.y,extent.y-st.y))));
        float slabTint=fract(52.982*fract(dot(floor(tile),vec2(.06711056,.00583715))));
        vec2 line=clamp((vec2(.003)+fw*.5-joint)/fw,vec2(0.),min(vec2(1.),.006/fw));
        float grout=max(line.x,line.y);
        vec2 delta=min(st,extent-st);
        float edge=min(delta.x,delta.y);
        float bevel=mix(smoothstep(.002,.013,seam),1.,smoothstep(.01,.085,max(fw.x,fw.y)));
        diffuseColor.rgb*=mix(.85,1.09,slabTint)*mix(.73,1.,bevel);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.044,.038),grout);
        if(paving.w>.5){
          float trim=abs(edge-.294);
          float tape=1.-smoothstep(.032-aa,.035+aa,trim);
          vec3 pigment=paving.w>1.5?vec3(.40,.245,.096):vec3(.039,.109,.097);
          diffuseColor.rgb=mix(diffuseColor.rgb,pigment,tape*.81*(1.-grout));
          diffuseColor.rgb*=1.-.44*(1.-smoothstep(.004-aa,.007+aa,abs(trim-.059)));
        }
        float shadow=texture2D(cellarMask,plan).r*(.73+.27*smoothstep(.0,.44,edge));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
         roughnessFactor=mix(roughnessFactor*(.92+slabTint*.16),.95,grout);`)
      .replace('#include <opaque_fragment>',`outgoingLight*=shadow;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'cellar-paving-1';
  const g=new T.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI*.5);
  const uv=g.attributes.uv;
  for(let i=0;i<4;i++)uv.setY(i,1-uv.getY(i));
  for(const key of ['map','normalMap','roughnessMap']){
    const tex=material[key].clone();tex.repeat.set((x1-x0)/2.13,(z1-z0)/(plank?.86:2.13));material[key]=tex;
  }
  const floor=new T.Mesh(g,material);floor.name='Steinmetzarbeit · '+id;
  floor.position.set((x0+x1)/2,Y,(z0+z1)/2);floor.receiveShadow=true;root.add(floor);
}
