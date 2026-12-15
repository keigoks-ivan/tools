import { Battle, distance, point } from './director.js';
import { roads, packs, arrive, peace } from './journey.js';
import { earn } from './growth.js';
import { silkWon, escorted, den } from './tale.js';

export function roadside(trip){
  if(trip.quest)return {id:'qujiang',name:'崤函古道',boss:'奪絹山魈',color:0x51ffe6,hazard:'幻影',land:'forest',rank:2,quest:true,
    incident:'護住絹車　別讓妖兵靠近',tale:'站在車旁，先打靠近絹車的妖兵。',start:[0,6],flags:[[0,0]],throne:[0,-9],count:0};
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
    this.tale=region.quest?'raid':save.trip.silk.step===1&&this.index===den.i?'den':null;
    if(region.quest)this.cart={x:0,z:0,radius:3.2,progress:100,goal:100,kind:'hold',active:true,label:'絹車',next:0};
    if(escorted(save.trip))for(const side of [-1,1]){
      const p=this.near(side*3,11);
      this.allies.push({...p,side,y:world.floor(p.x,p.z),cast:0});
    }
    this.rounds=region.rank>=4||region.quest?4:3;
    this.deploy();
  }

  deploy(){
    this.round++;
    const rank=this.area.rank,pack=this.save.trip.pack;
    if(this.round===this.rounds){
      this.summon();
      this.boss.hp=this.boss.maxHp=90+rank*22;
      // Three packs decide the cargo. Their chief then comes for the hero alone.
      if(this.cart){
        this.cart.safe=true;
        this.message('絹車保住了　拿下'+this.area.boss);
      }
    }else{
      const n=this.cart?6+this.round*2:10+rank+(pack===0?5:0);
      // Raiders come out of the trees, leaving time to meet them before the cart.
      // The second and third packs split up, so one side has to be dealt with first.
      const from=this.cart?[[[0,-16]],[[-12,10],[12,-8]],[[12,10],[-12,-10]]][this.round-1]:
        [this.round===1?[0,-4]:this.round===2?[-9,6]:[9,-4]];
      for(const [x,z] of from)this.squad({x,z},Math.ceil(n/from.length));
      this.message(this.cart?'第 '+this.round+' 批妖兵　往絹車去了':packs[pack]+'　'+this.round+' / '+this.rounds);
    }
    for(const e of this.enemies){
      if(e.role==='boss')continue;
      e.damage+=Math.floor(rank*.6);
      e.recover=2-rank*.08;
      if(pack===1&&!this.cart)e.speed*=1.55;
      if(pack===2&&e.role==='elite')e.hp+=24;
      e.hp+=rank;
      e.maxHp=e.hp;
    }
  }

  _advanceEnemies(dt){
    if(this.cart&&!this.cart.safe)this.raidCart(this.cart,dt,()=>super._advanceEnemies(dt));
    else super._advanceEnemies(dt);
  }

  // The guards keep to either side of the hero.
  escort(at){
    for(const g of this.allies){
      const to={x:at.x+g.side*2.2,z:at.z+1.6},d=distance(g,to);
      g.state=d>(g.state?.5:2.5)?'follow':undefined;
      if(!g.state)continue;
      const step=Math.min(1,5.5*this.stepDt/d),x=g.x+(to.x-g.x)*step,z=g.z+(to.z-g.z)*step;
      if(this.world.pass(x,g.z))g.x=x;
      if(this.world.pass(g.x,z))g.z=z;
      g.y=this.world.floor(g.x,g.z);
    }
    this.alliesStep();
  }

  objective(){
    const p=point(this.hero);
    const target=this.boss||this.enemies.reduce((best,e)=>!best||distance(p,point(e))<distance(p,point(best))?e:best,null);
    return target?{...point(target),label:target.label||'伏兵'}:null;
  }

  encounter(at){
    this.escort(at);
    if(this.cart&&!this.cart.safe&&!this.stripCart(this.cart))return;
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
      const t=this.save.trip,quest=t.quest,first=!quest&&!t.won[this.index];
      arrive(t,this.index);
      silkWon(t,this.index,quest);
      this.blessing=first?roads[this.index].slice(0,2).filter(id=>peace(t,id)===100).length*200:0;
      earn(this,50+this.area.rank*25+this.blessing);
      this._emit('cleared',{});
      this._emit('save',{});
    }else this.hazardsStep(at);
  }
}
