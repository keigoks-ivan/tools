import test from 'node:test';
import assert from 'node:assert/strict';
import { chaseCamera, framing } from './camera.js';
import { readSave } from './regions.js';

test('wide framing defaults on, respects the saved preference and covers more of the street',()=>{
  assert.equal(readSave().wide,true);
  assert.equal(readSave({getItem:()=>'{"wide":false}'}).wide,false);
  for(const portrait of [false,true])for(const mounted of [false,true]){
    const standard=framing(false,portrait,mounted),wide=framing(true,portrait,mounted);
    assert.ok(wide.fov>standard.fov);
    assert.ok(wide.radius>standard.radius);
  }
});

test('following an uninterrupted sideways or backward run does not steer it in circles',()=>{
  for(const [x,z] of [[1,0],[-1,0],[0,1],[1,-1]]){
    const view=chaseCamera();
    let yaw=0;
    for(let i=0;i<120;i++){
      const heading=view.heading(yaw,x,z,true);
      assert.equal(heading,0);
      yaw=view.update(yaw,.17,heading+Math.atan2(z,x),1/60,true,false).yaw;
    }
    assert.ok(Math.cos(yaw-Math.atan2(x,-z))>.9999);
    view.heading(yaw,0,0,true);
    assert.equal(view.heading(yaw,0,-1,true),yaw);
  }
});

test('drag holds the view, recenter takes the shortest arc and restores the local pitch',()=>{
  const view=chaseCamera();
  view.reset(.44);
  view.look();
  let yaw=Math.PI-.1,pitch=.8;
  const facing=Math.PI/2+.1;
  for(let i=0;i<80;i++){
    const next=view.update(yaw,pitch,facing,.05,true,i<65);
    assert.deepEqual(next,{yaw,pitch});
  }
  view.recenter();
  for(let i=0;i<20;i++){
    const next=view.update(yaw,pitch,facing,.03,false,false);
    assert.ok(next.yaw>=yaw-1e-10);
    ({yaw,pitch}=next);
  }
  assert.ok(Math.abs(yaw-Math.PI-.1)<.001);
  assert.equal(pitch,.44);
  assert.deepEqual(view.update(yaw,pitch,0,.1,false,false),{yaw,pitch});
});

test('rapid strikes hold the street view until the player recentres or locks on',()=>{
  const view=chaseCamera();
  const origin={x:0,z:0};
  for(let i=0;i<60;i++){
    assert.equal(view.update(.7,.14,i%2?1:-1,1/30,true,false,null,origin,true).yaw,.7);
  }
  assert.ok(view.update(.7,.14,0,1/30,true,false,{x:1,z:0},origin,true).yaw>.7);
  view.recenter();
  assert.ok(view.update(.7,.14,0,1/30,true,false,null,origin,true).yaw>.7);
});

test('target tracking takes precedence over a free camera and never spins on overlap',()=>{
  const v=chaseCamera(),hero={x:2,z:3};
  assert.ok(v.update(0,0,0,1/60,false,false,{x:4,z:3},hero).yaw>0);
  assert.equal(v.update(.4,0,0,1/60,true,false,hero,hero).yaw,.4);
  assert.equal(readSave().follow,true);
  assert.equal(readSave({getItem:()=>'{"follow":false}'}).follow,false);
});
