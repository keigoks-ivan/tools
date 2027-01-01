import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../combat.js';
test('all ten standard times stay within ten to twenty minutes', () => {
  assert.equal(STAGES.length, 10); for (const s of STAGES) assert.ok(s.enc.par >= 600 && s.enc.par <= 1200, s.name + ' ' + s.enc.par);
});
