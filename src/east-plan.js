// The new features share a single footprint with the walking surface,
// planting exclusions, baked turf and animal movement.
export const POND={x:56,z:-201,rx:10,rz:13,level:-.075};
export const ROTUNDA=[-6,-235],ROSES=[-36,-130];
export function shore(x,z){
  const u=(x-POND.x)/POND.rx,v=(z-POND.z)/POND.rz,a=Math.atan2(v,u);
  return Math.hypot(u,v)+.079*Math.sin(a*3+.4)+.062*Math.sin(a*5-1)+.035*Math.cos(8*a);
}
export function pondDepth(x,z){
  if(Math.abs(x-POND.x)>15||Math.abs(z-POND.z)>20)return 0;
  const t=Math.max(0,Math.min(1,(1.18-shore(x,z))/.58));
  return .49*t*t*(3-2*t);
}
export function eastFooting(x,z){
  if(x>=41.8&&x<=47.02&&Math.abs(z-POND.z)<=2.78)return 'wood';
  if((x-ROTUNDA[0])**2+(z-ROTUNDA[1])**2<=3.98**2)return 'stone';
}
export function eastReserve(x,z,pad=0){
  if(z> -94)return false;
  return Math.hypot(x-ROTUNDA[0],z-ROTUNDA[1])<4.32+pad||
    Math.abs(x-ROSES[0])<2.87+pad&&Math.abs(z-ROSES[1])<7.7+pad||
    Math.abs(x-44.3)<2.57+pad&&Math.abs(z+201)<2.86+pad||
    Math.abs(x-56)<15+pad&&Math.abs(z+201)<20+pad&&shore(x,z)<1.07+pad*.105;
}
export function eastPaths(add){
  add([[-39.2,-113.65],[-36.5,-120],[-36,-123.1],[-36,-130],[-36,-137],[-37.65,-144.77]],2.53,'trim');
  add([[-9,-214],[-7,-220],[-6,-229],[-6,-235],[-7,-241.6]],2.82,'compact');
  add([[-6,-235],[-1,-232],[5,-227],[11,-220.6],[18,-216]],1.77,'loose');
  add([[41.55,-187],[47.1,-181.5],[56,-181],[65.1,-185.7],[68.7,-197],[68.1,-207.7],
    [63,-216.7],[51,-220.6],[40,-220]],1.96,'trim');
  add([[40.8,-201],[43.5,-201]],2.25,'compact');
  add([[-29,-158],[-34,-166.4],[-34.36,-181.94]],1.75,'loose');
}
