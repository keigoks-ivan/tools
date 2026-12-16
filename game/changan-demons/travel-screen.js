import { inkMap, inkRoad } from './ink-map.js';
import { cities, roads, links, other, packs, peace } from './journey.js';
import { towns, gate, start, nearby, dist, guide, shrines, cordon } from './land.js';
import { silkSite, rumour } from './tale.js';
import { profile } from './growth.js';

// These silhouettes echo the travel models, with a separate banner for the player.
function townMark(id){
  const west=id==='dunhuang'||id==='liangzhou';
  const pagoda=(x,levels)=>Array.from({length:levels},(_,i)=>{
    const w=6-i*.5;
    return '<path transform="translate('+x+' '+(11-5*i)+')" d="M-3 0v-4L-'+w+' -5L0 -8L'+w+' -5L3 -4V0Z"/>';
  }).join('');
  const towers=id==='changan'?pagoda(-14,4)+pagoda(14,4):id==='luoyang'?pagoda(-14,5):
    id==='dunhuang'||id==='guangling'?pagoda(14,4):id==='chengdu'?pagoda(-14,3):'';
  const roof=west?'M-15 1v-8h4v3h4v-3h4v3h6v-3h4v3h4v-3h4v8Z':
    'M-13 0l6-4 7-2 7 2 6 4-4 1H-9ZM-9-6l9-5 9 5H-9Z';
  return `<svg viewBox="-23 -18 46 34" aria-hidden="true" fill="currentColor" stroke="#301f16" stroke-linejoin="round" stroke-width="1.12">
    ${towers}<path fill="#c78051" d="M-18 13V6h9V0H9v6h9v7H3v-3a3 3 0 0 0-6 0v3Z"/><path fill="#37534d" d="${roof}"/><path fill="none" stroke="#f3d699" stroke-width=".65" d="M-10-1H10M-6-7H6"/>
    <path fill="none" d="M-6 2v3M-2 2v3M2 2v3M6 2v3M-17 8h34"/>
  </svg>`;
}

const position=p=>'left:'+(400+p.x*2)/9+'%;top:'+(244+p.z*2)/5+'%';
const vistas={changan:'zhuque',luoyang:'luoyang',taiyuan:'taiyuan',liangzhou:'liangzhou',dunhuang:'dunhuang'};

function locationName(p){
  const site=nearby(p);
  if(site)return site.name;
  const town=towns.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b);
  const sector=Math.round(Math.atan2(p.z-town.z,p.x-town.x)*4/Math.PI);
  return town.name+'以'+['東','東南','南','西南','西','西北','北','東北'][(sector+8)%8]+' '+Math.round(dist(p,town))+' 步';
}

export function travelScreen(save,selected){
  const t=save.trip,p=start(t),hero=profile(save);
  const id=t.seal?'changan':selected||t.target||t.city;
  const goal=gate(id),known=t.visited.includes(id),arrival=t.seal==='approach';
  const nav=guide(p,goal,true),route=nav.path.slice(1).map((to,i)=>inkRoad(nav.path[i],to)).join(' ');
  const stops=nav.path.filter(s=>s.id&&dist(s,p)>1).map(s=>s.name);
  const roadsInk=roads.map(([a,b],i)=>'<path d="'+inkRoad(gate(a),gate(b))+'" stroke="'+(t.won[i]?'#10675a':'#71472c')+'"/>').join('');
  const citiesHtml=towns.map(c=>{
    const locked=t.seal&&c.id!=='changan';
    return '<button class="city-pin" style="'+position(c)+'" data-city="'+c.id+'" aria-pressed="'+(id===c.id)+'" '+
      (locked?'disabled title="平定長安七戰後開放"':'')+'>'+townMark(c.id)+'<span>'+c.name+'</span></button>';
  }).join('');
  const markers=shrines.filter(s=>!t.seal||dist(s,gate('changan'))<=cordon).map(s=>
    '<i class="temple" style="'+position(s)+'" title="'+s.name+'">'+(t.shrines.includes(s.i)?'◆':'◇')+'</i>').join('');
  const tale=silkSite(t),word=rumour(t);
  const calm=peace(t,id);
  return `<div class="atlas">
    <div class="atlas-head"><strong>大唐輿圖</strong><span>驛站 ${arrival?0:t.visited.length} / 8　古寺 ${t.shrines.length} / 3</span>
      <span>${hero.name}　Lv.${hero.level}</span></div>
    <div class="atlas-field">
      <div class="atlas-layer">
        <svg viewBox="0 0 900 500" preserveAspectRatio="none" aria-hidden="true">
          <g class="districts">
            <text x="149" y="30">河西</text><text x="340" y="94">關內</text><text x="692" y="177">河南</text>
            <text x="143" y="375">劍南</text><text x="681" y="396">江南</text><text x="866" y="237">東海</text>
          </g>
          <g class="map-title" transform="translate(744 22)">
            <rect width="45" height="156" fill="#f3deb2" stroke="#683c23" stroke-width="1.8"/>
            <rect x="4" y="4" width="37" height="148" fill="none" stroke="#683c23"/>
            <text x="22" y="10">大唐輿圖</text>
          </g>
          ${t.seal?'<circle cx="400" cy="244" r="'+cordon*2+'" fill="none" stroke="#8c3527" stroke-dasharray="4 6"/>':''}
          <g transform="translate(753 183) rotate(-4)" fill="#a43623">
            <rect width="27" height="27" rx="2"/>
            <rect x="2" y="2" width="23" height="23" fill="none" stroke="#efcd9a"/>
            <text x="3" y="21" fill="#f6deaf" font-family="Brush" font-size="21">唐</text>
          </g>
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <g opacity="${t.seal ? .5 : 1}" stroke-width="2.6" stroke-dasharray="5 4">${roadsInk}</g>
            <path d="${route}" stroke="#ffedbf" stroke-width="7"/>
            <path d="${route}" stroke="#b22214" stroke-width="4"/>
          </g>
        </svg>
        ${markers}${citiesHtml}
        ${tale?'<i class="atlas-tale" style="'+position(tale)+'" title="'+tale.name+'">急</i>':''}
        <div class="atlas-self" style="${position(p)}" aria-label="目前位置"><b>我</b></div>
      </div>
      <div class="north" aria-hidden="true">北</div>
      ${word?'<button class="atlas-word" data-city="'+word.town+'"><b>急報</b><span>'+word.text+'</span></button>':''}
    </div>
    <div class="atlas-tools">
      <button data-atlas="self" title="回到我"><b>◎</b> ${locationName(p)}　<span>回到我</span></button>
      <button data-atlas="out" aria-label="縮小">−</button><button data-atlas="all">全圖</button><button data-atlas="in" aria-label="放大">＋</button>
    </div>
    <aside aria-live="polite">
      <div class="atlas-vista" style="--scene:${vistas[id]?'url(views/'+vistas[id]+'.jpg)':'none'}">
        <small>${vistas[id]?'城戰':'驛站'}　│　${arrival?'前往城門':known?'已探訪':'未探訪'}</small>
        <strong>${goal.name}</strong>
      </div>
      <div class="atlas-details">
        <div class="atlas-distance">${t.target===id?'追蹤中':'路線預覽'} <b>${Math.ceil(nav.remaining)} 步</b></div>
        <p>${stops.length?'此處 › '+stops.join(' › '):'已在城門'}${t.target&&t.target!==id?' <br>追蹤中 · '+cities[t.target][0]:''}</p>
        <div class="atlas-peace">太平 ${calm}%　妖氣 ${100-calm}%</div>
        <div class="atlas-meter" style="--calm:${calm}%"></div>
        ${t.silk.step===3&&t.silk.helped?'<p>青絹結　商隊護衛同行</p>':''}
        ${t.seal?'<p>長安七戰　'+save.story+' / 7<br>京畿戒嚴，平定七戰後驛路重開。</p>':
          '<div class="atlas-roads">'+links(id).map(i=>'<div>'+roads[i][2]+'<span>'+(t.won[i]?'已平定':'Lv.'+roads[i][4])+'</span></div>').join('')+'</div>'}
      </div>
      <div class="atlas-actions"><button class="gold" data-track="${id}">指引方向</button>
      ${known&&!arrival?'<button data-jump="'+id+'">快速旅行</button>':''}</div>
    </aside>
    <div class="atlas-key">◇ 古寺　◆ 已訪　<span>━ 已平定</span>　<b>━ 預覽路線</b>　<i>首次太平 100% 獲 200 經驗</i></div>
  </div>`;
}

// Keep the viewport local to this menu. Previewing a city never moves the traveller.
export function bindAtlas(content,save,select,view={x:.5,y:.5,k:1}){
  const root=content.querySelector('.atlas'),field=root.querySelector('.atlas-field');
  const layer=field.firstElementChild;
  const sheet=inkMap();
  layer.prepend(sheet);
  // Show the destination on paper until its painted city scene loads.
  const vista=root.querySelector('.atlas-vista'),crop=document.createElement('canvas');
  const [,x,y]=cities[layer.querySelector('[aria-pressed=true]').dataset.city];
  crop.width=536;crop.height=300;
  crop.getContext('2d').drawImage(sheet,Math.max(0,x*2.4-268),y*2.4-150,536,300,0,0,536,300);
  vista.prepend(crop);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function paint(){
    const {k}=view;
    for(const axis of ['x','y'])view[axis]=k===1 ? .5 : clamp(view[axis],0,1);
    layer.style.transform='translate('+(50-view.x*k*100)+'%,'+(50-view.y*k*100)+'%) scale('+k+')';
    layer.style.setProperty('--inverse',1/k);
    root.querySelector('[data-atlas=out]').disabled=k===1;
    root.querySelector('[data-atlas=in]').disabled=k===4;
  }
  function zoom(k,x=.5,y=.5){
    const next=clamp(k,1,4);
    view.x+=(x-.5)*(1/view.k-1/next);
    view.y+=(y-.5)*(1/view.k-1/next);
    view.k=next;
    paint();
  }
  field.onfocusin=e=>{
    const town=gate(e.target.dataset.city);
    if(!town||view.k===1)return;
    const x=(400+town.x*2)/900,y=(244+town.z*2)/500;
    if(Math.max(Math.abs(view.x-x),Math.abs(view.y-y))*view.k>.45){
      view.x=x;view.y=y;paint();
    }
  };
  let drag;
  field.onpointerdown=e=>{
    if(e.isPrimary&&e.button===0)drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:view.x,cy:view.y};
  };
  field.onpointermove=e=>{
    if(e.pointerId!==drag?.id||view.k===1)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<5&&!field.hasPointerCapture(e.pointerId))return;
    field.setPointerCapture(e.pointerId);
    view.x=drag.cx-dx/field.clientWidth/view.k;
    view.y=drag.cy-dy/field.clientHeight/view.k;
    paint();
  };
  field.onpointerup=field.onpointercancel=()=>{drag=null};
  field.onwheel=e=>{
    e.preventDefault();
    const r=field.getBoundingClientRect();
    zoom(view.k*(e.deltaY<0?1.3:1/1.3),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
  };
  root.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    const {city,atlas:action}=b.dataset;
    if(city||action)e.stopPropagation();
    if(city){
      select();
      content.innerHTML=travelScreen(save,city);
      bindAtlas(content,save,select,view);
      content.querySelector('[data-city="'+city+'"]').focus({preventScroll:true});
    }else if(action==='self'){
      const p=start(save.trip);
      view.x=(400+p.x*2)/900;
      view.y=(244+p.z*2)/500;
      zoom(2.5);
    }else if(action)zoom(action==='all'?1:action==='in'?view.k*1.6:view.k/1.6);
  };
  paint();
}

export function encounterScreen(t){
  if(t.quest)return `<small>崤函古道　・　長安以東</small><h2>護住絹車</h2>
    <p>三批妖兵加一名首領，建議 Lv.2。妖兵靠近絹車會搬走絹貨，搬空即敗。</p>
    <button class="gold" data-trip="fight">迎戰</button><button data-trip="back">先離開</button>`;
  const i=t.pending,[a,b,name,boss,rank]=roads[i];
  return `<small>${cities[a][0]}　／　${cities[b][0]}　・　${name}</small>
    <h2>${boss}</h2><p>${packs[t.pack]}　建議 Lv.${rank}<br>擊退伏兵與首領，可得額外經驗 ${50+rank*25}。勝利後${t.field?'回到此處繼續行旅。':'抵達'+cities[other(t.city,i)][0]+'。'}</p>
    <button class="gold" data-trip="fight">迎戰</button><button data-trip="back">${t.field?'繞行':'撤回驛站'}</button>`;
}
