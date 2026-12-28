import { cast } from './cast.js';
import { TANG, YAN } from './war.js';

// What a battle is made of. Each battle in battles.js lists its parts in order; this file runs
// them: who arrives, what the goal says, when a part is finished, and how to pick one up again.
const {min,max,hypot,abs,sign,ceil,round}=Math;
// How long and how hard the whole campaign is. Run survey.mjs after touching these.
export const weight={kills:8,foe:5.4,blow:3.4,wave:1.6,men:1.45};
// A captain rides in with his own men every so often, so a long fight never goes quiet.
export const captains={yan:['yancap','yancap2','yancap3'],tib:['tibcap','tibcap2']};

// In 自由模式 a general may lead a battle he is already in. One of the four then takes his old place.
const called=(x,id)=>typeof x==='function'?String(x).includes(`'${id}'`):Array.isArray(x)?x.some(v=>called(v,id)):!!x&&typeof x==='object'&&Object.values(x).some(v=>called(v,id));
const spears=new Set(['shuo']);
export function begin(w,battle,{from=0,taken=[],mates=[]}={}){
  const h=w.hero,s={step,captured,retreated,fallen,goal:'',detail:'',mark:null,bar:null,phase:'',index:-1,clock:0,taken:[...taken],lost:null,battle};
  w.script=s;w.tier=(battle.tier||1)*weight.blow;w.tough=weight.men;
  if(battle.tents&&!w.solids.length)w.solids=battle.tents.map(([x,z,r])=>({x,z,r}));
  w.lanes=(battle.lanes||[-26,0,26]).map(x=>({x,front:battle.start?.z-14||20,hold:false}));
  Object.assign(h,battle.start||{});
  const lord=cast[h.id].hero?null:h.id,[first,second=first]=battle.heroes,me=lord?first:h.id,twin=lord&&(called(battle.setup,lord)||called(battle.parts,lord));
  const who_=id=>id===lord?second:id,words=t=>twin&&typeof t==='string'?t.replaceAll(cast[lord].name,cast[second].name):t;
  if(lord){const say=w.say.bind(w),emit=w.emit.bind(w);w.say=(who,text,o)=>say(who_(who),text,o);w.emit=(type,e)=>emit(type,type!=='say'&&e&&typeof e.text==='string'?{...e,text:words(e.text),...(e.detail?{detail:words(e.detail)}:{})}:e)}
  // Our generals can be beaten and carried off; the one named battle.chief must not fall at all.
  const mark=o=>{const c=cast[o.who];if(o.side===TANG&&!o.mate&&!o.cage&&c?.side==='tang'&&!c.hero){o.general=true;if(o.who===battle.chief)o.chief=true}return o};
  const m=s.m={w,h,s,TANG,YAN,hard:w.hard,
    say:(who,text,after=0)=>m.later(after,()=>w.say(who==='me'?me:who,text,{side:cast[who==='me'?me:who].side==='yan'?YAN:TANG})),
    later(t,fn){const i=s.index;w.later(t,()=>{if(s.index===i&&!w.over)fn()})},
    // Someone with a name.
    lead(id,x,z,more={}){id=who_(id);const c=cast[id],side=c.side==='yan'?YAN:TANG;return mark(w.officer(id,side,x,z,{name:c.name,title:battle.titles?.[id]||c.title,style:c.style||'long',hp:side?1600:900,...more,...(spears.has(c.look?.weapon)&&(more.style||c.style||'long')==='long'?{style:'spear'}:c.hero?{style:c.style}:{}),...(side?{hp:round((more.hp||1600)*weight.foe*(w.hard?1.15:1))}:{})}))},
    // up: what he shouts when half his blood is gone. He throws everyone off and comes back angrier.
    foe(id,x,z,{line='',wait=0,up='',guard=16,...more}={}){
      if(up)more.onRise=o=>{w.say(o.who,up,{side:YAN});const a=w.r(6.28);w.squad(YAN,round(guard*m.size),o.x+Math.sin(a)*9,o.z+Math.cos(a)*9,{spread:6,chase:true,mix:battle.side==='tib'?['rider','blade','guard']:['blade','guard','blade','spear']})};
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
    // How big a crowd this machine can draw.
    size:min(1,w.crowd/200),
    // 援軍: a rank of horse comes from behind and goes straight through everything.
    cavalry(who,line,{n=14,foot=false,from=0}={}){
      const F=w.field,k=max(5,round(min(n,F.w*.8)*max(.6,m.size))),dir=from||-1;w.emit('horn');w.say(who_(who),line);w.emit('riders',{x:h.x,z:h.z,foot});w.emit('relief',{x:h.x,z:h.z});
      for(let i=0;i<k;i++){const x=min(F.w,max(-F.w,h.x+(i-(k-1)/2)*2.1)),u=w.spawn(TANG,foot?'blade':'rider',x,h.z-dir*(13+abs(i-(k-1)/2)*.7),{state:'drill',size:1.03,ghost:1,hp:999,lane:1});
        u.yaw=dir<0?Math.PI:0;u.drillT=i*.07;u.rush={x:0,z:dir*(foot?11:18),left:foot?3.6:2.9,tick:0,dmg:60};w.ghosts.push(u)}
      w.morale=min(100,w.morale+8);
    },
    // One wave: men from one side, all at once, all after her.
    wave(n,from,{mix,captain,raid=true}={}){
      const F=w.field,k=round(n*weight.wave*m.size),list=[];
      const spots=from==='sides'?[[-1,0],[1,0]]:from==='behind'?[[0,1]]:from==='around'?[[0,-1],[-1,0],[1,0],[0,1]]:[[-.4,-1],[.4,-1]];
      for(const [i,[a,b]] of spots.entries()){
        const x=min(F.w-3,max(-F.w+3,h.x+a*min(22,F.w))),z=min(F.s-3,max(F.n+3,h.z+b*23+(a&&!b?w.r(-5,5):0)));
        list.push(...w.squad(YAN,ceil(k/spots.length),x,z,{spread:spots.length>1?6:9,chase:true,mix:mix||['spear','guard','spear','blade','spear','archer']}));
      }
      for(const u of list)u.wave=raid;
      if(captain)m.lead(captain,min(F.w-3,max(-F.w+3,h.x+w.r(-9,9))),min(F.s-3,max(F.n+4,h.z+(from==='behind'?21:-21))),{hp:330*(battle.tier||1),hunt:true,minor:true});
      return list;
    },
    // A great drum: those close by lose their nerve and run.
    boom(g,r){w.emit('drum',{x:g.x,z:g.z,r});let n=0;for(const u of w.units)if(u.alive&&u.side===YAN&&!u.captain&&hypot(u.x-g.x,u.z-g.z)<r){u.leave=w.time+w.r(.4);u.hunting=u.claimed=false;u.chase=false;u.fade=1.7;n++}w.morale=min(100,w.morale+2);return n},
    tooFew:()=>m.total-m.gone<m.need,
    near:(list)=>{let b=null,bd=1e9;for(const o of list){const d=hypot(o.x-h.x,o.z-h.z);if(d<bd){bd=d;b=o}}return b},
    dist:o=>hypot(o.x-h.x,o.z-h.z),
    front(z){w.lanes.forEach((L,i)=>L.goal=Array.isArray(z)?z[i]:z)},
    own(b){b.owner=TANG;b.flag=0;b.open=true;b.left=0}
  };
  for(const c of battle.camps||[]){const b=w.base(c.id,c.name,c.x,c.z,{guards:round((c.guards||30)*(w.hard?1.25:1)*1.3),r:c.r||9});b.lane=c.lane??1;b.boss=round((c.boss||330)*w.tier)}
  const offs=[{x:-5,z:-1},{x:5,z:-1},{x:0,z:-6}];
  m.mates=mates.filter(id=>id!==h.id&&!(twin&&id===second)).slice(0,3).map((id,i)=>m.lead(id,h.x+offs[i].x,h.z+offs[i].z*-1,{hp:700,follow:offs[i],style:cast[id].style,mate:true,foot:false}));
  w.morale=battle.morale??50;w.ground=battle.ground||1;
  battle.setup?.(m);
  const parts=battle.parts;

  function enter(i,resumed=false){
    s.index=i;s.clock=0;s.raid=w.r(9,15);s.foes=[];s.bar=null;s.mark=null;s.tip=null;s.alarm=null;s.lost=null;w.hush=false;w.flock=null;
    const p=parts[i];s.phase=p.id;s.tideOverride=null;
    // The light of the day: the last sky asked for still hangs there.
    const sky=parts.slice(0,i+1).findLast(q=>q.sky)?.sky||'';if(sky!==s.sky){s.sky=sky;w.emit('sky',{to:sky,fast:resumed||!i})}
    s.part=p;s.ko0=w.stats.ko;s.left=p.kills||1;
    if(p.front!==undefined)m.front(p.front);
    if(resumed){if(p.at)Object.assign(h,p.at);w.lanes.forEach(L=>{if(L.goal!==undefined)L.front=L.goal});for(const o of m.mates){o.x=h.x+o.follow.x;o.z=h.z+3}}
    s.goal=words(p.goal);s.detail=typeof p.detail==='string'?p.detail:'';
    if(p.camps)for(const b of w.bases){if(resumed&&s.taken.includes(b.id))m.own(b);b.open=true}
    const held=parts.findIndex(q=>q.camps);if(resumed&&held>=0&&held<i)for(const b of w.bases)m.own(b);
    if(i>0&&!resumed){h.hp=min(h.max,h.hp+h.max*.28);w.emit('part',{i})}
    w.emit('goal',{text:s.goal,detail:s.detail,phase:p.id});
    // A scene told by the camera. The page plays it; the rules simply wait.
    if(p.scene&&!resumed)w.emit('scene',{id:p.scene});
    p.enter?.(m,resumed);
    if(p.mark)s.mark=typeof p.mark==='function'?p.mark(m):p.mark;
  }
  // Keep the field full. Men come from their own rear, out of the haze.
  function tide(dt){
    s.tide=(s.tide??0)-dt;if(s.tide>0)return;s.tide=s.part.rush?.7:1.1;
    const p=s.part,t={...battle.tide,...p.tide,...s.tideOverride},[a,b]=w.ally,F=w.field,n=w.lanes.length;
    if(t.off)return;
    if((p.kills||p.camps||p.hold)&&!t.quiet&&s.clock>(s.raid??12)&&!w.officers.some(o=>o.minor&&o.alive)){s.raid=s.clock+w.r(24,32);m.captain()}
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
    // 氣勢 drifts slowly back toward where this battle began, so it rises and sinks instead of sitting at the top.
    w.morale+=((battle.morale??50)-w.morale)*min(1,dt*.006);
    // Now and then a band breaks off and goes for our chief. Whoever is near him turns on the player when she comes.
    if(!p.sneak&&!p.talk&&!p.ride&&!p.clash&&!p.peace&&!w.peace&&!p.scene0){s.raidT=(s.raidT??w.r(45,65))-dt;
      if(s.raidT<=0){const c=w.officers.find(o=>o.chief&&o.alive&&!o.gone),F=w.field;s.raidT=w.r(70,100);
        if(c&&hypot(c.x-h.x,c.z-h.z)>18){const x=min(F.w-3,max(-F.w+3,c.x+w.r(-8,8))),z=max(F.n+3,c.z-14);
          const g=w.squad(YAN,round(9*(w.crowd<150?.7:1)*(w.hard?1.3:1)),x,z,{spread:4,mix:['blade','spear','guard','blade']});for(const u of g)u.quarry=c;
          w.emit('raid',{o:c})}}}
    // Only when a general is really in trouble does the player hear of it.
    for(const o of w.officers){if(!o.general||!o.alive||o.gone||o.routed)continue;const k=o.hp/o.max,low=o.chief?.5:.4;
      if(!o.warned&&k<low){o.warned=true;w.emit('generalLow',{o})}else if(o.warned&&k>.75)o.warned=false}
    p.step?.(m,dt);
    if(s.foes.length&&!p.mark)s.mark=m.near(s.foes.filter(o=>o.alive&&!o.fled&&!o.cage))||s.mark;
    if(p.camps)camps();
    if(p.targets){const left=w.targets.filter(g=>g.part===p.id&&!g.broken);s.mark=m.near(left);if(!p.detail)s.detail='還剩 '+left.length+' 個';s.bar=()=>1-left.length/max(1,w.targets.filter(g=>g.part===p.id).length)}
    if(p.kills){s.left=round(p.kills*weight.kills)-(w.stats.ko-s.ko0);s.detail=`再打倒 ${max(0,s.left)} 個敵兵`+(p.detail||'');s.bar=()=>1-s.left/(p.kills*weight.kills)}
    else if(typeof p.detail==='function')s.detail=words(p.detail(m));
    if(p.bar)s.bar=()=>p.bar(m);s.fronts=p.fronts?()=>p.fronts(m):null;
    if(w.chiefDown){s.lost=`${w.chiefDown.name}倒下了。主將不能倒：看到他頭上的血在掉，就趕快過去幫他。`;w.over='lost';return}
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
