import * as T from 'three';
import { roads, cities, peace } from './journey.js';
import { profile, grant } from './growth.js';
import { sites, guide, cordon, camps, forts, tracks, dist, relief, start, step, nearby, discover, challenge, gate } from './land.js';
import { silkSite } from './tale.js';
import { landscape } from './landscape.js';
import { chapters } from './campaign.js';

const {PI,cos,sin,atan2,hypot,max,min}=Math;
const directions='↑↗→↘↓↙←↖';
const caption=(el,value)=>{if(el.textContent!==value)el.textContent=value};

export function overworld($,save,mats,team,renderer,small,hooks){
  const t=save.trip,world=landscape(mats,small);
  const camera=new T.PerspectiveCamera(44,1,.1,230);
  const hero={x:0,y:0,ground:.5,height:0,action:'idle',facing:-PI/2,actionTime:0};
  const party={save,area:{id:'travel'},world,hero,heroProfile:profile(save),mounted:t.mounted,
    time:0,enemies:[],allies:[],projectiles:[]};
  const v=new T.Vector3(),focus=new T.Vector3();
  const radar=$('compass').getContext('2d');
  // The story pin comes first so that it keeps its place when labels crowd.
  const news={type:'tale',x:0,z:0,name:''};
  const pins=[news,...sites].map(site=>{
    const el=document.createElement('span');
    el.className=site.type;
    $('pins').append(el);
    return {el,site};
  });
  let seen=false;
  let p,yaw=0,tilt=.46,zoom=22,notice=0,sinceSave=0,changed=false,walking=false;
  function label(text){
    caption($('trail-news'),text);notice=party.time+3.4;
  }
  function dress(){
    party.heroProfile=profile(save);
    team.dress(party);
    caption($('wanderer'),party.heroProfile.name+'　Lv.'+party.heroProfile.level);
    $('traveller-face').dataset.cast=save.hero;
  }
  function ride(){
    t.mounted=party.mounted=!party.mounted;
    caption($('saddle'),t.mounted?'下馬':'騎馬');
    hooks.persist();
  }
  function aim(q){
    if(q&&dist(q,p)>.2)yaw=atan2(q.x-p.x,p.z-q.z);
    else yaw=hero.facing+PI/2;
  }
  function show(){
    p=start(t);t.pos=p;notice=0;changed=false;
    party.mounted=t.mounted;
    yaw=-forts.find(c=>c.id===t.city).yaw+.69;
    if(t.target)aim(guide(p,gate(t.target)).via);
    hero.facing=yaw-PI/2;hero.action='idle';
    updatePosition();
    team.enter(party);
    dress();
    caption($('saddle'),t.mounted?'下馬':'騎馬');
    if(!t.target&&t.city==='changan'&&save.story>=7&&!t.visited.includes('luoyang'))t.target='luoyang';
    if(t.seal==='approach')label('序　驛路無人　／　循車轍前往長安');
    draw();
  }
  // Only the raided convoy is a place of its own. Later steps use a camp and a gate.
  function here(){
    const s=silkSite(t);
    return s&&!t.silk.step&&dist(s,p)<5?s:nearby(p);
  }
  function use(){
    const site=here();
    if(!site){
      if(t.target)aim(guide(p,gate(t.target)).via);
      else hooks.menu('atlas');
      return;
    }
    if(site.type==='tale')return hooks.menu('tale');
    if(site.type==='garrison')return hooks.menu('garrison');
    if(site.type==='town'){
      if(site.id==='changan')return hooks.menu(save.story===0&&t.seal&&!save.checkpoint?'briefing':'city');
      if(t.seal)return;
      return hooks.menu(site.id==='luoyang'?'east':site.id==='taiyuan'?'north':site.id==='liangzhou'?'hexi':site.id==='dunhuang'?'sand':'station');
    }
    if(site.type==='shrine'){
      if(t.shrines.includes(site.i)){label(site.story);return}
      t.shrines.push(site.i);
      const amount=grant(save,250);
      dress();hooks.persist();
      label(site.name+'　'+site.story+'　經驗 +'+amount);
      return;
    }
    if(challenge(t,p)){
      hooks.persist();
      hooks.menu('encounter');
    }
  }

  function updatePosition(){
    const ground=relief(p.x,p.z);
    hero.x=640+p.x*60;hero.y=500+p.z*60;
    hero.ground=ground.road<1.6?.54:world.floor(p.x,p.z);
    party.enemies.length=0;
    for(const c of camps){
      if(t.won[c.i]||dist(c,p)>38)continue;
      const r=tracks[c.i];
      for(let j=-1;j<=1;j++){
        const x=c.x+r.ax*j*1.7,z=c.z+r.az*j*1.7;
        party.enemies.push({id:200+c.i*3+j,x:640+x*60,y:500+z*60,ground:.53,
          facing:atan2(p.z-z,p.x-x),role:j?'grunt':'elite',action:'idle',actionTime:party.time,hp:1,maxHp:1});
      }
    }
  }
  function update(dt,input){
    const speed=(t.mounted?11:5.2)*dt/max(1,hypot(input.x,input.y));
    const x=p.x,z=p.z;
    step(p,input.x*speed,input.y*speed,t.seal?cordon:Infinity);
    if(t.seal&&hypot(p.x,p.z)>cordon-2&&party.time>=notice)
      label('五道封驛　／　平定長安七戰後，驛路重開');
    const moving=hypot(p.x-x,p.z-z)>.0001;
    if(moving){
      hero.facing=atan2(p.z-z,p.x-x);
      changed=true;
      const town=discover(t,p);
      if(town){
        t.pos=p;
        label(t.seal?'長安　／　西市傳來急報，入城查探':town.name+'　抵達驛站　・　可快速旅行');
        hooks.persist();
      }
    }
    hero.action=moving?'run':'idle';
    hero.actionTime=moving===walking?hero.actionTime+dt:0;
    walking=moving;
    sinceSave+=dt;
    if(changed&&(!moving||sinceSave>2)){sinceSave=0;changed=false;hooks.persist()}
    party.time+=dt;
    if(!seen&&!t.seal&&!t.silk.step&&dist(silkSite(t),p)<32){
      seen=true;
      if(party.time>=notice)label('前方有煙　絹匹散了一路');
    }
    updatePosition();
    team.update(party,dt);
    draw();
  }
  function draw(){
    const aspect=innerWidth/innerHeight;
    if(camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=aspect<1?55:44;camera.updateProjectionMatrix();
    }
    let angle=tilt;
    // Lift the camera over relief behind the traveller.
    for(let i=1;i<=8;i++){
      const r=zoom*i/8*cos(tilt);
      const x=p.x-sin(yaw)*r,z=p.z+cos(yaw)*r;
      let h=world.floor(x,z);
      if(h>4.3)h+=1.8;
      if(forts.some(c=>hypot(x-c.x,z-c.z)<7))h=max(h,5.6);
      angle=max(angle,min(1.29,atan2(h+.85-hero.ground,r)));
    }
    const back=zoom*cos(angle),ahead=zoom*.23;
    camera.position.set(p.x-back*sin(yaw),hero.ground+zoom*sin(angle),p.z+back*cos(yaw));
    focus.set(p.x+ahead*sin(yaw),hero.ground+.76,p.z-ahead*cos(yaw));
    camera.lookAt(focus);
    world.update(p,camera,party.time,t);
    renderer.toneMappingExposure=1.03;
    renderer.render(world.scene,camera);
    display();
  }
  function display(){
    const near=here(),goal=t.target&&gate(t.target);
    const arrow=q=>directions[(Math.round((atan2(q.x-p.x,p.z-q.z)-yaw)*4/PI)%8+8)%8];
    caption($('province'),t.seal==='approach'?'京畿　／　驛路無人':cities[t.city][0]+'　太平 '+peace(t,t.city)+'%');
    const nav=guide(p,goal);
    caption($('bearing'),goal?arrow(nav.via)+'　'+goal.name+'　'+Math.ceil(nav.remaining)+' 步':t.city==='changan'&&save.story<chapters.length?'第'+chapters[save.story].number+'戰　'+chapters[save.story].title:'探訪八方　'+t.visited.length+' / 8');
    caption($('interact'),near?.type==='tale'?'查看商隊':!near?goal?'轉向'+goal.name:'展開輿圖':near.type==='town'||near.type==='garrison'?'進入'+near.name:
      near.type==='camp'?(t.won[near.i]?'再戰':'討伐')+near.name+'　Lv.'+roads[near.i][4]:
      (t.shrines.includes(near.i)?'重讀':'探訪')+near.name);
    $('trail-news').hidden=party.time>=notice;
    const occupied=[],tale=silkSite(t);
    Object.assign(news,tale||{x:1e6,z:1e6});
    for(const {el,site:s} of pins){
      const city=s.type==='town',camp=s.type==='camp',story=s===news,d=dist(s,p);
      const loc=city?forts.find(c=>c.id===s.id):s;
      v.set(loc.x,city?7.1:story?5.4:camp?4.35:s.type==='garrison'?3.7:7.5,loc.z).project(camera);
      const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;
      el.hidden=!!t.seal&&city&&s.id!=='changan'||d>(city?108:story?70:camp?48:23)||v.z>=1||v.z<=-1||x<45||x>innerWidth-45||y<(innerWidth<580?155:88)||y>innerHeight-65||y<162&&(x<225||x>innerWidth-175)||
        occupied.some(a=>Math.abs(a.x-x)<100&&Math.abs(a.y-y)<34);
      if(el.hidden)continue;
      occupied.push({x,y});
      el.style.transform='translate(-50%,-100%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
      const safe=!story&&(camp?t.won[s.i]:city?t.visited.includes(s.id):t.shrines.includes(s.i));
      el.classList.toggle('safe',!!safe);
      caption(el,(story?'急　':s===goal?'◆ ':camp&&!safe?'⚑ ':safe?'◇ ':'')+s.name);
    }
    const c=radar;
    c.clearRect(0,0,240,240);c.save();c.translate(120,120);c.rotate(-yaw);
    const scale=1.63;
    c.lineWidth=3;c.strokeStyle='#ddbb78a8';c.beginPath();
    for(const r of tracks){
      c.moveTo((r.start.x-p.x)*scale,(r.start.z-p.z)*scale);
      c.lineTo((r.end.x-p.x)*scale,(r.end.z-p.z)*scale);
    }
    c.stroke();
    if(tale){
      const r=min(scale,101/max(dist(p,tale),.1));
      c.fillStyle='#ffae3c';c.beginPath();
      c.arc((tale.x-p.x)*r,(tale.z-p.z)*r,9,0,2*PI);c.fill();
    }
    for(const s of sites){
      const d=dist(p,s);
      if(t.seal&&s.type==='town'&&s.id!=='changan')continue;
      if(d>68&&s!==goal)continue;
      if(s.type==='shrine'&&!t.shrines.includes(s.i)&&d>23)continue;
      const r=min(scale,101/max(d,.1));
      c.fillStyle=s===goal?'#ffe185':s.type==='town'?'#ffefd3':s.type==='camp'&&!t.won[s.i]?'#ff6452':'#75c7ac';
      const size=s.type==='town'?14:9;
      c.fillRect((s.x-p.x)*r-size/2,(s.z-p.z)*r-size/2,size,size);
    }
    c.fillStyle='#fff2cd';c.font='bold 22px serif';c.textAlign='center';
    c.fillText('北',0,-91);c.restore();
    c.fillStyle='#fff';c.beginPath();c.moveTo(120,104);c.lineTo(131,134);c.lineTo(120,129);c.lineTo(109,134);c.fill();
  }
  let was={x:p?.x||0,z:p?.z||0,at:0},pace=0;
  function around(){
    const dt=party.time-was.at;
    if(dt>.05){pace=Math.min(14,Math.hypot(p.x-was.x,p.z-was.z)/dt);was={x:p.x,z:p.z,at:party.time}}
    return {place:'road',mounted:t.mounted,speed:pace};
  }
  return {around,show,update,dress,ride,use,heading:()=>yaw,recenter:()=>aim(guide(p,gate(t.target))?.via),
    rotate:(x,y)=>{yaw+=x;tilt=T.MathUtils.clamp(tilt+y,.31,1.17)},
    zoom:d=>{zoom=T.MathUtils.clamp(zoom+d,10,40)}};
}
