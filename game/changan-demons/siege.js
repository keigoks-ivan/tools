import { Battle, point, distance } from './director.js';

export const siege={
  id:'siege',defense:true,name:'長安守城戰',boss:'破門巨獸',color:0xff5337,
  tale:'三更鼓起，妖潮直撲丹鳳門。守住三道門，撐過三波攻勢。按 R 騎馬轉援。',
  start:[0,-21],flags:[[-12.3,-30.5],[0,-30.5],[12.3,-30.5]],throne:[0,6],count:0
};

// The inner three portals share the same seal. Faster groups start further back
// to give the player time to spot them before they overtake the front rank.
const waves=[
  {title:'陰差列陣',lines:['ggg','gggggggg','ggg']},
  {title:'流火襲門',lines:['rrggggb','gggg','rrggggb']},
  {title:'巨獸破關',lines:['ggggrb','gggggggg','ggggrb']}
];
const campaignWaves=[waves[0],
  {title:'夜襲西門',lines:['ggbggbrr','gggg','gggr']},waves[1],
  {title:'聲東擊西',lines:['rrrggg','ggbggb','gggbggggrr']},
  {title:'三門告急',lines:['gggrrggb','ggbggbgg','gggrrggb']},waves[2]];
const troops={
  g:{role:'grunt',hp:7,damage:6,speed:84,breach:2},
  r:{role:'runner',hp:8,damage:5,speed:143,breach:2,evade:.16},
  b:{role:'elite',hp:22,damage:9,speed:78,breach:4,guard:true},
  king:{role:'boss',hp:166,damage:16,speed:77,breach:13,range:139,armor:true,specialScale:.74}
};

export class Siege extends Battle {
  constructor(world,save,small=false,chapter=null){
    super(siege,world,save,small,chapter||siege);
    this.hero.facing=Math.PI/2;
    this.gate=100;
    this.waveIndex=0;
    this.waves=chapter?campaignWaves:waves;
    this.waveCount=this.waves.length;
    this.nextWave=0;
    for(const f of this.posts)f.label=f.label[0]+'門';
    this.deploy();
    this.drainEvents();
  }

  deploy(){
    const wave=this.waves[this.waveIndex++];
    this.nextWave=0;
    this.posts.forEach((post,i)=>{
      [...wave.lines[i]].forEach((key,n)=>{
        const offset=((n%3)-1)*2.55;
        const z=(this.waveIndex===1&&i===1?-9:-3)+Math.floor(n/3)*2.68+(key==='r'?9:0);
        this.send(key,post,offset,z);
      });
    });
    if(this.waveIndex===this.waveCount){
      this.boss=this.send('king',this.posts[1],0,this.throne.z);
      this.boss.label=this.area.boss;
    }
    this.message('第'+this.waveIndex+'波　'+wave.title);
    this._emit('segment',{index:this.waveIndex});
    if(this.chapter)this._emit('save',{});
  }

  send(key,post,offset,z){
    const spec=troops[key],p=this.near(post.x+offset,z);
    return this.spawn(spec.role,640+p.x*60,500+p.z*60,{...spec,post,
      goal:{x:post.x+offset,z:post.z},facing:-Math.PI/2,ground:this.world.floor(p.x,p.z)});
  }

  // Keep the combat engine's stagger, evasion and attack budget for duels.
  // Marching units still participate in crowd separation and can be hit.
  _advanceEnemies(dt){
    const p=point(this.hero),march=[];
    for(const e of this.enemies){
      if(e.action==='hit'||e.action==='dead'){e.battering=false;e.held=0;continue}
      if(!e.battering&&e.action!=='chase')continue;
      const at=point(e),close=distance(at,p)<(e.engaged?4.6:e.role==='runner'?2.1:3.5);
      // A captain who only stands there can hold them only so long, then they push on.
      if(!e.battering&&close&&(e.held=(e.held||0)+dt)<9&&distance(at,e.goal)>2.2&&this.clear(e,this.hero))continue;
      e.ai='external';
      e.engaged=false;
      march.push(e);
    }
    super._advanceEnemies(dt);
    for(const e of march){
      delete e.ai;
      if(this.state!=='play')continue;
      this.advanceGate(e,dt);
    }
  }

  advanceGate(e,dt){
    const at=point(e),goal=e.goal,d=distance(at,goal);
    e.actionTime+=dt;
    e.cooldown=Math.max(0,e.cooldown-dt);
    if(d>(e.role==='boss'?2.7:1.65)){
      e.battering=false;
      e.action='chase';
      e.facing=Math.atan2(goal.z-at.z,goal.x-at.x);
      e.x+=Math.cos(e.facing)*e.speed*dt;
      e.y+=Math.sin(e.facing)*e.speed*dt;
      return;
    }
    e.facing=-Math.PI/2;
    if(e.action==='attack'){
      if(e.actionTime>.3){e.action='chase';e.actionTime=0;e.battering=false}
    }else if(e.action==='telegraph'){
      e.telegraph-=dt;
      if(e.telegraph>0)return;
      e.action='attack';e.actionTime=0;e.cooldown=1.55;
      this.gate=Math.max(0,this.gate-e.breach);
      this.damagedAt=this.time;
      this._emit('blast',{...goal,radius:e.role==='boss'?4:2});
      this._emit('enemyAttack',{x:e.x,y:e.y,enemyId:e.id,facing:e.facing,role:e.role});
      if(!this.gate){
        this.state='dead';
        this._emit('breached',{});
      }
    }else if(!e.cooldown&&this.enemies.filter(o=>o.battering&&o.post===e.post).length<2){
      // Only two can swing at one gate, however many are packed behind them.
      e.battering=true;
      e.action='telegraph';e.actionTime=0;e.telegraph=e.role==='boss'?1.4:1;
      this._emit('telegraph',{x:e.x,y:e.y,enemyId:e.id,role:e.role,facing:e.facing,duration:e.telegraph});
    }
  }

  objective(){
    const p=point(this.hero);
    let best=null,score=Infinity;
    for(const e of this.enemies){
      const q=point(e);
      const priority=Math.max(0,distance(q,e.goal)-2)*60/e.speed+distance(q,p)*.22-(e.battering?3:0)-(e===this.boss?2:0);
      if(priority<score){
        score=priority;
        best={...q,label:e.post.label+(e.battering?'告急':e===this.boss?'巨獸':'攔截')};
      }
    }
    return best;
  }

  encounter(){
    for(const post of this.posts)post.alert=this.enemies.some(e=>e.post===post&&distance(point(e),e.goal)<4);
    if(this.boss?.hp===0)this.boss=null;
    if(this.enemies.length)return;
    if(this.waveIndex===this.waveCount){
      this.done=true;
      this.state='won';
      if(!this.chapter)this.save.siegeBest=Math.max(this.save.siegeBest,this.gate);
      this._emit('save',{});
      this._emit('cleared',{});
    }else if(!this.nextWave){
      this.nextWave=this.time+5;
      this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+25);
      this.hero.energy=100;
      this.message('妖潮暫退　體力回復、絕技就緒');
    }else if(this.time>=this.nextWave)this.deploy();
  }
}
