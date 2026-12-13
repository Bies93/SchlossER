import {rainOnSurface} from './wet-surface.js';
// Deterministic texture synthesis. Albedo is sRGB; baked height derivatives
// are tangent-space +Y normals; roughness is linear in every RGB channel.
export function randomSource(seed) {
  return () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const clamp=(v,min=0,max=255)=>Math.min(max,Math.max(min,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const sharedSets=new Map();
export function sharedSet(T,kind,size){
  const id=kind+':'+size;
  if(!sharedSets.has(id))sharedSets.set(id,repeatSet(T,kind,size));
  return sharedSets.get(id);
}

export function repeatSet(T,kind,size=512) {
  const rng=randomSource({lawn:41,grit:309,bark:88,setts:166,plaster:481,wood:803,fineOak:672,tile:311,enamel:404,labTile:461,canvas:318,bedrock:809,stairStone:567,soilCrumb:833,galleryStone:497,galleryLime:403,cutMetal:721,cellarLime:674,cellarTerrazzo:1337,cellarStone:989,cellarWeave:480}[kind]);
  const field=n=>Float32Array.from({length:n*n},rng);
  const grids=[8,24,64].map(n=>[n,field(n)]);
  const noise=(i,x,y)=>{
    const [n,values]=grids[i], s=x*n/size,t=y*n/size,ix=Math.floor(s),iy=Math.floor(t);
    const p=s-ix,q=t-iy,a=p*p*(3-2*p),b=q*q*(3-2*q);
    const at=(u,v)=>values[(v+n)%n*n+(u+n)%n];
    return lerp(lerp(at(ix,iy),at(ix+1,iy),a),lerp(at(ix,iy+1),at(ix+1,iy+1),a),b);
  };
  const color=new Uint8Array(size*size*4), normal=new Uint8Array(color.length),
    rough=new Uint8Array(color.length), height=new Float32Array(size*size);
  function write(x,y,red,green,blue,relief,rgh){
    const n=((y+size)%size)*size+(x+size)%size,i=n*4;
    color[i]=clamp(red);color[i+1]=clamp(green);color[i+2]=clamp(blue);color[i+3]=255;
    rough[i]=rough[i+1]=rough[i+2]=clamp(rgh);rough[i+3]=255;height[n]=relief;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=noise(0,x,y)-.5,b=noise(1,x,y)-.5,c=noise(2,x,y)-.5,f=rng()-.5;
    if(kind==='lawn'){
      const v=a*4+b*9+c*14+f*9,dry=clamp(.16+a*.51+b*.40,0,1);
      write(x,y,71+v+dry*24,104+v+dry*9,48+v*.67+dry*9,a*.066+b*.12+c*.115+f*.026,231+15*c);
    } else if(kind==='grit'){
      const v=a*9+b*13+c*12+f*12;
      write(x,y,181+v,164+v,137+v*.88,a*.085+b*.16+c*.20+f*.082,227+17*b);
    } else if(kind==='bark'){
      // Intersect two warped, periodic grains, breaking the grooves into plates.
      const grain=x/size*17+a*.71+b*.31+c*.095;
      const furrow=Math.abs(Math.sin(grain*Math.PI));
      const crack=Math.abs(Math.sin((grain*2-a*.39+b*.33)*Math.PI));
      const seam=Math.pow(1-furrow,5)*(.82+.53*c)+Math.pow(1-crack,8)*(.44+.6*b);
      const lip=clamp((crack-.51)*2,0,1)*clamp((.69-furrow)*2,0,1);
      const v=72+a*25+b*19+c*22+f*20-seam*41+lip*15;
      const moss=clamp(.17+a*.95+b*.35,0,.63);
      write(x,y,v+9-moss*16,v+2+moss*4,v-10,.18+furrow*.09+c*.075-seam*.22+lip*.058,228+18*c);
    } else if(kind==='plaster'){
      const v=a*11+b*8+c*5+f*2;
      write(x,y,225+v,223+v,218+v,a*.01+b*.035+c*.086+f*.037,221+b*21+c*12);
    } else if(kind==='bedrock'){
      const stratum=Math.sin((y/size*14+a*.91+b*.36)*Math.PI);
      const vein=Math.pow(Math.max(0,1-Math.abs(stratum)*5.4),4),mottle=clamp((a*.56+b*.58+.065)*1.07,0,.42);
      const v=172+a*45+b*23+c*14+f*11-vein*21;
      write(x,y,v+5-mottle*22,v+1+mottle*3,v-10-mottle*8,.24+a*.21+b*.16+c*.073-vein*.071,224+b*18+vein*18);
    } else if(kind==='soilCrumb'){
      const crumbs=clamp((c*.79+f*.34+.06)*1.83,0,.61),fibres=clamp((b*.67+f*.12-.22)*9,0,.55);
      const v=128+a*25+b*24+c*22+f*21+crumbs*37-fibres*19;
      write(x,y,v+7,v-3,v-13,.15+a*.09+b*.12+c*.13+crumbs*.17-fibres*.06,224+crumbs*23);
    } else if(kind==='stairStone'){
      const pore=clamp((c*.45+f*.48-.24)*7,0,.76),fine=a*18+b*17+c*11+f*21;
      const grain=Math.sin((y/size*17+2*b)*Math.PI)*1.9;
      const v=196+fine+grain-pore*28;
      write(x,y,v+5,v+2,v-5,.21+a*.05+b*.055+c*.125+f*.086-pore*.07,223+b*21+pore*12);
    } else if(kind==='galleryStone'){
      const phi=(x/size*3+y/size*4+a*.56+b*.13)*Math.PI*2;
      const vein=Math.exp(-Math.abs(Math.sin(phi))*17)*clamp(.39+b*1.14+a*.27,0,1);
      const pit=clamp((c*.49+f*.44-.245)*6.8,0,.65);
      const v=214+a*16+b*10+c*9+f*9-vein*15-pit*19;
      write(x,y,v+5,v+2,v-4,.166+a*.064+b*.034+c*.084+f*.056-pit*.086-vein*.031,210+b*27+c*13+pit*26-vein*10);
    } else if(kind==='galleryLime'){
      const drag=Math.sin((x/size*6+y/size*9+a*.38+b*.14)*Math.PI*2)*b*6.2;
      const v=236+a*10+b*8+c*5+f*3+drag;
      write(x,y,v+1,v,v-3,.13+a*.057+b*.063+c*.059+f*.024+drag*.006,227+b*13+c*12);
    } else if(kind==='cutMetal'){
      const s=Math.sin(y/size*Math.PI*154+b*.62)*2.2+Math.sin(y/size*Math.PI*282+a*.19)*1.1;
      const oxidation=clamp((a*.31+b*.61+c*.19-.12)*2.7,0,.46);
      const v=233+a*9+b*10+f*4+s-oxidation*35;
      write(x,y,v+3,v+1,v-1,.12+b*.023+c*.016+s*.014,124+oxidation*160+s*6);
    } else if(kind==='cellarStone'){
      // Dressed sandstone, uneven mortar beds and flaked leading edges.
      const v=y/size*6,row=Math.floor(v),u=x/size*3+(row%2)*.5,col=Math.floor(u)%3;
      const seam=Math.min(2*Math.abs(u-Math.round(u)),Math.abs(v-Math.round(v)))+.018*b+.017*c;
      const face=clamp((seam-.007)*26,0,1),block=Math.sin(row*17+col*28);
      const pit=clamp((b*.42+c*.66+f*.23-.30)*5,0,.68);
      const tone=194+block*13+a*24+b*17+c*14+f*16-pit*44;
      const v0=lerp(119+c*26,tone,face);
      write(x,y,v0+12*face,v0+3,v0-7*face,.20*face+a*.06+c*.043+f*.064-pit*.09,226-face*17+pit*30+c*18);
    } else if(kind==='cellarTerrazzo'){
      const fleck=clamp((Math.abs(c*.65+f*.82)-.34)*6,0,1);
      const vein=Math.sin((x*4/size+y*2/size+a*.47+b*.11)*Math.PI*2);
      const v=211+a*23+b*14+c*9+f*12+Math.sign(c)*fleck*35-14*Math.exp(-Math.abs(vein)*19);
      write(x,y,v+4,v+1,v-3-fleck*5,.08+a*.02+c*.03+f*.024+fleck*.028,176+b*30+a*34+f*13-fleck*23);
    } else if(kind==='cellarLime'){
      const drag=noise(1,x,y*.25)*.15;
      const wash=clamp((a*.57+b*.47+c*.16+drag*Math.sin(2*Math.PI*y/size)**2-.18)*3,0,.65);
      const chip=clamp((b*.22+c*.57+f*.32+wash*.27-.35)*7,0,.86);
      const v=222+a*17+b*13+c*10+f*9-wash*29-chip*31;
      write(x,y,v+5,v-wash*8,v-2-wash*15,.12+b*.035+c*.035+f*.039-chip*.139-wash*.05,214+wash*25+f*21);
    } else if(kind==='cellarWeave'){
      const u=x/size,v=y/size,twill=Math.sin(Math.PI*128*(u+v))*.45+Math.sin(Math.PI*96*u)*Math.cos(Math.PI*96*v);
      const stripe=Math.min(Math.abs(u*4-Math.round(u*4)),Math.abs(v*4-Math.round(v*4)));
      const t=211+a*13+b*8+f*9+twill*14+(stripe<.032?19:stripe<.067?-18:0);
      write(x,y,t+5,t,t-4,.12+twill*.037+f*.021+b*.05,221+twill*11+f*18);
    } else if(kind==='labTile'){
      // Six by eight tile faces per shared 1.42 m repeat.
      const u=x/size*6,v=y/size*8,col=Math.floor(u),row=Math.floor(v),px=u-col,py=v-row;
      const edge=Math.min(px,1-px,py,1-py),seal=clamp((edge-.009)/.034,0,1);
      const chip=clamp((a*.3+c*.53+f*.06-.25)*4,0,.7),t=Math.sin(col*6.3+row*65.7)*7+a*13+b*8-chip*20;
      write(x,y,lerp(138,205+t,seal),lerp(139,206+t,seal),lerp(127,194+t,seal),seal*.16+c*.04,lerp(231,163+chip*40+b*12,seal));
    } else if(kind==='canvas'){
      const weave=Math.sin(x*Math.PI*.5)*Math.sin(y*Math.PI*.5),v=a*10+b*7+c*2.5+weave*2.7;
      write(x,y,214+v,213+v,199+v,b*.030+weave*.026+f*.016,224+weave*7);
    } else if(kind==='enamel'){
      const pit=clamp((b*.36+c*.61+f*.06-.23)*5.7,0,.82),v=a*21+b*12+c*6-pit*49;
      write(x,y,238+v+pit*7,237+v,231+v-pit*13,b*.021+c*.032+f*.014-pit*.061,179+b*22+pit*61);
    } else if(kind==='wood'){
      const wave=(Math.sin((y/size*48+a*.13+b*.065)*Math.PI)+1)*.5;
      const grain=Math.pow(wave,3),v=a*13+b*8+c*4-grain*24;
      write(x,y,163+v,131+v,93+v,grain*.081+c*.045+f*.015,161+grain*40+b*13);
    } else if(kind==='fineOak'){
      const beat=(.5+.5*Math.sin((y/size*38+a*.38+b*.15)*Math.PI))**4;
      const pore=(.5+.5*Math.cos((y/size*78+c*.16)*Math.PI))**6;
      const v=a*10+b*7+c*6+f*2.6-beat*6.3-pore*2.5;
      write(x,y,171+v,144+v,114+v,beat*.025+pore*.01+c*.023+f*.011,172+beat*19+b*13);
    } else if(kind==='tile'){
      const row=Math.floor(y/size*8),u=x/size*6+(row%2)*.5;
      const v=y/size*8-row, p=u-Math.floor(u);
      const seam=clamp(Math.min(v*12,(1-v)*14,p*18,(1-p)*18),0,1);
      const tint=Math.sin(Math.floor(u)%6*172+row*47)*6+a*8+b*7+c*4;
      write(x,y,141+tint-(1-seam)*13,90+tint-(1-seam)*9,69+tint-(1-seam)*7,
        seam*(.11+.13*Math.sin(p*Math.PI))+c*.045,202+seam*19+15*b);
    } else {
      // Staggered, lightly irregular granite setts. A 1.2 m tile is 10 by
      // eight stones: nominal block 12 cm x 15 cm, 8 mm pale sand joints.
      const row=Math.floor(y/size*8), u=x/size*10+(row%2)*.5;
      const col=Math.floor(u)%10, px=u-Math.floor(u),py=y/size*8-row;
      const distance=Math.min(px,1-px,py,1-py)+(a+b)*.05;
      const bevel=clamp((distance-.028)/.055,0,1);
      const v=(Math.sin(col*52.1+row*35.13)*.5+.5)*29+a*19+b*11+c*14+f*12;
      write(x,y,lerp(111,118+v,bevel),lerp(104,117+v*.91,bevel),
        lerp(91,111+v*.86,bevel),bevel*.24+c*.038+f*.012,240-bevel*31);
    }
  }
  if(kind==='lawn'){
    // Bake individual leaf silhouettes, not just a normal-map disturbance.
    // Wrapped stamps include a shadow edge, a broad body and a narrow lit rib.
    for(let i=0;i<17600;i++){
      const x=(rng()*size)|0,y=(rng()*size)|0,len=8+(rng()*23|0);
      const a=rng()*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a),b=(rng()-.5)*.53;
      const warm=rng(),tone=(rng()-.35)*41,wide=.8+rng()*2.1;
      for(let j=0;j<len;j++){
        const t=j/(len-1),lean=b*j*t,w=wide*Math.sqrt(1-t),r=Math.ceil(w);
        const light=t*21+tone;
        for(let s=-r;s<=r+1;s++){
          const xx=x+Math.round(dx*j-dy*(lean+s)),yy=y+Math.round(dy*j+dx*(lean+s));
          const n=((yy+size)%size)*size+(xx+size)%size,k=n*4;
          if(s===r+1){
            if(t>.14&&t<.8)write(xx,yy,color[k]-.9-w*1.8,color[k+1]-1.5-w*2.0,color[k+2]-.8-w, height[n]-.014,rough[k]);
            continue;
          }
          const mix=clamp(w+.64-Math.abs(s),0,1)*.72,rib=s===0?8:0,shade=s>0?6:0;
          write(xx,yy,lerp(color[k],67+light+warm*24+rib-shade,mix),
            lerp(color[k+1],99+light*.9+warm*12+rib-shade,mix),
            lerp(color[k+2],46+light*.48+warm*11+rib*.55-shade,mix),
            lerp(height[n],.077+Math.sin(t*Math.PI)*.103+rib*.005,mix),rough[k]-1.1*mix);
        }
      }
    }
  }else if(kind==='grit'){
    // Pebbles with a buried side, a chipped shoulder and a quartz highlight.
    // These are filtered into the same PBR mipmaps as the fine gravel.
    for(let i=0;i<1780;i++){
      const x=Math.floor(rng()*size),y=Math.floor(rng()*size);
      const r=1.75+Math.pow(rng(),2.3)*5.35,ratio=.51+rng()*.49;
      const a=rng()*Math.PI,c=Math.cos(a),s=Math.sin(a),w=Math.ceil(r+1);
      const hue=rng(),value=126+87*rng(),sun=rng()*.64+.27;
      for(let j=-w;j<=w;j++)for(let k=-w;k<=w;k++){
        const u=(k*c+j*s)/r,v=(j*c-k*s)/(r*ratio);
        const d=Math.hypot(u,v)+Math.abs(u*v)*.27;
        if(d>1.17)continue;
        const n=((y+j+size)%size)*size+(x+k+size)%size,o=n*4;
        const mask=clamp((1.17-d)*4,0,1);
        const shell=value+(u-v)*14-35*clamp((d-.59)*2.65,0,1)+13*(rng()-.5);
        write(x+k,y+j,lerp(color[o],shell+10*hue,mask),lerp(color[o+1],shell-5,mask),
          lerp(color[o+2],shell-23*hue,mask),height[n]+mask*(.028+sun*.43*(1.-d)),rough[o]-15*mask);
      }
    }
    for(let i=0;i<9800;i++){
      const x=(rng()*size)|0,y=(rng()*size)|0;
      const l=1+Math.floor(rng()*4);
      const angle=rng()*2*Math.PI,dx=Math.cos(angle),dy=Math.sin(angle);
      const v=(rng()-.44)*46, golden=rng()<.16;
      for(let j=0;j<l;j++){
        const xx=x+Math.round(dx*j),yy=y+Math.round(dy*j);
        const n=((yy+size)%size)*size+(xx+size)%size,i4=n*4;
        write(xx,yy,color[i4]+v+(golden?8:0),color[i4+1]+v*.92,color[i4+2]+v*.78,
          height[n]+.046+Math.abs(v)*.0032,rough[i4]-5-j*.9);
        if(l>2&&j!==0){
          const n2=((yy+1+size)%size)*size+(xx+size)%size,k=n2*4;
          write(xx,yy+1,color[k]-10,color[k+1]-9,color[k+2]-7,height[n2]-.07,rough[k]);
        }
      }
    }
  }
  const strength={lawn:1.75,grit:1.68,bark:1.8,setts:2.7,plaster:1.02,wood:1.10,fineOak:.92,tile:1.4,enamel:1.45,labTile:1.25,canvas:1.19,bedrock:2.01,stairStone:2.22,soilCrumb:2.36,galleryStone:1.72,galleryLime:1.29,cutMetal:.95,cellarLime:1.55,cellarTerrazzo:1.25,cellarStone:1.79,cellarWeave:1.42}[kind];
  const sample=(x,y)=>height[(y+size)%size*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=(sample(x-1,y)-sample(x+1,y))*strength,b=(sample(x,y-1)-sample(x,y+1))*strength;
    const f=127.5/Math.hypot(a,b,1);
    normal.set([128+a*f,128+b*f,128+f,255],(y*size+x)*4);
  }
  const make=(data,srgb=false)=>{
    const tex=new T.DataTexture(data,size,size);
    tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
    return tex;
  };
  return {map:make(color,true),normalMap:make(normal),roughnessMap:make(rough)};
}

const worldPatch=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 erlWorld;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        erlWorld = (modelMatrix * instanceMatrix * vec4(position,1.0)).xyz;
      #else
        erlWorld = (modelMatrix * vec4(position,1.0)).xyz;
      #endif
    `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 erlWorld;
    float erlHash(vec2 q){return fract(sin(dot(q,vec2(92.1,72.5)))*43698.5453);}
    float erlNoise(vec2 p){
      vec2 g=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(erlHash(g),erlHash(g+vec2(1,0)),f.x),
        mix(erlHash(g+vec2(0,1)),erlHash(g+1.0),f.x),f.y);
    }`);
};

export function ageMasonry(material,exposure,neutral=0) {
  material.onBeforeCompile=shader=>{
    worldPatch(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float irregular = erlNoise(vec2(erlWorld.x+erlWorld.z,erlWorld.y)*2.6);
      float stoneValue=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(diffuseColor.rgb,stoneValue*vec3(.99,1.005,1.025),${neutral.toFixed(3)});
      float capillary = (1.0-smoothstep(.06, .28+irregular*.53, erlWorld.y))* ${exposure.toFixed(3)};
      float lichen = smoothstep(.64,.9,erlNoise(erlWorld.xz*.85+erlWorld.y*.4)*.73+irregular*.27);
      diffuseColor.rgb *= mix(vec3(.94+irregular*.10),vec3(.58,.61,.45),capillary);
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.75,.80,.58),lichen*.31);
    `).replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+irregular*.16-.11, .64, .99);');
  };
  material.customProgramCacheKey=()=> 'masonry-weather-'+exposure+'-'+neutral;
}

// Sculptures have no UVs in the shipped GLB. Keep their geometry untouched
// and reuse the existing stone map with a world-scale projection.
export function sculptureMaterials(sculptures,finish){
  const {map:source,normalMap:relief}=finish('FOUNTAIN_STONE'),prepared=new Map();
  sculptures.traverse(o=>{
    if(!o.isMesh||o.name.startsWith('Friedrich_Denkmal_'))return;
    const src=o.material,name=src.name??'';
    if(!/bronze|granite|carved_stone|damp_stone|weathered_sandstone|damp_recesses|Rock_layer/i.test(name))return;
    const bronze=/bronze/i.test(name),wet=/damp/i.test(name),granite=/granite/i.test(name);
    const rim=/carved_stone/i.test(name),rock=/Rock_layer/i.test(name);
    let m=prepared.get(src);
    if(!m){
      m=src.clone();m.roughness=bronze?.58:granite?.69:wet?.42:.82;m.metalness=bronze?.68:0;
      if(bronze)m.color.setRGB(.085,.125,.115);
      if(rim)m.color.setHex(0xb9ab93);
      m.onBeforeCompile=shader=>{
        worldPatch(shader);
        shader.uniforms.erlStoneSurface={value:source};
        shader.uniforms.erlStoneRelief={value:relief};
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D erlStoneSurface,erlStoneRelief;')
          .replace('#include <color_fragment>',`#include <color_fragment>
            float pat=erlNoise(erlWorld.xz*3.7+vec2(erlWorld.y)*1.3);
            ${bronze?`float oxide=smoothstep(.21,.72,pat*.67+erlNoise(erlWorld.xz*13.)*.20+erlNoise(erlWorld.xz*1.8+erlWorld.y)*.13);
              diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.79,.69,.60),vec3(.088,.243,.218),oxide);`:
              `vec3 w=pow(abs(normalize(cross(dFdx(erlWorld),dFdy(erlWorld)))),vec3(4.0));
              w/=max(w.x+w.y+w.z,.001);
              vec3 p=erlWorld/${granite?'.72':wet?'1.58':'2.20'};
              float waterContact=${granite?'0.0':'(1.0-smoothstep(.075,.26+pat*.12,abs(erlWorld.y-.379)))*smoothstep(37.,39.,-erlWorld.z)'};
              vec3 swatch=texture2D(erlStoneSurface,p.zy).rgb*w.x+texture2D(erlStoneSurface,p.xz).rgb*w.y+texture2D(erlStoneSurface,p.xy).rgb*w.z;
              diffuseColor.rgb *= mix(vec3(.98),swatch*1.5,${granite?'.17':wet?'.28':'.34'});
              diffuseColor.rgb *= mix(vec3(.93),vec3(1.065),pat)*mix(vec3(1.),vec3(.77,.78,.70),waterContact*.68);
              ${rim?`vec2 dq=vec2(max(0.,abs(erlWorld.x)-4.75),erlWorld.z+47.);
                float radius=length(dq);
                float along=abs(erlWorld.x)<4.75 ? (erlWorld.z<-47.?erlWorld.x+4.75:47.0-erlWorld.x) :
                  (erlWorld.x>0.?23.75:61.55)+atan(dq.y,max(.0001,dq.x))*9.45;
                float phase=along/1.72+.025*(pat-.5);
                float mineralGrain=erlNoise(vec2(erlWorld.x+.54*erlWorld.z,erlWorld.y+.43*erlWorld.z)*47.);
                float deposit=erlNoise(vec2(erlWorld.x+erlWorld.z*.33,erlWorld.y*.47)*6.);
                float moss=smoothstep(.57,.84,pat*.42+deposit*.38+.20*mineralGrain);
                diffuseColor.rgb*=mix(vec3(.80+.37*mineralGrain),vec3(.54,.62,.40),moss*.62);
                diffuseColor.rgb*=.84+.16*smoothstep(.44,1.34,erlWorld.y)+.11*w.y;
                float joint=1.-smoothstep(.007,.025,abs(fract(phase+.5)-.5));
                float lip=smoothstep(9.16,9.32,radius)*(1.-smoothstep(.658,.708,erlWorld.y))*smoothstep(.28,.36,erlWorld.y);
                diffuseColor.rgb*=mix(vec3(.95+.11*erlHash(vec2(floor(phase+.5),2.5))),vec3(.34,.32,.28),joint*.30*lip);
                diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.57,.74,.54),waterContact*lip*.81);`:''}
              ${rock?`float strip=erlNoise(vec2(erlWorld.x*.88+erlWorld.z*.51,erlWorld.y*13.5+erlWorld.x*.89));
                float dark=smoothstep(.69,.86,strip)*.27+(1.-smoothstep(1.1,4.1,erlWorld.y))*.15;
                float pits=erlNoise(vec2(erlWorld.x*.82+erlWorld.z*.48,erlWorld.y)*34.);
                float seams=1.-smoothstep(.018,.091,abs(strip-.45+.14*(pat-.5)));
                diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.274,.217),.36);
                diffuseColor.rgb*=mix(vec3(1.095,1.06,.99),vec3(.49,.53,.42),dark+waterContact*.31);
                float soak=1.-smoothstep(.45,1.43,erlWorld.y+.37*(pat-.5));
                float under=1.-smoothstep(-.4,.15,normalize(cross(dFdx(erlWorld),dFdy(erlWorld))).y);
                diffuseColor.rgb*=(.81+.35*pits)*(1.-.32*seams-.19*under);
                diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.61,.52),soak*(.63+.37*strip));`:''}`}
          `).replace('#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(pat-.5)*'+(bronze?'.36':'.17')+(bronze?'':'-waterContact*.28')+',.27,.96);');
        if(bronze)shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\nmetalnessFactor=mix(.67,.18,oxide);');
        else shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec2 tx=texture2D(erlStoneRelief,p.zy).rg*2.-1.;
          vec2 ty=texture2D(erlStoneRelief,p.xz).rg*2.-1.;
          vec2 tz=texture2D(erlStoneRelief,p.xy).rg*2.-1.;
          vec3 grain=vec3(0.,tx.y,tx.x)*w.x+vec3(ty.x,0.,ty.y)*w.y+vec3(tz.x,tz.y,0.)*w.z;
          grain=(viewMatrix*vec4(grain,0.)).xyz;
          normal=normalize(normal+(grain-normal*dot(normal,grain))*${granite?'.13':'.22'}*(1.-waterContact*.35));
        `);
      };
      m.customProgramCacheKey=()=> 'erl-carving-v6-'+bronze+'-'+wet+'-'+granite+'-'+rim+'-'+rock;
      prepared.set(src,m);
    }
    o.material=m;
  });
}

export function gardenMaterials(T,mask,ext) {
  const turf=repeatSet(T,'lawn',768), stone=repeatSet(T,'grit',512);
  const ground=new T.MeshStandardMaterial({...turf,roughness:1,metalness:0});
  ground.normalScale.setScalar(.72);
  const gravel=new T.MeshStandardMaterial({...stone,roughness:1,metalness:0,side:T.DoubleSide});
  gravel.normalScale.setScalar(.58);
  const uv=T.ShaderChunk.uv_vertex; // world scale for meshes imported with unrelated UV layouts
  gravel.onBeforeCompile=shader=>{
    worldPatch(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',uv+`
      vec2 eurGravelUV = (modelMatrix * vec4(position,1.0)).xz*vec2(1.0,-1.0) / .93;
      vMapUv = eurGravelUV; vNormalMapUv = eurGravelUV; vRoughnessMapUv = eurGravelUV;
    `);
  };
  gravel.customProgramCacheKey=()=> 'erl-grit-world-v2';
  ground.onBeforeCompile=shader=>{
    worldPatch(shader);rainOnSurface(shader);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',uv+`
      vec2 erlLawnUV = (modelMatrix * vec4(position,1.0)).xz*vec2(1.0,-1.0) / 1.26;
      vMapUv=erlLawnUV; vNormalMapUv=erlLawnUV; vRoughnessMapUv=erlLawnUV;
    `);
    shader.uniforms.erlPaths={value:mask};
    shader.uniforms.erlMaskRect={value:new T.Vector4(ext.x,ext.z,ext.w,ext.h)};
    shader.uniforms.erlGritAlbedo={value:stone.map};
    shader.uniforms.erlGritNormal={value:stone.normalMap};
    shader.uniforms.erlGritRough={value:stone.roughnessMap};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      uniform sampler2D erlPaths,erlGritAlbedo,erlGritNormal,erlGritRough;
      uniform vec4 erlMaskRect;
    `).replace('#include <map_fragment>',`#include <map_fragment>
      vec2 along = (erlWorld.xz-erlMaskRect.xy)/erlMaskRect.zw;
      vec4 fields=texture2D(erlPaths,along);
      float route=fields.r, compact=fields.g, damp=fields.b, bed=fields.a;
      vec2 fine = erlWorld.xz*vec2(1.0,-1.0)/.93;
      float scatter = erlNoise(erlWorld.xz*5.4);
      vec2 diagonal=mat2(.798,-.603,.603,.798)*fine*.384;
      float grit=texture2D(erlGritAlbedo,diagonal).r;
      float edgeNoise=(scatter-.5)*mix(.42,.14,compact)+(grit-.38)*.17;
      float verge=smoothstep(.293,.719,route+edgeNoise);
      float looseStone=erlNoise(erlWorld.xz*19.72);
      float tire=abs(route-.88)+.19*(scatter-.5);
      float trackShade=1.-smoothstep(.013,.133,tire);
      float shoulder=smoothstep(.09,.43,route+edgeNoise)*(1.-smoothstep(.59,.87,route+edgeNoise));
      float soil = smoothstep(.11,.46,route)*(1.0-smoothstep(.44,.74,route));
      float macro = smoothstep(.20,.81,erlNoise(erlWorld.xz*.18)*.73+erlNoise(erlWorld.xz*.39)*.27);
      float rake=erlNoise(erlWorld.xz*vec2(.31,1.27)+.14*scatter);
      float wornPath=compact*smoothstep(.18,.83,rake)*verge;
      float wetTrack=rainLoad*smoothstep(.38,.75,.47*macro+.27*rake+.34*damp+.36*compact)*verge;
      float dryTuft=smoothstep(.49,.81,macro*.48+.32*scatter+.2*grit)*(1.-damp);
      diffuseColor.rgb*=mix(vec3(.81,.93,.97),vec3(1.29,1.08,.85),dryTuft);
      // Low-frequency colour sits in world coordinates, never in the tile.
      diffuseColor.rgb *= mix(vec3(.82,.88,.97),vec3(1.14,1.09,.92),macro);
      float parkCut=(1.-smoothstep(34.,67.,abs(erlWorld.x)))*(1.-smoothstep(75.,124.,-erlWorld.z));
      float mow=smoothstep(-.48,.48,cos((erlWorld.x+erlWorld.z*.045)*.647+(macro-.5)*.18))-.5;
      diffuseColor.rgb *= 1.+mow*(.055+parkCut*.125)*mix(.66,1.,macro)*(1.-verge)*(1.-bed);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.185,.150,.091), soil*(.45+.25*compact));
      vec3 gravelTone=mix(vec3(1.075,.974,.915),vec3(.93,.94,.97),damp);
      gravelTone*=mix(.85,1.065,.36*macro+.64*compact)*(.94+.11*rake);
      diffuseColor.rgb = mix(diffuseColor.rgb,texture2D(erlGritAlbedo,fine).rgb*gravelTone,verge);
      diffuseColor.rgb*=mix(vec3(.93,.934,.924),vec3(1.05,1.02,.96),grit+compact*.26);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.148,.107,.068)*(.72+scatter*.62),shoulder*(.41+.38*damp));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.58,.47),damp*.81);
      float gravelEdge=1.-smoothstep(.12,1.56,max(length(dFdx(fine)),length(dFdy(fine)))*13.);
      diffuseColor.rgb*=1.-.054*wornPath-.238*rainLoad-.174*wetTrack;
      diffuseColor.rgb*=1.+verge*((looseStone-.5)*.28*gravelEdge-.104*trackShade);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.062,.036),
        smoothstep(.49,.932,scatter)*shoulder*.56);
      // Reuse the mask and filtered grain to seat roots and flower borders.
      float border=smoothstep(.22,.75,bed+.15*(scatter-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.079,.054,.032)*(.61+scatter*.44+grit*.39),border);
      diffuseColor.rgb*=1.-.24*smoothstep(.045,.65,bed);
      float rootZone=smoothstep(.58,.93,damp+.15*(scatter-.5)+.095*(rake-.5))*(1.-verge)*(1.-bed);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.057,.036,.018)*(.41+.64*grit+.78*looseStone),rootZone);
      float dapple=smoothstep(.25,.78,.62*rake+.38*macro);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.68,.77)+.31*dapple,damp);
      float grove=smoothstep(82.,137.,-erlWorld.z);
      float litter=grove*(1.-verge)*(1.-bed)*smoothstep(.24,.81,damp*.84+.34*rake+.21*scatter);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.113,.066,.029)*(.51+.57*grit+.64*looseStone),litter*.82);
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.84,.92,.72),vec3(1.16,1.04,.87),macro),grove*(1.-verge));
      float mud=grove*(1.-smoothstep(-.044,.025,erlWorld.y))*(1.-smoothstep(16.,21.,length(erlWorld.xz-vec2(56.,-201.))));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.061,.033)*(.65+.57*scatter+.38*grit),mud);
      float lawnRadius=length(vec2(max(0.,abs(erlWorld.x)-4.75),erlWorld.z+47.));
      float toe=1.-smoothstep(9.78,10.43,lawnRadius);
      diffuseColor.rgb*=(1.-.55*toe)*(1.-.44*smoothstep(.83,1.,damp));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.87,1.04,.91),(1.-verge)*(1.-bed)*(1.-smoothstep(64.,90.,-erlWorld.z)));
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor = clamp(mix(roughnessFactor,texture2D(erlGritRough,fine).g,verge)-damp*.11-compact*.035,.61,1.0);
      roughnessFactor=clamp(roughnessFactor-.096*wornPath-.17*rainLoad-.44*wetTrack,.205,1.);
    `).replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace(
      'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
      'vec3 mapN = mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(erlGritNormal,fine).xyz,verge)*2.0-1.0; mapN.xy *= mix(1.31,1.0,max(verge,bed))*(1.0 - compact*.28 - bed*.20);'
    ));
  };
  const parkShader=ground.onBeforeCompile;
  ground.onBeforeCompile=shader=>{
    parkShader(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
      vec2 rainTilt=rainSlope(erlWorld.xz,length(vViewPosition))*wetTrack;
      normal=normalize(mix(normal,nonPerturbedNormal,wetTrack*.82)
        +mat3(viewMatrix)*vec3(rainTilt.x,0.,rainTilt.y));
      #include <clearcoat_normal_fragment_begin>
    `);
  };
  ground.customProgramCacheKey=()=> 'erl-turf-mask-v7';
  return {ground,gravel,gritSet:stone};
}
