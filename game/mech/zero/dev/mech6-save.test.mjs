import test from 'node:test';
import assert from 'node:assert/strict';
import { MECH6 } from '../script.js';
import { sortieSave } from '../mech6.js';

function fixture(checkpoint) {
  const data = { checkpoint };
  const load = (resumeSave = true, S = { MECH6 }) => sortieSave({
    S, resumeSave, readSave: key => data[key],
    writeSave: (key, value) => { data[key] = value; }
  });
  return { data, load };
}

test('蒼焰八波交戰與趕路各還原至上一次落點，勝利才結束續玩', () => {
  const { data, load } = fixture({ chapter: 6 });
  const game = load();
  assert.equal(game.resume, null);
  let last = MECH6.restart;
  for (const [k, w] of MECH6.waves.entries()) {
    if (w.go) {
      game.save(k, true, false);
      assert.deepEqual(load().resume, { wave: k, cp: last, fled: false });
      last = { x: w.cp[0], z: w.cp[1], yaw: w.cp[2] };
      assert(Math.hypot(last.x-w.go[0], last.z-w.go[1]) < w.go[2]);
    }
    game.save(k, false, false);
    assert.deepEqual(load().resume, { wave: k, cp: last, fled: false });
    if (w.boss?.flee) {
      game.save(k, false, true);
      assert.deepEqual(load().resume, { wave: k, cp: last, fled: true });
    }
    assert.equal(load(false).resume, null);
    assert.equal(data.clear, undefined);
  }
  game.win();
  assert.equal(data.clear, 1);
  assert.equal(data.checkpoint, null);
});

test('舊紀錄、錯誤波次與外部位置無法改變出擊點', () => {
  for (const cp of [null, { chapter: 5, wave: 1 }, { chapter: 6 }, { chapter: 6, wave: -1 },
    { chapter: 6, wave: 2.5 }, { chapter: 6, wave: '3' }, { chapter: 6, wave: MECH6.waves.length }]) {
    const { data, load } = fixture(cp);
    assert.equal(load().resume, null);
    assert.deepEqual(data.checkpoint, cp);
  }
  const { load } = fixture({ chapter: 6, wave: 0, gate: true, cp: [300, -500], fled: true });
  assert.deepEqual(load().resume, { wave: 0, cp: MECH6.restart, fled: false });
});

test('失落防線與試玩版自行處理檢查點和結局', () => {
  const { data, load } = fixture({ chapter: 6, wave: 2, support: ['rescue'] });
  for (const SAVE_KEY of ['lastline', 'ironDemo']) assert.equal(load(true, { MECH6, SAVE_KEY }), null);
  assert.equal(load(true, { MECH6: { ...MECH6, mission: 'other' } }), null);
  assert.deepEqual(data, { checkpoint: { chapter: 6, wave: 2, support: ['rescue'] } });
});

test('舊版第六章救援作業存檔直接回到所在戰區，接戰後只存戰鬥進度',()=>{
  for(const wave of [1,2,4,5,6]){
    const {data,load}=fixture({chapter:6,wave,gate:true,job:{wave,level:2},sortieAid:{crew:1}});
    const game=load(),[x,z,yaw]=MECH6.waves[wave].cp;
    assert.deepEqual(game.resume.cp,{x,z,yaw});
    game.save(wave,false,false);
    assert.deepEqual(data.checkpoint,{chapter:6,wave,gate:false,fled:false});
  }
});
