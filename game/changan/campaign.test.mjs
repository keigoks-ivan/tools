import { test } from 'node:test';
import assert from 'node:assert/strict';
import { available, campaign, campaignNear, chapters, newChapter, opening } from './campaign.js';
import { investigate, makeRiver } from './river.js';

test('both destinations unlock a distinct third chapter without mutating the warehouse save',()=>{
  for(const ending of ['market','studio']){
    let raw;
    const storage={getItem:()=>raw,setItem:(_,s)=>{raw=s;}};
    const journal=campaign(storage);
    const river=makeRiver('return');river.started=true;
    investigate(river,2,'0');investigate(river,3,'open');
    for(let i=0;i<3;i++)investigate(river,4,'flip');
    investigate(river,4,ending);
    journal.save(river);
    const r=newChapter(3,river);r.started=true;
    assert.notEqual(r.found,river.found);
    assert.equal(r.ending,ending);assert.equal(r.done,false);
    assert.equal(opening(r),'./assets/bread.mp4');
    const i=ending==='market'?0:2;
    assert.equal(r.selected,i);
    assert.equal(available(r,3),false);assert.equal(available(r,4),false);
    assert.equal(campaignNear(r,chapters[3].points[i]),i);
    chapters[3].panel(r,i,i===0?'call2':'left');
    journal.save(r);
    const restored=campaign(storage);
    assert.deepEqual(restored.latest,r);
    assert.deepEqual(restored.saves.get(2),river);
    assert.equal(restored.saves.get(2).done,true);
    restored.save(newChapter(2,river));
    assert.deepEqual(campaign(storage).saves.get(3),r);
    assert.equal(campaign(storage).latest.started,false);
  }
});

test('a fabricated third chapter cannot be resumed without a previous delivery',()=>{
  const invalid={...makeRiver('stay'),chapter:3,started:true,done:true};
  const storage={getItem:()=>JSON.stringify({latest:3,saves:{3:invalid}})};
  const journal=campaign(storage);
  assert.equal(journal.latest,null);assert.equal(journal.saves.size,0);
});
