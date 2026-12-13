import {textiles,shoemaker} from './human-tailor.js';
import {cornea,brows,complexion} from './human-detail.js';
// Bind-space masks follow the skinned mesh and facial morphs. The same
// shader is shared by all portraits with the same base finish.
export function portraitFinish(T,material,id,origin,aged,dye){
  const seed=[...id].reduce((a,c)=>(a*31+c.charCodeAt(0))%65521,23);
  const eyeY=origin.y;
  const skin=/^Skin/.test(material.name),cloth=/^Cloth/.test(material.name);
  const hair=/^Hair/.test(material.name),eye=/^Eye/.test(material.name);
  if(!aged&&/^Brow/.test(material.name))return brows(T,material,id,dye);
  const outer=/^(Apron|LabCoat|RitualCloth|RitualStole|FieldOuterWool|FieldPatch|FieldCollar|FieldFlap|FieldShoulder)/.test(material.name);
  if(!aged&&/^Shoes/.test(material.name))return shoemaker(T,material,id,seed);
  if(!skin&&!cloth&&!hair&&!eye&&!outer)return;
  const shade=material.onBeforeCompile,key=material.customProgramCacheKey();
  if(eye&&!aged)return cornea(T,material,origin,seed);
  const iris=new T.Color([0x705238,0x556b65,0x836139,0x475f77,0x637052][seed%5]);
  if(eye)material.roughness=.205;
  if(hair){material.alphaToCoverage=true;material.roughness=.58;}
  const part=eye?'eye':hair?'hair':skin?aged?'aged':'skin':'fabric';
  material.customProgramCacheKey=()=>key+'-portrait-v3-'+part;
  material.onBeforeCompile=shader=>{
    shade.call(material,shader);
    const uniforms=shader.uniforms??={};
    if(!aged&&(cloth||outer))return textiles(T,shader,material);
    if(eye){
      uniforms.irisColor={value:iris};
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nuniform vec3 irisColor;')
        .replace('#include <color_fragment>',`#include <color_fragment>
          float irisY=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          float chroma=max(0.,diffuseColor.r-diffuseColor.b);
          float irisMask=smoothstep(.011,.081,chroma)*(1.-smoothstep(.26,.57,irisY));
          diffuseColor.rgb=mix(diffuseColor.rgb,irisColor*irisY*8.,irisMask*.72);
          diffuseColor.rgb*=vec3(.84,.84,.83);
        `)
        .replace('#include <opaque_fragment>',`
          // A sky-shaped catchlight, attenuated with the light in the room.
          float glintEye=pow(max(0.,dot(normal,normalize(vec3(-.25,.42,1.)))),168.);
          float lightEye=dot(outgoingLight,vec3(.27,.58,.15));
          outgoingLight+=vec3(.84,.91,1.)*glintEye*min(.62,lightEye*2.7+.033);
          #include <opaque_fragment>`);
      return;
    }
    if(hair){
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edgeHair=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
        float crownHair=smoothstep(-.46,.86,normal.y);
        outgoingLight=outgoingLight*(.86+.25*crownHair)+
          sqrt(max(outgoingLight,vec3(0.)))*edgeHair*crownHair*vec3(.109,.103,.096);
        #include <opaque_fragment>`);
      return;
    }
    if(skin&&!aged)return complexion(T,shader,material,id,seed,origin);
    if(skin){
      uniforms.faceY={value:eyeY};
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nuniform float faceY;')
        .replace('#include <roughnessmap_fragment>',`
          vec2 facePointER=vec2(abs(castP.x),castP.y-faceY);
          float faceMaskER=smoothstep(.038,.107,castP.z)*(1.-smoothstep(.086,.119,facePointER.x));
          float erlPortraitCheek=exp(-length((facePointER-vec2(.047,-.036))*vec2(38.,52.)));
          float erlPortraitEyelid=exp(-length((facePointER-vec2(.031,-.003))*vec2(57.,78.)));
          float erlPortraitNose=exp(-length((facePointER-vec2(.0,-.031))*vec2(66.,41.)));
          float erlPortraitLips=1.-smoothstep(.72,1.23,length((facePointER-vec2(0.,-.068))*vec2(38.,112.)));
          float erlPortraitFlush=faceMaskER*min(1.,.86*erlPortraitCheek+.68*erlPortraitNose+.51*erlPortraitLips);
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.115,.835,.811),erlPortraitFlush);
          diffuseColor.rgb*=1.-faceMaskER*(erlPortraitEyelid*.25+erlPortraitLips*.073);
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor-.113-faceMaskER*(.15*erlPortraitNose+.157*erlPortraitLips+.06*erlPortraitCheek)+castFine*.22,.365,.81);
        `)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec3 erlPortraitPores=vec3(dFdx(castFine),dFdy(castFine),0.);
          normal=normalize(normal+erlPortraitPores*.086);
        `)
        .replace('#include <opaque_fragment>',`
          float erlPortraitVelvet=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          vec3 bounceSkin=max(vec3(0.),reflectedLight.indirectDiffuse);
          outgoingLight+=bounceSkin*(vec3(.215,.082,.043)*erlPortraitVelvet+vec3(.133,.042,.026)*erlPortraitFlush);
          #include <opaque_fragment>`);
    }else{
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        float closeFabric=1.-smoothstep(.00045,.0034,castD);
        float threadWeft=sin(dot(castP,vec3(2013.,644.,1052.)))*sin(castP.y*2162.+castP.z*861.);
        float erlPortraitWarp=closeFabric*threadWeft;
        diffuseColor.rgb*=1.+.113*erlPortraitWarp;
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+castFine*.162+erlPortraitWarp*.071,.52,.985);
      `).replace('#include <opaque_fragment>',`
        float grazingThread=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
        outgoingLight+=sqrt(max(vec3(0.),reflectedLight.indirectDiffuse))*.065*grazingThread;
        #include <opaque_fragment>`);
    }
  };
}
