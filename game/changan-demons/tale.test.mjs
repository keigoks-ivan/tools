import test from 'node:test';
import assert from 'node:assert/strict';
import { readSave } from './regions.js';
import { journey, withdraw, peace } from './journey.js';
import { walkable, relief, dist, gate, nearby, challenge, start } from './land.js';
import { Ambush, roadside } from './ambush.js';
import { convoy, den, herd, silkSite, rumour, rescue, passBy, reunite, taleScreen, taleReport } from './tale.js';
import { travelScreen, encounterScreen } from './travel-screen.js';

const world={bounds:[-15,15,-21,21],floor:()=>0,pass:()=>true,visible:()=>true,move(p,x,z){p.x+=x;p.z+=z}};
const reload=save=>readSave({getItem:()=>JSON.stringify(save)});
function fight(save){
  const a=new Ambush(roadside(save.trip),world,save,true);
  a.hero.invulnerable=999;
  return a;
}
function win(a){
  for(let i=0;i<12&&a.state==='play';i++){
    for(const e of a.enemies)a._damageEnemy(e,9999,'heavy');
    a.step(.1,{});
  }
  assert.equal(a.state,'won');
}

test('old and damaged saves meet the convoy fresh, and never before the capital is freed',()=>{
  for(const silk of [undefined,null,7,{step:9},{step:'1'},{step:0,helped:true}])
    assert.deepEqual(journey({silk}).silk,{step:0,helped:false});
  const t=journey({seal:'capital'});
  assert.equal(silkSite(t),null);
  assert.equal(rescue(t,{x:0,z:0}),false);
  assert.equal(passBy(t),false);
  assert.doesNotMatch(travelScreen({...readSave(),trip:t}),/急報/);
  assert.ok(walkable(convoy.x,convoy.z));
  assert.equal(nearby(convoy),undefined);
  for(let d=-1.5;d<=herd.length+1;d+=.5)for(const w of [-.9,0,.9]){
    const g=relief(herd.x+d,herd.z+w);
    assert.ok(g.water>.8&&g.h<1.2,'the herd stands on dry level ground');
  }
  assert.ok(dist(convoy,gate('changan'))>10);
});

test('saving the cart brings guards to the camp, a reunion and company on every later road',()=>{
  let save=readSave();
  assert.ok(rescue(save.trip,convoy));
  save=reload(save);
  assert.ok(save.trip.quest);
  assert.match(encounterScreen(save.trip),/護住絹車/);
  let a=fight(save);
  assert.equal(a.allies.length,0);
  win(a);
  assert.match(taleReport(a),/杜三娘/);
  assert.equal(save.trip.won[0],0);
  assert.equal(peace(save.trip,'changan'),0);
  assert.equal(save.trip.quest,false);
  save=reload(save);
  assert.deepEqual(save.trip.silk,{step:1,helped:true});
  assert.equal(save.trip.target,'xiangyang');
  assert.match(travelScreen(save),/林間狐火/);
  assert.ok(challenge(save.trip,den));
  a=fight(save);
  assert.equal(a.allies.length,2);
  win(a);
  assert.match(taleReport(a),/十二匹絹/);
  assert.equal(save.trip.won[den.i],1);
  save=reload(save);
  assert.equal(reunite(save),0);
  save.trip.city='xiangyang';
  assert.match(taleScreen(save.trip),/兩名商隊護衛/);
  const before=save.xp[save.hero];
  assert.equal(reunite(save),250);
  assert.equal(reunite(save),0);
  assert.equal(save.xp[save.hero],before+250);
  save=reload(save);
  assert.equal(rumour(save.trip),null);
  save.trip.pending=8;save.trip.field=true;
  assert.equal(fight(save).allies.length,2);
});

test('riding on still leads to the cloth, without the guards',()=>{
  const save=readSave();
  assert.ok(passBy(save.trip));
  assert.equal(rescue(save.trip,convoy),false);
  assert.ok(challenge(save.trip,den));
  const a=fight(save);
  assert.equal(a.allies.length,0);
  win(a);
  save.trip.city='xiangyang';
  assert.doesNotMatch(taleScreen(save.trip),/護衛/);
  assert.equal(reunite(save),250);
  save.trip.pending=8;save.trip.field=true;
  assert.equal(fight(save).allies.length,0);
});

test('an unguarded cart is stripped, and leaving or losing keeps the convoy waiting',()=>{
  const save=readSave();
  rescue(save.trip,convoy);
  const a=fight(save);
  a.hero.x=640+14*60;a.hero.y=500+20*60;
  for(let i=0;i<3000&&a.state==='play';i++){a.hero.invulnerable=9;a.hero.x=640+14*60;a.hero.y=500+20*60;a.step(.05,{})}
  assert.equal(a.cart.progress,0);
  assert.equal(a.state,'dead');
  assert.equal(save.trip.silk.step,0);
  withdraw(save.trip);
  assert.equal(save.trip.quest,false);
  assert.ok(dist(start(save.trip),convoy)<.01);
  assert.equal(silkSite(save.trip),convoy);
  assert.ok(rescue(save.trip,convoy));
});

test('the same camp is an ordinary one before and after the story',()=>{
  const save=readSave();
  challenge(save.trip,den);
  const a=fight(save);
  win(a);
  assert.equal(a.tale,null);
  assert.equal(taleReport(a),undefined);
  assert.equal(save.trip.silk.step,0);
});
