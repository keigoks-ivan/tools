// 續作港口撤離線：前三章有自己的地圖、觸發區與敵人，僅共用操作介面。
import * as THREE from 'three';
import { garrison } from '../zero/muster.mjs?v=1';
import { MECH6 as PREQUEL_CONTROLS } from '../zero/script.js';
export { customsClueForEscort, customsConvoyConfig } from './convoy-plan.mjs';
export { escortSupport, applyEscortSupport } from './campaign-support.mjs';
export { drydockBreakoutConfig } from './drydock-breakout.mjs';
const OP = '白鷺', ME = '零號', CIV = '車隊長・米拉', YUI = '乘客・結衣', HQ = '聯邦指揮部', EN = '獵犬港區分隊';
const HAYA = '隼（錄音）';
const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
export const SAVE_KEY = 'lastline';
export const LAYOUT = 'harbor-v1';
export const FOOT_EXTENT = 600;
export const FIRST_MECH = 4;
// 開場：一個鏡頭一個大詞、一行短句（劇照由遊戲場景自行拍攝）
const shot = (art, big, small) => ({ art: new URL(`./prologue/${art}.webp`, import.meta.url).href, big, small });
export const INTRO = [
  shot('1-port', '停火當日', '獵犬還封著海關和貨運站'),
  shot('2-convoy', '六十四人', '還在等放行，紀錄卻寫著零人'),
  shot('3-azure', '徒步入港', '蒼焰留在修船棚，零號單獨進去'),
  shot('4-dawn', '明天破曉', '放行只到這一刻。這道命令是誰下的？'),
];
export const CHAPTERS = [
  { n: 1, name: '海關裡的名字', en: 'CUSTOMS MANIFEST', start: 'start', yaw: 0, music: 1, end: { after: 'C3', at: p => Math.hypot(p.x + 105, p.z + 100) < 4 } },
  { n: 2, name: '冷藏站的假命令', en: 'COLD FREIGHT', start: 'ch2', yaw: Math.PI / 2, music: 3, end: { after: 'D3', at: p => Math.hypot(p.x, p.z - 5) < 4 } },
  { n: 3, name: '修船棚點火', en: 'DRYDOCK IGNITION', start: 'ch3', yaw: 0, music: 5 },
  { n: 4, name: '最後一班撤離車', en: 'LAST CONVOY', mech: true },
  { n: 5, name: '失落防線', en: 'LAST LINE', mech: true },
];
export const MECH_WALK = { ch: 3, after: 'F2', at: p => p.z > 44 };
export const HATCH_ROUTE = [[4, 60], [4, 74, 7], [4, 90, 7], [4, 102, 12.4], [4, 105, 12.4], [32, 105, 12.4], [32, 99.8, 12.4], [40, 99.8, 12.4]];
// 只在到達出口、交接位置或拆除實體目標後脫離交火。巡邏隊仍留在地圖上。
const node=(x,z,label,seconds=1)=>Object.assign([x,z],{label,seconds});
const passage=(x,z,label,radius=3.5,y=0)=>({
  kind:'defend',crossing:true,breakthrough:true,radius,success:label,
  points:[Object.assign(node(x,z,label),{y})],
});
const soldier = (x, z, type = 'trooper', more = {}) => ({ type, x, z, yaw: Math.PI, ...more });
const drone = (x, z, y = 7) => ({ type: 'drone', x, z, y });
const encounter = (id, ch, obj, guide, enemies, more = {}) => ({ id, ch, obj, fight: obj, guide, enemies, trigger: p => Math.hypot(p.x - guide[0], p.z - guide[1]) < 4, lines: [], done: [], ...more });
export const ENCOUNTERS = [
  encounter('B', 1, '到醫療車旁接應米拉', [-182, -224], [soldier(-178, -210, 'trooper', { yaw: Math.PI / 2, patrol: [[-178, -210], [-169, -210]] })], {
    fight: '接應米拉，打開鐵道入口', itemName: '車隊聯絡', operation:passage(-183,-224,'醫療車隊已接通'),
    pickups: [{ id: 'port_call', text: '按 E　接起車隊對講機', lines: [
      [CIV, '港務醫療線。零號，你在外面嗎？桌上是我們手抄的名單，兩輛車都在。'],
      [YUI, '我弟在二號車，睡著了。等門開了，你會讓兩輛車一起走嗎？'],
      [ME, '一起走。米拉，先別發動，我去海關把放行紀錄找回來。'],
    ] }],
    done: [[CIV, '通訊室還有海關留存的名單。你要找的放行單，得跟那份名單一起看。']] }),
  encounter('B2', 1, '潛入海關倉庫', [-180, -196], [soldier(-192, -185, 'trooper', { yaw: 0 }), soldier(-158, -169), soldier(-158, -154, 'officer'), soldier(-198, -173)], {
    operation:passage(-180,-191,'穿過倉庫南門',5),
    stealth: { reinforce: [soldier(-180, -139), soldier(-174, -143)], lines: [[EN, '海關倉庫有人！北門包過去！', true]] },
    lines: [[OP, '倉庫內有貨架，左側可以繞。軍官在最裡面。']], done: [[OP, '西翼關著工程兵。東邊黃梯直通樓上檔案室。選一條，我在裝卸坪等你。']] }),
  encounter('C', 1, '穿過裝卸坪，從西門進入通訊室', [-180, -125], [soldier(-169, -112), soldier(-157, -103, 'officer'), soldier(-184, -105), drone(-165, -112), soldier(-176, -115), soldier(-160, -117, 'trooper', { patrol: [[-160, -117], [-166, -117]] })], {
    response:{delay:7,enemies:[soldier(-169,-112), soldier(-184,-105)]},
    operation:passage(-146,-100,'穿過通訊室西門',3.8), route: [[-180, -129]], lines: [[EN, '裝卸坪失聯。無人機低空搜索！', true]], done: [[OP, '車隊頻道亮了。接起桌上的對講機。']] }),
  encounter('C2', 1, '接通米拉，核實放行路線', [-135, -106], [], {
    pickups: [{ id:'radio', text:'按 E　接通港務醫療線', lines:[
      [CIV,'我收到一張通行單，讓我們破曉前去防波堤報到。你發的嗎？'],
      [ME,'這裡有張給守軍的命令。簽章一樣，最後一句寫著「不得有目擊者」。'],
      [OP,'紙上那條近路是砲擊區。米拉，先別開車。'],
    ] }], itemName:'醫療線', done:[[OP,'兩台終端各留了半份紀錄。把時間和簽章拼在一起。']] }),
  encounter('C3', 1, '突破海關兩翼的訊號封鎖', [-135, -100], [
    soldier(-155, -100), soldier(-109, -100), drone(-107, -102), soldier(-155, -103, 'officer')], {
    after: 'C4', wait: 1, operation:passage(-135,-100,'通訊室封鎖解除',8), targets: ['westScrambler', 'eastScrambler'], tgName: '封鎖器',
    lines: [[HQ, '神戶港已清空。停止救援。'], [CIV, '我們就在這裡！', true], [OP, '兩側門外各有一台封鎖器。從屋裡打掉它們，或派無人機出去。']],
    done: [[OP, '斷訊解除。工程兵會在通訊室接應，和他們一起把氧氣送出去。']] }),
  encounter('D0', 2, '搭輸送帶穿越冷庫，或從兩側繞行', [-85, -100], [soldier(-78, -107), soldier(-61, -98, 'officer'), soldier(-51, -108), soldier(-69, -105)], {
    operation:passage(-35.5,-104,'穿過冷庫出貨門',3.3), trigger:p=>p.x>-95 && p.x<-34 && p.z>-129 && p.z<-79,
    stealth: { reinforce: [soldier(-48, -98), soldier(-68, -88)], lines: [[EN, '發現入侵者！關閉冷藏站的出貨門！', true]] },
    lines: [[OP, '藍燈輸送帶最快。左邊綠燈下有一批血漿，蹲低穿過兩道感應架就能改送醫療隊。']], done: [[OP, '沿東門出去，再往南繞到干擾器後面。']] }),
  encounter('D', 2, '衝過檢查哨，轉入港邊貨櫃巷', [-31, -100], [soldier(-22, -96), soldier(-26, -86, 'heavy'), soldier(-12, -98), drone(-24, -89), soldier(-19, -91, 'shield')], {
    response:{delay:7,enemies:[soldier(-22,-96), soldier(-12,-98)]},
    operation:passage(-31,-78,'通過貨櫃巷口',5), trigger:p=>p.x>-43 && p.x<0 && p.z>-117 && p.z<-66, lines: [[EN, '冷藏區突破！重裝隊守住出口！', true]], done: [[OP, '回到貨櫃南側。三台干擾器沿岸排開了。']] }),
  encounter('D1', 2, '摧毀封鎖鏈路', [-34, -65], [soldier(-56, -65), soldier(-17, -62), drone(-45, -60), soldier(-39, -66, 'shield')], {
    response:{delay:7,enemies:[soldier(-56,-65), soldier(-17,-62)]},
    operation:passage(-34,-65,'港務頻道恢復',8), route: [[-31, -78]], targets: ['jam1', 'jam2', 'jam3'], tgName: '干擾器',
    lines: [[OP, '砲陣靠這三台干擾器遮蔽命令。先用貨櫃當掩護，再逐台打掉。']], done: [[CIV, '頻道回來了！我們往貨運站南出口移動。']] }),
  encounter('H2', 2, '進入港務醫療站', [23, -47], [soldier(18, -40), soldier(29, -35, 'officer'), soldier(24, -42)], {
    route: [[0, -56], [23, -56]], operation:passage(23,-42,'進入港務醫療站',4), lines: [[OP, '隼把蒼焰的離線授權留在港務醫療站。白色低屋頂，南門進。']], done: [[OP, '桌上的錄音機還在轉。聽聽隼最後說了什麼。']] }),
  encounter('I0', 2, '播放隼的最後一段交班錄音', [30, -31], [], {
    pickups:[{id:'rec_c',text:'按 E　播放交班錄音',lines:[
      [HAYA,'要是指揮所沒回應，就用這份備援。醫療車還有人，就把人送出去。'],
      [OP,'醫院那把金鑰能啟動機體。這裡的授權卡能讓蒼焰脫離總部，獨立驗證。'],
    ]}],itemName:'交班錄音' }),
  encounter('KEY', 2, '取得隼留下的備援授權卡', [25, -37], [], {
    pickup: { at: 'key', text: '按 E　拿起備援授權卡' }, trigger: () => true,
    lines: [[OP, '金屬卡就在桌邊，那就是隼留下的備份。']], done: [[ME, '拿到了。先在這裡驗證，蒼焰才認得它。']] }),
  encounter('D3', 2, '解除北門封鎖，衝出醫療站', [23, -37], [soldier(22, -53, 'heavy', { alert: true }), soldier(28, -59, 'officer', { alert: true }), drone(24, -58)], {
    response:{delay:7,enemies:[soldier(28,-59), soldier(22,-53)]},
    after: 'KEY2', wait: 1, operation:passage(23,-15,'穿越北門',5), targets: ['exitLock'], tgName: '北門封鎖器', mark: V(0, 5), next: '搭東側裝甲車繞行，或向西穿過步道', nextRoute: [[23, -13], [0, -13]],
    lines: [[EN, '醫療站有授權異動！封住南門！', true], [OP, '守軍從南門追來。打掉北門外那台封鎖器，從維修道脫離。']], done: [[OP, '東邊有裝甲車！繞過東側轉運區，把追兵引離醫療隊。也可以走西邊的維修道。']] }),
  encounter('F', 3, '沿起重機陰影穿過修船場', [5, 24], [
    soldier(9,36,'trooper',{patrol:[[9,36],[6,31],[1,31]],yaw:Math.PI/2}),
    soldier(18,46,'officer',{patrol:[[18,46],[23,46],[29,46]],yaw:Math.PI/2}),
    soldier(-9,34,'trooper',{patrol:[[-9,34],[-11,27],[-11,20]],yaw:0}),
    drone(18,30,6), soldier(-6,42,'trooper',{patrol:[[-6,42],[3,42]],yaw:Math.PI/2})], {
    response:{delay:7,enemies:[soldier(9,36), soldier(-9,34)]},
    operation:passage(14,37,'抵達起重架下',5), lines: [[OP, '他們把修船場當成機體回收站。起重架下有低掩體。']], done: [[OP, '工具箱裡有備用保險絲。先取回來。']] }),
  encounter('F2', 3, '拿回維修架保險絲', [19, 40], [soldier(30, 43), soldier(29, 49)], {
    operation:passage(19,40,'吊架備料已回收'), pickups: [{ id: 'fuse', text: '按 E　拿保險絲', lines: [[ME, '拿到了。']] }], itemName: '保險絲',
    done: [[OP, '保險絲拿到了。先解除吊架制動，外側也有敵機巡邏，留意出口。']] }),
  encounter('G1', 3, '阻止拖走蒼焰', [40, 57], [soldier(28, 70), soldier(54, 73, 'officer'), soldier(46, 84), drone(35, 83, 10), soldier(22, 78)], {
    response:{delay:7,enemies:[soldier(28,70), soldier(46,84)]},
    trigger:p=>p.z>52&&p.z<108&&p.x>33&&p.x<64, operation:passage(40,60,'抵達拖吊線',6), route: [[40, 45]], targets: ['tow1', 'tow2'], tgName: '拖吊發電機', alarm: true,
    lines: [[OP, '蒼焰正往船塢移動！踩上右側黃踏板跟車，或從地面打掉兩座發電機。', true]], done: [[OP, '拖吊電源斷了。楠接手西側配電箱，你去東側啟動冷卻泵。']] }),
  encounter('G3', 3, '重啟東側冷卻管線', [62, 62], [soldier(58, 68, 'sniper', { post: true }), drone(52, 75, 9), soldier(57, 82)], {
    lines:[[OP,'沿著藍色管線走，東側配電箱就在盡頭。']], done:[[OP,'冷卻水流動了。我把隼的備援接上啟動回路。']] }),
  encounter('G4', 3, '沿吊架向西，與楠會合', [40, 65], [], {
    after: 'G3B', wait: 1,
    lines: [[HQ, 'M-07，執行遠端停機。', true], [OP, '隼的授權卡拒絕了停機令。從冷卻泵出發，依序穿過三道亮燈的感應門。']],
    done: [[ME, '三道燈都亮了。楠，你那邊聽得見嗎？', true]] }),
  encounter('G2', 3, '搭升降台或走西側樓梯，趕往胸艙', [16, 75], [soldier(37, 47, 'heavy', { alert: true }), soldier(43, 47, 'heavy', { alert: true }), soldier(40, 118, 'officer', { alert: true }), drone(40, 116, 12)], {
    response:{delay:7,enemies:[soldier(37,47), soldier(43,47)]},
    after:'G4B', wait:.1, operation:passage(31.8,104,'抵達胸艙連接橋',3,12.4),
    lines:[[OP,'走上黃線內的升降台。高處的吊橋一合攏就往前跑。',true]],
    done:[[OP,'連接橋就位，右轉進胸前艙門。'], [CIV, '我們在碼頭接應路。零號，別遲到。']] }),
];
export const LINES = {
  start: [[OP, '右側有紅十字的醫療車，先用車旁的對講機找米拉。鐵道口有巡邏兵，貼著掩體走。']],
  ch2: [[OP, '冷氣從貨門漏出來了。輸送帶還在轉，順著藍燈往裡走。']],
  ch3: [[OP, '修船棚裡的吊架在移動！有人在拖走蒼焰。'], [ME, '拿回機體，再把車隊送到防波堤。']],
  mech: [[EN, '修船場機動巡邏開始。'], [OP, '外側吊車軌道有敵機。藏在棚內，讓它過去。'], [OP, '它走遠了。繼續啟動。']],
  hatch: [[OP, '本機授權通過。胸前艙門開了，按 E 上機。']],
};
const keys = [['W A S D', '移動／滑鼠瞄準'], ['左鍵／右鍵', '40 發步槍／鎖定飛彈'], ['F', '防護罩・敵機失衡時光劍處決'], ['E', '光波砲；OD 滿時連覺醒一起放'], ['Shift', '點一下閃避，按住衝刺；抬頭就飛起來'], ['空白', '跳躍；按住升空'], ['滾輪', '拉到最近進駕駛艙，往後滾看機體'], ['Esc', '暫停／畫質設定']];
const touch = PREQUEL_CONTROLS.touch;
const wave = (title, go, list, lines, more = {}) => ({ title, sub: '守住車隊，清除敵軍', go: [...go, 90], cp: [go[0] - 22, go[1], Math.PI / 2], list, lines, obj: title, music: 4, repair: 0.18, ...more });
const mission = new URL('./mission.js', import.meta.url).href;
const common = { mission, sector: 2, keys, touch, flee: { path: [], lines: [] }, down: [[OP, '回到上一個安全路口。車隊狀態也會恢復，重新組織防線。']], clear: ['路口安全', '車隊繼續前進'], bossDown: [[OP, '敵方指揮機失去戰力！', true]] };
export const MECH_CONFIGS = {
  4: { ...common, chapter: 4, name: CHAPTERS[3].name, en: CHAPTERS[3].en, label: 'CHAPTER 4　最後一班撤離車',
    start: { x: 170, z: -120, yaw: Math.PI / 2, lines: [[CIV, '你真的來了。兩輛車都還能跑。'], [OP, '先清路口。敵軍沒清完，車隊會停車等待。離開超過一百公尺，車隊也會等你。']] },
    restart: { x: 170, z: -120, yaw: Math.PI / 2 }, goal: ['保護撤離車隊', '沿貨運碼頭接應路前進'],
    route: [[192, -120], [360, -120], [360, 120], [600, 120]], choiceAt: 1,
    waves: [
      wave('碼頭接應', [192, -120], [['grunt', 270, -120], ['grunt', 320, -80], ['heli', 290, -180, 55]], [[OP, '兩台機體，一架直升機。按住右鍵掃過目標，再鬆開發射飛彈。', true]]),
      wave('貨櫃場伏擊', [360, -120], [['heavy', 410, -100], ['grunt', 440, -150], ['tank', 480, -120]], [[EN, '車隊已確認。對醫療車開火。', true], [CIV, '前面轉角有重裝機！']]),
      wave('筒倉岸線', [360, 120], [['grunt', 400, 170], ['heli', 440, 220, 70], ['grunt', 300, 240]], [[OP, '沿筒倉岸線往北走，別讓敵人穿過車隊。', true]]),
      wave('防波堤入口', [600, 120], [['heavy', 650, 180], ['grunt', 650, 60], ['heli', 590, 260, 60]], [[CIV, '出口就在前面，但撤離閘門還沒開。'], [OP, '守住最後這個路口。閘門的電源在防波堤另一側。']]),
    ], end: [[CIV, '兩輛車都到了。結衣說，她聽得出哪個腳步聲是你。'], [OP, '港區分隊正往防波堤集結。我們得在這裡擋住他們。']], fin: ['還差最後一道防線', '下一章　封鎖線上的廣播'] },
};
export const MECH6 = MECH_CONFIGS[4];

// 七章戰役：用現場操作、移動救援與據點防守取代單純的清敵／等秒數。
const consoleOp=(points,reward=null,bypass=true)=>({kind:'console',points,radius:2.2,reward,bypass,breakthrough:!bypass});
const escortOp=(route,reward)=>({kind:'escort',route,radius:17,speed:3.2,breakthrough:true,reward,success:'救援工程兵抵達安全區'});
const insertAfter=(id,...entries)=>ENCOUNTERS.splice(ENCOUNTERS.findIndex(e=>e.id===id)+1,0,...entries);
insertAfter('B2',
  encounter('B3',1,'選路．西翼救人或東側上樓查檔',[-214,-184],[soldier(-217,-174,'officer'),soldier(-214,-161)],{
    trigger:()=>true,operation:{...consoleOp([node(-214,-178,'打開警報電源箱',.6),node(-215,-166,'切斷警報',1)],'alarm'),
      alternate:passage(-169,-177,'登上海關檔案夾層',3,3.6)},
    lines:[[OP,'外面西翼的救援隊能切斷警報。沿倉內橙梯上夾層，可以查出貨道的換班時間。']],done:[[ME,'這些名字都有年齡。最小的只有六歲。']]}),
  encounter('B4',1,'潛入拘留室，取得轉運授權',[-214,-165],[soldier(-220,-156,'trooper',{patrol:[[-220,-156],[-213,-146]]})],{
    trigger:()=>true,operation:{...consoleOp([node(-214,-164,'升起隔離柵門',1.1)],'permit'),
      alternate:{...consoleOp([Object.assign(node(-169,-158,'還原出貨時間表',1.2),{y:3.6})]),success:'查到海側貨道換班時間'}},
    stealth:{reinforce:[soldier(-216,-190),soldier(-219,-141,'officer')],lines:[[EN,'西翼拘留室失聯，封鎖鐵道出口！',true]]},
    lines:[[OP,'西翼的柵門和夾層的檔案櫃都接在同一條線上。只能先開一邊。']]}),
  encounter('B5',1,'護送救援工程兵穿過鐵道側道',[-214,-164],[soldier(-214,-136),soldier(-220,-119), soldier(-217, -145)],{
    response:{delay:7,enemies:[soldier(-214,-136), soldier(-220,-119)]},
    trigger:()=>true,operation:{...escortOp([[-214,-164],[-214,-146],[-214,-125],[-180,-125]],'engineer'),
      alternate:passage(-180,-125,'離開北側出貨口',5)},
    lines:[[OP,'北側出貨口接著裝卸坪。敵人正往那邊移動。']],done:[[CIV,'一號車的醫療艙缺氧氣。冷藏站旁邊還有物資，我們得拿到。']]}));
insertAfter('C2',encounter('C4',1,'核對清除命令的原始紀錄',[-132,-112],[],{
  operation:consoleOp([node(-132,-112,'比對名單時間戳',.8),node(-120,-110,'還原被刪除的簽章',1.2)],'evidence'),
  lines:[[ME,'放行單開出的時候，聯邦就知道車上有六十四人。'],[OP,'留下原始簽章，查清楚哪一支部隊接了這道命令。']],done:[[OP,'簽章是真的。港區分隊繞過了停火線，直接收聯邦的命令。'],[HQ,'零號，立即停止讀取。'],[ME,'米拉，別照通行單走。那不是出口。']]}));
insertAfter('C3',
  encounter('C5',1,'護送醫療工程兵到臨時救護站',[-135,-100],[soldier(-153,-68),drone(-149,-57), soldier(-147, -72)],{
    response:{delay:7,enemies:[soldier(-153,-68)]},
    operation:escortOp([[-135,-100],[-151,-100],[-151,-65],[-128,-65],[-128,-46]],'medics'),
    lines:[['楠','兩個醫療工程兵在這裡。我們帶的是氧氣，不是槍。'],[OP,'先從西門繞開封鎖，再進救護站。']],done:[[YUI,'我弟醒了。他一直喘不過氣，手好冷。']]}),
  encounter('C6',1,'搶救救護車的氧氣與藥品',[-128,-46],[soldier(-119,-64,'officer'),soldier(-148,-35), soldier(-125, -57)],{
    operation:consoleOp([node(-135,-42,'打開氧氣供應閥',.9),node(-122,-42,'開啟急救箱',.6)],'medicine'),
    lines:[['楠','保險封條都是新的。他們明明知道這裡有傷員，還把供應關掉。']],done:[[CIV,'氧氣接上了。結衣，握住他的手，讓他慢慢呼吸。'],[YUI,'他有力氣握回來了。']]}),
  encounter('C7',1,'把醫療資料送到撤離車隊',[-128,-46],[],{
    operation:consoleOp([node(-128,-39,'放行兩輛醫療車',1)],'manifest'),mark:V(-105,-100),next:'回到冷藏貨運站入口',nextRoute:[[-128,-65],[-105,-65]],
    lines:[[OP,'把名單另存一份，等我們到港外，就交給救援隊。']],done:[[CIV,'六十四個名字，我都記住了。零號，接下來換我們相信你。']]}));
CHAPTERS[0].end.after='C7';
insertAfter('D1',
  encounter('D2',2,'拆除冷藏站的封鎖電源',[-10,-43],[soldier(-16,-39),soldier(-4,-34,'officer'), soldier(-8, -39)],{
    route:[[-34,-45]],operation:consoleOp([node(-12,-43,'隔離冷庫電路',.7),node(-3,-40,'升起貨運閘門',1)],'power'),
    lines:[['楠','正門已鎖死。我能旁路，前提是你把這兩個配電箱打開。']],done:[[OP,'追蹤鏈路少了一段。後面的車隊不會再每個路口都被標定。']]}),
  encounter('D2B',2,'帶工程兵繞過冷藏站北側封鎖',[-3,-40],[soldier(-28,-48),drone(-19,-40),drone(79,-9,9),drone(109,4,7),drone(91,19,8)],{
    response:{delay:7,enemies:[soldier(-28,-48)]},
    operation:escortOp([[-3,-40],[-22,-40],[-22,-16],[0,-16]],'relay'),
    lines:[['楠','我得把光纖沿北牆拉到中繼站。先替我探路，北面轉角看不見哨兵。']],done:[[OP,'楠留在港內。他在圖上標了砲陣的供電位置。']]}),
  encounter('D2C',2,'潛入中繼站，保留敵軍識別頻道',[0,-16],[soldier(-3,-29,'trooper',{patrol:[[-3,-29],[-16,-22]]})],{
    operation:consoleOp([node(0,-16,'保留港內識別頻道',1.2)],'frequency',true),stealth:{reinforce:[soldier(-27,-40,'heavy')],lines:[[EN,'頻道有人複製！切換備用識別！',true]]},
    lines:[[OP,'不要直接炸中繼站。留下識別頻道，之後能在砲陣開火前知道落點。']],done:[[ME,'這一次，先看見我們的不是他們。']]}));
insertAfter('KEY',encounter('KEY2',2,'用隼的備援授權隔離停機命令',[23,-37],[soldier(19,-55,'officer')],{
  operation:consoleOp([node(30,-32,'驗證隼的授權',.9),node(20,-32,'切換為本機控制',1.2)],'auth'),
  lines:[[HQ,'蒼焰一開機就會執行停機令。機體交回來，車隊就能走。'],[OP,'他們只是鎖了聯邦控制線。把隼的備份接進本機驗證台，停機令就進不了駕駛艙的啟動程序。']],done:[[ME,'駕駛艙本機驗證完成。剩下的路，我們自己決定。']]}));
insertAfter('F2',encounter('F3',3,'讓修船吊架恢復手動控制',[8,43],[soldier(13,44),soldier(3,48,'officer')],{
  operation:consoleOp([node(5,40,'釋放吊架制動',.8),node(8,47,'接管吊架',.8)],'crane'),
  lines:[['楠','他們不是在維修蒼焰。一鬆開煞車，拖車就會往船塢走。跟上它，我去接西側電源。']],done:[[ME,'拖車動了！我去追右邊那塊黃踏板，站上去就能接管煞車。']]}));
const powerMission=ENCOUNTERS.find(e=>e.id==='G3');
powerMission.operation={...consoleOp([node(18,62,'西側供電',1),node(62,62,'接上東側保險絲',.75),node(63,88,'啟動冷卻泵',1)],'cooling'),crewStarts:true};
insertAfter('G3',encounter('G3B',3,'清除最後的遠端控制器',[60,83],[soldier(57,91,'officer'),drone(55,84,8)],{
  operation:passage(60,83,'解除遠端控制',6),targets:['override'],tgName:'控制器',lines:[[OP,'他們發現軟體鎖不住蒼焰，正在切修船棚供電。打掉機體右側的控制器，別讓他們拉閘。']],done:[[HQ,'零號，我們會用你救下來的車隊定位你。'],[ME,'你們已經說得夠多了。']]}));
const bootDefense=ENCOUNTERS.find(e=>e.id==='G4');
bootDefense.operation={kind:'defend',radius:2.6,crossing:true,breakthrough:true,
  points:[node(53,86,'穿過吊架感應門',.1),node(39,74,'穿過中段感應門',.1),node(26,66,'穿過出口感應門',.1)],reward:'boot'};
bootDefense.enemies=[soldier(36,48),soldier(37,116),drone(43,108,12)];
bootDefense.pressure={gap:8,note:'裝卸門增援・繼續穿過琥珀燈感應門',list:[soldier(36,48),soldier(37,116),drone(43,108,12),soldier(43,48),soldier(40,116)]};
bootDefense.beats=[{t:9,lines:[['楠','認明琥珀燈。通過的門會亮綠燈，工程隊在最後一道門等你。',true]]}];
bootDefense.stealth={reinforce:[soldier(43,48,'officer'),soldier(40,116,'heavy')],lines:[[EN,'啟動信號確認，前後門突入！',true]]};
insertAfter('G4',encounter('G4B',3,'送楠到升降台下的控制室',[26,66],[soldier(67,48), soldier(64, 54)],{
    response:{delay:7,enemies:[soldier(67,48)]},
  operation:escortOp([[26,66],[16,66],[16,71]],'crew'),lines:[['楠','我不進駕駛艙。有人得在地面替車隊開門。跟我到升降台，我把吊橋放下來。']],done:[[OP,'地面隊會替你接通中繼。蒼焰不再是一個人在打。']]}));

CHAPTERS[4].name='封鎖線上的廣播';CHAPTERS[4].en='THE FORBIDDEN SIGNAL';
CHAPTERS.push({n:6,name:'沉默砲陣',en:'SILENCE THE BATTERY',mech:true},{n:7,name:'破曉閘門',en:'GATE AT DAWN',mech:true});

MECH_CONFIGS[4].next=5;
// 行進攔截依車隊路程觸發，獨立於駐站增援。
MECH_CONFIGS[4].waves[0].intercept={at:.48, list:[['grunt',330,-158],['heli',368,-70,54]], call:'貨櫃頂上有攔截機！別讓它切斷車隊。'};
MECH_CONFIGS[4].waves[1].intercept={at:.42, list:[['grunt',387,72],['heavy',341,114]], call:'筒倉出現重裝機，先讓二號車躲進車道。'};
MECH_CONFIGS[4].waves[2].intercept={at:.58, list:[['heli',580,202,62],['grunt',610,144]], call:'出口被攔了！攔截機從海面繞過來。'};
MECH_CONFIGS[4].waves[0].operation={kind:'console',radius:16,points:[node(200,-145,'重啟救援車供電',4)]};
MECH_CONFIGS[4].waves[2].operation={kind:'defend',radius:45,points:[node(360,120,'掩護傷員轉車',22)]};
MECH_CONFIGS[5]={...common,chapter:5,route:[[600,120],[600,-120],[600,-360]],restart:{x:580,z:120,yaw:Math.PI},name:CHAPTERS[4].name,en:CHAPTERS[4].en,label:'CHAPTER 5　封鎖線上的廣播',next:6,
  goal:['把清除命令傳到城外','接通港區中繼，保護廣播鏈路'],
  start:{x:580,z:120,yaw:Math.PI,lines:[[HQ,'零號，解除武裝。我們會重新審查這份醫療名單。'],[ME,'你們把名字從系統刪掉，不代表人不存在。'],[OP,'到兩座現場控制站，把原始簽章和名單一起送到城外。']]},
  end:[[OP,'原始命令已經傳出，但出口的電源還在砲陣手裡。'],['楠','我找到了旁路。到變電場切斷砲陣，外面的救援隊才能開門。']],fin:['證據到了，人還沒有','下一章　沉默砲陣']};
MECH_CONFIGS[5].waves=[
  wave('沿岸偵察',[600,120],[['grunt',510,180],['heavy',650,200],['heli',580,280,65]],[[OP,'岸邊有三座訊號塔。架好備援頻道後，借蒼焰的高度把廣播接出去。']],{
    intercept:{at:.45,list:[['heli',565,-112,54],['heli',660,-142,74]],call:'吊車後面有兩架攔截機。讓我們先靠進轉運棚！'}}),
  wave('兩份封存紀錄',[600,-120],[['grunt',548,-150],['heavy',662,-200],['heli',590,-260,70],['grunt',650,-40]],[[OP,'把證據交給岸邊控制站。'],[HQ,'切斷中繼。這份命令不准外流。',true]],{
    cp:[600,-101,Math.PI],operation:{kind:'console',radius:16,points:[node(620,-132,'上傳清除命令原始檔',6),node(577,-142,'建立城外備援頻道',4)]}}),
  wave('空中接力',[600,-360],[['heavy',642,-410],['grunt',500,-440],['heli',580,-470,65],['heli',412,-330,54]],[[HQ,'把這段廣播切掉。不得留下副本。'],[ME,'名單在我這裡。接上三條頻道，你們就聽得到了。',true]],{
    cp:[600,-340,Math.PI],repair:.25,sub:'起飛，依序穿越三處轉播空域',
    operation:{kind:'defend',radius:25,points:[node(600,-360,'轉播名單',24)],
      flyby:[[594,-292,36],[466,-354,65],[579,-430,38]]}}),
];
MECH_CONFIGS[6]={...common,chapter:6,name:CHAPTERS[5].name,en:CHAPTERS[5].en,label:'CHAPTER 6　沉默砲陣',next:7,bombardment:true,goal:['截斷敵方砲擊指令','從岸線切入內陸的變電場'],
  start:{x:580,z:-360,yaw:-Math.PI/2,lines:[[CIV,'二號車懸吊受損，我們得從供電場穿過去。'],[OP,'紅圈是即將落下的砲火。破壞琥珀標記的追蹤塔就能停止這一帶的砲擊。']]},restart:{x:580,z:-360,yaw:-Math.PI/2},
  previousRoute:[[600,-360],[360,-360],[360,-120],[600,-120]],
  route:[[600,-360],[348,-360],[126,-360],[126,-520]],waves:[
    wave('岸線追蹤塔',[600,-360],[['heavy',650,-335],['grunt',540,-375],['heli',600,-480,65]],[[OP,'追蹤塔就在岸線西側。先摧毀它，再到東面控制站。',true]],{
      targets:[[501,-318,'岸線追蹤塔']],operation:{kind:'console',radius:16,points:[node(620,-350,'斷開岸線回路',4)]}}),
    wave('變電場過載',[348,-360],[['heavy',407,-325],['grunt',276,-340],['grunt',385,-410],['heli',280,-457,67]],[['楠','看清兩邊閃光的追蹤塔。打掉就能讓這裡的砲擊停止，再沿開關站切斷供電。']],{
      cp:[370,-360,-Math.PI/2],targets:[[278,-402,'西塔'],[415,-315,'東塔']],operation:{kind:'console',radius:16,points:[node(318,-342,'開啟供電旁路',4),node(378,-335,'解除主砲控制鎖',5)]}}),
    wave('穿過匯流排',[126,-360],[['heavy',98,-410],['heli',205,-440,60],['grunt',85,-312]],[[CIV,'工程隊從匯流排下方穿越。盡快清掉追蹤塔，讓他們趕在下波砲擊前撤走。',true]],{
      cp:[148,-360,-Math.PI/2],targets:[[195,-395,'匯流排追蹤塔']],operation:{kind:'defend',radius:48,points:[node(126,-360,'掩護地面維修隊',26)]}}),
    wave('總控站斷電',[126,-520],[['ace',98,-470],['grunt',179,-483],['heli',217,-560,65],['heavy',212,-510]],[['楠','遠端指令還有兩座備援站，全部拔掉，我就能把砲陣鎖死。']],{
      cp:[126,-499,Math.PI],targets:[[79,-482,'主控站'],[225,-541,'備援站']],operation:{kind:'console',radius:16,points:[node(145,-500,'封鎖砲陣遠端指令',5)]}})],
  end:[['楠','所有砲令停止。救援隊已經看見你們了。'],[HQ,'港區分隊，執行最後指令。守住閘門。'],[ME,'那就到閘門前見。']],fin:['砲陣沉默了','下一章　破曉閘門']};
MECH_CONFIGS[7]={...common,chapter:7,name:CHAPTERS[6].name,en:CHAPTERS[6].en,label:'CHAPTER 7　破曉閘門',final:true,
  goal:['帶車隊衝上北堤','突破防護場，打開城外閘門'],
  start:{x:106,z:-520,yaw:Math.PI/2,lines:[[CIV,'城外救援隊就在另一側。結衣還記得你說兩輛車一起走。零號，這次換我們替你留位置。'],[OP,'沿北堤一直往東。先在救援站接上兩份授權，沿途別讓車隊掉隊。']]},restart:{x:106,z:-520,yaw:Math.PI/2},
  previousRoute:[[600,-120],[600,-260],[600,-360]],gate:[602,-520,Math.PI/2],
  route:[[126,-520],[360,-520],[550,-520]],waves:[
    wave('北堤入口',[126,-520],[['grunt',208,-545],['heavy',165,-474],['heli',269,-560,67]],[[OP,'啟用兩側的控制站。通往閘門的最後一條路，正從這裡打開。',true]],{
      operation:{kind:'console',radius:16,points:[node(111,-539,'救援站西側授權',4),node(149,-500,'救援站東側授權',4)]},
      intercept:{at:.44,list:[['heavy',312,-548],['grunt',290,-482]],call:'重裝機堵住堤頂！兩輛車都在這條路上。'}}),
    wave('最後一班傷員',[360,-520],[['heavy',419,-553],['grunt',345,-464],['heli',464,-499,60]],[[CIV,'醫療組在堤頂接應。一號車要卸擔架，請幫我們撐一下。',true]],{
      operation:{kind:'defend',radius:48,points:[node(360,-520,'掩護傷員通過隔離區',30)]},
      intercept:{at:.46,list:[['heli',510,-446,74],['heli',564,-570,54]],call:'敵方隊長升起了防護場。兩架僚機正從閘口逼近！'}}),
    wave('鎖潮・港區指揮機',[550,-520],[['ace',620,-467],['heavy',519,-554],['grunt',460,-463]],[[EN,'交出機體。指揮部會替這些人重新登記。'],[ME,'他們有名字。你們沒有權力把它擦掉。',true]],{
      sub:'擊破兩座護盾塔，迎戰「鎖潮」',music:6,boss:{ap:2.15,name:'鎖潮'},repair:.25,
      targets:[[488,-570,'北側護盾塔'],[606,-459,'南側護盾塔']],operation:{kind:'console',radius:16,points:[node(581,-520,'開啟城外撤離閘門',6)]}})],
  end:[],fin:['破曉之後，仍有名字','IRON DUSK · LAST LINE　全篇完']};

// 支援隊從同一條通道進場。保留每一波的支援名額，讓先前的海關警報與廣播成果能削減援軍。
const columns={4:[[0],[1,0],[0],[1,0]],5:[[0,1],[0],[1,0]],6:[[1,0],[1],[2,0],[1]],7:[[0,1],[1],[2,1]]};
for(const [chapter,indices] of Object.entries(columns)) MECH_CONFIGS[chapter].waves.forEach((w,i)=>{
  w.reinforce=indices[i].map(j=>['grunt',w.list[j][1],w.list[j][2]]);
});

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

// 兩條開場沿用海關任務的 ID 和巡邏兵，保留舊檢查點的進度。
export const RELAY_RESTORE = encounter('B0', 1, '接通鐵道旁的備用電台', [-165, -229], [], {
  operation: {
    ...consoleOp([node(-165, -229, '接通港區短波電台', 3)]),
    success: '港區短波電台上線',
  },
  lines: [[OP, '這台是鐵道的舊值班電台。接上它，我們才聽得到車隊的回話。']],
  done: [[CIV, '港務醫療線……零號？這次聽得見了。兩輛車都還在入口旁，沿掩體過來。', true]],
});

const convoyContact = ENCOUNTERS.find(e => e.id === 'B');
const customs = ENCOUNTERS.find(e => e.id === 'B2');
const evidence = ENCOUNTERS.find(e => e.id === 'C4');
const contactWith = (lines, done) => ({ ...convoyContact, fight: '接應米拉，確認進入海關的路線', pickups: [{ ...convoyContact.pickups[0], lines }], done });
const intactContact = contactWith([
  [CIV, '你保住的中繼台還在發訊號。兩輛車都沒動，我把手抄名單放在車邊了。'],
  [YUI, '剛才我跟弟弟說，電台裡那個人真的會來。現在我可以叫醒他了嗎？'],
  [ME, '讓他再睡一下。米拉，我去海關查放行紀錄，先別發動。'],
], [[CIV, '值夜班的人剛用原頻道回報。南門敞著，左側值班桌還有交班紀錄。沿貨架過去。', true]]);
const damagedContact = contactWith([
  [CIV, '你接通短波前，我們一直收不到回音。兩輛車都在，但我們差一點就照通行單開出去了。'],
  [YUI, '我弟問我，你是不是找不到我們。等門開了，兩輛車能一起走嗎？'],
  [ME, '一起走。米拉，把對講機留在短波頻道，我去海關查放行紀錄。'],
], [[CIV, '有人聽見我們的短波，正在往南門確認。沿東牆到底，利用防撞墩掩護，北側貨門裡有傳真底聯。', true]]);

export const RELAY_CUSTOMS = {
  intact: encounter('B2', 1, '從南門潛入，複製海關值勤紀錄', [-184.5, -201], customs.enemies, {
    route: [[-184.5, -208]], fight: '複製值勤紀錄，避開倉庫巡邏', stealth: customs.stealth,
    operation: { ...consoleOp([node(-187.5, -201, '複製海關值勤紀錄', 2.5)], null, true), success: '值勤紀錄已複製' },
    lines: [[OP, '進門貼著南牆往左，隔板後是值班桌。蹲低複製紀錄，守衛可以繞過去。']],
    done: [[ME, '停火後，值班員重印過一份命令。我們有交接的時間了。'], ...customs.done],
  }),
  damaged: encounter('B2', 1, '沿東牆繞到海關北側貨門', [-180, -137], customs.enemies, {
    route: [[-166, -218], [-147.8, -212], [-147.8, -127.4], [-180, -127.4]], fight: '查驗傳真底聯，離開貨門', stealth: customs.stealth,
    operation: { ...consoleOp([node(-178, -140, '抄錄傳真底聯的識別號', 1.2)], null, false), success: '海關傳真底聯已抄錄' },
    lines: [[OP, '右前方的出貨桌有傳真底聯。查完直接離開，不用等守軍回來。']],
    done: [[ME, '傳真底聯標的是聯邦線。米拉收到的假放行單，就是從這裡送出去的。'], ...customs.done],
  }),
};

const branchEncounters = (contact, entry, clue, customsClue, support) => ENCOUNTERS.map(e => {
  if (e === convoyContact) return contact;
  if (e === customs) return entry;
  if (e === evidence) return {
    ...evidence, lines: [[ME, clue], ...evidence.lines],
    operation: { ...evidence.operation, customsClue },
    done: [...evidence.done, [OP, support]],
  };
  return e;
});
garrison('lastline', ENCOUNTERS);
const intactOpening = branchEncounters(intactContact, RELAY_CUSTOMS.intact,
  '交班紀錄上寫著重印的時間。我拿這個時間去找原始簽章。', 'shift-log',
  '交班紀錄也有東岸卸貨車道的開放時間。我把那班空檔留給醫療車隊。');
const damagedOpening = [RELAY_RESTORE, ...branchEncounters(damagedContact, RELAY_CUSTOMS.damaged,
  '我用傳真底聯的識別號找到了原檔。放行單和封鎖令出自同一條聯邦線。', 'fax-copy',
  '筒倉的維修隊也收到這張假命令。我把底聯發給他們，請他們留一組人給醫療車。')];

export function lastLineEncounters(relay) {
  return relay === 'damaged' ? damagedOpening : relay === 'intact' ? intactOpening : ENCOUNTERS;
}

const intactLines = [[OP, '中繼台還在工作，米拉已回報停車點。到入口旁兩輛白色醫療車，直接用車旁的對講機。']];
const damagedLines = [[OP, '隼的旁路只傳出了那通求救。港區的車隊聽不到我們，先去鐵道東側接通備用電台。']];

export function lastLineOpeningLines(relay) {
  return relay === 'damaged' ? damagedLines : relay === 'intact' ? intactLines : LINES.start;
}

const intactIntro = [...INTRO.slice(0, 3), shot('4-dawn', '明天破曉', '中繼台還在，車隊已就位。破曉前找到出口')];
const damagedIntro = [...INTRO.slice(0, 3), shot('4-dawn', '明天破曉', '車隊收不到訊號。先接通港內的備用電台')];

export function lastLineIntro(relay) {
  return relay === 'damaged' ? damagedIntro : relay === 'intact' ? intactIntro : INTRO;
}
