import test from 'node:test';
import assert from 'node:assert/strict';
import { arena, equip, finishArena, ranks, schools } from './pass.js';
import { War, YAN } from './war.js';
import { battles } from './battles.js';
import { scenes } from './scenes.js';
import { pilot } from './bot.js';
import { grade, read, write } from './save.js';

const b=battles.find(b=>b.id==='tongguan');
test('潼關四段過場只用插畫、空景和戰場特效',()=>{
  const ids=b.parts.map(p=>p.scene).filter(Boolean);
  assert.deepEqual(ids,['meet','shoes','trap','stand']);
  assert.deepEqual(ids.map(id=>scenes[id].shots.filter(s=>s.line).length),[5,6,4,9]);
  assert.deepEqual([b.pages.length,b.after.length],[5,2]);
  const noop=()=>{},d={sky:noop,black:noop,drop:noop,after:(_,run)=>run(),audio:{play:noop,duck:noop},fx:{ember:noop,smoke:noop}};
  for(const id of ids){
    const scene=scenes[id];
    scene.set?.(d);
    for(const shot of scene.shots){
      assert.ok(shot.art||Array.isArray(shot.cam)||shot.hold);
      shot.enter?.(d);shot.step?.(d,1,.016);shot.sound?.(d);
    }
    scene.leave?.(d);
  }
});
function fresh(hero='yue',index=0){
  let seed=78;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const w=new War({hero,field:b.field,random});equip(w,index);return w;
}
test('四人各三種流派，強化不會跨局',()=>{
  for(const [id,entries] of Object.entries(schools)){
    assert.equal(entries.length,3);
    entries.forEach(([name,desc,traits],i)=>{
      const w=fresh(id,i);assert.deepEqual(w.hero.school,{name,desc,...traits});
      w.hero.school.crush=999;assert.notEqual(fresh(id,i).hero.school.crush,999);
    });
  }
  const h=fresh('yue',2);h.hero.hp=100;h.raise({});h.hurt(8,0,43);assert.ok(h.hero.hp>100);
  const rider=fresh('hong',2);rider.step(.01,{x:1});assert.ok(rider.hero.speed>rider.hero.art.speed);
  const bow=fresh('luo',2);bow.stats.ko=29;bow.hero.hp=100;bow.fell(bow.spawn(YAN,'blade',0,40),bow.hero);assert.ok(bow.hero.hp>100);
});
test('繞後或擊破四盾會瓦解槍陣，穿盾流派正面生效',()=>{
  for(const flank of [false,true]){
    const w=fresh('chuan'),line=ranks(w,0,40);
    const g=line.guards[3];w.hero.z=42;w.cleave({arc:6.28,reach:3,push:0,dmg:10},true);
    assert.ok(g.hp<g.max);
    if(flank)w.hero.z=37;else for(const guard of line.guards.slice(0,4))guard.guard=0;
    assert.ok(w.freeze>0);
    for(let i=0;i<10&&w.time===0;i++)w.step(1/60);
    assert.ok(line.broken);
    assert.equal(w.drain().filter(e=>e.type==='breach').length,1);
  }
});
test('三星需要戰功與控傷，失敗不計星',()=>{
  const w=fresh();w.script={battle:b};w.stats.musou=1;
  assert.equal(grade(w,true),1);w.stats.rescued=18;assert.equal(grade(w,true),2);
  w.stats.best=500;assert.equal(grade(w,true),3);w.stats.damage=2*w.hero.max;
  assert.equal(grade(w,true),2);assert.equal(grade(w,false),0);
});
test('試煉獎勵只計進步，難度分開，存讀不碰主線',()=>{
  let raw='{"mid":{"id":"tongguan","hero":"yue","from":3}}';
  const store={get:()=>raw,set:(_,v)=>{raw=v}},save=read(store),w=fresh();
  const s=arena(w,b,'hundred');s.cleared=7;w.real=210;save.schools.yue=2;
  assert.equal(finishArena(save,w).bonus,7);write(store,save);
  const back=read(store);assert.equal(back.mid.from,3);assert.equal(back.schools.yue,2);
  assert.equal(finishArena(back,w).bonus,0);s.cleared=10;assert.equal(finishArena(back,w).bonus,3);
  w.hard=true;assert.equal(finishArena(back,w).bonus,10);
});
test('孤城死守十人越線敗北',()=>{
  const w=fresh(),s=arena(w,b,'endless');for(const u of w.units)u.z=45;
  w.step(.01);assert.equal(w.over,'lost');assert.ok(s.leaks>=10);
});
for(const kind of ['duel','hundred'])test(kind+' 全程可通關',()=>{
  const w=fresh(),s=arena(w,b,kind),p=pilot(w,w.rand);
  while(!w.over&&w.real<2500){
    w.step(1/60,p());w.drain();
    if(s.options){
      assert.equal(new Set(s.options).size,3);
      const k=s.options.findIndex(([name])=>name===(w.hero.hp<w.hero.max*.65?'整軍':'磨刃'));
      s.choose(Math.max(0,k));
    }
  }
  assert.equal(w.over,'won');assert.equal(s.cleared,kind==='duel'?4:100);
});
