import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ignition, advanceIgnition } from '../first-ignition.mjs';
import { openServiceStairs, belowStreet } from '../service-levels.mjs';
import { createPursuit } from '../hound-chase.mjs';
import { createDiversion } from '../freight-diversion.mjs';

test('a held boarding command cannot also authorize or start the mech',()=>{
  const s=ignition(),events=[];
  const step=(forward,interact,n=120)=>{
    for(let i=0;i<n;i++){
      const event=advanceIgnition(s,1/60,forward,interact);
      if(event)events.push(event);
    }
  };
  step(true,true,240);
  assert.deepEqual(events,['seated']);
  assert.equal(s.key,0);
  step(true,false,1);
  step(true,true,120);
  assert.deepEqual(events,['seated','key']);
  assert.equal(s.power,0);
  step(false,false,1);
  step(true,false);
  assert.deepEqual(events,['seated','key','power']);
  step(false,false,62);
  assert.equal(events.at(-1),'launch');
});

test('terrain opens over the four staircases and retains the street on both sides',()=>{
  const g=new THREE.PlaneGeometry(10000,10000,72,72).rotateX(-Math.PI/2);
  openServiceStairs(g);
  g.computeVertexNormals();
  const terrain=new THREE.Mesh(g),ray=new THREE.Raycaster();
  function ground(x,z) {
    ray.set(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));
    return ray.intersectObject(terrain).length>0;
  }
  for(const [x,z,y] of [[-27,35,-4.2],[-10,35,-4.2],[17.6,63,-6],[30,63,-6]]) {
    assert(!ground(x,z));
    assert(ground(x-1.3,z)&&ground(x+1.3,z));
    assert(belowStreet(x,y,z)&&!belowStreet(x,y-.1,z));
  }
  assert(!belowStreet(0,-1,0));
});

test('the hunter commits to the marked spot, cover blocks damage and the winch remains a fallback',()=>{
  for (const reaction of ['move','cover','stay','manual']) {
    const scene=new THREE.Group(),noop=()=>{};
    const diversion=createDiversion(scene,{}, {add:b=>b});
    const hunt=createPursuit(scene,diversion);
    const pos=new THREE.Vector3(26,0,-10.25);
    let cover=false,damage=0,impacts=0;
    const G={player:{pos,grounded:true,vel:new THREE.Vector3()},playerEye:pos.clone(),
      journeyState:{},hound:{root:new THREE.Group(),animate:noop},solid:{ceilAt:()=>cover?3:Infinity,sees:()=>true},
      fx:{flash:noop,beam:noop,explode:()=>impacts++},audio:{explosion:noop,door:noop},hud:{note:noop},
      shake:noop,hurtPlayer:n=>damage+=n};
    const done=new Set(['J2']);
    if(reaction==='manual')diversion.release(G,false);
    hunt.start(G,true);
    for(let i=0;i<180;i++)hunt.update(G,1/60,done);
    const marker=scene.getObjectByName('獵犬・衝擊位置');
    assert(marker.visible);
    if(reaction==='move')pos.x+=5;
    cover=reaction==='cover';
    for(let i=0;i<100;i++)hunt.update(G,1/60,done);
    assert.equal(impacts,1);
    assert.equal(G.journeyState.diverted,reaction==='manual'?'manual':'shock');
    assert.equal(damage>0,reaction==='stay'||reaction==='manual');
    done.add('E');
    hunt.update(G,1/60,done);
    assert(!hunt.active&&!marker.visible&&!G.hound.root.visible);
  }
});
