import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE_DATA as STAGES } from '../stages.js';

const all = (s) => [s.start, s.end, ...(s.route?.secs || []).flatMap((c) => [c.go, c.lines, c.clear, c.boss?.intro, c.boss?.half, c.boss?.low, c.boss?.down, ...(c.beats || []).map((b) => b.lines)])].flatMap((l) => l || []);
test('本篇每關對白不超過六句，每句都短；任務說明最多兩行', () => {
  for (const [i, s] of STAGES.entries()) {
    if (i === 6) continue;   // 第 7 關維持原本的對白
    const L = all(s); assert.ok(L.length <= 6, `第 ${i + 1} 關 ${L.length} 句`); for (const [, t] of L) assert.ok(t.length <= 20, t);
    assert.ok(s.brief.length <= 2, `第 ${i + 1} 關說明 ${s.brief.length} 行`); for (const b of s.brief) assert.ok(b.length <= 26, b);
  }
});
