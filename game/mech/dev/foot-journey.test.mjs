import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid } from '../zero/kit.js';
import { Pilot } from '../zero/player.js';
import { footWeather } from '../zero/foot-weather.mjs';
import { loseContact } from '../zero/guard-duty.mjs';

function street(){
  const solid=new Solid();
  solid.add({x0:-1,x1:1,z0:.55,z1:1.12,y0:0,y1:1.17});
  return new Pilot(solid);
}
const step={mx:0,my:1,lookX:0,lookY:0,jump:true};
test('翻越矮牆的起跳、淨空、落地在低幀率與高幀率相同',()=>{
  for(const hz of [20,30,60,120]){
    const p=street();let landed=0;p.onLand=()=>landed++;
    p.update(1/hz,step);assert.ok(p.vault);
    for(let i=0;i<hz && p.vault;i++){
      p.update(1/hz,{...step,jump:false});
      if(p.pos.z>.22 && p.pos.z<1.45)assert.ok(p.pos.y>=1.17);
    }
    assert.equal(landed,1);assert.ok(p.grounded && !p.vault && p.pos.z>1.46);assert.equal(p.pos.y,0);
  }
});
test('低樑、二道牆與高架外緣不自動翻越，重試時取消動作',()=>{
  for(const [z0,z1,y0,y1] of [[.6,1.4,2.2,2.4],[1.38,1.6,0,3.5]]){
    const p=street();
    p.solid.add({x0:-2,x1:2,z0,z1,y0,y1});
    p.update(.03,step);assert.equal(p.vault,null);assert.ok(p.vel.y>0);
  }
  const p=street();p.update(.03,step);p.reset(new THREE.Vector3(),0);assert.equal(p.vault,null);
  p.solid.add({x0:-2,x1:2,z0:-1,z1:.55,y0:0,y1:5});
  p.solid.add({x0:-2,x1:2,z0:.55,z1:.8,y0:5,y1:6});
  p.reset(new THREE.Vector3(0,5,0),0);p.update(.02,step);assert.equal(p.vault,null);
});
test('失去接觸後離開交戰，地面隊搜索，無人機歸隊，再次接觸會重設記憶',()=>{
  for(const drone of [true,false]){
    const g={state:'combat',id:8,burst:1,patrol:true};
    for(let i=0;i<70;i++)loseContact(g,.1,false,drone);
    loseContact(g,.1,true,drone);assert.equal(g.state,'combat');assert.equal(g.lostTime,0);
    for(let i=0;i<110;i++)loseContact(g,.1,false,drone);
    assert.equal(g.state,'patrol');assert.equal(g.burst,0);assert.equal(g.searchT>0,!drone);
  }
});
test('步兵天候只用一批雨絲，屋簷下不落雨，交回機甲後恢復原本環境',()=>{
  const scene=new THREE.Scene(),solid=new Solid(),eye=new THREE.Vector3(0,1.62,0);
  solid.add({x0:-30,x1:30,z0:-30,z1:30,y0:4,y1:5});
  scene.fog=new THREE.FogExp2(0x999999,.001);
  const world={sun:new THREE.DirectionalLight(),hemi:new THREE.HemisphereLight(),skyDome:{material:{uniforms:{gain:{value:1},fogCol:{value:new THREE.Color()},sunFog:{value:new THREE.Color()}}}}};
  const wx=footWeather({world,scene,solid,fx:{setFog(){}}});
  wx.tick(.1,1,eye,0);
  const r=scene.getObjectByName('kobe-street-rain');
  assert.ok(r.visible);
  const p=r.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.equal(p.getY(i),5);
  for(let i=0;i<150;i++)wx.tick(.1,4,eye,1);
  assert.equal(scene.children.length,1);assert.ok(!r.visible);
  wx.hide();assert.equal(scene.fog.density,.001);assert.equal(world.sun.intensity,1);
});

test('低畫質只喚醒近處或可見的巡邏隊，追兵離開玩家和無人機視野後才釋放',async()=>{
  const {Patrols}=await import('../zero/patrol.js');
  let visible=false,released=0;
  const pos=new THREE.Vector3(),scout={active:true,pos:new THREE.Vector3(100,0,0)};
  const G={player:{pos},playerEye:pos,scout,fx:{quality:0},enemies:[],nextId:1,
    solid:{floorAt:()=>0,pushOut:()=>false,sees:()=>visible}};
  const patrols=new Patrols(G,[{id:'watch',enemies:[{x:23,z:0}]}],()=>{
    const e={pos:pos.clone(),lastSeen:pos.clone(),s:{update(){}},id:1,dispose(){}};
    G.enemies.push(e);return e;
  });
  patrols.reset(new Set());
  G.enemies.push({departing:true,pos:scout.pos.clone(),dispose(){released++;}});
  patrols.update(0,true);assert.equal(released,0);assert.equal(G.enemies.length,1);
  scout.active=false;visible=true;patrols.update(.5);
  assert.equal(released,0);assert.equal(G.enemies.length,2);
  visible=false;patrols.update(.5);assert.equal(released,1);assert.equal(G.enemies.length,1);
});
