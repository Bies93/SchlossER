import {carpentry} from './berg-props.js';
import {sharedSet} from './surface-detail.js';

// Bind-space tailoring. Keep character-specific pieces on their actual joints
// so they follow dialog, procedural arm poses and the existing reaction rig.
export function tailor(T,rig,id,m){
  const head=rig.costumeMount('head'),cloth=sharedSet(T,'canvas',512);
  const textile=color=>new T.MeshStandardMaterial({...cloth,color,side:T.DoubleSide,roughness:.92});
  const wool=textile(0x485054),felt=textile(0x203e37),leather=textile(0x885233);
  const locks=new T.MeshStandardMaterial({color:id==='festRudi'?0x777066:0x492e22,roughness:.73});
  const k=carpentry(T,head,{...m,wool,felt,leather,locks});
  const eye=rig.restPoint('eye_l'),Y=eye.y,Z=eye.z,pi=Math.PI;
  const tube=(key,pts,r,n=13)=>k.tube(key,pts,r,n,7);
  rig.actor.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    if(/^Visitor/.test(o.material.name))o.visible=false;
    if(!/^Hair/.test(o.material.name))return;
    if(id==='festAnni'||id==='festRudi'){
      // Draw the fringe away from the eyelids. Leave shared guest meshes intact.
      const geo=o.geometry.clone(),p=geo.attributes.position;
      for(let j=0;j<p.count;j++){
        const w=T.MathUtils.smoothstep(p.getZ(j),Z-.052,Z+.009);
        p.setY(j,p.getY(j)+Math.max(0,Y+.058-p.getY(j))*.84*w);
      }
      geo.computeVertexNormals();o.geometry=geo;
    }
  });
  if(id==='festAnni'){
    // Rolled hair, headband, stud earrings and a linen bib.
    k.oval('locks',0,Y+.044,-.066,.062,.059,.055);
    for(let i=0;i<13;i++){
      const a=i/13*pi*2;
      k.oval('locks',.046*Math.sin(a),Y+.043+.039*Math.cos(a),-.075,.021,.022,.038);
    }
    const band=Array.from({length:25},(_,j)=>{
      const a=j*pi/24;
      return [.09*Math.cos(a),Y+.006+.123*Math.sin(a),.046+.035*Math.sin(a)];
    });
    tube('berry',band,.014,28);
    tube('cream',band.map(([x,y,z])=>[x*1.05,y+.006,z+.008]),.003,28);
    for(const s of [-1,1]){
      k.oval('brass',s*.074,Y-.042,.044,.007,.009,.007);
      k.oval('cream',s*.074,Y-.056,.044,.006,.008,.006);
    }
    const bib=rig.costumeMount('spine_03'),apron=carpentry(T,bib,{...m,leather,felt});
    const rows=[[.794,.161,.161],[.9,.159,.178],[1.00,.146,.181],[1.08,.126,.184],[1.16,.116,.197],[1.221,.105,.172]];
    const drape=(i,u)=>{
      const [y,w,z]=rows[i];return [w*u,y,z-u*u*(i===4?.011:.032)+.004*Math.sin(10*u+i*.35)];
    };
    for(let i=0;i<5;i++)for(let j=0;j<20;j++){
      const a=j/10-1,b=a+.1;
      apron.quad('felt',drape(i,a),drape(i,b),drape(i+1,b),drape(i+1,a),.2);
    }
    for(const s of [-1,1]){
      apron.tube('leather',[[s*.081,1.203,.163],[s*.085,1.25,.134],[s*.077,1.31,.1],[s*.072,1.344,.042],[s*.069,1.321,-.051]],.012);
      apron.oval('brass',s*.081,1.205,.178,.009,.009,.005);
      apron.tube('cream',rows.map((r,j)=>drape(j,s*.962)),.0025,18,6);
    }
    apron.round('leather',0,.969,.182,.172,.104,.012,.005);
    apron.round('cream',0,1.011,.189,.164,.004,.004,.001);
    apron.flush('Anni · Schürze mit Lederriemen');
  }
  if(id==='festKalle'){
    const band=Array.from({length:31},(_,i)=>[.103*Math.cos(i*pi/30),Y+.006+.146*Math.sin(i*pi/30),.036]);
    tube('pad',band,.015,31);
    tube('brushed',band.map(([x,y,z])=>[x*1.07,y+.012,z]),.005,31);
    for(const s of [-1,1]){
      k.oval('rubber',s*.087,Y-.021,.036,.023,.062,.052);
      k.oval('brushed',s*.109,Y-.021,.036,.012,.052,.045);
      k.oval('case',s*.119,Y-.021,.036,.009,.048,.041);
      k.ring('brass',s*.126,Y-.021,.036,.028,.034,.023,0,pi/2);
    }
  }
  if(id==='festRudi'){
    k.oval('wool',0,Y+.087,.037,.106,.064,.148);
    k.oval('felt',0,Y+.056,.113,.098,.013,.095);
    k.oval('wool',0,Y+.064,.082,.107,.027,.107);
    for(const s of [-1,1]){
      k.ring('iron',s*.036,Y-.004,Z+.034,.031,.023,.023,0,s*.14);
      tube('iron',[[s*.067,Y+.001,Z+.029],[s*.075,Y+.009,Z+.005],[s*.079,Y+.003,.029]],.0028);
      for(let i=0;i<9;i++){
        const dx=.005+.0033*i;
        tube('locks',[[dx*s,Y-.045,Z+.038],[dx*s,Y-.052,Z+.041],[(dx+.013)*s,Y-.058-i*.0005,Z+.028]],.0033,5);
      }
    }
    tube('iron',[[-.009,Y,Z+.036],[0,Y+.004,Z+.043],[.009,Y,Z+.036]],.0026);
  }
  if(id==='festZwanni'){
    for(const s of [-1,1]){
      // Rounded acetate frames with a shallow brow ridge.
      const p=([x,y,d])=>[x*s,Y+y,Z+d];
      tube('rubber',[[.006,.012,.039],[.021,.021,.039],[.061,.017,.032],[.069,.005,.028],[.059,-.019,.032],
        [.018,-.021,.039],[.006,.012,.039]].map(p),.0035,26);
      tube('rubber',[[.065,.01,.03],[.079,.009,.012],[.082,.005,-.083]].map(p),.0035);
      k.oval('brass',s*.062,Y+.012,Z+.034,.003,.002,.003);
    }
    tube('rubber',[[-.008,Y+.009,Z+.039],[0,Y+.01,Z+.041],[.008,Y+.009,Z+.039]],.003);
  }
  k.flush('Vereinsabend · '+id);
}
