import { point, distance } from './director.js';
import { Acts, hunted, held, reached } from './acts.js';
import { share } from './growth.js';
import { cityRoster } from './deployment.js';

export const jin={
  id:'taiyuan',lead:'azure',record:'north',capital:true,rank:18,land:'taiyuan',music:'taiyuan',name:'太原晉陽',boss:'無面都尉',color:0xff924b,hazard:'軍令',
  start:[0,131],flags:[[0,103]],throne:[0,-88],count:0,share:300,
  incident:'晉陽三營　／　循鼓聲入營',tale:'從南營、東西空營到北營，找回被奪名的三百守軍。',
  camps:[[0,57],[0,-27],[0,-73]],ways:[['scouts','drums'],['torches','names'],['masks','charge']],
  openings:[
    [112,107,14,'南營伏兵','往北入營　迎擊伏兵'],
    [39,36,12,'空營守軍','往中營推進　迎擊守軍'],
    [-43,-40,12,'北營前軍','往北營推進　迎擊前軍']
  ]
};
export const camps=['南營','中營','北營'];
const post=[-31,90],beat=1.5;
const tents=[[-21,43],[21,43],[-21,17],[21,17],[-51,17],[-21,-9],[21,-9],[51,-9]];
// The real men use the nickname. The shadows only know what the roll says.
const friends=['石頭，鍋裡還有粥。','石頭，你還欠我兩文錢。','石頭，怎麼才來？','石頭，我的靴子呢？'];
const strangers=['裴將軍，三百人到齊。','請將軍點卯。','石頭將軍，末將在。','裴行川，念我的名字。'];

export function muster(save){
  const act=reached(save.north),{wins}=save.north;
  return `<small>太原卷　／　建議 Lv.18</small>
    <h2>空營點卯</h2>
    <p>「三百人到齊了。」</p>
    <p>汾河西岸，三座空營隔著暮色依次報數。裴行川翻開洛陽帶來的糧簿，聽到一個熟悉的聲音。三年前，他親手葬了那個人。</p>
    <p class="note">${jin.tale} 三段各有一次抉擇，都會改變最後一戰。都尉舉旗時，走進喊「石頭」的那面旗。認錯便會招來伏兵。</p>
    ${cityRoster(save,jin)}<p>戰段　${act} / 3　・　${wins?'已鎮守 '+wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="taiyuan">${act?'續戰　'+(camps[act]||jin.boss):'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">取景自晉陽古城西山與汾河之間。軍營、城樓形制及妖異為劇情創作。</p>`;
}

export class Taiyuan extends Acts {
  constructor(world,save,small){
    super(jin,world,save,small);
    this.maxAttackersOverride=4;
    this.echoes=[];
    this.floors=[480,240];
  }

  get sealed(){return this.echoes?.length>0}

  get command(){
    if(this.done)return '三營解圍';
    if(this.echoes.some(q=>q.occupied))return '先離開旗陣，再辨回聲';
    if(this.echoes.length)return '走進喊「石頭」的旗　'+this.echoes.map(q=>q.sign+'・'+q.name).join('　');
    return this.boss?'無面都尉　第 '+(this.phase+1)+' 勢':'前往北營點將臺';
  }

  objective(){
    if(this.mission)return super.objective();
    if(this.echoes.length===1)return {...this.echoes[0],label:'真旗・石頭'};
    if(this.echoes.length)return {...this.throne,label:'左右旗陣　循聲破咒'};
    return super.objective();
  }

  squad(center,count,from){
    // With every tent burnt nobody is left to answer his orders.
    if(this.boss&&this.picks[1]===hunted)return;
    const first=this.enemies.length;
    super.squad(center,count,from);
    for(const e of this.enemies.slice(first)){
      const elite=e.role==='elite';
      e.maxHp=e.hp+=elite?36:9;
      e.damage+=5;
      e.speed*=1.24;
      e.recover=elite?1.08:1.4;
    }
  }

  step(dt,input){
    const press=!!(input.attack||input.heavy);
    if(press&&!this.pressed&&!this.choosing)this.tap=true;
    this.pressed=press;
    super.step(dt,input);
    this.tap=false;
  }

  // Act one, hunt. Three riders of the enemy's word, three beacons to keep dark.
  scouts(m){
    Object.assign(m,{label:'斥候',goal:5,fallen:0});
    this.beacons=[[-37,56,'西臺'],[37,56,'東臺'],[3,44,'中臺'],[-37,121,'西南臺'],[37,121,'東南臺']].map(([x,z,name])=>({...this.near(x,z),name,progress:0,lit:false}));
    const send=(from,beacons)=>{
      this.wards=beacons.map((b,i)=>{
        this.squad(this.near(from[i][0],from[i][1]+(b.z>from[i][1]?5:-5)),4);
        return this.foe(...from[i],{label:'斥候',mark:'斥',hp:74,damage:13,ai:'external',speed:232,beacon:b});
      });
    };
    send([[-37,104],[37,104],[3,96]],this.beacons.slice(0,3));
    this.message('三名斥候要點烽火　按 R 騎馬攔截');
    this.run=at=>{
      for(const e of this.wards){
        const b=e.beacon;
        if(!e.hp||e.ai!=='external')continue;
        if(e.hp<e.maxHp){delete e.ai;e.speed=145;this.message('截住'+b.name+'的斥候');continue}
        if(distance(point(e),b)>.5)continue;
        b.progress=Math.min(1,b.progress+this.stepDt/6);
        if(b.progress<1)continue;
        b.lit=true;
        delete e.ai;e.speed=145;
        this.squad(this.near(b.x,b.z+3),8);
        this._emit('blast',{x:b.x,z:b.z,radius:4});
        this.message(b.name+'烽火亮了　伏兵出營');
      }
      this.wards=this.wards.filter(e=>e.hp>0);
      if(!this.wards.length&&!m.fallen){
        m.fallen=3;
        send([[-37,64],[37,64]],this.beacons.slice(3));
        this.message('還有兩名斥候往南跑　去攔');
      }
      m.progress=m.fallen?5-this.wards.length:3-this.wards.length;
      if(!this.wards.length)return this.finish('斥候全落網　真旗的位置問出來了');
      m.captain=this.wards.reduce((a,b)=>this.urgency(b,at)<this.urgency(a,at)?b:a);
      const lit=this.beacons.filter(b=>b.lit).length;
      m.hint='攔截斥候 '+m.progress+'/5'+(lit?'　烽火已亮 '+lit+' 處':'　別讓他們點著烽火');
    };
  }
  // A runner still heading for a beacon matters more than one already fighting.
  urgency(e,at){return distance(point(e),at)+(e.ai==='external'?0:60)}

  // Act one, hold. Strike as the ring closes. The sound drives the dead back.
  drums(m){
    const [x,z]=post;
    Object.assign(m,this.near(x,z),{radius:3.6,label:'戰鼓',mark:'鼓',goal:20,combo:0,beat:0,raid:0});
    this.message('站到戰鼓前　紅圈收攏時出招');
    this.run=at=>{
      const inside=distance(at,m)<=m.radius,off=this.time-m.beat;
      this.spots=[{x:m.x,z:m.z,radius:1.2,color:0xffe1a0}];
      if(!inside){
        m.beat=this.time+beat;m.struck=false;m.combo=0;
        m.hint='前往戰鼓　'+m.progress+'/'+m.goal;
        return;
      }
      if(this.time>=m.raid){
        m.raid=this.time+8;
        this.squad(this.near(m.x+(m.progress%2?8:-7),m.z+7),7);
      }
      if(this.tap&&!m.struck&&Math.abs(off)<.55){
        m.struck=true;
        if(Math.abs(off)<=.27)this.boom(m);
        else{m.combo=0;m.verdict=off<0?'早了':'晚了'}
      }
      // The drum keeps its own time, so the beat can be heard as well as seen.
      if(off>=0&&!m.heard){m.heard=true;if(!m.struck)this._emit('drumbeat',{soft:true})}
      if(off>.5){
        if(!m.struck)m.combo=0;
        m.beat+=beat;m.struck=m.heard=false;
      }
      const left=Math.max(0,m.beat-this.time)/beat;
      this.spots.push({x:m.x,z:m.z,radius:1.2+2.6*left,color:m.struck&&m.combo?0x8dffd9:0xff5b35});
      m.hint='擂鼓 '+m.progress+'/'+m.goal+(m.combo>1?'　連 '+m.combo:m.verdict?'　'+m.verdict:'')+'　紅圈收攏時出招';
      if(m.progress>=m.goal)this.finish('鼓聲傳遍三營　舊部跟著應鼓');
    };
  }

  boom(m){
    m.progress++;m.combo++;m.verdict='';
    const radius=Math.min(7.5,3.6+m.combo*.4);
    this._emit('blast',{x:m.x,z:m.z,radius});
    this._emit('drumbeat',{});
    for(const e of [...this.enemies])if(e.hp>0&&distance(point(e),m)<radius){
      this._damageEnemy(e,4+Math.min(6,m.combo),'special');
      this.stagger(e,.6);
    }
    this.heal(2);
  }

  // Act two, hunt. A torch that burns down, eight tents to feed it.
  torches(m,at){
    Object.assign(m,{label:'空營帳',mark:'火',goal:tents.length});
    this.tents=tents.map(([x,z])=>({x,z,lit:false}));
    this.fires=[];
    this.torch=16;
    this.lanes=[];
    m.next=this.time+7;
    for(const z of [30,4,-22])this.squad(this.near(0,z),8);
    this.message('騎馬貼著營帳跑　用火把點燃');
    this.run=at=>{
      const bare=this.tents.filter(t=>!t.lit);
      m.progress=m.goal-bare.length;
      if(this.mounted&&this.hero.action==='run')this.trample(at);
      if(this.torch>0){
        this.torch=Math.max(0,this.torch-this.stepDt);
        if(!this.torch)this.message('火把滅了　回火盆重點');
      }
      const goal=this.torch?bare.reduce((a,b)=>distance(b,at)<distance(a,at)?b:a):[-7.9,7.9].map(x=>({x,z:51})).reduce((a,b)=>distance(b,at)<distance(a,at)?b:a);
      const d=distance(goal,at);
      Object.assign(m,{x:goal.x,z:goal.z,label:this.torch?'空營帳':'火盆',mark:this.torch?'火':'盆'});
      this.spots=[{x:goal.x,z:goal.z,radius:this.torch?5.6:2.6,color:0xff9a3c}];
      m.hint=this.torch?'燒營 '+m.progress+'/'+m.goal+'　火把剩 '+Math.ceil(this.torch)+' 秒':'火把滅了　到火盆重新點燃';
      if(this.time>=m.next){
        m.next=this.time+7;
        const f=this.hero.facing,side=this._rand()<.5?-1:1,a=f+side*2.3;
        const aim={x:at.x+Math.cos(f)*9,z:at.z+Math.sin(f)*9};
        this.lanes.push({...this.near(aim.x+Math.cos(a)*24,aim.z+Math.sin(a)*24),to:this.near(aim.x-Math.cos(a)*9,aim.z-Math.sin(a)*9),until:this.time+1.5,riders:4});
        this.message('追騎來了　避開亮線');
      }
      this.sally();
      if(!this.torch){if(d<2.8){this.torch=16;this.message('火把重新點著')}return}
      if(d>=5.6)return;
      goal.lit=true;
      this.torch=16;
      this.fires.push({x:goal.x,z:goal.z,y:2.6,size:2.6});
      this._emit('blast',{x:goal.x,z:goal.z,radius:5});
      if(this.enemies.length<30)this.squad(this.near(goal.x-Math.sign(goal.x)*8,goal.z+4),5);
      if(bare.length===1)this.finish('空營燒盡　都尉叫不到人了');
    };
  }
  trample(at){
    for(const e of [...this.enemies])if(e.hp>0&&!(e.trod>this.time)&&distance(point(e),at)<1.5){
      e.trod=this.time+1;
      this._damageEnemy(e,9,'heavy',[26,18]);
      this.stagger(e,1);
    }
  }

  // Act two, hold. Eight faces, one way to tell them apart: listen.
  names(m){
    Object.assign(m,{label:'應卯的人',mark:'卯',goal:8,raid:this.time+9});
    const truth=[1,1,1,1,0,0,0,0];
    for(let i=7;i>0;i--){const j=Math.floor(this._rand()*(i+1));[truth[i],truth[j]]=[truth[j],truth[i]]}
    const tally=[0,0];
    this.lost=[[-7,24],[7,20],[-12,9],[12,5],[-6,-3],[6,-8],[-12,-17],[12,-21]].map(([x,z],i)=>{
      const p=this.near(x,z),real=!!truth[i];
      return {...p,origin:p,y:this.world.floor(p.x,p.z),state:'stand',cast:0,real,wait:0,line:(real?friends:strangers)[tally[+real]++]};
    });
    this.saved=0;
    this.message('走近聽他們說話　認得「石頭」的才是舊部');
    this.run=at=>{
      const near=this.lost.reduce((a,b)=>!a||distance(b,at)<distance(a,at)?b:a,null);
      m.progress=8-this.lost.length;
      if(this.time>=m.raid){
        m.raid=this.time+17;
        if(this.enemies.length<10)this.squad(this.near(at.x,at.z-12),4);
      }
      if(!near)return this.finish(this.saved?this.saved+' 名舊部歸隊　隨你去見都尉':'一個舊部也沒認出來　只能獨自往北');
      Object.assign(m,{x:near.x,z:near.z});
      const d=distance(near,at),heard=d<5.5;
      this.speech=heard?{x:near.x,y:near.y+2.5,z:near.z,text:near.line,left:near.wait/1.4}:null;
      m.hint='認人 '+m.progress+'/8　'+(heard?'舊部就站近　假的就打':'走近聽他說話');
      if(!heard)return;
      const alone=!this.enemies.some(e=>e.hp>0&&distance(point(e),at)<3.6);
      if(this.tap&&d<2.8&&alone)return this.answer(near,false);
      near.wait=d<2.2&&!['attack','heavy','special'].includes(this.hero.action)?near.wait+this.stepDt:0;
      if(near.wait>=1.4)this.answer(near,true);
    };
  }

  answer(s,trust){
    this.lost=this.lost.filter(q=>q!==s);
    this.speech=null;
    this._emit('aid',{target:s});
    if(s.real){
      if(!trust)return this.message('他低下頭　走回霧裡去了');
      this.saved++;this.heal(12);
      return this.message('「石頭，走，回營。」　舊部 '+this.saved+' 人');
    }
    const e=this.foe(s.x,s.z,{label:'白面兵',hp:trust?110:60,damage:14,speed:130});
    if(!trust){this.stagger(e,2);return this.message('白面裂了　打中假的')}
    this.hurtHero(12,{id:e.id});
    this.squad(s,4);
    this.message('認錯了　白面兵反撲');
  }

  // Act three, hunt. Whoever falls is called again unless all three are down at once.
  masks(m){
    Object.assign(m,{label:'白面校尉',goal:3});
    this.trio=[[-9,-58],[9,-58],[0,-66]].map(([x,z])=>this.foe(x,z,{label:'白面校尉',mark:'面',mask:true,hp:230,damage:14,speed:128}));
    this.wards=this.trio.slice();
    this.squad(this.near(0,-54),10);
    this.message('三名白面校尉同一條命　要一起打倒');
    this.run=at=>{
      for(const e of this.trio)if(e.down&&this.time>=e.down){
        e.down=0;e.hp=Math.ceil(e.maxHp*.6);e.intangible=e.fixed=false;e.lift=0;
        delete e.ai;e.action='chase';
        if(this.enemies.length<14)this.squad(this.near(point(e).x,point(e).z-4),3);
        this.message('有人喊了一聲卯　他又站起來了');
      }
      const down=this.trio.filter(e=>e.down),up=this.trio.filter(e=>!e.down);
      this.wards=up;
      m.progress=down.length;
      if(!up.length){
        for(const e of this.trio)this._emit('blast',{...point(e),radius:3});
        this.enemies=this.enemies.filter(e=>!e.mask);
        return this.finish('三張白面一起碎了　都尉的面具也裂了');
      }
      m.captain=up.reduce((a,b)=>distance(point(b),at)<distance(point(a),at)?b:a);
      m.hint='倒下 '+down.length+'/3　'+(down.length?Math.ceil(Math.min(...down.map(e=>e.down))-this.time)+' 秒後會再站起來':'先把三人都打到殘血');
    };
  }

  _damageEnemy(e,damage,hit,push){
    if(!e.mask)return super._damageEnemy(e,damage,hit,push);
    if(e.down)return;
    e.hpFloor=1;
    super._damageEnemy(e,damage,hit,push);
    if(e.hp>1)return;
    Object.assign(e,{down:this.time+9,intangible:true,fixed:true,ai:'external',action:'hit',lift:-.95});
    if(this.locked===e)this.locked=null;
    this._emit('blast',{...point(e),radius:2.2});
  }

  // Act three, hold. The colours stand still and the cavalry does not.
  charge(m){
    this.banner={...this.near(0,-55),hp:100,radius:4.5};
    Object.assign(m,{x:this.banner.x,z:this.banner.z,label:'真旗',mark:'旗',radius:6,goal:8,wave:0,next:this.time+2.5});
    this.lanes=[];
    this.message('守住真旗　亮線就是鐵騎的來路');
    const from=[[0,-92],[-43,-55],[43,-55]];
    this.run=at=>{
      const b=this.banner;
      if(m.wave<m.goal&&this.time>=m.next){
        const first=Math.floor(this._rand()*3),n=m.wave<5?1:2;
        for(let i=0;i<n;i++){
          const [x,z]=from[(first+i)%3];
          this.lanes.push({x,z,to:b,until:this.time+2,riders:n===1?4:3});
        }
        if(m.wave%3===1)this.squad(this.near(0,-66),4);
        m.wave++;
        m.next=this.time+6.5;
      }
      this.spots=[];
      this.sally();
      const riders=this.enemies.filter(e=>e.rider&&e.hp>0);
      m.progress=m.wave;
      m.hint='真旗 '+Math.ceil(b.hp)+'%　鐵騎 '+m.wave+'/'+m.goal+' 陣'+(this.lanes.length?'　看亮線':'');
      if(b.hp<=0)return this.fail();
      if(m.wave===m.goal&&!riders.length&&!this.lanes.length)this.finish('真旗還在　都尉的軍令壓不進旗下');
    };
  }

  // Horsemen show their line first, then ride it whatever stands in the way.
  sally(){
    for(const l of this.lanes){
      const b=l.to,a=Math.atan2(b.z-l.z,b.x-l.x);
      for(let i=1;i<7;i++){
        const k=(i/7+this.time*.35)%1;
        this.spots.push({x:l.x+(b.x-l.x)*k,z:l.z+(b.z-l.z)*k,radius:.9,color:0xff5b35});
      }
      if(this.time<l.until||l.sent)continue;
      l.sent=true;
      for(let i=0;i<l.riders;i++)this.spawn('runner',640+60*(l.x-Math.cos(a)*i*2.4),500+60*(l.z-Math.sin(a)*i*2.4),
        {hp:12,damage:11,ai:'external',rider:true,speed:460,lift:.8,facing:a,goal:b,ground:this.world.floor(l.x,l.z)});
    }
    this.lanes=this.lanes.filter(l=>this.time<l.until+1.2);
  }

  gallop(dt){
    const at=point(this.hero);
    for(const e of this.enemies)if(e.rider&&e.hp>0){
      const b=e.goal,left=this.march(e,b,dt);
      if(!e.spent&&distance(point(e),at)<1.15){e.spent=true;this.hurtHero(e.damage,{id:e.id})}
      if(left>1.1)continue;
      e.gone=true;
      if(b!==this.banner)continue;
      b.hp=Math.max(0,b.hp-2.7);
      this._emit('blast',{x:b.x,z:b.z,radius:2.4});
    }
    this.enemies=this.enemies.filter(e=>!e.gone);
  }

  _advanceEnemies(dt){
    for(const e of this.enemies)if(e.beacon&&e.ai==='external'&&e.hp>0&&distance(point(e),e.beacon)>.4)this.march(e,e.beacon,dt);
    if(this.lanes)this.gallop(dt);
    super._advanceEnemies(dt);
  }

  finish(text){
    this.beacons=this.lost=this.speech=this.lanes=this.trio=this.tents=null;
    super.finish(text);
  }

  _hurtHero(e){
    const before=this.hero.hp;
    super._hurtHero(e);
    if(this.hero.hp>=before||!this.mission)return;
    // A blow breaks the rhythm at the drum, and blows sparks off the torch.
    if(this.mission.combo)this.mission.combo=0;
    if(this.tents&&this.torch>0)this.torch=Math.max(.1,this.torch-2);
  }

  // Under the true colours his orders fall on nobody.
  hurtHero(damage,source={}){
    if(this.boss&&this.banner&&source.ground&&!source.id&&distance(point(this.hero),this.banner)<this.banner.radius)return false;
    return super.hurtHero(damage,source);
  }

  seal(){
    this.phase++;
    this.sealing=false;
    this.maxAttackersOverride=4+this.phase;
    this.boss.hpFloor=0;
    const real=this.phase===1?-1:1;
    this.echoes=[-1,1].map(side=>({x:side*14,z:-88,sign:side<0?'西':'東',name:side===real?'石頭':'裴將軍',real:side===real}))
      // The scouts gave away which standard is his own.
      .filter(q=>q.real||this.picks[0]!==hunted);
    for(const q of this.echoes)q.occupied=distance(point(this.hero),q)<4;
    this.message('都尉借名　走進喊「石頭」的旗陣');
  }

  duel(at){
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      Object.assign(this.boss,{hp:this.picks[2]===hunted?580:720,maxHp:720,damage:19,calm:true,specialScale:.47});
      if(this.picks[1]===held)for(let i=0;i<(this.record.saved||0);i++)
        this.join(this.near(this.throne.x+(i%2?1:-1)*(3+i),this.throne.z+4),i*.4);
      if(this.picks[2]===held)this.banner={...this.near(0,-80),hp:100,radius:4.5};
      this.pulse=this.time+6;
    }
    const boss=this.boss;
    if(this.sealing)this.seal();
    if(!boss.hp)return this.win('liangzhou',1800,share);
    for(const e of this.echoes)if(distance(at,e)>=4)e.occupied=false;
    const q=this.echoes.find(e=>!e.occupied&&distance(at,e)<4);
    if(q?.real){
      this.echoes=[];
      boss.damage+=2;boss.recover=1.5-this.phase*.2;
      this.heal(50);this.hero.energy=100;
      this.stagger(boss,2.6);
      this._emit('aid',{target:point(this.hero)});
      this.message('舊部應聲　白面裂開　快攻');
    }else if(q){
      this.echoes=this.echoes.filter(e=>e!==q);
      this.hurtHero(8,{id:boss.id});
      this.squad(q,7);this.message('假旗伏兵　快去另一面旗');
    }
    if(this.picks[0]===held&&this.time>=this.pulse){
      this.pulse=this.time+9;
      this.heal(8);
      this._emit('drumbeat',{});
      this._emit('blast',{...at,radius:8});
      for(const e of this.enemies)if(e!==boss&&distance(point(e),at)<8)this.stagger(e,1.4);
    }
    if(this.phase&&!this.echoes.length&&this.time>=(this.ring||0)){
      this.ring=this.time+10-this.phase;
      // One warning at a time: the ring replaces his falling orders.
      boss.cast=Math.max(boss.cast,this.ring-3);
      const center=point(boss);
      for(let i=0;i<8;i++){
        const a=this.time+i*Math.PI/4;
        this.hazards.push({owner:boss,x:center.x+5*Math.cos(a),z:center.z+5*Math.sin(a),radius:1.7,until:this.time+1.7});
      }
      this.message('點卯圈　貼近都尉或退開');
    }
    this.comrades();
    this.hazardsStep(at);
  }
}
