// 第二章「第一台」的平面圖與數值：崩了一半的工地。+Z＝往大樓走
export const SITE = { x: 43, z0: -78, z1: 88 };
// ram＝跑起來撞人：多快才算、撞機器多痛；jab＝鑽頭剛戳進去那一下
export const MECH = { home: [6, 0, -49], yaw: 2.75, walk: 7, run: 11.5, accel: 4.2, turn: 8, r: 1.75, h: 8, reach: 6.4, grab: 9.5, toss: 27, lift: 9, ram: 8.6, ramDmg: 55, jab: 34 };
export const START = [0, 0, -66];
// 一整排擋土牆：每一片都鑽得破
export const WALL_Z = -24, WALLS = Array.from({ length: 14 }, (_, i) => -40.3 + i * 6.2);
export const DRILL = { wall: .8, foe: 90, boss: 4.2, slab: .7 };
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
// ---- 每一段的敵人。m＝機器（hammer 破碎機、thrower 丟水泥塊、dozer 推土機、mech 敵方機甲）、g＝幾個打手、wall＝撞破擋土牆進來
export const GATES = { yard: [[40, -50], [-40, -47], [0, -79]], pit: [[40, 22], [-40, 26], [40, 36], [-40, 8]] };
export const WAVES = {
  yard: [{ m: ['hammer', 'hammer'], g: 3 }, { m: ['hammer', 'thrower', 'hammer'], g: 4 }, { m: ['dozer', 'hammer', 'hammer'], g: 4, wall: true }],
  dig: [{ m: ['hammer', 'thrower', 'hammer'], g: 4 }, { m: ['dozer', 'hammer', 'hammer'], g: 4 }, { m: ['hammer', 'thrower', 'dozer', 'hammer'], g: 4 }],
  fight: [{ m: ['hammer', 'thrower', 'hammer', 'hammer'], g: 5 }, { m: ['dozer', 'thrower', 'dozer'], g: 4 }, { m: ['hammer', 'hammer', 'thrower', 'hammer', 'thrower'], g: 5 }],
  duel: [{ m: ['mech'], g: 3 }],
  exit: [{ m: ['hammer', 'hammer', 'thrower'], g: 5 }, { m: ['dozer', 'hammer', 'thrower', 'hammer'], g: 4 }, { m: ['mech', 'hammer', 'dozer'], g: 5 }],
  boss: [{ m: [], g: 3 }, { m: ['hammer', 'thrower', 'hammer'], g: 3 }, { m: ['dozer', 'hammer', 'hammer'], g: 4 }],
};
export const MAX = { gang: 8, turns: 2 };   // 同時最多幾個打手；同時最多兩台機器出手
export const LEAVE = { people: 10, every: 4.4 };   // 守住出口：陸續跑出來幾個人
export const BREAKER = { hp: 165, speed: 7.4, reach: 7.4, dmg: 15, wind: .75, stun: 2.2, throwFar: 20, throwEvery: 3.4, throwDmg: 13 };
// 推土機：對準、按喇叭、直直衝；大鏟擋得住正面的鑽頭，擋下它或讓它撞牆，就露出破綻
export const DOZER = { hp: 300, crawl: 4.6, speed: 19, far: 34, near: 12, wind: 1.05, dash: 2.1, stun: 3.4, rest: 2.2, dmg: 26, slab: 150, front: .85 };
// 敵方機甲：鑽頭突刺（右鍵擋下來它就站不穩）、遠的時候丟水泥塊；面對你的時候會舉鏟斗擋
export const RIVAL = { hp: 960, weak: 560, speed: 6.6, reach: 7.2, wind: .8, lunge: .34, stun: 2.8, rest: 1.5, dmg: 24, guard: 1.4, throwEvery: 4.6, slab: 170 };
export const GANG = { stomp: 2.5, drill: 3.0, swat: 7.5, crash: 5.2 };   // 踩、鑽頭掃到、鏟斗掃開、東西砸到的範圍
export const HEAL = { machine: 26, gang: 6 };   // 打爆一台、清掉一個人，護盾補多少
export const WRECKER = { from: [66, 40], at: [21, 37], layers: 3, wind: 1.35, swing: .78, rest: 1.5, stun: 4.6, dmg: 30, boom: 19, lean: .66 };
export const RUN = { from: 47, speed: 9.6, delay: 2.9, goal: -60, dmg: 30, foes: [['hammer', -5, 21], ['hammer', 7, 4], ['thrower', -7, -14], ['hammer', 4, -38], ['hammer', -6, -48]], gang: [[-2, 28], [2, 27], [1, 13], [4, 12], [-3, -5], [0, -6], [3, -30], [-2, -31]] };
// 鐵球往玩家盪：吊點 top、出手點 from、目標 to；k＝0..1。先沉再揚，不會穿到地下
export function swing(top, from, to, k) {
  const e = k * k * (3 - 2 * k), x = from.x + (to.x - from.x) * e, z = from.z + (to.z - from.z) * e, y0 = from.y + (to.y - from.y) * e; return { x, y: Math.max(1.6, y0 - Math.sin(k * Math.PI) * 2.2), z };
}
// 從正面打得到嗎：yaw＝它面向哪裡，from→它；front＝大鏟／鏟斗擋住的角度
export function fronted(p, yaw, from, half) { const a = Math.atan2(from.x - p.x, from.z - p.z) - yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half; }
