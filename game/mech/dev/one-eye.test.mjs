// 獨眼：每一段路都要有對應的追法，鐵門擋得住也打得開
import test from 'node:test';
import assert from 'node:assert/strict';
import { GATE, zoneOf } from '../zero/one-eye.mjs';
import { ENCOUNTERS } from '../zero/script.js';

const at = (x, z, y = 0) => ({ x, y, z }), done = (...ids) => new Set(ids);
test('第一章每一段路，獨眼都知道玩家在哪一區', () => {
  for (const [p, d, want] of [
    [at(-111, -88), done(), 'shop'], [at(-101, -80, 4), done(), 'home'], [at(-106, -76, 8), done(), 'roof'],
    [at(-108.4, -70), done(), 'diner'], [at(-91.5, -76), done(), 'alley'], [at(-78, -70), done('A', 'B'), 'garage'],
    [at(-75, -50), done('A', 'B', 'B2'), 'plaza'], [at(-63, -56), done('A', 'B', 'B2', 'C'), 'post'], [at(-90, -72, -5.6), done('A', 'B', 'B2', 'C', 'C2'), 'under'],
  ]) assert.equal(zoneOf(p, d), want, JSON.stringify(p));
});
test('引它開砲的位置在鐵門的命中範圍內，要兩砲才會開', () => {
  const step = ENCOUNTERS.find(e => e.id === 'C').operation.steps({ journeyState: {} })[0], [x, z] = step.at;
  assert(Math.hypot(x - GATE.x, z - GATE.z) < GATE.reach - 2); assert.equal(GATE.hits, 2); assert.equal(typeof step.auto, 'function');
});
test('第一章對白不超過六句', () => {
  let n = 0; const count = e => { n += (e.lines?.length || 0) + (e.done?.length || 0); for (const s of e.operation?.steps?.({ journeyState: {} }) || []) if (s.say) n++; };
  ENCOUNTERS.filter(e => e.ch === 1).forEach(count); assert(n + 2 <= 6, `${n + 2} 句`);
});
