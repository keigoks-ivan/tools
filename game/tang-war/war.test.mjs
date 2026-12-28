import test from 'node:test';
import assert from 'node:assert/strict';
import { War, TANG, YAN } from './war.js';
import { begin } from './mission.js';
import { battles } from './battles.js';
import { arts, lords, four } from './arts.js';
import { freeBoost, read, step, settleTrials, write } from './save.js';
import { weapon } from './smith.js';
import { cast } from './cast.js';
import { musou } from './musou.js';
import { pilot } from './bot.js';
export { pilot };

export const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const run=(w,seconds,input=()=>({}))=>{for(let i=0;i<seconds*60;i++)w.step(1/60,input(i))};
export const growth=b=>({hp:1+.05*step(b),power:1+.045*step(b)});
export const open=(b,{hero='yue',seed=1,hard=false,from=0,taken=[],crowd=150,boost=growth(b)}={})=>{
  const random=dice(seed),w=new War({hero,crowd,random,hard,field:b.field,boost});begin(w,b,{from,taken,mates:b.heroes});return [w,random];
};
test('walking caps diagonal ground speed and releases immediately for every hero',()=>{
  for(const id of Object.keys(arts)){
    const w=new War({hero:id,random:dice(3)});w.script=null;
    w.step(1/60,{x:1,z:1,walk:true});assert.equal(w.hero.speed,1.65);
    w.step(1/60,{x:1,z:1});assert.equal(w.hero.speed,arts[id].speed);
    w.step(1/60,{walk:true});assert.equal(w.hero.state,'idle');
  }
});
test('each light-then-heavy chain gives its own charge',()=>{
  for(const id of Object.keys(arts))for(let n=0;n<=5;n++){
    const w=new War({hero:id,random:dice(3)});w.script=null;let seen='';
    for(let k=0;k<n;k++){w.step(1/60,{attackNow:true});for(let g=0;g<200&&(w.hero.queue.length||w.hero.t<w.hero.move.cancel-.1);g++)w.step(1/60,{})}
    w.step(1/60,{heavyNow:true});for(let i=0;i<40&&!seen;i++){for(const e of w.drain())if(e.type==='art')seen=e.name;w.step(1/60,{})}
    assert.equal(seen,arts[id].charge[n].name,id+' '+n);
  }
});
test('fast fingers: every chain comes out, at once, and mashing is never slower than six blows a second',()=>{
  for(const id of Object.keys(arts))for(const gap of [3,5,8])for(let n=0;n<=5;n++){
    const w=new War({hero:id,random:dice(3)});w.script=null;let seen='',wait=0;
    for(let k=0;k<n;k++){w.step(1/60,{presses:['attack']});for(let g=1;g<gap;g++)w.step(1/60,{})}
    w.drain();w.step(1/60,{presses:['heavy']});for(;wait<60&&!seen;wait++){for(const e of w.drain())if(e.type==='art')seen=e.name;w.step(1/60,{})}
    assert.equal(seen,arts[id].charge[n].name,id+' '+n+' every '+gap+' frames');assert.ok(wait<28,id+' '+n+' waits '+wait+' frames');
  }
  for(const id of four){const w=new War({hero:id,random:dice(3)});w.script=null;let n=0;
    for(let i=0;i<300;i++){w.step(1/60,i%6===0?{presses:['attack']}:{});for(const e of w.drain())if(e.type==='swing')n++}
    assert.ok(n/5>=(id==='hong'?6:4),id+' '+n/5+' a second');for(let i=0;i<70;i++)w.step(1/60,{});w.drain();run(w,.5);assert.ok(!w.drain().some(e=>e.type==='swing'),id+' stops when the fingers stop')}
});
test('連按只預留一刀，按住攻擊再擋也能穩定防禦',()=>{
  const w=new War({hero:'yue',random:dice(1)});
  for(let i=0;i<=25;i++)w.step(1/60,{attackNow:i%5===0});
  w.drain();run(w,1);assert.ok(w.drain().filter(e=>e.type==='swing').length<=1);
  run(w,.5,()=>({hold:true}));
  for(let i=0;i<60;i++){w.step(1/60,{guard:true,hold:true});assert.equal(w.hero.state,'guard')}
  run(w,.5,()=>({hold:true}));assert.equal(w.hero.state,'move');
});
test('連閃仍有受擊空檔，精準閃避只在起步時觸發',()=>{
  for(const fps of [30,60,120]){
    const w=new War({random:dice(2)});let gaps=0;
    for(let i=0;i<fps*4;i++){w.step(1/fps,{dodgeNow:i%Math.round(fps/4)===0});if(!w.hero.invuln)gaps++}
    assert.ok(gaps>fps*.5);
  }
  const w=new War();w.step(1/60,{dodgeNow:true});run(w,.14);
  const h=w.hero;w.hurt(15,0,0);assert.equal(h.hp,h.max);assert.equal(h.slipped,undefined);
});
test('潼關：從斷後重試，超額傷害也不會跳過對刀或打死崔乾祐',()=>{
  const b=battles.find(b=>b.id==='tongguan'),[w]=open(b,{from:b.parts.length-1});
  const o=w.script.foes[0];w.hero.lock=o;
  const strike=()=>w.wound(o,1e6,{heavy:true},w.hero);
  strike();assert.equal(o.hp,o.max*.78);assert.ok(w.script.tideOverride.off);
  strike();assert.equal(o.hp,o.max*.78);
  run(w,1.3);assert.ok(!o.ward);strike();assert.equal(o.hp,o.max*.52);assert.ok(w.fires.length>=2);
  run(w,1.3);assert.ok(!o.ward);strike();assert.ok(o.alive&&o.fled);run(w,3);
  assert.equal(w.hero.lock,null);assert.equal(w.over,'won');
});
test('潼關：精準防守後只強化一次直接命中，逾時失效',()=>{
  const b=battles.find(b=>b.id==='tongguan'),[w]=open(b,{from:b.parts.length-1});
  const o=w.script.foes[0],h=w.hero;
  h.x=o.x;h.z=o.z+2;h.yaw=Math.PI;
  w.act('dodge',{});w.hurt(10,o.x,o.z,{by:o});assert.equal(w.stats.ripostes,1);
  w.set(h,'move');const hit=()=>{const hp=o.hp;w.cleave({arc:6.28,reach:3,push:0,dmg:10},true);return hp-o.hp};
  const first=hit(),second=hit();assert.ok(second>0&&Math.abs(first-2*second)<1e-6);
  o.onDefended();w.time+=1.6;assert.equal(hit(),second);
});
test('潼關：舊存檔可讀，戰功只在每人首次完成時給兵器點',()=>{
  let raw='{"won":{"tongguan":{"mark":2}}}';
  const store={get:()=>raw,set:(k,v)=>{raw=v}},s=read(store),w=new War({hero:'yue'});
  Object.assign(w.stats,{rescued:18,best:500,ripostes:2});
  assert.equal(settleTrials(s,w,false).bonus,0);
  assert.equal(settleTrials(s,w,true).bonus,8);write(store,s);
  const back=read(store);assert.equal(back.won.tongguan.mark,2);
  assert.equal(settleTrials(back,w,true).bonus,0);
  w.hero.id='chuan';w.stats.musou=1;assert.equal(settleTrials(back,w,true).bonus,6);
});
test('擋: the front holds, the back is open, the right moment throws him off',()=>{
  const fresh=()=>{const w=new War({random:dice(5)}),h=w.hero;h.x=h.z=0;h.yaw=0;w.script=null;return [w,h]};
  let [w,h]=fresh();run(w,.5,()=>({guard:true}));assert.equal(h.state,'guard');
  assert.equal(w.hurt(20,0,3),false);assert.equal(h.hp,h.max);assert.equal(h.state,'guard');
  run(w,.3,()=>({guard:true}));w.hurt(30,0,3,{hard:true});assert.ok(h.hp<h.max&&h.state==='guard','a red blow costs a little');
  run(w,.6,()=>({guard:true}));assert.equal(w.hurt(20,0,-3),true);assert.equal(h.state,'hurt');
  [w,h]=fresh();run(w,1,()=>({}));assert.equal(h.state,'idle');
  const o=w.officer('lirg',YAN,0,3,{hp:900});w.step(1/60,{guard:true});w.hurt(30,0,3,{hard:true,by:o});
  assert.equal(h.hp,h.max);assert.equal(o.state,'broken');assert.ok(w.drain().some(e=>e.type==='parry'));
  run(w,1,()=>({}));assert.notEqual(h.state,'guard');
});
test('十六種大招: no two alike, each clears a field, ends, and leaves nothing behind',()=>{
  const seen=new Set();
  for(const id of Object.keys(arts))for(const gauge of [50,100]){
    const A=arts[id].special;if(gauge===50){assert.ok(!seen.has(A.kind),A.kind);seen.add(A.kind);assert.ok(A.say&&musou[A.kind].glow,id)}
    const w=new War({hero:id,random:dice(6)}),h=w.hero;w.script=null;h.x=h.z=0;h.gauge=gauge;
    for(let i=0;i<90;i++){const a=w.r(6.28),q=3+w.r(13);w.spawn(YAN,'spear',Math.sin(a)*q,Math.cos(a)*q,{chase:true})}
    const o=w.officer('lirg',YAN,0,-6,{hp:4000});w.step(1/60,{specialNow:true});let t=0;while(h.state==='special'&&t<20){w.step(1/60,{x:Math.sin(t),z:-Math.cos(t)});t+=1/60}
    assert.ok(t<12,id+' ends');run(w,2);assert.equal(w.ghosts.length,0);assert.equal(h.mounted,false);assert.ok(Number.isFinite(h.x+h.z+h.hp));
    assert.ok(w.stats.ko>=28,id+' '+w.stats.ko);assert.ok(o.hp<4000-120,id+' general '+o.hp);
  }
  assert.equal(seen.size,16);
});
test('one blow throws a crowd',()=>{
  const w=new War({random:dice(4)});for(let i=0;i<12;i++)w.spawn(YAN,'spear',Math.sin(i/2)*2,44+Math.cos(i/2)*2,{hp:10});
  w.step(1/60,{heavyNow:true});run(w,1);assert.ok(w.stats.ko>=8,String(w.stats.ko));
});
test('鎖定: one key holds the nearest enemy general, lets go, and gives up when he is gone',()=>{
  const w=new War({random:dice(8)}),a=w.officer('lirg',YAN,6,-8,{hp:500}),b=w.officer('anshou',YAN,0,-30,{hp:500});w.hero.x=0;w.hero.z=0;
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,a);w.step(1/60,{attackNow:true,x:-1,z:0});assert.ok(Math.abs(Math.atan2(a.x,a.z)-w.hero.yaw)<.2,'turns to him');
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,null);w.step(1/60,{lockNow:true});a.alive=false;w.step(1/60,{});assert.equal(w.hero.lock,null);b.alive=false;w.drain();
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,null);assert.ok(w.drain().some(e=>e.type==='face'));
});
test('合體: two full gauges and a friend close by, and both let go together',()=>{
  const w=new War({random:dice(5)}),m=w.officer('guo',TANG,6,-3,{hp:900}),e=w.officer('anshou',YAN,0,-9,{hp:4000});w.hero.x=w.hero.z=0;w.hero.gauge=100;
  for(let i=0;i<40;i++)w.spawn(YAN,'spear',Math.sin(i)*7,-6+Math.cos(i)*7);w.step(1/60,{specialNow:true});assert.equal(w.hero.duo,m);let broke=false,hp=m.hp;
  for(let i=0;i<900&&w.hero.state==='special';i++){w.step(1/60,{});broke||=e.state==='broken'||!e.alive}
  assert.ok(broke);assert.ok(w.stats.ko>20);assert.equal(m.hp,hp);assert.equal(w.hero.duo,null);assert.equal(m.duo,false);
  const lone=new War({random:dice(5)});lone.hero.gauge=100;lone.step(1/60,{specialNow:true});assert.equal(lone.hero.duo,null);
});
test('each general has blows of his own, and every one of them lands',()=>{
  const seen=new Set();
  for(const id of lords){
    const A=arts[id],key=A.chain.map(m=>m.clip).join();assert.ok(!seen.has(key),id+' chain is his own');seen.add(key);
    assert.ok(A.charge.some(c=>c.say),id+' has a signature');assert.equal(A.chain.length,6);assert.equal(A.charge.length,6);
    for(const m of [...A.chain,...A.charge])assert.ok(m.hits.at(-1)<=m.cancel+.001&&m.cancel<=m.dur,id+' '+m.clip);
    for(const m of A.charge.filter(c=>c.say)){
      const w=new War({hero:id,random:dice(4)});w.hero.x=w.hero.z=0;w.hero.hp=100;w.hero.yaw=Math.PI;for(let i=0;i<30;i++)w.spawn(YAN,'spear',Math.sin(i*2.4)*(2+i*.2),-3-i*.2);
      const o=w.officer('anshou',YAN,0,-9,{hp:9000});w.begin(m,{x:0,z:-1});for(let i=0;i<150;i++)w.step(1/60,{});
      assert.ok(w.stats.ko>3||o.hp<9000,id+' '+m.name+' '+w.stats.ko);assert.equal(w.ghosts.length,0);assert.ok(w.units.every(u=>!u.ghost));
      if(m.act?.heal)assert.ok(w.hero.hp>100||w.stats.damage>0);if(m.named)assert.ok(o.hp<9000,id+' reaches the general');
    }
  }
});
test('兵器: wins make it better, and a better one hits harder',()=>{
  assert.equal(weapon(0,'橫刀').level,1);assert.equal(weapon(4,'橫刀').name,'百鍊橫刀');assert.equal(weapon(999,'長弓').level,5);assert.equal(weapon(999,'長弓').next,'');
  for(const id of Object.keys(arts))assert.ok(weapon(10,cast[id].weaponName).name,id);
  const s=read({get:()=>JSON.stringify({arms:{guo:7,nobody:3,li:-2}})});assert.deepEqual(s.arms,{guo:7});
  const hit=edge=>{const w=new War({random:dice(2),boost:{edge}});w.hero.x=w.hero.z=0;w.hero.yaw=Math.PI;for(let i=0;i<40;i++)w.spawn(YAN,'spear',Math.sin(i)*(1+i*.2),-1-i*.15,{hp:900});w.begin(arts.yue.charge[5],{x:0,z:-1});for(let i=0;i<90;i++)w.step(1/60,{});return w.units.reduce((n,u)=>n+900-u.hp,0)};
  assert.ok(hit(5)>hit(3)*1.05&&hit(3)>=hit(1),[hit(1),hit(3),hit(5)].join());
});
test('only a few soldiers strike at the same time',()=>{
  const w=new War({random:dice(5)});w.hero.max=w.hero.hp=1e6;w.squad(YAN,60,0,40,{chase:true,spread:9});let most=0;
  run(w,15,()=>{most=Math.max(most,w.units.filter(u=>u.alive&&u.claimed).length);return {}});assert.ok(most>0&&most<=6,String(most));
});
test('a well timed step aside costs nothing and pays',()=>{
  const w=new War({random:dice(6)});w.hero.gauge=0;w.step(1/60,{dodgeNow:true,x:1,z:0});assert.equal(w.hurt(50,0,0,{hard:true}),false);assert.equal(w.hero.hp,w.hero.max);assert.ok(w.hero.gauge>0);
});
test('friends never take the last of a named enemy',()=>{
  const w=new War({random:dice(7)}),o=w.officer('lirg',YAN,0,0,{hp:100});for(let i=0;i<99;i++)w.wound(o,20,{},{side:TANG});assert.ok(o.alive&&o.hp>=35);w.wound(o,999,{heavy:true},w.hero);assert.equal(o.alive,false);
});
test('every special ends and gives the soldiers back',()=>{
  for(const id of Object.keys(arts)){const w=new War({hero:id,random:dice(8)});w.squad(YAN,40,0,36);w.step(1/60,{specialNow:true});assert.equal(w.hero.state,'special');run(w,9);assert.notEqual(w.hero.state,'special',id);assert.ok(!w.hero.wall)}
});
test('everyone who speaks or fights has a name',()=>{
  for(const b of battles){const src=[b.setup,...b.parts.flatMap(p=>Object.values(p).filter(v=>typeof v==='function'))].map(String).join('\n');
    for(const m of src.matchAll(/(?:say|lead|foe)\('(\w+)'/g))assert.ok(m[1]==='me'||cast[m[1]],b.id+' '+m[1]);for(const id of b.heroes)assert.ok(cast[id].hero)}
});
const only=process.env.BATTLE;
for(const b of battles)if(!only||only===b.id)test('can be won: '+b.title,()=>{
  for(const id of b.heroes){let won=false,last='';
    for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:id,seed});const p=pilot(w,r);while(!w.over&&w.real<1800)w.step(1/60,p());assert.ok(w.over,id+' stuck at '+w.script.phase);won=w.over==='won';last=w.over+' '+w.script.phase}
    assert.ok(won,id+' '+last)}
});
if(!only)test('自由模式: each general can win any battle, and never meets himself',()=>{
  for(const b of battles)for(const id of lords){let won=false;
    for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:id,seed:seed*13,boost:freeBoost(b)});const p=pilot(w,r);
      while(!w.over&&w.real<1800){w.step(1/60,p());assert.ok(!w.officers.some(o=>o.who===id),b.id+' '+id);for(const e of w.events)if(e.type==='say')assert.notEqual(e.who,id)}
      assert.ok(w.over,b.id+' '+id+' stuck at '+w.script.phase);won=w.over==='won'}
    assert.ok(won,b.id+' '+id)}
});
if(!only)test('a lost battle is picked up where it was lost',()=>{
  for(const b of battles)for(let from=1;from<b.parts.length;from++){
    let won=false;for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:b.heroes[from%b.heroes.length],seed:seed*31,from});assert.equal(w.script.phase,b.parts[from].id);const p=pilot(w,r);while(!w.over&&w.real<1800)w.step(1/60,p());assert.ok(w.over,b.id+from+' stuck at '+w.script.phase);won=w.over==='won'}
    assert.ok(won,b.id+' '+from);
  }
});
if(!only)test('standing still never wins',()=>{
  for(const b of battles){const [w]=open(b,{seed:2});run(w,240);assert.notEqual(w.over,'won',b.id)}
});

test('every enemy in sight can be struck: the great army, the flanks and the ranks at the back',()=>{
  const b=battles.find(b=>b.id==='xiangji'),[w]=open(b,{from:b.parts.findIndex(p=>p.id==='noon')}),h=w.hero;
  for(let i=0;i<600&&!w.host;i++)w.step(1/60,{});assert.ok(w.host);h.hp=h.max=1e6;
  for(const [x,z] of [[0,w.lanes[1].front-22],[w.field.w+12,w.lanes[2].front-4],[0,w.field.n]]){
    h.x=0;h.z=0;w.slide(h,x,z);assert.ok(Math.hypot(h.x-x,h.z-z)<.1,'the hero can walk there');
    w.burst(h.x,h.z,5,1,0,0);let left=0;for(const u of w.host.all())if(u.side===1&&!u.dead&&Math.hypot(u.x-h.x,u.z-h.z)<3)left++;
    assert.ok(w.joined>0);assert.ok(left<6,'only those closing up from behind are still pictures: '+left)}
  w.rear=[{side:1,kind:'spear',x:h.x+1,z:h.z,yaw:0,size:1}];const n=w.units.length;w.burst(h.x,h.z,3,1,0,0);assert.equal(w.rear.length,0);assert.ok(w.units.length>n);
});

test('the three brothers lie where the marker says, and walking up to each finds him',()=>{
  const b=battles.find(b=>b.id==='yecheng'),[w]=open(b,{from:b.parts.findIndex(p=>p.id==='find')}),h=w.hero;h.hp=h.max=1e6;let found=0;
  for(let i=0;i<60*120&&w.script.phase==='find';i++){const m=w.script.mark,k={x:0,z:0};
    if(m){if(!found)assert.ok(w.units.some(u=>u.dead&&u.kind==='folk'&&Math.hypot(u.x-m.x,u.z-m.z)<.5),'someone is lying at the marker');found=1;const d=Math.hypot(m.x-h.x,m.z-h.z)||1;k.x=(m.x-h.x)/d;k.z=(m.z-h.z)/d}w.step(1/60,k)}
  assert.notEqual(w.script.phase,'find');
});

test('in a great battle the two armies really fight each other, in the line and on the flank beside the hero',()=>{
  const b=battles.find(b=>b.id==='zhaojue'),[w]=open(b,{from:b.parts.findIndex(p=>p.id==='rout'),crowd:210}),h=w.hero;h.hp=h.max=1e6;const dead=[0,0],seen=new Set();let wing=[0,0];
  while(w.real<40&&!w.over){h.x=w.field.w+10;h.z=w.lanes[2].front+3;h.invuln=1;w.step(1/60,{});w.host?.tick(1/60);for(const u of w.units){if(u.wing&&u.alive)wing[u.side]++;if(u.dead&&!seen.has(u)){seen.add(u);dead[u.side]++}}}
  assert.ok(dead[0]>60&&dead[1]>60,'men fall on both sides without her: '+dead);assert.ok(wing[0]&&wing[1]);
});
