import test from 'node:test';
import assert from 'node:assert/strict';
import { War, TANG, YAN } from './war.js';
import { begin } from './mission.js';
import { battles } from './battles.js';
import { arts, lords } from './arts.js';
import { freeBoost } from './save.js';
import { cast } from './cast.js';
import { pilot } from './bot.js';
export { pilot };

export const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const run=(w,seconds,input=()=>({}))=>{for(let i=0;i<seconds*60;i++)w.step(1/60,input(i))};
export const growth=n=>({hp:1+.05*(n-1),power:1+.045*(n-1)});
export const open=(b,{hero='yue',seed=1,hard=false,from=0,taken=[],crowd=150,boost=growth(b.n)}={})=>{
  const random=dice(seed),w=new War({hero,crowd,random,hard,field:b.field,boost});begin(w,b,{from,taken,mates:b.heroes});return [w,random];
};
test('each light-then-heavy chain gives its own charge',()=>{
  for(const id of Object.keys(arts))for(let n=0;n<=5;n++){
    const w=new War({hero:id,random:dice(3)});w.script=null;let seen='';
    for(let k=0;k<n;k++){w.step(1/60,{attackNow:true});for(let g=0;g<200&&(w.hero.buffer||w.hero.t<w.hero.move.cancel-.1);g++)w.step(1/60,{})}
    w.step(1/60,{heavyNow:true});for(let i=0;i<40&&!seen;i++){for(const e of w.drain())if(e.type==='art')seen=e.name;w.step(1/60,{})}
    assert.equal(seen,arts[id].charge[n].name,id+' '+n);
  }
});
test('one blow throws a crowd',()=>{
  const w=new War({random:dice(4)});for(let i=0;i<12;i++)w.spawn(YAN,'spear',Math.sin(i/2)*2,44+Math.cos(i/2)*2,{hp:10});
  w.step(1/60,{heavyNow:true});run(w,1);assert.ok(w.stats.ko>=10,String(w.stats.ko));
});
test('鎖定: one key holds the nearest enemy general, lets go, and gives up when he is gone',()=>{
  const w=new War({random:dice(8)}),a=w.officer('lirg',YAN,6,-8,{hp:500}),b=w.officer('anshou',YAN,0,-30,{hp:500});w.hero.x=0;w.hero.z=0;
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,a);w.step(1/60,{attackNow:true,x:-1,z:0});assert.ok(Math.abs(Math.atan2(a.x,a.z)-w.hero.yaw)<.2,'turns to him');
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,null);w.step(1/60,{lockNow:true});a.alive=false;w.step(1/60,{});assert.equal(w.hero.lock,null);b.alive=false;w.drain();
  w.step(1/60,{lockNow:true});assert.equal(w.hero.lock,null);assert.ok(w.drain().some(e=>e.type==='face'));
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
    for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:id,seed});const p=pilot(w,r);while(!w.over&&w.real<900)w.step(1/60,p());assert.ok(w.over,id+' stuck at '+w.script.phase);won=w.over==='won';last=w.over+' '+w.script.phase}
    assert.ok(won,id+' '+last)}
});
if(!only)test('自由模式: each general can win any battle, and never meets himself',()=>{
  for(const b of battles)for(const id of lords){let won=false;
    for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:id,seed:seed*13,boost:freeBoost(b)});const p=pilot(w,r);
      while(!w.over&&w.real<900){w.step(1/60,p());assert.ok(!w.officers.some(o=>o.who===id),b.id+' '+id);for(const e of w.events)if(e.type==='say')assert.notEqual(e.who,id)}
      assert.ok(w.over,b.id+' '+id+' stuck at '+w.script.phase);won=w.over==='won'}
    assert.ok(won,b.id+' '+id)}
});
if(!only)test('a lost battle is picked up where it was lost',()=>{
  for(const b of battles)for(let from=1;from<b.parts.length;from++){
    let won=false;for(let seed=1;seed<9&&!won;seed++){const [w,r]=open(b,{hero:b.heroes[from%b.heroes.length],seed:seed*31,from});assert.equal(w.script.phase,b.parts[from].id);const p=pilot(w,r);while(!w.over&&w.real<900)w.step(1/60,p());assert.ok(w.over,b.id+from+' stuck at '+w.script.phase);won=w.over==='won'}
    assert.ok(won,b.id+' '+from);
  }
});
if(!only)test('standing still never wins',()=>{
  for(const b of battles){const [w]=open(b,{seed:2});run(w,240);assert.notEqual(w.over,'won',b.id)}
});
