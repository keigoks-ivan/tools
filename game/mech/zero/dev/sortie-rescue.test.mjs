import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Player } from '../../player.js';
import { MECH6 } from '../script.js';
import { sortieSave } from '../mech6.js';
import { createRescue } from '../sortie-rescue.mjs';
import { aidLevels, readLevel, yardHint, boardFor, boardAction, stepLoad, waterImpact } from '../sortie-operations.mjs';

function fixture(aid={crew:0,charge:0},savedJob=null) {
  const world={support:()=>0,height:()=>0,collide:()=>false,stomp(){}};
  const scene=new THREE.Scene(),hero={root:new THREE.Group(),legYaw:0};
  const player=new Player(hero,world);
  player.ap=7000;player.apMax=9000;
  let last;
  const r=createRescue({world,scene,hero,player,audio:{ui(){}},zhud:{say(){}},
    input:{touch:{on:false},held:()=>false},sortie:{aid,completed:-1,savedJob},
    save(data){last=structuredClone(data);}});
  const go=(mx=0,my=0,action={})=>{r.tick(.05,{mx,my,...action});r.tick(.05,{});};
  const settle=()=>{for(let i=0;i<6;i++)r.tick(.05,{});};
  return {r,scene,hero,player,go,settle,get last(){return last;}};
}

test('第六章保存支援與作業進度，工程中斷後回到該作業區，戰鬥中斷不必重做',()=>{
  const S={MECH6},G={journeyState:{sortieAid:{crew:2,charge:3}}};
  let cp;
  const f=resumeSave=>sortieSave({S,G,resumeSave,readSave:()=>cp,writeSave:(_,v)=>cp=v});
  f(false).save(2,true,false,{id:'yard',level:1,moves:[]});
  G.journeyState={};
  assert.deepEqual(f(true).aid,{crew:2,charge:3});
  assert.deepEqual(f(true).savedJob,{id:'yard',level:1,moves:[],wave:2});
  assert.equal(f(true).resume.cp.x,MECH6.waves[2].cp[0]);
  assert.equal(f(true).completed,1);
  f(true).save(2,false,false);
  assert.equal(f(true).completed,2);
  assert.equal(f(true).savedJob,null);
  assert.deepEqual(aidLevels({crew:-2,charge:888}),{crew:0,charge:3});
  assert.deepEqual(readLevel(2,{id:'yard',level:0,moves:[-1,2,3]}),{id:'yard',level:0,moves:[]});
  assert.equal(readLevel(5,{id:'water',level:9}).level,0);
  assert.equal(readLevel(5,{id:'water',level:1,reserve:Infinity}).reserve,undefined);
});

test('門架與接線盤的六個配置都能用實際按鍵解開，復原及續玩保持相同位置',()=>{
  for(const k of [2,6]){
    const f=fixture(),{r,go,settle}=f;
    r.begin(k);settle();
    const hint=()=>go(0,0,{hardLock:true}),use=()=>go(0,0,{cannon:true});
    const move=()=>{
      const b=r.task.board;
      if(!b.pieces){hint();use();return;}
      const {index,step,n}=yardHint(b.pieces),t=b.pieces[index];
      hint();use();
      for(let i=0;i<n;i++)go(t.dx*step,-t.dz*step);
      if(r.task?.board===b)use();
    };
    move();
    assert.ok(f.last.moves.length);
    const resume=fixture(undefined,{...f.last,wave:k});
    resume.r.begin(k);
    assert.deepEqual(r.task.board,resume.r.task.board);
    resume.r.clear();
    const saved=f.last.moves.slice(0,-1);
    go(0,0,{shield:true});
    assert.deepEqual(f.last.moves,saved);
    const replica=boardFor(f.last.id,0);
    for(const m of saved)assert.ok(boardAction(replica,m));
    assert.deepEqual(r.task.board,replica);
    for(let i=0;r.active&&i<220;i++){
      settle();move();
      assert.deepEqual(readLevel(k,f.last),f.last);
    }
    assert.equal(f.last.level,3);
    assert.equal(r.active,false);
    assert.equal(r.needed(k),false);
    assert.equal(r.finished(k),true);
    assert.equal(f.hero.root.visible,true);
    assert.equal(f.scene.children.length,0);
  }
});

test('負載有慣性，移動中消防落點隨速度偏移',()=>{
  const load={x:0,z:0,y:7,vx:0,vz:0},p={x:7,z:0,y:26},v={x:10,z:0};
  stepLoad(load,p,v,.05,0);
  assert.ok(load.x>0&&load.x<7);
  for(let i=0;i<100;i++)stepLoad(load,p,v,.05,0);
  assert.ok(Math.abs(load.x-7)<.01);
  const a={},b={};
  waterImpact(p,v,0,0,a);waterImpact(p,{x:0,z:0},0,0,b);
  assert.ok(a.x>b.x+9);
});

test('無支援也能從地面起飛，靠飛行控制完成三次吊運、三次接駁與三個火場',()=>{
  for(const k of [1,4,5]){
    const f=fixture(),{r,player:p}=f;
    const [x,z]=MECH6.waves[k].cp;
    p.pos.set(x,0,z);r.begin(k);f.settle();
    const clamp=v=>Math.max(-1,Math.min(1,v));
    for(let frame=0;r.active&&frame<5000;frame++){
      const q=r.task.point;
      const dx=q.x-p.pos.x,dz=q.z-p.pos.z,dy=q.y-p.pos.y-p.vel.y*.22;
      const mx=clamp(-dx*.19+p.vel.x*.075),my=clamp(dz*.19-p.vel.z*.075);
      const inp={mx,my,hover:dy>1.5,descend:dy< -1.5,flight:!p.flying,lookX:0,lookY:0};
      inp.fire=k!==5||r.task.state.prompt.startsWith('按住 E');r.tick(.05,inp);
      p.update(.05,inp);
    }
    assert.equal(r.active,false,JSON.stringify([k,r.progress,r.task?.state,p.pos,p.vel]));
    assert.equal(f.last.level,3);
    assert.equal(r.needed(k),false);
    assert.equal(r.finished(k),true);
    assert.equal(f.scene.children.length,0);
    assert.equal(p.ap,7350);
  }
});

test('不移動的機體即使按住連線鍵，不能原地完成編隊航程',()=>{
  const {r,player:p}=fixture();
  r.begin(4);
  p.pos.copy(r.task.point);p.flying=true;
  for(let i=0;i<190;i++)r.tick(.05,{fire:true,mx:0,my:0});
  assert.equal(r.task.state.step,0);
  r.clear();
});

test('火場續玩會記住已撲滅的區域，水箱耗盡後可以從救援機就近補水',()=>{
  const savedJob={id:'water',wave:5,level:2,extinguished:1,refilled:true,reserve:0};
  const {r,player:p,settle}=fixture(undefined,savedJob);
  r.begin(5);settle();
  assert.equal(r.task.state.target,'救援機補水圈');
  p.pos.copy(r.task.point);p.flying=true;
  r.tick(.05,{fire:true});r.tick(.05,{});
  assert.equal(r.task.state.capacity,1);
  assert.equal(r.task.state.target,'東棟火場 2 / 3');
  r.clear();
});

test('第二輪進入時不會重啟已完成的作業，支援電力可修復機體',()=>{
  const done=fixture(undefined,{wave:2,id:'yard',level:3});
  done.r.begin(2);
  assert.equal(done.r.active,false);
  assert.equal(done.r.needed(2),false);
  assert.equal(done.r.finished(2),true);
  assert.equal(done.r.finished(3),false);
  const f=fixture({crew:2,charge:3},{wave:1,id:'lift',level:2});
  const {r,player:p}=f;
  r.begin(1);f.settle();p.flying=true;
  for(let i=0;r.active&&i<240;i++){
    p.pos.copy(r.task.point);
    r.tick(.05,{fire:true});
  }
  assert.equal(r.active,false);
  assert.equal(p.ap,7950);
});
