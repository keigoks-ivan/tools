// 第五章「第七機庫」：蒼焰躺在巨型拖車上被運走。這裡只有數字：拖車各段的尺寸、掩體、敵人位置、流程。
//   拖車座標：x 往左、y 從甲板算起、z 往車頭。跑起來以後拖車其實不動，是路往後退；碰撞、敵人的走位都照舊。
export const AT = { x: 620, y: 25, z: 1520 };          // 跑起來之後，拖車停在外海上空的這個位置（路面高度＝y）
export const DECK = 1.75, HALF = 6, ROAD = 11, SPEED = 34, RAIL = 5.86;
export const CARS = { R: [-36, -15], M: [-13, 11], C: [13, 28] };
export const LINK = [[-15.2, -12.8], [10.8, 13.2]];     // 車廂之間的踏板
// 蒼焰半躺在起豎架上：腳在後、頭在前，胸口朝後上方
export const FEET = -9, LIFT = 1.4, TILT = 42 * Math.PI / 180, STAND = 82 * Math.PI / 180;
// 機體座標（x、身高 y、往前 f）→ 拖車座標
export const onMech = (x, y, f, tilt = TILT) => { const s = Math.sin(tilt), c = Math.cos(tilt); return [-x, LIFT + y * s + f * c, FEET + y * c - f * s]; };
export const HATCH = onMech(0, 13.2, 1.9);
// 樓梯：z0＝車頭側的低處，z1＝平台那一頭；後面用柵欄封住（底下鑽不過去）
export const STAIR = { x0: 4.5, x1: 5.9, z0: 6.7, z1: -2.7, top: 9.9 }, PLATE = { x0: -1.5, x1: 5.9, z0: -4.9, z1: -2.7, y: 9.9 };
export const START = [0, 0, -33.6], LEVER = [3.3, 0, -11.8];
export const CLAMPS = [[-5.45, 0, -7.4], [-5.45, 0, 6.2], [0, 0, 18.1]];
// 掩體與碰撞：[x0, x1, y0, y1, z0, z1, 材質, 種類]；open＝人過不去、子彈過得去（架子底下是空的）
export const BOXES = {
  R: [
    [-5.3, -2.9, 0, 2.6, -31.2, -25.2, 'metal', 'cont'], [2.7, 5.1, 0, 2.6, -24.6, -18.6, 'metal', 'cont'],
    [1.6, 2.9, 0, 1.25, -30.2, -28.9, 'wood', 'crate'], [2.9, 4.2, 0, 1.25, -30.0, -28.7, 'wood', 'crate'], [2.2, 3.5, 1.25, 2.4, -30.1, -28.9, 'wood', 'crate'],
    [-1.4, 1.4, 0, 1.12, -25.9, -25.4, 'metal', 'shield'], [-4.6, -3.2, 0, 1.25, -21.2, -19.8, 'wood', 'crate'], [-3.2, -1.9, 0, 1.25, -21.0, -19.7, 'wood', 'crate'],
    [-.6, 1.4, 0, 1.12, -19.0, -18.5, 'metal', 'shield'], [-5.3, -4.0, 0, 1.5, -17.6, -15.9, 'metal', 'gen'],
  ],
  M: [
    [-3.95, 3.95, 0, 2.4, -9.6, 9.7, 'metal', 'open'], [-4.2, -3.6, 0, 1.7, -9.9, -8.3, 'metal', ''], [3.6, 4.2, 0, 1.7, -9.9, -8.3, 'metal', ''], [-3.1, -2.1, 0, .8, 8.4, 9.7, 'metal', ''], [2.1, 3.1, 0, .8, 8.4, 9.7, 'metal', ''], [-1.4, 1.4, 0, 1.4, 5.2, 7.8, 'metal', ''], [-3.6, 3.6, 2.4, 7.4, -7.6, 8, 'metal', ''], [-2.2, 2.2, 7.4, 10.8, -1.7, 5.5, 'metal', ''],
    [-3.6, -1.8, 0, 1.12, -12.0, -11.6, 'metal', 'shield'], [3.95, 5.9, 0, 1.08, -9.0, -8.9, 'metal', 'open'],
  ],
  C: [[-4.6, 4.6, 0, 4.6, 19, 28, 'metal', ''], [-4.4, -2.0, 0, 1.12, 15.4, 15.9, 'metal', 'shield'], [2.0, 4.4, 0, 1.12, 15.4, 15.9, 'metal', 'shield'], [3.4, 5.0, 0, 1.25, 17.2, 18.6, 'wood', 'crate']],
};
// 出場：k＝種類，at＝[x, z]。車隊跳上來的人從 side 那一側上
export const FIRST = [['trooper', 0, -20.4], ['trooper', -4.4, -23.2], ['officer', 2.0, -17.0], ['shield', -1.2, -16.4]];
export const JEEPS = {
  rear: [{ side: 1, slot: -29, wait: 7, crew: ['trooper', 'trooper'] }, { side: -1, slot: -21, wait: 13, crew: ['trooper', 'officer'] }, { side: 1, slot: -25, wait: 22, crew: ['trooper', 'trooper'] }],
  tail: [{ side: 1, slot: -24, wait: .1, crew: ['trooper', 'trooper', 'trooper'] }, { side: -1, slot: -28, wait: .5, crew: ['shield', 'trooper', 'trooper'] }],
  front: [{ side: -1, slot: 0, wait: 6, crew: ['trooper', 'trooper'] }, { side: 1, slot: 15, wait: 15, crew: ['trooper', 'officer'] }, { side: -1, slot: 15, wait: 27, crew: ['trooper', 'shield'] }],
};
export const GUARDS = [['trooper', 3.0, 14.4], ['officer', -3.2, 16.8], ['heavy', 1.6, 17.6]];
// 車隊的人跳上甲板落在哪：依車廂挑沒有箱子的地方
export const HOPS = { R: [[1.0, -27.6], [-1.6, -23.2], [1.2, -22.2], [-.6, -28.6], [-1.6, -17.6], [1.4, -16.4]], M: [[-5.1, -10.6], [-5.1, 9.2], [-5.1, 2.4], [-2.4, 10.7]], C: [[-3.2, 13.9], [3.2, 13.9], [-3.4, 17.6], [0, 16.8]] };
// 橋上跟在後面的距離：機庫裡拖車離人越遠開越慢，永遠追得上
export const pace = (gap, tail) => tail > 80 ? 0 : Math.max(.5, Math.min(5.6, 6.6 - gap * .42));
export const HANGAR = { z: 68, tail: 38, gate: 106 };   // 機庫裡：車道中心、車尾起點、東邊隧道口
export const toWorld = (x, y, z) => [AT.x + z, AT.y + DECK + y, AT.z - x];
export const toLocal = (x, y, z) => [AT.z - z, y - AT.y - DECK, x - AT.x];
export const boxWorld = ([x0, x1, y0, y1, z0, z1]) => ({ x0: AT.x + z0, x1: AT.x + z1, y0: AT.y + DECK + y0, y1: AT.y + DECK + y1, z0: AT.z - x1, z1: AT.z - x0 });
