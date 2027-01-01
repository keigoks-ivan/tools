import {LANDING_ROUTE} from '../landing-layout.mjs?v=7';
import {stalk} from './stalk.mjs?v=2';

const pilot='斑鳩', deck='三號艇・輪機長', dispatcher='江東救難隊';
const tokyo={battlefield:'tokyo',pilot};
const waypoints={
  lock:['南街電車口','堤內路口','閘門巷','西閘控制室','東閘水道','繫纜場','下游泊位'],
  tsukuda:['河岸公寓','住宅背街','東塔廣場','雙塔天際線','內街配電所','西塔坡道','隅田川出口'],
  toyosu:['舊船台','修船巷','工場電台','運材大道','露天船廠','吊臂上空','船塢出口'],
  rail:['高架東口','第一排橋柱','木材市場','高架側道','班車轉乘口','檢修棚','若洲匝道'],
  wakasu:['海堤觀景台','浮橋入口','東浮橋','大橋橋腹','西側維修台','西浮橋坡道','西南灣口'],
  aomi:['北貨櫃列','轉運巷','碼頭電台','東堆場','聯絡道出口','起重機上空','三號泊位'],
};
function route(district,pts,secs,par){
  return {district,pts,secs,advance:waypoints[district],cp:[2,4,6],arena:105,fin:52,par,waveDeadline:18,waveGap:3};
}
// A live operator can call its own reserves once. Sight lines are open from the previous junction.
function relay(name,x,z,unit,wave,after,motion={}){
  return {name,kind:'grunt',x,z,call:{unit,wave,after},...motion};
}
const CHAPTERS=[
  {...tokyo,name:'水位差',en:'THE LOCK',fieldLabel:'東京・小名木川',music:1,score:'ridgeline',tier:1,
    brief:['江東救難隊的斑鳩駕駛一台港勤機。過去，他替擱淺的駁船脫困。今天港勤隊在右臂裝上了一門精密長砲。','扇橋閘門旁忽然響起他熟悉的絞盤敲擊聲。三號工作艇的輪機長還活著，但巡弋機守住了出河的路。'],
    tip:'找高處開鏡。開一槍，換一棟樓。',
    start:[[deck,'別把我當沉船。有人用岸上的喇叭在替我報平安。'],[pilot,'記得我們試絞盤怎麼數嗎？我數一，你數二。']],
    end:[[pilot,'一。'],[deck,'二。這才是我的頻道。河口還有四艘拖船，先去找他們。']],
    route:route('lock',[[-480,-260],[-320,-260],[-320,-100],[-160,-100],[-160,60],[0,60],[160,60],[320,60]],[
      {at:1,amb:'grunt@out',posts:[{kind:'grunt',name:'長街哨機',x:209,z:-260,call:{unit:'側街巡機',wave:'grunt@side',after:14}}],tip:'沿幹道開鏡，擊破遠端哨機以阻斷增援'},
      {at:2,through:true,amb:'grunt@side tank@out',go:[[deck,'閘門巷裡有第二隊。穿過路口就好，我能跟上。']],tip:'穿過堤內路口，甩開封街車'},
      {at:3,amb:'grunt@out',amb2:'brawler@side grunt@drop',tip:'沿窄街擊退截擊機，留意第二組從後巷進場'},
      {at:4,amb:'tank@out',strike:true,boss:{kind:'grunt',name:'假訊號發射機',where:'out',ap:1.35},tip:'擊毀發射機，中止冒名廣播',clear:[[deck,'二號缸還是會抖。聽見了嗎？東閘在升，我要過去了。']]},
      {at:5,amb:'heavy@out grunt@side',posts:[relay('東閘監聽機',531,60,'攔河車隊','tank@side*2',12)],tip:'沿閘門外的直街找監聽機，截斷岸邊增援'},
      {at:6,amb:'grunt@side brawler@out',amb2:'tank@out*2',tip:'泊位有兩輛戰車縱列入場；按 E 裝填貫穿彈'},
      {at:7,amb:'tank@out grunt@side',boss:{kind:'heavy',where:'out',name:'岸線封鎖機',ap:1.25},tip:'讓三號艇聽見岸上回話，擊破封鎖機'},
    ],420)},
  {...tokyo,name:'佃島的燈窗',en:'LIT WINDOWS',fieldLabel:'東京・佃',music:2,score:'encircled',tier:2,
    brief:['四艘拖船都亮著航行燈，岸上的住宅卻逐棟熄燈。每熄一棟，就有一艘改報「無人生還」。','輪機長認得其中一艘。那是她兒子第一次當班的船。斑鳩沿著堤岸往西找發訊的敵機。'],
    tip:'塔樓之間交叉射擊，別在同一棟開第二槍。',
    start:[[deck,'他小時候怕黑。現在反而是我手在抖。約好了，每條船回話，就點亮一排窗。']],
    end:[[dispatcher,'四艘都回話了。有人把船員名字從出港表上劃掉了。'],[pilot,'把原來的表留在你桌上。一個字也別擦。']],
    route:route('tsukuda',[[480,60],[320,60],[320,-100],[160,-100],[160,-260],[0,-260],[0,-100],[-160,-100],[-160,60],[-320,60]],[
      {at:1,amb:'grunt@out grunt@side',posts:[{kind:'ace',name:'河岸抄頻哨',x:-330,z:60,slide:38}],tip:'橋頭哨機正在橫移，沿河岸瞄準後放開右鍵'},
      {at:2,amb:'tank@out grunt@drop',amb2:'brawler@side',tip:'進入住宅背街，逼近轉角的裝甲車',clear:[[dispatcher,'第一艘收到。東邊亮了。']]},
      {at:3,amb:'grunt@side',strike:true,boss:{kind:'ace',where:'drop',name:'第一抄頻機',ap:1.05},tip:'攔截第一台抄頻機'},
      {at:4,flight:true,altitude:48,through:true,amb:'ace@drop heli@rise*2',go:[[pilot,'我從雙塔上空切過去。第二艘，跟著窗燈轉向。']],tip:'升到 48 公尺，飛越住宅街的攔截網'},
      {at:6,amb:'tank@side grunt@out',amb2:'heavy@out',posts:[relay('斷電機',-557,-260,'追擊隊','ace@drop brawler@side',12,{slide:39})],go:[[dispatcher,'轉彎以前先往西看。斷電機快要叫來追兵了。']],tip:'沿長街截斷呼叫，再折回內街',clear:[[deck,'第三排亮了。最後還有他。']]},
      {at:7,amb:'brawler@side*2',strike:true,boss:{kind:'tank',where:'out',name:'抹號指揮車',ap:9},tip:'擊破指揮車，讓最後一艘拖船回話',clear:[[deck,'我兒子說了一句「不要跟媽媽說我哭了」。好。他長大了。']]},
      {at:9,amb:'heavy@out heli@rise',amb2:'ace@side grunt@out',tip:'沿河岸打開通往豐洲的水路'},
    ],450)},
  {...tokyo,name:'船台上的空位',en:'DRY DOCK',fieldLabel:'東京・豐洲',music:3,score:'supply',tier:3,
    brief:['拖船在豐洲舊造船區靠岸。敵方想帶走的不是貨物，而是能操作遠洋登陸艇的這批人。','舊船台旁有兩組機體在輪流交接人員名單。輪機長要斑鳩切斷交接，自己帶船員走。'],
    tip:'先攔縱隊，再清屋頂上的重裝哨。',
    start:[[deck,'這條纜是我帶你上第一天班時打的。你還會解嗎？'],[pilot,'會。妳去叫人，我來解。']],
    end:[[deck,'三號艇上的空位留給你。'],[pilot,'我還沒決定要上。'],[deck,'我知道。所以留著。']],
    route:route('toyosu',[[-480,60],[-320,60],[-160,60],[-160,-100],[0,-100],[0,-260],[160,-260],[160,-100],[320,-100],[320,60]],[
      {at:1,amb:'tank@out grunt@side',posts:[{kind:'heavy',name:'船台望哨',x:370,z:60}],tip:'把握船台直線射界，削掉望哨的肩砲'},
      {at:2,amb:'brawler@out*2',amb2:'heli@rise',tip:'短街內用左鍵平射，留意船台上方的增援'},
      {at:3,amb:'grunt@side heavy@out',strike:true,boss:{kind:'tank',where:'out',name:'名單轉送車',ap:12},tip:'擊破轉送車，截斷交接'},
      {at:4,through:true,amb:'ace@drop tank@out grunt@side',go:[[deck,'名單搶回來了。順著吊臂往前衝，別跟他們纏鬥！']],tip:'繞過舊船台，讓領班帶船員離開'},
      {at:6,amb:'heavy@out brawler@side',amb2:'tank@out*2',
        posts:[relay('抄錄機・甲',612,-100,'東側車隊','tank@side*2',14),relay('抄錄機・乙',696,-100,'空中追兵','heli@rise ace@drop',14)],
        go:[[dispatcher,'正東兩台排成一直線。第一台一停，後面就會替它發報。']],tip:'裝填貫穿彈，沿廠房長街截斷雙機交接'},
      {at:7,flight:true,altitude:55,amb:'heli@rise grunt@side',strike:true,boss:{kind:'heli',where:'far',name:'提名機',ap:12},tip:'起飛追擊還在抄錄呼號的提名機'},
      {at:9,amb:'ace@out brawler@side',amb2:'heavy@drop heli@rise',tip:'清掉追進船塢的最後一組敵機'},
    ],490)},
  {...tokyo,name:'高架下的末班車',en:'UNDER THE VIADUCT',fieldLabel:'東京・新木場',music:3,score:'ravine',tier:3,
    brief:['出發前，三號艇還少一位領航員。他被困在新木場高架下的維修班車上。','班車沿著橋柱間的道路移動，壓著車尾的追兵從東側一路換班。斑鳩聽著車上乘客接力報出經過的柱號。'],
    tip:'追兵沿街追班車，從側面高處打掉它們。',
    start:[['領航員','誰叫你們回來的？我的位子給別人坐。'],[deck,'我點了名。那個位子是你的。']],
    end:[['領航員','港裡那條航道我認得。我去領航，你們可別掉隊。']],
    route:route('rail',[[480,-420],[320,-420],[320,-260],[160,-260],[0,-260],[0,-100],[-160,-100],[-320,-100],[-320,60]],[
      {at:1,amb:'tank@out',amb2:'grunt@out*2',posts:[{kind:'grunt',name:'高架路口哨機',x:-365,z:-420}],tip:'沿高架側道開鏡擊破路口哨機，再替班車清路'},
      {at:2,through:true,amb:'ace@side grunt@out',go:[['領航員','第一排橋柱，班車進來了。從右邊超過我！']],tip:'穿越第一排橋柱，以側街分開敵機'},
      {at:3,amb:'heavy@out',strike:true,boss:{kind:'brawler',where:'out',name:'咬尾一號',ap:1.45},tip:'打掉咬尾一號的推進器，從班車車尾夾擊'},
      {at:4,through:true,amb:'grunt@side*2 heli@rise tank@out',go:[['領航員','過了十二號柱。我不煞車了，你也別停！']],tip:'折向沿線道路，與班車一起突破追兵'},
      {at:5,amb:'tank@out heavy@side',amb2:'ace@drop',posts:[relay('換班機',-662,-260,'截車組','brawler@side*2',10)],go:[[deck,'往西看。換班機正在報你們的位置。']],tip:'截斷換班機的呼叫，再走橋柱間的空檔'},
      {at:7,amb:'ace@out brawler@side',strike:true,boss:{kind:'heavy',where:'out',name:'咬尾二號',ap:1.5},tip:'擊破尾隨班車的重機，讓領航員脫身'},
      {at:8,amb:'heavy@out heli@far',amb2:'grunt@drop*2 brawler@side',tip:'掃清往若洲的出口'},
    ],480)},
  {...tokyo,name:'富士在左舷',en:'WESTERN HORIZON',fieldLabel:'東京・若洲',music:4,score:'airfield',tier:4,
    brief:['若洲海面放晴，領航員從駕駛室指給你看西南邊的富士山。輪機長認出那是第一次帶兒子出海時，兩人約好回港就要找的山。','一道假返航命令突然把船隊拆成兩列。東京港臨海大橋一帶已有敵方飛行器在等失散的船。'],
    tip:'橋面和海堤都能架槍，小心巡空機。',
    start:[['領航員','斑鳩，往西南看。今天能看到富士。'],[deck,'我也看見了。這次我要親自把船開回來。']],
    end:[['三號艇','兩列船都已轉向。青海有人發出最後一組假命令。'],[pilot,'這次我上船。把絞盤旁的位置空給我。']],
    route:route('wakasu',[[480,60],[320,60],[160,60],[160,255],[160,370],[28,370],[28,112],[-160,60],[-480,60]],[
      {at:1,amb:'grunt@out',posts:[{kind:'heavy',name:'橋面重播機',x:-284,y:32.25,z:359,call:{unit:'橋面巡防',wave:'heli@rise*2',after:11}},{kind:'grunt',name:'橋面前哨機',x:-74,y:32.25,z:359}],tip:'從海堤狙擊橋上兩台敵機。輪機長等待海面回訊',go:[['領航員','橋面有兩台敵機。看它們肩上的訊號燈，橋要留給大家走。']]},
      {at:2,flight:true,altitude:38,through:true,amb:'heli@rise*2 ace@drop',go:[['領航員','兩列船正在繞橋。從海堤上空切入浮橋入口！']],tip:'飛過海堤，從浮橋入口俯衝回棧橋'},
      {at:3,amb:'heli@rise',strike:true,boss:{kind:'ace',where:'out',name:'中繼機・回聲',ap:1.2},tip:'走上分節浮棧橋，擊破前方的回聲機，切斷假令'},
      {at:4,amb:'brawler@deck grunt@deck',amb2:'brawler@deck',tip:'橋腹下的維修平台遭到近襲，改用平射迎擊'},
      {at:5,through:true,amb:'grunt@deck brawler@deck heli@rise',go:[[deck,'第二列已經過橋。西邊的出口還能走，快！']],tip:'沿橋腹橫向移動，從維修台西側突破'},
      {at:6,amb:'tank@out*2 brawler@side',amb2:'heavy@drop',tip:'從另一端浮棧橋回岸，推回封住出口的裝甲隊'},
      {at:8,amb:'heli@rise',boss:{kind:'ace',name:'逆光',ap:1.7,post:{x:-898,y:61,z:452,slide:88,air:true},halfWave:'grunt@side*2',half:[['逆光','我換航線了。你還跟得上嗎？']]},tip:'西南灣口的逆光正在橫移；瞄準推進器，讓兩列船會合'},
    ],535)},
  {...tokyo,name:'最後一根纜',en:'CAST OFF',fieldLabel:'東京・青海碼頭',music:5,score:'stronghold',tier:5,
    brief:['兩列船在青海靠齊。登陸艇的名冊上寫著神戶，三號艇的輪機長卻握著一紙要她留港的命令。','斑鳩認出命令上失蹤者的簽名。只要打掉仍在發送假令的旗機，船員就能自己回答要不要出航。'],
    tip:'每一槍都會引來砲火。打完就走。',
    start:[[pilot,'這趟沒有領班替你們點名。要出航的，自己回答。'],[deck,'三號艇，第一個。']],
    end:[['三號艇','全員到齊。鬆最後一根纜。'],['白隼','我是神戶第三裝甲連的白隼。我在港外等你們。'],[pilot,'我是斑鳩。給我們留一條靠左的路。']],
    route:route('aomi',[[-480,-420],[-320,-420],[-320,-260],[-160,-260],[0,-260],[0,-100],[160,-100],[160,60],[320,60],[480,60]],[
      {at:1,amb:'grunt@side',amb2:'tank@out*2',posts:[{kind:'heavy',name:'封港砲機',x:442,z:-420}],tip:'貨櫃列盡頭有封港砲機；擊破肩砲再向前推進'},
      {at:2,through:true,amb:'brawler@side*2 ace@drop',go:[[deck,'第一列轉向了，沿貨櫃列穿出去。']],tip:'穿出貨櫃列，甩開兩側的攔截隊'},
      {at:3,amb:'grunt@out heli@rise',strike:true,boss:{kind:'tank',where:'out',name:'離港令發送車',ap:16},tip:'打掉發送車，讓船上聽見真正的點名'},
      {at:4,amb:'heavy@out*2',amb2:'brawler@side heli@rise',tip:'翻過重裝防線，由吊臂下方推進'},
      {at:6,amb:'tank@out*2 ace@side',amb2:'heavy@drop',
        posts:[relay('留港令・東',655,-260,'東側封鎖隊','tank@out*2',12),relay('留港令・西',-685,-260,'西側飛行隊','ace@drop heli@rise',12)],
        go:[[dispatcher,'東西兩端都在發報。先切斷哪一邊，由你決定。']],tip:'從堆場路口截斷東西頻道，阻止兩路援軍'},
      {at:7,flight:true,altitude:80,amb:'heli@rise*2 grunt@out',amb2:'ace@out tank@side',go:[[deck,'我看見白隼的燈號了。升過吊臂，找港外那道光！']],tip:'起飛越過吊臂，迎擊海側增援'},
      {at:9,amb:'brawler@side heli@far',boss:{kind:'heavy',where:'out',name:'空印',ap:2.1,escort:{kind:'ace',where:'drop',name:'空印・護幕'},halfWave:'ace@drop',lowWave:'tank@out*2',half:[['空印','停船。這是你親口下的命令。'],[pilot,'我就在這裡。你轉過來，看著我說。']]},tip:'先打掉護幕，再擊破空印，讓三號艇出港'},
    ],590)},
  {name:'神戶登陸戰',en:'THE LEFT FLANK',fieldLabel:'神戶外港・左翼',pilot,battlefield:'landing',frontline:'landing',route:LANDING_ROUTE,music:5,tier:5,
    tip:'登陸艇上就能開鏡。先打掉岸防重裝的肩砲可提前放行第二列；外港頭目露出推進器時，僚機會跟進集火。',
    brief:['斑鳩先隨第三裝甲連打過神戶山麓。今天，從東京開來的三號艇終於也到了，排在第二列。艏門前，斑鳩靠上左舷，向身旁的蒼焰與白隼點頭。','零號要你選位置。你看見左岸的一排絞纜樁，想起小名木川的第一天。','先讓第二列能靠岸，再穿過海堤、奪下基地。三號艇的頻道會一路開到指揮塔。'],
    start:[[pilot,'艇靠岸我走左邊。'],['白隼','右邊我來。'],[deck,'三號艇在你們後面。我來數一。']],
    end:[[pilot,'二。三號艇，指揮塔已接通。'],[deck,'靠岸了。這一次，我自己點名。'],['零號','東京來的各位，歡迎抵達神戶。']]},
];
// 東京六關走潛伏狙擊；最後一關是神戶登陸戰
export const IKARUGA_STAGES=CHAPTERS.map(D=>D.route.district?{...D,front:stalk(D.route.district)}:D);
