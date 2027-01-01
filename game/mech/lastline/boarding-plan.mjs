// 第六章「跳船」：看準了按空白就跳過去，把砲塔、彈藥庫、整艘船踩爛。只有數字，不碰畫面。
//   座標：u＝左右、z＝往前是負的；離原點 X0。船不動、海水往後流，看起來就是整支艦隊在開。
export const X0 = 2600, SEA = -1;
export const LEAP = { near: 9, far: 330, cone: .3, speed: 165, min: .5, max: 2.3, r: 21, foe: 2300, stomp: 5600, heal: 260 };
export const SEAHIT = 700, CIWS = { grace: 1.8, every: .28, dmg: 95 };           // 掉海裡；不用跳的、自己慢慢飛
export const SCALE = { destroyer: 1.5, cruiser: 1.4, carrier: 1.2, battleship: 1.25 };
// 第幾艘：[船, u, z, 朝向]。朝向 0＝船頭往 −z；π／2＝船頭往 −u
export const FLEET = [
  ['destroyer', 0, 0, 0], ['destroyer', 104, -176, 0], ['destroyer', -26, -344, 0],
  ['cruiser', 96, -590, 0], ['cruiser', 264, -640, Math.PI / 2],
  ['carrier', 110, -1010, 0], ['battleship', 20, -1760, 0],
];
export const FAR = [['cruiser', -520, -260], ['destroyer', 560, -330], ['destroyer', -430, -900], ['cruiser', 640, -1240], ['destroyer', -480, -1620], ['cruiser', 460, -1960]];
export const RAM = { from: 760, wait: 24, left: 1 };                              // 第二艘巡洋艦從哪裡衝過來、幾秒後、或砲塔剩幾座
// 船上擋路的東西（站得上去）：[x0, x1, z0, z1, 頂]，用船自己的尺寸
export const SOLID = {
  destroyer: [[-7, 7, -35, -5, 17], [-5, 5, -31, -13, 24], [-3, 3, 9, 15, 22], [-6, 6, 18, 34, 15.4]],
  cruiser: [[-9, 9, -45, -7, 20], [-7, 7, -41, -15, 30], [-4, 4, 2, 10, 29], [-3.6, 3.6, 20.4, 27.6, 27], [-8, 8, 36, 56, 19.4]],
  carrier: [[20.5, 31.5, -1, 33, 34], [21.5, 30.5, 4, 28, 40]],
  battleship: [[-17, 17, -55, -1, 24], [-13.5, 13.5, -47, -9, 33], [-11, 11, -42, -16, 44], [-8, 8, -39, -21, 53], [-13.5, 13.5, -81, -51, 23.7], [-17, 17, 0, 60, 23.4], [-6.4, 6.4, 7.6, 20.4, 49], [-5.6, 5.6, 28.4, 39.6, 45], [-10, 10, 48, 64, 32]],
};
export const HATCH = { destroyer: [0, 15.5, 26], cruiser: [0, 19.6, 46] };         // 彈藥庫：砲塔全毀才會打開
export const PAD = { destroyer: [0, 9, 68], cruiser: [0, 11, 92], carrier: [4, 24, 118], battleship: [0, 15, 130] };   // 重來的時候站在哪裡
export const LAUNCH = [[0, 15, 118], [-12, 23.6, 45], [12, 23.6, 26], [-12, 23.6, 6], [0, 23.9, -72]], BRIDGE = [0, 53, -30];
export const CAT = [-16, 24, -112];
export const JETS = [[-26, 92, -.5], [-27, 72, -.5], [-26, 52, -.5], [-27, 32, -.5], [-26, 12, -.5], [24, 74, .5], [24, 94, .5], [24, -46, .5], [23, -66, .5], [-25, -30, -.5]];
export const GUN = { ap: 5200, charge: 1.5, rest: 1.05, speed: 235, dmg: 520, reach: 430 }, POD = { ap: 6800, rest: [4.6, 7], n: 4, dmg: 170 };
// 每一段：從第幾艘開始、敵人 [種類, x, z（船的尺寸）, 第幾秒, 哪一艘]
export const LEGS = [
  { title: '跳上去', ship: 0, foes: [['grunt', 0, 44, 3.5, 0], ['grunt', 0, -40, 3, 1], ['grunt', 0, 44, 6, 1], ['grunt', 0, 44, 2.4, 2], ['brawler', 0, -30, 5.5, 2]] },
  { title: '兩艘巡洋艦', ship: 3, foes: [['grunt', 0, 64, 2, 3], ['brawler', 0, 30, 6, 3], ['grunt', 0, 64, 11, 3], ['grunt', 0, -60, 16, 3]], more: [['grunt', 0, 64, 5, 4], ['heavy', 0, -60, 7, 4], ['ace', 0, 80, 10, 4]] },
  { title: '航空母艦', ship: 5, foes: [['grunt', -8, 20, 1.5, 5], ['grunt', 8, -20, 2.4, 5], ['brawler', 0, 40, 8, 5], ['grunt', -10, -50, 13, 5], ['heavy', 0, -40, 18, 5], ['brawler', -10, 60, 22, 5], ['ace', 0, 0, 27, 5], ['grunt', 8, 70, 30, 5]] },
  { title: '踩著飛機過去', ship: 5, sky: true, foes: [] },
  { title: '鐵幕', ship: 6, foes: [['grunt', 0, 100, 2, 6], ['heavy', 0, 90, 9, 6], ['grunt', 0, 110, 15, 6], ['brawler', 0, 110, 18, 6], ['ace', 0, 80, 22, 6]] },
  { title: '艦長', ship: 6, boss: true, foes: [] },
];
export const AIR = 3, IRON = 4, LAST = 5;   // 第幾段：天上、鐵幕、艦長
// 天上那條路：[u, 高, z, 大小]，最後一架是母機。deck＝母機上敵人可以走的範圍（母機自己的尺寸）；waves＝[種類, x, z, 第幾秒]
export const SKY = {
  road: [[62, 58, -1236, .5], [188, 78, -1322, .5], [276, 104, -1440, .55], [196, 138, -1560, .5], [64, 158, -1642, .55], [-74, 150, -1584, .5], [-176, 132, -1470, .55], [-62, 92, -1424, 1.3]],
  fuse: 4.6, msl: [2.6, 3.8], dmg: 190, deck: [92, 60], pairs: [[], [0, 2], [1, 3]],
  waves: [[['grunt', -28, 4, 1], ['grunt', 28, 4, 1.6], ['brawler', 16, -8, 4], ['grunt', -20, 10, 7]], [['heavy', -30, 0, 1.5], ['grunt', 30, 8, 3], ['grunt', 0, 14, 8]], [['ace', 24, 0, 1], ['brawler', -24, 6, 3], ['heavy', 30, 10, 9]]],
};
export const BOSS = { ap: 17, stomp: 1800, slam: { every: 6.5, up: 1.55, r: 17, dmg: 1350, stun: 2.2 }, split: .62, steep: .3, tilt: [.055, .12] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 跳多久、跳多高：遠就久一點，往高處跳要先拱得更高
export function leapOf(d, dy) { return { T: clamp(d / LEAP.speed + .22, LEAP.min, LEAP.max), apex: 9 + d * .13 + Math.max(0, dy) * .35 }; }
// 跳到一半在哪裡：前段慢慢離地、最後砸下去。k＝0～1
export function leapAt(a, b, apex, k, out) { const f = k * .72 + smooth(k, 0, 1) * .28; out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; const g = k ** 1.12; out.y = a.y + (b.y - a.y) * smooth(k, .1, .95) + Math.sin(Math.PI * g) * apex; return out; }
// 船的座標 ↔ 世界
export const toShip = (s, x, z) => { const dx = (x - X0 - s.u) / s.k, dz = (z - s.z) / s.k, c = Math.cos(s.ry), n = Math.sin(s.ry); return [dx * c - dz * n, dx * n + dz * c]; };
export const toWorld = (s, lx, lz) => { const c = Math.cos(s.ry), n = Math.sin(s.ry); return [X0 + s.u + (lx * c + lz * n) * s.k, s.z + (-lx * n + lz * c) * s.k]; };
// 船上的方塊轉成世界的方塊（朝向只有 0 和 π／2）
export function solidBox(s, [x0, x1, z0, z1, top]) { const a = toWorld(s, x0, z0), b = toWorld(s, x1, z1); return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), top: SEA + top * s.k }; }
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
