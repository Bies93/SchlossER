import {EQUIPMENT} from './ego-assets.js';

const startItem=EQUIPMENT.findIndex(item=>item.kind==='pistol');
const validItem=i=>Number.isInteger(i)&&i>=-1&&i<EQUIPMENT.length;
export const validCue=m=>validItem(m?.item)&&(m.item===-1?(m.side===1||m.side===-1):m.side===0);
const unit=v=>v>=0&&v<=1;

// The room owner is the only writer of round, life, score and door state.
// Each input belongs to one open data channel, never to a sender ID in a packet.
export const LIMIT=4,GOAL=10,RESPAWN=3000,SHIELD=2000,PROTOCOL=2;
export const SKINS=['niklas','festAnni','guestJona','clubSami','labAuer','guestSabine','guestBruno','clubAda'];
export const COLORS=['#ffce87','#82dfea','#f89eb0','#a4df9d'];
export const CODE=/^[A-HJ-NP-Z2-9]{10}$/;
export function cleanName(value){
  return typeof value==='string'?value.replace(/[^\p{L}\p{M}\p{N} ._–-]/gu,'').trim().slice(0,16):'';
}
export function validPose(p){
  // xyz, yaw/pitch, layer, crouch, speed, ground, item, focus, reload,
  // loaded, stow, proximity, landing, sideways and forward travel.
  return Array.isArray(p)&&p.length===18&&p.every(Number.isFinite)&&
    p.slice(0,3).every(v=>Math.abs(v)<2000)&&Math.abs(p[3])<=7&&Math.abs(p[4])<=1.6&&
    Number.isInteger(p[5])&&p[5]>=0&&p[5]<=30&&p[6]>=0&&p[6]<=1&&
    p[7]>=0&&p[7]<=20&&(p[8]===0||p[8]===1)&&validItem(p[9])&&unit(p[10])&&
    (p[11]===-1||unit(p[11]))&&(p[12]===0||p[12]===1)&&unit(p[13])&&unit(p[14])&&
    p[15]>=0&&p[15]<=1.3&&Math.abs(p[16])<=1&&Math.abs(p[17])<=1;
}
export function deathmatchRound({spawns,doors,conditions,now=()=>performance.now()}){
  const players=new Map();
  let serial=0,winner=null,round=1;
  function add(name,skin){
    if(players.size>=LIMIT)return null;
    const slot=[0,1,2,3].find(i=>!players.has(i));
    let label=cleanName(name)||'Gast '+(slot+1);
    const used=new Set([...players.values()].map(p=>p.name.toLowerCase()));
    while(used.has(label.toLowerCase()))label=label.slice(0,12)+' '+(++serial);
    if(!SKINS.includes(skin))skin=SKINS[slot];
    const p={slot,name:label,skin,points:0,deaths:0,hp:100,life:++serial,ready:false,
      pose:null,shield:0,back:0,seq:0};
    players.set(slot,p);return p;
  }
  function spawn(p){
    // Use widely separated free sites, avoiding all living players.
    const occupied=[...players.values()].filter(q=>q!==p&&q.ready&&q.hp>0);
    let at=spawns[(p.slot+round-1)%spawns.length],best=-1;
    for(const point of spawns){
      if(!occupied.length)break;
      const clearance=Math.min(...occupied.map(q=>Math.hypot(q.pose[0]-point[0],q.pose[2]-point[2])));
      if(clearance>best){at=point;best=clearance;}
    }
    Object.assign(p,{pose:[...at,0,0,0,0,1,startItem,0,-1,1,0,0,0,0,1],hp:100,life:++serial,ready:true,back:0,shield:now()+SHIELD,seq:0});
  }
  function enter(p){
    if(p.ready||winner)return false;
    spawn(p);
    if(liveCount()===2)for(const peer of players.values())peer.shield=now()+SHIELD;
    return true;
  }
  const liveCount=()=>[...players.values()].filter(p=>p.ready).length;
  function move(p,m){
    if(winner||!p.ready||!p.hp||m.life!==p.life||!Number.isSafeInteger(m.seq)||m.seq<=p.seq||!validPose(m.pose))return false;
    p.seq=m.seq;p.pose=m.pose;
    return true;
  }
  function hit(p,m){
    const q=players.get(m.slot),time=now();
    if(winner||!p.ready||!q?.ready||p===q||!p.hp||!q.hp||q.shield>time||
      m.life!==p.life||m.target!==q.life||!Number.isFinite(m.amount)||m.amount<=0)return null;
    p.shield=0;
    q.hp=Math.max(0,q.hp-Math.min(100,Math.round(m.amount)));
    if(!q.hp){
      q.deaths++;p.points++;q.back=time+RESPAWN;
      if(p.points>=GOAL)winner=p.name;
    }
    return {from:p.slot,to:q.slot,down:!q.hp};
  }
  function tick(){
    if(winner)return false;
    let changed=false;
    for(const p of players.values())if(p.back&&p.back<=now()){spawn(p);changed=true;}
    return changed;
  }
  function restart(){
    if(!winner)return false;
    winner=null;round++;
    for(const p of players.values()){p.points=p.deaths=0;if(p.ready)spawn(p);}
    return true;
  }
  function state(){
    const t=now();
    return {round,winner,doors:{...doors},conditions,players:[...players.values()].map(p=>({
      ...p,shield:Math.max(0,p.shield-t),back:Math.max(0,p.back-t)
    }))};
  }
  return {players,add,move,hit,tick,enter,state,restart,doors};
}
