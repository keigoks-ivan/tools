// 兵器: win with someone and that person's weapon grows. Five makes of each, no menu to read.
// The names are Tang ones: 百鍊 and 鑌鐵 steel, 金銀鈿裝 fittings, 角弓 for the composite bow.
const makes={
  橫刀:['軍用橫刀','百鍊橫刀','鑌鐵橫刀','金銀鈿裝刀','御賜寶刀'],
  陌刀:['軍用陌刀','百鍊陌刀','鑌鐵陌刀','鎏金陌刀','御賜陌刀'],
  長槍:['軍用長槍','百鍊長槍','鑌鐵長槍','鎏金長槍','御賜長槍'],
  雙刀:['軍用雙刀','百鍊雙刀','鑌鐵雙刀','鎏金雙刀','御賜雙刀'],
  弓:['長弓','角弓','漆角弓','鎏金角弓','御賜寶弓']
};
export const steps=[0,4,10,19,30];
export const says=['','打更痛','會發光，打更遠','重擊會噴火','重擊會落雷'];
const kind=name=>Object.keys(makes).find(k=>name.includes(k))||(/雙/.test(name)?'雙刀':/刀/.test(name)?'橫刀':/弓/.test(name)?'弓':'長槍');
export function weapon(points=0,name){
  let level=1;while(level<5&&points>=steps[level])level++;
  const list=makes[kind(name)],from=steps[level-1],to=steps[level];
  return {level,name:list[level-1],say:says[level-1],next:list[level]||'',left:level<5?to-points:0,part:level<5?(points-from)/(to-from):1};
}
// A loss still teaches the hand a little.
export const earned=(won,mark,hard)=>won?mark+1+(hard?2:0):1;
export const edge=level=>({power:1+.03*(level-1),reach:level>=3?1.06:1,level});
