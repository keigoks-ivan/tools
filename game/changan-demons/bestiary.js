import { regions } from './regions.js';

const texts=[
  ['唐三彩鎮墓獸','https://www.dpm.org.cn/collection/sculpture/233434.html','故宮所藏唐三彩鎮墓獸有雙彎角、獠牙和雙翼，通身施綠、白、褐釉。原是護墓驅邪的守護者。'],
  ['沈既濟《任氏傳》','https://zh.wikisource.org/zh-hant/任氏傳','唐人沈既濟筆下的任氏是化身為人的狐。故事寫她的情義，並未給她安上九條尾巴。'],
  ['《補江總白猿傳》','https://zh.wikisource.org/zh-hant/補江總白猿傳','這篇唐人傳奇寫白猿化為白衣美髯男子，現出原形時目光如電。'],
  ['《情史類略》所錄龍女故事','https://zh.wikisource.org/zh-hant/情史類略/19','唐傳奇《柳毅傳》中的錢塘君現身時化為赤龍，紅鱗、火鬚，頸繫金鎖。這裡連到後世收錄的版本。']
];
const creatures=[
  ['三彩魘獸',6,0,'血月照亮窯火，護墓獸竟成群踏上御道。牠們會圍成半圈，等紅圈出現再閃避。'],
  ['赤尾狐',7,1,'坊門閉後，細長的狐影從牆腳掠過。見牠側跳，等牠落地再追擊。'],
  ['白猿衛',8,2,'白鬚如霜，隨妖王守旗。牠能擋下正面連擊，用重擊破防。'],
  [regions[0].boss,0,0,'鬣毛化火，所過之處留下三道火陣。沿火陣之間的空隙逼近。'],
  [regions[1].boss,1,0,'西市銅錢串成一輪假月。別在同一處久留，錢雨會接連落下。'],
  [regions[2].boss,2,1,'九尾在燈影下分成妖兵，先清掉兩旁的幻影，再集中攻擊狐君。'],
  [regions[3].boss,3,3,'曲江池底的赤龍借潮上岸，暗潮將至時，跳出水圈或閃到牠身後。'],
  [regions[4].boss,4,2,'丹鳳門前一聲猿嘯，群妖應令而來。留下絕技，等牠號令援軍。'],
  [regions[5].boss,5,0,'血月喚醒獸尊額間第三眼，天罰連環而至。每先鎮守一境，獸尊的體力便少一分。']
];
export function bestiary(index){
  const [name,pic,ref,note]=creatures[index];
  const [title,url,text]=texts[ref];
  return '<div class="lore"><img alt="'+name+'" src="codex/beast'+pic+'.webp"><div><h3>'+name+'</h3><small>遊戲改編</small><p>'+note+'</p><small>取材</small><p class="note">'+text+'</p><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+' ↗</a></div></div><div class="choices">'+creatures.map(([label],i)=>
    '<button class="'+(index===i?'selected':'')+'" data-book="'+i+'">'+label+'</button>').join('')+'</div>';
}
