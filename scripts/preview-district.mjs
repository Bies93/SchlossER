import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=new URL('../',import.meta.url),file=name=>new URL(name,base);
const src=`
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {makeLighting} from './src/lighting.js';
import {surfaceLibrary} from './src/palace.js';
import {addPerimeter} from './src/perimeter.js';
import {addBackdrop} from './src/backdrop.js';
import {addParkFestival} from './src/park-festival.js';
import {installHumans} from './src/human-character.js';
import {FESTIVAL as F} from './src/festival-layout.js';
import {plantGarden} from './src/vegetation.js';
import {sharedSet} from './src/surface-detail.js';
async function show(){
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 r.debug.onShaderError=(gl,p,vs,fs)=>{throw Error(gl.getProgramInfoLog(p)+gl.getShaderInfoLog(vs)+gl.getShaderInfoLog(fs));};
 const s=new T.Scene(),c=new T.PerspectiveCamera(54,1,.04,1100),world={circle(){},polygon(){},box(){}};
 const {humans,maps}=window.files,tl=new T.TextureLoader();
 await Promise.all(Object.entries(maps).map(async ([name,pair])=>{
   const [albedo,normal]=await Promise.all(pair.map(a=>tl.loadAsync(a)));maps[name]={albedo,normal};
 }));
 const {finish}=surfaceLibrary(T,maps);
 installHumans(T,(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(humans)).scene);
 const city=addPerimeter(T,s,world,finish),back=addBackdrop(T,s);
 const festival=addParkFestival(T,s,world,()=>0);
 const lawn=new T.Mesh(new T.PlaneGeometry(125,110),new T.MeshStandardMaterial({...sharedSet(T,'lawn',512),color:0x91aa77}));
 lawn.geometry.attributes.uv.array.forEach((v,i,a)=>a[i]=v*50);lawn.rotation.x=-Math.PI/2;lawn.position.set(F.x,0,F.z);lawn.receiveShadow=true;s.add(lawn);
 const sites=[[4,-113],[10,-117],[24,-118],[32,-111],[29,-99],[33,-92],[6,-107],[7,-91],[8,-95]].map(([x,z],i)=>({x,z,h:12+i%4,species:'lime'}));
 plantGarden(T,s,world,sites,null,()=>0);
 const lighting=makeLighting(T,r,s,world,(x,z)=>Math.abs(x-F.x)<6.13&&Math.abs(z-F.z)<4.96?.068:0);lighting.registerWindows(city.windows);lighting.applyLighting('dusk');back.setPreset('dusk');
 function shot(w,h,pos,aim,fov,park=false){
   r.setSize(w,h);c.aspect=w/h;c.fov=fov;c.updateProjectionMatrix();c.position.fromArray(pos);c.lookAt(...aim);
   lighting.update(c.position);
   if(park)for(let j=0;j<20;j++)festival.tick(.05,c.position,true);
   r.render(s,c);
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(r.domElement,0,0);document.body.append(cv);
 }
 shot(1280,540,[1,1.66,59],[-3,4.52,81],38);
 shot(1280,590,[18.93,1.61,-97.42],[19,1.58,-103.7],59,true);
 shot(640,590,[15.86,1.61,-101.48],[13.31,1.34,-102.1],40,true);
 shot(640,590,[21.87,1.63,-104.46],[23.23,1.33,-103.25],48,true);
 for(let i=0;i<55;i++)festival.tick(.05,c.position,true);
 shot(640,510,[19.54,1.59,-102.89],[18.80,1.46,-105.06],39,true);
 shot(640,510,[22.54,1.57,-100.36],[23.61,1.49,-98.38],42,true);
 shot(1280,435,[8,1.66,43],[52,4.6,41],28);
 shot(1280,480,[13,1.57,-88],[19,2.1,-101.3],32,true);
}
show().catch(e=>{document.body.innerText=e.stack;});
`;
const bundle=await build({stdin:{contents:src,resolveDir:fileURLToPath(base)},bundle:true,minify:true,write:false});
const embed=async(name,mime)=>'data:'+mime+';base64,'+(await readFile(file('assets/'+name))).toString('base64');
const humans=await embed('human-cast.glb','application/octet-stream'),maps={};
for(const name of ['sandstone_facade','sandstone_trim','oak_door','plaza_pavers','roof_slate'])
  maps[name]=await Promise.all(['albedo','normal'].map(k=>embed(name+'_'+k+'.webp','image/webp')));
await mkdir(file('dist'),{recursive:true});
await writeFile(file('dist/viertel-atelier.html'),'<!doctype html><meta charset=utf-8><title>Schlossplatz und Pavillon</title><style>body{margin:0;background:#292d34;color:white;font:16px monospace}canvas{vertical-align:top}</style><body><script>window.files='+JSON.stringify({humans,maps})+';'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
