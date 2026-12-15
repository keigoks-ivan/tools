import { Battle, point, distance } from './director.js';
import { destination } from './operations.js';
import { earn, share } from './growth.js';
import { cityRoster } from './deployment.js';

export const capital={
  id:'luoyang',lead:'violet',record:'east',capital:true,rank:12,land:'luoyang',music:'luoyang',name:'東都洛陽',boss:'斷籍侯',color:0xffb548,hazard:'天罰',
  start:[0,183],flags:[[0,140]],throne:[0,-106],count:0,
  incident:'東都卷　洛水雙簿　／　按 R 騎馬',tale:'從定鼎門北上，沿天街渡洛水，取回端門前的軍糧簿。'
};
// Three acts, each with one decision. The save keeps the old nine-step scale,
// so a step from an earlier version reopens the act that contained it.
export const acts=['天街','洛水','端門'];
export const actOf=save=>Math.floor(save.east.step/3);
const hunted='hunt',held='hold';
const eyes=[[-30,-62],[30,-62],[0,-44]];
const readings=[[-24,-56,'西階'],[24,-56,'東階']];

export function mandate(save){
  const act=actOf(save);
  return `<small>洛陽卷　／　建議 Lv.12</small>
    <h2>洛水雙簿</h2>
    <p>「阿姊，我把竹馬修好了。」</p>
    <p>洛陽驛丞送來一張軍糧簿。阿七死後的第三年，每月仍有人代他畫押。最後一筆旁邊，抄著那句只有姐姐讀過的家書。</p>
    <p>沈照月把紙翻過來。背面是數百個名字，每個名字旁，都畫著一匹小小的竹馬。</p>
    <p class="note">${capital.tale} 天街、洛水、端門三段各有一次抉擇，都會改變最後一戰。斷籍侯以兩重封印護身，先破金圈中的掌印使。</p>
    ${cityRoster(save,capital)}<p>戰段　${act} / 3　・　${save.east.wins?'已鎮守 '+save.east.wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="luoyang">${act?'續戰　'+(acts[act]||'斷籍侯'):'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">城門與洛水方位依隋唐洛陽中軸，城距壓縮，樓閣、軍營及妖異為創作。</p>`;
}

export class Luoyang extends Battle {
  constructor(world,save,small){
    super(capital,world,save,small);
    this.posts=[];this.arriving=false;
    this.act=actOf(save);
    this.picks=(save.east.picks||[]).slice(0,this.act);
    while(this.picks.length<this.act)this.picks.push(save.east.support||held);
    this.support=this.picks[0]||null;
    this.maxAttackersOverride=4;
    this.phase=0;
    this.recover=8;
    this.wards=[];
    this.choosing=false;
    if(this.act){
      const [x,z]=[[],[0,72],[0,-31],[0,-98]][this.act];
      this.hero.x=640+x*60;this.hero.y=500+z*60;
      this.hero.ground=world.floor(x,z);
      this.hero.facing=-Math.PI/2;
      this.routes.update(point(this.hero));
    }
    this.open();
  }

  // Kept for the menus and the score, which count in the old units.
  get orderIndex(){return this.act*3}
  get mission(){return this.currentOrder}

  open(){
    this.wards=[];
    this.currentOrder=null;
    if(this.act>2)return;
    const [z,line,count,label,hint]=[
      [160,150,14,'定鼎門伏兵','沿天街往北　迎擊伏兵'],
      [50,47,12,'洛水南岸','往北到洛水　迎擊伏兵'],
      [-46,-43,12,'端門前軍','往端門推進　迎擊前軍']
    ][this.act];
    this.currentOrder={...this.near(0,z),line,kind:'opening',active:true,radius:5,label,hint,first:this.kills};
    for(const side of [-1,1])this.squad(this.near(side*6,z),count/2);
  }

  step(dt,input){
    if(!this.choosing)super.step(dt,input);
  }

  chooseRoute(kind){
    if(!this.choosing||![held,hunted].includes(kind))return false;
    this.choosing=false;
    this.picks[this.act]=kind;
    this.support=this.picks[0];
    const m=this.currentOrder={kind,active:true,radius:5,progress:0,goal:1,x:0,z:0};
    this[[['chase','haul'],['bridge','quayside'],['array','reading']][this.act][kind===hunted?0:1]](m,point(this.hero));
    return true;
  }

  objective(){
    if(this.mission)return destination(this.mission);
    if(this.wards.length)return {...point(this.wards[0]),label:this.wards[0].label};
    return super.objective();
  }

  foe(x,z,more){
    const p=this.near(x,z),e=this.spawn('elite',640+p.x*60,500+p.z*60,{ground:this.world.floor(p.x,p.z),guard:false,...more});
    e.maxHp=e.hp;
    return Object.assign(e,more);
  }

  // Act one, hunt. A horse closes the gap that feet cannot.
  chase(m,at){
    Object.assign(m,{color:0xffbd57,label:'假驛使',blocks:[122,97,70],hint:'按 R 騎馬　追上假驛使'});
    m.captain=this.foe(0,Math.min(146,at.z-13),{label:'假驛使',hp:170,damage:15,ai:'external',speed:330});
    this.wards=[m.captain];
    this.message('假驛使往天津橋逃了　按 R 騎馬');
    this.run=()=>{
      const c=m.captain,z=point(c).z;
      if(!c.hp)return this.finish('假驛使伏誅　名冊到手');
      if(c.ai!=='external')return;
      if(m.blocks.length&&z<m.blocks[0]){
        const block=m.blocks.shift();
        this.squad(this.near(m.blocks.length%2?5:-5,block+3),6);
      }
      if(c.hp<c.maxHp||z<42){
        delete c.ai;
        c.speed=150;
        if(c.hp===c.maxHp){
          this.squad(this.near(0,46),14);
          this.message('他逃到橋頭　伏兵全出來了');
        }else this.message('截住了　擊敗假驛使');
        m.hint='擊敗假驛使';
      }
    };
  }

  // Act one, hold. The cart moves only while someone walks beside it.
  haul(m,at){
    const start=Math.min(146,at.z-4);
    this.cart={...this.near(0,start),radius:3.4,progress:100,next:0,pull:1,rolling:false,raids:[start-7,start-25,start-43]};
    Object.assign(m,{color:0x78ffe2,mark:'車',label:'真糧車',radius:7,x:this.cart.x,z:start,goal:start-84});
    this.message('走在糧車旁　車才會往前');
    this.run=at=>{
      const c=this.cart;
      if(!this.stripCart(c))return;
      if(c.raids.length&&c.z<=c.raids[0]){
        c.raids.shift();
        for(const side of [-1,1])this.squad(this.near(side*9,c.z-13),4);
        this.message('敵襲　別讓妖兵搬空糧車');
      }
      const crowd=this.enemies.filter(e=>e.hp>0&&distance(point(e),c)<c.radius).length,near=distance(at,c)<m.radius;
      c.rolling=near&&crowd<2;
      if(c.rolling)c.z-=2.1*this.stepDt;
      m.z=c.z;
      m.progress=start-c.z;
      m.hint='存糧 '+c.progress+'%　'+(crowd>1?'車被圍住　先清車旁':near?'還有 '+Math.ceil(c.z-84)+' 步':'回到糧車旁');
      if(c.z<=84){
        c.rolling=false;c.safe=true;
        this.finish('糧車到了洛水　軍醫隨行');
      }
    };
  }

  // Act two, hunt. The bridge is narrow and every banner keeps calling.
  bridge(m){
    Object.assign(m,{color:0xffbd57,label:'斷籍旗將',goal:3});
    this.cart=null;
    this.wards=[20,0,-20].map((z,i)=>this.foe(0,z,{label:'斷籍旗將',mark:'旗',banner:true,hp:96,damage:14,ai:'external',fixed:true,facing:Math.PI/2,call:this.time+3+i*2}));
    for(const z of [23,4])this.squad(this.near(0,z),5);
    this.message('衝上橋　砍倒三名旗將');
    this.run=at=>{
      this.wards=this.wards.filter(e=>e.hp>0);
      m.progress=3-this.wards.length;
      if(!this.wards.length)return this.finish('三旗都倒了　斷籍侯召不到援兵');
      m.captain=this.wards.reduce((a,b)=>distance(point(a),at)<distance(point(b),at)?a:b);
      for(const e of this.wards)if(this.time>=e.call){
        e.call=this.time+7;
        const p=point(e);
        this._emit('blast',{x:p.x,z:p.z,radius:2.4});
        if(this.enemies.length<16)this.squad(this.near(p.x,p.z+2),2);
      }
      m.hint='奪橋 '+m.progress+'/3　旗將不倒　援兵不停';
    };
  }

  // Act two, hold. Two landings, one rider.
  quayside(m){
    Object.assign(m,{color:0x78ffe2,kind:'guard',mark:'守'});
    this.cart=null;
    this.quays=[-40,42].map((x,i)=>({...this.near(x,40),hp:100,lost:false,name:'西東'[i]+'渡'}));
    for(const q of this.quays)for(const side of [-1,1]){
      const p=this.near(q.x+side*2.4,q.z-2);
      this.allies.push({...p,y:this.world.floor(p.x,p.z),cast:this.time,quay:q});
    }
    this.raid={wave:0,next:0};
    this.message('兩處渡口同時起火　騎馬來回救援');
    this.run=at=>{
      const r=this.raid;
      if(r.wave<5&&this.time>=r.next){
        const heavy=(r.wave+(at.x>0?0:1))%2;
        this.quays.forEach((q,i)=>{
          if(q.lost)return;
          const first=this.enemies.length;
          this.squad(this.near(q.x+(i?-1:1)*13,q.z+5),i===heavy?6:3);
          for(const e of this.enemies.slice(first))e.quay=q;
        });
        r.wave++;
        r.next=this.time+12;
      }
      for(const q of this.quays){
        if(q.lost)continue;
        const n=this.enemies.filter(e=>e.hp>0&&distance(point(e),q)<5).length;
        q.hp=Math.max(0,q.hp-Math.min(4,n)*.5*this.stepDt);
        q.alarm=n>0;
        if(q.hp)continue;
        q.lost=true;
        this.allies=this.allies.filter(a=>a.quay!==q);
        this._emit('blast',{x:q.x,z:q.z,radius:6});
        this.message(q.name+'失守　保住另一處');
      }
      this.alliesStep();
      const open=this.quays.filter(q=>!q.lost);
      if(!open.length){this.state='dead';this._emit('breached',{});return}
      // Stay with the landing under attack until it is clear, so the marker does not flicker.
      if(!this.called||this.called.lost||!this.called.alarm)this.called=open.sort((a,b)=>(b.alarm||0)-(a.alarm||0)||a.hp-b.hp)[0];
      const call=this.called;
      Object.assign(m,{x:call.x,z:call.z,label:call.name});
      m.hint=this.quays.map(q=>q.name+(q.lost?'失守':' '+Math.ceil(q.hp)+'%')).join('　')+'　第 '+r.wave+'/5 批';
      if(r.wave===5&&(this.time>=r.next||!this.enemies.some(e=>e.hp>0))){
        this.saved=open.length;
        this.finish('守住 '+open.length+' 處渡口　守軍過河助戰');
      }
    };
  }

  // Act three, hunt. The general cannot be cut while his eyes are lit.
  array(m){
    Object.assign(m,{color:0xffbd57,label:'陣眼',goal:3});
    this.quays=null;
    this.warden=this.foe(0,-70,{label:'玄甲將',hp:260,damage:19,speed:138,armor:true});
    this.wards=eyes.map(([x,z])=>this.foe(x,z,{label:'陣眼',mark:'陣',hp:80,prop:true,ai:'external',fixed:true}));
    this.eyes=this.wards.map(e=>({...point(e),hp:e.hp,maxHp:e.hp,down:false,unit:e}));
    this.squad(this.near(0,-62),8);
    this.message('玄甲將砍不動　順著光找陣眼');
    this.run=at=>{
      for(const q of this.eyes){
        q.hp=q.unit.hp;
        if(q.hp>0||q.down)continue;
        q.down=true;
        this._emit('blast',{x:q.x,z:q.z,radius:4});
        this.squad(this.near(q.x*.6,q.z-4),5);
        const left=this.eyes.filter(e=>!e.down).length;
        this.message(left?'陣眼破了　還有 '+left+' 處':'三處陣眼全破　快攻玄甲將');
        if(!left)this.stagger(this.warden,3);
      }
      this.wards=this.wards.filter(e=>e.hp>0);
      m.progress=3-this.wards.length;
      m.captain=this.wards.length?this.wards.reduce((a,b)=>distance(point(a),at)<distance(point(b),at)?a:b):this.warden;
      m.hint=this.wards.length?'破陣眼 '+m.progress+'/3　避開玄甲將':'玄甲將破甲　快攻';
      if(!this.warden.hp)this.finish('玄甲陣散了　斷籍侯少了護甲');
    };
  }

  // Act three, hold. The men in black armour still answer to their own names.
  reading(m){
    Object.assign(m,{mark:'簿',radius:3.2,goal:8,done:0});
    this.quays=null;
    const next=()=>{
      const [x,z,label]=readings[m.done],first=this.enemies.length;
      Object.assign(m,this.near(x,z),{label:label+'讀簿',progress:0,relief:false});
      this.squad(this.near(x,z-5),8+m.done*2);
      this.company=this.enemies.slice(first);
    };
    next();
    this.message('站進青圈展簿念名　出招會中斷');
    this.run=at=>{
      const busy=['attack','heavy','special','airSlash','plunge'].includes(this.hero.action),inside=distance(at,m)<=m.radius;
      this.ledger=inside&&!busy;
      if(this.ledger)m.progress=Math.min(m.goal,m.progress+this.stepDt);
      if(!m.relief&&m.progress>=m.goal/2){
        m.relief=true;
        const first=this.enemies.length;
        this.squad(this.near(m.x+(m.done?8:-8),m.z-4),5);
        this.company.push(...this.enemies.slice(first));
      }
      m.hint='念名 '+(m.done+1)+'/2　'+(!inside?'前往'+m.label.slice(0,2):busy?'出招中　簿子合上':Math.floor(100*m.progress/m.goal)+'%');
      if(m.progress<m.goal)return;
      this.ledger=false;
      // Called by name, they lay the armour down and walk off the field.
      this.enemies=this.enemies.filter(e=>!this.company.includes(e));
      this._emit('blast',{x:m.x,z:m.z,radius:6});
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+20);
      if(++m.done===readings.length)return this.finish('玄甲軍散了　追魂印失去名字');
      next();
      this.message('他們聽見名字　放下兵器　往東階');
    };
  }

  _hurtHero(e){
    const before=this.hero.hp,m=this.mission;
    super._hurtHero(e);
    if(m?.mark==='簿'&&m.progress&&this.hero.hp<before)m.progress=Math.max(0,m.progress-1.2);
  }

  finish(text){
    this.act++;
    this.run=null;
    this.ledger=false;
    this.allies=this.allies.filter(a=>!a.quay);
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+40);
    this.hero.energy=100;
    // A whole act used to hand out far more kills, so each one now pays its share.
    earn(this,220);
    Object.assign(this.save.east,{step:this.act*3,support:this.picks[0],picks:this.picks.slice(),saved:this.saved||this.save.east.saved||0});
    this._emit('aid',{target:point(this.hero)});
    this.open();
    this.message(text);
    this._emit('save',{});
  }

  _advanceEnemies(dt){
    const c=this.mission?.captain;
    if(c?.label==='假驛使'&&c.ai==='external'&&c.hp>0){
      c.facing=-Math.PI/2;
      c.y-=c.speed*dt;
    }
    if(this.cart&&!this.cart.safe)return this.raidCart(this.cart,dt,()=>super._advanceEnemies(dt));
    // Raiders keep to the landing they were sent for until the hero is close.
    const march=[],at=point(this.hero);
    if(this.quays)for(const e of this.enemies){
      if(!e.quay||e.quay.lost||e.action!=='chase'||e.engaged||distance(point(e),e.quay)<2.6||distance(point(e),at)<3)continue;
      e.ai='external';march.push(e);
    }
    super._advanceEnemies(dt);
    for(const e of march){
      delete e.ai;
      const p=point(e);
      e.facing=Math.atan2(e.quay.z-p.z,e.quay.x-p.x);
      e.x+=Math.cos(e.facing)*e.speed*dt;e.y+=Math.sin(e.facing)*e.speed*dt;
    }
  }

  squad(center,count,post){
    // Without banners on the bridge nobody answers the lord's call.
    if(this.boss&&this.picks[1]===hunted)return;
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
    if(e===this.warden&&this.wards.length){
      this._emit('guard',{x:e.x,y:e.y,enemyId:e.id,damage:0,source:typeof hit==='string'?hit:hit.source,hp:e.hp});
      return;
    }
    if(e===this.boss&&this.phase<2){
      // Clamp a phase before the engine can credit a kill, even during a flurry.
      const threshold=this.phase?140:280;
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
    boss.recover=1.5-.2*this.phase;
    boss.damage+=2;
    boss.speed+=8;
    // He holds the seal in place. Only his curses reach past it.
    boss.ai='external';
    boss.specialScale=.36;
    // The captured roll leaves one seal without a keeper.
    for(const sign of this.picks[0]===hunted?[1]:[-1,1]){
      const q=point(boss),p=this.near(q.x+sign*5,q.z+3);
      const keeper=this.spawn('elite',640+p.x*60,500+p.z*60,{
        hp:80+this.phase*20,damage:13,guard:true,ground:this.world.floor(p.x,p.z),speed:132,specialScale:.5
      });
      keeper.label='掌印使';
      this.wards.push(keeper);
    }
    this.message('封名陣　先擊破'+(this.wards.length>1?'兩名':'')+'掌印使');
  }

  encounter(at){
    if(this.picks[0]===held&&this.time>=this.recover){
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+8);
      this.recover=this.time+8;
    }
    const m=this.mission;
    if(m?.kind==='opening'){
      if(this.kills-m.first>=6||at.z<=m.line){
        this.choosing=true;
        this._emit('save',{});
      }
      return;
    }
    if(m)return this.run(at);
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      const bare=this.picks[2]===hunted;
      Object.assign(this.boss,{hp:bare?340:420,maxHp:420,damage:12,calm:true,specialScale:.48});
      if(this.picks[1]===held)for(let i=0;i<2*(this.save.east.saved||1);i++){
        const p=this.near(this.throne.x+(i%2?1:-1)*(3+i),this.throne.z+4);
        this.allies.push({...p,y:this.world.floor(p.x,p.z),cast:this.time+i*.4});
      }
    }
    if(this.sealing)this.seal();
    if(this.wards.length&&this.locked===this.boss)this.locked=this.wards[0];
    if(this.boss.hp>0&&this.phase&&this.time>=(this.surge||0)&&!this.wards.length&&this.picks[2]!==held){
      this.surge=this.time+9-this.phase;
      // One warning at a time: this replaces the falling bolts, it does not join them.
      this.boss.cast=Math.max(this.boss.cast,this.surge);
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
      if(!this.wards.length){
        this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+60);
        this.hero.energy=100;
        delete this.boss.ai;
        this.stagger(this.boss,2.5);
        this._emit('aid',{target:point(this.hero)});
        this.message('封印破裂　生命回復　快攻斷籍侯');
      }
    }
    if(this.boss.hp===0){
      this.done=true;this.state='won';this.boss=null;
      this.save.east={wins:this.save.east.wins+1,step:0,support:null,picks:[],saved:0};
      this.save.trip.target='taiyuan';
      earn(this,1200);share(this);
      this._emit('cleared',{});this._emit('save',{});
    }else{
      const shield=this.wards.length||this.sealing,hp=this.boss.hp;
      this.alliesStep();
      // Comrades respect the seals exactly as the hero's blows do.
      const floor=this.phase?140:280;
      if(shield)this.boss.hp=hp;
      else if(this.phase<2&&this.boss.hp<=floor){this.boss.hp=floor;this.sealing=true}
      this.hazardsStep(at);
    }
  }
}
