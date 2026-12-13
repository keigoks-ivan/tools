import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { KL_STAGES } from '../kl/campaign.mjs';
import { IKARUGA_STAGES } from '../ikaruga/campaign.mjs';
import { TAIPEI_STAGES } from '../taipei/campaign.mjs';
import { Encounter, parse } from '../encounter.js';
import { createConvoy } from '../kl/traffic.mjs';
import { frameDistrict, missionCard } from '../district-brief.mjs';
import { stampBlocks } from '../district-light.mjs';
import { chapterScore } from '../audio.js';
import { CITY_THEMES, districtCue, districtScores } from '../district-score.mjs';

const campaigns = [KL_STAGES, TAIPEI_STAGES, IKARUGA_STAGES];

test('each side story opens over its own route, with elevation and branching reflected in the briefing', () => {
  const camera = new PerspectiveCamera(58, 16/9, .2, 9000);
  const districts = new Set();
  for (const stages of campaigns) for (const [i,stage] of stages.entries()) {
    const {route} = stage;
    const card = missionCard({...stage,enc:parse(route,i+1)},i+1,stages.length,'白隼');
    assert.doesNotMatch(card,/undefined|NaN|Infinity/);
    assert.equal(card.includes('stroke-dasharray'),!!route.fork);
    assert.equal(card.includes('空中航段'),!route.fork && route.secs.some(s=>s.altitude));
    districts.add(route.district || stage.battlefield);
    for (const t of [0,.5,1]) {
      frameDistrict(camera,stage,t,{height:()=>144});
      assert.ok([...camera.position,...camera.quaternion,...camera.projectionMatrix.elements].every(Number.isFinite));
      if(route.district==='grassland') assert.ok(camera.position.y>144);
    }
  }
  assert.equal(districts.size,21);
});

test('city arrangements are lazy, harmonised, and use a different final movement for each campaign', () => {
  let builds = 0;
  const bank = districtScores(cue=>{ builds++; return chapterScore(cue); });
  assert.equal(builds,0);
  for (const stage of campaigns.flat()) {
    const E=parse(stage.route,1),N=E.secs.length;
    const at=sec=>districtCue(stage,{E,N,sec});
    if(stage.battlefield==='landing') { assert.equal(at(0),stage.score); continue; }
    assert.equal(at(E.cp[0]),stage.score);
    assert.notEqual(at(0),at(N-2));
    assert.equal(at(N-2),at(N-1));
    for (const key of [at(0),at(N-1)]) {
      const score=bank[key]();
      assert.equal(score,bank[key]());
      assert.equal(score.len,24*16);
      for (const line of CITY_THEMES[key].theme) assert.equal(line.reduce((sum,[,d])=>sum+d,0),8,key);
      const chords=score.ev.flat().filter(e=>e.k==='pad');
      assert.equal(chords.length,24);
      assert.ok(chords.every(c=>c.n.length>=4 && c.n.every(Number.isFinite)));
    }
  }
  assert.equal(builds,6);
});

test('distant shadows extend away from sunlight and disappear with fallen buildings', () => {
  const map=new Uint8Array(512*512*2),sun=new Vector3(1,1,0).normalize();
  const box={x0:-9,x1:9,z0:-9,z1:9,bottom:0,top:42,bld:{st:0}};
  const at=x=>(256*512+256+x)*2;
  stampBlocks(map,[box],sun);
  assert.ok(map[at(3)]>0);
  assert.ok(map[at(-10)+1]>0);
  assert.equal(map[at(10)+1],0);
  box.bld.st=1;
  stampBlocks(map,[box],sun);
  assert.ok(!map.some(Boolean));
});

test('a pilot cannot skip a bus junction by flying to the next battle and a retry restores the selected road', () => {
  for (const def of KL_STAGES.filter(s=>s.route.fork)) for (const road of [0,1]) {
    const {route}=def, E=parse(route,1), fork=route.fork;
    const klConvoy=createConvoy(new Group(),route),pos=new Vector3();
    const C={def,player:{pos,flying:true},world:{klConvoy,height:()=>0},stats:{},lines(){},enemies:[]};
    const enc=new Encounter(C,E,fork.sector);
    enc.state='move';
    const next=E.pts[enc.cur.at];
    pos.set(next.x,70,next.z);
    enc.update(.05);enc.fx(.05);
    assert.equal(enc.convoyChoice,klConvoy);
    assert.equal(enc.wp,null);
    assert.equal(enc.ahead.length,0);
    const gate=klConvoy.gates[road];
    pos.set(gate.x,70,gate.z);
    enc.update(.05);
    assert.equal(enc.course,road);
    assert.equal(enc.convoyChoice,null);
    C.cp={klCourse:road};
    const restored=new Encounter(C,E,fork.sector+1);
    assert.equal(restored.E.secs[fork.sector].advance,road?fork.detour:route.advance[fork.sector]);
    assert.deepEqual(restored.E.secs.at(-1).boss,enc.E.secs.at(-1).boss);
    assert.equal(new Encounter(C,E,0).course,undefined);
  }
});
