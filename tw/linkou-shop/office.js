(function(){
var $=function(i){return document.getElementById(i)};
// r：ok 直接用／ask 先問／arch 要請建築師／med、shop、cram、kid、baby、net＝有免辦條件的
var D=[
['電腦、設計、接案','ok','工作室 平面設計 插畫 自由業 soho 文創',''],
['律師、會計師、代書','ok','法律 記帳 地政士 專利',''],
['建築、室內設計','ok','裝潢 設計公司 營造 工程行 統包','材料和機具不能堆在裡面。'],
['寫程式、架網站','ok','軟體 資訊 app 網路公司',''],
['廣告、出版、翻譯','ok','行銷 雜誌 編輯 公關',''],
['公司辦公室','ok','貿易 顧問 總公司 辦事處 代理 協會',''],
['共享辦公室','ok','商務中心 小型辦公室出租 coworking',''],
['房仲、保險、投資顧問','ok','不動產 保經 投顧 證券','只有辦公桌可以。像銀行那樣有櫃台大廳的不行。'],
['旅行社','ok','旅遊','旅行社本身另外要申請執照。'],
['清潔、保全、人力仲介','ok','家事公司 職業介紹 派遣 居家清潔','人在這裡上班，工作在外面做。'],
['居家照顧、居家護理','ok','長照 居服','只能當辦公室，不能收人住。另外要向衛生局申請。'],
['動畫製作','ok','影片後製 剪接 特效','不能有攝影棚。'],
['診所、牙醫、中醫','med','醫美 皮膚科 小兒科 看診','另外要向衛生局申請開業。'],
['心理諮商所','med','心理治療 諮商','另外要向衛生局申請開業。'],
['賣東西的店','shop','服飾 選物 眼鏡 花店 藥局 零售 文具 店舖',''],
['美髮、美容、美甲','shop','美睫 髮廊 理髮 紋繡 做臉 spa','有三溫暖或包廂的，規定更嚴。'],
['按摩、整復','shop','推拿 國術館 腳底','有隔間或包廂的，規定更嚴，要再問。'],
['洗衣店','shop','自助洗衣 乾洗','還要問排水、電量和管委會。'],
['修手機、修電腦','shop','維修 通訊行',''],
['補習班','cram','文理 美語 英文 數學 家教班 才藝 美術 音樂 珠算 圍棋','另外要向教育局立案。'],
['幼兒園','kid','幼稚園','另外要向教育局申請。'],
['托嬰中心','baby','托嬰 嬰兒 保母','另外要向社會局申請。'],
['網咖','net','電競 資訊休閒','門口的路要有 6 公尺寬。'],
['桌球、羽球教室','arch','桌球館 乒乓 球類 教球 運動教室','只教課、90 坪以下算「運動訓練班」。新北市體育局寫明，要請建築師辦變更。天花板最好有 3 公尺，球聲也要先問樓下。','pick.html','看桌球館要多少學生才付得起房租'],
['瑜珈、舞蹈、健身教練','arch','皮拉提斯 街舞 武術 跆拳道 私人教練 體能','只教課、90 坪以下算「運動訓練班」。新北市體育局寫明，要請建築師辦變更。'],
['健身房、球館租場地','arch','撞球 高爾夫 運動館 gym 打球','讓人自己來運動，算「健身休閒」，跟教課不同類。'],
['安親班','arch','課後照顧 課照','林口中心商業區的免辦清單沒有列安親班。另外要向教育局申請。'],
['餐廳、咖啡店、飲料店','arch','小吃 火鍋 手搖 早餐 便當 餐飲','林口中心商業區的免辦清單沒有列餐飲。還有油煙、排水和管委會要過。'],
['酒吧、KTV、夜店','arch','餐酒館 唱歌 舞廳','規定最嚴的一類。'],
['烘焙、食品加工','arch','中央廚房 甜點工作室 團購 代工','做來賣的算工作場所，不算辦公室。'],
['倉庫、存貨','arch','倉儲 迷你倉 物流',''],
['攝影棚','arch','拍片 影棚','商業區的攝影棚還要市政府另外核准。'],
['神壇、道場、教會','arch','宮廟 佛堂 寺廟 宗教','商業區的宗教設施還要符合民政單位的規定。'],
['自己住','arch','住家 套房 住宅 宿舍 睡覺','中心商業區 3 樓以下不准當住家。4 樓以上整棟的住家有上限，不一定改得成。'],
['日租、民宿、旅館','arch','短租 airbnb 住宿','除了改用途，還要申請旅館執照。'],
['錄音室、直播間','ask','podcast 配音 直播','法規沒有寫到這一種。小間、自己用，比較像辦公；會很吵或租給別人用，就要問。'],
['攝影工作室','ask','拍照 形象照 寫真 商品攝影','只做修圖和討論，比較像辦公。有布景和燈光，可能算攝影棚。'],
['網拍、電商','ask','網購 蝦皮 出貨 直播帶貨','辦公和少量包貨，比較像辦公。貨堆多了，就算倉庫。'],
['一對一諮詢、家教','ask','命理 塔羅 算命 顧問諮詢 家教 教練 coach','偶爾有客人來談事情，比較像辦公。固定收學生上課，可能算補習班。'],
['物理治療所','ask','復健 職能治療 語言治療','免辦清單寫的是診所和心理諮商，沒寫到治療所。'],
['K 書中心、自習室','ask','讀書 漫畫 租書','建築分類跟辦公室同一類。土地分區清單沒寫到，要問城鄉發展局。'],
['寵物美容、動物醫院','ask','獸醫 寵物旅館 貓 狗','法規分得很細，要看有沒有賣動物或讓動物過夜。'],
['桌遊、密室、娃娃機','ask','遊戲 夾娃娃 劇本殺 電玩','可能算遊藝場，規定很嚴。'],
['會議室、活動場地出租','ask','講座 教室出租 展覽 聚會','給自己公司開會可以。租給很多人用，可能算集會場所。']
].map(function(x,i){return{i:i,n:x[0],r:x[1],k:x[2],t:x[3],u:x[4],ut:x[5]}});
var FL=['地下 1 樓','1 樓','2 樓','3 樓以上'],AR=['不到 9 坪','9 到 60 坪','61 到 150 坪','超過 150 坪'];
// 免辦條件：f 可用樓層、a 可用大小
var R={med:{f:[1,2,3],a:[0,1,2],s:'1 樓以上每一層都可以，150 坪以下'},shop:{f:[0,1],a:[0,1],s:'1 樓或地下 1 樓，60 坪以下'},cram:{f:[1,2],a:[1],s:'1 樓或 2 樓，9 到 60 坪'},kid:{f:[1,2],a:[0,1],s:'1 樓或 2 樓，60 坪以下'},baby:{f:[1,2],a:[1],s:'1 樓或 2 樓，18 到 60 坪，要有自己的出入口'},net:{f:[1],a:[0,1],s:'1 樓，60 坪以下'}};
var cur=D[0],fl=2,ar=1,q='';
function sp(x){return /^\d/.test(x)?' '+x:x}
function judge(d){if(d.r=='ok'||d.r=='ask'||d.r=='arch')return d.r;var c=R[d.r];return c.f.indexOf(fl)>=0&&c.a.indexOf(ar)>=0?'free':'arch'}
function say(d){return '你好，我要在林口中心商業區租'+sp(FL[fl])+'，'+AR[ar]+'。使用執照寫的是一般事務所，G-2 類。我要做「'+d.n+'」。請問可以直接用嗎？要不要辦變更使用執照？'}
function draw(){
  var hit=q?D.filter(function(d){return (d.n+' '+d.k).toLowerCase().indexOf(q)>=0}):D;
  if(q&&hit.length&&hit.indexOf(cur)<0)cur=hit[0];
  $('ofT').innerHTML=hit.length?hit.map(function(d){return '<button type="button" data-i="'+d.i+'"'+(d==cur?' class="on" aria-pressed="true"':'')+'>'+d.n+'</button>'}).join(''):'<p class="pk-cap">找不到「'+q.replace(/[<>&"]/g,'')+'」。換個說法，或打 1999 轉新北市工務局問。</p>';
  ['ofF','ofA'].forEach(function(id){[].forEach.call($(id).children,function(b){var on=+b.dataset.v==(id=='ofF'?fl:ar);b.className=on?'on':'';b.setAttribute('aria-pressed',on)})});
  var E=$('ofR'),d=cur,j=judge(d),c=R[d.r],h='';
  if(q&&!hit.length){E.hidden=true;return}E.hidden=false;
  E.className='of-r '+{ok:'g',free:'y',arch:'n',ask:'a'}[j];
  h='<h2>'+d.n+'，'+{ok:'可以直接用',free:'要改用途，但手續比較簡單',arch:'要先請建築師改用途',ask:'先問清楚再租'}[j]+'</h2>';
  if(j=='ok')h+='<p>它本來就算辦公室，'+FL[fl]+'可以用，不用改用途。</p>';
  if(j=='free')h+='<p>它不算辦公室。不過'+sp(FL[fl])+'、'+AR[ar]+'，在新北市的免辦清單裡，不用辦「變更使用執照」。</p><p>條件是'+sp(c.s)+'。</p>';
  if(j=='arch')h+=c?'<p>它不算辦公室。要'+sp(c.s)+'，才可以免辦「變更使用執照」。你選的是'+sp(FL[fl])+'、'+AR[ar]+'，所以要請建築師辦。</p>':'<p>它不算辦公室，也不在林口中心商業區的免辦清單裡，每一層都要請建築師辦「變更使用執照」。</p>';
  if(d.t)h+='<p>'+d.t+'</p>';
  if(j=='arch')h+='<p><b>簽約前</b>先請建築師看過這一層能不能改。改不成就不要租。</p>';
  if(j=='free')h+='<p><b>簽約前</b>先問工務局這一間適不適用，再簽約。</p>';
  h+='<div class="of-say"><b>'+(j=='ok'?'想再確認一次，':'')+'打 1999 轉新北市工務局，照著念：</b><br><span id="ofS">'+say(d)+'</span></div><button type="button" class="of-cp" id="ofC">複製這段話</button>'+(d.u?' <a href="'+d.u+'" style="margin-left:12px">'+d.ut+' →</a>':'');
  E.innerHTML=h;
  $('ofC').onclick=function(){var b=this,done=function(k){b.textContent=k?'複製好了':'請長按上面的字複製';setTimeout(function(){b.textContent='複製這段話'},2500)};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText($('ofS').textContent).then(function(){done(1)},function(){done(0)});else done(0)};
}
var G=[['ok','','可以直接用','本來就算辦公室，不用改。'],['free','y','改用途，手續比較簡單','樓層和大小符合，就不用辦「變更使用執照」。不符合就要請建築師辦。'],['arch','n','要請建築師改用途','每一層都要辦「變更使用執照」。要花錢和時間，也可能改不成。'],['ask','a','先問清楚','法規沒寫清楚，要看你實際怎麼做。']];
$('ofL').innerHTML=G.map(function(g){return '<section class="'+g[1]+'"><h3>'+g[2]+'</h3><p>'+g[3]+'</p><ul>'+D.filter(function(d){return g[0]=='free'?R[d.r]:d.r==g[0]}).map(function(d){return '<li>'+d.n+(R[d.r]?'<br><small>'+R[d.r].s+'</small>':'')+'</li>'}).join('')+'</ul></section>'}).join('');
$('ofT').onclick=function(e){var b=e.target.closest('button');if(b){cur=D[+b.dataset.i];draw();var y=$('ofR').getBoundingClientRect();if(y.top>innerHeight*.85)$('ofR').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'})}};
$('ofF').onclick=function(e){if(e.target.dataset.v){fl=+e.target.dataset.v;draw()}};
$('ofA').onclick=function(e){if(e.target.dataset.v){ar=+e.target.dataset.v;draw()}};
$('ofQ').oninput=function(){q=this.value.trim().toLowerCase();draw()};
draw();
})();
