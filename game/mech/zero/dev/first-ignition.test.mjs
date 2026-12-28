import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ignition, advanceIgnition } from '../first-ignition.mjs';
import { openServiceStairs, belowStreet } from '../service-levels.mjs';

test('登艙後自動授權和啟動，不再要求額外按鍵',()=>{
  for(const fps of [20,30,60,120]){
    const s=ignition(),events=[];
    for(let i=0;i<fps*5;i++){
      const event=advanceIgnition(s,1/fps);
      if(event)events.push(event);
      if(event==='launch')break;
    }
    assert.deepEqual(events,['seated','key','power','launch']);
  }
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
