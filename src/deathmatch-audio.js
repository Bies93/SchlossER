// One spatial bus per remote slot. Keep the listener fixed in Web Audio and
// rotate the last sound origin into camera space while its tail is audible.
// The built-in distance curve is disabled to avoid attenuating the mix twice.
export function matchSpatialAudio(ctx,sfx,verb,listener){
  const channels=new Map();
  // Leave quiet details linear, then round off peaks when several nearby
  // players fire together. One shared curve, before the dry and reverb split.
  const mix=ctx.createGain(),peaks=ctx.createWaveShaper();
  mix.gain.value=.25;
  peaks.curve=Float32Array.from({length:1025},(_,i)=>{
    const x=(i-512)/128,over=Math.abs(x)-.70;
    return over<=0?x:Math.sign(x)*(.70+.40*Math.tanh(over/.40));
  });
  mix.connect(peaks);peaks.connect(sfx);
  const send=ctx.createGain();
  send.gain.value=.12;
  peaks.connect(send);send.connect(verb);
  let activeUntil=0;
  function channel(slot){
    let c=channels.get(slot);
    if(c)return c;
    let node=ctx.createPanner?.();
    if(node?.positionX){
      node.panningModel='HRTF';
      node.rolloffFactor=0;
    }else node=ctx.createStereoPanner?.()??ctx.createGain();
    node.connect(mix);
    c={node,x:0,y:0,z:0,until:0};
    channels.set(slot,c);
    return c;
  }
  function locate(c,a){
    const dx=c.x-a.x,dy=c.y-a.y,dz=c.z-a.z;
    const d=Math.hypot(dx,dy,dz);
    const x=dx*a.rightX+dz*a.rightZ,z=dz*a.rightX-dx*a.rightZ;
    const {node}=c;
    if(node.positionX){
      node.positionX.value=x;
      node.positionY.value=dy;
      node.positionZ.value=z;
    }else if(node.pan){
      node.pan.value=Math.max(-.94,Math.min(.94,x/Math.max(.5,d)));
    }
    return d;
  }
  function place(slot,pos,crouch,bow){
    const c=channel(slot);
    c.x=pos.x;c.y=pos.y+1.4-.57*crouch;c.z=pos.z;
    c.until=activeUntil=ctx.currentTime+1.5;
    const d=locate(c,listener());
    // Half amplitude at 32 m for gunfire, 20 m for a bow. Nearby bursts
    // still share the normal effects slider and the master compressor.
    return {out:c.node,level:1/(1+(d/(bow?20:32))**1.55)};
  }
  function update(){
    if(ctx.currentTime>=activeUntil)return;
    const a=listener();
    for(const c of channels.values())if(ctx.currentTime<c.until)locate(c,a);
  }
  return {place,update};
}
