import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three.module.js';
import { registerHooks } from 'node:module';

// Use the same local Three.js modules as the browser import map.
const imports=registerHooks({
  resolve(name,context,next){
    if(name==='three')name=new URL('../lib/three.module.js',import.meta.url).href;
    if(name.startsWith('three/addons/'))name=new URL('../lib/'+name.slice(6),import.meta.url).href;
    return next(name,context);
  }
});
const { adventure, clues }=await import('./adventure.js');
imports.deregister();

function play(world={cover:[],blocks:[]}){
  // Health bars are the only DOM objects used by the simulation.
  const sounds=[],scene=new T.Scene();
  let game;
  globalThis.document={createElement:()=>({}),querySelector:()=>({append(){}})};
  try{
    game=adventure(scene,{},world,name=>sounds.push(name),()=>{},()=>{});
  }finally{delete globalThis.document;}
  const tick=(frames=1)=>{
    for(let i=0;i<frames;i++)game.update(1/60,0,0,false,0);
  };
  const press=(code,hold=false)=>game.command(code,0,0,0,hold);
  const count=name=>sounds.filter(n=>n===name).length;
  return {game,s:game.state,tick,press,count};
}

test('tap buffer plays three distinct cuts after a single draw, then returns to rest',()=>{
  const {s,tick,press,count}=play();
  for(let i=0;i<5;i++)press('KeyJ');
  const actions=new Set();
  for(let i=0;i<120;i++){
    tick();actions.add(s.combo||s.action);
  }
  assert.deepEqual([...actions],['draw',1,2,3,'idle']);
  assert.equal(s.drawn,true);
  assert.equal(count('draw'),1);
  assert.equal(count('swish'),3);
  tick(160);
  assert.equal(s.drawn,false);
  assert.equal(count('sheathe'),1);
});

test('single and double taps settle without a walking frame or an extra cut',()=>{
  for(const taps of [1,2]){
    const {press,s,tick,count}=play();
    for(let i=0;i<taps;i++)press('KeyJ');
    const order=new Set();
    for(let i=0;i<100;i++){
      tick();order.add(s.combo||s.action);
    }
    assert.deepEqual([...order],taps===1?['draw',1,'idle']:['draw',1,2,'idle']);
    assert.equal(count('swish'),taps);
    assert.equal(s.steps,0);
    assert.ok(s.drawn);
  }
});

test('captured travel is frame-rate independent, blocked by walls and stops at roof edges',()=>{
  for(const fps of [24,60,120]){
    const {game,press,s}=play();
    const z=s.p.z;
    for(let i=0;i<3;i++)press('KeyJ');
    for(let i=0;i<fps*2.2;i++)game.update(1/fps,0,0,false,0);
    assert.ok(Math.abs(z-s.p.z-2.205)<.015);
  }
  const wall={x:0,z:-1,hx:2,hz:.2,height:4};
  const roof={x:0,z:0,eaveX:4,eaveZ:.6,roof:()=>3};
  for(const elevated of [false,true]){
    const {press,tick,s}=play({cover:elevated?[roof]:[],blocks:elevated?[]:[wall]});
    const y=elevated?3.03:.03;
    s.p.set(0,y,0);
    for(let i=0;i<3;i++)press('KeyJ');
    tick(130);
    assert.ok(s.p.z<-.35&&s.p.z>=(elevated?-.6:-.48));
    assert.equal(s.p.y,y);
  }
});

test('three queued beats resolve against a nearby echo without passing through it',()=>{
  for(const fps of [24,30,60,120]){
    const {game,press,s,count}=play();
    s.p.copy(clues[0]);press('KeyE');
    const e=s.echoes[0];
    e.p.copy(s.p);e.p.z-=1.5;e.wait=0;
    for(let i=0;i<3;i++)press('KeyJ');
    const health=[e.hp];
    for(let i=0;i<fps*2;i++){
      game.update(1/fps,0,0,false,0);
      if(e.hp!==health.at(-1))health.push(e.hp);
      assert.ok(s.p.z>e.p.z);
    }
    assert.deepEqual(health,[70,43,16,0]);
    assert.equal(s.defeated,1);
    assert.equal(count('swish'),3);
  }
});

test('a held cast waits for release, can be cancelled, and taps fire only once',()=>{
  const {s,tick,press,game,count}=play();
  press('KeyQ');press('KeyJ',true);tick(180);
  assert.equal(s.charge,1);assert.equal(count('cast'),0);
  assert.equal(count('ready'),1);
  game.releaseCharge();tick(50);
  assert.equal(count('cast'),1);
  press('KeyJ',true);tick(50);game.releaseCharge(true);tick(50);
  assert.equal(s.holding,false);assert.equal(s.charge,0);
  assert.equal(count('cast'),1);
  press('KeyJ');tick(55);
  assert.equal(count('cast'),2);
  press('KeyJ',true);tick(25);press('KeyQ');tick(60);
  assert.equal(s.mode,'blade');assert.equal(count('cast'),2);
});

test('the tour stays empty and story clues summon one pair each, even on repeat visits',()=>{
  const {s,press,game}=play();
  const alive=()=>s.echoes.filter(e=>e.alive).length;
  s.study=true;s.p.copy(clues[0]);press('KeyE');press('KeyQ');
  assert.equal(alive(),0);assert.equal(s.mode,'blade');
  s.study=false;
  for(let i=0;i<3;i++){
    s.p.copy(clues[i]);press('KeyE');press('KeyE');
    assert.equal(alive(),2*(i+1));
  }
  game.finish();assert.equal(alive(),0);
});

test('a hit during the opening handoff still costs health without dropping the first input',()=>{
  const {s,tick,press,count}=play();
  s.p.copy(clues[0]);press('KeyE');
  const echo=s.echoes[0];
  echo.p.copy(s.p);echo.p.z-=1;
  Object.assign(echo,{timer:.46,action:'slash',struck:false});
  press('KeyJ');tick(22);
  assert.equal(s.hp,84);
  assert.equal(count('draw'),1);
  assert.equal(s.combo,1);
});

test('a pair takes turns, and the timed mirror gives a memory without a defeat',()=>{
  for(const fps of [24,60,120]){
    const {s,game,press,count}=play();
    s.p.copy(clues[0]);press('KeyE');
    const [a,b]=s.echoes;
    for(const [i,e] of [a,b].entries()){
      e.p.copy(s.p);e.p.z+=i?1.45:-1.45;e.wait=0;
    }
    game.update(1/fps,0,0,false,0);
    assert.equal(s.threat,a);
    assert.equal(s.echoes.filter(e=>e.action==='slash').length,1);
    s.qi=0;press('KeyK');
    assert.equal(s.reflection,a);
    for(let i=0;i<fps;i++)game.update(1/fps,0,0,false,0);
    assert.ok(s.window>0);
    press('KeyR');
    assert.equal(count('witness'),1);
    assert.equal(s.hp,100);
    assert.ok(!a.alive&&b.alive);
    assert.equal(s.defeated,0);
    assert.deepEqual([...s.memories],[0]);
    assert.equal(s.window,0);
    assert.ok(s.voiceTime>0);
    game.reset();
    assert.equal(s.memories.size,0);assert.equal(s.voiceTime,0);
  }
});

test('dodge out of time does not read a memory, and missed windows close',()=>{
  const {s,press,tick}=play();
  press('KeyK');tick(70);
  assert.equal(s.window,0);
  s.p.copy(clues[0]);press('KeyE');
  const e=s.echoes[0];
  e.p.copy(s.p);e.p.z-=1.5;e.wait=0;tick();
  press('KeyK');tick(120);
  assert.equal(s.window,0);
  assert.equal(s.memories.size,0);
  assert.equal(s.reflection,null);
});

test('a street trial enters with two echoes and a double, cycles focus and returns to first person',()=>{
  const {game,tick,s,count,press}=play();
  game.trial();tick(3);
  assert.equal(s.battle.active,true);
  assert.equal(s.battle.count,3);
  assert.ok(s.qi<30);
  const initial=s.battle.target;
  press('Tab');tick();
  assert.notEqual(initial,s.battle.target);
  for(let i=0;i<450&&!s.battle.finish;i++){
    if(s.threat)press('KeyK');
    if(i%10===0)press('KeyJ');
    tick();
  }
  assert.ok(s.battle.finish);
  assert.equal(count('closeup'),1);
  assert.equal(s.defeated,2);
  assert.equal(s.found.size,0);
  tick(121);
  assert.equal(s.battle.active,false);
  assert.equal(s.trialTime,1);
  assert.ok(s.echoes.every(e=>!e.actor.root.visible));
  game.reset();
  assert.equal(s.trial,false);
  assert.equal(s.battle.target,null);
});

test('breaking away ends the street fight without counting a victory',()=>{
  const {game,tick,s}=play();
  game.trial();tick(4);
  s.p.set(0,.03,45);tick(56);
  assert.equal(s.trialTime,2);
  assert.equal(s.battle.active,false);
  assert.equal(s.defeated,0);
  assert.equal(s.battle.finish,null);
});
