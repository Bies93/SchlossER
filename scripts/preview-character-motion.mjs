import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const out=new URL('../dist/',import.meta.url);
const cast=(await readFile(new URL('../assets/human-cast.glb',import.meta.url))).toString('base64');
const result=await build({entryPoints:[fileURLToPath(new URL('./character-stage.js',import.meta.url))],bundle:true,minify:true,write:false});
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
await mkdir(out,{recursive:true});
await writeFile(new URL('Figurenstudio.html',out),`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SchlossER · Figurenstudio</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#111719;color:#f6eee1;font:15px system-ui;display:flex;flex-direction:column;height:100dvh;color-scheme:dark}
header,footer,.row{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header,footer{padding:16px clamp(14px,3vw,54px);justify-content:space-between}
header{border-bottom:1px solid #485052}footer{border-top:1px solid #485052}
h1{font:normal clamp(23px,3.4vw,36px) Georgia,serif;margin:3px 0}
small,#kind{color:#ddbc85;letter-spacing:2px;font:600 11px system-ui;text-transform:uppercase}
label{cursor:pointer;line-height:1.75;color:#d9d4c8}input{accent-color:#e6c287;vertical-align:-2px}
select,button{padding:9px 14px;border:1px solid #4d5958;border-radius:4px;background:#1f292a;font:inherit;cursor:pointer}
select:hover,button:hover{border-color:#e3c696}select{display:block;color:#fffbef;max-width:min(290px,84vw)}#pause{min-width:105px;background:#dfbd88;color:#151c1c}
#view{flex:1;position:relative;min-height:290px}canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
#view p{pointer-events:none;position:absolute;left:3vw;bottom:1vh;color:#c3ceca;font-size:13px;text-shadow:0 1px 5px #000}#kind{position:absolute;left:3vw;top:3vh}
#loading{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
@media(max-width:680px){header,footer{padding:10px 12px;gap:6px}body{font-size:13px}select,button{padding:7px}.row{gap:7px}#view p{display:none}}
</style></head>
<body><header><div><small>SchlossER &nbsp; / &nbsp; Figurenstudio</small><h1>Figuren &amp; Bewegung</h1></div>
<div class="row"><label>Figur<select id="character">
<optgroup label="Schlossgarten"><option value="g-0">Der Dornenträger</option><option value="g-1">Die Hungernde</option><option value="g-2">Der Geweihte</option><option value="g-3">Die Nachtweide</option></optgroup>
<optgroup label="Menschen"></optgroup>
</select></label><label>Bewegung<select id="motion">
<option value="portrait">Ruhepose</option><option value="chase">Verfolgung</option><option value="attack">Angriff</option><option value="walk">Gehen</option><option value="run">Sprint</option></select></label></div></header>
<main id="view"><div id="loading">Figuren werden geladen …</div><div id="kind"></div><p>Ziehen zum Drehen · Mausrad zum Zoomen</p></main>
<footer><div class="row"><button id="pause">Pause</button><label><input id="slow" type="checkbox"> Zeitlupe</label></div>
<div class="row"><label>Ansicht<select id="detail"><option value="body">Ganze Figur</option><option value="head">Gesicht</option><option value="hand">Hand</option></select></label><label><input id="night" type="checkbox"> Mondlicht</label><button id="reset">Kamera zurücksetzen</button></div></footer>
<script type="application/octet-stream" id="actors">${cast}</script><script>${code}</script></body></html>`);
