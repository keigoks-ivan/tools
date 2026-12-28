import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEscortSupport, escortSupport } from '../lastline/campaign-support.mjs';
import { ENCOUNTERS, MECH_CONFIGS } from '../lastline/script.js';

const plan = (chapter, ledger) => applyEscortSupport(MECH_CONFIGS[chapter], escortSupport(ledger));
const timings = (config, wave) => config.waves[wave].operation.points.map(point => point.seconds);

test('護送支援只讀作業成果與有效的廣播收據，已存組合優先', () => {
  const drydock = { crane: true, cooling: true, boot: true };
  const ledger = {
    ...drydock, alarm: true, permit: 1, engineer: false, other: true, broadcast: true,
    vehicleSupport: ['ground-crew', 'quiet-channel', 'ground-crew', 'first-aid', null],
  };
  assert.deepEqual(escortSupport(ledger), { ...drydock, alarm: true, vehicleSupport: ['quiet-channel', 'ground-crew'] });
  assert.deepEqual(escortSupport(ledger, {}), {});
  assert.deepEqual(escortSupport(ledger, null), {});
  const saved = { permit: true, broadcast: { evidence: false, manifest: true, other: true } };
  assert.deepEqual(escortSupport(ledger, saved), { permit: true, broadcast: { evidence: false, manifest: true } });
  assert.deepEqual(escortSupport({ broadcast: { evidence: true } }), {});
  assert.deepEqual(escortSupport(), {});
  const earned = Object.fromEntries(ENCOUNTERS.filter(e => e.operation?.reward).map(e => [e.operation.reward, true]));
  assert.deepEqual(escortSupport(earned), earned);
});

test('第 6、7 章沿原場地運用工程隊、雙授權、醫療成果及港外廣播', () => {
  assert.deepEqual(timings(plan(6, { engineer: true, crew: true }), 1), [2, 5]);
  assert.deepEqual(timings(plan(6, { engineer: true, crew: true }), 2), [20]);
  assert.deepEqual(timings(plan(6, {}), 1), [4, 5]);
  assert.deepEqual(timings(plan(6, {}), 2), [26]);
  const ordinary = plan(7, { broadcast: true });
  assert.deepEqual(timings(ordinary, 0), [4, 4]);
  assert.deepEqual(timings(ordinary, 1), [30]);
  assert.deepEqual(timings(plan(7, { permit: true }), 0), [2, 4]);
  assert.deepEqual(timings(plan(7, { auth: true }), 0), [4, 2]);
  assert.deepEqual(timings(plan(7, { medics: true, manifest: true }), 1), [22]);
  const supported = plan(7, {
    permit: true, auth: true, medics: true, manifest: true,
    vehicleSupport: ['oxygen-reserve', 'safe-cargo'], broadcast: { evidence: false, manifest: false },
  });
  assert.deepEqual(timings(supported, 0), [2, 2]);
  assert.deepEqual(timings(supported, 1), [17]);
  assert.deepEqual(timings(supported, 2), [6]);
  assert.deepEqual(supported.waves[2].reinforce, ordinary.waves[2].reinforce.slice(0, -1));
  assert.equal(supported.waves[2].list, ordinary.waves[2].list);
  assert.equal(ordinary.waves[2].reinforce.length, 2);
});
