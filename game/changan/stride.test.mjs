import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundStride, stickPace } from './stride.js';

test('a reversal brakes before accelerating and never snaps to a new heading',()=>{
  for(const fps of [30,60,120]){
    const body={yaw:0,spin:0,vx:0,vz:5.4};
    let low=5.4;
    for(let i=0;i<fps;i++){
      const before=body.yaw;
      const {turn,accel}=groundStride(body,0,-1,5.4,1/fps);
      assert.ok(Math.abs(turn)<=1&&Math.abs(accel)<1.000001);
      assert.ok(Math.abs(body.yaw-before)<=10.5/fps+.00001);
      low=Math.min(low,Math.hypot(body.vx,body.vz));
    }
    assert.ok(low<1.6);
    assert.ok(body.vz< -5.39&&Math.abs(body.vx)<.01);
    for(let i=0;i<fps/4;i++)groundStride(body,0,0,5.4,1/fps);
    assert.equal(Math.hypot(body.vx,body.vz),0);
  }
});

test('thumbstick ignores slight drift and reaches a sprint continuously',()=>{
  assert.equal(stickPace(.09),0);
  assert.equal(stickPace(.65),2.1);
  assert.ok(Math.abs(stickPace(1)-5.4)<.0001);
  for(let i=1;i<=34;i++){
    const increase=stickPace(i/34)-stickPace((i-1)/34);
    assert.ok(increase>=0&&increase<.3);
  }
});
