import {EQUIPMENT} from './ego-assets.js';
import {archiveShotFX} from './ego-archive-fx.js';
import {fistPhase,MELEE} from './melee-action.js';
import {LOADOUT} from './weapon-action.js';

// Each remote skeleton owns its animated nodes. Geometry and finishes are
// shared with the local models. Only the current item is in the scene graph.
export function matchEquipment(T,rig,replica,sound){
  const mount=rig.counterMount,cache=new Map(),fx=archiveShotFX(T,mount,true);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state={device:null,spec:null,kick:0,guard:0,jab:0,lead:0};
  const visual={loaded:true,reload:-1};
  let index=-1,pending=null,fired=-Infinity,serial=0;
  function show(item,layer){
    if(item===index)return;
    if(state.device)mount.remove(state.device.root);
    index=item;fx.clear();fired=-Infinity;visual.reload=-1;
    state.spec=EQUIPMENT[item];state.device=null;mount.visible=item>=0;
    if(item<0)return;
    if(!cache.has(item))cache.set(item,replica(item));
    state.device=cache.get(item);
    const model=state.device.root;
    model.traverse(o=>o.layers.set(layer));mount.add(model);
  }
  function reset(){
    pending=null;fired=-Infinity;visual.reload=-1;fx.clear();
  }
  function cue(item,side){
    pending={item,side};
    if(item<0)sound('swing');
    else sound('shot',EQUIPMENT[item].kind);
  }
  function update(pose,time,dt){
    const item=pose[9],aim=pose[10],reload=pose[11],loaded=pose[12],lower=pose[13],wall=pose[14];
    const event=pending;pending=null;
    // A one-shot event can precede its motion snapshot by one network tick.
    const current=event?.item??(time-fired<.075?index:item);
    show(current,pose[5]);
    if(event){fired=time;state.lead=-event.side;}
    const age=time-fired;
    const {spec,device}=state;
    state.guard=state.jab=state.kick=0;
    if(!device){
      if(age<MELEE.duration){
        const {weight,reach}=fistPhase(age);
        state.guard=weight;state.jab=reach;
      }
      return state;
    }
    const progress=current===item&&!event?reload:-1;
    if(progress>=0&&visual.reload>=0&&progress>visual.reload&&progress-visual.reload<.35){
      const clip=LOADOUT[spec.kind];
      for(const [at,key] of clip.cues)if(visual.reload<at/clip.reload&&progress>=at/clip.reload)
        sound(spec.kind==='bow'?'bow-'+key:key);
    }
    visual.loaded=current===item&&!!loaded&&!(event&&spec.kind==='bow');
    visual.reload=progress;
    state.aim=aim;state.reload=progress;state.lower=lower;state.wall=wall;
    const beat=age*spec.motion.returnRate;
    state.kick=age<.45?(beat+.24)*Math.exp(-beat)*2.12*Math.min(1.48,spec.recoil*31):0;
    device.animate(Math.min(10,age),visual);
    if(event&&spec.kind!=='bow')fx.fire(spec.emit,device.root,++serial,reduced,spec.kind);
    else fx.update(dt);
    return state;
  }
  return {cue,update,reset};
}
