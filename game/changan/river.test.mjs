import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeRiver, investigate, makeRiver, riverPanel, riverPlaces, riverSpawn } from './river.js';
import { available, campaign, campaignNear, checked, newChapter, opening } from './campaign.js';

const proof=['rub','align','0'];
const saved=r=>decodeRiver(JSON.stringify(r));

test('both entrances offer all three paths, with a separate film, location and first lead',()=>{
  assert.equal(opening(null),'./assets/empty-market.mp4');
  for(const origin of ['stay','return']){
    const r=newChapter(2,{origin});
    assert.equal(opening(r),'./assets/river-'+origin+'.mp4');
    assert.equal(r.selected,origin==='stay'?2:1);
    assert.equal(riverSpawn(r).z>0,origin==='stay');
    assert.notEqual(riverPanel(r,'arrival').body,riverPanel(makeRiver(origin==='stay'?'return':'stay'),'arrival').body);
    for(const i of [0,1,2]){
      assert.match(riverPanel(r,'arrival').body,new RegExp('river-pin'+i));
      assert.equal(campaignNear(r,riverPlaces[i]),i);
    }
    assert.equal(campaignNear(r,{...riverPlaces[1],y:0}),-1);
    assert.equal(campaignNear(r,riverPlaces[4]),-1);
  }
});

test('any path opens the warehouse, including when the journal is saved after every action',()=>{
  for(const origin of ['stay','return'])for(const i of [0,1,2])for(const ending of ['market','studio']){
    let r=makeRiver(origin);r.started=true;
    function step(at,choice,expected=true){
      const before=structuredClone(r);
      assert.equal(investigate(r,at,choice),expected);
      if(!expected)assert.deepEqual(r,before);
      const copy=saved(r);assert.deepEqual(copy,r);r=copy;
    }
    step(3,'open',false);step(4,'flip',false);step(i,'bad',false);
    assert.equal(available(r,4),false);
    step(i,proof[i]);step(i,proof[i],false);
    assert.equal(checked(r,i),true);
    assert.equal(r.selected,3);
    assert.match(riverPanel(r,3).actions,/river-open/);
    step(3,'open');step(3,'open',false);
    assert.equal(available(r,3),false);
    assert.equal(available(r,4),true);
    for(let n=0;n<3;n++){
      step(4,ending,false);step(4,'flip');
      assert.equal(r.lights,n+1);
    }
    step(4,'flip',false);step(4,ending);
    assert.ok(r.done);assert.equal(checked(r,4),true);
    for(const other of [0,1,2])if(other!==i)step(other,proof[other]);
    assert.equal(r.found.length,3);
    assert.equal(r.ending,ending);
    step(4,ending==='studio'?'market':'studio',false);
    for(const j of r.found){
      const report=riverPanel(r,j);
      assert.match(report.body,/https:\/\//);
      assert.ok(report.body.includes(riverPlaces[j].proof));
    }
  }
});

test('a clean replay and malformed data cannot fabricate an open door or unearned lamps',()=>{
  for(const data of ['',null,'[1,2]','{}','{"origin":"bad"}'])assert.equal(decodeRiver(data),null);
  const fresh=makeRiver('stay');
  assert.deepEqual(saved({...fresh,lights:3,open:true,ending:'market',found:[2]}),fresh);
  const r=saved({...fresh,found:['bad',3,-1],started:true,open:true,lights:3,done:true,ending:'market',selected:4});
  assert.deepEqual(r,{...fresh,started:true});
  const cleaned=saved({...r,found:[2,2,0,false,'1'],selected:10});
  assert.deepEqual(cleaned.found,[2,0]);assert.equal(cleaned.selected,3);
  assert.deepEqual(newChapter(2,cleaned),fresh);
});

test('the same run survives blocked storage, and valid local checkpoints keep their path',()=>{
  const r=makeRiver('return');r.started=true;investigate(r,1,'align');
  const offline=campaign(null);
  assert.equal(offline.save(r),false);assert.deepEqual(offline.latest,r);
  let raw='not-json';
  const storage={getItem:()=>raw,setItem:(_,s)=>{raw=s;}};
  const journal=campaign(storage);assert.equal(journal.latest,null);
  assert.equal(journal.save(r),true);
  const restored=campaign(storage);
  assert.deepEqual(restored.latest,r);assert.deepEqual(restored.saves.get(2),r);
  raw='{"latest":2,"saves":{"2":{"origin":"stay","chapter":5}}}';
  assert.equal(campaign(storage).saves.size,0);
});
