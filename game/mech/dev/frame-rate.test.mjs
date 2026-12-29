import test from 'node:test';
import assert from 'node:assert/strict';
import { RefreshGate, RATE } from '../frame-rate.mjs';
// 模擬螢幕：每 1/hz 秒回呼一次；畫一張要 cost 毫秒，來不及就錯過幾次更新
function play(hz, cost, sec, G = new RefreshGate(), t = 0) {
  const unit = 1000 / hz, drawn = []; const end = t + sec * 1000;
  while (t < end) { if (G.ready(t)) { drawn.push(t); t += unit * Math.max(1, Math.ceil(cost / unit)); } else t += unit; }
  return { G, t, gaps: drawn.slice(1).map((x, i) => x - drawn[i]) };
}
const steady = (r) => { const g = r.gaps.slice(-60); return Math.max(...g) - Math.min(...g) < .01; };
test('每張間隔一樣長：165、144、120、240 赫茲都落在 60 到 125 格', () => {
  for (const [hz, want] of [[60, 60], [75, 75], [120, 120], [144, 72], [165, 82.5], [240, 120]]) { const r = play(hz, 3, 40); assert(Math.abs(r.G.fps - want) < 1, `${hz} → ${r.G.fps}`); assert(steady(r)); assert(r.G.fps <= RATE.top + 1); }
});
test('跑不動時還是等間隔，不會掉到一半', () => {
  let r = play(120, 11, 60); assert(steady(r)); assert(Math.abs(r.gaps.at(-1) - 1000 / 60) < .1);
  r = play(165, 15, 60); assert(steady(r)); assert(Math.abs(r.gaps.at(-1) - 1000 / 55) < .1);
  r = play(60, 25, 40); assert(steady(r)); assert(Math.abs(r.gaps.at(-1) - 1000 / 30) < .1);
  // 時快時慢：退到穩的那一檔，不會每幾秒跳一次
  const G = new RefreshGate(); let t = 0, i = 0, n = []; const unit = 1000 / 165; while (t < 40000) { if (G.ready(t)) { t += unit * (++i % 4 ? 1 : 3); n.push(G.n); } else t += unit; } assert.equal(G.n, 3); assert(new Set(n.slice(-1200)).size === 1);
});
test('視窗拖到別的螢幕會重新對齊', () => {
  let r = play(165, 3, 30); r = play(60, 3, 20, r.G, r.t); assert(steady(r)); assert(Math.abs(r.gaps.at(-1) - 1000 / 60) < .1);
  r = play(165, 3, 20, r.G, r.t); assert(steady(r)); assert(Math.abs(r.gaps.at(-1) - 2000 / 165) < .1);
});
test('切走分頁再回來不會誤判成掉格', () => { const r = play(120, 3, 40), n = r.G.n; const q = play(120, 3, 10, r.G, r.t + 9000); assert.equal(q.G.n, n); });
