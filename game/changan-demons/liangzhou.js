import { Battle, point, distance } from './director.js';
import { advance, destination, operation } from './operations.js';
import { earn, profile, stats } from './growth.js';

export const liang={
  id:'liangzhou',capital:true,land:'liangzhou',music:'liangzhou',name:'涼州商道',rank:24,
  boss:'噤聲駝王',color:0xfac76a,hazard:'沙暴',start:[0,151],flags:[[0,121]],throne:[0,-94],count:0,
  incident:'涼州卷　百里無鈴　／　先救一隊',tale:'西路護藥得醫援，東路斬將增攻勢。兩隊皆須護送過渠。'
};
const orders=[
  ['西路・保住藥材',-20,123,'hold',32],
  ['東路・攔下收鈴使',20,123,'hunt',6],
  ['藥隊・護送過渠',-20,113,'escort',89],
  ['絹隊・護送過渠',20,113,'escort',89],
  ['驛市・解圍',0,5,'break',106],
  ['染坊・追截奪聲使',-36,-24,'hunt',7],
  ['東廊・守護舊鈴',34,-48,'hold',39],
  ['關城・破風沙陣',0,-69,'break',135]
];
const lines={
  '西路':'藥商　「還好藥沒散。姑娘，你的鈴是從哪來的？」',
  '東路':'絹商　「他拿走了鈴，我就想不起家鄉了。」',
  '藥隊':'藥商　「這個結，我只見你娘打過。」',
  '絹隊':'絹商　「她說，若有個紅衣姑娘來，別叫她過關。」',
  '驛市':'燕飛紅　「我只想問她，怎麼沒來接我。」',
  '染坊':'沈照月　「鈴上兩行字。過關留聲，還鄉留名。」',
  '東廊':'燕飛紅　「娘姓……奇怪，我明明記得的。」',
  '關城':'噤聲駝王　「把你最想喚的那個名字留下。」'
};
export function caravan(save){
  const {step,wins}=save.hexi,hero=profile(save);
  return `<small>涼州卷　／　建議 Lv.24</small>
    <h2>百里無鈴</h2>
    <p>「娘說，天黑前聽見鈴，就知道她回來了。」</p>
    <p>燕飛紅把軍靴裡那枚駝鈴繫上行囊。過了涼州界，整條商道忽然安靜下來。藥商和絹商都在朝她揮手，兩座橋上卻只有一串腳印。</p>
    <p class="note">${liang.tale} 隨駝隊的青圈前進，遇阻先破金印。城下按順序踏入旗陣，留意雷達上的日、月、星。</p>
    <p>${stats(hero)}<br>軍令　${step} / ${orders.length}　・　${wins?'已鎮守 '+wins+' 次':'尚未鎮守'}</p>
    ${hero.level<liang.rank?'<p class="note">目前低於建議等級，可在「武將」換將，或回驛路討伐妖軍練等。</p>':''}
    <button class="gold" data-travel="liangzhou">${step?'續戰':'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">取景參照河西綠洲與唐代雙峰駝俑。橋市、城樓與妖異為創作。</p>`;
}

export class Liangzhou extends Battle {
  constructor(world,save,small){
    super(liang,world,save,small);
    this.posts=[];this.arriving=false;
    this.orders=orders.slice();
    this.orderIndex=save.hexi.step;
    this.support=save.hexi.support;
    if(this.support==='hunt'){
      [this.orders[0],this.orders[1]]=[this.orders[1],this.orders[0]];
      this.eastFirst();
    }
    this.currentOrder=operation(this);
    this.alternate=this.orderIndex?null:operation(this,1);
    this.recover=8;this.phase=0;this.maxAttackersOverride=6;
    this.bells=[];this.sequence=[];
    this.caravans=this.orders.slice(2,4).map(([,x,z],i)=>({x,z:this.orderIndex>i+2?24:z,walking:false}));
    if(this.orderIndex){
      const q=this.mission||this.throne,p=this.near(q.kind==='escort'?q.x-Math.sign(q.x)*3:q.x,q.z+10);
      this.hero.x=640+p.x*60;this.hero.y=500+p.z*60;
      this.hero.ground=world.floor(p.x,p.z);
      this.routes.update(point(this.hero));
    }else for(const x of [-7,7])this.squad({x,z:134},11);
  }
  eastFirst(){
    [this.orders[2],this.orders[3]]=[this.orders[3],this.orders[2]];
  }
  get mission(){return this.currentOrder}
  get command(){
    if(this.done)return '駝鈴復響';
    if(this.insideBell&&this.insideBell.sign===this.sequence[0])return '先離開旗陣，再循旗語入陣';
    if(this.sequence.length)return (this.phase===2?'無聲・':'循鈴・')+this.sequence.join(' → ');
    return this.boss?'噤聲駝王　第 '+(this.phase+1)+' 勢':'前往城門迎戰駝王';
  }
  objective(){
    if(this.mission){
      const goal=destination(this.mission),p=point(this.hero);
      // The second caravan is on the far bank. Guide the player back over
      // the nearer bridge before turning towards the other caravan.
      const crossing=p.z<69&&goal.z>69?1:p.z>47&&goal.z<47?-1:0;
      if(crossing){
        const x=p.x<0?-20:20,aligned=Math.abs(x-p.x)<4;
        return {x,z:58+(aligned?14:-14)*crossing,label:aligned?'沿橋過渠':x<0?'西橋橋頭':'東橋橋頭'};
      }
      return goal;
    }
    if(this.sequence.length)return {...this.bells.find(q=>q.sign===this.sequence[0]),label:'踏入「'+this.sequence[0]+'」陣'};
    return this.boss?{...point(this.boss),label:liang.boss}:this.done?null:this.throne;
  }
  squad(center,count,post){
    const first=this.enemies.length;
    super.squad(center,count,post);
    for(const e of this.enemies.slice(first)){
      const elite=e.role==='elite';
      e.maxHp=e.hp+=elite?52:14;
      e.damage+=7;e.speed*=1.32;
      e.recover=elite?.94:1.23;e.telegraphTime=elite?.79:.73;
    }
  }
  escort(m,at){
    const train=this.caravans.find(q=>q.x===m.x);
    train.walking=false;
    m.active=true;m.radius=6;
    m.inside=distance(at,m)<=m.radius;
    if(m.captain?.hp===0)m.captain=null;
    m.crowded=false;
    if(!m.inside||m.captain)return;
    if(m.wave<3&&m.progress>=m.wave*32){
      if(this.enemies.length>this.limit-12){m.crowded=true;return}
      const first=this.enemies.length;
      this.squad({x:m.x,z:m.z-7},12);
      m.captain=this.enemies[first];
      m.captain.hp=m.captain.maxHp=170;
      m.wave++;this.message('駝隊受阻　擊破金印妖將');
      return;
    }
    train.walking=true;
    m.progress=Math.min(m.goal,m.progress+this.stepDt*3.1);
    train.z=m.z=113-m.progress;
    if(m.progress>=m.goal)train.walking=false;
  }
  _damageEnemy(e,damage,source,push){
    if(e===this.boss){
      if(this.sequence.length)return;
      e.hpFloor=[800,400,0][this.phase];
    }
    super._damageEnemy(e,damage,source,push);
    if(e===this.boss&&e.hpFloor&&e.hp===e.hpFloor){
      this.phase++;this.maxAttackersOverride++;
      this.sequence=this.phase===1?['日','月']:['星','日','月'];
      if(this.support==='hunt')this.sequence.reverse();
      this.bells=['日','月','星'].map((sign,i)=>({sign,x:(i-1)*15,z:i===1?-81:-99,color:[0xffb646,0x85e3ff,0xe9a2ff][i]}));
      this.insideBell=this.bells.find(q=>distance(point(this.hero),q)<4);
      this.message(this.phase===1?'循鈴破陣　依序踏入兩旗':'萬籟俱寂　看旗語破陣');
    }
  }
  encounter(at){
    const old=this.orderIndex;
    advance(this,at);
    if(old!==this.orderIndex){
      if(!old&&this.support==='hunt'){
        this.eastFirst();
      }
      Object.assign(this.save.hexi,{step:this.orderIndex,support:this.support});
      this.message(lines[this.orders[old][0].slice(0,2)]);
    }
    if(this.mission)return;
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      Object.assign(this.boss,{hp:1200,maxHp:1200,damage:24,specialScale:.43});
    }
    if(!this.boss.hp){
      this.done=true;this.state='won';this.boss=null;
      this.save.hexi={step:0,support:null,wins:this.save.hexi.wins+1};
      this.save.trip.target='dunhuang';
      earn(this,2400);
      this._emit('cleared',{});this._emit('save',{});return;
    }
    const q=this.bells.find(b=>b.sign===this.sequence[0]);
    if(this.insideBell&&distance(at,this.insideBell)>=4)this.insideBell=null;
    if(q&&this.insideBell!==q&&distance(at,q)<4){
      this.sequence.shift();
      if(this.phase===1)this._emit('chime',{});
      this._emit('aid',{target:{...q,y:0}});
      if(!this.sequence.length){
        this.bells=[];
        this.boss.hpFloor=0;this.boss.damage+=2;this.boss.recover=.99-this.phase*.14;
        this.stagger(this.boss,2.6);this.message('裂鈴開　趁勢反擊');
      }
    }
    if(this.phase&&this.time>=(this.gust||0)){
      this.gust=this.time+8-this.phase;
      for(let i=-4;i<=4;i++)this.hazards.push({owner:this.boss,x:at.x+i*3,z:at.z,radius:1.8,until:this.time+1.8+i*.12});
    }
    this.hazardsStep(at);
  }
}
