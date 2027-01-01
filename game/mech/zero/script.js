// 前五章沿用原檢查點識別碼。敵人獨立巡邏，任務由玩家行動推進。
import * as THREE from 'three';
import { garrison } from './muster.mjs?v=10';
import { RIOT, F2 } from './blackout.mjs';
import { PARK } from './highway-plan.mjs';
import { toWorld, LEVER, CLAMPS, AT as HAUL, DECK as HAUL_DECK } from './hauler-plan.mjs';

const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const OP = '白鷺（指揮所）', ME = '零號', EN = '獵犬軍團通訊', DOG = '黑犬（獵犬軍團）', NOISE = '通訊';
// 對白第三格寫 NOW＝戰鬥喊話：馬上插播，不排在前面的劇情對白後面（見 hud.say）
const NOW = true;

// 開場：四個鏡頭，主角自己講的話。直排，一個字串一行（劇照由遊戲場景自行拍攝）
const shot = (art, say) => ({ art: new URL(`./prologue/${art}.webp`, import.meta.url).href, say });
export const INTRO = [
  shot('1-city', ['第三天', '防線沒了']),
  shot('2-hound', ['這種東西', '滿街都是']),
  shot('3-search', ['他們一間', '一間敲門']),
  shot('4-azure', ['剩這一台', '我會修', '沒開過']),
];

export const CHAPTERS = [
  { n: 1, name: '陷落', en: 'FALLEN CITY', start: 'start', yaw: Math.PI / 2, music: 1, end: { after: 'C4', at: (p) => p.x > -58 && p.z > -48 && p.z < -36 } },
  { n: 2, name: '封鎖線', en: 'THE CHECKPOINT', start: 'ch2', yaw: Math.PI / 2 * -1 + Math.PI, music: 3, end: { after: 'D3', at: (p) => p.z > -30 && p.x > -14 && p.x < -6 } },
  { n: 3, name: '北區', en: 'NORTH DISTRICT', start: 'ch3', yaw: 0, music: 2, end: { after: 'I3', at: (p) => p.x > -34 && p.z > 20 && p.z < 40 } },
  { n: 4, name: '高架道路', en: 'THE OVERPASS', start: 'ch4', yaw: 0.4, music: 4, end: { after: 'E', at: (p) => p.z > 20.5 && p.x > 24 && p.x < 32 } },
  { n: 5, name: '第七機庫', en: 'HANGAR 7', start: 'ch5', yaw: 0, music: 5 },
  { n: 6, name: '蒼焰', en: 'IGNITION', mech: true },   // 開蒼焰（見 MECH6、mech6.js）
];
// J3 之後由 main 接手真正的圍牆外機甲。
export const MECH_WALK = { ch: 4, after: 'J3', at: p => p.x > 14 && p.z > -34 };

const go = (label, at, via = [], extra) => ({ label, at, via, ...extra });
const use = (label, at, event, via = [], extra) => go(label, at, via, { use: .6, event, ...extra });
const op = (success, steps, choice) => ({ bypass: true, success, choice, steps: typeof steps === 'function' ? steps : () => steps });
// 突擊戰（assault.mjs、下面的 ASSAULTS）：全部打完才往下走
const fight = (id, at) => ({ at, get label() { return ASSAULTS[id].live || ASSAULTS[id].obj; }, auto: (G) => G.assault.run(id) });
const phase = (id, ch, obj, guide, enemies, operation, extra) =>
  ({ id, ch, obj, guide, enemies, operation, trigger: () => true, lines: [], done: [], ...extra });
// 拖車上的位置（往左、往車頭、離甲板多高）換成地圖座標
const ride = (x, z, y = 0) => { const p = toWorld(x, y, z); return [p[0], p[2], p[1]]; }, LEVER_AT = [LEVER[0], LEVER[2]], CLAMP_AT = CLAMPS.map(p => [p[0], p[2]]);

// 從車尾的鋼箱裡繞出來，沿街走到北門
const fromVan = [[-43,-38.4],[-43,-42],[-24,-41.4],[-20.4,-43.9],[-12,-43.9],[-10,-42.4],[-10,-38]];

// 突擊戰的計畫。truck＝運兵車 [種類, 第幾秒, 路線, 車上的兵]；tank [.., 路線, 血量]；heli [.., 出發點, 墜落點, 血量]；men＝從暗處跑出來的步兵
const crew = (n, k = 'trooper') => Array.from({ length: n }, (_, i) => i ? 'trooper' : k);
const eastIn = (...to) => [[92,-38.6],[74,-39.2],[56,-39.8],[22,-39.8],...to];
export const ASSAULTS = {
  platform: { ch: 1, obj: '守住月台', win: '月台清空了', slack: 1, stages: [
    [['men', .2, [['trooper',48,-82,-5.6],['trooper',46,-85,-5.6],['trooper',52,-84,-5.6]]]],
    [['men', .2, [['shield',46,-82,-5.6],['trooper',44,-84,-5.6],['trooper',50,-86,-5.6],['officer',42,-83,-5.6],['trooper',54,-82,-5.6]]]] ] },
  convoy: { ch: 2, obj: '用無人機炸掉車隊', win: '車隊全滅', limit: 60, lines: [[EN,'車隊進城，把他輾過去。']], stages: [
    [['truck', .3, eastIn([12.5,-38.9]), crew(4)], ['truck', 3.4, eastIn([17,-41.2],[13,-41.5]), crew(4)]],
    [['truck', .3, eastIn([13,-40.2]), crew(4,'officer')], ['men', 1, [['drone',26,-41,12],['drone',30,-44,15],['drone',22,-38,13]]], ['tank', 4, [[90,-39],[56,-39.9],[23,-39.9]], 950]],
    [['truck', .3, eastIn([13,-38.9]), crew(5,'heavy')], ['truck', 3, eastIn([18,-41.2],[14,-41.5]), crew(5,'shield')], ['tank', 7, [[90,-39],[56,-39.9],[24,-39.9]], 950], ['men', 8, [['drone',26,-41,12],['drone',30,-44,15]]]] ] },
  lot: { ch: 3, obj: '打下直升機', win: '天空乾淨了', gun: { at: [-30.3,31], yaw: 1.57, kind: 'mg', up: .95 }, lines: [[EN,'他出來了。直升機，掃射！']],
    route: (goal, focus, h) => { const a = (h.side > 0 ? .5 : 2.5) + Math.random() * .5; goal.set(-26 + Math.sin(a) * 27, 17 + Math.random() * 5, 29 + Math.cos(a) * 15); }, stages: [
    [['heli', .3, [60,34,34], [-7,23.6], 900], ['men', 1.5, [['trooper',-8,38],['trooper',-15,42],['trooper',-22,46]]]],
    [['men', .2, [['shield',-12,39],['trooper',-9,44],['trooper',-18,44],['officer',-22,38.5],['trooper',-6,38],['trooper',-24,46]]], ['heli', 5, [60,34,10], [-22,30], 1000]],
    [['heli', .2, [60,36,50], [-9,30.6], 900], ['heli', 2.5, [60,34,8], [-20,36.5], 900], ['men', 3, [['heavy',-10,42],['trooper',-16,45],['trooper',-22,42],['trooper',-7,44]]]] ] },
  field: { ch: 4, obj: '擋住戰車隊', win: '戰車隊全滅', gun: { at: [72,-8], yaw: Math.PI / 2, kind: 'cannon' }, lines: [[EN,'擋在機庫外面！戰車先上！']], stages: [
    [['truck', .2, [[111,-60],[108,-44],[103,-37],[97,-36]], crew(4)], ['truck', 2, [[111,50],[106,36],[99,26],[95,20]], crew(4)], ['men', 3, [['trooper',102,-4],['trooper',104,2],['trooper',100,-9]]]],
    [['tank', .2, [[80,-98],[80,-64],[82,-44]], 1000], ['truck', 2, [[111,2],[106,1],[100,0]], crew(5,'officer')], ['tank', 6, [[80,56],[80,46],[82,30]], 1000]],
    [['tank', .2, [[111,-6],[105,-5],[99,-4]], 1000], ['tank', 2, [[111,-70],[106,-50],[98,-38]], 1000], ['truck', 4, [[111,52],[106,36],[98,24],[94,18]], crew(5)], ['tank', 7, [[84,56],[84,44],[86,34]], 1000], ['heli', 9, [130,36,-20], [88,4], 1000]] ],
    route: (goal, focus, h) => goal.set(98 + Math.random() * 10, 19 + Math.random() * 5, -6 + h.side * 20) },
  trailer: { ch: 5, ride: true, obj: '守住蒼焰', win: '甩掉他們了', slack: 2, limit: 40, gun: { at: [HAUL.x + 13.8, HAUL.z - 1.5, HAUL.y + HAUL_DECK], yaw: Math.PI / 2, arc: Math.PI, up: .85, kind: 'mg', wall: false }, lines: [[EN,'全部追上去！不准他開走！']],
    route: (goal, focus, h) => goal.set(HAUL.x + 12 + Math.random() * 20 - 8, HAUL.y + HAUL_DECK + 6 + Math.random() * 6, HAUL.z + h.side * (17 + Math.random() * 7)), stages: [
    [['jeep', .2, 1, 15, ['trooper','trooper']], ['jeep', 2, -1, 15, ['trooper','officer']], ['jeep', 5, 1, 1, ['trooper','trooper']]],
    [['heli', .2, [HAUL.x - 60, HAUL.y + 26, HAUL.z - 40], [HAUL.x - 2, HAUL.z - 11, HAUL.y + .95], 900], ['jeep', 3, -1, 15, ['trooper','trooper']], ['jeep', 6, 1, 15, ['shield','trooper']]],
    [['jeep', .2, 1, 15, ['heavy','trooper']], ['jeep', 1, -1, 15, ['shield','trooper']], ['jeep', 4, 1, 0, ['trooper','trooper']], ['jeep', 9, -1, 0, ['officer','trooper']]],
    [['heli', .2, [HAUL.x - 60, HAUL.y + 24, HAUL.z + 40], [HAUL.x - 2, HAUL.z + 11, HAUL.y + .95], 900], ['jeep', 1, 1, 15, ['trooper','trooper']], ['jeep', 3, -1, 15, ['trooper','trooper']], ['heli', 7, [HAUL.x - 60, HAUL.y + 28, HAUL.z - 40], [HAUL.x - 2, HAUL.z - 11, HAUL.y + .95], 900], ['jeep', 12, -1, 1, ['officer','trooper']]] ] },
  street: { ch: 1, obj: '守住街口', gun: { at: [-39.6,-41.8], yaw: Math.PI / 2, kind: 'mg' }, lines: [[EN,'他在街上！全部過去！']], stages: [
    [['men', .2, [['trooper',-10,-38],['trooper',-6,-45],['trooper',-2,-41],['trooper',2,-44],['trooper',-12,-45]]], ['truck', 2.5, eastIn([12,-40.8],[2,-42],[-9,-42.6]), crew(4)]],
    [['truck', .2, eastIn([12,-40.8],[2,-41.3],[-5,-39.4]), crew(5,'officer')], ['truck', 3, eastIn([12,-41],[4.5,-41.8]), crew(5)], ['men', 6, [['trooper',-7,-39],['trooper',4,-39],['drone',0,-42,8],['drone',8,-40,9]]]],
    [['truck', .2, eastIn([14,-40.4],[6.5,-39.2]), crew(5,'shield')], ['truck', 2.6, eastIn([18,-41.2],[13,-41.4]), crew(5,'officer')], ['tank', 6, [[90,-39],[56,-39.9],[21,-39.9]], 900], ['men', 9, [['heavy',-4,-41],['trooper',-10,-44],['trooper',-7,-39],['trooper',0,-42.5]]]] ] },
};

export const ENCOUNTERS = [
  // 01  獨眼（one-eye.mjs）一路拆樓追過來：樓上→屋頂→巷子→市場→地下鐵。
  phase('A', 1, '獨眼來了，快上樓', [-112,-80,4], [],
    op('衝過巷子',[
      go('上樓',[-111.9,-80,4],[[-112,-89],[-111.9,-88]],{r:1.08}),
      go('穿過房間，別停',[-97.72,-86,4],[[-109.6,-80,4],[-104.6,-80,4],[-100.4,-80,4],[-100.4,-87.9,4],[-97.7,-87.9,4]],{r:1.12}),
      go('上屋頂',[-97.8,-76.1,8],[[-97.75,-84.9,4],[-97.75,-77.9,8]],{r:1.15,event:'roof',checkpoint:true,say:[ME,'它比屋頂還高。']}),
      go('跑到消防梯',[-110.27,-62.25],[[-106,-76.2,8],[-110.24,-76.2,8],[-110.24,-75,8],[-110.24,-63]],{r:.78,checkpoint:true}),
      go('穿過食堂',[-92.1,-76.36],[[-108.38,-62.32],[-108.38,-66],[-108.38,-72.5],[-105,-74],[-97,-76.34]],{r:1.2}),
    ])),
  phase('B', 1, '衝進修車行', [-85.7,-74.4], [
      { type: 'trooper', x: -93.9, z: -68, yaw: 0, patrol: [[-93.9, -68], [-93.9, -62]] },
    ],
    op('到修車行了', [go('衝進修車行', [-86.2,-74.3], [[-91.5,-76.3],[-90,-74.4]], {r:1.25})]), {
      route: [[-91.5,-76.3],[-90,-74.4]],
    }),
  phase('B2', 1, '打開捲門', [-75,-64], [
      { type: 'trooper', x: -81, z: -64.1, yaw: 0.25 },
      { type: 'trooper', x: -79.3, z: -63.9, yaw: 0 },
      { type: 'trooper', x: -77.7, z: -64.4, yaw: -0.2 },
    ],
    op('捲門開了',G=>G.journeyState.rescuedHousehold?[
      go('從捲門出去',[-77,-60.8],[[-82,-73.3],[-75,-72],[-77,-63.4]],{r:.85}),
    ]:[
      use('打開捲門', [-74.8,-63.6], 'garage', [[-82,-73.3],[-75,-72]], {use:.85,checkpoint:true}),
      go('從捲門出去', [-77,-60.8], [[-77,-63.4]], {r:.85}),
    ]), {
      stealth:{quietIf:'rescuedHousehold',reinforce:[{type:'trooper',x:-84,z:-46,yaw:Math.PI}],lines:[]},
    }),
  phase('C', 1, '引獨眼轟開鐵門', [-63,-53.6], [
      { type: 'trooper', x: -72, z: -45, yaw: Math.PI, patrol: [[-72, -45], [-78, -47.6], [-70, -40]] },
      { type: 'trooper', x: -67, z: -44, yaw: -Math.PI / 2 * 1 + Math.PI, post: true },
      { type: 'officer', x: -74, z: -36, yaw: Math.PI },
      { type: 'trooper', x: -88, z: -36, yaw: Math.PI * 0.8 },
      { type: 'drone', x: -76, z: -40, y: 6 },
    ],
    op('鐵門開了', [
      go('站到鐵門前，引它開砲', [-63,-50.4], [[-77,-58.5],[-69,-51]], {auto:G=>G.map.journey.hunt.broken,checkpoint:true}),
      go('從破洞進去', [-63,-54], [[-63,-50.6]], {r:1.15}),
    ]), { noReserve: true, lines: [[OP,'鐵門封死了。叫它幫你開。']] }),
  phase('C2', 1, '拉開緊急門', [-62.3,-57.3], [],
    op('門開了', [use('拉開緊急門', [-62.3,-57.3], 'radio', [], {item:'radio'})])),
  phase('C3', 1, '跳上末班車', [-48.4,-48.7], [
      {type:'trooper',x:-46.4,z:-61.8,yaw:Math.PI,patrol:[[-46.4,-61.8],[-50,-62]]},
      {type:'trooper',x:-81,y:-5.6,z:-71,yaw:Math.PI/2,patrol:[[-81,-71],[-66,-72]]},
      {type:'officer',x:-43,z:-57,yaw:-Math.PI/2},
      {type:'trooper',x:-107,y:-5.6,z:-91,yaw:0,patrol:[[-107,-91],[-104,-85]]},
      {type:'trooper',x:62,y:-5.6,z:-83,yaw:Math.PI/2,patrol:[[62,-83],[76,-83]]},
      {type:'trooper',x:35,y:-5.6,z:-84,yaw:0,post:true},
      {type:'officer',x:7,y:-5.6,z:-88,yaw:0,patrol:[[7,-88],[-15,-88]]},
      {type:'trooper',x:-38,y:-5.6,z:-81,yaw:Math.PI/2},
    ], op('逃出來了', [
      go('下到月台',[-57,-70,-5.6],[[-62,-54.4],[-57,-54.4],[-57,-57],[-57,-67,-5.6]],{checkpoint:true}),
      go('穿過售票廳',[-101,-75,-5.6],[[-71,-70,-5.6],[-84,-72,-5.6],[-95,-72,-5.6]],{r:1.35}),
      go('往列車跑',[-109,-87,-5.6],[[-105,-78,-5.6],[-108,-80,-5.6]],{event:'railSupply',checkpoint:true}),
      go('上車',[-102,-101,-5.6],[[-107,-93,-5.6],[-102,-96,-5.6]],{event:'railBoard',r:.9,checkpoint:true}),
      go('隧道在塌，抓緊',[73,-101,-5.6],[],{auto:(G,dt)=>G.map.journey.train.drive(G,dt),checkpoint:true}),
      go('下車，往出口',[75,-83,-5.6],[[73,-95,-5.6],[75,-90,-5.6]],{r:1.5,checkpoint:true}),
      fight('platform',[75,-83,-5.6]),
      go('穿過月台',[36,-84,-5.6],[[66,-83,-5.6],[54,-81,-5.6],[43,-81,-5.6]],{checkpoint:true}),
      go('穿過車廂',[1,-89,-5.6],[[32,-84,-5.6],[29,-86,-5.6],[7,-86,-5.6],[4,-86,-5.6],[4,-88.6,-5.6]],{r:1.25}),
      go('往東口',[-23,-89,-5.6],[[-11,-89,-5.6],[-17,-89,-5.6]],{event:'railExit',checkpoint:true}),
      go('上樓',[-48.4,-68.4],[[-28,-89,-5.6],[-40,-86,-5.6],[-48.4,-83,-5.6],[-48.4,-80,-5.6],[-48.4,-70]],{r:1.18}),
      go('從商店後門出去',[-48.4,-48.7],[[-48.4,-65],[-48.4,-53.5]],{r:1}),
    ]), {
      stealth:{reinforce:[{type:'trooper',x:-63,z:-57,yaw:1.5},{type:'trooper',x:-67,z:-49,yaw:Math.PI}],lines:[]},
      done:[[EN,'獨眼，跟丟了就去高架道路等他。']],
    }),
  phase('C4', 1, '守住街口', [-41.4,-41.6], [],
    op('守住了', [go('搶下機槍',[-41.4,-41.6],[[-48.4,-44.5],[-46,-42.2]],{r:2.2,checkpoint:true}), fight('street',[-41.4,-41.6])]),
    { noReserve:true }),

  // 02  封鎖線：先上屋頂狙擊清場（overwatch.mjs、rooftops.mjs）→ 搶無人機 → 炸兩台戰車 → 打下直升機，它撞開北門（blockade.mjs）。
  phase('S0', 2, '爬上屋頂', [-42.9,-35.1], [
      { type: 'trooper', x: -26, z: -43.4, yaw: Math.PI / 2, patrol: [[-26,-43.4],[-24,-46.4]] },
      { type: 'trooper', x: -12, z: -46.2, yaw: Math.PI / 2 },
      { type: 'trooper', x: -7, z: -42.6, yaw: -Math.PI / 2, patrol: [[-7,-42.6],[-10,-42.6]] },
      { type: 'officer', x: 8, z: -45.6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -4.4, y: 16, z: -49.3, yaw: -Math.PI / 2, post: true },
    ],
    { success: '就位', steps: () => [go('爬上屋頂', [-42.9,-35.1], [[-43.1,-42],[-43.1,-38.6]], {auto:G=>G.roofs?.on?.id==='gate'})] }, { noReserve: true, fight: '狙擊哨兵' }),
  phase('S1', 2, '對面屋頂有狙擊手', [-43,-38], [
      { type: 'sniper', x: -1.5, z: -48.9, y: 17, yaw: -Math.PI / 2, post: true, perch: true, from: [-1.5, -53] },
      { type: 'sniper', x: 7.1, z: -48.9, y: 17, yaw: -Math.PI / 2, post: true, perch: true, from: [7.1, -51.6] },
      { type: 'sniper', x: 22, z: -49.2, y: 16, yaw: -Math.PI / 2, post: true, perch: true, from: [22, -54] },
    ], undefined, { after: 'S0', wait: 1.2, noReserve: true, fight: '解決對面的狙擊手', lines: [[EN,'屋頂有人！狙擊手，幹掉他。']] }),
  phase('S2', 2, '擋住突擊隊', [-43,-38], [
      ...[[14,-42.5],[20,-42],[24,-44],[28,-41],[18,-45]].map(([x, z]) => ({ type: 'trooper', x, z, yaw: -Math.PI / 2, squad: true })),
      { type: 'officer', x: 26, z: -42, yaw: -Math.PI / 2, squad: true },
      { type: 'shield', x: 12, z: -42.3, yaw: -Math.PI / 2, squad: true },
      { type: 'drone', x: 10, z: -42, y: 15, squad: true },
      { type: 'drone', x: 18, z: -44, y: 17, squad: true },
    ], op('街上清空了', [go('擋住突擊隊', [-43,-38.6], [], {auto:G=>G.map.journey.overwatch.squadDown(G)})]), { after: 'S1', wait: 1, noReserve: true }),
  phase('D0', 2, '搶下無人機', [-41.4,-36.9], [],
    op('拿到無人機了', [use('拿無人機', [-41.4,-36.9], 'drone', [[-43.1,-42],[-43.1,-38.6]], {r:1.15})]), { noReserve: true }),
  phase('D', 2, '炸掉兩台戰車', [-15,-41], [
      { type: 'trooper', x: -12, z: -46, yaw: -Math.PI / 2, patrol: [[-12,-46],[-6.5,-46]] },
      { type: 'trooper', x: -20, z: -45, yaw: -Math.PI / 2, patrol: [[-20,-45],[-24,-36],[-20,-42]] },
      { type: 'officer', x: -4, z: -39, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 8, z: -46, yaw: -Math.PI / 2, post: true },
      { type: 'shield', x: 12, z: -38, yaw: -Math.PI / 2 },
      { type: 'sniper', x: 33.5, z: -42.5, y: 2.62, yaw: -Math.PI / 2, post: true, perch: true },
      { type: 'trooper', x: 20, z: -33.9, y: 5.2, yaw: Math.PI, post: true, perch: true },
      { type: 'trooper', x: 31, z: -33.9, y: 5.2, yaw: Math.PI, post: true, perch: true },
      { type: 'officer', x: 22, z: -41, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 27, z: -44, yaw: -Math.PI / 2, patrol: [[27,-44],[20,-45],[30,-40]] },
    ],
    op('戰車清掉了', [go('按 N 起飛，炸掉戰車', [-24,-41.4], fromVan.slice(0,2), {auto:G=>G.map.journey.blockade.tanksDown(G)})]), { after: 'D0', wait: .5, noReserve: true }),
  phase('D1', 2, '打下直升機', [-10,-41], [
      { type: 'drone', x: 16, z: -41, y: 9 },
      { type: 'drone', x: 22, z: -45, y: 11 },
      { type: 'drone', x: 10, z: -37, y: 10 },
      { type: 'trooper', x: 21, z: -39.5, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 25, z: -45, yaw: -Math.PI / 2 },
    ],
    op('北門開了', [go('按 N 起飛，打下直升機', [-24,-41.4], fromVan.slice(0,2), {auto:G=>G.map.journey.blockade.heliDown(G)})]),
    { after:'D', wait:1, noReserve:true, lines:[[EN,'直升機，把那個修理工找出來。']] }),
  phase('D1B', 2, '炸掉增援車隊', [-10,-41], [],
    op('車隊全滅', [fight('convoy', [-24,-41.4])]),
    { after:'D1', noReserve:true }),
  phase('D2', 2, '衝進北門', [-10,-35.3], [
      { type: 'shield', x: -9.2, z: -27, yaw: Math.PI },
      { type: 'trooper', x: -10.8, z: -24, yaw: Math.PI },
      { type: 'trooper', x: -9.4, z: -21, yaw: Math.PI },
    ],
    op('進去了', [go('衝進北門', [-10,-35.3], fromVan, {r:1.5})]),
    { after:'D1B', noReserve:true, lines:[[ME,'門開了。謝啦。']] }),
  phase('D3', 2, '穿過商店街', [-10,-30.8], [
      { type: 'trooper', x: -40, z: -44.5, yaw: Math.PI / 2 },
      { type: 'trooper', x: -38.5, z: -38.5, yaw: Math.PI / 2 },
      { type: 'officer', x: -33, z: -41, yaw: Math.PI / 2 },
    ],
    op('突破封鎖線', [go('穿過商店街', [-10,-31.6], [[-10,-34]], {r:1.4})]),
    { after:'D2', noReserve:true, mark:V(-10,-27), next:'進入北區' }),

  // 03  停電（blackout.mjs、window-watch.mjs）：打到急診門口 → 拿盾牌，整區停電 → 摸黑上二樓 → 躲獨眼的光 → 穿過病房拿鑰匙 → 守到獨眼打穿牆。
  phase('H1', 3, '衝到醫院門口', [-41.2,-.5], [
      { type: 'trooper', x: -36, z: -6, yaw: Math.PI / 2 },
      { type: 'trooper', x: -23, z: 5.3, y: 3.6, yaw: Math.PI, post: true },
      { type: 'trooper', x: -31.9, z: 3, yaw: Math.PI / 2, patrol: [[-31.9, 3], [-26, -3], [-35, -2]] },
      { type: 'officer', x: -40, z: -1, yaw: Math.PI / 2 },
      { type: 'shield', x: -46, z: 3, yaw: Math.PI / 2 },
      { type: 'drone', x: -28, z: -2, y: 7 },
    ],
    op('到門口了', [go('衝到醫院門口', [-41.2,-.5], [[-11.3,-21],[-11.3,-16],[-11.6,-13],[-10,-10.6],[-10,-6.5],[-12.5,-1.6],[-21,-1],[-29,-2],[-34,-3.4],[-39.2,-3.45]], {r:2.4})])),
  phase('H3', 3, '拿起盾牌', RIOT, [
      { type: 'trooper', x: -55.1, z: 4.9, yaw: Math.PI, post: true },
      { type: 'trooper', x: -50.3, z: 4.6, yaw: Math.PI, post: true },
      { type: 'drone', x: -47, z: 0, y: 7 },
    ],
    op('整棟停電了', [use('拿起盾牌', RIOT, 'riotShield', [[-43.4,-.4]], {r:1.9,say:[ME,'停電？正好。']})]), {noReserve:true}),
  phase('H2', 3, '摸黑上二樓', [-58.3,16.4,F2], [
      { type: 'trooper', x: -51.6, z: 12.4, yaw: Math.PI, patrol: [[-51.6,12.4],[-51.8,8]] },
      { type: 'trooper', x: -47.4, z: 14.6, yaw: -Math.PI / 2, patrol: [[-47.4,14.6],[-52.4,14.4]] },
      { type: 'shield', x: -56, z: 12.6, yaw: Math.PI / 2 },
      { type: 'officer', x: -56.8, z: 7.4, yaw: Math.PI / 2 },
      { type: 'trooper', x: -41, z: 12.2, yaw: -Math.PI / 2, patrol: [[-41,12.2],[-46.6,10.6]] },
    ],
    op('上來了', [go('摸黑上二樓', [-58.3,16.4,F2], [[-48.5,-.6],[-52,2.4],[-52,8.4],[-52.4,13.9],[-54.8,14],[-55.8,12.2],[-58.2,11.8],[-58.3,15.95,F2]], {r:1.3})]), {noReserve:true}),
  phase('I0', 3, '躲開獨眼的光', [-45.2,16.7,F2], [
      { type: 'trooper', x: -50.8, z: 11, y: F2, yaw: Math.PI, patrol: [[-50.8,11],[-50.8,14.6]] },
    ],
    op('甩掉了', [go('躲開光，衝過窗邊', [-45.2,16.7,F2], [[-58.3,16.6,F2],[-56.6,16.7,F2],[-56.68,14.6,F2],[-56.68,7.3,F2],[-54.2,7.3,F2],[-54.2,14.8,F2],[-50.8,14.8,F2],[-50.8,7.3,F2],[-47.3,7.3,F2],[-45.6,14.6,F2]], {r:1.1})]),
    {noReserve:true}),
  phase('I1', 3, '穿過病房', [-43,24.4], [
      { type: 'shield', x: -41, z: 19.7, y: F2, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -38.6, z: 23.6, y: F2, yaw: Math.PI, patrol: [[-38.6,23.6],[-39,28.6]] },
      { type: 'trooper', x: -43.4, z: 29, y: F2, yaw: Math.PI / 2 },
      { type: 'trooper', x: -51.4, z: 28.9, y: F2, yaw: Math.PI / 2, patrol: [[-51.4,28.9],[-56.8,28.6]] },
      { type: 'shield', x: -57.3, z: 25.4, y: F2, yaw: 0 },
      { type: 'officer', x: -53, z: 24.9, y: F2, yaw: 0 },
      { type: 'trooper', x: -50.6, z: 27, yaw: 0, patrol: [[-50.6,27],[-53,28.8]] },
      { type: 'officer', x: -55.4, z: 23.4, yaw: Math.PI / 2 },
      { type: 'trooper', x: -44.2, z: 21.4, yaw: -Math.PI / 2, patrol: [[-44.2,21.4],[-51.6,19.7]] },
      { type: 'heavy', x: -42, z: 27.4, yaw: Math.PI },
    ],
    op('找到病床了', [
      go('穿過二樓病房', [-47,29.4], [[-44.9,17.4,F2],[-43.2,19.7,F2],[-38.7,19.7,F2],[-38.7,22,F2],[-39,28.6,F2],[-43.5,29.5,F2],[-47,30.2,F2],[-49.6,29.6,F2],[-56.8,28.6,F2],[-57.4,22.4,F2],[-57.4,20,F2],[-50,20.3,F2],[-47.1,20,F2],[-47,21.6,F2]], {checkpoint:true}),
      go('穿過一樓病房', [-43,24.4], [[-49.4,29.2],[-52.9,27],[-52.7,24],[-52.4,20.1],[-46,19.8],[-43.2,20.6]]),
    ]), {noReserve:true}),
  phase('KEY', 3, '拿走蒼焰的鑰匙', [-38.5,31], [], null, {
    route: [[-42.2,24.6],[-41.8,28.5]], pickup:{at:'key',text:'按 E　拿走鑰匙'},
    done:[[ME,'拿到了。蒼焰，等我。']],
  }),
  phase('I2', 3, '撐住', [-39,28], [
      { type: 'trooper', x: -48, z: 14.5, yaw: 0 },
      { type: 'shield', x: -49.4, z: 13.4, yaw: 0 },
      { type: 'trooper', x: -46.6, z: 14, yaw: 0 },
      { type: 'officer', x: -48.6, z: 9.6, yaw: 0 },
      { type: 'heavy', x: -46.8, z: 9.4, yaw: 0 },
      { type: 'trooper', x: -51.4, z: 10, yaw: 0 },
      { type: 'shield', x: -51.8, z: 13.8, yaw: 0 },
    ],
    op('牆開了', [
      go('舉盾撐住', [-40,28.4], [], {auto:G=>G.map.journey.ward.wallOpen(),say:[ME,'又幫我開門。']}),
      go('從破洞衝出去', [-32.6,25], [[-38.6,26],[-37.4,24.9]], {r:1.6}),
    ]),
    { after:'KEY', wait:1, lines:[[EN,'他在病房。封死整棟！']] }),
  phase('I3', 3, '打下直升機', [-31.4,31], [],
    op('天空乾淨了', [go('搶下機槍',[-31.4,31],[[-32.6,25],[-32.6,29]],{r:2.2,checkpoint:true}), fight('lot',[-31.4,31])]),
    { noReserve:true }),

  // 04  開車逃命：上橋搶車，獨眼落在身後（highway.mjs）；公路跑完摔進貨場，走到第七機庫。
  phase('J1', 4, '上橋，搶那台車', [-30.75,41,6], [
      { type: 'trooper', x: -15.3, z: 47.8, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -9, z: 42.2, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -3, z: 48.7, y: 6, yaw: -Math.PI / 2, patrol: [[-3, 48.7], [-10, 45], [2, 44]] },
      { type: 'officer', x: 1, z: 45.2, y: 6, yaw: -Math.PI / 2 },
    ],
    op('甩掉牠',[
      go('上橋',[-30.75,41,6],[[-30.75,30]],{checkpoint:true}),
      use('搶下那台車',[1.2,48.95,6],'escape',[[-28,46,6],[-21.35,47.6,6],[-15,48.4,6],[-8.4,48.4,6],[-3,48.95,6]],{r:2.1}),
    ]),{noReserve:true}),
  phase('J3', 4, '甩掉獨眼', PARK, [],
    op('甩掉了',[go('一路往東衝',PARK,[],{auto:G=>G.map.journey.road.finished})])),
  phase('E0', 4, '擋住戰車隊', [70.4,-8], [],
    op('戰車隊全滅', [go('搶下火砲',[70.4,-8],[[38,-20],[38,-12],[45,-9],[56,-8]],{r:2.2,checkpoint:true}), fight('field',[70.4,-8])]),
    { noReserve:true }),
  phase('E', 4, '進第七機庫', [28,18.5], [
      { type: 'trooper', x: 23, z: 1, yaw: Math.PI, patrol: [[25, 0], [30, 4]] },
      { type: 'heavy', x: 24.6, z: 13.4, yaw: Math.PI },
      { type: 'trooper', x: 36, z: 4, yaw: Math.PI },
      { type: 'officer', x: 27.5, z: 16, yaw: Math.PI },
      { type: 'drone', x: 30, z: 4, y: 7 },
    ],
    op('大門開了', [
      use('打開大門',[18.3,7.8],'gate',[[56,-8.6],[46,-8.8],[38,-12.4],[26,-13],[26,-8],[25.6,-2.4],[18.42,1.68]],{checkpoint:true}),
      go('進機庫',[28,19.7],[[17.2,17.5],[21,18.5]]),
    ]),
    { mark:V(28,23),next:'進機庫' }),

  // 05  搶回蒼焰：衝進機庫，追上拖車，一節一節往前打（hauler.mjs）
  phase('F', 5, '衝進機庫', [32,39], [
      { type: 'trooper', x: 23, z: 33, yaw: Math.PI },
      { type: 'shield', x: 40, z: 33.5, yaw: Math.PI },
      { type: 'officer', x: 39, z: 44, yaw: Math.PI / 2 },
      { type: 'heavy', x: 32, z: 49, yaw: Math.PI },
      { type: 'trooper', x: 24, z: 48, yaw: Math.PI / 2 },
    ],
    op('進機庫了',[ go('衝進機庫',[32,54.4],[[28,28.5],[28,33],[32,34],[32,43]],{checkpoint:true,r:1.8}) ]),
    {route:[[28,19],[28,29],[28,33],[32,34]]}),
  phase('F2', 5, '追上拖車', [36,68], [
      { type: 'trooper', x: 26, z: 72, yaw: Math.PI },
      { type: 'shield', x: 33, z: 74.5, yaw: Math.PI },
      { type: 'trooper', x: 31, z: 63.5, yaw: Math.PI },
      { type: 'officer', x: 44, z: 78, yaw: Math.PI },
      { type: 'trooper', x: 52, z: 58, yaw: -Math.PI / 2 },
      { type: 'drone', x: 30, z: 80, y: 9 },
    ],
    op('上車了',[ go('跳上拖車',[36,68],[[32,57]],{auto:G=>G.map.journey.hauler.aboard}) ]),
    {alarm:true,noReserve:true}),
  phase('G1', 5, '清出車尾', ride(0,-21), [],
    op('車尾清空',[ go('打光他們',ride(0,-21),[],{auto:G=>G.map.journey.hauler.clear('rear')}) ]),{noReserve:true}),
  phase('G3', 5, '甩掉後面', ride(...LEVER_AT), [],
    op('打下來了',[
      use('拉桿脫鉤',ride(...LEVER_AT),'unhook',[ride(-1.25,-21.8),ride(-1.25,-17.8),ride(0,-15.4),ride(0,-12.3)],{r:1.5,use:.35,checkpoint:true}),
      go('打下直升機',ride(...LEVER_AT),[],{auto:G=>G.map.journey.hauler.clear('heli')}),
    ]),{noReserve:true}),
  phase('G4', 5, '鬆開蒼焰', ride(...CLAMP_AT[0]), [],
    op('蒼焰鬆開了',[
      use('鬆開第一道鎖',ride(...CLAMP_AT[0]),'claw1',[ride(2.4,-10.75),ride(-5.0,-10.75)],{r:1.4,use:.5,checkpoint:true}),
      use('鬆開第二道鎖',ride(...CLAMP_AT[1]),'claw2',[],{r:1.4,use:.5,checkpoint:true}),
      use('鬆開第三道鎖',ride(...CLAMP_AT[2]),'claw3',[ride(-5.2,10.2),ride(-1,12)],{r:1.4,use:.5}),
    ]),{noReserve:true}),
  phase('G5', 5, '守住蒼焰', ride(1.5,12.6), [],
    op('甩掉他們了',[ go('搶下機槍',ride(1.5,12.6),[ride(-1,16)],{r:2.2,checkpoint:true}), fight('trailer',ride(1.5,12.6)) ]),{noReserve:true}),
  phase('G2', 5, '爬上去', ride(5.2,-3.6,9.9), [],
    op('進去吧',[ go('爬上去',ride(5.2,-3.6,9.9),[ride(0,12),ride(4.9,10.2),ride(5.2,7.6),ride(5.2,2,5)],{r:1.6}) ]),{noReserve:true}),
];

// ---------------- 第 6 章：開蒼焰（mech6.js）
// 開場抓著獨眼砸進基地，打、追、打、追、打、追、了結（eye-hunt.mjs；路線與血量在 eye-plan.mjs）
// waves：獨眼打到這一段的門檻就跑，追到 go 才開打下一波；list 每一項 [種類, x, z, 高度]
//   機體從指定點上方 150 m 空降；直升機從指定點、指定高度飛進來；戰機一律從遠方掠過
//   戰車吸到最近的道路上，朝這一波的 go 開過去（基地周圍那九個路口不走，見 mech6.js 的 BLOCK）
//   go＝[x, z, 半徑]：獨眼停下來的地方；obj＝追的時候標記旁邊的字；talk＝牠開始跑時的對白
//   cp＝[x, z, 朝向]：這一波大破時從這裡重來；repair＝開始追時補多少 AP
// 市區的街道每 120 m 一條，路線走在馬路上
export const MECH6 = {
  name: '蒼焰', en: 'IGNITION', label: 'CHAPTER 6　蒼焰', hunt: true,
  start: { x: 84, z: -40, yaw: 0, lines: [] },
  restart: { x: 84, z: -40, yaw: 0 },
  goal: ['打爆獨眼', 'ONE EYE'],
  waves: [
    { title: '獨眼', sub: '這次換你追牠', boss: true, lines: [[DOG, '獨眼，撕了他。', NOW]], list: [] },
    { go: [336, -66, 130], cp: [285, -76, Math.PI / 2], repair: 0.5, obj: '追上獨眼', talk: [[ME, '想跑？', NOW]],
      title: '戰車隊', sub: '戰車 ×5　敵機 ×2　直升機 ×1', boss: true, lines: [[EN, '掩護獨眼！', NOW]],
      reinforce: [['grunt', 262, -92, 0]],
      list: [['tank', 240, -225], ['tank', 360, -200], ['tank', 420, -120], ['tank', 480, -60], ['tank', 480, -190],
        ['grunt', 262, -92, 0], ['grunt', 398, -86, 0], ['heli', 330, -200, 60]] },
    { go: [356, -190, 130], cp: [328, -170, Math.PI * .7], repair: 0.6, obj: '追上獨眼', talk: [[OP, '別讓牠跑掉！', NOW]],
      title: '伏兵', sub: '重裝機 ×1　敵機 ×3　直升機 ×2　戰機 ×2', boss: true, lines: [[EN, '現在，全部出來！', NOW]],
      reinforce: [['grunt', 330, -222, 0]],
      list: [['grunt', 330, -222, 0], ['grunt', 384, -226, 0], ['grunt', 384, -150, 0], ['heavy', 515, -180, 33],
        ['heli', 300, -250, 60], ['heli', 480, -300, 65], ['jet'], ['jet']] },
    { go: [540, -240, 130], cp: [584, -236, -Math.PI / 2], repair: 0.6, obj: '追上獨眼', talk: [],
      title: '空襲', sub: '直升機 ×5　戰機 ×4　敵機 ×1', boss: true, lines: [],
      reinforce: [['grunt', 480, -240, 0]],
      list: [['heli', 460, -330, 55], ['heli', 620, -320, 62], ['heli', 640, -170, 58], ['heli', 500, -150, 66], ['heli', 420, -240, 60], ['grunt', 480, -240, 0], ['jet'], ['jet'], ['jet'], ['jet']] },
    { go: [240, -180, 130], cp: [240, -232, 0], repair: 0.6, obj: '追上獨眼', talk: [],
      title: '重裝機', sub: '重裝機 ×2　敵機 ×1　戰車 ×3', boss: true, lines: [],
      reinforce: [['grunt', 300, -120, 0]],
      list: [['heavy', 240, -120, 0], ['heavy', 300, -240, 0], ['grunt', 300, -120, 0], ['tank', 360, -200], ['tank', 240, -60], ['tank', 120, -120]] },
    { go: [352, -306, 120], cp: [356, -262, Math.PI], repair: 0.6, obj: '牠撐不住了', talk: [[ME, '沒路了。', NOW]],
      title: '獨眼', sub: '最後一擊', boss: true, lines: [], list: [] },
  ],
  clear: ['獨眼擊破', 'ONE EYE DOWN'],
  end: [[OP, '……你真的把牠打爆了。'], [ME, '牠追了我一整晚。'], [OP, '從今天起，蒼焰是你的。']],
  fin: ['鋼鐵黃昏　零　完', '接續本篇《鋼鐵黃昏》'],
  down: [[OP, '零號！站起來！']],   // 大破後重來時講
  keys: [['左鍵', '光束步槍'], ['右鍵按住', '掃過敵人上鎖，放開射飛彈'], ['F', '防護罩・敵機失衡時光劍處決'], ['E', '光波砲；OD 滿時連覺醒一起放'],
    ['Shift', '點一下閃避，按住衝刺；抬頭就飛起來'], ['空白', '跳躍；按住升空'], ['滾輪', '拉到最近進駕駛艙，往後滾看機體']],
  touch: [['tMsl', '飛彈'], ['tShield', '防護罩'], ['tCannon', '光波砲'], ['tOd'], ['tLock']]   // 只有代號＝機甲用不到，收起來,
};

export const LINES = {
  start: [[EN,'修蒼焰的人在樓裡。獨眼，拆了。'],[OP,'零號，快跑！往上！']],
  ch2: [[ME,'那台車裡有無人機。先上屋頂清場。']],
  ch3: [[ME,'蒼焰的鑰匙在醫院裡。進去拿。']],
  ch4: [[ME,'去機庫要過橋。橋上有車。']],
  ch5: [[ME,'他們要把蒼焰運走！']],
  mech: [[OP, '……停下。別動。', NOW], [OP, '圍牆外面，那是獵犬機。它的感測器掃過來了。', NOW], [OP, '……它往北走了。繼續前進。', NOW]],
  hatch: [],
};

// 可自由攻略的補給哨站；駐軍先存在，不列入主線的清除條件。
export const FOOT_EXTENT = 440;
export const FIELD_BOUNDS = [-106, 430, -102, 124];
// 戰術地圖上的地名：[名稱, x, z, 樓層高度]
export const PLACES = [
  ['市集廣場', -76, -44], ['傳令所', -62, -57], ['便利商店', -46, -38], ['工廠', -20, -58], ['商場', -25, -14], ['檢查哨', 0, -42], ['接駁庫', 80, -50],
  ['市立醫院', -50, 16], ['貨櫃場', 30, -12], ['高架橋', -8, 45, 6], ['營房', 32, 41], ['第七機庫', 38, 92],
  ['西月台', -57, -74, -5.6], ['售票廳', -95, -73, -5.6], ['東站', 56, -84, -5.6],
];
export const OUTPOSTS = [
  { id: 'FREE_Z1', name: '東側巡檢站', supply: [59, -43], enemies: [
    { type: 'trooper', x: 56, z: -41, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 64, z: -36, yaw: Math.PI, patrol: [[64, -36], [64, -47]] },
    { type: 'officer', x: 73, z: -40, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 60, z: -52, yaw: 0 },
  ] },
  { id: 'FREE_Z2', name: '貨櫃外圍哨站', supply: [53, 14], enemies: [
    { type: 'trooper', x: 53, z: 4, yaw: Math.PI },
    { type: 'trooper', x: 60, z: 15, yaw: -Math.PI / 2, patrol: [[60, 15], [60, 19]] },
    { type: 'officer', x: 62, z: 22, yaw: Math.PI },
    { type: 'trooper', x: 55, z: 23, yaw: Math.PI },
  ] },
  { id: 'FREE_Z3', name: '機庫外側哨站', supply: [82, 49], enemies: [
    { type: 'trooper', x: 76, z: 53, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 80, z: 55, yaw: Math.PI, patrol: [[80, 55], [86, 55]] },
    { type: 'officer', x: 87, z: 50, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 88, z: 56, yaw: Math.PI },
  ] },
];
garrison('zero', ENCOUNTERS);
