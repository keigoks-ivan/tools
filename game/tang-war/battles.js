import { ranks } from './pass.js';
import { TANG, YAN, kinds } from './war.js';

// Eighteen real battles of the 安史之亂, in order. People, places and turns of events follow
//《資治通鑑》卷217–223; the four women and 阿七 are ours. North of the screen is always −z.
import { all, calm, rush, waves, hold, parley, pull, column, wall, cover, search, shieldwall, clash, heads, charge, sneak, ambush, drumming, guess, pursue, grab, herd, lead, beacons, asleep } from './plays.js';
import { field as ward } from './ward-plan.js';
import { field as siege } from './siege-plan.js';
import { field as shoal } from './shoal-plan.js';
const {sin,cos,PI,hypot,min,max,abs,round}=Math;
const left=L=>L.filter(u=>u.alive&&!u.leave).length;
// 阿七 fights at his sister's shoulder from the moment they find him until he turns back.
const brother=(m,x=m.h.x+3,z=m.h.z+4)=>{if(!m.qi||m.qi.gone)m.qi=m.lead('qi',x,z,{hp:4000,power:.6,follow:{x:3.4,z:-4.5}})};

export const battles=[
{ id:'tongguan',chief:'wang',morale:30,titles:{wang:'哥舒翰的馬軍都將'},title:'潼關',sub:'靈寶峽谷',year:756,date:'六月',act:'一、家沒了',xy:[474,262],place:'canyon',tier:.68,heroes:['yue','chuan'],
  why:'弟弟阿七在軍隊裡。把鞋交給他，帶他回家。',ally:'王思禮',enemy:'崔乾祐',
  pages:[
    {art:'story/march',head:'西元 755 年，冬天',text:'唐朝太平了一百多年。玄宗皇帝很信任胡人大將安祿山，讓他一個人管北邊三個地方的兵，加起來十幾萬人。\n755 年冬天，安祿山說要進京除掉宰相楊國忠，從范陽起兵往南。一個月，就打下洛陽。下一個，是長安。'},
    {art:'story/farewell',head:'沈照月，賣麵的女兒',text:'她和弟弟阿七一起顧麵攤。官府來抓兵，一家要出一個人。阿七搶著去了。\n「姊，你顧攤子。我很快就回來。」'},
    {art:'story/captain',head:'裴行川，守潼關的隊長',text:'潼關是長安的大門。行川從小在軍營長大。阿七是她隊裡最小的兵。\n「站直。」\n「是，隊長！」'},
    {art:'story/weep',head:'756 年，夏天',text:'潼關守了半年，敵人進不來。皇帝卻下令：不准守了，出去打。\n老將軍哥舒翰拍著胸口大哭，帶兵出關。'},
    {art:'story/shoes',head:'晚了一步',text:'阿七的鞋子破了。照月縫了一雙新的，走了好幾天，送到潼關。\n阿七剛走。\n前面的路很窄，右邊是山，左邊是黃河。她追了進去。'}],
  after:[
    {art:'story/silent',head:'阿七沒有回來',text:'二十萬人出關，回來八千多。行川站在照月面前，說不出話。\n「他把馬給了我。他叫我跟你說……鞋子很合腳。」\n照月低頭，看著手上那雙他換下來的舊鞋。'},
    {art:'story/vow',head:'「我沒有看到他倒下。」',text:'照月看著關外。煙還沒有散。\n「那他就還活著。幫我找到他。」\n行川說：「這條命，我欠你們家。」'}],
  fact:'真的：朝廷逼哥舒翰出關，他大哭一場才走。敵人假裝又少又亂，把唐軍騙進靈寶的窄路，再從山上丟石頭和木頭，用草車放火。同羅騎兵從南山繞到後面。關外三條壕溝，掉下去的人把溝填滿了。編的：照月、行川、阿七，崔乾祐站在山上下令，還有在溝口擋敵人、護送傷兵和三度交鋒。',
  field:{w:17,n:-120,s:112},lanes:[-9,0,9],start:{x:0,z:46},tide:{yan:.40,tang:.30},
  setup(m){m.wang=m.lead('wang',-6,40,{hp:800,home:{x:-6,z:22}})},
  parts:[
    {id:'in',scene:'meet',goal:'跟著大軍往前打',kills:36,front:2,
      enter(m){m.later(10,()=>{ranks(m.w,0,m.h.z-12);m.hint('盾後有弓手！重擊破盾，或繞到陣後。')});m.say('wang','敵人好少，隊伍也亂亂的。大家追！',1);m.say('chuan','不對……他們在騙我們往裡面走。',6)}},
    // 阿七 at last, with a ring of men round him.
    {id:'find',goal:'阿七被圍住了，快去救他',at:{x:0,z:26},front:-4,tide:{yan:.22,tang:.16,quiet:true},rest:1,
      enter(m){const {w}=m,[x,z]=[2,-6];brother(m,x,z);m.qi.home={x,z};m.ring=[...w.squad(YAN,Math.round(22*m.size)+6,x,z,{spread:6,mix:['spear','guard','blade'],goal:{x,z}})];for(const u of m.ring)u.chase=true;m.say('qi','不要過來！我、我有槍！',.4);m.say('yue','阿七——！',3)},
      mark:{x:2,z:-6,r:4},detail:m=>`圍著他的還有 ${left(m.ring)} 個`,bar:m=>1-left(m.ring)/m.ring.length,need:m=>left(m.ring)<=2&&m.dist(m.qi)<9},
    heads('bait','追上去，打倒三個帶隊的',[['yancap',-9,-6,'騙人的小隊長','來追我啊！'],['yancap2',9,-18,'騙人的小隊長'],['yancap3',0,-34,'安祿山親手養的精兵','再往裡面走一點！']],
      {scene:'shoes',at:{x:0,z:8},front:-14,enter:brother,first:['wang','他們一打就跑！別停！'],late:['qi','隊長，你看。山上面……有人。']}),
    {id:'out',scene:'trap',sky:'smoke',goal:'中計了！帶大家往回跑',detail:m=>`逃出去 ${m.saved} 人，要 10 人`,front:-20,tide:{yan:.34,tang:.12,from:'both',chase:.7},at:{x:0,z:0},
      enter(m){
        const {w,h}=m,z=max(-8,min(20,h.z));
        for(const x of [-13,-8,-3,3,8,13])w.fires.push({x,z:z-17+abs(x)*.3,r:3,t:0});
        for(const [x,k] of [[-9,36],[8,50],[-7,66],[10,80]])w.fires.push({x,z:k,r:2.4,t:0});
        brother(m);m.wang.home={x:0,z:96};m.wounded=m.convoy(22,h.x,z+2,[{x:2,z:44},{x:-2,z:60},{x:2,z:74},{x:0,z:104}],10,{hp:290});
        for(const u of m.wounded)u.onArrive=()=>{w.stats.rescued=++m.saved};
        // A different flank and troop type on each retreat. The column keeps moving.
        const flank=w.rand()<.5?-1:1,bows=w.rand()<.5;
        m.later(4,()=>{
          const lead=m.wounded.find(u=>u.alive&&!u.arrived);if(!lead)return;
          const x=flank*14,Z=min(92,lead.z+14);
          const ambush=w.squad(YAN,bows?6:4,x,Z,{mix:[bows?'archer':'rider'],spread:2});
          for(const u of ambush)u.quarry=lead;
          m.hint((flank<0?'西':'東')+'側有'+(bows?'弓手埋伏':'騎兵追擊')+'，護住傷兵！');
        });
        m.say('wang','火！前面的路被燒斷了！',.3);m.say('me','往回跑！受傷的先走！',3.4);w.emit('horn',{foe:true});m.roll=1.5;
      },
      step(m,dt){if((m.roll-=dt)<0){m.roll=m.hard?2:2.7;m.w.roll(21,m.h.z+m.w.r(-4,22),-9,m.w.r(-1.5,1.5),1+m.w.rand()*.35)}},
      mark:{x:0,z:100,r:5},bar:m=>m.saved/10,need:m=>m.saved>=10,fail:m=>m.tooFew()&&'太多人沒逃出來。跟在他們旁邊，先打靠近他們的敵人。'},
    waves('south','騎兵繞到後面了！擋住四波',[['wang','同羅騎兵！他們從南山繞過來了！'],['me','別亂跑！站到我後面！'],['chuan','最後一批了，全部砍下馬！']],
      {at:{x:0,z:66},enter:brother,front:50,from:['behind','ahead','around'],mix:['rider','rider','spear','rider','blade'],n:[20,28,40],captain:'yancap3'}),
    rush('wang','人太多了！你們兩個開路，大家跟著殺出去！',{at:{x:0,z:60},front:46}),
    hold('trench','守住壕溝口，讓大家爬過去',[0,86],40,{at:{x:0,z:84},enter:brother,front:70,help:'大家就爬過去了',first:['wang','關口前面有三條溝，人都掉下去了！幫他們擋一下！'],late:['qi','手給我！上來！'],relief:['wang','最後一隊馬軍，跟我回頭衝一次！'],tide:{from:'ahead',yan:.5}}),
    {id:'cui',scene:'stand',goal:'擋住崔乾祐',detail:m=>m.s.order,at:{x:0,z:84},front:60,tide:{yan:.26,tang:.2},
      enter(m){
        const {w,h,s}=m;if(m.qi)m.qi.gone=true;
        const z=max(40,h.z-24);
        const o=m.foe('cui',0,z,{hp:1250,style:'long',retreat:.3,power:.9,line:'一個都別放回潼關！'});
        s.order='一 · 破陣　重擊破盾，從兩翼切入';
        ranks(w,0,z+5);
        const moves=o.style.moves;
        o.style={...o.style,moves:moves.filter(a=>!a.leap&&!a.again)};
        o.onDefended=()=>{
          w.stats.ripostes=(w.stats.ripostes||0)+1;
          o.counterUntil=w.time+1.5;
        };
        o.threshold=.78;
        o.onPhase=()=>{
          const duel=o.threshold===.78;
          o.threshold=duel?.52:0;
          s.order=duel?'二 · 對刀　看準落刀再擋或閃':'三 · 斷後　避開火線，逼他退兵';
          s.tideOverride=duel?{off:true}:{yan:.38,tang:.2};
          o.bigGap=duel?5:4;o.power=duel?1:1.08;
          o.style={...o.style,moves:duel?moves.map(a=>a.hard?{...a,tell:a.tell+.2}:a):
            moves.filter(a=>a.leap||!a.hard).map(a=>a.leap?{...a,tell:.62}:a)};
          if(duel){
            for(const u of w.units)if(u.side===YAN&&u.alive&&hypot(u.x-o.x,u.z-o.z)<16){u.leave=w.time+.1;u.fade=1.6}
          }else{
            for(const side of [-1,1]){
              w.fires.push({x:side*12,z:o.z+2,r:2.2,t:0});
              w.squad(YAN,6,side*13,o.z-10,{mix:['rider','blade','spear'],spread:3,chase:true});
            }
            w.say(o.who,'兩個小姑娘，擋得住我一萬人？',{side:YAN});
          }
          w.crawl(.42,.5);w.emit('turning',{x:o.x,z:o.z,duel});
        };
        m.say('me','把他還給我！',4);
      }}
  ],won:'能走的，都走了'},

{ id:'changan',chief:'cuig',morale:35,title:'長安',sub:'逃出京城',year:756,date:'七月',act:'一、家沒了',xy:[400,244],place:'ward',tier:.88,heroes:['yue','chuan','hong'],people:['po','su'],
  why:'家裡的人和鄰居還在城裡。去接他們出來。',ally:'崔光遠',enemy:'孫孝哲',
  pages:[
    {art:'story/city',head:'世界上最大的城',text:'那時候的長安，大約住了一百萬人，是全世界最大的城。又直又寬的大街，把城切成一百多個坊，每個坊都有牆。\n天黑的時候街上打鼓，坊門一關，誰都不能再上街，這叫宵禁。西市裡賣香料的、賣馬的、烤胡餅的，從哪裡來的人都有。'},
    {art:'story/flee',head:'皇帝先跑了',text:'潼關一丟，皇帝天沒亮就逃出長安。他沒有告訴大家。\n早上宮門一開，裡面的人亂跑出來。誰也不知道皇帝去哪了。'},
    {art:'story/search',head:'抓人',text:'十天後，燕軍進城。他們一家一家翻，東西全部拿走，還拿著名單抓人。'},
    {art:'story/hide',head:'燕飛紅，商隊的護衛',text:'她在長安長大，爸爸是從西域來的商人。她最會烤胡餅。\n打仗了，有人看到她的臉，就說她是敵人那邊的。\n她沒有走。她把鄰居的小孩藏在自己的店裡。'},
    {art:'story/return',head:'回家',text:'照月和行川走了好幾天，回到長安。\n照月想：阿七要是逃出來，一定會回家。'}],
  after:[
    {art:'story/leave',head:'城門開了',text:'崔光遠帶著十幾個官員，連夜去找新皇帝。鄰居們也都出來了。\n天快亮的時候，王婆婆拉住飛紅，從懷裡拿出一個壓扁的胡餅。\n「一人一半。」\n飛紅咬了一口，眼淚一直掉。她說：「太鹹了。」'},
    {art:'story/east',head:'阿七的消息',text:'一個逃出來的兵說：被抓的人，都往東邊送了，要去洛陽。\n照月往東走。行川跟著。\n「等等我！路上總要有人烤餅吧！」'}],
  fact:'真的：燕軍進城後大搜三天，把老百姓的東西也拿光。崔光遠先替燕軍管長安，後來和長安縣令蘇震帶十幾個人逃走。他到開遠門，派人說「京兆尹來巡門」，守門的人排好隊出來迎接，就被他殺了。那時長安人常常大喊「太子的大軍來了」，燕軍看到北邊有灰塵就想跑。孫孝哲管關中的燕軍，是契丹人。編的：麵攤、王婆婆、那一屋小孩、街上的頭目、鄰居一起從開遠門走，還有孫孝哲追到城門。',
  field:ward,lanes:[-9,0,9],start:{x:-3,z:45},tide:{yan:.40,tang:.10,allies:['spear','spear']},
  parts:[
    {id:'street',scene:'home',goal:'把燕兵趕出這條街',kills:34,front:24,
      enter(m){m.say('hong','小孩都在我後面。一個都別放過來！',1);m.say('yue','這裡是我家。出去！',6)}},
    heads('press','打倒三個抓人的頭目',[['yancap',-17,12,'抓人的頭目','名單上的人，全部帶走！'],['yancap2',17,4,'抓人的頭目'],['yancap3',0,-17,'孫孝哲的親兵','這條街歸我管！']],
      {at:{x:0,z:28},front:4,first:['hong','抓我鄰居的就是那三個。我認得他們的臉！'],late:['yue','還有一個！']}),
    {id:'cages',scene:'cage',goal:'打開三輛囚車',targets:true,front:0,at:{x:0,z:16},rest:2,
      enter(m){m.say('chuan','那邊有囚車！他們在抓人！',.4);
        for(const [x,z] of [[-19,3],[19,1],[0,-20]]){m.squad(YAN,9,x,z,{mix:['guard','spear','blade'],spread:5,goal:{x,z}});
          m.target('cage',x,z,{r:1.5,hp:170,onBreak(){m.folk(6,x,z,[{x:0,z:24},{x:0,z:44}],{wait:false});m.w.emit('cheer');if(!m.thanks){m.thanks=true;m.say('po','飛紅啊……明天，還有胡餅嗎？',1);m.say('hong','有！活著就有！',5.2)}}})}}},
    waves('market','跟崔光遠一起大喊殺敵，打退四波',[['cuig','長安的人，出來！我們打回去！'],['hong','樓上的人在丟瓦片！好啊！'],['me','全部一起上，就一起倒！']],
      {scene:'cuig',at:{x:0,z:8},front:-10,n:[24,32,44],from:['sides','ahead','around'],enter(m){if(!m.cuig)m.cuig=m.lead('cuig',4,10,{hp:900,style:'short',follow:{x:4,z:3}})}}),
    drumming('drums','敲市場的大鼓，把他們嚇跑',[[-11,-11],[11,-11],[0,13]],9,{at:{x:0,z:2},front:-8,first:['cuig','敲大鼓！大家一起喊，太子的大軍來了！'],late:['po','太子的大軍來了！快跑啊！'],done:['yancap','大軍？哪裡？快撤！快撤！'],tide:{yan:.42,tang:.12,chase:.6,from:'sides'}}),
    {id:'escort',sky:'curfew',goal:'帶大家走到城門前',detail:m=>`走到 ${m.saved} 人，要 11 人`,front:-60,at:{x:0,z:4},tide:{yan:.40,tang:.08,from:'both',chase:.35},
      enter(m){const z=min(10,m.h.z+6);m.say('cuig','趁現在！大家跟我走，頭低下。',.5);m.say('chuan','老人走中間。我走最後面。',5);if(!m.cuig)m.cuig=m.lead('cuig',3,z-2,{hp:900,style:'short',follow:{x:4,z:3}});m.convoy(18,0,z,[{x:0,z:-10,spread:.6},{x:0,z:-30,spread:.4},{x:0,z:-63,spread:.4}],11,{hp:110})},
      mark:{x:0,z:-61,r:5},bar:m=>m.saved/11,need:m=>m.saved>=11,fail:m=>m.tooFew()&&'太多鄰居被抓走了。先打追著他們的敵人。'},
    heads('gate','動手！拿下開遠門',[['yancap2',0,-95,'守城門的將官','崔光遠！你騙我們！'],['yancap',-9,-87,'守門的隊長'],['yancap3',9,-87,'守門的隊長']],
      {scene:'gate',at:{x:0,z:-66},front:-82,tide:{yan:.26,tang:.16,from:'behind'},enter(m){m.w.emit('doors',{v:1})},exit(m){m.cheer('城門拿下來了')}}),
    hold('door','守住城門，讓大家出去',[0,-86],48,{at:{x:0,z:-84},front:-70,help:'大家就都出城了',first:['cuig','門開了！老人家走得慢，再撐一下！'],late:['hong','小孩先走！我最後走！'],relief:['cuig','我的人都在這裡了。衝啊！'],foot:true,tide:{tang:.12,from:'behind'},
      enter(m){m.w.emit('doors',{v:1});const go=()=>m.folk(7,m.w.r(-6,6),-67,[{x:0,z:-88,spread:.5},{x:0,z:-104,spread:.14}],{wait:false,hp:400});go();for(const t of [9,18,27,36])m.later(t,go)}}),
    rush('hong','他們全追來了。來啊，一起上！',{at:{x:0,z:-78},front:-62,tide:{yan:.95,tang:.08,chase:1,from:'behind'}}),
    {id:'sun',scene:'sun',goal:'擋住孫孝哲',detail:'打倒他，大家才能走遠',at:{x:0,z:-78},front:-62,tide:{yan:.38,tang:.14,from:'behind'},
      enter(m){m.w.emit('doors',{v:1});m.foe('sun',0,min(-48,m.h.z+22),{hp:1700,style:'short',retreat:.25,escape:1,line:'把他們全部抓回來！',up:'放走一個，我殺你們一百個！'});m.say('hong','你抓了那麼多人。換你跑了！',4)}}
  ],won:'大家都出城了'},

{ id:'yongqiu',chief:'lei',morale:70,ground:1.2,title:'雍丘',sub:'草人借箭',year:756,date:'秋天',act:'一、家沒了',xy:[668,262],place:'siege',tier:.95,heroes:all,people:['kid'],
  why:'往東找阿七，路被燕軍圍城擋住。先幫城裡的人。',ally:'張巡',enemy:'令狐潮',
  pages:[
    {art:'story/canal',head:'運河邊的小城',text:'安祿山打下洛陽，接著想往東南走。那邊是江淮，唐朝很大一部分的米和錢，都從那裡沿著運河往北送。\n雍丘就在運河旁邊。這一段要是丟了，南邊的糧食就送不過來。'},
    {art:'story/siege',head:'一千對四萬',text:'雍丘是一座小城。守城的是張巡，城裡只有一千多個兵。\n外面，是令狐潮的四萬人。令狐潮本來是這裡的縣令。燕軍一來，他就投降了。'},
    {art:'story/healer',head:'蘇青蘿，醫生的女兒',text:'她從東邊的睢陽來，替爸爸送藥給傷兵。城被圍了，她出不去。\n她在城牆上替人包傷口，旁邊放著一把弓。她爸說：上山採藥的人，要會射狼。'},
    {art:'story/empty',head:'第四十天',text:'圍了四十天，城裡的箭，全部射完了。\n張巡拿著空空的箭袋，看了很久。然後，他笑了。'}],
  after:[
    {art:'story/fourteen',head:'令狐潮走了',text:'十四個敵將，被抓回城裡。令狐潮半夜帶兵逃走，躲進陳留，不敢再出來。\n雷萬春臉上的傷，青蘿一個一個縫好。\n「縫歪一點，比較兇。」'},
    {art:'story/four',head:'四個人',text:'照月要找弟弟。行川要還一條命。飛紅要大家知道，她是自己人。\n青蘿背起了藥箱：「我跟你們走。路上，一定會有人受傷。」\n從這天起，四個人一起走。'}],
  fact:'真的：張巡帶一千多人守雍丘，令狐潮帶四萬人來打。令狐潮本來是雍丘縣令，投降了燕軍；他和張巡是老朋友，在城下勸張巡投降，張巡問他「你以前最講忠義，今天的忠義在哪裡」，他慚愧地走了。敵人爬城，張巡把草捆淋上油點火丟下去。城裡箭射光了，他綁一千多個穿黑衣服的草人，半夜吊下城，騙到幾十萬支箭；後來改吊五百個敢死的兵下去砍營，令狐潮的營大亂，燒了營逃走。雷萬春站在城上和令狐潮說話，臉上中了六箭不動，令狐潮以為是木頭人，知道是真人後說「才知道你的軍令有多嚴，可是天意呢」，張巡回他「你連人倫都不懂，還談什麼天道」。不久張巡帶騎兵出城，抓了十四個敵將，令狐潮連夜逃回陳留。編的：四個人也在那五百人裡、受傷的燕軍小兵、青蘿拔箭，還有把幾個月裡的事放在同一個晚上和早上。',
  field:siege,lanes:[-20,0,20],start:{x:0,z:30},tide:{yan:.42,tang:.26},
  setup(m){m.lei=m.lead('lei',5,34,{hp:800,style:'long',home:{x:4,z:26}})},
  parts:[
    {id:'arrows',scene:'straw',goal:'守住城牆下面，讓草人多騙點箭',kills:45,front:8,
      enter(m){m.dummy=0;m.say('xun','草人在騙箭。別讓他們靠近看！',.8);m.say('luo','他們還在射草人！再多射一點！',7)},
      step(m,dt){if((m.dummy-=dt)<0){m.dummy=.16;const {w}=m,x=w.r(-26,26);w.arrows.push({x:x*.7,z:m.h.z-30,y:1.5,x0:x*.7,z0:m.h.z-30,x1:x,z1:47,t:0,dur:1.3,side:TANG,dmg:0,T:null,high:5,wall:w.r(2,6)})}}},
    waves('climb','敵人爬城牆了！打下四波',[['xun','稻草綁好，淋上油，點火丟下去！'],['lei','來一個，踢一個！'],['luo','箭夠了！草人借來的，全部還給他們！']],
      {scene:'friend',at:{x:0,z:28},front:6,n:[26,34,46],from:['ahead','sides','ahead'],mix:['spear','blade','spear','guard'],
       captain:'yancap2',enter(m){m.burn=3},
       extra(m,dt){if((m.burn-=dt)>0)return;m.burn=1.8;const {w,h}=m,L=w.units.filter(u=>u.alive&&u.side===YAN&&hypot(u.x-h.x,u.z-h.z)<20&&hypot(u.x-h.x,u.z-h.z)>3);if(L.length){const u=w.pick(L);w.emit('flare',{x:u.x,z:u.z});w.burst(u.x,u.z,3.2,70,6,6)}}}),
    {id:'raid',scene:'rope',goal:'半夜偷襲，燒掉四堆糧草',targets:true,at:{x:0,z:30},front:-16,tide:{yan:.16,tang:.30,chase:.2,allies:['blade','blade','guard']},rest:2.4,
      enter(m){m.say('lei','他們以為又是草人，都睡了。走！',.5);m.w.emit('horn');
        for(const [x,z] of [[-22,-26],[18,-34],[-12,-58],[20,-70]]){
          for(const u of m.squad(YAN,14,x,z,{mix:['spear','guard','spear','archer'],spread:7,goal:{x,z}}))u.asleep=6.5;
          m.target('grain',x,z,{r:1.9,hp:210,onBreak(){m.w.fires.push({x,z,r:3,t:0})}})}}},
    hold('fire','守在火堆中間，等城裡的人衝出來',[0,-44],50,{at:{x:0,z:-40},front:-52,help:'雷萬春就到了',first:['me','火燒起來了！城裡看得到！'],late:['luo','煙好大……他們找不到我們，我們也找不到他們！'],relief:['lei','五百個人，全部到了！'],foot:true,tide:{from:'both'}}),
    rush('lei','整座營都醒了！好，省得一個一個找！',{scene:'boy',at:{x:0,z:-40},front:-54}),
    charge('sally','天亮了。騎馬衝出城門，衝過去再衝回來！',[-62,26,-66],{scene:'six',sky:'dawn',at:{x:0,z:36},front:-20,first:['xun','衝過去，再衝回來！他們的陣還沒排好！'],late:['hong','他們連刀都還沒拔！'],enter(m){m.w.emit('doors',{v:1})}}),
    heads('fourteen','抓住四個敵將',[['yancap',-22,-34,'燕軍的將領'],['yancap2',20,-40,'燕軍的將領','一千人也敢出城？'],['yancap3',-14,-66,'燕軍的將領'],['yancap',18,-74,'燕軍的將領','別丟下我！']],
      {at:{x:0,z:-30},front:-46,first:['lei','將領都在跑。抓活的，一個都別漏！'],late:['lei','最後一個！看你往哪裡跑！'],tide:{yan:.34,tang:.3}}),
    {id:'linghu',goal:'打敗令狐潮',detail:'他想逃，別讓他跑掉',at:{x:0,z:-44},front:-50,tide:{yan:.40,tang:.3},
      enter(m){m.foe('linghu',m.h.x>0?-8:8,max(-88,m.h.z-22),{hp:1900,style:'short',retreat:.2,line:'張巡！我跟你沒完！',up:'天下都是燕的了！你們守這座小城，有什麼用！'});m.say('me','有用。城裡的人，都還活著。',4)}}
  ],won:'令狐潮逃回陳留了'},

{ id:'baisha',chief:'lei',morale:70,title:'白沙渦',sub:'不要出聲',year:756,date:'秋天',act:'一、家沒了',xy:[612,300],place:'shoal',tier:1,heroes:all,people:['dreamer'],
  why:'七千個敵人睡在水邊。趁他們睡著，去打。',ally:'張巡、雷萬春',enemy:'燕軍七千人',
  pages:[
    {art:'story/sortie',head:'晚上出城的人',text:'張巡在雍丘守了好幾個月。他的兵少，可是他不肯只躲在牆後面。好幾次，他趁晚上打開城門，帶人出去打，打完就回城。\n白沙渦在雍丘附近。這一次，他要走得更遠。'},
    {art:'story/bend',head:'他們又來了',text:'令狐潮跑了沒多久，七千個敵人在白沙渦紮營。\n張巡說：「明天他們就到城下。我們今天晚上去找他們。」'},
    {art:'story/bell',head:'一個字都不要說',text:'這次不能打鼓，也不能喊。哨兵手上有燈，燈照到你，整個營就醒了。\n飛紅把鈴鐺從手腕上拿下來，放進口袋。'}],
  after:[
    {art:'story/home',head:'一萬戶人家',text:'敵人在半夜就散了。回去的路上，又抓到四百個來救他們的兵。\n被逼著當兵的人，張巡全部放回家。十天裡，來投靠的有一萬多戶。'},
    {art:'story/two',head:'走在一起',text:'回城的路上，行川沒有走在前面。她跟照月並肩走。\n照月說：「原來不出聲，也可以打贏。」\n行川說：「你是第一次不出聲。」'}],
  fact:'真的：燕軍步兵騎兵七千多人停在白沙渦，張巡半夜去打，大勝。回程在桃陵碰到四百多個救兵，全部抓住。被逼當兵的都放回家，十天裡有一萬多戶來投靠。編的：摸掉哨兵、說夢話的兵、躲在路邊埋伏、守營和帶救兵的大將，還有把放人回家放在同一個早上。',
  field:shoal,lanes:[-20,0,20],start:{x:0,z:36},tide:{yan:.40,tang:.24},
  setup(m){m.lei=m.lead('lei',4,40,{hp:800,follow:{x:4,z:6}})},
  parts:[
    sneak('outer','別出聲，打倒外圈的哨兵',[[[-8,12],[-20,12]],[[16,22],[4,24]],[[-2,-3],[12,-3]],[[-14,-6],[-26,-9]],[[25,8],[26,-8]]],
      {scene:'reeds',first:['xun','一個一個來。從背後。'],quiet:['lei','五個。他們連一聲都沒叫。'],beds:[[20,5,5],[-21,4,5]]}),
    sneak('inner','走進營裡，打倒裡面的哨兵',[[[-4,-18],[-16,-20],[-16,-32]],[[4,-28],[18,-30]],[[-6,-30],[6,-42],[-6,-42]],[[20,-38],[20,-56]],[[-20,-38],[-18,-54],[-6,-54]],[[8,-54],[-4,-70]]],
      {scene:'dream',at:{x:0,z:0},first:['me','他們在打呼。走慢一點，別踩到人。'],quiet:['hong','我連呼吸都忘了。'],beds:[[-9,-9,5],[9,-15,5],[24,-19,5],[-24,-23,5],[-13,-41,5],[26,-47,5]]}),
    asleep('wake','現在可以喊了！趁他們還沒醒',[[-18,-30],[16,-34],[0,-48],[-20,-60],[20,-62]],
      {scene:'loud',at:{x:0,z:-20},front:-44,kills:36,first:['lei','喊！讓他們以為來了十萬人！'],late:['luo','有人光著腳跑出來了！']}),
    rush('xun','七千個人，全醒了。剛好，一次打完！',{at:{x:0,z:-30},front:-48,sky:'dawn'}),
    heads('chief','打倒守營的三個將領',[['yancap3',-18,-60,'守營的將領','誰……誰把燈弄熄的？'],['yancap',18,-58,'守營的將領'],['yancap2',0,-78,'守營的大將','七千個人，被你們幾個嚇跑？']],
      {at:{x:0,z:-44},front:-60,first:['xun','將領還在。別讓他們把人叫回去。'],late:['lei','剩最大的那一個。']}),
    waves('landing','他們往渡口搶船，擋住四波',[['lei','他們往船那邊跑了！'],['chuan','一個都別讓他們上船！'],['xun','最後一批！把他們趕回岸上！']],
      {at:{x:0,z:-82},front:-92,n:[26,34,46],from:['ahead','sides','around'],mix:['spear','rider','blade','guard'],captain:'yancap2'}),
    ambush('road','桃陵：躲在路邊，等救兵走過來',{scene:'road',sky:'dawn',at:{x:17,z:2},n:44,first:['xun','躲好。等他們走到面前。'],late:['xun','出來！兩邊一起上！']}),
    {id:'last',scene:'free',goal:'打敗帶救兵的大將',at:{x:0,z:0},front:-16,tide:{yan:.40,tang:.30},
      enter(m){m.foe('yancap3',0,max(-86,m.h.z-22),{name:'帶救兵的大將',title:'曳落河的頭',hp:1500,style:'twin',line:'我們的營呢？人都去哪裡了？',up:'你們……一個晚上沒睡，就為了等我？'});m.say('me','對。打完要回去睡覺。',4)}}
  ],won:'天亮了，營空了'},

{ id:'liangzhou',chief:'cheng',morale:45,title:'涼州',sub:'七座小城',year:757,date:'正月',act:'二、撐下去',xy:[246,169],place:'liangzhou',tier:1,heroes:all,
  why:'飛紅的爸爸被困在涼州。去救他。',ally:'崔稱',enemy:'蓋庭倫',
  pages:[
    {art:'story/hexi',head:'河西走廊盡頭的城',text:'從長安往西走一個多月，沙漠中間有一條長長的綠地，叫河西走廊。涼州就在這條路上。駱駝商隊從西域來，在這裡卸貨、換馬、過冬，很多人乾脆住下來，一住就是好幾代。\n河西最好的兵，早就調去潼關跟哥舒翰打仗了。757 年正月，兵馬使蓋庭倫和胡商安門物聯手，殺了節度使周泌，聚了六萬人。'},
    {art:'hong',head:'一封信',text:'飛紅收到商隊帶來的信。爸爸不肯跟安門物一起反，被關了起來。'},
    {art:'hong',head:'「我一個人去就好。」',text:'行川已經在綁馬鞍了。照月說：「你幫我顧過家裡的小孩。」\n青蘿把藥箱背起來：「我爸說，先救近的，再救遠的。涼州最近。」\n其實一點也不近。'},
    {art:'hong',head:'大城裡面有七座小城',text:'敵人占了五座。官軍只剩兩座，崔稱在守。前面兩座已經搶回來，還有三座。'}],
  after:[
    {art:'hong',head:'爸爸說的話',text:'「你在長安長大，會說三種話，拿兩把刀。誰說你只能是一邊的人？」\n飛紅笑了，又哭了。'},
    {art:'hong',head:'太原來的信',text:'商隊還帶來一個名字：俘虜名單上，有一個叫沈七的。他被押著，在太原城外挖土。'}],
  fact:'真的：757 年正月，河西兵馬使蓋庭倫和武威的九姓商胡安門物等人殺了節度使周泌，聚眾六萬，占了七座小城裡的五座；崔稱用剩下兩座的兵打了十七天平定。河西的兵先前被調去潼關。編的：飛紅的爸爸、康老、勸商隊護衛放下刀、守城等崔稱那一段、兩人被玩家打倒。',
  field:{w:34,n:-64,s:60},lanes:[-20,0,20],start:{x:0,z:40},tide:{yan:.42,tang:.32},
  camps:[{id:'east',name:'東小城',x:20,z:2,lane:2,guards:26,r:8},{id:'west',name:'西小城',x:-20,z:-12,lane:0,guards:28,r:8},{id:'north',name:'北小城',x:4,z:-40,lane:1,guards:32,r:8}],
  setup(m){m.cheng=m.lead('cheng',6,42,{hp:800,style:'short',home:{x:4,z:28}})},
  people:['kang','baba'],
  parts:[
    {id:'gate',scene:'caravan',goal:'衝進大城',kills:45,front:16,
      enter(m){m.say('cheng','我是崔稱。打了十幾天，就等你們了！',1);m.say('hong','爸，我回來了。',6)}},
    parley('talk','勸商隊的護衛放下刀',[[-9,16,9],[9,8,9],[-8,-4,10],[8,-16,11]],{at:{x:0,z:22},front:-24,
      first:['hong','我用他們的話跟他們說。你們幫我擋住後面的人！'],
      lines:[['kang','……飛紅？燕家的飛紅？把刀放下！'],['luo','又一隊放下刀了！'],['cheng','打了十幾天，沒想過可以用說的。'],['hong','回家吧。你們的駱駝還在等。']],
      angry:['hong','不要！他們本來不想打的！']}),
    waves('street','街上的叛兵圍過來，打退四波',[['cheng','他們有六萬人，慢慢打，不要急！'],['hong','兩邊巷子都有人！'],['chuan','站到我旁邊，一刀一排。']],
      {at:{x:0,z:28},front:14,n:[24,32,42],from:['ahead','sides','around'],scene:'bell'}),
    {id:'camps',goal:'搶回三座小城',camps:true,at:{x:0,z:24},front:12,
      onCamp(m,b,n){if(b.id==='north')m.say('hong','爸！你在不在裡面？',.5);if(n===2)m.say('cheng','剩最後一座了！',.5)}},
    hold('seventeen','守住搶回來的城，等崔稱',[4,-34],55,{scene:'father',at:{x:4,z:-30},front:-44,help:'崔稱就到了',first:['cheng','我去叫另外兩座城的人。你們撐住！'],late:['hong','爸，你躲好，別出來！'],relief:['cheng','兩座城的人都來了！開門！'],foot:true,tide:{from:'ahead',tang:.2}}),
    rush('cheng','他們全部出城了！就在這裡打完！',{at:{x:0,z:0},front:-16}),
    {id:'lords',scene:'side',goal:'打敗安門物、蓋庭倫',at:{x:0,z:-14},front:-30,tide:{yan:.44,tang:.34},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.length===2?'先打倒安門物':'最後一個：'+(a[0]?.name||'')},
      enter(m){m.foe('menwu',-8,max(-60,m.h.z-22),{hp:1700,style:'twin',line:'燕飛紅！你爸爸是我的老朋友，你也過來吧！',onFall(){m.gai.cage&&m.wake()}});
        m.say('hong','朋友不會把朋友關起來。',4.5);
        m.gai=m.foe('gai',8,max(-61,m.h.z-28),{hp:2300,style:'long',wait:9999,up:'我連節度使都敢殺，還怕你們？'});m.wake=()=>{if(!m.gai.cage)return;m.gai.cage=false;m.w.emit('officer',{o:m.gai});m.w.say('gai','我有六萬人！你們有幾個？',{side:YAN});m.later(4,()=>m.w.say('hong','四個。夠了。'))};m.later(38,m.wake)}}
  ],won:'涼州平定了'},

{ id:'taiyuan',chief:'bi',morale:65,ground:1.2,title:'太原',sub:'地道',year:757,date:'二月',act:'二、撐下去',xy:[533,111],place:'taiyuan',tier:1.05,heroes:all,
  why:'俘虜名單上有阿七。他被押在太原城外。',ally:'李光弼',enemy:'蔡希德',
  pages:[
    {art:'story/taiyuan',head:'北方的大門',text:'太原在黃河北邊的山裡，是唐朝的老家。一百多年前，唐高祖李淵就是從這裡起兵，打下天下的。\n守住太原，燕軍就不能從北邊繞過來。756 年冬天，安祿山派史思明帶四路大軍，來搶這座城。'},
    {art:'cliff',head:'十萬對一萬',text:'敵人四路大軍，十萬人圍太原。城裡的好兵都被調走了，剩不到一萬，很多是剛拿起武器的百姓。'},
    {art:'story/tunnel',head:'守城的是李光弼',text:'他話很少。他問：「你們會什麼？」\n行川：「砍。」\n「好。」\n他在城外挖了很多地道。用木頭撐著，一直挖到敵人腳底下。'},
    {art:'chuan',head:'今天的計畫',text:'地道已經挖到敵營下面，用木頭撐著。把敵人引過來，再把木頭抽掉。'}],
  after:[
    {art:'story/oldshoes',head:'一雙鞋',text:'照月把那雙鞋洗乾淨，包好，放進包袱。\n她沒有哭。她看著東邊說：「洛陽。」'},
    {art:'luo',head:'青蘿的信',text:'睢陽也被圍了，十三萬人。城裡只有幾千。\n照月看著往洛陽的路，再看看青蘿。\n「先去睢陽。阿七會等我。你爸那邊不能等。」'}],
  fact:'真的：李光弼用不到一萬人守太原。敵人在城下罵，他從地道把人拉下去，從此敵人走路都先看地上。地道挖到敵營下面，假裝投降那天讓敵營塌下去，死了一千多人。他還做了大砲（丟大石頭的機器），一顆打倒二十幾人，最後帶敢死隊出城大勝。太原是唐高祖起兵的地方。編的：三個圍城的將領、阿七在那裡挖土、老俘虜和鞋子。',
  field:{w:30,n:-70,s:46},lanes:[-18,0,18],start:{x:0,z:30},tide:{yan:.42,tang:.26},
  setup(m){m.li=m.lead('bi',-5,36,{hp:900,style:'long',home:{x:-4,z:32}})},
  people:['digger'],
  parts:[
    {id:'towers',goal:'別讓攻城車碰到城牆',targets:true,front:6,tide:{yan:.40,tang:.28},
      detail:m=>{const g=m.w.targets.filter(g=>g.part==='towers'&&!g.broken);return `還剩 ${g.length} 輛・最近的離城牆 ${Math.max(0,Math.round(42-Math.max(-99,...g.map(g=>g.z))))} 步`},
      enter(m){m.say('bi','車到牆下，城就破了。去。',.8);let i=0;for(const [x,z] of [[-16,-18],[15,-30],[-2,-46],[20,-60]])m.target('tower',x,z,{r:1.9,hp:m.hard?420:340,vz:m.hard?1.15:.95,tall:6,seed:i++})},
      fail:m=>m.w.targets.some(g=>g.part==='towers'&&!g.broken&&g.z>41)&&'攻城車碰到城牆了。先打離城牆最近的那一輛。'},
    pull('taunt','晚上躲在地道口，把城下罵人的拉下去',[[-14,24],[-5,15],[6,23],[15,13],[-9,3],[9,4]],
      [[[-22,22,PI],[-2,20,PI]],[[2,26,0],[20,18,PI]],[[-16,12,PI],[2,10,0]],[[20,10,PI],[4,16,PI]],[[-16,4,0],[0,6,PI]],[[16,2,PI],[2,0,0]],[[-6,26,0],[-12,8,PI]],[[12,26,PI],[12,6,0]],[[-20,14,PI],[-8,22,0]],[[18,22,PI],[6,12,0]]],
      {sky:'night',scene:'dig',at:{x:-4,z:32},front:-6,first:['bi','他們來了。罵的人，站得最近。'],taunts:['李光弼！縮在城裡當烏龜嗎？','城裡的人，餓了沒有？','開門投降，饒你們不死！','一萬個新兵，也敢守城？'],quiet:['bi','……他們以後走路，會先看地上。'],
       lines:[['me','下去吧你！'],['bi','再一個。'],['chuan','他們還沒發現，是從地下來的。']]}),
    waves('stones','大石頭來了！把敵人擋在石頭下面',[['bi','大砲好了。一顆石頭，二十個人。'],['me','石頭從頭上飛過去了！'],['bi','全部一起放。']],
      {at:{x:0,z:14},front:-4,sky:'day',n:[30,40,52],from:['ahead','ahead','ahead'],captain:'yancap2',enter(m){m.fling=3},
       extra(m,dt){if((m.fling-=dt)>0)return;m.fling=m.turn>2?1.5:2.6;const {w,h}=m,L=w.units.filter(u=>u.alive&&u.side===YAN&&hypot(u.x-h.x,u.z-h.z)<26&&hypot(u.x-h.x,u.z-h.z)>5);if(!L.length)return;const u=w.pick(L),x=u.x,z=u.z;
         w.emit('roll',{x,z});w.later(.35,()=>{w.emit('quake',{x,z,r:5,heavy:true});w.emit('rift',{x,z,i:1});w.burst(x,z,4.4,90,9,10)})}}),
    {id:'lure',goal:'把敵人引到紅旗圈裡打',at:{x:0,z:4},front:-12,tide:{yan:.56,tang:.22,chase:.9},detail:m=>m.in?'就是這裡！繼續打':'站到紅旗圈裡面',
      enter(m){m.hole={x:0,z:-12,r:13};m.count=0;m.say('bi','地道在那四面紅旗中間。把他們引過去。',.5);for(const [x,z] of [[-12,-12],[12,-12],[0,-24],[0,0]])m.target('mark',x,z,{r:.3,hp:1,safe:true,part:'cliff'});m.last=m.w.stats.ko},
      step(m){m.in=hypot(m.h.x-m.hole.x,m.h.z-m.hole.z)<m.hole.r+2;const k=m.w.stats.ko;if(m.in)m.count+=k-m.last;m.last=k},
      mark:{x:0,z:-12,r:13},bar:m=>m.count/100,need:m=>m.count>=100,rest:4.2,
      exit(m){const {w,hole}=m;m.w.say('bi','抽掉木頭！');w.crawl(.5,1.4);
        for(let i=0;i<7;i++)w.later(1+i*.22,()=>{const a=i*2.4,r=i?4+i:0,x=hole.x+sin(a)*r,z=hole.z+cos(a)*r;w.emit('quake',{x,z,r:8,heavy:true});for(const u of w.units)if(u.alive&&u.side===YAN&&hypot(u.x-x,u.z-z)<9)w.harm(u,999,w.r(-3,3),w.r(-3,3),9,w.hero)});
        w.later(2.7,()=>{w.emit('pit',hole);w.emit('rally',{text:'敵營塌下去了'});w.emit('cheer')})}},
    rush('bi','敵營亂了。全部衝進去。',{at:{x:0,z:4},front:-20}),
    hold('mouth','守住地道口，讓大家爬出來',[0,-18],55,{at:{x:0,z:-14},front:-26,help:'人就全出來了',first:['bi','人在地道裡。洞口交給你們。'],late:['me','有手伸出來了！……是自己人！'],relief:['bi','出來了。往前。'],foot:true,tide:{from:'both'}}),
    charge('sally','敢死隊，騎馬衝過去，再衝回來！',[-58,14,-50],{at:{x:0,z:22},front:-34,first:['bi','不怕死的，跟我出城。'],late:['chuan','這句話，我等很久了。']}),
    heads('camp','打倒三個圍城的將領',[['yancap3',-16,-40,'圍城的將領','一萬人也敢出城！'],['yancap',16,-46,'圍城的將領'],['yancap2',0,-60,'圍城的將領','地……地還會動嗎？']],{at:{x:0,z:-36},front:-44,scene:'worn',first:['bi','先打頭，身體自己會倒。'],tide:{yan:.42,tang:.34}}),
    {id:'cai',goal:'打敗蔡希德',at:{x:0,z:0},front:-30,tide:{yan:.40,tang:.34},
      enter(m){m.foe('cai',6,max(-64,m.h.z-24),{hp:2500,style:'long',line:'地會吃人？我不信！',up:'史思明先走了，我可不走！'});m.say('chuan','那你站過來一點。',4)}}
  ],won:'太原守住了'},

{ id:'haojian',chief:'nanj',morale:70,title:'草箭',sub:'哪一個是真的',year:757,date:'五月',act:'二、撐下去',xy:[668,342],place:'dawn',tier:1.08,heroes:all,
  why:'敵人的大將藏在人群裡。找到他，射他。',ally:'張巡、南霽雲',enemy:'尹子奇',
  pages:[
    {art:'story/suiyang',head:'江淮的大門',text:'睢陽在雍丘的東南邊。再往南，就是江淮，大唐的米倉。\n757 年正月，張巡帶著雍丘的兵退到這裡，跟太守許遠一起守城。許遠說：「打仗，我不如你。城裡的事交給我，你去打。」\n圍城的，是十三萬燕軍。帶頭的叫尹子奇。'},
    {art:'luo',head:'青蘿回家了',text:'睢陽是青蘿的家。她走的時候，爸爸說：「藥送到，就回來。」\n她回來了。帶著一把弓。'},
    {art:'night',head:'不讓他們睡',text:'城裡的箭快用完了。張巡想了一個辦法：每天半夜在城裡打鼓，好像要衝出去。\n敵人嚇得整晚穿著盔甲排隊，不敢睡。'}],
  after:[
    {art:'gate',head:'左眼',text:'南霽雲一箭射中尹子奇的左眼，差一點就抓到他。敵人退了。\n城裡的人三個月來第一次睡了一整晚。'},
    {art:'luo',head:'他會再來',text:'爸爸把草箭撿回來，一根一根放好。\n「他只瞎了一隻眼。他會再來的。」'}],
  fact:'真的：張巡從雍丘退到睢陽，跟太守許遠一起守；許遠說自己不會打仗，讓張巡帶兵。張巡半夜打鼓騙敵人，天亮停了，敵人脫甲休息。他和南霽雲、雷萬春等十幾個將領各帶五十騎衝出去，殺到尹子奇的旗下。大家不認得尹子奇，張巡用草削成箭，中箭的人高興地跑去報告，才認出他。南霽雲射瞎他的左眼，差點抓到他。編的：五個假的尹子奇換位置、砍鼓、青蘿的爸爸。',
  field:{w:40,n:-104,s:58},lanes:[-24,0,24],start:{x:0,z:44},tide:{yan:.46,tang:.24},
  setup(m){m.nan=m.lead('nanj',5,48,{hp:900,style:'bow',follow:{x:4,z:5}});m.lei=m.lead('lei',-6,50,{hp:800,home:{x:-6,z:40}})},
  people:['doc'],
  parts:[
    drumming('drums','半夜打鼓，讓他們睡不著',[[-27,34],[-9,22],[10,26],[28,34]],14,{sky:'night',scene:'papa',front:8,first:['xun','用力打！讓他們以為我們要衝出去！'],late:['luo','他們又起床排隊了！第四次了！'],done:['xun','好，停。換我們睡，等天亮。']}),
    charge('out','天亮了，他們睡著了。騎馬衝！',[-60,10,-66],{at:{x:0,z:36},front:-20,sky:'day',first:['xun','十幾個人帶頭，一人五十匹馬。開門！'],late:['lei','他們連鞋子都沒穿！'],
      enter(m){for(const z of [8,-12,-34,-54])for(const u of m.squad(YAN,round(13*m.size),m.w.r(-14,14),z,{spread:10,goal:{x:0,z}}))u.asleep=5}}),
    heads('camp','打倒護衛營的將領',[['yancap',-22,-40,'尹子奇的護衛','站住！尹將軍在後面！'],['yancap2',22,-36,'尹子奇的護衛'],['yancap3',0,-56,'尹子奇的護衛','你說後面？……我沒說！']],
      {at:{x:0,z:-20},front:-38,first:['nanj','大旗在那裡。可是旗子下面站著五個人。'],late:['nanj','每個人都穿一樣的衣服。']}),
    guess('which','哪一個是尹子奇？看報信的人跑去找誰','ziqi',{at:{x:0,z:-36},front:-44,scene:'grass',z0:-64,title:'穿一樣的衣服',first:['xun','草箭射出去了。看，有人撿起來跑了！跟著他看！'],
      wrong:['哈哈！我不是！','我是煮飯的！','你認錯人了！','我只是借他的衣服！'],right:[['nanj','就是他！他慌了！'],['luo','又換位置了。眼睛跟緊！'],['nanj','看清楚了。這一箭，不用草的。']],
      exit(m){m.w.emit('officerSwing',{o:m.nan})}}),
    rush('nanj','全營的人都來護他了！殺進去！',{at:{x:0,z:-44},front:-58}),
    {id:'eye',goal:'打敗尹子奇',at:{x:0,z:-50},front:-66,tide:{yan:.44,tang:.30},
      enter(m){m.foe('ziqi',0,max(-98,m.h.z-24),{hp:2300,style:'long',retreat:.22,line:'你們怎麼知道是我？',up:'十三萬人！我有十三萬人！',guard:20});m.say('luo','因為只有你，有人跑來報告。',4)},
      onFlee(m,o){m.w.emit('volley',{x:m.nan.x,z:m.nan.z,yaw:Math.atan2(o.x-m.nan.x,o.z-m.nan.z),n:1,reach:40,arc:.1,heavy:true});m.w.say('ziqi','我的眼睛！……撤！快撤！',{side:YAN});return true}}
  ],won:'敵人退了'},

{ id:'suiyang',chief:'nanj',morale:60,ground:1.2,title:'睢陽',sub:'三十騎',year:757,date:'八月',act:'二、撐下去',xy:[720,292],place:'plain',tier:1.1,heroes:all,
  why:'青蘿的家被圍。城裡快沒東西吃了，出去找救兵。',ally:'南霽雲',enemy:'尹子奇',
  pages:[
    {art:'story/hunger',head:'吃紙的城',text:'757 年秋天，睢陽已經被圍了大半年。城裡的米吃完了，大家煮茶葉吃，煮紙吃。\n有人說，不如走吧。張巡跟許遠商量了很久，最後說：「睢陽一丟，敵人就會一路往南打，江淮就沒了。」\n他們留下來。'},
    {art:'luo',head:'他又回來了',text:'尹子奇瞎了一隻眼，帶了更多人回來。\n青蘿的爸爸瘦了一大圈。他把自己那一份，偷偷給了傷兵。'},
    {art:'gate',head:'出去借兵',text:'全城射箭最準的南霽雲，射瞎尹子奇的那一個人。\n他要帶三十個人騎馬衝出去，到隔壁城借兵。外面有好幾萬人。'},
    {art:'gate',head:'半塊餅',text:'出發前，青蘿的爸爸把最後半塊餅塞給她。\n「路上吃。救兵來了，再回來吃飯。」'}],
  after:[
    {art:'gate',head:'三千人，進城一千',text:'寧陵的三千人，殺進城的只剩一千。\n城裡的人站在城牆上哭。他們知道，不會再有救兵了。'},
    {art:'luo',head:'天亮之前',text:'爸爸把青蘿推出城：「你手穩，去救更多人。去找大軍來。」\n能救睢陽的，只有剛集合起來的唐軍主力。他們正要打長安。'}],
  fact:'真的：睢陽城裡先吃茶葉和紙，張巡、許遠認為睢陽是江淮的屏障，不肯走。南霽雲帶三十騎衝出包圍求救，賀蘭進明擺酒不肯出兵，他咬斷一根手指；走的時候一箭射進佛塔的磚裡，說回來一定滅賀蘭。後來跟廉坦從寧陵帶三千人半夜殺回來，邊打邊走，只有一千人進城。編的：青蘿和她爸爸、楊朝宗追來、守城門。',
  field:{w:40,n:-150,s:62},lanes:[-24,0,24],start:{x:0,z:46},tide:{yan:.52,tang:.06,chase:.9},
  setup(m){m.nan=m.lead('nanj',4,44,{hp:900,style:'bow',follow:{x:3,z:4}})},
  parts:[
    {id:'out',goal:'騎馬衝出去！',detail:m=>`還有 ${Math.max(0,Math.round(m.h.z+92))} 步`,mark:{x:0,z:-100,r:6},front:20,bar:m=>(46-m.h.z)/138,need:m=>m.h.z<-92,
      enter(m){m.h.mounted=true;m.h.rideT=.6;for(const u of m.squad(TANG,10,0,50,{mix:['rider'],spread:6}))Object.assign(u,{goal:{get x(){return m.h.x},get z(){return m.h.z-2}}});
        m.say('nanj','不要停！停下來就走不掉了！',.6);m.hint('騎馬時按 J 左右砍，按 K 跳下來重擊','騎馬時按「砍」左右砍');
        for(const z of [10,-14,-38,-62,-84])m.squad(YAN,16,m.w.r(-8,8),z,{spread:11,mix:['spear','guard','spear','archer','rider'],chase:true})}},
    {id:'yang',goal:'打敗追來的楊朝宗',at:{x:0,z:-104},front:-112,tide:{yan:.3,tang:.2},rest:4,
      enter(m){m.squad(TANG,12,m.h.x,m.h.z+5,{spread:7,mix:['spear','guard']});m.foe('yang',0,max(-146,m.h.z-24),{hp:1700,power:.85,style:'long',line:'幾十個人也想出去？'});m.say('nanj','我的箭，從來不留著過年。',4)}},
    rush('nanj','後面全是人！殺出一條路來！',{at:{x:0,z:-104},front:-108,tide:{yan:.95,tang:.1,chase:1,from:'both'}}),
    heads('tents','一邊打一邊走，踏平敵營',[['yancap',-20,-74,'守營的將領','半夜是誰？'],['yancap2',22,-64,'守營的將領'],['yancap3',-6,-48,'守營的將領','攔住他們！不准進城！']],
      {at:{x:0,z:-100},front:-70,scene:'feast',first:['nanj','先打掉守營的將領。打亂了，後面的人才走得過！'],late:['nanj','看到城牆了！'],tide:{yan:.46,tang:.3,from:'both'}}),
    column('back','帶寧陵的三千人殺回城',{x:0,z:52},{n:30,need:10,front:-40,tide:{yan:.16,tang:.06,chase:.4,from:'both'},
      first:['nanj','跟緊我的腳印！一個都不要掉隊！'],stall:['nanj','不要停！停下來，他們就圍上來了！'],
      lines:[['luo','右邊！右邊有人被圍了！'],['nanj','看到城門了！'],['luo','爸！開門！是我們！']],
      exit(m){m.w.emit('doors',{v:1})}}),
    waves('foot','城下大戰，打退四波',[['nanj','城門還沒關！不能讓他們跟進去！'],['luo','爸在城牆上看。'],['nanj','他們全來了。好，我箭也全拿出來了。']],{at:{x:0,z:34},front:16,n:[30,40,54],from:['ahead','sides','around'],tide:{tang:.26}}),
    hold('door','守住城門，等大家進城',[0,46],55,{at:{x:0,z:44},front:28,r:12,help:'城門就能關了',first:['nanj','還有人在外面。門不能關！'],late:['luo','再一下下！最後幾個了！'],relief:['nanj','三十騎，再跟我衝一次！'],tide:{from:'ahead',yan:.9}})
  ],won:'殺回城了'},

{ id:'xiangji',chief:'guo',morale:55,title:'香積寺',sub:'拿回長安',year:757,date:'九月二十七',act:'三、打回去',xy:[386,284],place:'xiangji',tier:1.15,heroes:all,
  why:'大軍要打長安。打贏了，才能去救睢陽，去洛陽找阿七。',ally:'廣平王李俶、郭子儀、李嗣業',enemy:'安守忠、李歸仁',
  pages:[
    {art:'story/army',head:'借來的騎兵',text:'757 年九月，皇帝的兒子廣平王李俶帶著十五萬大軍，從鳳翔出發。\n草原上的回紇也來了，太子葉護帶著四千騎兵。皇帝答應他們：打下長安，土地和百姓歸唐，金銀財寶歸回紇。\n長安城裡，是十萬燕軍。'},
    {art:'cliff',head:'十五萬對十萬',text:'李嗣業在最前面，郭子儀在中間，王思禮在後面。兩軍在長安南邊的香積寺排開。\n青蘿說：「打快一點。睢陽在等。」'}],
  after:[
    {art:'four',head:'長安，回來了',text:'天黑前，燕軍敗了。第二天唐軍進城，路邊站滿了人，又哭又笑。麵攤還在，只是少了一面牆。'},
    {art:'story/prisoners',head:'他在洛陽',text:'燕軍逃走時丟下一批俘虜。照月一個一個問，終於有人認得阿七。\n「他在洛陽。燕軍說，要走的時候，把抓來的人全殺了。」\n照月把那雙鞋從包袱裡拿出來，又放回去。'},
    {art:'story/string',head:'三天',text:'十月，睢陽破了。救兵只晚到三天。張巡、南霽雲、雷萬春都死了。青蘿的爸爸也沒有出來。\n她坐了一晚上，早上把弓弦換新。\n「走吧。先把你弟弟帶回來。」'}],
  fact:'真的：廣平王李俶帶十五萬人從鳳翔出發，回紇葉護帶四千騎兵來幫忙，肅宗答應打下長安後土地百姓歸唐、金帛歸回紇。李嗣業說「今天不拿自己去擋，全軍都完了」，脫掉盔甲拿長刀站在最前面，陌刀隊像牆一樣往前推，把快垮的唐軍擋住。敵人的伏兵被僕固懷恩和回紇騎兵打掉。王難得眉毛中箭，自己把箭和皮拔掉再打。兩軍從中午打到傍晚（「自午及酉」），斬首六萬。睢陽城破三天後，救兵才到。編的：四個人和阿七、三條戰線怎麼分、各翼由誰帶。',
  field:{w:46,n:-74,s:66,wing:22},lanes:[-26,0,26],start:{x:0,z:44},tide:{yan:.48,tang:.36},
  setup(m){const {w}=m;m.li=m.lead('li',-7,34,{hp:900,home:{x:-6,z:30}});m.guo=m.lead('guo',0,57,{hp:900,style:'short',home:{x:0,z:57}});
    w.morale=24;for(let i=0;i<3;i++)w.squad(TANG,14,w.lanes[i].x*.8,40,{lane:i,spread:8,mix:['spear','guard','spear','archer']});
    const fell=w.fell.bind(w);w.fell=(u,by)=>{if(u.raid&&u.side===YAN)m.slain=(m.slain||0)+(by?.hero?1:.5);fell(u,by)}},
  parts:[
    {id:'line',goal:'擋住敵軍',kills:60,front:22,
      enter(m){m.say('li','前面頂不住了！擋住！',1);m.squad(YAN,20,0,18,{spread:14,mix:['spear','spear','guard','blade']})}},
    wall('knives','站在陌刀牆最前面，推回去',[30,6],{scene:'bare',at:{x:0,z:32},front:16,n:22,
      first:['li','陌刀隊，一排站好！走一步，砍一刀！'],left:['li','前面的人呢？牆在退了！'],
      lines:[['chuan','他們怕了！再推！'],['yue','長安的城牆……看到了！'],['li','不准停！一步都不准退！']]}),
    {id:'tian',goal:'打敗田乾真',at:{x:0,z:8},front:-6,
      enter(m){m.foe('tian',m.h.x<0?12:-12,m.h.z-24,{hp:1700,style:'long',line:'哪裡來的女人？讓開！'});m.say('me','這句話我聽很多次了。',4)}},
    clash('noon','從中午打到傍晚：三條戰線一起推',[{name:'西翼・王思禮',who:'wang'},{name:'中路・李嗣業',who:'li'},{name:'東翼・郭子儀',who:'guo'}],{at:{x:0,z:20},front:4,
  help:[['wang','西邊被圍住了！來個人！'],['li','陌刀隊快頂不住了！'],['guo','東邊吃緊！快來！']],
  beaten:[['wang','……撐不住了，西翼先退！'],['li','扶我下去……我還能打！'],['guo','東翼先退，重新整隊！']],
      first:['li','三條線一起打！哪條快頂不住，就去哪條！'],
      won:[['me','西邊推過去了！'],['li','中路破了！陌刀隊，往前！'],['guo','東邊穩了！']],
      fell:[['me','西邊垮了！他們繞過來了！'],['li','中路被衝開了！回來！'],['guo','東邊頂不住了！']],
      steps:[[40,m=>{if(m.gui)return;m.gui=m.lead('lirg',m.h.x,max(-70,m.h.z-26),{hp:2100,hunt:true,retreat:.42,style:'long'});m.w.emit('officer',{o:m.gui});m.w.say('lirg','唐軍也想拿這條線？',{side:YAN})}]],
      exit(m){const g=m.gui;if(g?.alive&&!g.fled){g.fled=g.ward=true;g.engaged=false;g.state='flee';g.t=0}}}),
    {id:'ambush',goal:'騎馬回去救郭子儀',at:{x:0,z:4},front:-20,tide:{yan:.36,tang:.36},rest:2,
      enter(m){const {w,guo}=m;m.slain=0;m.sent=18;guo.canFall=true;guo.hp=guo.max;w.say('guo','東邊樹林有伏兵！中軍快擋不住了！');w.emit('horn',{foe:true});m.hint('按 R 騎馬趕回去！','按「馬」趕回去！');
        m.send=()=>m.squad(YAN,6,44,42,{mix:['rider'],spread:8,raid:true,quarry:guo,goal:guo});for(let i=0;i<3;i++)m.send();
        m.later(9,()=>{m.pugu=m.lead('pugu',-36,60,{hp:900,style:'twin',home:{x:14,z:46}});m.squad(TANG,10,-36,58,{mix:['rider'],spread:5,goal:{x:16,z:44}});m.w.say('pugu','回紇的兄弟來了！別讓他們跑掉！');m.w.emit('horn')})},
      step(m){const n=m.w.units.reduce((n,u)=>n+(u.alive&&u.raid?1:0),0);if(n<15&&m.sent<72){m.sent+=6;m.send()}m.s.mark=m.guo},
      detail:m=>'郭子儀體力 '+Math.ceil(m.guo.hp/m.guo.max*100)+'%',bar:m=>m.slain/34,need:m=>m.slain>=34,
      fail:m=>!m.guo.alive&&'郭子儀的大旗倒了。看到東邊有伏兵，馬上騎馬回去。',
      exit(m){m.guo.canFall=false;for(const u of m.w.units)if(u.alive&&u.raid)u.leave=m.w.time+m.w.r(1);m.w.say('guo','好險。前面交給你們了！')}},
    heads('nande','去救王難得，打倒圍住他的人',[['yancap2',-24,-22,'燕軍射手的頭','射他的臉！'],['yancap',-14,-34,'燕軍前鋒'],['yancap3',-30,-38,'曳落河的頭','把他拖下馬！']],
      {at:{x:0,z:0},front:-18,first:['guo','王難得眉毛中箭，皮掛下來遮住眼睛了！'],late:['nan','箭拔掉了。皮也撕掉了。繼續打。'],tide:{yan:.46,tang:.36},
       enter(m){m.nande=m.lead('nan',-22,-28,{hp:900,home:{x:-22,z:-28}})}}),
    rush('li','敵人亂了！全軍往前，一步都不准退！',{at:{x:0,z:-10},front:-24}),
    {id:'final',goal:'打敗兩個敵將',at:{x:0,z:-26},front:-36,tide:{yan:.46,tang:.40},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.length===2?'李歸仁、安守忠':'最後一個：'+(a[0]?.name||'')},
      enter(m){const z=max(-66,min(-44,m.h.z-24));if(m.h.z>0)m.hint('往北騎，殺進敵軍主營','騎馬往前，殺進敵營');
        m.gui2=m.foe('lirg',-9,z,{hp:1700,style:'long',line:'又是你。這次我不退了！',onFall(){m.wake()}});
        m.an=m.foe('anshou',9,z-6,{hp:2100,style:'long',power:1.08,wait:9999,up:'十萬人……我的十萬人呢！'});m.wake=()=>{if(!m.an.cage)return;m.an.cage=false;m.w.emit('officer',{o:m.an});m.w.say('anshou','長安是大燕的！誰都別想進城！',{side:YAN})};m.later(45,m.wake);
        m.later(16,()=>{m.lead('yehu',-30,-70,{hp:800,style:'twin',home:{x:-12,z:-58}});m.squad(TANG,14,-30,-70,{mix:['rider'],spread:6,goal:{x:-6,z:-54}});m.w.say('yehu','回紇葉護在此！前後夾住！');m.w.morale=min(100,m.w.morale+8);m.w.emit('horn')})}}
  ],won:'長安，回來了'},

{ id:'luoyang',chief:'yehu',morale:65,title:'洛陽',sub:'把他帶回來',year:757,date:'十月',act:'三、打回去',xy:[566,237],place:'luoyang',tier:1.2,heroes:all,
  why:'阿七就關在這裡。',ally:'葉護',enemy:'張通儒',
  pages:[
    {art:'story/luoyang',head:'東都',text:'洛陽是大唐的東都，皇帝常常住在這裡。\n755 年冬天，安祿山打下洛陽。第二年正月，他在這裡當了皇帝，國號大燕。\n757 年正月，安祿山被自己的兒子安慶緒殺了。現在坐在洛陽的，是安慶緒。'},
    {art:'cliff',head:'新店',text:'兩天前，敵人在新店占了山坡，把唐軍壓下來。忽然，黃色的塵土裡飛出十幾支箭。\n敵人回頭大喊：「回紇來了！」整支大軍就散了。'},
    {art:'yue',head:'他們要殺俘虜',text:'燕軍要丟下洛陽逃走，走之前要殺掉抓來的人。\n照月沒有等大軍。四個人先進了城。'}],
  after:[
    {art:'story/fallen',head:'沒等到的人',text:'城東的空地上，躺著三十多個唐軍將領。燕軍走之前殺的。\n裡面有一個老人，是守潼關的哥舒翰。照月認得他的臉。'},
    {art:'four',head:'回家',text:'五個人一起走回長安。大家都以為，戰爭快結束了。'}],
  fact:'真的：洛陽是東都，755 年冬被安祿山攻下，756 年正月安祿山在洛陽稱帝，757 年正月被兒子安慶緒殺死。新店之戰唐軍和回紇前後夾擊，回紇在黃塵裡射箭，敵人大喊「回紇來了」就潰散。燕軍逃出洛陽前，殺了被俘的哥舒翰、程千里等唐將三十多人。編的：四個人搶先進城救人，城裡這一仗也是編的。',
  field:{w:22,n:-70,s:60},lanes:[-12,0,12],start:{x:0,z:46},tide:{yan:.46,tang:.22},
  setup(m){m.yehu=m.lead('yehu',6,50,{hp:900,style:'twin',home:{x:5,z:30}})},
  parts:[
    {id:'road',goal:'衝進洛陽',kills:50,front:14,
      enter(m){m.say('yue','阿七，我來了。',1);m.say('yehu','你們跑得比我的馬還快！',6)}},
    heads('axe','先打倒三個要動手的人',[['yancap',-12,10,'看俘虜的頭目','動手！一個都不留！'],['yancap2',12,0,'看俘虜的頭目'],['yancap3',0,-12,'看俘虜的頭目','誰放你們進來的？']],
      {at:{x:0,z:28},front:8,first:['yue','他們拿刀往囚車走了。快！'],late:['hong','剩一個！'],tide:{yan:.42,tang:.2}}),
    {id:'jail',goal:'快！打開囚車救人',targets:true,at:{x:0,z:20},front:-12,tide:{yan:.44,tang:.2},limit:100,
      detail:m=>`還剩 ${Math.max(0,Math.ceil((m.hard?85:105)-m.s.clock))} 秒`,
      enter(m){m.say('hong','他們要動手了！快打開囚車！',.3);let i=0;for(const [x,z] of [[-13,4],[13,-12],[-12,-30],[10,-48]]){const last=++i===4;
        m.squad(YAN,9,x,z,{mix:['blade','guard','spear'],spread:5,goal:{x,z}});m.target('cage',x,z,{r:1.5,hp:260,onBreak(){m.folk(5,x,z,[{x:0,z:z+16},{x:0,z:66}]);m.w.emit('cheer');if(m.w.targets.filter(g=>g.part==='jail'&&!g.broken).length===0){m.w.emit('cheer')}}})}},
      fail:m=>m.s.clock>(m.hard?85:105)&&'太慢了。先跑去打囚車，旁邊的敵人等一下再打。',rest:3},
    cover('out','帶救出來的人走出城，替他們擋箭',{scene:'found',at:{x:8,z:-40},front:-60,n:16,need:8,
      path:[[8,-40],[0,-20],[-4,0],[4,20],[0,40],[0,58]].map(([x,z])=>({x,z,spread:.6})),archers:[[-17,-22],[17,-6],[-17,12],[17,30]],
      first:['hong','看到紅旗就快過去！箭會落在那裡！'],lines:[['qi','姊，我自己走得動！'],['chuan','低頭，跟著前面的人走！'],['yue','快到城門了！']]}),
    waves('street','一路打出去，打退四波',[['hong','前面那條街我熟，跟我走！'],['chuan','阿七，低頭！'],['me','最後一批了。回家！']],{at:{x:0,z:-16},front:-20,n:[26,34,46],from:['ahead','sides','around']}),
    rush('chuan','整條街都是兵。阿七在後面，一個都別放過去。',{at:{x:0,z:-4},front:-16}),
    {id:'zhang',goal:'打敗擋路的敵將',at:{x:0,z:-20},front:-24,tide:{yan:.42,tang:.3},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.say('yue','帶他走。這裡我來。',.4);m.foe('zhang',-6,max(-64,m.h.z-22),{hp:2100,style:'short',line:'把俘虜留下！'});m.foe('tian',7,max(-66,m.h.z-28),{hp:2500,style:'long',wait:24,line:'香積寺的帳，今天算！',up:'洛陽丟了，我也不走了！'})}}
  ],won:'阿七回來了'},

{ id:'yecheng',chief:'guo',morale:45,title:'鄴城',sub:'大風',year:759,date:'三月',act:'四、又打起來了',xy:[632,172],place:'storm',tier:1.25,heroes:all,
  why:'鄰居王伯三個兒子都被抓去當兵。去帶他們回來。',ally:'郭子儀、李光弼',enemy:'史思明',
  pages:[
    {art:'story/yecheng',head:'一隻老鼠四千錢',text:'758 年秋天，九個節度使、六十萬人，把鄴城圍住。安慶緒就躲在城裡。\n皇帝不放心郭子儀，也不放心李光弼，乾脆不設元帥，只派一個宦官魚朝恩去「看著」。\n圍了一個冬天，城裡的人餓到一隻老鼠賣四千錢。城外的人，也越等越沒力氣。'},
    {art:'cliff',head:'兩年後',text:'麵攤重新開了。阿七的手抖，不能再拿刀，他負責煮湯。\n官府又來抓兵。隔壁王伯，三個兒子都被帶走。'},
    {art:'chuan',head:'「我去帶他們回來。」',text:'行川把刀從牆上拿下來。照月看著阿七。\n阿七說：「姊，你去。這次換我顧攤子。」'},
    {art:'storm',head:'五萬人',text:'759 年三月，史思明從北邊來救鄴城，只帶五萬精兵。\n六十萬人排在安陽河北邊，誰也不聽誰的。'}],
  after:[
    {art:'storm',head:'誰也沒贏',text:'風太大，天全黑了，兩邊都嚇得往後跑。唐軍往南，敵人往北。丟在路上的盔甲堆得像山。\n後面的人過了河，郭子儀就帶朔方軍把河陽橋拆斷，擋住敵人。'},
    {art:'four',head:'王伯的兒子',text:'三個去，回來一個。\n行川把另外兩個的名字寫在刀柄上。'}],
  fact:'真的：九個節度使、六十萬人圍鄴城，肅宗不設元帥，只派宦官魚朝恩當觀軍容使；城裡糧盡，一隻老鼠值四千錢。史思明自己帶精兵五萬來打，李光弼、王思禮、許叔冀、魯炅先接戰，死傷差不多，魯炅中了流箭；郭子儀還沒排好陣，忽然大風，沙子吹起、樹被拔起，白天變黑夜，兩邊都潰散。開打前，史思明派人穿唐軍衣服燒糧，又用一隊隊騎兵一直騷擾。郭子儀帶朔方軍拆斷河陽橋，守住後面的城。編的：王伯一家、四人守橋口、三條戰線怎麼分。',
  field:{w:44,n:-70,s:104,wing:40,clip(o){if(o.z>84)o.x=max(-6,min(6,o.x))}},lanes:[-26,0,26],start:{x:0,z:20},tide:{yan:.48,tang:.40},
  setup(m){m.bi=m.lead('bi',-8,22,{hp:900,home:{x:-8,z:10}});m.guo=m.lead('guo',9,30,{hp:900,style:'short',home:{x:8,z:18}})},
  people:['wangda'],
  parts:[
    {id:'line',goal:'擋住史思明的騎兵',kills:55,front:0,scene:'draft',tide:{yan:.48,tang:.4,mix:['rider','spear','spear','guard','rider','blade']},
      enter(m){m.say('bi','人數不多，是精兵。別當他們是散兵。',1);m.say('chuan','王家老大！你跟在我後面！',6)}},
    heads('fire','抓出四個假扮唐軍放火的人',[['yancap',-30,10,'穿唐軍衣服的人','我？我是自己人啊！'],['yancap2',30,4,'穿唐軍衣服的人'],['yancap',-22,-24,'穿唐軍衣服的人','糧車燒掉了，哈！'],['yancap3',22,-28,'放火的頭']],
      {at:{x:0,z:8},front:-8,first:['bi','他們穿我們的衣服，燒我們的糧。找出來。'],late:['hong','那個！鞋子不一樣！'],enter(m){for(const [x,z] of [[-30,4],[30,-2],[-22,-30]])m.w.fires.push({x,z,r:2.6,t:0})}}),
    waves('raid','史思明的騎兵一直來，打退四波',[['bi','五百騎一隊，打了就跑。別追，等他們過來。'],['chuan','又來了！'],['guo','這次不跑了。站穩！']],{at:{x:0,z:6},front:-4,n:[24,32,46],from:['sides','behind','around'],mix:['rider','rider','spear','rider'],captain:'yancap3'}),
    clash('anyang','安陽河北：六十萬人一起打，三條戰線都要顧',[{name:'西・李光弼',who:'bi'},{name:'中・王思禮、許叔冀',who:'wang'},{name:'東・魯炅'}],{at:{x:0,z:4},front:-6,
      help:[['bi','西邊要人。'],['wang','中路被圍了！快來！']],
      beaten:[['bi','退。整隊再來。'],['wang','中路撐不住了，先退！']],
      first:['bi','史思明把全部的人都推上來了！'],
      won:[['bi','西邊打穿了。'],['me','中路推過去了！'],['hong','東邊也推回去了！']],
      fell:[['bi','西邊散了。去收回來。'],['me','中路被衝開了！'],['chuan','東邊垮了！魯將軍的人在跑！']],
      steps:[[50,m=>{const F=m.F[2];if(!F.won)F.off-=28;m.say('hong','魯炅將軍中箭了！東邊在退！')}]],
      foes:['rider','spear','guard','spear','blade']}),
    {id:'shi',goal:'打退史思明',at:{x:0,z:2},front:-8,
      enter(m){m.foe('shi',0,max(-64,m.h.z-26),{hp:2900,style:'long',retreat:.35,power:1.05,line:'六十萬人？六十萬隻羊！',up:'好！這樣才有意思！'})},
      onFlee(m){m.say('luo','天怎麼黑了？');return true}},
    search('find','大風來了！在風沙裡找王家三兄弟',[[-36,-24],[38,-52],[-14,-66]],{scene:'gust',at:{x:0,z:2},front:-10,alive:1,
      found:[['wangda','行川姊……我就知道你會來。']],late:[['chuan','……是老二。手上還抓著王伯給的護身符。'],['chuan','老三。……對不起，我來晚了。']]}),
    {id:'storm',goal:'帶走散的人退到橋上',detail:m=>`過橋 ${m.saved} 人，要 13 人`,at:{x:0,z:4},front:20,tide:{yan:.40,tang:.2,from:'both',chase:.35},mark:{x:0,z:88,r:5},rest:2,
      enter(m){const {w}=m;w.wind={x:0,z:0};w.emit('storm',{on:true});m.say('guo','跟著我的旗！往橋走！',.6);m.convoy(24,m.h.x*.5,m.h.z+4,[{x:8,z:34},{x:-6,z:58},{x:0,z:82},{x:0,z:100}],13,{hp:130});m.guo.home={x:0,z:80};m.bi.home={x:-8,z:60}},
      step(m){const t=m.w.time;m.w.wind.x=3.4*sin(t*.5)+1.4*sin(t*1.7);m.w.wind.z=1.2*sin(t*.31)},
      bar:m=>m.saved/13,need:m=>m.saved>=13,fail:m=>m.tooFew()&&'太多人走散了。跟著大家走，先打靠近他們的敵人。'},
    {id:'bridge',goal:'守住橋口',detail:'，等後面的人過河',at:{x:0,z:78},kills:55,front:66,tide:{yan:.5,tang:.16},
      enter(m){m.w.wind=m.w.wind||{x:0,z:0};m.w.emit('storm',{on:true});m.say('guo','橋一斷，洛陽就沒了。能守多久？',.5);m.say('chuan','守到他們都過去。',5)},
      step(m){const t=m.w.time;m.w.wind.x=1.6*sin(t*.5);m.w.wind.z=0}},
    hold('cut','他們在拆橋了！再擋一下',[0,78],55,{at:{x:0,z:76},front:62,r:12,help:'橋就拆完了',first:['guo','橋一定要拆，不然洛陽保不住。幫我擋住！'],late:['chuan','王家老大！你先過去！'],relief:['guo','朔方軍，最後衝一次！衝完就過橋！'],tide:{from:'ahead',yan:.9},
      enter(m){m.w.emit('storm',{on:true})},exit(m){m.w.wind=null}})
  ],won:'大家都過河了'},

{ id:'muma',chief:'bi',morale:60,title:'野水渡',sub:'一千匹馬',year:759,date:'十月',act:'四、又打起來了',xy:[506,212],place:'shore',tier:1.28,heroes:all,
  why:'史思明每天帶好馬來河邊洗澡，給我們看。把牠們騙過來。',ally:'李光弼',enemy:'李日越',
  pages:[
    {art:'story/heyang',head:'一座空城',text:'鄴城敗了。魚朝恩把錯全推給郭子儀，皇帝把郭子儀叫回長安，換李光弼來帶兵。\n759 年秋天，史思明自己當了大燕皇帝，又往南打。李光弼說：「洛陽守不住。」\n他把洛陽的官員和百姓全帶走，只留給史思明一座空城。自己帶兩萬人，守黃河邊的河陽，城裡只有十天的糧。'},
    {art:'bridge',head:'炫耀',text:'史思明有一千多匹好馬。他每天叫人牽到河邊洗澡，一批洗完換一批，繞來繞去，好像有幾萬匹。'},
    {art:'hong',head:'在看馬的人',text:'李光弼每天站在河邊，看對岸的馬洗澡。看了好幾天。\n飛紅也在看。她在商隊長大，看馬比看人準。'}],
  after:[
    {art:'story/spear',head:'他來了，不走了',text:'李日越說：「史思明叫我抓李光弼，抓不到就不准回去。現在李光弼早就走了，我回去也是死。」\n他把槍插在地上：「我可以留下來嗎？」\n李光弼對他很好，把他當自己人。'},
    {art:'bridge',head:'史思明氣炸了',text:'馬沒了，大將也沒了。\n河的上游，冒出很多黑煙。他要燒橋。'}],
  fact:'真的：鄴城敗後郭子儀被召回，李光弼接手；史思明在范陽稱帝後南下，李光弼放棄洛陽，把官員百姓撤走，自己守河陽，史思明進洛陽得到一座空城。史思明每天在河邊洗一千多匹好馬給人看。李光弼找來五百匹母馬，把小馬綁在城裡，母馬一直叫，史思明的馬全部游過河，被趕進城。後來史思明派李日越帶五百騎半夜來抓李光弼，說抓不到就不准回去。李光弼早就走了，李日越就投降。書上李日越投降寫在燒橋之後，遊戲把它放在前面。編的：搶馬的騎兵、打那一場（李日越來的時候沒有打起來）。',
  field:{w:42,n:-44,s:66},lanes:[-24,0,24],start:{x:0,z:44},tide:{yan:.40,tang:.26},
  setup(m){m.bi=m.lead('bi',-8,54,{hp:900,home:{x:-8,z:54}})},
  parts:[
    lead('mares','騎馬走前面，帶母馬到河邊',{scene:'bath',n:12,mark:{x:0,z:-34,r:6},need:9,first:['hong','牠們會跟著你走。路上有燕兵，先趕開！'],late:['hong','叫了！對岸的馬抬頭了！'],
      enter(m){for(const [x,z] of [[-16,10],[16,-4]])m.squad(YAN,round(12*m.size),x,z,{spread:6,goal:{x,z}})},exit(m){for(const u of m.w.flock.list)u.home=[{x:0,z:72}];m.say('bi','看河上。牠們來了。')}}),
    herd('swim','牠們游過來了！趕進城門',{n:22,at:[[-26,-54],[0,-58],[24,-54]],pen:{x:0,z:58,r:9,home:[{x:0,z:74}]},need:16,wet:-42,first:['hong','一整片都是馬！繞到後面去，把牠們往城裡趕！'],late:['chuan','趕馬比打仗難。']}),
    herd('steal','敵人來搶馬了！打跑他們，再趕進城',{n:24,at:[[-28,-20],[26,-6],[0,-32]],pen:{x:0,z:58,r:9,home:[{x:0,z:74}]},need:15,out:-46,thieves:8,first:['bi','他們過河來搶了。馬是我們的，人也留下。'],late:['hong','乖，這邊有草吃！']}),
    waves('shore','史思明氣瘋了，派人過河。打退四波',[['bi','沒有馬的騎兵，就是走路的人。'],['hong','他們走得好慢，哈哈！'],['me','最後一批！衣服都是濕的！']],{at:{x:0,z:10},front:-10,n:[28,38,50],from:['ahead','sides','ahead'],mix:['spear','blade','guard','spear']}),
    hold('camp','假裝李光弼還在這裡，守住營寨',[0,14],45,{sky:'night',scene:'decoy',at:{x:0,z:16},front:-6,help:'天就亮了',first:['hong','點火把！讓他們以為大帥還在！'],late:['me','他們圍著營找人。找不到的。'],tide:{from:'sides',mix:['rider','spear','rider','guard']},relief:['bi','我回來了。找我？']}),
    rush('bi','五百個騎兵，後面還有一大群。一起收下。',{sky:'day',at:{x:0,z:10},front:-8,tide:{yan:.95,tang:.2,chase:1,mix:['rider','spear','rider','blade','guard']}}),
    {id:'riyue',goal:'打到李日越投降',at:{x:0,z:4},front:-12,tide:{yan:.38,tang:.3},
      enter(m){m.foe('riyue',0,max(-40,m.h.z-22),{hp:2400,style:'long',retreat:.2,line:'李光弼在哪裡？抓不到他，我不能回去！',up:'前面打不贏，後面也回不去……那就打！'});m.say('me','那就別回去了。',4)},
      onFlee(m,o){m.w.say('riyue','不打了！我投降！',{side:YAN});m.later(1,()=>{});return true}}
  ],won:'馬留下，人也留下'},

{ id:'heyang',chief:'bi',morale:60,ground:1.2,title:'河陽',sub:'橋上的火',year:759,date:'十月',act:'四、又打起來了',xy:[548,196],place:'river',tier:1.3,heroes:all,
  why:'這座橋丟了，敵人就能再打長安。阿七在長安。',ally:'李光弼、白孝德',enemy:'周摯',
  pages:[
    {art:'story/three',head:'河中間的城',text:'河陽其實是三座城。北岸一座，南岸一座，黃河中間的沙洲上還有一座，叫中潬城。三座城用浮橋連起來。\n史思明就在對岸的洛陽。馬被騙走以後，他氣得要先燒橋，再把三座城一座一座吃掉。\n李光弼說：「這座橋在，敵人就不敢往西打長安。」'}],
  after:[
    {art:'story/boot',head:'靴子裡的刀',text:'李光弼打仗時，靴子裡都放一把短刀：「打輸了，我不會讓他們抓到。」\n這天他把刀拿出來，切了一塊餅，分給四個人。'},
    {art:'four',head:'又是三年',text:'史思明被自己的兒子史朝義殺了。大家都累了。可是仗還沒有完。'}],
  fact:'真的：河陽是北城、中潬城、南城三座城，用浮橋連起來。劉龍仙把右腳翹在馬鬃上罵李光弼；白孝德是安西胡人，自願出戰，只要五十騎在門口接應、大軍擂鼓助威，把劉龍仙砍了。史思明用火船燒橋，李光弼用一百尺長、頭上有鐵叉的長竿頂住，火船自己燒光。他讓敵人自己填溝拆柵欄，再衝出去；又先打最硬的西北角和東南角，旗子急倒三下就全軍衝。編的：四個人也在橋上、兩個角的將領。',
  field:{w:34,n:-104,s:56,clip(o){if(o.z>-52&&o.z<14)o.x=max(-6,min(6,o.x))}},lanes:[-4,0,4],start:{x:0,z:34},tide:{yan:.3,tang:.2},
  setup(m){m.bai=m.lead('bai',5,36,{hp:900,style:'long',home:{x:4,z:24}});m.bi=m.lead('bi',-10,42,{hp:900,home:{x:-10,z:42}});m.squad(TANG,30,0,40,{spread:16,goal:{x:0,z:34}})},
  parts:[
    {id:'long',goal:'單挑劉龍仙',detail:'他舉刀發紅光時，按閃避',front:18,tide:calm,scene:'insult',
      enter(m){m.foe('longx',0,-6,{hp:950,style:'long',line:'李光弼不敢出來，叫女人來？'});m.say('bai','你認得我嗎？不認得？等一下就認得了。',4);m.later(2,()=>m.w.emit('cheer'))}},
    {id:'ships',goal:'打沉火船，保住橋',front:6,at:{x:0,z:4},scene:'poles',tide:{yan:.10,tang:.12,chase:.2},rest:2.4,
      detail:m=>`橋 ${Math.max(0,Math.ceil(m.bridge))}%・還有 ${m.left+m.ships.filter(g=>!g.broken).length} 艘`,
      enter(m){m.bridge=100;m.left=m.hard?11:9;m.ships=[];m.wait=1;m.n=0;m.say('bi','來了。叉住它！',.4);m.say('hong','跑起來！快！',5)},
      step(m,dt){const {w}=m;m.wait-=dt;const on=m.ships.filter(g=>!g.broken);
        if(m.left&&(m.wait<0||!on.length)){m.left--;m.n++;m.wait=m.hard?6:7.4;const z=max(-46,min(8,m.h.z+(m.n%2?-1:1)*w.r(8,20)));
          m.ships.push(m.target('ship',-52,z,{r:2.4,hp:190+m.n*14,vx:8,fire:true}));w.emit('horn',{foe:true})}
        for(const g of on){if(g.x>-8.4){g.x=-8.4;g.vx=0;m.bridge-=dt*(m.hard?5.2:4);if(!g.hit){g.hit=1;w.emit('quake',{x:-6,z:g.z,r:3,foe:true})}}}
        m.s.mark=m.near(on)},
      bar:m=>m.bridge/100,need:m=>!m.left&&m.ships.length>0&&m.ships.every(g=>g.broken),fail:m=>m.bridge<=0&&'橋燒斷了。黃色箭頭指的就是火船，趕快跑過去打。'},
    waves('fence','讓他們自己把柵欄拆開，再衝出去',[['bi','他們在填溝、拆柵欄。別動。'],['hong','他們幫我們開路耶！'],['bi','開了。出去。']],{at:{x:0,z:22},front:8,n:[26,36,48],from:['ahead','ahead','ahead'],captain:'yancap2',tide:{tang:.24}}),
    rush('bi','他們要搶橋。我的旗往地上倒，就全部往前。',{at:{x:0,z:2},front:-10}),
    hold('head','守住橋頭，讓大軍過橋',[0,-58],55,{at:{x:0,z:-54},front:-68,r:12,help:'大軍就過橋了',first:['bai','橋頭我先占了。誰來都一樣。'],late:['hong','後面的快一點！我手好痠！'],relief:['bai','馬都過來了。走！'],tide:{from:'ahead'}}),
    heads('corners','打最硬的兩個角',[['yancap3',-24,-72,'西北角的將領','這個角，誰也打不動！'],['yancap2',24,-64,'東南角的將領'],['yancap',-18,-88,'西北角的將領','再來啊！'],['yancap3',22,-84,'東南角的將領']],
      {at:{x:0,z:-40},front:-62,first:['bi','敵人哪裡最硬？西北角。再來？東南角。就打那裡。'],late:['bai','剩一個。我去。'],tide:{yan:.44,tang:.34}}),
    {id:'zhou',goal:'衝過橋，打敗周摯',at:{x:0,z:-30},front:-62,tide:{yan:.5,tang:.34,chase:.6},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.say('bi','看我的旗。旗子連倒三下，全部往前衝，死也不退！',.4);m.foe('antq',-9,-72,{hp:1750,style:'short',line:'橋還在？那就從橋上推他們下去！'});m.foe('zhou',8,-84,{hp:2350,style:'long',power:.95,wait:30,line:'後面沒有路了。給我上！',up:'誰敢退，我先殺誰！'})}}
  ],won:'橋還在'},

{ id:'zhaojue',chief:'pugu',morale:55,titles:{pugu:'朔方行營節度使'},title:'昭覺寺',sub:'打不動的牆',year:762,date:'十月',act:'五、回家',xy:[600,214],place:'temple',tier:1.35,heroes:all,
  why:'敵人最後的十萬人，都在這裡。',ally:'馬璘、僕固懷恩',enemy:'史朝義',
  pages:[
    {art:'story/emperors',head:'兩個皇帝走了',text:'762 年四月，太上皇唐玄宗死了。十幾天後，唐肅宗也死了。\n新皇帝唐代宗派兒子雍王李适當元帥，又向回紇借兵，要把洛陽拿回來。\n史朝義殺了自己的爸爸史思明，當上大燕皇帝。他帶著最後的十萬人，排在洛陽北邊的昭覺寺。'},
    {art:'cliff',head:'第八年',text:'照月二十六歲了。她算了一下，人生有三分之一在打仗。'}],
  after:[
    {art:'four',head:'牆倒了',text:'敵人的大旗倒了，十萬人一起往後跑。洛陽第二次拿回來了。'},
    {art:'chuan',head:'可是他跑了',text:'史朝義帶著幾百個人，騎馬往東逃。\n照月看著那道灰塵：「他不停，仗就不會停。」\n行川已經在換馬了。'}],
  fact:'真的：762 年四月玄宗、肅宗先後去世，代宗即位，派雍王李适當元帥，向回紇借兵。史朝義十萬人在昭覺寺排陣，唐軍怎麼衝都不動，殺傷很多，陣還是不動。馬璘一個人騎馬衝進去，搶走敵人兩面盾牌，大軍跟著衝，敵人大敗，又在石榴園、老君廟再敗，人馬擠進尚書谷。編的：四個人跟在他後面、拿大盾的將領、堵山谷口、破陣後三路的分法（回紇確實同在唐軍中，通鑑記回紇與唐軍一起追擊）。',
  field:{w:48,n:-96,s:60,wing:40},lanes:[-28,0,28],start:{x:0,z:38},tide:{yan:.56,tang:.40},
  setup(m){m.ma=m.lead('malin',6,40,{hp:1000,style:'long',home:{x:5,z:26}});m.pugu=m.lead('pugu',-14,42,{hp:900,style:'twin',home:{x:-16,z:24}})},
  parts:[
    {id:'wall',goal:'衝向敵陣',kills:60,front:16,
      enter(m){m.say('pugu','全軍，衝過去！',1)}},
    shieldwall('front','正面打不動的盾牆，繞到旁邊或後面打',{scene:'still',z0:-4,half:24,at:{x:0,z:16},front:6,
      lines:[['hong','從旁邊打，他們就轉不過來了！'],['pugu','裂開一點了！']]}),
    heads('shields','搶下盾牌，打開一個洞',[['yancap2',-5,-8,'拿大盾的將領','這面牆，你打不穿！'],['yancap',5,-8,'拿大盾的將領']],
      {at:{x:0,z:14},front:2,scene:'malin',first:['malin','看到那兩面大盾沒有？我要那兩面。'],late:['malin','一面到手。還有一面！'],tide:{yan:.60,tang:.36}}),
    {id:'flags',goal:'跟著馬璘衝進去，砍倒五面大旗',targets:true,at:{x:0,z:14},front:4,tide:{yan:.56,tang:.36},rest:2,
      enter(m){m.say('malin','事情急了！不怕死的，跟我來！',.3);m.ma.follow={x:3,z:5};m.ma.home=null;m.hint('按 R 騎馬，直接衝進去','按「馬」，直接衝進去');
        for(const [x,z] of [[-20,-16],[16,-26],[-8,-44],[24,-56],[-18,-70]]){m.squad(YAN,14,x,z,{mix:['spear','guard','blade','spear'],spread:6,goal:{x,z}});
          m.target('flag',x,z,{r:.9,hp:240,tall:8,onBreak(g){const {w}=m;w.morale=min(100,w.morale+8);w.emit('cheer');const L=w.lanes[x<-10?0:x>10?2:1];L.goal=min(L.goal,z-4);for(const u of w.units)if(u.alive&&u.side===YAN&&hypot(u.x-x,u.z-z)<16&&w.rand()<.7){u.leave=w.time+w.r(.8);u.hunting=u.claimed=false;u.fade=1.6}}})}}},
    clash('rout','陣破了：唐軍、回紇三路一起殺進去',[{name:'西・朔方軍',who:'pugu'},{name:'中・馬璘',who:'malin'},{name:'東・回紇'}],{at:{x:0,z:-14},front:-34,
      help:[['pugu','朔方軍被纏住了！快來！'],['malin','中間被圍住了！']],
      beaten:[['pugu','……先退一步！'],['malin','刀斷了……先退！']],
      first:['mazh','陣破了！跟我衝到底！'],
      won:[['pugu','朔方軍過去了！'],['malin','中間打穿了！'],['hong','回紇那邊也衝進去了！']],
      fell:[['pugu','西邊被頂回來了！'],['malin','中間又合起來了！再衝！'],['chuan','東邊有人掉隊了！']],
      steps:[[45,m=>{const F=m.F[2],L=m.w.lanes[2];if(!F.won){const g=m.w.squad(TANG,12,L.x+8,L.front+16,{lane:2,spread:6,mix:['rider']});F.T.push(...g);F.sT+=g.length}m.say('hong','回紇的騎兵從東邊繞進去了！');m.w.emit('horn')}]]}),
    charge('garden','騎馬在石榴園裡衝三趟！',[-82,-14,-76],{at:{x:0,z:-16},front:-50,first:['malin','他們往石榴園跑了！上馬！'],late:['hong','石榴都被踩爛了，好可惜。']}),
    hold('valley','把他們堵在山谷口',[0,-66],50,{at:{x:0,z:-66},front:-74,help:'大軍就到了',first:['malin','前面是尚書谷。堵住，他們就跑不掉了。'],late:['me','他們想衝回來！擋住！'],relief:['pugu','朔方軍到了！把路全塞滿！'],tide:{from:'both'}}),
    {id:'end',goal:'打敗史朝義',at:{x:0,z:-40},front:-50,tide:{yan:.48,tang:.46},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive&&!o.fled);return a.map(o=>o.name).join('、')},
      enter(m){m.say('malin','裂開了！大家衝啊！',.3);m.foe('xud',-10,max(-90,m.h.z-22),{hp:2200,style:'short',line:'不准退！回去！'});m.foe('chaoyi',8,max(-92,m.h.z-30),{hp:3200,style:'long',power:1.08,wait:26,line:'我爸打下來的，你們都想拿走！',up:'我是大燕的皇帝！我不會輸！',guard:24});m.say('yue','那是我們的家。',32)}}
  ],won:'牆，倒了'},

{ id:'xueye',chief:'pugy',morale:65,title:'雪原',sub:'追最後一個皇帝',year:763,date:'正月',act:'五、回家',xy:[700,90],place:'snow',tier:1.22,heroes:all,
  why:'史朝義跑了。追上他，這場仗才會真的結束。',ally:'僕固瑒',enemy:'史朝義',
  pages:[
    {art:'story/flight',head:'一路往北追',text:'昭覺寺打輸那天，史朝義帶著幾百個騎兵往東跑。\n他跑到汴州。守城的張獻誠是他自己封的大將，城門卻關著，張獻誠已經投降唐朝了。\n他只好往北。在臨清借到三萬人回頭打，被埋伏打散；到了下博又輸一次，最後被圍在莫州。唐軍追了一座城，又一座城，從秋天追到下雪。'},
    {art:'chuan',head:'騎最快的馬',text:'帶隊的是僕固瑒，僕固懷恩的兒子。\n「他的馬也累了。誰先追上，誰就讓大家回家。」\n行川把刀綁在背上：「我們去。」'}],
  after:[
    {art:'cliff',head:'沒有人開門',text:'史朝義跑到范陽，他爸爸起兵的地方。守城的人說：「唐朝又站起來了，我們已經投降了。」\n他坐在城外吃了一頓飯，哭了。然後一個人走進樹林，再也沒有出來。'},
    {art:'four',head:'死掉的名字',text:'八年。打完了。\n行川的刀柄上，已經寫滿了名字。她把刀埋在潼關的路邊。\n「你們守到了。」\n然後她跟照月要了一條圍裙。'}],
  fact:'真的：昭覺寺之後，僕固瑒帶一萬多人一路追史朝義。汴州的張獻誠是史朝義的節度使，關門不讓他進去，舉城投降。史朝義在臨清帶三萬人回頭打，僕固瑒設下埋伏把他打跑。在下博又大敗，他守在莫州，再帶五千騎兵衝出去。到了范陽沒人開門，最後在樹林裡上吊。編的：追上他、砍中他、和他單挑。',
  field:{w:46,n:-112,s:62},lanes:[-28,0,28],start:{x:0,z:46},tide:{yan:.44,tang:.26,mix:['rider','spear','guard','spear','blade']},
  setup(m){m.yang=m.lead('pugy',5,50,{hp:900,style:'twin',follow:{x:5,z:6}})},
  parts:[
    pursue('snow','騎馬追上史朝義！','chaoyi',[[0,-30],[30,-60],[32,-96],[0,-104],[-32,-92],[-34,-50],[-30,0],[-24,40],[10,44],[34,20],[30,-14]],{title:'逃走的皇帝',hits:9,start:[0,18],speed:10.2,front:10,
      first:['pugy','看到了！戴金盔的那個！騎！'],lines:{3:'別追了！我給你們錢！',5:'開門啊！汴州！我是皇帝！'}}),
    {id:'gate',goal:'汴州不開門，他的人散了。打倒還在打的',kills:42,at:{x:0,z:20},front:-6,tide:{yan:.46,tang:.26},scene:'shut',enter(m){m.say('pugy','丟下武器的放走，還在打的，打倒！',.5)}},
    ambush('linqing','臨清：躲在雪地旁邊，等他回頭',{at:{x:17,z:2},n:52,mix:['rider','spear','guard','rider','blade'],first:['pugy','他借到三萬人，要回頭打我們。我們躲起來，讓他走進來。'],late:['pugy','進來了！關門！']}),
    charge('river','下博：騎馬把他們衝到河邊',[-84,-6,-88],{at:{x:0,z:20},front:-50,first:['pugy','回紇的馬隊也到了！從中間衝過去！'],late:['hong','雪都變成泥巴了！']}),
    waves('mozhou','莫州：他們衝出來四次，打回去四次',[['pugy','圍住了。他每天都想衝出來。'],['chuan','手好冷。刀不冷。'],['me','最後一次了。五千個騎兵！']],{at:{x:0,z:-50},front:-66,n:[30,40,54],from:['ahead','sides','around'],mix:['rider','spear','rider','guard']}),
    pursue('wood','最後一次，別讓他跑掉','chaoyi',[[-30,-80],[-34,-40],[-20,6],[12,24],[34,0],[34,-44],[24,-84],[0,-100]],{title:'最後一個大燕皇帝',hits:11,speed:10.9,at:{x:0,z:-40},front:-60,scene:'names',
      first:['chuan','駕！'],lines:{2:'我還有范陽！',4:'李抱忠！開門！',6:'……沒有人要我了？'}}),
    {id:'end',goal:'打敗史朝義',at:{x:0,z:-40},front:-58,tide:{yan:.44,tang:.36},
      enter(m){m.foe('chaoyi',0,max(-106,m.h.z-22),{hp:3000,style:'long',retreat:.15,power:1.05,line:'馬也跑不動了。來吧！',up:'我不想當什麼皇帝！是他們叫我當的！',guard:22});m.say('yue','你累了，我們也累了。',4)},
      onFlee(m){m.w.say('chaoyi','……讓我吃一頓飯，再走。',{side:YAN});return true}}
  ],won:'八年，打完了'},

{ id:'lantian',chief:'quanx',morale:40,side:'tib',title:'藍田',sub:'滿山的火',year:763,date:'十月',act:'五、回家',xy:[440,318],place:'hills',tier:1.4,heroes:all,
  why:'吐蕃占了長安。我們只有兩百個騎兵。用騙的。',ally:'長孫全緒、李日越',enemy:'高暉、吐蕃',
  pages:[
    {art:'story/tibet',head:'西邊來的人',text:'八年打安史，唐朝把西邊守邊的兵全調回來。西邊空了，吐蕃一城一城往東吃。\n763 年秋天，二十多萬吐蕃兵打到長安西邊。邊將送來的急報，被宦官程元振壓住，皇帝一直不知道。等他知道，敵人已經過了渭水。\n唐代宗連夜逃到陝州。吐蕃進了長安，找了一個唐朝宗室當假皇帝。'},
    {art:'yue',head:'才過十個月',text:'麵攤變成麵店了。飛紅管帳，青蘿在隔壁開了藥鋪。行川端麵，常常打破碗。\n替吐蕃帶路的，是一個叫高暉的唐朝刺史。'},
    {art:'cliff',head:'兩百個人',text:'郭子儀手上沒有兵。他叫長孫全緒帶兩百個騎兵，先去藍田看看。'},
    {art:'four',head:'把圍裙解下來',text:'白天打鼓、插旗子。晚上在山上點滿火。\n城裡的老百姓也幫忙騙：「郭令公來了！人多到數不完！」'}],
  after:[
    {art:'cliff',head:'他們自己跑了',text:'半夜，城裡幾百個年輕人在朱雀大街一起打鼓大喊。吐蕃人嚇壞了，第二天全部跑光。\n長安回來了，沒有打一場大仗。'},
    {art:'four',head:'十五天',text:'吐蕃在長安只待了十五天。\n十二月，皇帝回到長安。麵店重新開門那天，第一碗麵，照月端給了長孫全緒。'}],
  fact:'真的：唐朝把河西、隴右的兵調去打安史，吐蕃趁機往東。邊將告急被程元振壓住，代宗逃到陝州。763 年十月吐蕃占了長安，立廣武王李承宏當皇帝，十五天後退走，十二月代宗回長安。郭子儀派長孫全緒帶兩百騎到韓公堆，白天打鼓插旗，晚上點很多火。百姓也騙他們說郭子儀帶大軍來了，又有人半夜在朱雀街打鼓大喊，吐蕃就全部跑了。高暉帶三百多人逃到潼關，被守將李日越抓住殺掉。這個李日越跟野水渡那個同名，史書沒有明說是同一個人，遊戲當成同一個。編的：砍草堆點火、騎馬追高暉。',
  field:{w:44,n:-96,s:60},lanes:[-26,0,26],start:{x:0,z:42},tide:{yan:.42,tang:.22,mix:['rider','spear','guard','spear','archer']},
  setup(m){m.quan=m.lead('quanx',5,46,{hp:900,style:'short',home:{x:5,z:36}})},
  parts:[
    {id:'scout',goal:'打倒看到我們的吐蕃兵',kills:36,front:16,scene:'two',enter(m){m.say('quanx','看到我們的，一個都別放回去！',.8);m.say('me','看到的都打倒，就沒人數了。',6)}},
    beacons('fires','在山上點滿火，讓他們以為大軍來了',[[-30,28],[0,20],[30,26],[-18,2],[20,0],[-34,-22],[2,-24],[34,-28],[-14,-46],[18,-50]],{sky:'night',at:{x:0,z:30},front:6,drums:[[-10,14],[12,-12]],first:['quanx','山上每一堆草都點起來！敵人會來滅火，滅了就再點！'],
      lines:[['tibcap','山上怎麼有火？那邊也有！',1],['luo','老人家在路上喊：郭令公來了！'],['tibcap2','好多鼓聲……到底有幾萬人？',1],['hong','他們在收帳篷了！真的在收！']],done:['quanx','他們信了！走，過河！']}),
    charge('chan','兩百個騎兵，直接衝過滻水',[-70,16,-76],{at:{x:0,z:24},front:-30,first:['quanx','越少人，越要衝得像很多人！'],late:['hong','大聲一點！喊得像兩萬人！'],mix:['rider','spear','rider','guard','blade']}),
    drumming('street','半夜打鼓大喊，把他們嚇走',[[-26,-20],[-8,-44],[14,-30],[28,-58]],12,{at:{x:0,z:-20},front:-40,first:['quanx','城裡的年輕人也在打鼓！一起打！'],late:['yue','長安！我們回來了！'],done:['quanx','他們跑了……全部跑了！']}),
    rush('quanx','跑不掉的，回頭跟我們拚了！',{sky:'day',at:{x:0,z:-20},front:-42,tide:{yan:.95,tang:.25,chase:1,mix:['rider','spear','blade','guard','spear']}}),
    pursue('guide','高暉想逃去潼關。追！','gaohui',[[30,-60],[34,-20],[30,24],[0,44],[-32,24],[-34,-30],[-20,-74],[8,-84]],{title:'替吐蕃帶路的刺史',hits:10,speed:10.8,at:{x:0,z:-30},front:-50,first:['quanx','帶路的那個！別讓他跑了！'],lines:{2:'我只是帶路！只是帶路！',5:'到潼關就安全了！'}}),
    {id:'pass',goal:'打敗高暉',at:{x:0,z:-30},front:-48,tide:{yan:.44,tang:.34},scene:'door',
      enter(m){m.ri=m.lead('riyueb',-6,min(50,m.h.z+12),{hp:1000,home:{x:-4,z:m.h.z}});m.foe('gaohui',0,max(-90,m.h.z-22),{hp:2700,style:'short',line:'那就打出一條路！',up:'皇帝都跑了，我為什麼不能換一邊！',guard:20});m.say('riyueb','我以前也在那一邊。我回頭了，你沒有。',4)}}
  ],won:'長安，又回來了'},

{ id:'fengtian',chief:'hunj',morale:45,ground:1.2,side:'tib',title:'奉天',sub:'抓一個回來',year:765,date:'九月',act:'五、回家',xy:[330,214],place:'fort',tier:1.22,heroes:all,
  why:'十萬吐蕃兵到了城下。在他們排好隊以前，先衝過去。',ally:'渾瑊',enemy:'吐蕃',
  pages:[
    {art:'story/pugu',head:'一家四十六人',text:'僕固懷恩一家，替唐朝戰死了四十六個人。他把女兒嫁到回紇，請來回紇的騎兵，幫唐朝打完了安史之亂。\n仗一打完，就有人說他要造反。他上書喊冤，皇帝沒有替他作主。最後他真的反了。\n765 年秋天，他帶著回紇、吐蕃、党項幾十萬人往長安來，自己卻在半路病死。大軍沒有停。'},
    {art:'four',head:'城裡的人在發抖',text:'奉天在長安西北邊。十萬吐蕃兵走過來，地都在震。\n守城的是渾瑊，才三十歲。'}],
  after:[
    {art:'four',head:'兩百次',text:'渾瑊和吐蕃打了兩百多次。奉天沒有丟。下雨了，吐蕃人退了一點，又停下來。'},
    {art:'steppe',head:'涇陽的消息',text:'回紇和吐蕃合在一起，圍住了涇陽。守涇陽的，是郭子儀。\n「他快七十歲了。」照月說。\n「那我們快一點。」行川已經上馬了。'}],
  fact:'真的：僕固懷恩一家為唐戰死四十六人，女兒嫁回紇；後被誣告謀反，上書不得申辯，764 年反，765 年九月引回紇、吐蕃、党項等數十萬人入寇，在鳴沙病死。765 年九月，吐蕃十萬人到奉天。渾瑊帶兩百個騎兵直接衝過去，用手臂夾住一個敵將，跳上馬帶回來，跟去的人沒有一個中箭。城上的兵看了，才有勇氣。後來他半夜帶兵去打，前後打了兩百多次。編的：抓三個、三個敵將的名字、最後的大將。',
  field:{w:42,n:-104,s:60},lanes:[-26,0,26],start:{x:0,z:44},tide:{yan:.44,tang:.24,mix:['rider','spear','guard','spear','archer']},
  setup(m){m.hun=m.lead('hunj',5,48,{hp:1000,follow:{x:5,z:5}})},
  parts:[
    grab('one','騎馬衝進去，抓一個敵將回來','tibcap',[0,-58],{x:0,z:48,r:7},{title:'正在排隊的將領',taps:3,front:0,scene:'shake',first:['hunj','兩百個人，跟我衝！看到穿得最好的，就抓！'],take:['hunj','抓到了！掉頭！別停！'],exit(m){m.say('hunj','看到沒有？他也會發抖！')}}),
    waves('siege','吐蕃來打城了，打退四波',[['hunj','城上的人不抖了！跟著我打！'],['chuan','這個年輕人不錯。'],['me','他們也會累的。再一次！']],{at:{x:0,z:34},front:14,n:[30,40,54],from:['ahead','sides','around'],mix:['spear','blade','rider','guard'],captain:'tibcap'}),
    grab('two','第二個會騎馬跑。追上去抓','tibcap2',[20,-40],{x:0,z:48,r:7},{title:'騎馬亂跑的將領',taps:4,front:0,at:{x:0,z:30},path:[[30,-60],[0,-90],[-32,-70],[-34,-20],[-10,4],[26,0],[34,-30]],first:['hong','那個看到我們就跑了！好，我喜歡追！'],take:['hong','抓到！你好重喔！']}),
    hold('wall','守住城門，等他們沒力氣',[0,38],44,{at:{x:0,z:38},front:18,r:15,help:'他們就要退了',first:['hunj','他們把全部的人都推上來了。門口一步都不能讓！'],late:['luo','他們死了好多人，還在上！'],relief:['hunj','他們退了！開門，衝出去！'],tide:{from:'ahead',yan:.74}}),
    asleep('night','半夜去他們的營，趁他們睡著',[[-20,-34],[18,-38],[0,-56],[-24,-70],[24,-72]],{sky:'night',at:{x:0,z:-10},front:-44,kills:40,scene:'hush',first:['hunj','走，輕一點。'],late:['hunj','醒了！沒關係，來得及！']}),
    rush('hunj','整片營都亮了！來多少打多少！',{at:{x:0,z:-30},front:-52,tide:{yan:.95,tang:.25,chase:1,mix:['rider','spear','blade','guard','spear']}}),
    grab('three','最大的那個不會自己跌倒。先打贏他','tibcap',[0,-84],{x:0,z:48,r:8},{title:'吐蕃前鋒大將',duel:1900,ring:22,at:{x:0,z:-40},front:-60,first:['hunj','那個是前鋒大將。抓了他，他們就散了。'],take:['me','走！帶他去看看我們的城！']})
  ],won:'奉天沒有丟'},

{ id:'jingyang',chief:'guo',morale:50,side:'tib',title:'涇陽',sub:'不打的仗',year:765,date:'十月',act:'五、回家',xy:[398,198],place:'steppe',tier:1.4,heroes:all,
  why:'郭子儀要一個人走進敵營。需要一個會說草原話的人。',ally:'郭子儀',enemy:'吐蕃',
  pages:[
    {art:'story/uyghur',head:'他們說你死了',text:'回紇本來是唐朝的朋友。香積寺那年，回紇的騎兵跟著郭子儀，一起拿回長安和洛陽。\n僕固懷恩去找回紇，說：「唐朝皇帝死了，郭令公也死了。」回紇信了，跟著吐蕃一起來。\n可是僕固懷恩在半路病死。回紇和吐蕃停在涇陽城外，誰也不聽誰的。'},
    {art:'cliff',head:'一碗麵',text:'四個人趕到涇陽。郭子儀坐在城牆上，快七十歲了。\n照月在他旁邊生火，煮了一碗麵。他吃得很慢，湯都喝完了。'},
    {art:'steppe',head:'幾十萬人',text:'回紇和吐蕃的大軍停在城外。郭子儀只有一萬人。\n「我想去跟回紇的頭目說說話。當年我們一起打過仗。」'},
    {art:'hong',head:'「帶幾個人去？」',text:'「幾個就好。人多了，他們會怕。」\n飛紅放下帳本：「你會說他們的話嗎？」\n「不太會。」\n「那你需要我。」'}],
  after:[
    {art:'steppe',head:'四千個人',text:'回紇和唐軍一起追吐蕃，在靈臺打了大勝仗，救回四千個被抓走的百姓。\n阿七站在長安城門口，一個一個數。\n「都回來了。」'},
    {art:'four',head:'吃麵',text:'那天晚上店裡坐滿了人。照月煮麵，阿七加湯，青蘿切蔥，飛紅收錢，行川端碗。\n她一個都沒有打破。\n\n——完——'}],
  fact:'真的：僕固懷恩騙回紇說唐朝皇帝和郭子儀都死了；懷恩病死後，回紇與吐蕃爭著當頭、互不相讓。郭子儀脫下頭盔和盔甲，丟下槍，走到回紇大營前面。藥葛羅和頭目們認出他，下馬行禮，重新講和，郭子儀拿酒起誓，再一起打敗吐蕃，救回四千人。編的：四個人和麵店。',
  field:{w:44,n:-110,s:60},lanes:[-26,0,26],start:{x:0,z:36},tide:{yan:.46,tang:.26,mix:['rider','spear','guard','spear','archer']},
  setup(m){m.guo=m.lead('guo',3,42,{hp:1000,style:'short',home:{x:2,z:38}})},
  parts:[
    {id:'night',goal:'擋住吐蕃的前鋒',kills:50,front:14,
      enter(m){m.say('guo','老了，就想吃碗麵，也不行。',1);m.say('yue','打完我煮給你吃。',6)}},
    waves('camp','吐蕃騎兵圍上來，打退四波',[['guo','城裡一萬人，外面幾十萬。先活過今晚。'],['chuan','我的圍裙還綁在身上。'],['me','這一波打完，天就亮了！']],{at:{x:0,z:26},front:8,n:[28,36,50],from:['ahead','sides','around'],mix:['rider','spear','rider','blade'],captain:'tibcap'}),
    {id:'walk',goal:'把刀收起來，跟郭子儀走',detail:'不要打。慢慢走過去',at:{x:0,z:20},front:-200,tide:calm,rest:2.4,mark:{x:0,z:-40,r:4},scene:'helmet',
      enter(m){const {w,h}=m;w.peace=true;h.mounted=false;for(const u of w.units){if(u.side===YAN||!u.k.meek)u.leave=w.time+w.r(1.2);u.fade=min(u.fade,1.4)}
        const still={...kinds.rider,meek:true};for(let i=0;i<34;i++)w.spawn(TANG,'rider',-30+i*1.8+w.r(-.4,.4),-47-(i%3)*3,{k:still,wait:true,yaw:0,state:'stand'});
        m.yao=m.lead('yao',0,-43,{hp:900,style:'bow',home:{x:0,z:-43}});m.guo.home={x:0,z:m.guo.z};m.told=0;m.say('hong','令公來了！郭令公來了！',3)},
      step(m,dt){const g=m.guo;if(m.h.z<g.home.z+9)g.home.z=max(-35,g.home.z-dt*3.2);
        const L=[[6,()=>m.w.say('yao','他們說郭子儀死了。你是誰？')],[-8,()=>m.w.say('guo','你看看，我是不是。')],[-22,()=>m.w.say('yao','是他！真的是他！全部下馬！')],[-32,()=>{m.w.say('guo','我們一起打過仗。不要讓別人騙我們打自己人。');m.w.emit('cheer')}]];
        if(m.told<L.length&&g.z<L[m.told][0])L[m.told++][1]()},
      bar:m=>(36-m.guo.z)/70,need:m=>m.told>=4&&m.s.clock>14&&m.guo.z<-33&&m.h.z<-24,exit(m){m.w.emit('cheer')}},
    charge('chase','跟回紇一起騎馬，衝散吐蕃！',[-92,-22,-84],{at:{x:0,z:-24},front:-60,scene:'cup',mix:['rider','spear','rider','guard','blade'],first:['yao','比誰的馬快！'],late:['hong','我贏定了！'],
      enter(m){const {w}=m;w.peace=false;for(const u of w.units)if(u.wait&&u.kind==='rider'){u.k=kinds.rider;u.wait=false;u.goal={x:u.x*.6,z:-72}}if(m.yao)m.yao.home={x:-8,z:-62};m.guo.home={x:0,z:-20}}}),
    {id:'free',goal:'追上吐蕃，救回百姓',targets:true,at:{x:0,z:-30},front:-50,tide:{yan:.5,tang:.40,allies:['rider','spear','blade','guard']},
      enter(m){const {w}=m;w.peace=false;w.emit('horn');for(const u of w.units)if(u.wait&&u.kind==='rider'){u.k=kinds.rider;u.wait=false;u.goal={x:u.x*.6,z:-64}}if(m.yao)m.yao.home={x:-8,z:-56};m.guo.home={x:0,z:-20};m.say('luo','那些車裡，關的都是人！',.6);
        for(const [x,z] of [[-22,-52],[20,-60],[-10,-82],[22,-94]]){m.squad(YAN,10,x,z,{mix:['guard','spear','blade','rider'],spread:6,goal:{x,z}});m.target('cage',x,z,{r:1.5,hp:300,onBreak(){m.folk(8,x,z,[{x:0,z:z+20},{x:0,z:-10},{x:0,z:60}]);w.emit('cheer')}})}}},
    hold('wagons','護住救出來的人，等藥葛羅',[0,-56],55,{at:{x:0,z:-54},front:-64,help:'藥葛羅就到了',first:['luo','他們走不動了。在這裡等，我先幫他們包傷口！'],late:['yue','再一下就到家了。撐住！'],relief:['yao','我的馬隊來了！吐蕃人，看這邊！'],tide:{from:'both',yan:.86}}),
    rush('guo','回紇的兄弟來了。一起上！',{at:{x:0,z:-44},front:-60,tide:{yan:.95,tang:.35,chase:1,allies:['rider','blade','rider'],mix:['rider','spear','blade','guard','spear']}}),
    {id:'zan',goal:'打敗兩個吐蕃大將',at:{x:0,z:-64},front:-76,tide:{yan:.46,tang:.44},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.foe('mazh',-9,max(-104,m.h.z-22),{hp:2500,style:'long',line:'回紇居然跟他們走了！'});m.foe('zanmo',9,max(-106,m.h.z-28),{hp:3300,style:'long',power:1.1,wait:26,line:'人和東西，都是我們搶來的！',up:'幾匹馬就想嚇我？我還有十萬人！',guard:24});m.say('me','打完這一個，就回家。',32)}}
  ],won:'回家吃麵'}
];
battles.forEach((b,i)=>b.n=i+1);
export const byId=Object.fromEntries(battles.map(b=>[b.id,b]));
