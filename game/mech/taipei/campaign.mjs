import {INLAND_STAGES} from './inland.mjs';
import {riverDepth} from './rivers.mjs';
import {pursuit} from './pursuit-stages.mjs?v=3';

// Local mission layouts compress the distances between the real landscape references.
const CHAPTERS = [
  {
    name:'雨棚下的聲音', en:'AFTER THE RAIN', fieldLabel:'大稻埕・街屋', battlefield:'taipei', music:1, score:'ridgeline', tier:2,
    tip:'一直飛，別停。飛越快火力越強，慢下來會被追上',
    brief:['雨停了，茶行的呼叫器卻還在響。維修員阿澄聽出那是她哥哥，三天前失聯的河運領航員。','「別讓那艘船自己回去。」訊號斷了。白隼要讓茶街的電台重新發聲，查清楚他在哪裡。'],
    start:[['阿澄','後街那家茶行還在播他的留言。藍色雨棚前有人架了一座干擾台。'],['白隼','我從南街進去。先別回覆呼叫。']],
    end:[['領航員・錄音','我沒叫你來。船上的東西學會了我的聲音。'],['阿澄','可我剛剛……還跟它說了碼頭在哪裡。']],
    route:{district:'arcade',advance:['南街口','騎樓市集','藍棚茶行','茶街後巷','堤內十字街','北段電台','北街出口'],waveGap:3,cp:[2,4,6],arena:85,fin:42,par:460,pts:[[0,-395],[0,-275],[120,-275],[120,-155],[120,-55],[0,-55],[0,90],[120,90],[120,278],[0,278],[0,391]],secs:[
      {at:1,amb:'grunt@out',amb2:'tank@out grunt@side',tip:'沿街往北，以掠翼側移試射'},
      {at:2,amb:'grunt@side tank@far',amb2:'brawler@out grunt@drop',posts:[{kind:'grunt',name:'市集監聽機',x:120,z:-244,travelZ:13}],tip:'穿過轉角市集，從兩排攤棚間突破',clear:[['阿澄','聽到捲門了。往北走，牆上藍色的是老闆今天撐的雨棚。']]},
      {at:4,amb:'brawler@side grunt@out',strike:true,targets:[{x:115,z:-83,name:'茶街干擾台'}],tip:'擊毀藍棚前的干擾台，讓茶行的留言播出去',clear:[['白隼','聽見船笛了。有人循著廣播追過來，我帶他們走。']]},
      {at:5,through:true,amb:'grunt@side brawler@out',go:[['白隼','追兵進了茶街。我們穿過後巷，到北段路口再一起收網。']],tip:'帶著追兵衝過後巷'},
      {at:6,amb:'tank@far brawler@side',amb2:'ace@out grunt@side',tip:'突破北段路口，把錄音送進河運網路',clear:[['領航員・錄音','我聽見對岸回我了。它比我早說了一個字。']]},
      {at:8,amb:'heli@rise grunt@side',amb2:'heavy@out brawler@side',strike:true,boss:{kind:'heli',where:'rise',name:'竊頻機',ap:8},tip:'擊落竊頻機，讓堤內電台播出完整呼號'},
      {at:10,amb:'heavy@out grunt@side',amb2:'ace@drop heli@far',boss:{name:'緘口',kind:'heavy',where:'out',ap:1.3,halfWave:'brawler@side'},tip:'清出北街出口，把河運呼號帶往關渡'},
    ]},
  },
  {
    name:'逆流的回聲',en:'UPSTREAM',fieldLabel:'關渡・雙河匯流',battlefield:'taipei',music:3,score:'supply',tier:3,
    tip:'沿河追擊，貼著敵機尾流能量回得快',
    brief:['從大稻埕沿淡水河抵達關渡，基隆河在這裡匯入。兩艘領航艇正以相同呼號請求放行。','有人準備讓兩艘船一起離岸。阿澄只有兩部河岸接收器，可以分辨哪一艘載著她哥哥。'],
    start:[['阿澄','關渡大橋，三個紅色鋼拱。船都還在橋的上游。上游的干擾機正壓著第一部接收器。']],
    end:[['領航員','這次真的是我。你小時候把我的船漆成紅色，你還記得嗎？'],['阿澄','紅頂船靠岸了。空船的船頭有張照片，看得見北投溪的水位尺。']],
    route:{district:'river',advance:['堤內林道','上游接收站','倉庫街出口','浮碼頭','下游接收站','紅頂艇泊位','關渡大橋中拱'],waveGap:3,riverBed:riverDepth,cp:[2,4,6],arena:100,fin:48,par:480,pts:[[-524,8],[-360,8],[-240,8],[-80,8],[-80,62],[100,62],[220,62],[320,80],[394,166],[481,275]],secs:[
      {at:1,amb:'tank@out grunt@side',amb2:'heli@rise',tip:'沿堤內前往上游接收站'},
      {at:2,amb:'tank@out grunt@side',strike:true,boss:{kind:'heli',where:'far',name:'上游干擾機',ap:9},tip:'擊落上游干擾機，讓岸站聽清船上的引擎聲',clear:[['阿澄','兩艘都在說話。只有一道訊號底下有機械運轉的低鳴。']]},
      {at:4,amb:'grunt@out heli@far',amb2:'heavy@out grunt@side',tip:'從倉庫街轉入堤外，自行車道通往浮碼頭'},
      {at:5,amb:'heli@rise*2',strike:true,boss:{name:'逐水',kind:'ace',ap:1.4,post:{x:108,y:36,z:140,air:true,slide:51,chase:{dx:78,seconds:11},call:{unit:'追船機群',wave:'heli@rise*2',after:11}}},go:[['阿澄','敵機沿水面往下游跑。趁它還沒叫來增援，用羽標攔下來！']],tip:'鎖定掠水的逐水，放開羽標齊射'},
      {at:6,amb:'heli@far*2 grunt@drop',strike:true,targets:[{name:'下游偽訊號塔',x:229,z:72}],tip:'摧毀下游偽訊號塔，讓阿澄比對兩艘船的呼號',clear:[['阿澄','紅頂的船上有引擎聲。有輛封港車瞄著它。車一倒，我就鬆纜。']]},
      {at:7,amb:'heavy@out heli@far',strike:true,releaseFerry:true,boss:{name:'封港指揮車',kind:'tank',where:'out',ap:12},tip:'擊毀封港指揮車，讓紅頂領航艇離岸',clear:[['領航員','我離岸了。橋那邊有東西從水面升起，當心！']]},
      {at:9,flight:true,altitude:69,amb:'heli@rise*2',amb2:'ace@drop heli@far',go:[['白隼','起飛，升到 69 公尺。從紅拱上方截住追船的隊長。']],boss:{kind:'ace',name:'掠潮',ap:1.85,post:{x:592,y:76,z:282,air:true,travelZ:76},halfWave:'heli@rise*2'},tip:'越過中拱，在河面上空擊破掠潮'},
    ]},
  },
  ...INLAND_STAGES,
  {
    name:'最後一盞回話的燈',en:'THE LAST LIGHT',fieldLabel:'信義・空橋',battlefield:'taipei',music:5,score:'stronghold',tier:6,
    tip:'穿過空橋和高樓，追上複聲',
    brief:['信義所有街口同時傳來小禾的聲音。阿澄聽到第三下敲擊，發現每一路都沒有停頓。真正的小禾還留在山上，等河邊的父親回答。','白隼要從西側街廓打進商圈，斷開複聲的地面轉播和空中備援。101 是辨認方位的地標，準星請對準標記的敵方設備。'],
    start:[['阿澄','先切掉西街的擴音台。每接回一個人，街頭的通訊柱就會多亮一格。等第七盞亮起，我就把頻道交給哥哥。']],
    end:[['領航員','小禾？我靠岸了。妳敲慢的那一下，我有聽到。'],['山上女孩','爸，你又把船漆紅了嗎？'],['阿澄','七個人，都回話了。這一次我等每一個人說完，再在名字旁邊打勾。']],
    route:{district:'skyline',advance:['西側林蔭大道','西街擴音台','百貨外街','香堤步道','東側出口','東街路口','雙塔中繼站','東街外環','南段空域','廣場西口','市府街廓','市府廣場','捷運站上空','最後一盞燈'],waveGap:3,cp:[2,4,6,8,10,12],arena:140,fin:54,par:1020,
      pts:[[-120,-441],[-120,-306],[-120,-176],[-120,-65],[0,-65],[0,-185],[0,-232],[130,-232],[130,-108],[130,-65],[250,-65],[250,70],[250,110],[130,110],[130,192],[130,278],[0,278],[0,110],[-120,110],[-120,241],[-120,278],[0,278],[0,405],[0,454],[130,454],[130,385]],
      secs:[
        {at:1,amb:'grunt@out tank@far',amb2:'heli@rise grunt@side',tip:'從西側林蔭大道進入封鎖區'},
        {at:2,amb:'grunt@roof*2 heli@far',strike:true,targets:[{x:-111,z:-187,name:'西街擴音台'}],tip:'擊毀西街擴音台，打開疏散廣播',clear:[['居民','我們聽得到！樓上還有人，把樓梯口留給我們。']]},
        {at:4,through:true,amb:'brawler@side ace@drop',go:[['阿澄','前面有空橋。趁追兵繞到另一頭，衝進百貨外街。']],tip:'衝入百貨外街，甩開裝甲追兵'},
        {at:6,amb:'heli@rise grunt@roof',amb2:'heavy@out ace@side',tip:'逆向穿過第一座空橋，切進百貨間的步行街'},
        {at:7,amb:'brawler@side heli@far',strike:true,boss:{kind:'ace',where:'drop',name:'頻段搬運機',ap:1.45},tip:'攔截頻段搬運機，阻止它把假廣播送往東街',clear:[['阿澄','它送走的是空頻道。真的備援站已經開機了，往東看！']]},
        {at:9,amb:'grunt@roof*2 tank@out',amb2:'heavy@out heli@rise',posts:[{kind:'grunt',name:'東街喚援機',x:130,z:-35,call:{unit:'空橋追兵',wave:'ace@drop brawler@side',after:11}}],tip:'沿空橋推進，在東側十字路口擊退第二梯隊'},
        {at:10,amb:'heavy@out heli@far',strike:true,targets:[{x:240,z:-86,name:'東街北側中繼台'},{x:241,z:-42,name:'東街南側中繼台'}],tip:'從不同射角拆掉兩座中繼台，斷開地面迴路'},
        {at:12,amb:'heli@rise*2',amb2:'ace@drop heli@far*2',tip:'沿東側外街迎擊空中增援，爭取返航高度',clear:[['山上女孩','阿姨，我剛才只敲了兩下。第三下怎麼自己響了？']]},
        {at:14,flight:true,altitude:58,amb:'ace@drop heli@rise',strike:true,boss:{kind:'ace',name:'空中重播機',ap:1.75,post:{x:121,y:67,z:272,air:true,slide:68},halfWave:'heli@rise*2'},tip:'起飛追擊空中重播機，切斷多出來的第三聲'},
        {at:16,amb:'ace@out grunt@roof',amb2:'heavy@drop brawler@side',go:[['白隼','空中備援斷了。沿著亮燈的通訊柱往西走，到廣場再降落。']],tip:'回到廣場西口，突破機甲交叉火線'},
        {at:18,amb:'heavy@out tank@far',amb2:'heli@rise*2 ace@drop',tip:'穿越市府街廓，從反方向打進重播車隊'},
        {at:20,amb:'ace@side heli@far',strike:true,boss:{kind:'tank',where:'out',name:'假呼號主機車',ap:18},tip:'擊毀主機車，讓七名乘客逐一回話',clear:[['阿澄','我關掉市府的燈了。你看，還有一處在閃。複聲藏在那裡。']]},
        {at:23,flight:true,altitude:49,amb:'heli@rise*2 grunt@roof',amb2:'ace@side heli@rise',amb3:'ace@drop*2',go:[['阿澄','六盞。還少了小禾。往捷運站上空找，還有一格橘燈不肯熄。']],tip:'從捷運站口突破近衛隊，沿 101 街廓繞到廣場'},
        {at:25,amb:'grunt@side heli@far',tip:'先打掉折射護衛機，再用羽標拆穿複聲的干擾',boss:{kind:'ace',name:'複聲',echo:true,ap:2.75,where:'drop',escort:{kind:'ace',name:'折射護衛機',where:'rise'},halfWave:'heli@far*2',half:[['複聲','爸，我靠岸了。你靠岸了。我……'],['阿澄','聲音疊在一起了。等干擾停下，或用羽標標出本機。']],lowWave:'brawler@side',low:[['阿澄','河邊聽得到山上的風了。最後一層，就在你面前。']],down:[['白隼','複聲已停機。河岸頻道，現在交給你們。']]}},
      ]},
  },
];
// 六關都用高速追擊的玩法；route 仍提供地圖、起點、劇情設備與標準時間
export const TAIPEI_STAGES = CHAPTERS.map(D=>({...D,front:pursuit(D.route.district)}));
