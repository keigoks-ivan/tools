import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laterChapters, restoreLater } from './chapters.js';

const {panel,points,init,spawn}=laterChapters[3];
function begin(ending){
  const r={chapter:3,origin:'return',found:[0,2],ending,open:true,lights:3};
  init(r);
  return r;
}
function restore(r){
  const data=JSON.parse(JSON.stringify(r));
  const result=begin(r.ending);restoreLater(result,data);
  assert.deepEqual(result,r);
  return result;
}
const accessible=r=>points.flatMap((q,i)=>q.enabled(r)?[i]:[]);

test('two households can answer in either order and save their own lamps',()=>{
  for(const first of [0,1]){
    let r=begin('market');
    assert.deepEqual(accessible(r),[0,1]);
    assert.ok(spawn(r).z>0);
    assert.match(panel(r,first).body,/story-call/);
    assert.match(panel(r,first,'call1').body,/熄|滅/);
    assert.equal(r.wicks,0);
    const answer=['call2','call0'];
    assert.equal(panel(r,first,answer[first]).sound,'lamp');
    assert.equal(r.selected,1-first);
    r=restore(r);
    panel(r,first,answer[first]);
    assert.equal(r.selected,1-first);
    panel(r,1-first,answer[1-first]);
    assert.equal(r.wicks,3);assert.equal(r.selected,3);
    assert.deepEqual(accessible(r),[0,1,3]);
    restore(r);
  }
});

test('backing paper holds separate marks from each direction, with no shortcut through the shops',()=>{
  for(const first of ['left','right']){
    let r=begin('studio');
    assert.deepEqual(accessible(r),[2]);
    assert.ok(spawn(r).z<0);
    panel(r,0,'call2');panel(r,1,'call0');
    assert.equal(r.wicks,0);
    panel(r,2,'trace');assert.equal(r.press,0);
    panel(r,2,first);panel(r,2,'trace');
    r=restore(r);
    panel(r,2,'trace');assert.equal(r.traced,false);
    panel(r,2,first==='left'?'right':'left');
    assert.match(panel(r,2,'trace').body,/滿，去餅家，未歸/);
    assert.deepEqual(accessible(r),[2,3]);
    assert.equal(r.selected,3);
    restore(r);
  }
});

function toOven(){
  const r=begin('market');
  panel(r,0,'call2');panel(r,1,'call0');
  return r;
}

test('size and burn orientation both need to match before the knock, then either choice reaches the window',()=>{
  for(const call of ['answer','lift']){
    let r=toOven();
    panel(r,3,'answer');assert.equal(r.knocked,false);
    panel(r,3,'turn');panel(r,3,'fit');assert.equal(r.bread,0);
    r=restore(r);
    panel(r,3,'turn');panel(r,3,'swap');panel(r,3,'fit');assert.equal(r.bread,0);
    panel(r,3,'turn');
    const p=panel(r,3,'fit');assert.equal(p.sound,'knock3');assert.match(p.body,/三次輕敲/);
    assert.equal(panel(r,3,'listen').sound,'knock3');
    r=restore(r);
    panel(r,3,call);
    assert.equal(r.knocked,call==='answer');
    assert.equal(r.selected,4);assert.equal(r.done,false);
    assert.match(panel(r,4).actions,/story-compare/);
    assert.match(panel(r,4,'compare').body,/拿什麼押/);
    assert.ok(r.done);
    assert.deepEqual(r.found,[0,2]);assert.equal(r.lights,3);
    const after=restore(r);
    panel(after,3,'wait');panel(after,3,call==='answer'?'lift':'answer');
    assert.deepEqual(after,r);
    assert.match(panel(after,'log').body,/阿滿/);
    init(after);assert.deepEqual(after,begin('market'));
  }
});

test('the child answers on a second try, but a locked point cannot be acted on',()=>{
  const r=begin('market');
  panel(r,3,'swap');panel(r,3,'turn');panel(r,3,'fit');panel(r,4,'compare');
  assert.deepEqual(r,begin('market'));
  panel(r,0,'call2');panel(r,1,'call0');
  for(const choice of ['swap','turn','fit','lift','wait'])panel(r,3,choice);
  assert.equal(r.bread,1);assert.equal(points[4].enabled(r),false);
  assert.equal(panel(r,3,'answer').sound,'knock1');
  assert.equal(r.knocked,true);
  restore(r);
});

test('a malformed checkpoint cannot grant an ending or inject text into a clue',()=>{
  const r=begin('studio');
  restoreLater(r,{selected:4,traced:'x',press:['3'],bread:3,knocked:true,done:true,wicks:'<b>bad</b>',halves:3});
  assert.deepEqual(r,begin('studio'));
  for(const view of ['arrival','log',0,1,2,3,4,5]){
    const page=panel(r,view);
    assert.ok(page.where&&page.title&&page.body);
    assert.doesNotMatch(page.body,/undefined|<b>bad/);
  }
});
