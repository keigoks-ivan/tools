import { battles } from './battles.js';
import { arts, four } from './arts.js';

// One small record: which battles are won, how well, and what merit has been spent on.
export const gifts=[
  {id:'blade',name:'磨刀',what:'打人更痛',unit:'力氣',word:'刀'},
  {id:'body',name:'練身體',what:'血更多',unit:'血量',word:'身'},
  {id:'heart',name:'練氣',what:'一開打，大招就多一些',unit:'大招',word:'氣'}
];
export const limit=6;
export function read(store){
  let d={};try{d=JSON.parse(store.get('save')||'{}')||{}}catch{}
  const s={won:{},gifts:{blade:0,body:0,heart:0},hero:'yue',hard:false,seen:{}};
  for(const b of battles){const v=d.won?.[b.id];if(v&&typeof v==='object')s.won[b.id]={ko:+v.ko||0,time:+v.time||0,mark:+v.mark||1};if(d.seen?.[b.id])s.seen[b.id]=1}
  for(const g of gifts)s.gifts[g.id]=Math.max(0,Math.min(limit,Math.floor(+d.gifts?.[g.id]||0)));
  if(four.includes(d.hero))s.hero=d.hero;s.freeHero=d.freeHero in arts?d.freeHero:'guo';s.freeAt=battles.some(b=>b.id===d.freeAt)?d.freeAt:'xiangji';s.hard=!!d.hard;s.arms={};for(const id in arts){const n=Math.floor(+d.arms?.[id]||0);if(n>0)s.arms[id]=Math.min(n,999)}s.mid=d.mid&&battles.some(b=>b.id===d.mid.id)&&d.mid.hero in arts?d.mid:null;
  s.schools={};s.records={};
  for(const id of four)s.schools[id]=[0,1,2].includes(d.schools?.[id])?d.schools[id]:0;
  for(const [key,r] of Object.entries(d.records||{}))if(/^(hundred|endless|duel)\.(yue|chuan|hong|luo)\.(hard|normal)$/.test(key)&&Number.isInteger(r?.waves)&&r.waves>0&&Number.isFinite(r.time))s.records[key]={waves:r.waves,time:r.time};
  s.honours={};
  for(const id in arts)s.honours[id]=(+d.honours?.[id]||0)&15;
  return s;
}
export const write=(store,s)=>store.set('save',JSON.stringify(s));
// Battles open one after another.
// A battle put in later never shuts one that was already reached.
export const open=(s,i)=>i===0||battles.slice(i-1).some(b=>s.won[b.id]);
export const next=s=>battles.find(b=>!s.won[b.id])||null;
export const merit=s=>Object.values(s.won).reduce((n,w)=>n+w.mark,0)-Object.values(s.gifts).reduce((a,b)=>a+b,0);
// How far along the road this battle is, 0 to 11, however many battles there are.
export const step=b=>(b.n-1)/(battles.length-1)*11;
// The whole company grows with every battle of the story; gifts come on top.
export const boost=(s,b)=>({hp:(1+.05*step(b))*(1+.05*s.gifts.body),power:(1+.045*step(b))*(1+.05*s.gifts.blade),gauge:Math.min(100,60+s.gifts.heart*7)});
// 自由模式 has no story behind it: the fighter starts fresh, gifts do not count.
export const freeBoost=b=>({hp:1,power:1+.03*step(b),gauge:60});
export function grade(war,won){
  if(!won)return 0;
  if(war.script?.battle.id==='tongguan'&&!war.script.arena){
    const achievements=trials.filter(t=>t.met(war.stats)).length;
    return 1+Number(achievements>=1)+Number(achievements>=2&&war.stats.damage<war.hero.max*1.6);
  }
  return war.stats.damage<war.hero.max*1.6?3:war.stats.damage<war.hero.max*4?2:1;
}

// Each fighter earns each reward once, even after retrying a checkpoint.
export const trials=[
  {name:'救回 18 人',met:s=>s.rescued>=18},
  {name:'連擊 500',met:s=>s.best>=500},
  {name:'精擋或閃過崔乾祐 2 次',met:s=>s.ripostes>=2},
  {name:'不用大招',met:s=>s.musou===0}
];
export function settleTrials(save,war,won){
  const id=war.hero.id,old=save.honours[id]||0;
  const marks=trials.map((t,i)=>({name:t.name,done:won&&t.met(war.stats),had:!!(old&(1<<i))}));
  let bonus=0;
  marks.forEach((t,i)=>{if(t.done&&!t.had){save.honours[id]|=1<<i;bonus+=2}});
  return {marks,bonus};
}
