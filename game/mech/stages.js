import { HILL_ROUTE } from './hillside-layout.mjs';
import { LANDING_ROUTE } from './landing-layout.mjs?v=7';

// 鋼鐵黃昏：全部關卡的資料（劇情＋路線＋任務），一關一個物件，順序＝第幾關
//   combat.js 讀這裡組出 STAGES；route（沿街推進的遭遇戰）由 encounter.js 的 parse() 解析
//
// ---- 一關的欄位
//   name／en：關名；tip：開場橫幅的小字；music：配樂 1～6（6＝最終曲）；tier：難度 1～6（combat.js 的 TIER，同時出手台數、傷害…）
//   brief：出擊前的簡報卡（幾行字）；start：開機完成後的無線電對白；end：過關後、結算前的對白
//   對白一行＝[說話的人, 內容, NOW?]：NOW＝戰鬥喊話，插隊馬上播（沒寫就排隊）
//   route：遭遇戰（沿街推進，見下面）；沒有 route 的關用 groups（舊式：在你周圍一批批空降）
//
// ---- route 的欄位（沿著固定路線推進，每到一個路口就有伏兵）
// 伏兵寫法：'種類@出現方式*數量'，用空白隔開
//   far＝一開始就停在遠處（狙擊目標）、out＝從前方街上開過來、side＝從封死的支路衝出來、drop＝從天而降到前方街上、
//   roof＝降落在前方樓頂、rise＝直升機從樓後面升起、ring＝（終點區）從四周的街上包過來
//   at＝這一區的錨點（路線第幾個頂點）；pre＝走過來就看得到的遠處目標；amb＝伏擊；amb2、amb3＝打到剩一兩台時的增援（第二、三波）
//   cp＝打到第幾區記一個檢查點；arena＝終點周圍多少公尺不封路；fin＝終點區提早多少公尺觸發；par＝評價用標準時間（秒）；over＝上一波還剩幾台就叫下一波
//   advance：逐區推進的路標名稱，依 secs 順序。每次清區後，必須駛近下一處才能接戰。
//   cp 可以是一個數字或陣列（例如 [3, 6]）：清完第幾區記檢查點
//
// ---- 每一區（secs）另外可以加：
//   go：這一區變成下一個目標時講的話；lines：開打（伏兵出現）時講的話；clear：這一區清完時講的話
//   hold：守住幾秒（期間 amb、amb2、amb3 輪流來，gap 秒或剩 over 台就叫下一波；時間到、敵人清光才算過）
//   beats：[{t: 開戰秒數, lines: 插播對白, spawn: 額外增援字串}]；boss.halfWave／lowWave 在血量轉折時叫增援，沿用在場上限與出場預警
//   boss：{ kind: 'ace'|'heavy'|'grunt', name: '黑犬', ap: 血量倍率, where: 'drop'|'roof'|…, flee: 0.3（剩三成就撤退，不會被打死）,
//           half: [...]（剩一半時的對白）, low: [...]（剩兩成半）, fled: [...]（撤退時）, down: [...]（被打倒的那一刻） }
//           ——跟第一波一起出現，畫面上方有血條；頭目倒下或撤退後，還沒出來的後續波次取消；low 在 max(兩成半, flee＋一成) 時講
//   每一區一定要有 amb（第一波）；clear 的對白是排隊播的，下一區很快開打時，下一區的 lines（插隊）會先講
//   同一棟大樓不要在兩關都當目標（玩家會發現打過了）
//   extra：'種類*數量'＝這一區清完後接著來的加場戰（extra-fights.mjs：rams、convoy、swarm、battery、landship、whale、planes）
//   targets：[{ x, z, name: '砲兵指揮所' }] 要打爛的城市大樓（找 (x,z) 附近 40 m 內最近的一棟）；這一區要樓都倒了、敵人清光才算過
//
// ---- 城市：路口在 120 m 格線上（x、z＝0、±120、±240…，戰車能開到 ±600），市中心 |x|,|z|<120 是廣場／公園／廢墟

export const OP = '白鷺（指揮所）', ME = '零號', EN = '獵犬軍團通訊', DOG = '黑犬（獵犬軍團）', WOLF = '灰狼（獵犬軍團司令）', ALLY = '第三裝甲連', NOW = true;

export const STAGE_DATA = [
  // ================================================================ 第 1 關
  //   短教學後沿大街往東推進，拆掉獵犬的中繼站，到東區公園和第三裝甲連會合
  { battlefield: 'avenue', name: '初陣', fieldLabel:'東區電車線', en: 'FIRST SORTIE', tutorial: true, tip: '一路打到公園，救出裝甲連', music: 1, tier: 1,
    brief: ['蒼焰是你偷來的。', '先去救人。'],
    start: [[ALLY, '我們被包圍了！有人嗎！', NOW], [ME, '來了。']],
    end: [[ALLY, '你是誰？'], [ME, '修機器的。']],
    route:
    { urbanOperation:'rescue', rescueFork: { sector:2, names:['電車街・裝甲支援','救護站・加強修復'], via:[-1200,-120],
        alternate:{ at:3, amb:'heli@rise grunt@out tank@side',amb2:'tank@out*2 grunt@drop',tip:'救護站遭到空襲，先攔下直升機' } },
      cp: [4, 8], arena: 130, fin: 60, par: 780, seal: true, over: 1,
      advance: ['整備庫出口', '雙線岔口', '電車街・裝甲支援', '市場狹巷', '戰車封鎖線', '電車道彎口', '觀測線外圍', '中繼站', '公園西路', '北側林蔭道', '公園前線', '東區公園'],
      // 起點整備棟，之後一路往東（+x）。彎道只換一條平行街，不折返
      pts: [[-1680,-300],[-1680,-120],[-1440,-120],[-1440,0],[-1200,0],[-840,0],[-480,0],[-480,120],[-120,120],[240,120],[240,0],[600,0],[840,0],[840,-120],[1080,-120],[1440,-120]],
      secs: [
        { at: 1, pre: 'tank@far', amb: 'tank@out', amb2: 'tank@side*2', amb3: 'tank@out*2 grunt@side*2', waveGap: 12, tip: '先觀察前方哨車——左鍵射擊，增援會分批抵達' },
        { at: 2, amb: 'tank@side grunt@drop*2 tank@out', amb2: 'tank@out*2 grunt@drop grunt@side', amb3: 'grunt@drop tank@side grunt@side', tip: '敵機從天而降——準心移過去就會鎖定，落地前就打' },
        { at: 3, amb: 'grunt@roof tank@out tank@side', amb2: 'grunt@roof tank@out*2 grunt@side', tip: '樓頂也會有敵機——往上看，空白鍵按住能懸浮' },
        { at: 4, through:true, amb:'tank@side*2 grunt@drop' },
        { at: 5, extra: 'rams*16', pre: 'tank@far*3', amb: 'tank@out*2 grunt@drop', amb2: 'tank@out*3 grunt@side', amb3: 'grunt@roof tank@out*2 grunt@side', tip: '遠處那排戰車——右鍵按住鎖定多台，放開一起射' },
        { at: 6, go: [[DOG, '那台是我的。誰在開？']], amb: 'heli@rise tank@side tank@out', amb2: 'heli@rise tank@out*2 grunt@drop grunt@side', tip: '直升機從樓後面升起——飛彈追得上它' },
        { at: 8, amb: 'brawler@breach grunt@side tank@out', amb2: 'grunt@drop tank@out*2 grunt@side', tip: '突擊型貼過來了！等它出手前按 F 開防護罩' },
        { at: 9, strike:true, amb: 'tank@out grunt@roof tank@side', amb2: 'tank@out*2 grunt@drop grunt@side', tip: '按 E 發射光波砲——一道光能打穿兩棟樓',
          targets: [{ x: 159, z: 170, name: '中繼站' }, { x: 205, z: 170, name: '觀測所' }], clear: [[ALLY, '砲停了！']] },
        { at: 11, through:true, amb:'tank@side grunt@drop heli@rise' },
        { at: 12, extra: 'planes*4', pre: 'tank@far*2', amb: 'grunt@drop tank@side*2', amb2: 'heli@rise tank@out*2 grunt@drop grunt@side', tip: 'Shift 按住衝刺——拉近距離再打' },
        { at: 14, amb: 'heli@rise tank@out*2 grunt@drop tank@side', amb2: 'grunt@roof tank@out*2 heli@rise grunt@side', amb3: 'grunt@drop tank@side*2 grunt@side', tip: 'OD 槽滿了按 E——覺醒和光波砲一起放，十秒內全面變強' },
        { at: 15, boss:{kind:'grunt',name:'圍獵隊長・赤狼',ap:1.65,where:'drop',halfWave:'tank@side*2'}, amb: 'tank@ring*3 grunt@drop', amb2: 'grunt@roof tank@ring*3 grunt@drop heli@rise grunt@side', amb3: 'grunt@drop*2 tank@ring*3 grunt@side', tip: '擊破圍獵隊長與殘餘部隊，讓裝甲連撤出公園',
          beats: [{ t: 18, spawn: 'grunt@side' }] },
      ] } },
  // ================================================================ 第 2 關
  // 沿高速路追擊領航機，拆掉電波站，逐架放行救援機
  { battlefield: 'wangan', name: '包圍網', fieldLabel:'灣岸高速線', score: 'encircled', en: 'ENCIRCLED', tip: '追上領航機，讓救援機起飛', music: 2, tier: 2,
    brief: ['高速公路被封，車隊出不去。', '追上領航機，打下來。'],
    start: [[OP, '高架上那架在帶路。追！']],
    end: [[ALLY, '全部飛走了！'], [DOG, '開得不錯。可惜是偷的。']],
    route:
    { urbanOperation:'express', seal: true, cp: [4, 7, 11], arena: 175, fin: 70, par: 760, over: 2,
      advance: ['灣岸入口','西行快車道','追擊疾鴉','收費站','北行匝道','雙子干擾站','高架下街區','包圍網指揮機','西側缺口','市電大通','廣場入口','救援機起降場'],
      // 一路往西：灣岸高速 → 收費站 → 北行匝道 → 市中心 → 商店街 → 市電大通 → 撤離廣場
      pts: [[1680,120],[1440,120],[1080,120],[720,120],[360,120],[120,120],[120,0],[-240,0],[-480,0],[-720,0],[-720,-120],[-960,-120],[-1200,-120],[-1200,0],[-1320,0],[-1440,0],[-1560,0]],
      secs: [
        { at:1, pre:'tank@far*2', amb:'heli@rise tank@side tank@out', amb2:'tank@out*2 grunt@side',tip:'清出入口，讓車隊上高速公路' },
        { at:2, through:true, amb:'tank@side*2 grunt@drop heli@rise' },
        { at:3, extra: 'convoy*6', strike:true, amb:'heli@rise*2 tank@out',amb2:'grunt@side tank@out*2',
          boss:{kind:'ace',name:'領航機・疾鴉',ap:1.35,post:{air:true,x:624,z:120,y:32,chase:{dx:-262,seconds:12},call:{after:12,wave:'heli@rise*2 grunt@drop',unit:'匝道守軍'}}},
          tip:'追擊西行的疾鴉，在它抵達匝道前打斷增援呼叫' },
        { at:4, amb:'tank@side*2 grunt@roof brawler@breach',amb2:'heli@rise tank@out*2 grunt@side' },
        { at:6, through:true, amb:'grunt@side heli@rise tank@out*2' },
        { at: 7, strike:true, amb: 'grunt@roof tank@side tank@out', amb2: 'heli@rise grunt@drop tank@out*2 grunt@side', tip: '樓頂架著干擾站——光波砲（E）一次拆一棟',
          targets: [{x:-323,z:52,name:'南側干擾站'},{x:-321,z:-69,name:'北側干擾站'}] },
        { at: 9, pre: 'tank@far', amb: 'heli@rise*2 tank@side*2 grunt@drop', amb2: 'grunt@roof tank@out*3 grunt@side' },
        { at: 11, strike:true, amb: 'tank@side*2 grunt@drop tank@out', amb2: 'tank@out*2 grunt@roof grunt@side', tip: '頭上有血條的是指揮機——集中打它',
          boss: { kind: 'grunt', name: '包圍網指揮機', ap: 2.5, where: 'drop', half: [[EN, '它只有一台啊！']] } },
        { at: 12, through:true, amb:'tank@side*2 brawler@breach heli@rise' },
        { at: 14, extra: 'swarm*56', amb: 'tank@out*4 grunt@drop', amb2: 'tank@side*2 heli@rise grunt@roof grunt@side', amb3: 'heli@rise*2 tank@out*2 grunt@side', tip: '車隊從前面衝過來——用飛彈' },
        { at: 15, amb: 'grunt@drop*2 heli@rise tank@out', amb2: 'tank@out*2 grunt@roof heli@rise grunt@side' },
        { at:16, amb:'tank@ring*2 grunt@drop*2',amb2:'heli@rise tank@ring*2 grunt@side',
          posts:[{name:'北航線封鎖機',kind:'grunt',x:-1560,y:58,z:-92,air:true,slide:36},
            {name:'東航線封鎖機',kind:'grunt',x:-1466,y:70,z:0,air:true,travelZ:52},
            {name:'南航線封鎖機',kind:'grunt',x:-1560,y:44,z:90,air:true,slide:43}],
          tip:'每擊落一架封鎖機就放行一架救援機，再清除廣場殘敵' },
      ] } },
  // ================================================================ 第 3 關
  { battlefield: 'hillside', fieldLabel: '神戶山麓疏散線', name: '山麓救援', score: 'ridgeline', en: 'RIDGELINE', frontline: 'hillside', music: 2, tier: 3,
    tip: '守住兩邊，別讓敵機碰到救護車',
    ground: '山麓救援隊',
    brief: ['先帶居民穿過商店街。', '再守住上山的救護車。'],
    start: [[ALLY, '哪邊破了，你就去哪邊！']],
    end: [[ALLY, '最後一輛過了！']],
    route: HILL_ROUTE },
  // ================================================================ 第 4 關
  // 兩道攔砂堰都要越頂，兩個檢查點均留在堰後陸地。
  { battlefield: 'valley', fieldLabel: '六甲峽谷雙堰', name: '重砲', score: 'ravine', en: 'HEAVY GUNS', tip: '殺進峽谷，搶下那門巨砲', music: 3, tier: 3,
    brief: ['敵軍的巨砲正在轟撤離車隊。', '飛過兩道水壩，跳上砲台，把砲口轉過來。'],
    start: [[OP, '那門巨砲在轟車隊。去把它搶過來。']],
    end: [[ALLY, '山路靜下來了。最後一輛車，通過！'], [DOG, '……有意思。下一次，我親自上。']],
    route:
    { sortie: 'weirs', seal: true, cp: [4, 7, 8], arena: 125, fin: 90, par: 980, over: 2,
      advance: ['溪谷入口', '下游觀測站', '第一堰上空', '引水渠出口', '重砲前哨', '山腰射控站', '第二堰上空', '巨砲', '稜線聯絡道', '砲兵指揮所'],
      pts: [[0,1740],[0,1560],[0,1260],[0,960],[0,840],[120,540],[120,300],[120,60],[120,-180],[120,-300],[0,-600],[0,-840],[0,-1080],[120,-1380],[120,-1680]],
      secs: [
        { at: 1, pre: 'tank@far*2', amb: 'tank@out*2 grunt@side', amb2: 'heli@rise tank@out grunt@drop', amb3: 'brawler@breach grunt@side' },
        { at: 2, strike: true, targets: [{ x: -63, z: 1196, name:'下游觀測站' }], amb: 'heli@rise*2', amb2: 'heli@rise*2 jet@rise', tip: '打掉觀測站' },
        { at: 3, climb: 48, amb: 'heli@rise*2 ace@drop', amb2: 'grunt@drop*2 heli@rise', amb3: 'heli@rise*2 grunt@roof', tip: '飛過第一道水壩' },
        { at: 5, extra: 'battery*5', amb: 'heavy@drop tank@out*2', amb2: 'grunt@drop tank@side*2 grunt@side', amb3: 'tank@out*2 heli@rise grunt@side', tip: '重裝機' },
        { at: 6, amb: 'heavy@roof tank@side*2 heli@rise', amb2: 'grunt@drop tank@out*2 grunt@side', amb3: 'grunt@roof tank@out grunt@side' },
        { at: 7, strike: true, targets: [{ x: 50, z: 1,name:'山腰射控雷達站' }], amb: 'heli@rise*2 jet@out', amb2: 'heli@rise*2 jet@rise', tip: '打掉雷達站' },
        { at: 8, climb: 74, amb: 'jet@rise*2 heli@rise*2', amb2: 'ace@drop heli@rise*2', amb3: 'grunt@drop*2 heli@rise', tip: '飛過第二道水壩',
          lines: [[EN, '蒼焰來了！巨砲，瞄準它！']] },
        // 搶巨砲：流程在 siege-gun.mjs，敵人的波次在 siege-plan.mjs；amb＝砲台下的守軍
        { at: 10, extra: 'swarm*72', gun: true, amb: 'grunt@side*2 tank@out' },
        { at: 13, pre: 'tank@far*2', amb: 'heavy@roof grunt@drop tank@side', amb2: 'heavy@drop tank@out*2 grunt@side', amb3: 'grunt@drop*2 tank@out grunt@side' },
        { at: 14, targets: [{ x: 52, z: -1727,name:'砲兵指揮所' },{ x: 177, z: -1624,name:'通訊塔' }], amb: 'tank@ring*3 grunt@drop', amb2: 'heavy@drop tank@ring*2 heli@rise grunt@side',
          boss: { kind:'heavy',name:'山鳴',ap:1.7,where:'drop',halfWave:'heli@rise*2',half:[[EN,'你毀了我的砲！']] },
          tip: '擊破山鳴，摧毀指揮所與通訊塔' },
      ] } },
  // ================================================================ 第 5 關
  { battlefield: 'forest', fieldLabel: '六甲山纜車林道', name: '黑犬', score: 'blackDog', en: 'BLACK DOG', tip: '黑犬在山上等你', music: 4, tier: 4,
    companion: { afterAreas: 6, tanks: true },
    brief: ['黑犬圍住了第三裝甲連。', '他只要你一個人去。'],
    start: [[DOG, '偷機甲的，過來。']],
    end: [[ALLY, '全員都在！欠你一條命。'], [DOG, '一隻手也能打……有意思。']],
    route:
    { sortie: 'ropeway', seal: true, cp: [2, 3, 5, 7], arena: 145, fin: 110, par: 1010, over: 3,
      advance: ['山麓車站', '展望台', '纜車下站', '一號支柱', '纜車線', '觀景台', '營地缺口', '裝甲連營地', '黑犬陣地'],
      pts: [[0,1740],[0,1500],[120,1200],[120,900],[240,600],[240,480],[120,120],[120,-120],[120,-360],[120,-600],[120,-720],[0,-960],[0,-1200],[0,-1440],[0,-1740]],
      secs: [
        { at: 1, amb: 'tank@out*2 heli@rise', amb2: 'grunt@drop tank@side*2' },
        { at: 3, pre: 'tank@far*2', amb: 'ace@drop tank@out*2', amb2: 'grunt@drop*2 heli@rise*2' },
        // 單挑到一半，黑犬貼上來斬斷右手（hound-duel.mjs）。從這裡開始只剩光劍（blade-only.mjs）
        { at: 6, hound: 'duel', amb: '', tip: '單挑',
          boss: { kind: 'ace', name: '黑犬', ap: 1.8, where: 'drop' } },
        { at: 7, extra: 'rams*20', amb: 'tank@out*3 grunt@drop', amb2: 'grunt@drop*3 heli@rise*2', amb3: 'grunt@side*4 tank@out*3', tip: '左鍵　撲上去砍',
          go: [[OP, '右手沒了！用光劍！']] },
        { at: 9, hound: 'ladder', amb: '' },
        { at: 11, amb: 'grunt@drop*3 tank@out*2', amb2: 'heavy@drop grunt@side*2 heli@rise*2', amb3: 'brawler@side*2 grunt@drop*3 tank@out*2', amb4: 'ace@drop grunt@side*4 heli@rise*2', tip: '連著砍，不要停' },
        { at: 12, extra: 'landship', amb: 'tank@out*3 grunt@roof*2', amb2: 'ace@drop heli@rise*3 grunt@side*2', amb3: 'brawler@breach*2 grunt@drop*4 tank@out*2', amb4: 'heavy@drop*2 grunt@side*4 heli@rise*2' },
        { at: 13, amb: 'grunt@drop*4 tank@ring*4', amb2: 'heli@rise*4 grunt@side*3', amb3: 'heavy@drop*2 grunt@drop*4 tank@ring*2', amb4: 'ace@drop*2 brawler@side*3 grunt@drop*4', tip: '槽滿了按 E，一刀清場' },
        { at: 14, amb: '', tip: '他也只用劍',
          boss: { kind: 'ace', name: '白刃', ap: 2, where: 'drop', halfWave: 'grunt@side*2', lowWave: 'ace@side' } },
      ] } },
  { battlefield: 'depot', fieldLabel: '海岸煉製廠', name: '連環爆', score: 'supply', en: 'CHAIN REACTION', tip: '打中間的主泵，兩邊一起炸', music: 3, tier: 4,
    brief: ['右手換好了。', '黑犬的油，全在這裡。'],
    start: [[OP, '找橘色主泵，打中間那座。']],
    end: [[OP, '活著？'], [ME, '活著。油沒了。']],
    route:
    { sortie: 'refinery', seal: true, cp: [3, 5, 7, 8], arena: 175, fin: 60, par: 1030, over: 3,
      advance: ['裝車哨站', '原油儲槽區', '精餾塔群', '彈藥生產線', '冷卻塔', '備件倉庫', '裝卸月台', '補給總站', '大門'],
      pts: [[-1740,0],[-1560,0],[-1260,0],[-960,0],[-840,0],[-720,120],[-600,120],[-360,120],[-120,120],[120,120],[240,120],[360,0],[480,0],[720,0],[960,0],[1080,0],[1200,120],[1320,120],[1680,120],[1740,120]],
      secs: [
        { at: 1, pre: 'tank@far*2', amb: 'tank@out*2 tank@side grunt@drop', amb2: 'tank@out*2 heli@rise grunt@side*2' },
        { at: 3, cascade:true, strike:true, amb: 'tank@side*2 grunt@drop*2 tank@out', amb2: 'grunt@roof tank@out*2 heli@rise grunt@side',
          targets: [{x:-1020,z:64,name:'西側油庫'},{x:-970,z:64,name:'原油主泵'},{x:-920,z:64,name:'東側油庫'}], tip:'打中間，三座一起炸' },
        { at: 6, extra: 'convoy*6', amb: 'jet@out tank@out*2 tank@side', amb2: 'jet@out*2 grunt@drop*2 grunt@side', amb3: 'tank@out*2 heli@rise*2 grunt@side*2' },
        { at: 7, cascade:true, strike:true, amb: 'grunt@side tank@side heli@rise tank@out*2', amb2: 'grunt@drop*2 tank@out*2 grunt@side',
          targets: [{x:-420,z:184,name:'西側彈藥倉庫'},{x:-370,z:184,name:'冷卻主泵'},{x:-320,z:184,name:'東側彈藥倉庫'}], tip:'彈藥庫，一起炸' },
        { at: 9, amb: 'heli@rise*2 tank@out*2 grunt@drop*2', amb2: 'jet@out*2 tank@side*2 grunt@side*2', amb3: 'heavy@drop grunt@roof tank@out*2 grunt@side' },
        { at: 13, extra: 'planes*5', cascade:true, strike:true, amb: 'tank@side*2 grunt@drop*2 heli@rise', amb2: 'heavy@drop tank@out*2 grunt@side*2', amb3: 'grunt@roof jet@out tank@side grunt@side',
          targets: [{x:660,z:64,name:'一號備件倉庫'},{x:710,z:64,name:'液壓主泵'},{x:760,z:64,name:'二號備件倉庫'}], tip:'最後一座主泵' },
        { at: 17, amb: 'grunt@drop*3 tank@out*2 jet@out', amb2: 'brawler@breach brawler@side heli@rise*2 tank@out*2', amb3: 'grunt@roof*2 grunt@side*2 tank@out*2' },
        { at: 18, cascade:true, targets:[{x:1620,z:184,name:'一號裝運庫'},{x:1670,z:184,name:'出貨主泵'},{x:1720,z:184,name:'二號裝運庫'}],
          amb: 'tank@ring*3 grunt@drop heli@rise', amb2: 'heavy@drop grunt@drop tank@ring*3 jet@out grunt@side', amb3: 'grunt@drop*2 heli@rise*2 tank@ring*2 grunt@side',
          boss:{kind:'heavy',name:'熔爐',ap:2.1,where:'drop',halfWave:'jet@rise*2'}, tip: '擊破熔爐，打掉出貨線' },
        // 主油槽炸了：火牆沿著來時的路追，往回飛三公里（blaze-run.mjs）
        { at: 19, run: true, amb: '' },
      ] } },
  // ================================================================ 第 7 關
  { battlefield: 'landing', fieldLabel: '神戶外港登陸', name: '鋼鐵洪流', en: 'IRON TIDE', frontline: 'landing',
    tip: '先遣隊打開外港聯絡道，蒼焰與雙翼機群攻入基地', tier: 5,
    companion: { afterAreas: 0, tanks: true, second: { name: '白隼', aggressors: true } },
    ground: '兩棲先遣隊',
    brief: ['先以步兵登上神戶外港，摧毀灘岸干擾器，讓斑鳩和白隼接手岸防機。',
      '北閘上瞭望台，接通艦隊、攔下敵機。南閘穿過低矮的管廊，截斷敵軍車隊。蒼焰會在聯絡道接應。',
      '擊倒鐵獒後，沿聯絡道帶裝甲部隊進場，或飛向橘色吊臂航標，從上方切斷敵軍增援。',
      '搶下供電所和車輛庫，最後攻入北區指揮塔。'],
    start: [[OP, '外港就在正前方。斑鳩、白隼，回報位置。'], ['斑鳩', '我走左邊。'], ['白隼', '右邊我來。一起往前。']],
    end: [['三號艇', '三號艇點名完畢。蒼焰，替我跟你左右那兩台說聲謝謝。'], [OP, '港口已接通。機場上空還封著，下一趟，我們飛進去。']],
    route: LANDING_ROUTE },
  // ================================================================ 第 8 關
  { battlefield: 'bayside', fieldLabel: '神戶灣航空基地', name: '制空權', score: 'airfield', en: 'AIR SUPREMACY', tip: '飛過海，把機場搶回來', music: 4, tier: 5,
    brief: ['救援機沒地方降落。', '飛過海，把機場搶回來。'],
    start: [['聯邦空軍', '油只夠再一次。拜託了。']],
    end: [['聯邦空軍', '落地！謝了！'], [DOG, '藍色的，我在山裡等你。']],
    route:
    { urbanOperation:'runway', cp: [5, 8], arena: 175, fin: 60, par: 1040, over: 2, district: 'bay', bayCrossing: true, seal: true,
      advance: ['東區商店街','路口封鎖線','臨港大道','倉庫街','東碼頭','東航道','西防波堤','機場岸壁','跑道入口','維修機庫','管制塔前坪','防空指揮所'],
      pts: [[1740,0],[1560,0],[1320,0],[1200,0],[1200,120],[1080,120],[840,120],[720,120],[720,0],[540,0],[140,0],[-260,-40],[-560,0],[-800,150],[-1100,-40],[-1340,0],[-1640,0]],
      secs: [
        { at: 1, pre: 'tank@far*2', amb: 'tank@out grunt@drop', amb2: 'grunt@breach tank@side*2', tip: '沿東區商店街前進，穿過路口封鎖線' },
        { at: 2, amb: 'tank@out*2 grunt@roof grunt@drop', amb2: 'heavy@drop heli@rise grunt@side', tip: '打開轉角，摧毀封鎖線的控制樓',
          targets: [{ x: 1258, z: -60, name: '封鎖控制樓' }] },
        { at: 5, amb: 'grunt@side*2 ace@drop heli@rise', amb2: 'heavy@drop tank@side*2 grunt@roof' },
        { at: 6, extra: 'rams*22', amb: 'heli@rise*2 tank@side*2', amb2: 'ace@drop grunt@side*2', amb3: 'ace@drop heli@rise grunt@roof' },
        { at: 9, amb: 'heavy@drop heli@rise*2 grunt@roof', amb2: 'heli@rise*2 grunt@drop*2', tip: '擊破碼頭兩座電波塔，準備起飛',
          targets: [{ x: 548, z: 62, name: '東岸電波塔' }, { x: 548, z: -62, name: '港口電波塔' }] },
        { at: 10, flight: true, through:true, go: [[OP, '從碼頭飛過去！Shift 按住，抬頭。']], amb: 'heli@rise*2 jet@out grunt@drop' },
        { at: 11, flight: true, strike:true, boss:{kind:'ace',name:'截擊長・海鷂',ap:1.65,post:{air:true,x:-300,z:0,y:54,travelZ:146},halfWave:'jet@out*2'}, amb: 'jet@out*2 heli@rise', amb2: 'heli@rise*2 grunt@drop', tip: '追擊沿防波堤來回飛行的海鷂，突破攔截網' },
        { at: 12, extra: 'whale', amb: 'heli@rise*2 grunt@drop heavy@roof', amb2: 'jet@out grunt@side*2', tip: '攻上西岸，摧毀岸壁雷達站',
          targets: [{ x: -540, z: -62, name: '岸壁雷達站' }] },
        { at: 13, amb: 'tank@out*2 grunt@drop*2', amb2: 'heavy@drop heli@rise*2', amb3: 'jet@out*2 ace@drop' },
        { at: 14, strike:true, amb: 'ace@drop grunt@side tank@side*2', amb2: 'heavy@drop grunt@roof grunt@side', tip: '拆掉維修機庫，阻止敵機再出擊',
          targets: [{ x: -1020, z: -66, name: '維修機庫' }] },
        { at: 15, amb: 'heavy@drop grunt@side*2 heli@rise', amb2: 'ace@drop tank@out*2 jet@out', amb3: 'heavy@roof grunt@drop*2' },
        { at: 16, amb: 'heli@rise*2 tank@ring*2 grunt@drop', amb2: 'heavy@drop jet@out grunt@side', tip: '擊破指揮機「夜梟」，摧毀主雷達與防空指揮所',
          targets: [{ x: -1500, z: -62, name: '主雷達' }, { x: -1735, z: -62, name: '防空指揮所' }],
          boss: { kind: 'ace', name: '夜梟', ap: 2.3, half: [['聯邦空軍', '快！我們要降落了！']], where: 'drop', halfWave: 'grunt@drop*2' } },
      ] } },
  // ================================================================ 第 9 關
  // 城北官署區（獵犬軍團司令部）：從東邊沿 z=360、z=480 往西打，倒通訊塔、守點接線、拆碉堡，最後在司令部後面的閱兵場（空地）跟黑犬單挑
  { battlefield: 'fortress', fieldLabel: '北稜山腹要塞', name: '獵犬巢穴', score: 'stronghold', en: 'THE DEN', tip: '打倒通訊塔，鑽進山裡', music: 5, tier: 6,
    companion: { afterAreas: 0, tanks: true },
    brief: ['黑犬躲在山裡。', '這次，手是好的。'],
    start: [[OP, '他在山的另一頭等你。']],
    end: [[OP, '司令部拿下了。回家。']],
    route:
    { sortie: 'gallery', seal: true, cp: [3, 7, 8, 9], arena: 175, fin: 60, par: 1080, over: 2,
      advance: ['第一防線', '要塞外圍', '截擊區', '山口通訊塔', '東閘控制室', '地下調度室', '山腹司令部', '西口碉堡', '閱兵場', '決鬥'],
      pts: [[1740,0],[1560,0],[1260,0],[960,-120],[720,-120],[480,-240],[360,-240],[120,-240],[0,-240],[-120,-240],[-240,-240],[-360,-240],[-660,-240],[-780,-240],[-1200,-120],[-1590,-120],[-1650,-120]],
      secs: [
        { at: 1, pre: 'tank@far*2', amb: 'tank@side*2 tank@out grunt@drop', amb2: 'tank@out*2 heli@rise grunt@side' },
        { at: 2, extra: 'battery*6', amb: 'grunt@side tank@side tank@out*2 grunt@roof', amb2: 'tank@out*2 heavy@drop grunt@side', amb3: 'ace@drop grunt@side tank@out*2' },
        { at: 3, amb: 'heli@rise jet@rise*2 grunt@side tank@out', amb2: 'grunt@drop tank@out*2 heli@rise grunt@side' },
        { at: 7, targets: [{ x:149,z:-298,name:'山口通訊塔' }], amb: 'heli@rise*2 jet@out', amb2: 'heli@rise*2 jet@out', tip: '打倒通訊塔，門就開了' },
        { at: 8, tunnel:true, targets:[{x:-16,z:-276,name:'東閘控制室'}], amb: 'grunt@tunnel*2', amb2: 'heavy@tunnel grunt@tunnel', tip: '打掉控制室開門' },
        { at: 9, tunnel:true, targets:[{x:-136,z:-204,name:'地下調度室'}], amb:'ace@tunnel grunt@tunnel', amb2:'grunt@tunnel*2 heavy@tunnel' },
        { at: 10, tunnel:true, targets:[{x:-256,z:-276,name:'山腹司令部'}], amb:'heavy@tunnel*2', amb2:'ace@tunnel grunt@tunnel', amb3:'grunt@tunnel*2' },
        { at: 12, extra: 'landship', targets: [{ x:-720,z:-307,name:'一號碉堡' },{ x:-718,z:-175,name:'二號碉堡' }], amb:'grunt@roof brawler@breach brawler@side tank@out', amb2:'heli@rise*2 grunt@drop tank@out grunt@side', amb3:'ace@drop*2 tank@out*2 grunt@side', tip: '兩座碉堡都打掉' },
        // 黑犬：先用槍打掉一半，他把槍丟了，剩下的用刀解決（last-duel.mjs）
        { at: 15, hound: 'guns', amb: 'grunt@drop', boss: { kind: 'ace', name: '黑犬', ap: 3, where: 'drop' } },
        { at: 16, hound: 'swords', amb: '' },
      ] } },
  // ================================================================ 第 10 關
  // 黃昏：從東郊沿運河大道過斜張橋，飛越高樓峽谷與市政廳，降到廣場跟灰狼的超重型機決戰
  { battlefield: 'skyline', name: '黃昏決戰', fieldLabel:'東橋與市政天際線', en: 'LAST LIGHT', tip: '飛進市中心，打倒灰狼', music: 6, tier: 6,
    companion: { afterAreas: 5, tanks: true },
    brief: ['黑犬的老大，灰狼。', '他在市政廣場等你。'],
    start: [[ALLY, '橋過不去！全擠在這裡！', NOW]],
    end: [[OP, '停火了。'], [OP, '天亮了。回家睡覺。']],
    route:
    { urbanOperation:'skyline', seal: true, cp: [4, 8, 10], arena: 175, fin: 60, par: 970, over: 2,
      advance: ['東郊入口','沿河大道','東橋匝道','橋塔東端','西岸封鎖機','裝甲連會合點','辦公街上空','天際航道','市政廳上空','灰狼親衛隊','市政廣場'],
      pts: [[1740,0],[1560,0],[1440,0],[1440,120],[1200,120],[960,120],[960,0],[840,0],[600,0],[360,0],[0,0],[-420,0],[-720,0],[-900,-60],[-1080,0],[-1200,0],[-1560,0]],
      secs: [
        { at: 1, pre: 'tank@far*2', amb: 'tank@side*2 grunt@drop heli@rise', amb2: 'tank@out*2 grunt@roof grunt@side', tip: '往市政廣場推進——沿路都是灰狼的部隊' },
        { at: 4, through:true, amb:'jet@rise*2 heli@rise tank@side grunt@drop' },
        { at: 6, extra: 'rams*24', pre: 'tank@far', amb: 'ace@drop grunt@side tank@out tank@side', amb2: 'grunt@roof heli@rise tank@out*2 grunt@side', tip: '灰狼的親衛隊——槍口發光就閃' },
        { at: 7, amb: 'heavy@roof grunt@drop tank@side*2 heli@rise', amb2: 'ace@drop tank@out*2 grunt@side', tip: '樓頂的重裝機——先打高處' },
        { at: 8, strike:true, amb:'grunt@side tank@side*2 heli@rise',amb2:'tank@out*2 jet@rise grunt@side',
          boss:{kind:'heavy',name:'橋頭重裝機・鎖牙',ap:1.85,post:{x:540,z:0,travelZ:20},halfWave:'heli@rise*2'},
          tip:'摧毀西岸的鎖牙，讓裝甲連過橋' },
        { at: 9, amb: 'brawler@breach brawler@side grunt@roof tank@out*2 heli@rise', amb2: 'ace@drop jet@rise tank@side grunt@side' },
        { at: 10, flight:true, altitude:80, through:true, amb:'jet@rise*2 heli@rise*2' },
        { at: 11, extra: 'planes*6', flight:true, altitude:95, strike:true, amb:'jet@rise*2 heli@rise*2',amb2:'ace@drop heli@rise*2',
          boss:{kind:'ace',name:'空中指揮機・白夜',ap:1.95,post:{x:-590,y:128,z:0,air:true,slide:62},halfWave:'jet@rise*2'},tip:'擊落白夜，放行地面部隊' },
        { at: 13, flight:true, go: [[WOLF, '黑犬輸給你。我不會。']], altitude:65, through:true, amb:'ace@drop jet@rise heli@rise*2' },
        { at: 15, amb:'ace@drop*2 grunt@side tank@out', amb2:'heavy@roof grunt@drop tank@ring*2 grunt@side',amb3:'jet@rise*2 ace@drop',
          tip:'俯衝到廣場東口，擊退親衛隊' },
        { at: 16, amb: 'tank@ring*3', amb2: 'ace@drop grunt@drop heli@rise grunt@side', amb3: 'grunt@drop jet@rise*2 grunt@side', tip: '先擊落護盾僚機「鬼火」，再集中攻擊灰狼',
          boss: { kind: 'heavy', name: '灰狼', ap: 4.5, low: [[DOG, '他左腳慢。打那邊。']], down: [[WOLF, '……全軍，停火。']], where: 'drop', escort:{kind:'ace',where:'drop',name:'護盾僚機・鬼火'},
            halfWave: 'ace@side', lowWave: 'grunt@side' } },
      ] } },
];
