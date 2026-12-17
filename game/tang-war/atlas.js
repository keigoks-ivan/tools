import { inkMap } from '../changan-demons/ink-map.js';
import { battles } from './battles.js';
import { cast } from './cast.js';
import { four, lords } from './arts.js';
import { weapon } from './smith.js';
import { gifts, limit, merit, next, open } from './save.js';

// 大唐輿圖: twelve places to fight, joined by the road they walked.
const esc=s=>s.replace(/\n/g,'<br>');
const at=([x,y])=>`left:${x/9}%;top:${y/5}%`;
// Small nudges so neighbours do not sit on each other.
const label={muma:'left',xueye:'down',lantian:'down',fengtian:'left',baisha:'down',haojian:'down',xiangji:'down',yecheng:'up',jingyang:'up',changan:'left',luoyang:'down',heyang:'up',zhaojue:'right',yongqiu:'up',suiyang:'right',tongguan:'down'};
export function createAtlas(root,faces){
  let picked=null,o;
  const road=()=>{const p=battles.map(b=>b.xy);return p.slice(1).map((q,i)=>{const a=p[i],mx=(a[0]+q[0])/2+(q[1]-a[1])*.14,my=(a[1]+q[1])/2-(q[0]-a[0])*.14;return `<path class="${open(o.save,i+1)?'walked':''}" d="M${a}Q${mx},${my} ${q}"/>`}).join('')};
  function draw(){
    const s=o.save,cur=battles.find(b=>b.id===picked),i=battles.indexOf(cur),F=o.free,free=F||open(s,i),won=s.won[cur.id],left=merit(s);
    if(F)s.freeAt=picked;else if(!cur.heroes.includes(s.hero))s.hero=cur.heroes[0];
    root.innerHTML=`<header><b class="brush">${F?'自由模式':'大唐輿圖'}</b><span>${F?'挑一場仗，挑一個人':`第 ${Object.keys(s.won).length} / ${battles.length} 戰`}</span><button data-go="title">回封面</button></header>
    <div class="paper"><div class="sheet"><svg viewBox="0 0 900 500" preserveAspectRatio="none" aria-hidden="true">${road()}</svg>
      ${battles.map((b,k)=>{const ok=F||open(s,k),w=!F&&s.won[b.id],n=!F&&next(s)===b;return `<button class="pin ${label[b.id]||''} ${w?'won':''} ${ok?'':'shut'} ${n?'next':''} ${b.id===picked?'on':''}" style="${at(b.xy)}" data-pin="${b.id}" ${ok?'':'disabled'} aria-label="${b.title}"><i>${w?'勝':ok?b.n:'鎖'}</i><span>${b.title}</span></button>`}).join('')}
    </div></div>
    <aside>
      <div class="view" style="background-image:url(art/${cur.pages.find(p=>p.art!=='cliff')?.art||cur.pages[0].art}.webp)"><small>${cur.act}</small><b class="brush">${cur.title}</b><span>${cur.sub}　${cur.year} 年${cur.date}</span></div>
      <p class="why">${cur.why}</p>
      <p class="sides"><em>幫</em>${cur.ally}　<em class="foe">打</em>${cur.enemy}${won?`　<span class="stars">${'★'.repeat(won.mark)}${'☆'.repeat(3-won.mark)}</span>`:''}</p>
      <div class="who ${F?'all':''}">${(F?[...lords,...four]:four).map(id=>{const has=F||cur.heroes.includes(id);return `<button data-hero="${id}" ${has?'':'disabled'} class="${(F?s.freeHero:s.hero)===id?'on':''}"><div class="f" style="background-image:url(${faces[id]})"></div><b>${has?cast[id].name:'？'}</b>${F?'':`<small>${has?cast[id].pitch:'還沒遇到'}</small>`}</button>`}).join('')}</div>
      ${(id=>{const c=cast[id],w=weapon(s.arms[id],c.weaponName);return `<p class="pick"><b>${c.name}</b><u>${w.name}</u><em>${'◆'.repeat(w.level)}${'◇'.repeat(5-w.level)}</em>${F?`<span>${c.pitch}</span>`:''}</p>`})(F?s.freeHero:s.hero)}
      ${F?'':`<div class="gifts"><span>戰功 <b>${left}</b></span>${gifts.map(g=>`<button data-gift="${g.id}" ${left<1||s.gifts[g.id]>=limit?'disabled':''} title="${g.what}"><b>${g.name}</b><i>${'●'.repeat(s.gifts[g.id])}${'○'.repeat(limit-s.gifts[g.id])}</i><small>${g.what}</small></button>`).join('')}</div>`}
      <div class="act"><div class="hard"><button data-hard="0" class="${s.hard?'':'on'}">普通</button><button data-hard="1" class="${s.hard?'on':''}">難</button></div>
      <button class="gold" data-go="fight" ${free?'':'disabled'}>${F?'出戰':s.mid?.id===cur.id?'接著打':won?'再打一次':'出戰'}</button></div>
      ${F?'':s.mid?.id===cur.id?'<button class="plain" data-go="fresh">從頭打</button>':won?'<button class="plain" data-go="story">再看一次故事</button>':''}
    </aside>`;
    root.querySelector('.sheet').prepend(inkMap());
  }
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;o.tick();
    if(d.pin){picked=d.pin;draw()}
    else if(d.hero){o.save[o.free?'freeHero':'hero']=d.hero;o.keep();draw()}
    else if(d.gift){o.save.gifts[d.gift]++;o.keep();draw()}
    else if(d.hard){o.save.hard=d.hard==='1';o.keep();draw()}
    else if(d.go==='title')o.title();
    else if(d.go)o.fight(picked,d.go);
  };
  return {show(options,id){o=options;picked=id||next(o.save)?.id||battles.at(-1).id;draw()},confirm(){root.querySelector('[data-go=fight]')?.click()},get picked(){return picked}};
}
