import {carpentry} from './berg-props.js';
import {sharedSet} from './surface-detail.js';

// Fitted to the bind pose, in metres. Neckwear and spectacles follow different joints.
export function tailorButler(T,rig){
  rig.actor.traverse(o=>{if(o.name==='BowTie'||o.name==='PocketSquare')o.visible=false;});
  const cloth=(color,r)=>new T.MeshStandardMaterial({color,roughness:r,...sharedSet(T,'canvas',256),normalScale:new T.Vector2(.16,.16)});
  const finish={
    silk:cloth(0x632534,.53),knot:cloth(0x401c29,.46),wool:cloth(0x26303b,.84),linen:cloth(0xffedd2,.78),
    brass:new T.MeshStandardMaterial({color:0xc9a160,roughness:.36,metalness:.70}),
    rim:new T.MeshStandardMaterial({color:0x44332b,roughness:.32,metalness:.51}),
    glass:{material:new T.MeshStandardMaterial({color:0xd9eef5,transparent:true,opacity:.043,depthWrite:false,roughness:.175}),cast:false}
  };
  const b=carpentry(T,rig.costumeMount('spine_03'),finish);
  for(const s of [-1,1]){
    for(let i=0;i<2;i++)b.round('silk',s*.025,1.441+i*.011,.129,.048,.019,.016,.006,0,s*.27,s*(i-.5)*.24);
    b.tube('knot',[[s*.01,1.448,.141],[s*.028,1.446,.138],[s*.044,1.448,.132]],.0015,7);
    b.tube('wool',[[s*.095,1.429,.108],[s*.077,1.365,.143],[s*.047,1.298,.162],[s*.011,1.209,.176]],.003);
  }
  b.round('knot',0,1.447,.14,.024,.024,.021,.005);
  for(let i=0;i<3;i++)b.round('linen',.093+i*.013,1.324,.147-i*.004,.02,.025,.006,.002,0,.32,.49-i*.56);
  b.round('wool',.106,1.312,.146,.069,.012,.008,.003,0,.31,.06);
  for(const y of [1.207,1.122,1.037]){
    b.oval('rim',0,y,.172,.011,.011,.006);b.oval('brass',0,y,.177,.0078,.0078,.003);
  }
  b.tube('brass',[[.011,1.204,.179],[.054,1.15,.173],[.099,1.14,.154],[.14,1.166,.122]],.0017,18);
  b.oval('brass',-.102,1.376,.132,.011,.013,.004);
  b.oval('silk',-.102,1.376,.135,.007,.009,.003);
  b.flush('Niklas · Fliege, Weste und Uhrkette');
  const g=carpentry(T,rig.costumeMount('head'),finish);
  for(const s of [-1,1]){
    const x=s*.033;
    g.ring('rim',x,1.64,.16,.026,.020,.019,0,s*.12);
    g.oval('glass',x,1.64,.16,.025,.019,.0016);
    g.tube('rim',[[s*.058,1.644,.157],[s*.069,1.645,.148],[s*.082,1.646,.069],[s*.083,1.63,.042]],.0019);
    g.oval('brass',s*.061,1.646,.157,.004,.0024,.002);
  }
  g.tube('brass',[[-.009,1.645,.162],[0,1.649,.165],[.009,1.645,.162]],.0016,8);
  g.flush('Niklas · Lesebrille');
}
