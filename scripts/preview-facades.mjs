import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=new URL('../',import.meta.url),file=name=>new URL(name,base);
const src=`
import * as T from 'three';
import {makeLighting} from './src/lighting.js';
import {surfaceLibrary} from './src/palace.js';
import {addOrangery} from './src/orangery.js';
import {addParkArchitecture} from './src/park-architecture.js';
import {summerPalms} from './src/garden-facades.js';
import {PARK_FLOOR} from './src/world-layout.js';
import {gardenMaterials} from './src/surface-detail.js';
import {pathNetwork,gardenTerrain} from './src/garden-ground.js';
import {layParkPaths} from './src/park-plan.js';
import {addBenches} from './src/garden-assets.js';
import {plantGarden} from './src/vegetation.js';
async function show(){
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 r.debug.onShaderError=(gl,p,vs,fs)=>{throw Error(gl.getProgramInfoLog(p)+gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs));};
 const s=new T.Scene(),c=new T.PerspectiveCamera(54,1,.04,1100),world={support(){},circle(){},polygon(){},box(){}};
 const {maps}=window.files,tl=new T.TextureLoader();
 await Promise.all(Object.entries(maps).map(async ([name,pair])=>{
   const [albedo,normal]=await Promise.all(pair.map(a=>tl.loadAsync(a)));maps[name]={albedo,normal};
 }));
 const {finish}=surfaceLibrary(T,maps);
 const net=pathNetwork(T);layParkPaths(net);
 const sites=[[-33,-60],[-31,-55],[-30,-38],[-24,-22],[-47,-81],[-46,-16],[28,-58],[42,-28],[47,-68],[51,-83],[53,-138],[55,-147],[45,-95],[47,-129]].map(([x,z],i)=>({x,z,h:12+i%4,species:'lime'}));
 const {ground}=gardenMaterials(T,net.texture({canopies:sites}),net.rect);
 const terrain=gardenTerrain(T,PARK_FLOOR,ground);
 s.add(...terrain.meshes);
 addOrangery(T,s,world,finish);
 const warm=addParkArchitecture(T,s,world,finish);
 summerPalms(T,s,world,terrain.height);
 addBenches(T,s,world,terrain.height);
 plantGarden(T,s,world,sites,null,terrain.height);
 const lighting=makeLighting(T,r,s,world,terrain.height);
 lighting.registerWindows(warm);lighting.applyLighting('dusk');
 function shot(w,h,pos,aim,fov){
   r.setSize(w,h);c.aspect=w/h;c.fov=fov;c.updateProjectionMatrix();c.position.fromArray(pos);c.lookAt(...aim);
   lighting.update(c.position);

   r.render(s,c);
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(r.domElement,0,0);document.body.append(cv);
 }
 shot(1280,540,[-26,1.66,-59],[-56,3.8,-47],38);
 shot(1280,540,[32,1.66,-42],[61.5,4.76,-49],32);
 shot(1280,540,[37,1.66,-100],[71,7.68,-113],39);
 shot(640,610,[-46.2,1.67,-46],[-59,3.91,-47],53);
 shot(640,610,[51,1.67,-49.5],[61.5,3.15,-49],50);
 shot(1280,610,[50,1.67,-118],[70.2,8.77,-112.88],54);
}
show().catch(e=>{document.body.innerText=e.stack;});
`;
const bundle=await build({stdin:{contents:src,resolveDir:fileURLToPath(base)},bundle:true,minify:true,write:false});
const embed=async(name,mime)=>'data:'+mime+';base64,'+(await readFile(file('assets/'+name))).toString('base64');
const maps={};
for(const name of ['sandstone_facade','sandstone_trim','oak_door','plaza_pavers','roof_slate'])
  maps[name]=await Promise.all(['albedo','normal'].map(k=>embed(name+'_'+k+'.webp','image/webp')));
await mkdir(file('dist'),{recursive:true});
await writeFile(file('dist/fassaden-atelier.html'),'<!doctype html><meta charset=utf-8><title>Gartenfassaden</title><style>body{margin:0;background:#292d34;color:white;font:16px monospace}canvas{vertical-align:top}</style><body><script>window.files='+JSON.stringify({maps})+';'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
