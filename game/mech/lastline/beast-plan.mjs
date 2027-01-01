// 第七章「巨獸」的數字。根節點原點＝(X0, 0, 0)，高度就是世界高度；巨獸站在海裡、面向 +z 的長堤。
export const X0 = 2600, SEA = -1, TOP = 8;                                      // 長堤的堤面高度
export const PIER = { x0: -170, x1: 170, z0: -52, z1: 82 };
export const BEAST = { z: -215, shoulder: [92, 124, 14], up: 112, k: 1.3, fore: 117, reach: 226, head: [0, 212, 74] };   // k＝手的放大倍率；fore＝手肘到手腕
export const SLAM = { lift: .95, aim: 1.15, lock: .4, fall: .2, stay: 6.5, r: 34, dmg: 2300, ring: 96, far: 190, ringDmg: 620, high: 5, half: [22, 60] };
export const SWEEP = { warn: 1.5, time: 1.7, r: 26, high: 20, dmg: 1700 };
export const BEAM = { warn: 1.3, time: 2.1, r: 11, dps: 2300 };
// 手臂上往前衝：speed＝每秒幾公尺；a＝離正中央幾弧度；wide＝可以站到多邊邊
export const RUN = { speed: 27, dash: 41, turn: 1.9, wide: .92, jump: 20, g: 42, hurt: 520, r: 25, body: .17, clear: 2.4 };
// 手臂上的東西：[走到幾成, 種類, 位置]。vent＝噴火（繞開）、bar＝整排鐵齒（跳過去）、gun＝小砲（直接踩爛）
export const RUNS = [
  [[.16, 'gun', 0], [.25, 'vent', -.5], [.33, 'bar', 0], [.42, 'vent', .45], [.46, 'gun', -.4], [.55, 'bar', 0], [.64, 'vent', 0], [.71, 'gun', .5], [.77, 'bar', 0], [.83, 'vent', -.4]],
  [[.14, 'gun', .4], [.2, 'vent', 0], [.28, 'bar', 0], [.36, 'vent', -.55], [.36, 'vent', .55], [.45, 'gun', 0], [.52, 'bar', 0], [.6, 'vent', .5], [.66, 'vent', -.35], [.73, 'bar', 0], [.78, 'gun', -.4], [.83, 'vent', .3]],
];
export const VENT = .3;   // 噴火多寬（半邊，弧度）
// 背上的散熱片，沿著脊椎一排：[x, y, z（身體座標）, 大小]
export const FINS = [[0, 184, 2, 1.12], [0, 186, -34, 1.26], [0, 184, -72, 1.3], [0, 180, -110, 1.2], [0, 174, -146, 1.05]];
export const FIN = { ap: 5600, rest: [5, 8], n: 3, dmg: 130, heal: 1100 };
// 牠的身體裡：直的通道，邊衝邊閃。[離入口幾公尺, 缺口方向（弧度）, 缺口半寬]
export const GUT = { at: [0, 60, -2700], len: 1080, r: 27, lane: 17, speed: 84, dash: 104, side: 30, hurt: 560, heart: 19 };
export const RINGS = [[150, 0, 1.25], [245, 2.2, 1.15], [335, 4.2, 1.1], [425, 5.6, 1.05], [510, 3.4, 1.05], [590, 1.2, 1], [670, -.4, 1], [745, 2.6, .95], [820, 4.8, .95], [890, .7, .95]];
export const LEGS = [
  { title: '巨獸', cp: [20, 40, Math.PI], foes: [] },
  { title: '另一隻手', cp: [-20, 40, Math.PI], foes: [['grunt', -90, 10, 3], ['grunt', 90, 20, 4.5], ['brawler', 0, 30, 13], ['grunt', -60, 40, 20], ['ace', 80, 20, 27]] },
  { title: '背後', cp: [0, 50, Math.PI], foes: [] },
  { title: '爬上來了', cp: [0, 50, Math.PI], foes: [['brawler', -80, 20, 12], ['grunt', 80, 20, 20], ['ace', 0, 20, 32]] },
  { title: '嘴巴', cp: [0, 40, Math.PI], foes: [['grunt', -70, 20, 1], ['grunt', 70, 20, 2]] },
  { title: '心臟', cp: [0, 40, Math.PI], foes: [] },
];
export const BACK = 2, CRAWL = 3, MOUTH = 4, HEART = 5;   // 第幾段：背後、爪牙、嘴巴、心臟
// 爪牙：一共幾隻、同時幾隻、跑多快、離多近就撲過來；chain＝打爆一隻會炸到多遠的同伴
export const SWARM = { total: 90, alive: (k) => Math.round(8 + 8 * k), ap: 700, speed: [25, 35], near: 17, r: 12, dmg: 330, chain: 13, beam: 13 };
export const CHARGE = 34;   // 牠張嘴蓄力，幾秒之後轟掉整條海岸
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 兩節手臂：肩膀 S、手腕 W（太遠就拉直）、手肘往 pole 那邊彎。寫進 E、回傳實際的手腕
export function solve(S, W, U, F, pole, E, out) {
  let x = W.x - S.x, y = W.y - S.y, z = W.z - S.z, d = Math.hypot(x, y, z) || 1; const m = clamp(d, Math.abs(U - F) + 6, (U + F) * .996); x /= d; y /= d; z /= d; d = m; out.x = S.x + x * d; out.y = S.y + y * d; out.z = S.z + z * d;
  const a = Math.acos(clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1)), q = pole.x * x + pole.y * y + pole.z * z; let px = pole.x - x * q, py = pole.y - y * q, pz = pole.z - z * q; const L = Math.hypot(px, py, pz) || 1; px /= L; py /= L; pz /= L;
  E.x = S.x + x * U * Math.cos(a) + px * U * Math.sin(a); E.y = S.y + y * U * Math.cos(a) + py * U * Math.sin(a); E.z = S.z + z * U * Math.cos(a) + pz * U * Math.sin(a); return out;
}
// 手拍得到的地方：太遠就往牠那邊拉，兩隻手各管一半（中間重疊）
export function slamSpot(side, u, z) { u = side > 0 ? clamp(u, -34, 150) : clamp(u, -150, 34); z = clamp(z, -30, 46); return [u, z]; }
// 手腕要放哪裡，手掌中心才會在 (u, z)：手掌在手腕前面 half 公尺
export function wristFor(side, u, z, y) { const sx = side * BEAST.shoulder[0], sz = BEAST.z + BEAST.shoulder[2], dx = u - sx, dz = z - sz, d = Math.hypot(dx, dz) || 1, k = 46; return [u - dx / d * k, y, z - dz / d * k]; }
// 閘門：在通道裡 (x, y) 過得去嗎？缺口是一塊扇形，正中央（軸心）過不去
export function gap([, a, w], x, y, m = 0) { const r = Math.hypot(x, y); if (r < 5 + m) return false; return Math.abs(wrap(Math.atan2(y, x) - a)) * r < w * r - m; }
export const lane = (a) => ((a % TAU) + TAU) % TAU;
export const WRECKS = [[-215, -120, 0], [222, -150, 1], [-190, -340, 1], [196, -372, 0], [0, -452, 0]];   // 海上的斷船：[u, z, 轉 90 度]
export const BOXES = [[-140, 64, 0], [-140, 64, 1], [-133, 64, 0], [-120, 66, 0, 1], [-96, 30, 0], [-96, 30, 1], [-90, 30, 0], [-88, 66, 0], [-81, 66, 0], [-81, 66, 1], [58, 66, 0], [64, 66, 0], [58, 66, 1], [92, 26, 0], [98, 26, 0], [98, 26, 1], [126, 62, 0, 1], [140, 50, 0], [140, 50, 1], [147, 50, 0], [-150, -20, 0], [-144, -20, 0], [-150, -20, 1], [112, -28, 0, 1], [-60, -30, 0, 1]];   // 貨櫃：[u, z, 第幾層, 橫放]
export const PALM = { ap: 9000, after: [1, 2] };
SLAM.rest = [1.7, 1.25];   // 兩次攻擊之間停多久：第一段、第二段
