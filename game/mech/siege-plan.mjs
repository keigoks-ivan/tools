// 第 4 關「搶巨砲」的資料：砲台位置、砲彈、敵人一波一波怎麼來
export const BATTERY = { x: -56, z: -566, deck: 40, pivot: 11, half: 27, yaw: 2.98, swing: .86, up: .3, down: -.72 };
export const RIVAL = { x: 188, z: -1352, deck: 38, pivot: 11, hits: 5, r: 24, charge: 6, dmg: 3300 };
export const SHELL = { speed: 780, core: 19, r: 38, reload: 1.35, assist: .045 };
// 每一波：road 沿路開過來／air 飛過來／walk 機甲衝鋒／depot 打彈藥庫／duel 對面那門砲
export const VOLLEYS = [
  { kind: 'road', say: ['開砲', '轟爛車隊'], n: 12, gap: 25, from: 620, speed: 14 },
  { kind: 'air', say: ['直升機群', '打下來'], n: 8 },
  { kind: 'walk', say: ['機甲衝鋒', '別讓他們靠近'], n: 8, from: 640, speed: 27 },
  { kind: 'depot', say: ['彈藥庫', '一砲送他們上天'], n: 8, gap: 28, from: 480, speed: 15 },
  { kind: 'duel', say: ['對面也有一門', '先打爛它'], air: 4 },
];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 砲口只能轉一定的範圍
export function clampAim(yaw, pitch) {
  const d = Math.max(-BATTERY.swing, Math.min(BATTERY.swing, wrap(yaw - BATTERY.yaw)));
  return { yaw: BATTERY.yaw + d, pitch: Math.max(BATTERY.down, Math.min(BATTERY.up, pitch)) };
}
// 離爆心多遠吃多少：中間全滅，往外遞減
export const blastAt = (d) => d <= SHELL.core ? 1 : d >= SHELL.r ? 0 : 1 - (d - SHELL.core) / (SHELL.r - SHELL.core);
// 目標會動：砲彈到的時候它在哪裡
export function lead(from, pos, vel, speed = SHELL.speed) {
  let t = 0; const q = { x: pos.x, y: pos.y, z: pos.z };
  for (let i = 0; i < 3; i++) { t = Math.hypot(q.x - from.x, q.y - from.y, q.z - from.z) / speed; q.x = pos.x + vel.x * t; q.y = pos.y + vel.y * t; q.z = pos.z + vel.z * t; }
  return q;
}
