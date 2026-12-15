// A travel graph, not a scale reconstruction. Positions are in scroll units.
export const cities={
  dunhuang:['敦煌',82,112],liangzhou:['涼州',246,169],taiyuan:['太原',533,111],
  changan:['長安',400,244],luoyang:['洛陽',566,237],guangling:['廣陵',800,336],
  chengdu:['成都',294,402],xiangyang:['襄陽',554,354]
};
export const roads=[
  ['changan','luoyang','崤函古道','驛火引魂',1,'forest'],
  ['changan','taiyuan','河東道','夜渡陰兵',3,'pass'],
  ['changan','liangzhou','隴右道','赤沙妖陣',4,'sand'],
  ['changan','chengdu','蜀道','劍門山魈',5,'pass'],
  ['changan','xiangyang','武關道','林間狐火',2,'forest'],
  ['luoyang','taiyuan','太行道','霧隱山君',4,'pass'],
  ['luoyang','guangling','汴水道','漕糧失蹤',6,'forest'],
  ['luoyang','xiangyang','南陽道','荒驛鬼哭',3,'forest'],
  ['liangzhou','dunhuang','河西走廊','沙海蜃影',8,'sand'],
  ['xiangyang','guangling','江淮道','百鬼逐舟',7,'forest'],
  ['chengdu','xiangyang','巴山道','空谷鳴兵',6,'pass']
];
export const links=city=>roads.flatMap(([a,b],i)=>a===city||b===city?[i]:[]);
export const other=(city,i)=>roads[i][0]===city?roads[i][1]:roads[i][0];
export function openingTrip(){
  return journey({seal:'approach',target:'changan'});
}
export function journey(raw){
  const city=Object.hasOwn(cities,raw?.city)&&typeof raw.city==='string'?raw.city:'changan';
  const won=roads.map((_,i)=>Number.isSafeInteger(raw?.won?.[i])&&raw.won[i]>0?raw.won[i]:0);
  const field=raw?.field===true&&Number.isInteger(raw.pending)&&!!roads[raw.pending];
  const pending=field||links(city).includes(raw?.pending)?raw.pending:null;
  const known=Array.isArray(raw?.visited)?raw.visited.filter(id=>typeof id==='string'&&Object.hasOwn(cities,id)):[];
  // Older victories ended at the opposite gate. New field victories stay on site.
  if(!Array.isArray(raw?.visited))won.forEach((n,i)=>{if(n)known.push(...roads[i].slice(0,2))});
  const visited=[...new Set(['changan',city,...known])];
  const pos=raw?.pos;
  // Only new campaigns have a cordon. Older travellers retain their routes.
  const seal=city==='changan'&&['approach','capital'].includes(raw?.seal)?raw.seal:null;
  const told=raw?.silk,step=[1,2,3].includes(told?.step)?told.step:0;
  const silk={step,helped:step>0&&told.helped===true};
  return {city,won,pending,field,visited,seal,silk,quest:raw?.quest===true&&field&&pending===0&&!step&&!seal,pack:pending!==null&&[0,1,2].includes(raw.pack)?raw.pack:0,
    pos:Number.isFinite(pos?.x)&&Number.isFinite(pos.z)?{x:pos.x,z:pos.z}:null,
    mounted:raw?.mounted===true,target:seal?(seal==='approach'||raw.target==='changan'?'changan':null):typeof raw?.target==='string'&&Object.hasOwn(cities,raw.target)?raw.target:null,
    shrines:Array.isArray(raw?.shrines)?[...new Set(raw.shrines.filter(n=>[0,1,2].includes(n)))]:[]};
}

export const packs=['百鬼伏道','疾妖奔襲','妖將列陣'];
export function depart(trip,i,random=Math.random,patrol=false){
  if(trip.seal||trip.pending!==null||!links(trip.city).includes(i))return;
  // Always meet the local host on first passage. A pacified road can reopen.
  if(!patrol&&trip.won[i]&&random()<.45)visit(trip,other(trip.city,i));
  else{
    trip.pending=i;
    trip.pack=Math.floor(random()*packs.length);
  }
}
export function arrive(trip,i){
  if(trip.pending!==i||!Number.isInteger(i)||!roads[i]||(!trip.field&&!links(trip.city).includes(i)))return;
  if(!trip.quest)trip.won[i]++;
  if(!trip.field)visit(trip,other(trip.city,i));
  trip.pending=null;
  trip.field=trip.quest=false;
}

// Turning back from an encounter leaves the road, and any story on it, as it was.
export function withdraw(t){
  t.pending=null;
  t.field=t.quest=false;
}

export function visit(t,id){
  if(!t.visited.includes(id))t.visited.push(id);
  t.city=id;
  if(t.target===id)t.target=null;
  t.pos=null;
}

export function relocate(t,id){
  if(t.seal&&(t.seal==='approach'||id!=='changan'))return false;
  if(t.pending!==null||!t.visited.includes(id))return false;
  visit(t,id);
  return true;
}

export function peace(t,id){
  const local=links(id);
  return Math.round(100*local.filter(i=>t.won[i]).length/local.length);
}
