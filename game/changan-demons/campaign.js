import { routes, operation, advance, destination } from './operations.js';
import { Battle, point, distance } from './director.js';
import { Siege, siege } from './siege.js';
import { regions } from './regions.js';

// Each report points to the playable district. The posts, boss position and
// starting point used on the command map come from that same region.
export const chapters=[
  {
    id:'market',lead:'violet',title:'白日百鬼行',hour:'午時',landmark:'十字街',
    dispatch:'城外那兩行車轍，在西市十字街斷了。車上不見驛卒，車底卻走出一隊披甲的影子。最後一個回過頭，朝沈照月喊了一聲「阿姊」。',
    threat:'市鬼會灑下錢雨，留意腳下紅圈。',order:'迎擊西市影兵。急報傳來時，親自決定要救援驛車，還是追奪軍籍。',
    voices:[
      ['violet','那是阿七的聲音。可我弟弟，三年前就戰死了。'],
      ['jade','貨箱裡只有一本軍籍。每張紙上都印滿了手印。'],
      ['amber','少了一頁！往朱雀大街去的車上，還有一隻空箱。'],
      ['百相市鬼','一個活人的影子，換一個死人回家。你不肯換？']
    ],
    end:'市鬼倒下，帳上只剩半枚指印。照月記得，阿七幼時替她削竹馬，削掉了半截左拇指。那輛車已經過了坊門。'
  },
  {
    id:'zhuque',lead:'azure',title:'御道焚書',hour:'未時',landmark:'御道',
    dispatch:'朱雀大街上，第二輛車翻在槐樹下。朱鬣鎮獸銜著軍籍末頁奔向火陣，街邊的守軍竟紛紛轉身，替牠開道。',
    threat:'首陣一破，另一陣就會出兵。離開火紋，當心鎮獸引燃御道。',order:'破兩陣後臨場決斷。追截焚冊使奪取火印，或救出東側車隊的守軍。',
    voices:[
      ['azure','我認得那列隊法。後排全是當年的守門軍。'],
      ['amber','另一隊動了！別追車，先截住他們！'],
      ['jade','東街起火了！車上的守軍還在喊救命！'],
      ['azure','讓開火陣！那張紙在牠鬣毛裡！']
    ],
    end:'飛紅從焦紙上認出了平康坊的曲子。三年前，阿七從軍前一晚，就是在那座小院裡學會了最後兩句。'
  },
  {
    id:'pingkang',lead:'amber',title:'一曲喚故人',hour:'申時',landmark:'琴院',
    dispatch:'平康坊深處，有人接著焦紙上的半支曲子彈了下去。隔著簾子，阿七低頭調弦。照月剛喚了他的名字，滿院的影子都應了一聲。',
    threat:'狐君將兩處伏兵一起喚醒，院門狹窄。',order:'衝過院門，破兩陣合圍，守琴臺、護家書，逼出九尾狐君。',
    voices:[
      ['amber','簾子後面一個人也沒有。看地上！'],
      ['violet','你知道這支曲子，卻不知道阿七總彈錯哪個音。'],
      ['九尾狐君','他在曲江等你。帶上名冊，別讓那孩子再等了。'],
      ['九尾狐君','我只替人留住最後一面。要他們上陣的，另有其人。']
    ],
    end:'斷弦下壓著一封沒能送出的家書，紙角留著曲江舟戶的記號。信封上歪歪扭扭地寫著「阿姊親啟」。'
  },
  {
    id:'qujiang',lead:'jade',title:'曲江沉兵',hour:'酉時',landmark:'柳岸',
    dispatch:'循著信封上的舟印，四人追到曲江。船家指著水底，數百名披甲軍士正沿河床走向宮門。岸上一聲點名，便又有一道影子下水。',
    threat:'水陣未破時，暗潮會追著腳步湧起。',order:'閃開暗潮，破除沿岸兩陣，奪槳守岸，擊敗曲江龍女。',
    voices:[
      ['jade','水裡倒映的是丹鳳門。有人在那裡擂鼓。'],
      ['azure','水底那些人，連盔甲上的傷痕都一模一樣。'],
      ['violet','他們在搖頭。他們根本不想回來。'],
      ['曲江龍女','想救他們，就去攔住那個不肯散兵的人。']
    ],
    end:'龍女放開了纏住船槳的水草。水中浮起一枚舊令牌，牌上刻著「裴」。行川一眼便認出，那是父親的軍令。'
  },
  {
    id:'daming',lead:'azure',title:'父子陣前逢',hour:'次日清晨',landmark:'門前街',
    dispatch:'丹鳳門外，裴行川舉起令牌。對面那人也舉起一枚，一樣的缺口，一樣的「裴」字。三年前死守宮門的父親，今日竟領兵回來攻城。',
    threat:'都尉的守軍持盾列陣，號令一出便有援兵。',order:'破前陣與西翼，守東翼、破督軍，擊敗鬼門都尉。',
    voices:[
      ['azure','父親。當年是你教我，開城門是為了讓人回家。'],
      ['鬼門都尉','可我親手關上了門。他們在外面喊了一夜。'],
      ['violet','我弟弟也在外面。他留了信，我們一起讀。'],
      ['鬼門都尉','太遲了。殿上的獸尊，已經聽見鼓聲了。']
    ],
    end:'都尉把令牌交給行川，終於下了遲到三年的散兵令。入夜後，宮牆上卻又響起同一通鼓。這一次，城外的影子都沒有臉。'
  },
  {
    id:'siege',lead:'azure',title:'血戰丹鳳門',hour:'次夜三更',landmark:'三門防線',
    dispatch:'都尉已下散兵令，牆頭的戰鼓卻又響了。無面的影兵湧向三道宮門。這一夜，裴行川要守住父親當年關上的那扇門。',
    threat:'第三波分襲兩翼，第六波巨獸直取中門。',order:'守住三道門，擊退六波妖潮。按 Q 轉向急援。',
    voices:[
      ['azure','中門交給我。你們盯住兩翼，別讓它們繞過去！'],
      ['amber','左右兩邊都有腳步聲。騎馬還來得及！'],
      ['jade','中門正前方，那頭巨獸才是破門的主力！']
    ],
    end:'東方發白時，城門還在。門後的影子一個個朝家走去，只有阿七逆著人流，沿龍尾道拾級而上。他手裡還攥著最後一面軍旗。'
  },
  {
    id:'hanyuan',lead:'violet',title:'破曉歸名',hour:'破曉',landmark:'龍尾道',
    dispatch:'龍尾道盡頭，阿七把殘旗插在石階上。含元殿前，亡軍列隊，無人敢出聲。「阿姊，替我們點最後一次名。」第一縷日光落在軍籍上。',
    threat:'獸尊震怒時天罰連落，避開重疊的紅圈。',order:'收回兩旗，救亡軍、護名冊，擊敗蝕日獸尊。',
    voices:[
      ['violet','我來點名。聽見自己名字的，就回家吧。'],
      ['amber','每念一個名字，獸尊身上的甲就裂開一道。'],
      ['azure','最後一頁交給我。照月，去送你弟弟一程。'],
      ['阿七','阿姊，信拆開了嗎？我只寫了兩句。']
    ],
    end:'信裡寫著「阿姊，我把竹馬修好了。等我回家，咱們再跑一趟朱雀街。」\n\n又到西市開門的時候。照月提著竹馬走過十字街，日頭正高。這一回，每個人腳下都只有一道影子。'
  }
].map((c,index)=>({...c,index,number:'一二三四五六七'[index],
  region:c.id==='siege'?siege:regions.find(r=>r.id===c.id)}));

export const reinforcements={
  repair:['軍匠補門','每波間隙補 15 點耐久。'],
  intercept:['援軍截擊','妖兵體力減 25%，巨獸除外。']
};

class StoryBattle extends Battle {
  squad(center,count,post){
    const first=this.enemies.length;
    super.squad(center,count,post);
    const tier=this.chapter.index;
    for(const e of this.enemies.slice(first)){
      e.recover=(e.role==='elite'?1.95:2.25)-tier*.12;
      e.telegraphTime=(e.role==='elite'?.98:.9)-tier*.045;
      e.speed*=.9+tier*.045;
      e.damage+=Math.floor(tier/2);
    }
  }

  summon(){
    super.summon();
    const tier=this.chapter.index;
    this.boss.hp+=tier*22;
    this.boss.maxHp=this.boss.hp;
    this.boss.recover=1.55-tier*.095;
    this.boss.telegraphTime=1.08-tier*.045;
  }

  advanceOrders(at){advance(this,at)}

  get mission(){return this.posts.every(f=>f.taken)?this.currentOrder:null}

  objective(){
    return this.mission?destination(this.mission):super.objective();
  }

  begin(post){
    if(post.active)return;
    super.begin(post);
    if(this.area.id==='pingkang'){
      const other=this.posts.find(f=>!f.active);
      if(other)super.begin(other);
    }
    if(this.area.id==='qujiang'&&!this.nextTide)this.nextTide=this.time+1.6;
  }

  encounter(at){
    super.encounter(at);
    if(this.done){this.state='won';return}
    this.advanceOrders(at);
    if(this.area.id==='zhuque'&&this.posts.some(f=>f.taken)){
      const flank=this.posts.find(f=>!f.active);
      if(flank){
        this.begin(flank);
        this.message('御道告急　另一隊已出陣');
      }
    }
    if(this.nextTide&&this.time>=this.nextTide&&this.posts.some(f=>!f.taken)){
      this.nextTide=this.time+4.6;
      this.hazards.push({x:at.x,z:at.z,radius:2.7,until:this.time+1.55,owner:{hp:1,damage:9}});
      this.message('暗潮　跳躍或閃避');
    }
  }
}

class DecisionBattle extends StoryBattle {
  step(dt,input){
    if(!this.choosing)super.step(dt,input);
  }

  chooseRoute(kind){
    if(!this.choosing||!['hold','hunt'].includes(kind))return false;
    this.choosing=false;
    this.startRoute(kind);
    this._emit('save',{});
    return true;
  }
}

// The opening reuses the chapter checkpoint: 0 ambush or decision, 1 chosen route, 2 boss.
// Keep the district posts for scenery, but do not activate the flag encounters.
class MarketBattle extends DecisionBattle {
  prepare(index=0,choice=null){
    this.arriving=false;
    this.patrol=Infinity;
    for(const post of this.posts)Object.assign(post,{active:true,taken:true,hidden:true,alarm:0});
    this.orderIndex=Math.min(index,2);
    this.support=choice;
    this.enemies.length=0;
    this.choosing=false;
    this.currentOrder=null;
    if(this.orderIndex===2)return;
    if(choice)return this.startRoute(choice);
    this.currentOrder={...this.near(0,22),kind:'opening',label:'西市影兵',active:true,
      hint:'迎擊影兵　突破南街'};
    this.squad(this.currentOrder,6);
  }

  startRoute(kind){
    this.orderIndex=1;
    this.support=kind;
    const m=this.currentOrder=operation(this,kind==='hold'?0:1);
    m.active=true;
    if(kind==='hunt'){
      this.squad(this.near(-2,Math.max(9,Math.min(21,point(this.hero).z-7))),1);
      m.captain=this.enemies.at(-1);
      this.squad(this.near(0,14),8);
      Object.assign(m.captain,{label:'奪冊使',hp:85,maxHp:85,guard:false,ai:'external',speed:166});
      m.color=0xffbd57;
      m.hint='追上金印奪冊使　擊中截停';
      this.message('奪冊使往北逃了！');
    }else{
      m.progress=100;
      m.radius=3.2;
      this.message('護住驛車　別讓妖兵靠近車旁');
      this.advanceOrders(point(this.hero));
    }
  }

  advanceOrders(at){
    const order=this.mission;
    if(!order)return;
    if(order.kind==='opening'){
      if(this.kills>=3||at.z<=order.z){
        this.choosing=true;
        this._emit('save',{});
      }
      return;
    }
    if(order.kind==='hold'){
      if(!order.wave||!this.enemies.some(e=>e.hp>0)){
        if(order.wave===3)return this.finishRoute();
        this.squad(this.near(1,order.wave===1?29:6),8+order.wave*4);
        order.wave++;
      }
      const nearby=this.enemies.filter(e=>e.hp>0&&distance(point(e),order)<order.radius);
      if(nearby.length&&this.time>=order.next){
        order.next=this.time+1.5;
        order.progress=Math.max(0,order.progress-Math.min(12,3*nearby.length));
        this._emit('blast',{x:order.x,z:order.z,radius:order.radius});
        if(!order.progress){
          this.state='dead';this._emit('breached',{});return;
        }
      }
      order.hint='驛車 '+order.progress+'%　敵襲 '+order.wave+'/3　餘 '+this.enemies.length;
      return;
    }
    const c=order.captain;
    if(!c.hp)return this.finishRoute();
    if(c.ai==='external'&&(c.hp<c.maxHp||point(c).z<=-5)){
      delete c.ai;
      if(c.hp===c.maxHp){
        this.squad(this.near(0,-8),10);
        this.message('奪冊使已召來援兵');
      }else this.message('截住了！奪回軍籍');
      order.hint='擊敗奪冊使　破除錢雨';
    }
  }

  _advanceEnemies(dt){
    const m=this.mission,c=m?.captain;
    if(c?.ai==='external'&&c.hp===c.maxHp){
      c.facing=-Math.PI/2;c.y-=c.speed*dt;
    }
    const march=[],hero=point(this.hero);
    if(m?.active&&m.kind==='hold')for(const e of this.enemies){
      if(e.action!=='chase'||e.engaged||distance(point(e),m)<2.4||distance(point(e),hero)<3)continue;
      e.ai='external';march.push(e);
    }
    super._advanceEnemies(dt);
    for(const e of march){
      delete e.ai;
      const p=point(e);
      e.facing=Math.atan2(m.z-p.z,m.x-p.x);
      e.x+=Math.cos(e.facing)*e.speed*dt;e.y+=Math.sin(e.facing)*e.speed*dt;
    }
  }

  finishRoute(){
    this.orderIndex=2;
    this.currentOrder=null;
    this.hero.energy=100;
    this.message(this.support==='hold'?'金吾衛已脫困　往北合擊市鬼':'軍籍到手　市鬼錢雨已破');
    this._emit('save',{});
  }

  summon(){
    super.summon();
    if(this.support==='hunt'){
      this.boss.cast=Infinity;
      this.message('軍籍鎮咒　錢雨已破');
    }else{
      for(const side of [-1,1]){
        const p=this.near(this.throne.x+side*2.5,this.throne.z+1);
        this.allies.push({...p,y:this.world.floor(p.x,p.z),cast:this.time});
      }
      this.message('金吾衛馳援　引市鬼靠近守軍');
    }
  }
}

class AvenueBattle extends DecisionBattle {
  prepare(index=0,choice=null){
    this.orderIndex=Math.min(index,3);
    this.support=choice;
    this.alternate=null;
    this.choosing=false;
    this.currentOrder=null;
    if(this.orderIndex===3)return;
    if(choice)return this.startRoute(choice,this.orderIndex);
    // A pending order keeps the boss from spawning on the last flag.
    this.currentOrder={...this.posts[1],kind:'opening',active:true,label:'御道急報',hint:'兩陣已破'};
    this.choosing=this.posts.every(p=>p.taken);
  }

  startRoute(kind,index=1){
    this.support=kind;
    this.orderIndex=index;
    const m=this.currentOrder=operation(this,kind==='hunt'?0:index);
    this.nextFire=this.time+2;
    if(kind==='hunt'&&index===1){
      const p=point(this.hero);
      this.squad(this.near(Math.min(30,p.x+9),Math.max(-21,Math.min(24,p.z))),1);
      m.captain=this.enemies.at(-1);
      Object.assign(m.captain,{hp:112,maxHp:112,guard:false,ai:'external',speed:226,label:'焚冊使'});
      m.active=true;
      m.hint='騎馬追將　命中可截停';
      const lead=point(m.captain);
      this.squad(this.near(lead.x-4,lead.z+3),9);
    }else{
      m.hint=kind==='hunt'?'穿過火線　取回火印':'救援第 '+index+' 輛車　擊破金印';
    }
    this.message(m.hint);
  }

  _advanceEnemies(dt){
    const runner=this.mission?.captain;
    if(runner?.ai==='external'&&runner.hp===runner.maxHp){
      runner.x+=runner.speed*dt;
      runner.facing=0;
    }
    super._advanceEnemies(dt);
  }

  ignite(p){
    this.hazards.push({x:p.x,z:p.z,radius:2.75,until:this.time+1.65,owner:{hp:1,damage:10},flame:true});
  }

  advanceOrders(at){
    const m=this.mission;
    if(!m)return;
    if(!this.orderIndex){
      this.choosing=true;
      this._emit('save',{});
      return;
    }
    const chase=this.support==='hunt',c=m.captain;
    if(chase&&this.orderIndex===1){
      if(c.hp>0){
        if(c.ai==='external'&&(c.hp<c.maxHp||point(c).x>=51)){
          delete c.ai;
          if(c.hp===c.maxHp){
            this.squad(point(c),12);
            this.message('焚冊使點起烽火　伏兵殺到');
          }
          m.hint='擊敗焚冊使　奪取火印';
        }
        if(this.time>=this.nextFire){
          this.ignite(c.ai==='external'?point(c):at);
          this.nextFire=this.time+1.25;
        }
        return;
      }
    }else{
      if(this.time>=this.nextFire){
        for(const dx of [-5,0,5])this.ignite({x:at.x+dx,z:at.z});
        this.nextFire=this.time+4.5;
      }
      if(!m.active){
        if(distance(at,m)>m.radius)return;
        if(chase){
          this._emit('aid',{target:{...m,y:this.world.floor(m.x,m.z)}});
        }else{
          const first=this.enemies.length;
          this.squad(m,13);
          m.captain=this.enemies[first];
          Object.assign(m.captain,{label:'縛魂校尉',hp:92,maxHp:92});
          m.active=true;
          m.hint='擊破縛魂校尉　解救守軍';
          return;
        }
      }else if(c.hp>0)return;
      if(!chase){
        this.allies.push({x:m.x,z:m.z,y:this.world.floor(m.x,m.z),cast:this.time});
        this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+20);
      }
    }
    if(this.orderIndex===1)this.startRoute(this.support,2);
    else{
      this.currentOrder=null;
      this.orderIndex=3;
      this.hero.energy=100;
      this.message(chase?'火印到手　鎮獸失去護甲':'守軍已脫困　合力壓制火陣');
    }
    this._emit('save',{});
  }

  summon(){
    super.summon();
    if(this.support==='hunt'){
      this.boss.armor=false;
      this.message('火印破甲　可打斷鎮獸攻勢');
    }else{
      for(const dx of [-3,3]){
        const p=this.near(this.throne.x+dx,this.throne.z);
        this.allies.push({...p,y:this.world.floor(p.x,p.z),cast:this.time});
      }
      this.message('守軍列陣　鎮獸每次僅能引燃一處');
    }
  }

  curse(boss,at){
    const before=this.hazards.length;
    super.curse(boss,at);
    if(this.support==='hold')this.hazards.splice(before+1);
    for(let i=before;i<this.hazards.length;i++)this.hazards[i].flame=true;
  }
}

class StorySiege extends Siege {
  deploy(){
    super.deploy();
    if(this.save.reinforcement==='intercept'){
      for(const e of this.enemies)if(e.role!=='boss')e.hp=e.maxHp*.75;
    }
  }

  encounter(){
    const waiting=this.nextWave;
    super.encounter();
    if(!waiting&&this.nextWave&&this.save.reinforcement!=='intercept'){
      this.gate=Math.min(100,this.gate+15);
      this.message('軍匠補門　整軍再戰');
    }
  }
}

export function startChapter(chapter,world,save,small){
  const area=chapter.region;
  const Stage=chapter.id==='market'?MarketBattle:chapter.id==='zhuque'?AvenueBattle:StoryBattle;
  const battle=area.defense?new StorySiege(world,save,small,chapter):new Stage(area,world,save,small,chapter);
  battle.chapter=chapter;
  if(!area.defense){
    battle.maxAttackersOverride=chapter.index<2?2:chapter.index>=4?4:3;
    battle.orders=routes[chapter.id].slice();
    battle.orderIndex=0;
    if(battle instanceof DecisionBattle)battle.prepare();
    else{
      battle.currentOrder=operation(battle);
      battle.alternate=operation(battle,1);
    }
  }
  battle.speech=0;
  return battle;
}

export function restore(b,c){
  if(!c||c.id!==b.chapter.id)return;
  if(b.chapter.id==='market'){
    b.prepare(c.index,c.index?c.support:null);
    b.choosing=!!c.choosing&&!c.index;
    return;
  }
  if(b.area.defense){
    b.enemies.length=0;
    b.waveIndex=c.wave-1;
    b.gate=c.gate;
    b.deploy();
    return;
  }
  for(const [i,post] of b.posts.entries())if(c.flags[i]){
    post.taken=post.active=true;
    b.arriving=false;
    b.allies.push({...post,y:b.world.floor(post.x,post.z),cast:0});
  }
  if(b.chapter.id==='zhuque'){
    if(c.flags.every(Boolean)){
      const p=b.posts[1];
      b.hero.x=640+p.x*60;b.hero.y=500+p.z*60;
      b.hero.ground=b.world.floor(p.x,p.z);
      b.routes.update(p);
    }
    return b.prepare(c.index,c.index?c.support:null);
  }
  if(c.index){
    if(b.orders[0][3]!==c.support)[b.orders[0],b.orders[1]]=[b.orders[1],b.orders[0]];
    b.orderIndex=Math.min(c.index,b.orders.length);
    b.currentOrder=operation(b);
    b.alternate=null;
    b.support=c.support;
    b.recover=8;
  }
}

export function completeChapter(battle){
  if(!battle.chapter||!battle.done||battle.state!=='won')return;
  battle.save.checkpoint=null;
  battle.save.story=Math.max(battle.save.story,battle.chapter.index+1);
  if(battle.save.story===chapters.length&&battle.save.trip.seal){
    battle.save.trip.seal=null;
    battle.save.trip.target='luoyang';
  }
}

// Keep the lines on a separate clock so a chain of attack names cannot erase
// a field report. Deliver both lines even when two flags fall in one strike.
export function fieldReport(battle){
  const beat=battle.area.defense?1+Number(battle.waveIndex>=3)+Number(battle.waveIndex===battle.waveCount):
    battle.boss?4:battle.chapter.id==='market'?1+battle.orderIndex:1+battle.posts.filter(f=>f.taken).length;
  if(beat<=battle.speech||battle.state!=='play')return null;
  return battle.chapter.voices[battle.speech++];
}
