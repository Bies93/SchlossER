import {moonlight,rain} from './climate.js';
// Window reflections and gold-leaf lettering for the square and approach lanes.
export function townGlass(material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.streetNight=moonlight;shader.uniforms.streetRain=rain;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 streetP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nstreetP=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 streetP;
      uniform float streetNight,streetRain;
      float streetHash(vec2 q){
        vec3 h=fract(q.xyx*vec3(.1031,.11369,.13787));
        h+=dot(h,h.yzx+19.19);
        return fract((h.x+h.y)*h.z);
      }`).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 toward=normalize(streetP-cameraPosition);
      vec3 paneN=normalize(cross(dFdx(streetP),dFdy(streetP)));
      vec3 reflected=reflect(toward,paneN);
      float u=dot(streetP+reflected*23.,vec3(.81,0.,.76));
      float ridge=.114+.09*streetHash(vec2(floor(u*.14),.52))-.13*abs(fract(u*.14)-.5);
      float sky=smoothstep(ridge-.017,ridge+.013,reflected.y);
      float row=streetP.x*.92+streetP.z*.84;
      float folds=.5+.5*cos(row*42.+.63*sin(streetP.y*3.+row*13.));
      float pane=streetHash(floor(vec2(row*1.95,streetP.y*1.44)));
      float haze=.7+.22*folds+.17*pane;
      float lamps=1.-smoothstep(.0,.45,abs(fract(u*.38)-.5));
      vec3 glass=mix(vec3(.032,.036,.042)+lamps*.023,vec3(.176,.244,.33),sky);
      float oblique=1.-abs(dot(paneN,toward));
      float sheen=oblique*oblique+.12*streetRain;
      float drape=smoothstep(.22,.47,diffuseColor.g)*folds;
      float reveal=.55+.45*smoothstep(.05,.70,fract((streetP.y-.42)*.367));
      diffuseColor.rgb=(diffuseColor.rgb*haze*.29+glass*(.34+.42*pane)+vec3(.11,.088,.054)*drape)*reveal;
      float reflection=.16+.18*pane+.72*sheen;
      float shade=1.-.86*streetNight;
      `).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance*=haze*(.55+.47*pane+.22*smoothstep(0.,2.8,streetP.y))*reveal;
      totalEmissiveRadiance+=glass*reflection*shade;
      #ifdef OPAQUE
        totalEmissiveRadiance+=vec3(.014,.007,.002)*drape;
      #else
        float shopLamp=smoothstep(1.36,2.64,streetP.y)*(.24+.76*streetNight);
        totalEmissiveRadiance+=vec3(.80,.41,.13)*shopLamp*(.49+.36*folds);
      #endif
      `);
  };
  material.customProgramCacheKey=()=> 'markt-fenster-2';
}

// A single atlas keeps unique shop fascias and enamel street numbers in one draw.
export function townLettering(T,root){
  const sheet=document.createElement('canvas'),s=1024;
  sheet.width=s*2;sheet.height=s;
  const c=sheet.getContext('2d'),pos=[],uv=[],ix=[];
  const names=['CAFÉ LUISE','BUCHHANDLUNG','HOF-APOTHEKE','KONDITOREI','BLUMENHAUS','WEINSTUBE','ATELIER','GLAS & PORZELLAN'];
  for(let i=0;i<8;i++){
    const y=i*128;
    c.fillStyle=['#1b3c37','#253142','#432d2c','#583334'][i%4];
    c.fillRect(0,y,s,128);c.strokeStyle='#ceac6b';c.lineWidth=3;c.strokeRect(12,y+10,1000,108);
    c.textAlign='center';c.textBaseline='middle';c.font='bold 78px Georgia';
    c.fillStyle='#ffe2a5';c.fillText(names[i],512,y+67,934);
    for(let j=0;j<8;j++){
      const n=i*8+j+1,x=s+j*128;
      c.fillStyle='#163a58';c.fillRect(x,y,128,128);c.strokeStyle='#f9ecd4';c.strokeRect(x+6,y+6,116,116);
      c.fillStyle='#faf3de';c.font='bold 76px Georgia';c.fillText(n,x+64,y+69);
    }
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;
  function label(p,x,y,d,w,h,id,number=false){
    const l=x-w/2,r=x+w/2,a=pos.length/3;
    pos.push(...p(l,y,d),...p(r,y,d),...p(r,y+h,d),...p(l,y+h,d));
    const u=number?.5+(id%8)/16:0,v=1-(number?Math.floor(id/8):id%8)/8,U=u+(number?1/16:.5);
    uv.push(u+.002,v-.121,U-.002,v-.121,U-.002,v-.004,u+.002,v-.004);ix.push(a,a+1,a+2,a,a+2,a+3);
  }
  function finish(){
    const geo=new T.BufferGeometry();geo.setIndex(ix);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.43,emissive:0xffeacb,emissiveMap:map,emissiveIntensity:.13}));
    mesh.name='Altstadt · Ladenschilder und Hausnummern';root.add(mesh);
  }
  return {finish,label};
}
