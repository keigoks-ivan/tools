import { point, distance } from './director.js';
import { Acts, hunted, held, reached } from './acts.js';
import { share } from './growth.js';
import { cityRoster } from './deployment.js';

const {PI,sin,cos,hypot,min,max,ceil,floor}=Math;

export const dun={
  id:'dunhuang',lead:'jade',record:'sand',capital:true,land:'dunhuang',music:'dunhuang',name:'敦煌石窟',rank:30,
  boss:'借相夫人',color:0x86dcb8,hazard:'墨雨',start:[4,152],flags:[[4,122]],throne:[6,-66],count:0,share:460,
  incident:'敦煌卷　壁上歸人　／　按 R 騎馬',tale:'從沙道、窟前到大像閣，把被畫進牆裡的人帶回來。',
  camps:[[2,54],[0,-22],[6,-46]],ways:[['scribe','relay'],['daylight','colours'],['twin','joined']],
  openings:[
    [137,132,16,'沙道墨兵','沿河岸往北　迎擊墨兵'],
    [42,45,18,'窟前墨兵','往石窟推進　迎擊墨兵'],
    [-32,-29,20,'閣前墨兵','往大像閣推進　迎擊墨兵']
  ]
};
export const stations=['沙道','窟前','大像閣'];
// The three mineral pigments of the caves.
export const pigments=[{name:'朱砂',hue:0xd2452f},{name:'石青',hue:0x3c86c6},{name:'石綠',hue:0x46b083}];

// Closed outlines, drawn on the sand one metre at a time.
const lotus=Array.from({length:60},(_,i)=>{const a=i*PI/30,r=.8+.2*cos(6*a);return [r*sin(a),r*cos(a)]});
const deer=[[-.95,-.15],[-.62,-.35],[.18,-.34],[.4,-.78],[.28,-1.02],[.5,-.9],[.62,-1.08],[.68,-.82],[.96,-.66],[.72,-.5],[.62,-.05],
  [.66,.9],[.5,.9],[.4,.22],[-.42,.2],[-.5,.9],[-.68,.9],[-.72,.16]];
const guard=[[0,-1.1],[.2,-.92],[.32,-.6],[.24,-.36],[.72,-.16],[.95,.3],[.7,.42],[.56,.2],[.6,.98],[.12,.98],[0,.5],[-.12,.98],[-.6,.98],
  [-.56,.2],[-.7,.42],[-.95,.3],[-.72,-.16],[-.24,-.36],[-.32,-.6],[-.2,-.92]];
function resample(points,step,closed){
  const line=closed?[...points,points[0]]:points,out=[];
  let carry=0;
  for(let i=0;i<line.length-1;i++){
    const [a,b]=[line[i],line[i+1]],d=hypot(b.x-a.x,b.z-a.z);
    let s=carry;
    for(;s<d;s+=step)out.push({x:a.x+(b.x-a.x)*s/d,z:a.z+(b.z-a.z)*s/d});
    carry=s-d;
  }
  return out;
}
const outline=(shape,x,z,size)=>resample(shape.map(([u,v])=>({x:x+u*size,z:z+v*size})),1,true);
const figures=[[lotus,5,112,7.4],[deer,5,90,7.2],[guard,5,68,7]];

const lamps=[[0,120],[-13,106],[13,94],[-11,80],[14,68],[0,56]];
const sunlit={x:33,z:24};
// Each mirror can point at three places. A name leads on to another mirror or a cave.
const glass=[
  {x:14,z:24,from:sunlit,to:[{x:31,z:2},1,2],at:0},
  {x:-6,z:18,from:0,to:['0',3,{x:-4,z:40}],at:2},
  {x:14,z:-6,from:0,to:[{x:31,z:-18},3,1],at:0},
  {x:-6,z:-12,from:1,to:['1','2',{x:-2,z:-30}],at:2}
];
const plans=[[[0,1],[1,0]],[[0,1],[1,1],[3,0]],[[0,2],[2,1],[3,1]]];
const caves=[30,6,-18],wall=-25.3;
const basins=[[-9,37],[-2,14],[-9,-9]];
const centre={x:5,z:-56};

export function grotto(save){
  const act=reached(save.sand),{wins}=save.sand;
  return `<small>敦煌卷　／　建議 Lv.30</small>
    <h2>壁上歸人</h2>
    <p>「牆上多了一隊人。阿婆說，中間那個是她兒子。」</p>
    <p>蘇青蘿把燕飛紅帶回的壁畫殘片湊到牆邊，缺口剛好補得上。畫裡的軍士都回了家，城裡的人卻一個個沒了影子。她拆下弓弦，換上一管筆。</p>
    <p class="note">${dun.tale} 三段各有一次抉擇，都會改變最後一戰。借相夫人只畫得出她看過的部分，假身頭上的寶相花一定少一瓣。</p>
    ${cityRoster(save,dun)}<p>戰段　${act} / 3　・　${wins?'已鎮守 '+wins+' 次':'尚未鎮守'}</p>
    <button class="gold" data-travel="dunhuang">${act?'續戰　'+(stations[act]||dun.boss):'出陣'}</button><button data-link="journey">回驛站</button>
    <p class="note">取景參照莫高窟崖面、宕泉河岸與唐代壁畫。大像閣的樓層、棧道走向與妖異為創作。</p>`;
}

export class Dunhuang extends Acts {
  constructor(world,save,small){
    super(dun,world,save,small);
    this.maxAttackersOverride=3;
    this.floors=[860,430];
    this.dusk=this.dark=0;
    this.images=[];
  }

  get sealed(){return this.images?.length>0}

  get command(){
    if(this.done)return '壁上無人';
    if(this.images.length)return this.dusk>.5?'天暗了　等光回來再認':'找出寶相花完整的那一個';
    return this.boss?'借相夫人　第 '+(this.phase+1)+' 勢':'前往大像閣迎戰借相夫人';
  }

  objective(){
    if(!this.mission&&this.images.length)return {...this.throne,label:'辨認真身'};
    return super.objective();
  }

  squad(center,count,from){
    const first=this.enemies.length;
    super.squad(center,count,from);
    for(const e of this.enemies.slice(first)){
      const elite=e.role==='elite';
      e.maxHp=e.hp+=elite?42:12;
      e.damage+=4;e.speed*=1.24;
      e.recover=elite?1.1:1.45;
    }
  }

  step(dt,input){
    const press=!!(input.attack||input.heavy);
    if(press&&!this.pressed&&!this.choosing)this.tap=true;
    this.pressed=press;
    super.step(dt,input);
    this.tap=false;
    this.dusk+=(this.dark-this.dusk)*min(1,dt*2.6);
  }

  // A dipped arrow looks for its own colour first, unless someone is already at her throat.
  _startAttack(kind,branch){
    super._startAttack(kind,branch);
    const hue=this.brush?.hue,h=this.hero;
    if(!hue||!this.attack)return;
    const d=e=>hypot(e.x-h.x,e.y-h.y);
    if(this.enemies.some(e=>!e.prop&&e.hp>0&&d(e)<150))return;
    const e=this.gaps.filter(e=>e.hue===hue&&d(e)<620).sort((a,b)=>d(a)-d(b))[0];
    if(!e)return;
    h.facing=Math.atan2(e.y-h.y,e.x-h.x);
    if(this.attack.projectile)this.attack.targetId=e.id;
  }

  _hurtHero(e){
    const hp=this.hero.hp;
    super._hurtHero(e);
    if(this.flame&&this.hero.hp<hp){
      this.flame=null;
      this._emit('blast',{...point(this.hero),radius:1});
      this.message('火種被打滅了　回亮著的燈再取');
    }
  }

  // Keep pressure on a task without drowning it.
  raid(m,gap,at,count=4,room=10){
    if(this.time<m.raid)return;
    m.raid=this.time+gap;
    if(this.enemies.filter(e=>!e.prop&&e.ai!=='external').length<room)this.squad(this.near(at.x,at.z),count);
  }

  // Act one, hunt. A drawing that closes gets up and walks, so never let it close.
  scribe(m){
    Object.assign(m,{label:'執筆使',mark:'筆',goal:3,raid:this.time+12});
    this.scribes=[];
    const begin=()=>{
      const [shape,x,z,size]=figures[m.progress];
      this.ink={path:outline(shape,x,z,size),drawn:0,torn:new Set(),hue:pigments[m.progress].hue,closed:false};
      const p=this.ink.path[0];
      this.pen=this.foe(p.x,p.z,{label:'執筆使',hp:180+25*m.progress,damage:12,ai:'external',speed:118+8*m.progress,mend:null,dry:0});
      this.scribes=[this.pen];
      this.squad(this.near(x,z),4);
    };
    begin();
    this.message('踩斷墨線　執筆使回頭補筆時猛攻');
    this.run=at=>{
      const e=this.pen,k=this.ink,n=k.path.length;
      if(!(e.hp>0)){
        m.progress++;
        this.heal(45);
        this.hero.energy=min(100,this.hero.energy+45);
        this.ink=null;
        this.scatter([point(e)],8);
        if(m.progress===3){this.scribes=null;return this.finish('三枝筆都折了　夫人少一個假身')}
        begin();
        this.message('筆折了一枝　下一個已經動筆');
      }
      else if(e.mend!==null){
        if(this.march(e,k.path[e.mend],this.stepDt)<.15){
          e.still+=this.stepDt;
          if(e.still>2.2){k.torn.clear();e.mend=null;e.dry=this.time+4;this.message('線補好了　再踩斷它')}
        }
      }else{
        const next=min(n-1,floor(k.drawn)+1);
        k.drawn=next-min(1,this.march(e,k.path[next],this.stepDt));
        if(k.drawn>=n-1){
          // The outline closes and the picture steps off the sand.
          this._emit('blast',{x:k.path[0].x,z:k.path[0].z,radius:6});
          const g=this.foe(figures[m.progress][1],figures[m.progress][2],{label:'畫中將',hp:120,damage:14,speed:128});
          g.guard=false;
          k.drawn=0;k.torn.clear();
          this.message('畫活了　畫中將走了出來');
        }else if(this.time>=e.dry){
          const i=k.path.findIndex((p,i)=>i<k.drawn-2&&distance(p,at)<.95);
          if(i>=0){
            for(const j of [i-1,i,i+1])if(j>=0)k.torn.add(j);
            e.mend=i;e.still=0;
            this.heal(6);
            // The broken line lashes out at whoever stands near it.
            this.scatter([at],3.4,45);
            this.message('墨線斷了　趁他補筆快攻');
          }
        }
      }
      this.raid(m,20,{x:at.x,z:at.z-10},4,7);
      m.captain=this.pen;
      const part=ceil(100*this.ink.drawn/this.ink.path.length);
      m.hint='執筆使 '+m.progress+'/3　'+(this.pen.mend!==null?'他在補筆　快攻':'畫了 '+part+'%　去踩斷墨線');
    };
  }

  // Act one, hold. One flame, six cold lamps, and every blow puts it out.
  relay(m){
    Object.assign(m,{label:'石燈',mark:'燈',goal:5,raid:this.time+9,thief:this.time+20});
    this.dark=.82;
    this.lanterns=lamps.map(([x,z],i)=>({...this.near(x,z),lit:!i,since:this.time,radius:4.6,next:false}));
    this.message('天暗了　從亮的燈取火，一盞一盞傳下去');
    this.run=at=>{
      const all=this.lanterns,near=all.find(q=>distance(q,at)<2.8);
      if(near?.lit){
        if(!this.flame)this._emit('aid',{target:at});
        this.flame={until:this.time+9,span:9};
      }else if(near&&this.flame){
        near.lit=true;near.since=this.time;
        this.flame={until:this.time+9,span:9};
        this.heal(14);
        this._emit('aid',{target:{...near,y:at.y}});
        this._emit('blast',{x:near.x,z:near.z,radius:near.radius});
        const left=all.filter(q=>!q.lit);
        if(!left.length){this.lanterns=this.flame=null;this.dark=0;return this.finish('六盞燈都亮了　夫人藏不久')}
        this.message('點亮了　還有 '+left.length+' 盞');
        this.squad(this.near(left[0].x,left[0].z),4);
      }
      if(this.flame&&this.time>=this.flame.until){this.flame=null;this.message('火種滅了　回亮著的燈再取')}
      // Lamplight holds the ink soldiers back. Only the snuffer walks through it.
      if(this.time>=(m.pulse||0)){
        m.pulse=this.time+.9;
        for(const e of this.enemies)if(!e.snuff&&all.some(q=>q.lit&&distance(q,point(e))<q.radius))this.stagger(e,.4);
      }
      if(this.time>=m.thief&&!(this.snuffer?.hp>0)){
        m.thief=this.time+26;
        const lit=all.filter(q=>q.lit),q=lit.at(-1),x=at.x+(at.x>0?-13:13);
        this.snuffer=this.foe(x,q.z-6,{label:'滅燈使',hp:95,damage:13,ai:'external',speed:105,snuff:true,goal:q});
        this.message('滅燈使來了　別讓他靠近燈');
      }
      const s=this.snuffer;
      if(s?.hp>0){
        if(!s.goal.lit)s.goal=all.filter(q=>q.lit).sort((a,b)=>distance(a,point(s))-distance(b,point(s)))[0];
        if(s.goal&&this.march(s,s.goal,this.stepDt)<1.2&&all.filter(q=>q.lit).length>1){
          s.blow=(s.blow||0)+this.stepDt;
          if(s.blow>2){s.blow=0;s.goal.lit=false;this._emit('blast',{x:s.goal.x,z:s.goal.z,radius:2});this.message('一盞燈被吹滅了')}
        }
      }
      this.raid(m,15,{x:at.x,z:at.z-11});
      const goal=this.flame?all.find(q=>!q.lit):all.filter(q=>q.lit).reduce((a,b)=>distance(b,at)<distance(a,at)?b:a);
      for(const q of all)q.next=q===goal;
      m.progress=all.filter(q=>q.lit).length-1;
      m.captain=null;
      Object.assign(m,{x:goal.x,z:goal.z,label:this.flame?'下一盞燈':'去取火'});
      m.hint='石燈 '+(m.progress+1)+'/6　'+(this.flame?'火種剩 '+ceil(this.flame.until-this.time)+' 秒　別被打到':'到亮著的燈邊取火');
    };
  }

  // Act two, hunt. Painters once led daylight into the caves with mirrors.
  daylight(m){
    Object.assign(m,{label:'銅鏡',mark:'鏡',goal:3,raid:this.time+10,burn:0,turn:0});
    this.dark=.3;
    this.mirrors=glass.map(q=>({...q,...this.near(q.x,q.z),face:0,turned:-9}));
    this.mouths=caves.map(z=>({...this.near(wall,z),warm:0,open:false,dx:1,dz:0}));
    this.squad(this.near(4,-4),7);
    this.message('打銅鏡轉方向　把日光送進三個洞窟');
    this.run=at=>{
      const set=this.mirrors;
      if(this.tap&&this.time>=m.turn){
        const q=set.find(q=>distance(q,at)<2.8);
        if(q){
          q.at=(q.at+1)%3;q.turned=this.time;m.turn=this.time+.3;
          this._emit('chime',{});
        }
      }
      this.trace();
      const target=this.mouths.find(q=>q===this.lightAt);
      for(const q of this.mouths)if(!q.open){
        q.warm=max(0,min(1,q.warm+(q===target?.42:-.2)*this.stepDt));
        if(q.warm<1)continue;
        q.open=true;m.progress++;
        this.heal(20);
        this._emit('blast',{x:q.x,z:q.z,radius:6});
        for(const e of this.enemies)if(distance(point(e),q)<12)this.stagger(e,2);
        if(m.progress===3){this.burst=null;return this.finish('三個洞窟都亮了　日光會幫你照她')}
        this.squad(this.near(q.x+7,q.z),6);
        this.message('洞窟亮了　還有 '+(3-m.progress)+' 個');
      }
      // The beam is a weapon too. Captains can also stand in its way.
      if(this.time>=m.burn){
        m.burn=this.time+.5;
        for(const e of [...this.enemies])if(e.hp>0&&this.rays.some(r=>off(r,point(e))<.95)){
          this._damageEnemy(e,13,'special');
          if(e.hp>0)this.stagger(e,.35);
        }
      }
      this.raid(m,16,{x:at.x,z:at.z-10},4);
      const want=this.mouths.findIndex(q=>!q.open),wrong=plans[want]?.find(([i,n])=>set[i].at!==n);
      const q=wrong?set[wrong[0]]:this.mouths[max(0,want)];
      Object.assign(m,{x:q.x,z:q.z,label:wrong?'轉這面銅鏡':'洞窟'});
      m.hint='洞窟 '+m.progress+'/3　'+(this.blocker?'妖將擋住光　打倒他':target&&!target.open?'照到了　'+floor(target.warm*100)+'%':'打銅鏡　讓光轉向');
    };
  }

  // Follow the light from mirror to mirror until it meets a cave, a captain or open sand.
  trace(){
    const set=this.mirrors,aim=(q,from)=>{
      const end=this.place(q.to[q.at]),a=Math.atan2(q.z-from.z,q.x-from.x),b=Math.atan2(end.z-q.z,end.x-q.x);
      q.face=Math.atan2(sin(b)-sin(a),cos(b)-cos(a));
    };
    for(const q of set)aim(q,typeof q.from==='number'?set[q.from]:q.from);
    this.rays=[];this.lightAt=this.blocker=null;
    let from=sunlit,to=set[0];
    for(let i=0;i<6;i++){
      const ray={x1:from.x,z1:from.z,x2:to.x,z2:to.z};
      const wall=this.enemies.filter(e=>e.role==='elite'&&e.hp>0&&off(ray,point(e))<.8)
        .sort((a,b)=>distance(point(a),from)-distance(point(b),from))[0];
      if(wall){
        const p=point(wall);
        this.blocker=wall;this.rays.push({...ray,x2:p.x,z2:p.z});
        return;
      }
      this.rays.push(ray);
      if(!set.includes(to)){if(this.mouths.includes(to))this.lightAt=to;return}
      aim(to,from);
      [from,to]=[to,this.place(to.to[to.at])];
    }
  }
  place(q){return typeof q==='number'?this.mirrors[q]:typeof q==='string'?this.mouths[q]:q}

  // Act two, hold. Dip the arrow, then paint from across the court.
  colours(m){
    Object.assign(m,{label:'壁畫',mark:'畫',goal:7,raid:this.time+7,next:this.time});
    this.murals=caves.map((z,i)=>({x:wall-.5,z,yaw:PI/2,w:9.6,h:4.6,keep:1,slots:[-3,0,3].map((d,j)=>({z:z+d,up:[1.5,2.5,1.7][(i+j)%3],gap:null}))}));
    this.pots=basins.map(([x,z],i)=>({...this.near(x,z),hue:pigments[i].hue,name:pigments[i].name}));
    this.gaps=[];this.brush=null;
    this.message('先踩顏料碗，再射同色的缺口');
    this.run=at=>{
      const live=this.murals.filter(q=>q.keep>0);
      const open=this.gaps.filter(e=>e.hp>0);
      if(this.time>=m.next&&open.length<min(3,7-m.progress)){
        m.next=this.time+2.4;
        const spots=live.flatMap(q=>q.slots.map(s=>[q,s])).filter(([,s])=>!s.gap);
        if(spots.length){
          const [q,s]=spots[floor(this._rand()*spots.length)],pick=pigments[floor(this._rand()*3)];
          const e=this.foe(wall+.6,s.z,{label:pick.name+'缺口',mark:pick.name[1],hp:99,prop:true,ai:'external',fixed:true,hue:pick.hue,filled:0,yaw:PI/2,up:s.up,mural:q,slot:s});
          s.gap=e;this.gaps.push(e);
        }
      }
      const pot=this.pots.find(q=>distance(q,at)<2.4);
      if(pot){
        if(this.brush?.hue!==pot.hue){this._emit('chime',{});this.message('箭上沾了'+pot.name)}
        this.brush={hue:pot.hue,name:pot.name,until:this.time+15};
      }
      if(this.brush&&this.time>=this.brush.until)this.brush=null;
      for(const e of open){
        const q=e.mural;
        q.keep=max(0,q.keep-.0062*this.stepDt);
        if(q.keep)continue;
        for(const s of q.slots)if(s.gap){s.gap.hp=0;s.gap=null}
        this._emit('blast',{x:q.x+2,z:q.z,radius:6});
        this.message('一面壁畫剝落了');
      }
      this.enemies=this.enemies.filter(e=>!e.hue||e.hp>0);
      this.gaps=this.gaps.filter(e=>e.hp>0);
      const left=this.murals.filter(q=>q.keep>0).length;
      if(left<2)return this.fail();
      if(m.progress>=7){
        this.saved=left;
        return this.finish('壁畫補全了　走出 '+left*2+' 位歸人');
      }
      this.raid(m,18,{x:min(16,at.x+10),z:at.z},5);
      const want=this.gaps[0]&&(this.gaps.find(e=>e.hue===this.brush?.hue)||this.gaps[0]);
      const bowl=want&&this.pots.find(q=>q.hue===want.hue),goal=want?(this.brush?.hue===want.hue?point(want):bowl):this.pots[1];
      Object.assign(m,{x:goal.x,z:goal.z,label:!want?'壁畫':goal===bowl?'沾'+bowl.name:'射'+this.brush.name+'缺口'});
      const worst=min(...this.murals.filter(q=>q.keep>0).map(q=>q.keep));
      m.hint='補筆 '+m.progress+'/7　'+(this.brush?'箭上是'+this.brush.name+'　射同色缺口':'去踩顏料碗')+'　壁畫 '+ceil(worst*100)+'%';
    };
  }

  // Act three, hunt. Your reflection walks where you walk, the other way round.
  twin(m){
    Object.assign(m,{label:'光柱',mark:'光',goal:3,raid:this.time+12,shot:this.time+4,since:this.time});
    this.dark=.55;
    this.wraith={hp:1,damage:15,role:'elite'};
    const open=()=>{
      const n=m.progress,c=this.near(centre.x,centre.z);
      this.fold={kind:n===1?'point':'line',x:c.x,z:c.z,angle:n===2?PI/4:PI/2};
      this.shafts=(n===1?[[-8,-6],[8,-6]]:[[-9,0]]).map(([x,z])=>({x:c.x+x,z:c.z+z,radius:2.3,on:true}));
      this.double={x:c.x,z:c.z,facing:0,moving:false,burn:0,born:this.time,dead:0};
      m.since=this.time;
    };
    open();
    this.message('倒影學你走路　把他引進光裡');
    this.run=at=>{
      const d=this.double,f=this.fold;
      if(d.dead){
        if(this.time<d.dead+1.1)return;
        if(m.progress===3){this.double=this.shafts=this.fold=null;this.dark=0;return this.finish('倒影碎了　夫人學不會你')}
        open();
        this.message(m.progress===1?'這次前後左右都相反':'光柱會走　摺線也斜了');
        return;
      }
      const to=this.reflect(at);
      d.moving=distance(d,to)>.02;
      const ease=min(1,this.stepDt*14);
      d.x+=(to.x-d.x)*ease;d.z+=(to.z-d.z)*ease;
      d.facing=Math.atan2(at.z-d.z,at.x-d.x);
      if(m.progress===2){
        const a=.3*(this.time-m.since)+PI;
        Object.assign(this.shafts[0],{x:f.x+9*cos(a),z:f.z+9*sin(a)});
      }
      const lit=this.shafts.find(q=>q.on),burning=distance(d,lit)<lit.radius;
      d.burn=max(0,min(1,d.burn+(burning?.75:-.3)*this.stepDt));
      if(d.burn===1){
        lit.on=false;d.burn=0;
        this.heal(12);
        this._emit('blast',{x:d.x,z:d.z,radius:4});
        if(this.shafts.every(q=>!q.on)){
          m.progress++;d.dead=this.time;
          this._emit('aid',{target:at});
          return;
        }
        this.message('燒穿了一半　還有一道光');
        m.since=this.time;
      }
      if(this.time>=m.shot){
        m.shot=this.time+3.3;
        this.hazards.push({owner:this.wraith,x:at.x,z:at.z,radius:1.9,until:this.time+1.2});
      }
      this.raid(m,18,{x:at.x,z:at.z-10},4,8);
      this.hazardsStep(at);
      // After a while, stop teasing and mark the spot where the hero has to stand.
      const help=this.time-m.since>15,spot=help?this.reflect(lit):lit;
      Object.assign(m,{x:spot.x,z:spot.z,label:help?'你站這裡':'光柱'});
      m.hint='倒影 '+m.progress+'/3　'+(burning?'照到他了　站穩':m.progress===1?'你往前他往後　你往左他往右':m.progress===2?'隔著斜線照鏡子':'你往右走　他就往左走');
    };
  }
  reflect(p){
    const f=this.fold,x=p.x-f.x,z=p.z-f.z;
    let u=-x,v=-z;
    if(f.kind==='line'){
      const c=cos(f.angle),s=sin(f.angle),k=2*(x*c+z*s);
      u=k*c-x;v=k*s-z;
    }
    const [w,e,n,south]=this.world.bounds;
    return {x:max(w,min(e,f.x+u)),z:max(n,min(south,f.z+v))};
  }

  // Act three, hold. She can only copy what she has seen, so stay ahead of her brush.
  joined(m){
    Object.assign(m,{label:'起筆處',mark:'畫',goal:3,raid:this.time+8});
    const lines=[
      t=>[13*sin(PI*(t-.5))*-1,-9+18*t+4*sin(t*PI*3)],
      t=>[11*sin(t*PI*2.4),10-19*t],
      t=>{const a=t*PI*3.1,r=2+10.5*t;return [r*cos(a),r*sin(a)*.82]}
    ];
    const open=()=>{
      const c=this.near(centre.x,centre.z),f=lines[m.progress];
      const path=resample(Array.from({length:90},(_,i)=>{const [x,z]=f(i/89);return {x:c.x+x,z:c.z+z}}),.8,false);
      this.stroke={path,at:0,shade:-1,from:0};
    };
    open();
    this.squad(this.near(centre.x,centre.z),7);
    this.message('從起點沿線跑　別讓墨影追上');
    this.run=at=>{
      const s=this.stroke,n=s.path.length,pace=4+.45*m.progress;
      if(s.at||distance(at,s.path[0])<1.4){
        if(!s.at){s.at=1;s.from=this.time;this._emit('chime',{})}
        for(let i=0;i<4&&s.at<n-1;i++){
          const ahead=[1,2].find(k=>s.path[s.at+k]&&distance(at,s.path[s.at+k])<1.5);
          if(!ahead)break;
          s.at+=ahead;
        }
        s.shade=max(-1,(this.time-s.from-1.4)*pace);
      }
      if(s.at>=n-1){
        m.progress++;
        this.heal(24);
        this._emit('aid',{target:at});
        this._emit('blast',{x:at.x,z:at.z,radius:6});
        for(const e of this.enemies)if(distance(point(e),at)<9)this.stagger(e,2);
        if(m.progress===3){this.stroke=null;return this.finish('兩個半幅合上了　她畫不出背面')}
        open();
        this.squad(this.near(at.x,at.z-9),5);
        this.message('這一筆成了　還有 '+(3-m.progress)+' 筆');
      }else if(s.shade>=s.at){
        this.hurtHero(12);
        this._emit('blast',{x:at.x,z:at.z,radius:3});
        open();
        this.message('被墨影追上　從起點重畫');
      }
      this.raid(m,16,{x:at.x,z:at.z-11},4,9);
      const q=this.stroke,next=q.path[min(q.path.length-1,q.at+(q.at?4:0))];
      Object.assign(m,{x:next.x,z:next.z,label:q.at?'往前畫':'起筆處'});
      m.hint='合畫 '+m.progress+'/3　'+(q.at?floor(100*q.at/q.path.length)+'%　'+(q.at-q.shade<6?'墨影快追上了':'沿著線跑'):'先清敵人　再踩起點');
    };
  }

  _damageEnemy(e,damage,hit,push){
    const source=typeof hit==='string'?hit:hit.source;
    if(e.hue){
      if(!(e.hp>0)||this.time<(e.told||0)||source==='art')return;
      e.told=this.time+.12;
      if(this.brush?.hue!==e.hue){
        this._emit('guard',{x:e.x,y:e.y,enemyId:e.id,damage:0,source,hp:e.hp});
        if(this.time>=(this.scold||0)){this.scold=this.time+3;this.message(this.brush?'顏色不對　這裡要'+pigments.find(p=>p.hue===e.hue).name:'箭上沒有顏料　先踩顏料碗')}
        return;
      }
      e.filled=min(1,e.filled+.5);
      this._emit('aid',{target:point(e)});
      if(e.filled<1)return;
      e.hp=0;e.slot.gap=null;
      e.mural.keep=min(1,e.mural.keep+.2);
      this.mission.progress++;
      this.heal(8);
      this.splash(point(e),e.hue);
      return;
    }
    if(e.image)return this.accuse(e,source);
    // Ink still flowing from the brush protects the hand that holds it.
    if(e===this.pen&&e.mend===null)damage*=.3;
    super._damageEnemy(e,damage,hit,push);
  }

  // Everyone near these points is thrown off his feet.
  scatter(points,radius,power=90){
    for(const p of points)this._emit('blast',{x:p.x,z:p.z,radius});
    for(const e of this.enemies){
      if(e.prop||e.image||e.ai==='external'||!(e.hp>0)||points.every(p=>distance(point(e),p)>radius))continue;
      super._damageEnemy(e,e.role==='elite'?power/2:power,'special',360);
      if(e.hp>0)this.stagger(e,1.2);
    }
  }

  // A mended wall throws its colour back over the court, and the soldiers with it.
  splash(p,hue){
    const at=point(this.hero);
    this.flood={x:p.x,z:p.z,hue,at:this.time};
    this.scatter([p,at],9,140);
    this.hero.energy=min(100,this.hero.energy+12);
    this.message(['補好了　牆把顏色還給你','潑彩　一掃而空'][this.mission.progress%2]);
  }

  finish(text){
    for(const e of this.enemies)if(e.ai==='external'&&e!==this.boss)e.hp=0;
    this.enemies=this.enemies.filter(e=>e.hp>0);
    this.dark=0;
    this.hazards=[];
    this.ink=this.scribes=this.pen=this.lanterns=this.flame=this.snuffer=this.mirrors=this.mouths=this.rays=null;
    this.murals=this.gaps=this.pots=this.brush=this.double=this.shafts=this.fold=this.stroke=null;
    super.finish(text);
  }

  // She steps into her own picture. Every copy lacks the petal that nobody saw her paint.
  seal(){
    this.phase++;
    this.sealing=false;
    this.maxAttackersOverride=3+this.phase;
    const boss=this.boss,c=this.throne,count=3+this.phase-(this.picks[0]===hunted?1:0);
    boss.hpFloor=0;
    Object.assign(boss,{hidden:true,intangible:true,ai:'external',action:'chase'});
    if(this.locked===boss)this.locked=null;
    this.hazards=this.hazards.filter(z=>z.owner!==boss);
    this.riposte=null;
    this.turning=0;this.sealedAt=this.time;this.proof=false;
    const first=floor(this._rand()*count);
    this.images=Array.from({length:count},(_,i)=>{
      const a=PI*2*i/count,e=this.foe(c.x+8*sin(a),c.z+8*cos(a),{label:'鏡相',hp:999,damage:0,ai:'external',fixed:true,image:true,flaw:-1});
      e.leg=a;return e;
    });
    this.paint(first);
    this._emit('blast',{x:c.x,z:c.z,radius:9});
    this.message(this.phase===1?'哪一個才是她　找花瓣完整的':'光一暗花就看不見　記住她的位置');
  }
  paint(real){
    const bag=[0,1,2,3,4,5,6,7];
    this.images.forEach((e,i)=>{e.flaw=i===real?-1:bag.splice(floor(this._rand()*bag.length),1)[0]});
  }
  accuse(e,source){
    if(source==='special'||source==='art'||!this.images.includes(e)||this.time<(this.judged||0)||this.time<this.sealedAt+.7)return;
    this.judged=this.time+.9;
    const p=point(e),at=point(this.hero),boss=this.boss;
    if(e.flaw>=0){
      this._emit('blast',{...p,radius:3});
      this.enemies=this.enemies.filter(q=>q!==e);
      this.images=this.images.filter(q=>q!==e);
      for(let i=0;i<3;i++)this.hazards.push({owner:boss,x:at.x+2.6*i*sin(i*2),z:at.z+2.6*i*cos(i*2),radius:2,until:this.time+1.2+i*.2});
      this.paint(floor(this._rand()*this.images.length));
      this.message('打錯了　她又換了位置');
      return;
    }
    for(const q of this.images)this._emit('blast',{...point(q),radius:q===e?5:1.6});
    this.enemies=this.enemies.filter(q=>!q.image);
    this.images=[];this.dark=0;
    if(this.locked?.image)this.locked=null;
    Object.assign(boss,{x:e.x,y:e.y,hidden:false,intangible:false,action:'chase'});
    delete boss.ai;
    boss.damage+=2;boss.recover=1.35-this.phase*.2;
    this.heal(50);this.hero.energy=100;
    const long=this.picks[2]===held;
    this.stagger(boss,long?5:2.6);
    boss.cast=max(boss.cast,this.time+4);
    this._emit('aid',{target:at});
    // The gauge is full and the court fills up. This is the moment to spend it.
    this.rally=this.phase===1?9:14;
    this.message(long?'合畫鎖住她　趁勢猛攻':'認出真身　趁勢反擊');
  }

  duel(at){
    const h=this.hero;
    if(!this.started){
      if(distance(at,this.throne)>15)return;
      this.summon();
      Object.assign(this.boss,{hp:1290,maxHp:1290,damage:18,calm:true,specialScale:.42});
      this.ring=this.time+6;this.ray=this.time+9;this.echo=this.time+8;
      if(this.picks[1]===held)for(let i=0;i<2*(this.record.saved||2);i++){
        const a=i*2.4;
        this.join(this.near(this.throne.x+5*sin(a),this.throne.z+5*cos(a)),i*.3);
      }
    }
    const boss=this.boss;
    if(this.sealing)this.seal();
    if(this.rally){this.squad(this.near(this.throne.x,this.throne.z-4),this.rally);this.rally=0}
    if(!boss.hp)return this.win('chengdu',3000,share);
    if(this.images.length){
      const age=this.time-this.sealedAt;
      if(this.phase===2){
        // Light and dark take turns. Every lamp lit on the road shortens the dark.
        this.dark=age%5>(this.picks[0]===held?4.1:2.9)?1:0;
        this.turning+=.2*this.stepDt;
        for(const e of this.images){
          const p=this.near(this.throne.x+8*sin(e.leg+this.turning),this.throne.z+8*cos(e.leg+this.turning));
          e.x=640+p.x*60;e.y=500+p.z*60;
        }
      }
      for(const e of this.images)e.facing=Math.atan2(h.y-e.y,h.x-e.x);
      this.proof=age>20;
    }else{
      const free=this.time>(boss.staggerUntil||0)&&!this.riposte;
      if(this.phase&&free&&this.time>=this.ring){
        // A circle drawn round the hero closes. One stroke is missing, and that is the way out.
        this.ring=this.time+9-this.phase;
        boss.cast=max(boss.cast,this.time+4);
        const gap=floor(this._rand()*9),until=this.time+1.9;
        this.hazards.push({owner:boss,x:at.x,z:at.z,radius:3.1,until});
        for(let i=0;i<9;i++)if(i!==gap)this.hazards.push({owner:boss,x:at.x+4.6*sin(i*PI*2/9),z:at.z+4.6*cos(i*PI*2/9),radius:1.65,until});
        this.message('墨圈合攏　從缺口出去');
      }
      if(this.phase===2&&this.picks[2]!==hunted&&free&&this.time>=this.echo){
        // Without the broken reflection, your own shadow shoots back from across the court.
        this.echo=this.time+7;
        const c=this.throne,x=2*c.x-at.x,z=2*c.z-at.z,d=hypot(at.x-x,at.z-z)||1;
        for(let i=0;i<=5;i++){
          const k=d*i/5;
          this.hazards.push({owner:boss,x:x+(at.x-x)*k/d,z:z+(at.z-z)*k/d,radius:1.5,until:this.time+1.2+i*.1});
        }
        this.message('你的倒影放箭　往旁邊閃');
      }
      if(this.picks[1]===hunted&&this.time>=this.ray){
        this.ray=this.time+12;
        const p=point(boss);
        this.rays=[{x1:p.x+26,z1:p.z+9,x2:p.x,z2:p.z}];this.rayUntil=this.time+1.2;
        this._emit('blast',{...p,radius:3});
        this.stagger(boss,1.5);
        this.message('日光照進來　她站不住了');
      }
    }
    if(this.rays&&this.time>this.rayUntil)this.rays=null;
    this.comrades();
    this.hazardsStep(at);
  }
}

// Distance from a point to a stretch of light.
function off(r,p){
  const x=r.x2-r.x1,z=r.z2-r.z1,k=max(0,min(1,((p.x-r.x1)*x+(p.z-r.z1)*z)/(x*x+z*z||1)));
  return hypot(p.x-r.x1-k*x,p.z-r.z1-k*z);
}
