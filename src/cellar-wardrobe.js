// Bind-space details move with the cloth surface, including during IK and
// reaction poses. Only used for the eleven cellar actors.
const guests={
  clubAda:['.049,.021,.076','.47,.064,.209','.98,.62,.27'],
  clubMira:['.025,.06,.10','.022,.284,.254','.56,.93,.84'],
  clubNiko:['.046,.044,.055','.39,.173,.049','.87,.64,.29'],
  clubSami:['.019,.044,.066','.23,.048,.045','.56,.25,.13'],
  clubVeit:['.031,.036,.048','.108,.124,.152','.66,.43,.207']
};
export function cellarWardrobe(id){
  const guest=guests[id],cook=id==='labSepp',doctor=id==='labAuer',
    prisoner=id==='labPrisoner',patient=id==='labPatient',aide=id==='labOrderly';
  if(!guest&&!id.startsWith('lab'))return '';
  return `{
    float y=castP.y,x=castP.x,z=castP.z,ax=abs(x);
    float detail=1.-smoothstep(.001,.012,castD);
    float upper=smoothstep(.909,1.005,y);
    float front=smoothstep(.029,.086,z)*(1.-smoothstep(.162,.207,ax));
    float ledge=1.-smoothstep(.002,.006,abs(y-.968));
    float crease=sin(y*96.+x*14.+sin(26.*x))*.056+cos(y*71.+z*15.)*.036;
    float rib=sin(850.*(x+z*.37))*sin(1040.*y+184.*x)*.092*detail;
    float seam=1.-smoothstep(.0008,.0034,abs(ax-.142));
    float stitch=seam*(.51+.45*sin(y*494.))*detail;
    float weave=1.+rib+crease*(.44+.56*(1.-smoothstep(1.05,1.35,y)))+.15*stitch;
    ${guest?`
      float tint=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),.0,.62);
      float bands=cos((x+.4*z)*90.+1.2*sin(17.*y));
      vec3 base=mix(vec3(${guest[0]}),vec3(${guest[1]}),upper)*(.69+1.09*tint);
      vec3 thread=vec3(${guest[2]});
      ${id==='clubAda'?`
        float sequin=smoothstep(.67,.91,sin(x*623.+y*49.)*sin(y*577.+z*84.));
        base+=thread*sequin*detail*upper*.71;
      `:id==='clubMira'?`
        float chevron=abs(y-1.144-.73*ax);
        base=mix(base,thread,(1.-smoothstep(.008,.015,abs(chevron-.054)))*front*.78);
      `:id==='clubNiko'?`
        base=mix(base,thread,.52*smoothstep(.67,.93,cos(y*88.))*upper);
      `:id==='clubSami'?`
        base*=.43+.64*smoothstep(-.4,.15,bands*upper+1.-upper);
      `:`
        base=mix(base,thread,.23*smoothstep(.7,.9,bands)*upper);
        base=mix(base,vec3(.82,.78,.71),front*(1.-smoothstep(.015,.028,ax-(y-1.25)*.37)));
      `}
      diffuseColor.rgb=mix(base,diffuseColor.rgb,.24)*weave+thread*ledge*.24;
    `:`
      diffuseColor.rgb*=weave;
      ${prisoner?`
        float stripe=smoothstep(.22,.37,cos((y-.911)*64.+.16*sin(x*26.)));
        diffuseColor.rgb*=1.-upper*.3*stripe;
      `:patient?`
        diffuseColor.rgb+=vec3(.074,.071,.084)*front*step(1.23,y)*(1.-smoothstep(.001,.004,abs(ax-.094)));
      `:`
        vec3 braid=vec3(${doctor?'.033,.13,.115':cook?'.49,.19,.09':aide?'.54,.65,.56':'.648,.37,.11'});
        float badge=front*(1.-smoothstep(.019,.024,abs(y-1.284)))*(1.-smoothstep(.038,.043,abs(x-.091)));
        float ink=1.-smoothstep(.002,.004,abs(y-1.288));
        float placket=front*upper*(1.-smoothstep(.003,.007,abs(ax-.019)));
        diffuseColor.rgb=mix(diffuseColor.rgb,braid,placket*.47+ledge*.16);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.76,.70,.53),braid,ink),badge);
      `}
    `}
  }`;
}
