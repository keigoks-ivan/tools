import { heroFor } from './roster.js';

const skills={
  violet:['月輪回','流光逐月','天河落月'],
  azure:['撼山','裂谷','定乾坤'],
  amber:['流螢','火龍穿陣','鳳舞九霄'],
  jade:['迴風','雁陣','萬羽歸林']
};
const thresholds=[2,5,10];
// Cost of each promotion, grouped by destination level (2–10, 11–20, …).
export const costs=Object.freeze([
   500, 575, 650, 725, 800, 875, 950,1025,1100,
  1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,
  2225,2350,2475,2600,2725,2850,2975,3100,3225,3350,
  3500,3650,3800,3950,4100,4250,4400,4550,4700,4850,
  5025,5200,5375,5550,5725,5900,6075,6250,6425,6600,
  6800,7000,7200,7400,7600,7800,8000,8200,8400,8600
]);
const totals=[0,0];
for(const cost of costs)totals.push(totals.at(-1)+cost);
export const required=level=>totals[level];
export const cap=required(60);

function levelAt(xp,threshold=required){
  let level=1;
  while(level<60&&xp>=threshold(level+1))level++;
  return level;
}

// Unversioned autosaves and manual slots used the original curve.
const legacy=level=>(level-1)*(75+25*level);
export function restoreXP(xp,version){
  if(!Number.isSafeInteger(xp)||xp<=0)return 0;
  if(version===2)return Math.min(cap,xp);
  const level=levelAt(xp,legacy);
  if(level===60)return cap;
  return required(level)+Math.floor((xp-legacy(level))*costs[level-1]/(legacy(level+1)-legacy(level)));
}

export function profile(save,id=save.hero){
  const base=heroFor(id),xp=save.xp[base.id];
  const level=levelAt(xp);
  const rank=level-1;
  const chain=base.chain.slice(),charges=base.charges.slice();
  const arts=skills[base.id].map((name,i)=>{
    const unlocked=level>=thresholds[i],lights=base.chain.length+i;
    if(unlocked){
      // Open a link just after the final contact, retaining the original hit window.
      const last=chain.at(-1);
      chain[lights-1]={...last,cancel:Math.max(last.hits.at(-1)+.02,last.duration*.8)};
      const swing=base.chain[i%base.chain.length],strike=base.charges.at(-1-i%base.charges.length);
      chain.push({...swing,clip:swing.clip||'combo'+(i+1),damage:swing.damage+3+i*2,radius:swing.radius+45,cancel:Infinity});
      const move={...strike,name,radius:strike.radius+85+i*30,damage:14+i*4,finisher:27+i*9};
      if(strike.projectile)move.projectile={...strike.projectile,arrows:5+2*i,spread:.18,pierce:4+i};
      else{
        move.arc=i===1?Math.PI:Math.PI*2;
        move.dash=i===1?550:70;
        if(i===2){
          move.hits=[...move.hits,move.hits.at(-1)+.16];
          move.duration+=.2;
        }
      }
      charges.push(move);
    }
    return {name,level:thresholds[i],lights,unlocked};
  });
  return {...base,level,arts,chain,charges,maxHp:base.maxHp+rank*5,attack:100+rank*3,defense:Math.round(45*rank/(rank+25)),
    exp:xp-required(level),need:level===60?0:required(level+1)-required(level)};
}

export function grant(save,amount,id=save.hero){
  const xp=save.xp[id];
  save.xp[id]=Math.min(cap,xp+amount);
  return save.xp[id]-xp;
}

export function earn(battle,amount){
  const {heroProfile:old,save,hero}=battle;
  const gained=grant(save,amount,old.id);
  battle.earned+=gained;
  old.exp+=gained;
  if(!old.need||old.exp<old.need)return;
  const next=battle.heroProfile=profile(save,old.id);
  hero.hp+=next.maxHp-hero.maxHp;
  hero.maxHp=next.maxHp;
  const form=battle.mastery?.refit();
  const skill=next.arts.find(a=>a.level>old.level&&a.unlocked);
  battle._emit('level',{text:next.name+'　Lv.'+next.level+(skill?'　習得'+skill.name+'　攻×'+skill.lights+' 接重':form?'':'　生命・攻擊・防禦提升')+(form?'　可再帶一種心法「'+form.name+'」':'')});
}

// Story battles fix the hero, so a first victory also teaches the three who waited.
export function share(battle){
  if(!battle.fixedHero)return;
  battle.shared=Math.floor(battle.earned/2);
  for(const id in skills)if(id!==battle.fixedHero)grant(battle.save,battle.shared,id);
}

export function stats(p){
  return 'Lv.'+p.level+'　生命 '+p.maxHp+'　攻擊 '+p.attack+'　防禦 '+p.defense+'%'+
    (p.need?'　經驗 '+p.exp+' / '+p.need:'　滿級');
}
