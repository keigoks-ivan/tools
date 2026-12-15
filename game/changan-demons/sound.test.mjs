import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, moments, rules } from './sound.js';
import { grade, scorecard } from './triumph.js';
import { kit } from './foley/kit.js';
import { score } from './score/tracks.js';
import { existsSync } from 'node:fs';

const hero={x:640,y:500,character:'violet'};
const blow=(n,source='attack',dead=true)=>[{type:'slash',kind:source,combo:1},
  ...Array.from({length:n},(_,i)=>({type:'hit',enemyId:i+1,source,x:660+i,y:500})),
  ...(dead?Array.from({length:n},(_,i)=>({type:'kill',enemyId:i+1,role:'grunt',x:660+i,y:500})):[])];
const heard=(events,scene={hero})=>arrange(events,scene,new Map(),()=>.5).cues;

test('one swing through a crowd is one weighty blow, never one voice per enemy',()=>{
  const one=heard(blow(1)),many=heard(blow(14,'heavy'));
  assert.ok(many.length>one.length&&many.length<22);
  assert.ok(many.some(c=>c.id==='boom')&&many.some(c=>c.id==='taiko')&&!one.some(c=>c.id==='boom'));
  const weight=l=>l.filter(c=>['cut','chop','thump'].includes(c.id)).reduce((n,c)=>n+c.gain,0);
  assert.ok(weight(many)>weight(one));
  assert.ok(many.filter(c=>c.id==='fall').every(c=>c.delay>.3));
});

test('a strike can be read by ear: clappers before it, steel when it is broken',()=>{
  const ids=e=>heard([{x:700,y:500,...e}]).map(c=>c.id);
  assert.deepEqual(ids({type:'telegraph',role:'elite'}),['clap','clap']);
  assert.deepEqual(ids({type:'telegraph',role:'grunt'}),[]);
  assert.ok(ids({type:'guardBreak',enemyId:3}).includes('clash'));
});

test('far sounds are fainter and sit on the side they come from',()=>{
  const at=(x,eye)=>heard([{type:'guard',x,y:500}],{hero,eye})[0];
  assert.ok(at(2000).gain<at(700).gain);
  // Looking north from the south, the east is on the right.
  assert.ok(at(900,Math.PI/2).pan>0&&at(380,Math.PI/2).pan<0);
});

test('every cue and every scene has a recording behind it',()=>{
  const used=new Set([...Object.values(moments).flat().map(c=>c.id),...Object.keys(rules)]);
  for(const id of used)assert.ok(kit.sounds[id]?.length,id);
  for(const [id,entry] of Object.entries(score)){
    assert.ok(existsSync(new URL(entry.file,import.meta.url)),id);
    if(entry.loop)assert.ok(entry.loopEnd>entry.loopStart);
    if(entry.boss)assert.ok(score[entry.boss],id);
  }
  for(const b of Object.values(kit.beds))assert.ok(existsSync(new URL('./foley/'+b.file,import.meta.url)));
});

test('the verdict rewards big sweeps, long chains, few wounds and a quick hand',()=>{
  assert.equal(grade({cleave:15,streak:200,wounds:0,pace:120}).rank,3);
  assert.equal(grade({cleave:2,streak:10,wounds:300,pace:9}).rank,0);
  assert.match(grade({cleave:15,streak:200,wounds:300,pace:120}).tip,/閃開/);
  const card=scorecard(),a={streak:9,kills:30,time:60,hero:{maxHp:100}};
  card.start();card.read([...blow(6),{type:'hurt',damage:20}],a);
  const r=card.result(a);
  assert.equal(r.rows.find(m=>m.key==='cleave').value,6);
  assert.equal(r.rows.find(m=>m.key==='wounds').value,20);
});
