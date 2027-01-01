// 第一章「廢鐵場」的配置與規則。+Z＝往北（玩家前進的方向），單位公尺
export const YARD = { x: 58, z0: -92, z1: 92 };
// 跟黑犬賽跑：他走的路（y 是腳踩的高度；hop＝跳過去）。零件在三個地方，誰先到誰拿
export const RACE = {
  start: { p: [0, 0, -84], yaw: 0 },
  dog: [
    { p: [2.4, 0, -78] }, { p: [2.2, 0, -66.4] }, { p: [2.2, 0, -62.6], hop: .9 }, { p: [-3, 0, -56] }, { p: [-6.2, 0, -53.2] },
    { p: [-9.9, 2.6, -49.6], ramp: true }, { p: [-10.4, 2.6, -44.4] }, { p: [-10.4, 2.6, -39.6], hop: .8 }, { p: [-8.4, 2.6, -34.4] }, { p: [-3.4, 0, -31.2], hop: .5 },
    { p: [5, 0, -27] }, { p: [9.8, 0, -21.5] }, { p: [9.8, 0, -13], low: true }, { p: [6, 0, -7] }, { p: [1.6, 0, -2.4] },
  ],
  parts: [
    { id: 'coil', name: '點火線圈', p: [-10.4, 2.6, -41.9], at: 6 },
    { id: 'gear', name: '齒輪箱', p: [9.8, 0, -17.4], at: 11 },
    { id: 'core', name: '核心', p: [1.2, 0, -.6], at: 14 },
  ],
};
// 他快或慢看你離他多遠：不會甩掉你，也不會讓你一直贏
export const pace = (lead) => lead > 9 ? 3.6 : lead > 4 ? 5.0 : lead > 0 ? 5.9 : lead > -6 ? 6.5 : 7.4;
export const HAND = [0, 0, 4], CRUSHER = { x: 15, z: 60, w: 5.6, d: 3.2, top: 3 };
export const GANTRY = { half: 23, top: 17, z: 30, zMin: 14, zMax: 66, xMax: 19.5 };
export const LADDER = { x: -23.55, z: 26.2 };   // 吊車在 GANTRY.z 時的梯子腳
// 平地上放的東西：[種類, x, z, 轉角, 層]
export const BOXES = [
  ['box0', -10.4, -47, Math.PI / 2, 0], ['box1', -9.2, -37, Math.PI / 2, 0], ['box2', 7.2, -54, .02, 0], ['box1', 7.6, -51.4, 0, 0], ['box0', 7.4, -53, 0, 1],
  ['box2', 16, -33.5, 1.2, 0], ['box1', -18.5, -40, Math.PI / 2, 0], ['box2', -18.5, -40.6, Math.PI / 2, 1], ['box2', -21, 14, Math.PI / 2, 0], ['box0', 24.5, 6, Math.PI / 2, 0], ['box1', 24.5, 12.4, Math.PI / 2, 0], ['box2', 24.5, 8.6, Math.PI / 2, 1], ['box1', -17, 80, 0, 0], ['box0', 17, 82, 0, 0], ['box2', 17, 79.4, 0, 0],
];
export const HEAPS = [
  ['ridge', -19, -72, 1.45, 1], ['ridge', 18.5, -73, 1.68, 1], ['heapA', -25, -50, .4, 1], ['heapB', 21, -50, 1.1, 1.1], ['heapA', 24, -27, 2.0, 1], ['heapB', -21, -24, .3, 1.15], ['heapC', -1.5, -44, .9, 1.1], ['heapC', 1.5, -19.5, 2.1, 1.15],
  ['heapC', 14, -61, .4, 1.3], ['heapC', -15, -61, 2.2, 1.2], ['heapB', 14.5, -41, 2.5, 1], ['heapC', 3.5, -35.5, 1.6, .9], ['heapC', -16, -13.5, .7, 1.3], ['heapC', 17, -20, 2.9, 1.3], ['heapC', -4.8, -8.5, 1.9, .8],
  ['heapB', 4, 6.5, .7, 1.05], ['heapC', -5.5, 5, 2.4, 1.1],
  ['ridge', -40, 4, 1.57, 1.1], ['ridge', -41, 36, 1.5, 1.15], ['ridge', -40, 66, 1.62, 1.1], ['ridge', 41, 2, 1.57, 1.15], ['ridge', 41, 60, 1.6, 1.1], ['heapA', -46, -20, 1, 1.2], ['heapA', 45, -14, 2, 1.25], ['ridge', -30, 88, .05, 1], ['ridge', 32, 88, -.04, 1],
];
// 中央空地的掩體與吊車的彈藥：車磚、報廢車
export const BALES = [[-7, -65.2, .1], [-5.2, -65, -.06], [-3.4, -65.2, .04], [-1.6, -65, .1], [.2, -65.1, -.05], [2.0, -65, .08], [3.8, -65.1, 0], [5.6, -65, .1], [7.4, -65.2, -.1],
  [-9, 22, .3], [-7.6, 23, 1.2], [6, 26, .5], [8, 25.2, 1.7], [-14, 36, .2], [-12.4, 36.4, .9], [2, 38, 1.1], [12, 42, .3], [13.6, 41.4, 1.4], [-4, 50, .6], [-16, 54, .9], [5, 18, .2]];
export const CARS = [[-12, 28, .4, 0], [10, 33, 2.2, 1], [-3, 31, 1.1, 0], [3.5, 46, 2.7, 3], [-10, 44, .2, 1], [-17, 46, 1.5, 0], [17, 27, .7, 3], [17.5, 47, 1.8, 0], [-6, 60, 2.9, 3], [1, 23, 2.1, 1]];
// 每一波：人從哪個門進來。gate＝北門 0／東門 1
export const GATES = [[0, 86], [54, 31]];
// 核心被搶走：一路打到廢鐵場最南邊拿回來（foes 先在那裡等），拿到之後再打回去（back：z 走到多北才出來）
export const HUNT = { core: [0.6, 0, -82], home: 4, foes: [
  ['trooper', -3, -29], ['trooper', 5, -27.5], ['trooper', 9.8, -23], ['trooper', -2.6, -35.5], ['officer', 3.4, -46], ['trooper', -3, -55], ['trooper', 2.4, -59], ['trooper', -10.4, -41.9, 2.6],
  ['trooper', -5, -68.5], ['trooper', 4.6, -68.5], ['shield', .4, -72], ['trooper', -2.6, -78], ['officer', 3, -80]],
  back: [{ at: -99, foes: [['trooper', -3, -55], ['trooper', 2.4, -58], ['shield', 0, -52], ['trooper', 4, -50]] }, { at: -58, foes: [['trooper', 5, -27], ['trooper', -3, -29], ['trooper', 9.8, -22], ['officer', 1.5, -26]] }, { at: -30, foes: [['trooper', -3, -2], ['trooper', 3, -1], ['shield', 0, 0], ['trooper', -8, 0], ['trooper', 9, -2]] }] };
// 卡車衝進來：用槍打爆。trucks＝這一批幾台
export const RAID = { hp: 560, speed: 11.5, total: 7, waves: [{ trucks: 2, foes: [['trooper', 0], ['trooper', 1]] }, { trucks: 2, foes: [['shield', 0], ['trooper', 0], ['trooper', 1]] }, { trucks: 3, foes: [['officer', 0], ['trooper', 1], ['trooper', 1]] }] };
export const WAVES = {
  ground: [
    { foes: [['trooper', 0], ['trooper', 0], ['trooper', 0], ['trooper', 1], ['trooper', 1]] },
    { foes: [['trooper', 0], ['trooper', 0], ['shield', 0], ['trooper', 1], ['trooper', 1], ['officer', 0]] },
  ],
  crane: [
    { foes: [['trooper', 0], ['trooper', 0], ['trooper', 0], ['trooper', 0], ['trooper', 1], ['trooper', 1]], trucks: 1 },
    { foes: [['shield', 0], ['shield', 0], ['shield', 0], ['trooper', 1], ['trooper', 1], ['trooper', 0]], trucks: 2 },
    { foes: [['trooper', 0], ['shield', 0], ['trooper', 0], ['officer', 0], ['trooper', 1], ['shield', 1], ['trooper', 1], ['officer', 1]], trucks: 2 },
    { foes: [['trooper', 0], ['trooper', 1]], trucks: 4 },
    { foes: [['trooper', 0], ['trooper', 0], ['shield', 0], ['shield', 0], ['trooper', 1], ['trooper', 1], ['shield', 1], ['officer', 1]], trucks: 1 },
    { foes: [['trooper', 0], ['trooper', 0], ['trooper', 1], ['trooper', 1]], trucks: 1, boss: true },
  ],
};
export const BOSS = { layers: 3, stun: 3.2, speed: 2.3, throwEvery: 5.2, dmg: 34 };
