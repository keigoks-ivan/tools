import test from 'node:test';
import assert from 'node:assert/strict';
import { escortSupport } from '../lastline/campaign-support.mjs';
import { ENCOUNTERS } from '../lastline/script.js';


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
