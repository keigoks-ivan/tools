import test from 'node:test';
import assert from 'node:assert/strict';
import { readSave, regions } from './regions.js';
import { Battle, point, distance } from './director.js';
import { forms, equipped, choose, slots, readForms } from './forms.js';
import { required } from './growth.js';
import { arrange } from './sound.js';

const world={bounds:[-60,60,-60,60],floor:()=>0,visible:()=>true,pass:()=>true,move(p,x,z){p.x+=x;p.z+=z}};
function field(hero,form,level=1){
  const save=readSave();
  save.story=2;save.hero=hero;save.xp[hero]=required(level);save.forms[hero]=[form];
  const b=new Battle(regions[0],world,save);
  b.arriving=false;b.patrol=1e9;b.hero.x=640;b.hero.y=500;b.hero.facing=0;b.hero.energy=40;
  return b;
}
const foe=(b,x,z,more={})=>b.spawn('grunt',640+x*60,500+z*60,{hp:60,damage:5,speed:0,ground:0,...more});
const run=(b,seconds,input={})=>{
  const seen=[];
  for(let t=0;t<seconds;t+=1/60){b.step(1/60,t?{}:input);seen.push(...b.drainEvents())}
  return seen;
};

test('forms open after the first victory and a second one at level four',()=>{
  const save=readSave();
  assert.deepEqual(equipped(save,'violet',9),[]);
  save.story=1;
  assert.deepEqual(equipped(save,'violet',1).map(f=>f.id),['echo']);
  assert.ok(choose(save,'violet','bind',1));
  assert.deepEqual(equipped(save,'violet',1).map(f=>f.id),['bind']);
  assert.equal(slots(4),2);
  // The choice stays first and the free slot is filled in order.
  assert.deepEqual(equipped(save,'violet',4).map(f=>f.id),['bind','echo']);
  choose(save,'violet','moon',4);
  assert.deepEqual(save.forms.violet,['moon','bind']);
  assert.equal(choose(save,'violet','rift',4),false);
});

test('saves keep valid forms and drop everything else',()=>{
  assert.deepEqual(readForms({violet:['moon','moon','rift',3],azure:'x',jade:['gale','decoy','flock']}),
    {violet:['moon'],azure:[],amber:[],jade:['gale','decoy']});
  assert.deepEqual(readSave().forms,{violet:[],azure:[],amber:[],jade:[]});
});

test('a level in mid battle fills the second slot at once',()=>{
  const b=field('violet','moon',3);
  assert.equal(b.mastery.list.length,1);
  b.save.xp.violet=required(4);b.heroProfile={...b.heroProfile,level:4};
  assert.equal(b.mastery.refit().id,'echo');
});

test('every form answers its own button',()=>{
  const cases={
    echo:[{dodge:true,x:1},'echo'],rift:[{heavy:true},'rift'],flock:[{heavy:true},'flock'],decoy:[{dodge:true,x:1},'decoy'],swallow:[{dodge:true,x:1},'swallow']
  };
  for(const [hero,list] of Object.entries(forms))for(const f of list){
    if(!cases[f.id])continue;
    const b=field(hero,f.id);
    for(let i=0;i<6;i++)foe(b,1+i*.7,(i%2)*.4);
    const before=b.enemies.reduce((n,e)=>n+e.hp,0);
    const seen=run(b,3.2,cases[f.id][0]);
    assert.ok(seen.some(e=>e.type==='form'&&e.form===cases[f.id][1]),f.id);
    assert.ok(b.enemies.reduce((n,e)=>n+e.hp,0)<before,f.id+' deals damage');
  }
});

test('a rebound needs a blow that was really coming',()=>{
  const calm=field('azure','rebound');foe(calm,1.2,0);
  assert.ok(!run(calm,.3,{dodge:true,x:-1}).some(e=>e.form==='rebound'));
  const b=field('azure','rebound'),e=foe(b,1.2,0);
  Object.assign(e,{action:'telegraph',actionTime:0,telegraph:1});
  assert.ok(run(b,.3,{dodge:true,x:-1}).some(q=>q.form==='rebound'));
  assert.ok(e.hp>0&&e.action==='hit');
});

test('the bastion halves damage only while the hero holds the ground',()=>{
  const b=field('azure','bastion');foe(b,20,0);
  assert.equal(b.mastery.guard,1);
  run(b,1.8);
  assert.equal(b.mastery.guard,.5);
  b.hero.x+=60*8;run(b,.1);
  assert.equal(b.mastery.guard,1);
});

test('embers come home with the heavy and the full moon spends its charge',()=>{
  const b=field('amber','ember'),e=foe(b,1.2,0,{hp:400});
  b._damageEnemy(e,4,'attack');b._damageEnemy(e,4,'attack');
  assert.equal(e.flame,2);
  const hp=e.hp;b.step(1/60,{heavy:true});run(b,1.5);
  assert.equal(e.flame,0);assert.ok(e.hp<hp);
  const m=field('violet','moon'),q=foe(m,1.2,0,{hp:900});
  for(let i=0;i<20;i++)m._damageEnemy(q,1,'attack');
  assert.ok(m.mastery.ready);
  const base=m.heroProfile.heavy.radius;m.step(1/60,{heavy:true});
  assert.ok(m.attack.radius>base*1.5);assert.equal(m.mastery.ready,false);
  assert.equal(m.heroProfile.heavy.radius,base,'the profile itself is untouched');
  m.enemies.length=0;m.hero.hp=50;run(m,1.5);
  assert.equal(m.hero.hp,54);
});

test('forms never touch scripted figures',()=>{
  const b=field('violet','echo');
  for(const more of [{guise:true},{prop:true},{intangible:true},{ai:'external'},{ghost:true}])foe(b,1,0,more);
  b.mastery.burst('echo',{x:0,z:0},5,50);
  assert.ok(b.enemies.every(e=>e.hp===60));
});

test('a paper double draws soldiers away and the hero keeps the mode of every enemy',()=>{
  const b=field('jade','decoy'),e=foe(b,4,3,{speed:120});
  e.cooldown=9;
  run(b,.1,{dodge:true,x:-1});
  const d=b.mastery.decoy,from=distance(point(e),d);
  b.hero.x-=60*9;
  run(b,1);
  assert.ok(distance(point(e),d)<from);assert.equal(e.ai,undefined);
  run(b,2);assert.equal(b.mastery.decoy,null);
});

test('form blows never stop the clock and have their own sound',()=>{
  const b=field('violet','echo');foe(b,.5,0);
  b.drainEvents();b.mastery.burst('echo',{x:0,z:0},3,5);
  const seen=b.drainEvents();
  assert.ok(seen.some(e=>e.type==='hit'&&e.source==='art'));
  assert.ok(!seen.some(e=>e.type==='hitstop'));
  for(const form of ['echo','moon','moonReady','bind','rebound','rift','bastionSet','wildfire','ember','flock','decoySet','decoy'])
    assert.ok(arrange([{type:'form',form,x:0,z:0,radius:2,hits:2}],{hero:b.hero}).cues.length,form);
});

test('the soul lock pins whoever the musou leaves standing',()=>{
  const b=field('violet','bind'),e=foe(b,7,0,{hp:900});
  b.hero.energy=100;b.step(1/60,{special:true});run(b,5);
  assert.ok(e.bound>0);
  e.bound=b.time+1;assert.equal(b.mastery.power(e),2);
  const bare=field('violet','echo'),q=foe(bare,1,0,{hp:5});
  e.hp=5;b.hero.energy=bare.hero.energy=10;
  b._damageEnemy(e,9,'attack');bare._damageEnemy(q,9,'attack');
  assert.ok(b.hero.energy>bare.hero.energy);
});
