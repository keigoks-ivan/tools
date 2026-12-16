import { assignment } from './operations.js';
import { honours,elapsed } from './thousand.js';
import { point,distance } from './director.js';

export function display($){
  const c=$('radar').getContext('2d');
  function portrait(id){
    if($('hud').dataset.cast!==id)$('hud').dataset.cast=id;
  }
  function radar(a,p,yaw){
    c.clearRect(0,0,320,320);
    c.save();c.translate(160,160);
    c.strokeStyle='#f3d89e55';c.lineWidth=1.5;
    for(const r of [65,114,154]){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
    }
    for(let i=0;i<48;i++){
      c.rotate(Math.PI/24);
      const major=i%6===0;
      c.fillStyle=major?'#ffdaa6':'#ecd3a69c';
      c.fillRect(-1.2,-154,2.4,major?10:4);
    }
    c.fillStyle='#fff1c921';
    c.beginPath();c.moveTo(0,0);c.arc(0,0,158,-2.15,-.99);c.fill();
    c.rotate(-yaw);
    const scale=a.area.id==='pingkang'?9:4.4;
    function dot(q,color,size,label){
      const s=Math.min(scale,142/Math.max(.001,distance(p,q)));
      const x=(q.x-p.x)*s,z=(q.z-p.z)*s;
      c.fillStyle=color;c.beginPath();c.arc(x,z,size,0,Math.PI*2);c.fill();
      if(label){
        c.save();c.translate(x,z);c.rotate(yaw);
        c.fillStyle='#17121e';c.textAlign='center';c.font='bold 21px serif';c.fillText(label,0,7);c.restore();
      }
    }
    dot({x:p.x,z:p.z-500},'#fff6dc',14,'北');
    for(const e of a.enemies)if(!e.hidden)dot(point(e),e.role==='boss'?'#fc85ff':'#ff6751',e.role==='boss'?14:5,e.role==='boss'?'王':'');
    for(const f of a.posts)if(!f.hidden)dot(f,f.alert?'#ff694a':f.taken?'#80f1e3':'#ffdb82',13,f.label[0]);
    for(const q of a.bells||[])dot(q,'#'+q.color.toString(16),q.sign===a.sequence[0]?21:16,q.sign);
    for(const e of a.guises||[])dot(point(e),'#a9f0ff',15,'影');
    for(const q of a.echoes||[])dot(q,q.sign==='東'?'#ffc15c':'#74e8ff',17,q.sign);
    for(const e of a.wards||[])dot(point(e),'#ffe276',16,e.mark||'印');
    for(const s of a.lost||[])if(s.state!=='home')dot(s,s.state==='follow'?'#bff5df':'#a9f0ff',14,'兵');
    for(const s of a.mission&&a.steles||[])if(s.cracks<3)dot(s,'#ffbd57',15,'碑');
    if(a.light&&!a.mission)dot(a.light,'#ffe7a0',16,'光');
    if(a.relic)dot(a.relic,'#ffe8bb',13,'月');
    if(a.cart)dot(a.cart,'#78ffe2',17,'車');
    for(const b of a.beacons||[])if(!b.lit)dot(b,'#ff9a3c',13,'臺');
    for(const q of a.vats||[])dot(q,a.time<q.ready?'#6d6a72':'#'+q.color.toString(16).padStart(6,'0'),14,'染');
    for(const q of a.stalls||[])dot(q,q.lost?'#6d6a72':q.heat?'#ff694a':'#78ffe2',14,q.heat?'火':'攤');
    for(const q of a.shelters||[])dot(q,'#bfe9ff',11,'牆');
    for(const q of a.chimes||[])dot(q,'#'+q.color.toString(16),q.lit>a.time?22:15,q.sign);
    for(const q of a.lanterns||[])dot(q,q.lit?'#ffcf6a':q.next?'#78ffe2':'#8d8a93',q.next?17:13,'燈');
    for(const q of a.mirrors||[])dot(q,'#ffcf6a',13,'鏡');
    for(const q of a.mouths||[])dot(q,q.open?'#ffe7a0':'#8d8a93',14,'窟');
    for(const q of a.pots||[])dot(q,'#'+q.hue.toString(16).padStart(6,'0'),14,q.name[1]);
    for(const q of a.gaps||[])dot(point(q),'#'+q.hue.toString(16).padStart(6,'0'),9,'');
    for(const q of a.shafts||[])if(q.on)dot(q,'#ffe7a0',17,'光');
    if(a.double&&!a.double.dead)dot(a.double,'#a9f0ff',14,'影');
    if(a.banner&&!a.mission)dot(a.banner,'#ffd27a',15,'旗');
    for(const q of a.quays||[])dot(q,q.lost?'#6d6a72':q.alarm?'#ff694a':'#78ffe2',17,q.name[0]);
    if(a.mission){
      for(const m of [a.mission,a.alternate])if(m)dot(m.captain?point(m.captain):m,m.color===0xffbd57?'#ffbd57':'#78ffe2',17,m.mark||({opening:'敵',hunt:'斬',hold:'守',break:'破'})[m.kind]);
    }else if(!a.road&&!a.area.rush&&!a.started&&a.posts.every(f=>f.taken))dot(a.throne,'#ef84ff',16,'王');
    c.restore();c.fillStyle='#fff5c9';c.beginPath();c.moveTo(160,145);c.lineTo(171,174);c.lineTo(160,168);c.lineTo(149,174);c.fill();
  }
  let worn='';
  const refit=()=>{worn=''};
  // One chip per form. It fills as the next strike comes near.
  function formsRow(a){
    const box=$('arts'),list=a.mastery?.list||[],key=a.heroProfile.id+list.map(f=>f.id);
    if(worn!==key){worn=key;box.innerHTML=list.map(f=>'<span title="'+f.line+'"><i></i><b>'+f.name+'</b></span>').join('')}
    list.forEach((f,i)=>{
      const v=Math.max(0,Math.min(1,a.mastery.status(f))),el=box.children[i];
      el.firstElementChild.style.transform='scaleX('+v.toFixed(2)+')';
      el.classList.toggle('ready',v===1);
    });
  }
  const set=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
  function update(a,p,yaw){
    const h=a.hero,boss=a.secret||a.boss;
    portrait(a.heroProfile.id);
    const warning=$('danger'),r=a.riposte;
    warning.hidden=!r;
    if(r){
      const text=r.owner.role==='boss'?'妖王反擊':'妖將反擊';
      if(warning.firstElementChild.textContent!==text)warning.firstElementChild.textContent=text;
      warning.lastElementChild.style.transform='scaleX('+Math.max(0,(r.until-a.time)/r.duration)+')';
    }
    set('name',a.heroProfile.name);set('weapon','Lv.'+a.heroProfile.level+'　'+h.hp+'/'+h.maxHp);
    $('hp').style.transform='scaleX('+h.hp/h.maxHp+')';
    $('energy').style.transform='scaleX('+h.energy/100+')';
    $('experience').style.transform='scaleX('+(a.heroProfile.need?a.heroProfile.exp/a.heroProfile.need:1)+')';
    set('skill',a.heroProfile.special+'　'+(h.energy>=100?'絕技就緒':Math.floor(h.energy)+'%'));
    formsRow(a);
    set('area',(a.chapter?'第'+a.chapter.number+'戰　':'')+a.area.name);
    const defense=!!a.area.defense;
    $('gate').hidden=!defense;
    const progress=$('advance');
    progress.hidden=!a.area.rush;
    if(a.area.rush){
      const next=honours[a.battalion];
      set('task',a.done?'妖帥伏誅':a.boss?'決戰妖帥':'在陣 '+a.enemies.length+'　／　'+elapsed(a.time));
      set('milestone',next?'目標　'+next.title:'天下無雙');
      progress.querySelector('i').style.transform='scaleX('+a.kills/1000+')';
      set('progress',a.kills+' / 1,000');
    }else if(defense){
      set('integrity','丹鳳門　'+a.gate+'%');
      $('seal').style.transform='scaleX('+a.gate/100+')';
      $('gate').classList.toggle('alert',a.gate<=25||a.time-a.damagedAt<.42);
      a.posts.forEach((post,i)=>{
        const el=$('lanes').children[i];
        const text=post.label+' '+a.enemies.filter(e=>e.post===post).length;
        if(el.textContent!==text)el.textContent=text;
        el.classList.toggle('alert',!!post.alert);
      });
      set('task',a.done?'城門守住了':a.nextWave?'下一波　'+Math.ceil(a.nextWave-a.time)+' 秒':'第 '+a.waveIndex+' / '+a.waveCount+' 波　妖兵 '+a.enemies.length);
    }else if(a.road)set('task',a.cart?.safe?(a.done?'商隊得救':'絹車已保住　討伐'+a.area.boss):a.cart?'絹車 '+a.cart.progress+'%　第 '+a.round+' / 3 批　餘 '+a.enemies.length:'伏擊 '+a.round+' / '+a.rounds+'　餘 '+a.enemies.length);
    else if(a.mission)set('task',assignment(a));
    else if(a.command)set('task',a.command);
    else if(a.area.capital)set('task',a.done?'東都已復':a.wards.length?'先破掌印使 × '+a.wards.length:a.boss?'斷籍侯　第 '+(a.phase+1)+' 勢':'前往端門');
    else set('task',a.arriving?'靠近旗陣或出招迎敵':a.done?(a.chapter?'妖王伏誅':'已鎮守　自由討伐'):a.chapter&&a.posts.every(f=>f.taken)?'討伐'+a.area.boss:'奪旗 '+a.posts.filter(f=>f.taken).length+' / 2　妖兵 '+a.enemies.length);
    set('hits',a.streak>1?a.streak:'');set('combo',a.streak>1?'連擊':'');
    set('kills',a.kills);
    $('boss').hidden=!boss;
    if(boss){
      $('boss').firstElementChild.textContent=boss.label+(boss.rage?'　狂暴':'');
      $('boss').querySelector('i').style.transform='scaleX('+boss.hp/boss.maxHp+')';
    }
    const goal=a.objective();
    $('turn').hidden=!defense||!goal;
    if(goal&&(!a.area.rush||distance(goal,p)>9)){
      const next=a.routes.toward(p,goal,true);
      const theta=Math.atan2(next.x-p.x,p.z-next.z)-yaw;
      const arrow='↑↗→↘↓↙←↖'[(Math.round(theta*4/Math.PI)%8+8)%8];
      const count=a.enemies.filter(e=>e.post===goal).length;
      set('target',arrow+'　'+goal.label+'　'+Math.round(distance(goal,p))+' 步'+(count?'　守軍 '+count:''));
    }else set('target','');
    radar(a,p,yaw);
  }
  return {update,portrait,refit};
}
