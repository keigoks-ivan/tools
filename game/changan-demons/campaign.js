import { routes, operation, advance, destination } from './operations.js';
import { Battle, point, distance } from './director.js';
import { Siege, siege } from './siege.js';
import { regions } from './regions.js';
import { earn, share } from './growth.js';

// Each report points to the playable district. The posts, boss position and
// starting point used on the command map come from that same region.
export const chapters=[
  {
    id:'market',lead:'violet',prize:75,title:'白日百鬼行',hour:'午時',landmark:'十字街',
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
    id:'pingkang',lead:'amber',prize:480,title:'一曲喚故人',hour:'申時',landmark:'琴院',
    dispatch:'平康坊深處，有人接著焦紙上的半支曲子彈了下去。隔著簾子，阿七低頭調弦。照月剛喚了他的名字，滿院的影子都應了一聲。',
    threat:'狐君每放一次幻影，就有三名妖兵現身。',order:'衝過院門。急報傳來時，決定要找出狐影的真身，還是抱走那張會彈真曲的琴。',
    voices:[
      ['amber','簾子後面一個人也沒有。看地上！'],
      ['violet','你知道這支曲子，卻不知道阿七總彈錯哪個音。'],
      ['九尾狐君','他在曲江等你。帶上名冊，別讓那孩子再等了。'],
      ['九尾狐君','我只替人留住最後一面。要他們上陣的，另有其人。']
    ],
    end:'斷弦下壓著一封沒能送出的家書，紙角留著曲江舟戶的記號。信封上歪歪扭扭地寫著「阿姊親啟」。'
  },
  {
    id:'qujiang',lead:'jade',prize:290,title:'曲江沉兵',hour:'酉時',landmark:'柳岸',
    dispatch:'循著信封上的舟印，四人追到曲江。船家指著水底，數百名披甲軍士正沿河床走向宮門。岸上一聲點名，便又有一道影子下水。',
    threat:'龍女會在你腳下引來暗潮，看見水圈就離開。',order:'沿柳岸往東。急報傳來時，決定要截斷岸上的點名聲，還是把水裡的人帶回來。',
    voices:[
      ['jade','水裡倒映的是丹鳳門。有人在那裡擂鼓。'],
      ['azure','水底那些人，連盔甲上的傷痕都一模一樣。'],
      ['violet','他們在搖頭。他們根本不想回來。'],
      ['曲江龍女','想救他們，就去攔住那個不肯散兵的人。']
    ],
    end:'龍女放開了纏住船槳的水草。水中浮起一枚舊令牌，牌上刻著「裴」。行川一眼便認出，那是父親的軍令。'
  },
  {
    id:'daming',lead:'azure',prize:380,title:'父子陣前逢',hour:'次日清晨',landmark:'門前街',
    dispatch:'丹鳳門外，裴行川舉起令牌。對面那人也舉起一枚，一樣的缺口，一樣的「裴」字。三年前死守宮門的父親，今日竟領兵回來攻城。',
    threat:'盾陣正面打不動，鼓聲一響就往前壓。都尉號令一出便有援兵。',order:'往宮門推進。急報傳來時，決定要繞過盾陣斬鼓，還是舉起父親的令牌叫守軍散去。',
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
    id:'hanyuan',lead:'violet',prize:510,title:'破曉歸名',hour:'破曉',landmark:'龍尾道',
    dispatch:'龍尾道盡頭，阿七把殘旗插在石階上。含元殿前，亡軍列隊，無人敢出聲。「阿姊，替我們點最後一次名。」第一縷日光落在軍籍上。',
    threat:'獸尊震怒時天罰連落，避開重疊的紅圈。',order:'沿御道往大殿走。急報傳來時，決定要引天罰砸碎鎖名碑，還是追著日光替亡軍點名。',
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
    this.temper(this.enemies.slice(first));
  }

  temper(units){
    const tier=this.chapter.index;
    for(const e of units){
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
    this.beat=0;
    if(!this.save.story)this.hero.energy=0;
    this.squad(this.currentOrder,6);
  }

  // Three beats before the decision: cut down a patrol, clear a crowd with the
  // ultimate, then one shadow turns around and calls out.
  encounter(at){
    super.encounter(at);
    if(this.boss?.rage&&!this.save.story&&!this.relief){
      this.relief=true;
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+40);
      this.hero.energy=100;
      this._emit('lesson',{id:'special'});
      this.message('市鬼發狂了　金吾衛遞上傷藥　絕技就緒');
    }
  }

  openingBeat(at){
    const left=this.enemies.filter(e=>e.hp>0).length,order=this.currentOrder;
    if(!this.beat&&left<=3){
      this.beat=1;this.beatAt=this.time;
      for(const [x,z] of [[-6,-9],[6,-9],[0,9]])this.squad(this.near(at.x*.3+x,at.z+z),8);
      this.message('影兵從街口圍上來了');
      this._emit('lesson',{id:'charge'});
    }else if(this.beat===1){
      if(!this.filled&&(this.time>this.beatAt+5||left<24)){
        this.filled=true;this.hero.energy=100;
        this._emit('lesson',{id:'special'});
      }
      if(left>2||this.time<this.beatAt+3)return;
      this.beat=2;this.beatAt=this.time;
      this._emit('lesson',{id:''});
      for(const e of this.enemies)if(e.hp>0)this._damageEnemy(e,999,'attack');
      // Somewhere open, just beside the line of sight, with his back turned.
      const ahead=this.eye===undefined?-Math.PI/2:this.eye+Math.PI;
      const spots=[.42,-.42,.8,-.8,1.6,-1.6,2.3,-2.3,3.1].map(turn=>({x:at.x+4.6*Math.cos(ahead+turn),z:at.z+4.6*Math.sin(ahead+turn)}));
      const open=spots.find(q=>distance(q,this.near(q.x,q.z))<.3&&this.world.visible({x:at.x,y:this.world.floor(at.x,at.z)+1.4,z:at.z},{x:q.x,y:this.world.floor(q.x,q.z)+1.4,z:q.z}));
      const p=open||this.near(at.x,at.z-4.6);
      const shade=this.spawn('grunt',640+p.x*60,500+p.z*60,{hp:1,label:'回頭的影兵',intangible:true,fixed:true,ai:'external',
        ground:this.world.floor(p.x,p.z),facing:Math.atan2(p.z-at.z,p.x-at.x)});
      shade.action='idle';this.caller=shade;
      this.hero.facing=ahead;
      Object.assign(order,{x:p.x,z:p.z,label:'有人在喊',hint:'有人在喊她'});
      this._emit('save',{});
    }else if(this.beat===2&&this.time<this.beatAt+8.6){
      const p=point(this.caller);
      if(this.time>this.beatAt+1.5)this.caller.facing=Math.atan2(at.z-p.z,at.x-p.x);
    }else if(this.beat===2){
      this.choosing=true;
      this._emit('save',{});
    }
  }

  startRoute(kind){
    this.orderIndex=1;
    this.support=kind;
    // Coming back to a saved decision, the patrol has already been dealt with.
    this.enemies=this.beat?this.enemies.filter(e=>e!==this.caller):[];
    const m=this.currentOrder=operation(this,kind==='hold'?0:1);
    m.active=true;
    this._emit('lesson',{id:kind==='hunt'?'ride':'dodge'});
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
      // New players first have to find the cart. Give them the time to ride there.
      if(!this.save.story)m.pull=1;
      this.message('護住驛車　別讓妖兵靠近車旁');
      this.advanceOrders(point(this.hero));
    }
  }

  advanceOrders(at){
    const order=this.mission;
    if(!order)return;
    if(order.kind==='opening'){
      this.openingBeat(at);
      return;
    }
    if(order.kind==='hold'){
      if(!order.wave||!this.enemies.some(e=>e.hp>0)){
        if(order.wave===3)return this.finishRoute();
        this.squad(this.near(1,order.wave===1?29:6),8+order.wave*4);
        order.wave++;
      }
      if(!this.stripCart(order))return;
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
    if(m?.active&&m.kind==='hold')this.raidCart(m,dt,()=>super._advanceEnemies(dt));
    else super._advanceEnemies(dt);
  }

  finishRoute(){
    this.orderIndex=2;
    this.currentOrder=null;
    this.hero.energy=100;
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+45);
    this._emit('lesson',{id:'dodge'});
    this.message(this.support==='hold'?'金吾衛已脫困　往北合擊市鬼':'軍籍到手　市鬼錢雨已破');
    this._emit('save',{});
  }

  summon(){
    super.summon();
    if(!this.save.story){
      // The first officer of the game should look frightening and forgive mistakes.
      this.boss.hp=this.boss.maxHp=230;
      this.boss.damage=Math.round(this.boss.damage*.4);
    }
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

// Both routes share one courtyard. 0 ambush or decision, 1 and 2 the
// chosen route, 3 boss. An older checkpoint keeps its support and never moves back.
const tuning=[[6,-3,'東廊'],[0,-8,'北堂'],[0,10,'院門外']];
class CourtBattle extends DecisionBattle {
  prepare(index=0,choice=null,strings=7){
    this.arriving=false;
    this.patrol=Infinity;
    for(const post of this.posts)Object.assign(post,{active:true,taken:true,hidden:true,alarm:0});
    this.orderIndex=Math.min(index,3);
    this.support=choice;
    this.strings=strings;
    this.enemies.length=0;
    this.guises=[];
    this.accused=this.qin=this.currentOrder=null;
    this.choosing=false;
    if(this.orderIndex===3)return;
    if(choice)return this.startRoute(choice,this.orderIndex);
    this.currentOrder={...this.near(0,-.5),kind:'opening',label:'院中影兵',active:true,hint:'衝過院門　迎擊影兵'};
    this.squad(this.currentOrder,7);
  }

  startRoute(kind,index=1){
    this.support=kind;
    this.orderIndex=index;
    const m=this.currentOrder=operation(this,kind==='hunt'?0:index);
    m.color=kind==='hunt'?0xffbd57:0x58ffe0;
    if(kind==='hunt'){
      m.active=true;
      m.mark='辨';
      m.hint=(index===1?'':'狐影會走動　')+'看腳下　只有真身有影子';
      this.nextFoxes=this.time+6;
    }else{
      m.mark='琴';
      m.radius=1.7;
      if(index===1){
        this.qin={x:m.x,z:m.z,carried:false,ready:0};
        m.hint='往西側琴臺取琴';
      }else{
        this.qin={carried:true};
        this.aim(m);
        this.foxes(m,5);
      }
    }
    this.message(m.hint);
  }

  foxes(center,count){
    const pack=[];
    for(let i=0;i<count&&this.enemies.length<this.limit;i++){
      const p=this.near(center.x+2.4*Math.sin(i*2.4),center.z+2.4*Math.cos(i*2.4));
      const e=this.spawn('runner',640+p.x*60,500+p.z*60,{hp:9,evade:.24,damage:6,speed:145,ground:this.world.floor(p.x,p.z)});
      e.cooldown+=i*.12;
      pack.push(e);
    }
    this.temper(pack);
  }

  // Every apparition wears the same body. Only the true one casts a shadow.
  conjure(){
    const n=this.orderIndex+2,truth=Math.floor(this._rand()*n),turn=this._rand()*Math.PI*2;
    for(let i=0;i<n;i++){
      const angle=turn+i*Math.PI*2/n;
      const p=this.near(5.2*Math.sin(angle),-2+5*Math.cos(angle));
      const e=this.spawn('grunt',640+p.x*60,500+p.z*60,{ai:'external',fixed:true,intangible:true,hp:60,
        facing:Math.atan2(-2-p.z,-p.x),ground:this.world.floor(p.x,p.z)});
      Object.assign(e,{guise:true,truth:i===truth,look:0,angle,label:'撫琴影'});
      this.guises.push(e);
    }
    this.steady=this.time+.8;
  }

  // A wide swing can catch two of them. The true body then takes precedence.
  _damageEnemy(e,damage,hit,push){
    if(!e.guise)return super._damageEnemy(e,damage,hit,push);
    if(hit?.source==='art')return;
    if(!e.intangible&&this.clear(e,this.hero)&&!this.accused?.truth)this.accused=e;
  }

  seek(m){
    const c=m.captain;
    if(c){
      if(c.hp>0)return;
      if(this.orderIndex===1){this.startRoute('hunt',2);this._emit('save',{});return}
      return this.finishRoute();
    }
    if(this.time>=this.nextFoxes){
      this.nextFoxes=this.time+9;
      if(this.enemies.length-this.guises.length<6)this.foxes(m,4);
    }
    if(!this.guises.length){
      if(this.time>=m.next)this.conjure();
      return;
    }
    if(this.time>=this.steady)for(const e of this.guises)e.intangible=false;
    const e=this.accused;
    if(!e)return;
    for(const g of this.guises)if(!e.truth||g!==e)this._emit('blast',{...point(g),radius:1.3});
    this.enemies=this.enemies.filter(g=>!g.guise||e.truth&&g===e);
    this.guises=[];
    this.accused=null;
    if(!e.truth){
      this.foxes(point(e),3);
      m.next=this.time+1.6;
      this.message('假影碎裂　狐妖反撲');
      return;
    }
    delete e.ai;
    const hp=48+this.orderIndex*16;
    Object.assign(e,{guise:false,fixed:false,label:'狐影使',hp,maxHp:hp,speed:138,damage:9});
    this.temper([e]);
    this.stagger(e,1);
    m.captain=e;
    m.hint='真身現形　擊敗狐影使';
    this.message(m.hint);
  }

  _advanceEnemies(dt){
    if(this.orderIndex===2)for(const e of this.guises){
      e.angle+=.3*dt;
      const p=point(e),x=5.2*Math.sin(e.angle)-p.x,z=-2+5*Math.cos(e.angle)-p.z;
      const pace=Math.min(1,2.1*dt/Math.max(.001,Math.hypot(x,z)));
      e.facing=Math.atan2(z,x);
      e.x+=x*pace*60;e.y+=z*pace*60;
    }
    super._advanceEnemies(dt);
  }

  aim(m){
    if(!this.qin.carried){
      Object.assign(m,{x:this.qin.x,z:this.qin.z,label:'落地的琴'});
      m.hint='拾回古琴　餘 '+this.strings+' 弦';
      return;
    }
    const [x,z,label]=tuning[m.progress];
    Object.assign(m,this.near(x,z),{label:label+'弦位'});
    m.hint='抱琴往'+label+'　'+(m.progress+1)+'/3　餘 '+this.strings+' 弦';
  }

  _hurtHero(e){
    const before=this.hero.hp;
    super._hurtHero(e);
    if(!this.mission||!this.qin?.carried||this.hero.hp>=before||this.state!=='play')return;
    const p=point(this.hero);
    this.qin={x:p.x,z:p.z,carried:false,ready:this.time+.9};
    this.strings--;
    this.aim(this.mission);
    if(!this.strings){this.state='dead';this._emit('breached',{});return}
    this.message('琴落地　斷了一弦');
  }

  carry(m,at){
    const q=this.qin;
    if(!q.carried){
      if(this.time<q.ready||distance(at,q)>1.5)return;
      if(this.orderIndex===1){this.startRoute('hold',2);this._emit('save',{});return}
      this.qin={carried:true};
      this.aim(m);
      return;
    }
    if(distance(at,m)>m.radius)return;
    this._emit('blast',{x:m.x,z:m.z,radius:6.5});
    for(const e of this.enemies)if(distance(point(e),m)<6.5)this.stagger(e,2.4);
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+12);
    this.hero.energy=Math.min(100,this.hero.energy+25);
    m.progress++;
    if(m.progress===m.goal)return this.finishRoute();
    this.aim(m);
    this.foxes(m,4+m.progress);
    this.message('琴聲定影　下一處'+m.label);
  }

  advanceOrders(at){
    const m=this.mission;
    if(!m)return;
    if(m.kind==='opening'){
      if(this.routed(at.z<=m.z)){
        this.choosing=true;
        this._emit('save',{});
      }
    }else if(this.support==='hunt')this.seek(m);
    else this.carry(m,at);
  }

  finishRoute(){
    this.orderIndex=3;
    this.currentOrder=null;
    this.hero.energy=100;
    this.message(this.support==='hunt'?'狐影已斷　九尾狐君不再暴走':'曲子補全　琴聲能定住幻影');
    this._emit('save',{});
  }

  summon(){
    super.summon();
    if(this.support==='hunt'){
      this.boss.calm=true;
      this.message('狐影已斷　九尾狐君不再暴走');
    }else{
      // Strings spent here belong to this attempt. A reload restores the saved count.
      this.notes=this.strings;
      this.qin={carried:true};
      this.message('待狐君放出幻影　琴聲自會定住牠');
    }
  }

  curse(boss,at){
    const cast=boss.cast,before=this.hazards.length;
    super.curse(boss,at);
    if(!this.notes||boss.cast===cast)return;
    this.notes--;
    this.hazards.length=before;
    for(const e of this.enemies)if(distance(point(e),point(boss))<7)this.stagger(e,e===boss?1.7:3);
    this._emit('blast',{...point(boss),radius:5});
    this.message(this.notes?'琴聲定影　快攻狐君　餘 '+this.notes+' 弦':'最後一弦已斷　當心幻影');
    if(!this.notes)this.qin=null;
  }
}

const clampTo=(n,min,max)=>Math.max(min,Math.min(max,n));

// Water covers the bank up to this far inland. The line of lost soldiers must be
// clear of it when the tide lands, so leading more at once takes more nerve.
const flood=4.6;
class LakeBattle extends DecisionBattle {
  prepare(index=0,choice=null){
    this.arriving=false;
    this.patrol=Infinity;
    for(const post of this.posts)Object.assign(post,{active:true,taken:true,hidden:true,alarm:0});
    this.orderIndex=Math.min(index,2);
    this.support=choice;
    this.enemies.length=0;
    this.lost=[];
    this.wards=[];
    this.tide=this.currentOrder=null;
    this.alone=this.choosing=false;
    if(this.orderIndex===2)return;
    if(choice)return this.startRoute(choice);
    this.currentOrder={...this.near(-5,8),kind:'opening',label:'水中影兵',active:true,hint:'沿柳岸往東　迎擊影兵'};
    this.squad(this.currentOrder,8);
  }

  shore(x){
    const [west,east,north,south]=this.world.bounds;
    x=clampTo(x,west,east);
    let z=north;
    while(z<south&&!this.world.pass(x,z))z+=.25;
    return z;
  }

  startRoute(kind){
    this.support=kind;
    this.orderIndex=1;
    const m=this.currentOrder=operation(this,kind==='hunt'?0:1);
    if(kind==='hunt'){
      Object.assign(m,{active:true,color:0xffbd57,names:0});
      [-18,-6,7,19].forEach((x,i)=>{
        const p=this.near(x,this.shore(x)+3.4),first=this.enemies.length;
        this.squad(p,4);
        const e=this.enemies[first];
        if(!e)return;
        Object.assign(e,{ai:'external',fixed:true,guard:false,label:'點名使',mark:'號',hp:52,maxHp:52,call:this.time+3+i*1.2});
        this.wards.push(e);
      });
      this.muster(m,point(this.hero));
    }else{
      Object.assign(m,{mark:'岸',radius:2.6});
      this.lost=[-16,-8,0,9,16].map(x=>{
        const p=this.near(x,this.shore(x)+1.2);
        return {...p,y:this.world.floor(p.x,p.z),origin:p,state:'wait'};
      });
      this.trail=[];
      const [west,east]=this.world.bounds;
      this.tide={west,shore:Array.from({length:Math.ceil(east-west)+1},(_,i)=>this.shore(west+i)),
        depth:flood,level:0,warn:false,start:this.time+5,landed:false};
      this.nextPack=this.time+3;
      this.tell(m);
    }
    this.message(kind==='hunt'?'四處都在點名　先停掉最近的聲音':'走近水邊的軍士　帶他們回岸上的燈下');
  }

  // Four voices fill one roll. Silencing any of them slows it at once.
  muster(m,at){
    this.wards=this.wards.filter(e=>e.hp>0);
    m.progress=m.goal-this.wards.length;
    if(!this.wards.length)return this.finishRoute();
    m.captain=this.wards.reduce((a,b)=>distance(point(a),at)<distance(point(b),at)?a:b);
    for(const e of this.wards)if(this.time>=e.call){
      e.call=this.time+5;
      m.names=Math.min(100,m.names+3);
      const p=point(e);
      this._emit('blast',{x:p.x,z:p.z,radius:2.2});
      if(this.enemies.length<14)this.squad(p,1);
    }
    m.hint='點名 '+m.names+'%　餘 '+this.wards.length+' 名點名使';
    if(m.names===100){this.state='dead';this._emit('breached',{})}
  }

  tell(m){
    const line=this.lost.filter(s=>s.state==='follow').length;
    m.hint='上岸 '+m.progress+'/5'+(line?'　身後 '+line+' 人':'')+(this.tide.warn?'　漲潮　離開水線':'');
  }

  wet(p){return p.z<this.shore(p.x)+flood}

  surge(at){
    const t=this.tide,age=this.time-t.start;
    t.warn=age>=0&&age<2;
    t.level=age<2?0:age<2.35?(age-2)/.35:Math.max(0,1-(age-2.35)/1.3);
    if(age>=2.35&&!t.landed){
      t.landed=true;
      if(this.wet(at))this.hurtHero(9,{ground:true});
      const taken=this.lost.filter(s=>s.state==='follow'&&this.wet(s));
      for(const s of taken)Object.assign(s,s.origin,{state:'wait',y:this.world.floor(s.origin.x,s.origin.z)});
      if(taken.length)this.message('潮水捲走 '+taken.length+' 人　回水邊找他們');
    }
    if(age>=3.65)Object.assign(t,{start:this.time+4.5,landed:false});
  }

  lead(m,at){
    const trail=this.trail,head=trail[0];
    if(!head||distance(head,at)>.25){trail.unshift({x:at.x,z:at.z});trail.length=Math.min(trail.length,90)}
    this.surge(at);
    if(this.state!=='play')return;
    let place=0;
    for(const s of this.lost){
      if(s.state==='wait'&&!this.tide.level&&distance(s,at)<1.8){
        s.state='follow';
        s.joined=this.time;
        this.message('他跟上來了　身後的人不能碰到潮水');
      }
    }
    const line=this.lost.filter(s=>s.state==='follow').sort((a,b)=>a.joined-b.joined);
    for(const s of line){
      place+=5;
      // Once the lantern is in reach the tail of the line need not wait outside.
      this.walk(s,distance(at,m)<m.radius?m:trail[Math.min(place,trail.length-1)]);
      if(distance(s,m)<m.radius+1.2){
        s.state='home';
        m.progress++;
        this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+10);
        this.hero.energy=Math.min(100,this.hero.energy+15);
        this._emit('aid',{target:{...s}});
      }
    }
    this.lost.filter(s=>s.state==='home').forEach((s,i)=>this.walk(s,{x:m.x+(i-2)*1.1,z:m.z+1.8}));
    if(this.time>=this.nextPack){
      this.nextPack=this.time+11;
      if(this.enemies.length<6)this.squad(this.near(at.x+(this._rand()<.5?-8:8),at.z+2),3);
    }
    if(m.progress===m.goal)return this.finishRoute();
    this.tell(m);
  }

  walk(s,to){
    const d=distance(s,to),step=Math.min(1,6.5*this.stepDt/Math.max(.001,d));
    s.x+=(to.x-s.x)*step;s.z+=(to.z-s.z)*step;
    s.y=this.world.floor(s.x,s.z);
  }

  advanceOrders(at){
    const m=this.mission;
    if(!m)return;
    if(m.kind==='opening'){
      if(this.routed(at.x>=m.x)){
        this.choosing=true;
        this._emit('save',{});
      }
    }else if(this.support==='hunt')this.muster(m,at);
    else this.lead(m,at);
  }

  finishRoute(){
    this.orderIndex=2;
    this.currentOrder=this.tide=null;
    this.hero.energy=100;
    this.message(this.support==='hunt'?'點名聲停了　龍女沒有援兵':'五人都上岸了　龍女的潮水會反撲自己');
    this._emit('save',{});
  }

  squad(center,count,post){
    if(!this.alone)super.squad(center,count,post);
  }

  summon(){
    this.alone=this.support==='hunt';
    super.summon();
    this.message(this.alone?'龍女孤身上岸　沒有援兵':'站在龍女身旁引來暗潮　再往外閃');
  }

  // The returned soldiers turn the undertow. Bait it, then leave her inside.
  hazardsStep(at){
    const boss=this.boss;
    const caught=this.support==='hold'&&boss?.hp>0&&this.hazards.some(h=>h.owner===boss&&h.until<=this.time&&distance(point(boss),h)<h.radius);
    super.hazardsStep(at);
    if(!caught||this.state!=='play')return;
    boss.hp=Math.max(1,boss.hp-16);
    this.stagger(boss,2);
    this.message('回潮　龍女被自己的潮水困住');
  }
}

// The wall follows its drum. It turns slowly, so the way past it is around the end.
const drums=[[-20,8],[21,-1],[0,-13]];
const stands=[[-21,5,'西臺'],[21,-3,'東臺'],[0,-12,'門前']];
const turnTo=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
class PalaceBattle extends DecisionBattle {
  prepare(index=0,choice=null){
    this.arriving=false;
    this.patrol=Infinity;
    for(const post of this.posts)Object.assign(post,{active:true,taken:true,hidden:true,alarm:0});
    this.orderIndex=Math.min(index,2);
    this.support=choice;
    this.enemies.length=0;
    this.wards=[];
    this.wall=this.drum=this.currentOrder=null;
    this.choosing=this.mute=false;
    if(this.orderIndex===2)return;
    if(choice)return this.startRoute(choice);
    this.currentOrder={...this.near(0,20),kind:'opening',label:'門前守軍',active:true,hint:'往宮門推進　迎擊守軍'};
    this.squad(this.currentOrder,8);
  }

  startRoute(kind){
    this.support=kind;
    this.orderIndex=1;
    const m=this.currentOrder=operation(this,kind==='hunt'?0:1);
    m.active=true;
    if(kind==='hunt')m.color=0xffbd57;
    else Object.assign(m,{mark:'令',radius:3,goal:8,done:0});
    this.next(m);
    this.message(kind==='hunt'?'盾陣正面打不動　繞過去斬鼓手':'進圈舉令　可以閃避　出招會中斷');
  }

  next(m){
    if(this.support==='hunt')return this.array(m);
    const [x,z,label]=stands[m.done];
    Object.assign(m,this.near(x,z),{label:label+'舉令',progress:0});
    const first=this.enemies.length;
    this.squad({x:m.x,z:m.z-4},7+m.done);
    this.company=this.enemies.slice(first);
    m.relief=false;
  }

  array(m){
    const [x,z]=drums[m.progress],p=this.near(x,z),h=point(this.hero);
    const facing=Math.atan2(h.z-p.z,h.x-p.x);
    const drummer=this.spawn('elite',640+p.x*60,500+p.z*60,{ai:'external',fixed:true,hp:58,damage:11,facing,ground:this.world.floor(p.x,p.z)});
    Object.assign(drummer,{label:'鼓手',mark:'鼓',maxHp:58});
    this.wards=[drummer];
    m.captain=drummer;
    this.drum={x:p.x,z:p.z,beat:this.time+2.5};
    const wall=this.wall={x:p.x+5*Math.cos(facing),z:p.z+5*Math.sin(facing),facing,men:[],shove:0};
    for(let i=-3;i<=3;i++){
      const e=this.spawn('grunt',640,500,{ai:'external',fixed:true,hp:14,damage:6,speed:88,facing,ground:0});
      Object.assign(e,{wall:true,file:i,label:'盾兵'});
      wall.men.push(e);
    }
    this.dress(wall);
    this.temper([drummer,...wall.men]);
    this.squad(p,2+m.progress);
  }

  // Keep the rank straight. A man whose place is inside masonry waits where he stands.
  dress(wall){
    for(const e of wall.men){
      if(!e.hp||!e.wall)continue;
      const x=wall.x-Math.sin(wall.facing)*e.file*1.25,z=wall.z+Math.cos(wall.facing)*e.file*1.25;
      e.facing=wall.facing;
      if(!this.world.pass(x,z)&&e.placed)continue;
      const p=e.placed?{x,z}:this.near(x,z);
      e.placed=true;
      e.x=640+p.x*60;e.y=500+p.z*60;e.ground=this.world.floor(p.x,p.z);
    }
  }

  _advanceEnemies(dt){
    const w=this.wall,d=this.drum;
    if(w&&d){
      const h=point(this.hero),to=Math.atan2(h.z-w.z,h.x-w.x),surge=this.time<d.beat+.9-3.6&&this.time>d.beat-3.6;
      w.facing+=Math.max(-.3*dt,Math.min(.3*dt,turnTo(w.facing,to)));
      const x=w.x+Math.cos(w.facing)*dt*(surge?3.4:.9),z=w.z+Math.sin(w.facing)*dt*(surge?3.4:.9);
      // The rank never leaves its drum uncovered for long.
      const r=Math.hypot(x-d.x,z-d.z),reach=Math.min(1,9/r);
      if(distance(w,h)>1.4){w.x=d.x+(x-d.x)*reach;w.z=d.z+(z-d.z)*reach}
      this.dress(w);
    }
    super._advanceEnemies(dt);
  }

  shielded(e){
    const to=Math.atan2(this.hero.y-e.y,this.hero.x-e.x);
    return e.wall&&Math.abs(turnTo(e.facing,to))<1.75;
  }

  _damageEnemy(e,damage,hit,push){
    if(e.action==='dead'||!this.shielded(e))return super._damageEnemy(e,damage,hit,push);
    this._emit('guard',{x:e.x,y:e.y,enemyId:e.id,damage:0,source:typeof hit==='string'?hit:hit.source,hp:e.hp});
  }

  pierce(m,at){
    const w=this.wall,d=this.drum,live=w.men.filter(e=>e.hp>0);
    if(m.captain.hp>0){
      if(this.time>=d.beat){
        d.beat=this.time+3.6;
        this._emit('blast',{x:d.x,z:d.z,radius:2.4});
      }
      if(this.time>=w.shove&&(this.hero.height||0)<.6){
        const e=live.find(e=>distance(point(e),at)<1.15&&this.shielded(e));
        if(e){
          w.shove=this.time+1.3;
          this.hurtHero(8,{id:e.id,x:e.x,y:e.y});
        }
      }
      m.hint='鼓手 '+(m.progress+1)+'/3　繞到盾陣背後';
      return;
    }
    for(const e of live){
      delete e.ai;
      Object.assign(e,{wall:false,fixed:false,hp:Math.min(e.hp,9)});
      this.stagger(e,3);
    }
    this.wards=[];
    this.wall=this.drum=m.captain=null;
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+12);
    this.hero.energy=Math.min(100,this.hero.energy+25);
    if(++m.progress===m.goal)return this.finishRoute();
    this.message('鼓破陣散　下一面鼓在'+['','東側','門前'][m.progress]);
    this.array(m);
  }

  _hurtHero(e){
    const before=this.hero.hp,m=this.mission;
    super._hurtHero(e);
    if(m&&this.support==='hold'&&m.progress&&this.hero.hp<before){
      m.progress=Math.max(0,m.progress-1.5);
      this.message('令牌被打落　再舉起來');
    }
  }

  raise(m,at){
    // A blow that is knocked aside leaves its record behind, so read the pose instead.
    const busy=['attack','heavy','special','airSlash','plunge'].includes(this.hero.action);
    this.token=distance(at,m)<=m.radius&&!busy;
    if(this.token)m.progress=Math.min(m.goal,m.progress+this.stepDt);
    // The gate sends one more file before the order carries.
    if(!m.relief&&m.progress>=m.goal/2){
      m.relief=true;
      const first=this.enemies.length;
      this.squad({x:m.x+(m.done===1?-7:7),z:m.z-5},4+m.done);
      this.company.push(...this.enemies.slice(first));
    }
    const count='散兵令 '+(m.done+1)+'/3　';
    m.hint=count+(distance(at,m)>m.radius?'前往'+m.label.slice(0,2):busy?'出招中　令牌放下':'舉令 '+Math.floor(100*m.progress/m.goal)+'%');
    if(m.progress<m.goal)return;
    this.token=false;
    this.enlist(this.company,1);
    this._emit('blast',{x:m.x,z:m.z,radius:6});
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+15);
    this.hero.energy=Math.min(100,this.hero.energy+25);
    if(++m.done===3)return this.finishRoute();
    this.next(m);
    this.message('守軍放下兵器　下一處'+stands[m.done][2]);
  }

  // Men who hear the order leave the fight. A few stay beside their captain's son.
  enlist(men,stay){
    const live=men.filter(e=>e.hp>0&&this.enemies.includes(e));
    this.enemies=this.enemies.filter(e=>!live.includes(e));
    for(const e of live.slice(0,Math.min(stay,4-this.allies.length))){
      const p=point(e);
      this.allies.push({x:p.x,z:p.z,y:this.world.floor(p.x,p.z),cast:this.time});
    }
    return live.length;
  }

  advanceOrders(at){
    const m=this.mission;
    if(!m)return;
    if(m.kind==='opening'){
      if(this.routed(at.z<=m.z)){
        this.choosing=true;
        this._emit('save',{});
      }
    }else if(this.support==='hunt')this.pierce(m,at);
    else this.raise(m,at);
  }

  finishRoute(){
    this.orderIndex=2;
    this.currentOrder=null;
    this.token=false;
    this.allies.length=0;
    this.hero.energy=100;
    this.message(this.support==='hunt'?'三面鼓都破了　都尉的軍令沒人聽見':'守軍散了　都尉再下令　來的人會站到你這邊');
    this._emit('save',{});
  }

  squad(center,count,post){
    if(!this.mute)super.squad(center,count,post);
  }

  curse(boss,at){
    const cast=boss.cast,first=this.enemies.length;
    this.mute=this.support==='hunt';
    super.curse(boss,at);
    this.mute=false;
    if(this.support==='hold'&&this.enemies.length>first&&this.enlist(this.enemies.slice(first),2))
      this.message('散兵令已到　援兵站到你身邊');
    if(this.support==='hunt'&&boss.cast!==cast){
      this.stagger(boss,1.7);
      this.message('鼓聲不響　都尉軍令落空');
    }
  }
}

// Sunlight breaks through in one place at a time. It never waits, so the roll is read on the run.
const breaks=[[0,52],[-14,40],[3,28],[18,38],[32,26],[14,22]];
const stones=[[-18,48],[4,30],[34,27]];
class HallBattle extends DecisionBattle {
  prepare(index=0,choice=null){
    this.arriving=false;
    this.patrol=Infinity;
    for(const post of this.posts)Object.assign(post,{active:true,taken:true,hidden:true,alarm:0});
    this.orderIndex=Math.min(index,2);
    this.support=choice;
    this.enemies.length=0;
    this.lost=[];
    this.steles=[];
    this.light=this.currentOrder=null;
    this.choosing=false;
    if(this.orderIndex===2)return;
    if(choice)return this.startRoute(choice);
    this.currentOrder={...this.near(-3,63),kind:'opening',label:'殿前影兵',active:true,hint:'沿御道往大殿　迎擊影兵'};
    this.squad(this.currentOrder,8);
  }

  startRoute(kind){
    this.support=kind;
    this.orderIndex=1;
    const m=this.currentOrder=operation(this,kind==='hunt'?0:1);
    m.active=true;
    if(kind==='hunt'){
      Object.assign(m,{color:0xffbd57,mark:'碑'});
      this.steles=stones.map(([x,z])=>({...this.near(x,z),cracks:0}));
      this.nextBolt=this.time+2.5;
      this.face(m,this.steles[0]);
    }else{
      Object.assign(m,{mark:'光',color:0xffe7a0,called:0});
      this.shine(m,0);
    }
    this.message(kind==='hunt'?'刀砍不動石碑　站到碑旁引天罰　再閃開':'跟著日光跑　站在光裡念名字');
  }

  face(m,stele){
    this.stele=stele;
    Object.assign(m,{x:stele.x,z:stele.z,label:'鎖名碑',radius:2.6});
    this.guard=this.time+9;
    this.squad(this.near(stele.x,stele.z-3),5+m.progress);
  }

  // Nothing but the beast's own punishment can break what it wrote.
  bait(m,at){
    const s=this.stele,d=distance(at,s);
    if(d<.95){
      const push=(.95-d)*60,a=Math.atan2(at.z-s.z,at.x-s.x);
      this.hero.x+=Math.cos(a)*push;this.hero.y+=Math.sin(a)*push;
    }
    if(d<13&&this.time>=this.nextBolt){
      this.nextBolt=this.time+3.4;
      const spin=this._rand()*6.28;
      for(let i=0;i<3;i++){
        const a=spin+i*Math.PI,r=i?5:0;
        this.hazards.push({x:at.x+Math.cos(a)*r,z:at.z+Math.sin(a)*r,radius:2.15,until:this.time+1.35+i*.1,bolt:true,owner:{hp:1,damage:7}});
      }
    }
    if(this.time>=this.guard){
      this.guard=this.time+9;
      if(this.enemies.length<7)this.squad(this.near(s.x+(this._rand()<.5?-8:8),s.z-3),3);
    }
    m.hint='碎碑 '+m.progress+'/3　裂痕 '+s.cracks+'/3'+(d>m.radius?'　站到碑旁引天罰':'　紅圈一亮就閃開');
  }

  crack(){
    const s=this.stele,m=this.mission;
    s.cracks++;
    this._emit('blast',{x:s.x,z:s.z,radius:2.8});
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+5);
    if(s.cracks<3)return this.message(s.cracks===1?'碑裂了一道　再引兩次':'再引一次　石碑就碎');
    this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+15);
    this.hero.energy=Math.min(100,this.hero.energy+30);
    for(const e of this.enemies)if(distance(point(e),s)<7)this.stagger(e,2.5);
    this._emit('blast',{x:s.x,z:s.z,radius:6});
    if(++m.progress===m.goal)return this.finishRoute();
    this.message('碑碎了　一隊亡軍得回名字');
    this.face(m,this.steles[m.progress]);
  }

  shine(m,turn){
    const p=this.near(...breaks[turn%breaks.length]),next=this.near(...breaks[(turn+1)%breaks.length]);
    this.light={...p,y:this.world.floor(p.x,p.z),radius:4.4,from:this.time,until:this.time+7,turn,next:{...next,y:this.world.floor(next.x,next.z)}};
    Object.assign(m,{x:p.x,z:p.z,label:'日光',radius:4.4});
    this.lost=this.lost.filter(s=>s.state==='home');
    for(let i=0;i<3;i++){
      const a=i*2.1+turn,q=this.near(p.x+2.9*Math.cos(a),p.z+2.9*Math.sin(a));
      this.lost.push({...q,y:this.world.floor(q.x,q.z),cast:Infinity,state:null});
    }
    if(this.enemies.length<12)this.squad(this.near(p.x+(turn%2?7:-7),p.z-4),5+Math.min(3,turn));
    this.dazzle(this.light);
  }

  dazzle(l){
    for(const e of this.enemies)if(e.role!=='boss'&&distance(point(e),l)<l.radius)this.stagger(e,1.2);
    this._emit('blast',{x:l.x,z:l.z,radius:l.radius});
  }

  call(m,at){
    const l=this.light,inside=distance(at,l)<l.radius;
    if(inside)m.called+=this.stepDt;
    if(m.called>=1.9){
      m.called=0;
      m.progress++;
      const s=this.lost.find(q=>!q.state);
      if(s){s.state='home';s.left=this.time;this._emit('aid',{target:{...s}})}
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+3);
      this.hero.energy=Math.min(100,this.hero.energy+6);
      if(m.progress===m.goal)return this.finishRoute();
    }
    if(this.time>=l.until){
      this.shine(m,l.turn+1);
      this.message('日光移開了　快跟上');
    }
    m.hint='點名 '+m.progress+'/12　'+(distance(at,this.light)<this.light.radius?'光裡　繼續念':'追上日光');
  }

  advanceOrders(at){
    for(const s of this.lost)if(s.state==='home'){s.z+=4.5*this.stepDt;s.y=this.world.floor(s.x,s.z)}
    this.lost=this.lost.filter(s=>s.state!=='home'||this.time<s.left+6);
    const m=this.mission;
    if(!m)return;
    if(m.kind==='opening'){
      if(this.routed(at.z<=m.z)){
        this.choosing=true;
        this._emit('save',{});
      }
    }else if(this.support==='hunt')this.bait(m,at);
    else this.call(m,at);
  }

  // Shadows wade through daylight at half pace.
  _advanceEnemies(dt){
    const l=this.light,slow=[];
    if(l)for(const e of this.enemies)if(e.role!=='boss'&&distance(point(e),l)<l.radius){slow.push([e,e.speed]);e.speed*=.5}
    super._advanceEnemies(dt);
    for(const [e,speed] of slow)e.speed=speed;
  }

  finishRoute(){
    this.orderIndex=2;
    this.currentOrder=this.light=null;
    this.lost=this.lost.filter(s=>s.state==='home');
    // The last duel starts fresh. The road here has already taken its toll.
    this.hero.hp=this.hero.maxHp;
    this.hero.energy=100;
    this.message(this.support==='hunt'?'三塊碑都碎了　天罰只剩一道':'名字念完了　把獸尊引進日光');
    this._emit('save',{});
  }

  summon(){
    super.summon();
    if(this.support==='hunt'){
      this.boss.hp=Math.round(this.boss.hp*.6);
      this.message('碑碎名歸　獸尊少了四成體力');
    }else{
      this.dawn=this.time+3;
      this.message('日光落下時　把獸尊引進光裡');
    }
  }

  curse(boss,at){
    const before=this.hazards.length,calm=!boss.rage;
    super.curse(boss,at);
    // The beast rages at half strength. That is when the boy lifts the banner.
    if(calm&&boss.rage&&!boss.secret){
      const b=point(boss),p=this.near(b.x-3,b.z+3);
      this.allies.push({...p,y:this.world.floor(p.x,p.z),cast:this.time});
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+55);
      this.hero.energy=100;
      this._emit('aid',{target:point(this.hero)});
      this.message('阿七舉起殘旗　生命回復　絕技就緒');
    }
    if(this.support==='hunt'&&!boss.secret&&this.hazards.length>before)this.hazards.length=before+1;
  }

  hazardsStep(at){
    const s=this.mission&&this.stele;
    const bolts=s?this.hazards.filter(h=>h.bolt&&h.until<=this.time):[];
    const hit=bolts.some(h=>distance(h,s)<h.radius+.5);
    super.hazardsStep(at);
    if(this.state!=='play')return;
    // The punishment does not spare its own side.
    for(const h of bolts)for(const e of [...this.enemies])if(e.hp>0&&distance(point(e),h)<h.radius){
      this._damageEnemy(e,16,'special');
      if(e.hp>0)this.stagger(e,1.5);
    }
    // Three bolts fall a beat apart. One volley leaves one crack.
    if(hit&&this.support==='hunt'&&this.time>(this.struck||0)){
      this.struck=this.time+1;
      this.crack();
    }
    const boss=this.boss;
    if(this.support==='hold'&&boss?.hp>0)this.daybreak(boss,at);
  }

  daybreak(boss,at){
    const l=this.light,b=point(boss);
    if(l){
      if(distance(b,l)<l.radius){
        boss.hp=Math.max(1,boss.hp-32);
        this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+8);
        this.stagger(boss,2.4);
        this._emit('blast',{x:l.x,z:l.z,radius:l.radius});
        this.light=null;
        this.dawn=this.time+7;
        this.message('日光照破蝕甲　快攻');
      }else if(this.time>=l.until){this.light=null;this.dawn=this.time+3}
      return;
    }
    if(this.time<this.dawn)return;
    // Beyond the hero, so drawing the beast through it is a matter of where to stand.
    const a=Math.atan2(at.z-b.z,at.x-b.x)+(this._rand()-.5)*1.6;
    for(const turn of [0,1.6,-1.6,3.1]){
      const p=this.near(b.x+6*Math.cos(a+turn),b.z+6*Math.sin(a+turn)),y=this.world.floor(p.x,p.z);
      if(Math.abs(y-b.y)>.8||distance(p,b)<4)continue;
      this.light={...p,y,radius:3.2,from:this.time,until:this.time+7};
      this.message('日光落下　把獸尊引進光裡');
      return;
    }
    this.dawn=this.time+1;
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
  const Stage={market:MarketBattle,zhuque:AvenueBattle,pingkang:CourtBattle,qujiang:LakeBattle,daming:PalaceBattle,hanyuan:HallBattle}[chapter.id]||StoryBattle;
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
  battle.entryLevel=battle.heroProfile.level;
  battle.entryStory=save.story;
  return battle;
}

export function restore(b,c){
  if(!c||c.id!==b.chapter.id)return;
  if(['market','pingkang','qujiang','daming','hanyuan'].includes(b.chapter.id)){
    b.prepare(c.index,c.index?c.support:null,c.strings);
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
  // Fewer kills than the old four orders, so the first victory makes up the difference.
  if(battle.save.story<=battle.chapter.index){
    if(battle.chapter.prize)earn(battle,battle.chapter.prize);
    share(battle);
  }
  battle.save.story=Math.max(battle.save.story,battle.chapter.index+1);
  if(battle.save.story===chapters.length&&battle.save.trip.seal){
    battle.save.trip.seal=null;
    battle.save.trip.target='luoyang';
  }
}

// Keep the lines on a separate clock so a chain of attack names cannot erase
// a field report. Deliver both lines even when two flags fall in one strike.
export function fieldReport(battle){
  if(battle.mission?.kind==='opening'&&battle.chapter.id==='market'&&battle.state==='play'){
    if(battle.beat!==2||battle.time<battle.beatAt+1.8)return null;
    if(!battle.called){battle.called=true;return ['影兵','阿姊。']}
  }
  const beat=battle.area.defense?1+Number(battle.waveIndex>=3)+Number(battle.waveIndex===battle.waveCount):
    battle.boss?4:['market','qujiang','daming','hanyuan'].includes(battle.chapter.id)?1+battle.orderIndex:battle.chapter.id==='pingkang'?1+Math.min(2,battle.orderIndex):1+battle.posts.filter(f=>f.taken).length;
  if(beat<=battle.speech||battle.state!=='play')return null;
  return battle.chapter.voices[battle.speech++];
}
