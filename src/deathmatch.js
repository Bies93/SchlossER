import {matchEquipment} from './deathmatch-avatar.js';
import {createHuman} from './human-character.js';
import {GOAL,SKINS,COLORS,CODE,cleanName} from './deathmatch-round.js';
import {roomCode,inviteURL,roomLink} from './deathmatch-link.js';

const $=id=>document.getElementById('dm-'+id);
const label=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
const avatarNames=['Niklas','Anni','Jona','Sami','Dr. Auer','Sabine','Bruno','Ada'];
const spots=[[8,43],[-17,28],[16,23],[-16,52],[0,59],[29,40],[-31,39]];
function codeOf(value){
  const raw=value.trim();
  return (raw.match(/#dm=([^&]+)/)?.[1]??raw).trim().toUpperCase();
}
function row(p,local,detail){
  const node=document.createElement('div'),name=document.createElement('span');
  if(detail)node.className='dm-table';
  name.style.color=COLORS[p.slot];
  name.textContent=p.name+(local?' · du':'');
  if(detail){
    const small=document.createElement('small');
    small.textContent=(p.slot===0?'Host · ':'')+(p.ready?'Im Spiel':'Lobby');
    name.append(small);
  }
  node.append(name);
  for(const value of detail?[p.points,p.deaths]:[p.points]){
    const cell=document.createElement('span');cell.textContent=value;node.append(cell);
  }
  return node;
}

export function deathmatch(T,{scene,player,camera,world,floorAt,doors,conditions,begin,play,stop,viewmodel,
  refresh,applyHealth,respawn,onSound}){
  let room=null,code='',host=false,playing=false,failed=false,me=null,roster=[],winner=null;
  let hostConditions;
  let received=0,notice='',expiry=0,waiting=false,previousDoors=null,lastMove=0,lastX=0,lastZ=0;
  const opponents=new Map(),pool=new Map();
  const invited=codeOf(location.hash),status=text=>label($('status'),text);
  const showMenu=on=>{
    document.body.toggleAttribute('data-dm',on);
    $('room').hidden=!on;
    document.getElementById('overlay').scrollTop=0;
  };
  const announce=text=>{notice=text;expiry=performance.now()+2150;};
  for(const [i,key] of SKINS.entries())$('skin').add(new Option(avatarNames[i],key));
  $('skin').value=SKINS[Math.floor(Math.random()*SKINS.length)];
  try{$('name').value=cleanName(localStorage.getItem('schlosser.nickname'));}catch{}
  $('open').onclick=()=>{showMenu(true);$('name').focus();};
  function setInvitation(value){
    $('code').value=value;
    $('code').readOnly=!!value;
    $('create').hidden=!!value;
    $('join').classList.toggle('primary',!!value);
  }
  if(CODE.test(invited)){
    setInvitation(invited);showMenu(true);status('Du bist eingeladen. Wähle deine Figur und tritt bei.');
  }
  function clearURL(){
    if(location.hash.startsWith('#dm='))history.replaceState(null,'',location.pathname+location.search);
  }
  $('leave').onclick=()=>{
    room?.close();room=null;clearURL();
    if(playing){location.reload();return;}
    showMenu(false);status('');$('setup').hidden=false;$('lobby').hidden=true;
    $('leave').textContent='Zurück';setInvitation('');winner=me=null;
  };
  window.addEventListener('pagehide',()=>room?.close());
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText($('link').value);status('Einladungslink kopiert.');}
    catch{$('link').select();status('Link markiert. Jetzt kopieren und an Freunde schicken.');}
  };
  $('link').onclick=()=>$('link').select();
  function connect(owner){
    if(room)return;
    host=owner;code=host?roomCode():codeOf($('code').value);
    if(!CODE.test(code)){status('Bitte den zehnstelligen Code oder den Einladungslink einfügen.');return;}
    const name=cleanName($('name').value);
    try{if(name)localStorage.setItem('schlosser.nickname',name);}catch{}
    $('link').value=inviteURL(code,location);
    $('number').textContent='Raum '+code;
    $('setup').hidden=true;$('lobby').hidden=true;$('leave').textContent='Abbrechen';
    status(host?'Raum wird erstellt …':'Verbindung zum Gastgeber …');
    const spawns=spots.filter(([x,z])=>!world.blocked(x,z,0)).map(([x,z])=>[x,floorAt(x,z),z,Math.atan2(x,z-38)]);
    const config={spawns,doors:Object.fromEntries(doors.map((d,i)=>[i,d.target])),conditions:conditions()};
    room=roomLink({host,code,name,skin:$('skin').value,config,onState,onFrames,onStatus:status,onError,
      onCue(slot,item,side){
        const n=opponents.get(slot);
        if(n?.alive)n.gear.cue(item,side);
      }});
    room.start();
  }
  $('create').onclick=()=>connect(true);
  $('form').onsubmit=e=>{e.preventDefault();connect(false);};
  function onError(text){
    room=null;status(text);$('lobby').hidden=true;
    if(!playing){$('setup').hidden=false;$('leave').textContent='Zurück';return;}
    failed=true;stop();$('leave').textContent='Zum Hauptmenü';
  }
  function onState(state,slot,event){
    const prior=me,wasWinner=winner;
    received=performance.now();roster=state.players;me=roster.find(p=>p.slot===slot);
    hostConditions=state.conditions;winner=state.winner;previousDoors=state.doors;
    if(!prior){status('');$('leave').textContent='Raum verlassen';}
    $('lobby').hidden=false;
    const sorted=roster.slice().sort((a,b)=>b.points-a.points||a.deaths-b.deaths);
    $('players').replaceChildren(...sorted.map(p=>row(p,p===me,true)));
    $('board').replaceChildren(...sorted.filter(p=>p.ready).map(p=>row(p,p===me,false)));
    waiting=roster.filter(p=>p.ready).length<2;
    $('rule').textContent=winner?winner+' gewinnt die Runde! '+(host?'':'Warte auf die nächste Runde.'):
      playing?'Runde '+state.round+' · Das Spiel läuft bei geöffnetem Menü weiter.':
      'Wer zuerst '+GOAL+' Punkte erreicht, gewinnt. Alle können direkt auf die Karte.';
    $('play').hidden=!!winner&&!host;
    $('play').textContent=winner?'Revanche starten':playing?'Weiterspielen':'Karte betreten';
    if(!playing)return;
    for(const [i,d] of doors.entries())if([0,1].includes(previousDoors[i]))d.target=previousDoors[i];
    for(const [key,n] of opponents)if(!roster.some(p=>p.slot===key&&p.ready&&p.skin===n.skin)){
      scene.remove(n.actor);n.tag.material.map.dispose();n.tag.material.dispose();n.actor.remove(n.tag);opponents.delete(key);
    }
    for(const p of roster)if(p!==me&&p.ready)syncAvatar(p);
    if(me.ready&&me.life!==prior?.life){
      const [x,y,z,yaw]=me.pose;
      respawn({x,y,z,yaw,pitch:0});
      lastMove=0;
    }
    if(me.ready)applyHealth(me.hp,event?.to===slot?opponents.get(event.from)?.actor.position:null);
    if(event){
      const from=roster.find(p=>p.slot===event.from),to=roster.find(p=>p.slot===event.to);
      if(event.down&&from&&to)announce(from.name+'  ›  '+to.name);
      else if(event.from===slot)announce('Treffer · '+to?.name);
    }
    if(winner&&!wasWinner)stop();
    refresh();
  }
  $('play').onclick=event=>{
    if(!room)return;
    if(winner){if(!host)return;room.restart();}
    if(!playing){
      playing=true;
      begin(hostConditions);
      room.enter();
    }
    play(event);
  };

  function tagFor(p){
    const c=document.createElement('canvas');c.width=384;c.height=64;
    const g=c.getContext('2d');g.font='600 35px system-ui';g.textAlign='center';g.textBaseline='middle';
    g.lineWidth=7;g.strokeStyle='#091311';g.strokeText(p.name,192,32,368);
    g.fillStyle=COLORS[p.slot];g.fillText(p.name,192,32,368);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const tag=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,transparent:true}));
    tag.scale.set(1.23,.205,1);tag.position.y=2.02;return tag;
  }
  function syncAvatar(p){
    let n=opponents.get(p.slot);
    if(!n){
      const key=p.slot+':'+p.skin;
      if(!pool.has(key)){
        const rig=createHuman(T,p.skin,{replica:true});
        const gear=matchEquipment(T,rig,viewmodel.replica,sound=>{
          const active=opponents.get(p.slot);
          if(active?.alive)onSound(rig.actor.position,active.layer,sound);
        });
        pool.set(key,{rig,gear});
      }
      const {rig,gear}=pool.get(key),actor=rig.actor,tag=tagFor(p);
      actor.name=p.name;actor.userData.noSceneQuery=true;actor.userData.namedNpc=true;actor.add(tag);scene.add(actor);
      n={rig,gear,actor,tag,slot:p.slot,skin:p.skin,phase:0,layer:-1,alive:false};
      opponents.set(p.slot,n);
    }
    const spawn=n.life!==p.life;
    n.life=p.life;n.alive=!!p.hp;n.actor.visible=n.alive;
    if(spawn&&n.alive){
      n.gear.reset();
      n.current=p.pose.slice();n.goal=p.pose;n.last=performance.now();n.phase=0;
      animate(n,n.last,0);
    }
  }
  function onFrames(key,pos){
    const n=opponents.get(key);if(!n?.alive)return;
    n.goal=pos;n.last=performance.now();
  }
  function animate(n,time,dt){
    const a=n.current,b=n.goal;
    if(a[5]!==b[5]||Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])>3.5)n.current=b.slice();
    else{
      const k=1-Math.exp(-dt*17);
      for(const i of [0,1,2,4,6,7,10,14,15,16,17])a[i]+=(b[i]-a[i])*k;
      a[3]+=Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]))*k;
      // Do not blend through the -1 sentinel, a switch or a new cycle.
      const same=a[9]===b[9];
      a[11]=same&&a[11]>=0&&b[11]>=a[11]?a[11]+(b[11]-a[11])*k:b[11];
      a[13]=same?a[13]+(b[13]-a[13])*k:b[13];
      a[8]=b[8];a[9]=b[9];a[12]=b[12];
    }
    const [x,y,z,yaw,pitch,layer,crouch,speed,ground]=n.current;
    const {rig,actor}=n;
    if(layer!==n.layer){actor.traverse(o=>o.layers.set(layer));n.layer=layer;}
    actor.position.set(x,rig.groundedY(y),z);actor.rotation.y=yaw+Math.PI;
    n.tag.position.y=2.02-.57*crouch;
    n.tag.visible=actor.position.distanceToSquared(player.body.position)<42*42;
    const pace=time-n.last>400?0:speed;
    n.phase+=dt*pace/1.49;
    const gear=n.gear.update(n.current,time*.001,dt);
    rig.multiplayerPose(time*.001,n.phase,pace,pitch,crouch,ground,gear,n.current[15],n.current[16],n.current[17]);
    actor.updateMatrixWorld(true);
  }
  function sendPose(time,layer,idle=false){
    if(!room||!me?.ready||!me.hp||winner)return;
    const {position:p,rotation}=player.body,m=player.motion,yaw=rotation.y;
    const dx=p.x-lastX,dz=p.z-lastZ,len=Math.hypot(dx,dz),travel=!idle&&lastMove&&len>.0001&&len<3.5;
    const sideways=travel?(dx*Math.cos(yaw)-dz*Math.sin(yaw))/len:0;
    const forward=travel?-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len:1;
    const quantize=v=>Math.round(v*1000)*.001;
    room.move([p.x,p.y,p.z,yaw,camera.parent.rotation.x,layer,m.crouch,idle?0:Math.min(m.speed,20),
      Number(m.grounded),...viewmodel.appearance(),idle?0:m.land,sideways,forward].map(quantize));
    lastMove=time;lastX=p.x;lastZ=p.z;
  }
  function update(time,dt,layer){
    if(!playing||!room)return;
    if(time-lastMove>=32)sendPose(time,layer);
    // A closing door may reopen locally to avoid trapping someone in its path.
    for(const [i,d] of doors.entries())if(previousDoors?.[i]!==d.target&&me?.ready&&me.hp){
      previousDoors[i]=d.target;room.door(String(i),d.target);
    }
    for(const n of opponents.values())if(n.alive)animate(n,time,dt);
    const elapsed=time-received;
    const text=!me?.ready?'Betrete die Karte …':!me.hp?'Wiedereinstieg in '+Math.max(1,Math.ceil((me.back-elapsed)/1000))+' s':
      waiting?'Warte auf Mitspieler · Esc für den Link':time<expiry?notice:
      me.shield>elapsed?'Startschutz · '+Math.ceil((me.shield-elapsed)/1000)+' s':'';
    label($('message'),text);
  }
  return {update,opponents,get playing(){return playing;},
    get ready(){return !playing||(!failed&&!!me?.ready&&me.hp>0&&!winner);},
    idle(layer){sendPose(0,layer,true);},
    cue(item,side){room?.cue(item,side);},
    hit(n,amount){
      if(!me?.hp||!n.alive||!room||waiting||winner)return false;
      room.hit(n.slot,n.life,amount);return true;
    }
  };
}
