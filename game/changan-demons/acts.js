import { Battle, point, distance } from './director.js';
import { destination } from './operations.js';
import { earn } from './growth.js';

export const hunted='hunt',held='hold';
// A provincial battle is three acts with one decision in each. The save counts
// in the old units, three to an act. Taiyuan and Liangzhou used to end at eight.
export const reached=record=>Math.floor(record.step/3);

export class Acts extends Battle {
  constructor(region,world,save,small){
    super(region,world,save,small);
    const record=this.record;
    this.posts=[];this.arriving=false;
    this.act=reached(record);
    this.picks=(record.picks||[]).slice(0,this.act);
    while(this.picks.length<this.act)this.picks.push(record.support||held);
    this.phase=0;
    this.wards=[];
    this.choosing=false;
    if(this.act){
      const [x,z]=region.camps[this.act-1];
      this.hero.x=640+x*60;this.hero.y=500+z*60;
      this.hero.ground=world.floor(x,z);
      this.hero.facing=-Math.PI/2;
      this.routes.update(point(this.hero));
    }
    this.open();
  }

  get record(){return this.save[this.area.record]}
  // Kept for the menus and the score, which count in the old units.
  get orderIndex(){return this.act*3}
  get mission(){return this.currentOrder}

  open(){
    this.wards=[];
    this.currentOrder=null;
    if(this.act>2)return;
    const [z,line,count,label,hint]=this.area.openings[this.act];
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
    const m=this.currentOrder={kind,active:true,radius:5,progress:0,goal:1,x:0,z:0,color:kind===hunted?0xffbd57:0x78ffe2};
    this[this.area.ways[this.act][kind===hunted?0:1]](m,point(this.hero));
    return true;
  }

  objective(){
    return this.mission?destination(this.mission):super.objective();
  }

  foe(x,z,more){
    const p=this.near(x,z),e=this.spawn('elite',640+p.x*60,500+p.z*60,{ground:this.world.floor(p.x,p.z),guard:false,...more});
    e.maxHp=e.hp;
    return Object.assign(e,more);
  }

  join(p,delay=0){
    this.allies.push({x:p.x,z:p.z,y:this.world.floor(p.x,p.z),cast:this.time+delay});
  }

  // Moves a directed unit towards a place. Returns the distance still to go.
  march(e,to,dt){
    const p=point(e),d=distance(p,to),step=Math.min(d,e.speed*dt/60);
    if(d<.01)return 0;
    e.facing=Math.atan2(to.z-p.z,to.x-p.x);
    e.x+=Math.cos(e.facing)*step*60;e.y+=Math.sin(e.facing)*step*60;
    return d-step;
  }

  // Shared by every lord: stop him at each threshold until the seal is answered.
  get floor(){return this.floors[this.phase]||0}
  get sealed(){return this.sealing}

  _damageEnemy(e,damage,hit,push){
    if(e!==this.boss)return super._damageEnemy(e,damage,hit,push);
    if(this.sealing||this.sealed)return;
    // Clamp a phase before the engine can credit a kill, even during a flurry.
    e.hpFloor=this.floor;
    super._damageEnemy(e,damage,hit,push);
    if(e.hpFloor&&e.hp===e.hpFloor)this.sealing=true;
  }

  // Comrades respect the seals exactly as the hero's blows do.
  comrades(){
    const boss=this.boss,hp=boss.hp;
    this.alliesStep();
    if(this.sealing||this.sealed)boss.hp=hp;
    else if(boss.hp<=this.floor){boss.hp=this.floor;this.sealing=true}
  }

  heal(n){this.hero.hp=Math.min(this.hero.maxHp,this.hero.hp+n)}

  fail(){this.state='dead';this._emit('breached',{})}

  finish(text){
    this.act++;
    this.run=null;
    this.spots=null;
    this.heal(40);
    this.hero.energy=100;
    // A whole act used to hand out far more kills, so each one now pays its share.
    earn(this,this.area.share);
    Object.assign(this.record,{step:this.act*3,support:this.picks[0],picks:this.picks.slice(),saved:this.saved||this.record.saved||0});
    this._emit('aid',{target:point(this.hero)});
    this.open();
    this.message(text);
    this._emit('save',{});
  }

  win(next,prize,share){
    this.done=true;this.state='won';this.boss=null;
    this.save[this.area.record]={wins:this.record.wins+1,step:0,support:null,picks:[],saved:0};
    this.save.trip.target=next;
    earn(this,prize);share(this);
    this._emit('cleared',{});this._emit('save',{});
  }

  encounter(at){
    const m=this.mission;
    if(m?.kind==='opening'){
      if(this.kills-m.first>=6||at.z<=m.line){
        this.choosing=true;
        this._emit('save',{});
      }
    }else if(m)this.run(at);
    else this.duel(at);
  }
}
