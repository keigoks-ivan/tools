import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { terrainTiles } from '../../env.js';
import { openServiceStairs } from '../service-levels.mjs';
import { Pilot } from '../player.js';
import { Solid } from '../kit.js';

const stairs=[[-57,-62],[-48.4,-75],[-27,34.5],[-10,34.5],[17.6,64],[30,64]];

test('畫面上的地形分塊跟著挖開六座地下樓梯口，周圍街道保留',()=>{
  const plane=()=>new THREE.PlaneGeometry(10000,10000,72,72).rotateX(-Math.PI/2);
  const mesh=new THREE.Mesh(plane()),tiles=terrainTiles(mesh,72),ray=new THREE.Raycaster();
  const hits=(x,z)=>{ray.set(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));return +(ray.intersectObject(tiles,true).length>0);};
  for(const [x,z]of stairs)assert.equal(hits(x,z),1);
  const g=plane();openServiceStairs(g);g.computeVertexNormals();
  mesh.geometry=g;tiles.userData.adopt();
  for(const [x,z]of stairs){
    for(const dz of [-2.5,0,2.5])assert.equal(hits(x,z+dz),0,`${x},${z+dz}`);
    assert.equal(hits(x-1.3,z),1);assert.equal(hits(x+1.3,z),1);
  }
  for(const [x,z]of [[-4900,-4900],[4900,4900],[-1700,30],[2500,-3000]])assert.equal(hits(x,z),1);
  assert.equal(tiles.children.reduce((n,m)=>n+m.geometry.index.count,0),g.index.count);
});

test('走進樓梯時視線不會在一格內跳動，樓梯兩端的身體位置不變',()=>{
  for(const run of [false,true])for(const up of [false,true]){
    const s=new Solid();s.lowerLevels=[{x0:-9,x1:9,z0:-40,z1:0,y:-5.6}];
    s.add({x0:-9,x1:9,z0:-10,z1:0,y0:-5.6,y1:0,ramp:{axis:'z',dir:1},mat:'concrete'});
    const p=new Pilot(s);p.reset(new THREE.Vector3(0,up?-5.6:0,up?-12:2),up?0:Math.PI);
    let last=p.eye.y,most=0;
    for(let i=0;i<240;i++){
      p.update(1/60,{mx:0,my:1,lookX:0,lookY:0,sprint:run});
      most=Math.max(most,Math.abs(p.eye.y-last));last=p.eye.y;
    }
    assert(most<.11,`${run},${up}: ${most}`);
    assert.equal(p.pos.y,up?0:-5.6);
    assert(Math.abs(p.eyeH-1.62)<.12);
  }
});
