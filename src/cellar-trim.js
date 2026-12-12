import {LAB,LAB_CELLS,CLUB_STAIR} from './lab-layout.js';

const xyz=(x,y,z)=>[x,y,z];
const formal=new Set(['vault','chapel','southShrine','southPrivate','archive','registry','nameFiles','tasting','southBarracksA','southBarracksB','southSpine']);
const sacred=new Set(['vault','chapel','southShrine']);
const sterile=new Set(['chambers','observation','beerLab','infirmary','southMess']);

// Follow solid spans from the same graph as the collision world. Return the
// mouldings into each jamb rather than running them across the openings.
export function edgeDetails(panel,id,a,b,F,C,skirt){
  if(b-a<.08)return;
  const wood=formal.has(id),liturgical=sacred.has(id),tile=sterile.has(id);
  const rail=wood?'darkWood':tile?'green':'gunmetal',trim=wood?'brass':tile?'wardSteel':'edge';
  const band=(m,lo,hi,d,back=.006)=>panel(m,a,b,lo,hi,-d,-back);
  band(rail,F+.015,F+.146,.046);
  band(trim,F+.135,F+.154,.053);
  band(rail,F+.818,F+.912,.033);
  band(trim,F+.873,F+.885,.041);
  band(rail,C-.153,C-.047,.077);
  band(trim,C-.164,C-.145,.084);
  band(wood?'wood':'iron',C-.064,C,.123);
  if(liturgical||wood){
    const n=Math.max(1,Math.round((b-a)/.94)),width=(b-a)/n;
    for(let i=0;i<n;i++){
      const l=a+i*width,r=l+width;
      panel(rail,l,l+.041,F+.145,F+.82,-.028,-.005);
      if(width<.52)continue;
      for(const u of [l+.104,r-.077])panel(rail,u,u+.019,F+.225,F+.741,-.019,-.005);
      for(const y of [.215,.74])panel(rail,l+.104,r-.058,F+y,F+y+.019,-.019,-.005);
    }
    band(rail,F+.772,F+.826,.021);
    band(trim,C-.077,C-.058,.101);
  }else if(tile){
    band(skirt,F+.948,F+.966,.009);
    band(skirt,F+.996,F+1.008,.009);
    for(let u=a+.236;u<b-.01;u+=.236)panel('gunmetal',u,u+.004,F+.155,F+.817,-.006,-.003);
    for(const y of [.295,.474,.65])band('gunmetal',F+y,F+y+.004,.007,.004);
  }else{
    for(let u=a+.48;u<b-.025;u+=1.19){
      panel('iron',u,u+.018,F+.162,F+.821,-.014,-.006);
      for(const h of [.202,.78])panel('gray',u-.002,u+.021,F+h,F+h+.023,-.019,-.012);
    }
  }
}

export function ceilingWorks(k,id){
  const [x0,x1,z0,z1]=LAB_CELLS[id],c=LAB.ceiling;
  const alongX=x1-x0>z1-z0,wood=formal.has(id),tile=sterile.has(id);
  const [a,b,l,r]=alongX?[x0,x1,z0,z1]:[z0,z1,x0,x1];
  const local=alongX?xyz:(u,y,v)=>[-v,y,u];
  const band=(m,u,U,v,V,h,t)=>k.box(m,local,u,U,c-h,c-t,alongX?v:-V,alongX?V:-v);
  if(sacred.has(id))return; // ribbed vaults have a separate spring line
  const bays=Math.ceil((b-a)/(wood?2.36:2.86)),pitch=(b-a)/bays;
  if(tile){
    // Gasketed ceiling panels with an occasional return air grille.
    for(let i=1;i<bays*2;i++){
      const u=a+i*pitch*.5;
      band('gray',u-.011,u+.011,l+.119,r-.119,.019,.001);
    }
    const n=Math.ceil((r-l)/1.44);
    for(let j=1;j<n;j++){
      const v=l+(r-l)*j/n;
      band('gray',a+.117,b-.117,v-.012,v+.012,.021,0);
    }
    for(let i=0;i<bays;i+=2){
      const u=a+(i+.25)*pitch,v=i%4?l+.57:r-.57;
      band('edge',u-.405,u+.405,v-.297,v+.297,.031,0);
      band('gasket',u-.368,u+.368,v-.259,v+.259,.041,.03);
      for(let j=-5;j<=5;j++)band('gray',u-.346,u+.346,v+j*.044-.01,v+j*.044+.01,.057,.04);
    }
    return;
  }
  for(let i=1;i<bays;i++){
    const u=a+i*pitch;
    band(wood?'darkWood':'gunmetal',u-.051,u+.051,l+.026,r-.026,.113,.002);
    band(wood?'wood':'iron',u-.084,u+.084,l+.029,r-.029,.135,.11);
    for(const v of [l+.25,r-.25]){
      band(wood?'brass':'edge',u-.091,u+.091,v-.048,v+.048,.141,.096);
    }
  }
  if(wood){
    const n=Math.ceil((r-l)/2.21);
    for(let j=1;j<n;j++){
      const v=l+(r-l)*j/n;
      band('darkWood',a+.083,b-.083,v-.048,v+.048,.099,0);
      band('wood',a+.083,b-.083,v-.063,v+.063,.11,.094);
    }
  }else{
    // Perforated cable tray along the service side.
    const v=l+.53;
    for(const off of [-.117,.117])band('iron',a+.12,b-.12,v+off-.014,v+off+.014,.21,.139);
    for(let u=a+.19;u<b-.15;u+=.225)band('gray',u-.021,u+.021,v-.13,v+.13,.222,.21);
    for(const off of [-.076,0,.076])band(off?'gasket':'rust',a+.13,b-.13,v+off-.022,v+off+.022,.21,.16);
    for(let i=0;i<bays;i++){
      const u=a+(i+.5)*pitch;
      for(const off of [-.12,.12])band('gunmetal',u-.021,u+.021,v+off-.024,v+off+.024,.206,0);
    }
  }
}

export function stairDetails(k,id){
  const [a,b,z0,z1]=LAB_CELLS[id],club=id==='clubStair',north=id==='stairs';
  const n=club?CLUB_STAIR.count:LAB.count,rise=club?CLUB_STAIR.rise:LAB.riser,run=(b-a)/n;
  const start=club?LAB.floor:LAB.top;
  for(let i=0;i<n;i++){
    const x=club?b-(i+1)*run:a+i*run,y=start-(i+1)*rise;
    for(const side of [-1,1]){
      const z=side<0?z0:z1,point=(u,h,d)=>[x+u,y+h,z+d];
      k.box(club?'wood':'gunmetal',point,0,run,0,.135,side<0?0:-.048,side<0?.048:0);
      if((north||club)&&i%4===2){
        const face=(u,h,d)=>[x+run*.5-u*side,y+h,z-d*side];
        k.box('iron',face,-.12,.12,.324,.491,.002,.055);
        k.box(club?'tintedBulb':'ivory',face,-.09,.09,.35,.441,.055,.061);
        k.box('edge',face,-.12,.12,.442,.475,.052,.086);
        for(const u of [-.06,.06])k.box('gunmetal',face,u-.006,u+.006,.346,.442,.061,.067);
      }
    }
    for(const u of [.071,.093]){
      const X=club?x+run-u:x+u;
      k.box(club?'copperDark':'iron',xyz,X,X+.008,y,y+.0025,z0+.095,z1-.095);
    }
  }
  if(club)for(let i=1;i<n;i+=4){
    const x=b-run*i,y=start-i*rise;
    const beam=(u,h,v)=>[x+u,y+u*rise/run+h,v];
    k.box('darkWood',beam,-.065,.065,2.77,2.902,z0,z1);
    k.box('brass',beam,-.008,.008,2.764,2.77,z0,z1);
    for(const z of [z0,z1-.06]){
      k.box('darkWood',beam,-.07,.07,.07,2.81,z,z+.06);
      k.box('brass',beam,-.079,.079,2.45,2.51,z-.008,z+.068);
    }
  }
}
