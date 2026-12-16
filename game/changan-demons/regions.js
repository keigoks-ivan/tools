import { journey } from './journey.js';
import { restoreXP } from './growth.js';
import { readForms } from './forms.js';

// Points are in the original city models' local metres. No mission order is imposed.
export const regions = [
  {id:'zhuque', name:'朱雀大街', boss:'朱鬣鎮獸', color:0xff653a, incident:'橋頭的車停了，啄食的鳥群忽然騰空。', tale:'槐蔭下，送貨的車停在橋頭。循著御道上的車轍，找出兩處妖陣。', start:[-56.8,19], flags:[[-59,9],[14,-12]], throne:[1,23], relic:[57,35], count:28, hazard:'火陣'},
  {id:'market', name:'西市', boss:'百相市鬼', color:0xf79f42, incident:'布帛才剛上架，櫃上的錢便一枚枚滾向街心。', tale:'西市開市，銅錢沿著街溝滾向十字街。當心市鬼設伏，可翻上鋪頂避開。', start:[2,32], flags:[[0,21],[26,0]], throne:[0,-12], relic:[-36,0], count:17, hazard:'錢雨'},
  {id:'pingkang', name:'平康坊', boss:'九尾狐君', color:0xf978c6, incident:'院裡的琴無人撫弄，簾後卻傳來一聲弦響。', tale:'帷簾低垂，院中琴弦自鳴。當心廊下的狐影夾擊。', start:[-.8,12], flags:[[.65,2],[6,-4]], throne:[0,0], relic:[-10,-6], count:10, hazard:'幻影'},
  {id:'qujiang', name:'曲江池', boss:'曲江龍女', color:0x59ddff, incident:'遊船繫在柳下，水面卻泛起一道逆流。', tale:'曲江春遊，舟邊忽起暗潮。沿岸破除兩處水陣，留意腳下的水圈。', start:[-14,10], flags:[[-11.4,4],[12,7]], throne:[1,7], relic:[21,11], count:15, hazard:'暗潮'},
  {id:'daming', name:'丹鳳門', boss:'鬼門都尉', color:0xffaf66, incident:'宮門前正值交班，車馬停了，腳步聲還在。', tale:'丹鳳門外，換班的守軍被妖氣侵蝕。重擊破開盾陣，為援軍開路。', start:[0,33], flags:[[0,23],[-27,-5]], throne:[0,-22], relic:[37,-6], count:26, hazard:'軍令'},
  {id:'hanyuan', name:'含元殿', boss:'蝕日獸尊', color:0xbb80ff, incident:'朝班已散，龍尾道上又傳來整齊的足音。', tale:'散朝後，獸尊踏上龍尾道。每多收復一境，獸尊的妖力便減一分。', start:[-4,77], flags:[[-3.8,61],[44,23]], throne:[45,-23], relic:[-45,16], count:30, hazard:'天罰'}
];
export const styles=['本色','玄金夜行','朱霞戰袍','月白流雲'];
export const saveKey='changan-demons-v1';
export function readSave(storage){
  let raw;
  try{raw=JSON.parse(storage.getItem(saveKey))}catch{}
  const valid=id=>regions.some(r=>r.id===id);
  const list=value=>Array.isArray(value)?[...new Set(value.filter(valid))]:[];
  const c=raw?.checkpoint;
  const order=['market','zhuque','pingkang','qujiang','daming','siege','hanyuan'];
  let checkpoint=null;
  if(c&&order.includes(c.id)&&order.indexOf(c.id)<=(raw.story||0)){
    if(c.id==='siege'){
      if(Number.isInteger(c.wave)&&c.wave>=1&&c.wave<=6&&Number.isInteger(c.gate)&&c.gate>0&&c.gate<=100)
        checkpoint={id:c.id,gate:c.gate,wave:c.wave};
    }else if(Array.isArray(c.flags)&&c.flags.length===2&&Number.isInteger(c.index)&&c.index>=0&&c.index<=5){
      const flags=c.flags.map(f=>f===true);
      if(!c.index||flags.every(Boolean)&&['hunt','hold'].includes(c.support))
        checkpoint={id:c.id,index:c.index,flags,support:c.index?c.support:null};
      if(checkpoint&&['market','zhuque','pingkang','qujiang','daming','hanyuan'].includes(c.id)&&!c.index&&c.choosing===true)checkpoint.choosing=true;
      if(checkpoint?.support==='hold'&&c.id==='pingkang'&&Number.isInteger(c.strings)&&c.strings>=1&&c.strings<=7)checkpoint.strings=c.strings;
    }
  }
  function province(record,count){
    const step=Number.isInteger(record?.step)&&record.step>=1&&record.step<=count&&['hold','hunt'].includes(record.support)?record.step:0;
    return {step,support:step?record.support:null,wins:Number.isSafeInteger(record?.wins)&&record.wins>0?record.wins:0};
  }
  // The three capitals also remember each act's choice and how many people were saved.
  function acts(record,most,last=9){
    const base=province(record,9),count=Math.floor((last===8&&base.step===8?base.step=9:base.step)/3);
    const picks=(Array.isArray(record?.picks)?record.picks:[]).slice(0,count);
    const saved=Number.isInteger(record?.saved)&&record.saved>0&&record.saved<=most?record.saved:0;
    return {...base,picks:picks.every(p=>['hold','hunt'].includes(p))?picks:[],saved:count>1?saved:0};
  }
  return {sand:acts(raw?.sand,3),hexi:acts(raw?.hexi,5,8),north:acts(raw?.north,4,8),started:raw?.started===true,onRoad:raw?.onRoad===true,east:acts(raw?.east,2),checkpoint,trip:journey(raw?.trip),follow:raw?.follow!==false,wide:raw?.wide!==false,hero:['violet','azure','amber','jade'].includes(raw?.hero)?raw.hero:'violet',
    xpVersion:2,forms:readForms(raw?.forms),
    xp:Object.fromEntries(['violet','azure','amber','jade'].map(k=>[k,restoreXP(raw?.xp?.[k],raw?.xpVersion)])),
    outfits:Object.fromEntries(['violet','azure','amber','jade'].map(k=>[k,[1,2,3].includes(raw?.outfits?.[k])?raw.outfits[k]:0])),
    place:valid(raw?.place)?raw.place:regions[0].id, cleared:list(raw?.cleared), relics:list(raw?.relics),
    story:Number.isInteger(raw?.story)&&raw.story>=0&&raw.story<=regions.length+1?raw.story:0,
    reinforcement:raw?.reinforcement==='intercept'?'intercept':'repair',
    marks:Object.fromEntries([...order,'luoyang','taiyuan','liangzhou','dunhuang','thousand'].flatMap(k=>[0,1,2,3].includes(raw?.marks?.[k])?[[k,raw.marks[k]]]:[])),
    rushTime:Number.isFinite(raw?.rushTime)&&raw.rushTime>0?raw.rushTime:0,
    siegeBest:Number.isInteger(raw?.siegeBest)&&raw.siegeBest>=0&&raw.siegeBest<=100?raw.siegeBest:0,
    kills:Number.isSafeInteger(raw?.kills)&&raw.kills>0?raw.kills:0, secret:raw?.secret===true};
}
