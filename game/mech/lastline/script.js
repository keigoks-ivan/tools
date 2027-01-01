// 續作港口撤離線：前三章有自己的地圖、觸發區與敵人，僅共用操作介面。
import * as THREE from 'three';
import { garrison } from '../zero/muster.mjs?v=10';
import { MECH6 as PREQUEL_CONTROLS } from '../zero/script.js';
export { escortSupport } from './campaign-support.mjs';
export { drydockBreakoutConfig } from './drydock-breakout.mjs';
import { POWER } from './ignite-yard.mjs';
import { X0, START as DASH_START, LEGS as DASH_LEGS } from './dash-plan.mjs';
import { START as BARRAGE_START, LEGS as BARRAGE_LEGS } from './barrage-plan.mjs';
import { LEGS as BOARDING_LEGS } from './boarding-plan.mjs';
import { LEGS as BEAST_LEGS } from './beast-plan.mjs';
const OP = '白鷺', ME = '零號', EN = '獵犬港區分隊', DOG = '黑犬';
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
export const SAVE_KEY = 'lastline';
export const LAYOUT = 'harbor-v2';
export const FOOT_EXTENT = 600;
export const FIRST_MECH = 4;
// 開場：四個鏡頭，主角自己講的話。直排，一個字串一行（劇照由遊戲場景自行拍攝）
const shot = (art, say) => ({ art: new URL(`./prologue/${art}.webp`, import.meta.url).href, say });
export const INTRO = [
  shot('1-port', ['停火了', '有人不認']),
  shot('2-convoy', ['六十四個人', '被扣在港口']),
  shot('3-azure', ['蒼焰', '也被拖進去']),
  shot('4-dawn', ['天亮以前', '全部帶走']),
];
export const CHAPTERS = [
  { n: 1, name: '無聲入港', en: 'QUIET HARBOR', start: 'start', yaw: 0, music: 1, end: { after: 'N6', at: p => Math.hypot(p.x + 105, p.z + 100) < 4 } },
  { n: 2, name: '冷凍庫', en: 'DEEP FREEZE', start: 'ch2', yaw: Math.PI / 2, music: 3, end: { after: 'K6', at: p => Math.hypot(p.x, p.z - 5) < 4.6 } },
  { n: 3, name: '撞牆', en: 'BREAK THE WALL', start: 'ch3', yaw: 0, music: 5 },
  { n: 4, name: '全速', en: 'FULL THROTTLE', mech: true },
  { n: 5, name: '失落防線', en: 'LAST LINE', mech: true },
];
export const MECH_WALK = { ch: 0 };
export const HATCH_ROUTE = [[4, 60], [4, 74, 7], [4, 90, 7], [4, 102, 12.4], [4, 105, 12.4], [32, 105, 12.4], [32, 99.8, 12.4], [40, 99.8, 12.4]];
const soldier = (x, z, type = 'trooper', more = {}) => ({ type, x, z, yaw: Math.PI, ...more });
const drone = (x, z, y = 7) => ({ type: 'drone', x, z, y });
const encounter = (id, ch, obj, guide, enemies, more = {}) => ({ id, ch, obj, fight: obj, guide, enemies, trigger: p => Math.hypot(p.x - guide[0], p.z - guide[1]) < 4, lines: [], done: [], ...more });
// 突擊戰（zero/assault.mjs）：全部打完才往下走
const crew = (n, k = 'trooper') => Array.from({ length: n }, (_, i) => i ? 'trooper' : k);
const fight = (id, at, more) => ({ at, get label() { return ASSAULTS[id].live || ASSAULTS[id].obj; }, auto: (G) => G.assault.run(id), ...more });
const yardIn = (...to) => [[22.6, -92], [22.4, -74], [14, -71.6], [-20, -71], ...to];
// 黑犬開車繞的那一圈：船塢門口出發，往東、繞過棚子、沿北邊往西，再從南邊回來
export const LAP = [[2, 2], [20, 2], [40, -8], [46, -38], [44, -61], [34, -71.2], [16, -71.5], [-20, -71.5], [-52, -70.5], [-96, -69], [-105, -60], [-105, -36], [-97, -24], [-74, -20], [-36, -20], [-25, -8], [-12, 1.4]];
export const ASSAULTS = {
  yard: { ch: 1, obj: '守住出口', win: '路清空了', gun: { at: [-103, -67], yaw: Math.PI / 2, kind: 'mg', up: .8 }, lines: [[EN, '他在外面！整隊過去！']],
    route: (goal, focus, h) => goal.set(-62 + Math.random() * 14, 17 + Math.random() * 5, -62 + h.side * 20), stages: [
    [['men', .2, [['trooper', -62, -66], ['trooper', -58, -72], ['trooper', -70, -60], ['trooper', -66, -76]]], ['truck', 2, yardIn([-52, -70], [-74, -70]), crew(4)]],
    [['truck', .2, yardIn([-52, -68], [-72, -63]), crew(5, 'officer')], ['truck', 3, yardIn([-52, -71], [-70, -74]), crew(5)], ['heli', 8, [40, 34, -60], [-70, -50], 900]],
    [['tank', .2, yardIn([-52, -69], [-66, -69]), 900], ['truck', 2, [[20, -14], [-20, -18], [-52, -38], [-78, -50]], crew(5, 'shield')], ['men', 5, [['drone', -60, -66, 9], ['drone', -56, -70, 11], ['drone', -64, -60, 8]]]],
    [['truck', .2, yardIn([-52, -72], [-76, -73]), crew(5, 'heavy')], ['tank', 1, [[20, -14], [-20, -18], [-52, -36], [-71, -43]], 900], ['heli', 5, [40, 34, -90], [-76, -60], 900], ['heli', 8, [40, 34, -20], [-64, -56], 900]] ] },
  ride: { ch: 2, until: 'K6', obj: '上車', win: '甩掉他們了', slack: 1, limit: 30, car: { path: LAP, speed: 11.5, spots: [[-48, -34], [-80, -42], [-30, -44], [24, -14], [-84, -6], [30, 18], [55, -60], [-50, 4], [-20, -84.5], [-112, -14]] }, gun: { at: [2, 2], yaw: Math.PI / 2, kind: 'mg', up: .9, down: .5 }, lines: [[DOG, '上車！後面交給你。']], stages: [
    [['chase', .5, -1.3, 11], ['chase', 2, 1.4, 17], ['chase', 7, 0, 13]],
    [['ram', .5, 0, 480], ['chase', 1.5, 1.5, 10], ['chase', 3, -1.5, 16], ['heli', 5, [-60, 30, -45], [-48, -34], 800]],
    [['chase', .3, -1.5, 9], ['chase', 1.2, 1.5, 14], ['ram', 4, .8, 480], ['ram', 9, -.8, 480], ['chase', 10, 0, 12]],
    [['heli', .3, [-60, 30, -45], [-48, -34], 900], ['heli', 3, [60, 30, -45], [24, -14], 900], ['chase', 2, 1.3, 11], ['chase', 6, -1.4, 10], ['ram', 9, 0, 480], ['chase', 12, 1.4, 15, 700]],
    [['ram', .3, -1, 480], ['ram', 1.5, 1, 480], ['chase', 1, -1.5, 9, 640], ['chase', 2, 1.5, 13, 640], ['chase', 4, 0, 17, 640], ['heli', 6, [-60, 30, -45], [-48, -34], 1000]] ] },
  dock: { ch: 3, obj: '擋住追兵', win: '追兵沒了', gun: { at: [1, 2], yaw: Math.PI, kind: 'cannon' }, lines: [[DOG, '他們追來了。那門砲還能用。']],
    route: (goal, focus, h) => goal.set(-8 + h.side * 20, 18 + Math.random() * 5, -44 + Math.random() * 8), stages: [
    [['truck', .2, [[46, -66], [46, -34], [43, -14], [30, -12]], crew(4)], ['truck', 2, [[-104, -66], [-104, -32], [-72, -26], [-42, -24]], crew(4)], ['men', 3, [['trooper', -4, -44], ['trooper', 2, -48], ['trooper', -14, -44]]]],
    [['tank', .2, [[22.5, -92], [22.5, -74], [4, -71], [-20, -70], [-26, -56]], 1000], ['truck', 2, [[46, -66], [46, -30], [40, -12], [26, -14]], crew(5, 'officer')], ['tank', 5, [[-104, -66], [-104, -34], [-76, -30], [-48, -34]], 1000]],
    [['tank', .2, [[46, -72], [46, -44], [43, -18], [32, -9]], 1000], ['tank', 1, [[-104, -66], [-104, -30], [-70, -26], [-40, -26]], 1000], ['heli', 3, [20, 34, -110], [-16, -30], 1000], ['truck', 5, [[-66, -68], [-50, -69], [-37, -67], [-30, -46]], crew(5, 'shield')], ['tank', 9, [[22.5, -92], [22.5, -74], [4, -71], [-20, -70], [-26, -52]], 1000]] ] },
};
export const ENCOUNTERS = [
  // 第一章：背後貼近無聲解決；拉掉總電源；躲探照燈；最後一段才大聲打
  encounter('N1', 1, '從背後解決門口的守衛', [-177, -217], [soldier(-177.4, -212.5, 'trooper', { yaw: .15 }), soldier(-170.6, -209.6, 'trooper', { yaw: .5 })], {
    trigger: () => true, noReserve: true }),
  encounter('N2', 1, '關掉倉庫的燈', [-187.2, -202.6], [
    soldier(-187.5, -193, 'trooper', { yaw: 0, patrol: [[-187.5, -193], [-187.5, -180]] }), soldier(-181, -182.6, 'trooper', { yaw: 0, patrol: [[-181, -182.6], [-173.4, -181.6]] }),
    soldier(-189.6, -166, 'trooper', { yaw: 0, patrol: [[-189.6, -172], [-189.6, -156]] }), soldier(-180.8, -163, 'trooper', { yaw: 0, patrol: [[-180.8, -174], [-180.8, -156.5]] }),
    soldier(-169, -166, 'officer', { y: 3.6, yaw: -Math.PI / 2, post: true }), soldier(-186.6, -141, 'trooper', { yaw: 0, patrol: [[-186.6, -148], [-186.6, -139]] })], {
    trigger: () => true, noReserve: true, route: [[-181.5, -209], [-181.5, -202.4]], fight: '關掉倉庫的燈',
    operation: { bypass: true, steps: () => [
      { at: [-187.2, -202.6], label: '關燈', use: true, event: 'lightsOff', say: [EN, '停電？誰去看一下。'], checkpoint: true },
      { at: [-180, -129.6], via: [[-182.2, -201.4], [-182.2, -194.2], [-187.7, -192.4], [-187.6, -178], [-187.5, -156], [-179.2, -155.2], [-179.2, -148.4], [-180, -138]], label: '摸黑穿過倉庫', r: 3.4 }] },
    stealth: { reinforce: [soldier(-180, -134), soldier(-174, -133)], lines: [[EN, '有人！開火！']] } }),
  encounter('N3', 1, '穿過貨櫃場', [-181, -125], [
    soldier(-160, -88, 'sniper', { y: 7.2, post: true, lamp: true, yaw: -Math.PI * .7 }),
    soldier(-181, -119, 'trooper', { yaw: Math.PI / 2, patrol: [[-184, -119.4], [-173, -119.4]] }), soldier(-196, -105, 'trooper', { yaw: Math.PI / 2, patrol: [[-197, -104.6], [-189.6, -104.2]] }),
    soldier(-173.6, -95, 'trooper', { yaw: 0, patrol: [[-172.4, -104.6], [-173.4, -91.4]] }), soldier(-162, -107, 'officer', { yaw: Math.PI / 2, patrol: [[-165, -108], [-154, -108]] }),
    soldier(-156, -96, 'trooper', { yaw: 0, patrol: [[-156, -104.8], [-156, -95]] })], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [
      { at: [-150.6, -100], via: [[-179.6, -124.4], [-183.8, -123.4], [-184, -104.4], [-172.6, -104], [-171, -107], [-165.4, -107.4], [-157, -105.6], [-156, -100.6]], label: '躲開探照燈', r: 3 }] },
    lines: [[OP, '別走進光裡。']],
    stealth: { reinforce: [soldier(-198, -122), soldier(-205, -100), soldier(-176, -88)], lines: [[EN, '在貨櫃那邊！']] } }),
  encounter('N4', 1, '清空無線電室', [-146, -100], [
    soldier(-141.6, -99.2, 'trooper', { yaw: Math.PI / 2 }), soldier(-133.6, -103.4, 'officer', { yaw: Math.PI }), soldier(-126, -106.6, 'trooper', { yaw: Math.PI / 2 }), soldier(-124.6, -95, 'trooper', { yaw: .6 })], {
    trigger: () => true, noReserve: true, fight: '清空無線電室', operation: { steps: () => [
      { at: [-141, -100], label: '清空無線電室', auto: (G) => G.enemies.every((e) => e.dead || e.pos.x < -149 || e.pos.x > -113 || e.pos.z < -122 || e.pos.z > -78) },
      { at: [-135, -105.4], label: '接無線電', use: true, event: 'radio' }] } }),
  encounter('N5', 1, '撐住', [-135, -100], [], {
    trigger: () => true, after: 'N4', wait: 7.4, mark: V(-104, -68), next: '殺出去', nextRoute: [[-120, -100], [-109, -100], [-106, -84]],
    hold: { t: 46, gap: 10, slack: 4, waves: [
      [soldier(-158, -99), soldier(-157, -103), soldier(-106, -98), soldier(-105, -103)],
      [soldier(-159, -101, 'shield'), soldier(-156, -98), soldier(-104, -100, 'officer'), drone(-107, -103, 5), drone(-153, -97, 5)],
      [soldier(-105, -97, 'heavy'), soldier(-107, -103), soldier(-158, -104), soldier(-157, -97), drone(-106, -96, 5)],
      [soldier(-159, -98, 'heavy'), soldier(-156, -104, 'shield'), soldier(-105, -102), soldier(-104, -97), drone(-152, -103, 5), drone(-108, -104, 5)]] },
    lines: [] }),
  encounter('N6', 1, '守住出口', [-104, -68], [], {
    trigger: p => Math.hypot(p.x + 104, p.z + 68) < 12, route: [[-120, -100], [-109, -100], [-106, -84]], noReserve: true, mark: V(-105, -100), next: '去冷凍庫', nextRoute: [[-106, -84]], operation: { bypass: true, steps: () => [
      fight('yard', [-104, -68])] } }),
  // 第二章：打破氮氣管把人凍住；救出黑犬；開總閥；躲在他扛的鋼門後面推進
  encounter('K1', 2, '殺進冷凍庫', [-88, -104], [
    soldier(-79.4, -107.4, 'trooper', { yaw: -Math.PI / 2 }), soldier(-72.6, -107.6, 'trooper', { yaw: -Math.PI / 2 }), soldier(-69.4, -101.2, 'officer', { yaw: -Math.PI / 2 }), soldier(-78.4, -100.2, 'trooper', { yaw: -Math.PI / 2 }),
    soldier(-62.8, -106.8, 'trooper', { yaw: -Math.PI / 2, patrol: [[-62.8, -106.8], [-68.4, -107]] }), soldier(-63.6, -101.4, 'shield', { yaw: -Math.PI / 2 }), soldier(-60.2, -110.8, 'trooper', { yaw: -Math.PI / 2 }), soldier(-60, -93, 'trooper', { yaw: Math.PI, patrol: [[-60, -93], [-73, -92.6]] })], {
    trigger: p => p.x > -98 && p.x < -40 && p.z < -79, noReserve: true, fight: '清空冷凍庫' }),
  encounter('K2', 2, '打開冷凍艙', [-67, -118.9], [], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [
      { at: [-67, -119.2], via: [[-70.6, -107], [-69.8, -115.6]], label: '打開冷凍艙', use: true, event: 'cell' },
      { at: [-67, -117.4], label: '黑犬', auto: (G) => G.ice.freed }] } }),
  encounter('K3', 2, '撐到總閥充滿', [-64, -107], [], {
    after: 'K2', wait: .1, noReserve: true, lines: [[EN, '封門！一個都不准走！']],
    hold: { t: 34, gap: 8, slack: 99, waves: [
      [soldier(-98, -101), soldier(-98, -106), soldier(-37, -101), soldier(-37, -105.6)],
      [soldier(-99, -103, 'shield'), soldier(-98, -107), soldier(-37, -100, 'officer'), drone(-37, -104, 4)],
      [soldier(-37, -106, 'heavy'), soldier(-36.6, -101), soldier(-98, -101), soldier(-99, -105, 'officer')],
      [soldier(-98, -103, 'heavy'), soldier(-98, -107), soldier(-37, -102, 'shield'), soldier(-36.6, -106)]] },
    operation: { bypass: true, steps: () => { let t0 = null; return [
      { at: [-64, -107], via: [[-70.6, -115.4], [-70.2, -108.6]], label: '總閥充壓中', auto: (G) => G.t - (t0 ??= G.t) > 34 },
      { at: [-53.5, -113.4], via: [[-60.6, -109.4]], label: '轉開總閥', use: true, event: 'valve', r: 2 },
      { at: [-57, -110], label: '打碎他們', auto: (G) => G.ice.cleared }]; } } }),
  encounter('K4', 2, '躲在黑犬後面推進', [-45.4, -103.2], [
    { type: 'heavy', x: 4, z: -103.2, yaw: -Math.PI / 2, post: true, gunner: true }, soldier(-18.8, -109, 'trooper', { y: 2.62, yaw: -Math.PI / 2, post: true }), soldier(-31.4, -97.4, 'trooper', { y: 2.62, yaw: -Math.PI / 2, post: true }), soldier(-6.2, -97.4, 'officer', { y: 2.62, yaw: -Math.PI / 2, post: true }),
    soldier(9.4, -99.6, 'trooper', { yaw: -Math.PI / 2 }), soldier(9.6, -106.6, 'trooper', { yaw: -Math.PI / 2 })], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [
      { at: [-44.6, -103.2], via: [[-52.4, -108.6], [-46, -104.6]], label: '跟上黑犬', auto: (G) => G.ice.nestDown || G.ice.lane?.phase === 'push' },
      { at: [-1, -103.2], label: '躲在鋼門後面', auto: (G) => G.ice.nestDown }] } }),
  encounter('K5', 2, '跑到船塢', [1.6, -3], [
    soldier(4.6, -84, 'trooper', { yaw: Math.PI }), soldier(-3.4, -72, 'shield', { yaw: Math.PI }), soldier(3.4, -56, 'trooper', { yaw: Math.PI }), soldier(-5.6, -50, 'officer', { yaw: Math.PI }), soldier(1.6, -36, 'trooper', { yaw: Math.PI }), soldier(-4.4, -25, 'trooper', { yaw: Math.PI }), soldier(2.6, -15, 'heavy', { yaw: Math.PI }), drone(8, -46, 6)], {
    trigger: () => true, noReserve: true, lines: [['黑犬', '蒼焰在船塢。']], operation: { bypass: true, steps: () => [
      { at: [.4, -6], via: [[1.6, -107.2], [7, -106.4], [5, -92], [5.4, -86], [5.8, -72], [0, -61], [.2, -44], [3.9, -31], [3.6, -23]], label: '跑到船塢', r: 4 }] } }),
  encounter('K6', 2, '上車', [2, 2], [], {
    trigger: () => true, noReserve: true, mark: V(0, 5), next: '進船塢', operation: { bypass: true, steps: () => [fight('ride', [2, 2])] } }),
  // 第三章：殺進修船棚；接電；守到蒼焰開機（按 E 叫它掃射、打敵機）；大門砸下來；上機
  encounter('F0', 3, '擋住追兵', [1, 2], [], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [fight('dock', [1, 2])] } }),
  encounter('F', 3, '殺進修船棚', [38, 52], [
    soldier(9, 36, 'trooper', { patrol: [[9, 36], [6, 31], [1, 31]], yaw: Math.PI / 2 }), soldier(18, 46, 'officer', { patrol: [[18, 46], [23, 46], [29, 46]], yaw: Math.PI / 2 }), soldier(-9, 34, 'trooper', { patrol: [[-9, 34], [-11, 27], [-11, 20]], yaw: 0 }),
    soldier(32, 58, 'shield', { yaw: Math.PI }), soldier(44, 61, 'trooper', { yaw: Math.PI }), soldier(36, 66, 'trooper', { yaw: Math.PI }), soldier(48, 74, 'officer', { yaw: Math.PI }), soldier(33, 80, 'trooper', { yaw: Math.PI, patrol: [[33, 80], [46, 79]] })], {
    trigger: () => true, noReserve: true, lines: [['黑犬', '那台是你的？'], [ME, '現在是我的。']], operation: { bypass: true, steps: () => [
      { at: [38, 58], via: [[4, 15], [5, 24], [8, 30], [14, 37], [24, 48.5], [36, 48]], label: '殺進修船棚', r: 5 }] } }),
  encounter('F2', 3, '接上電源', POWER.use, [], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [
      { at: POWER.use, via: [[37.8, 60], [37.8, 67], [39.6, 72.4], [35.6, 79], [35.6, 84.6]], label: '接上電源', use: true, event: 'power', r: 1.8 }] } }),
  encounter('G1', 3, '守住蒼焰', POWER.use, [], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: (G) => [
      { at: POWER.use, get label() { return G.map.journey.ignite.status(); }, auto: () => G.map.journey.ignite.full }] } }),
  encounter('G2', 3, '上機', [16, 75], [], {
    trigger: () => true, noReserve: true, operation: { bypass: true, steps: () => [
      { at: [16, 75], via: [[35.8, 84.4], [35, 79], [33, 74.8], [30, 72.4], [22.6, 69.6], [16, 69.8]], label: '站上升降台', r: 1.9 },
      { at: [31.8, 104, 12.4], via: [[16, 80, 12.4], [16, 104, 12.4]], fallback: [[16, 71], [16, 75]], label: '跑到胸口艙門', r: 3 }] } }),
];
export const LINES = {
  start: [[OP, '裡面很多人。一個一個來。']],
  hatch: [],
};
const keys = [['W A S D', '移動／滑鼠瞄準'], ['左鍵／右鍵', '40 發步槍／鎖定飛彈'], ['F', '防護罩・敵機失衡時光劍處決'], ['E', '光波砲；OD 滿時連覺醒一起放'], ['Shift', '點一下閃避，按住衝刺；抬頭就飛起來'], ['空白', '跳躍；按住升空'], ['滾輪', '拉到最近進駕駛艙，往後滾看機體'], ['Esc', '暫停／畫質設定']];
const touch = PREQUEL_CONTROLS.touch;
const mission = new URL('./mission.js', import.meta.url).href;
const common = { mission, keys, touch, flee: { path: [], lines: [] }, down: [[OP, '回到上一個安全路口。車隊狀態也會恢復，重新組織防線。']], clear: ['路口安全', '車隊繼續前進'], bossDown: [[OP, '敵方指揮機失去戰力！', true]] };
export const MECH_CONFIGS = {
  // 第四章「全速」：流程在 dash.mjs，這裡只放段落與台詞
  4: { ...common, chapter: 4, name: CHAPTERS[3].name, en: CHAPTERS[3].en, label: 'CHAPTER 4　全速', mission: new URL('./dash.mjs', import.meta.url).href, port: mission, dash: true, quick: true, next: 5,
    start: { x: X0, z: DASH_START.z, yaw: DASH_START.yaw, lines: [[DOG, '踩到底。誰都別停。']] }, restart: { ...DASH_START }, goal: null,
    waves: DASH_LEGS.map((L, i) => ({ title: L.title, sub: '', obj: '', go: [X0, 0, 999], cp: [X0, DASH_START.z, DASH_START.yaw], music: 1, list: [], repair: i ? .3 : 0, talk: [], boss: null,
      lines: [[[EN, '追上去，一輛都不准放過。', true]], [[DOG, '前面有橋，看路。', true]], [[DOG, '卡車！別讓它撞過來！', true]], [], [], [[DOG, '……那是什麼東西。', true]]][i] })),
    down: [[DOG, '起來。車還在跑。']], clear: ['甩掉了', ''], end: [[DOG, '五輛都在。']], fin: ['第 5 章', '砲火'] },
};
export const MECH6 = MECH_CONFIGS[4];

CHAPTERS[4].name='砲火';CHAPTERS[4].en='BARRAGE';
CHAPTERS.push({n:6,name:'跳船',en:'BOARDING',mech:true},{n:7,name:'巨獸',en:'BEAST',mech:true});

// 第五章「砲火」：流程在 barrage.mjs
MECH_CONFIGS[5]={...common,chapter:5,name:CHAPTERS[4].name,en:CHAPTERS[4].en,label:'CHAPTER 5　砲火',mission:new URL('./barrage.mjs',import.meta.url).href,dash:true,quick:true,next:6,
  start:{...BARRAGE_START,lines:[[DOG,'艦隊在轟海岸。車隊過不來。']]},restart:{...BARRAGE_START},goal:null,
  waves:BARRAGE_LEGS.map((L,i)=>({title:L.title,sub:'',obj:'',go:[X0,0,999],cp:[[X0-40,612],[X0-36,206],[X0-36,-178],[X0+26,-470],[X0+26,-470],[X0+26,-470]][i].concat(i>2?Math.PI/2:Math.PI),music:1,list:[],repair:i?.35:0,talk:[],boss:null,
    lines:[[[DOG,'他們的砲不長眼。站到門前去。',true]],[],[[ME,'那三門砲，我要了。',true]],[],[],[[DOG,'旗艦來了。先打砲塔。',true]]][i]})),
  down:[[DOG,'起來。別停在原地。']],clear:['艦隊剩一半',''],end:[[DOG,'砲台沒了。'],[ME,'那就上船打。']],fin:['第 6 章','跳船']};
// 第六章「跳船」：流程在 boarding.mjs
MECH_CONFIGS[6]={...common,chapter:6,name:CHAPTERS[5].name,en:CHAPTERS[5].en,label:'CHAPTER 6　跳船',mission:new URL('./boarding.mjs',import.meta.url).href,dash:true,quick:true,next:7,
  start:{x:X0,z:102,yaw:Math.PI,lines:[[DOG,'看準了，按空白跳上去踩爛。']]},restart:{x:X0,z:102,yaw:Math.PI},goal:null,
  waves:BOARDING_LEGS.map((L,i)=>({title:L.title,sub:'',obj:'',go:[X0,0,999],cp:[[X0,102,Math.PI],[X0+96,-461,Math.PI],[X0+115,-868,Math.PI],[X0+62,-1236,Math.PI],[X0+20,-1598,Math.PI],[X0+20,-1662,0]][i],music:1,list:[],repair:i?.35:0,talk:[],boss:null,
    lines:[[],[],[],[],[],[['艦長','這艘船陪你一起沉。',true]]][i]})),
  down:[[DOG,'起來。還有船。']],clear:['鐵幕沉了',''],end:[[ME,'……那是什麼？']],fin:['第 7 章','巨獸']};
// 第七章「巨獸」：流程在 beast.mjs
MECH_CONFIGS[7]={...common,chapter:7,name:CHAPTERS[6].name,en:CHAPTERS[6].en,label:'CHAPTER 7　巨獸',mission:new URL('./beast.mjs',import.meta.url).href,dash:true,quick:true,final:true,
  start:{x:X0+20,z:40,yaw:Math.PI,lines:[]},restart:{x:X0+20,z:40,yaw:Math.PI},goal:null,
  waves:BEAST_LEGS.map((L)=>({title:L.title,sub:'',obj:'',go:[X0,0,999],cp:[X0+L.cp[0],L.cp[1],L.cp[2]],music:1,list:[],repair:.4,talk:[],boss:null,lines:[]})),
  down:[[DOG,'起來。牠還站著。']],clear:['巨獸倒了',''],end:[],fin:['鋼鐵黃昏','失落防線　完']};

export const FIELD_BOUNDS = [-236, 624, -570, 128];
export const OUTPOSTS = [
  { id: 'FREE_H1', name: '鐵道轉運哨站', supply: [-216, -220], enemies: [
    soldier(-218, -192, 'trooper', { yaw: 0 }), soldier(-214, -178, 'trooper', { yaw: 0 }), soldier(-216, -164, 'officer', { yaw: 0 }),
    soldier(-224, -185, 'trooper', { yaw: 0, patrol: [[-224, -185], [-224, -170]] }),
  ] },
  { id: 'FREE_H2', name: '岸邊封鎖哨站', supply: [78, -62], enemies: [
    soldier(76, -71), soldier(88, -66, 'officer'), soldier(87, -55),
    soldier(76, -52, 'trooper', { patrol: [[76, -52], [76, -58]] }),
  ] },
  { id: 'FREE_H3', name: '北側貨運哨站', supply: [96, 70], enemies: [
    soldier(94, 68), soldier(104, 64, 'trooper', { patrol: [[104, 64], [104, 72]] }),
    soldier(105, 72, 'officer'), soldier(92, 72),
  ] },
];

garrison('lastline', ENCOUNTERS);
