import { cities, roads, links, other, packs, peace } from './journey.js';
import { profile, stats } from './growth.js';

function scroll(trip,selected){
  const {city,won,pos}=trip;
  const paths=roads.map(([a,b],i)=>{
    const [,x,y]=cities[a],[,u,v]=cities[b],lit=links(city).includes(i);
    const line='M'+x+' '+y+'L'+u+' '+v;
    const chosen=a===selected||b===selected;
    const ink=chosen?'#ffe788':won[i]?'#75dbb7':lit?'#ffa073':'#be9967';
    return '<g opacity="'+(lit||won[i]?1:.54)+'"><path d="'+line+'" stroke="#151415" stroke-width="7"/>'+
      '<path d="'+line+'" stroke="'+ink+'" stroke-width="'+(chosen?4:2.5)+'" stroke-dasharray="'+(won[i]?'none':'7 5')+'"/>'+
      (lit&&!won[i]?'<path transform="translate('+(x+u)/2+' '+(y+v)/2+')" d="M0 -10L9 0L0 10L-9 0Z" fill="#ab392a" stroke="#ffd799" stroke-width="2"/>':'')+'</g>';
  }).join('');
  const nodes=Object.entries(cities).map(([id,[name,x,y]])=>{
    return '<button class="town '+(city===id?'here':id===selected?'chosen':'')+'" style="left:'+x/9+'%;top:'+y/5+'%" data-city="'+id+'"><i></i>'+name+'</button>';
  }).join('');
  const [,x,y]=cities[city];
  const dx=pos?pos.x*2+400-x:0,dy=pos?pos.z*2+244-y:0;
  let hills='';
  for(const [cx,cy,w,h,count] of [[165,238,146,50,25],[264,315,108,47,20],[441,307,125,34,15],[466,125,29,83,11],[643,130,49,88,13],[442,423,75,54,12],[65,404,140,77,22],[310,50,107,48,15],[695,409,96,45,10]]){
    for(let j=0;j<count;j++){
      const s=.52+.53*Math.sin(j*18.4)**2;
      hills+='<use href="#ridge" transform="translate('+Math.round(cx+w*Math.sin(j*4.79))+' '+Math.round(cy+h*(2*j/count-1))+') scale('+s.toFixed(2)+')"/>';
    }
  }
  return `<div class="scroll"><svg viewBox="0 0 900 500" aria-hidden="true">
    <defs>
      <linearGradient id="rock" x2="0" y2="1"><stop stop-color="#899681"/><stop offset=".5" stop-color="#395555"/><stop offset="1" stop-color="#25413d" stop-opacity="0"/></linearGradient>
      <g id="ridge"><path d="M-52 8Q-21 -7 -16 -24L-10 -23L-2 -44L4 -39L12 -20L19 -24L29 -8L48 7Z" fill="url(#rock)"/>
      <path d="M-32 -6L-17 -24L-11 -23L-2 -44L3 -38L8 -26M-2 -41L-6 -19L-13 -13M-2 -34L5 -18M-16 -19L-22 -9" stroke="#c6af7f" stroke-width="1" fill="none"/></g>
      <pattern id="sea" width="24" height="9" patternUnits="userSpaceOnUse"><path d="M0 6Q6 1 12 6T24 6" fill="none" stroke="#758d81" opacity=".34"/></pattern>
    </defs>
    <path fill="#0b2730" d="M794 0L761 65L722 94L739 122L814 104L795 145L850 192L835 238L875 327L834 390L797 500H900V0Z"/>
    <path fill="url(#sea)" d="M794 0L761 65L722 94L739 122L814 104L795 145L850 192L835 238L875 327L834 390L797 500H900V0Z"/>
    ${hills}
    <g stroke="#75b9ba" stroke-width="4" fill="none" opacity=".66">
      <path d="M135 207Q187 262 254 239T323 166Q315 45 379 60T458 65Q489 85 468 162T481 209Q542 198 601 211T688 150L733 110"/>
      <path d="M121 474Q229 421 306 446T458 420Q514 376 596 411T698 399Q783 312 863 366"/>
      <path stroke-width="2" d="M350 309Q514 315 553 353L598 411M265 221Q362 195 398 230L477 209M273 292Q282 322 295 405L306 446"/></g>
    <g fill="#dbc797" font-size="18" letter-spacing="6" opacity=".68"><text x="125" y="68">河西</text><text x="357" y="167">關內</text><text x="632" y="270">河南</text><text x="171" y="425">劍南</text><text x="652" y="470">江南</text></g>
    ${paths}
    <g class="traveller" style="--x:${dx}px;--y:${dy}px"><g transform="translate(${x} ${y})">
      <circle r="19" fill="#febb5930" stroke="#f5d186"/><circle r="8" fill="#fff7ba" stroke="#ffc466" stroke-width="4"/>
      <path d="M0 0V-45L34 -40L26 -32L34 -24L0 -27" fill="#b53b29" stroke="#ffe7a4" stroke-width="2"/>
    </g></g>
  </svg>${nodes}</div>`;
}

export function travelScreen(save,selected){
  const t=save.trip,p=profile(save);
  const id=selected||t.target||t.city,name=cities[id][0],known=t.visited.includes(id);
  const around=links(id);
  return `<div class="voyage">
    ${scroll(t,id)}
    <aside><small>驛站　${t.visited.length} / 8　・　古寺　${t.shrines.length} / 3</small>
    <h3>${name}　${known?'已抵達':'未探訪'}</h3>
    <div class="route-title">太平 ${peace(t,id)}%　／　妖氣 ${100-peace(t,id)}%</div>
    <p>${around.map(i=>roads[i][2]+'　'+(t.won[i]?'已平定':'Lv.'+roads[i][4])).join('<br>')}</p>
    ${known?'<button class="gold" data-jump="'+id+'">快速旅行</button>':''}
    <button data-track="${id}">指引方向</button>
    <div class="exits">${Object.entries(cities).map(([key,[label]])=>'<button data-city="'+key+'" aria-pressed="'+(key===id)+'">'+label+(t.visited.includes(key)?' ✓':'')+'</button>').join('')}</div>
    </aside></div>
    <div class="itinerary"><b>${p.name}</b>　${stats(p)}</div>
    <div class="choices"><button data-link="journey">返回行旅</button><button data-link="volumes">天下紀事</button><button data-link="records">存檔／讀檔</button><button data-link="heroes">換將與招式</button>
    <button data-link="places">自由討伐</button><button data-link="home">回封面</button></div>
    <div class="legend">選城設定方向，親自抵達後可快速旅行。每區首次太平 100% 獎勵 200 經驗。長安、洛陽開放城戰，其餘為驛站。地形與距離經過縮編。</div>`;
}

export function encounterScreen(t){
  const i=t.pending,[a,b,name,boss,rank]=roads[i];
  return `<small>${cities[a][0]}　／　${cities[b][0]}　・　${name}</small>
    <h2>${boss}</h2><p>${packs[t.pack]}　建議 Lv.${rank}<br>擊退伏兵與首領，可得額外經驗 ${50+rank*25}。勝利後${t.field?'回到此處繼續行旅。':'抵達'+cities[other(t.city,i)][0]+'。'}</p>
    <button class="gold" data-trip="fight">迎戰</button><button data-trip="back">${t.field?'繞行':'撤回驛站'}</button>`;
}
