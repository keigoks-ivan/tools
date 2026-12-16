import { DEFAULT_SETTINGS } from '../3d-next/audio.js?v=20261214b';
import { score } from './score/tracks.js?v=8';

export function soundMenu(content,audio,places,current){
  const list=[{id:'title',name:'序曲'},{id:'roam',name:'大地圖'},...places,{id:'lord',name:'坊中魔王'},{id:'throne',name:'城主與獸尊'}];
  const slider=(key,name)=>'<label class="level">'+name+
    '<input aria-label="'+name+'" type="range" min="0" max="100" step="1" id="'+key+'">'+
    '<output for="'+key+'"></output></label>';
  content.innerHTML='<div class="mixer">'+slider('music','音樂')+slider('sfx','音效')+
    '<div class="choices"><button id="listen">試聽音效</button><button id="silence"></button>'+
    '<button id="defaults">恢復預設</button></div></div>'+
    '<label class="audition">試聽配樂<select id="songs">'+list.map(p=>
      '<option value="'+p.id+'">'+p.name+'　・　'+score[p.id].title+'</option>').join('')+
    '</select></label><p class="note">音量調整立即生效。離開試聽後會回到'+
    (current==='title'?'封面':'戰場')+'配樂。</p><details class="credits"><summary>配樂與音效作者</summary><ul>'+
    [...new Map(Object.values(score).filter(t=>t.work).map(t=>[t.work,t])).values()].map(t=>
      '<li><a href="'+t.page+'" target="_blank" rel="noopener">'+t.work+'</a>　'+t.by+'　'+t.licence+'　經剪輯</li>').join('')+
    '</ul><p>音效採用 CC0 錄音，來自 OpenGameArt、Kenney、Freesound 與 Versilian Studios 的作者。</p></details><button class="gold" data-link="close">完成</button>';

  const get=id=>content.querySelector('#'+id);
  const songs=get('songs'),mute=get('silence'),listen=get('listen');
  songs.value=current;
  songs.onchange=()=>audio.playMusic(songs.value,{fadeIn:.38});
  function refresh(){
    const state=audio.state();
    for(const id of ['music','sfx']){
      const input=get(id),value=Math.round(100*state[id]);
      input.value=value;
      input.nextElementSibling.value=value+'%';
    }
    mute.textContent=state.muted?'解除靜音':'全部靜音';
    mute.setAttribute('aria-pressed',String(state.muted));
    listen.disabled=state.muted||state.sfx===0;
  }
  async function preview(){
    if(await audio.unlock()&&listen.isConnected)audio.play('hit_finisher',{gain:.67});
  }
  for(const id of ['music','sfx']){
    get(id).oninput=e=>{
      audio.setVolume({[id]:e.target.valueAsNumber/100});
      refresh();
    };
  }
  get('sfx').onchange=preview;
  listen.onclick=preview;
  mute.onclick=()=>{
    audio.toggleMuted();
    if(!audio.state().muted)audio.unlock();
    refresh();
  };
  get('defaults').onclick=()=>{
    audio.setVolume(DEFAULT_SETTINGS);
    if(audio.state().muted){audio.setMuted(false);audio.unlock()}
    refresh();
  };
  refresh();
}
