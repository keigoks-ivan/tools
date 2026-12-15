import { earn } from './growth.js';
import { Battle, point, distance } from './director.js';

export const thousand={
  id:'thousand',rush:true,name:'千人斬',boss:'萬軍妖帥',color:0xff8c42,
  tale:'丹鳳門外，三軍壓境。破前鋒、截兩翼，斬妖帥。百斬、五百斬各回復體力與靈力。',
  start:[0,27],flags:[[0,0]],throne:[0,-18],count:0
};
export const honours=[
  {at:100,xp:10,title:'百人斬',name:'赤焰破陣',duration:2.45},
  {at:500,xp:30,title:'五百人斬',name:'蒼龍震天',duration:3.18},
  {at:1000,xp:60,title:'千人斬',name:'天下無雙',duration:4.65}
];
export const firstBonus=40;
export const armyLimit=144;
export function elapsed(t){
  const n=Math.floor(t);
  return Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒';
}

export class Thousand extends Battle {
  constructor(world,save,small=false){
    super(thousand,world,save,small);
    this.posts=[];
    this.limit=small?84:armyLimit;
    this.sent=0;
    this.rank=0;
    this.nextRank=0;
    this.battalion=0;
    this.rewards=[];
    this.maxAttackersOverride=4;
    while(this.sent<this.limit)this.deploy(true);
    this.drainEvents();
  }

  // Arena increments kills before this hook, including each hit of a crowd attack.
  rewardKill(){
    const medal=honours.find(m=>m.at===this.kills);
    if(!medal)return;
    const bonus=medal.at===1000&&!this.save.rushTime?firstBonus:0;
    const before=this.earned,{name}=this.heroProfile;
    earn(this,medal.xp+bonus);
    const xp=this.earned-before;
    this.rewards.push({title:medal.title,name,xp,bonus:Math.max(0,xp-medal.xp)});
  }

  // Sweep towards clear ground when a flank would land in a wall or on
  // the far side of the palace gate. Keep the leader in sight for lock-on.
  entry(p,angle,range){
    const w=this.world,[west,east,north,south]=w.bounds;
    const from={...p,y:p.y+1};
    for(let r=range;r>=4;r*=.72){
      for(let i=0;i<48;i++){
        const d=angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/24;
        const x=p.x+Math.sin(d)*r,z=p.z+Math.cos(d)*r;
        if(x<west+.4||x>east-.4||z<north+.4||z>south-.4||!w.pass(x,z))continue;
        if(w.visible(from,{x,z,y:w.floor(x,z)+1}))return {x,z};
      }
    }
    return this.near(p.x,p.z);
  }

  // The front ranks form a wedge. Later companies alternate between the centre
  // and the open flanks. Every figure is an ordinary, damageable arena enemy.
  deploy(opening){
    const p=point(this.hero),rank=this.rank++;
    const count=Math.min(18,this.limit-this.enemies.length,999-this.sent);
    const flank=[0,-1,1,0,1,-1][rank%6];
    const heading=Math.atan2(-p.x,-p.z-2)+flank*(this.kills<100?.46:this.kills<500?.94:1.36);
    const depth=opening?6.2+rank*2.2:23+(rank%3)*2.6;
    for(let i=0;i<count;i++){
      const side=(i-(count-1)*.5)*1.44+(rank%2)*.61;
      const ahead=depth+Math.abs(side)*(opening?.29:.13);
      const at=opening?this.near(p.x-side,p.z-ahead):
        this.entry(p,heading+Math.atan2(side,ahead),Math.hypot(side,ahead));
      const n=++this.sent,elite=n%27===9,runner=!elite&&n%5===2;
      const stage=this.kills<100?0:this.kills<500?1:2;
      const e=this.spawn(elite?'elite':runner?'runner':'grunt',640+at.x*60,500+at.z*60,{
        hp:elite?26+stage*6:runner?9:7,damage:elite?10+stage:5+stage,
        speed:(runner?234:elite?152:176)+stage*12+this._rand()*30,
        ground:this.world.floor(at.x,at.z),guard:elite,
        facing:Math.atan2(p.z-at.z,p.x-at.x),standard:i===3||i===14
      });
      e.cooldown=.32+this._rand()*.63;
    }
  }

  commander(p){
    const r=Math.atan2(-p.x,-p.z-2);
    const at=this.entry(p,r,12);
    this.boss=this.spawn('boss',640+at.x*60,500+at.z*60,{
      hp:242,damage:17,armor:true,range:136,speed:161,specialScale:.68,
      ground:this.world.floor(at.x,at.z),facing:Math.atan2(p.z-at.z,p.x-at.x)
    });
    this.boss.label=this.area.boss;
    this.sent++;
    this.locked=this.boss;
    this.hero.energy=100;
    this._emit('bossIntro',{});
    this.message('萬軍妖帥　決戰丹鳳門');
  }

  // A compact formation leaves room for the back ranks to close. Use a local
  // neighbourhood instead of testing every pair across the entire plaza.
  _separateEnemies(){
    const cells=new Map();
    for(const e of this.enemies){
      if(e.action==='dead')continue;
      const key=Math.floor(e.x/96)+Math.floor(e.y/96)*256;
      for(const off of [-257,-256,-255,-1,0,1,255,256,257]){
        const near=cells.get(key+off);
        if(!near)continue;
        for(const o of near){
          const x=e.x-o.x,y=e.y-o.y,square=x*x+y*y;
          const gap=e.role==='elite'||o.role==='elite'?91:73;
          if(square>=gap*gap)continue;
          const d=Math.sqrt(square),scale=(gap-d)*.47/(d||1);
          const dx=d?x*scale:gap*.47,dy=y*scale;
          e.x+=dx;e.y+=dy;o.x-=dx;o.y-=dy;
        }
      }
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(e);
    }
  }

  _advanceEnemies(dt){
    for(const e of this.enemies){
      if(e.action==='chase'&&Math.hypot(e.x-this.hero.x,e.y-this.hero.y)>370){
        e.engaged=false;e.cooldown=Math.max(e.cooldown,.16);
      }
    }
    super._advanceEnemies(dt);
  }

  objective(){
    if(!this.enemies.length)return null;
    const p=point(this.hero);
    let best=Infinity,nearest;
    for(const e of this.enemies){
      const q=point(e),d=distance(q,p);
      if(d<best){nearest=q;best=d}
    }
    return {...nearest,label:this.boss?this.boss.label:'妖軍'};
  }

  encounter(p){
    const medal=honours[this.battalion];
    if(medal&&this.kills>=medal.at){
      this.battalion++;
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+40);
      this.hero.energy=100;
      this.maxAttackersOverride=4+this.battalion;
      if(this.kills===1000){
        this.done=true;this.state='won';this.boss=this.locked=null;
        if(!this.save.rushTime||this.time<this.save.rushTime)this.save.rushTime=this.time;
        this._emit('save',{});
      }
      this._emit('honour',{medal});
    }
    if(this.done)return;
    if(this.sent===999&&!this.enemies.length)this.commander(p);
    if(this.sent<999&&this.time>=this.nextRank&&this.enemies.length<=this.limit-18){
      this.deploy(false);
      this.nextRank=this.time+.48;
    }
  }
}
