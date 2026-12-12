// The elbow and cuff remain the two link endpoints of the existing first-person rig.
export function tailoredSleeve(T){
  const sections=44,rings=56,profile=[],tint=[];
  for(let i=0;i<=rings;i++){
    const t=i/rings,hem=T.MathUtils.smoothstep(t,.70,.97);
    const radius=(.458+.062*Math.sin(t*Math.PI)-.129*hem)*T.MathUtils.smoothstep(t,0,.15);
    profile.push(new T.Vector2(radius,t*2-1));
  }
  profile.push(new T.Vector2(.29,1.008),new T.Vector2(.16,1.01),new T.Vector2(0,1.01));
  const g=new T.LatheGeometry(profile,sections),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=Math.min(1,(p.getY(i)+1)*.5),a=Math.floor(i/profile.length)*Math.PI*2/sections;
    const seam=Math.exp(-((Math.sin(a+.44))**2)*170);
    const ripple=Math.sin(49*t+2.6*Math.sin(a+.7)+.62*Math.cos(3*a-t*7));
    const creases=.28+.64*Math.exp(-((t-.76)**2)/.027)+.55*Math.exp(-((t-.22)**2)/.021);
    const ridge=creases*(.064*ripple+.028*Math.sin(88*t+2*Math.cos(a*2))-.03*ripple*ripple);
    const scale=1+ridge+.018*Math.sin(5*a+4*t)-.027*seam;
    const shade=(.94+.14*ripple*creases-.16*seam)*(1-.23*T.MathUtils.smoothstep(t,.83,1));
    tint.push(shade,shade,shade);
    p.setXYZ(i,p.getX(i)*scale+.035*Math.sin(t*Math.PI),p.getY(i),p.getZ(i)*scale);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.computeVertexNormals();
  return g;
}

export function tailoredCuff(T){
  const curve=[[.434,-.5],[.49,-.48],[.52,-.411],[.52,-.373],[.492,-.348]];
  for(let i=0;i<8;i++){
    const y=-.334+i*.084;
    curve.push([.495,y],[.506,y+.027],[.505,y+.057]);
  }
  curve.push([.492,.345],[.521,.39],[.519,.448],[.496,.49],[.405,.49],[.37,.42],[.37,-.42],[.434,-.5]);
  return new T.LatheGeometry(curve.map(([r,y])=>new T.Vector2(r,y)),40);
}
