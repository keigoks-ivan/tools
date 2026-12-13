import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldbook, stops, nearby } from './fieldbook.js';

test('every stop has its own place, a playable question, an illustration and citations',()=>{
  const log=fieldbook();
  assert.equal(new Set(stops.map(q=>q.id)).size,stops.length);
  for(const [i,q] of stops.entries()){
    assert.equal(nearby(q),i,q.id);
    if(q.y){
      assert.equal(nearby({...q,y:0}),-1);
      assert.ok(q.route);
    }
    assert.equal(new Set(q.options).size,3);
    assert.ok(q.options[q.answer]&&q.why&&q.limit&&q.refs.length);
    const page=log.article(i);
    assert.doesNotMatch(page,/undefined|^$/);
    assert.equal(page.match(/href="https:\/\//g).length,q.refs.length);
    assert.doesNotMatch(page,/class="right"/);
  }
});

test('tour works without browser storage, including wrong answers, retries and revisits',()=>{
  const a=fieldbook();
  assert.equal(a.next(),0);
  assert.equal(a.answer(0,stops[0].answer),false);
  for(const [i,q] of stops.entries()){
    a.visit(i);
    assert.equal(a.next(i),(i+1)%stops.length);
    assert.equal(a.answer(i,(q.answer+1)%3),false);
  }
  assert.equal(a.correct.size,0);
  for(const [i,q] of stops.entries()){
    assert.ok(a.answer(i,q.answer));
    assert.ok(a.answer(i,q.answer));
    assert.equal(a.correct.size,i+1);
    assert.equal(a.next(i),i===stops.length-1?-1:i+1);
  }
  assert.match(a.ledger(true,-1,''),/西市通/);
  assert.match(a.ledger(true,-1,''),/開始劇情探索/);
  assert.doesNotMatch(a.ledger(false,-1,''),/開始劇情探索/);
});

test('progress loads by stable id, tolerates invalid data and discards removed stops',t=>{
  let data='not JSON';
  const existing=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>data,setItem:(k,v)=>{data=v;}
  }});
  t.after(()=>{
    if(existing)Object.defineProperty(globalThis,'localStorage',existing);
    else delete globalThis.localStorage;
  });
  assert.equal(fieldbook().seen.size,0);
  data='{"gone":2,"cash":1,"silk":2}';
  const a=fieldbook();
  assert.deepEqual([...a.correct],['silk']);
  assert.equal(a.seen.size,2);
  a.visit(0);a.answer(0,stops[0].answer);
  const b=fieldbook();
  assert.deepEqual(b.correct,a.correct);
  assert.deepEqual(b.seen,a.seen);
});

test('the selected location previews a real scene without granting progress',async()=>{
  const log=fieldbook();
  const {access}=await import('node:fs/promises');
  for(const [i,q] of stops.entries()){
    await access(new URL('./assets/views/'+q.id+'.jpg',import.meta.url));
    const menu=log.ledger(true,0,'',i,-1,12.3);
    assert.ok(menu.includes('views/'+q.id+'.jpg'));
    assert.equal(menu.match(/aria-pressed="true"/g).length,1);
    assert.ok(menu.includes('data-command="track'+i+'"'));
    assert.ok(log.preview(i,i,-1,0).includes('data-command="note'+i+'"'));
    assert.equal(log.seen.size,0);
  }
});
