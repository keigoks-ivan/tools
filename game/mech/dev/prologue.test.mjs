// 開場鏡頭：每個鏡頭最多三行、每行六個字，圖檔要在而且夠小
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INTRO as zero } from '../zero/script.js';
import { INTRO as last, lastLineIntro } from '../lastline/script.js';

for (const [name, shots] of Object.entries({ zero, last, intact: lastLineIntro('intact'), damaged: lastLineIntro('damaged') })) {
  test(`開場 ${name}：四個鏡頭，字短、圖在`, () => {
    assert.equal(shots.length, 4);
    for (const s of shots) {
      assert.ok(s.say.length <= 3 && s.say.every(t => [...t].length <= 6), s.say.join());
      const kb = statSync(fileURLToPath(s.art)).size / 1024;
      assert.ok(kb > 5 && kb < 120, `${s.art} ${kb}`);
    }
  });
}
