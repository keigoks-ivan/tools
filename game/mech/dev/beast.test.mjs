// 第七章「巨獸」的數字：手拍得到、掃得過、手臂衝得完、閘門過得去、台詞夠短。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PIER, BEAST, SLAM, SWEEP, RUN, RUNS, VENT, FINS, FIN, GUT, RINGS, LEGS, CHARGE, PALM, BOXES, SWARM, BACK, CRAWL, MOUTH, HEART, solve, slamSpot, wristFor, gap, wrap } from '../lastline/beast-plan.mjs';
import { MECH_CONFIGS, CHAPTERS } from '../lastline/script.js';

test('兩隻手合起來拍得到整條長堤，手腕搆得到、手肘的長度算得對', () => {
  for (let u = PIER.x0 + 20; u <= PIER.x1 - 20; u += 10) assert([-1, 1].some((s) => slamSpot(s, u, 10)[0] === u), `${u}`);
  const P = {}, E = {}, U = BEAST.reach - BEAST.fore; for (const s of [-1, 1]) for (const u of [0, 60, 140]) { const [a, z] = slamSpot(s, s * u, 20), [x, y, w] = wristFor(s, a, z, 8), S = { x: s * BEAST.shoulder[0], y: BEAST.shoulder[1], z: BEAST.z + BEAST.shoulder[2] }; solve(S, { x, y, z: w }, U, BEAST.fore, { x: s, y: 1, z: 0 }, E, P); assert(Math.abs(Math.hypot(E.x - S.x, E.y - S.y, E.z - S.z) - U) < 1e-6); assert(Math.abs(Math.hypot(P.x - E.x, P.y - E.y, P.z - E.z) - BEAST.fore) < 1e-6); }
});
test('每一招出手前都看得到；掃過來跳得過', () => { assert(SLAM.aim >= 1 && SWEEP.warn >= 1.2 && SWEEP.high < 60 && PALM.after.every((n) => n > 0) && CHARGE >= 25); });
test('手臂上的東西：一次只擋一種路，噴火旁邊站得下，鐵齒跳得過', () => {
  assert(RUN.jump * RUN.jump / (2 * RUN.g) > RUN.clear);
  for (const R of RUNS) { for (let i = 1; i < R.length; i++) assert(R[i][0] >= R[i - 1][0]); assert(R.at(-1)[0] < .92 && R[0][0] > .1); for (const [k, kind, a] of R) { const same = R.filter((q) => q[0] === k && q[1] === 'vent').map((q) => q[2]); if (kind === 'vent') { let free = false; for (let x = -RUN.wide; x <= RUN.wide; x += .05) if (same.every((v) => Math.abs(x - v) > VENT + RUN.body)) free = true; assert(free, `${k}`); } else if (kind === 'bar') assert(R.every((q) => q[0] === k || Math.abs(q[0] - k) > .035)); assert(Math.abs(a) <= RUN.wide); } }
});
test('身體裡的閘門：每一個都過得去，下一個來得及轉過去', () => {
  const inside = (r) => { const o = []; for (let a = 0; a < Math.PI * 2; a += .05) for (let d = 7; d <= GUT.lane; d += 2) if (gap(r, Math.cos(a) * d, Math.sin(a) * d, 2.5)) o.push([Math.cos(a) * d, Math.sin(a) * d]); return o; };
  RINGS.forEach((r, i) => { const A = inside(r); assert(A.length, `${i}`); if (i) { const t = (r[0] - RINGS[i - 1][0]) / GUT.speed; assert(t > .7); const B = inside(RINGS[i - 1]); assert(Math.min(...A.map(([x, y]) => Math.min(...B.map(([u, v]) => Math.hypot(x - u, y - v))))) < GUT.side * t, `${i}`); } });
  assert(RINGS.at(-1)[0] < GUT.len - 100 && Math.abs(wrap(Math.PI * 3)) <= Math.PI + 1e-9);
});
test('背後的散熱片排成一排、一片打得掉；貨櫃都在堤上、疊起來有底', () => {
  FINS.forEach((f, i) => { assert.equal(f[0], 0); if (i) assert(FINS[i - 1][2] - f[2] > 25); }); assert(FIN.ap < 7000 && FIN.heal > 0 && FIN.n * FIN.dmg < 600);
  for (const [u, z, lay] of BOXES) { assert(u > PIER.x0 && u < PIER.x1 && z > PIER.z0 && z < PIER.z1); if (lay) assert(BOXES.some((b) => b[0] === u && b[1] === z && b[2] === lay - 1)); }
  for (const L of LEGS) assert(L.cp[0] > PIER.x0 && L.cp[0] < PIER.x1 && BOXES.every((b) => Math.hypot(b[0] - L.cp[0], b[1] - L.cp[1]) > 12));
});
test('五段都有檢查點；台詞最多六句；是最後一章；配樂在', () => {
  const c = MECH_CONFIGS[7]; assert.equal(CHAPTERS.at(-1).n, 7); assert.equal(c.waves.length, 6); assert.deepEqual([LEGS.length, BACK, CRAWL, MOUTH, HEART], [6, 2, 3, 4, 5]); assert(SWARM.alive(1) <= 18 && SWARM.dmg < 500 && SWARM.near > SWARM.r); assert(c.dash && c.final && !c.next); for (const w of c.waves) assert(w.cp.every(Number.isFinite));
  const src = readFileSync(new URL('../lastline/beast.mjs', import.meta.url), 'utf8'), n = (src.match(/zhud\?\.say/g) || []).length + c.start.lines.length + c.end.length + c.waves.reduce((a, w) => a + w.lines.length, 0); assert(n <= 6, `${n} 句`);
  for (const k of ['calm', 'drive', 'full']) assert(readFileSync(new URL(`../assets/music/lBeast-${k}.mp3`, import.meta.url)).length > 100000);
});
