import {LAB,LAB_LAYER} from './lab-layout.js';

const unstable=new Set(['return','plant','lock','ward','cells']);
const ambient={hopClub:.52,chapel:.40,southShrine:.42,infirmary:.67,southPrivate:.54,cells:.74,brewery:.76};

// Fixed shader light count on both floors. Keep sources assigned when the
// nearest-neighbour order changes and fade only the slot being repurposed.
export function cellarLighting(T,deck,emitters){
  const hemi=new T.HemisphereLight(0xa4b0a7,0x444038,.86);hemi.layers.set(LAB_LAYER);deck.add(hemi);
  const slots=Array.from({length:4},()=>{
    const light=new T.PointLight(0xffffff,0,0,2);light.layers.set(LAB_LAYER);deck.add(light);
    return {light,source:null,target:null,blend:0};
  });
  let fade=.86,brownout=null,phase=0;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function select(id,p,render,instant){
    const choices=[];
    for(const cell of render)for(const source of emitters[cell]??[]){
      const [x,z]=source;
      const keep=slots.some(slot=>slot.target===source);
      const anchor=cell===id&&(
        id==='hopClub'&&(x===11.7||x===18.7)||
        id==='chambers'&&x===-14.43
      );
      const score=Math.hypot(p.x-x,p.z-z)+(cell===id?-.9:2)-(keep?.48:0)-(anchor?20:0);
      choices.push({source,cell,score});
    }
    choices.sort((a,b)=>a.score-b.score);
    choices.length=Math.min(choices.length,slots.length);
    brownout=unstable.has(id)?choices.find(c=>c.cell===id)?.source:null;
    const pending=choices.map(c=>c.source);
    for(const slot of slots){
      const index=pending.indexOf(slot.target);
      if(index===-1)slot.target=null;
      else pending.splice(index,1);
    }
    for(const slot of slots){
      if(!slot.target)slot.target=pending.shift()??null;
      if(instant){slot.source=null;slot.blend=1;}
    }
    fade=ambient[id]??.84;
    if(instant){hemi.intensity=fade;phase=0;}
  }
  function tick(dt){
    phase=(phase+dt)%7.2;
    const drop=!reduced&&phase>5.55&&phase<6.16?1-.16*Math.sin((phase-5.55)/.61*Math.PI)**2:1;
    let changed=false;
    if(hemi.intensity!==fade){
      hemi.intensity=T.MathUtils.damp(hemi.intensity,fade,9,dt);
      if(Math.abs(hemi.intensity-fade)<.001)hemi.intensity=fade;
      changed=true;
    }
    for(const slot of slots){
      const {light,target}=slot;
      if(slot.source!==target){
        if(slot.source)slot.blend=Math.max(0,slot.blend-dt*7);
        if(!slot.source||!slot.blend){
          slot.source=target;changed=true;
          if(target){
            const [x,z,color,,range,height]=target;
            light.position.set(x,height===undefined?LAB.ceiling-.56:LAB.floor+height,z);
            light.color.setHex(color);light.distance=range;
          }
        }
      }
      if(slot.source===target&&target)slot.blend=Math.min(1,slot.blend+dt*5);
      const gain=slot.blend*slot.blend*(3-2*slot.blend);
      const power=slot.source?slot.source[3]*gain*(slot.source===brownout?drop:1):0;
      if(light.intensity!==power){changed=true;light.intensity=power;}
    }
    return changed;
  }
  return {select,tick};
}
