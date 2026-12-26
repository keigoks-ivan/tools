import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseOnLeave } from '../leave-page.mjs';
test('leaving frees the graphics memory once, and coming back to a kept page reloads it', () => {
  const on = {}, log = [], win = { addEventListener: (k, f) => on[k] = f, location: { reload: () => log.push('reload') } };
  releaseOnLeave({ setAnimationLoop() {}, forceContextLoss: () => log.push('lost'), dispose: () => log.push('dispose') }, win);
  assert.ok(on.unload); on.pagehide(); on.pagehide(); assert.deepEqual(log, ['lost', 'dispose']);
  on.pageshow({ persisted: false }); assert.equal(log.length, 2); on.pageshow({ persisted: true }); assert.equal(log[2], 'reload');
});
