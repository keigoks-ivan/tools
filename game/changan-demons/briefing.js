import { routes } from './operations.js';
import { chapters, reinforcements } from './campaign.js';
import { regions } from './regions.js';
import { commander, requiredHero } from './deployment.js';
import { roster } from './roster.js';
import { ranks } from './triumph.js';
import { formPicker, secondSlot } from './forms.js';
import { profile } from './growth.js';

// Project each district's local metres onto a 620 × 390 field. The drawing is
// schematic. Spread close objectives apart to keep the seals legible.
const survey={
  market:[300,174,6,5.5], zhuque:[367,165,4.6,6], pingkang:[295,161,23,15],
  qujiang:[310,26,13,30], daming:[310,186,5.8,5], siege:[310,293,11,7],
  hanyuan:[310,130,4.5,2.85]
};
function district(id){
  const blocks=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="url(#court)" stroke="#a58a58"/>';
  const gate=(x,y,w)=>`<g transform="translate(${x} ${y}) scale(${w/120} 1)" fill="#51442f" stroke="#ebc485">
    <path d="M-52 0H52V22H-52Z M-40 2V21M-24 2V21M-8 2V21M8 2V21M24 2V21M40 2V21"/>
    <path d="M-60 -20L-42 -12H42L60 -20L50 -3L60 4H-60L-50 -3Z" fill="url(#tiles)"/>
    <path d="M-48 -31L-33 -25H33L48 -31L39 -18L48 -12H-48L-39 -18Z" fill="url(#tiles)"/>
  </g>`;
  const trees=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#grove)"/>`;
  switch(id){
    case 'market':
      return blocks(-5,-7,264,149)+blocks(342,-7,279,149)+blocks(-5,206,264,185)+blocks(342,206,279,185)+
        '<path d="M272 0V154H0M327 0V154H620M272 390V194H0M327 390V194H620" stroke="#f6ce84" fill="none"/>'+gate(300,12,90);
    case 'zhuque':
      return blocks(0,0,202,130)+blocks(0,202,202,188)+blocks(528,0,92,390)+
        '<path d="M249 0V390M483 0V390" stroke="#376977" stroke-width="22"/>'+
        '<path d="M0 165H621" stroke="#94794a" stroke-width="38"/><path d="M0 165H621" stroke="#3e3a2c" stroke-width="32"/>'+
        [210,270,438,496].map(x=>trees(x,0,21,390)).join('')+gate(367,23,138);
    case 'pingkang':
      return blocks(0,0,115,390)+blocks(505,0,115,390)+blocks(133,0,354,45)+
        '<path d="M241 344H148V67H472V344H349" fill="none" stroke="#a88e64" stroke-width="9"/>'+
        trees(158,79,62,250)+trees(376,79,80,250)+gate(295,92,106)+gate(295,340,117);
    case 'qujiang':
      return '<path d="M0 0H620V162Q493 108 402 144T185 93Q97 60 0 146Z" fill="url(#waves)" stroke="#9fcbbe" stroke-width="4"/>'+
        blocks(255,330,365,60)+trees(0,157,95,223)+trees(510,175,102,145)+
        '<path d="M0 270Q140 163 240 226T620 218" fill="none" stroke="#a48c58" stroke-width="4"/>'+gate(294,145,69);
    case 'hanyuan':
      return '<path d="M106 206V47H514V206H584V251H437V127H183V251H36V206Z" fill="url(#tiles)" stroke="#bf9d64" stroke-width="5"/>'+
        blocks(0,273,124,117)+blocks(491,273,129,117)+gate(310,66,281)+gate(108,199,103)+gate(512,199,103);
    default:
      return blocks(0,0,620,46)+'<path d="M0 65H620" stroke="url(#tiles)" stroke-width="42"/>'+
        trees(0,96,68,294)+trees(552,96,68,294)+[95,202,310,418,525].map(x=>gate(x,56,106)).join('');
  }
}

function fieldMap(c){
  const {region:r,id}=c,[cx,cy,sx,sy]=survey[id];
  const project=([x,z])=>[Math.round(cx+x*sx),Math.round(cy+z*sy)];
  const start=project(r.start),posts=r.flags.map(project),boss=project(r.throne);
  if(id==='market')posts.splice(0,2,[390,248],[210,248]);
  if(id==='pingkang')posts.splice(0,2,[157,101],[414,130]);
  if(id==='qujiang')posts.splice(0,2,[212,172],[492,160]);
  if(id==='daming')posts.splice(0,2,[188,213],[432,180]);
  if(id==='hanyuan')posts.splice(0,2,[212,296],[410,292]);
  if(id==='zhuque')posts[0][1]-=18;
  const [one,two]=posts;
  const via={
    pingkang:'L'+boss+'M'+start+'L'+two+'L'+boss,
    qujiang:'L'+boss+'M'+start+'L'+boss+'L'+two,
    daming:'L'+boss+'M'+start+'L'+two+'L'+boss,
    market:'L'+boss+'M'+start+'L'+two+'L'+boss,
    zhuque:'V165H350L'+two+'L'+boss,
    hanyuan:'L'+boss[0]+' 238M'+start+'L'+two+'L'+boss[0]+' 238L'+boss
  };
  const route=r.defense?posts.map(([x,y])=>'M'+x+' 353V'+(y+37)).join(' '):
    'M'+start+'L'+one+(via[id]||'L'+two+'L'+boss);
  function seal([x,y],label,color,major=false){
    return `<g transform="translate(${x} ${y})" class="map-seal">
      <circle r="30" fill="${color}" opacity=".24"/>
      <path d="M0 -30L25 -19V15L0 30L-25 15V-19Z" stroke="#f6d598" stroke-width="1.8" fill="${color}"/>
      <path d="M0 -24L20 -15V12L0 23L-20 12V-15Z" stroke="#fff4cc" opacity=".55" fill="none"/>
      ${major?'<path d="M-33 -17L-42 -28L-34 -3L-27 3V-12L-39 -35L-22 -23M33 -17L42 -28L34 -3L27 3V-12L39 -35L22 -23" fill="#f5c378"/>':''}
      <text y="8" font-size="24" text-anchor="middle" fill="#fff9dd">${label}</text></g>`;
  }
  return `<svg class="field-map" viewBox="0 0 620 390" role="img" aria-label="${r.name}布陣示意，北方朝上。${c.order}">
    <defs>
      <pattern id="tiles" width="5" height="4" patternUnits="userSpaceOnUse"><rect width="5" height="4" fill="#504535"/><path d="M1 0V4" stroke="#977b50"/></pattern>
      <pattern id="court" width="126" height="92" patternUnits="userSpaceOnUse">
        <rect width="126" height="92" fill="#101f23"/><g stroke="#a68e60" stroke-width=".8">
        <path d="M8 7H118V85H8Z" fill="#263132"/><path d="M31 25H95V67H31Z" fill="#132328"/>
        <path d="M14 11H112V27H14Z M14 32H26V75H14Z M100 32H112V75H100Z M34 66H92V77H34Z" fill="url(#tiles)"/>
        <path d="M14 11L24 19H102L112 11M14 27L24 19M112 27L102 19M20 33V74M106 33V74M34 72H92" fill="none"/></g>
        <circle cx="46" cy="44" r="7" fill="#365349"/><circle cx="79" cy="54" r="5" fill="#365349"/>
      </pattern>
      <pattern id="waves" width="48" height="16" patternUnits="userSpaceOnUse"><rect width="48" height="16" fill="#143e4b"/><path d="M0 9Q12 1 24 9T48 9" stroke="#4b8890" fill="none"/></pattern>
      <pattern id="grove" width="20" height="22" patternUnits="userSpaceOnUse"><circle cx="10" cy="11" r="8" stroke="#7b9970" fill="#25453e"/></pattern>
      <radialGradient id="paper"><stop stop-color="#444135"/><stop offset="1" stop-color="#17262b"/></radialGradient>
      <radialGradient id="shade"><stop offset=".52" stop-color="#061117" stop-opacity="0"/><stop offset="1" stop-color="#061117" stop-opacity=".87"/></radialGradient>
    </defs>
    <rect width="620" height="390" fill="url(#paper)"/><g opacity=".85">${district(id)}</g>
    <rect width="620" height="390" fill="url(#shade)"/>
    <g transform="translate(${id==='hanyuan'?58:562} 61)" text-anchor="middle" fill="#f1d8a5">
      <circle r="28" fill="#0a1f24" stroke="#b19663"/><path d="M0 -26L7 0L0 22L-7 0Z M-21 0L0 -4L21 0L0 4Z"/>
      <path d="M0 -26V0L7 0ZM0 22L-7 0H0Z" fill="#b46e4a"/><text y="-34" font-size="18">北</text>
    </g>
    <path d="${route}" fill="none" stroke="#020909" stroke-width="8" opacity=".55"/>
    <path class="map-path" d="${route}" fill="none" stroke="${r.defense?'#ffa47e':'#fce29a'}" stroke-width="4" stroke-dasharray="11 8"/>
    ${r.defense?posts.map(([x])=>'<path transform="translate('+x+' 215)" d="M-14 9L0 -14L14 9L0 3Z" fill="#ff9571"/>').join(''):''}
    ${posts.map((p,i)=>seal(p,id==='market'?'守追'[i]:id==='pingkang'?'琴影'[i]:id==='qujiang'?'兵號'[i]:id==='daming'?'令鼓'[i]:id==='hanyuan'?'光碑'[i]:'壹貳參'[i],['market','pingkang','qujiang','daming','hanyuan'].includes(id)?(i?'#995725':'#1d625b'):r.defense?'#1d625b':'#953325')).join('')}
    ${seal(boss,'王','#80213a',true)}
    <g transform="translate(${start})"><circle class="camp-ring" r="27" fill="#6affeb" opacity=".22"/>
    <circle r="21" stroke="#9affea" stroke-width="2" fill="#0c524f"/><path d="M0 -15L12 11L0 5L-12 11Z" fill="#c6fff6" transform="rotate(${r.defense?180:0})"/></g>
  </svg>`;
}

export function briefing(c,save,review){
  const film=!review&&c.id!=='market';
  const r=c.region,pic=r.defense?9:regions.indexOf(r);
  const stages=chapters.map(ch=>{
    const done=ch.index<save.story,locked=ch.index>save.story;
    return `<button data-brief="${ch.index}" ${locked?'disabled':''} ${ch===c?'aria-current="step"':''}>
      <i>${ch.number}</i>${ch.region.name}<span>${locked?'未解鎖':ch.title+' · '+(done?'自由選將':roster[ch.lead].name)}</span>${done?(save.marks?.[ch.id]>=0?'<em>'+ranks[save.marks[ch.id]]+'</em>':'✓'):''}</button>`;
  }).join('');
  const aid=Object.entries(reinforcements).map(([key,[label,desc]])=>
    `<button data-aid="${key}" aria-pressed="${save.reinforcement===key}" ${review?'disabled':''}><b>${label}</b>${desc}</button>`).join('');
  return `<article class="sortie" data-mode="${film?'loading':'orders'}" style="--land:url(views/${c.id}.jpg?v=2);--foe:url(codex/figure${pic}.webp?v=3)">
    ${film?`<div class="curtain"></div>
    <div class="reel">
      <div class="location"><b>${r.defense?'丹鳳門':r.name}</b>天寶元年　${c.hour}</div>
      <span class="caption" role="status"></span>
      <div class="transport"><button data-film="hold">暫停</button><button data-film="skip">略過  〉</button></div>
      <div class="running"></div>
    </div>`:''}
    <div class="orders">
      <div class="edict">
        <div class="era">第${c.number}戰　／　${r.name}　 ·　${c.hour}</div>
        <h3>${c.title}</h3>
        <p>${c.dispatch}</p>
        <div class="charge"><b>${r.defense?'守城':'軍令'}</b><strong>${c.order}</strong></div>
        <div class="loss">敗北條件　武將力竭${r.defense?'或城門耐久歸零':''}${requiredHero(save,c)?'　／　勝利後可自由選將':''}</div>
        ${r.defense?'<div class="war-aid" role="group" aria-label="援軍部署">'+aid+'</div>':''}
      </div>
      <div class="rival"><span>敵將</span>${r.boss}</div>
      ${review?'':formPicker(save,requiredHero(save,c)||save.hero,profile(save,requiredHero(save,c)||save.hero).level)}
      <footer>
        ${commander(save,c,review)}
        <button data-layer="chart">布陣圖</button>
        ${review?'':'<button data-layer="missions">選戰役</button>'}
        ${film?'<button data-film="replay">重映</button>':''}
        <button class="deploy" ${review?'data-link="close"':'data-march="'+c.index+'"'}>${review?'返回戰場':'出　陣'}<i></i></button>
      </footer>
      <div class="sheet" hidden>
        <div class="chart" hidden>
          <h4>${r.name}　布陣圖</h4>${fieldMap(c)}
          <div class="map-key"><span>我軍起點</span><span>${r.defense?'守門據點':c.id==='market'?'救援或追擊':c.id==='pingkang'?'取琴或辨影':c.id==='qujiang'?'帶人或斷號':c.id==='daming'?'舉令或斬鼓':c.id==='hanyuan'?'點名或碎碑':'敵軍旗陣'}</span><span>敵將</span><span>${r.defense?'敵軍攻勢':'建議路線'}</span></div>
          ${r.defense?'':c.id==='zhuque'?'<p>破兩陣後，追截焚冊使取火印，或解救東側兩車守軍。火印可破甲，守軍能壓制火陣。</p>':c.id==='hanyuan'?'<p>沿御道走，戰場會暫停。砸碎三塊鎖名碑，天罰就只剩一道，獸尊先少四成體力。追著日光念完十二個名字，日光會落在王戰裡，把獸尊引進去就能定住牠。</p>':c.id==='daming'?'<p>往宮門走，戰場會暫停。斬了三面鼓，都尉下令時沒人聽見，會露出破綻。舉令叫守軍散去，都尉喚來的援兵就會站到你這邊。</p>':c.id==='qujiang'?'<p>往東走，戰場會暫停。停掉四處點名聲，龍女便沒有援兵。帶五名軍士上岸，龍女引來的暗潮就會困住她自己。</p>':c.id==='pingkang'?'<p>進院後戰場會暫停。找出有影子的真身，狐君便不再暴走。抱琴走完三處弦位，琴聲能定住狐君，剩幾弦就能定幾次。</p>':c.id==='market'?'<p>突圍時戰場會暫停。護車可獲金吾衛助戰，追將可封住錢雨。擇一完成，往北迎戰市鬼。</p>':'<p>兩旗收復後，先守陣得軍醫，先斬將增攻擊。<br>'+routes[c.id].map(row=>row[0]).join('　·　')+'</p>'}
          <p>${r.boss}　／　${c.threat}</p>
        </div>
        <div class="missions" hidden><h4>長安卷　萬影歸城</h4>${stages}</div>
        <button data-layer="back">‹　返回軍情</button>
      </div>
    </div>
  </article>`;
}

export function debrief(a){
  const c=a.chapter,next=chapters[c.index+1];
  const letter=!next&&!a.save.east.wins?'\n\n三天後，洛陽寄來一張領糧憑單。落款是阿七，日期是昨天。':'';
  const outcome=c.id==='hanyuan'?(a.support==='hunt'?'碎石底下壓著一行沒刻完的字。照月認得那個「七」，少了最後一鉤。她用刀尖替他補上。\n':'念到第十二個名字，隊伍裡有人先應了一聲「到」。照月抬頭，日光底下只站著阿七。\n'):c.id==='daming'?(a.support==='hunt'?'行川踢開最後一面破鼓。鼓腔裡刻著父親的字：「卯時開門。」那天的門，到底沒有開。\n\n':'放下兵器的守軍沿著宮牆坐成一排。有人問行川，現在可以回家了嗎。\n\n'):c.id==='qujiang'?(a.support==='hunt'?'點名使手裡的名冊是空白的。他只認得聲音，喊到誰，誰就往前走。\n\n':'五名軍士朝坊門走去。走在最後的那個說，他家就在第三條巷子。\n\n'):c.id==='pingkang'?(a.support==='hunt'?'狐影使倒下，地上留著一截竹馬的韁繩。照月拾起來看，繩結打反了。\n\n':'老琴師接過琴，試了試音。「那孩子最後兩句總彈錯，我教了一晚，也沒改過來。」\n\n'):c.id==='zhuque'?(a.support==='hunt'?'火印一裂，紙灰逆風而起。行川聽見有人在灰裡哼歌。\n\n':'獲救的老卒攤開手，掌心是一角焦紙。「平康坊的琴師，從前也彈這一曲。」\n\n'):c.id!=='market'?'':a.support==='hold'?'金吾衛扶起車夫。「姑娘，方才叫你阿姊的少年，腳下沒有影子。」\n\n':'奪冊使袖中掉出一頁軍籍。阿七的名字旁，墨跡還沒乾。\n\n';
  const story=a.done?outcome+c.end+letter:c.id==='market'&&a.mission?.kind==='hold'&&a.mission.active&&!a.mission.progress?'驛車失守。留意南街的第二波，先清掉車旁妖兵。':c.id==='qujiang'&&a.mission?.names===100?'名冊點滿了。先停掉最近的點名使，按 R 騎馬趕往下一處。':c.id==='pingkang'&&a.strings===0?'七弦全斷。抱琴時先清掉近身的狐妖，到弦位就能定住周圍敵人。':a.gate===0?'門印已碎。下回可調軍匠補門，留意兩翼的疾妖。':c.threat;
  const action=!a.done?'<button class="gold" data-link="retry">再戰</button><button data-brief="'+c.index+'">重閱軍情</button>':
    next?'<button class="gold" data-brief="'+next.index+'">下戰　'+next.title+' ›</button>'+'<button data-link="'+(c.index?'retry':'journey')+'">'+(c.index?'再打一次，拿更高評價':'先去城外走走')+'</button>':
    '<button class="gold" data-link="journey">長安卷終　啟程洛陽</button><button data-brief="0">戰役回顧</button>';
  const recap=a.done?'<details class="war-record"><summary>戰場對話回顧</summary>'+
    c.voices.map(([id,line])=>'<p><b>'+(roster[id]?.name||id)+'</b>'+line+'</p>').join('')+'</details>':'';
  // What the player gains now, and who they get to play next.
  const p=a.heroProfile,art=p.arts.find(m=>!m.unlocked),gained=p.arts.filter(m=>m.unlocked&&m.level>a.entryLevel),lead=next&&roster[next.lead];
  const ahead=a.done&&next?'<div class="ahead" data-cast="'+next.lead+'" style="--tint:'+lead.color+'"><i></i><div><small>下一戰　'+next.region.name+'</small><b>'+lead.name+'　'+lead.weapon+'</b><span>'+lead.style+'　絕技「'+lead.special+'」</span></div></div>'+
    (gained.length?'<p class="gain">升到 Lv.'+p.level+'　學會「'+gained.map(m=>m.name).join('」「')+'」</p>':
    art?'<p class="note">'+p.name+' Lv.'+p.level+'　升到 Lv.'+art.level+' 學會「'+art.name+'」</p>':''):'';
  const opened=a.done&&next?c.index===0&&a.entryStory===0?'<p class="gain">解鎖「心法」　下一戰出陣前，先挑一種打法</p>':a.entryLevel<secondSlot&&p.level>=secondSlot?'<p class="gain">'+p.name+'到了 Lv.'+secondSlot+'，可以同時帶兩種心法</p>':'':'';
  return '<p class="afterword">'+story+'</p>'+ahead+opened+recap+'<p class="note">'+a.heroProfile.name+'　／　擊破 '+a.kills+(a.area.defense?'　／　城門耐久 '+a.gate+'%':'')+'</p>'+
    '<div class="choices">'+action+(a.done?'<button data-link="retry">重戰此役</button>':'')+'<button data-link="places">自由討伐</button>'+
    (next||!a.done?'<button data-link="home">回封面</button>':'')+'</div>';
}
