// 標準時間：node dev/realism/par.mjs——十關用同一套算法估玩家時間，par 取估計值、四捨五入到 10 秒。
//   SEEN＝play.py 打完整關實際出現的敵人數（含增援；第 3、7 關的部隊由專用指揮程式派出，不看 route 的清單）
import { STAGES } from '../../combat.js';
const SEEN = JSON.parse(process.env.SEEN || 'null') || {};
// 每台平均要花的秒數：找到、對準、打掉（含換彈與打偏），難度血量倍率另乘；飛彈一次清多台所以整體乘 .8
const SEC = { tank: 3, heli: 3.5, jet: 4, sam: 3, spg: 3, grunt: 7, brawler: 9, ace: 15, heavy: 16 }, HP = [.7, .85, 1, 1, 1, 1.1];
const AGILE = 26;     // 區與區之間平均速度（公尺／秒）：跑、衝刺、飛混著用，含停下來找路
for (const [i, D] of STAGES.entries()) {
  const E = D.enc, n = SEEN[i + 1] || {}, hp = HP[Math.min(5, (D.tier ?? i + 1) - 1)]; let boss = 0, strike = 0, waves = 0, hold = 0;
  for (const c of E.secs) { waves += c.waves.length; hold += c.hold || 0; strike += (c.targets || []).length; if (c.boss) boss += (c.boss.ap || 1) * ({ ace: 5200, heavy: 6800, brawler: 3200 }[c.boss.kind || 'ace'] || 2400); }
  const kill = Object.entries(n).reduce((s, [k, v]) => s + v * (SEC[k] ?? 0) * (['tank', 'heli', 'jet', 'sam', 'spg'].includes(k) ? 1 : hp), 0) * .8;
  const travel = E.len / AGILE, lull = waves * 5 + E.secs.length * 6, big = boss * hp / 650, demolish = strike * 12;
  const T = kill + travel + lull + big + demolish + hold * .3;
  console.log(String(i + 1).padStart(2), D.name, `打 ${Math.round(kill)}　走 ${Math.round(travel)}　間隔 ${lull}　頭目 ${Math.round(big)}　拆 ${demolish}　→ 估 ${Math.round(T)} 秒（${(T / 60).toFixed(1)} 分）　現在 par ${E.par}`);
}
