// 第 6 章回頭追獨眼：逃跑路線、每一段要打到剩多少、眼睛開砲的節奏
//   路線是城裡的馬路（每 120 m 一條）；第三個值 1＝從前一點跳過去（基地外牆）
export const RUNS = [
  null,
  [[80, 22], [80, -22], [94, -36], [106, -36], [154, -36, 1], [168, -50], [168, -104], [184, -120], [466, -120], [480, -134], [480, -226], [466, -240], [374, -240], [360, -226], [360, -134], [346, -112], [336, -66]],
  [[336, -66], [336, -104], [352, -120], [586, -120], [600, -134], [600, -346], [586, -360], [494, -360], [480, -346], [480, -254], [466, -240], [374, -240], [360, -214], [356, -190]],
  [[356, -190], [356, -134], [374, -120], [586, -120], [600, -134], [600, -226], [586, -240], [540, -240]],
  [[540, -240], [494, -240], [480, -254], [480, -346], [466, -360], [254, -360], [240, -346], [240, -254], [240, -180]],
  [[240, -180], [240, -134], [254, -120], [346, -120], [360, -134], [360, -226], [374, -240], [466, -240], [480, -254], [480, -346], [466, -360], [366, -360], [352, -346], [352, -306]],
];
export const START = [92, 26];
// hold＝這一段打到剩多少就跑（最後一段打到底）；act＝招式階段；cruise＝逃跑速度
export const HP = 380000;
export const ROUNDS = [
  { hold: .81, act: 0 }, { hold: .63, act: 0, cruise: 74 }, { hold: .47, act: 1, cruise: 84 }, { hold: .32, act: 1, cruise: 88 }, { hold: .18, act: 1, cruise: 84 }, { hold: 0, act: 2, cruise: 58 },
];
// 眼睛：變紅 aim 秒後開砲，最後 lock 秒不再跟著你；變紅時打進 brk 的傷害就打瞎
export const GAZE = { aim: 1.75, lock: .4, brk: [1700, 1700, 1100, 1000, 900, 850], blind: 3.4, cd: [8, 12], min: 34, max: 260, dmg: 2700, r: 7.5, fire: .5 };
// 護衛還在：牠跳上屋頂躲著轟你。清到剩 left 台、或過了 max 秒才跑；把牠腳下的樓打垮會摔下來跪 fall 秒，這段可以多打掉 bonus
export const PERCH = { left: 1, max: 80, cd: [2.6, 4.2], near: 55, far: 150, crowd: 26, move: 6, fall: 3.6, bonus: .05, range: 230 };
export const RUN = { gap: 85, slow: 26, wait: 230, max: 118, arrive: 130, trip: 1500, share: .34, tripT: 1.5, tower: 4.2, shot: 3.4 };

export function course(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { points, at, length: at.at(-1) };
}
// 沿路線走 s 公尺：位置、方向、是不是在跳（u＝這一跳走了多少）
export function along(C, s) {
  s = Math.min(C.length, Math.max(0, s));
  let i = 1; while (i < C.at.length - 1 && s > C.at[i]) i++;
  const a = C.points[i - 1], b = C.points[i], L = C.at[i] - C.at[i - 1] || 1, u = (s - C.at[i - 1]) / L;
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, hop: !!b[2], u };
}
// 逃跑速度：你追得上就拚命跑，落後太多就放慢等你
export const pace = (cruise, gap) => Math.max(gap > RUN.wait ? 0 : RUN.slow, Math.min(RUN.max, cruise + (RUN.gap - gap) * .62));
// 點到線段的距離（光束有沒有掃到你）
export function beamMiss(a, b, p) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, n = x * x + y * y + z * z || 1;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / n));
  return Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y, a.z + z * t - p.z);
}
