import { clamp, dist, slide } from './traversal.js';

const roles=['巡影','執印','引路','守簿','逐風','掌鈴','紙影','紙影','紙影'];
export function summon(e,x,z,facing){
  const ward=e.index<6&&e.index%2?1:0;
  const copy=e.index>=6;
  e.p.set(x,.03,z);
  e.actor.root.visible=true;e.actor.root.rotation.y=facing;
  const max=copy?25:70;
  Object.assign(e,{alive:true,ward,max,hp:max,role:roles[e.index],copy,action:'idle',
    style:copy?2:e.index%2?3:1,wait:copy?1.64:1,timer:0,struck:false,windup:0,
    slip:0,recoil:0,split:false,attackLength:.92,turns:0});
}

// A paper double may join each pair. It carries no independent story memory.
export function streetFight(s,world,sound,sight){
  const actors=s.echoes,p=s.p;
  const b=s.battle={};
  let rest,grace,focus,freeze;
  function reset(){
    Object.assign(b,{active:false,target:null,finish:null,impact:0,hits:0,hold:0,
      beat:'',age:0,count:0,subtitle:'',subtitleTime:0});
    rest=grace=focus=freeze=0;
  }
  reset();
  function announce(text,seconds=1.3){b.subtitle=text;b.subtitleTime=seconds;}
  function split(e){
    const i=Math.floor(e.index/2),a=actors[2*i],d=actors[2*i+1],shade=actors[6+i];
    if(!a?.alive||!d?.alive||a.split||shade.alive)return;
    a.split=d.split=true;
    const axis=Math.atan2(e.p.x-p.x,e.p.z-p.z);
    // Find clear street, never the far side of a stall.
    for(const turn of [-.78,.78,-1.28,1.28]){
      const pos={x:p.x+Math.sin(axis+turn)*5.14,y:.03,z:p.z+Math.cos(axis+turn)*5.14};
      if(!sight(p,pos)||actors.some(a=>a.alive&&dist(pos,a.p)<1.55))continue;
      shade.p.copy(e.p);
      const dx=pos.x-e.p.x,dz=pos.z-e.p.z;
      if(!sight(e.p,pos))continue;
      slide(world,shade.p,dx,dz);
      if(dist(pos,shade.p)>.36)continue;
      summon(shade,pos.x,pos.z,axis+turn+Math.PI);
      return;
    }
  }
  function cycle(){
    const list=actors.filter(e=>e.alive&&dist(e.p,p)<13&&sight(p,e.p));
    if(!list.length)return;
    b.target=list[(list.indexOf(b.target)+1)%list.length];focus=2.6;
    sound('cloth');
  }
  function pace(dt,yaw){
    if(b.finish){
      b.finish.age+=dt;
      if(b.finish.age>=b.finish.duration||s.dead){
        b.finish.enemy.actor.root.visible=false;
        reset();return dt;
      }
      return dt*(b.finish.age<.16?.12:b.finish.age<1.11?.28:.66);
    }
    if(s.dead||s.study||s.river||s.ended){if(b.active)reset();return dt;}
    b.subtitleTime=Math.max(0,b.subtitleTime-dt);
    b.impact=Math.max(0,b.impact-dt*4.6);
    if(freeze>0){freeze-=dt;return dt*.055;}
    b.hold=Math.max(0,b.hold-dt);
    if(!b.hold)b.hits=0;
    rest-=dt;focus-=dt;
    let best=Infinity,lock=null,count=0;
    for(const e of actors){
      if(!e.alive||p.y>1.8)continue;
      const d=dist(p,e.p);
      if(d>(b.active?13:10.5)||!sight(p,e.p))continue;
      count++;
      const facing=Math.cos(Math.atan2(e.p.x-p.x,p.z-e.p.z)-yaw);
      const score=d-1.32*facing-(e===b.target?(focus>0?21:1.55):0)-(e===s.threat?2.3:0);
      if(score<best){best=score;lock=e;}
    }
    b.count=count;
    if(lock){
      grace=.62;
      if(!b.active){
        b.active=true;b.age=0;b.hits=0;b.impact=0;
        s.qi=Math.min(25,s.qi);
        if(rest<=0)sound('warIn');
        announce('赤影圍街',1.62);
      }
      b.target=lock;
      if(!lock.copy&&dist(p,lock.p)>3.15)split(lock);
    }else if(b.active){
      grace-=dt;
      if(grace<=0||p.y>1.8){reset();rest=2.8;return dt;}
    }
    if(b.active)b.age+=dt;
    return dt;
  }
  function strike(e,power,angle){
    if(!b.active)return power;
    b.target=e;focus=.48;
    b.impact=1;b.hits++;b.hold=2.65;
    e.push=angle;e.recoil=power>=40?2.9:1.26;
    freeze=power>=40?.078:.049;
    if(e.ward){
      e.ward=0;
      announce('破印',.82);sound('shatter');
      if(power<=74)return Math.round(power*(power>50?.6:.36));
    }else if(b.hits%3===0){
      sound('streak');announce('連破',.69);
    }
    return power;
  }
  function end(e,mirror){
    if(e.index<6){
      const i=Math.floor(e.index/2),double=actors[6+i];
      if(!actors[2*i].alive&&!actors[2*i+1].alive&&double.alive){
        double.alive=false;double.actor.root.visible=false;double.bar.hidden=true;
      }
    }
    if(!b.active||b.finish||dist(p,e.p)>9||p.y>1.5)return false;
    const survivor=actors.some(o=>o.alive&&dist(p,o.p)<13&&sight(p,o.p));
    if(survivor){focus=0;return false;}
    b.finish={enemy:e,index:e.index,age:0,duration:1.62,mirror};
    b.target=e;b.impact=1;b.count=0;b.subtitleTime=0;
    freeze=0;e.actor.root.visible=true;e.action=mirror?'hurt':'down';
    e.timer=1.4;e.bar.hidden=true;
    sound('closeup');
    return true;
  }
  return {state:b,pace,reset,cycle,strike,end,announce};
}
