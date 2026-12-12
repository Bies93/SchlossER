// Count complete frames, including auxiliary views. A rolling window of
// presentation intervals is more useful than one instantaneous FPS value.
export function frameBudget(renderer,panel,select,refresh,applyRatio){
  const samples=new Float32Array(180);
  let count=0,cursor=0,previous=0,nextText=0,slow=0,fast=0,lastResize=0,ready=0;
  let cap=Infinity,ratio=1,deadline=0;
  renderer.info.autoReset=false;
  try{
    const mode=localStorage.getItem('schlosser.pacing');
    if(['free','30','45','adaptive'].includes(mode))select.value=mode;
  }catch{}
  function reset(){
    deadline=previous=nextText=slow=fast=cursor=count=0;
  }
  function configure(maxDpr){
    cap=maxDpr;
    ratio=Math.min(devicePixelRatio,cap);
    applyRatio(ratio);
    reset();
  }
  select.onchange=()=>{
    try{localStorage.setItem('schlosser.pacing',select.value);}catch{}
    configure(cap);refresh();
  };
  window.addEventListener('keydown',event=>{
    if(event.code!=='F3'||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();
    if(event.repeat)return;
    panel.hidden=!panel.hidden;
    nextText=0;refresh();
  });
  function skip(now){
    const limit=Number(select.value);
    if(!limit)return false;
    const interval=1000/limit;
    if(now<deadline-.7)return true;
    deadline=(deadline&&now-deadline<interval?deadline:now)+interval;
    return false;
  }
  function tick(now){
    const dt=now-previous;
    if(!previous||dt>900||dt<=0){previous=now;return;}
    previous=now;
    samples[cursor]=dt;cursor=(cursor+1)%samples.length;
    count=Math.min(samples.length,count+1);
    // Only adapt supersampling. Preserve native output and all materials,
    // detail levels and effect settings. Hysteresis avoids frequent buffer churn.
    if(select.value!=='adaptive'||cap<=1||devicePixelRatio<=1||now-lastResize<4000)return;
    slow=dt>1000/36?slow+dt:Math.max(0,slow-dt*.6);
    fast=dt<1000/52?fast+dt:Math.max(0,fast-dt*3);
    if(slow<1550&&fast<5500)return;
    const next=Math.max(1,Math.min(cap,devicePixelRatio,ratio+(slow>=1550?-.125:.125)));
    slow=fast=0;
    if(Math.abs(next-ratio)>.01){
      lastResize=now;ratio=next;applyRatio(ratio);refresh();
    }
  }
  function paint(now,layer){
    if(panel.hidden||now<nextText)return;
    nextText=now+400;
    const history=Array.from(samples.subarray(0,count)).sort((a,b)=>a-b);
    const avg=history.reduce((a,b)=>a+b,0)/count;
    const low=history[Math.max(0,Math.ceil(count*.99)-1)];
    const {width,height}=renderer.domElement;
    const {info}=renderer,{calls,triangles}=info.render;
    panel.textContent=[
      count?Math.round(1000/avg)+' FPS   ·   '+avg.toFixed(1)+' ms   ·   P99 '+low.toFixed(1)+' ms':'Standbild',
      width+' × '+height+'   ·   '+renderer.getPixelRatio().toFixed(2)+'×   ·   Ebene '+layer,
      calls+' Draw Calls   ·   '+triangles.toLocaleString('de-DE')+' Dreiecke',
      info.memory.geometries+' Geometrien   ·   '+info.memory.textures+' Texturen',
      (info.programs?.length??0)+' Programme'+(ready?'   ·   Start '+(ready/1000).toFixed(1)+' s':'')
    ].join('\n');
  }
  return {skip,reset,configure,tick,paint,ready(ms){ready=ms;},start(){renderer.info.reset();}};
}
