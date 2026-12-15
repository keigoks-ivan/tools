import { roster } from './roster.js';
import { profile, stats } from './growth.js';
import { formPicker } from './forms.js';

// Chapters use the linear campaign cursor. Provincial orders are checkpoints,
// so only a recorded victory opens the roster for a city.
export function requiredHero(save,stage){
  if(!stage.lead)return null;
  const cleared=stage.record?save[stage.record].wins>0:save.story>stage.index;
  return cleared?null:stage.lead;
}

export function commander(save,stage,review=false){
  const fixed=requiredHero(save,stage),id=fixed||save.hero;
  const select=!fixed&&!review;
  const options=select?'<select data-deploy="'+stage.id+'" aria-label="選擇出戰武將">'+
    Object.values(roster).map(h=>'<option value="'+h.id+'" '+(id===h.id?'selected':'')+'>'+h.name+'　Lv.'+profile(save,h.id).level+'</option>').join('')+'</select>':'';
  return '<div class="commander" data-cast="'+id+'"><span>'+(fixed?'首通限定':select?'自由選將 ▾':'出戰武將')+
    '<b>'+roster[id].name+'</b></span>'+options+'</div>';
}

export function readiness(save,stage,id=requiredHero(save,stage)||save.hero){
  const p=profile(save,id);
  return stats(p)+(p.level<stage.rank?'<br>目前低於建議等級，可讓'+p.name+'在驛路討伐妖軍練等。':'');
}

export function cityRoster(save,stage){
  return commander(save,stage)+(requiredHero(save,stage)?'<small>平定本城後，重戰可自由選將。</small>':'')+
    '<div data-readiness>'+readiness(save,stage)+'</div>'+formPicker(save,requiredHero(save,stage)||save.hero,profile(save,requiredHero(save,stage)||save.hero).level);
}
