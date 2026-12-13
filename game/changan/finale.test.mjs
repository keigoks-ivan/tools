import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finale,restoreFinale} from './finale.js';

function start(patch={}){
  const r={chapter:4,origin:'stay',ending:'market',found:[1],knocked:false,bread:2,halves:3,...patch};
  finale[4].init(r);
  return r;
}
function resume(r){
  const {chapter,origin,ending,found,knocked,bread,halves}=r;
  const copy=JSON.parse(JSON.stringify(r));
  const next={chapter,origin,ending,found:[...found],knocked,bread,halves,done:true};
  restoreFinale(next,copy);
  assert.deepEqual(next,r);
  return next;
}
const enabled=r=>finale[r.chapter].points.flatMap((v,i)=>v.enabled(r)?[i]:[]);
const doAt=(r,action,view=r.selected)=>finale[r.chapter].panel(r,view,action);
function fourth(r,thread,sign){
  assert.equal(enabled(r).length,1);
  assert.ok(doAt(r,'').paint);
  assert.match(doAt(r,'expose').body,/明早九點/);
  doAt(r,thread);r=resume(r);
  assert.deepEqual(enabled(r),[thread==='tape'?1:2]);
  assert.match(doAt(r,'hear',thread==='tape'?1:0).body,/妹妹/);
  assert.deepEqual(enabled(r),[3]);r=resume(r);
  assert.match(doAt(r,'remember').body,/作抵/);
  assert.deepEqual(enabled(r),[4]);r=resume(r);
  assert.match(doAt(r,sign?'ink':'blank').body,sign?/看見這一點/:/滾回腳邊/);
  assert.equal(r.signed,sign);assert.equal(r.done,true);
  return resume(r);
}

test('both histories lead to both memories and two different last strokes',()=>{
  for(const origin of ['stay','return'])for(const route of ['tape','knot'])for(const sign of [true,false]){
    const r=fourth(start({origin}),route,sign);
    assert.equal(r.thread,route);
    doAt(r,sign?'blank':'ink');
    assert.equal(r.signed,sign);
  }
});
test('coincident window locations do not trigger out of order or accept injected state',()=>{
  const r=start();
  doAt(r,'ink',4);
  assert.deepEqual(enabled(r),[0]);
  restoreFinale(r,{done:true,thread:'<i>',rubbed:true,memory:true,signed:true,remembered:true});
  assert.equal(r.signed,false);assert.equal(r.done,false);assert.equal(r.thread,null);
  assert.deepEqual(enabled(r),[0]);
});
