import { regions } from './regions.js';

const texts=[
  ['唐三彩鎮墓獸','https://www.dpm.org.cn/collection/sculpture/233434.html','故宮所藏唐三彩鎮墓獸有雙彎角、獠牙和雙翼，通身施綠、白、褐釉。原是護墓驅邪的守護者。'],
  ['沈既濟《任氏傳》','https://zh.wikisource.org/zh-hant/任氏傳','唐人沈既濟筆下的任氏是化身為人的狐。故事寫她的情義，並未給她安上九條尾巴。'],
  ['原創設定',null,'陰差與鬼門都尉是本作虛構的夜巡者。黑幞頭下的金瞳與裂紋，標誌著他們受妖氣侵蝕的程度。'],
  ['《情史類略》所錄龍女故事','https://zh.wikisource.org/zh-hant/情史類略/19','唐傳奇《柳毅傳》中的錢塘君現身時化為赤龍，紅鱗、火鬚，頸繫金鎖。這裡連到後世收錄的版本。']
];
const creatures=[
  ['夜巡陰差',6,2,'更鼓第三響，巡街的黑影一齊回頭。留意腳下紅圈，避過合圍再反擊。'],
  ['流火狐',7,1,'坊門閉後，細長的狐影從牆腳掠過。丹鳳門告急時，牠們會越過人群直奔城門。'],
  ['玄鬣獸',8,0,'鎮墓獸化作四足巨獸，頸鬣下金鈴作響。正面有護甲，重擊可破防。'],
  [regions[0].boss,0,0,'鬣毛化火，所過之處留下三道火陣。沿火陣之間的空隙逼近。'],
  [regions[1].boss,1,2,'西市銅錢串成一輪假月。別在同一處久留，錢雨會接連落下。'],
  [regions[2].boss,2,1,'九尾在簾影下分成妖兵，先清掉兩旁的幻影，再集中攻擊狐君。'],
  [regions[3].boss,3,3,'龍女循赤龍遺跡，借潮上岸，暗潮將至時，跳出水圈或閃到牠身後。'],
  [regions[4].boss,4,2,'都尉在丹鳳門前一聲令下，群妖應令而來。留下絕技，等牠號令援軍。'],
  [regions[5].boss,5,0,'日光照亮獸尊的霜白長鬣，天罰連環而至。每先鎮守一境，獸尊的體力便少一分。'],
  ['破門巨獸',9,0,'丹鳳門最後一波現身。額懸赤玉，雙角繫鈴，一擊削去 13% 耐久。牠低頭蓄力時，重擊可打斷攻門。']
];
export function bestiary(index,full=false){
  const [name,pic,ref,note]=creatures[index];
  const [title,url,text]=texts[ref];
  const source=url?'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+' ↗</a>':'';
  const portrait='<img alt="'+name+'" src="codex/'+(full?'figure':'beast')+pic+'.webp?v=3">';
  const view='<button class="view" data-view="'+index+'" data-full="'+Number(!full)+'">'+(full?'看臉部':'看全身')+'</button>';
  return '<div class="lore">'+portrait+'<div><h3>'+name+view+'</h3><small>遊戲改編</small><p>'+note+'</p><small>'+(url?'取材':title)+'</small><p class="note">'+text+'</p>'+source+'</div></div><div class="choices">'+creatures.map(([label],i)=>
    '<button class="'+(index===i?'selected':'')+'" data-book="'+i+'">'+label+'</button>').join('')+'</div>';
}
