import { test } from 'node:test';
import assert from 'node:assert/strict';
import { northWalk, openRoad, outerStops, roadside } from './outer.js';
import { edge, slide } from './traversal.js';

test('the outer road extends the walking boundary only while the scenery exists',()=>{
  const world={blocks:[]},p={x:0,y:.03,z:-edge};
  slide(world,p,0,-1);
  assert.equal(p.z,-edge);
  assert.ok(!openRoad(world,{study:true}));
  world.north=-113;
  assert.ok(openRoad(world,{study:true}));
  assert.ok(!openRoad(world,{river:{chapter:5,chime:false}}));
  assert.ok(openRoad(world,{river:{chapter:5,chime:true}}));
  assert.ok(openRoad(world,{river:{chapter:6}}));
  slide(world,p,0,-70);
  assert.equal(p.z,-113);
  for(const [i,q] of outerStops.entries()){
    assert.equal(roadside(q),i);
    assert.equal(roadside({...q,y:3}),-1);
  }
});

test('both orders of finding the well and the cups restore between visits',()=>{
  for(const cupsFirst of [true,false]){
    const a=northWalk();
    if(cupsFirst)assert.equal(a.visit(2).track,3);
    assert.equal(a.visit(3).track,2);
    const b=northWalk(a.snapshot());
    assert.equal(b.label(2),'把水斟進兩盞');
    assert.equal(b.visit(2).track,-1);
    const c=northWalk(b.snapshot());
    assert.equal(c.label(2),'聽門後的動靜');
    assert.equal(c.snapshot().delivered,true);
    for(const i of [0,1,4])assert.equal(c.visit(i).complete,i===4);
    assert.equal(c.visit(4).complete,false);
  }
});
