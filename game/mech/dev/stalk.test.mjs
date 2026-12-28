import test from 'node:test';
import assert from 'node:assert/strict';
import {STALK,beamMiss,roofs} from '../ikaruga/stalk.mjs?v=1';
import {PLANS} from '../ikaruga/stalk-stages.mjs?v=1';
import {IKARUGA_STAGES} from '../ikaruga/campaign.mjs';

test('東京六關是潛伏狙擊，最後一關維持登陸戰',()=>{
  assert.equal(IKARUGA_STAGES.length,7);
  assert.equal(IKARUGA_STAGES.filter(s=>s.front).length,6);
  assert.ok(!IKARUGA_STAGES[6].front&&IKARUGA_STAGES[6].frontline==='landing');
});
test('每一關有五段以上、以對手狙擊手收尾，提示都是短句',()=>{
  const types=new Set(['pick','pair','column','siege','duel']);
  for(const [name,p] of Object.entries(PLANS)){
    assert.ok(p.legs.length>=5,name);assert.equal(p.legs.at(-1).type,'duel',name);
    for(const L of p.legs){assert.ok(types.has(L.type));assert.ok(L.tip.length<=18,L.tip);assert.ok(L.name.length<=8);assert.ok(L.type==='duel'?L.ap>0:L.n>0);}
  }
  for(const s of IKARUGA_STAGES.slice(0,6))assert.ok(PLANS[s.route.district]&&s.tip.length<=26);
});
test('對手開槍：站著不動會中，橫移就會打空',()=>{
  const eye={x:0,y:40,z:0},aim={x:0,y:12,z:300};
  assert.ok(beamMiss(eye,aim,aim)<.001);
  assert.ok(beamMiss(eye,aim,{x:STALK.duel.lag*30,y:12,z:300})>STALK.duel.miss);
  assert.ok(beamMiss(eye,aim,{x:STALK.duel.lag*8,y:12,z:300})<STALK.duel.miss);
});
test('反擊砲火：離開的距離比傷害半徑大，倒數夠飛出去',()=>{
  assert.ok(STALK.strike.safe>STALK.strike.r);
  assert.ok(STALK.strike.t*20>STALK.strike.safe);
});
test('高處：夠高夠平的屋頂才算，太近的只留一個',()=>{
  const box=(x0,x1,z0,z1,top)=>({x0,x1,z0,z1,top});
  const all=[box(80,120,80,120,40),box(-200,-160,0,40,6),box(300,304,300,304,60)];
  const world={blds:[],height:()=>0,support:(x,z)=>Math.max(0,...all.filter(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1).map(b=>b.top))};
  const list=roofs(world);
  assert.ok(list.length>=1&&list.length<=4);
  for(const s of list)assert.equal(s.y,40);
  list.forEach((a,i)=>list.slice(i+1).forEach(b=>assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=24)));
});
