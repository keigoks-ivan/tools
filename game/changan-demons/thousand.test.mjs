import test from 'node:test';
import assert from 'node:assert/strict';
import { Thousand,armyLimit,elapsed } from './thousand.js';
import { cap } from './growth.js';
import { readSave } from './regions.js';

const open={
  bounds:[-74,74,-48,42],floor:()=>0,visible:()=>true,pass:()=>true,
  move(p,x,z){p.x+=x;p.z+=z}
};
function sweep(a){
  for(const e of a.enemies)a._damageEnemy(e,2000,'special');
  a.step(.05,{});
  return a.drainEvents();
}

test('front and rear ranks advance together and can be struck from the start',()=>{
  for(const small of [false,true]){
    const a=new Thousand(open,readSave(),small);
    assert.equal(a.enemies.length,small?84:armyLimit);
    assert.equal(a.posts.length,0);
    assert.ok(a.enemies.filter(e=>e.standard).length>=8);
    const behind=a.enemies.at(-1),front=a.enemies[9];
    const rearY=behind.y,frontY=front.y;
    assert.ok(rearY<frontY&&frontY<a.hero.y);
    for(let i=0;i<14;i++)a.step(1/30,{});
    assert.ok(behind.y>rearY&&front.y>frontY);
    assert.equal(a.kills,0);
    sweep(a);
    assert.equal(a.kills,a.limit);
    assert.equal(a.enemies.length,18);
    assert.equal(a.sent,a.limit+18);
    assert.ok(a.change('jade'));
    assert.equal(a.kills,a.limit);
  }
});

test('multi-kills cross each threshold once and only the last commander awards 1,000',()=>{
  const save={...readSave(),place:'market',cleared:['daming'],siegeBest:83,kills:21};
  for(const small of [false,true]){
    const a=new Thousand(open,save,small),events=[];
    const best=save.rushTime,prior=save.kills;
    if(small)a.time=90;
    for(let i=0;i<900&&!a.boss;i++){
      events.push(...sweep(a));
      assert.ok(a.enemies.length<=a.limit);
      assert.equal(a.kills+a.enemies.length,a.sent);
      assert.equal(a.state,'play');
    }
    assert.equal(a.kills,999);
    assert.equal(a.earned,40);
    assert.equal(a.sent,1000);
    assert.equal(a.enemies.length,1);
    assert.equal(a.enemies[0],a.boss);
    assert.equal(a.locked,a.boss);
    assert.equal(a.boss.label,'萬軍妖帥');
    assert.equal(save.rushTime,best);
    events.push(...sweep(a),...sweep(a));
    assert.deepEqual(events.filter(e=>e.type==='honour').map(e=>e.medal.at),[100,500,1000]);
    assert.equal(events.filter(e=>e.type==='bossIntro').length,1);
    assert.equal(a.state,'won');
    assert.equal(a.done,true);
    assert.equal(a.kills,1000);
    assert.deepEqual(a.rewards.map(r=>r.xp),[10,30,best?60:100]);
    assert.equal(a.earned,best?100:140);
    assert.equal(a.heroProfile.level,1);
    assert.equal(save.kills,prior+1000);
    assert.equal(save.place,'market');
    assert.deepEqual(save.cleared,['daming']);
    assert.equal(save.siegeBest,83);
    assert.equal(save.rushTime,best||a.time);
    assert.equal(readSave({getItem:()=>JSON.stringify(save)}).rushTime,save.rushTime);
  }
});

test('loss gives no record and the next attempt starts clean',()=>{
  const save=readSave({getItem:()=>'{"rushTime":-3}'});
  const a=new Thousand(open,save,true);
  for(let i=0;i<1800&&a.state==='play';i++)a.step(1/30,{});
  assert.equal(a.state,'dead');
  assert.equal(save.rushTime,0);
  const retry=new Thousand(open,save,true);
  assert.equal(retry.kills,0);
  assert.equal(retry.battalion,0);
  assert.equal(elapsed(64.29),'1 分 04 秒');
});

test('reinforcements and commander enter on the open side of a gate',()=>{
  const world={...open,pass:(x,z)=>z>17,visible:(p,q)=>q.z>20};
  const a=new Thousand(open,readSave());
  a.world=world;
  a.rank=0;
  sweep(a);
  assert.equal(a.enemies.length,18);
  assert.ok(a.enemies.every(e=>a.clear(a.hero,e)&&e.y>500+20*60));
  a.commander({x:0,z:27,y:0});
  assert.ok(a.canLock(a.boss));
  assert.ok(a.boss.y>500+20*60);
});

test('granted health counts batches of three across separate hits and preserves the hundred bonus',()=>{
  const a=new Thousand(open,readSave());
  a.hero.hp=10;
  function defeat(n){
    for(const e of a.enemies.slice(0,n))a._damageEnemy(e,2000,'special');
    a.step(1/30,{});
  }
  defeat(2);
  assert.equal(a.hero.hp,10);
  defeat(5);
  assert.equal(a.hero.hp,12);
  defeat(93);
  assert.equal(a.kills,100);
  assert.equal(a.hero.hp,83+(a.hero.maxHp-100));
});

test('rush milestones pay the active hero, survive reload and never exceed the cap',()=>{
  const save=readSave();
  const a=new Thousand(open,save);
  for(const e of a.enemies.slice(0,99))a._damageEnemy(e,2000,'special');
  assert.equal(a.earned,0);
  assert.equal(save.xp.violet,0);
  assert.ok(a.change('jade'));
  sweep(a);
  assert.equal(save.xp.jade,10);
  assert.ok(a.change('amber'));
  for(let i=0;i<900&&!a.done;i++)sweep(a);
  assert.equal(save.xp.amber,130);
  assert.equal(a.heroProfile.level,1);
  const loaded=readSave({getItem:()=>JSON.stringify(save)});
  loaded.xp.violet=cap-3;
  loaded.hero='violet';
  const b=new Thousand(open,loaded,true);
  for(let i=0;i<900&&!b.done;i++)sweep(b);
  assert.equal(b.earned,3);
  assert.deepEqual(b.rewards.map(r=>[r.xp,r.bonus]),[[3,0],[0,0],[0,0]]);
  assert.equal(loaded.xp.violet,cap);
  assert.equal(loaded.xp.amber,130);
});

test('a fresh hero needs five complete rush runs to earn the first promotion',()=>{
  let save=readSave();
  for(let run=1;run<=5;run++){
    const a=new Thousand(open,save,true);
    for(let i=0;i<900&&!a.done;i++)sweep(a);
    assert.equal(a.heroProfile.level,run<5?1:2);
    assert.equal(save.xp.violet,100*run+40);
    save=readSave({getItem:()=>JSON.stringify(save)});
  }
});
