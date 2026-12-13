import * as T from 'three';
import { routes, ids, travelBook } from './journeys.js';
import { buildSite } from './city-world.js';
import { vistas } from './vistas.js';
import { dist } from './traversal.js';
import { eyeFov } from './cinema.js';

const $=id=>document.getElementById(id);
const button=(id,text,active=false)=>'<button data-trip="'+id+'"'+(active?' class="affirm"':'')+'>'+text+'</button>';
const steps=['壹','貳','參','肆','伍','陸'];
const htmlLinks=site=>site.sources.map(([title,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+title+' ↗</a>').join('');
const mapNote='每一幅都是可走訪的獨立地景。行旅與西市主線分別存檔。';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

export function journeys({mats,small,sound,display,draw,enter,leave,turnTo}){
  const book=$('book'),pages=$('pages'),badge=$('cityBadge'),call=$('cityAction'),intro=$('cityOpening');
  let shelf;
  try{shelf=localStorage;}catch{}
  const log=travelBook(shelf);
  const lens=new T.PerspectiveCamera(60,1,.032,340),look=new T.Vector3(),marker=new T.Vector3();
  const p={x:0,y:0,z:0};
  let world,site,r,shot=null,epoch=0,age=0,opening=false,phase=0,stepDist=0;
  let vista=-1;
  const frame=$('tripHUD');
  function view(index){
    const views=vistas[site.id];
    vista=(index+views.length)%views.length;
    const [title,caption]=views[vista];
    age=0;
    $('vistaPlace').textContent=site.name+'　／　'+steps[vista]+' · '+steps[views.length-1];
    $('vistaTitle').textContent=title;
    $('vistaWords').textContent=caption;
    frame.classList.add('viewing');
    sound('paper');
  }
  function unframe(){
    vista=-1;
    frame.classList.remove('viewing');
    $('view').focus({preventScroll:true});
  }
  $('cityLook').onclick=()=>view(0);
  $('vistaPrev').onclick=()=>view(vista-1);
  $('vistaNext').onclick=()=>view(vista+1);
  $('vistaClose').onclick=unframe;
  let persisted=true,glance=0,sequence=null;
  function stopSequence(){
    if(!sequence)return;
    sequence.abort();sequence=null;
  }
  const ready=()=>!!site&&!!world;
  const goal=()=>site.points[r.step];
  const arrived=()=>goal()&&dist(p,goal())<=(goal().radius||2.6);
  function save(){
    if(ready())r.position={x:p.x,z:p.z};
    persisted=log.save();
  }
  function panel(body,camera=null){
    stopSequence();epoch++;age=0;shot=camera;
    display(body);
  }
  function close(){
    epoch++;shot=null;
    if(book.open)book.close();
    if(ready())$('view').focus({preventScroll:true});
  }
  book.addEventListener('close',()=>{
    if(book.open)return;
    stopSequence();epoch++;shot=null;
    if(ready()&&r.pending){delete r.pending;save();}
  });
  function textPage(where,title,body,actions,camera){
    panel('<article class="journal reading chapter river tripPage"><div class="leaf"><div class="loc">'+where+
      '</div><header><h2>'+title+'</h2></header>'+body+
      (persisted?'':'<p class="trail">瀏覽器未允許儲存，本次進度只在此頁保留。</p>')+
      '<footer>'+actions+'</footer></div></article>',camera);
  }
  function dispose(){
    if(!ready())return;
    save();world.dispose();world=site=r=null;opening=false;
  }
  function exit(){
    close();dispose();leave();
  }
  async function album(){
    if(ready()){opening=false;save();}
    sound('paper');
    panel('<section class="journal cityAtlas"><div class="loc">正在展開長安圖卷…</div></section>');
    const token=epoch;
    const all=await Promise.all(ids.map(id=>routes[id].load().then(m=>m.site).catch(()=>null)));
    if(!book.open||token!==epoch)return;
    const cards=all.map((q,i)=>{
      const id=ids[i],entry=log.read(id);
      const status=entry?.earned?'已得　'+q?.reward:entry?.story?'行至　'+Math.min(entry.story.step+1,q?.points.length)+' / '+q?.points.length:'啟程';
      return '<button data-trip="visit-'+id+'" class="cityCard" style="--景:url(./assets/'+id+'.webp)">'+
        '<span class="citySeal">'+steps[i]+'</span><span class="cityCaption"><small>'+(q?.subtitle||'重試載入')+
        '</small><strong>'+routes[id].name+'</strong><span>'+(q?.title||'暫未載入')+
        '</span><em>'+status+'　›</em></span></button>';
    }).join('');
    panel('<section class="journal cityAtlas"><header><div><div class="loc">天寶元年　／　沈硯行記</div>'+
      '<h2>長安四境</h2></div><div class="collection">信物　'+log.count()+' / 4</div></header>'+
      '<div class="cityCards">'+cards+'</div><footer><span>'+mapNote+'</span>'+
      (log.count()===4?button('epilogue','拆開四境回帖',true):'')+
      '<a href="./history.html#journeys" target="_blank" rel="noopener">四境考記 ↗</a>'+
      (ready()?button('exit','結束行旅'):'')+button('close',ready()?'回到'+site.name:'返回')+'</footer></section>');
  }
  function epilogue(){
    sound('hushPaper');
    panel('<article class="journal cityLetter"><div><div class="loc">四境回帖　／　集齊四件信物</div>'+
      '<h2>門外有人</h2><p>信物收進袋子，袋底卻有張從未見過的紙。紙上，四種筆跡合寫了一句話。</p>'+
      '<blockquote>「送到就好，別在門外等。」</blockquote>'+
      '<p>沈硯記起上次到病房，手提一袋早飯，怕吵醒父親，在門外站了好久。裡頭忽然傳出一聲咳嗽。</p>'+
      '<p>「你鞋底沾了水，走到哪兒我都聽得出。進來吧。」</p>'+
      '<footer>'+button('album','收好回帖',true)+'</footer></div></article>');
  }
  function land(at){
    p.x=at.x;p.z=at.z;world.move(p,0,0);
    turnTo(at.yaw||0,at.pitch??.045);
    phase=stepDist=glance=0;
  }
  function approach(){
    const q=goal();
    if(!q)return;
    const [x1,x2,z1,z2]=site.bounds;
    const [x,,z]=q.shot;
    const a=Math.atan2(x-q.x,z-q.z);
    for(const radius of [1.64,1.22,.78,.42,0]){
      if(radius>(q.radius||2.6))continue;
      for(let i=0;i<24;i++){
        const angle=a+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/12;
        const X=q.x+Math.sin(angle)*radius,Z=q.z+Math.cos(angle)*radius;
        if(X<x1||X>x2||Z<z1||Z>z2||!world.pass(X,Z))continue;
        land({x:X,z:Z,pitch:.26,yaw:Math.atan2(q.shot[3]-X,Z-q.shot[5])});
        save();close();sound('page');return;
      }
    }
  }
  async function visit(id,fresh=false){
    if(!Object.hasOwn(routes,id))return;
    const token=++epoch;
    let next;
    try{
      next=(await routes[id].load()).site;
      if(epoch!==token)return;
      const stage=buildSite(next,mats,small);
      if(!ready())enter();
      else dispose();
      world=stage;site=next;
    }catch(err){
      console.error(err);
      panel('<h2>此處尚未載入</h2><p>請確認連線，再試一次。</p>'+button('album','回到四境圖卷'));return;
    }
    r=log.open(site,fresh);
    const prev=r.position,[a,b,c,d]=site.bounds;
    const resume=prev&&Number.isFinite(prev.x)&&Number.isFinite(prev.z)&&prev.x>=a&&prev.x<=b&&prev.z>=c&&prev.z<=d&&world.pass(prev.x,prev.z);
    const q=goal()||site.points.at(-1);
    land(resume?{...prev,yaw:Math.atan2(q.x-prev.x,prev.z-q.z)}:site.spawn);
    badge.textContent=site.name;
    $('citySub').textContent=site.subtitle;
    $('view').setAttribute('aria-label',site.name+'，拖曳畫面環顧');
    save();age=0;opening=!resume&&!reduced;
    intro.innerHTML='<small>'+site.subtitle+'</small><strong>'+site.name+'</strong><span>'+site.title+'</span>';
    sound('glimpse');
    if(opening)close();
    else if(r.pending)outcome();
    else notebook();
  }
  function mirror(){
    if(site.id==='daming')return button('visit-hanyuan','鏡遊 · 含元殿前');
    if(site.id==='hanyuan')return button('visit-daming','返回丹鳳門外');
    return '';
  }
  function notebook(){
    opening=false;
    const q=goal();
    const list=site.points.map((point,i)=>'<li class="'+(i===r.step?'here':i<r.step?'past':'')+'">'+
      (i<r.step?'✓':steps[i])+'　'+point.title+'</li>').join('');
    const finish='<p class="trail">行旅完成　·　收得'+site.reward+'</p>';
    textPage(site.name+'　／　'+site.subtitle,site.title,
      '<p>'+site.intro+'</p><ol class="tripList">'+list+'</ol>'+
      (q?'<p class="trail">'+q.hint+'　·　'+Math.ceil(dist(p,q))+' m</p>':finish)+
      '<details><summary>此地考記　·　史料與推想</summary><p>'+site.history+'</p>'+htmlLinks(site)+'</details>',
      (q?button(arrived()?'inspect':'close',arrived()?q.title:'循標記前往',true)+
        (!arrived()?button('approach','就近落腳'):''):button('close','自由漫遊',true)+button('again','重遊此篇'))+
      mirror()+button('album','長安四境')+button('exit','結束行旅'),null);
  }
  function outcome(){
    const point=site.points[r.step-1],next=goal();
    textPage(site.name+'　／　'+site.title,next?point.title:'信物　·　'+site.reward,
      '<p>'+point.result+'</p><p class="trail">'+(next?'下一站　'+next.title+'　·　'+next.hint:
        '收得'+site.reward+(routes[site.id].annex?'　／　鏡中別記':'　／　四境信物　'+log.count()+' / 4'))+'</p>',
      (next?button('close','繼續行旅',true)+button('approach','就近落腳'):
        (log.count()===4?button('epilogue','拆開四境回帖',true):'')+button('album','前往別處',true)+button('close','自由漫遊'))+
      (!next?mirror():'')+button('notes','行記'),point.afterShot||point.shot);
  }
  function inspect(){
    if(!arrived())return;
    const i=r.step,q=goal();
    sound('page');
    textPage(site.name+'　／　'+site.title+'　·　'+steps[i],q.title,
      '<p>'+q.text+'</p><div class="tripTask"></div>',
      (q.play?'':button('finish',q.button,true))+button('close','起身'),q.shot);
    const token=epoch;
    function alive(){return token===epoch&&book.open&&r?.step===i;}
    function live(frame,key,clean){
      if(!alive()||sequence)return;
      const controller=new AbortController();
      for(const event of ['keydown','keyup','blur'])window.addEventListener(event,key,{signal:controller.signal});
      sequence={frame,abort(){controller.abort();clean();}};
    }
    const finish=at=>{
      if(!alive()||!log.finish(site,i))return;
      stopSequence();
      if(Number.isFinite(at?.z))land(at);
      save();sound(q.sound||'echo');outcome();
    };
    if(q.play)q.play(pages.querySelector('.tripTask'),r,{finish,alive,save,sound,live,refresh:()=>{if(alive())inspect();}});
    else pages.querySelector('[data-trip=finish]').onclick=finish;
  }
  function act(id){
    if(ready()&&r.pending&&pages.querySelector('.tripPage')){
      delete r.pending;save();
    }
    if(id==='album')album();
    if(id==='close')close();
    if(id==='epilogue')epilogue();
    if(id.startsWith('visit-'))visit(id.slice(6));
    if(!ready())return;
    if(id==='exit')exit();
    if(id==='notes')notebook();
    if(id==='approach')approach();
    if(id==='inspect')inspect();
    if(id==='again')visit(site.id,true);
  }
  pages.addEventListener('click',e=>{
    const b=e.target.closest('[data-trip]');
    if(b)act(b.dataset.trip);
  });
  function command(code){
    if(!ready()||book.open)return;
    if(vista>=0){
      if(code==='ArrowLeft')view(vista-1);
      if(['ArrowRight','Space','KeyE','Enter'].includes(code))view(vista+1);
      if(['KeyC','Escape'].includes(code))unframe();
      return;
    }
    if(opening){if(['Escape','Space','Enter','KeyE','KeyJ'].includes(code))notebook();return;}
    if(code==='KeyC'){view(0);return;}
    if(code==='KeyM'||code==='Escape'){album();return;}
    if(code==='KeyN'||code==='KeyH'){notebook();return;}
    if(['KeyE','Enter','KeyF','KeyJ'].includes(code)){
      if(arrived())inspect();
      else if(code!=='KeyJ')notebook();
    }
  }
  call.onclick=()=>command('KeyE');
  $('citySelect').onclick=album;
  $('cityLog').onclick=notebook;
  $('skipSite').onclick=notebook;
  function hud(yaw){
    const q=goal();
    $('tripHUD').classList.toggle('theatre',opening);
    $('cityPin').hidden=true;
    $('cityTarget').hidden=!q;
    call.hidden=!!q&&!arrived();
    if(!q){call.textContent='信物 · '+site.reward;return;}
    const angle=Math.atan2(q.x-p.x,p.z-q.z)-yaw;
    $('cityDirection').style.transform='rotate('+angle+'rad)';
    $('cityObjective').textContent=q.title;
    $('cityDistance').textContent=arrived()?'已抵達':Math.ceil(dist(p,q))+' m';
    if(arrived())call.textContent=(small?'':'E　')+q.title;
    else{
      marker.set(q.x,q.y??1.4,q.z).project(lens);
      const node=$('cityPin');
      node.hidden=marker.z<0||marker.z>1||Math.abs(marker.x)>.93||Math.abs(marker.y)>.74;
      node.style.left=(marker.x*.5+.5)*100+'%';node.style.top=(.5-marker.y*.5)*100+'%';
    }
  }
  function update(t,dt,aspect,yaw,pitch,dx,dz,run,focus){
    if(!ready())return;
    if(book.open&&!pages.querySelector('.tripPage'))return;
    age+=dt;
    lens.aspect=aspect;
    if(lens.view?.enabled)lens.clearViewOffset();
    if(opening&&age>=4.8)notebook();
    const travelling=sequence&&book.open?sequence.frame(dt,t):null;
    const photo=vista>=0?vistas[site.id][vista][2]:travelling||(opening?site.opening:book.open?shot:null);
    let fade=0;
    if(photo){
      const [x,y,z,a,b,c,fov]=photo;
      look.set(a,b,c);
      lens.position.set(x,y,z).lerp(look,opening?.115*T.MathUtils.smoothstep(age,0,5):
        vista>=0&&!reduced?.064*T.MathUtils.smoothstep(age,0,9):0);
      lens.lookAt(look);
      const upright=aspect<.96;
      lens.fov=Math.min(103,fov*(upright?1.6:1));
      if(vista>=0){
        if(!reduced)fade=.45*(1-T.MathUtils.smoothstep(age,0,.52));
        lens.setViewOffset(innerWidth,innerHeight,0,innerHeight*(upright?.13:.09),innerWidth,innerHeight);
      }else if(travelling)lens.fov=upright?82:fov;
      else if(!opening)lens.setViewOffset(innerWidth,innerHeight,upright?0:-innerWidth*(innerHeight<570?.31:.217),
        upright?innerHeight*.322:0,innerWidth,innerHeight);
      else fade=1-T.MathUtils.smoothstep(age,0,.68)+T.MathUtils.smoothstep(age,4.19,4.8);
    }else{
      if(!book.open&&!opening){
        const x=p.x,z=p.z,speed=(run?6.7:3.38)*dt;
        world.move(p,dx*speed,dz*speed);
        const distance=Math.hypot(x-p.x,z-p.z);
        stepDist+=distance;
        if(stepDist>(run?1.27:.86)){sound(run?'run':'step');stepDist=0;}
        phase+=distance*4.1;
      }
      glance+=((focus?1:0)-glance)*(1-Math.exp(-dt*8));
      lens.position.set(p.x,p.y+1.58+(reduced?0:.013*Math.sin(phase)),p.z);
      lens.rotation.set(-pitch,-yaw,0,'YXZ');
      lens.fov=eyeFov(aspect)-glance*25;
    }
    lens.updateProjectionMatrix();lens.updateMatrixWorld();
    world.update(t,r,photo?lens.position:p);
    draw(world.scene,lens,t,0,0,fade);
    hud(yaw);
  }
  window.addEventListener('pagehide',()=>{if(ready())save();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready())save();});
  return {visit,album,update,command,canMove:()=>!book.open&&!opening&&vista<0,id:()=>site?.id};
}
