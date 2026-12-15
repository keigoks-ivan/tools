import test from 'node:test';
import assert from 'node:assert/strict';
import { readSave, regions } from './regions.js';
import { Battle } from './director.js';
import { finales, pressLimit } from './finale.js';
import { arrange } from './sound.js';

const world={bounds:[-60,60,-60,60],floor:()=>0,visible:()=>true,pass:()=>true,move(p,x,z){p.x+=x;p.z+=z}};
const heroes=Object.keys(finales);
function field(hero){
  const save=readSave();
  save.hero=hero;
  const b=new Battle(regions[0],world,save);
  b.arriving=false;b.patrol=1e9;b.enemies.length=0;b.hero.x=640;b.hero.y=500;b.hero.facing=0;b.hero.energy=100;
  return b;
}
const foe=(b,x,z,more={},kind='grunt')=>b.spawn(kind,640+x*60,500+z*60,{hp:60,damage:5,speed:0,ground:0,...more});
const ring=(b,n,r,more)=>Array.from({length:n},(_,i)=>foe(b,r*Math.cos(i*2.4),r*Math.sin(i*2.4),more));
// Runs a musou to its end and calls `each` after every frame.
function cast(b,each=()=>{},input=()=>({})){
  const seen=[];
  b.step(1/60,{special:true});seen.push(...b.drainEvents());
  for(let k=0;k<400&&b.attack?.flurry;k++){each(b);b.step(1/60,input(b,k));seen.push(...b.drainEvents())}
  return seen;
}

for(const hero of heroes)test(hero+' hangs the crowd in the air and settles it in one blow',()=>{
  const b=field(hero),crowd=ring(b,20,3,{hp:20});
  let high=0;
  const seen=cast(b,()=>{
    if(b.attack.finished)return;
    assert.equal(b.kills,0);
    high=Math.max(high,crowd.filter(e=>e.held&&e.lift>.3).length);
  });
  assert.equal(high,20);
  assert.equal(b.kills,20);
  assert.equal(crowd.some(e=>e.held||e.tumble||e.owed),false);
  const beats=seen.filter(e=>e.type==='finale');
  assert.deepEqual(beats.map(e=>e.phase),['start','hold','finish']);
  assert.equal(beats[2].kills,20);
  assert.equal(b.hero.height,0);
  assert.equal(b.attack,null);
});

test('the blow pays out everything the cuts were owed',()=>{
  // A sturdy foe loses life as it goes. A frail one is kept at the brink.
  const b=field('violet'),sturdy=foe(b,2,0,{hp:900}),frail=foe(b,-2,0,{hp:8});
  let low=99;
  cast(b,()=>{if(!b.attack.finished)low=Math.min(low,frail.hp)});
  assert.ok(low>=1&&low<8);
  assert.ok(frail.hp<=0);
  assert.ok(sturdy.hp<900&&sturdy.hp>0);
  assert.equal(sturdy.held,false);
});

test('lords, props and figures with their own rules stay where they are',()=>{
  const b=field('azure');
  const still=[foe(b,2,0,{hp:900},'boss'),foe(b,0,2,{guise:true}),foe(b,-2,0,{prop:true}),foe(b,0,-2,{intangible:true}),foe(b,2,2,{ai:'external'}),foe(b,-2,2,{hidden:true})];
  still[0].role='boss';
  const near=foe(b,3,0,{hp:500});
  cast(b,()=>{assert.ok(still.every(e=>!e.held&&!e.owed))});
  assert.ok(near.hp<500);
});

test('pressing attack adds cuts up to the limit and strengthens the blow',()=>{
  const loss=input=>{
    const b=field('jade'),e=foe(b,2.5,0,{hp:5000}),seen=cast(b,()=>{},input);
    return {lost:5000-e.hp,extra:seen.filter(x=>x.type==='swing'&&x.extra).length,presses:seen.find(x=>x.type==='musouFinish').presses};
  };
  const idle=loss(()=>({})),eager=loss((b,k)=>({attack:k%3===0}));
  assert.equal(idle.extra,0);
  assert.equal(eager.presses,pressLimit);
  assert.ok(eager.extra>=pressLimit-1&&eager.extra<=pressLimit);
  assert.ok(eager.lost>idle.lost&&eager.lost<idle.lost*1.8);
});

test('moving after the blow gives control back early',()=>{
  const frames=input=>{let n=0;cast(field('amber'),()=>n++,input);return n};
  assert.ok(frames(b=>b.attack?.finished?{x:1}:{})<frames(()=>({})));
});

test('a wounded hero strikes harder',()=>{
  const lost=hp=>{const b=field('violet'),e=foe(b,2,0,{hp:5000});b.hero.hp=b.hero.maxHp*hp;cast(b);return 5000-e.hp};
  assert.ok(lost(.15)>lost(1));
});

test('the breath goes quiet and the blow has a sound of its own',()=>{
  const scene={hero:{character:'violet',x:640,y:500}},roles=new Map(),rand=()=>.5;
  const hold=arrange([{type:'finale',phase:'hold',x:640,y:500}],scene,roles,rand),blow=arrange([{type:'musouFinish',x:640,y:500}],scene,roles,rand);
  assert.ok(hold.duck.level<.1);
  assert.ok(blow.cues.length>=6);
});

test('a full gauge or a dodge does not throw the blow away',()=>{
  const b=field('violet');ring(b,6,3,{hp:20});
  const seen=cast(b,()=>{b.hero.energy=100},(b,k)=>({special:!b.attack.finished&&k%20===0,dodge:!b.attack.finished&&k%20===9}));
  assert.equal(seen.filter(e=>e.type==='finale'&&e.phase==='start').length,1);
  assert.equal(b.kills,6);
});
