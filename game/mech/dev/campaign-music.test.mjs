import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldScores } from '../zero/campaign-score.mjs';
import { footCue, mechCue } from '../zero/campaign-cues.mjs';
import { MECH6 } from '../zero/script.js';
import { MECH_CONFIGS, drydockBreakoutConfig } from '../lastline/script.js';

test('both suites contain harmonized, distinct scores, and end before the credits leave', () => {
  const phrases = new Set();
  for (const [key, create] of Object.entries(fieldScores)) {
    const s = create(), events = s.ev.flat();
    assert.ok(s.orchestra);
    assert.ok(events.some(e => e.k === 'pad' && new Set(e.n).size >= 3), key);
    assert.ok(events.some(e => e.k === 'brass' && e.n.length === 3), key);
    const lead = events.filter(e => e.k === 'horn').slice(0, 12).map(e => [e.m, e.d]);
    const phrase = JSON.stringify(lead);
    assert.ok(!phrases.has(phrase), key);
    phrases.add(phrase);
    for (const e of events) {
      for (const m of e.n || (e.m != null ? [e.m] : [])) assert.ok(Number.isInteger(m) && m >= 24 && m <= 99, key);
      if (e.d != null) assert.ok(e.d > 0 && Number.isFinite(e.d), key);
    }
    if (!s.loop) assert.ok(s.len / 4 * 60 / s.bpm + s.tail < 20, key);
  }
});

test('key, power and alarm change the foot score after load as well as on pickup', () => {
  const at = (sequel, ch, done, scenic = false) => footCue(sequel, ch, new Set(done), scenic);
  assert.equal(at(false, 3, []), 'zNorth');
  assert.equal(at(false, 3, ['KEY'], true), 'zKey');
  assert.equal(at(false, 5, ['G3']), 'zIgnite');
  assert.equal(at(true, 1, []), 'lNight');
  assert.equal(at(true, 1, ['N4']), 'lAlarm');
  assert.equal(at(true, 2, ['K1']), 'lCold');
  assert.equal(at(true, 2, ['K1', 'K2']), 'lFreeze');
  assert.equal(at(true, 3, ['F', 'F2']), 'lBoot');
  assert.notEqual(at(false, 1, [], true), at(true, 1, [], true));
});

test('boss music starts at contact, the highway chase and the drydock have separate music', () => {
  assert.equal(mechCue(false, MECH6, 0, true), 'zHound');
  assert.equal(mechCue(false, MECH6, MECH6.waves.length - 1, false), 'zPursuit');
  assert.equal(mechCue(false, MECH6, 3, true), 'zHound'); assert.equal(mechCue(false, MECH6, MECH6.waves.length - 1, true), 'zDuel');
  const convoy = MECH_CONFIGS[4];
  assert.equal(mechCue(true, drydockBreakoutConfig(convoy, {}), 1, true), 'lBreak');
  assert.equal(mechCue(true, convoy, 0, true), 'lRush'); assert.equal(mechCue(true, convoy, 3, true), 'lBreak');
  assert.equal(mechCue(true, convoy, 5, false), 'lRush'); assert.equal(mechCue(true, convoy, 5, true), 'lWhale');
  assert.equal(mechCue(true, MECH_CONFIGS[5], 0, true), 'lBarrage'); assert.equal(mechCue(true, MECH_CONFIGS[5], 3, true), 'lBarrage'); assert.equal(mechCue(true, MECH_CONFIGS[5], 4, true), 'lBreak'); assert.equal(mechCue(true, MECH_CONFIGS[5], 5, true), 'lWhale'); assert.equal(mechCue(true, MECH_CONFIGS[6], 0, true), 'lLeap'); assert.equal(mechCue(true, MECH_CONFIGS[6], 3, true), 'lWhale'); assert.equal(mechCue(true, MECH_CONFIGS[6], 4, true), 'lWhale'); assert.equal(mechCue(true, MECH_CONFIGS[6], 5, true), 'lCaptain');
  const final = MECH_CONFIGS[7];
  assert.equal(mechCue(true, final, 0, true), 'lBeast'); assert.equal(mechCue(true, final, 5, true), 'lBeast');
  for (const k of [2, 3]) assert.equal(mechCue(true, final, k, true), 'lWhale');
});
