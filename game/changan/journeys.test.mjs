import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ids, travelBook } from './journeys.js';

const site={id:'zhuque',points:[{},{}]};
test('journeys preserve separate inventory, partial tasks and a pending result across reloads',()=>{
  const map=new Map([['changan.story.v1','market']]);
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const a=travelBook(storage),r=a.open(site);
  r.angle=28;assert.equal(a.finish(site,1),false);assert.equal(a.finish(site,0),true);
  assert.equal(a.finish(site,0),false);a.save();
  const b=travelBook(storage);
  assert.deepEqual(b.open(site),{step:1,angle:28,pending:true});
  assert.equal(b.count(),0);
  for(const id of ids){
    const q={id,points:site.points};
    b.open(q);b.finish(q,0);b.finish(q,1);
    assert.equal(b.finish(q,2),false);
  }
  assert.equal(b.count(),4);
  b.open(site,true);b.save();
  assert.equal(b.count(),4);
  assert.equal(travelBook(storage).open(site).step,0);
  assert.equal(travelBook(storage).read('qujiang').story.step,2);
  assert.equal(map.get('changan.story.v1'),'market');
});

test('an invalid entry or blocked storage still allows a complete play session',()=>{
  for(const s of [null,{getItem:()=>'{bad json'},{getItem:()=>'{"zhuque":{"story":{"step":99}}}'}]){
    const b=travelBook(s);
    assert.equal(b.open(site).step,0);
    assert.equal(b.finish(site,0),true);
    assert.equal(b.save(),false);
    assert.equal(b.open(site).step,1);
  }
});

test('visiting the audience terrace is independent of the four keepsakes',()=>{
  const b=travelBook(null),court={id:'hanyuan',points:[{}]};
  b.open(court);assert.ok(b.finish(court,0));
  assert.equal(b.count(),0);
  assert.equal(b.open(site).step,0);
  assert.ok(b.read('hanyuan').earned);
});
