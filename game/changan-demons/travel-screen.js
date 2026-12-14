import { cities, roads, links, other, packs } from './journey.js';
import { profile, stats } from './growth.js';

function scroll(trip,selected){
  const {city,won,pending}=trip;
  const paths=roads.map(([a,b],i)=>{
    const [,x,y]=cities[a],[,u,v]=cities[b],lit=links(city).includes(i);
    const line='M'+x+' '+y+'L'+u+' '+v;
    const ink=i===selected?'#ffe788':won[i]?'#75dbb7':lit?'#ffa073':'#be9967';
    return '<g opacity="'+(lit||won[i]?1:.54)+'"><path d="'+line+'" stroke="#151415" stroke-width="7"/>'+
      '<path d="'+line+'" stroke="'+ink+'" stroke-width="'+(i===selected?4:2.5)+'" stroke-dasharray="'+(won[i]?'none':'7 5')+'"/>'+
      (lit&&!won[i]?'<path transform="translate('+(x+u)/2+' '+(y+v)/2+')" d="M0 -10L9 0L0 10L-9 0Z" fill="#ab392a" stroke="#ffd799" stroke-width="2"/>':'')+'</g>';
  }).join('');
  const nodes=Object.entries(cities).map(([id,[name,x,y]])=>{
    const i=links(city).find(k=>other(city,k)===id);
    const can=i!==undefined&&pending===null;
    return '<button class="town '+(city===id?'here':i!==undefined&&i===selected?'chosen':'')+'" style="left:'+x/9+'%;top:'+y/5+'%" '+
      (can?'data-road="'+i+'"':'disabled')+'><i></i>'+name+'</button>';
  }).join('');
  const [,x,y]=cities[city],dest=pending===null?null:cities[other(city,pending)];
  const dx=dest?(dest[1]-x)/2:0,dy=dest?(dest[2]-y)/2:0;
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

export function travelScreen(save,choice){
  const t=save.trip,{city,pending,won}=t,adjacent=links(city);
  const i=pending??(adjacent.includes(choice)?choice:adjacent.find(j=>!won[j])??adjacent[0]);
  const [,,road,boss,rank]=roads[i],p=profile(save),next=cities[other(city,i)][0];
  const ready=pending!==null;
  return `<div class="voyage">
    ${scroll(t,i)}
    <aside><small>${ready?'途中遇襲':'行旅擇道'}　／　${won.filter(Boolean).length} 道已通</small>
    <h3>${cities[city][0]}  〉 ${next}</h3>
    <div class="route-title">${road}　建議 Lv.${rank}</div>
    <p>${ready?packs[t.pack]+'！擊破'+boss+'，抵達'+next+'。':won[i]?'此路已通，途中仍可能遭遇伏兵。':'前路有妖。擊破'+boss+'，開通此路。'}<br>討伐獎勵　經驗 +${50+rank*25}</p>
    <button class="gold" data-trip="${ready?'fight':i}">${ready?'迎戰':'啟程'}</button>
    ${ready?'<button data-trip="back">撤回'+cities[city][0]+'</button>':'<button data-trip="patrol">主動討伐</button>'}
    <div class="exits">${ready?'':adjacent.map(j=>'<button data-road="'+j+'" aria-pressed="'+(j===i)+'">'+cities[other(city,j)][0]+' '+(won[j]?'✓':'')+'</button>').join('')}</div>
    </aside></div>
    <div class="itinerary"><b>${p.name}</b>　${stats(p)}</div>
    <div class="choices">${city==='luoyang'&&!ready?'<button class="gold" data-link="east">東都大戰　Lv.12</button>':''}<button data-link="volumes">天下紀事</button><button data-link="records">存檔／讀檔</button><button data-link="heroes">換將與招式</button>
    ${city==='changan'&&!ready?'<button data-brief="'+Math.min(6,save.story)+'">長安七戰</button>':''}
    <button data-link="places">自由討伐</button><button data-link="home">回封面</button></div>
    <div class="legend">點選相鄰城鎮啟程　◆ 未通驛路　／　長安、洛陽開放城戰，其餘為驛站　／　唐代行旅示意，地形與距離經過縮編</div>`;
}
