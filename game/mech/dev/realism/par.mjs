// 標準時間：node dev/realism/par.mjs——十關用同一套算法估玩家時間，par 取估計值、四捨五入到 10 秒，每關多了幾場加場戰之後，限制在 10～20 分鐘。
// 沒有真人試玩過；有真人成績就以真人為準。
//   SEEN＝play.py 打完整關實際出現的敵人數（含增援；第 3、7 關的部隊由專用指揮程式派出，不看 route 的清單）
import { STAGES } from '../../combat.js';
const SEEN = JSON.parse(process.env.SEEN || 'null') || {   // 2026-12-27 量
  1: {tank: 51, grunt: 31, heli: 6, brawler: 1, boss: 1},
  2: {tank: 42, heli: 13, grunt: 23, boss: 2, brawler: 2},
  3: {tank: 32, grunt: 54, heavy: 25, brawler: 32, boss: 1},
  4: {tank: 36, grunt: 33, heli: 19, brawler: 1, ace: 2, heavy: 8, jet: 2, boss: 1},
  5: {tank: 45, heli: 16, grunt: 40, heavy: 6, ace: 5, boss: 2, brawler: 4},
  6: {tank: 54, grunt: 28, heli: 11, brawler: 4, jet: 10, heavy: 2, boss: 1},
  7: {grunt: 71, heavy: 30, tank: 48, brawler: 39, boss: 2},
  8: {tank: 17, grunt: 28, heavy: 8, heli: 18, ace: 5, jet: 8, boss: 2},
  9: {tank: 30, grunt: 38, heli: 12, jet: 4, heavy: 5, ace: 6, brawler: 2, boss: 1},
  10: {tank: 27, grunt: 20, heli: 13, jet: 12, ace: 10, heavy: 2, boss: 3, brawler: 2},
};
// 每台平均要花的秒數：找到、對準、打掉（含換彈與打偏），難度血量倍率另乘；飛彈一次清多台所以整體乘 .8
const SEC = { tank: 3, heli: 3.5, jet: 4, sam: 3, spg: 3, grunt: 7, brawler: 9, ace: 15, heavy: 16 }, HP = [.7, .85, 1, 1, 1, 1.1];
const EXTRA_SEC = { rams: 55, convoy: 80, swarm: 60, battery: 75, landship: 100, whale: 90, planes: 80 };   // 加場戰：一場大概多久（自動打的時間加上走位、瞄準）
const SHARED = { 3: .6, 7: .6 };   // 守線、登陸：敵人自己上來，兩台友機與友軍分攤火力（假設值）
const AGILE = 26;     // 區與區之間平均速度（公尺／秒）：跑、衝刺、飛混著用，含停下來找路
for (const [i, D] of STAGES.entries()) {
  const E = D.enc, n = SEEN[i + 1] || {}, hp = HP[Math.min(5, (D.tier ?? i + 1) - 1)]; let boss = 0, strike = 0, waves = 0, hold = 0;
  for (const c of E.secs) { waves += c.waves.length; hold += c.hold || 0; strike += (c.targets || []).length; if (c.boss) boss += (c.boss.ap || 1) * ({ ace: 5200, heavy: 6800, brawler: 3200 }[c.boss.kind || 'ace'] || 2400); }
  const kill = Object.entries(n).reduce((s, [k, v]) => s + v * (SEC[k] ?? 0) * (['tank', 'heli', 'jet', 'sam', 'spg'].includes(k) ? 1 : hp), 0) * .8 * (SHARED[i + 1] ?? 1);
  const travel = E.len / AGILE, lull = waves * 5 + E.secs.length * 6, big = boss * hp / 650, demolish = strike * 12;
  const more = [...E.secs.map((c) => c.extra), ...Object.values(D.route?.extras || {})].filter(Boolean).reduce((s, q) => s + EXTRA_SEC[q.split('*')[0]], 0);
  const T = kill + travel + lull + big + demolish + hold * .3 + more;
  console.log(String(i + 1).padStart(2), D.name, `打 ${Math.round(kill)}　走 ${Math.round(travel)}　間隔 ${lull}　頭目 ${Math.round(big)}　拆 ${demolish}　加場 ${more}　→ 估 ${Math.round(T)} 秒（${(T / 60).toFixed(1)} 分）　現在 par ${E.par}`);
}
