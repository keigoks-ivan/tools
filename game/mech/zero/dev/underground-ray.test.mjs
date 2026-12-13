import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
import { Solid } from '../kit.js';
import { railCeiling, railLevel } from '../service-levels.mjs';

for(const [name,x,z,y] of [['車站',-75,-71,-5.6],['停車場',-18,31,-4.2],['機庫',28,78,-6]]){
  test(name+'同層略向下的視線不會被身後的地表阻擋，實牆仍能遮擋',()=>{
    const s=new Solid();
    s.lowerLevels=[{x0:x-4,x1:x+28,z0:z-7,z1:z+7,y}];
    const a=new V(x,y+1.62,z),b=new V(x+6,y+1.19,z),d=b.clone().sub(a).normalize();
    assert(s.sees(a,b)&&s.sees(b,a));
    assert.equal(s.ray(a,d,6.1),null);
    assert(s.ray(a,d,80).t>6.1);
    const wall=s.add({x0:x+3,x1:x+3.5,y0:y,y1:0,z0:z-3,z1:z+3,mat:'concrete'});
    assert(!s.sees(a,b));
    assert.equal(s.ray(a,d,7).b,wall);
  });
}
test('地面、地下地坪、樓梯開口和樓板取正向最近交點',()=>{
  const s=new Solid(),down=new V(0,-1,0);
  s.lowerLevels=[railLevel];railCeiling(s);
  assert.equal(s.ray(new V(100,2,0),down,10).t,2);
  assert.equal(s.ray(new V(-57,1,-65),down,10).t,6.6);
  assert.equal(s.ray(new V(-65,1,-65),down,10).t,1);
  assert.equal(s.ray(new V(-65,-4,-65),down,1),null);
  assert(Math.abs(s.ray(new V(-65,-4,-65),down,5).t-1.6)<1e-6);
  assert.equal(s.ray(new V(-65,-7,-65),down,20),null);
  assert.equal(s.ray(new V(-65,-4,-65),new V(0,1,0),10).t,3.68);
});
