import { cities, roads, links, other, packs, peace } from './journey.js';
import { profile, stats } from './growth.js';

function scroll(trip,selected){
  const {city,won,pos}=trip;
  const paths=roads.map(([a,b],i)=>{
    const [,x,y]=cities[a],[,u,v]=cities[b],lit=links(city).includes(i);
    const line='M'+x+' '+y+'L'+u+' '+v;
    const chosen=a===selected||b===selected;
    const ink=chosen?'#ffe788':won[i]?'#75dbb7':lit?'#ffa073':'#be9967';
    return '<g opacity="'+(trip.seal?(lit?.52:.12):lit||won[i]?1:.54)+'"><path d="'+line+'" stroke="#151415" stroke-width="7"/>'+
      '<path d="'+line+'" stroke="'+ink+'" stroke-width="'+(chosen?4:2.5)+'" stroke-dasharray="'+(won[i]?'none':'7 5')+'"/>'+
      (lit&&!won[i]?'<path transform="translate('+(x+u)/2+' '+(y+v)/2+')" d="M0 -10L9 0L0 10L-9 0Z" fill="#ab392a" stroke="#ffd799" stroke-width="2"/>':'')+'</g>';
  }).join('');
  const nodes=Object.entries(cities).map(([id,[name,x,y]])=>{
    const locked=trip.seal&&id!=='changan';
    return '<button '+(locked?'disabled title="長安卷後開放"':'')+' aria-pressed="'+(selected===id)+'" class="town '+(city===id?'here':id===selected?'chosen':'')+'" style="left:'+x/9+'%;top:'+y/5+'%" data-city="'+id+'"><i></i>'+name+'</button>';
  }).join('');
  const [,x,y]=cities[city];
  const dx=pos?pos.x*2+400-x:0,dy=pos?pos.z*2+244-y:0;
  return `<div class="scroll"><svg viewBox="0 0 900 500" aria-hidden="true">
    <g fill="#ffe6ab" font-size="17" letter-spacing="8" opacity=".78"><text x="125" y="68">河西</text><text x="357" y="167">關內</text><text x="650" y="234">河南</text><text x="171" y="425">劍南</text><text x="652" y="470">江南</text></g>
    ${paths}
    <g class="traveller" style="--x:${dx}px;--y:${dy}px"><g transform="translate(${x} ${y})">
      <circle r="19" fill="#febb5930" stroke="#f5d186"/><circle r="8" fill="#fff7ba" stroke="#ffc466" stroke-width="4"/>
      <path d="M0 0V-45L34 -40L26 -32L34 -24L0 -27" fill="#b53b29" stroke="#ffe7a4" stroke-width="2"/>
    </g></g>
  </svg>${nodes}</div>`;
}

export function travelScreen(save,selected){
  const t=save.trip,p=profile(save);
  const id=t.seal?'changan':selected||t.target||t.city,name=cities[id][0],known=t.visited.includes(id);
  const around=links(id),arrival=t.seal==='approach';
  return `<div class="voyage">
    ${scroll(t,id)}
    <aside><small>${t.seal?'長安卷　・　'+save.story+' / 7':'驛站　'+t.visited.length+' / 8　・　古寺　'+t.shrines.length+' / 3'}</small>
    <h3>${name}　${arrival?'前往城門':known?'已抵達':'未探訪'}</h3>
    <div class="route-title">太平 ${peace(t,id)}%　／　妖氣 ${100-peace(t,id)}%</div>
    <p>${arrival?'驛卒不見了。道上只剩兩行新鮮的車轍，一直通往長安。':around.map(i=>roads[i][2]+'　'+(t.won[i]?'已平定':'Lv.'+roads[i][4])).join('<br>')}</p>
    ${known&&!arrival?'<button class="gold" data-jump="'+id+'">快速旅行</button>':''}
    <button data-track="${id}">指引方向</button>
    </aside></div>
    <div class="itinerary"><b>${p.name}</b>　${stats(p)}</div>
    <div class="legend">${t.seal?'京畿戒嚴，外地驛站暫閉。可在城郊行旅，平定長安七戰後驛路重開。':'選城設定方向，親自抵達後可快速旅行。每區首次太平 100% 獎勵 200 經驗。長安、洛陽、太原、涼州開放城戰，其餘為驛站。地形與距離經過縮編。'}</div>`;
}

export function encounterScreen(t){
  const i=t.pending,[a,b,name,boss,rank]=roads[i];
  return `<small>${cities[a][0]}　／　${cities[b][0]}　・　${name}</small>
    <h2>${boss}</h2><p>${packs[t.pack]}　建議 Lv.${rank}<br>擊退伏兵與首領，可得額外經驗 ${50+rank*25}。勝利後${t.field?'回到此處繼續行旅。':'抵達'+cities[other(t.city,i)][0]+'。'}</p>
    <button class="gold" data-trip="fight">迎戰</button><button data-trip="back">${t.field?'繞行':'撤回驛站'}</button>`;
}
