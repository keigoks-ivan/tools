import { cast } from './cast.js';
import { TANG, YAN } from './war.js';

// What a battle is made of. Each battle in battles.js lists its parts in order; this file runs
// them: who arrives, what the goal says, when a part is finished, and how to pick one up again.
const {min,max,hypot,abs,sign,ceil,round}=Math;
// How long and how hard the whole campaign is. Run survey.mjs after touching these.
export const weight={kills:6,foe:4.2,blow:2.5};
// A captain rides in with his own men every so often, so a long fight never goes quiet.
export const captains={yan:['yancap','yancap2','yancap3'],tib:['tibcap','tibcap2']};

// In 自由模式 a general may lead a battle he is already in. One of the four then takes his old place.
const called=(x,id)=>typeof x==='function'?String(x).includes(`'${id}'`):Array.isArray(x)?x.some(v=>called(v,id)):!!x&&typeof x==='object'&&Object.values(x).some(v=>called(v,id));
const spears=new Set(['shuo']);
export function begin(w,battle,{from=0,taken=[],mates=[]}={}){
  const h=w.hero,s={step,captured,retreated,fallen,goal:'',detail:'',mark:null,bar:null,phase:'',index:-1,clock:0,taken:[...taken],lost:null,battle};
  w.script=s;w.tier=(battle.tier||1)*weight.blow;
  w.lanes=(battle.lanes||[-26,0,26]).map(x=>({x,front:battle.start?.z-14||20,hold:false}));
  Object.assign(h,battle.start||{});
  const lord=cast[h.id].hero?null:h.id,[first,second=first]=battle.heroes,me=lord?first:h.id,twin=lord&&(called(battle.setup,lord)||called(battle.parts,lord));
  const who_=id=>id===lord?second:id,words=t=>twin&&typeof t==='string'?t.replaceAll(cast[lord].name,cast[second].name):t;
  if(lord){const say=w.say.bind(w),emit=w.emit.bind(w);w.say=(who,text,o)=>say(who_(who),text,o);w.emit=(type,e)=>emit(type,type!=='say'&&e&&typeof e.text==='string'?{...e,text:words(e.text),...(e.detail?{detail:words(e.detail)}:{})}:e)}
  const m=s.m={w,h,s,TANG,YAN,hard:w.hard,
    say:(who,text,after=0)=>m.later(after,()=>w.say(who==='me'?me:who,text,{side:cast[who==='me'?me:who].side==='yan'?YAN:TANG})),
    later(t,fn){const i=s.index;w.later(t,()=>{if(s.index===i&&!w.over)fn()})},
    // Someone with a name.
    lead(id,x,z,more={}){id=who_(id);const c=cast[id],side=c.side==='yan'?YAN:TANG;return w.officer(id,side,x,z,{name:c.name,title:battle.titles?.[id]||c.title,style:c.style||'long',hp:side?1600:900,...more,...(spears.has(c.look?.weapon)&&(more.style||c.style||'long')==='long'?{style:'spear'}:c.hero?{style:c.style}:{}),...(side?{hp:round((more.hp||1600)*weight.foe*(w.hard?1.15:1))}:{})})},
    foe(id,x,z,{line='',wait=0,...more}={}){
      const o=m.lead(id,x,z,{hunt:true,...more});s.foes.push(o);
      const show=()=>{o.cage=false;w.emit('officer',{o});if(line)w.say(id,line,{side:YAN})};
      if(wait){o.cage=true;m.later(wait,show)}else show();return o;
    },
    squad:(side,n,x,z,o)=>w.squad(side,n,x,z,o),
    cheer:text=>{w.emit('rally',{text});w.morale=min(100,w.morale+8)},
    hint:(text,touch)=>w.emit('hint',{text,touch:touch||text}),
    folk(n,x,z,path,more={}){const list=[];for(let i=0;i<n;i++)list.push(w.spawn(TANG,'folk',x+w.r(-3,3),z+w.r(-3,3),{path,ox:w.r(-3,3),state:'stand',hp:more.hp||70,max:more.hp||70,...more}));return list},
    target:(kind,x,z,o)=>w.target(kind,x,z,{part:s.part?.id,...o}),
    // People to bring through alive. need of them must reach the end of the path.
    convoy(n,x,z,path,need,more={}){m.saved=0;m.gone=0;m.total=n;m.need=need;return m.folk(n,x,z,path,{onArrive(){m.saved++},onFall(){m.gone++},...more})},
    // 大軍壓境: the whole field fills, and she is let off the leash.
    surge(who,line){w.emit('surge',{text:'大軍壓過來了'});h.gauge=100;w.fury(14);m.say(who,line,.6)},
    captain(){
      const L=battle.side==='tib'?captains.tib:captains.yan,id=w.pick(L),a=h.yaw+Math.PI*(w.rand()<.5?.18:-.18),F=w.field;
      const x=min(F.w-3,max(-F.w+3,h.x+w.r(-12,12))),z=min(F.s-3,max(F.n+4,h.z+(h.z-24<F.n+3?22:-24)));
      const o=m.lead(id,x,z,{hp:330*(battle.tier||1),hunt:true,minor:true});
      w.squad(YAN,12,x,z,{lane:1,spread:4,chase:true,mix:battle.side==='tib'?['rider','blade']:['blade','guard','blade']});
      w.emit('raider',{o});return o;
    },
    tooFew:()=>m.total-m.gone<m.need,
    near:(list)=>{let b=null,bd=1e9;for(const o of list){const d=hypot(o.x-h.x,o.z-h.z);if(d<bd){bd=d;b=o}}return b},
    dist:o=>hypot(o.x-h.x,o.z-h.z),
    front(z){w.lanes.forEach((L,i)=>L.goal=Array.isArray(z)?z[i]:z)},
    own(b){b.owner=TANG;b.flag=0;b.open=true;b.left=0}
  };
  for(const c of battle.camps||[]){const b=w.base(c.id,c.name,c.x,c.z,{guards:round((c.guards||30)*(w.hard?1.25:1)*1.3),r:c.r||9});b.lane=c.lane??1;b.boss=round((c.boss||330)*w.tier)}
  const offs=[{x:-5,z:-1},{x:5,z:-1},{x:0,z:-6}];
  m.mates=mates.filter(id=>id!==h.id&&!(twin&&id===second)).slice(0,3).map((id,i)=>m.lead(id,h.x+offs[i].x,h.z+offs[i].z*-1,{hp:700,follow:offs[i],style:cast[id].style,mate:true,foot:false}));
  battle.setup?.(m);
  const parts=battle.parts;

  function enter(i,resumed=false){
    s.index=i;s.clock=0;s.raid=w.r(9,15);s.foes=[];s.bar=null;s.mark=null;s.lost=null;
    const p=parts[i];s.phase=p.id;s.part=p;s.ko0=w.stats.ko;s.left=p.kills||1;
    if(p.front!==undefined)m.front(p.front);
    if(resumed){if(p.at)Object.assign(h,p.at);w.lanes.forEach(L=>{if(L.goal!==undefined)L.front=L.goal});for(const o of m.mates){o.x=h.x+o.follow.x;o.z=h.z+3}}
    s.goal=words(p.goal);s.detail=typeof p.detail==='string'?p.detail:'';
    if(p.camps)for(const b of w.bases){if(resumed&&s.taken.includes(b.id))m.own(b);b.open=true}
    const held=parts.findIndex(q=>q.camps);if(resumed&&held>=0&&held<i)for(const b of w.bases)m.own(b);
    if(i>0&&!resumed){h.hp=min(h.max,h.hp+h.max*.28);w.emit('part',{i})}
    w.emit('goal',{text:s.goal,detail:s.detail,phase:p.id});
    p.enter?.(m,resumed);
    if(p.mark)s.mark=typeof p.mark==='function'?p.mark(m):p.mark;
  }
  // Keep the field full. Men come from their own rear, out of the haze.
  function tide(dt){
    s.tide=(s.tide??0)-dt;if(s.tide>0)return;s.tide=s.part.rush?.7:1.1;
    const p=s.part,t={...battle.tide,...p.tide},[a,b]=w.ally,F=w.field,n=w.lanes.length;
    if(t.off)return;
    if((p.kills||p.camps)&&!t.quiet&&s.clock>(s.raid??12)&&!w.officers.some(o=>o.minor&&o.alive)){s.raid=s.clock+w.r(24,32);m.captain()}
    const wantA=w.crowd*((t.tang??.34)+w.morale*.0014),wantB=w.crowd*(t.yan??.46)*(w.hard?1.1:1);
    if(b<wantB){
      let lane=0,best=1e9;w.lanes.forEach((L,i)=>{const d=abs(L.x-h.x);if(d<best){best=d;lane=i}});
      if(w.rand()<.35)lane=Math.floor(w.rand()*n);
      const L=w.lanes[lane],from=t.from||'ahead',back=from==='behind'||from==='both'&&w.rand()<.5,side=from==='sides';
      const z=back?min(F.s-2,h.z+27):max(F.n+3,min(L.front-24,h.z-26)),x=side?(w.rand()<.5?-1:1)*(F.w-2):L.x*.7+h.x*.3+w.r(-6,6);
      w.squad(YAN,min(p.rush?26:16,ceil(wantB-b)),x,side?h.z+w.r(-16,10):z,{lane,spread:5,chase:w.rand()<(t.chase??.6),mix:t.mix||['spear','spear','guard','spear','archer','blade']});
    }
    if(a<wantA){
      const lane=Math.floor(w.rand()*n),L=w.lanes[lane],z=t.from==='behind'?max(F.n+2,h.z-22):min(F.s+4,max(L.front+20,h.z+20));
      w.squad(TANG,min(12,ceil(wantA-a)),L.x*.8,z,{lane,spread:5,mix:t.allies||['spear','guard','spear','blade','archer']});
    }
  }
  function step(dt){
    s.clock+=dt;
    if(w.over)return;
    tide(dt);for(const L of w.lanes)if(L.goal!==undefined)L.front+=sign(L.goal-L.front)*min(abs(L.goal-L.front),dt*2.4);
    const p=s.part;
    p.step?.(m,dt);
    if(s.foes.length&&!p.mark)s.mark=m.near(s.foes.filter(o=>o.alive&&!o.fled&&!o.cage))||s.mark;
    if(p.camps)camps();
    if(p.targets){const left=w.targets.filter(g=>g.part===p.id&&!g.broken);s.mark=m.near(left);if(!p.detail)s.detail='還剩 '+left.length+' 個';s.bar=()=>1-left.length/max(1,w.targets.filter(g=>g.part===p.id).length)}
    if(p.kills){s.left=round(p.kills*weight.kills)-(w.stats.ko-s.ko0);s.detail=`再打倒 ${max(0,s.left)} 個敵兵`+(p.detail||'');s.bar=()=>1-s.left/(p.kills*weight.kills)}
    else if(typeof p.detail==='function')s.detail=words(p.detail(m));
    if(p.bar)s.bar=()=>p.bar(m);
    const why=p.fail?.(m);if(why){s.lost=why;w.over='lost';return}
    if(p.need?p.need(m):done(p))next();
  }
  function done(p){
    if(p.kills)return s.left<=0;
    if(p.camps)return w.bases.every(b=>b.owner===TANG);
    if(p.targets)return s.clock>.5&&w.targets.filter(g=>g.part===p.id).every(g=>g.broken);
    if(s.foes.length)return s.foes.every(o=>!o.alive||o.fled);
    return false;
  }
  function camps(){
    const left=w.bases.filter(b=>b.owner===YAN),near=m.near(left);s.mark=near;
    const d=near?m.dist(near):99;
    s.bar=near&&d<near.r+6&&!near.captain?()=>1-near.left/near.guards:null;
    s.detail=near?.captain?'守將出來了，打倒他！':near&&d<near.r+6?'打倒守兵，逼守將出來':'還剩 '+left.length+' 座';
    if(near&&d>26&&s.clock>5&&!h.mounted&&!s.horse){s.horse=1;m.hint('按 R 騎馬，跑比較快','按「馬」，跑比較快')}
  }
  function next(){
    const p=s.part;p.exit?.(m);
    // Captains who rode in for that part ride out again.
    for(const o of w.officers)if(o.minor&&o.alive&&o.state!=='flee'){o.fled=o.ward=true;o.engaged=false;w.set(o,'flee')}
    if(s.index+1<parts.length){
      // A breath between two parts, so the player sees what he has done.
      const i=s.index;s.part={id:'rest',tide:p.tide,need:()=>false};s.bar=s.mark=null;
      w.later(p.rest??1.6,()=>{if(!w.over)enter(i+1)});
    }else{
      s.part={id:'won',tide:{off:true},need:()=>false};s.phase='won';s.goal=battle.won||'打贏了';s.detail='';s.mark=s.bar=null;w.emit('goal',{text:s.goal,phase:'won'});h.invuln=99;
      for(const u of w.units)if(u.alive&&u.side===YAN)u.leave=w.time+w.r(1.5);
      w.later(2.6,()=>{w.over='won';w.emit('won')});
    }
  }
  function captured(b){s.taken.push(b.id);const L=w.lanes[b.lane];if(L)L.goal=b.z-10;w.emit('save');s.part.onCamp?.(m,b,s.taken.length)}
  function retreated(o){s.part.onFlee?.(m,o)||w.say(o.who,cast[o.who].run||'哼……撤！改天再算帳！',{side:YAN})}
  function fallen(o){s.part.onFall?.(m,o)}
  enter(from,from>0);
  return s;
}
