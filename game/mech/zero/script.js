// 前五章沿用原檢查點識別碼。敵人獨立巡邏，任務由玩家行動推進。
import * as THREE from 'three';

const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
const OP = '白鷺（指揮所）', ME = '零號', EN = '獵犬軍團通訊', DOG = '黑犬（獵犬軍團）', HAYA = '隼（錄音）', NOISE = '通訊';
// 對白第三格寫 NOW＝戰鬥喊話：馬上插播，不排在前面的劇情對白後面（見 hud.say）
const NOW = true;

export const INTRO = [
  '神戶防線崩潰的第三個夜晚。',
  '獵犬軍團的機動裝甲踏平了半座城，步兵正挨家挨戶搜捕倖存者。',
  '聯邦只剩最後一台機體——M-07「蒼焰」，藏在第七機庫。',
  '天亮以前，獵犬就會找到它。你是修理工，還沒真正開過機體。',
];

export const CHAPTERS = [
  { n: 1, name: '陷落', en: 'FALLEN CITY', start: 'start', yaw: .63, music: 1, end: { after: 'C3', at: (p) => p.x > -58 && p.z > -48 && p.z < -36 } },
  { n: 2, name: '封鎖線', en: 'THE CHECKPOINT', start: 'ch2', yaw: Math.PI / 2 * -1 + Math.PI, music: 3, end: { after: 'D3', at: (p) => p.z > -30 && p.x > -14 && p.x < -6 } },
  { n: 3, name: '北區', en: 'NORTH DISTRICT', start: 'ch3', yaw: 0, music: 2, end: { after: 'I2', at: (p) => p.x > -35.8 && p.z > 20 && p.z < 40 } },
  { n: 4, name: '高架道路', en: 'THE OVERPASS', start: 'ch4', yaw: 0.4, music: 4, end: { after: 'E', at: (p) => p.z > 20.5 && p.x > 24 && p.x < 32 } },
  { n: 5, name: '第七機庫', en: 'HANGAR 7', start: 'ch5', yaw: 0, music: 5 },
  { n: 6, name: '蒼焰', en: 'IGNITION', mech: true },   // 開蒼焰（見 MECH6、mech6.js）
];
// J2 之後由 main 接手真正的圍牆外機甲。
export const MECH_WALK = { ch: 4, after: 'J2', at: p => p.x > 14 && p.z > -34 };

const go = (label, at, via = [], extra) => ({ label, at, via, ...extra });
const use = (label, at, event, via = [], extra) => go(label, at, via, { use: .6, event, ...extra });
const op = (success, steps, choice) => ({ bypass: true, success, choice, steps: typeof steps === 'function' ? steps : () => steps });
const phase = (id, ch, obj, guide, enemies, operation, extra) =>
  ({ id, ch, obj, guide, enemies, operation, trigger: () => true, lines: [], done: [], ...extra });
const toGuide = ([x,y,z]) => [x,z,y];
const viaWest = [[14,68],[14.1,54.28,7],[11.3,54.6,7],[11.4,70,7]];
const rampExit = [[-4.4,41.3,6],[-2.9,42.7,6],[-1.95,41.2,6],[1,38.6,5.4]];
const uphill = map => map.kitano.routes.walk.map(toGuide);

export const ENCOUNTERS = [
  // 01  修車行的手動捲門、街市崩落與商店地下連通道。
  phase('A', 1, '西工場失火，從樓上離開', [-112,-80,4], [
      {type:'trooper',x:-99.6,z:-66,yaw:Math.PI/2,patrol:[[-99.6,-66],[-106,-66]]},
    ],op('離開西工場・前往對街',[
      go('從車架左後方上樓',[-111.9,-80,4],[[-112,-89],[-111.9,-88]],{r:1.08}),
      go('穿過住家，找屋頂出口',[-97.72,-86,4],[[-109.6,-80,4],[-104.6,-80,4],[-100.4,-80,4],[-100.4,-87.9,4],[-97.7,-87.9,4]],{r:1.12,say:[ME,'這一家沒走。窗邊還晾著小孩的衣服。']}),
      go('到屋頂看清搜捕隊的位置',[-97.8,-76.1,8],[[-97.75,-84.9,4],[-97.75,-77.9,8]],{r:1.15,event:'roof',checkpoint:true}),
      go('越過屋頂，走西面的消防梯',[-110.27,-62.25],[[-106,-76.2,8],[-110.24,-76.2,8],[-110.24,-75,8],[-110.24,-63]],{r:.78,checkpoint:true}),
      go('穿過食堂，從布簾旁出去',[-92.1,-76.36],[[-108.38,-62.32],[-108.38,-66],[-108.38,-72.5],[-105,-74],[-97,-76.34]],{r:1.2}),
    ]),{done:[[OP,'從對面的工場能通市場。快，搜捕隊也在往那裡走。']]}),
  phase('B', 1, '從後巷返回修車行', [-85.7,-74.4], [
      { type: 'trooper', x: -93.9, z: -68, yaw: 0, patrol: [[-93.9, -68], [-93.9, -62]] },
      {type:'trooper',x:-103,z:-73.6,yaw:Math.PI/2,patrol:[[-103,-73.6],[-98,-73.6]]},
    ],
    op('已進入修車行', [go('從扳手招牌下進入', [-86.2,-74.3], [[-91.5,-76.3],[-90,-74.4]], {r:1.25})]), {
      route: [[-91.5,-76.3],[-90,-74.4]],
      done: [[ME,'我看到捲門了。出了門往東，穿過市場就能到地下街。']],
    }),
  phase('B2', 1, '打開工場後門', [-75,-64], [
      { type: 'trooper', x: -81, z: -64.1, yaw: 0.25 },
      { type: 'trooper', x: -79.3, z: -63.9, yaw: 0 },
      { type: 'trooper', x: -77.7, z: -64.4, yaw: -0.2 },
    ],
    op('捲門解鎖・穿越市場',G=>G.journeyState.rescuedHousehold?[
      go('住戶已解除警報・從捲門離開',[-77,-60.8],[[-82,-73.3],[-75,-72],[-77,-63.4]],{r:.85}),
    ]:[
      use('轉動捲門手輪', [-74.8,-63.6], 'garage', [[-82,-73.3],[-75,-72]], {use:.85}),
      go('從升起的門下通過', [-77,-60.8], [[-77,-63.4]], {r:.85}),
    ]), {
      stealth:{quietIf:'rescuedHousehold',reinforce:[{type:'trooper',x:-84,z:-46,yaw:Math.PI}],lines:[[EN,'工場裡還有人！巡邏隊到市集集合。']]},
    }),
  phase('C', 1, '穿過停電的市場', [-63,-53.6], [
      { type: 'trooper', x: -84, z: -45, yaw: Math.PI },
      { type: 'trooper', x: -72, z: -50, yaw: Math.PI, patrol: [[-72, -50], [-78, -54], [-70, -40]] },
      { type: 'trooper', x: -67, z: -44, yaw: -Math.PI / 2 * 1 + Math.PI, post: true },
      { type: 'officer', x: -74, z: -36, yaw: Math.PI },
      { type: 'trooper', x: -88, z: -36, yaw: Math.PI * 0.8 },
      { type: 'drone', x: -76, z: -40, y: 6 },
      { type: 'trooper', x: -87, z: -46, yaw: Math.PI },
      { type: 'trooper', x: -70, z: -35, yaw: Math.PI, patrol: [[-70, -35], [-76, -35]] },
    ],
    op('找到獵犬的傳令所', [
      go('沿攤棚往東，進入傳令所', [-63,-54], [[-77,-58.5],[-69,-51],[-63,-50]], {r:1.15}),
    ]), { lines: [[OP,'別停在廣場上。搜捕隊的通訊還在傳令所裡響。']] }),
  phase('C2', 1, '截聽未關閉的無線電', [-62.3,-57.3], [],
    op('截獲轉院聯絡・緊急門已開', [use('切到救護頻道', [-62.3,-57.3], 'radio', [], {item:'radio'})]), {
      done: [[EN,'……代號隼。沒有送來北野。再說一次，沒有送來。'],[ME,'那是他們的傷患名單。白鷺，隼還活著！']],
    }),
  phase('C3', 1, '走地下連通道撤離', [-48.4,-48.7], [
      {type:'trooper',x:-46.4,z:-61.8,yaw:Math.PI,patrol:[[-46.4,-61.8],[-50,-62]]},
      {type:'trooper',x:-81,y:-5.6,z:-71,yaw:Math.PI/2,patrol:[[-81,-71],[-66,-72]]},
      {type:'officer',x:-43,z:-57,yaw:-Math.PI/2},
      {type:'trooper',x:-107,y:-5.6,z:-91,yaw:0,patrol:[[-107,-91],[-104,-85]]},
      {type:'trooper',x:62,y:-5.6,z:-83,yaw:Math.PI/2,patrol:[[62,-83],[76,-83]]},
      {type:'trooper',x:35,y:-5.6,z:-84,yaw:0,post:true},
      {type:'officer',x:7,y:-5.6,z:-88,yaw:0,patrol:[[7,-88],[-15,-88]]},
      {type:'trooper',x:-38,y:-5.6,z:-81,yaw:Math.PI/2},
    ], op('抵達商店街', [
      go('從傳令所下到西月台',[-57,-70,-5.6],[[-62,-54.4],[-57,-54.4],[-57,-57],[-57,-67,-5.6]],{checkpoint:true,say:['站務員','末班車斷電了。檢修車還能走，幫我去接避難的人！']}),
      go('繞過坍塌處，穿過售票廳',[-101,-75,-5.6],[[-71,-70,-5.6],[-84,-72,-5.6],[-95,-72,-5.6]],{r:1.35}),
      use('切換檢修車的備用電源',[-109,-87,-5.6],'railSupply',[[-105,-78,-5.6],[-108,-80,-5.6]],{checkpoint:true,use:.8,say:[ME,'線路還有電。我能把檢修車開到東邊。']}),
      go('從綠燈旁的側門進入駕駛室',[-102,-101,-5.6],[[-107,-93,-5.6],[-102,-96,-5.6]],{event:'railBoard',r:.9,checkpoint:true}),
      go('駕駛檢修車・中途月台可救人',[73,-101,-5.6],[],{auto:(G,dt,input)=>G.map.journey.train.drive(G,dt,input),checkpoint:true}),
      go('在東站下車，沿綠燈進入轉乘廳',[75,-83,-5.6],[[73,-95,-5.6],[75,-90,-5.6]],{r:1.5}),
      go('沿著事故列車的外側穿越月台',[36,-84,-5.6],[[66,-83,-5.6],[54,-81,-5.6],[43,-81,-5.6]],{checkpoint:true}),
      go('穿過停駛車廂，從另一頭下車',[1,-89,-5.6],[[32,-84,-5.6],[29,-86,-5.6],[7,-86,-5.6],[4,-86,-5.6],[4,-88.6,-5.6]],{r:1.25}),
      use('打開安全門，接通東口通道',[-23,-89,-5.6],'railExit',[[-11,-89,-5.6],[-17,-89,-5.6]],{checkpoint:true}),
      go('從東口上樓，回到商店街',[-48.4,-68.4],[[-28,-89,-5.6],[-40,-86,-5.6],[-48.4,-83,-5.6],[-48.4,-80,-5.6],[-48.4,-70]],{r:1.18}),
      go('穿過檢票口，繞到商店後門',[-48.4,-48.7],[[-48.4,-65],[-48.4,-53.5]],{r:1}),
    ]), { mark:V(-52,-42), nextRoute:[[-48.4,-42]], next:'從貨架旁進入商店',
      stealth:{reinforce:[{type:'trooper',x:-63,z:-57,yaw:1.5},{type:'trooper',x:-67,z:-49,yaw:Math.PI}],lines:[[EN,'有人往地下街跑了！']]},
      lines:[[OP,'傳令所東牆通往地下街。裡面還有緊急照明，跟著藍燈走。']],
    }),

  // 02  進入不同空間即決定路線。車輛通過檢查線的紀錄在下車後結算。
  phase('D0', 2, '選路突破封鎖線', [-33.3,-50.5], [
      { type: 'trooper', x: -29.8, z: -50.3, yaw: Math.PI / 2 },
      { type: 'trooper', x: -25.6, z: -55.3, yaw: Math.PI / 2 + 0.3, patrol:[[-25.6,-55.3],[-27.3,-55.3]] },
      { type: 'trooper', x: -21.9, z: -55.1, yaw: -Math.PI / 2 - 0.3 },
      { type: 'officer', x: -15.5, z: -58.4, yaw: Math.PI },
      { type: 'trooper', x: -13.5, z: -50, yaw: -Math.PI / 2, patrol: [[-13.5, -50], [-21.5, -50]] },
      { type: 'trooper', x: -26, z: -50, yaw: Math.PI / 2 },
      { type: 'trooper', x: -18, z: -58.5, yaw: Math.PI },
      { type: 'trooper', x: -33, z: -22, yaw: 0, patrol:[[-33,-22],[-33,-12],[-33,-19]] },
      { type: 'trooper', x: -17, z: -13, yaw: Math.PI, patrol:[[-17,-13],[-17,-20],[-24,-19]] },
    ],
    op(G => ({factory:'工廠・備用饋線',arcade:'商場・避開正門',vehicle:'裝甲車・衝過檢查線',street:'街道・正面突圍'}[G.journeyState.breach]), [
      go('北側商場、直行裝甲車、南側工廠',[-33.3,-50.5],[[-43,-42],[-41.6,-46],[-33.3,-46]],{
        fork:{arcade:[[-43,-42],[-41.6,-37.5],[-33,-37.5],[-33,-30]],vehicle:[[-43,-42],[-41,-41.4]]},
      }),
    ])),
  phase('D', 2, '穿越管制區', [-9,-46.2], [
      { type: 'trooper', x: -12, z: -43.6, yaw: Math.PI / 2, patrol: [[-12,-43.6],[-6.5,-43.6]] },
      { type: 'trooper', x: -18, z: -45, yaw: -Math.PI / 2, patrol: [[-18, -45], [-24, -36], [-12, -40]] },
      { type: 'officer', x: 5, z: -40, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 8, z: -46, yaw: -Math.PI / 2, post: true },
      { type: 'trooper', x: 12, z: -38, yaw: -Math.PI / 2 },
      { type: 'sniper', x: 33.5, z: -42.5, y: 2.62, yaw: -Math.PI / 2, post: true },
      { type: 'drone', x: -5, z: -41, y: 7 },
      { type: 'trooper', x: -7, z: -44.4, yaw: Math.PI / 2 },
      { type: 'trooper', x: -27.5, z: -36, yaw: Math.PI / 2, patrol: [[-27.5,-36],[-23.5,-36]] },
    ],
    op(G=>G.journeyState.transit?'兩道感應門核准通行':'側道已開通', G => {
      switch(G.journeyState.breach) {
        case 'factory':return [
          go('踩下黃色開關升起吊架，或先接回北門電源',[-29,-55.5],[[-33.3,-54]],{r:.84,event:'hoist',checkpoint:true,
            spur:{id:'rewire',label:'接回北門電源，免去手動開門',after:'北門復電，踩下黃色開關升起吊架',at:[-31,-49.8]},
            say:[ME,'吊架能動了。走下方的黃色通道，我去接主電源。']}),
          use('接通工廠的備用饋線',[-15,-57.9],'factory',[[-25,-55.1],[-21,-55.25],[-16,-54]]),
          go('走東側出口',[-8.6,-46.2],[[-8.5,-54],[-8.5,-49]]),
        ];
        case 'arcade':return [
          go('跟著避難標示穿過生鮮賣場',[-33,-19.1],[[-33,-29],[-33,-23.5]],{r:1.32,checkpoint:true,
            say:['店長','我在後面的冷藏室！先拉開門，我能把路上的車擋升起來。']}),
          go('穿越結帳區，或先救冷藏室裡的店長',[-25,-18.9],[[-32.65,-19.1]],{r:1.35,checkpoint:true,
            spur:{id:'cashier',label:'開啟冷藏室，救出店長',after:'路障已升起，穿越結帳區前往東門',at:[-32.6,-11.75]}}),
          use('降下商場隔門',[-16.1,-27.6],'arcade',[[-20,-19],[-16.3,-20.5]]),
        ];
        default:return [go('沿白線直行，越過檢查線',[-8.5,-41.4],[],{auto:({player,journeyState:s})=>s.crossed||player.pos.x>-12})];
      }
    }), {stealth:{reinforce:[{type:'trooper',x:19,z:-39,yaw:-1.5}],lines:[[EN,'路口異常！從東邊派人過去。']]}}),
  phase('D1', 2, '讓商店街恢復通訊', [-5.4,-38.3], [
      { type: 'drone', x: 16, z: -41, y: 8, alert: true },
      { type: 'trooper', x: 21, z: -39.5, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 25, z: -45, yaw: -Math.PI / 2, alert: true },
    ],
    op('北區重新上線', G=> {
      const s=G.journeyState;
      if(s.breach==='vehicle'&&s.transit)return [go('用車輛通行訊號接入北區',[-10,-38.3],[],{say:[OP,'兩道綠燈，車號已經登記。繞過崗亭直接進北門。']})];
      if(s.breach==='arcade')return [go('向南返回商店通廊',[-16.3,-32.5],[[-17,-30]],{r:1})];
      if(s.breach==='factory')return [go('找出北區的訊號',[-10,-37.4],[[-10,-41.5]])];
      return [use('關閉控制台或擊破標示的干擾器',[-4.6,-37.7],'jam',[],{alternate:'jam1'})];
    })),
  phase('D2', 2, '打開北區入口', [12,-41.2], [
      { type: 'trooper', x: 20, z: -33.9, y: 5.2, yaw: Math.PI, post: true },
      { type: 'trooper', x: 31, z: -33.9, y: 5.2, yaw: Math.PI, post: true },
      { type: 'officer', x: 22, z: -41, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 16, z: -37.1, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 27, z: -44, yaw: -Math.PI / 2, patrol: [[27, -44], [20, -45], [30, -40]] },
      { type: 'drone', x: 18, z: -40, y: 7 },
      { type: 'trooper', x: 24, z: -45.5, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 26, z: -33.9, y: 5.2, yaw: Math.PI, post: true },
      {type:'trooper',x:81,z:-46.2,yaw:-Math.PI/2,patrol:[[81,-46.2],[71,-46.2],[71,-42.3],[81,-42.3]]},
      {type:'officer',x:102,z:-51.8,yaw:-Math.PI/2,patrol:[[102,-51.8],[99,-51.8],[99,-45.9],[104,-45.9]]},
    ],
    op('北區通道已恢復', G => {
      const booth=()=>[use('進入崗亭切換道岔',[12,-44.4],'booth',[[-1,-39.6],[.5,-42.4],[4.5,-42.4],[7,-40.5],[12,-41.3]])];
      switch(G.journeyState.breach) {
        case 'arcade':return [go('走商場東南門，沿騎樓進入北區',[-10.85,-35.6],[[-16.6,-38.7],[-10.65,-38.7]])];
        case 'vehicle':if(G.journeyState.transit)return [go('通行訊號已確認，靠近北門',[-10,-35.2])];
          return booth();
        case 'factory':return G.journeyState.rewire?[go('電力已恢復，靠近北門',[-10,-35.1])]:[use('用備用電源拉起北門',[-10.8,-35.1],'bypass')];
        default:return booth();
      }
    })),
  phase('D3', 2, '從東側接駁庫取回救護車', [51,-40], [
      { type: 'trooper', x: -40, z: -44.5, yaw: Math.PI / 2, alert: true },
      { type: 'trooper', x: -38.5, z: -38.5, yaw: Math.PI / 2, alert: true },
      { type: 'officer', x: -33, z: -41, yaw: Math.PI / 2, alert: true },
      { type: 'trooper', x: -9, z: -51, yaw: 0, alert: true },
      { type: 'drone', x: -28, z: -41, y: 8, alert: true },
      { type: 'trooper', x: -35, z: -45.5, yaw: Math.PI / 2 },
    ],
    op('接駁庫已解封・返回北區', G=>{
      const s=G.journeyState, pass=s.rewire||s.cashier||s.transit;
      const fromWest=['factory','arcade'].includes(s.breach)||s.transit;
      return [
        go('東側還有救護車，從貨櫃後巷進入接駁庫',fromWest?[-4,-39.5]:[13,-41.15],
          fromWest?[[-10.25,-38.85]]:[[12,-41.3]],{say:[OP,'北門開了，救護車卻被扣在東側車庫。沒有它，山上的人下不來。']}),
        go('沿貨櫃南側越過崗亭，從街尾穿出',[51,-40],
          [...(fromWest?[[-1,-39.6],[.5,-42.4],[4.5,-42.4],[7,-40.5],[12,-41.3]]:[]),
            [15.7,-41.37],[16,-46.42],[22,-46.52],[27.65,-46.39],[27.65,-41.2],[29,-39.75],[35,-39.75],[42,-40]],{checkpoint:true}),
        ...(s.trainRescue?[go('電車乘客已鬆開制動，沿綠燈直達車庫',[74,-44],[[56,-43.5],[64,-44.2]],{say:['電車司機','剛才你讓我們上了車。這一趟，換我來給你帶路。']})]:[
          go('走南側樓梯，登上接駁庫檢修橋',[76,-56,3.6],[[51,-51],[61,-56],[66,-56],[73,-56,3.6]],{checkpoint:true,r:1.12}),
          use('鬆開拖車制動，放下東端連橋',[85,-56,3.6],'releaseTow',[[80,-56,3.6]],{checkpoint:true}),
        ]),
        ...(pass?[go(s.cashier?'店長已打開員工通道':s.transit?'車號核准，從快線通過':'工廠供電，沿綠燈穿過側門',[95,-44],
          s.trainRescue?[[84,-44]]:[[94,-56,3.6],[96,-55,3.6],[96,-48],[96,-44]],{checkpoint:true})]:[
          use('開啟三號車庫，讓救護車出發',[102,-49],'depotDoor',s.trainRescue?[[85,-44],[96,-44],[99,-49]]:[[94,-56,3.6],[96,-55,3.6],[96,-48],[99,-49]],{checkpoint:true}),
        ]),
        use('搭車，或先在南側車台向北野發出預警',[97,-37.2],'dispatch',[[96,-42.3],[96,-39]],
          {spur:{id:'hillWarning',label:'向北野發出避難預警',after:'接應員已避難，搭車離開',at:[91.2,-46.2]}}),
      ];
    }),
    { after:'D2',mark:V(-10,-27),next:'進入北區',lines:[[EN,'封鎖線失守！巡邏隊回到商店街。']] }),

  // 03  前往實際北野街區查訪接應站，醫院從挑高大廳沿西側樓梯上至二樓。
  phase('H1', 3, '追查隼的轉院紀錄', [-10.8,-11], [
      { type: 'trooper', x: -19, z: -5.5, yaw: Math.PI / 2 },
      { type: 'trooper', x: -25, z: -2, yaw: Math.PI / 2 },
      { type: 'trooper', x: -23, z: 5.3, y: 3.6, yaw: Math.PI, post: true },
      { type: 'trooper', x: -31.9, z: 3, yaw: Math.PI / 2, patrol: [[-31.9, 3], [-26, -3], [-35, -2]] },
      { type: 'officer', x: -40, z: -1, yaw: Math.PI / 2 },
      { type: 'trooper', x: -46, z: 3, yaw: Math.PI / 2 },
      { type: 'drone', x: -28, z: -2, y: 7 },
      { type: 'trooper', x: -28, z: -4, yaw: Math.PI / 2 },
      { type: 'trooper', x: -42, z: 1, yaw: Math.PI / 2, patrol: [[-42, 1], [-38, 1]] },
    ],
    op('北野聯絡完成・趕往市立醫院', G=>{
      const K=G.map.kitano,walk=uphill(G.map),route=K.routes.kazamidori.map(toGuide);
      const s=G.journeyState;
      const steps=[];
      if(!s.kitano)steps.push(use('搭乘北野接駁車',[-11,-9.25],'depart',[[-11.3,-21],[-11.3,-16],[-12,-14],[-12,-10.7]]));
      // 舊版已簽收的檢查點仍可直接搭車。新行程的每一段都以現場事件保存。
      const legacy=s.clinic&&!s.mountainRun;
      const moegi=K.routes.moegi.map(toGuide),lane=K.routes.villa_8.map(toGuide).slice(-3);
      if(!s.returned&&!legacy&&!s.moegi)steps.push(
        use('進入萌黃館前庭，讓停電的醫療聯絡站復電',moegi.at(-1),'moegi',moegi.slice(0,-1),{say:['救護員','這裡只收到擔架，沒見到隼。風見雞館前的交接桌上有簽收單。']}));
      if(!s.clinic)steps.push(
        use('到風見雞館前核對簽收單',route.at(-1),'clinic',[moegi[2],moegi[1],...route.slice(2,-1)],{r:1.85,say:[ME,'白鷺，簽收單是空的。車根本沒上山。']}));
      if(!s.returned&&!legacy){
        if(!s.hillPost)steps.push(go('穿過廣場，到山腰確認接應隊去向',walk[5],[route.at(-2),walk[2],...walk.slice(3,5)],{
          event:'hillPost',say:['救護員',s.hillWarning?'收到你的預警，接應員都上車了。往山頂走，我們在路邊等你。':'山上的接應員還在洋館避難！順著路燈上山，找白色急救棚。']}));
        if(!s.hillWarning&&!s.hillNurse)steps.push(use('進入坡頂洋館支巷，為接應員接通調度台',lane.at(-1),'hillNurse',[walk[6],...lane.slice(0,-1)],{say:['接應員','終於收到派車訊號了。我把隼的掛號號碼傳回醫院，接下來走主街！']}));
        steps.push(use('上山搭車，或先到左側巷底傳回備份病歷',walk[8],'return',
          [...(s.hillWarning?[walk[6]]:[lane[1],lane[0]]),walk[7]],{r:3,spur:{id:'archiveLine',label:'傳送備份病歷，從大廳直接上樓',after:'病歷已傳回醫院，搭車下山',at:K.routes.villa_9.map(toGuide).at(-1)}}));
      }else if(!s.returned)steps.push(use('在山上臨時站搭車回急診街',walk[5],'return',[route.at(-2),walk[2],...walk.slice(3,5)],{r:3}));
      steps.push(go('沿著騎樓前往醫院',[-29,-2],[[-15,-1],[-21,-1]]));
      return steps;
    })),
  phase('H3', 3, '避開急診門口的油桶', [-52,3.6], [
      { type: 'trooper', x: -55.1, z: 4.9, yaw: Math.PI, post: true },
      { type: 'trooper', x: -50.3, z: 4.6, yaw: Math.PI, post: true },
      { type: 'trooper', x: -52.4, z: 2.6, yaw: Math.PI, post: true },
      { type: 'officer', x: -52, z: 5.2, y: 4.2, yaw: Math.PI, post: true },
      { type: 'drone', x: -47, z: 0, y: 7 },
      { type: 'trooper', x: -47, z: -2.5, yaw: Math.PI / 2 },
    ],
    op('找到急診入口',[go('從雨棚西邊穿過',[-52,4.3],[[-34,-3.4],[-39.2,-3.45],[-41,.36],[-46,.4],[-54.3,-.5],[-54.3,3.8]])])),
  phase('H2', 3, '上二樓找轉院紀錄', [-55,16.8,4.3], [
      { type: 'trooper', x: -50.5, z: 16.4, yaw: Math.PI, post: true },
      { type: 'trooper', x: -56, z: 10, yaw: Math.PI },
      { type: 'officer', x: -47.5, z: 13.4, yaw: Math.PI },
      { type: 'trooper', x: -57.5, z: 15, yaw: Math.PI * 0.8 },
      { type: 'trooper', x: -54, z: 12, yaw: Math.PI },
    ],
    op('抵達二樓病歷室',G=>[
      ...(G.journeyState.archiveLine?[]:[
        use('進入一樓東側病歷庫，接通床位終端',[-38.3,11.4],'wardLine',[[-52,8.5],[-52,10.7],[-47,10.7],[-44,10.7],[-40,11.3]],{checkpoint:true,say:[ME,'他們把隼的名字刪了。這個床號卻還在送藥。']}),
      ]),
      go(G.journeyState.archiveLine?'備份已送達，走西梯直上二樓':'穿過掛號櫃台，沿西梯上樓',[-55,16.8,4.3],
        [...(G.journeyState.archiveLine?[[-52,8.5]]:[[-43,10.83],[-47.6,10.8],[-51,10.8]]),[-53,11.8],[-58.2,11.8],[-58.2,16.8,4.3]]),
    ]),
    {lines:[[OP,'轉送名單在急診樓上。你從西梯上去，能看到北棟。']]}),
  phase('I0', 3, '找出沒有轉院的人', [-45.7,9.5,4.3], [
      { type: 'trooper', x: -41, z: 12.8, yaw: 0 },
      { type: 'trooper', x: -38.4, z: 8.8, yaw: Math.PI / 2 },
      { type: 'trooper', x: -39.8, z: 16.2, yaw: 0.3 },
      { type: 'trooper', x: -40.5, z: 10.8, yaw: Math.PI / 2 },
    ],
    op('北棟・東側病床',[
      use('重播交班紀錄',[-45.7,9.5,4.3],'record',[[-51,16.6,4.3],[-46.6,16.6,4.3]],{say:[ME,'病人穿著駕駛服。沒有簽收，床位也沒取消。']}),
    ]), {done:[[OP,'隼一直在北棟。病房的緊急門開了，快下樓。']]}),
  phase('I1', 3, '從二樓返回北棟病房', [-43,23.5], [
      { type: 'trooper', x: -44, z: 27, yaw: Math.PI },
      { type: 'trooper', x: -52, z: 30, yaw: Math.PI },
      { type: 'officer', x: -40, z: 24, yaw: Math.PI },
      { type: 'trooper', x: -57.5, z: 24, yaw: Math.PI / 2 },
      { type: 'trooper', x: -38.5, z: 29.5, yaw: -Math.PI / 2, post: true },
      { type: 'trooper', x: -48, z: 26, yaw: Math.PI },
      {perimeter:true,type:'trooper',x:-8,z:22,yaw:Math.PI},
      {perimeter:true,type:'officer',x:-10,z:45,yaw:Math.PI},
      {perimeter:true,type:'trooper',x:-27,z:47,yaw:Math.PI},
      {perimeter:true,type:'drone',x:-18,z:43,y:12},
    ],
    op('最後一張病床',[
      go('下到北棟，找仍在閃爍的呼叫燈',[-49,28.2],[[-46,14.6,4.3],[-47,16.7,4.3],[-47,21.5,4.3],[-47,29.1]],{checkpoint:true}),
      use('在護理站接聽病床呼叫',[-50,24],'nurseCall',[[-51.9,27.9],[-52.6,24]],{checkpoint:true,say:['隼（錄音）','別開大燈，窗外都是他們的人。沿著床頭燈，最後一床。']}),
      go('沿床頭燈前進，或關閉後院警報',[-43,23.5],[[-52.6,24],[-52,28.93],[-42.3,29.1],[-42.3,25.6]],{spur:{id:'silentExit',label:'切斷後院警報，讓外圍部隊留在原地',after:'後院靜默，沿燈光前往最後一床',at:[-56,28.8]}}),
    ])),
  phase('KEY', 3, '拿起隼的啟動金鑰', [-38.5,31], [], null, {
    route: [[-42,23.5],[-41.8,28.5]], pickup:{at:'key',text:'按 E　拿起啟動金鑰'},
    lines:[[ME,'……人不在。床單還有溫度。']],
    done:[[HAYA,'零號，上次試飛，只有你敢叫我停機。'],[HAYA,'蒼焰的啟動金鑰交給你。備援授權卡留在港務醫療站。'],[HAYA,'還有人走不了，就先把人送出去。至於我……別回頭。']],
  }),
  phase('I2', 3, '擺脫追兵，撤往醫院後院', [-33,28], [
      { type: 'trooper', x: -48, z: 12, yaw: 0, alert: true },
      { type: 'trooper', x: -51, z: 9, yaw: 0, alert: true },
      { type: 'heavy', x: -46, z: 15, yaw: 0, alert: true },
      { type: 'officer', x: -54, z: 11, yaw: 0, alert: true },
      { type: 'trooper', x: -57, z: 8, yaw: 0, alert: true },
    ],
    op(G=>G.journeyState.ambulance?'救護車已經出發・車隊將掩護你上橋':'從西梯脫離封鎖', [
      go('封鎖部隊抵達，從東側出口撤離',[-17.1,28.8],[[-38,28],[-33,28],[-25,29]],{event:'lockdown'}),
      go('從救護車東側下到地下停車場',[-10,39.3,-4.2],[[-16.4,25.26],[-10,25.4],[-10,30.7],[-10,38,-4.2]],{r:1.12,checkpoint:true}),
      go('選路・沿南車道直走，或靠近北側救護車接應',[-21,39.3,-4.2],[[-14,38.26,-4.2]],{rescue:true}),
      go('穿過車庫，從西梯上橋',[-27,29.4],[[-26.9,39.3,-4.2],[-27,38,-4.2],[-27,31]],{r:1}),
    ]),{
      after:'KEY', mark:V(-22,28), next:'離開北區', lines:[[EN,'封閉急診街，搜索整棟醫院。']],
    }),

  // 04  上橋前救護車已在路上。橋面斷裂會封住一條車道，保留另一側和下橋通路。
  phase('J1', 4, '登上高架，追上救護車隊', [-30.75,41,6], [
      { type: 'trooper', x: -15.3, z: 47.8, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -9, z: 42.2, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: -3, z: 48.7, y: 6, yaw: -Math.PI / 2, patrol: [[-3, 48.7], [-10, 45], [2, 44]] },
      { type: 'heavy', x: -6, z: 44.6, y: 6, yaw: -Math.PI / 2 },
      { type: 'officer', x: 1, z: 45.5, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 4, z: 48.5, y: 6, yaw: -Math.PI / 2 },
      { type: 'sniper', x: -24, z: 62.7, y: 16, yaw: Math.PI, post: true },
      { type: 'drone', x: -16, z: 45, y: 12 },
      { type: 'drone', x: -4, z: 43, y: 11 },
      { type: 'trooper', x: -12, z: 43.3, y: 6, yaw: -Math.PI / 2 },
      { type: 'trooper', x: 0, z: 48, y: 6, yaw: -Math.PI / 2 },
    ],
    op('找到橋上的救援班',[
      go('由逃生梯上橋',[-30.75,41,6],[[-30.75,30]],{event:'convoy',checkpoint:true,
        say:['救護隊','西側的救護員被鎖在護欄邊了。能把隔離門打開嗎？']}),
      use('打開護欄讓救援班撤到西梯',[-33.2,46.6,6],'stretcher',[[-32.6,44,6]],{r:1.3}),
    ])),
  phase('J3', 4, '替車隊開通出口', [-19.5,41.3,6], [
      { type: 'drone', x: -6, z: 45, y: 10 },
      { type: 'drone', x: -11, z: 47.5, y: 11 },
    ],
    op('車隊開始移動',[use('扳開分流閘或擊破高處的干擾器',[-19.5,41.3,6],'split',[[-27,46.1,6],[-21.35,46.2,6],[-21.3,43.2,6]],{alternate:'jamC',
      spur:{id:'beacon',at:[-29.2,48.2,6],label:'接上救護車隊的備用燈，引開獵犬',after:'車隊正在引開獵犬，打開分流閘'}})],'convoyRoute'),
    {done:[[OP,'……是我，零號。他們打碎了電台。車隊已經過橋！']]}),
  phase('J4', 4, '橋面斷裂！從南側車道撤離', [1,38.6,5.4], [
      { type: 'trooper', x: 4.5, z: 15.2, yaw: 0, alert: true },
      { type: 'trooper', x: -1.2, z: 18.5, yaw: 0, alert: true },
    ],
    op('通過斷橋',[go('沿紅燈下匝道',[1,36.3,4.4],rampExit)]),{
      after:'J3',lines:[[EN,'獵犬機已進入高架路。']],
    }),
  phase('J2', 4, '從匝道下到倉庫', [2,25], [
      { type: 'trooper', x: 1, z: 15.7, yaw: 0, alert: true },
      { type: 'trooper', x: 4.5, z: 20.5, yaw: 0, alert: true },
      { type: 'officer', x: -1.4, z: 16.6, yaw: 0, alert: true },
      { type: 'trooper', x: 10, z: 16.5, yaw: -Math.PI / 2, alert: true },
      { type: 'heavy', x: 12, z: 17.5, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 5.5, z: 17.5, yaw: 0 },
      { type: 'trooper', x: 5, z: 21, yaw: 0 },
    ],
    op('離開高架道路',[
      go('離開匝道，進入橋下卸貨棚',[1.5,24],[[1.5,26]],{r:1.15,event:'canopy',
        say:[ME,'倉庫裡還有工人。把貨倉側門拉起來，他就能從橋下撤走。']}),
      use('從卸貨棚解除貨倉絞盤的煞車',[-.82,21.65],'storeGate',[],{checkpoint:true,r:1.36}),
      go('從貨車前方穿過，進入倉庫',[4,16.6],[[.5,21.55],[3.95,21.55]]),
    ])),
  phase('E0', 4, '擺脫追蹤，開通吊運線', [16.5,16.5], [
      { type: 'trooper', x: 40, z: 15.4, yaw: Math.PI / 2 },
      { type: 'trooper', x: 15.6, z: -4, yaw: Math.PI, patrol: [[15.6, -4], [15.6, -20]] },
      { type: 'trooper', x: 44, z: -22, yaw: Math.PI / 2 },
    ],
    op('已穿過吊運線',[
      go('從貨倉東門出發',[16.5,16.5],[[6.3,16.5],[10,16.5]],{checkpoint:true}),
      go('沿西側貨櫃掩護前進',[26,-8.7],[[17.4,12],[18.35,5],[18.44,-.88],[25.9,-1.4]],{r:1.9,say:[ME,'感應板還有電。我能借獵犬的衝擊把貨櫃吊起來！']}),
      use('引紅圈到黃環，或手動起吊',[26,-10.45],'diversion',[],{use:1.12,r:1.68}),
      go('從升起的貨櫃下方穿過',[35,-9.92],[[29.72,-10.9],[33.6,-10.9]],{checkpoint:true}),
      go('穿過鐵網缺口，從外圍登上裝卸棧橋',[59.4,-9.1,4.6],[[43,-9.9],[49,-9.1],[57.8,-9.1,4.6]],{checkpoint:true,r:1.12,
        say:[OP,'橋還吊著。北側的控制室能放橋，想避開獵犬就先關掉轉播台。']}),
      use('前往棧橋北端，放下跨線橋',[59.2,12.9,4.6],'span',[[59.3,1.5,4.6],[59.3,7.8,4.6]],{checkpoint:true,r:1.3,
        spur:{id:'relayOff',at:[59.8,-4.85,4.6],label:'切斷轉播台，讓獵犬失去追蹤',after:'追蹤中斷，去北端放下跨線橋'}}),
      go('跨越圍欄，沿西梯下到基地入口',[35.5,3.1],[[59.2,16.4,4.6],[43.25,16.4,4.6],[43.25,14.6,4.6],[43.25,7.76],[41.5,7.76],[41.5,3.1]]),
    ]),
    {stealth:{quietIf:'relayOff',reinforce:[{type:'drone',x:43,z:-17,y:7}],lines:[[EN,'貨場有動靜！']]} }),
  phase('E', 4, '趕在獵犬機之前打開基地大門', [28,18.5], [
      { type: 'trooper', x: 24, z: -10, yaw: Math.PI },
      { type: 'trooper', x: 36, z: -12, yaw: Math.PI, patrol: [[36, -12], [36, 0], [44, -8]] },
      { type: 'heavy', x: 30, z: 4, yaw: Math.PI },
      { type: 'trooper', x: 18, z: 12, yaw: Math.PI },
      { type: 'trooper', x: 42, z: 10, yaw: Math.PI },
      { type: 'officer', x: 27.5, z: 16, yaw: Math.PI },
      { type: 'drone', x: 30, z: -4, y: 7 },
      { type: 'drone', x: 20, z: 6, y: 6 },
      { type: 'trooper', x: 34, z: -2, yaw: Math.PI },
      { type: 'trooper', x: 20, z: -9, yaw: Math.PI, patrol: [[20, -9], [20, -12]] },
    ],
    op('第七機庫的引道已開', G=>G.journeyState.convoyRoute==='manual'
      ? [go('救護隊從裡面接應，穿越大門',[28,19.7],[[35.2,9.8],[32.1,10.5],[32.1,14.5],[34.65,14.58],[34.65,19]],{event:'gate'})]
      : [use('在貨場手動解鎖大門',[18.3,7.8],'gate',[[34.1,3.1],[26,2.1],[18.42,1.68]]),go('從北側入口接近基地',[28,19.7],[[17.2,17.5],[21,18.5]])]),
    { mark:V(28,23),next:'進入基地大門' }),

  // 05  保險絲與電箱沿用實體道具。開機作業由載人升降台及懸空天橋接替。
  phase('F', 5, '潛入機庫地面設施', [32,39], [
      { type: 'trooper', x: 23, z: 33, yaw: Math.PI },
      { type: 'trooper', x: 40, z: 33.5, yaw: Math.PI },
      { type: 'officer', x: 39, z: 44, yaw: -Math.PI / 2 * -1 },
      { type: 'trooper', x: 25, z: 40, yaw: Math.PI / 2 },
      { type: 'heavy', x: 32, z: 49, yaw: Math.PI },
      { type: 'trooper', x: 24, z: 48, yaw: Math.PI / 2 },
      { type: 'trooper', x: 30, z: 34, yaw: Math.PI },
      { type: 'trooper', x: 43, z: 48, yaw: Math.PI },
    ],
    op('維修區隔門已開',[
      go('從入口大廳進入中央走廊，或先接應維修員',[32,39],[[28,28.5],[28,33],[32,34]],{checkpoint:true,r:1.2,
        spur:{id:'engineer',at:[24.6,33.36],label:'放出受困的維修員，請他協助復電',after:'維修員前往控制台，從中央走廊進入營房'}}),
      use('在營房解除控制室的緊急封鎖',[25.1,40],'barracks',[[32,40],[29.35,40]],{checkpoint:true,
        say:[ME,'控制室解鎖了。隼說過，舊式熔絲還放在東邊那張工作桌上。']}),
      go('沿原來的排線進入東側控制室',[36.6,43],[[29.4,40],[32,40],[32,43],[34.5,43]],{r:1}),
    ]),
    {route:[[28,19],[28,29],[28,33],[32,34]]}),
  phase('F2', 5, '取回備用保險絲', [37.9,43.8], [
      { type: 'trooper', x: 32, z: 55.5, yaw: Math.PI, patrol: [[32, 50.5], [32, 37.5]] },
      { type: 'officer', x: 31.2, z: 57.2, yaw: Math.PI, patrol: [[32, 44], [36, 43], [40.5, 41.5], [40.5, 49.5], [40.5, 41.5], [36, 43], [32, 44], [32, 50.5]] },
      { type: 'trooper', x: 32.8, z: 56.8, yaw: Math.PI, patrol: [[32, 47], [28.2, 47], [28.2, 45], [22.5, 45], [28.2, 45], [28.2, 47], [32, 47], [32, 40], [26.5, 40], [32, 40], [32, 50.5]] },
      { type: 'trooper', x: 32, z: 53.5, yaw: Math.PI, patrol: [[32, 53.5], [32, 48.5]] },
    ],
    op('維修箱已開啟',[]),{
      route:[[32,43],[35,43],[36.9,43.2]],pickups:[{id:'fuse',text:'按 E　取出保險絲',lines:[[ME,'這種型號……是我去年換的。']]}],itemName:'備用零件',
      stealth:{reinforce:[{type:'trooper',x:32,z:54,yaw:Math.PI}],lines:[[EN,'控制室有動靜！']]},
    }),
  phase('G1', 5, '切斷兩座拖吊發電機', [32,56], [
      { type: 'trooper', x: 26, z: 70, yaw: Math.PI },
      { type: 'trooper', x: 40, z: 72, yaw: Math.PI },
      { type: 'trooper', x: 54, z: 76, yaw: Math.PI },
      { type: 'officer', x: 40, z: 84, yaw: Math.PI },
      { type: 'trooper', x: 22, z: 86, yaw: Math.PI },
      { type: 'sniper', x: 11.5, z: 96, y: 7, yaw: Math.PI * 0.75, post: true },
      { type: 'drone', x: 30, z: 80, y: 9 },
      { type: 'drone', x: 50, z: 80, y: 10 },
      { type: 'trooper', x: 32, z: 66, yaw: Math.PI },
      { type: 'trooper', x: 50, z: 82, yaw: Math.PI, patrol: [[50, 82], [54, 82]] },
    ],
    op('拖吊機停止', [
      go('穿過氣密門，找到蒼焰',[32,56],[[35,43],[32,43],[32,50]],{r:2.8,event:'reveal',checkpoint:true}),
      go('從南廊移動到東側牽引站',[57.5,62.4],[[44,56.5],[57.5,56.5]],{r:1.2,
        say:[ME,'拖車還在往外拉。趁絞盤停下來，把煞車爪扣回去。']}),
      use('鎖住絞盤，切斷兩座拖吊發電機',[58.3,70.5],'pawl',[[57.5,68.4]],{r:1.25}),
    ]),{
      alarm:true,targets:['tow1','tow2'],tgName:'拖吊機供電',
      lines:[[EN,'牽引索固定完畢。準備拖離。'],[ME,'我認得那個聲音。絞盤在東門！']],
      done:[[OP,'蒼焰停住了。地板下還有兩套牽引裝置。先把蒼焰解開。']],
    }),
  phase('G3', 5, '重啟地下檢修層的電力', [30,58], [
      {type:'trooper',x:31,z:85,y:-6,yaw:Math.PI/2,patrol:[[31,85],[31,74]]},
      {type:'officer',x:46,z:73,y:-6,yaw:0,patrol:[[46,73],[53,73]]},
      {type:'trooper',x:57,z:94,y:-6,yaw:-Math.PI/2,patrol:[[57,94],[57,80]]},
      {type:'trooper',x:23,z:91,y:-6,yaw:Math.PI/2,patrol:[[23,91],[29,91]]},
      { type: 'sniper', x: 68.5, z: 99, y: 7, yaw: -Math.PI / 2, post: true },
      { type: 'officer', x: 27, z: 110.5, y: 12.4, yaw: -Math.PI * 0.75, post: true },
      { type: 'trooper', x: 25, z: 110.4, y: 7, yaw: -Math.PI / 2, post: true },
      { type: 'trooper', x: 21, z: 110.6, y: 12.4, yaw: -Math.PI * 0.8, post: true },
      { type: 'drone', x: 34, z: 86, y: 10 },
      { type: 'trooper', x: 32, z: 110.4, y: 7, yaw: Math.PI, post: true },
    ],
    op('機庫供電恢復',G=>[
      go('下到第七機庫的檢修層',[30,71,-6],[[57.5,66],[57.5,56.5],[32,56],[30,57.7],[30,59],[30,69,-6]],{checkpoint:true,r:1.12,say:[ME,'絞盤停了，煞車還咬著。得先把左右兩邊的牽引軸分開。']}),
      use('鬆開東側牽引軸',[50,95.4,-6],'east',[[30,74,-6],[39,74,-6],[50,74,-6],[50,90,-6]],{use:1.06,checkpoint:true,say:[OP,'東邊的纜線鬆了。零號，回程走亮起來的北門！']}),
      // 舊版第三個檢查點已經切到西側母線，沿用當時的步驟順序。
      ...(G.journeyState.west&&!G.journeyState.vent?[]:G.journeyState.engineer?[
        go('維修員已打開洩壓閥，從北門切至西側',[32,92,-6],[[50,92,-6],[36.65,92,-6]],{event:'vent',checkpoint:true,r:1.25,
          say:['維修員','壓力降下來了，去西邊。我先把胸口的鎖打開。']}),
      ]:[
        use('轉開東牆冷卻閥，讓舊管路洩壓',[60.8,88,-6],'vent',[[57.5,95,-6],[60.8,95,-6]],{checkpoint:true,r:1.23}),
        go('循蒸氣管回到北門，穿過隔牆',[32,92,-6],[[60.8,92,-6],[50,92,-6],[36.65,92,-6]],{r:1.33}),
      ]),
      use('切換西側母線',[19,91.95,-6],'west',[],{checkpoint:true,use:.8}),
      go('沿西牆檢修道，接近變壓器',[15.2,81.5,-6],[[15.2,91.9,-6]],{r:1.14}),
      use('使西側斷路器復歸，接通升降台動力',[15.2,72,-6],'feed',[],{checkpoint:true}),
      go('從西側樓梯回到機庫',[17.6,57.7],[[17.6,72,-6],[17.6,70,-6],[17.6,69,-6],[17.6,59]],{r:1.05}),
      go('上西側維修架，裝回保險絲',[11.3,76,7],[[15.68,57.5],[15.68,68],...viaWest],{r:1.6}),
    ]),{
      route:viaWest,pickups:[{id:'panel1',text:'按 E　接通主電源',lines:[[ME,'主開關接上了。']]}],itemName:'主開關',
    }),
  phase('G4', 5, '搭乘維修升降台', [16.5,85,7], [
      { type: 'trooper', x: 73, z: 66, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 73, z: 71, yaw: -Math.PI / 2, alert: true },
      { type: 'drone', x: 72, z: 68, y: 9, alert: true },
    ],
    op('抵達胸甲高度',G=>[
      ...(G.journeyState.engineer?[]:[
        use('沿貓道前往二號配電箱，解除胸甲聯鎖',[11.55,100.45,7],'coupler',[[11.5,85,7],[11.5,96,7]],{r:1.26,checkpoint:true}),
      ]),
      use('啟動升降台',[16.5,85,7],'lift',[[11.5,85,7],[13.7,85,7]],{r:.9,use:.35}),
      go('升降台上行，留在平台上',[16.5,85,12.4],[],{auto:G=>G.map.journey.docked}),
    ]), {after:'G3', lines:[[DOG,'關閉啟動通道。那個修理工不能離開這裡。']]}),
  phase('G2', 5, '穿過懸空廊橋，登上蒼焰', [40,96,12.4], [
      { type: 'heavy', x: 80, z: 64, yaw: -Math.PI / 2, alert: true },
      { type: 'heavy', x: 82, z: 72, yaw: -Math.PI / 2, alert: true },
      { type: 'officer', x: 86, z: 68, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 78, z: 60, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 78, z: 76, yaw: -Math.PI / 2, alert: true },
      { type: 'trooper', x: 90, z: 70, yaw: -Math.PI / 2, alert: true },
    ],
    op('艙門已解鎖', () => [go('沿著燈帶穿過維修橋',[40,96,12.4],[[18.6,85,12.4],[40,85,12.4],[40,94,12.4]],{r:1.6,fallback:HATCH_ROUTE})]),{
      after:'G4', done:[[OP,'零號，插上金鑰。換你把它帶出去了。']],
    }),
];

// 最後一段：從機庫地面爬到胸口平台（兩段樓梯＋走道），終點是駕駛艙前面
export const HATCH_ROUTE = [[14, 68], [14.1, 54.28, 7], [11.3, 54.6, 7], [11.4, 94.6, 7], [14.1, 97, 7.2], [14.1, 107.5, 12.4], [14.2, 110.4, 12.4], [20, 110.5, 12.4], [31.5, 110.5, 12.4], [31.5, 98.3, 12.4], [38, 98.3, 12.4]];

// ---------------- 第 6 章：開蒼焰（mech6.js）
// 前半在基地裡打四波；第四波的黑犬打到剩四成就飛過東牆逃進市區，後半在市區追他（再四波，最後一波跟他單挑）
// waves：一波打完才來下一波；list 每一項 [種類, x, z, 高度]（沒給位置＝本篇的預設出場：前方 240～400 m 外空降）
//   機體從指定點上方 150 m 空降（高度＝落地的地面／樓頂高）；直升機從指定點、指定高度飛進來；戰機一律從遠方掠過
//   戰車只在市區出場：吸到最近的道路上，朝這一波的 go 開過去（基地周圍那九個路口不走，見 mech6.js 的 BLOCK）
//   外圍高樓的樓頂：東 x 114～128 高 28、南 z -128～-114 高 34、北 z 114～128 高 30
// 市區那幾波多了這些欄位：
//   go＝[x, z, 半徑]：上一波打完先出現目標點，玩家走進這個圈才開打；obj＝目標點旁邊的字；hint＝還在基地裡時多一行提示
//   clear＝上一波打完時的大字；talk＝目標點出現時的對白；cp＝[x, z, 朝向]：這一波大破時從這裡重來（要在 go 的圈裡）
//   repair＝目標點出現時補多少 AP（整章只有一條 AP，大破重來才會補滿）
//   boss＝這一波的 ace 是黑犬：ap＝耐久倍率；flee＝打到剩幾成就撤退（撤退中打不到、鎖不到，飛遠了就消失）
// 市區的街道（本篇城市，道路每 120 m 一條）：東牆外 x 138～222、z -102～-18 是空地；再往東南 x 254～346、z -226～-134 也是空地；
//   x 360～480、z -240～-120 和 z -360～-240 是兩座公園
export const MECH6 = {
  name: '蒼焰', en: 'IGNITION', label: 'CHAPTER 6　蒼焰',
  start: { x: 36, z: 68, yaw: Math.PI / 2, lines: [[OP, '……蒼焰，系統全綠。零號，聽得到嗎？'], [ME, '聽得到。……它真的在動。'], [OP, '東邊大門外面，獵犬軍團正在集結。'], [OP, '你不用再躲了。出去，把他們趕出基地。']] },
  restart: { x: 82, z: 66, yaw: Math.PI / 2 },
  goal: ['走出機庫', '東邊大門　LEAVE THE HANGAR'],
  waves: [
    { title: '獵犬先遣隊', sub: '敵機 ×4　直升機 ×3', music: 4, lines: [[EN, '機庫東門有動靜……那是聯邦的試驗機！', NOW], [DOG, '慌什麼。獵犬隊，把它圍起來。']],
      reinforce: [['grunt', 96, 28]],
      list: [['grunt', 96, 28], ['grunt', 100, -40], ['grunt', 121, 10, 28], ['heli', 105, -90, 45], ['heli', 30, -70, 45], ['heli', 90, 100, 55]] },
    // 走過的市場與封鎖線仍在場內。以機體高度折返，讓居民從地下通道撤走。
    { go: [-80, -46, 32], cp: [-80, -46, Math.PI], obj: '返回市場，接應受困住戶', hint: '越過屋頂，尋找修車行旁的廣場',
      talk: [[OP, '救護頻道又響了。市場地下道還有人，出口被堵住了。'], [ME, '我認得那條路。白鷺，叫他們留在地下。']],
      title: '市場上空', sub: '敵機 ×4　直升機 ×2　戰機 ×2', music: 5,
      lines: [[DOG, '修車工，還想回你的小店？', NOW], [ME, '幾個鐘頭前，我還躲在那塊招牌底下。']],
      reinforce: [['grunt', -55, -42]],
      list: [['grunt', -90, -121, 34], ['grunt', -55, -42], ['grunt', -80, -8], ['heli', -110, 30, 52], ['heli', -25, -100, 45], ['jet'], ['jet']] },
    { go: [16, -40, 37], cp: [16, -40, Math.PI / 2], obj: '接上起重機，疏通商店街',
      talk: [[OP, '最後一批人已經出來了！東側的重裝部隊在往機庫靠。'], [ME, '看見了。就在剛才那條封鎖線上。']],
      title: '重裝部隊', sub: '重裝機 ×1　敵機 ×4　直升機 ×2', music: 5, lines: [[EN, '重裝機到位，從南邊樓頂壓制！', NOW], [OP, '重裝機開火時按 F 展開防護罩，趁它收砲反擊。']],
      reinforce: [['grunt', 86, -62]],
      list: [['heavy', 60, -121, 34], ['grunt', 96, 50], ['grunt', 86, -62], ['grunt', 121, 50, 28], ['heli', 70, -105, 45], ['heli', 115, 95, 60]] },
    { title: '黑犬', sub: 'BLACK DOG　王牌機', music: 6, boss: { ap: 1.8, flee: 0.4 }, lines: [[DOG, '……夠了。我親自來。', NOW], [DOG, '零號，是吧。隼把金鑰交給了一個修理工。'], [ME, '他交給了我。這就夠了。']],
      reinforce: [['grunt', 121, 60, 28]],
      list: [['ace', 92, 10], ['grunt', 121, 60, 28], ['grunt', 121, -60, 28], ['heli', 60, -100, 45], ['heli', 110, 90, 55]] },
    // ---- 市區：飛過東牆 → 牆外的空地（戰車隊）→ 東南的空地（空襲）→ 東邊的公園（伏擊）→ 南邊的公園（黑犬）
    { go: [175, -55, 55], cp: [168, -52, Math.PI / 2], repair: 0.6, obj: '飛越東牆，接應救援機', hint: '按住上升，越過東側外牆',
      clear: ['基地奪回', 'HANGAR 7 SECURED'],
      talk: [[OP, '基地清空了。零號，黑犬往東邊逃了。'], [OP, '城裡還有他的部隊，放他回去就會再來。'], [ME, '我去追。'], [OP, '東牆二十八公尺。按住空白鍵，飛過去。']],
      title: '裝甲車隊', sub: '戰車 ×6　敵機 ×3　直升機 ×1', music: 5,
      lines: [[EN, '聯邦機越過外牆了！戰車隊，攔住它！', NOW], [OP, '大道上一整排戰車。別站在路中間。', NOW]],
      reinforce: [['grunt', 200, 60, 40]],
      list: [['tank', 310, 0], ['tank', 345, 0], ['tank', 380, 0], ['tank', 415, 0], ['tank', 240, -190], ['tank', 240, -225],
        ['grunt', 200, 60, 40], ['grunt', 161, -158, 61], ['heli', 330, -150, 60]] },
    { go: [300, -180, 48], cp: [274, -154, Math.PI * 0.75], repair: 0.35, obj: '前往消防水槽，阻止延燒',
      clear: ['車隊擊破', 'ARMOR COLUMN DOWN'],
      talk: [[OP, '車隊解決了。黑犬的訊號往東南走。'], [OP, '前面是一大片空地，東區的消防水槽就在那裡。']],
      title: '空襲', sub: '直升機 ×4　戰機 ×3　敵機 ×3', music: 5,
      lines: [[EN, '目標進入空地。空中部隊，開火！', NOW], [OP, '直升機先打，戰機繞回來再打。', NOW]],
      reinforce: [['grunt', 240, -255, 0]],
      list: [['heli', 480, -60, 70], ['heli', 480, -300, 65], ['heli', 180, -300, 72], ['heli', 300, -360, 75], ['jet'], ['jet'], ['jet'],
        ['grunt', 398, -41, 47], ['grunt', 240, -255, 0]] },
    { go: [415, -175, 48], cp: [380, -176, Math.PI / 2], repair: 0.35, obj: '接通公園的醫療站電源',
      clear: ['制空權奪回', 'AIRSPACE CLEAR'],
      talk: [[OP, '天上清乾淨了。訊號停在東邊的公園。那裡的臨時醫療站斷電了。'], [ME, '他停下來了？'], [OP, '……不太對勁。靠近的時候小心。']],
      title: '伏擊', sub: '敵機 ×4　重裝機 ×1　戰車 ×2　直升機 ×1', music: 6,
      lines: [[EN, '目標進了公園。各機，現在出來！', NOW], [OP, '是埋伏！四面都有敵機！', NOW]],
      reinforce: [['grunt', 360, -210, 0]],
      list: [['grunt', 360, -210, 0], ['grunt', 470, -150, 0], ['grunt', 430, -238, 0], ['heavy', 515, -180, 33],
        ['tank', 480, -290], ['tank', 560, -240], ['heli', 300, -250, 60]] },
    { go: [420, -290, 42], cp: [420, -258, Math.PI], repair: 0.5, obj: '與黑犬決戰',
      clear: ['伏兵擊退', 'AMBUSH REPELLED'],
      talk: [[DOG, '（公開頻道）零號，到南邊的公園來。'], [DOG, '這筆帳，就在那裡算清楚。'], [OP, '他在等你。……機體撐得住嗎？'], [ME, '撐得住。']],
      title: '黑犬', sub: 'BLACK DOG　最後一戰', music: 6, boss: { ap: 2.6 },
      lines: [[DOG, '隼的機體、隼的金鑰。你憑什麼坐在裡面？', NOW], [ME, '隼說過，它比我想的還聽話。'], [DOG, '……那就讓我看看。']],
      reinforce: [['grunt', 362, -330, 0]],
      list: [['ace', 420, -335, 0], ['grunt', 362, -330, 0], ['grunt', 478, -330, 0]] },
  ],
  // 黑犬撤退（第四波打到剩四成）：路線＝[x, z, 離地高度]，飛過東牆、往東南的公園去
  flee: { path: [[180, -45, 62], [430, -310, 58]], lines: [[DOG, '……嘖。零號，這筆帳到城裡再算。', NOW], [EN, '隊長撤退了！掩護隊長！', NOW]] },
  bossDown: [[EN, '黑犬隊長彈射脫離了！全員撤退！'], [DOG, '……零號，我記住你了。']],
  clear: ['黑犬擊退', 'BLACK DOG REPELLED'],
  end: [[OP, '……他們撤了。零號，第七機庫守住了。'], [ME, '白鷺，你的傷……'], [OP, '死不了。倒是你——'], [OP, '從今天起，你就是蒼焰的駕駛員。']],
  fin: ['鋼鐵黃昏　零　完', '接續本篇《鋼鐵黃昏》'],
  down: [[OP, '零號！……備用系統接上了，從這一波再來一次。']],   // 大破後重來時講
  keys: [['左鍵', '光束步槍'], ['右鍵按住', '掃過敵人上鎖，放開射飛彈'], ['F', '防護罩・冷卻 9 秒'], ['E', '光波砲'], ['Q', '覺醒（量表滿了才能用）'], ['Tab', '換鎖定目標'],
    ['Shift', '點一下閃避，按住衝刺'], ['T', '起飛／停止飛行'], ['空白／C・Ctrl', '上升／下降，放開定高'], ['R', '換彈匣'], ['V', '換視角（背後／駕駛艙）'], ['滾輪', '鏡頭遠近']],
  touch: [['tMsl', '飛彈'], ['tShield', '防護罩'], ['tCannon', '光波砲'], ['tOd', '覺醒'], ['tLock', '換目標']],
};

export const LINES = {
  start: [[OP,'零號，聽得到嗎？修車行還在嗎？'],[ME,'車架卡住了。後面還有一條樓梯。'],[OP,'樓上還有人！先去屋頂，看看哪邊能走。']],
  ch2: [[OP,'你面前有三條路。工廠能接通備用電源，商場能繞過檢查哨。'],[ME,'街上還有一台裝甲車。我也可以直接開過去。']],
  ch3: [[OP,'山上的臨時站有昨夜的轉院名冊。北野的接駁車停在通廊盡頭。'],[EN,'各隊注意，聯邦試驗機的駕駛員還在北區。上面要活的。']],
  ch4: [[OP, '接應隊上了高架。從逃生梯追上去。'], [EN, '找到聯邦指揮所了。突入！'], [OP, '零號，別回頭。把金鑰帶到機庫——'], [NOISE, '（槍聲、雜訊）……訊號中斷……'], [ME, '白鷺？……白鷺！']],
  ch5: [[OP, '大門後面就是第七機庫。'], [OP, '他們已經打進去了……快，零號。'], [OP, '金鑰收好。那是隼交給你的。']],
  mech: [[OP, '……停下。別動。', NOW], [OP, '圍牆外面，那是獵犬機。它的感測器掃過來了。', NOW], [OP, '……它往北走了。繼續前進。', NOW]],
  hatch: [[OP, '駕駛艙開了。金鑰插右手邊，轉到底——進去吧，零號。']],
};

// 可自由攻略的補給哨站；駐軍先存在，不列入主線的清除條件。
export const FOOT_EXTENT = 440;
export const FIELD_BOUNDS = [-106, 430, -102, 124];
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
  { id: 'FREE_Z3', name: '機庫外側哨站', supply: [82, 63], enemies: [
    { type: 'trooper', x: 76, z: 67, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 80, z: 71, yaw: Math.PI, patrol: [[80, 71], [86, 71]] },
    { type: 'officer', x: 87, z: 64, yaw: -Math.PI / 2 },
    { type: 'trooper', x: 88, z: 75, yaw: Math.PI },
  ] },
];
