import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=new URL('../',import.meta.url),folder=new URL('dist/',base);
const egoOnly=process.argv.includes('--ego');
const archiveOnly=process.argv.includes('--archive'),augOnly=process.argv.includes('--aug');
const src=`
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {egoAssets,EQUIPMENT} from './src/ego-assets.js';
import {makeViewmodel} from './src/viewmodel.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.debug.onShaderError=(gl,program,vs,fs)=>{throw Error([gl.getProgramInfoLog(program),
  gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join(' '));};
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
r.setPixelRatio(${augOnly||egoOnly?2:1});r.setSize(530,280);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.14;
const world=new T.Scene(),studio=new T.Scene();
const generator=new T.PMREMGenerator(r),room=new RoomEnvironment(),target=generator.fromScene(room);
room.dispose();generator.dispose();
for(const s of [studio,world]){s.background=new T.Color(0x626a70);s.environment=target.texture;s.environmentIntensity=.85;}
const sweep=document.createElement('canvas');sweep.width=1060;sweep.height=560;
const studioCtx=sweep.getContext('2d'),wash=studioCtx.createRadialGradient(393,175,18,415,252,720);
wash.addColorStop(0,'#818987');wash.addColorStop(.52,'#465259');wash.addColorStop(1,'#192127');
studioCtx.fillStyle=wash;studioCtx.fillRect(0,0,1060,560);
const wall=new T.CanvasTexture(sweep);wall.colorSpace=T.SRGBColorSpace;
studio.background=world.background=wall;
const key=new T.DirectionalLight(0xffeddb,2.16),fill=new T.DirectionalLight(0xc6d6ed,1.12);
key.position.set(-.7,1.2,1.0);fill.position.set(1.65,.72,-1.15);studio.add(key,fill,new T.HemisphereLight(0xe4ebf3,0x73706b,.93));
const close=new T.OrthographicCamera(-.70,.70,.37,-.37,.035,8);
const snap=(label,render)=>{
  render();
  const tile=document.createElement('figure'),c=document.createElement('canvas'),legend=document.createElement('figcaption');
  c.width=r.domElement.width;c.height=r.domElement.height;c.getContext('2d').drawImage(r.domElement,0,0);legend.textContent=label;
  tile.append(c,legend);document.querySelector('main').append(tile);
};
const rig=egoAssets(T);
for(const d of rig.devices)d.animate(10);
const player={body:new T.Group(),motion:{speed:0,grounded:true}};
world.add(player.body);const mount=new T.Group(),eye=new T.PerspectiveCamera(63,530/280,.07,100);
player.body.add(mount);mount.add(eye);mount.position.y=1.67;mount.rotation.x=-.13;
const vm=makeViewmodel(T,world,eye,player,{blocked:()=>false},()=>0,r.domElement,()=>true,()=>{});
document.body.append(r.domElement);r.domElement.style.display='none';
vm.preset('dusk');
let ms=0;
function settle(n=28){for(let i=0;i<n;i++)vm.update(ms+=1000/60);}
async function renderBoard(){
const egoOnly=${egoOnly},archiveOnly=${archiveOnly},augOnly=${augOnly};
for(const i of EQUIPMENT.keys()){
  if(archiveOnly&&EQUIPMENT[i].kind!=='archive'||augOnly&&EQUIPMENT[i].kind!=='aug')continue;
  const spec=EQUIPMENT[i],model=rig.devices[i].root,
    target=new T.Vector3(0,-.041,spec.kind==='bow'?-.18:-.20);
  if(augOnly){target.set(0,-.013,-.106);close.zoom=1.20;close.updateProjectionMatrix();}
  studio.add(model);
  if(!egoOnly)for(const [label,p] of [['Seitenansicht',[2.1,.48,.22]],['Frontdiagonale',[-.82,.80,-1.90]]]){
    close.position.fromArray(p);close.lookAt(target);close.updateMatrixWorld();
    snap(spec.label+' · '+label,()=>r.render(studio,close));
  }
  studio.remove(model);
  if(augOnly){vm.cycle(-1);settle();}
  else if(archiveOnly){vm.collect(i);vm.cycle(-1);settle();vm.cycle(-1);settle();}
  else{
    if(i)vm.collect(i);
    vm.cycle(1);settle();
  }
  const render=()=>{r.render(world,eye);vm.draw(r);};
  snap(spec.label+' · Haltung',render);
  r.domElement.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true}));settle();
  snap(spec.label+' · Zielansicht',render);
  window.dispatchEvent(new MouseEvent('mouseup',{button:2,bubbles:true}));settle();
  if(augOnly){
    vm.touchTrigger(true);vm.touchTrigger(false);vm.update(ms+=1);
    snap('AUG A4 · Licht und Bewegung',render);
    settle(12);vm.reload();settle(28);snap('AUG A4 · Nachladen',render);
    settle(90);vm.preset('night');world.background=new T.Color(0x333d53);
    snap('AUG A4 · Mondnacht',render);
    r.domElement.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true}));settle();
    snap('AUG A4 · Leuchtpunkt',render);
  }
  if(archiveOnly){
    vm.touchTrigger(true);vm.touchTrigger(false);vm.update(ms+=1);
    snap('Falkenried · Mündungsblitz',render);
    settle(8);snap('Falkenried · Rauchfahne',render);
    settle(50);snap('Falkenried · Nachladebewegung',render);
    settle(75);vm.preset('night');world.background=new T.Color(0x333d53);
    snap('Falkenried · Mondnacht',render);
  }
  if(!egoOnly&&spec.kind==='shotgun'){
    close.position.set(-1.52,-.82,.64);close.lookAt(0,-.077,-.154);close.updateMatrixWorld();
    const device=rig.devices[i];studio.add(model);
    snap('Amber · Unterseite in Ruhe',()=>r.render(studio,close));
    device.animate(.382);snap('Amber · Unterseite am Ende des Pumpwegs',()=>r.render(studio,close));
    device.animate(10);studio.remove(model);
  }
}
document.body.dataset.finished='true';
}
renderBoard();
`;
const page=await build({stdin:{contents:src,resolveDir:fileURLToPath(base)},bundle:true,minify:true,write:false});
await mkdir(folder,{recursive:true});
await writeFile(new URL(egoOnly?'waffen-ego.html':augOnly?'aug-atelier.html':archiveOnly?'falkenried-atelier.html':'waffen-atelier.html',folder),`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SchlossER · Waffenatelier</title>
<style>*{box-sizing:border-box}body{background:#191c1e;color:#e6e2da;font:15px system-ui;margin:18px}header{margin:0 auto 14px;max-width:1082px}h1{font:26px Georgia;margin:0 0 4px}main{display:grid;grid-template-columns:repeat(2,minmax(0,530px));gap:12px;max-width:1082px;margin:auto}figure{margin:0;background:#262a2c;overflow:hidden;border-radius:6px}canvas{display:block;width:100%;height:auto}canvas[hidden]{display:none}figcaption{padding:8px 10px}@media(max-width:590px){main{grid-template-columns:1fr}}</style>
<body><header><h1>SchlossER · Waffenatelier</h1><span>Die ausgelieferten Modelle unter Studiolicht und mit dem First-Person-Rig.</span></header><main></main><script>`+
  page.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
