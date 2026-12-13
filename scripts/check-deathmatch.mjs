import assert from 'node:assert/strict';
import {GOAL,RESPAWN,SHIELD,CODE,deathmatchRound,validCue,validPose} from '../src/deathmatch-round.js';
import {roomCode,inviteURL} from '../src/deathmatch-link.js';

const code=roomCode();
assert.match(code,CODE);
for(const source of ['https://bies93.github.io/SchlossER/?v=1#test','file:///C:/example/offline.html']){
  const url=inviteURL(code,new URL(source));
  assert.equal(url,'https://bies93.github.io/SchlossER/#dm='+code);
}

let time=0;
const game=deathmatchRound({spawns:[[0,0,0,0],[9,0,0,1],[0,0,9,2],[9,0,9,3]],doors:{0:0},now:()=>time});
const [host,a,b,c]=Array.from({length:4},()=>game.add('Test','unknown'));
assert.equal(game.add('Gast'),null);
assert.equal(new Set([...game.players.values()].map(p=>p.name)).size,4);
for(const p of game.players.values())assert.ok(game.enter(p));
assert.equal(new Set(game.state().players.map(p=>p.pose.slice(0,3).join())).size,4);
assert.ok(!game.enter(a));
const pose=[-34,-4,120,0,0,5,.3,2,1,4,.5,.75,1,0,0,.2,-.8,.6];
assert.ok(game.state().players.every(p=>validPose(p.pose)&&p.pose[9]===3));
for(let i=-1;i<6;i++)assert.ok(validCue({item:i,side:i<0?-1:0}));
assert.ok(!validCue({item:6,side:0}));
assert.ok(!validCue({item:0,side:1}));
for(const [i,v] of [[9,6],[9,1.1],[10,2],[11,-.5],[12,.5],[13,1.1],[14,-1],[15,9],[16,5],[17,-3]]){
  const invalid=pose.slice();invalid[i]=v;assert.ok(!validPose(invalid));
}
const move=(seq,pos)=>game.move(a,{life:a.life,pose:pos,seq});
assert.ok(move(1,pose));
assert.ok(!move(1,pose));
assert.ok(!move(2,[Infinity,...pose.slice(1)]));
assert.ok(!move(3,[...pose.slice(0,5),-1,0,0,0]));
const hit=(to,amount=100,target=to.life)=>game.hit(host,{life:host.life,slot:to.slot,target,amount});
assert.equal(hit(a),null);
time=SHIELD+1;
assert.equal(hit(host),null);
assert.equal(hit(b,NaN),null);
assert.ok(!hit(a,39).down);assert.equal(a.hp,61);
const life=a.life;
assert.ok(hit(a,61).down);
assert.equal(hit(a),null);
assert.equal(game.hit(a,{life,slot:0,target:host.life,amount:90}),null);
assert.equal(host.points,1);assert.equal(a.deaths,1);
time+=RESPAWN-1;assert.equal(game.tick(),false);
time++;assert.ok(game.tick());assert.ok(a.life!==life&&a.hp===100);
assert.equal(hit(a),null);time+=SHIELD+1;assert.equal(hit(a,100,life),null);
game.players.delete(c.slot);
const next=game.add('Neu');game.enter(next);
assert.equal(next.slot,c.slot);time+=SHIELD+1;
assert.equal(hit(next,100,c.life),null);
for(let n=1;n<GOAL;n++){
  time+=RESPAWN+SHIELD+1;game.tick();time+=SHIELD+1;
  assert.ok(hit(a).down);
}
assert.equal(game.state().winner,host.name);
assert.equal(hit(next),null);
assert.ok(game.restart());
assert.equal(game.state().round,2);
assert.ok(game.state().players.every(p=>!p.points&&!p.deaths&&p.hp===100));
console.log('Deathmatch geprüft · Link, vier Plätze, Bewegung, Schutzzeit, Punkte, Wiedereinstieg, Platzwechsel, Revanche.');
