// Points are in the original city models' local metres. No mission order is imposed.
export const regions = [
  {id:'zhuque', name:'朱雀大街', boss:'朱鬣鎮獸', color:0xff653a, tale:'妖獸踏破南北御道，奪回街心兩面軍旗。', start:[-56,19], flags:[[-56,10],[14,-12]], throne:[1,23], relic:[57,35], count:28, hazard:'火陣'},
  {id:'market', name:'西市', boss:'百相市鬼', color:0xf79f42, tale:'市鬼在十字街設伏，翻上鋪頂可避開伏兵。', start:[0,32], flags:[[0,21],[26,0]], throne:[0,-12], relic:[-36,0], count:17, hazard:'錢雨'},
  {id:'pingkang', name:'平康坊', boss:'九尾狐君', color:0xf978c6, tale:'簾後幻音不絕，當心妖影分身夾擊。', start:[0,12], flags:[[-6,4],[6,-4]], throne:[0,0], relic:[-10,-6], count:10, hazard:'幻影'},
  {id:'qujiang', name:'曲江池', boss:'曲江龍女', color:0x59ddff, tale:'沿岸破除兩處水陣，提防從腳下湧起的暗潮。', start:[-16,10], flags:[[-9,8],[12,7]], throne:[1,7], relic:[21,11], count:15, hazard:'暗潮'},
  {id:'daming', name:'丹鳳門', boss:'鬼門都尉', color:0xffaf66, tale:'守軍被妖氣侵蝕，重擊破開盾陣，為援軍開路。', start:[0,33], flags:[[0,23],[-27,-5]], throne:[0,-22], relic:[37,-6], count:26, hazard:'軍令'},
  {id:'hanyuan', name:'含元殿', boss:'蝕日獸尊', color:0xbb80ff, tale:'血月懸於龍尾道。每多收復一境，獸尊的妖力便減一分。', start:[0,72], flags:[[-8,61],[44,23]], throne:[45,-23], relic:[-45,16], count:30, hazard:'天罰'}
];
export const styles=['本色','玄金夜行','朱霞戰袍','月白流雲'];
export const saveKey='changan-demons-v1';
export function readSave(storage){
  let raw;
  try{raw=JSON.parse(storage.getItem(saveKey))}catch{}
  const valid=id=>regions.some(r=>r.id===id);
  const list=value=>Array.isArray(value)?[...new Set(value.filter(valid))]:[];
  return {follow:raw?.follow!==false,hero:['violet','azure','amber','jade'].includes(raw?.hero)?raw.hero:'violet',
    outfits:Object.fromEntries(['violet','azure','amber','jade'].map(k=>[k,[1,2,3].includes(raw?.outfits?.[k])?raw.outfits[k]:0])),
    place:valid(raw?.place)?raw.place:regions[0].id, cleared:list(raw?.cleared), relics:list(raw?.relics),
    rushTime:Number.isFinite(raw?.rushTime)&&raw.rushTime>0?raw.rushTime:0,
    siegeBest:Number.isInteger(raw?.siegeBest)&&raw.siegeBest>=0&&raw.siegeBest<=100?raw.siegeBest:0,
    kills:Number.isSafeInteger(raw?.kills)&&raw.kills>0?raw.kills:0, secret:raw?.secret===true};
}
