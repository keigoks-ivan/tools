// 第二章「第一台」的平面圖與數值：崩了一半的工地。+Z＝往大樓走
export const SITE = { x: 43, z0: -78, z1: 88 };
export const MECH = { home: [6, 0, -47], yaw: 2.75, walk: 6.4, run: 10, accel: 3.6, turn: 7, r: 1.75, h: 8, reach: 6.4, grab: 9, toss: 25, lift: 9 };
export const START = [0, 0, -71];
// 一整排擋土牆：每一片都鑽得破
export const WALL_Z = -24, WALLS = Array.from({ length: 14 }, (_, i) => -40.3 + i * 6.2);
export const DRILL = { wall: 1.15, foe: 62, boss: 1.25 };
// 壓在樓板下面的工人：[工人 x, z]、[樓板種類, x, z, 轉, 前後斜]
export const PINNED = [
  { at: [-15, -6], slab: [0, -15.3, -5.4, .3, .34] }, { at: [15, 1], slab: [2, 15.2, 1.7, -.5, .30] }, { at: [-4, 13], slab: [1, -4.2, 13.7, .9, .36] },
];
export const EXIT = [[0, -21], [0, -30], [-3, -52], [-2, -76]];   // 工人跑出去的路
// 大樓：3×3 柱距 8 公尺、9 層；哪幾格已經塌了
export const TOWER = { x: 0, z: 66, bay: 8, floor: 3.8, n: 9 };
export function towerBays() {
  const out = []; for (let f = 0; f < TOWER.n; f++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    if (!f && !i) continue; // 中間一樓挑高：坐在駕駛艙裡看得到人跑出來
    const lost = f > 5 && i === 1 || f > 6 && j === -1 && i === 0 || f > 7 && j === -1; if (lost) continue; const edge = f === 5 && i === 1 || f === 6 && i === 0 && j === -1 || f === 7 && j === -1;
    out.push({ kind: edge ? 'bayBroken' : 'bay', x: TOWER.x + i * TOWER.bay, y: f * TOWER.floor, z: TOWER.z + j * TOWER.bay, f, i, j });
  } return out;
}
export const HOLD = { at: [0, 0, 49.4], people: 5, every: 2.2, sag: .55, drift: .55, push: 1.5 };
export const WAVES = [['hammer', 'hammer'], ['hammer', 'thrower', 'hammer'], ['thrower', 'hammer', 'hammer', 'thrower', 'hammer']];
export const GATES = [[40, 22], [-40, 26], [40, 36], [-40, 8]];
export const BREAKER = { hp: 100, speed: 6.4, reach: 7.4, dmg: 17, wind: .75, stun: 1.5, throwFar: 20, throwEvery: 3.4, throwDmg: 15 };
export const WRECKER = { from: [66, 40], at: [21, 37], layers: 3, wind: 1.35, swing: .72, rest: 1.7, parry: .5, stun: 5.2, dmg: 36, boom: 19, lean: .66 };
export const RUN = { from: 47, speed: 8.8, delay: 2.9, goal: -60, dmg: 34 };
// 鐵球往玩家盪：吊點 top、出手點 from、目標 to；k＝0..1。先沉再揚，不會穿到地下
export function swing(top, from, to, k) {
  const e = k * k * (3 - 2 * k), x = from.x + (to.x - from.x) * e, z = from.z + (to.z - from.z) * e, y0 = from.y + (to.y - from.y) * e; return { x, y: Math.max(1.6, y0 - Math.sin(k * Math.PI) * 2.2), z };
}
// 撐樓板時的左右失衡：sway 會自己長大，往反方向推才穩得住
export function balance(s, dt, push, t) { const a = s.v + (s.x * HOLD.drift * 2.4 + Math.sin(t * 1.3) * .5 + Math.sin(t * 2.9 + 1) * .25 + push * HOLD.push * 2) * dt; s.v = a * Math.exp(-dt * 1.4); s.x += s.v * dt; return Math.abs(s.x) > 1; }
