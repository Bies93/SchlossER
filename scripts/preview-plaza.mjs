import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=new URL('../',import.meta.url),file=name=>new URL(name,base);
const garden=process.argv.includes('--garden'),page=garden?'garten':'schlossplatz';
const src=`
const east=${garden};
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {makeLighting} from './src/lighting.js';
import {surfaceLibrary} from './src/palace.js';
import {palaceExterior,renewPalaceRoof} from './src/palace-exterior.js';
import {cutPalaceOpenings} from './src/palace-openings.js';
import {palaceMaterials,addPortalFacade} from './src/palace-facade.js';
import {polishFriedrichMonument} from './src/palace-detail.js';
import {plantGarden} from './src/vegetation.js';
import {PLAZA_TREES} from './src/schlossplatz.js';
import {addPerimeter} from './src/perimeter.js';
import {addPalaceUpper} from './src/palace-upper.js';
import {makeFountain} from './src/fountain.js';
import {sculptureMaterials,gardenMaterials} from './src/surface-detail.js';
import {pathNetwork,gardenTerrain} from './src/garden-ground.js';
import {addGateApproaches} from './src/garden-approach.js';
import {layParkPaths} from './src/park-plan.js';
import {planBeds,addBeds} from './src/parterre.js';
import {collisionWorld} from './src/collision.js';
import {SPAWN,PLAYER,PARK_FLOOR,BOUNDS,insidePerimeter} from './src/world-layout.js';
async function show(){
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 r.debug.onShaderError=(gl,p,vs,fs)=>{throw Error(gl.getProgramInfoLog(p)+gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs));};
 const s=new T.Scene(),c=new T.PerspectiveCamera(65,1,.08,1250);
 const modelLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),tl=new T.TextureLoader();
 const world={circle(){},polygon(){},box(){}},assets=window.files;
 const [model,stat,humans]=await Promise.all(assets.models.map(async a=>(await modelLoader.loadAsync(a)).scene));
 const maps={};
 await Promise.all(Object.entries(assets.maps).map(async ([name,pair])=>{
   const [albedo,normal]=await Promise.all(pair.map(a=>tl.loadAsync(a)));maps[name]={albedo,normal};
 }));
 const {finish}=surfaceLibrary(T,maps),exterior=palaceExterior(T,finish);
 model.traverse(o=>{if(!o.isMesh)return;const key=o.material.name;o.material=exterior(key)??o.material;
   if(/^(GROUND|GRASS|GRAVEL|FLOWER_)/.test(key)){o.visible=false;return;}
   o.receiveShadow=true;o.castShadow=key!=='GLASS';});
 s.add(model,stat);stat.traverse(o=>{if(o.isMesh){o.visible=east!==o.name.startsWith('Friedrich_');o.castShadow=o.receiveShadow=true;}});
 renewPalaceRoof(T,model,finish);cutPalaceOpenings(T,model);
 const M=palaceMaterials(T,exterior);addPortalFacade(T,model,M);
 let update=()=>{};
 addPerimeter(T,s,world,finish);
 if(east){
   const floorWorld=()=>collisionWorld(BOUNDS,PLAYER.radius,insidePerimeter);
   addPalaceUpper(T,s,model,floorWorld(),floorWorld(),M,()=>-.046);
   sculptureMaterials(stat,finish);
   const fountain=makeFountain(T,s,stat,null,humans);fountain.setPreset('dusk');
   const network=pathNetwork(T),layout=layParkPaths(network);
   const beds=planBeds(layout,network,(x,z)=>Math.hypot(Math.max(0,Math.abs(x)-4.75),z+47)>10.40);
   const sites=[[-16,-20.4,10.9],[10.4,-22.2,8.5],[-32,-30,11.4],[27.9,-57.8,10],[-31,-55,12.6],[-13.6,-73,10.1],[33,-30,12]];
   const trees=sites.map(([x,z,h],i)=>({x,z,h,species:'lime',hero:i?null:'court'}));
   const {ground,gritSet}=gardenMaterials(T,network.texture({beds:beds.strips,canopies:trees}),network.rect);
   const terrain=gardenTerrain(T,PARK_FLOOR,ground);
   s.add(...terrain.meshes);
   addGateApproaches(T,s,layout.approaches,gritSet,finish('GROUND'),terrain.height);
   const plants=plantGarden(T,s,world,trees,null,terrain.height);
   const flowers=addBeds(T,s,terrain.height,beds);
   update=()=>{plants(c.position,0,'fast');flowers(c.position,'fast');fountain.tick(0,c);s.updateMatrixWorld();fountain.reflect(r,c,'high');};
 }else{
   polishFriedrichMonument(T,stat,humans);
   plantGarden(T,s,world,PLAZA_TREES,null,()=>-.046);
 }
 const lighting=makeLighting(T,r,s,world,()=>-.046);lighting.applyLighting('dusk');
 lighting.update(new T.Vector3(0,1.63,east?-38:31));
 function shot(w,h,pos,aim,fov){
   r.setSize(w,h);c.aspect=w/h;c.fov=fov;c.updateProjectionMatrix();c.position.fromArray(pos);
   if(aim)c.lookAt(...aim);else c.rotation.set(SPAWN.pitch,SPAWN.yaw,0,'YXZ');
   update();r.render(s,c);
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(r.domElement,0,0);document.body.append(cv);
 }
 if(east){
   shot(1280,630,[-14.5,2.05,-62.65],[0,5.68,-20],48);
   shot(640,830,[1.7,1.65,-35],[0,5.16,-47],60);
   shot(640,830,[-4,1.64,-26],[0,6.1,-12],65);
   return;
 }
 shot(1280,630,[SPAWN.x,PLAYER.eye-.046,SPAWN.z],null,65);
 shot(640,830,[-.34,1.65,36.64],[0,3.54,31],62);
 shot(640,830,[1.09,5.8,34.65],[0,5.34,31],40);
}
show().catch(e=>{document.body.innerText=e.stack;});
`;
const bundle=await build({stdin:{contents:src,resolveDir:fileURLToPath(base)},bundle:true,minify:true,write:false});
const embed=async(name,mime)=>'data:'+mime+';base64,'+(await readFile(file('assets/'+name))).toString('base64');
const models=await Promise.all(['schloss','skulpturen','human-cast'].map(n=>embed(n+'.glb','application/octet-stream')));
const maps={};
for(const name of ['sandstone_facade','sandstone_trim','oak_door','plaza_pavers','roof_slate','fountain_stone'])
  maps[name]=await Promise.all(['albedo','normal'].map(k=>embed(name+'_'+k+'.webp','image/webp')));
await mkdir(file('dist'),{recursive:true});
await writeFile(file('dist/'+page+'-atelier.html'),'<!doctype html><meta charset=utf-8><title>Schlossplatz · Ansichten</title><style>body{margin:0;background:#292d34;color:white;font:16px monospace}canvas{vertical-align:top}</style><body><script>window.files='+JSON.stringify({models,maps})+';'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
