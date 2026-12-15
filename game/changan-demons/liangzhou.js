import { point, distance } from './director.js';
import { Acts, hunted, held, reached } from './acts.js';
import { destination } from './operations.js';
import { share } from './growth.js';
import { cityRoster } from './deployment.js';

export const liang={
  id:'liangzhou',lead:'amber',record:'hexi',capital:true,land:'liangzhou',music:'liangzhou',name:'涼州商道',rank:24,
  boss:'噤聲駝王',color:0xfac76a,hazard:'沙暴',start:[0,151],flags:[[0,121]],throne:[0,-94],count:0,share:380,
  incident:'涼州卷　百里無鈴　／　按 R 騎馬',tale:'從渠南商道、驛市到關城，把被奪走的聲音找回來。',
  camps:[[-20,38],[0,-18],[0,-79]],ways:[['thieves','convoy'],['dyes','quench'],['storm','memory']],
  openings:[
    [134,129,14,'商道伏兵','沿商道往北　迎擊伏兵'],
    [12,15,12,'驛市沙匪','往驛市推進　迎擊沙匪'],
    [-35,-32,12,'關城前軍','往關城推進　迎擊前軍']
  ]
};
export const stretches=['渠南','驛市','關城'];
const vats=[[-13,4],[13,4],[-9,-26],[13,-20]];
const stalls=[[-13,9],[13,9],[0,-5],[-9,-27],[13,-20]];
const pillars=[[-17,-50],[17,-58],[0,-72]];
const walls=[[0,-41],[-12,-46],[6,-51],[14,-52],[-6,-61],[7,-66]];
const signs=['日','月','星','辰'],tints=[0xffb646,0x85e3ff,0xe9a2ff,0x9dffb0];
const bells=[[-9,-50],[9,-50],[-9,-65],[9,-65]];

export function caravan(save){
  const act=reached(save.hexi),{wins}=save.hexi;
  return `<small>涼州卷　／　建議 Lv.24</small>
    <h2>百里無鈴</h2>
    <p>「娘說，天黑前聽見鈴，就知道她回來了。」</p>
    <p>燕飛紅把軍靴裡那枚駝鈴繫上行囊。過了涼州界，整條商道忽然安靜下來。藥商和絹商都在朝她揮手，兩座橋上卻只有一串腳印。</p>
    <p class="note">${liang.tale} 三段各有一次抉擇，都會改變最後一戰。駝王封聲時按順序踏入旗陣，留意雷達上的日、月、星。</p>
    ${cityRoster(save,liang)}<p>戰段　${act} / 3　・　${wins?'已鎮守 '+wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="liangzhou">${act?'續戰　'+(stretches[act]||liang.boss):'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">取景參照河西綠洲與唐代雙峰駝俑。橋市、城樓與妖異為創作。</p>`;
}

export class Liangzhou extends Acts {
  constructor(world,save,small){
    super(liang,world,save,small);
    this.maxAttackersOverride=3;
    this.floors=[380,190];
    this.bells=[];this.sequence=[];
    this.caravans=[-20,20].map(x=>({x,z:this.act?24:113,walking:false}));
  }

  get sealed(){return this.sequence?.length>0}

  get command(){
    if(this.done)return '駝鈴復響';
    if(this.insideBell&&this.insideBell.sign===this.sequence[0])return '先離開旗陣，再循旗語入陣';
    if(this.sequence.length)return (this.phase===2?'無聲・':'循鈴・')+this.sequence.join(' → ');
    return this.boss?'噤聲駝王　第 '+(this.phase+1)+' 勢':'前往城門迎戰駝王';
  }

  objective(){
    if(this.mission){
      const goal=destination(this.mission),p=point(this.hero);
      // Only the two bridges cross the canal. Guide the player to the nearer one.
      const crossing=p.z<69&&goal.z>69?1:p.z>47&&goal.z<47?-1:0;
      if(crossing){
        const x=p.x<0?-20:20,aligned=Math.abs(x-p.x)<4;
        return {x,z:58+(aligned?14:-14)*crossing,label:aligned?'沿橋過渠':x<0?'西橋橋頭':'東橋橋頭'};
      }
      return goal;
    }
    if(this.sequence.length)return {...this.bells.find(q=>q.sign===this.sequence[0]),label:'踏入「'+this.sequence[0]+'」陣'};
    return super.objective();
  }

  squad(center,count,from){
    // Once the dyers have marked his men they no longer dare to answer.
    if(this.boss&&this.picks[1]===hunted)return;
    const first=this.enemies.length;
    super.squad(center,count,from);
    for(const e of this.enemies.slice(first)){
      const elite=e.role==='elite';
      e.maxHp=e.hp+=elite?30:8;
      e.damage+=3;e.speed*=1.22;
      e.recover=elite?1.15:1.5;
    }
  }

  step(dt,input){
    const press=!!(input.attack||input.heavy);
    if(press&&!this.pressed&&!this.choosing)this.tap=true;
    this.pressed=press;
    super.step(dt,input);
    this.tap=false;
  }

  // A sand wind in three beats: calm, warning, blow. Only a windbreak helps.
  gale(shelters,calm){
    const w=this.wind??={phase:'calm',until:this.time+calm,x:0,z:1},at=point(this.hero);
    w.safe=shelters.some(s=>distance(s,at)<s.radius);
    if(this.time>=w.until){
      const next={calm:['warn',2.4],warn:['blow',3],blow:['calm',calm]}[w.phase];
      w.phase=next[0];w.until=this.time+next[1];w.bite=0;
      if(w.phase==='warn')this.message('起風了　躲到背風處');
    }
    if(w.phase!=='blow')return;
    for(const e of this.enemies)if(e.ai!=='external'&&!(e.staggerUntil>this.time+.3))this.stagger(e,.5);
    if(w.safe)return;
    this.world.move(at,w.x*3.4*this.stepDt,w.z*3.4*this.stepDt);
    this.hero.x=640+at.x*60;this.hero.y=500+at.z*60;
    if(this.time<w.bite)return;
    w.bite=this.time+.6;
    this.hero.hp=Math.max(1,this.hero.hp-3);
  }

  windy(){
    const w=this.wind;
    return w.phase==='calm'?'':'　'+(w.safe?'背風處安全':w.phase==='warn'?'起風了 快躲':'沙暴 快躲');
  }

  // Act one, hunt. They took the bells, so the bells give them away.
  thieves(m){
    Object.assign(m,{label:'鈴聲',mark:'鈴',goal:3,ring:this.time+1,raid:this.time+15});
    this.ripples=[];
    this.thief=[[-30,112],[30,104],[0,88]].map(([x,z],i)=>this.foe(x,z,{label:'收鈴使',hp:84,damage:14,ai:'external',speed:110,hidden:true,intangible:true,leg:i}));
    this.message('看不見收鈴使　循著鈴聲的波紋出招');
    this.run=at=>{
      this.ripples=this.ripples.filter(r=>this.time-r.from<1.8);
      const alive=this.thief.filter(e=>e.hp>0),lurking=alive.filter(e=>e.hidden),seen=alive.filter(e=>!e.hidden);
      m.progress=3-alive.length;
      if(!alive.length)return this.finish('鈴都搶回來了　駝王的封聲少了一道');
      if(this.time>=m.ring&&lurking.length){
        m.ring=this.time+1.9;
        for(const e of lurking){const p=point(e);this.ripples.push({x:p.x,z:p.z,y:p.y,from:this.time})}
        this._emit('chime',{});
        const near=lurking.map(point).reduce((a,b)=>distance(b,at)<distance(a,at)?b:a);
        if(!seen.length)Object.assign(m,{x:near.x,z:near.z});
      }
      if(this.tap)for(const e of lurking)if(distance(point(e),at)<3.4){
        e.hidden=e.intangible=false;delete e.ai;
        e.seen=this.time+9;
        this.stagger(e,2);
        this.heal(10);
        this._emit('blast',{...point(e),radius:2.5});
        this.message('打中了　收鈴使現形');
      }
      for(const e of seen)if(this.time>e.seen&&!(e.staggerUntil>this.time)){
        const p=this.near(-e.leg*20+20+6*this._rand(),80+34*this._rand());
        Object.assign(e,{hidden:true,intangible:true,ai:'external',x:640+60*p.x,y:500+60*p.z,action:'chase'});
        this.message('收鈴使又藏進沙裡');
      }
      if(this.time>=m.raid){
        m.raid=this.time+17;
        if(this.enemies.length<10)this.squad(this.near(at.x,at.z-11),4);
      }
      m.captain=seen[0]||null;
      m.hint='收鈴使 '+m.progress+'/3　'+(seen.length?'現形了　快攻':'往波紋中心出招');
    };
  }

  // Act one, hold. The train never stops for you, only for the wind.
  convoy(m){
    const c=this.train=Object.assign(this.caravans[0],{radius:3.6,progress:100,next:0,pull:.6,blocks:[101,84,66,46]});
    Object.assign(m,{label:'藥隊',mark:'駝',x:c.x,z:c.z,radius:6,goal:89});
    this.wind=null;
    this.message('駝隊不等人　先到前面清路');
    this.run=at=>{
      if(!this.stripCart(c))return;
      this.gale([c],10);
      const blow=this.wind.phase==='blow';
      const crowd=this.enemies.filter(e=>e.hp>0&&distance(point(e),c)<c.radius).length;
      if(c.blocks.length&&c.z-c.blocks[0]<17){
        const z=c.blocks.shift();
        this.squad(this.near(c.x,z-4),6);
        this.message('前面有沙匪攔路');
      }
      c.walking=!blow&&crowd<3;
      if(c.walking)c.z=Math.max(24,c.z-1.6*this.stepDt);
      Object.assign(m,{z:c.z,progress:113-c.z});
      m.hint='藥材 '+Math.ceil(c.progress)+'%　'+(this.windy().trim()||(crowd>1?'沙匪搶藥　快回駝隊':'還有 '+Math.ceil(c.z-24)+' 步'));
      if(c.z>24)return;
      c.walking=false;this.caravans[1].z=24;
      this.finish('藥隊過渠了　藥商塞給你一包傷藥');
    };
  }

  // Act two, hunt. Nothing cuts them until they are the colour of something.
  dyes(m){
    Object.assign(m,{label:'染缸',mark:'染',goal:4,raid:this.time+18});
    this.vats=vats.map(([x,z],i)=>({...this.near(x,z),color:[0xd5382b,0x2f6fe0][i%2],ready:0}));
    this.ghosts=[];
    const rise=()=>{
      for(const x of [-7,7])this.ghosts.push(this.foe(x,-8-this.ghosts.length*2,{label:'奪聲使',ghost:true,hp:110,damage:12,speed:126}));
    };
    rise();
    this.message('奪聲使砍不動　引到染缸旁再打翻染缸');
    this.run=at=>{
      let alive=this.ghosts.filter(e=>e.hp>0);
      m.progress=this.ghosts.length-alive.length;
      if(!alive.length){
        if(this.ghosts.length===4)return this.finish('奪聲使全染了色　駝王的人不敢應聲');
        rise();alive=this.ghosts.filter(e=>e.hp>0);
        this.message('又來兩名奪聲使');
      }
      if(this.time>=m.raid){
        m.raid=this.time+18;
        if(this.enemies.length<9)this.squad(this.near(at.x,at.z-11),4);
      }
      if(this.tap)for(const v of this.vats)if(this.time>=v.ready&&distance(v,at)<2.9){
        v.ready=this.time+7;v.spilt=this.time;
        this._emit('blast',{x:v.x,z:v.z,radius:6});
        let n=0;
        for(const e of this.enemies)if(distance(point(e),v)<6){
          this.stagger(e,.8);
          if(e.ghost){if(!(e.stain>this.time))this.heal(8);e.stain=this.time+13;e.dye=v.color;n++}
        }
        this.message(n?'染上了　趁顏色還在快攻':'沒濺到　把他們引近一點');
        break;
      }
      const stained=alive.filter(e=>e.stain>this.time);
      m.captain=stained[0]||null;
      if(!stained.length){
        const full=this.vats.filter(v=>this.time>=v.ready),q=(full.length?full:this.vats).reduce((a,b)=>distance(b,at)<distance(a,at)?b:a);
        Object.assign(m,{x:q.x,z:q.z});
      }
      m.hint='奪聲使 '+m.progress+'/4　'+(stained.length?'顏色剩 '+Math.ceil(stained[0].stain-this.time)+' 秒　快攻':'引到染缸旁再打翻');
    };
  }

  // Act two, hold. Feihong does not carry water. She takes the fire in.
  quench(m){
    Object.assign(m,{label:'起火的攤子',mark:'火',goal:55,raid:this.time+4,spark:this.time,began:this.time});
    this.stalls=stalls.map(([x,z])=>({...this.near(x,z),heat:0,lost:false}));
    this.message('站到火邊　把火收進掌心');
    this.run=at=>{
      const open=this.stalls.filter(q=>!q.lost);
      if(this.time>=m.spark){
        const cold=open.filter(q=>!q.heat);
        m.spark=this.time+8-1.5*Math.min(1,m.progress/50);
        if(cold.length){
          const q=cold[Math.floor(this._rand()*cold.length)];
          q.heat=18;
          this._emit('blast',{x:q.x,z:q.z,radius:2});
        }
      }
      if(this.time>=m.raid){
        m.raid=this.time+14;
        if(this.enemies.length<9)this.squad(this.near(0,m.progress%2>1?-26:20),4);
      }
      let drawing=false;
      for(const q of open){
        if(!q.heat)continue;
        if(distance(q,at)<3.3){
          drawing=true;
          q.heat=Math.max(0,q.heat-45*this.stepDt);
          this.hero.energy=Math.min(100,this.hero.energy+17*this.stepDt);
          if(!q.heat){this.heal(10);this._emit('aid',{target:{x:q.x,y:this.world.floor(q.x,q.z),z:q.z}})}
          continue;
        }
        q.heat=Math.min(100,q.heat+2.3*this.stepDt);
        if(q.heat<100)continue;
        q.lost=true;
        this._emit('blast',{x:q.x,z:q.z,radius:5});
        this.message('一處攤子燒塌了　還剩 '+(open.filter(s=>!s.lost).length)+' 處');
      }
      this.fires=this.stalls.filter(q=>q.heat&&!q.lost).map(q=>({x:q.x,z:q.z,y:this.world.floor(q.x,q.z)+1.1,size:1.5,heat:.3+.7*q.heat/100}));
      const left=this.stalls.filter(q=>!q.lost);
      if(left.length<3)return this.fail();
      m.progress=this.time-m.began;
      const worst=left.reduce((a,b)=>b.heat>a.heat?b:a);
      Object.assign(m,{x:worst.x,z:worst.z,label:worst.heat?'起火的攤子':'驛市'});
      m.hint='驛市 '+left.length+'/5　'+(drawing?'收火中':worst.heat?'火勢 '+Math.ceil(worst.heat)+'%':'守住攤子')+'　剩 '+Math.max(0,Math.ceil(m.goal-m.progress))+' 秒';
      if(m.progress<m.goal)return;
      this.saved=left.length;
      this.finish('驛市保住 '+left.length+' 處　火留在她掌心');
    };
  }

  // Act three, hunt. Wall to wall, and strike the eyes between two gusts.
  storm(m){
    Object.assign(m,{label:'風眼',goal:3});
    this.wind=null;
    this.shelters=walls.map(([x,z])=>({...this.near(x,z),radius:2.5}));
    this.vortices=pillars.map(([x,z])=>this.foe(x,z,{label:'風眼',mark:'眼',hp:95,prop:true,ai:'external',fixed:true}));
    this.wards=this.vortices.slice();
    this.squad(this.near(0,-50),8);
    this.message('風停時往前　起風就躲到石牆後');
    this.run=at=>{
      this.gale(this.shelters,6);
      const left=this.vortices.filter(e=>e.hp>0);
      if(left.length<this.wards.length){
        for(const e of this.wards)if(!e.hp){const p=point(e);this._emit('blast',{...p,radius:5});this.squad(this.near(p.x*.6,p.z-5),6)}
        if(left.length)this.message('風眼碎了　還有 '+left.length+' 處');
      }
      this.wards=left;
      m.progress=3-left.length;
      if(!left.length)return this.finish('風停了　駝王再也捲不起沙牆');
      m.captain=left.reduce((a,b)=>distance(point(b),at)<distance(point(a),at)?b:a);
      m.hint='風眼 '+m.progress+'/3'+(this.windy()||'　風停了　快走');
    };
  }

  // Act three, hold. Her mother's bells, heard once and walked from memory.
  memory(m){
    Object.assign(m,this.near(0,-57),{label:'舊鈴',mark:'鈴',goal:3,radius:3,round:0});
    this.chimes=bells.map(([x,z],i)=>({...this.near(x,z),sign:signs[i],color:tints[i],lit:0}));
    const recite=()=>{
      m.show=true;m.step=0;m.next=this.time+1.2;m.walked=0;
      for(const e of this.enemies)this.stagger(e,1);
    };
    const compose=()=>{
      m.tune=[];
      while(m.tune.length<m.round+3){const n=Math.floor(this._rand()*4);if(n!==m.tune.at(-1))m.tune.push(n)}
      this.squad(this.near(0,-72),3+m.round);
      recite();
    };
    compose();
    this.message('先聽一遍　再照順序踏鈴');
    this.run=at=>{
      const inside=this.chimes.findIndex(c=>distance(c,at)<2.5);
      if(inside<0)m.inside=-1;
      if(m.show){
        m.inside=inside;
        if(this.time>=m.next){
          if(m.step===m.tune.length){m.show=false;this.message('換你了　踏出剛才的順序')}
          else{
            this.chimes[m.tune[m.step++]].lit=this.time+.75;
            m.next=this.time+1;
            this._emit('chime',{});
          }
        }
        const now=this.chimes.find(c=>c.lit>this.time);
        m.hint='第 '+(m.round+1)+'/3 曲　記住順序　'+(now?'「'+now.sign+'」':'…');
        return;
      }
      m.hint='第 '+(m.round+1)+'/3 曲　踏鈴 '+m.walked+'/'+m.tune.length+(inside>=0&&inside===m.inside&&!m.walked?'　先走出鈴圈':'　別踩錯');
      if(inside<0||inside===m.inside)return;
      m.inside=inside;
      const c=this.chimes[inside];
      c.lit=this.time+.6;
      if(inside!==m.tune[m.walked]){
        this.squad(this.near(c.x,c.z-6),3);
        this.message('錯了　鈴聲從頭再響一遍');
        return recite();
      }
      this._emit('chime',{});
      this.heal(5);
      this._emit('blast',{x:c.x,z:c.z,radius:6});
      for(const e of this.enemies)if(distance(point(e),c)<6)this.stagger(e,2);
      if(++m.walked<m.tune.length)return;
      m.progress=++m.round;
      this.heal(20);
      if(m.round===3)return this.finish('三曲都對了　舊鈴記得她');
      this.message('這一曲對了　下一曲更長');
      compose();
    };
  }

  _damageEnemy(e,damage,hit,push){
    if(e.ghost&&!(e.stain>this.time)){
      if(this.time>=(e.told||0)){
        e.told=this.time+.4;
        this._emit('guard',{x:e.x,y:e.y,enemyId:e.id,damage:0,source:typeof hit==='string'?hit:hit.source,hp:e.hp});
      }
      return;
    }
    super._damageEnemy(e,damage,hit,push);
  }

  _advanceEnemies(dt){
    for(const e of this.thief||[])if(e.hidden&&e.hp>0){
      const a=this.time*.13+e.leg*2.1;
      this.march(e,this.near(34*Math.sin(a),98+18*Math.cos(a*1.7)),dt);
    }
    if(this.train&&this.act===0)return this.raidCart(this.train,dt,()=>super._advanceEnemies(dt));
    super._advanceEnemies(dt);
  }

  finish(text){
    this.wind=this.thief=this.ripples=this.vats=this.ghosts=this.stalls=this.fires=this.shelters=this.vortices=this.chimes=null;
    super.finish(text);
  }

  seal(){
    this.phase++;
    this.sealing=false;
    this.maxAttackersOverride=3+this.phase;
    this.boss.hpFloor=0;
    this.sequence=this.phase===1?['日','月']:['星','日','月'];
    // Every bell taken back is one word fewer to answer.
    if(this.picks[0]===hunted)this.sequence.pop();
    this.bells=signs.slice(0,3).map((sign,i)=>({sign,x:(i-1)*15,z:i===1?-81:-99,color:tints[i]}));
    this.insideBell=this.bells.find(q=>distance(point(this.hero),q)<4);
    this.message(this.phase===1?'循鈴破陣　依序踏入旗陣':'萬籟俱寂　看旗語破陣');
  }

  duel(at){
    const h=this.hero;
    if(!this.started){
      if(distance(at,this.throne)>13)return;
      this.summon();
      Object.assign(this.boss,{hp:570,maxHp:570,damage:16,calm:true,specialScale:.43});
      this.medicine=this.picks[0]===held;
    }
    const boss=this.boss;
    if(this.sealing)this.seal();
    if(!boss.hp)return this.win('dunhuang',2400,share);
    if(this.medicine&&h.hp>0&&h.hp<h.maxHp*.35){
      this.medicine=false;
      this.heal(Math.ceil(h.maxHp*.6));
      this._emit('aid',{target:at});
      this.message('用了藥商給的傷藥　生命回復');
    }
    if(this.picks[1]===held)h.energy=Math.min(100,h.energy+(this.record.saved||3)*this.stepDt);
    const q=this.bells.find(b=>b.sign===this.sequence[0]);
    if(this.insideBell&&distance(at,this.insideBell)>=4)this.insideBell=null;
    if(q&&this.insideBell!==q&&distance(at,q)<4){
      this.sequence.shift();
      if(this.phase===1)this._emit('chime',{});
      this._emit('aid',{target:{...q,y:0}});
      if(!this.sequence.length){
        this.bells=[];
        boss.damage+=2;boss.recover=1.4-this.phase*.2;
        this.heal(50);h.energy=100;
        this.stagger(boss,this.picks[2]===held?5:2.6);
        this.message(this.picks[2]===held?'舊鈴壓住駝王　趁勢猛攻':'裂鈴開　趁勢反擊');
      }
    }
    if(this.phase&&!this.sequence.length&&this.picks[2]!==hunted&&this.time>=(this.gust||0)){
      this.gust=this.time+10-this.phase;
      boss.cast=Math.max(boss.cast,this.gust-3);
      for(let i=-4;i<=4;i++)this.hazards.push({owner:boss,x:at.x+i*3,z:at.z,radius:1.8,until:this.time+1.8+i*.12});
      this.message('沙牆橫掃　往前後閃避');
    }
    this.comrades();
    this.hazardsStep(at);
  }
}
