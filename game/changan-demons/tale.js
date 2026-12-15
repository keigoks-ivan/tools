// A chain met on the open road, kept apart from the campaign. Nothing here is on a
// clock, and walking past the smoke is never counted as a choice.
// step: 0 raided on the road, 1 cloth carried to a camp, 2 reunion at Xiangyang, 3 done.
import { along, tracks, camps, gate } from './land.js';
import { grant } from './growth.js';

const raid=along(tracks[0],.4);
export const convoy={x:raid.x,z:raid.z-2.8,name:'遇襲商隊',type:'tale'};
// The cloth is taken to the fox-fire camp on the road to Xiangyang.
export const den=camps[4];
const inn=gate('xiangyang');
const places=[convoy,{x:den.x,z:den.z,name:'絹貨下落',type:'tale'},{x:inn.x,z:inn.z,name:'絹商歇腳處',type:'tale'}];

// Where the lead camel stands. The two behind it trail off to the east.
export const herd={x:convoy.x-2.4,z:convoy.z-1,length:9};

export const silkSite=t=>t.seal?null:places[t.silk.step]||null;

// What the atlas says, and the town whose road passes the place.
export function rumour(t){
  if(t.seal||t.silk.step>2)return null;
  return [
    {text:'長安以東有煙，商隊遇襲',town:'luoyang'},
    {text:'絹貨在武關道「'+den.name+'」',town:'xiangyang'},
    {text:'絹商在襄陽驛等你',town:'xiangyang'}
  ][t.silk.step];
}

export function rescue(t,p){
  if(t.seal||t.silk.step||t.pending!==null)return false;
  Object.assign(t,{pending:0,field:true,quest:true,pack:1,pos:{...p}});
  return true;
}

export function passBy(t){
  if(t.seal||t.silk.step)return false;
  t.silk={step:1,helped:false};
  t.target='xiangyang';
  return true;
}

// Called once when a road battle is won.
export function silkWon(t,road,quest){
  const s=t.silk;
  if(quest&&s.step===0)t.silk={step:1,helped:true};
  else if(!quest&&s.step===1&&road===den.i)s.step=2;
  else return false;
  t.target='xiangyang';
  return true;
}

export function reunite(save){
  const s=save.trip.silk;
  if(save.trip.city!=='xiangyang'||s.step!==2)return 0;
  s.step=3;
  return grant(save,250);
}

// Rescued guards ride along to the camp, and on every road after the reunion.
export const escorted=t=>!t.quest&&t.silk.helped&&(t.silk.step===3||t.silk.step===1&&t.pending===den.i);

const option=(key,title,note,gold)=>'<button'+(gold?' class="gold"':'')+' data-tale="'+key+'">'+title+(note?'<span>'+note+'</span>':'')+'</button>';

export function taleScreen(t){
  if(t.silk.step===2)return (t.silk.helped?
    '<p>絹商杜三娘數完貨，把最上面那匹青絹裁成兩半，一半繫在你的馬鞍上。「商隊的人認得這個結。往後走驛路，他們會跟著你。」</p>':
    '<p>驛站裡只有車夫一個人。他把絹一匹一匹摸過去。「三娘那天叫我先跑。貨回來了，她還沒有。」他把酬勞放在桌上，沒有抬頭。</p>')+
    '<p class="note">'+(t.silk.helped?'經驗 +250。之後每一場驛路戰，都有兩名商隊護衛同行。':'經驗 +250。')+'</p>'+
    '<div class="choices">'+option('thanks','收下','',true)+'</div>';
  return '<p>三匹駱駝擠在路邊，一輛絹車翻了。妖兵正把絹往外搬。絹商杜三娘抱著帳本，站在車前不肯走。</p>'+
    '<div class="choices tale">'+option('help','護住絹車','擋下三批妖兵　建議 Lv.2<br>救下商隊，護衛之後會幫你',true)+
    option('skip','先趕路','絹貨會被搬去武關道，日後仍可討回<br>不會有護衛同行')+'</div>'+
    '<p class="note">還沒想好可以先關掉，商隊會在這裡等。</p>';
}

export function taleReport(a){
  if(a.tale==='raid')return '最後一隻妖兵丟下絹匹跑了。杜三娘翻開帳本，少了十二匹。「往武關道搬的。我叫兩個護衛跟你去。」';
  if(a.tale==='den')return '十二匹絹都在，用青繩捆著，繩結打得很整齊。襄陽驛有人在等這批貨。';
}
