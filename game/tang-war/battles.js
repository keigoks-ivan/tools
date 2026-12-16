import { TANG, YAN, kinds } from './war.js';

// Twelve real battles of the 安史之亂, in order. People, places and turns of events follow
//《資治通鑑》卷217–223; the four women and 阿七 are ours. North of the screen is always −z.
const {sin,cos,PI,hypot,min,max,abs}=Math;
const all=['yue','chuan','hong','luo'];
const calm={off:true};

// The big wave of each day. Nobody is counting heads here: hit everything.
const rush=(who,line,more={})=>({id:'rush',rush:true,goal:'大軍壓過來了，全部打飛！',kills:80,tide:{yan:.95,tang:.2,chase:1},enter:m=>m.surge(who,line),...more});
export const battles=[
{ id:'tongguan',titles:{wang:'哥舒翰的馬軍都將'},n:1,title:'潼關',sub:'靈寶峽谷',year:756,date:'六月',act:'一、家沒了',xy:[474,262],place:'canyon',tier:.8,heroes:['yue','chuan'],
  why:'弟弟阿七在軍隊裡。把鞋交給他，帶他回家。',ally:'王思禮',enemy:'崔乾祐',
  pages:[
    {art:'cliff',head:'西元 755 年，冬天',text:'北方大將安祿山造反了。大軍一路往南，一個月就打下洛陽。下一個，是長安。'},
    {art:'yue',head:'沈照月，賣麵的女兒',text:'她和弟弟阿七一起顧麵攤。爸爸是老兵，教她用刀。官府來抓兵，一家要出一個人。阿七搶著去了。'},
    {art:'chuan',head:'裴行川，守潼關的隊長',text:'潼關是長安的大門。她從小在軍營長大，用爸爸留下的陌刀（兩手拿的長刀）。阿七是她隊裡最小的兵。'},
    {art:'canyon',head:'756 年，夏天',text:'潼關守了半年，敵人進不來。照月帶著一雙新鞋，走路來找弟弟。\n她到的那天，皇帝下令：不准守了，出去打。老將軍哥舒翰哭著帶兵出關。阿七也在裡面。'},
    {art:'canyon',head:'去追他',text:'路很窄。右邊是山，左邊是黃河。照月和行川跟著大軍走了進去。'}],
  after:[
    {art:'canyon',head:'阿七沒有出來',text:'馬只剩一匹。阿七把行川推上馬，自己回頭去擋敵人。\n「隊長，幫我跟我姊說，鞋子很合腳。」'},
    {art:'canyon',head:'潼關丟了',text:'二十萬人出關，回來八千多。行川站在照月面前，說不出話。\n「是他救了我。這條命，我欠你們家。」\n照月說：「那就幫我找到他。」'}],
  fact:'真的：朝廷逼哥舒翰出關，在靈寶的窄路中了埋伏，被落石和火車攻擊。編的：照月、行川、阿七。',
  field:{w:17,n:-120,s:112},lanes:[-9,0,9],start:{x:0,z:46},tide:{yan:.40,tang:.30},
  setup(m){m.wang=m.lead('wang',-6,40,{hp:800,home:{x:-6,z:22}})},
  parts:[
    {id:'in',goal:'跟著大軍往前打',kills:40,front:2,
      enter(m){m.say('wang','敵人好少，隊伍也亂亂的。大家追！',1);m.say('chuan','不對……他們在騙我們往裡面走。',6)}},
    {id:'out',goal:'中計了！帶大家往回跑',detail:m=>`逃出去 ${m.saved} 人，要 10 人`,front:-20,tide:{yan:.34,tang:.12,from:'both',chase:.7},at:{x:0,z:0},
      enter(m){
        const {w,h}=m,z=min(20,h.z);
        for(const x of [-13,-8,-3,3,8,13])w.fires.push({x,z:z-17+abs(x)*.3,r:3,t:0});
        for(const [x,k] of [[-9,36],[8,50],[-7,66],[10,80]])w.fires.push({x,z:k,r:2.4,t:0});
        m.wang.home={x:0,z:96};m.convoy(22,h.x,z+2,[{x:2,z:44},{x:-2,z:60},{x:2,z:74},{x:0,z:104}],10,{hp:190});
        m.say('wang','火！前面的路被燒斷了！',.3);m.say('me','往回跑！受傷的先走！',3.4);w.emit('horn',{foe:true});m.roll=1.5;
      },
      step(m,dt){if((m.roll-=dt)<0){m.roll=m.hard?2:2.7;m.w.roll(21,m.h.z+m.w.r(-4,22),-9,m.w.r(-1.5,1.5),1+m.w.rand()*.35)}},
      mark:{x:0,z:100,r:5},bar:m=>m.saved/10,need:m=>m.saved>=10,fail:m=>m.tooFew()&&'太多人沒逃出來。跟在他們旁邊，先打靠近他們的敵人。'},
    rush('wang','人太多了！你們兩個開路，大家跟著殺出去！',{at:{x:0,z:60},front:46}),
    {id:'cui',goal:'擋住崔乾祐',detail:'他舉刀發紅光時，按閃避',at:{x:0,z:84},front:60,tide:{yan:.36,tang:.25},
      enter(m){m.h.z<60&&m.say('wang','關口就在前面！');m.foe('cui',0,max(40,m.h.z-24),{hp:1250,style:'long',retreat:.3,power:.9,line:'一個都別放回潼關！'});m.say('me','你們先走，我來擋！',4)}}
  ],won:'能走的，都走了'},

{ id:'changan',n:2,title:'長安',sub:'逃出京城',year:756,date:'七月',act:'一、家沒了',xy:[400,244],place:'changan',tier:.88,heroes:['yue','chuan','hong'],
  why:'家裡的人和鄰居還在城裡。去接他們出來。',ally:'崔光遠',enemy:'孫孝哲',
  pages:[
    {art:'cliff',head:'皇帝先跑了',text:'潼關一丟，皇帝天沒亮就逃出長安，沒有告訴大家。潼關丟了十天後，燕軍進城，到處抓人。'},
    {art:'hong',head:'燕飛紅，商隊的護衛',text:'她在長安長大，爸爸是從西域來的商人。打仗了，街上的人看到她的臉，就說她是敵人那邊的。\n她沒有走。她把鄰居的小孩藏在自己的店裡。'},
    {art:'hong',head:'三個人',text:'照月和行川回到麵攤，裡面站著一個拿雙刀的女生，背後是一屋子小孩。\n「你們是來抓人的，還是來救人的？」\n「救人。」\n「那一起。」'}],
  after:[
    {art:'cliff',head:'城門開了',text:'京兆尹崔光遠（管長安的官）先替燕軍管長安。這天他帶著十幾個官員一起逃，去找新皇帝。鄰居都出來了。'},
    {art:'hong',head:'阿七的消息',text:'一個逃出來的兵說：被抓的人，都往東邊送了，要去洛陽。\n照月往東走。行川跟著。飛紅想了想，也跟上。\n「我得讓他們看看，我是哪邊的人。」'}],
  fact:'真的：崔光遠替燕軍做官，後來和長安縣令蘇震帶十幾個人逃去靈武。孫孝哲是燕軍管長安的人。編的：麵攤和那一屋小孩。',
  field:{w:34,n:-27,s:40},lanes:[-18,0,18],start:{x:0,z:33},tide:{yan:.42,tang:.10,allies:['spear','spear']},
  parts:[
    {id:'street',goal:'把燕兵趕出這條街',kills:45,front:16,
      enter(m){m.say('hong','小孩都在我後面。一個都別放過來！',1);m.say('yue','這裡是我家。出去。',6)}},
    {id:'cages',goal:'打開三輛囚車',targets:true,front:2,at:{x:0,z:26},rest:2,
      enter(m){m.say('chuan','那邊有囚車！他們在抓人！',.4);
        for(const [x,z] of [[-21,16],[21,6],[-8,-10]]){m.squad(YAN,9,x,z,{mix:['guard','spear','blade'],spread:5,goal:{x,z}});
          m.target('cage',x,z,{r:1.5,hp:170,onBreak(){m.folk(6,x,z,[{x:0,z:34}],{wait:false});m.w.emit('cheer')}})}}},
    {id:'escort',goal:'帶大家走到城門',detail:m=>`出城 ${m.saved} 人，要 11 人`,front:-60,at:{x:0,z:22},tide:{yan:.42,tang:.08,from:'sides',chase:.35},
      enter(m){const z=max(22,m.h.z+4);m.say('cuig','我是崔光遠。門我來開，人交給你們！',.5);m.cuig=m.lead('cuig',3,z-2,{hp:700,style:'short',home:{x:3,z:-20}});m.convoy(18,0,min(34,z),[{x:0,z:4},{x:0,z:-22,spread:.3},{x:0,z:-46,spread:.2}],11,{hp:95})},
      mark:{x:0,z:-25,r:5},bar:m=>m.saved/11,need:m=>m.saved>=11,fail:m=>m.tooFew()&&'太多鄰居被抓走了。先打追著他們的敵人。'},
    rush('hong','他們全追來了。來啊，一起上！',{at:{x:0,z:0},front:-14,tide:{yan:.95,tang:.08,chase:1,from:'sides'}}),
    {id:'sun',goal:'擋住孫孝哲',detail:'打倒他，大家才能走遠',at:{x:0,z:-18},front:-4,tide:{yan:.38,tang:.14,from:'sides'},
      enter(m){m.foe('sun',0,min(34,m.h.z+24),{hp:1700,style:'short',retreat:.25,escape:1,line:'誰敢開城門？把他們全抓回來！'});m.say('hong','你抓了那麼多人，換你跑了。',4)}}
  ],won:'大家都出城了'},

{ id:'yongqiu',n:3,title:'雍丘',sub:'草人借箭',year:756,date:'秋天',act:'一、家沒了',xy:[668,262],place:'night',tier:.95,heroes:all,
  why:'往東找阿七，路被燕軍圍城擋住。先幫城裡的人。',ally:'張巡',enemy:'令狐潮',
  pages:[
    {art:'luo',head:'蘇青蘿，醫生的女兒',text:'她從東邊的睢陽來，送藥給雍丘的傷兵。城被圍了四十天，她出不去，就拿起弓站上城牆。'},
    {art:'night',head:'一千對四萬',text:'守城的是縣令張巡。城裡箭射光了。\n他叫大家綁稻草人，穿上黑衣服，半夜用繩子放下城牆。敵人以為是人，拼命射箭。'},
    {art:'night',head:'今晚',text:'張巡看著她們四個：「草人騙來很多箭。今天晚上，放下去的不是草人。」\n「是誰？」\n「是你們。」'}],
  after:[
    {art:'night',head:'敵人一路逃',text:'令狐潮的營燒了。他站在遠處喊話，城上的雷萬春臉上中了六箭，一動也不動。'},
    {art:'cliff',head:'四個人',text:'照月要找弟弟。行川要還一條命。飛紅要大家知道她是自己人。青蘿說：「我要回睢陽。我爸在那裡，那裡也快被圍了。」\n從這天起，四個人一起走。'}],
  fact:'真的：張巡用草人騙到幾十萬支箭，後來改放五百個真的士兵下去，燒了敵營。雷萬春臉中六箭不動。編的：四個人也在那五百人裡。',
  field:{w:34,n:-96,s:44},lanes:[-20,0,20],start:{x:0,z:28},tide:{yan:.42,tang:.26},
  setup(m){m.lei=m.lead('lei',5,34,{hp:800,style:'long',home:{x:4,z:26}})},
  parts:[
    {id:'arrows',goal:'守住城門，讓草人多騙點箭',kills:45,front:8,
      enter(m){m.dummy=0;m.say('xun','草人放下去了。你們擋住下面，別讓人靠近看。',.8);m.say('luo','他們真的在射草人！',7)},
      step(m,dt){if((m.dummy-=dt)<0){m.dummy=.16;const {w}=m,x=w.r(-26,26);w.arrows.push({x:x*.7,z:m.h.z-30,y:1.5,x0:x*.7,z0:m.h.z-30,x1:x,z1:47,t:0,dur:1.3,side:TANG,dmg:0,T:null,high:5,wall:w.r(2,6)})}}},
    {id:'raid',goal:'半夜偷襲，燒掉四堆糧草',targets:true,at:{x:0,z:4},front:-16,tide:{yan:.16,tang:.30,chase:.2,allies:['blade','blade','guard']},rest:2.4,
      enter(m){m.say('lei','他們以為又是草人，都睡了。走！',.5);m.w.emit('horn');
        for(const [x,z] of [[-22,-26],[18,-34],[-12,-58],[20,-70]]){
          for(const u of m.squad(YAN,14,x,z,{mix:['spear','guard','spear','archer'],spread:7,goal:{x,z}}))u.asleep=6.5;
          m.target('grain',x,z,{r:1.9,hp:210,onBreak(){m.w.fires.push({x,z,r:3,t:0})}})}}},
    rush('lei','整座營都醒了！好，省得一個一個找！',{at:{x:0,z:-40},front:-54}),
    {id:'linghu',goal:'打敗令狐潮',detail:'他想逃，別讓他跑掉',at:{x:0,z:-44},front:-50,tide:{yan:.40,tang:.3},
      enter(m){m.foe('linghu',m.h.x>0?-8:8,max(-88,m.h.z-22),{hp:1900,style:'short',retreat:.2,line:'又是草人？不對……是真人！快起來！'});m.say('me','這次不是草人。',4)}}
  ],won:'敵營燒光了'},

{ id:'liangzhou',n:4,title:'涼州',sub:'七座小城',year:757,date:'正月',act:'二、撐下去',xy:[246,169],place:'liangzhou',tier:1,heroes:all,
  why:'飛紅的爸爸被困在涼州。去救他。',ally:'崔稱',enemy:'蓋庭倫',
  pages:[
    {art:'hong',head:'一封信',text:'飛紅收到商隊帶來的信。涼州的兵馬使蓋庭倫和商人安門物聯手造反，殺了節度使。\n她爸爸不肯跟他們一起，被關了起來。'},
    {art:'hong',head:'「我一個人去就好。」',text:'行川已經在綁馬鞍了。照月說：「你幫我顧過家裡的小孩。」\n青蘿把藥箱背起來：「我爸說，先救近的，再救遠的。涼州最近。」\n其實一點也不近。'},
    {art:'hong',head:'大城裡面有七座小城',text:'敵人占了五座。官軍只剩兩座，崔稱在守。前面兩座已經搶回來，還有三座。'}],
  after:[
    {art:'hong',head:'爸爸說的話',text:'「你在長安長大，會說三種話，拿兩把刀。誰說你只能是一邊的人？」\n飛紅笑了，又哭了。'},
    {art:'hong',head:'太原來的信',text:'商隊還帶來一個名字：俘虜名單上，有一個叫沈七的。他被押著，在太原城外挖土。'}],
  fact:'真的：757 年正月，蓋庭倫和安門物等人占了涼州七座小城裡的五座，崔稱用剩下兩座的兵打了十七天平定。編的：飛紅的爸爸。',
  field:{w:34,n:-64,s:60},lanes:[-20,0,20],start:{x:0,z:40},tide:{yan:.42,tang:.32},
  camps:[{id:'east',name:'東小城',x:20,z:2,lane:2,guards:26,r:8},{id:'west',name:'西小城',x:-20,z:-12,lane:0,guards:28,r:8},{id:'north',name:'北小城',x:4,z:-40,lane:1,guards:32,r:8}],
  setup(m){m.cheng=m.lead('cheng',6,42,{hp:800,style:'short',home:{x:4,z:28}})},
  parts:[
    {id:'gate',goal:'衝進大城',kills:45,front:16,
      enter(m){m.say('cheng','我是崔稱。打了十幾天，就等你們了！',1);m.say('hong','爸，我回來了。',6)}},
    {id:'camps',goal:'搶回三座小城',camps:true,at:{x:0,z:24},front:12,
      onCamp(m,b,n){if(b.id==='north')m.say('hong','爸！你在不在裡面？',.5);if(n===2)m.say('cheng','剩最後一座了！',.5)}},
    rush('cheng','他們全部出城了！就在這裡打完！',{at:{x:0,z:0},front:-16}),
    {id:'lords',goal:'打敗安門物、蓋庭倫',at:{x:0,z:-14},front:-30,tide:{yan:.44,tang:.34},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.length===2?'先打倒安門物':'最後一個：'+(a[0]?.name||'')},
      enter(m){m.foe('menwu',-8,max(-60,m.h.z-22),{hp:1700,style:'twin',line:'燕飛紅！你爸爸是我的老朋友，你也過來吧！',onFall(){m.gai.cage&&m.wake()}});
        m.say('hong','朋友不會把朋友關起來。',4.5);
        m.gai=m.foe('gai',8,max(-61,m.h.z-28),{hp:2300,style:'long',wait:9999});m.wake=()=>{if(!m.gai.cage)return;m.gai.cage=false;m.w.emit('officer',{o:m.gai});m.w.say('gai','我有六萬人！你們有幾個？',{side:YAN});m.later(4,()=>m.w.say('hong','四個。夠了。'))};m.later(38,m.wake)}}
  ],won:'涼州平定了'},

{ id:'taiyuan',n:5,title:'太原',sub:'地道',year:757,date:'二月',act:'二、撐下去',xy:[533,111],place:'taiyuan',tier:1.05,heroes:all,
  why:'俘虜名單上有阿七。他被押在太原城外。',ally:'李光弼',enemy:'蔡希德',
  pages:[
    {art:'cliff',head:'十萬對一萬',text:'敵人四路大軍，十萬人圍太原。城裡的好兵都被調走了，剩不到一萬，很多是剛拿起武器的百姓。'},
    {art:'chuan',head:'守城的是李光弼',text:'他話很少。他問：「你們會什麼？」\n行川：「砍。」\n「好。」\n他在城裡挖了很多地道。敵人在外面罵人，地上突然伸出一隻手，把人抓下去。敵人走路都要先看地上。'},
    {art:'chuan',head:'今天的計畫',text:'地道已經挖到敵營下面，用木頭撐著。把敵人引過來，再把木頭抽掉。'}],
  after:[
    {art:'cliff',head:'晚了一步',text:'照月找遍俘虜營。有人記得阿七：「那個小子？昨天被押走了，往洛陽。他一直在講他姊姊的麵。」'},
    {art:'luo',head:'青蘿的信',text:'睢陽也被圍了，十三萬人。城裡只有幾千。\n照月看著往洛陽的路，再看看青蘿。\n「先去睢陽。阿七會等我。你爸那邊不能等。」'}],
  fact:'真的：李光弼用不到一萬人守太原，地道挖到敵營下面，假裝投降那天讓敵營塌下去，死了一千多人。編的：阿七在那裡挖土。',
  field:{w:30,n:-70,s:46},lanes:[-18,0,18],start:{x:0,z:30},tide:{yan:.42,tang:.26},
  setup(m){m.li=m.lead('bi',-5,36,{hp:900,style:'long',home:{x:-4,z:32}})},
  parts:[
    {id:'towers',goal:'別讓攻城車碰到城牆',targets:true,front:6,tide:{yan:.40,tang:.28},
      detail:m=>{const g=m.w.targets.filter(g=>g.part==='towers'&&!g.broken);return `還剩 ${g.length} 輛・最近的離城牆 ${Math.max(0,Math.round(42-Math.max(-99,...g.map(g=>g.z))))} 步`},
      enter(m){m.say('bi','車到牆下，城就破了。去。',.8);let i=0;for(const [x,z] of [[-16,-18],[15,-30],[-2,-46],[20,-60]])m.target('tower',x,z,{r:1.9,hp:m.hard?420:340,vz:m.hard?1.15:.95,tall:6,seed:i++})},
      fail:m=>m.w.targets.some(g=>g.part==='towers'&&!g.broken&&g.z>41)&&'攻城車碰到城牆了。先打離城牆最近的那一輛。'},
    {id:'lure',goal:'把敵人引到紅旗圈裡打',at:{x:0,z:4},front:-12,tide:{yan:.56,tang:.22,chase:.9},detail:m=>m.in?'就是這裡！繼續打':'站到紅旗圈裡面',
      enter(m){m.hole={x:0,z:-12,r:13};m.count=0;m.say('bi','地道在那四面紅旗中間。把他們引過去。',.5);for(const [x,z] of [[-12,-12],[12,-12],[0,-24],[0,0]])m.target('mark',x,z,{r:.3,hp:1,safe:true,part:'cliff'});m.last=m.w.stats.ko},
      step(m){m.in=hypot(m.h.x-m.hole.x,m.h.z-m.hole.z)<m.hole.r+2;const k=m.w.stats.ko;if(m.in)m.count+=k-m.last;m.last=k},
      mark:{x:0,z:-12,r:13},bar:m=>m.count/100,need:m=>m.count>=100,rest:4.2,
      exit(m){const {w,hole}=m;m.w.say('bi','抽掉木頭！');w.crawl(.5,1.4);
        for(let i=0;i<7;i++)w.later(1+i*.22,()=>{const a=i*2.4,r=i?4+i:0,x=hole.x+sin(a)*r,z=hole.z+cos(a)*r;w.emit('quake',{x,z,r:8,heavy:true});for(const u of w.units)if(u.alive&&u.side===YAN&&hypot(u.x-x,u.z-z)<9)w.harm(u,999,w.r(-3,3),w.r(-3,3),9,w.hero)});
        w.later(2.7,()=>{w.emit('pit',hole);w.emit('rally',{text:'敵營塌下去了'});w.emit('cheer')})}},
    rush('bi','敵營亂了。全部衝進去。',{at:{x:0,z:4},front:-20}),
    {id:'cai',goal:'打敗蔡希德',at:{x:0,z:0},front:-30,tide:{yan:.40,tang:.34},
      enter(m){m.foe('cai',6,max(-64,m.h.z-24),{hp:2500,style:'long',line:'地會吃人？我不信！'});m.say('chuan','那你站過來一點。',4)}}
  ],won:'太原守住了'},

{ id:'suiyang',n:6,title:'睢陽',sub:'三十騎',year:757,date:'八月',act:'二、撐下去',xy:[720,292],place:'plain',tier:1.1,heroes:all,
  why:'青蘿的家被圍。城裡快沒東西吃了，出去找救兵。',ally:'南霽雲',enemy:'尹子奇',
  pages:[
    {art:'luo',head:'青蘿回家了',text:'爸爸還在，瘦了一大圈。城裡已經圍了好幾個月，大家在煮茶葉和紙吃。張巡也在這裡。'},
    {art:'gate',head:'南霽雲',text:'他是全城射箭最準的人，射瞎過敵人大將的左眼。\n他要帶三十個人騎馬衝出去，到隔壁城借兵。外面有好幾萬人。'},
    {art:'gate',head:'「再加四個。」',text:'青蘿爸爸把最後半塊餅塞給她：「救兵來了，再回來吃麵。」'}],
  after:[
    {art:'gate',head:'三千人，進城一千',text:'隔壁的大官有兵有糧，擺了一桌好菜，就是不肯出兵。南霽雲咬斷自己一根手指：「城裡的人一個月沒吃飯了。我吃不下。」\n最後只帶回三千人，殺進城的只剩一千。'},
    {art:'luo',head:'天亮之前',text:'爸爸把青蘿推出城：「你手穩，去救更多人。去找大軍來。」\n能救睢陽的，只有剛集合起來的唐軍主力。他們正要打長安。'}],
  fact:'真的：南霽雲帶三十人衝出包圍求救，賀蘭進明不肯出兵，他咬斷手指。後來帶三千人殺回來，只有一千人進城。編的：青蘿和她爸爸。',
  field:{w:40,n:-150,s:62},lanes:[-24,0,24],start:{x:0,z:46},tide:{yan:.52,tang:.06,chase:.9},
  setup(m){m.nan=m.lead('nanj',4,44,{hp:900,style:'bow',follow:{x:3,z:4}})},
  parts:[
    {id:'out',goal:'騎馬衝出去！',detail:m=>`還有 ${Math.max(0,Math.round(m.h.z+96))} 步`,mark:{x:0,z:-100,r:6},front:20,bar:m=>(46-m.h.z)/142,need:m=>m.h.z<-95,
      enter(m){m.h.mounted=true;m.h.rideT=.6;for(const u of m.squad(TANG,10,0,50,{mix:['rider'],spread:6}))Object.assign(u,{goal:{get x(){return m.h.x},get z(){return m.h.z-2}}});
        m.say('nanj','不要停！停下來就走不掉了！',.6);m.hint('騎馬時按 J 左右砍，按 K 跳下來重擊','騎馬時按「砍」左右砍');
        for(const z of [10,-14,-38,-62,-84])m.squad(YAN,16,m.w.r(-8,8),z,{spread:11,mix:['spear','guard','spear','archer','rider'],chase:true})}},
    {id:'yang',goal:'打敗追來的楊朝宗',at:{x:0,z:-104},front:-112,tide:{yan:.3,tang:.2},rest:4,
      enter(m){m.squad(TANG,12,m.h.x,m.h.z+5,{spread:7,mix:['spear','guard']});m.foe('yang',0,max(-146,m.h.z-24),{hp:1700,power:.85,style:'long',line:'幾十個人也想出去？'});m.say('nanj','我的箭，從來不留著過年。',4)}},
    rush('nanj','後面全是人！殺出一條路來！',{at:{x:0,z:-104},front:-108,tide:{yan:.95,tang:.1,chase:1,from:'both'}}),
    {id:'back',goal:'護送送糧的人回城',detail:m=>`進城 ${m.saved} 人，要 10 人`,at:{x:0,z:-110},front:-60,tide:{yan:.48,tang:.22,from:'both',chase:.4},rest:3,
      enter(m){m.say('nanj','只借到這些人。走，回家！',.4);m.say('luo','城裡的人在等這些米。',5);m.convoy(22,m.h.x*.4,max(-120,m.h.z-4),[{x:-6,z:-70},{x:6,z:-30},{x:0,z:10},{x:0,z:56}],10,{hp:150,load:true});m.squad(TANG,24,0,max(-118,m.h.z),{spread:10})},
      mark:{x:0,z:56,r:6},bar:m=>m.saved/10,need:m=>m.saved>=10,fail:m=>m.tooFew()&&'米沒有送進城。跟緊送糧的人，先打靠近他們的敵人。'}
  ],won:'米送進城了'},

{ id:'xiangji',n:7,title:'香積寺',sub:'拿回長安',year:757,date:'九月二十七',act:'三、打回去',xy:[386,284],place:'xiangji',tier:1.15,heroes:all,
  why:'大軍要打長安。打贏了，才能去救睢陽，去洛陽找阿七。',ally:'廣平王李俶、郭子儀、李嗣業',enemy:'安守忠、李歸仁',
  pages:[
    {art:'cliff',head:'十五萬對十萬',text:'廣平王李俶帶兵。李嗣業在最前面，郭子儀在中間，王思禮在後面，還有從草原來幫忙的回紇騎兵。地點在長安南邊，香積寺。'},
    {art:'four',head:'你們是前鋒',text:'照月看得到長安的城牆。她家就在牆裡面。\n青蘿說：「打快一點。睢陽在等。」'}],
  after:[
    {art:'four',head:'長安，回來了',text:'天黑前，燕軍敗了。第二天唐軍進城，路邊站滿了人，又哭又笑。麵攤還在，只是少了一面牆。'},
    {art:'yue',head:'照月看到他了',text:'敵人撤退時，俘虜被綁成一串，往東走。最後面那個，腳上是她縫的鞋。\n「阿七——！」\n他回頭了。馬車轉過山，看不見了。'},
    {art:'luo',head:'三天',text:'十月，睢陽破了。救兵只晚到三天。張巡、南霽雲、雷萬春都死了。青蘿的爸爸也沒有出來。\n她坐了一晚上，早上把弓弦換新。\n「走吧。先把你弟弟帶回來。」'}],
  fact:'真的：李嗣業拿著長刀站在最前面，把快垮的唐軍擋住。敵人的伏兵被僕固懷恩和回紇騎兵打掉。睢陽城破三天後，救兵才到。編的：四個人和阿七。',
  field:{w:46,n:-74,s:66},lanes:[-26,0,26],start:{x:0,z:44},tide:{yan:.48,tang:.36},
  camps:[{id:'west',name:'灃水寨',x:-27,z:-8,lane:0,guards:30},{id:'mid',name:'鼓臺寨',x:0,z:-20,lane:1,guards:30},{id:'east',name:'柳林寨',x:27,z:-8,lane:2,guards:30}],
  setup(m){const {w}=m;m.li=m.lead('li',-7,34,{hp:900,home:{x:-6,z:30}});m.guo=m.lead('guo',0,57,{hp:900,style:'short',home:{x:0,z:57}});
    w.morale=24;for(let i=0;i<3;i++)w.squad(TANG,14,w.lanes[i].x*.8,40,{lane:i,spread:8,mix:['spear','guard','spear','archer']});
    const fell=w.fell.bind(w);w.fell=(u,by)=>{if(u.raid&&u.side===YAN)m.slain=(m.slain||0)+(by?.hero?1:.5);fell(u,by)}},
  parts:[
    {id:'line',goal:'擋住敵軍',kills:60,front:22,
      enter(m){m.say('li','前面垮了！今天不拚命，大家都得死在這裡！',1);m.say('chuan','站成一排，刀像牆一樣往前推！',6);m.squad(YAN,20,0,18,{spread:14,mix:['spear','spear','guard','blade']})}},
    {id:'tian',goal:'打敗田乾真',at:{x:0,z:22},front:6,
      enter(m){m.foe('tian',m.h.x<0?12:-12,m.h.z-24,{hp:1700,style:'long',line:'哪裡來的女人？讓開！'});m.say('me','這句話我聽很多次了。',4)}},
    {id:'camps',goal:'攻下三座敵寨',camps:true,at:{x:0,z:20},front:4,
      onCamp(m,b,n){if(n===1)m.say('li','拿下一座了！再來！',.3);
        if(n===2&&!m.gui){m.gui=m.lead('lirg',m.h.x,max(-70,m.h.z-26),{hp:2100,hunt:true,retreat:.42,style:'long'});m.w.emit('officer',{o:m.gui});m.w.say('lirg','唐軍也想拿這條線？',{side:YAN})}},
      exit(m){const g=m.gui;if(g?.alive&&!g.fled){g.fled=g.ward=true;g.engaged=false;g.state='flee';g.t=0}}},
    {id:'ambush',goal:'騎馬回去救郭子儀',at:{x:0,z:4},front:-20,tide:{yan:.36,tang:.36},rest:2,
      enter(m){const {w,guo}=m;m.slain=0;m.sent=18;guo.canFall=true;guo.hp=guo.max;w.say('guo','東邊樹林有伏兵！中軍快擋不住了！');w.emit('horn',{foe:true});m.hint('按 R 騎馬趕回去！','按「馬」趕回去！');
        m.send=()=>m.squad(YAN,6,44,42,{mix:['rider'],spread:8,raid:true,quarry:guo,goal:guo});for(let i=0;i<3;i++)m.send();
        m.later(9,()=>{m.pugu=m.lead('pugu',-36,60,{hp:900,style:'twin',home:{x:14,z:46}});m.squad(TANG,10,-36,58,{mix:['rider'],spread:5,goal:{x:16,z:44}});m.w.say('pugu','回紇的兄弟來了！別讓他們跑掉！');m.w.emit('horn')})},
      step(m){const n=m.w.units.reduce((n,u)=>n+(u.alive&&u.raid?1:0),0);if(n<15&&m.sent<72){m.sent+=6;m.send()}m.s.mark=m.guo},
      detail:m=>'郭子儀體力 '+Math.ceil(m.guo.hp/m.guo.max*100)+'%',bar:m=>m.slain/34,need:m=>m.slain>=34,
      fail:m=>!m.guo.alive&&'郭子儀的大旗倒了。看到東邊有伏兵，馬上騎馬回去。',
      exit(m){m.guo.canFall=false;for(const u of m.w.units)if(u.alive&&u.raid)u.leave=m.w.time+m.w.r(1);m.w.say('guo','好險。前面交給你們了！')}},
    rush('li','敵人亂了！全軍往前，一步都不准退！',{at:{x:0,z:-10},front:-24}),
    {id:'final',goal:'打敗兩個敵將',at:{x:0,z:-26},front:-36,tide:{yan:.46,tang:.40},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.length===2?'李歸仁、安守忠':'最後一個：'+(a[0]?.name||'')},
      enter(m){const z=max(-66,min(-44,m.h.z-24));if(m.h.z>0)m.hint('往北騎，殺進敵軍主營','騎馬往前，殺進敵營');
        m.gui2=m.foe('lirg',-9,z,{hp:1700,style:'long',line:'又是你。這次我不退了！',onFall(){m.wake()}});
        m.an=m.foe('anshou',9,z-6,{hp:2100,style:'long',power:1.08,wait:9999});m.wake=()=>{if(!m.an.cage)return;m.an.cage=false;m.w.emit('officer',{o:m.an});m.w.say('anshou','長安是大燕的！誰都別想進城！',{side:YAN})};m.later(45,m.wake);
        m.later(16,()=>{m.lead('yehu',-30,-70,{hp:800,style:'twin',home:{x:-12,z:-58}});m.squad(TANG,14,-30,-70,{mix:['rider'],spread:6,goal:{x:-6,z:-54}});m.w.say('yehu','回紇葉護在此！前後夾住！');m.w.morale=min(100,m.w.morale+8);m.w.emit('horn')})}}
  ],won:'長安，回來了'},

{ id:'luoyang',n:8,title:'洛陽',sub:'把他帶回來',year:757,date:'十月',act:'三、打回去',xy:[566,237],place:'luoyang',tier:1.2,heroes:all,
  why:'阿七就關在這裡。',ally:'葉護',enemy:'張通儒',
  pages:[
    {art:'cliff',head:'新店',text:'兩天前，敵人在新店占了山坡，把唐軍壓下來。忽然，黃色的塵土裡飛出十幾支箭。\n敵人回頭大喊：「回紇來了！」整支大軍就散了。'},
    {art:'yue',head:'他們要殺俘虜',text:'燕軍要丟下洛陽逃走，走之前要殺掉抓來的人。\n照月沒有等大軍。四個人先進了城。'}],
  after:[
    {art:'yue',head:'囚車裡的人',text:'阿七很瘦，長高了。他看著姊姊，先低頭看自己的腳。\n「鞋子磨破了。」\n「我再做。」\n她抱著他，哭得像個小孩。'},
    {art:'chuan',head:'行川不敢走過來',text:'阿七先看到她：「隊長！你的馬呢？」\n她說：「還你。」然後把臉轉過去。'},
    {art:'four',head:'回家',text:'五個人一起走回長安。大家都以為，戰爭快結束了。'}],
  fact:'真的：新店之戰唐軍和回紇前後夾擊，敵人大敗。燕軍逃出洛陽前，殺了被俘的唐軍將領三十多人。編的：四個人搶先進城救人。',
  field:{w:22,n:-70,s:60},lanes:[-12,0,12],start:{x:0,z:46},tide:{yan:.46,tang:.22},
  setup(m){m.yehu=m.lead('yehu',6,50,{hp:900,style:'twin',home:{x:5,z:30}})},
  parts:[
    {id:'road',goal:'衝進洛陽',kills:50,front:14,
      enter(m){m.say('yue','阿七，我來了。',1);m.say('yehu','你們跑得比我的馬還快！',6)}},
    {id:'jail',goal:'快！打開囚車救人',targets:true,at:{x:0,z:20},front:-12,tide:{yan:.44,tang:.2},limit:100,
      detail:m=>`還剩 ${Math.max(0,Math.ceil((m.hard?85:105)-m.s.clock))} 秒`,
      enter(m){m.say('hong','他們要動手了！快打開囚車！',.3);let i=0;for(const [x,z] of [[-13,4],[13,-12],[-12,-30],[10,-48]]){const last=++i===4;
        m.squad(YAN,9,x,z,{mix:['blade','guard','spear'],spread:5,goal:{x,z}});m.target('cage',x,z,{r:1.5,hp:260,onBreak(){m.folk(5,x,z,[{x:0,z:z+16},{x:0,z:66}]);m.w.emit('cheer');if(m.w.targets.filter(g=>g.part==='jail'&&!g.broken).length===0){m.w.say('qi','……姊？');m.w.emit('cheer')}}})}},
      fail:m=>m.s.clock>(m.hard?85:105)&&'太慢了。先跑去打囚車，旁邊的敵人等一下再打。',rest:3},
    rush('chuan','整條街都是兵。阿七在後面，一個都別放過去。',{at:{x:0,z:-4},front:-16}),
    {id:'zhang',goal:'打敗擋路的敵將',at:{x:0,z:-20},front:-24,tide:{yan:.42,tang:.3},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.say('yue','帶他走。這裡我來。',.4);m.foe('zhang',-6,max(-64,m.h.z-22),{hp:2100,style:'short',line:'把俘虜留下！'});m.foe('tian',7,max(-66,m.h.z-28),{hp:2500,style:'long',wait:24,line:'香積寺的帳，今天算！'})}}
  ],won:'阿七回來了'},

{ id:'yecheng',n:9,title:'鄴城',sub:'大風',year:759,date:'三月',act:'四、又打起來了',xy:[632,172],place:'storm',tier:1.25,heroes:all,
  why:'鄰居王伯三個兒子都被抓去當兵。去帶他們回來。',ally:'郭子儀、李光弼',enemy:'史思明',
  pages:[
    {art:'cliff',head:'兩年後',text:'麵攤重新開了。阿七的手抖，不能再拿刀，他負責煮湯。\n官府又來抓兵。隔壁王伯，三個兒子都被帶走。'},
    {art:'chuan',head:'「我去帶他們回來。」',text:'行川把刀從牆上拿下來。照月看著阿七。\n阿七說：「姊，你去。這次換我顧攤子。」'},
    {art:'storm',head:'六十萬人，沒有老大',text:'九個節度使一起圍鄴城，圍了一個冬天。皇帝沒有說誰聽誰的。\n史思明的兵從北邊來了，只有五萬。'}],
  after:[
    {art:'storm',head:'誰也沒贏',text:'風太大，天全黑了，兩邊都嚇得往後跑。唐軍往南，敵人往北。丟在路上的盔甲堆得像山。\n後面的人過了河，郭子儀就帶朔方軍把河陽橋拆斷，擋住敵人。'},
    {art:'four',head:'王伯的兒子',text:'三個去，回來一個。\n行川把另外兩個的名字寫在刀柄上。'}],
  fact:'真的：九個節度使圍鄴城，沒有總指揮。史思明來打，忽然大風，沙子吹起、樹被拔起，白天變黑夜，兩邊都潰散。郭子儀帶朔方軍拆斷河陽橋，守住後面的城。編的：王伯一家、四人守橋口。',
  field:{w:44,n:-70,s:104,clip(o){if(o.z>84)o.x=max(-6,min(6,o.x))}},lanes:[-26,0,26],start:{x:0,z:20},tide:{yan:.48,tang:.40},
  setup(m){m.bi=m.lead('bi',-8,22,{hp:900,home:{x:-8,z:10}});m.guo=m.lead('guo',9,30,{hp:900,style:'short',home:{x:8,z:18}})},
  parts:[
    {id:'line',goal:'擋住史思明的騎兵',kills:55,front:0,tide:{yan:.48,tang:.4,mix:['rider','spear','spear','guard','rider','blade']},
      enter(m){m.say('bi','人數不多，是精兵。別當他們是散兵。',1);m.say('chuan','王家老大！你跟在我後面！',6)}},
    rush('bi','史思明把全部的人都推上來了！',{at:{x:0,z:4},front:-6,tide:{yan:.95,tang:.3,chase:1,mix:['rider','spear','guard','spear','blade']}}),
    {id:'shi',goal:'打退史思明',at:{x:0,z:2},front:-8,
      enter(m){m.foe('shi',0,max(-64,m.h.z-26),{hp:2900,style:'long',retreat:.35,power:1.05,line:'六十萬人？六十萬隻羊！'})},
      onFlee(m){m.say('luo','天怎麼黑了？');return true}},
    {id:'storm',goal:'大風來了！帶人退到橋上',detail:m=>`過橋 ${m.saved} 人，要 13 人`,at:{x:0,z:4},front:20,tide:{yan:.40,tang:.2,from:'both',chase:.35},mark:{x:0,z:88,r:5},rest:2,
      enter(m){const {w}=m;w.wind={x:0,z:0};w.emit('storm',{on:true});m.say('guo','看不見了！往南邊的橋走！',.6);m.convoy(24,m.h.x*.5,m.h.z+4,[{x:8,z:34},{x:-6,z:58},{x:0,z:82},{x:0,z:100}],13,{hp:130});m.guo.home={x:0,z:80};m.bi.home={x:-8,z:60}},
      step(m){const t=m.w.time;m.w.wind.x=3.4*sin(t*.5)+1.4*sin(t*1.7);m.w.wind.z=1.2*sin(t*.31)},
      bar:m=>m.saved/13,need:m=>m.saved>=13,fail:m=>m.tooFew()&&'太多人走散了。跟著大家走，先打靠近他們的敵人。'},
    {id:'bridge',goal:'守住橋口',detail:'，等後面的人過河',at:{x:0,z:78},kills:55,front:66,tide:{yan:.5,tang:.16},
      enter(m){m.w.wind=m.w.wind||{x:0,z:0};m.w.emit('storm',{on:true});m.say('guo','橋一斷，洛陽就沒了。能守多久？',.5);m.say('chuan','守到他們都過去。',5)},
      step(m){const t=m.w.time;m.w.wind.x=1.6*sin(t*.5);m.w.wind.z=0},exit(m){m.w.wind=null}}
  ],won:'大家都過河了'},

{ id:'heyang',n:10,title:'河陽',sub:'橋上的火',year:759,date:'十月',act:'四、又打起來了',xy:[548,196],place:'river',tier:1.3,heroes:all,
  why:'這座橋丟了，敵人就能再打長安。阿七在長安。',ally:'李光弼、白孝德',enemy:'周摯',
  pages:[
    {art:'bridge',head:'李光弼只要這座橋',text:'洛陽守不住，他把人全部撤走，只守黃河上的河陽。兩萬人，十天的糧。\n史思明就在對岸。'},
    {art:'bridge',head:'有人在罵',text:'敵將劉龍仙騎馬到城下，一隻腳翹在馬脖子上，罵李光弼。\n李光弼問：「誰去？」\n白孝德站出來：「我一個人就好。」他看了看旁邊：「……好吧，我們去。」'}],
  after:[
    {art:'bridge',head:'靴子裡的刀',text:'李光弼打仗時，靴子裡都放一把短刀：「打輸了，我不會讓他們抓到。」\n這天他把刀拿出來，切了一塊餅，分給四個人。'},
    {art:'four',head:'又是三年',text:'史思明被自己的兒子史朝義殺了。大家都累了。可是仗還沒有完。'}],
  fact:'真的：白孝德單挑劉龍仙，把他砍了。史思明用火船燒橋，李光弼用一百尺長、頭上有鐵叉的長竿頂住，火船自己燒光。編的：四個人也在橋上。',
  field:{w:34,n:-104,s:56,clip(o){if(o.z>-52&&o.z<14)o.x=max(-6,min(6,o.x))}},lanes:[-4,0,4],start:{x:0,z:34},tide:{yan:.3,tang:.2},
  setup(m){m.bai=m.lead('bai',5,36,{hp:900,style:'long',home:{x:4,z:24}});m.bi=m.lead('bi',-10,42,{hp:900,home:{x:-10,z:42}});m.squad(TANG,30,0,40,{spread:16,goal:{x:0,z:34}})},
  parts:[
    {id:'long',goal:'單挑劉龍仙',detail:'他舉刀發紅光時，按閃避',front:18,tide:calm,
      enter(m){m.foe('longx',0,-6,{hp:1150,style:'long',line:'李光弼不敢出來，叫女人來？'});m.say('bai','你認得我嗎？不認得？等一下就認得了。',4);m.later(2,()=>m.w.emit('cheer'))}},
    {id:'ships',goal:'打沉火船，保住橋',front:6,at:{x:0,z:4},tide:{yan:.10,tang:.12,chase:.2},rest:2.4,
      detail:m=>`橋 ${Math.max(0,Math.ceil(m.bridge))}%・還有 ${m.left+m.ships.filter(g=>!g.broken).length} 艘`,
      enter(m){m.bridge=100;m.left=m.hard?11:9;m.ships=[];m.wait=1;m.n=0;m.say('bi','火船來了。船靠到哪裡，你們就去哪裡。',.4);m.say('hong','跑起來！',5)},
      step(m,dt){const {w}=m;m.wait-=dt;const on=m.ships.filter(g=>!g.broken);
        if(m.left&&(m.wait<0||!on.length)){m.left--;m.n++;m.wait=m.hard?6:7.4;const z=max(-46,min(8,m.h.z+(m.n%2?-1:1)*w.r(8,20)));
          m.ships.push(m.target('ship',-52,z,{r:2.4,hp:190+m.n*14,vx:8,fire:true}));w.emit('horn',{foe:true})}
        for(const g of on){if(g.x>-8.4){g.x=-8.4;g.vx=0;m.bridge-=dt*(m.hard?5.2:4);if(!g.hit){g.hit=1;w.emit('quake',{x:-6,z:g.z,r:3,foe:true})}}}
        m.s.mark=m.near(on)},
      bar:m=>m.bridge/100,need:m=>!m.left&&m.ships.length>0&&m.ships.every(g=>g.broken),fail:m=>m.bridge<=0&&'橋燒斷了。黃色箭頭指的就是火船，趕快跑過去打。'},
    rush('bi','他們要搶橋。我的旗往地上倒，就全部往前。',{at:{x:0,z:2},front:-10}),
    {id:'zhou',goal:'衝過橋，打敗周摯',at:{x:0,z:-30},front:-62,tide:{yan:.5,tang:.34,chase:.6},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.say('bi','看我的旗。旗子連倒三下，全部往前衝，死也不退！',.4);m.foe('antq',-9,-72,{hp:2100,style:'short',line:'橋還在？那就從橋上推他們下去！'});m.foe('zhou',8,-84,{hp:2800,style:'long',power:1.06,wait:30,line:'後面沒有路了。給我上！'})}}
  ],won:'橋還在'},

{ id:'zhaojue',titles:{pugu:'朔方行營節度使'},n:11,title:'昭覺寺',sub:'最後一戰',year:762,date:'十月',act:'五、回家',xy:[600,214],place:'temple',tier:1.35,heroes:all,
  why:'打完這一仗，就真的結束了。',ally:'馬璘、僕固懷恩',enemy:'史朝義',
  pages:[
    {art:'cliff',head:'第八年',text:'照月二十六歲了。她算了一下，人生有三分之一在打仗。\n史朝義帶著最後十萬人，排在洛陽北邊。'},
    {art:'four',head:'打不動的牆',text:'唐軍衝了一次、兩次。殺了很多人，敵人的隊伍動都不動。\n將軍馬璘說：「事情急了。」'}],
  after:[
    {art:'four',head:'結束了',text:'敵人的大旗倒了，十萬人一起往後跑。隔年春天，史朝義死在樹林裡。\n八年。打完了。'},
    {art:'four',head:'死掉的名字',text:'行川的刀柄上，已經寫滿了名字。她把刀埋在潼關的路邊。\n「你們守到了。」\n然後她跟照月要了一條圍裙。'}],
  fact:'真的：史朝義十萬人在昭覺寺排陣，唐軍怎麼衝都不動。馬璘一個人騎馬衝進去，搶走敵人兩面盾牌，大軍跟著衝，敵人大敗。編的：四個人跟在他後面。',
  field:{w:48,n:-96,s:60},lanes:[-28,0,28],start:{x:0,z:38},tide:{yan:.56,tang:.40},
  setup(m){m.ma=m.lead('malin',6,40,{hp:1000,style:'long',home:{x:5,z:26}});m.pugu=m.lead('pugu',-14,42,{hp:900,style:'twin',home:{x:-16,z:24}})},
  parts:[
    {id:'wall',goal:'衝向敵陣',kills:60,front:16,
      enter(m){m.say('pugu','衝了三次，動都不動！',1);m.say('hong','這麼多人，怎麼都不怕？',6)}},
    {id:'flags',goal:'跟著馬璘衝進去，砍倒五面大旗',targets:true,at:{x:0,z:14},front:4,tide:{yan:.56,tang:.36},rest:2,
      enter(m){m.say('malin','事情急了！不怕死的，跟我來！',.3);m.ma.follow={x:3,z:5};m.ma.home=null;m.hint('按 R 騎馬，直接衝進去','按「馬」，直接衝進去');
        for(const [x,z] of [[-20,-16],[16,-26],[-8,-44],[24,-56],[-18,-70]]){m.squad(YAN,14,x,z,{mix:['spear','guard','blade','spear'],spread:6,goal:{x,z}});
          m.target('flag',x,z,{r:.9,hp:240,tall:8,onBreak(g){const {w}=m;w.morale=min(100,w.morale+8);w.emit('cheer');const L=w.lanes[x<-10?0:x>10?2:1];L.goal=min(L.goal,z-4);for(const u of w.units)if(u.alive&&u.side===YAN&&hypot(u.x-x,u.z-z)<16&&w.rand()<.7){u.leave=w.time+w.r(.8);u.hunting=u.claimed=false;u.fade=1.6}}})}}},
    rush('mazh','陣破了！跟我衝到底！',{at:{x:0,z:-14},front:-34}),
    {id:'end',goal:'打敗史朝義',at:{x:0,z:-40},front:-50,tide:{yan:.48,tang:.46},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive&&!o.fled);return a.map(o=>o.name).join('、')},
      enter(m){m.say('malin','裂開了！大家衝啊！',.3);m.foe('xud',-10,max(-90,m.h.z-22),{hp:2200,style:'short',line:'不准退！回去！'});m.foe('chaoyi',8,max(-92,m.h.z-30),{hp:3200,style:'long',power:1.08,wait:26,line:'我爸打下來的，你們都想拿走！'});m.say('yue','那是我們的家。',32)}}
  ],won:'八年，打完了'},

{ id:'jingyang',side:'tib',n:12,title:'涇陽',sub:'不打的仗',year:765,date:'十月',act:'五、回家',xy:[398,198],place:'steppe',tier:1.4,heroes:all,
  why:'郭子儀要一個人走進敵營。需要一個會說草原話的人。',ally:'郭子儀',enemy:'吐蕃',
  pages:[
    {art:'cliff',head:'三年後',text:'麵攤變成麵店。飛紅管帳，青蘿在隔壁開了藥鋪。行川端麵，常常打破碗。\n這天，一個老人進來吃麵。是郭子儀，快七十歲了。'},
    {art:'steppe',head:'又來了',text:'僕固懷恩被逼得造反，帶來回紇和吐蕃的大軍，自己卻病死在路上。幾十萬人停在涇陽城外。郭子儀只有一萬人。\n「我想去跟回紇的頭目說說話。當年我們一起打過仗。」'},
    {art:'hong',head:'「帶幾個人去？」',text:'「幾個就好。人多了，他們會怕。」\n飛紅放下帳本：「你會說他們的話嗎？」\n「不太會。」\n「那你需要我。」\n四個人解下圍裙。'}],
  after:[
    {art:'steppe',head:'四千個人',text:'回紇和唐軍一起追吐蕃，在靈臺打了大勝仗，救回四千個被抓走的百姓。\n阿七站在長安城門口，一個一個數。\n「都回來了。」'},
    {art:'four',head:'吃麵',text:'那天晚上店裡坐滿了人。照月煮麵，阿七加湯，青蘿切蔥，飛紅收錢，行川端碗。\n她一個都沒有打破。\n\n——完——'}],
  fact:'真的：郭子儀脫下頭盔和盔甲，丟下槍，走到回紇大營前面。藥葛羅和頭目們認出他，下馬行禮，重新講和，再一起打敗吐蕃，救回四千人。編的：四個人和麵店。',
  field:{w:44,n:-110,s:60},lanes:[-26,0,26],start:{x:0,z:36},tide:{yan:.46,tang:.26,mix:['rider','spear','guard','spear','archer']},
  setup(m){m.guo=m.lead('guo',3,42,{hp:1000,style:'short',home:{x:2,z:38}})},
  parts:[
    {id:'night',goal:'擋住吐蕃的前鋒',kills:50,front:14,
      enter(m){m.say('guo','老了，就想吃碗麵，也不行。',1);m.say('yue','打完我煮給你吃。',6)}},
    {id:'walk',goal:'把刀收起來，跟郭子儀走',detail:'不要打。慢慢走過去',at:{x:0,z:20},front:-200,tide:calm,rest:2.4,mark:{x:0,z:-40,r:4},
      enter(m){const {w,h}=m;w.peace=true;h.mounted=false;for(const u of w.units){if(u.side===YAN||!u.k.meek)u.leave=w.time+w.r(1.2);u.fade=min(u.fade,1.4)}
        const still={...kinds.rider,meek:true};for(let i=0;i<34;i++)w.spawn(TANG,'rider',-30+i*1.8+w.r(-.4,.4),-47-(i%3)*3,{k:still,wait:true,yaw:0,state:'stand'});
        m.yao=m.lead('yao',0,-43,{hp:900,style:'bow',home:{x:0,z:-43}});m.guo.home={x:0,z:m.guo.z};m.told=0;m.say('guo','頭盔給我拿著。槍不用了。',.5);m.say('hong','令公來了！郭令公來了！',6)},
      step(m,dt){const g=m.guo;if(m.h.z<g.home.z+9)g.home.z=max(-35,g.home.z-dt*3.2);
        const L=[[6,()=>m.w.say('yao','他們說郭子儀死了。你是誰？')],[-8,()=>m.w.say('guo','你看看，我是不是。')],[-22,()=>m.w.say('yao','是他！真的是他！全部下馬！')],[-32,()=>{m.w.say('guo','我們一起打過仗。不要讓別人騙我們打自己人。');m.w.emit('cheer')}]];
        if(m.told<L.length&&g.z<L[m.told][0])L[m.told++][1]()},
      bar:m=>(36-m.guo.z)/70,need:m=>m.told>=4&&m.s.clock>14&&m.guo.z<-33&&m.h.z<-24,exit(m){m.w.say('yao','喝了這杯，我們是兄弟。一起追吐蕃！')}},
    {id:'free',goal:'追上吐蕃，救回百姓',targets:true,at:{x:0,z:-30},front:-50,tide:{yan:.5,tang:.40,allies:['rider','spear','blade','guard']},
      enter(m){const {w}=m;w.peace=false;w.emit('horn');for(const u of w.units)if(u.wait&&u.kind==='rider'){u.k=kinds.rider;u.wait=false;u.goal={x:u.x*.6,z:-64}}if(m.yao)m.yao.home={x:-8,z:-56};m.guo.home={x:0,z:-20};m.say('luo','那些車裡，關的都是人！',.6);
        for(const [x,z] of [[-22,-52],[20,-60],[-10,-82],[22,-94]]){m.squad(YAN,10,x,z,{mix:['guard','spear','blade','rider'],spread:6,goal:{x,z}});m.target('cage',x,z,{r:1.5,hp:300,onBreak(){m.folk(8,x,z,[{x:0,z:z+20},{x:0,z:-10},{x:0,z:60}]);w.emit('cheer')}})}}},
    rush('guo','回紇的兄弟來了。一起上！',{at:{x:0,z:-44},front:-60,tide:{yan:.95,tang:.35,chase:1,allies:['rider','blade','rider'],mix:['rider','spear','blade','guard','spear']}}),
    {id:'zan',goal:'打敗兩個吐蕃大將',at:{x:0,z:-64},front:-76,tide:{yan:.46,tang:.44},
      detail:m=>{const a=m.s.foes.filter(o=>o.alive);return a.map(o=>o.name).join('、')},
      enter(m){m.foe('mazh',-9,max(-104,m.h.z-22),{hp:2500,style:'long',line:'回紇居然跟他們走了！'});m.foe('zanmo',9,max(-106,m.h.z-28),{hp:3300,style:'long',power:1.1,wait:26,line:'人和東西，都是我們搶來的！'});m.say('me','打完這一個，就回家。',32)}}
  ],won:'回家吃麵'}
];
export const byId=Object.fromEntries(battles.map(b=>[b.id,b]));
