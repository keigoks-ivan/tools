// 斷橋的尺寸與流程。橋面高 100、橋從 z=0 到 z=300；橋底有兩條維修走道，斷掉的兩段用鋼索滑過去
export const DECK = 100, WALK = 94.5, L = 300, BAY = 12, HALF = 5.35, RIVER = 6, LANE = 3.4;
const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }, h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, z) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; }
const fbm = (x, z) => noise2(x, z) * .55 + noise2(x * 2.1 + 9, z * 2.1) * .28 + noise2(x * 4.3, z * 4.3 + 5) * .17;
// 峽谷：兩岸是高地，中間往下切到河面；岩壁一階一階
export function height(x, z) {
  const a = Math.abs(x), wind = Math.sin(x * .011) * 26 + Math.sin(x * .027 + 1) * 9, near = sm(16, 60, a), e0 = 2 + wind * near + (fbm(x * .05, 3) - .5) * 26 * near * (1 - .85 * sm(140, 320, a)), e1 = L - 2 + wind * near + (fbm(x * .05, 8) - .5) * 26 * near * (1 - .85 * sm(140, 320, a)), far = 1 - .85 * sm(140, 320, a), bend = Math.sign(x) * 165 * sm(60, 420, a), inn = Math.min(z - e0 - bend, e1 + bend * .9 - z);
  const top = DECK - .06 + sm(9, 40, a) * (fbm(x * .02, z * .02) * 13 - 2) + sm(70, 230, a) * 46 * (.6 + fbm(x * .008 + 3, z * .008) * .9) + sm(60, 210, Math.max(-z, z - L)) * 40 * fbm(x * .009, z * .009 + 4);
  if (inn <= 0) return top - sm(-7, 0, inn) * .7 * near; const w = 66 + fbm(x * .02 + 7, 2) * 26 * far, k = Math.min(1, inn / w), sf = k * 5 + fbm(x * .035, z * .05) * 2.6 + fbm(x * .11, z * .13 + 4) * .7 * far, step = (Math.floor(sf) + sm(.55, 1, sf - Math.floor(sf))) / 6.4, d = Math.min(1, sm(0, .34, k) * .52 + sm(.2, 1, k) * .48) * .72 + Math.min(1, step) * .28;
  return Math.max(RIVER - 5, top - (top - RIVER + 4) * d + ((fbm(x * .09, z * .09) - .5) * 11 - Math.abs(fbm(x * .045 + 3, z * .02) - .5) * 26 * far) * sm(0, .12, k) * (1 - .6 * sm(.7, 1, k)));
}
export const PLATS = [36, 66, 88, 166, 200, 264], WALKS = [[9, 33], [39, 63], [69, 85], [169, 197], [267, 285]], HATCH = { x: LANE, z: 14 }, UP = { x: LANE, z: 282 };
export const BOMBS = [{ x: -4.2, z: 38.6 }, { x: 4.2, z: 68.2 }, { x: -4.2, z: 168.6 }, { x: 4.2, z: 266.6 }];
export const ZIPS = [{ z0: 90.2, z1: 164.2 }, { z0: 202.2, z1: 262.2 }], ZIP = { speed: 15.5, y0: 2.5, y1: 1.95, sag: 1.3 };
// 掩體：[離中央, z, 橫放]
export const CHESTS = [[-1.2, 35, 1], [2.9, 52, 0], [-2.9, 50, 0], [1.6, 66.6, 1], [-3.9, 65.2, 0], [0, 167.2, 1], [-3.9, 164.6, 0], [2.9, 182, 0], [-2.9, 186, 0], [-1.4, 265.4, 1], [2.9, 273, 0]];
export const FOES = [
  { at: 24, foes: [['trooper', 3.4, 44], ['trooper', -3.4, 47]] }, { at: 44, foes: [['trooper', -3.4, 63.5], ['trooper', 1.2, 67.8], ['officer', 3.9, 78]] }, { at: 70, foes: [['trooper', -3.4, 84], ['trooper', 3.4, 85]] },
  { at: 91, air: true, foes: [['trooper', 9.6, 116], ['trooper', -9.6, 128], ['trooper', 9.6, 142], ['trooper', -9.6, 150], ['trooper', 0, 168.6], ['trooper', -3.6, 167.4]] }, { at: 166, foes: [['trooper', 3.4, 184], ['trooper', -3.4, 188], ['trooper', 3.4, 194], ['officer', 0, 200]] },
  { at: 203, air: true, foes: [['trooper', -9.6, 220], ['trooper', 9.6, 230], ['trooper', -9.6, 243], ['trooper', 1.8, 266.6], ['trooper', -2.6, 266.6]] }, { at: 263, foes: [['trooper', -3.4, 274], ['trooper', 3.4, 277], ['officer', 3.4, 283]] },
];
export const BASKETS = FOES.filter((w) => w.air).flatMap((w) => w.foes.filter((f) => Math.abs(f[1]) > 8).map((f) => [f[1], f[2]]));
export const CLOCK = { start: 95, zip: 75, far: 60 }, ARENA = { z0: 262, z1: 294, x: 4.7 }, BREAK = [18, 20], RUN = { from: 262, to: 208 };
export const ORDER = ['start', 'hatch', 'under', 'zip', 'far', 'sky', 'duel', 'run'];
// 守住橋頭：敵人從南邊的路上來，裝甲車停在 to 開火。foes＝[種類, x, z]
export const HEAD = { bags: [[-3.3, 1.6, 0], [3.3, 1.9, 0], [0, 3.6, 0], [-4.4, 9.5, .1], [4.4, 9.8, -.1]], waves: [
  { foes: [['trooper', -3, -52], ['trooper', 3, -55], ['trooper', -6, -60], ['trooper', 6, -62], ['trooper', 0, -66]] },
  { cars: [[1.6, -34]], foes: [['shield', -2, -54], ['trooper', 4, -58], ['trooper', -5, -60], ['officer', 0, -64], ['trooper', 7, -60]] },
  { cars: [[-2.2, -30], [4.7, -44]], foes: [['trooper', -6, -56], ['trooper', 6, -56], ['shield', 0, -54], ['shield', 3, -58], ['trooper', -3, -64], ['officer', 2, -66]] }] };
// 爬回橋面：攻擊機，最後一批人從橋上衝過來
export const SKY = { hp: 2100, n: 3, foes: [['trooper', -2, 214], ['trooper', 2, 216], ['shield', 0, 219], ['trooper', -3, 222], ['officer', 2.6, 224], ['trooper', 0, 227]] };
