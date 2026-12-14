import { Battle, distance, point } from './director.js';
import { roads, packs, arrive, peace } from './journey.js';
import { earn } from './growth.js';

export function roadside(trip){
  const [,,name,boss,rank,land]=roads[trip.pending];
  const [id,color,hazard]={
    sand:['zhuque',0xff963a,'火陣'],forest:['qujiang',0x51ffe6,'幻影'],pass:['daming',0xffbb76,'軍令']
  }[land];
  return {id,name,boss,color,hazard,land,rank,incident:packs[trip.pack]+'　'+boss,
    tale:'擊退沿途伏兵，討伐'+boss+'，打通驛路。',start:[0,9],flags:[[0,0]],throne:[0,-9],count:0};
}

export class Ambush extends Battle {
  constructor(region,world,save,small){
    super(region,world,save,small);
    this.road=true;
    this.field=save.trip.field;
    this.index=save.trip.pending;
    this.maxAttackersOverride=region.rank<3?2:region.rank<6?3:4;
    this.arriving=false;
    this.posts=[];
    this.round=0;
    this.rounds=region.rank>=4?4:3;
    this.deploy();
  }

  deploy(){
    this.round++;
    const rank=this.area.rank,pack=this.save.trip.pack;
    if(this.round===this.rounds){
      this.summon();
      this.boss.hp=this.boss.maxHp=90+rank*22;
    }else{
      const n=10+rank+(pack===0?5:0);
      this.squad({x:this.round===1?0:this.round===2?-9:9,z:this.round===2?6:-4},n);
      this.message(packs[pack]+'　'+this.round+' / '+this.rounds);
    }
    for(const e of this.enemies){
      if(e.role==='boss')continue;
      e.damage+=Math.floor(rank*.6);
      e.recover=2-rank*.08;
      if(pack===1)e.speed*=1.55;
      if(pack===2&&e.role==='elite')e.hp+=24;
      e.hp+=rank;
      e.maxHp=e.hp;
    }
  }

  objective(){
    const p=point(this.hero);
    const target=this.boss||this.enemies.reduce((best,e)=>!best||distance(p,point(e))<distance(p,point(best))?e:best,null);
    return target?{...point(target),label:target.label||'伏兵'}:null;
  }

  encounter(at){
    if(!this.started){
      if(!this.enemies.length){
        this.hero.energy=Math.min(100,this.hero.energy+35);
        this.deploy();
      }
      return;
    }
    // Resolve the road reward separately from city seals and chapter unlocks.
    if(this.boss.hp===0){
      this.done=true;this.state='won';this.boss=null;
      const t=this.save.trip,first=!t.won[this.index];
      arrive(t,this.index);
      this.blessing=first?roads[this.index].slice(0,2).filter(id=>peace(t,id)===100).length*200:0;
      earn(this,50+this.area.rank*25+this.blessing);
      this._emit('cleared',{});
      this._emit('save',{});
    }else this.hazardsStep(at);
  }
}
