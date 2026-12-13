import {CODE,PROTOCOL,deathmatchRound,validPose,validCue,SKINS,cleanName} from './deathmatch-round.js';

const FRAME=50,MAX_BUFFER=8192,ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>ALPHABET[b%32]).join('');
}
export function inviteURL(code,location){
  const u=new URL(location.protocol==='file:'?'https://bies93.github.io/SchlossER/':location.href);
  u.search='';u.hash='dm='+code;
  return u.href;
}
const messages={
  'peer-unavailable':'Raum nicht gefunden. Ist der Gastgeber noch online?',
  'unavailable-id':'Dieser Raumname ist belegt. Bitte erneut erstellen.',
  'browser-incompatible':'Dieser Browser unterstützt kein WebRTC.',
  'network':'Keine Verbindung zur PeerJS-Vermittlung.',
  'webrtc':'Direkte Verbindung fehlgeschlagen. Prüft eure Netzwerke.',
};
const issues={
  version:'Die Spielversionen passen nicht zusammen. Bitte die Seite neu laden.',
  full:'Alle vier Plätze sind belegt.',
  closed:'Der Gastgeber hat die Runde beendet.',
  failed:'Die Verbindung zum Gastgeber ist abgebrochen.',
  timeout:'Keine Antwort. Prüfe den Link und versuche es erneut oder nutze ein anderes Netz.'
};

// One reliable, ordered RTC data channel per guest. Motion can be dropped
// under backpressure. Discrete events and score updates always go through.
export function roomLink({host,code,name,skin,config,onState,onFrames,onError,onStatus,onCue,makePeer}){
  if(!CODE.test(code))throw Error('Ungültiger Raumcode');
  const id='schlosser-dm-'+code;
  const round=host?deathmatchRound(config):null;
  const sockets=new Map(),pending=new Set();
  let peer,server,slot=host?0:null,stopped=false,opened=false,connected=false;
  let timer,reconnect,watchdog,seq=0,frame=0,last=0,seen=0,lastHostPacket=0;
  let me=null,roster=[],pose=null;
  const now=()=>performance.now();
  function send(c,m,volatile=false){
    if(c?.open&&(!volatile||!(c.dataChannel?.bufferedAmount>MAX_BUFFER))){
      try{c.send(m);}catch{c.close();}
    }
  }
  function broadcast(m,skip=-1,volatile=false){
    for(const [key,c] of sockets)if(key!==skip)send(c,m,volatile);
  }
  function fail(text){if(stopped)return;close();onError(text);}
  function close(){
    if(stopped)return;
    stopped=true;clearInterval(timer);clearTimeout(watchdog);clearTimeout(reconnect);
    if(host)broadcast({t:'end',reason:'closed'});else send(server,{t:'bye'});
    for(const c of pending)c.close();
    peer?.destroy();sockets.clear();pending.clear();
  }
  function apply(state,event){
    if(!Array.isArray(state?.players)||state.players.length>4||
        !state.players.every(p=>Number.isInteger(p?.slot)&&p.slot>=0&&p.slot<4&&SKINS.includes(p.skin)&&
          typeof p.name==='string'&&Number.isInteger(p.hp)&&p.hp>=0&&p.hp<=100&&(!p.ready||validPose(p.pose))))return;
    const player=state.players.find(p=>p.slot===slot);
    if(!player)return;
    if(player.life!==me?.life){pose=null;seq=0;}
    me=player;roster=state.players;
    connected=true;clearTimeout(watchdog);
    onState(state,slot,event);
  }
  function publish(event){
    const state=round.state();
    broadcast({t:'state',state,event});
    apply(state,event);
  }
  function drop(c){
    pending.delete(c);
    if(stopped)return;
    for(const [key,socket] of sockets)if(socket===c){
      sockets.delete(key);round.players.delete(key);publish();return;
    }
  }
  function receive(p,m){
    if(!m||typeof m!=='object'||!p)return;
    switch(m.t){
      case 'enter': if(round.enter(p))publish();break;
      case 'pose': round.move(p,m);break;
      case 'hit': {
        const event=round.hit(p,m);
        if(event)publish(event);break;
      }
      case 'door':
        if(p.ready&&p.hp&&m.life===p.life&&typeof m.key==='string'&&Object.hasOwn(round.doors,m.key)&&
           (m.value===0||m.value===1)&&round.doors[m.key]!==m.value){
          round.doors[m.key]=m.value;publish();
        }
        break;
      case 'cue':
        if(p.ready&&p.hp&&p.life===m.life&&validCue(m)){
          broadcast({t:'cue',slot:p.slot,life:p.life,item:m.item,side:m.side},p.slot);
          if(p.slot!==0)onCue(p.slot,m.item,m.side);
        }
        break;
    }
  }
  function accept(c){
    if(pending.size>=6||stopped){c.close();return;}
    pending.add(c);
    const timeout=setTimeout(()=>{if(pending.delete(c))c.close();},15000);
    let player;
    const gone=()=>{clearTimeout(timeout);drop(c);};
    c.on('close',gone);c.on('error',()=>{gone();c.close();});
    c.on('data',m=>{
      if(stopped)return;
      if(player){
        if(sockets.get(player.slot)!==c)return;
        if(m?.t==='bye'){gone();c.close();return;}
        receive(player,m);return;
      }
      if(!pending.delete(c))return;
      clearTimeout(timeout);
      if(m?.t!=='hello'||m.v!==PROTOCOL||round.players.size>=4){
        send(c,{t:'end',reason:m?.v!==PROTOCOL?'version':'full'});
        setTimeout(()=>c.close(),500);return;
      }
      player=round.add(m.name,m.skin);
      sockets.set(player.slot,c);
      send(c,{t:'seat',slot:player.slot});publish();
    });
  }

  function guest(c){
    server=c;
    c.on('open',()=>send(c,{t:'hello',v:PROTOCOL,name:cleanName(name),skin}));
    c.on('close',()=>fail(issues.failed));
    c.on('error',()=>fail(issues.failed));
    c.on('data',m=>{
      if(!m||stopped)return;
      lastHostPacket=now();
      if(m.t==='end'){fail(issues[m.reason]??issues.failed);return;}
      if(m.t==='seat'&&slot===null&&[1,2,3].includes(m.slot))slot=m.slot;
      if(m.t==='state'&&slot!==null)apply(m.state,m.event);
      if(m.t==='cue'&&m.slot!==slot&&validCue(m)&&roster.some(p=>p.slot===m.slot&&p.life===m.life&&p.hp&&p.ready))
        onCue(m.slot,m.item,m.side);
      if(m.t==='frame'&&m.seq>seen&&Array.isArray(m.list)&&m.list.length<=4){
        seen=m.seq;frames(m.list);
      }
    });
  }
  function frames(list){
    for(const entry of list){
      if(!Array.isArray(entry))continue;
      const [key,life,pos]=entry;
      if(key!==slot&&roster.some(p=>p.slot===key&&p.life===life&&p.ready&&p.hp)&&validPose(pos))
        onFrames(key,pos);
    }
  }
  function relay(m){if(host)receive(round.players.get(0),m);else send(server,m,m.t==='pose');}
  function pump(){
    if(!connected||stopped)return;
    const time=now();
    if(!host&&lastHostPacket&&time-lastHostPacket>45000){fail(issues.failed);return;}
    if(pose&&me.ready&&me.hp){
      relay({t:'pose',life:me.life,pose,seq:++seq});pose=null;
    }
    if(!host)return;
    if(round.tick())publish();
    if(!sockets.size||time-last<(roster.some(p=>p.ready)?FRAME-4:1000))return;
    last=time;
    const list=[];
    for(const p of round.players.values())if(p.ready&&p.hp)list.push([p.slot,p.life,p.pose]);
    frames(list);
    broadcast({t:'frame',seq:++frame,list},-1,true);
  }
  function retry(){
    if(stopped||!opened||!host||reconnect)return;
    onStatus('Die Runde läuft. Neue Verbindungen werden wiederhergestellt …');
    reconnect=setTimeout(()=>{
      reconnect=null;
      if(stopped||!peer.disconnected)return;
      try{peer.reconnect();}catch{retry();}
    },4000);
  }
  async function start(){
    watchdog=setTimeout(()=>fail(issues.timeout),30000);
    try{
      const Peer=makePeer?null:(await import('peerjs')).Peer;
      if(stopped)return;
      const key=host?id:undefined;
      peer=makePeer?makePeer(key):new Peer(key,{secure:true});
      peer.on('connection',c=>host?accept(c):c.close());
      peer.on('error',e=>{
        if(stopped)return;
        if(opened&&e.type==='network'){retry();return;}
        if(host&&opened&&['peer-unavailable','webrtc'].includes(e.type))return;
        if(!host&&connected&&e.type==='socket-error')return;
        fail(messages[e.type]??'Die PeerJS-Verbindung konnte nicht hergestellt werden.');
      });
      peer.on('disconnected',retry);
      peer.on('open',()=>{
        if(stopped)return;
        if(opened){onStatus('');return;}
        opened=true;
        if(host){round.add(name,skin);publish();}
        else guest(peer.connect(id,{reliable:true,serialization:'json'}));
        timer=setInterval(pump,FRAME);
      });
    }catch{fail('WebRTC konnte nicht gestartet werden. Bitte einen aktuellen Browser verwenden.');}
  }
  return {start,close,enter(){relay({t:'enter'});},
    move(next){pose=next;},
    hit(key,life,amount){if(me)relay({t:'hit',slot:key,life:me.life,target:life,amount});},
    door(key,value){if(me)relay({t:'door',key,value,life:me.life});},
    cue(item,side){if(me)relay({t:'cue',life:me.life,item,side});},
    restart(){if(host&&round.restart())publish();}
  };
}
