import {makeEquipment} from './ego-gear.js';
import {gripHands} from './ego-hands.js';
import {coatSleeve,weaponSwatch} from './weapon-finishes.js';

// Art direction for first-person animation only. Keep camera handling
// independent of combat balance, NPCs and projectile timing.
const motion=(focus,returnRate,sprint,roll,lift,reach,glow)=>({focus,returnRate,sprint,roll,lift,reach,glow});
// Viewmodel coordinates and timings are authored for the screen/game only.
export const EQUIPMENT=[
  {kind:'bow',motion:motion(13,15,.20,-.28,.032,.066,0),starter:true,label:'Windbruch · Armbrust',color:0x9b5041,
    sight:[0,.129,-.287],emit:[0,.055,-.429],hold:[.158,-.186,-.504],yaw:.255,
    fore:[0,-.083,-.287],grip:[0,-.132,.020],recovery:.32,recoil:.032,pattern:1,impact:64,range:76,spread:0,weight:1.05},
  {kind:'rifle',motion:motion(16,21,.29,-.47,.065,.104,.094),label:'Vesper 17 · Sturmgewehr',color:0xa36b47,
    sight:[0,.151,-.165],emit:[0,.024,-.684],hold:[.175,-.192,-.482],yaw:.282,
    fore:[0,-.066,-.369],grip:[0,-.139,.023],recovery:.119,automatic:true,recoil:.027,pattern:1,impact:54,range:112,spread:.0068,weight:.91},
  {kind:'shotgun',motion:motion(13.5,16,.255,-.38,.068,.071,.19),label:'Amber 08 · Pumpflinte',color:0x92563d,
    sight:[0,.084,-.631],emit:[0,.024,-.743],hold:[.175,-.149,-.468],yaw:.291,
    fore:[0,-.077,-.397],grip:[0,-.119,.049],recovery:.752,recoil:.061,pattern:5,impact:25,range:43,spread:.036,weight:1.13},
  {kind:'pistol',motion:motion(22,25,.36,-.65,.079,.053,.041),label:'Alma 09 · Kompaktpistole',color:0x788082,
    sight:[0,.090,-.237],emit:[0,.033,-.272],hold:[.138,-.124,-.483],yaw:.197,
    fore:[-.020,-.120,.002],grip:[0,-.100,.029],recovery:.205,recoil:.026,pattern:1,impact:38,range:70,spread:.0066,weight:.77},
  {kind:'archive',motion:motion(12,14,.18,-.21,.026,.057,.153),label:'Falkenried · Archivgewehr',color:0x99734e,
    sight:[0,.096,-.403],emit:[0,.034,-.883],hold:[.171,-.146,-.498],yaw:.226,
    fore:[.004,-.052,-.473],grip:[0,-.121,.058],recovery:.47,recoil:.074,pattern:1,impact:89,range:158,spread:.0032,weight:1.21},
  {kind:'aug',motion:motion(18,23,.32,-.56,.092,.165,.075),starter:true,label:'Steyr · AUG A4',color:0x858461,
    sight:[0,.141,-.068],emit:[0,.019,-.583],hold:[.179,-.190,-.505],yaw:.295,
    fore:[0,-.089,-.279],grip:[0,-.108,.008],recovery:.097,automatic:true,recoil:.021,
    pattern:1,impact:43,range:105,spread:.0059,weight:.86}
];

export function egoAssets(T){
  const m=(color,roughness=.70,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const cloth=weaponSwatch(T,'twill'),sleeve=new T.MeshStandardMaterial({color:0x4c5149,roughness:.99,...cloth}),
    cuff=new T.MeshStandardMaterial({color:0x393e36,roughness:.97,...cloth});
  sleeve.normalScale.setScalar(.87);cuff.normalScale.setScalar(.71);
  const cap=coatSleeve(T);
  const punchSleeve=cap.clone(),pos=punchSleeve.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),f=(y+1)*.5;
    const belly=.82+.24*Math.exp(-((f-.29)**2)*15)-.16*T.MathUtils.smoothstep(f,.39,.91),
      fold=.014*Math.sin(y*33+Math.atan2(x,z)*2.3);
    pos.setXYZ(i,x*(belly+fold)+.064*Math.sin(f*Math.PI),y,
      z*(belly+fold+.06*Math.sin(f*Math.PI))-.043*Math.sin(f*Math.PI*1.2));
  }
  punchSleeve.computeVertexNormals();
  const punchCuff=new T.LatheGeometry([[.44,-.50],[.49,-.44],[.51,-.30],[.49,.32],[.52,.40],[.49,.49],
    [.43,.49],[.405,.42],[.405,-.40],[.44,-.50]].map(([r,y])=>new T.Vector2(r,y)),24);
  const hands=gripHands(T,[...EQUIPMENT,{kind:'fist',fore:[0,0,0],grip:[0,0,0]}]),fists=hands.pop();
  return {...makeEquipment(T,EQUIPMENT),hands,fists,materials:{frame:m(0x272f33,.73,.19),sleeve,cuff},
    geometry:{cap,punchSleeve,punchCuff}};
}
