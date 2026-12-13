import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldbook, stops, nearby } from './fieldbook.js';

test('every stop has its own place, an interactive exhibit, an illustration and citations',()=>{
  const log=fieldbook();
  assert.equal(new Set(stops.map(q=>q.id)).size,stops.length);
  for(const [i,q] of stops.entries()){
    assert.equal(nearby(q),i,q.id);
    if(q.y){
      assert.equal(nearby({...q,y:0}),-1);
      assert.ok(q.route);
    }
    assert.ok(q.see&&q.finding);
    assert.ok(q.why&&q.limit&&q.refs.length);
    const page=log.article(i);
    assert.doesNotMatch(page,/undefined|^$/);
    assert.equal(page.match(/href="https:\/\//g).length,q.refs.length);
    assert.ok(page.includes('data-evidence="'+q.id+'"'));
    assert.doesNotMatch(page,/reply|答對|答錯|選擇題/);
  }
});

test('tour works without browser storage, including repeat inspections and revisits',()=>{
  const a=fieldbook();
  assert.equal(a.next(),0);
  assert.equal(a.collect(0),false);
  for(const i of stops.keys()){
    a.visit(i);
    assert.equal(a.next(i),(i+1)%stops.length);
  }
  assert.equal(a.collected.size,0);
  for(const i of stops.keys()){
    assert.ok(a.collect(i));
    assert.ok(a.collect(i));
    assert.equal(a.collected.size,i+1);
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
  assert.deepEqual([...a.collected],['silk']);
  assert.equal(a.seen.size,2);
  a.visit(0);a.collect(0);
  const b=fieldbook();
  assert.deepEqual(b.collected,a.collected);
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
