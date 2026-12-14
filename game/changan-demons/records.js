import { saveKey, readSave } from './regions.js';
import { profile, stats } from './growth.js';
import { cities, roads } from './journey.js';
import { chapters } from './campaign.js';

const slot=i=>saveKey+'-slot-'+i;
export function record(storage,i,save){
  storage.setItem(slot(i),JSON.stringify({date:Date.now(),save}));
}
export function loadRecord(storage,i){
  try{
    const data=JSON.parse(storage.getItem(slot(i)));
    if(data?.save&&Number.isFinite(data.date)){
      return {date:new Date(data.date).toLocaleString('zh-TW'),save:readSave({getItem:()=>JSON.stringify(data.save)})};
    }
  }catch{}
}
export function checkpoint(b){
  if(!b?.chapter||b.state!=='play')return;
  const id=b.chapter.id;
  if(b.area.defense){
    if(!b.save.checkpoint||b.save.checkpoint.id!==id||b.save.checkpoint.wave!==b.waveIndex)
      b.save.checkpoint={id,wave:b.waveIndex,gate:b.gate};
  }else b.save.checkpoint={id,flags:b.posts.map(f=>f.taken),index:b.orderIndex,support:b.support||null};
}
function summary(s){
  const p=profile(s),t=s.trip,c=s.checkpoint;
  const road=t.pending===null?'':'・'+roads[t.pending][2]+'遇襲';
  const at=c?'　'+chapters.find(ch=>ch.id===c.id).title+(c.wave?' 第'+c.wave+'波':' 軍令 '+c.index):'';
  return '<b>'+cities[t.city][0]+road+'　'+p.name+' Lv.'+p.level+'</b><br>戰役 '+s.story+' / 7　擊破 '+s.kills+at+(s.east.step?'　東都 '+s.east.step+'/9':'');
}
export function records(storage,save,message){
  const c=save.checkpoint;
  return '<p>'+summary(save)+'</p><div class="choices">'+
    (c?'<button data-continue>接續戰役存檔</button>':'')+
    '<button data-link="journey">繼續行旅</button><button data-link="close">返回</button></div>'+
    '<p class="note" role="status">'+(message||stats(profile(save)))+'</p>'+
    [1,2,3].map(i=>{
      const r=loadRecord(storage,i);
      return '<div class="record"><strong>卷 '+i+'</strong><div>'+(r?summary(r.save)+'<br><time>'+r.date+'</time>':'空白存檔')+'</div>'+
        '<button data-write="'+i+'">'+(r?'覆寫':'存檔')+'</button>'+(r?'<button data-read="'+i+'">讀檔</button>':'')+'</div>';
    }).join('')+
    '<p class="note">自動與手動存檔只存於此瀏覽器。戰役從已收復的旗陣、已完成的軍令或當波開頭繼續。行旅保留位置與坐騎狀態，驛路遇敵可重戰，自由討伐、單場守城與千人斬只保留成長和紀錄。</p>';
}
