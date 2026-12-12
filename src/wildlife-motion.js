const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
const cubic=x=>x*x*(3-2*x);
const curve=x=>cubic(clamp(x));

// Solve two links from the shoulder to the carpus (hip to hock behind).
// Offsets are measured in the rest pose so stride changes don't stretch limbs.
function plant(tree,leg,travel,lift,bob){
  const {a,b,c,upper,lower,ankle,foot,rear}=leg;
  const length=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  const L=length(a,b),R=length(b,c);
  const y=a[0]-c[0]+bob-lift,z=c[1]+travel-a[1];
  const d=Math.min(L+R-.0001,Math.max(Math.abs(L-R)+.0001,Math.hypot(y,z)));
  const angle=Math.atan2(-z,y),sign=rear?-1:1;
  const cosine=(s,t)=>Math.acos(Math.max(-1,Math.min(1,(s*s+d*d-t*t)/(2*s*d))));
  const A=angle+sign*cosine(L,R)-Math.atan2(a[1]-b[1],a[0]-b[0]);
  const B=angle-sign*cosine(R,L)-Math.atan2(b[1]-c[1],b[0]-c[0]);
  tree[upper].rotation.x=A;
  tree[lower].rotation.x=B-A;
  const toe=lift*(rear?3.2:4.7);
  tree[ankle].rotation.x=toe-B;
  tree[foot].rotation.x=-toe*.51;
}

export function animateWildlife(animal){
  const {hare,rig,age:t,step,speed,seed,alert,down,scale}=animal;
  const {mesh,joints:j,tree,H}=rig;
  const gone=curve(down/.65),fallen=curve((down-.08)/.61),rest=1-gone;
  const walk=curve(speed/(hare?.52:.83))*rest;
  const run=curve((speed-1.3)/2.3),p=step%1,flight=hare?.61:.43;
  const jump=Math.sin(Math.PI*clamp(p/flight))**1.25*walk;
  const lift=jump*(hare?.064+run*.13:.093*run);
  const bob=hare?0:walk*(.012*Math.cos(p*tau*2)-.024-.024*run);
  const bend=curve((animal.graze-.08)/.92)*rest;
  const breathe=Math.sin(t*(hare?5:3.1)+seed);
  j.body.scale.set(1+.012*breathe*rest,1+.006*breathe*rest,1);
  j.body.rotation.z=animal.flank*fallen*1.52;
  j.body.position.y=H+bob+lift-(H-(hare?.109:.176))*gone;
  j.body.rotation.x=(hare?-.095*walk*Math.cos(p*tau):-.024*walk*Math.cos(p*tau))+.103*bend*(hare?0:1);
  const chew=Math.sin(t*(hare?16:9)+seed),sniff=Math.sin(t*18+seed);
  j.neck.rotation.x=bend*(hare?1.28:2.17)+.022*breathe+.026*chew*bend+
    walk*(hare?.29:.21+.21*run)+gone*.39-.081*alert;
  j.neck.rotation.y=rest*(.093*Math.sin(t*.8+seed)+.18*animal.look);
  j.head.rotation.x=-(hare?.27:1.05)*bend+.033*chew*bend-.091*walk*Math.cos(p*tau)+.034*Math.cos(t*1.38)+.17*gone;
  j.head.rotation.y=rest*(animal.look*.5+.116*Math.sin(t*1.31+seed));
  j.head.rotation.z=rest*(.046*Math.sin(t*1.87)+.09*alert*Math.cos(seed))+.17*gone*animal.flank;
  j.tail.rotation.x=.11*Math.sin(t*3.4)*rest+.36*walk*Math.cos(p*tau)+.3*alert;
  j.tail.rotation.y=.39*rest*Math.sin(t*19)*Math.pow(Math.max(Math.sin(t*.92+seed),0),8);
  j.nose.position.y=(hare?-.02:-.056)+rest*(hare?.0028*sniff:.002*chew);
  for(const s of [-1,1]){
    const ear=j['ear'+s],flick=Math.max(0,Math.sin(t*1.93+seed+s*2))**12;
    ear.rotation.x=(hare?-.21:-.06)+(.19*Math.sin(t*.89+s)+.39*flick*Math.sin(t*25))*rest
      -(hare?1.12:.45)*(walk*(.65+.35*run)+gone)+.20*alert;
    ear.rotation.y=s*(.25*Math.sin(t*1.11+s+seed)+.45*animal.look)*rest;
    ear.rotation.z=s*(-.1-.13*Math.sin(.82*t+s+seed)*rest+.18*alert-.19*flick);
    j['eye'+s].scale.y=.055+.945*rest*curve(Math.abs(Math.sin(.91*t+seed))/.15);
  }
  for(const leg of rig.legs){
    const {rear,s,upper,lower,ankle,foot}=leg;
    if(hare){
      const phase=tau*(p+(rear?.08:-.145)+.018*s);
      const extend=Math.sin(phase)*walk;
      tree[upper].rotation.x=rear?.58*extend-.24*jump:-.7*extend;
      tree[lower].rotation.x=rear?-.91*extend+.44*jump:.58*extend+.41*jump;
      tree[ankle].rotation.x=rear?.56*extend:.51*jump;
      tree[foot].rotation.x=rear?-.23*extend:-.29*extend;
    }else{
      const cycle=(step+(rear?.26:0)+(s===1?.5:0)+4)%1;
      const swing=clamp((cycle-.58)/.42);
      const z=cycle<.58?.5-cycle/.58:cubic(swing)-.5;
      const gallop=tau*(step+(rear?.46:0)+s*.055);
      const travel=walk*((1-run)*z*.43+run*.315*Math.cos(gallop));
      const raise=walk*((1-run)*.075*Math.sin(swing*Math.PI)+run*(.105+.094*Math.sin(gallop)));
      plant(tree,leg,travel,raise,bob);
    }
    tree[upper].rotation.z=gone*s*.16;
    tree[upper].rotation.x+=gone*(rear?-.56:.49);
    tree[lower].rotation.x+=gone*(rear?.89:-1.3);
    tree[ankle].rotation.x+=gone*(rear?-.39:1.1);
  }
  mesh.position.set(animal.x,animal.ground,animal.z);
  mesh.rotation.y=animal.yaw;
  mesh.scale.setScalar(scale*(1-curve((down-35)/3)));
  const shadow=animal.shadow;
  shadow.position.set(animal.x,animal.ground+.014,animal.z);
  shadow.rotation.y=animal.yaw;
  shadow.scale.setScalar(mesh.scale.x*(1+gone*.22));
  shadow.material.uniforms.strength.value=(hare?.53:.4)*(1-lift*2.7);
}
