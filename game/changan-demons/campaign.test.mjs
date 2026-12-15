import test from 'node:test';
import assert from 'node:assert/strict';
import { regions, readSave } from './regions.js';
import { Battle } from './director.js';
import { chapters, startChapter, restore, completeChapter, fieldReport } from './campaign.js';
import { openingTrip } from './journey.js';
import { checkpoint } from './records.js';
import { briefing, debrief } from './briefing.js';

const open={
  bounds:[-85,85,-55,90],floor:()=>0,visible:()=>true,pass:()=>true,
  move(p,x,z){p.x+=x;p.z+=z}
};
function travel(a,p){
  a.hero.x=640+p.x*60;
  a.hero.y=500+p.z*60;
  a.step(.016,{});
}
function clearWave(a){
  for(const e of a.enemies)a._damageEnemy(e,2000,'special');
  a.step(.016,{});
}
function play(c,save){
  const a=startChapter(c,open,save,true);
  assert.deepEqual(fieldReport(a),c.voices[0]);
  assert.equal(fieldReport(a),null);
  if(c.region.defense){
    assert.equal(a.waveCount,6);
    for(let i=1;i<=a.waveCount;i++){
      assert.equal(a.waveIndex,i);
      clearWave(a);
      if(i<a.waveCount){
        a.time=a.nextWave;
        a.step(.016,{});
        assert.deepEqual(fieldReport(a),i===2?c.voices[1]:i===5?c.voices[2]:null);
      }
    }
  }else{
    assert.equal(a.enemies.length,{market:6,pingkang:7}[c.id]||0);
    if(c.id==='market'||c.id==='pingkang'){
      clearWave(a);
      assert.ok(a.chooseRoute('hold'));
    }
    for(const post of a.posts){
      if(post.taken)continue;
      travel(a,post);
      clearWave(a);
    }
    if(c.id==='zhuque')assert.ok(a.chooseRoute('hold'));
    travel(a,a.throne);
    assert.ok(!a.boss&&a.mission);
    for(let tick=0;a.mission&&tick<2400;tick++){
      const m=a.mission;
      if(!m.active)travel(a,m);
      for(const e of a.enemies)a._damageEnemy(e,2000,'special');
      a.step(.1,{});
    }
    assert.equal(a.orderIndex,a.orders.length);
    travel(a,a.throne);
    assert.equal(a.boss.label,c.region.boss);
    for(const voice of c.voices.slice(1))assert.deepEqual(fieldReport(a),voice);
    assert.equal(fieldReport(a),null);
    clearWave(a);
  }
  assert.equal(a.state,'won');
  assert.equal(a.drainEvents().filter(e=>e.type==='cleared').length,1);
  completeChapter(a);
  return a;
}

test('all seven briefings lead to a playable battle and on to the next report',()=>{
  const save=readSave();
  save.trip=openingTrip();save.trip.seal='capital';save.trip.target=null;
  save.siegeBest=63;
  for(const c of chapters){
    const html=briefing(c,save,false);
    assert.ok(html.includes(c.region.boss)&&html.includes(c.order));
    if(c.index===0){
      assert.match(html,/data-mode="orders"/);
      assert.doesNotMatch(html,/data-film|class="reel"/);
    }else{
      assert.ok(html.includes('data-mode="loading"'));
      for(const action of ['hold','skip','replay'])assert.ok(html.includes('data-film="'+action+'"'));
    }
    assert.ok(html.includes('data-layer="chart"')&&html.includes('data-layer="missions"'));
    assert.ok(html.includes('data-march="'+c.index+'"'));
    assert.equal((html.match(/data-brief="\d+" disabled/g)||[]).length,chapters.length-c.index-1);
    const result=debrief(play(c,save));
    assert.equal(save.story,c.index+1);
    assert.equal(save.trip.seal,c.index===6?null:'capital');
    assert.equal(save.trip.target,c.index===6?'luoyang':null);
    assert.ok(result.includes(c.end));
    assert.ok(c.voices.every(([,line])=>result.includes(line)));
    assert.ok(result.includes(c.index<6?'data-brief="'+(c.index+1)+'"':'長安卷終'));
  }
  assert.equal(save.cleared.length,6);
  assert.equal(save.siegeBest,63);
  play(chapters[0],save);
  assert.equal(save.story,7);
});

test('each first victory frees just that battle, independently of travel and free hunts',()=>{
  const save=readSave();
  save.cleared=regions.map(r=>r.id);
  save.siegeBest=100;
  const leads=['violet','azure','amber','jade','azure','azure','violet'];
  for(const c of chapters){
    const lead=leads[c.index],other=lead==='jade'?'amber':'jade';
    save.hero=other;
    const html=briefing(c,save,false);
    assert.ok(html.includes('data-cast="'+lead+'"')&&!html.includes('data-deploy='));
    const first=startChapter(c,open,save);
    assert.equal(first.heroProfile.id,lead);
    assert.equal(first.change(other),false);
    first.hurtHero(9999);
    completeChapter(first);
    assert.equal(startChapter(c,open,save).fixedHero,lead);
    const xp=save.xp[other];
    play(c,save);
    assert.equal(save.hero,other);
    assert.equal(save.xp[other],xp);
    const loaded=readSave({getItem:()=>JSON.stringify(save)});
    const replay=startChapter(c,open,loaded);
    assert.equal(replay.heroProfile.id,other);
    assert.ok(replay.change(lead));
    assert.ok(briefing(c,loaded,false).includes('data-deploy="'+c.id+'"'));
    assert.doesNotMatch(briefing(c,loaded,true),/data-deploy=/);
  }
});

test('free clears, failed missions and old saves cannot unlock chapters',()=>{
  const load=story=>readSave({getItem:()=>JSON.stringify({story,cleared:['market'],reinforcement:'invalid'})});
  for(const value of [undefined,NaN,-1,1.5,8,'2'])assert.equal(load(value).story,0);
  const save=load(2);
  assert.equal(save.reinforcement,'repair');
  assert.deepEqual(save.cleared,['market']);
  const a=startChapter(chapters[2],open,save);
  a.hurtHero(1000);
  completeChapter(a);
  assert.ok(debrief(a).includes('data-link="retry"'));
  const free=new Battle(regions[0],open,save);
  free.done=true;free.state='won';
  completeChapter(free);
  assert.equal(save.story,2);
});

test('the free hunt secret cannot interrupt the story or be consumed by it',()=>{
  const save=readSave(),c=chapters[0];
  save.relics=regions.filter(r=>r!==c.region).map(r=>r.id);
  const a=startChapter(c,open,save);
  travel(a,a.relic);
  assert.equal(save.relics.length,6);
  assert.ok(!a.secret&&!save.secret);
  const free=new Battle(c.region,open,save);
  free.step(.016,{});
  assert.ok(free.relic);
  travel(free,free.relic);
  assert.ok(free.secret);
});

test('story events activate the reserve and qujiang tides',()=>{
  const road=startChapter(chapters[1],open,readSave());
  travel(road,road.posts[0]);
  assert.equal(road.posts[1].active,false);
  clearWave(road);
  assert.ok(road.posts[1].active&&road.enemies.length);
  const lake=startChapter(chapters[3],open,readSave());
  travel(lake,lake.posts[0]);
  lake.time+=1.65;
  lake.step(.016,{});
  assert.equal(lake.hazards.length,1);
});

test('siege orders affect new waves, with no repeat repairs during a pause',()=>{
  const c=chapters[5],save=readSave();
  const repair=startChapter(c,open,save);
  repair.gate=60;
  clearWave(repair);
  repair.step(.016,{});
  assert.equal(repair.gate,75);
  save.reinforcement='intercept';
  const a=startChapter(c,open,save);
  a.gate=60;
  for(let i=0;i<a.waveCount;i++){
    for(const e of a.enemies)assert.equal(e.hp,e.maxHp*(e.role==='boss'?1:.75));
    if(i===a.waveCount-1)break;
    clearWave(a);
    a.time=a.nextWave;
    a.step(.016,{});
    assert.equal(a.gate,60);
  }
  assert.ok(a.boss);
  const review=briefing(c,save,true);
  assert.ok(review.includes('data-mode="orders"')&&!review.includes('data-film="replay"'));
  assert.ok(review.includes('返回戰場')&&!review.includes('data-march'));
  assert.equal((review.match(/data-aid="\w+" aria-pressed="\w+" disabled/g)||[]).length,2);
});

test('market choices are exclusive and alter the boss fight after a reload',()=>{
  for(const kind of ['hold','hunt']){
    const s=readSave(),c=chapters[0],a=startChapter(c,open,s,true);
    a.step(.03,{attack:true});
    assert.equal(a.enemies.length,6);
    assert.equal(a.chooseRoute(kind),false);
    travel(a,a.mission);
    assert.ok(a.choosing);
    const before=JSON.stringify([a.time,a.hero,a.enemies]);
    for(let i=0;i<100;i++)a.step(.1,{attack:true});
    assert.equal(JSON.stringify([a.time,a.hero,a.enemies]),before);
    assert.equal(a.chooseRoute('invalid'),false);
    assert.ok(a.chooseRoute(kind));
    assert.equal(a.chooseRoute(kind),false);
    assert.equal(a.support,kind);
    assert.equal(a.choosing,false);
    if(kind==='hold'){
      for(let wave=1;wave<=3;wave++){
        assert.equal(a.mission.wave,wave);
        clearWave(a);
      }
    }else{
      const runner=a.mission.captain,y=runner.y;
      a.step(.05,{});
      assert.ok(runner.y<y);
      a._damageEnemy(runner,12,'heavy');
      a.step(.05,{});
      assert.notEqual(runner.ai,'external');
      a._damageEnemy(runner,2000,'special');
      a.step(.05,{});
      assert.ok(a.enemies.length>0);
    }
    assert.equal(a.mission,null);
    checkpoint(a);
    const save=readSave({getItem:()=>JSON.stringify(s)});
    const b=startChapter(c,open,save,true);
    restore(b,save.checkpoint);
    assert.equal(b.mission,null);
    travel(b,b.throne);
    b.time+=4;b.step(.02,{});
    assert.equal(b.allies.length,kind==='hold'?2:0);
    assert.equal(b.hazards.length,kind==='hold'?6:0);
    clearWave(b);
    completeChapter(b);
    assert.equal(save.story,1);
    assert.equal(save.checkpoint,null);
    assert.match(debrief(b),kind==='hold'?/金吾衛扶起車夫/:/墨跡還沒乾/);
    assert.equal(startChapter(c,open,save).mission.kind,'opening');
  }
});

test('neglecting the cart loses the battle and a fleeing courier can call reinforcements',()=>{
  const a=startChapter(chapters[0],open,readSave());
  travel(a,a.mission);
  a.chooseRoute('hold');
  travel(a,{x:0,z:40});
  for(let i=0;i<700&&a.state==='play';i++)a.step(.05,{});
  assert.equal(a.mission.progress,0);
  assert.equal(a.state,'dead');
  assert.equal(a.save.story,0);
  const b=startChapter(chapters[0],open,readSave());
  travel(b,b.mission);
  b.chooseRoute('hunt');
  const before=b.enemies.length;
  travel(b,{x:0,z:40});
  for(let i=0;i<170;i++)b.step(.05,{});
  assert.equal(b.enemies.length,before+10);
  assert.notEqual(b.mission.captain.ai,'external');
});

test('avenue decisions pause on the second flag, retain each checkpoint and change the final battle',()=>{
  for(const kind of ['hunt','hold']){
    const c=chapters[1],save=readSave();
    save.story=1;
    let a=startChapter(c,open,save,true);
    function reload(){
      checkpoint(a);
      const loaded=readSave({getItem:()=>JSON.stringify(a.save)});
      a=startChapter(c,open,loaded,true);
      restore(a,loaded.checkpoint);
    }
    assert.equal(a.chooseRoute(kind),false);
    for(const post of a.posts){travel(a,post);clearWave(a)}
    assert.equal(a.choosing,true);
    reload();
    const t=a.time;
    a.step(.1,{attack:true});
    assert.equal(a.time,t);
    assert.ok(a.chooseRoute(kind));
    assert.equal(a.chooseRoute(kind),false);
    reload();
    assert.equal(a.support,kind);
    assert.equal(a.choosing,false);
    if(kind==='hunt'){
      const e=a.mission.captain,x=e.x;
      a.step(.05,{});
      assert.ok(e.x>x);
      a._damageEnemy(e,15,'heavy');
      a.step(.05,{});
      assert.notEqual(e.ai,'external');
      clearWave(a);
    }else{
      assert.equal(a.mission.label,'北車守軍');
      travel(a,a.mission);
      assert.equal(a.mission.captain.label,'縛魂校尉');
      clearWave(a);
    }
    reload();
    assert.equal(a.orderIndex,2);
    assert.equal(a.mission.label,kind==='hunt'?'焚冊火印':'南車守軍');
    a.time+=2.1;a.step(.01,{});
    assert.equal(a.hazards.filter(h=>h.flame).length,3);
    travel(a,a.mission);
    if(kind==='hold')clearWave(a);
    assert.equal(a.mission,null);
    reload();
    travel(a,a.throne);
    a.time+=4;a.step(.02,{});
    assert.equal(a.boss.armor,kind==='hold');
    assert.equal(a.hazards.filter(h=>h.flame).length,kind==='hold'?1:3);
    clearWave(a);completeChapter(a);
    assert.equal(a.save.story,2);
    assert.match(debrief(a),kind==='hunt'?/火印一裂/:/獲救的老卒/);
  }
});

function courtyard(kind){
  const save=readSave();save.story=2;
  const a=startChapter(chapters[2],open,save,true);
  travel(a,a.mission);
  assert.ok(a.choosing);
  if(kind)assert.ok(a.chooseRoute(kind));
  return a;
}
function reopen(a){
  checkpoint(a);
  const save=readSave({getItem:()=>JSON.stringify(a.save)});
  const b=startChapter(chapters[2],open,save,true);
  restore(b,save.checkpoint);
  return b;
}
function accuse(a,truth){
  for(let i=0;i<80&&!a.guises.length;i++)a.step(.05,{});
  a.time=a.steady;a.step(.016,{});
  a._damageEnemy(a.guises.find(e=>e.truth===truth),20,'special');
  a.hero.invulnerable=9;
  a.step(.016,{});
}

test('only the apparition with a shadow reveals the fox, and a wrong guess draws an ambush',()=>{
  let a=reopen(courtyard());
  assert.ok(a.choosing);
  a.chooseRoute('hunt');
  for(const [stage,count] of [[1,3],[2,4]]){
    assert.equal(a.orderIndex,stage);
    for(let i=0;i<80&&!a.guises.length;i++)a.step(.05,{});
    assert.equal(a.guises.length,count);
    assert.equal(a.guises.filter(e=>e.truth).length,1);
    assert.deepEqual(a.objective().mark,'辨');
    const kills=a.kills,xp=a.earned,n=a.enemies.length;
    accuse(a,false);
    assert.equal(a.mission.captain,undefined);
    assert.equal(a.enemies.length,n-count+3);
    assert.deepEqual([a.kills,a.earned],[kills,xp]);
    accuse(a,true);
    assert.equal(a.mission.captain.label,'狐影使');
    assert.equal(a.enemies.filter(e=>e.guise).length,0);
    a._damageEnemy(a.mission.captain,2000,'special');
    a.step(.016,{});
    a=reopen(a);
  }
  assert.equal(a.orderIndex,3);
  travel(a,a.throne);
  a.boss.hp=a.boss.maxHp*.4;
  a.step(.016,{});
  assert.ok(!a.boss.rage);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,3);
  assert.match(debrief(a),/繩結打反了/);
});

test('one swing over several apparitions always favours the true one',()=>{
  const a=courtyard('hunt');
  for(let i=0;i<80&&!a.guises.length;i++)a.step(.05,{});
  a.time=a.steady;a.step(.016,{});
  const all=a.guises.slice();
  for(const e of [...all.filter(e=>!e.truth),...all.filter(e=>e.truth),...all.filter(e=>!e.truth)])a._damageEnemy(e,9,'special');
  a.step(.016,{});
  assert.ok(a.mission.captain?.truth);
});

test('a dropped qin loses a string, keeps the count on reload and spends it on the boss',()=>{
  let a=courtyard('hold');
  assert.equal(a.qin.carried,false);
  a.hurtHero(1);
  assert.equal(a.strings,7);
  travel(a,a.mission);
  assert.equal(a.orderIndex,2);
  for(let left=6;left>=5;left--){
    a.enemies.length=0;a.hero.invulnerable=0;
    a.hurtHero(1);
    assert.equal(a.strings,left);
    assert.equal(a.qin.carried,false);
    a.hero.invulnerable=0;a.hurtHero(1);
    assert.equal(a.strings,left);
    travel(a,a.mission);
    assert.equal(a.qin.carried,false);
    a.time+=1;travel(a,a.mission);
    assert.equal(a.qin.carried,true);
  }
  a=reopen(a);
  assert.deepEqual([a.orderIndex,a.strings,a.qin.carried],[2,5,true]);
  for(let i=0;i<3;i++){
    a.enemies.length=0;
    a.squad(a.mission,1);
    travel(a,a.mission);
    assert.ok(a.enemies[0].staggerUntil>a.time+2);
  }
  assert.equal(a.orderIndex,3);
  a=reopen(a);
  travel(a,a.throne);
  for(let left=4;left>=0;left--){
    a.boss.cast=0;a.hero.invulnerable=9;
    a.step(.016,{});
    assert.equal(a.notes,left);
    assert.equal(a.hazards.length,0);
    assert.ok(a.boss.staggerUntil>a.time+1);
  }
  a.boss.cast=0;a.step(.016,{});
  assert.equal(a.hazards.length,2);
  assert.equal(reopen(a).strings,5);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,3);
  assert.match(debrief(a),/總彈錯/);
});

test('seven dropped strings lose the battle without advancing the story',()=>{
  const a=courtyard('hold');
  travel(a,a.mission);
  for(let i=0;i<7;i++){
    a.enemies.length=0;a.hero.hp=a.hero.maxHp;a.hero.invulnerable=0;
    a.hurtHero(1);
    if(a.state!=='play')break;
    a.time+=1;travel(a,a.mission);
  }
  assert.equal(a.strings,0);
  assert.equal(a.state,'dead');
  assert.equal(a.save.story,2);
  assert.match(debrief(a),/七弦全斷/);
});

test('pingkang checkpoints from the four-order version resume without losing ground',()=>{
  for(const support of ['hold','hunt'])for(let index=0;index<=4;index++){
    const save=readSave({getItem:()=>JSON.stringify({story:2,checkpoint:{id:'pingkang',flags:[true,true],index,support:index?support:null}})});
    const a=startChapter(chapters[2],open,save,true);
    restore(a,save.checkpoint);
    assert.equal(a.orderIndex,Math.min(index,3));
    assert.equal(a.strings,7);
    if(index>=3){travel(a,a.throne);assert.ok(a.boss)}
    else assert.ok(a.mission);
  }
  const load=strings=>readSave({getItem:()=>JSON.stringify({story:2,checkpoint:{id:'pingkang',flags:[true,true],index:2,support:'hold',strings}})}).checkpoint.strings;
  assert.equal(load(3),3);
  for(const bad of [0,8,2.5,'4'])assert.equal(load(bad),undefined);
});

test('the first Pingkang victory pays its lead once',()=>{
  const save=readSave();save.story=2;
  const won=()=>{const a=startChapter(chapters[2],open,save,true);a.done=true;a.state='won';completeChapter(a);return a.earned};
  assert.equal(won(),480);
  assert.equal(save.xp.amber,480);
  assert.equal(won(),0);
  assert.equal(save.xp.amber,480);
});
