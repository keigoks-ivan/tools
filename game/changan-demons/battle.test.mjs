import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle,point,distance } from './director.js';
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

test('six districts can be cleared in reverse order without losing prior seals',()=>{
  const save=readSave();
  for(const region of [...regions].reverse()){
    const a=new Battle(region,open,save);
    travel(a,a.posts[1]);
    assert.equal(a.enemies.length,region.count*2);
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
  assert.equal(a.clear(a.enemies[0],a.hero),false);
});

test('invalid save data cannot invent new areas or rewrite character ids',()=>{
  const data=readSave({getItem:()=>JSON.stringify({hero:'fake',place:'fake',cleared:['market','market','unknown'],kills:-2})});
  assert.equal(data.hero,'violet');
  assert.equal(data.place,'zhuque');
  assert.deepEqual(data.cleared,['market']);
  assert.equal(data.kills,0);
});
