import { paintBread, paintPressure, paintWindow, mark } from './bread-art.js';
import { names } from './river.js';

// Standing positions in front of the stalls and the north-east well.
const street=r=>r.ending==='market';
const foundChild=r=>street(r)?r.wicks===3:r.traced;
const points=[
  {x:-6.8,y:0,z:14.5,title:'香鋪應燈',area:'香旗下',hint:'到香旗下，對照貨單念出店家姓名。',enabled:street,checked:r=>!!(r.wicks&1)},
  {x:6.8,y:0,z:14.5,title:'酒鋪應燈',area:'酒旗下',hint:'酒鋪在車旁，從車北邊繞到酒罈前。',enabled:street,checked:r=>!!(r.wicks&2)},
  {x:21,y:0,z:-27.3,title:'井中壓痕',area:'東北曲巷',hint:'從東北窄巷往北走，到井口斜照白籤。',enabled:r=>!street(r),checked:r=>r.traced},
  {x:6.8,y:0,z:24.5,title:'兩道油印',area:'餅鋪爐口',hint:'到餅爐前，找出阿滿留給姊姊的那半張餅。',enabled:foundChild,checked:r=>r.bread>=2},
  {x:-6.8,y:0,z:24.5,title:'窗上留字',area:'絹行窗下',hint:'去街對面的絹行，把手貼上窗紙。',enabled:r=>r.bread>=2,checked:r=>r.done}
];

function init(r){
  Object.assign(r,{selected:street(r)?0:2,wicks:0,traced:false,print:1,press:0,bread:0,halves:0,knocked:false,done:false});
}

export const laterChapters={
  3:{title:'小的那一半',points,init,panel:breadPanel,
    spawn:r=>street(r)?{x:-1,y:.03,z:5.7,yaw:-2.54}:{x:20,y:.03,z:-21.5,yaw:.16}}
};

function target(r){
  if(r.bread>=2)return 4;
  if(foundChild(r))return 3;
  if(!street(r))return 2;
  return r.wicks===1?1:0;
}

export function restoreLater(r,value){
  init(r);
  if(street(r)){
    if([1,2,3].includes(value.wicks))r.wicks=value.wicks;
  }else{
    if([2,3].includes(value.print))r.print=value.print;
    r.press=[1,2,3].includes(value.press)?value.press:0;
    r.traced=r.press===3;
  }
  if(foundChild(r)){
    if([1,2,3].includes(value.halves))r.halves=value.halves;
    if(r.halves===3&&[1,2,3].includes(value.bread)){
      r.bread=value.bread;r.knocked=r.bread===3;
      r.done=r.bread>=2&&value.done===true;
    }
  }
  r.selected=Number.isInteger(value.selected)&&points[value.selected]?.enabled(r)?value.selected:target(r);
}

const button=(id,label,more='')=>'<button data-command="story-'+id+'"'+more+'>'+label+'</button>';
const pin=(i,label)=>'<button data-command="pin'+i+'">'+label+'</button>';
const trail=text=>'<p class="trail">'+text+'</p>';
const quote=(speaker,text)=>'<blockquote><small>'+speaker+'</small>「'+text+'」</blockquote>';
const reply=text=>'<p class="ash-reply" role="status">'+text+'</p>';
const picture=(label,ratio=384)=>'<canvas class="ash-art" width="1080" height="'+ratio+'" role="img" aria-label="'+label+'"></canvas>';
const lampNames=['香鋪','酒鋪'];
const owner=[2,0];
const symbols=['雙菱','團花','三葉'];

function journal(r,log){
  const title=log?'沈硯行記':street(r)?'誰家沒有燈':'紙上最早的一筆';
  const where=street(r)?'東大街　·　名冊送回西市':'東北後院　·　名冊送至修復臺';
  let body=street(r)?
    '<p>三扇窗都暗了。櫃下那三聲輕敲，還在耳邊。你攤開貨單，每個名字旁都有一枚私記。</p>'+
    quote('阿綾','方才念得太快，我沒聽清是哪家應的。勞你走近些，挨家喚一聲。'):
    '<p>餅才掰開，櫃下就響了三聲。你伸手去碰，指尖卻只沾了一點井水。水紋一散，井裡又映出修復臺的燈。燈下那張紙，墨已洇開。</p>'+
    quote('沈硯','墨沒了，筆尖壓過的地方還在。借點光，看看紙背。');
  if(log){
    if(street(r))body+=trail(lampNames.map((name,i)=>name+'　'+(r.wicks&(1<<i)?names[owner[i]]+' 已應燈':'燈下無聲')).join('　／　'));
    else if(!r.traced)body+=trail(r.press?'白籤上已有半邊壓痕。還差另一側的光。':'井口還映著當年的光。');
    if(foundChild(r))body+='<p>第一個不見的人叫阿滿。他去餅家，還沒回來。</p>';
    if(r.bread)body+='<p>阿滿把大的留給阿姊，自己只拿小的。</p>';
    if(r.bread>=2)body+=quote('沈硯',r.knocked?'阿滿記得我。我答應過他，補好鏡子就還他。':'我揭開櫃板，嚇著他了。餅還在，爐火也還在。');
    if(r.done)body+='<p>阿滿買鏡，是想讓阿姊好好梳一次頭。窗上那個「硯」字，和我的簽名一樣，多了一點。</p>';
  }
  const i=target(r);
  if(!r.done)body+=trail(points[i].hint);
  let actions=r.done?'':pin(i,'循跡 · '+points[i].title);
  if(street(r)&&!r.wicks)actions+=pin(1,'先去酒鋪');
  return {title,where,body,actions};
}

function lamplight(r,i,action){
  const bit=1<<i,where=lampNames[i]+'　·　燈下私記';
  const before=r.wicks;
  if(action==='call'+owner[i]&&!(before&bit)){
    r.wicks|=bit;r.selected=target(r);
  }
  if(r.wicks&bit){
    const body='<p>'+names[owner[i]]+'。名字才出口，燈芯就亮了。'+(i?'罈口晃了兩圈漣漪。':'一縷香煙在爐口打了個旋。')+'</p>';
    if(r.wicks!==3)return {title:'隔街還有一盞',where,body:body+
      quote('阿綾','這一家我記下了。對街那家呢？'),actions:pin(1-i,'到'+lampNames[1-i]+'看私記'),sound:before!==r.wicks?'lamp':null};
    return {title:'兩盞燈，一個人',where,body:body+
      '<p>燈火沿街轉了個彎，在餅家停下。對街絹行的窗紙卻亮了兩回。</p>'+
      quote('阿綾','綾是我。還少了一個滿，我弟弟。他老往餅鋪跑，勞你瞧瞧爐子那兒。'),
      actions:r.bread>=2?'':pin(3,'去餅爐前找阿滿'),sound:before!==r.wicks?'lamp':null};
  }
  const who=owner[i];
  const tags=names.map((name,n)=>button('call'+n,mark(n)+'<span>'+name+'</span>',' aria-label="'+name+'，'+symbols[n]+'記"')).join('');
  const body='<p>'+(i?'酒罈底下，壓著一塊沾了酒漬的木牌。':'香灰裡露出半塊木牌，指腹一拂，刻痕還在。')+'</p>'+
    '<div class="ash-board"><div class="ash-token" aria-label="'+symbols[who]+'記">'+mark(who)+'</div>'+
    '<div>鋪中木牌<br><small>哪張貨單上有相同的私記？</small></div></div>'+
    '<div class="ash-names">'+tags+'</div>'+
    (action.startsWith('call')?reply('火苗一晃就滅了。再看看私記的輪廓。'):trail('對照倉裡的三張貨單，點名字喚店家。'));
  return {title:'燈下喚名',where,body,sound:action?'page':null};
}

function well(r,action){
  const where='東北井邊　·　修復臺倒影';
  const before=r.press;
  if(!r.traced){
    if(action==='left')r.print=2;
    if(action==='right')r.print=3;
    if(action==='front')r.print=1;
    if(action==='trace'&&r.print>1){
      r.press|=r.print===2?1:2;
      if(r.press===3){r.traced=true;r.selected=3;}
    }
  }
  const paint=root=>paintPressure(root,r.print,r.press);
  if(r.traced)return {title:'第一個名字',where,paint,sound:before===3?null:'echo',
    body:picture('白籤合起來，原來是個滿字')+'<p>「滿，去餅家，未歸。」水面一晃，紙角洇出一小圈餅油。</p>'+
      quote('阿綾','先記他，再記隔壁做餅的。後來我寫得手都抬不起來，還是跟不上。'),
    actions:r.bread>=2?'':pin(3,'循油印去餅鋪')};
  const lit=['','正照','左側光','右側光'][r.print];
  const hint=r.press?'白籤只留住半個字。換到另一側，再墊一次。':
    r.print===1?'燈光太直，紙上沒有影子。把光移到紙邊。':'有筆畫凸出來了。把白籤墊在這一側。';
  return {title:'以光讀痕',where,paint,sound:before!==r.press?'paper':action?'page':null,
    body:'<p>紙被水泡得透亮。從兩側斜照，用白籤分別墊住浮起的筆畫。</p>'+
      picture(lit+'，'+hint)+'<div class="ash-tools">'+['front','left','right'].map((id,k)=>button(id,['正照','左側光','右側光'][k],' aria-pressed="'+(k+1===r.print)+'"')).join('')+'</div>'+reply(hint),
    actions:button('trace','墊上白籤')};
}

const knocks=()=>'<div class="ash-knocks"><span aria-hidden="true"><i></i><i></i><i></i></span>櫃板後，三次輕敲</div>';
function bread(r,action){
  const before=r.halves,where='餅鋪　·　爐口';
  if(!r.bread){
    if(action==='swap')r.halves^=1;
    if(action==='turn')r.halves^=2;
    if(action==='fit'&&r.halves===3)r.bread=1;
  }else if(r.bread===1){
    if(action==='answer'||action==='lift'){
      r.knocked=action==='answer';r.bread=r.knocked?3:2;r.selected=4;
    }
  }else if(action==='wait'&&!r.done&&!r.knocked){r.bread=1;r.selected=3;}
  if(!r.bread){
    const big=r.halves&1?'左':'右',edge=r.halves&2?'上':'下';
    const mismatch=!(r.halves&1)?'小的遮不住靠窗那圈油。對調兩半試試。':'大小合了，但焦痕和油印的深色缺口還沒對上。';
    return {title:'一大一小',where,paint:root=>paintBread(root,before,r.halves),
      body:'<p>餅還燙手。櫃上有兩圈油，深色缺口剛好能容下餅邊烤焦的地方。</p>'+
        picture('靠左的油印大，缺口在上。大餅在'+big+'，焦痕朝'+edge+'。')+
        '<div class="ash-tools">'+button('swap','左右對調')+button('turn','各轉半圈')+'</div>'+
        reply(action==='fit'?mismatch:r.halves===3?'餅邊與油印都貼合了。':'大的一半在'+big+'，焦痕朝'+edge+'。讓兩半蓋住對應的油印。'),
      actions:button('fit','按回油印'),sound:action?'page':null};
  }
  if(r.bread===1)return {title:'小的那一半',where:'餅鋪　·　櫃底',sound:'knock3',
    body:quote('阿綾','阿滿說自己要大的。每回掰完，都說大的太燙，塞給我。')+
      knocks()+quote('阿綾','我們隔牆睡。他夜裡醒了就敲三下。我回一下，他才肯睡。')+
      '<div class="ash-tools">'+button('listen','再聽一次')+'</div>',
    actions:button('answer','回敲一下，留下大的')+button('lift','揭開櫃板找人')};
  if(r.knocked)return {title:'隔一層木板',where,sound:action==='answer'?'knock1':null,
    body:'<p>第四下落定。小半張餅慢慢滑進櫃縫，一路落著碎屑。</p>'+
      quote('阿滿','阿姊，還有人沒走嗎？')+quote('沈硯','有。我姓沈。')+
      quote('阿滿','我認得。你替我看過鏡子。你說補好就把它還我。')+
      '<p>一小片藍絹從縫裡遞出來。等你捏緊，那頭才鬆手。</p>',
    actions:r.done?'':pin(4,'帶著半片絹，去找阿綾')};
  return {title:'晚了一步',where,sound:action==='lift'?'page':null,
    body:'<p>木板一響，半片藍絹就縮進縫裡。裡面只剩一長條乾硬的餅邊。</p>'+
      quote('阿綾','他最怕人忽然掀簾。等他聽熟了你的腳步，你再來。'),
    actions:r.done?'':button('wait','把木板放回，等他再敲')+pin(4,'先到絹行找阿綾')};
}

function windowPanel(r,action){
  const where='絹行　·　窗紙後';
  if(action==='compare')r.done=true;
  const paint=root=>paintWindow(root,r.done);
  if(!r.done)return {title:'最後一個寫字的人',where,paint,
    body:'<p>窗紙後的筆停了。有人在找地方擱手。</p>'+
      quote('阿綾','我給阿滿攢了一匹絹。他悄悄拿去換了面鏡子，說我每天梳頭，盛水的碗總晃。')+
      '<p>買鏡那天，他摔了一跤。阿綾說，他哭得厲害，她沒敢拆開看。</p>'+
      picture('窗上浮出一個硯字，底下多著一點墨。',304),
    actions:button('compare','把自己的筆跡貼上窗紙')};
  return {title:'多出的那一點',where:'絹行　·　第三章終',paint,sound:action==='compare'?'loom':null,
    body:picture('修復紀錄與窗紙的字疊在一起。「硯」字下方有同一點墨。',304)+
      '<p>兩筆重在一起，連「硯」字底下那一點都沒偏。</p>'+
      (r.knocked?'<p>掌心裡的藍絹輕輕一緊。隔街又響了三下。這回，你沒等阿綾提醒。</p>':
       '<p>隔街的餅還在原處。你抬手想敲窗，想起櫃縫裡縮回去的那截藍絹，又把手放了下來。</p>')+
      quote('阿綾','他說修鏡人跟他借了一晚。沈家郎君，你還記得，拿什麼押的嗎？')+
      trail(r.knocked?'行記夾著半片藍絹。另一半，還在阿滿手裡。':'那半片藍絹，留在了木板那一頭。')};
}

function breadPanel(r,view,action=''){
  let page;
  if(view==='arrival'||view==='log')page=journal(r,view==='log');
  else if(!Number.isInteger(view)||!points[view]?.enabled(r))page=journal(r,true);
  else if(view<2)page=lamplight(r,view,action);
  else if(view===2)page=well(r,action);
  else if(view===3)page=bread(r,action);
  else page=windowPanel(r,action);
  page.body='<div class="ash-page">'+page.body+'</div>';
  return page;
}
