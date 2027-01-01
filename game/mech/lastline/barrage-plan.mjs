// 第五章「砲火」：艦隊從海上轟海岸，蒼焰往前跑、引砲彈轟開他們自己的門，搶下岸砲打回去。只有數字，不碰畫面。
//   座標：u＝往海的方向（正的是海）、z＝往前是負的；離原點 X0。海面在 SEA。
export const X0 = 2600, SEA = -1, TALL = 17;
export const START = { x: X0 - 40, z: 612, yaw: Math.PI };
export const SHELL = { r: 15, fly: 2.5, dmg: 950, foe: 6400, apex: 150 };
export const FLAK = { h: 58, every: .3, dmg: 80 };                         // 離地這麼高就會被防空砲打
export const GATES = [{ z: 236, need: 3 }, { z: -150, need: 0 }];           // need＝要幾發砲彈轟開；0＝碉堡全垮就開
export const WALL = { u0: -168, u1: 96, half: 22, at: -36, top: 38, deep: 13 };
export const BUNKERS = [[-104, -92], [-36, -70], [2, -96]];
export const BUNKER = { ap: 15000, r: 9 };
export const FORT = { u: 20, z: -470, hu: 62, hz: 104, y: 34 };
export const GUNS = [[52, -412], [52, -470], [52, -528]];
export const GUN = { yaw: Math.PI / 2, swing: 1.02, up: .2, down: -.3, speed: 640, reload: 1.7, assist: .055, spread: 13, seat: 26 };
// 第幾段：來哪些敵人 [種類, u, z, 第幾秒]；砲擊的花樣輪流來，每隔幾秒一輪
export const LEGS = [
  { title: '別停下來', salvos: ['lead', 'line', 'lead', 'creep', 'lead'], gap: 3.3, foes: [['tank', -70, 420, 2], ['tank', -12, 395, 2.6], ['grunt', -100, 330, 7], ['grunt', 10, 318, 9], ['tank', -40, 300, 16], ['grunt', -60, 300, 22]] },
  { title: '砸爛碉堡', salvos: ['lead', 'creep', 'line', 'lead', 'fan'], gap: 3.1, foes: [['tank', -80, 60, 1.5], ['tank', 4, 48, 2.2], ['grunt', -110, 0, 6], ['brawler', -30, -20, 12], ['grunt', 20, -10, 18], ['heavy', -70, -30, 24]] },
  { title: '搶下砲台', salvos: [], gap: 9, foes: [['grunt', -10, -400, .8], ['grunt', 20, -520, 1.6], ['heavy', 0, -470, 3], ['brawler', -30, -430, 10], ['ace', 10, -500, 16]] },
  { title: '轟回去', gun: true, reserve: ['destroyer', 'cruiser', 'destroyer', 'cruiser'] },
  // 敵人從陸地那邊殺上來搶砲台，外海的船也照轟：把砲彈引到他們頭上
  { title: '守住砲台', hold: true, salvos: ['lead', 'fan', 'lead', 'line'], gap: 4.4, foes: [['grunt', -24, -400, .6], ['grunt', 24, -545, 1.2], ['tank', 6, -318, 3], ['tank', -30, -300, 4], ['brawler', -24, -520, 11], ['grunt', 0, -400, 13], ['heavy', 0, -410, 20], ['ace', -26, -470, 22], ['tank', 20, -310, 30], ['grunt', -20, -550, 31], ['brawler', 10, -540, 32], ['heavy', -24, -440, 42], ['heavy', 10, -530, 44], ['ace', -10, -400, 52], ['grunt', 20, -400, 53]] },
  { title: '鐵幕', gun: true, boss: true },
];
// 一開始就在外海的艦隊：[船, 離岸, z, 往哪邊開]；沉了幾艘之後補進來的從兩邊開進來
export const LINE = [['destroyer', 560, 420, -1], ['cruiser', 660, 120, -1], ['destroyer', 540, -160, -1], ['cruiser', 780, -420, -1], ['battleship', 920, 250, -1]];
export const FLAGSHIP = LEGS.length - 1;   // 打旗艦的那一段
export const LANES = [[600, -1], [700, 1]];
export const SHIP = { sail: 15, turn: 260, charge: 3.4, rest: [1.4, 2.8], fly: 2.1, dmg: 1250 };
export const FLAG = { u: 780, z: -470, turret: 6, hull: 5, charge: 4.2, dmg: 1700 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const hash = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
// 地上本來就有的彈坑
export const CRATERS = Array.from({ length: 46 }, (_, i) => ({ u: -118 + hash(i, 3) * 138, z: 660 - i * 19.2 - hash(i, 7) * 12, r: 8 + hash(i, 11) * 8 })).filter((c) => c.z > -290 && GATES.every((g) => Math.abs(c.z - g.z) > 26) && BUNKERS.every(([u, z]) => Math.hypot(u - c.u, z - c.z) > c.r + 14));
export const shore = (z) => 34 + 8 * Math.sin(z * .011 + .6) + 4 * Math.sin(z * .031) + 62 * smooth(-z, 290, 400) * (1 - smooth(-z, 590, 700));
export function ground(u, z) {
  const d = shore(z) - u, flat = 1.1 * noise(u * .035, z * .035) + .5 * noise(u * .11, z * .11);
  let y = SEA - 7 + smooth(d, -44, 16) * 8 + smooth(d, 8, 84) * 6.4 + flat * smooth(d, 14, 50);
  // 內陸的山
  const hill = smooth(-u, 150, 520); if (hill > 0) { let r = 0, a = .55; for (const f of [.006, .013, .027]) { r += a * (1 - Math.abs(2 * noise(u * f + 9, z * f) - 1)); a *= .5; } y += hill * 230 * (.35 + r) * (.7 + .3 * noise(z * .004, 2)); }
  // 海岬：上面是平的，靠海那邊是懸崖
  const du = Math.max(0, FORT.u - FORT.hu - u, 0), ds = Math.max(0, u - FORT.u - FORT.hu), n = Math.max(0, z - FORT.z - FORT.hz), s = Math.max(0, FORT.z - FORT.hz - z), k = 1 - smooth(Math.hypot(du / 70, ds / 20, n / 96, s / 60), 0, 1);
  if (k > 0) y = lerp(y, Math.max(FORT.y, y), k);
  if (k < 1) for (const c of CRATERS) { const q = Math.hypot(u - c.u, z - c.z) / c.r; if (q < 1.5) y += (q < 1 ? -c.r * .2 * (1 - q * q) : 0) + c.r * .055 * Math.exp(-((q - 1.05) ** 2) * 14); }
  return y;
}
// 一輪砲擊落在哪裡：回傳 [u, z, 晚幾秒]。p＝人在哪、v＝往哪跑
export function salvo(kind, p, v, rnd = Math.random) {
  const sp = Math.hypot(v.u, v.z), k = sp > 70 ? 70 / sp : 1, t = SHELL.fly * .85, U = clamp(p.u + v.u * k * t, -130, 30), Z = p.z + v.z * k * t, r = (a, b) => a + rnd() * (b - a);
  if (kind === 'lead') return [[U, Z, 0], [U + r(16, 30), Z + r(-24, 10), .22], [U - r(16, 30), Z + r(-10, 24), .44]];
  // 橫著一排，留一個洞
  if (kind === 'line') { const gap = Math.floor(r(1, 6)), z = p.z - 78; return Array.from({ length: 7 }, (_, i) => [-128 + i * 27, z, i * .09]).filter((_, i) => i !== gap); }
  // 從後面一排一排追上來
  if (kind === 'creep') return Array.from({ length: 5 }, (_, i) => [0, 1, 2, 3].map((j) => [clamp(p.u, -100, 6) + (j - 1.5) * 26 + r(-3, 3), p.z + 74 - i * 25, i * .62 + j * .05])).flat();
  // 扇形散開
  return Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + (i - 2.5) * .42; return [clamp(p.u + Math.cos(a) * 62, -132, 34), p.z + Math.sin(a) * 62, i * .1]; });
}
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const clampAim = (yaw, pitch) => ({ yaw: GUN.yaw + clamp(wrap(yaw - GUN.yaw), -GUN.swing, GUN.swing), pitch: clamp(pitch, GUN.down, GUN.up) });
// 船在動：砲彈到的時候它在哪裡
export function lead(from, at, vz, speed = GUN.speed) { let t = 0, z = at.z; for (let i = 0; i < 4; i++) { t = Math.hypot(at.x - from.x, at.y - from.y, z - from.z) / speed; z = at.z + vz * t; } return { z, t }; }
