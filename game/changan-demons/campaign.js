import { routes, operation, advance, destination } from './operations.js';
import { Battle } from './director.js';
import { Siege, siege } from './siege.js';
import { regions } from './regions.js';

// Each report points to the playable district. The posts, boss position and
// starting point used on the command map come from that same region.
export const chapters=[
  {
    id:'market',title:'車下多一影',hour:'午時',landmark:'十字街',
    dispatch:'西市方開，一車綢緞停在十字街。車下的黑影一個接一個站起來，排成了軍陣。最後一個，喊了沈照月一聲「阿姊」。',
    threat:'市鬼會灑下錢雨，留意腳下紅圈。',order:'奪回兩處旗陣，護車、斬將、清北街，擊敗百相市鬼。',
    voices:[
      ['violet','那是阿七的聲音。可我弟弟，三年前就戰死了。'],
      ['jade','貨箱裡只有一本軍籍。每張紙上都印滿了手印。'],
      ['amber','少了一頁！往朱雀大街去的車上，還有一隻空箱。'],
      ['百相市鬼','一個活人的影子，換一個死人回家。你不肯換？']
    ],
    end:'市鬼倒下，帳上只剩半枚指印。照月記得，阿七幼時替她削竹馬，削掉了半截左拇指。那輛車已經過了坊門。'
  },
  {
    id:'zhuque',title:'逆行的車轍',hour:'未時',landmark:'御道',
    dispatch:'貨車在槐樹下翻了，車轍卻還在向北延伸。朱鬣鎮獸正把兩路影兵趕向街心，要燒掉軍籍的末頁。',
    threat:'首陣一破，另一陣就會立即出兵。',order:'截住兩路影兵，護車斬將、破伏兵，再擊敗鎮獸。按 R 可騎馬。',
    voices:[
      ['azure','我認得那列隊法。後排全是當年的守門軍。'],
      ['amber','另一隊動了！別追車，先截住他們！'],
      ['jade','紙還沒燒透。背面有人寫了半支琴曲。'],
      ['azure','讓開火陣！那張紙在牠鬣毛裡！']
    ],
    end:'飛紅從焦紙上認出了平康坊的曲子。三年前，阿七從軍前一晚，就是在那座小院裡學會了最後兩句。'
  },
  {
    id:'pingkang',title:'簾後故人',hour:'申時',landmark:'琴院',
    dispatch:'琴聲一響，窗紙上映出阿七回家的模樣。照月踏進院子，所有的影子卻同時轉頭。九尾狐君正在等她。',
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
    id:'qujiang',title:'水底點名',hour:'酉時',landmark:'柳岸',
    dispatch:'曲江的船都繫在岸邊，水底卻傳來點名聲。每應一聲，岸上便少一道影子。龍女守著兩處水陣，名冊已翻到最後一頁。',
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
    id:'daming',title:'不肯散的軍',hour:'次日清晨',landmark:'門前街',
    dispatch:'丹鳳門外，一名早已戰死的都尉正點兵。他想借全城生人的影子，換回當年留在城外的部下。裴行川獨自走到了陣前。',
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
    id:'siege',title:'三更守門',hour:'次夜三更',landmark:'三門防線',
    dispatch:'影兵已到丹鳳門外。一旦破門，蝕日獸尊就能把全城的影子編入麾下。援軍正等你發令。',
    threat:'第三波分襲兩翼，第六波巨獸直取中門。',order:'守住三道門，擊退六波妖潮。按 Q 轉向急援。',
    voices:[
      ['azure','中門交給我。你們盯住兩翼，別讓它們繞過去！'],
      ['amber','左右兩邊都有腳步聲。騎馬還來得及！'],
      ['jade','中門正前方，那頭巨獸才是破門的主力！']
    ],
    end:'東方發白時，城門還在。門後的影子一個個朝家走去，只有阿七逆著人流，沿龍尾道拾級而上。他手裡還攥著最後一面軍旗。'
  },
  {
    id:'hanyuan',title:'長安有影',hour:'破曉',landmark:'龍尾道',
    dispatch:'含元殿前，蝕日獸尊仍握著亡者的名字。阿七把軍旗插在殿下，要姐姐替他做最後一件事。把這本軍籍，從頭念到尾。',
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
    advance(this,at);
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
  const battle=area.defense?new StorySiege(world,save,small,true):new StoryBattle(area,world,save,small);
  battle.chapter=chapter;
  if(!area.defense){
    battle.maxAttackersOverride=chapter.index<2?2:chapter.index>=4?4:3;
  }
  if(!area.defense){
    battle.orders=routes[chapter.id].slice();
    battle.orderIndex=0;
    battle.currentOrder=operation(battle);
    battle.alternate=operation(battle,1);
  }
  battle.speech=0;
  return battle;
}

export function restore(b,c){
  if(!c||c.id!==b.chapter.id)return;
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
}

// Keep the lines on a separate clock so a chain of attack names cannot erase
// a field report. Deliver both lines even when two flags fall in one strike.
export function fieldReport(battle){
  const beat=battle.area.defense?1+Number(battle.waveIndex>=3)+Number(battle.waveIndex===battle.waveCount):
    battle.boss?4:1+battle.posts.filter(f=>f.taken).length;
  if(beat<=battle.speech||battle.state!=='play')return null;
  return battle.chapter.voices[battle.speech++];
}
