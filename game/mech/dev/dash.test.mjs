// 第四章「全速」的數字：橫桿一定閃得過、隧道會收窄、段落與台詞符合規定。
import test from 'node:test';
import assert from 'node:assert/strict';
import { BARS, LEGS, TALL, TUBE, ARENA, WHALE, RAM, TOWER, HALF, PACE, squeeze, blocks, dodge, roof } from '../lastline/dash-plan.mjs';
import { MECH_CONFIGS } from '../lastline/script.js';

test('每一種橫桿照提示閃都過得去，而且提示的高度飛得到', () => {
  for (const [k, B] of Object.entries(BARS)) for (let h = 0; h < 90; h += 1) if (blocks(B, 0, h)) {
    const to = dodge(B, h); assert(!blocks(B, 0, to), `${k} 從 ${h} 閃到 ${to} 還是會撞`); assert(to >= 0 && to < ARENA.top, k);
  }
  assert(BARS.foot.y1 + TALL < BARS.high.y0 + 14, '人行橋上面到高架橋下面要鑽得過');
});
test('隧道：洞口前開始收，洞裡全收，出口慢慢放開', () => {
  assert.equal(squeeze(0), 0); assert.equal(squeeze(0, -900), 0); assert.equal(squeeze(0, 40), 1); assert.equal(squeeze(0, 900, -900), 1); assert.equal(squeeze(0, 900, 400), 0);
  let last = 0; for (let d = -500; d < 20; d += 5) { const k = squeeze(0, d); assert(k >= last - 1e-9 && k <= 1); last = k; }
  assert(roof(0) - TALL >= 12 && roof(14) - TALL > 7, '機體在隧道裡要有地方上下閃'); assert(roof(18) < TUBE.top);
});
test('每一段都有新東西；橫桿之間有時間反應；主塔避得開', () => {
  assert.equal(LEGS.length, 6); assert(LEGS.at(-1).whale); assert(LEGS.findIndex((L) => L.out) === LEGS.findIndex((L) => L.tube) + 1, '隧道後面要接出口');
  const R = LEGS.find((L) => L.rams).rams; for (const [u] of R) assert(Math.abs(u) < HALF - 3); assert((-66 - RAM.from) / RAM.speed > 6, '拖車衝過來要有時間打');
  for (const L of LEGS) { const t = L.bars.map((b) => b[1]); for (let i = 1; i < t.length; i++) assert(t[i] - t[i - 1] >= 4, L.title); for (const [k] of L.bars) assert(BARS[k]); }
  for (const L of LEGS) for (const [, u] of L.jets || []) assert(u > ARENA.u0 && u < ARENA.u1);
  assert(TOWER.leg - TOWER.wide > HALF && TOWER.gap / PACE > 8 && TOWER.beam[0] > BARS.foot.y1);
  assert.equal(WHALE.guns.length, 4); assert.equal(WHALE.engines.length, 8); assert.equal(new Set(WHALE.engines.map(String)).size, 8);
});
test('台詞最多六句，每一段有自己的檢查點，結束接第五章', () => {
  const c = MECH_CONFIGS[4]; assert.equal(c.waves.length, LEGS.length); assert.equal(c.next, 5); assert(c.dash);
  const n = c.start.lines.length + c.waves.reduce((a, w) => a + w.lines.length + w.talk.length, 0) + c.end.length; assert(n <= 6, `${n} 句`);
  for (const W of c.waves) assert(W.cp && W.go && W.repair >= 0);
});
