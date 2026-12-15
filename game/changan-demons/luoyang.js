import { Battle, point, distance } from './director.js';
import { advance, destination, operation } from './operations.js';
import { earn, share } from './growth.js';
import { cityRoster } from './deployment.js';

export const capital={
  id:'luoyang',lead:'violet',record:'east',capital:true,rank:12,land:'luoyang',music:'luoyang',name:'東都洛陽',boss:'斷籍侯',color:0xffb548,hazard:'天罰',
  start:[0,183],flags:[[0,140]],throne:[0,-106],count:0,
  incident:'東都卷　洛水雙簿　／　按 R 騎馬',tale:'從定鼎門北上，沿天街渡洛水，取回端門前的軍糧簿。'
};
const orders=[
  ['天街西・守護糧車',-26,145,'hold',35],
  ['天街東・截拿假驛使',26,145,'hunt',5],
  ['破天街伏兵',0,92,'break',90],
  ['西埠・奪回糧簿',-40,40,'hunt',6],
  ['東埠・掩護證人',42,40,'hold',40],
  ['天津橋・逆渡洛水',0,0,'break',110],
  ['北岸・截斷援軍',-38,-51,'hunt',7],
  ['東營・護住真簿',39,-59,'hold',45],
  ['端門・破玄甲陣',0,-87,'break',120]
];
export function mandate(save){
  const step=save.east.step;
  return `<small>洛陽卷　／　建議 Lv.12</small>
    <h2>洛水雙簿</h2>
    <p>「阿姊，我把竹馬修好了。」</p>
    <p>洛陽驛丞送來一張軍糧簿。阿七死後的第三年，每月仍有人代他畫押。最後一筆旁邊，抄著那句只有姐姐讀過的家書。</p>
    <p>沈照月把紙翻過來。背面是數百個名字，每個名字旁，都畫著一匹小小的竹馬。</p>
    <p class="note">${capital.tale} 先守糧車可得軍醫，先截驛使增攻擊。斷籍侯以兩重封印護身，先破金圈中的掌印使。</p>
    ${cityRoster(save,capital)}<p>軍令　${step} / ${orders.length}　・　${save.east.wins?'已鎮守 '+save.east.wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="luoyang">${step?'續戰':'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">城門與洛水方位依隋唐洛陽中軸，城距壓縮，樓閣、軍營及妖異為創作。</p>`;
}

export class Luoyang extends Battle {
  constructor(world,save,small){
    super(capital,world,save,small);
    this.posts=[];this.arriving=false;
    this.orders=orders.slice();
    this.orderIndex=Math.min(orders.length,save.east.step);
    this.support=save.east.support;
    if(this.support&&orders[0][3]!==this.support)[this.orders[0],this.orders[1]]=[orders[1],orders[0]];
    this.currentOrder=operation(this);
    this.alternate=this.orderIndex?null:operation(this,1);
    this.recover=8;
    this.maxAttackersOverride=4;
    this.phase=0;
    this.wards=[];
    if(!this.orderIndex){
      this.squad({x:-6,z:160},10);
      this.squad({x:6,z:160},10);
    }
    if(this.orderIndex){
      const q=this.currentOrder||this.throne;
      this.hero.x=640+q.x*60;this.hero.y=500+(q.z+8)*60;
      this.hero.ground=world.floor(q.x,q.z+8);
      this.routes.update(point(this.hero));
    }
  }

  get mission(){return this.currentOrder}

  objective(){
    if(this.mission)return destination(this.mission);
    if(this.wards.length)return {...point(this.wards[0]),label:'掌印使'};
    return super.objective();
  }

  squad(center,count,post){
    const start=this.enemies.length;
    super.squad(center,count,post);
    for(const e of this.enemies.slice(start)){
      e.hp+=e.role==='elite'?32:7;
      e.maxHp=e.hp;
      e.damage+=5;
      e.speed*=1.22;
      e.recover=e.role==='elite'?1.12:1.46;
      if(e.role==='elite')e.turnRate=3.5;
    }
  }

  _damageEnemy(e,damage,hit,push){
    if(e===this.boss&&(this.wards.length||this.sealing))return;
    if(e===this.boss&&this.phase<2){
      // Clamp a phase before the engine can credit a kill, even during a flurry.
      const threshold=this.phase?240:480;
      e.hpFloor=threshold;
      super._damageEnemy(e,damage,hit,push);
      if(e.hp===threshold)this.sealing=true;
      return;
    }
    super._damageEnemy(e,damage,hit,push);
  }

  seal(){
    this.phase++;
    this.maxAttackersOverride=4+this.phase;
    this.sealing=false;
    const boss=this.boss;
    boss.hpFloor=0;
    boss.recover=1.1-.18*this.phase;
    boss.damage+=4;
    boss.speed+=16;
    boss.specialScale=.36;
    for(const sign of [-1,1]){
      const q=point(boss),p=this.near(q.x+sign*5,q.z+3);
      const keeper=this.spawn('elite',640+p.x*60,500+p.z*60,{
        hp:100+this.phase*25,damage:17,guard:true,ground:this.world.floor(p.x,p.z),speed:132,specialScale:.5
      });
      keeper.label='掌印使';
      this.wards.push(keeper);
    }
    this.message('封名陣　先擊破兩名掌印使');
  }

  encounter(at){
    const previous=this.orderIndex;
    advance(this,at);
    if(this.orderIndex!==previous){
      Object.assign(this.save.east,{step:this.orderIndex,support:this.support});
      if(this.orderIndex===3)this.message('糧車是空的　快去西埠找真簿！');
      if(this.orderIndex===6)this.message('冊上畫的竹馬，全朝著北方。');
    }
    if(this.mission)return;
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      Object.assign(this.boss,{hp:720,maxHp:720,damage:20,specialScale:.48});
    }
    if(this.sealing)this.seal();
    if(this.wards.length&&this.locked===this.boss)this.locked=this.wards[0];
    if(this.boss.hp>0&&this.phase&&this.time>=(this.surge||0)&&!this.wards.length){
      this.surge=this.time+7-this.phase;
      // A line telegraphed ahead of the moving player leaves the flanks open.
      const angle=this.hero.action==='run'?this.hero.facing:this.boss.facing;
      for(let i=-1;i<=this.phase;i++)this.hazards.push({
        x:at.x+Math.cos(angle)*i*3,z:at.z+Math.sin(angle)*i*3,
        owner:this.boss,radius:2.2,until:this.time+1.6+i*.14
      });
      this.message('追魂印　往兩側閃避');
    }
    if(this.wards.length){
      this.wards=this.wards.filter(e=>e.hp>0);
      if(!this.wards.length)this.message('封印破裂　快攻斷籍侯');
    }
    if(this.boss.hp===0){
      this.done=true;this.state='won';this.boss=null;
      this.save.east={wins:this.save.east.wins+1,step:0,support:null};
      this.save.trip.target='taiyuan';
      earn(this,1200);share(this);
      this._emit('cleared',{});this._emit('save',{});
    }else this.hazardsStep(at);
  }
}
