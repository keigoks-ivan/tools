import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from './director.js';
import { regions, readSave } from './regions.js';
import { Ambush, roadside } from './ambush.js';
import { Liangzhou, caravan } from './liangzhou.js';
import { Dunhuang, grotto } from './dunhuang.js';
import { Taiyuan, muster } from './taiyuan.js';
import { assignment } from './operations.js';
import { Luoyang, mandate } from './luoyang.js';
import { links, depart, other, roads, cities } from './journey.js';
import { chapters, restore, startChapter } from './campaign.js';
import { record, loadRecord, checkpoint, hasProgress, records, resumeProfile } from './records.js';
import { profile, earn, cap, required } from './growth.js';
import { roster } from './roster.js';

const world={bounds:[-65,65,-120,190],floor:()=>0,pass:()=>true,visible:()=>true,
  move(p,x,z){p.x+=x;p.z+=z}};
const decode=value=>readSave({getItem:()=>JSON.stringify(value)});
function travel(a,p){
  a.hero.x=640+60*p.x;a.hero.y=500+60*p.z;
  a.step(.05,{});
}
function wipe(a){
  for(const e of a.enemies)a._damageEnemy(e,9999,'heavy');
  a.step(.1,{});
}

test('every route can be fought both ways, saved mid-trip and patrolled again',()=>{
  const visited=new Set(['changan']);
  for(const [i,[from,to]] of roads.entries()){
    const save=readSave();
    save.trip.city=from;
    assert.ok(links(from).includes(i));
    assert.equal(other(from,i),to);
    for(const dest of [to,from]){
      depart(save.trip,i,()=>.95);
      save.trip=decode(save).trip;
      const a=new Ambush(roadside(save.trip),world,save,true);
      for(let j=0;j<8&&a.state==='play';j++)wipe(a);
      assert.equal(a.state,'won');
      assert.equal(save.trip.city,dest);
      assert.equal(save.trip.pending,null);
      assert.deepEqual(save.cleared,[]);
      assert.equal(save.story,0);
      assert.ok(a.earned>100);
      visited.add(dest);
    }
    assert.equal(save.trip.won[i],2);
    depart(save.trip,i,()=>0);
    assert.equal(save.trip.city,to);
    depart(save.trip,i,()=>0,true);
    assert.equal(save.trip.pending,i);
  }
  assert.equal(visited.size,Object.keys(cities).length);
});

test('corrupt or legacy save stays playable and manual slots are separate snapshots',()=>{
  const s=decode({story:4,relics:['market'],xp:{jade:-5,amber:1e5},trip:{city:'constructor',pending:8},east:{step:99}});
  assert.equal(s.story,4);
  assert.deepEqual(s.relics,['market']);
  assert.equal(s.trip.city,'changan');assert.equal(s.trip.pending,null);
  assert.equal(s.east.step,0);assert.equal(s.xp.jade,0);assert.equal(s.xp.amber,cap);
  const data=new Map(),storage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)};
  record(storage,1,s);
  s.story=7;s.trip.city='luoyang';
  record(storage,2,s);
  assert.equal(loadRecord(storage,1).save.story,4);
  assert.equal(loadRecord(storage,2).save.trip.city,'luoyang');
  assert.equal(loadRecord(storage,3),undefined);
});

test('kills grant XP once, changing heroes preserves learned attacks and HP ratio',()=>{
  const s=readSave(),a=new Battle(regions[0],world,s);
  a.squad(a.posts[0],1);
  const e=a.enemies[0];
  a._damageEnemy(e,1000,'heavy');a._damageEnemy(e,1000,'heavy');
  assert.equal(s.xp.violet,16);
  earn(a,required(2)-16);
  assert.equal(a.heroProfile.level,2);
  assert.equal(a.hero.maxHp,105);
  assert.equal(a.heroProfile.attack,103);
  a.change('azure');assert.equal(a.heroProfile.level,1);
  a.change('violet');assert.equal(a.heroProfile.level,2);
  earn(a,cap);
  const hp=a.hero.hp;
  a._hurtHero({damage:20});
  assert.ok(hp-a.hero.hp<20);
  assert.equal(profile(decode(s)).level,60);
});

test('all twelve learned branches can be entered through light and heavy input',()=>{
  for(const id of Object.keys(roster)){
    for(const art of profile(decode({hero:id,xp:{[id]:cap}})).arts){
      const s=decode({hero:id,xp:{[id]:cap}}),a=new Battle(regions[0],world,s);
      a.arriving=false;
      for(let n=0;n<art.lights;n++){
        a.step(.016,{attack:true});
        if(n>=roster[id].chain.length)assert.ok(a.attack.clip);
        assert.equal(a.hero.combo,n+1);
        for(let j=0;j<120&&a.attack&&a.hero.actionTime<a.attack.cancel;j++)a.step(.016,{});
      }
      a.step(.016,{heavy:true});
      assert.equal(a.attack?.name,art.name);
      assert.equal(a.attack.charge,art.lights+1);
    }
  }
});

test('story saves restore the selected support and siege wave',()=>{
  const s=readSave(),a=startChapter(chapters[0],world,s,true);
  wipe(a);a.time+=6;a.step(.05,{});wipe(a);a.time+=9;a.step(.05,{});
  assert.ok(a.choosing);
  checkpoint(a);
  const paused=startChapter(chapters[0],world,s,true);
  restore(paused,decode(s).checkpoint);
  assert.ok(paused.choosing);
  paused.chooseRoute('hunt');
  assert.equal(paused.support,'hunt');
  checkpoint(paused);
  const b=startChapter(chapters[0],world,s,true);
  restore(b,decode(s).checkpoint);
  assert.equal(b.support,'hunt');assert.equal(b.mission.kind,'hunt');assert.ok(b.mission.captain);assert.equal(b.choosing,false);
  s.story=1;
  const road=startChapter(chapters[1],world,s,true);
  for(const p of road.posts){travel(road,p);wipe(road)}
  assert.ok(road.choosing);
  road.chooseRoute('hunt');
  wipe(road);
  checkpoint(road);
  const resumed=startChapter(chapters[1],world,s,true);
  restore(resumed,decode(s).checkpoint);
  assert.equal(resumed.support,'hunt');assert.equal(resumed.mission.label,'焚冊火印');
  const siege=startChapter(chapters[5],world,s,true);
  s.story=5;
  wipe(siege);siege.time=siege.nextWave;siege.step(.02,{});
  checkpoint(siege);
  assert.equal(resumeProfile(decode(s)).id,'azure');
  assert.equal(resumeProfile(decode({...s,onRoad:true})).id,s.hero);
  const loaded=startChapter(chapters[5],world,s,true);
  restore(loaded,decode(s).checkpoint);
  assert.equal(loaded.heroProfile.id,'azure');
  assert.equal(loaded.change('violet'),false);
  assert.equal(loaded.waveIndex,2);
  assert.equal(loaded.enemies.length,siege.enemies.length);
});

test('a provincial checkpoint keeps its lead and awards that hero XP until the boss falls',()=>{
  for(const [City,screen,key,id,last] of [[Luoyang,mandate,'east','violet',9],
    [Taiyuan,muster,'north','azure',8],[Liangzhou,caravan,'hexi','amber',8],[Dunhuang,grotto,'sand','jade',8]]){
    const save=decode({story:7,hero:id==='jade'?'violet':'jade',xp:id==='jade'?{violet:cap}:{jade:cap},east:{wins:1},north:{wins:1},hexi:{wins:1},
      [key]:{step:last,support:'hold',wins:0}});
    assert.match(screen(save),/低於建議等級/);
    assert.ok(screen(save).includes('data-cast="'+id+'"'));
    assert.doesNotMatch(screen(save),/data-deploy=/);
    const first=new City(world,save,true);
    assert.equal(first.heroProfile.id,id);
    assert.equal(first.change('jade'),false);
    earn(first,required(2));
    assert.equal(first.heroProfile.level,2);
    assert.equal(first.heroProfile.id,id);
    assert.equal(save.xp[id],required(2));
    const chosen=id==='jade'?'violet':'jade';
    assert.equal(save.hero,chosen);
    assert.equal(new City(world,decode(save),true).fixedHero,id);
    save[key].wins++;
    const replay=new City(world,decode(save),true);
    assert.equal(replay.heroProfile.id,chosen);
    assert.equal(replay.change('amber'),true);
    assert.match(screen(save),/data-deploy=/);
    assert.doesNotMatch(screen(save),/低於建議等級/);
  }
});

const put=(a,x,z)=>{a.hero.x=640+60*x;a.hero.y=500+60*z};
// Walks one act the way a player would, without testing any blow along the way.
function act(b,kind){
  const at=b.act;
  assert.ok(assignment(b));
  b.routed=()=>true;travel(b,{x:b.mission.x,z:b.mission.line-1});
  assert.ok(b.choosing);
  const frozen=b.time;b.step(.1,{attack:true});assert.equal(b.time,frozen);
  assert.equal(b.chooseRoute('other'),false);
  assert.ok(b.chooseRoute(kind));
  assert.equal(b.chooseRoute(kind),false);
  for(let n=0;n<4000&&b.act===at;n++){
    b.hero.invulnerable=9;b.hero.hp=b.hero.maxHp;
    const m=b.mission;
    if(b.company&&m.mark==='簿'){for(const e of b.enemies)e.ai='external';put(b,m.x,m.z)}
    else{
      for(const e of [...b.enemies])b._damageEnemy(e,99999,'special');
      if(b.cart&&!b.cart.safe)put(b,b.cart.x+2,b.cart.z);
    }
    b.step(.05,{});
    if(b.mission)assert.ok(assignment(b));
  }
  assert.equal(b.act,at+1);
}

test('Luoyang plays three acts by either road, resumes each one and awards a single victory',()=>{
  for(const route of [['hunt','hunt','hunt'],['hold','hold','hold']]){
    let b=new Luoyang(world,readSave(),true);
    route.forEach((kind,i)=>{
      act(b,kind);
      assert.equal(b.save.east.step,3*i+3);
      b=new Luoyang(world,decode(b.save),true);
      assert.equal(b.act,i+1);
      assert.deepEqual(b.picks,route.slice(0,i+1));
      assert.equal(b.support,route[0]);
    });
    assert.equal(b.mission,null);
    travel(b,b.throne);
    const bold=route[0]==='hunt';
    assert.equal(b.boss.hp,bold?340:420);
    assert.equal(b.allies.length,bold?0:4);
    assert.equal(b.enemies.length>1,!bold);
    for(const threshold of [280,140]){
      wipe(b);
      assert.equal(b.boss.hp,threshold);
      assert.equal(b.wards.length,bold?1:2);
      b._damageEnemy(b.boss,99999,'heavy');
      assert.equal(b.boss.hp,threshold);
      wipe(b);
      assert.equal(b.wards.length,0);
      b.hazards.length=0;b.boss.cast=Infinity;b.surge=0;b.hero.invulnerable=9;
      b.step(.016,{});
      assert.equal(b.hazards.length>0,bold);
    }
    wipe(b);b.step(.1,{});
    assert.equal(b.save.east.wins,1);assert.equal(b.save.east.step,0);
    assert.deepEqual(b.save.east.picks,[]);
    assert.equal(decode(b.save).trip.target,'taiyuan');
    assert.equal(b.state,'won');assert.equal(b.save.story,0);
  }
});

test('nine-order Luoyang saves reopen the act they were in and damaged choices are dropped',()=>{
  for(let step=1;step<=9;step++)for(const support of ['hold','hunt']){
    const save=decode({east:{step,support,wins:2}}),b=new Luoyang(world,save,true);
    assert.equal(b.act,Math.floor(step/3));
    assert.deepEqual(b.picks,Array(b.act).fill(support));
    assert.equal(save.east.wins,2);
  }
  assert.deepEqual(decode({east:{step:6,support:'hold',picks:['hold','nope']}}).east.picks,[]);
  assert.deepEqual(decode({east:{step:3,support:'hold',picks:['hold','hunt'],saved:2}}).east,{step:3,support:'hold',wins:0,picks:['hold'],saved:0});
  assert.deepEqual(decode({}).east,{step:0,support:null,wins:0,picks:[],saved:0});
});

const begun=(step,kind)=>{
  const b=new Luoyang(world,decode({east:{step,support:'hold'}}),true);
  b.routed=()=>true;travel(b,{x:b.mission.x,z:b.mission.line-1});
  b.enemies.length=0;
  b.chooseRoute(kind);
  return b;
};

test('the false courier can be cut off, and gathers an ambush if he reaches the bridge',()=>{
  let b=begun(0,'hunt'),c=b.mission.captain;
  b._damageEnemy(c,5,'attack');b.step(.016,{});
  assert.equal(c.ai,undefined);
  const few=b.enemies.length;
  b=begun(0,'hunt');c=b.mission.captain;
  for(let i=0;i<600&&c.ai;i++){b.hero.invulnerable=9;b.step(.05,{})}
  assert.ok((c.y-500)/60<43);
  assert.ok(b.enemies.length>few+20);
});

test('the grain cart waits for company, loses cargo to raiders and can be lost',()=>{
  const b=begun(0,'hold'),c=b.cart,start=c.z;
  put(b,c.x+20,c.z);b.enemies.length=0;c.raids.length=0;b.step(.1,{});
  assert.equal(c.z,start);
  put(b,c.x+2,c.z);b.step(.1,{});
  assert.ok(c.z<start);
  b.hero.invulnerable=999;
  for(let i=0;i<5;i++)b.spawn('grunt',640+(c.x+Math.sin(i))*60,500+(c.z+Math.cos(i))*60,{ai:'external',hp:999});
  const held=c.z;
  for(let i=0;i<20;i++)b.step(.1,{});
  assert.equal(c.z,held);
  assert.ok(c.progress<100);c.pull=3;
  for(let i=0;i<900&&b.state==='play';i++){b.hero.invulnerable=9;b.step(.1,{})}
  assert.equal(b.state,'dead');
});

test('one landing may fall, two may not, and the survivors decide how many guards march',()=>{
  let b=begun(3,'hold');
  assert.equal(b.allies.length,4);
  b.quays[0].hp=.01;
  b.spawn('grunt',640+b.quays[0].x*60,500+b.quays[0].z*60,{ai:'external',hp:999});
  b.step(.05,{});
  assert.ok(b.quays[0].lost);
  assert.equal(b.allies.length,2);
  assert.equal(b.state,'play');
  for(let i=0;i<3000&&b.act===1;i++){b.hero.invulnerable=9;for(const e of [...b.enemies])b._damageEnemy(e,99999,'special');b.step(.05,{})}
  assert.equal(decode(b.save).east.saved,1);
  b=begun(3,'hold');
  for(const q of b.quays){q.hp=.01;b.spawn('grunt',640+q.x*60,500+q.z*60,{ai:'external',hp:999})}
  b.step(.05,{});
  assert.equal(b.state,'dead');
});

test('the black-armoured general cannot be cut until all three eyes are broken',()=>{
  const b=begun(6,'hunt'),g=b.warden;
  b._damageEnemy(g,500,'special');
  assert.equal(g.hp,g.maxHp);
  for(const e of [...b.wards]){assert.ok(e.prop);b._damageEnemy(e,999,'attack')}
  b.step(.016,{});
  assert.ok(b.eyes.every(e=>e.down));
  assert.ok(g.staggerUntil>b.time+2);
  b._damageEnemy(g,50,'special');
  assert.ok(g.hp<g.maxHp);
});

// Plays whichever task Taiyuan has set until the act is over.
function muddle(b){
  const at=b.act;
  b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
  assert.ok(b.choosing);
  return kind=>{
    assert.ok(b.chooseRoute(kind));
    for(let n=0;n<5000&&b.act===at&&b.state==='play';n++){
      const m=b.mission;
      b.hero.invulnerable=9;
      if(b.lost?.length){
        const s=b.lost.reduce((a,c)=>Math.hypot(c.x-m.x,c.z-m.z)<Math.hypot(a.x-m.x,a.z-m.z)?c:a);
        b.enemies.length=0;put(b,s.x,s.z);b.hero.action='idle';b.attack=null;
        b.step(.05,{attack:!s.real&&n%2===0});
        continue;
      }
      for(const e of [...b.enemies])b._damageEnemy(e,99999,'special');
      put(b,m.x,m.z);
      b.step(.05,{attack:m.mark==='鼓'&&Math.abs(b.time+.05-m.beat)<.06});
      if(b.mission)assert.ok(assignment(b));
    }
    assert.equal(b.state,'play');
    assert.equal(b.act,at+1);
  };
}

test('Taiyuan plays three acts by either road, then both echoes, then points west',()=>{
  for(const kind of ['hunt','hold']){
    const bold=kind==='hunt';
    let b=new Taiyuan(world,readSave(),true);
    for(let i=0;i<3;i++){
      assert.equal(b.act,i);
      muddle(b)(kind);
      b=new Taiyuan(world,decode(b.save),true);
      assert.deepEqual(b.picks,Array(i+1).fill(kind));
      assert.equal(b.save.north.step,3*i+3);
    }
    assert.equal(b.save.north.saved,bold?0:4);
    travel(b,b.throne);
    assert.equal(b.boss.hp,bold?580:720);
    assert.equal(b.allies.length,bold?0:4);
    assert.equal(b.enemies.length>1,!bold);
    const signs=[];
    for(const hp of [480,240]){
      wipe(b);
      assert.equal(b.boss.hp,hp);
      assert.equal(b.echoes.length,bold?1:2);
      b._damageEnemy(b.boss,99999,'heavy');
      assert.equal(b.boss.hp,hp);
      const real=b.echoes.find(q=>q.name==='石頭');
      signs.push(real.sign);
      if(!bold){
        travel(b,{x:0,z:-70});
        travel(b,b.echoes.find(q=>q!==real));
        assert.equal(b.echoes.length,1);
        assert.ok(b.enemies.length>1);
      }
      travel(b,real);
      assert.equal(b.echoes.length,0);
    }
    assert.notEqual(...signs);
    wipe(b);b.step(.1,{});
    assert.equal(b.state,'won');
    assert.deepEqual(decode(b.save).north,{wins:1,support:null,step:0,picks:[],saved:0});
    assert.equal(b.save.trip.target,'liangzhou');
  }
  for(const north of [{step:10,support:'hunt'},{step:2,support:'bad'},{}]){
    assert.deepEqual(decode({north}).north,{wins:0,support:null,step:0,picks:[],saved:0});
  }
});

test('eight-order saves from Taiyuan reopen the same stretch, and a finished list goes to the lord',()=>{
  for(let step=1;step<=8;step++)for(const support of ['hold','hunt']){
    const b=new Taiyuan(world,decode({north:{step,support,wins:1}}),true);
    assert.equal(b.act,step===8?3:Math.floor(step/3));
    assert.deepEqual(b.picks,Array(b.act).fill(support));
    assert.equal(b.save.north.wins,1);
    assert.match(muster(b.save),/戰段/);
  }
});

const camp=(step,kind)=>{
  const b=new Taiyuan(world,decode({north:{step,support:'hold'}}),true);
  b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
  b.enemies.length=0;b.chooseRoute(kind);
  return b;
};

test('a scout left alone lights his beacon and calls the camp out',()=>{
  const b=camp(0,'hunt');
  b._damageEnemy(b.wards[0],5,'attack');b.step(.016,{});
  assert.equal(b.wards[0].ai,undefined);
  put(b,0,140);
  for(let i=0;i<600&&!b.beacons[1].lit;i++){b.hero.invulnerable=9;b.step(.05,{})}
  assert.ok(b.beacons[1].lit);
  assert.ok(!b.beacons[0].lit);
  assert.ok(b.enemies.length>8);
});

test('the drum counts blows on the beat, and wild swinging gets nowhere',()=>{
  const b=camp(0,'hold'),m=b.mission;
  put(b,m.x,m.z);
  for(let i=0;i<400;i++){b.hero.invulnerable=9;b.enemies.length=0;put(b,m.x,m.z);b.step(.05,{attack:i%2===0})}
  assert.ok(m.progress<3);
  for(let i=0;i<60;i++){b.hero.invulnerable=9;b.enemies.length=0;put(b,m.x,m.z);b.step(.05,{attack:Math.abs(b.time+.05-m.beat)<.04})}
  assert.ok(m.combo>=1);
  put(b,0,100);b.step(.05,{});
  assert.equal(m.combo,0);
});

test('the torch dies without a tent and is lit again at a brazier',()=>{
  const b=camp(3,'hunt');
  put(b,0,-30);
  for(let i=0;i<340;i++){b.hero.invulnerable=9;b.enemies.length=0;put(b,0,30);b.step(.05,{})}
  assert.equal(b.torch,0);
  put(b,-21,43);b.step(.05,{});
  assert.equal(b.mission.progress,0);
  put(b,-7.9,51);b.step(.05,{});
  assert.ok(b.torch>0);
  put(b,-21,43);b.step(.05,{});b.step(.05,{});
  assert.equal(b.mission.progress,1);
});

test('trusting a shadow brings an ambush, and a friend who is struck walks away',()=>{
  const b=camp(3,'hold');
  b.enemies.length=0;
  const bad=b.lost.find(s=>!s.real),good=b.lost.find(s=>s.real);
  for(let i=0;i<40&&b.lost.includes(bad);i++){put(b,bad.x,bad.z);b.hero.invulnerable=0;b.step(.05,{})}
  assert.ok(b.enemies.length>=5);
  assert.equal(b.saved,0);
  b.enemies.length=0;put(b,good.x,good.z);b.step(.05,{});b.step(.05,{attack:true});
  assert.ok(!b.lost.includes(good));
  assert.equal(b.saved,0);
});

test('the white masks rise again unless all three fall together',()=>{
  const b=camp(6,'hunt'),[one,two,three]=b.trio;
  b.hero.invulnerable=999;
  b._damageEnemy(one,9999,'special');
  assert.ok(one.down&&one.intangible&&one.hp===1);
  for(let i=0;i<260;i++){b.hero.invulnerable=9;b.step(.05,{})}
  assert.ok(!one.down&&one.hp>1);
  for(const e of [one,two,three])b._damageEnemy(e,9999,'special');
  b.step(.05,{});
  assert.equal(b.act,3);
});

test('riders that reach the colours wear them down until they fall',()=>{
  const b=camp(6,'hold');
  put(b,0,-20);
  for(let i=0;i<3000&&b.state==='play';i++){b.hero.invulnerable=9;for(const e of [...b.enemies])if(!e.rider)b._damageEnemy(e,9999,'special');b.step(.05,{})}
  assert.equal(b.state,'dead');
  assert.equal(b.banner.hp,0);
});

test('a manual save keeps the Liangzhou act, and the guide leads back over the nearer bridge',()=>{
  const save=decode({hexi:{step:3,support:'hold',wins:1},trip:{city:'liangzhou'}});
  const slots=new Map(),storage={getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)};
  record(storage,1,save);
  const restored=loadRecord(storage,1).save;
  assert.deepEqual(restored.hexi,save.hexi);
  assert.match(caravan(restored),/低於建議等級/);
  restored.xp.violet=required(24);
  assert.doesNotMatch(caravan(restored),/低於建議等級/);
  const b=new Liangzhou(world,restored,true);
  assert.equal(b.act,1);
  assert.ok(b.caravans.every(q=>q.z===24));
  put(b,-20,100);
  assert.deepEqual(b.objective(),{x:-20,z:44,label:'沿橋過渠'});
  put(b,9,100);
  assert.deepEqual(b.objective(),{x:20,z:72,label:'東橋橋頭'});
});

const western=(step,kind,support='hold')=>{
  const b=new Liangzhou(world,decode({hexi:{step,support}}),true);
  if(!kind)return b;
  b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
  assert.ok(b.choosing);
  b.enemies.length=0;assert.ok(b.chooseRoute(kind));
  return b;
};

test('Liangzhou plays three acts by either road, then the seals, then points to Dunhuang',()=>{
  for(const kind of ['hunt','hold']){
    const bold=kind==='hunt';
    let b=new Liangzhou(world,decode({north:{step:6,support:'hold'},east:{wins:2}}),true);
    for(let i=0;i<3;i++){
      assert.equal(b.act,i);
      b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
      assert.ok(b.chooseRoute(kind));
      let last=-1;
      for(let n=0;n<6000&&b.act===i&&b.state==='play';n++){
        const m=b.mission;
        b.hero.invulnerable=9;
        for(const e of [...b.enemies])b._damageEnemy(e,99999,'special');
        if(b.train&&!i)put(b,b.train.x,b.train.z);
        else if(b.chimes){
          const c=b.chimes[m.tune[m.walked]];
          if(m.show||last===m.walked)put(b,0,-40);else put(b,c.x,c.z);
          last=m.show?-1:m.walked;
        }else if(b.vats){
          for(const e of b.ghosts)if(e.hp>0){e.x=640+60*m.x;e.y=500+60*m.z}
          put(b,m.x,m.z);
        }else put(b,m.x,m.z);
        b.step(.05,{attack:n%2===0});
        if(b.mission)assert.ok(assignment(b));
      }
      assert.equal(b.act,i+1);
      b=new Liangzhou(world,decode(b.save),true);
      assert.deepEqual(b.picks,Array(i+1).fill(kind));
    }
    assert.equal(b.save.hexi.saved,bold?0:5);
    travel(b,b.throne);
    assert.equal(b.boss.hp,570);
    assert.equal(b.enemies.length>1,!bold);
    for(const [i,hp] of [380,190].entries()){
      travel(b,b.throne);
      wipe(b);
      assert.equal(b.boss.hp,hp);
      assert.equal(b.sequence.length,2+i-bold);
      b._damageEnemy(b.boss,99999,'heavy');
      assert.equal(b.boss.hp,hp);
      for(let n=0;n<4&&b.sequence.length;n++){travel(b,b.throne);travel(b,b.objective())}
      assert.equal(b.sequence.length,0);
      assert.equal(b.boss.staggerUntil>b.time+4,!bold);
    }
    wipe(b);b.step(.1,{});
    assert.equal(b.state,'won');
    assert.deepEqual(decode(b.save).hexi,{wins:1,support:null,step:0,picks:[],saved:0});
    assert.deepEqual([b.save.north.step,b.save.east.wins],[6,2]);
    assert.equal(b.save.trip.target,'dunhuang');
  }
});

test('eight-order saves from Liangzhou reopen the same stretch',()=>{
  for(let step=1;step<=8;step++){
    const b=western(step);
    assert.equal(b.act,step===8?3:Math.floor(step/3));
    assert.match(caravan(b.save),/戰段/);
  }
});

test('hidden thieves are found by their bells and slip away again if left alone',()=>{
  const b=western(0,'hunt'),e=b.thief[0];
  assert.ok(e.hidden&&e.intangible);
  for(let i=0;i<40;i++){b.hero.invulnerable=9;b.step(.05,{})}
  assert.ok(b.ripples.length);
  put(b,(e.x-640)/60,(e.y-500)/60);b.step(.02,{attack:true});
  assert.ok(!e.hidden&&!e.intangible);
  put(b,0,150);
  for(let i=0;i<260;i++){b.hero.invulnerable=9;put(b,0,150);b.step(.05,{})}
  assert.ok(e.hidden&&e.hp>0);
});

test('the medicine train walks alone, halts for raiders and lies down in the wind',()=>{
  const b=western(0,'hold'),c=b.train,start=c.z;
  put(b,0,140);b.step(.1,{});
  assert.ok(c.z<start);
  b.wind.phase='blow';b.wind.until=b.time+3;
  const still=c.z,hp=b.hero.hp,z=b.hero.y;
  b.step(.1,{});
  assert.equal(c.z,still);
  assert.ok(b.hero.hp<hp&&b.hero.y>z);
  put(b,c.x,c.z);const safe=b.hero.hp;b.wind.bite=0;b.step(.1,{});
  assert.equal(b.hero.hp,safe);
  c.progress=.5;c.next=0;
  b.spawn('grunt',640+c.x*60,500+c.z*60,{ai:'external',hp:999});
  b.step(.1,{});
  assert.equal(b.state,'dead');
});

test('voice thieves shrug off every blow until dye lands on them',()=>{
  const b=western(3,'hunt'),e=b.ghosts[0],v=b.vats[0];
  b._damageEnemy(e,500,'special');
  assert.equal(e.hp,e.maxHp);
  e.x=640+60*v.x;e.y=500+60*v.z;
  put(b,v.x,v.z);b.step(.02,{attack:true});
  assert.ok(e.stain>b.time);
  b._damageEnemy(e,20,'special');
  assert.ok(e.hp<e.maxHp);
});

test('fires feed the hero who stands by them and three lost stalls lose the market',()=>{
  const b=western(3,'hold'),q=b.stalls[0];
  q.heat=60;b.hero.energy=0;put(b,q.x,q.z);b.step(.1,{});
  assert.ok(q.heat<60&&b.hero.energy>1);
  put(b,0,60);
  for(let i=0;i<1200&&b.state==='play'&&b.act===1;i++){b.hero.invulnerable=9;b.enemies.length=0;put(b,0,60);b.step(.1,{})}
  assert.equal(b.state,'dead');
});

test('a wrong bell replays the same tune, and medicine saves one life only',()=>{
  let b=western(6,'hold'),m=b.mission,tune=m.tune.slice();
  for(let i=0;i<200&&m.show;i++){b.hero.invulnerable=9;b.enemies.length=0;put(b,0,-40);b.step(.05,{})}
  const wrong=b.chimes[(tune[0]+1)%4];
  put(b,wrong.x,wrong.z);b.step(.05,{});
  assert.ok(m.show);assert.deepEqual(m.tune,tune);assert.equal(m.round,0);
  b=western(9);travel(b,b.throne);
  b.hero.hp=10;b.hero.invulnerable=9;b.step(.02,{});
  assert.ok(b.hero.hp>60);
  b.hero.hp=10;b.step(.02,{});
  assert.ok(b.hero.hp<20);
});

test('later armies press faster and out-levelled heroes hit less without scaling old roads up',()=>{
  const first=startChapter(chapters[0],world,readSave(),true);
  const last=startChapter(chapters[6],world,readSave(),true);
  travel(first,first.mission);
  travel(last,last.posts[0]);
  assert.ok(first.maxAttackersOverride<last.maxAttackersOverride);
  assert.ok(first.enemies[0].telegraphTime>last.enemies[0].telegraphTime);
  assert.ok(first.enemies[0].recover>last.enemies[0].recover);
  const trained=decode({xp:{violet:4400}}),novice=readSave();
  const amounts=[novice,trained].map(save=>{
    const a=new Luoyang(world,save,true);
    const e=a.enemies[0],before=e.hp;
    a._damageEnemy(e,12,'heavy');
    return before-e.hp;
  });
  assert.ok(amounts[0]<amounts[1]);
  const road=[novice,trained].map(save=>{
    depart(save.trip,0,()=>.1);
    const a=new Ambush(roadside(save.trip),world,save,true);
    return [a.enemies[0].hp,a.enemies[0].damage,a.maxAttackersOverride];
  });
  assert.deepEqual(road[0],road[1]);
});

test('cover distinguishes untouched saves from old progress and new hero selections',()=>{
  assert.equal(hasProgress(decode(readSave())),false);
  for(const raw of [{story:1},{xp:{jade:220}},{trip:{pos:{x:0,z:0}}},{started:true},{trip:{pending:0}}])
    assert.equal(hasProgress(decode(raw)),true);
});

test('the previous journey stays separate from manual slots and the cover cannot write them',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const save=decode({story:3,hero:'jade',started:true,onRoad:true,trip:{city:'luoyang',mounted:true}});
  record(storage,1,readSave());
  record(storage,'previous',save);
  assert.deepEqual(loadRecord(storage,'previous').save,save);
  assert.equal(loadRecord(storage,1).save.story,0);
  const cover=records(storage,save,'',true);
  assert.match(cover,/data-read="previous"/);
  assert.doesNotMatch(cover,/data-write/);
  assert.equal(records(storage,save,'').match(/data-write/g).length,3);
});

test('kill rewards taper across swaps while first campaign leads and bosses retain their exemptions',()=>{
  const save=readSave(),a=new Battle(regions[0],world,save);
  for(const [kills,role,amount] of [[40,'grunt',4],[41,'grunt',2],[100,'elite',8],[101,'elite',4],[102,'boss',100]]){
    a.kills=kills;
    const before=a.earned;
    a.rewardKill(role);
    assert.equal(a.earned-before,amount);
  }
  assert.ok(a.change('jade'));
  a.rewardKill('grunt');
  assert.equal(save.xp.jade,1);
  for(const [xp,reward] of [[2925,50],[5525,25]]){
    const trained=decode({xp:{violet:xp}});
    const free=new Battle(regions[0],world,trained);
    free.rewardKill('boss');
    assert.equal(free.earned,reward);
    const first=startChapter(chapters[0],world,trained,true);
    first.rewardKill('boss');
    assert.equal(first.earned,100);
  }
});

test('all 59 promotions have distinct costs and legacy slots retain level and progress exactly once',()=>{
  const legacy=l=>(l-1)*(75+25*l);
  let previous=0;
  const slots=new Map(),storage={getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)};
  for(let level=1;level<60;level++){
    const cost=required(level+1)-required(level);
    assert.ok(cost>previous);
    previous=cost;
    const save=readSave(),a=new Battle(regions[0],world,save);
    earn(a,required(level+1)-1);
    assert.equal(a.heroProfile.level,level);
    assert.equal(a.heroProfile.need,cost);
    earn(a,1);
    assert.equal(a.heroProfile.level,level+1);
    assert.equal(a.heroProfile.exp,0);
    const old={xp:{violet:legacy(level),azure:legacy(level+1)-1,amber:legacy(60),jade:legacy(10)}};
    record(storage,1,old);
    const converted=loadRecord(storage,1).save;
    assert.equal(profile(converted).level,level);
    assert.equal(profile(converted,'azure').level,level);
    assert.equal(profile(converted,'amber').level,60);
    assert.ok(profile(converted,'jade').arts.every(m=>m.unlocked));
    assert.deepEqual(decode(converted).xp,converted.xp);
  }
  assert.equal(profile(decode({xp:{violet:62}})).exp,248);
  assert.equal(required(2),500);
  assert.equal(required(3),1075);
  assert.equal(required(60),cap);
});

test('first city victories teach the other three, and a fixed hero is never held back more than three levels',()=>{
  const save=readSave();save.east.step=9;
  const a=new Luoyang(world,save,true);
  travel(a,a.throne);
  for(let i=0;i<8&&!a.done;i++)wipe(a);
  assert.ok(a.done);
  assert.equal(save.xp.violet,a.earned);
  for(const id of ['azure','amber','jade'])assert.equal(save.xp[id],Math.floor(a.earned/2));
  const again=new Luoyang(world,save,true),before=save.xp.jade;
  again.save.east.step=0;
  assert.equal(again.fixedHero,null);
  const hit=xp=>{
    const b=new Luoyang(world,decode({xpVersion:2,xp:{violet:xp}}),true),e=b.spawn('elite',b.hero.x+60,b.hero.y,{hp:99999});
    b._damageEnemy(e,1000,'special');
    return (99999-e.hp)/b.heroProfile.attack;
  };
  assert.ok(Math.abs(hit(0)-hit(required(9)))<.1);
  assert.ok(hit(required(12))>hit(0)*1.15);
  assert.equal(save.xp.jade,before);
});

const painted=(step,kind,picks)=>{
  const b=new Dunhuang(world,decode({sand:{step,support:'hold',picks}}),true);
  if(!kind)return b;
  b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
  assert.ok(b.choosing);
  b.enemies.length=0;assert.ok(b.chooseRoute(kind));
  return b;
};
const calm=(b,n,dt=.05,input={})=>{for(let i=0;i<n;i++){b.hero.invulnerable=9;b.step(dt,input)}};

test('Dunhuang plays three acts by either road, then the mirrored court, then points to Chengdu',()=>{
  for(const kind of ['hunt','hold']){
    const bold=kind==='hunt';
    let b=new Dunhuang(world,decode({hexi:{step:6,support:'hold'},north:{wins:2}}),true);
    for(let i=0;i<3;i++){
      assert.equal(b.act,i);
      b.routed=()=>true;travel(b,{x:0,z:b.mission.line-1});
      assert.ok(b.chooseRoute(kind));
      for(let n=0;n<9000&&b.act===i&&b.state==='play';n++){
        b.hero.invulnerable=9;
        for(const e of [...b.enemies])if(e.ai!=='external')b._damageEnemy(e,99999,'special');
        const m=b.mission;
        if(b.pen){
          const k=b.ink;
          if(b.pen.mend!==null)b._damageEnemy(b.pen,40,'heavy');
          else if(k.drawn>3&&b.time>b.pen.dry)put(b,k.path[1].x,k.path[1].z);
        }else if(b.mirrors){
          if(m.label!=='洞窟'&&n%12===0){const q=b.mirrors.find(q=>q.x===m.x&&q.z===m.z);if(q){put(b,q.x,q.z);b.step(.05,{attack:true});continue}}
        }else if(b.murals){
          const e=b.gaps.find(e=>e.hue===b.brush?.hue);
          if(e)b._damageEnemy(e,20,'heavy');else put(b,m.x,m.z);
        }else if(b.double){
          const q=b.shafts.find(q=>q.on);
          if(q&&!b.double.dead){const g=b.reflect(q);put(b,g.x,g.z)}
        }else if(b.stroke){
          const s=b.stroke,next=s.path[Math.min(s.path.length-1,s.at+1)];put(b,next.x,next.z);
        }else put(b,m.x,m.z);
        b.step(.05,{});
        if(b.mission)assert.ok(assignment(b));
      }
      assert.equal(b.act,i+1,kind+' act '+i);
      b=new Dunhuang(world,decode(b.save),true);
      assert.deepEqual(b.picks,Array(i+1).fill(kind));
    }
    assert.equal(b.save.sand.saved>=2,!bold);
    travel(b,b.throne);
    assert.ok(b.boss);
    assert.equal(b.allies.length,bold?0:2*b.save.sand.saved);
    for(let i=0;i<2;i++){
      const floor=[860,430][i];
      b._damageEnemy(b.boss,99999,'heavy');b.step(.02,{});
      assert.equal(b.boss.hp,floor);
      b._damageEnemy(b.boss,99999,'heavy');b.step(.02,{});
      assert.equal(b.boss.hp,floor);
      assert.equal(b.images.length,4+i-bold);
      assert.equal(b.images.filter(e=>e.flaw<0).length,1);
      assert.ok(b.boss.hidden);
      calm(b,20);
      b._damageEnemy(b.images.find(e=>e.flaw<0),10,'heavy');b.step(.02,{});
      assert.equal(b.images.length,0);
      assert.ok(!b.boss.hidden);
      assert.equal(b.boss.staggerUntil>b.time+3.5,!bold);
    }
    b.step(.1,{});b._damageEnemy(b.boss,99999,'heavy');b.step(.1,{});
    assert.equal(b.state,'won');
    assert.equal(b.save.sand.wins,1);
    assert.equal(b.save.sand.step,0);
    assert.deepEqual([b.save.hexi.step,b.save.north.wins],[6,2]);
    assert.equal(b.save.trip.target,'chengdu');
  }
});

test('every Dunhuang step reopens its stretch and old saves gain an empty record',()=>{
  for(let step=0;step<=9;step+=3){
    const b=painted(step);
    assert.equal(b.act,step/3);
    assert.match(grotto(b.save),/戰段/);
  }
  const old=decode({story:7,hexi:{wins:1}});
  assert.equal(old.sand.step,0);
  assert.equal(old.sand.wins,0);
  assert.ok(hasProgress(painted(3).save));
});

test('the scribe shrugs off blows until his line is trodden out',()=>{
  const b=painted(0,'hunt');
  calm(b,90);
  b.enemies=b.enemies.filter(e=>e===b.pen);
  const e=b.pen,from=e.hp;
  b._damageEnemy(e,50,'heavy');
  const shielded=from-e.hp;
  const p=b.ink.path[1];put(b,p.x,p.z);b.step(.05,{});
  assert.notEqual(e.mend,null);
  const open=e.hp;b._damageEnemy(e,50,'heavy');
  assert.ok(open-e.hp>2*shielded);
});

test('a blow puts out the flame, and it can be fetched again from a lit lamp',()=>{
  const b=painted(0,'hold');
  const lit=b.lanterns.find(q=>q.lit);
  put(b,lit.x,lit.z);b.step(.05,{});
  assert.ok(b.flame);
  put(b,lit.x+6,lit.z);b.hero.invulnerable=0;b.hurtHero(5);b.step(.05,{});
  assert.ok(!b.flame);
  put(b,lit.x,lit.z);calm(b,30);
  assert.ok(b.flame);
});

test('only the matching colour mends a wall, and it throws the soldiers back',()=>{
  const b=painted(3,'hold');
  calm(b,3);
  const e=b.gaps[0];
  b._damageEnemy(e,20,'attack');
  assert.equal(e.filled,0);
  const pot=b.pots.find(q=>q.hue===e.hue);
  put(b,pot.x,pot.z);b.step(.05,{});
  const foe=b.spawn('grunt',b.hero.x+80,b.hero.y,{hp:60});
  for(let i=0;i<2;i++){calm(b,5);b._damageEnemy(e,20,'attack')}
  assert.equal(b.mission.progress,1);
  assert.equal(foe.hp,0);
});

test('a wrong accusation rains ink on the hero, and the true lady keeps all eight petals',()=>{
  const b=painted(9,null,['hunt','hunt','hunt']);
  travel(b,b.throne);
  b._damageEnemy(b.boss,99999,'heavy');b.step(.02,{});calm(b,20);
  const n=b.images.length,rain=b.hazards.length;
  b._damageEnemy(b.images.find(e=>e.flaw>=0),10,'heavy');
  assert.equal(b.hazards.length,rain+3);
  assert.equal(b.images.length,n-1);
  assert.equal(b.images.filter(e=>e.flaw<0).length,1);
});
