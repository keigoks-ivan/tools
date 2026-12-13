import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beat,fairOrder,resolveToss} from './fair-rule.js';

test('each banner appears once, and the highlighted target determines a hit',()=>{
  for(const seed of [0,.37,.61,.89]){
    const order=fairOrder(()=>seed);
    assert.deepEqual([...order].sort(),[0,1,2]);
    order.forEach((index,stage)=>{
      const centre=.95-.08*stage;
      assert.equal(resolveToss(index,order,centre,stage,0),'hit');
      assert.equal(resolveToss((index+1)%3,order,centre,stage,0),'other');
      assert.equal(resolveToss(index,order,0,stage,0),'early');
      assert.equal(resolveToss(index,order,centre*1.7,stage,0),'late');
      assert.equal(resolveToss(index,order,centre*3,stage,0),'hit');
    });
  }
});

test('retries widen the visible interval without making a tap count',()=>{
  assert.equal(beat(.61,0,0).ready,false);
  assert.equal(beat(.61,0,3).ready,true);
  assert.equal(beat(.01,0,100).ready,false);
});
