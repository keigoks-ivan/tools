// 第四章「全速」：車隊在海上公路全速逃，蒼焰飛在旁邊打。只有數字，不碰畫面，測試可以單獨跑。
//   車隊停在原地、整條路往後退（每秒 PACE 公尺）；前方＝−z。u＝離路中線幾公尺（右邊是海，正的），h＝離橋面多高。
export const X0 = 2600, DECK = 16, SEA = -1, PACE = 78, HALF = 11.6, SPAN = 48, TALL = 17;
export const TUBE = { half: 22, top: 40, ease: 330 };                      // 隧道：半寬、拱頂高、洞口前多遠開始往中間收
export const ARENA = { u0: -48, u1: 190, z0: -235, z1: 160, top: 125 };    // 打得到的範圍
export const TRUCKS = [[-1.9, -44], [1.9, -22], [-1.9, 0], [1.9, 22], [-1.9, 44]];
export const START = { x: X0, z: 92, yaw: Math.PI };
export const TOWER = { gap: 960, leg: 17, wide: 3.2, beam: [60, 67], top: 150 };
// 橫在路上的東西：half＝往兩邊伸多遠；y0～y1＝擋住的高度；soft＝撞了會爛，衝得過去
export const BARS = {
  sign: { half: 13, y0: 20, y1: 27, hurt: 260, soft: true },
  foot: { half: 58, y0: 25, y1: 33, hurt: 620 },
  high: { half: 420, y0: 47, y1: 62, hurt: 620 },
};
export const LEGS = [
  { title: '追兵', jets: [['grunt', -30, 2.0], ['grunt', 46, 3.4], ['grunt', 96, 14], ['grunt', -26, 16], ['brawler', 60, 28], ['grunt', -30, 30], ['grunt', 100, 42], ['grunt', 40, 43], ['ace', -28, 45]],
    cars: [[-7.8, 1.0], [7.8, 1.8], [-7.8, 11], [7.8, 12], [-7.8, 25], [7.8, 26], [-7.8, 38], [7.8, 39]], bars: [['sign', 9], ['sign', 24], ['sign', 40], ['sign', 52]] },
  { title: '前面有橋', jets: [['brawler', 70, 1.5], ['grunt', -30, 4], ['ace', 60, 14], ['grunt', 110, 16], ['brawler', -30, 29], ['grunt', 60, 31], ['ace', 90, 43], ['ace', -26, 45]],
    cars: [[7.8, 6], [-7.8, 7], [7.8, 19], [-7.8, 20], [7.8, 33], [-7.8, 34]], bars: [['foot', 3], ['high', 9], ['foot', 14], ['sign', 19], ['high', 25], ['foot', 31], ['foot', 36], ['high', 42], ['sign', 47], ['foot', 53]] },
  { title: '撞過來了', jets: [['grunt', -30, 3], ['grunt', 60, 12], ['brawler', 90, 24], ['grunt', -28, 34], ['ace', 50, 44]], cars: [[-7.8, 8], [7.8, 18], [-7.8, 30], [7.8, 40]], bars: [],
    rams: [[0, 1], [-5, 7], [5, 8.6], [0, 15], [-6, 21], [6, 21], [0, 28], [-5, 34], [5, 35.4], [0, 41], [-6, 47], [0, 48.4], [6, 49.8]] },
  { title: '隧道', tube: true, haulers: [[-8.2, -118, 0], [8.2, -176, 0], [8.2, -118, 22], [-8.2, -176, 23], [-8.2, -240, 24]], cars: [[-7.8, 9], [7.8, 10], [-7.8, 18], [7.8, 19], [-7.8, 33], [7.8, 34]], bars: [] },
  { title: '殺出去', out: true, haulers: [[-8.2, -118, 0], [8.2, -118, 1.5], [-8.2, -176, 20], [8.2, -176, 21.5], [-8.2, -236, 42]], jets: [['grunt', -30, 4], ['grunt', 100, 6], ['ace', 60, 15], ['grunt', -28, 26], ['brawler', 80, 28], ['grunt', 110, 38], ['ace', -30, 46]],
    cars: [[7.8, 10], [-7.8, 11], [7.8, 32], [-7.8, 33]], bars: [['sign', 8], ['foot', 16], ['sign', 24], ['high', 31], ['foot', 39], ['sign', 47]] },
  { title: '黑鯨', whale: true, bars: [] },
];
// 迎面衝過來的油罐拖車：從多遠出現、每秒衝多快、多耐打、撞到車隊扣多少
export const RAM = { from: -430, speed: 46, ap: 2100, hurt: 6, r: 5 };
export const WHALE = {
  guns: [[0, 18.6, -26], [0, 18.6, 40], [-10.4, 10.5, 2], [10.4, 10.5, 22]], gunAp: 8500,
  engines: [-1, 1].flatMap((s) => [10.5, 17, 23.5, 30].map((x) => [s * x, 17.6, -60])), engineAp: 5600,
  side: 96, low: 9, lean: 45, warn: 3.0, stop: 4200,   // 平常離多遠、離水多高、壓過來時離多遠、預備幾秒、這段時間打掉多少就會被打退
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// 在 z 這裡要往中間收多少（0＝外面、1＝隧道裡）。door＝洞口、gate＝出口現在在哪個 z；null＝沒有
export function squeeze(z, door = null, gate = null) {
  if (door === null) return 0;
  const k = door >= z ? 1 : smooth((TUBE.ease - (z - door)) / (TUBE.ease - 70));
  return gate !== null && gate >= z ? Math.min(k, 1 - smooth((gate - z) / 160)) : k;
}
// 橫桿擋不擋得到：u、h＝機體腳底
export const blocks = (bar, u, h) => Math.abs(u) < bar.half + 4 && h < bar.y1 && h + TALL > bar.y0;
// 從哪邊出去比較近
export const dodge = (bar, h) => (h + TALL / 2 > (bar.y0 + bar.y1) / 2 ? bar.y1 + 1 : Math.max(0, bar.y0 - TALL - 1));
// 隧道裡離中線 u 公尺的地方，拱頂下面最高能到橋面上幾公尺
export const roof = (u) => 15 + 15 * Math.sqrt(Math.max(0, 1 - (u / TUBE.half) ** 2));
