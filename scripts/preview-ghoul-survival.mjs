import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url),dist=new URL('dist/',root);
const cast=(await readFile(new URL('assets/human-cast.glb',root))).toString('base64');
const script=await build({stdin:{resolveDir:fileURLToPath(root),contents:`
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {installHumans} from './src/human-character.js';
import {ghoulCostumes} from './src/ghoul-costume.js';
import {ghoulRound} from './src/ghoul-round.js';
import {collisionWorld} from './src/collision.js';
import {BOUNDS,PLAYER,insidePerimeter,addFixedColliders} from './src/world-layout.js';

async function render(){
  const cast=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('data:application/octet-stream;base64,'+document.getElementById('cast').textContent);
  installHumans(T,cast.scene);
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  r.debug.onShaderError=(gl,p,vs,fs)=>{throw Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join(' '));};
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.2;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.05,110);
  scene.background=new T.Color(0x293734);
  scene.fog=new T.Fog(0x293734,6,16);
  const floor=new T.Mesh(new T.PlaneGeometry(200,280),new T.MeshStandardMaterial({color:0x575843,roughness:.96}));
  floor.rotation.x=-Math.PI*.5;floor.position.set(0,-.013,-46);scene.add(floor,new T.HemisphereLight(0xdbebf0,0x776d54,1.42));
  const sun=new T.DirectionalLight(0xffdfb8,2.4);sun.position.set(-2,4,4);scene.add(sun);
  const rim=new T.DirectionalLight(0xa6c8c0,1.06);rim.position.set(1,2,-4);scene.add(rim);
  const world=collisionWorld(BOUNDS,PLAYER.radius,insidePerimeter);addFixedColliders(world);
  const game=ghoulRound(T,scene,world,()=>0,()=>{});
  await game.prepare(r,camera);
  const grid=document.querySelector('main'),makeGhoul=ghoulCostumes(T);
  function snap(title,w,h,x,y,z,lookX,lookY,lookZ,fov){
    r.setSize(w,h,false);camera.position.set(x,y,z);camera.lookAt(lookX,lookY,lookZ);
    camera.aspect=w/h;camera.fov=fov;camera.updateProjectionMatrix();r.render(scene,camera);
    const f=document.createElement('figure'),c=document.createElement('canvas'),cap=document.createElement('figcaption');
    c.width=w;c.height=h;c.getContext('2d').drawImage(r.domElement,0,0);cap.textContent=title;f.append(c,cap);grid.append(f);
    if(w>410)f.className='wide';
  }
  for(let i=0;i<4;i++){
    const ghoul=makeGhoul(i),o=ghoul.actor;
    o.rotation.y=i%2?.28:-.24;o.position.y=ghoul.groundedY(0);
    ghoul.pose(2,.12+i*.135,i===1?.90:.55,i===3?.39:0,0,0,.4+i,0,0,0,i===1?'runner':i===3?'brute':'walker');
    scene.add(o);snap(o.name,289,425,0,1.10,3.04,0,1.01,0,38);scene.remove(o);
  }
  const pos=new T.Vector3(0,0,-25.7);game.begin(pos);
  for(let t=0;t<18600;t+=33)game.tick(t,pos);
  if(game.status().total!==5)throw Error('Die erste Welle hat nicht fünf Gegner.');
  const approach=scene.getObjectByName('Schlossgarten · Ghoule').children
    .filter(o=>o.isGroup&&/ghoul/.test(o.name)&&o.visible).map(o=>o.position.clone());
  const aim=approach.reduce((a,b)=>a.add(b),new T.Vector3()).divideScalar(approach.length||1);
  snap('Erste Welle · Ansturm auf den Spieler',583,318,aim.x+6.6,2.50,aim.z+5.9,aim.x,1.05,aim.z,55);
  snap('Parkdepot · Munitionsnachschub',583,318,-2.36,1.35,-26.56,-3.1,.15,-28.1,45);
  document.body.dataset.finished='true';
}
render().catch(e=>{document.body.textContent=e.stack;document.title='Fehler';});
`},bundle:true,minify:true,write:false});
await mkdir(dist,{recursive:true});
await writeFile(new URL('ghoul-survival-atelier.html',dist),`<!doctype html><html lang="de"><meta charset="utf-8"><title>SchlossER · Ghoul-Survival</title>
<style>*{box-sizing:border-box}body{margin:14px;background:#171e1b;color:#eee7d3;font:14px system-ui}header{max-width:1180px;margin:0 auto 10px}h1{font:29px Georgia;margin:0 0 3px}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;max-width:1180px;margin:auto}figure{margin:0;overflow:hidden;border-radius:6px;background:#29302a}.wide{grid-column:span 2}canvas{display:block;width:100%;height:auto}figcaption{padding:7px 10px}</style>
<body><header><h1>SchlossER · Ghoul-Survival</h1><span>Vier Outfits auf dem bestehenden Charakter-Rig · Vorschau im Spielrenderer</span></header><main></main>`+
  '<script type="application/octet-stream" id="cast">'+cast+'</script><script>'+script.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
