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
// The market opening runs through two waves and the shadow's call before the decision.
function hearCall(a){
  clearWave(a);
  assert.equal(a.beat,1);
  assert.ok(a.enemies.length>30);
  assert.equal(a.choosing,false);
  a.time+=6;a.step(.016,{});
  assert.equal(a.hero.energy,100);
  clearWave(a);
  assert.equal(a.beat,2);
  a.time+=9;a.step(.016,{});
  assert.equal(a.choosing,true);
}
function play(c,save){
  const a=startChapter(c,open,save,true);
  if(c.id!=='market')assert.deepEqual(fieldReport(a),c.voices[0]);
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
    assert.equal(a.enemies.length,Math.round(({market:6,pingkang:7,qujiang:8,daming:8,hanyuan:8}[c.id]||0)*a.horde));
    if(['market','pingkang','qujiang','daming','hanyuan'].includes(c.id)){
      if(c.id==='market'){
        hearCall(a);
        assert.deepEqual(fieldReport(a),['影兵','阿姊。']);
        assert.deepEqual(fieldReport(a),c.voices[0]);
      }else{clearWave(a);assert.equal(a.choosing,false);a.time+=1.2;a.step(.016,{})}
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
      if(a.light){a.hero.invulnerable=9;travel(a,a.light)}
      else if(a.lost?.length){a.hero.invulnerable=9;travel(a,a.lost.find(s=>s.state==='wait')||m)}
      else if(!m.active||a.company)travel(a,m);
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
    const won=play(c,save);
    assert.equal(save.hero,other);
    assert.ok(won.shared>0);
    assert.equal(save.xp[other]-xp,Math.floor(won.earned/2));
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

test('the first avenue flag brings out the reserve',()=>{
  const road=startChapter(chapters[1],open,readSave());
  travel(road,road.posts[0]);
  assert.equal(road.posts[1].active,false);
  clearWave(road);
  assert.ok(road.posts[1].active&&road.enemies.length);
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
    assert.equal(a.enemies.length,11);
    assert.equal(a.chooseRoute(kind),false);
    travel(a,a.mission);
    assert.equal(a.choosing,false);
    hearCall(a);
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
  hearCall(a);
  a.chooseRoute('hold');
  travel(a,{x:0,z:40});
  for(let i=0;i<1400&&a.state==='play';i++)a.step(.05,{});
  assert.equal(a.mission.progress,0);
  assert.equal(a.state,'dead');
  assert.equal(a.save.story,0);
  const b=startChapter(chapters[0],open,readSave());
  hearCall(b);
  b.chooseRoute('hunt');
  const before=b.enemies.length;
  b.hero.invulnerable=99;
  travel(b,{x:0,z:40});
  for(let i=0;i<260;i++)b.step(.05,{});
  assert.equal(b.enemies.length,before+18);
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
  a.routed=()=>true;travel(a,a.mission);
  assert.ok(a.choosing);
  if(kind)assert.ok(a.chooseRoute(kind));
  return a;
}
function reopen(a,c=chapters[2]){
  checkpoint(a);
  const save=readSave({getItem:()=>JSON.stringify(a.save)});
  const b=startChapter(c,open,save,true);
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

test('a redesigned chapter pays its lead once, on the first victory',()=>{
  for(const [index,hero,prize] of [[2,'amber',480],[3,'jade',290],[4,'azure',380],[6,'violet',510]]){
    const save=readSave();save.story=index;
    const won=()=>{const a=startChapter(chapters[index],open,save,true);a.done=true;a.state='won';completeChapter(a);return a.earned};
    assert.equal(won(),prize);
    assert.equal(won(),0);
    assert.equal(save.xp[hero],prize);
  }
});

function lakeside(kind){
  const save=readSave();save.story=3;
  const a=startChapter(chapters[3],open,save,true);
  a.routed=()=>true;travel(a,a.mission);
  assert.ok(a.choosing);
  if(kind)assert.ok(a.chooseRoute(kind));
  return a;
}

test('four callers fill one roll, slow down as they fall and leave the dragon alone',()=>{
  let a=reopen(lakeside(),chapters[3]);
  assert.ok(a.choosing);
  a.chooseRoute('hunt');
  assert.equal(a.wards.length,4);
  const rate=()=>{
    const from=a.mission.names;
    a.hero.invulnerable=99;
    for(let i=0;i<200;i++)a.step(.05,{});
    return a.mission.names-from;
  };
  rate();
  const four=rate();
  a._damageEnemy(a.wards[0],2000,'special');a._damageEnemy(a.wards[1],2000,'special');
  a.step(.016,{});
  assert.equal(a.mission.progress,2);
  assert.equal(rate(),four/2);
  assert.ok(a.wards.includes(a.mission.captain));
  for(const e of a.wards)a._damageEnemy(e,2000,'special');
  a.step(.016,{});
  a=reopen(a,chapters[3]);
  assert.equal(a.orderIndex,2);
  travel(a,a.throne);
  assert.deepEqual(a.enemies,[a.boss]);
  a.boss.hp=a.boss.maxHp*.4;a.boss.cast=0;a.hero.invulnerable=9;
  a.step(.016,{});
  assert.ok(a.boss.rage);
  assert.equal(a.enemies.length,1);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,4);
  assert.match(debrief(a),/名冊是空白的/);
});

test('an ignored roll call loses the battle',()=>{
  const a=lakeside('hunt');
  a.hero.hp=a.hero.maxHp=1e6;
  for(let i=0;i<4000&&a.state==='play';i++)a.step(.05,{});
  assert.equal(a.mission.names,100);
  assert.equal(a.state,'dead');
  assert.equal(a.save.story,3);
  assert.match(debrief(a),/名冊點滿了/);
});

test('the tide returns only the soldiers it touches, and the rescued turn it on the dragon',()=>{
  let a=lakeside('hold');
  const calm=()=>{a.enemies.length=0;a.nextPack=1e9;a.hero.invulnerable=9};
  const [one,two]=a.lost;
  calm();travel(a,one);
  assert.equal(one.state,'follow');
  const land=()=>{a.tide.landed=false;a.tide.start=a.time-2.34;calm();a.step(.05,{})};
  land();
  assert.equal(one.state,'wait');
  assert.deepEqual([one.x,one.z],[one.origin.x,one.origin.z]);
  a.tide.level=0;a.tide.start=a.time+99;
  calm();travel(a,one);
  travel(a,{x:one.x,z:one.z+12});
  for(let i=0;i<120;i++){calm();travel(a,{x:one.origin.x,z:one.origin.z+6+i*.1})}
  assert.ok(!a.wet(one));
  land();
  assert.equal(one.state,'follow');
  assert.equal(two.state,'wait');
  a.hero.invulnerable=0;a.hero.hp=50;
  travel(a,two);a.hero.invulnerable=0;
  a.tide.landed=false;a.tide.start=a.time-2.34;a.step(.05,{});
  assert.equal(a.hero.hp,41);
  a=reopen(a,chapters[3]);
  assert.deepEqual([a.orderIndex,a.support,a.lost.length],[1,'hold',5]);
  for(const s of a.lost){
    a.tide.level=0;a.tide.start=a.time+99;
    calm();travel(a,s);
    for(let i=0;i<900&&s.state!=='home';i++){calm();travel(a,a.mission||a.throne)}
  }
  assert.equal(a.orderIndex,2);
  a=reopen(a,chapters[3]);
  travel(a,a.throne);
  const hit=(at,hp)=>{
    const q={x:(a.boss.x-640)/60,z:(a.boss.y-500)/60};
    a.boss.cast=1e9;a.hero.invulnerable=9;
    a.hazards=[{x:q.x+at,z:q.z,radius:4.2,until:a.time,owner:a.boss}];
    const before=a.boss.hp;a.step(.016,{});
    assert.equal(before-a.boss.hp,hp);
  };
  hit(20,0);hit(1,16);
  assert.ok(a.boss.staggerUntil>a.time+1.5);
  a.boss.hp=5;hit(1,4);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,4);
  assert.match(debrief(a),/第三條巷子/);
});

test('qujiang checkpoints from the four-order version resume without losing ground',()=>{
  for(const support of ['hold','hunt'])for(let index=0;index<=4;index++){
    const save=readSave({getItem:()=>JSON.stringify({story:3,checkpoint:{id:'qujiang',flags:[true,true],index,support:index?support:null}})});
    const a=startChapter(chapters[3],open,save,true);
    restore(a,save.checkpoint);
    assert.equal(a.orderIndex,Math.min(index,2));
    if(index>=2){travel(a,a.throne);assert.ok(a.boss)}
    else assert.ok(a.mission);
  }
});

function gateway(kind){
  const save=readSave();save.story=4;
  const a=startChapter(chapters[4],open,save,true);
  a.routed=()=>true;travel(a,a.mission);
  assert.ok(a.choosing);
  if(kind)assert.ok(a.chooseRoute(kind));
  return a;
}
const place=(a,x,z)=>{a.hero.x=640+60*x;a.hero.y=500+60*z};

test('the shield wall turns every frontal blow, opens from behind and falls with its drum',()=>{
  let a=reopen(gateway(),chapters[4]);
  assert.ok(a.choosing);
  a.chooseRoute('hunt');
  for(let n=0;n<3;n++){
    a.hero.invulnerable=9;
    const w=a.wall,[drummer]=a.wards,man=w.men.find(e=>e.file===0);
    assert.equal(a.mission.captain,drummer);
    const p={x:(man.x-640)/60,z:(man.y-500)/60},c=Math.cos(man.facing),s=Math.sin(man.facing);
    place(a,p.x+1.5*c,p.z+1.5*s);
    for(const hit of ['attack','heavy','special'])a._damageEnemy(man,50,hit);
    assert.equal(man.hp,14);
    place(a,p.x-1.5*c,p.z-1.5*s);
    a._damageEnemy(man,50,'attack');
    assert.equal(man.hp,0);
    a._damageEnemy(drummer,2000,'special');
    a.step(.016,{});
    assert.ok(w.men.filter(e=>e.hp).every(e=>!e.wall&&!e.ai&&e.staggerUntil>a.time));
    for(const e of w.men)if(e.hp)a._damageEnemy(e,2000,'special');
  }
  assert.equal(a.orderIndex,2);
  assert.equal(a.drum,null);
  a=reopen(a,chapters[4]);
  travel(a,a.throne);
  const before=a.enemies.length;
  assert.ok(before>1);
  a.hero.invulnerable=9;a.boss.cast=0;
  a.step(.016,{});
  assert.equal(a.enemies.length,before);
  assert.ok(a.boss.staggerUntil>a.time+1.5);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,5);
  assert.match(debrief(a),/卯時開門/);
});

test('the wall is slow to turn and stays close to the drum it guards',()=>{
  const a=gateway('hunt'),w=a.wall,d=a.drum,from=w.facing;
  place(a,d.x-12*Math.cos(from),d.z-12*Math.sin(from));
  for(let i=0;i<20;i++){a.hero.invulnerable=9;a.step(.05,{})}
  const turned=Math.abs(Math.atan2(Math.sin(w.facing-from),Math.cos(w.facing-from)));
  assert.ok(turned>.25&&turned<.35);
  place(a,d.x+30,d.z);
  for(let i=0;i<600;i++){a.hero.invulnerable=9;a.hero.hp=a.hero.maxHp;a.step(.05,{});assert.ok(Math.hypot(w.x-d.x,w.z-d.z)<9.1)}
});

test('raising the token needs a still sword, slips when struck and turns reinforcements',()=>{
  let a=gateway('hold');
  const still=()=>{for(const e of a.enemies)e.ai='external';a.hero.invulnerable=0};
  for(let n=0;n<3;n++){
    const m=a.mission,count=a.enemies.length;
    assert.equal(m.done,n);
    still();place(a,m.x,m.z);
    for(let i=0;i<40;i++)a.step(.05,{});
    assert.ok(m.progress>1.8);
    assert.ok(a.token);
    const held=m.progress;
    a.step(.05,{attack:true});a.step(.05,{});
    assert.ok(m.progress-held<.06);
    assert.equal(a.token,false);
    a.hero.invulnerable=0;
    const now=m.progress;
    a._hurtHero({damage:5});
    assert.ok(Math.abs(now-m.progress-1.5)<.001);
    place(a,m.x+8,m.z);
    const out=m.progress;a.step(.05,{});
    assert.equal(m.progress,out);
    place(a,m.x,m.z);
    for(let i=0;i<300&&a.mission===m&&m.done===n;i++){for(const e of a.enemies)e.ai='external';a.step(.05,{})}
    assert.ok(a.enemies.length<count+9);
    if(a.mission)assert.equal(a.allies.length,n+1);
  }
  assert.equal(a.orderIndex,2);
  a=reopen(a,chapters[4]);
  travel(a,a.throne);
  const before=a.enemies.length;
  a.hero.invulnerable=9;a.boss.cast=0;
  a.step(.016,{});
  assert.equal(a.enemies.length,before);
  assert.equal(a.allies.length,2);
  for(let i=0;i<4;i++){a.boss.cast=0;a.hero.invulnerable=9;a.step(.016,{})}
  assert.equal(a.allies.length,4);
  clearWave(a);completeChapter(a);
  assert.match(debrief(a),/可以回家了嗎/);
});

test('danfeng gate checkpoints from the four-order version still open',()=>{
  for(const support of ['hold','hunt'])for(let index=0;index<=4;index++){
    const save=readSave({getItem:()=>JSON.stringify({story:4,checkpoint:{id:'daming',flags:[true,true],index,support:index?support:null}})});
    const a=startChapter(chapters[4],open,save,true);
    restore(a,save.checkpoint);
    assert.equal(a.orderIndex,Math.min(index,2));
    if(index>=2){travel(a,a.throne);assert.ok(a.boss)}
    else assert.ok(a.mission);
  }
});

function hall(kind){
  const save=readSave();save.story=6;
  const a=startChapter(chapters[6],open,save,true);
  a.routed=()=>true;travel(a,a.mission);
  assert.ok(a.choosing);
  if(kind)assert.ok(a.chooseRoute(kind));
  return a;
}

test('only lightning drawn onto a stone can crack it, once for each volley',()=>{
  let a=reopen(hall(),chapters[6]);
  assert.ok(a.choosing);
  a.chooseRoute('hunt');
  assert.equal(a.steles.length,3);
  for(let n=0;n<3;n++){
    const s=a.stele;
    assert.equal(a.mission.progress,n);
    const quiet=()=>{a.hero.invulnerable=9;a.hero.hp=a.hero.maxHp;for(const e of a.enemies)e.ai='external'};
    // Out of reach the bolts fall wide.
    a.hazards.length=0;a.nextBolt=0;
    place(a,s.x+9,s.z);quiet();
    for(let i=0;i<40;i++){place(a,s.x+9,s.z);quiet();a.step(.05,{})}
    assert.equal(s.cracks,0);
    for(let hit=1;hit<=3;hit++){
      a.hazards.length=0;a.nextBolt=0;
      place(a,s.x+1.5,s.z);quiet();a.step(.05,{});
      assert.equal(a.hazards.length,3);
      a.nextBolt=Infinity;
      for(let i=0;i<40;i++){quiet();a.step(.05,{})}
      assert.equal(s.cracks,hit);
    }
  }
  assert.ok(a.kills>0);
  assert.equal(a.orderIndex,2);
  a=reopen(a,chapters[6]);
  travel(a,a.throne);
  assert.ok(Math.abs(a.boss.hp/a.boss.maxHp-.6)<.01);
  a.hero.invulnerable=9;a.hazards.length=0;a.boss.cast=0;
  a.step(.016,{});
  assert.equal(a.hazards.length,1);
  a.hero.hp=20;a.boss.hp=Math.floor(a.boss.maxHp*.5);
  a.step(.016,{});
  assert.ok(a.boss.rage);
  assert.equal(a.hero.hp,75);
  assert.equal(a.allies.length,1);
  a.hero.hp=20;a.step(.016,{});
  assert.equal(a.hero.hp,20);
  clearWave(a);completeChapter(a);
  assert.equal(a.save.story,7);
  assert.match(debrief(a),/最後一鉤/);
});

test('names are read only in the light, which moves on and slows the shadows inside it',()=>{
  let a=hall('hold');
  const first=a.light,quiet=()=>{a.hero.invulnerable=9;for(const e of a.enemies)e.ai='external'};
  place(a,first.x+9,first.z);
  for(let i=0;i<60;i++){quiet();a.step(.05,{})}
  assert.equal(a.mission.progress,0);
  place(a,first.x,first.z);
  for(let i=0;i<50;i++){quiet();a.step(.05,{})}
  assert.equal(a.mission.progress,1);
  assert.equal(a.lost.filter(s=>s.state==='home').length,1);
  for(let i=0;i<60;i++){quiet();a.step(.05,{})}
  assert.notEqual(a.light,first);
  assert.ok(Math.hypot(a.light.x-first.x,a.light.z-first.z)>10);
  for(let i=0;i<3000&&a.mission;i++){quiet();place(a,a.light.x,a.light.z);a.step(.05,{})}
  assert.equal(a.orderIndex,2);
  assert.equal(a.light,null);
  a=reopen(a,chapters[6]);
  travel(a,a.throne);
  const boss=a.boss;
  quiet();a.dawn=0;a.step(.016,{});
  assert.ok(a.light);
  const before=boss.hp;
  boss.x=640+a.light.x*60;boss.y=500+a.light.z*60;
  quiet();delete boss.ai;a.step(.016,{});
  assert.equal(before-boss.hp,32);
  assert.ok(boss.staggerUntil>a.time+2);
  assert.equal(a.light,null);
  clearWave(a);completeChapter(a);
  assert.match(debrief(a),/應了一聲/);
});

test('hanyuan checkpoints from the five-order version still open',()=>{
  for(const support of ['hold','hunt'])for(let index=0;index<=5;index++){
    const save=readSave({getItem:()=>JSON.stringify({story:6,checkpoint:{id:'hanyuan',flags:[true,index>0],index,support:index?support:null}})});
    const a=startChapter(chapters[6],open,save,true);
    restore(a,save.checkpoint);
    assert.equal(a.orderIndex,Math.min(index,2));
    if(index>=2){travel(a,a.throne);assert.ok(a.boss)}
    else assert.ok(a.mission);
  }
});

test('a decision waits for the field to be won, then for the dust to settle',()=>{
  const save=readSave();save.story=4;
  const a=startChapter(chapters[4],open,save,true),n=a.enemies.length;
  a.hero.invulnerable=99;
  for(const e of a.enemies.slice(0,5))a._damageEnemy(e,2000,'special');
  a.step(.016,{});a.time+=3;a.step(.016,{});
  assert.ok(n>10&&!a.choosing);
  clearWave(a);
  assert.equal(a.choosing,false);
  a.time+=1.2;a.step(.016,{});
  assert.ok(a.choosing);
});
