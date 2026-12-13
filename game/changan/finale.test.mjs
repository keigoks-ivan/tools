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

function beginFifth(signed=false){
  const r=fourth(start(),'knot',signed);
  r.chapter=5;finale[5].init(r);
  return r;
}
function openGate(r,drum=false){
  for(let j=0;j<6;j++){
    assert.deepEqual(enabled(r),[0]);
    doAt(r,'fold'+j);r=resume(r);
    assert.equal(r.fold,j+1);
  }
  if(drum){
    assert.match(doAt(r,'drum').body,/鼓把人喊來/);
    assert.equal(r.chime,false);
    r=resume(r);
  }
  assert.match(doAt(r,'chime').body,/第二百九十九聲/);
  r=resume(r);
  doAt(r,'account');
  assert.equal(r.openLedger,true);
  return resume(r);
}
function collect(r){
  r.selected=1;doAt(r,'knock');
  assert.equal(r.waiting,true);assert.equal(r.knocked,false);
  r=resume(r);
  doAt(r,'silk');
  assert.equal(r.knocked,true);assert.equal(r.bread,3);
  r.selected=2;doAt(r,'ink');r=resume(r);
  assert.equal(r.signed,true);
  r.selected=3;
  assert.match(doAt(r,'back').body,/river-solverub/);
  doAt(r,'solverub');
  assert.equal(r.selected,0);
  assert.deepEqual(r.found,[1,0]);
  return resume(r);
}

test('the drum can loop once without losing the notes, the gong opens the audit',()=>{
  let r=beginFifth();
  doAt(r,'fold4');
  assert.equal(r.fold,0);
  doAt(r,'place');
  assert.equal(r.done,false);
  r=openGate(r,true);
  assert.deepEqual(enabled(r),[0,1,2,3,5]);
  r=collect(r);
  assert.deepEqual(enabled(r),[0,5]);
  assert.match(doAt(r,'').body,/請阿滿來領鏡/);
  doAt(r,'place');assert.ok(resume(r).done);
});

test('every old find is recoverable without using the warehouse, even after a wrong turn',()=>{
  const r=openGate(beginFifth(true));
  r.found=[0];
  r.selected=4;
  assert.match(doAt(r,'').body,/river-solvealign/);
  doAt(r,'solvealign');assert.equal(r.selected,0);
  r.selected=5;
  assert.match(doAt(r,'solve1').body,/朱記還缺/);
  assert.equal(r.selected,5);
  doAt(r,'turn0');doAt(r,'solve0');
  assert.deepEqual(r.found,[0,1,2]);
  assert.equal(r.selected,0);
  assert.deepEqual(enabled(resume(r)),[0,1]);
});
test('the fifth chapter can be finished without collecting any more exhibits',()=>{
  const r=openGate(beginFifth());
  doAt(r,'place');assert.equal(r.done,true);
  assert.deepEqual(enabled(resume(r)),[0]);
  assert.equal(r.signed,false);assert.equal(r.knocked,false);
});
