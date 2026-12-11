export const SURVIVAL_SPAWN=Object.freeze({x:0,z:-25.7,yaw:0,pitch:.10});
export const GHOUL_LIMIT=20;

export const SURVIVAL_KIT=Object.freeze({
  bow:Object.freeze([1,8]),rifle:Object.freeze([24,54]),shotgun:Object.freeze([4,13]),
  aug:Object.freeze([20,40]),pistol:Object.freeze([10,32]),archive:Object.freeze([1,7])
});

const tiers=[
  [5,'Erste Unruhe'],[8,'Sie werden schneller'],[11,'Schwere Schritte'],
  [14,'Der Garten kippt'],[17,'Keine Ruhe'],[20,'Die Nacht gehört ihnen']
];
const base={
  walker:{health:72,speed:1.55,damage:13,windup:.39,recover:1.06,scale:1},
  runner:{health:90,speed:2.79,damage:16,windup:.28,recover:.79,scale:.94},
  brute:{health:169,speed:1.68,damage:25,windup:.49,recover:1.23,scale:1.12}
};
export function survivalWave(level){
  const [total,title]=tiers[Math.min(tiers.length-1,Math.max(0,level-1))];
  return {total,title,breakTime:Math.max(8,13-Math.floor(level*.7))};
}
export function survivalEnemy(level,slot){
  const brute=level>=3&&(slot+2)%Math.max(4,8-level)===0;
  const runner=level>=2&&(slot+1)%Math.max(2,6-level)===0;
  const kind=brute?'brute':runner?'runner':'walker',b=base[kind],n=Math.min(9,level-1);
  return {kind,health:b.health+n*(kind==='brute'?10:6),speed:b.speed+n*.061,
    damage:b.damage+Math.min(7,Math.floor(n*1.1)),windup:b.windup,recover:b.recover,scale:b.scale};
}

const dropTable=[{pistol:6},{rifle:8},{bow:2},{shotgun:3},{pistol:4,archive:2},{rifle:6,aug:6}];
export const ghoulDrop=(wave,id)=>dropTable[(wave-1+id)%dropTable.length];
export const SUPPLY_CRATES=Object.freeze([
  {at:[-3.1,-28.1],ammo:{pistol:12,bow:4}},
  {at:[7.4,-39.2],ammo:{rifle:20,shotgun:5,aug:16}},
  {at:[-16.3,-51.8],ammo:{rifle:14,archive:4}},
]);
export const AMMO_LABELS={bow:'Bolzen',aug:'AUG A4',rifle:'Vesper',shotgun:'Schrot',pistol:'Pistole',archive:'Archivgewehr'};
