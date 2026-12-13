// Coordinates refer to objects in district.js. Only the two lookout stops
// require gaining height. The route can be explored in either direction.
const wiki='https://zh.wikisource.org/wiki/';
const sources={
  site:['陝西歷史博物館 · 大唐西市遺址考古','https://www.sxhm.com/info/industry/detail/13160.html'],
  digs:['龔國強、李春林 · 唐兩市考古','https://www.cass.cn/xueshuchengguo/wenzhexuebulishixuebu/201701/t20170106_3372549.shtml'],
  male:['中國國家博物館 · 陶男俑','https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252268.shtml'],
  tiling:['陳根遠 · 中國古代瓦當藝術觀覽','https://news.gmw.cn/2023-02/27/content_36392044.htm'],
  tower:['陝西歷史博物館 · 唐闕樓圖','https://www.sxhm.com/collections/detail/9972.html'],
  office:['唐六典 · 卷二十 · 兩京諸市署',wiki+'唐六典_(四庫全書本)/卷20'],
  edict:['唐會要 · 卷八十八',wiki+'唐會要/卷088'],
  coin:['舊唐書 · 卷四十八 · 食貨志',wiki+'舊唐書/卷48'],
  paper:['故宮博物院 · 國詮楷書善見律卷','https://www.dpm.org.cn/collection/handwriting/231479.html'],
  silk:['唐代帛練行 · 大谷文書釋文','https://opac.ryukoku.ac.jp/iwjs0005opc/bdyview.do?bodyid=TD32084218&elmid=Body&fname=sekaibk_057_004.pdf&loginflg=on&once=true#page=5'],
  city:['唐兩京城坊考 · 校補記',wiki+'唐兩京城坊考/06'],
  year:['資治通鑑 · 卷二一五',wiki+'資治通鑑/卷215'],
  reign:['舊唐書 · 卷九 · 玄宗本紀',wiki+'舊唐書/卷9']
};

export const stops=[
  {id:'robe',x:-4.1,z:29.5,y:0,title:'旅人衣冠',place:'東大街南段',kind:'文物類比',
    see:'從幞頭到領緣，逐處查看沈硯的行裝。',
    finding:'幞頭與圓領窄袖袍，在唐代陶男俑上也看得到。',
    why:'國博這件唐俑穿圓領窄袖袍，頭上裹的叫「幞頭」，腳上還穿著高靴。這身打扮也見於不同身分的唐人。',
    limit:'沈硯的藍袍、織紋和斜帶由美術設計，不能用來推定他的官階。',refs:['male']},
  {id:'silk',x:-6.9,z:24.5,y:0,title:'絹行付帳',place:'帛旗下',kind:'制度文獻',
    see:'帳上那兩字像極了我的字。挪動朱色摹本，對齊墨跡。',
    finding:'署名旁記著「生絹壹疋」。開元二十年，朝廷曾下令錢帛兼用。',
    why:'開元二十年（732）朝廷要求綾羅絹布等與錢兼用。敕令還抱怨店家索要現錢，恰好讓我們聽見法令和日常交易間的落差。',
    limit:'攤上寫的「生絹壹疋」，就是生絹一匹。這種寫法見於交河文書。長安店址、帳卷和這場爭執均為創作。',refs:['edict','city','silk']},
  {id:'drain',x:-7.38,z:15.1,y:0,title:'溝邊木樁',place:'香鋪前',kind:'考古實證',
    see:'水裡有道黑影。沿溝壁查兩處木構，看看水怎麼留在溝裡。',
    finding:'木板護壁，立柱支撐。此處路溝到了較晚時期，改用磚砌。',
    why:'西市東北十字街的路溝曾經重修。早期木板外立柱，後來溝底鋪磚，兩側也用磚砌。朽木和柱洞讓研究者能追溯消失的舊溝。',
    limit:'遊戲採用早期木護壁。考古分期能辨別前後，仍難確定這一小段溝渠在 742 年的每處細節。',refs:['site']},
  {id:'ruts',x:3.25,z:17,y:0,title:'車輪過處',place:'木車旁',kind:'考古實證',
    see:'車輪在土上壓出兩道痕。調整輪距，讓兩輪同時落進轍裡。',
    finding:'西市曲巷也有車轍。貨車可能一路駛進了店後。',
    why:'發掘的東北十字街路面是車馬長期碾壓的土路，主街寬約 16 公尺。兩條較窄的南北向曲巷裡也發現了車轍，貨運很可能深入店後。',
    limit:'車轍能指向交通活動。車型、輪距和 742 年的路面細節均為推演。',refs:['site','digs']},
  {id:'cash',x:6.8,z:24.5,y:0,title:'餅錢疑案',place:'餅鋪前',kind:'出土物與紀年',
    see:'在兩枚方孔錢上輕擦，拓出錢文，比對初鑄年代。',
    finding:'開元通寶初鑄於 621 年，乾元重寶到 758 年才問世。天寶元年還差十六年。',
    why:'開元通寶在唐高祖武德四年（621）已經發行，比唐玄宗的開元年號還早。唐肅宗到乾元元年（758）才下詔另鑄乾元重寶。',
    limit:'買餅是虛構情境，錢文為現代摹寫，非原器拓本。同一遺址裡可以留下好幾代人的物品，兩種錢的流通年代得分開核對。',refs:['coin','site']},
  {id:'price',x:6.8,z:14.5,y:0,title:'市署估價',place:'酒旗下',kind:'制度文獻',
    see:'市署把貨價分作三等。把官印移到上、下兩欄之間的中價欄。',
    finding:'《唐六典》規定，與官府交易用中價。街上的買賣未必照這個價。',
    why:'市署掌管市場交易，區分貨物品質，定出三等估價。與官府交易時取中價，估算贓物價值也用同一基準。',
    limit:'印記和簿冊格式均為示意。條文特別指明適用場合。不能推論街上每一筆零售都按中價成交。',refs:['office']},
  {id:'grid',x:0,z:0,y:0,title:'井字大街',place:'十字街心',kind:'考古實證',
    see:'市圖折散了。左右移動下半張，讓南北的兩條大街接起來。',
    finding:'兩縱兩橫分成九區。你站在東北十字街，腳下只是西市的一角。',
    why:'西市南北約 1,031 公尺，東西約 927 公尺。四條大街排成「井」字。按位置取名，東大街沿南北走，北大街反而沿東西走。',
    limit:'眼前只取東北十字街一帶，範圍約 110 公尺見方。市門和樓閣的距離已縮短。',refs:['site']},
  {id:'gems',x:24.5,z:-6.9,y:0,title:'異域來客',place:'北大街香鋪',kind:'文獻與考古',
    see:'香鋪的塵土下，有兩點異色。拂去浮土，讓石頭透出光來。',
    finding:'西市出土過藍寶石與紫水晶。僅憑寶石，還推不出商旅走過的路。',
    why:'故事留下人們對波斯邸的記憶，出土物則證明寶石曾在這裡出現。要追到礦區和商路，還需要材料分析、出土地層或交易記錄。',
    limit:'寶石形狀僅供示意。眼前的香鋪位置並無證據指向波斯邸或寶石出土地。',refs:['city','site']},
  {id:'gate',x:47,z:0,y:0,title:'門樓與闕',place:'東側門道',kind:'文物類比',
    see:'從柱腳向上，找出托住簷口的朱柱和橫木。',
    finding:'門樓借鑑懿德太子墓《闕樓圖》。畫中的闕，原是宮門前的禮制建築。',
    why:'闕樓是宮門前顯示身分與禮制的建築。懿德太子獲得「號墓為陵」的禮遇，壁畫中便出現規格格外高的三出闕。',
    limit:'壁畫能幫助理解唐代建築形象，不能當作西市門的測繪圖。門樓的位置與輪廓由遊戲設計。',refs:['tower']},
  {id:'yard',x:30.8,z:-22.6,y:2.25,title:'牆頭望坊',place:'東北院牆',kind:'考古實證',route:'從香鋪西側的窄巷進入店後，沿矮牆走到標記下，面向牆按空白或「攀」。',
    see:'移去浮土。骨簪旁邊還埋著一堆碎屑。',
    finding:'骨器和成堆的加工廢料一同出土，說明西市裡也有工匠做活。',
    why:'西大街中段偏南一帶，考古人員發現精製骨器、加工痕跡和集中堆放的骨料廢屑。這讓我們看見市場裡也有生產活動。',
    limit:'確切發現地在西大街。眼下是東北街區，借這處院落和骨簪示意圖說明店鋪與作坊的關係。',refs:['site','digs']},
  {id:'well',x:21,z:-27.3,y:0,title:'井口殘痕',place:'東北曲巷',kind:'考古實證',route:'沿東北街區兩排鋪子間的小巷往北走，在井邊停下。',
    see:'察看井口與木架，看看哪些痕跡可能留到千年以後。',
    finding:'在兩市發現的土井多在作坊區。井口已殘，難以確定當年如何汲水。',
    why:'兩市發掘見到許多直接挖入生土的井，多在房後作坊區。數量較少的磚井見於道旁。井口已殘，取水設備難以確知。',
    limit:'場景的井欄和木架是想像復原。井裡藏鏡的情節也出自故事。',refs:['digs']},
  {id:'tiles',x:-24.5,z:-13.8,y:5.56,title:'瓦上看街',place:'北大街屋脊',kind:'考古實證',route:'回到十字街，沿北大街向西。對著標記下的屋簷按空白或「攀」，上去後往屋脊走。',
    see:'沿著屋面下移圓形瓦當，裝到簷口那片筒瓦的前端。',
    finding:'板瓦承水，筒瓦覆縫。簷口筒瓦前端垂下的瓦件叫瓦當。',
    why:'板瓦凹面朝上，筒瓦蓋住相鄰兩行板瓦間的接縫。簷口筒瓦前端垂下的圓形或半圓形瓦件叫瓦當，從街上抬頭最容易認出。',
    limit:'瓦件能幫忙辨認屋面做法。屋脊高度、坡度和攀簷動作是遊戲設計。',refs:['site','tiling']},
  {id:'wares',x:-6.75,z:-24.5,y:0,title:'陶鋪碎片',place:'東大街陶鋪',kind:'考古實證',
    see:'碎罐上有兩道弦紋。把右邊的殘片推回去，接上斷紋。',
    finding:'出土物中最常見的是日用品。碗盆罐甕，藏著西市平常的一天。',
    why:'這批出土物以日用品為主。日常碎片和建築構件、工具、錢幣一起，讓我們得以討論儲物、加工與買賣等不同活動。',
    limit:'容易破碎、容易保存的東西，可能更常留下痕跡。出土件數無法直接換算每家店的銷量。',refs:['site']},
  {id:'date',x:6.7,z:-34.5,y:0,title:'帳上紀年',place:'北段酒鋪',kind:'編年史料',
    see:'帳首沾了灰。輕拂紙面，辨認「天寶元」後的那個字。',
    finding:'帳上寫「天寶元年」。到了兩年後，玄宗才下令改「年」為「載」。',
    why:'《資治通鑑》把 742 年繫於天寶元年。《舊唐書》記載到天寶三載正月才宣布改「年」為「載」，兩件事相隔兩年。',
    limit:'能在紙上寫嗎？國詮在貞觀二十二年（648）就用紙抄寫《善見律》，比這一年早九十四年。遊戲裡的七月帳卷是創作。',refs:['year','reign','paper']},
  {id:'bell',x:0,z:-49,y:0,title:'散市之聲',place:'北側門道',kind:'制度文獻',
    see:'親手擊鼓、鳴鉦。聽一回西市從日午到將暮的兩種信號。',
    finding:'《唐六典》載，日午擊鼓聚市，日落前七刻擊鉦散市，各三百聲。',
    why:'《唐六典》記下兩組節奏。日午擊鼓三百聲，召集人群。到日落前七刻，改敲金屬樂器「鉦」三百聲，讓眾人散去。',
    limit:'音色是遊戲擬音，次數與時刻來自制度規定。實際某一天是否準時執行無從得知，未時空無一人的西市是故事謎團。',refs:['office']}
];

const leads=[
  '幞頭的繫帶垂在肩後。從領口到靴筒，這身行裝透露了多少唐人的日常？',
  '旅人解下行囊，拿出一匹絹來付帳。掌櫃卻說，他只收現錢。',
  '水沿著街邊的木板流走。溝壁上留下的柱洞，藏著一段修渠的往事。',
  '木車停在路旁，土裡的兩道深痕一路延伸到店後。',
  '買餅找回兩枚銅錢，其中一枚，竟要等到十六年後才會出現。',
  '同一種貨物，市署的簿子上為何列著三種價格？',
  '兩條大街在腳下相交。若從高處看，整座西市會是什麼形狀？',
  '香旗下吹來一陣風。唐人筆下的波斯邸，和出土的寶石有什麼關聯？',
  '朱柱撐起高簷。尋找門樓的來歷，得先走進一座唐代墓葬。',
  '翻上院牆，看看熱鬧鋪面背後，工匠曾經留下什麼。',
  '井口殘缺，木架早已朽去。井壁上的痕跡還能告訴我們多少？',
  '登上屋脊，順著一行行灰瓦望向簷口。瓦當藏在哪裡？',
  '遠方來的珍寶令人驚嘆，陶鋪裡的尋常器皿卻更貼近一日三餐。',
  '新帳翻開第一頁。這一年，長安人應該怎麼落筆？',
  '未時的西市空無一人。照市署的規矩，散市的聲音應該何時響起？'
];
const number=i=>String(i+1).padStart(2,'0');
const paths={
  robe:'M24 10Q32 13 40 10L49 16L59 36L50 41L43 27L48 55H16L21 27L14 41L5 36L15 16Z M24 10C24 24 40 24 40 10 M19 32H45M18 36H46M25 36L22 55M31 36L30 55',
  silk:'M12 18L43 10Q52 9 53 18T47 29L18 36 M16 36Q6 36 6 26T16 17Q25 17 25 26T16 36 M16 31C9 31 9 21 16 21C21 21 21 27 16 27 M25 27Q25 47 12 50L43 54Q55 47 53 19 M23 40L51 43M19 46L48 49',
  drain:'M5 23H19V42H45V23H59M5 18H23V38H41V18H59M15 13V49M49 13V49M23 31Q28 28 32 31T41 31M5 30L11 26M5 37L11 33M53 33L59 29M53 40L59 36',
  ruts:'M32 7A25 25 0 1 0 32.1 7 M32 12A20 20 0 1 0 32.1 12 M32 27A5 5 0 1 0 32.1 27 M32 12V27M32 37V52M12 32H27M37 32H52M18 18L28 28M36 36L46 46M18 46L28 36M36 28L46 18',
  cash:'M32 5A27 27 0 1 0 32.1 5 M32 9A23 23 0 1 0 32.1 9 M26 26H38V38H26Z M23 23H41V41H23Z',
  price:'M13 11H51M32 8V51M9 16H55M16 16L7 36H25L16 16 M48 16L39 36H57L48 16 M7 36Q16 48 25 36M39 36Q48 48 57 36M27 51H37L44 57H20Z',
  grid:'M10 6H54V58H10Z M22 6V58M26 6V58M38 6V58M42 6V58M10 21H54M10 25H54M10 39H54M10 43H54',
  gems:'M5 25L17 12H47L59 25L32 55Z M5 25H59M17 12L22 25L32 55L42 25L47 12M22 25L32 12L42 25',
  gate:'M5 22L15 20L32 10L49 20L59 22L55 26H9Z M12 26V50H52V26M17 26V50M47 26V50M25 50V34H39V50M5 55H59M28 55H36M20 18H44',
  yard:'M3 23L21 12L39 23M9 21V34M33 21V30M6 34L58 26V31L6 39Z M10 39V55L54 48V32M15 44L32 41M42 43L49 42',
  well:'M10 39L32 32L54 39L32 46Z M10 39V49L32 56L54 49V39M32 46V56M15 37V13H49V37M10 13H54M15 20L22 13M49 20L42 13M32 13V35',
  tiles:'M6 41L19 12H60L52 41M6 41Q12 46 18 41Q24 46 30 41T42 41T54 41 M18 41L30 12M30 41L41 12M42 41L51 12M6 38A4 4 0 1 0 6.1 38M30 38A4 4 0 1 0 30.1 38M54 38A4 4 0 1 0 54.1 38',
  wares:'M22 11Q32 8 42 11V15H22Z M24 15V21C6 28 11 46 22 54Q32 56 42 54C53 46 58 28 40 21V15 M16 30Q32 34 48 30M15 34Q32 38 49 34M19 50Q32 53 45 50',
  date:'M14 8H50V56H14Z M19 4V12M26 4V12M38 4V12M45 4V12M14 19H50M33 24V42M23 29H42M23 35H42M26 35V42M21 42H44M33 42V49',
  bell:'M5 51H59M11 51V9H53V51M7 9H57M26 9V17M38 9V17M32 16A15 15 0 1 0 32.1 16 M32 27A4 4 0 1 0 32.1 27'
};
function seal(i){
  const id=stops[i].id;
  return '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="'+paths[id]+'"/>'+
    (id==='grid'?'<circle cx="40" cy="23" r="4" fill="#a03b23"/>':'')+'</svg>';
}
export function nearby(p){
  return stops.findIndex(q=>Math.abs(p.y-q.y)<1.05 && Math.hypot(p.x-q.x,p.z-q.z)<2.55);
}

export function fieldbook(){
  const key='changan.west-market.v1',seen=new Set(),collected=new Set();
  try{
    const data=JSON.parse(localStorage.getItem(key));
    for(const q of stops){
      if(data?.[q.id]===1||data?.[q.id]===2)seen.add(q.id);
      if(data?.[q.id]===2)collected.add(q.id);
    }
  }catch{} // Storage is optional, including when opening a local file.
  function save(){
    try{localStorage.setItem(key,JSON.stringify(Object.fromEntries([...seen].map(id=>[id,collected.has(id)?2:1]))));}catch{}
  }
  function visit(i){
    const {id}=stops[i];
    if(!seen.has(id)){seen.add(id);save();}
  }
  function collect(i){
    const q=stops[i];
    if(!seen.has(q.id))return false;
    collected.add(q.id);save();return true;
  }
  function next(i=-1){
    for(const set of [seen,collected]){
      for(let d=1;d<=stops.length;d++){
        const j=(i+d)%stops.length;
        if(!set.has(stops[j].id))return j;
      }
    }
    return -1;
  }
  function scenery(i){
    const name=typeof i==='string'?i:stops[i].id;
    const url='./assets/views/'+name+'.jpg';
    return '<img class="vista" alt="" src="'+url+'">';
  }
  function status(i){
    const q=stops[i];
    return collected.has(q.id)?'已取證':seen.has(q.id)?'已踏查':q.y?'登高':'待訪';
  }
  function preview(i,here,track,distance){
    const q=stops[i],visited=seen.has(q.id);
    const action=here===i||visited?'note':'track';
    const label=visited?'重讀見聞':here===i?'就地考察':i===track?'繼續追蹤':'追蹤地點';
    return '<div class="pin-line"><i></i>'+q.place+'<span>'+(i===here?'已抵達':Math.ceil(distance)+' m')+'</span></div>'+
      '<h3>'+q.title+'</h3><p>'+leads[i]+'</p>'+
      '<div class="decisions"><button class="affirm" data-command="'+action+i+'">'+label+' <span>›</span></button>'+
      (visited&&i!==here?'<button data-command="track'+i+'">追蹤地點</button>':'')+'</div>';
  }
  function ledger(tour,track,archive,focus=0,here=-1,distance=0){
    const finished=collected.size===stops.length;
    return '<section class="journal atlas">'+scenery(focus)+
      '<div class="folio"><header><h2>西市見聞</h2><em>長安</em><span class="browse"><kbd>↑</kbd><kbd>↓</kbd> 選擇</span></header>'+
      '<div class="tally"><span>踏查 <b>'+seen.size+'</b> / '+stops.length+'</span>'+
      '<div class="notches">'+stops.map(q=>'<i class="'+(seen.has(q.id)?'filled':'')+'"></i>').join('')+'</div>'+
      '<span>'+(finished?'西市通':'取證 <b>'+collected.size+'</b> 處')+'</span></div>'+
      '<div class="register" role="group" aria-label="考察地點">'+stops.map((q,i)=>
        '<button data-command="pick'+i+'" aria-pressed="'+(i===focus)+'" tabindex="'+(i===focus?0:-1)+'">'+
        '<span class="engraving">'+seal(i)+'</span><span class="serial">'+number(i)+'</span><b>'+q.title+'</b>'+
        '<span class="stamp'+(collected.has(q.id)?' complete':'')+'">'+(track===i?'追蹤中':status(i))+'</span></button>').join('')+'</div>'+
      '<footer>'+(tour?'<button data-command="story">開始劇情探索</button>':track>=0?'<button data-command="unpin">取消見聞追蹤</button>':'')+archive+'</footer></div>'+
      '<div class="prospect" aria-live="polite">'+preview(focus,here,track,distance)+'</div></section>';
  }
  function actions(i){
    const n=next(i);
    return (n>=0&&n!==i?'<button class="affirm" data-command="track'+n+'">下一處 · '+stops[n].title+' ›</button>':'')+
      '<button data-command="journal">'+(n<0?'全卷完成 · 看見聞':'見聞錄')+'</button><button data-command="resume">回街上</button>';
  }
  function article(i){
    const q=stops[i];
    return '<article class="journal reading inspection">'+scenery(i)+'<div class="leaf">'+
      '<div class="loc"><span>西市見聞</span>　'+number(i)+'　／　'+q.place+'</div>'+
      '<header><h2>'+q.title+'</h2>'+seal(i)+'</header>'+
      '<p>'+q.see+'</p><section class="study" data-evidence="'+q.id+'" aria-label="'+q.title+'"></section>'+
      '<div class="finding" role="status"></div>'+
      '<details><summary>'+q.kind+'　·　考證與出處</summary><p>'+q.why+'</p><p class="boundary"><b>復原界線　</b>'+q.limit+'</p>'+
      q.refs.map(k=>'<a href="'+sources[k][1]+'" target="_blank" rel="noopener">'+sources[k][0]+' ↗</a>').join('')+'</details>'+
      '<footer>'+actions(i)+'</footer></div></article>';
  }
  return {seen,collected,visit,collect,next,ledger,preview,scenery,article,actions};
}
