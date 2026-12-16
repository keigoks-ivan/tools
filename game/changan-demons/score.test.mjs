import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { regions } from './regions.js';
import { siege } from './siege.js';
import { thousand } from './thousand.js';
import { capital } from './luoyang.js';
import { liang } from './liangzhou.js';
import { dun } from './dunhuang.js';
import { jin } from './taiyuan.js';
import { score } from './score/tracks.js';

test('the opening and each battlefield have a distinct loop and both endings play once', () => {
  const loops = ['title', ...regions.map(r => r.id), siege.id, thousand.id, capital.music, jin.music, liang.music, dun.music];
  const hashes = new Set();
  for (const id of [...loops, 'victory', 'defeat']) {
    const track = score[id];
    assert.ok(track?.title, id);
    assert.equal(track.loop, loops.includes(id));
    if (track.loop) assert.ok(track.loopStart > 0 && track.loopEnd > track.loopStart, id);
    const data = readFileSync(new URL(track.file, import.meta.url));
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 10);
    assert.equal(track.hash, hash, id);
    assert.ok(!hashes.has(hash), id);
    hashes.add(hash);
  }
});
