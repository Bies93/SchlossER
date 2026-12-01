import {createHuman} from './human-character.js';
import {sharedSet,randomSource} from './surface-detail.js';

const outfits=[
  {id:'ghoulA',kind:'tracht',dye:[.24,.285,.23],name:'Trachtghoul · Waldhut und Lederhose'},
  {id:'ghoulB',kind:'kommune',dye:[.255,.117,.24],name:'Kommunenghoul · Batik und Friedenszeichen'},
  {id:'ghoulC',kind:'tracht',dye:[.247,.157,.068],name:'Trachtghoul · Federhut und Lederhose'},
  {id:'ghoulB',kind:'kommune',dye:[.094,.228,.181],name:'Kommunenghoul · Grünzeug und Regenbogen'}
];

function patchArt(T){
  const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');
  const rng=randomSource(681),colors=['#cf4d45','#d88842','#dcbf50','#57945c','#4b78aa','#805896'];
  ctx.fillStyle='#244e38';ctx.fillRect(0,0,128,128);
  for(let i=0;i<16;i++){
    ctx.save();ctx.translate(64,55);ctx.rotate(i*Math.PI/8);ctx.fillStyle=i%2?'#e4b84b':'#eecb56';
    ctx.beginPath();ctx.ellipse(0,-29,6,15,0,0,2*Math.PI);ctx.fill();ctx.restore();
  }
  ctx.fillStyle='#63432c';ctx.beginPath();ctx.arc(64,55,18,0,Math.PI*2);ctx.fill();
  for(let i=0;i<32;i++){
    ctx.fillStyle='#d3a758';ctx.fillRect(57+rng()*15,47+rng()*16,1.8,1.8);
  }
  ctx.strokeStyle='#c2b26c';ctx.lineWidth=2;ctx.strokeRect(4,4,120,120);
  for(const [i,c] of colors.entries()){ctx.fillStyle=c;ctx.fillRect(128,128*i/6,128,128/6+.5);}
  ctx.strokeStyle='#e3d8b8';ctx.lineWidth=6;ctx.beginPath();ctx.arc(192,64,33,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(192,31);ctx.lineTo(192,97);ctx.moveTo(169,88);ctx.lineTo(192,63);ctx.lineTo(215,88);ctx.stroke();
  for(let i=0;i<1300;i++){
    ctx.fillStyle=i%3?'#3d362521':'#f1e0b418';ctx.fillRect(rng()*256,rng()*128,2+rng()*4,1+rng());
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

function clothing(T,source,o){
  const m=source.clone(),tracht=o.kind==='tracht';
  m.color.setHex(0xffffff);m.roughness=.91;m.map=null;m.name=tracht?'Speckiges Leder · Karohemd · Strümpfe':'Zerrissener Batikstoff und Denim';
  const dye=new T.Vector3(...o.dye);
  m.customProgramCacheKey=()=> 'garten-ghoul-kostuem-2:'+o.kind;
  m.onBeforeCompile=sh=>{
    sh.uniforms.ghoulDye={value:dye};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 ghoulP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nghoulP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 ghoulP;uniform vec3 ghoulDye;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=ghoulP;float ax=abs(p.x),fw=max(length(dFdx(p)),length(dFdy(p)));
        float detail=1.-smoothstep(.007,.032,fw);
        float f0=sin(p.y*25.+sin(p.x*45.)*1.6+p.z*39.);
        float f1=sin(p.y*61.+p.x*71.)*cos(p.z*54.+p.y*30.);
        float fleck=(.5+.5*sin(p.z*658.+p.x*1511.+cos(p.y*770.)*.83))*detail;
        float front=smoothstep(.04,.087,p.z),high=smoothstep(.92,.995,p.y);
        float rag=.51+.021*sin(p.x*113.)+.016*sin(p.z*145.);
        vec3 dye=ghoulDye;
        ${tracht?`
          float stitchLine=(ax-.112)/.003,flapLine=(p.y-(.70+.39*ax))/.006,cuffLine=(p.y-rag)/.015;
          float stitch=exp(-stitchLine*stitchLine)*front;
          float flap=front*exp(-flapLine*flapLine)*(1.-smoothstep(.080,.129,ax));
          float cuff=exp(-cuffLine*cuffLine);
          vec2 flower=vec2((ax-.112)*166.,(p.y-.657)*140.);
          float sprig=(1.-smoothstep(.76,1.,length(flower)*(.84+.19*cos(atan(flower.y,flower.x)*5.))))*front;
          float plaid=(smoothstep(.26,.64,cos(p.y*134.))+smoothstep(.20,.64,cos((p.x+p.z*.56)*133.)))*.5*detail;
          vec3 leather=vec3(.118,.058,.031)*(.93+.19*f0+.15*f1)+vec3(.088,.063,.029)*(stitch*.69+flap+cuff*.29+sprig*.93);
          vec3 wool=vec3(.142,.147,.102)*(.82+.21*f0+detail*.13*cos(ax*580.));
          vec3 shirt=mix(dye*.61,dye*1.24,plaid)*(.90+.16*f0);
          vec3 tint=mix(mix(wool,leather,smoothstep(rag-.018,rag+.008,p.y)),shirt,high);
        `:`
          float radius=length((p.xy-vec2(.043,1.24))*vec2(1.05,.81));
          float spiral=cos(68.*radius+1.6*sin(p.x*25.+p.y*29.)+p.z*13.);
          float rings=smoothstep(-.30,.72,spiral)*.72+.04;
          vec3 batik=mix(dye*.65,vec3(.33,.216,.104),rings)*(.91+.14*f0);
          float tearLine=(p.y-(1.26-.6*(p.x+.16)+.037*sin(p.x*188.)))/.005;
          float tear=exp(-tearLine*tearLine)*smoothstep(-.224,-.181,p.x)*(1.-smoothstep(-.080,-.053,p.x))*front;
          batik=mix(batik,vec3(.047,.040,.034),tear*.76);
          vec3 denim=vec3(.061,.108,.122)*(.89+.17*f0+.105*f1);
          float kneePatch=smoothstep(.06,.069,p.x)*(1.-smoothstep(.148,.157,p.x))*smoothstep(.50,.515,p.y)*(1.-smoothstep(.596,.605,p.y))*front;
          vec3 tint=mix(denim,batik,high);tint=mix(tint,vec3(.172,.118,.074),kneePatch*.88);
        `}
        float grime=smoothstep(.57,.91,(.5+.24*f0+.24*f1));
        tint*=1.-grime*.36-fleck*.10;
        float stainLine=(p.y-1.10-abs(p.x)*1.58)/.062;
        float oldStain=exp(-stainLine*stainLine)*front*(.5+.5*f1);
        diffuseColor.rgb*=mix(tint,vec3(.075,.020,.013),oldStain*.40);
      `);
  };
  return m;
}

export function ghoulCostumes(T){
  const templates=new Map(),swatch=sharedSet(T,'canvas',128);
  const brass=new T.MeshStandardMaterial({color:0x9b8659,roughness:.65,metalness:.39}),
    leather=new T.MeshStandardMaterial({color:0x66442b,roughness:.85,...swatch}),
    felt=new T.MeshStandardMaterial({color:0x3b4e39,roughness:.97,...swatch}),
    russet=new T.MeshStandardMaterial({color:0x544d35,roughness:.95,...swatch}),
    cord=new T.MeshStandardMaterial({color:0x8c7850,roughness:.86}),
    feather=new T.MeshStandardMaterial({color:0x8f8c70,side:T.DoubleSide,roughness:.89}),
    print=new T.MeshStandardMaterial({map:patchArt(T),side:T.DoubleSide,roughness:.91});
  const mirror=new T.Vector3(),v=(...p)=>new T.Vector3(...p);
  const hat=new T.LatheGeometry([[0,-.013],[.122,-.013],[.136,-.005],[.139,.004],[.133,.008],[.100,.010],
    [.091,.028],[.087,.076],[.076,.103],[.048,.118],[0,.121]].map(([r,y])=>new T.Vector2(r,y)),24);
  const wreath=new T.TorusGeometry(.093,.0048,6,24);
  const barb=new T.Shape();barb.moveTo(0,0);barb.quadraticCurveTo(-.025,.060,.038,.151);
  barb.quadraticCurveTo(.058,.10,.018,.048);barb.quadraticCurveTo(.016,.023,0,0);
  const plume=new T.ShapeGeometry(barb,9);
  const buckle=new T.BoxGeometry(.043,.024,.009),stud=new T.SphereGeometry(.007,8,6);
  function put(root,g,m,pos,name){const a=new T.Mesh(g,m);a.name=name;a.position.copy(pos);a.receiveShadow=true;root.add(a);return a;}
  function costume(i){
    const o=outfits[i%outfits.length],rig=createHuman(T,o.id),role=i%outfits.length;
    rig.actor.name=o.name;
    const body=rig.costumeMount('spine_03'),head=rig.costumeMount('head'),eye=rig.restPoint('eye_l');
    let template=templates.get(role);
    if(!template){
      const cloth=[];rig.actor.traverse(n=>{if(n.isMesh&&/^Cloth/.test(n.material.name))cloth.push(n.material);});
      const mods=new Map(cloth.map(m=>[m,clothing(T,m,o)]));
      const depth=(x,y)=>(rig.costumeDepth(x,y)??.125)+.009;
      const strap=[];
      for(const s of [-1,1]){
        for(const [x,y] of [[.094,1.00],[.102,1.16],[.118,1.32],[.125,1.40]])strap.push(v(x*s,y,depth(x*s,y)));
      }
      const at=v(-.091,1.19,depth(-.091,1.19));
      const stamp=new T.PlaneGeometry(.082,.083),uv=stamp.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)*.5+(role===1?.5:0));
      const tubes=o.kind==='tracht'?[strap.slice(0,4),strap.slice(4,8),[strap[1],v(0,1.152,at.z+.012),strap[5]]]
        .map((points,i)=>new T.TubeGeometry(new T.CatmullRomCurve3(points),i===2?8:12,i===2?.014:.013,6,false)):[];
      template={mods,strap,at,stamp,tubes};templates.set(role,template);
    }
    rig.actor.traverse(n=>{
      if(!n.isMesh)return;
      if(/^CapCloth/.test(n.material.name))n.visible=false;
      if(template.mods.has(n.material))n.material=template.mods.get(n.material);
    });
    if(o.kind==='tracht'){
      const p=v(.004,eye.y+.071,eye.z-.055),cap=put(head,hat,role===0?felt:russet,p,'Tracht · Filzhut');
      cap.scale.z=1.17;
      const ring=put(head,wreath,cord,p.clone().add(v(0,.026,0)),'Tracht · Kordel');ring.rotation.x=Math.PI/2;ring.scale.y=1.17;
      const f=put(head,plume,feather,p.clone().add(v(.081,.037,.006)),'Tracht · verwitterte Feder');f.rotation.set(.27,.40,-.39);
      for(let i=0;i<2;i++){
        put(body,template.tubes[i],leather,v(0,0,0),'Lederhose · Hosenträger');
        mirror.copy(template.strap[i*4+1]);mirror.z+=.012;
        put(body,buckle,brass,mirror,'Lederhose · Schnalle');
      }
      put(body,template.tubes[2],leather,v(0,0,0),'Lederhose · Bruststeg');
      put(body,stud,brass,v(0,1.151,template.at.z+.025),'Lederhose · Messingknopf');
    }else{
      put(body,template.stamp,print,template.at,'Kommune · bestickter Aufnäher').rotation.z=role===1?-.22:.17;
      const band=put(head,wreath,role===1?cord:leather,v(0,eye.y+.070,eye.z-.058),'Kommune · Stirnband');
      band.rotation.set(Math.PI*.5-.07,0,.03);band.scale.y=1.04;
    }
    return rig;
  }
  return costume;
}
