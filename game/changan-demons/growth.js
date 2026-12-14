import { heroFor } from './roster.js';

const skills={
  violet:['月輪回','流光逐月','天河落月'],
  azure:['撼山','裂谷','定乾坤'],
  amber:['流螢','火龍穿陣','鳳舞九霄'],
  jade:['迴風','雁陣','萬羽歸林']
};
const thresholds=[2,5,10];
const required=level=>(level-1)*(75+25*level);
export const cap=required(60);

export function profile(save,id=save.hero){
  const base=heroFor(id),xp=save.xp[base.id];
  let level=1;
  while(level<60&&xp>=required(level+1))level++;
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
  const skill=next.arts.find(a=>a.level>old.level&&a.unlocked);
  battle._emit('level',{text:next.name+'　Lv.'+next.level+(skill?'　習得'+skill.name+'　攻×'+skill.lights+' 接重':'　生命・攻擊・防禦提升')});
}

export function stats(p){
  return 'Lv.'+p.level+'　生命 '+p.maxHp+'　攻擊 '+p.attack+'　防禦 '+p.defense+'%'+
    (p.need?'　經驗 '+p.exp+' / '+p.need:'　滿級');
}
