import {weaponBank} from './weapon-audio.js';
import {matchSpatialAudio} from './deathmatch-audio.js';
import {FESTIVAL_PA} from './festival-layout.js';
// Audio starts on a gesture.
const sound={
  stone:[130,1850,3600,.105], gravel:[100,890,3100,.155], lawn:[89,570,1750,.14], hall:[111,1270,3900,.12],
  wood:[156,724,2450,.105]
};
const FOOT_LEVEL=.34; // About -9.4 dB, applied to every layer of the step.
export function makeAudio(listener,musicUrl,choirUrl,orbUrl,clubUrl,prisonerUrl,npcUrls={},weaponUrls={},ravenUrl,bergUrl,festivalUrl,deathmatchUrl) {
  const weapons=weaponBank(weaponUrls);
  let ctx,master,music,sfx,verb,noise,ac,playing=false,combat=false,enabled=true,bedTime=0;
  let track,loading,source,voice,started=0,offset=0,matchTrack=null;
  let danceBus,danceWet=0,danceBuffer,danceLoad,danceRetry=0,danceNode,danceStart=0,danceOffset=0;
  let bergBus,bergWet=false,bergPlaying=false,bergLoad,bergBuffer,bergNode,bergRetry=0,bergStart=0;
  let festivalGain,festivalPan,festivalBuffer,festivalLoad,festivalNode,festivalMix=0,festivalRetry=0;
  const spokenClips=new Map(),pendingClips=new Map();
  let clipBytes=0;const clipBudget=12*1024*1024;
  let choirRequest,choirVoice,choirFailed=false;
  let npcRequest,npcVoice;
  let ravenToken=0,ravenNode=null;
  let radioVoice,radioAt;
  let levels={music:.48,sfx:.72};
  try{
    const saved=JSON.parse(localStorage.getItem('schlosser.audio')||'null');
    if(saved){
      for(const k of ['music','sfx'])if(Number.isFinite(saved[k]))levels[k]=Math.max(0,Math.min(1,saved[k]));
      enabled=saved.enabled!==false;
    }
  }catch{}
  const store=()=>{try{localStorage.setItem('schlosser.audio',JSON.stringify({...levels,enabled}))}catch{}};
  let seed=194023;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function gain(out,level){
    const n=ctx.createGain();n.gain.value=level;n.connect(out);return n;
  }
  function setup(){
    const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!AC)return false;
    ctx=new AC();const compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-14;compressor.ratio.value=5;compressor.attack.value=.006;
    compressor.connect(ctx.destination);master=gain(compressor,0);music=gain(master,levels.music);sfx=gain(master,levels.sfx);
    const impulse=ctx.createBuffer(2,Math.round(ctx.sampleRate*1.26),ctx.sampleRate);
    for(let c=0;c<2;c++){
      const d=impulse.getChannelData(c);
      for(let i=0;i<d.length;i++)d[i]=(random()*2-1)*(1-i/d.length)**3*.38;
    }
    verb=ctx.createConvolver();verb.buffer=impulse;verb.connect(gain(sfx,.23));
    const taps=ctx.createBuffer(1,Math.round(ctx.sampleRate*2),ctx.sampleRate),s=taps.getChannelData(0);
    for(let i=0;i<s.length;i++)s[i]=random()*2-1;
    noise=taps;
    ac=ctx.createPeriodicWave(new Float32Array(13),Float32Array.from([0,1,.38,.27,.11,.072,.051,.025,.018,.015,.011,.01,.008]));
    return true;
  }
  const live=()=>playing&&enabled&&ctx?.state==='running';
  function route(out,pan,wet){
    const stereo=ctx.createStereoPanner&&Math.abs(pan)>.01;
    if(!wet&&!stereo)return {node:out,close(){}};
    const node=stereo?ctx.createStereoPanner():ctx.createGain();
    if(stereo)node.pan.value=pan;
    node.connect(out);
    const send=wet?gain(verb,wet):null;
    if(send)node.connect(send);
    return {node,close(){node.disconnect();send?.disconnect()}};
  }
  function env(g,t,a,tail,vol){
    g.gain.setValueAtTime(.00001,t);
    g.gain.exponentialRampToValueAtTime(Math.max(.00002,vol),t+a);
    g.gain.exponentialRampToValueAtTime(.00001,t+a+tail);
  }
  function tone(out,t,f,tail,vol,{type='sine',end=f,attack=.009,pan=0,wet=0,wave,shiver=0}={}){
    const bus=route(out,pan,wet),g=gain(bus.node,0),o=ctx.createOscillator();
    if(wave)o.setPeriodicWave(wave);else o.type=type;
    o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+attack+tail*.72);
    o.connect(g);env(g,t,attack,tail,vol);
    let lfo,depth;
    if(shiver){
      lfo=ctx.createOscillator();lfo.frequency.value=4.0+random()*.9;
      depth=gain(o.detune,shiver);lfo.connect(depth);lfo.start(t);lfo.stop(t+attack+tail+.04);
    }
    o.start(t);o.stop(t+attack+tail+.04);
    o.onended=()=>{o.disconnect();g.disconnect();bus.close();lfo?.disconnect();depth?.disconnect()};
  }
  function grit(out,t,tail,vol,hp,lp,{pan=0,wet=0,attack=.005,rate=1}={}){
    const source=ctx.createBufferSource(),hi=ctx.createBiquadFilter(),lo=ctx.createBiquadFilter();
    const bus=route(out,pan,wet),g=gain(bus.node,0);
    hi.type='highpass';hi.frequency.value=hp;lo.type='lowpass';lo.frequency.value=lp;
    source.buffer=noise;source.playbackRate.value=rate;source.connect(hi);hi.connect(lo);lo.connect(g);
    env(g,t,attack,tail,vol);
    source.start(t,random()*.76);source.stop(t+attack+tail+.016);
    source.onended=()=>{source.disconnect();hi.disconnect();lo.disconnect();g.disconnect();bus.close()};
  }
  function startTrack(){
    const url=matchTrack||musicUrl;
    if(!live()||source||!url)return;
    if(!track){
      // Decode once, only when sound is requested. A single buffer source
      // loops on a sample boundary without a media-element seek or timer.
      loading??=fetch(url).then(r=>{if(!r.ok)throw Error('Musik nicht erreichbar');return r.arrayBuffer()})
        .then(bytes=>{
          const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
          // 32 kHz preserves the useful bandwidth of this track and bounds stereo PCM memory.
          let decoder=ctx;if(Offline&&!matchTrack)try{decoder=new Offline(2,1,32000)}catch{}
          return decoder.decodeAudioData(bytes);
        }).then(decoded=>{track=decoded;startTrack()}).catch(()=>{}).finally(()=>{loading=null});
      return;
    }
    const node=ctx.createBufferSource(),amp=gain(music,0),t=ctx.currentTime;
    node.buffer=track;node.loop=true;node.connect(amp);
    amp.gain.linearRampToValueAtTime(.72,t+.14);
    node.onended=()=>{node.disconnect();amp.disconnect()};
    node.start(t,offset);source=node;voice=amp;started=t;
  }
  function stopTrack(){
    if(!source)return;
    const t=ctx.currentTime;
    offset=(offset+t-started)%track.duration;
    voice.gain.cancelScheduledValues(t);voice.gain.setTargetAtTime(0,t,.013);
    source.stop(t+.055);source=null;voice=null;
  }
  function choirStatus(){
    if(!choirUrl||!(globalThis.AudioContext||globalThis.webkitAudioContext))return 'unavailable';
    if(!enabled)return 'muted';
    return choirVoice?'playing':choirRequest?'loading':choirFailed?'retry':'ready';
  }
  function prepareClip(url){
    const cached=spokenClips.get(url);
    if(cached){spokenClips.delete(url);spokenClips.set(url,cached);return Promise.resolve(cached);}
    if(!pendingClips.has(url))pendingClips.set(url,fetch(url)
      .then(r=>{if(!r.ok)throw Error('Sprachaufnahme nicht erreichbar');return r.arrayBuffer()})
      .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
        const size=buffer.length*buffer.numberOfChannels*4;
        if(size<=clipBudget){
          while(clipBytes+size>clipBudget){
            const [old,b]=spokenClips.entries().next().value;
            spokenClips.delete(old);clipBytes-=b.length*b.numberOfChannels*4;
          }
          spokenClips.set(url,buffer);clipBytes+=size;
        }
        return buffer;
      }).finally(()=>pendingClips.delete(url)));
    return pendingClips.get(url);
  }
  function stopRaven(){
    ravenToken++;
    if(ravenNode){ravenNode.stop();ravenNode=null;}
  }
  async function raven(at){
    if(!live()||!ravenUrl)return;
    stopRaven();const token=ravenToken;
    try{
      const buffer=await prepareClip(ravenUrl);
      if(!live()||ravenToken!==token)return;
      const a=listener(),x=at.x-a.x,z=at.z-a.z,d=Math.hypot(x,z);
      if(d>16||Math.abs(at.y-a.y)>3.1)return;
      const pan=Math.max(-.65,Math.min(.65,(x*a.rightX+z*a.rightZ)/Math.max(d,1)));
      const bus=route(sfx,pan,.014),amp=gain(bus.node,.86/(1+(d/8)**2));
      const node=ctx.createBufferSource();node.buffer=buffer;node.connect(amp);ravenNode=node;
      node.onended=()=>{node.disconnect();amp.disconnect();bus.close();if(ravenNode===node)ravenNode=null;};
      node.start();
    }catch{/* Outdoor ambience is optional. */}
  }
  function stopChoir(){
    choirRequest=null;
    if(!choirVoice)return;
    const entry=choirVoice,now=ctx.currentTime;choirVoice=null;
    entry.amp.gain.cancelScheduledValues(now);entry.amp.gain.setTargetAtTime(0,now,.037);
    entry.node.stop(now+.15);mix();
  }
  function updateChoir(){
    if(!choirVoice)return;
    const {at,amp,pan,url}=choirVoice,a=listener(),dx=at.x-a.x,dz=at.z-a.z,d=Math.hypot(dx,dz),isPrison=url===prisonerUrl;
    if(d>(isPrison?7.1:9.5)){stopChoir();return;}
    const t=ctx.currentTime,volume=(isPrison?.85:1.33)/(1+(Math.max(0,d-.9)/(isPrison?3.9:4.2))**2.3);
    if(choirVoice.volume===undefined||Math.abs(volume-choirVoice.volume)>.010){
      choirVoice.volume=volume;amp.gain.setTargetAtTime(volume,t,.055);
    }
    if(pan){
      const balance=Math.max(-.60,Math.min(.60,(dx*a.rightX+dz*a.rightZ)/Math.max(d,.9)));
      if(choirVoice.balance===undefined||Math.abs(balance-choirVoice.balance)>.014){
        choirVoice.balance=balance;pan.pan.setTargetAtTime(balance,t,.07);
      }
    }
  }
  async function playChoir(at,url=choirUrl){
    const status=choirStatus();
    if(!url||!playing||(status!=='ready'&&status!=='retry')||(!ctx&&!setup()))return;
    const request={at,url};choirRequest=request;choirFailed=false;
    try{
      const [,buffer]=await Promise.all([ctx.resume(),prepareClip(url)]);
      if(choirRequest!==request||!live())return;
      const a=listener();
      if(Math.hypot(at.x-a.x,at.z-a.z)>(url===prisonerUrl?6.55:4.8))return;
      const node=ctx.createBufferSource(),pan=ctx.createStereoPanner?.(),amp=gain(sfx,0);
      node.buffer=buffer;
      if(pan){node.connect(pan);pan.connect(amp);}else node.connect(amp);
      const entry={at,node,pan,amp,url};choirVoice=entry;
      node.onended=()=>{
        node.disconnect();pan?.disconnect();amp.disconnect();
        if(choirVoice===entry){choirVoice=null;mix();}
      };
      node.start();updateChoir();mix();
    }catch{
      if(choirRequest===request)choirFailed=true;
    }finally{
      if(choirRequest===request)choirRequest=null;
    }
  }
  const npcTalking=id=>npcVoice?.id===id||npcRequest?.id===id;
  function stopNpc(id){
    if(id&&npcRequest?.id!==id&&npcVoice?.id!==id)return;
    npcRequest=null;
    if(!npcVoice)return;
    const {node,amp}=npcVoice,t=ctx.currentTime;
    npcVoice=null;
    amp.gain.cancelScheduledValues(t);amp.gain.setTargetAtTime(0,t,.021);node.stop(t+.08);
    mix();
  }
  function updateNpc(){
    if(!npcVoice)return;
    const {at,amp,pan}=npcVoice,a=listener(),x=at.x-a.x,z=at.z-a.z,d=Math.hypot(x,z);
    if(d>5.5||Math.abs(at.y+1.4-a.y)>1.95){stopNpc();return;}
    const time=ctx.currentTime,level=1.12*npcVoice.trim/(1+(Math.max(0,d-.85)/3.1)**2);
    if(Math.abs(level-npcVoice.level)>.012){npcVoice.level=level;amp.gain.setTargetAtTime(level,time,.045);}
    if(pan){
      const balance=Math.max(-.66,Math.min(.66,(x*a.rightX+z*a.rightZ)/Math.max(d,1)));
      if(Math.abs(balance-npcVoice.balance)>.015){npcVoice.balance=balance;pan.pan.setTargetAtTime(balance,time,.06);}
    }
  }
  async function playNpc(id,at,started,finished,clip=id,stillValid){
    const url=npcUrls[clip];
    if(!url||!at||!playing||!enabled||npcTalking(id)||(!ctx&&!setup()))return;
    stopNpc();stopRadio();
    const request={id};npcRequest=request;
    try{
      const [,buffer]=await Promise.all([ctx.resume(),prepareClip(url)]);
      if(npcRequest!==request||!live()||stillValid&&!stillValid())return;
      const a=listener();
      if(Math.hypot(at.x-a.x,at.z-a.z)>4.0||Math.abs(at.y+1.4-a.y)>1.95)return;
      const node=ctx.createBufferSource(),pan=ctx.createStereoPanner?.(),amp=gain(sfx,0);
      node.buffer=buffer;if(pan){node.connect(pan);pan.connect(amp);}else node.connect(amp);
      const trim=clip==='bonsSchluchzen'?1.37:1;
      const entry={id,at,node,pan,amp,level:-1,balance:0,trim};npcVoice=entry;
      node.onended=()=>{
        node.disconnect();pan?.disconnect();amp.disconnect();
        if(npcVoice===entry){npcVoice=null;mix();finished?.();}
      };
      node.start();updateNpc();mix();started?.(buffer.duration);
    }catch{/* The subtitle remains available if a recording cannot play. */}
    finally{if(npcRequest===request)npcRequest=null;}
  }
  function mix(){
    if(!ctx)return;
    const t=ctx.currentTime;
    master.gain.setTargetAtTime(playing&&enabled?.55:0,t,.038);
    const voiceDuck=Math.min(npcVoice?.58:1,choirVoice?(choirVoice.url===prisonerUrl?.66:.42):1);
    music.gain.setTargetAtTime(levels.music*voiceDuck*(1-danceWet)*(bergWet?0:1)*(1-festivalMix*.78),t,voiceDuck<1?.085:.23);
    bergBus?.gain.setTargetAtTime(bergPlaying?levels.music*.51*voiceDuck:0,t,.12);
    danceBus?.gain.setTargetAtTime(levels.music*danceWet*.88*(npcVoice?.38:1),t,.12);
    festivalGain?.gain.setTargetAtTime(levels.music*festivalMix*.63*voiceDuck,t,.12);
    sfx.gain.setTargetAtTime(levels.sfx,t,.046);
  }
  function play(){
    playing=true;
    try{
      if(!enabled||(!ctx&&!setup()))return;
      weapons.decode(ctx);
      if(ravenUrl)prepareClip(ravenUrl).catch(()=>{});
      mix();ctx.resume().then(startTrack,()=>{});
    }catch{/* Audio is optional on browsers without Web Audio. */}
  }
  function pause(){
    playing=false;club(0);berg(false);festival(false);stopTrack();stopChoir();stopRadio();stopNpc();stopRaven();mix();
  }
  function toggle(){
    enabled=!enabled;store();mix();
    if(enabled&&playing)play();
    else{club(0);berg(false);festival(false);stopTrack();stopChoir();stopRadio();stopNpc();stopRaven();}
    return enabled;
  }
  function sample(id,volume,rate=1,pan=0,wet=0,out=sfx){
    const buffer=weapons.get(id);if(!buffer)return false;
    const bus=route(out,pan,wet),g=gain(bus.node,volume),n=ctx.createBufferSource();
    n.buffer=buffer;n.playbackRate.value=rate;n.connect(g);
    n.onended=()=>{n.disconnect();g.disconnect();bus.close()};n.start();return true;
  }
  // Different bodies and room tails layer on top of the local recordings.
  // Pitch, decay and stereo placement vary independently on repeated cues.
  const signature={
    bow:[254,.089,.034,.045,1.08],rifle:[122,.103,.071,.089,.96],
    pistol:[185,.072,.054,.072,1.18],shotgun:[88,.145,.116,.15,.87],
    archive:[106,.139,.054,.115,.81],aug:[152,.078,.036,.059,1.03]
  };
  let shotIndex=0,previousShot=-1;
  function roomTail(kind,space,t,v,wet){
    const [pitch,length,level,body]=signature[kind];
    const pan=.24+random()*.23,rapid=t-previousShot<.18;
    previousShot=t;
    const early=space==='outdoor'?.083:space==='hall'?.038:.021;
    const decay=space==='outdoor'?.26:space==='hall'?.38:.31;
    const volume=level*(rapid?.63:1);
    tone(sfx,t+.002,pitch*v,length,body,{attack:.0014,end:pitch*v*.54,pan:.045,wet:wet*.62});
    grit(sfx,t+early,decay,volume,154,2250,{attack:.010,pan:-pan,wet,rate:.92*v});
    if(!rapid)grit(sfx,t+early*1.52,decay*1.1,volume*.68,209,1520,{attack:.016,pan,wet,rate:.83*v});
    if(kind==='bow'){
      tone(sfx,t+.017,384*v,.177,.023,{end:318*v,attack:.006,wet:.12,pan:-.16});
      grit(sfx,t+.031,.094,.084,1340,6400,{attack:.018,pan:-.18,wet:.07,rate:v});
    }else if(kind==='pistol'||kind==='rifle'){
      grit(sfx,t+(kind==='pistol'?.028:.049),.039,.109,1300,5200,{attack:.001,pan:.23,wet:.12,rate:v});
    }else if(kind==='shotgun'){
      grit(sfx,t+.008,.179,.161,71,1400,{attack:.004,pan:-.10,wet:wet+.08,rate:v*.79});
    }
  }
  function shot(kind,space='outdoor'){
    if(!live())return;
    const t=ctx.currentTime+.005,v=.95+random()*.10;
    if(kind==='melee'){
      grit(sfx,t+.059,.102,.205,240,3550,{attack:.039,wet:.035,rate:v*.91});
      grit(sfx,t+.038,.067,.066,735,4950,{attack:.028,wet:.04,rate:v});return;
    }
    const n=shotIndex++;
    const archive=kind==='archive',rifleSound=kind==='rifle'||kind==='pistol'||archive;
    const file=kind==='bow'?'bow_fire_0'+(1+n%3):rifleSound?'rifle_field_'+(1+n%2):'shotgun_field';
    const wet=space==='cellar'?.36:space==='hall'?.24:.07;
    if(signature[kind])roomTail(kind,space,t,v,wet);
    if(kind==='aug'){
      // Alternate the field recordings under a short attack, low thump
      // and a close off-centre clack. Keep a dry transient without samples.
      const recorded=sample('rifle_field_'+(1+n%2),.46,v*1.065,.045,wet*.83);
      grit(sfx,t,.023,recorded?.13:.48,780,6900,{attack:.001,pan:.04,wet,rate:v});
      grit(sfx,t+.004,.081,recorded?.14:.43,100,1520,{attack:.002,wet:wet+.08,rate:v*.87});
      tone(sfx,t+.005,139*v,.064,.115,{attack:.001,end:63*v,wet:wet*.7});
      grit(sfx,t+.038,.026,.097,1350,4120,{attack:.001,pan:.26,wet:.06,rate:v});
      grit(sfx,t+.068,.141,.064,220,1630,{attack:.013,pan:-.21,wet:wet+.15,rate:.87*v});
      return;
    }
    if(kind!=='bow')grit(sfx,t,.027,kind==='shotgun'?.086:.055,1050,5200,{attack:.001,pan:.08,wet:wet*.55,rate:v});
    if(archive){
      grit(sfx,t+.006,.073,.148,115,1320,{attack:.001,wet:wet+.05,rate:.78});
      tone(sfx,t+.007,104*v,.086,.089,{end:66,attack:.001,wet:wet+.06});
      grit(sfx,t+.057,.078,.044,300,2600,{attack:.012,wet:wet+.09,rate:.85});
    }
    if(sample(file,kind==='bow'?.43:kind==='rifle'?.57:kind==='pistol'?.49:.72,v*(archive?.79:kind==='pistol'?1.13:1),0,wet))return;
    const knock=(at,hz,len,vol,pan=0)=>tone(sfx,t+at,hz*v,len,vol,{attack:.0015,end:hz*.93*v,wet:.09,pan});
    if(kind==='bow'){
      grit(sfx,t,.018,.25,920,4880,{attack:.0012,wet:.075,rate:v});
      grit(sfx,t+.012,.064,.19,224,1980,{attack:.003,wet:.11,rate:.92*v});
      knock(.006,197,.051,.086);knock(.008,293,.038,.052);knock(.007,571,.027,.026);
    }else if(rifleSound){
      grit(sfx,t,.024,.46,369,6580,{attack:.001,wet:.18,rate:1.22*v});
      grit(sfx,t+.004,.068,.42,82,1210,{attack:.002,wet:.25,rate:v});
      grit(sfx,t+.027,.031,.10,1270,3450,{attack:.003,wet:.07,rate:1.15*v});
      grit(sfx,t+.019,.121,.076,170,1330,{attack:.012,wet:.30,rate:.89*v});
      knock(.001,113,.042,.087);
    }else if(kind==='shotgun'){
      grit(sfx,t,.047,.44,230,4890,{attack:.0014,wet:.29,rate:.93*v});
      grit(sfx,t+.002,.094,.48,48,825,{attack:.002,wet:.31,rate:.81*v});
      grit(sfx,t+.021,.158,.17,110,1350,{attack:.011,wet:.32,rate:.77*v});
      knock(.001,78,.075,.124);
    }
  }
  function weaponAction(kind,phase){
    if(!live())return;
    const t=ctx.currentTime+.007,open=phase==='open',bow=kind==='bow',v=.93+.14*random();
    if(signature[kind]&&(phase==='equip'||phase==='holster'||phase==='mag-out'||phase==='shell')){
      const cloth=phase==='equip'||phase==='holster';
      const rate=signature[kind][4]*v;
      grit(sfx,t+.006,cloth?.19:.115,cloth?.086:.056,220,2100,
        {attack:cloth?.032:.015,pan:phase==='equip'?.18:-.19,wet:.06,rate});
      if(cloth)tone(sfx,t+.062,305*rate,.049,.021,{attack:.002,end:201*rate,pan:.11,wet:.09});
    }
    if(kind==='aug'&&['mag-out','mag-in','settle'].includes(phase)){
      const seat=phase==='mag-in',cloth=phase==='settle';
      grit(sfx,t,cloth?.165:seat?.051:.105,cloth?.078:.149,cloth?240:530,cloth?2300:4110,
        {attack:cloth?.033:.003,pan:cloth?-.24:.15,wet:.09,rate:v});
      if(!cloth){
        tone(sfx,t+.003,(seat?249:428)*v,.053,.074,{end:seat?178:283,attack:.001,wet:.09,pan:.14});
        grit(sfx,t+(seat?.018:.062),.033,.13,1070,5250,{attack:.001,pan:.13,wet:.07,rate:v});
      }
      return;
    }
    if(phase.startsWith('archive-')){
      const lift=phase==='archive-open',seat=phase==='archive-seat';
      grit(sfx,t,lift?.099:seat?.034:.062,seat?.11:.18,seat?760:435,seat?3600:4580,{attack:.002,wet:.10,pan:.13,rate:v});
      tone(sfx,t+.004,(lift?332:seat?660:238)*v,.043,.065,{attack:.001,wet:.11});
      if(lift)tone(sfx,t+.057,719*v,.028,.038,{attack:.002,wet:.09});
      return;
    }
    const id=phase==='equip'||phase==='holster'?'weapon_'+phase:phase==='open'||phase==='close'?
      bow?'bow_reload_'+phase:'shotgun_pump_'+phase:null;
    if(id&&sample(id,phase==='equip'||phase==='holster'?.25:.35,v*(signature[kind]?.[4]??1),.075,.10))return;
    if(phase==='dry'||phase==='mag-out'||phase==='mag-in'||phase==='shell'||phase==='charge'){
      const dry=phase==='dry',hard=phase==='mag-in'||phase==='charge';
      grit(sfx,t,dry?.019:hard?.064:.048,dry?.103:hard?.166:.125,hard?535:1070,hard?4750:3380,
        {attack:.0015,pan:.10,wet:.09,rate:v});
      tone(sfx,t+.004,(dry?713:hard?269:495)*v,hard?.047:.027,hard?.078:.046,{attack:.001,wet:.10});
      if(phase==='charge')grit(sfx,t+.047,.034,.093,700,3600,{attack:.001,pan:.10,wet:.10,rate:v});
      return;
    }
    grit(sfx,t,open?.083:.030,bow?.11:.18,open?480:880,bow?2520:4500,
      {attack:open?.008:.0015,wet:.12,rate:v});
    grit(sfx,t+(open?.075:.023),.031,bow?.085:.12,740,4100,{attack:.002,wet:.12,rate:v});
    tone(sfx,t+(open?.083:.006),(bow?333:216)*v,.037,bow?.030:.077,{attack:.002,wet:.12});
  }
  function shotContact(p,kind,material){
    if(!live())return;
    const a=listener(),dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz);
    const vol=1/(1+(d/9)**1.45),pan=Math.max(-.85,Math.min(.85,(dx*a.rightX+dz*a.rightZ)/Math.max(d,1)));
    if(kind==='melee'){
      const t=ctx.currentTime+.004,soft=material==='soft',wood=material==='wood';
      grit(sfx,t,soft?.055:.074,(soft?.27:.20)*vol,soft?118:290,soft?2080:wood?2830:4400,
        {attack:.002,pan,wet:.11,rate:.94+random()*.12});
      tone(sfx,t+.005,soft?103:wood?197:144,.083,.19*vol,{end:soft?51:92,attack:.002,pan,wet:.19});return;
    }
    if(material!=='wood'&&sample('impact_'+(material==='surface'?'stone':material),vol*(material==='soft'?.37:.40),.94+random()*.12,pan,.13))return;
    const t=ctx.currentTime+.006,soft=material==='soft',metal=material==='metal',
      f=metal?1110:soft?107:material==='wood'?204:kind==='bow'?218:415;
    grit(sfx,t,soft?.026:.046,(soft?.088:.141)*vol,soft||material==='wood'?156:575,soft?1230:material==='wood'?2580:4860,{attack:.002,pan,wet:.18,rate:.9+random()*.22});
    tone(sfx,t+.003,f,metal?.121:.052,(metal?.069:.061)*vol,{end:f*.93,attack:.002,pan,wet:.18});
  }
  let matchAudio,matchIndex=0;
  function matchShot(slot,kind,pos,crouch=0){
    if(!live())return;
    matchAudio??=matchSpatialAudio(ctx,sfx,verb,listener);
    const bow=kind==='bow',heavy=kind==='shotgun';
    const {out,level}=matchAudio.place(slot,pos,crouch,bow);
    const n=matchIndex++;
    const id=bow?'bow_fire_0'+(1+n%3):heavy?'shotgun_field':'rifle_field_'+(1+n%2);
    const rate=(signature[kind]?.[4]??1)*(.97+random()*.06);
    if(sample(id,level*(heavy?.78:.92),rate,0,0,out))return;
    // Use the same spatial bus if a remote shot arrives before decoding.
    const t=ctx.currentTime+.004;
    grit(out,t,bow?.049:.062,(bow?.50:.74)*level,bow?270:330,bow?3050:6050,{attack:.002,rate});
    tone(out,t+.003,bow?242:137,.092,(bow?.17:.38)*level,{end:bow?136:63,attack:.002});
  }
  function counterCue(kind,pos){
    if(!live())return;
    const a=listener(),dx=pos.x-a.x,dz=pos.z-a.z,d=Math.hypot(dx,dz),t=ctx.currentTime+.004;
    const pan=Math.max(-.87,Math.min(.87,(dx*a.rightX+dz*a.rightZ)/Math.max(d,1)));
    const vol=1/(1+(d/7.2)**1.52);
    if(kind==='fire'){
      if(sample('rifle_field_'+(1+(shotIndex++%2)),.51*vol,1.13+random()*.10,pan,.27))return;
      grit(sfx,t,.062,.40*vol,330,6050,{attack:.002,pan,wet:.30});
      tone(sfx,t+.003,137,.092,.25*vol,{end:63,attack:.002,pan,wet:.32});
    }else if(kind.startsWith('bow-')){
      const shot=kind==='bow-fire',id=shot?'bow_fire_0'+(1+shotIndex++%3):'bow_reload_'+kind.slice(4);
      if(sample(id,(shot?.56:.31)*vol,.94+random()*.12,pan,.16))return;
      grit(sfx,t,shot?.049:.092,(shot?.29:.14)*vol,270,3050,{attack:shot?.002:.008,pan,wet:.13});
      tone(sfx,t+.005,shot?242:318,.065,.098*vol,{end:shot?136:252,attack:.002,pan,wet:.10});
    }else if(kind==='swing'){
      grit(sfx,t,.14,.145*vol,210,1190,{attack:.026,pan,wet:.08});
      tone(sfx,t+.019,96,.088,.057*vol,{end:66,attack:.022,pan,wet:.08});
    }else if(kind==='brawl-hit'||kind==='brawl-fall'){
      const fall=kind==='brawl-fall';
      if(!sample('impact_soft',(fall?.55:.39)*vol,fall?.84:1.07+random()*.09,pan,.10))
        grit(sfx,t,fall?.16:.069,(fall?.27:.23)*vol,100,fall?1500:1040,{attack:.003,pan,wet:.07});
      tone(sfx,t+.008,fall?88:121,fall?.13:.066,.13*vol,{end:fall?44:68,attack:.004,pan,wet:.07});
    }else if(kind==='hurt'){
      tone(sfx,t,84,.13,.235,{end:37,attack:.003,pan:pan*.45,wet:.07});
      grit(sfx,t+.008,.075,.15,92,1340,{attack:.005,pan:pan*.45,wet:.07});
    }else{
      grit(sfx,t,.065,.12*vol,520,4200,{attack:.002,pan,wet:.21});
      tone(sfx,t+.024,kind==='mag-in'?474:243,.057,.085*vol,{end:174,attack:.002,pan,wet:.19});
    }
  }
  function questChoke(pos,fall=false){
    if(!live())return;
    const a=listener(),dx=pos.x-a.x,dz=pos.z-a.z,d=Math.hypot(dx,dz),t=ctx.currentTime+.004;
    if(d>19)return;
    const pan=Math.max(-.82,Math.min(.82,(dx*a.rightX+dz*a.rightZ)/Math.max(d,1)));
    const v=1/(1+(d/4.8)**1.65);
    if(fall){
      grit(sfx,t,.18,.21*v,104,1930,{attack:.004,pan,wet:.07});
      tone(sfx,t+.005,101,.16,.14*v,{end:46,attack:.005,pan,wet:.09});return;
    }
    for(const [start,f,amount] of [[0,148,.23],[.29,174,.16],[.67,106,.12]]){
      grit(sfx,t+start,.19,amount*v,192,2570,{attack:.024,pan,wet:.09});
      tone(sfx,t+start+.009,f,.16,amount*.58*v,{wave:ac,end:f*.66,attack:.018,pan,wet:.08,shiver:83});
    }
  }
  function foot(kind,power=1,impact=false,side=1){
    if(!live())return;
    const [low,high,edge,decay]=sound[kind]??sound.stone,t=ctx.currentTime+.005;
    const v=FOOT_LEVEL*(.42+Math.min(power,1.3)*.52)*(impact?1.34:1),pan=side*.13,wet=kind==='hall'?.31:.10;
    tone(sfx,t,low*(.87+random()*.21),.07,.099*v,{end:low*.58,attack:.007,pan,wet});
    grit(sfx,t+.004,decay,.127*v,high*.32,edge,{pan,wet,rate:.84+random()*.34});
    if(kind==='gravel')grit(sfx,t+.039,.097,.064*v,1170,3700,{pan,wet:.12,rate:1.15});
  }
  function creature(kind,pos,variant='walker'){
    if(!live()||!combat)return;
    const a=listener(),x=pos.x-a.x,z=pos.z-a.z,d=Math.hypot(x,z);
    if(d>32)return;
    const pan=Math.max(-.82,Math.min(.82,(x*a.rightX+z*a.rightZ)/Math.max(d,1))),t=ctx.currentTime+.007;
    const vol=1/(1+(d/8)**1.75),f=(variant==='brute'?44:variant==='runner'?90:62)+random()*23,wet=.26;
    if(kind==='wave'||kind==='clear'){
      const clear=kind==='clear';
      for(const [i,n] of (clear?[164,219,294]:[88,66,104]).entries())
        tone(sfx,t+i*.147,n,clear?.44:.37,.095-i*.016,{type:'triangle',end:n*(clear?1.06:.84),attack:.023,wet:.31});
      if(!clear)grit(sfx,t+.028,.22,.059,184,1470,{attack:.043,wet:.19,rate:.76});
      return;
    }
    const hard=kind==='attack'||kind==='hit';
    const length=kind==='down'?.46:hard?.26:.40;
    tone(sfx,t,f,length,vol*(hard?.19:.14),{wave:ac,end:f*(kind==='down'?.49:.69),attack:hard?.045:.088,pan,wet,shiver:78});
    grit(sfx,t+.033,length*.8,vol*.16,155,hard?1720:1170,{attack:.08,pan,wet,rate:.74});
  }
  function stopRadio(){
    if(!radioVoice)return;
    radioVoice=null;radioAt=null;globalThis.speechSynthesis?.cancel();
  }
  function speakLocal(at,text,pitch,rate,volume){
    stopRadio();
    // No online speech dependency. The full caption is present even if the
    // device does not have a local German voice or the sound is switched off.
    try{
      const synth=globalThis.speechSynthesis,Voice=globalThis.SpeechSynthesisUtterance;
      const local=synth?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('de'));
      if(!Voice||!local)return;
      radioAt=at;const message=new Voice(text);radioVoice=message;
      message.voice=local;message.lang=local.lang;message.pitch=pitch;message.rate=rate;message.volume=levels.sfx*volume;
      message.onend=message.onerror=()=>{if(radioVoice===message){radioVoice=null;radioAt=null;}};
      synth.speak(message);
    }catch{radioVoice=null;radioAt=null;}
  }
  function tapePan(at){
    const a=listener(),x=at.x-a.x,z=at.z-a.z;
    return Math.max(-.67,Math.min(.67,(x*a.rightX+z*a.rightZ)/Math.max(Math.hypot(x,z),.8)));
  }
  function hatch(open){
    if(!live())return;
    const t=ctx.currentTime+.009,delay=open?.02:.24;
    tone(sfx,t,open?109:83,.16,.059,{type:'triangle',end:55,wet:.14});
    grit(sfx,t+.048,.28,.056,220,1210,{wet:.12,attack:.07,rate:.72});
    tone(sfx,t+delay+.21,180,.125,.028,{type:'triangle',end:83,wet:.16});
  }
  function upperReveal(){
    if(!live())return;
    const t=ctx.currentTime+.008;
    grit(sfx,t,.41,.062,320,2470,{wet:.29,attack:.12,rate:.73});
    tone(sfx,t+.012,114,.39,.065,{type:'triangle',end:196,wet:.28,attack:.075});
    for(const [delay,f,amp] of [[.10,392,.076],[.18,587.3,.051],[.24,783.99,.033]])
      tone(sfx,t+delay,f,.57,amp,{wet:.51,attack:.019});
    tone(sfx,t+.45,132,.17,.034,{type:'triangle',end:91,wet:.23});
  }
  function grate(){
    if(!live())return;
    const t=ctx.currentTime+.012;
    grit(sfx,t,.09,.042,530,2380,{attack:.004,wet:.15});
    grit(sfx,t+.08,.88,.041,125,1050,{attack:.14,rate:.64,wet:.17});
    tone(sfx,t+.96,148,.11,.028,{type:'triangle',end:72,wet:.13});
  }
  function priestMurmur(at){
    if(!live())return;
    const t=ctx.currentTime+.012,pan=tapePan(at);
    // Closed-mouth sound, no speech service or HTTP request.
    tone(sfx,t,101,.40,.154,{end:75,pan,wet:.23,attack:.084,shiver:29});
    tone(sfx,t+.012,202,.34,.045,{end:150,pan,wet:.23,attack:.076,shiver:20});
    tone(sfx,t+.014,303,.28,.018,{end:225,pan,wet:.25,attack:.088});
    grit(sfx,t+.049,.28,.020,165,1060,{attack:.06,pan,wet:.19});
  }
  function playMoosfunk(at,text){
    if(!live())return;
    stopNpc();
    const pan=tapePan(at),t=ctx.currentTime+.016;
    grit(sfx,t,.18,.093,860,2700,{pan,wet:.08,attack:.021});
    tone(sfx,t+.082,680,.105,.088,{type:'triangle',end:599,pan,wet:.10});
    tone(sfx,t+.188,510,.098,.061,{type:'triangle',end:425,pan,wet:.11});
    speakLocal(at,text,.84,.91,.61);
  }
  function playChapel(at,text,take){
    if(!live())return;
    const pan=tapePan(at),t=ctx.currentTime+.017;
    grit(sfx,t,.41,.067,290,1800,{pan,wet:.24,attack:.022,rate:.87});
    const tones=take===2?[109.9,147.25,207.7]:[110,146.83,220];
    // Quiet, layered vowel-like voices with a short tape flutter. No
    // downloaded choir asset, long-lived audio loop or extra audio graph.
    for(const [i,f] of tones.entries()){
      tone(sfx,t+i*.07,f,2.15+i*.19,.039,{wave:ac,end:f*.995,attack:.35,pan,wet:.37,shiver:14});
      tone(sfx,t+.13+i*.056,f*2.006,1.72,.013,{type:'sine',end:f*1.993,attack:.55,pan,wet:.31,shiver:8});
    }
    speakLocal(at,text,.73,.90,.57);
  }
  function wildlifeCue(kind,at){
    if(!live())return;
    const a=listener(),dx=at.x-a.x,dz=at.z-a.z,d=Math.hypot(dx,dz);
    if(d>20)return;
    const pan=Math.max(-.91,Math.min(.91,(dx*a.rightX+dz*a.rightZ)/Math.max(1,d)));
    const t=ctx.currentTime+.006,v=1/(1+(d/5)**2);
    if(kind==='hoof'){
      grit(sfx,t,.085,.062*v,130,670,{pan,rate:.76+random()*.23});
      grit(sfx,t+.01,.095,.023*v,1100,3900,{pan,rate:.8+random()*.3});
    }else{
      for(let j=0;j<3;j++)grit(sfx,t+j*.094,.24,(kind==='dash'?.084:.052)*v,600,5200,
        {pan,rate:.68+.43*random(),attack:.034});
    }
  }
  function ambience(p){
    if(matchAudio&&live())matchAudio.update();
    updateChoir();
    updateNpc();
    if(radioAt&&Math.hypot(radioAt.x-p.x,radioAt.z-p.z)>4.8)stopRadio();
    if(!live()||ctx.currentTime<bedTime)return;
    bedTime=ctx.currentTime+1.2;
    if(p.z< -98&&p.y>-.6){
      const t=ctx.currentTime+.02,pan=random()*1.7-.85;
      const water=Math.min(Math.hypot(p.x+8.1,p.z+207.25),Math.hypot(p.x-14.7,p.z+119.4));
      if(water<15)grit(sfx,t,1.3,.049*(1-water/15),1250,5400,{attack:.21,wet:.13,rate:1.04});
      if(random()<.43){
        const f=2110+random()*1040;
        for(let i=0;i<3;i++)tone(sfx,t+.137*i,f*(.93+.09*i),.119,.0055,
          {end:f*(i===1?1.26:.81),pan,wet:.22,attack:.019});
      }
    }
    const d=Math.hypot(p.x*.85,p.z+47);
    if(d<31){
      const t=ctx.currentTime+.026,v=.058*(1-d/31);
      grit(sfx,t,.86,v,980,4400,{wet:.20,attack:.26,rate:.88+random()*.06});
    }
  }
  // One decoded loop for stair and dance floor. Movement only changes gain.
  function club(amount){
    if(matchTrack||!live())amount=0;
    if(!amount){
      if(!danceNode)return;
      const n=danceNode,t=ctx.currentTime;danceNode=null;
      danceOffset=(danceOffset+t-danceStart)%n.loopEnd;
      danceWet=0;mix();n.stop(t+.12);return;
    }
    if(!danceBuffer){
      if(!danceLoad&&ctx.currentTime>=danceRetry){
        danceLoad=fetch(clubUrl).then(r=>{if(!r.ok)throw Error('Clubtrack fehlt');return r.arrayBuffer();})
          .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{danceBuffer=buffer;})
          .catch(()=>{danceRetry=ctx.currentTime+20;}).finally(()=>{danceLoad=null;});
      }
      return;
    }
    if(!danceNode){
      danceBus??=gain(master,0);
      const n=ctx.createBufferSource();n.buffer=danceBuffer;n.loop=true;
      // 32 bars, exact musical end from the 44.1 kHz WAV master (no MP3 tail).
      n.loopEnd=Math.min(danceBuffer.duration,2454261/44100);
      n.connect(danceBus);n.onended=()=>n.disconnect();danceStart=ctx.currentTime;
      n.start(danceStart,danceOffset);danceNode=n;
    }
    if(Math.abs(danceWet-amount)>.005||amount===1&&danceWet!==1){danceWet=amount;mix();}
  }
  function berg(inside,musician=true){
    const room=Boolean(!matchTrack&&inside&&live()),on=Boolean(room&&musician&&bergUrl);
    if(room!==bergWet||on!==bergPlaying){bergWet=room;bergPlaying=on;mix();}
    if(!on){
      if(bergNode){bergNode.stop(ctx.currentTime+.22);bergNode=null;}
      return;
    }
    if(!bergBuffer){
      if(!bergLoad&&ctx.currentTime>=bergRetry)bergLoad=fetch(bergUrl)
        .then(r=>{if(!r.ok)throw Error('Wirtshausmusik fehlt');return r.arrayBuffer();})
        .then(bytes=>ctx.decodeAudioData(bytes)).then(b=>{bergBuffer=b;})
        .catch(()=>{bergRetry=ctx.currentTime+18;}).finally(()=>{bergLoad=null;});
      return;
    }
    if(bergNode)return;
    bergBus??=gain(master,0);
    const node=ctx.createBufferSource();node.buffer=bergBuffer;node.loop=true;node.connect(bergBus);
    node.onended=()=>node.disconnect();bergStart=ctx.currentTime;node.start(bergStart);bergNode=node;mix();
  }
  function puddleCue(){
    if(!live())return;
    const t=ctx.currentTime+.004;
    grit(sfx,t,.36,.28,255,1830,{wet:.27,attack:.045});
    tone(sfx,t,147,.42,.125,{end:63,attack:.046,wet:.38});
    for(let i=0;i<3;i++)tone(sfx,t+.16+i*.066,358+i*93,.095,.047,{end:240+i*61,wet:.27});
  }
  function weatherCue(print){
    if(!live())return;
    const t=ctx.currentTime+.004;
    if(print){
      tone(sfx,t,848,.12,.062,{end:742,wet:.07});
      for(let i=0;i<6;i++)grit(sfx,t+.05+i*.060,.056,.093,450,5300,{attack:.003,rate:1.06-i*.04});
    }else grit(sfx,t,.024,.061,900,4750,{attack:.001});
  }
  function festival(playerAt,playing=true){
    let amount=0,pan=0;
    if(!matchTrack&&playing&&playerAt&&festivalUrl&&live()){
      const dx=FESTIVAL_PA.x-playerAt.x,dz=FESTIVAL_PA.z-playerAt.z,d=Math.hypot(dx,dz);
      const fade=Math.max(0,Math.min(1,(26-d)/20));
      amount=fade*fade*(3-2*fade);
      if(amount>.015){
        const a=listener();
        pan=Math.max(-.91,Math.min(.91,(dx*a.rightX+dz*a.rightZ)/Math.max(d,2)));
      }
      if(d<39&&!festivalBuffer&&!festivalLoad&&ctx.currentTime>=festivalRetry)
        festivalLoad=prepareClip(festivalUrl).then(b=>{festivalBuffer=b;})
          .catch(()=>{festivalRetry=ctx.currentTime+18;}).finally(()=>{festivalLoad=null;});
    }
    if(!festivalBuffer)amount=0;
    if(amount>.015){
      if(!festivalNode){
        festivalGain??=gain(master,0);
        if(!festivalPan&&ctx.createStereoPanner){festivalPan=ctx.createStereoPanner();festivalPan.connect(festivalGain);}
        const node=ctx.createBufferSource();node.buffer=festivalBuffer;node.loop=true;
        node.connect(festivalPan??festivalGain);node.onended=()=>node.disconnect();
        node.start();festivalNode=node;
      }
      festivalPan?.pan.setTargetAtTime(pan,ctx.currentTime,.14);
    }else if(festivalNode){
      festivalNode.stop(ctx.currentTime+.38);festivalNode=null;amount=0;
    }
    if(Math.abs(amount-festivalMix)>.018||(amount===0&&festivalMix!==0)){
      festivalMix=amount;mix();
    }
  }
  function festivalDart(at){
    if(!live())return;
    const a=listener(),dx=at.x-a.x,dz=at.z-a.z,d=Math.hypot(dx,dz);
    if(d>15)return;
    const pan=Math.max(-.85,Math.min(.85,(dx*a.rightX+dz*a.rightZ)/Math.max(d,1)));
    const vol=1/(1+(d/4.8)**2),t=ctx.currentTime+.003;
    grit(sfx,t,.038,.073*vol,440,2480,{attack:.002,wet:.065,pan});
    tone(sfx,t+.002,319,.045,.044*vol,{end:172,attack:.002,wet:.070,pan});
  }
  function greyCue(kind,at){
    if(!live())return;
    const a=listener(),dx=at.x-a.x,dz=at.z-a.z,d=Math.hypot(dx,dz);
    const max=kind==='burst'?44:kind==='landing'?15:12;
    if(d>max||Math.abs(at.y-a.y)>6)return;
    const f=(1-d/max)/(1+(d/(kind==='burst'?10:3.2))**2);
    const pan=Math.max(-.86,Math.min(.86,(dx*a.rightX+dz*a.rightZ)/Math.max(d,1)));
    const t=ctx.currentTime+.004;
    if(kind==='shake'){
      grit(sfx,t,.38,.17*f,570,4830,{attack:.043,wet:.09,pan});
      for(let i=0;i<5;i++)tone(sfx,t+i*.078,306+i*34,.063,.065*f,{end:158,attack:.005,pan});
    }else if(kind==='spark'){
      for(let i=0;i<4;i++){
        grit(sfx,t+i*.076,.032,.13*f,1360,6270,{attack:.001,pan,wet:.09});
        tone(sfx,t+i*.076,897+i*219,.055,.04*f,{end:513+i*108,attack:.003,pan});
      }
    }else if(kind==='landing'){
      tone(sfx,t,114,.15,.24*f,{end:53,attack:.005,pan,wet:.13});
      grit(sfx,t+.013,.31,.26*f,135,1370,{attack:.008,pan,wet:.10});
      grit(sfx,t+.075,.36,.119*f,742,3820,{attack:.024,pan});
    }else{
      grit(sfx,t,.16,.88*f,192,5100,{attack:.002,pan,wet:.18});
      grit(sfx,t+.033,.89,.46*f,75,698,{attack:.008,pan,wet:.30});
      tone(sfx,t,92,.54,.66*f,{end:28,attack:.006,pan,wet:.22});
      for(let i=0;i<5;i++)
        tone(sfx,t+.093+i*.046,1435+i*444,.14,.068*f,{end:1120+i*367,attack:.002,wet:.21,pan});
      grit(sfx,t+.32,1.03,.155*f,880,4710,{attack:.062,pan,wet:.19});
      grit(sfx,t+.24,.42,.14*f,152,1180,{attack:.027,pan:pan*.62,wet:.24});
    }
  }
  function crownCue(kind,at,voice=''){
    if(!live())return;
    const t=ctx.currentTime+.009,pan=tapePan(at);
    if(kind==='record'){
      grit(sfx,t,.53,.081,382,2130,{pan,wet:.17,rate:.71});
      tone(sfx,t+.03,103,.55,.046,{type:'triangle',end:81,wet:.20,pan});
    }else if(kind==='knock'){
      for(const d of [0,.29])tone(sfx,t+d,108,.15,.111,{type:'triangle',end:63,pan,wet:.28});
    }else if(kind==='latch'||kind==='off'){
      grit(sfx,t,.57,.105,168,2160,{pan,wet:.20,attack:.045,rate:.68});
      tone(sfx,t+.24,101,.57,.091,{pan,wet:.26,end:48,shiver:66});
    }else if(kind==='buzz'){
      for(const d of [0,.20,.43])tone(sfx,t+d,103,.50,.040,{type:'sawtooth',end:182,pan,wet:.17,attack:.11,shiver:44});
    }else if(kind==='pour'){
      grit(sfx,t,.63,.09,290,4490,{pan,wet:.09,rate:1.18,attack:.035});
    }else if(kind!=='voice')grit(sfx,t,.08,.076,430,2180,{pan,wet:.16,attack:.002});
    if(voice){stopNpc();speakLocal(at,voice,kind==='voice'?.91:.78,kind==='voice'?.96:.87,.69);}
  }
  function clubPhase(){
    return danceNode?((danceOffset+ctx.currentTime-danceStart)%danceNode.loopEnd)*128/danceNode.loopEnd:null;
  }
  return {play,pause,toggle,shot,matchShot,shotContact,weaponAction,counterCue,questChoke,
    preloadNpc(...ids){if(ctx)for(const id of ids)if(npcUrls[id])void prepareClip(npcUrls[id]).catch(()=>{});},
    foot,creature,ambience,wildlifeCue,club,clubPhase,berg,festival,
    bergPhase:()=>bergNode&&bergPlaying?ctx.currentTime-bergStart:null,puddleCue,weatherCue,crownCue,hatch,upperReveal,playChoir,choirStatus,playMoosfunk,playChapel,
    playNpc,npcTalking,stopNpc,raven,festivalDart,greyCue,preloadWeapons:weapons.preload,stopChapel:stopRadio,
    // Set once on the first play gesture, before any track has been requested.
    mode(on,deathmatch=false){combat=on;matchTrack=deathmatch?deathmatchUrl:null;},
    playOrb:at=>playChoir(at,orbUrl),stopOrb(){if(choirRequest?.url===orbUrl||choirVoice?.url===orbUrl)stopChoir();},
    grate,priestMurmur,playPrisoner:at=>playChoir(at,prisonerUrl),
    stopPrisoner(){if(prisonerUrl&&(choirRequest?.url===prisonerUrl||choirVoice?.url===prisonerUrl))stopChoir();},
    settings:()=>({...levels,enabled}),
    volume(key,value){if(key in levels&&Number.isFinite(value)){levels[key]=Math.max(0,Math.min(1,value));store();mix()}}
  };
}
