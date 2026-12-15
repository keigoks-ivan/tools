import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle,point,distance } from './director.js';
import { Siege } from './siege.js';
import { regions,readSave } from './regions.js';
import { roster } from './roster.js';
import { streets } from './streets.js';

const open={
  bounds:[-85,85,-55,90],floor:()=>0,visible:()=>true,pass:()=>true,
  move(p,x,z){p.x+=x;p.z+=z}
};
function travel(a,p){
  a.hero.x=640+p.x*60;
  a.hero.y=500+p.z*60;
  a.step(.016,{});
}
function defeat(a,filter){
  for(const e of a.enemies)if(filter(e))a._damageEnemy(e,2000,'special');
  a.step(.016,{});
}

test('six streets stay quiet until the player approaches a post or engages',()=>{
  for(const region of regions){
    const a=new Battle(region,open,readSave());
    for(let i=0;i<600;i++)a.step(1/30,{});
    assert.equal(a.enemies.length,0,region.id);
    assert.equal(a.hero.hp,a.hero.maxHp);
    assert.equal(a.arriving,true);
    a.step(.016,{attack:true});
    assert.equal(a.arriving,false);
    assert.equal(a.enemies.length,Math.round(a.size*a.horde));
    assert.ok(a.patrol>a.time+11);
  }
});

test('six districts can be cleared in reverse order without losing prior seals',()=>{
  const save=readSave();
  for(const region of [...regions].reverse()){
    const a=new Battle(region,open,save);
    travel(a,a.posts[1]);
    const crowd=Math.round(region.count*a.horde);
    assert.equal(a.enemies.length,crowd);
    assert.equal(a.posts[0].active,false);
    travel(a,a.posts[0]);
    assert.equal(a.enemies.length,Math.min(a.limit,crowd*2));
    defeat(a,e=>e.post===a.posts[1]);
    assert.equal(a.posts[1].taken,true);
    assert.equal(a.started,false);
    defeat(a,e=>e.post===a.posts[0]);
    travel(a,a.throne);
    assert.equal(a.boss.label,region.boss);
    assert.equal(a.allies.length,2);
    a.boss.hp=Math.floor(a.boss.maxHp/2);
    a.step(.02,{});
    assert.equal(a.boss.rage,true);
    defeat(a,e=>e.role==='boss');
    assert.equal(a.state,'play');
    assert.ok(save.cleared.includes(region.id));
    assert.equal(a.done,true);
  }
  assert.equal(save.cleared.length,6);
});

test('the sixth moon seal summons a secret boss and defeat can be retried at the market',()=>{
  const save=readSave();
  for(const region of regions){
    const a=new Battle(region,open,save);
    travel(a,a.relic);
    assert.equal(a.relic,null);
    assert.equal(Boolean(a.secret),region===regions.at(-1));
  }
  const a=new Battle(regions[1],open,save);
  a.step(.02,{});
  travel(a,a.relic);
  assert.ok(a.secret);
  defeat(a,e=>e.secret);
  assert.equal(save.secret,true);
  assert.equal(save.relics.length,6);
  assert.equal(a.done,undefined);
});

test('swap keeps health ratio and energy, held strikes work for each profile',()=>{
  for(const id of Object.keys(roster)){
    const a=new Battle(regions[0],open,readSave());
    a.hero.hp=50;
    assert.equal(a.change(id),true);
    assert.equal(a.hero.energy,100);
    assert.equal(a.hero.hp,Math.ceil(a.hero.maxHp/2));
    for(let i=0;i<150;i++)a.step(1/30,{attack:true,y:-1});
    assert.ok(a.kills>0,id);
  }
});

test('wall detour works for the objective and the pursuing mob in both directions',()=>{
  const grid=streets({bounds:[-6,6,-6,6],pass:(x,z)=>Math.abs(x)>.5||z>2},.5);
  const p={x:-3,z:0},q={x:3,z:0};
  grid.update(p);
  assert.ok(grid.toward(p,q,true).z>0);
  assert.ok(grid.toward(q,p).z>0);
});

test('mount accelerates, roof mantle leaves the player outside ground reach',()=>{
  const save=readSave(),region=regions[1];
  const a=new Battle(region,{...open,climb:()=>({x:2,z:32,y:4}),roof:()=>4},save);
  const origin=point(a.hero);
  a.ride();a.step(.08,{x:1});
  assert.ok(distance(origin,point(a.hero))>.7);
  a.step(.02,{jump:true,x:1});
  for(let i=0;i<60;i++)a.step(1/60,{});
  assert.equal(a.hero.ground,4);
  assert.equal(a.mounted,false);
  a.step(.016,{attack:true});
  assert.equal(a.clear(a.enemies[0],a.hero),false);
});

test('invalid save data cannot invent new areas or rewrite character ids',()=>{
  const data=readSave({getItem:()=>JSON.stringify({hero:'fake',place:'fake',cleared:['market','market','unknown'],kills:-2})});
  assert.equal(data.hero,'violet');
  assert.equal(data.place,'zhuque');
  assert.deepEqual(data.cleared,['market']);
  assert.equal(data.kills,0);
});


test('unattended lanes break the seal even with a living hero; retry resets all three lanes',()=>{
  const save=readSave();
  const a=new Siege(open,save,true);
  assert.equal(new Set(a.enemies.map(e=>e.post)).size,3);
  assert.equal(a.relic,null);
  for(let i=0;i<1800&&a.state==='play';i++)a.step(1/30,{});
  assert.equal(a.gate,0);
  assert.ok(a.hero.hp>0);
  assert.equal(a.state,'dead');
  assert.equal(a.drainEvents().filter(e=>e.type==='breached').length,1);
  assert.equal(save.siegeBest,0);
  const retry=new Siege(open,save);
  assert.equal(retry.gate,100);
  assert.equal(retry.waveIndex,1);
});

test('attacks at a portal have a warning and can be interrupted before the seal takes damage',()=>{
  const a=new Siege(open,readSave());
  const enemy=a.enemies[0];
  defeat(a,e=>e!==enemy);
  for(let i=0;i<900&&!enemy.battering;i++)a.step(1/30,{});
  assert.equal(enemy.action,'telegraph');
  assert.equal(enemy.post.alert,true);
  assert.equal(a.gate,100);
  a._damageEnemy(enemy,3,'heavy');
  a.step(.03,{});
  assert.equal(enemy.battering,false);
  assert.equal(enemy.action,'hit');
  assert.equal(a.gate,100);
  defeat(a,()=>true);
  assert.ok(a.nextWave>a.time);
});

test('the last wave requires clearing the boss and its escorts; record is separate from six districts',()=>{
  const save=readSave({getItem:()=>JSON.stringify({place:'market',cleared:['daming'],relics:['market'],siegeBest:64})});
  for(const gate of [83,37]){
    const a=new Siege(open,save,true);
    a.gate=gate;
    for(let i=1;i<=2;i++){
      defeat(a,()=>true);
      assert.equal(a.waveIndex,i);
      assert.equal(a.hero.energy,100);
      assert.equal(a.objective(),null);
      for(let k=0;k<155;k++)a.step(1/30,{});
      assert.equal(a.waveIndex,i+1);
      assert.ok(a.enemies.length<=a.limit);
      assert.ok(a.enemies.some(e=>e.role==='runner'));
      assert.ok(a.enemies.some(e=>e.role==='elite'));
    }
    assert.equal(a.boss.label,'破門巨獸');
    defeat(a,e=>e===a.boss);
    assert.equal(a.state,'play');
    defeat(a,()=>true);
    assert.equal(a.state,'won');
    assert.equal(a.kills,53);
    assert.equal(a.drainEvents().filter(e=>e.type==='cleared').length,1);
    assert.equal(save.siegeBest,83);
    assert.equal(save.place,'market');
    assert.deepEqual(save.cleared,['daming']);
    assert.deepEqual(save.relics,['market']);
    assert.equal(readSave({getItem:()=>JSON.stringify(save)}).siegeBest,83);
  }
  assert.equal(readSave({getItem:()=>'{"siegeBest":105}'}).siegeBest,0);
});

test('lock prioritises a visible commander, cycles and respects cover and range',()=>{
  const world={...open};
  const a=new Battle(regions[0],world,readSave());
  a.lock(0);
  assert.equal(a.locked.role,'elite');
  const first=a.locked;
  a.lock(0,true);
  assert.notEqual(a.locked,first);
  a.lock(0);
  assert.equal(a.locked,null);
  const boss=a.spawn('boss',a.hero.x,a.hero.y-600,{hp:100,ground:0});
  a.lock(0);
  assert.equal(a.locked,boss);
  boss.y-=2000;
  a.step(.016,{});
  assert.equal(a.locked,null);
  a.lock(0);
  assert.ok(a.locked);
  world.visible=()=>false;
  a.step(.016,{});
  assert.equal(a.locked,null);
  a.lock(0);
  assert.equal(a.locked,null);
});

test('locked attacks stay on the chosen opponent and a defeat releases the lock',()=>{
  for(const id of Object.keys(roster)){
    const a=new Battle(regions[0],open,readSave());
    a.change(id);
    a.lock(0);
    const e=a.locked;
    const facing=Math.atan2(e.y-a.hero.y,e.x-a.hero.x);
    a.step(.016,{x:1,attack:true});
    assert.ok(Math.abs(a.hero.facing-facing)<.01,id);
    if(id==='jade')assert.equal(a.attack.targetId,e.id);
    defeat(a,enemy=>enemy===e);
    assert.equal(a.locked,null);
  }
});

test('a mounted lock leaves the enemy within reach without riding into its centre',()=>{
  const a=new Battle(regions[0],open,readSave());
  const e=a.spawn('boss',a.hero.x,a.hero.y-115,{hp:500,range:139,ground:0,armor:true});
  a.ride();
  a.lock(0);
  assert.equal(a.locked,e);
  a.step(.016,{attack:true});
  const gap=distance(point(a.hero),point(e))*60;
  assert.ok(gap>115&&gap<e.range);
});

function duel(role='elite'){
  const a=new Battle(regions[0],open,readSave());
  a.change('azure');
  a.enemies=[];
  const e=a.spawn(role,a.hero.x,a.hero.y-75,{guard:role==='elite',armor:role==='boss',
    hp:100,damage:10,cast:3,facing:Math.PI/2,cooldown:4,ground:0});
  a.lock(0);
  for(let i=0;i<40&&!a.riposte;i++)a.step(1/30,{attack:true});
  assert.equal(a.riposte?.owner,e);
  assert.equal(e.action,'telegraph');
  assert.equal(a.hero.hp,a.hero.maxHp);
  return a;
}

test('a commander reads repeated light hits, blocks the automatic finisher and strikes once',()=>{
  for(const role of ['elite','boss']){
    const a=duel(role),e=a.riposte.owner,hp=e.hp;
    for(let i=0;i<45&&a.riposte;i++)a.step(1/30,{attack:true});
    assert.equal(e.hp,hp);
    assert.equal(a.riposte,null);
    assert.equal(a.hero.hp,a.hero.maxHp-16);
    for(let i=0;i<12;i++)a.step(1/30,{});
    const events=a.drainEvents();
    assert.equal(events.filter(e=>e.type==='blast').length,1);
    assert.equal(events.filter(e=>e.type==='hurt').length,1);
  }
});

test('a deliberate heavy branch interrupts the marked opponent and rewards energy',()=>{
  const a=duel(),e=a.riposte.owner;
  a.hero.energy=0;
  a.step(1/30,{heavy:true});
  for(let i=0;i<40&&a.riposte;i++)a.step(1/30,{});
  assert.equal(a.riposte,null);
  assert.ok(a.hero.energy>=12);
  assert.equal(e.action,'hit');
  assert.ok(e.hitStun>1);
  assert.equal(a.hero.hp,a.hero.maxHp);
  assert.ok(a.drainEvents().some(e=>e.type==='guardBreak'));
});

test('a marked spot stays put, and a timed dodge or moving outside it avoids the counter',()=>{
  for(const dodge of [true,false]){
    const a=duel('boss'),spot=a.riposte;
    while(a.time<spot.until-.18)a.step(1/30,{});
    if(dodge)a.step(1/30,{dodge:true});
    else a.hero.x+=4*60;
    for(let i=0;i<15;i++)a.step(1/30,{});
    assert.equal(a.riposte,null);
    assert.equal(a.hero.hp,a.hero.maxHp);
    const blast=a.drainEvents().find(e=>e.type==='blast');
    assert.equal(blast.x,spot.x);
    assert.equal(blast.z,spot.z);
  }
});

test('a single hit and attacks from behind do not start a counter',()=>{
  const a=new Battle(regions[0],open,readSave());
  a.begin(a.posts[0]);
  const e=a.enemies.find(e=>e.role==='elite');
  e.facing=Math.PI/2;
  a._damageEnemy(e,3,'attack');
  assert.equal(a.riposte,null);
  e.facing=-Math.PI/2;
  a._damageEnemy(e,3,'attack');
  assert.equal(a.riposte,null);
});

test('an area curse and a counter from the same boss cannot share a warning window',()=>{
  const a=duel('boss'),boss=a.riposte.owner;
  boss.cast=a.time;
  a.step(1/30,{});
  assert.equal(a.hazards.length,0);
  a._damageEnemy(boss,10,'heavy');
  a.step(1/30,{});
  assert.equal(a.riposte,null);
  assert.ok(a.hazards.length);
});

test('an automatic ranged finisher cannot break the stance, even after the hero changes moves',()=>{
  const a=duel(),boss=a.riposte.owner,hp=boss.hp;
  a.attack={kind:'heavy'};
  a.hero.facing=Math.atan2(boss.y-a.hero.y,boss.x-a.hero.x);
  a._fireArrows({kind:'attack',projectile:{speed:1300,width:18},radius:500,hits:[.2]},22,'heavy',0);
  a._advanceProjectiles(.09);
  assert.equal(boss.hp,hp);
  assert.equal(a.riposte.owner,boss);
  a.attack={kind:'attack',finisher:22};
  a._fireArrows({kind:'heavy',projectile:{speed:1300,width:18},radius:500,hits:[.2]},22,'heavy',0);
  a._advanceProjectiles(.09);
  assert.ok(boss.hp<hp);
  assert.equal(a.riposte,null);
});
