import { Battle, point, distance } from './director.js';
import { advance, destination, operation } from './operations.js';
import { earn, share } from './growth.js';
import { cityRoster } from './deployment.js';

export const jin={
  id:'taiyuan',lead:'azure',record:'north',capital:true,rank:18,land:'taiyuan',music:'taiyuan',name:'太原晉陽',boss:'無面都尉',color:0xff924b,hazard:'軍令',
  start:[0,131],flags:[[0,103]],throne:[0,-88],count:0,
  incident:'晉陽三營　／　循鼓聲入營',tale:'西營尋驛使，東營取兵符，北營救回被奪名的守軍。'
};
const orders=[
  ['西營・守住戰鼓',-30,94,'hold',28],
  ['南道・截假斥候',21,101,'hunt',5],
  ['西營・救出驛使',-36,59,'break',74],
  ['中道・護送名簿',0,29,'hold',27],
  ['汾岸・追查空舟',44,11,'hunt',6],
  ['東營・收回兵符',32,-17,'break',92],
  ['北營・守住真旗',-27,-41,'hold',36],
  ['北營・破點卯陣',0,-65,'break',108]
];
const reports=[
  '裴行川　「鼓響三通，營裡怎麼連一匹馬也沒有？」',
  '燕飛紅　「西營的鼓皮底下，有人求救！」',
  '驛使　「簿上有三百人，河邊卻只停了一條小船。」',
  '沈照月　「船夫只運走了他們的名字。」',
  '蘇青蘿　「看，船板下壓著半枚兵符。」',
  '裴行川　「認得我的老兵，都叫我石頭。」',
  '傳令使　「城下那些聲音，只會照著軍籍念！」',
  '裴行川　「誰還記得咱們的暗號？」'
];

export function muster(save){
  const {step,wins}=save.north;
  return `<small>太原卷　／　建議 Lv.18</small>
    <h2>空營點卯</h2>
    <p>「三百人到齊了。」</p>
    <p>汾河西岸，三座空營隔著暮色依次報數。裴行川翻開洛陽帶來的糧簿，聽到一個熟悉的聲音。三年前，他親手葬了那個人。</p>
    <p class="note">${jin.tale} 都尉舉旗時，走進記得裴行川綽號「石頭」的那道回聲。認錯便會招來伏兵。</p>
    ${cityRoster(save,jin)}<p>軍令　${step} / ${orders.length}　・　${wins?'已鎮守 '+wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="taiyuan">${step?'續戰':'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">取景自晉陽古城西山與汾河之間。軍營、城樓形制及妖異為劇情創作。</p>`;
}

export class Taiyuan extends Battle {
  constructor(world,save,small){
    super(jin,world,save,small);
    this.posts=[];this.arriving=false;
    this.orders=orders.slice();
    this.orderIndex=save.north.step;
    this.support=save.north.support;
    if(this.support==='hunt')[this.orders[0],this.orders[1]]=[this.orders[1],this.orders[0]];
    this.currentOrder=operation(this);
    this.alternate=this.orderIndex?null:operation(this,1);
    this.recover=8;this.phase=0;
    this.maxAttackersOverride=5;
    this.echoes=[];
    if(this.orderIndex){
      const q=this.currentOrder||this.throne,p=this.near(q.x,q.z+(this.orderIndex===1?7:10));
      this.hero.x=640+p.x*60;this.hero.y=500+p.z*60;
      this.hero.ground=world.floor(p.x,p.z);
      this.routes.update(point(this.hero));
    }else{
      for(const side of [-1,1])this.squad({x:side*5,z:114},11);
    }
  }
  get mission(){return this.currentOrder}
  get command(){
    if(this.done)return '三營解圍';
    if(this.echoes.some(q=>q.occupied))return '先離開旗陣，再辨回聲';
    if(this.echoes.length)return '尋找「石頭」　'+this.echoes.map(q=>q.sign+'・'+q.name).join('　');
    return this.boss?'無面都尉　第 '+(this.phase+1)+' 勢':'前往北營點將臺';
  }
  objective(){
    if(this.mission)return destination(this.mission);
    if(this.echoes.length===1)return {...this.echoes[0],label:'真旗・石頭'};
    if(this.echoes.length)return {...this.throne,label:'左右旗陣　循聲破咒'};
    return this.boss?{...point(this.boss),label:jin.boss}:this.done?null:this.throne;
  }
  squad(center,count,post){
    const first=this.enemies.length;
    super.squad(center,count,post);
    for(const e of this.enemies.slice(first)){
      const elite=e.role==='elite';
      e.maxHp=e.hp+=elite?40:10;
      e.damage+=6;
      e.speed*=1.27;
      e.recover=elite?1:1.31;
      e.telegraphTime=elite?.83:.75;
    }
  }
  _damageEnemy(e,damage,hit,push){
    if(e===this.boss){
      if(this.echoes.length)return;
      e.hpFloor=[640,320,0][this.phase];
    }
    super._damageEnemy(e,damage,hit,push);
    if(e===this.boss&&e.hpFloor&&e.hp===e.hpFloor){
      this.phase++;
      this.maxAttackersOverride++;
      const real=this.phase===1?(this.support==='hunt'?1:-1):(this.support==='hunt'?-1:1);
      this.echoes=[-1,1].map(side=>({x:side*14,z:-88,sign:side<0?'西':'東',name:side===real?'石頭':'裴將軍',real:side===real}));
      for(const q of this.echoes)q.occupied=distance(point(this.hero),q)<4;
      this.message('都尉借名　走入呼喊「石頭」的旗陣');
    }
  }
  encounter(at){
    const old=this.orderIndex;
    advance(this,at);
    if(this.orderIndex!==old){
      Object.assign(this.save.north,{step:this.orderIndex,support:this.support});
      this.message(reports[old]);
    }
    if(this.mission)return;
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      Object.assign(this.boss,{hp:960,maxHp:960,damage:22,specialScale:.47});
    }
    if(!this.boss.hp){
      this.done=true;this.state='won';this.boss=null;
      this.save.north={step:0,support:null,wins:this.save.north.wins+1};
      this.save.trip.target='liangzhou';
      earn(this,1800);share(this);
      this._emit('cleared',{});this._emit('save',{});return;
    }
    for(const e of this.echoes)if(distance(at,e)>=4)e.occupied=false;
    const q=this.echoes.find(e=>!e.occupied&&distance(at,e)<4);
    if(q?.real){
      this.echoes=[];
      this.boss.hpFloor=0;this.boss.damage+=3;this.boss.recover=1.08-this.phase*.17;
      this.stagger(this.boss,2.4);
      this.message('舊部應聲　白面已裂！');
    }else if(q){
      this.echoes=this.echoes.filter(e=>e!==q);
      this.squad(q,10);this.message('假旗伏兵　快去另一陣！');
    }
    if(this.phase&&this.time>=(this.drum||0)){
      this.drum=this.time+8-this.phase;
      const center=point(this.boss);
      for(let i=0;i<8;i++){
        const a=this.time+i*Math.PI/4;
        this.hazards.push({owner:this.boss,x:center.x+5*Math.cos(a),z:center.z+5*Math.sin(a),radius:1.7,until:this.time+1.7});
      }
    }
    this.hazardsStep(at);
  }
}
