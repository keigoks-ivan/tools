import * as T from 'three';
import { Battle } from './director.js';
import { foley, omen } from './omens.js?v=1';
import { cinemaLens } from './cinema-lens.js';

// Camera rails are in local world metres. Each pair contains eye, aim and vertical field of view.
export const sequences={
  market:{
    centre:[.2,12],width:1.3,
    street:[[-5,11,39,1,2,8,49],[1,4.2,27,1,1.6,7,39]],
    insert:[[1.8,.3,19.6,4.6,.62,17.2,41],[2.65,.62,17.95,4.78,.46,16.8,31]],
    words:['午鼓才歇，西市照常開門。','車停了。車底的影子，卻還在往前走。','一道、兩道……竟排成了行伍。','「阿姊。」','那聲音，照月已經三年沒聽見了。']
  },
  zhuque:{
    centre:[-39,4],width:2.3,
    street:[[-32,15,36,-46,1,-10,48],[-40,5,20,-40,2,-18,42]],
    insert:[[-66.18,.39,5.73,-65.25,.55,4.2,49],[-64.95,1.27,5.16,-65.18,1.13,4.14,40]],
    words:['朱雀大街上，車轍一直向北。','輪子一動也沒動。軍籍的末頁，卻迎風飛起。','「軍籍的末頁，在那群影兵手上！」','一點火星從紙角躍起。','「飛紅，攔住牠。別讓名字燒掉！」']
  },
  pingkang:{
    centre:[0,-1.2],width:1.06,
    street:[[-.6,3.5,6.2,.7,1.65,-5,54],[-1.34,1.98,5.85,.3,1.72,-8.4,46]],
    insert:[[.85,1.66,-7.56,0,.89,-9.12,47],[-.47,1.24,-7.95,0,.87,-9.12,39]],
    words:['平康坊。那半支殘曲，從牆內傳了出來。','琴前無人，弦卻自己動了。','「阿七從軍那晚，也是彈的這一首。」','「阿姊，怎麼不進來？」','「你彈得太好了。他總是錯在最後一聲。」']
  },
  qujiang:{
    centre:[9.6,7.4],width:1.1,
    street:[[19,6.4,11,3,.65,-4,49],[10.4,2.4,6,1,.9,-3,44]],
    insert:[[-10.92,1.12,2.94,-9.96,.15,.9,43],[-10.18,.56,2.28,-9.95,.14,.89,33]],
    words:['風停了，曲江的船都繫在岸上。','水底有人在點名。','每應一聲，岸上便少一道影子。','「沈七。」','照月咬住嘴唇。這一回，沒有人應聲。']
  },
  daming:{
    centre:[0,-10],width:2.2,
    street:[[15,3,29,0,9,-33,43],[-2,5,16,0,8,-32,38]],
    insert:[[1.4,1.35,-7.97,0,.14,-9.85,39],[.22,.91,-8.5,0,.15,-9.85,33]],
    words:['丹鳳門外，守軍整夜未換。','水裡映著一個「裴」字。行川認得那枚軍令。','「三年前，是我親手關了這扇門。」','「他們在門外，喊了整整一夜。」','「父親……你還要他們再死一次嗎？」']
  },
  siege:{
    centre:[0,-4],width:2.7,
    street:[[-17,16,10,0,4,-34,53],[4,7,-6,0,6,-37,47]],
    insert:[[14,2,-21,4,5,-35,53],[4,1.4,-23,0,8,-35,45]],
    words:['三更。都尉已下了散兵令。','宮牆上，戰鼓卻又響了。','「東西兩翼來報，城外盡是無面影兵！」','「中門有東西在動……」','「全軍聽令。天亮以前，一步也不許退！」']
  },
  hanyuan:{
    centre:[0,42],width:2.3,
    street:[[-16,6,85,0,12,-30,47],[4,12,63,0,13,-24,40]],
    insert:[[41,2.23,30,51,7,12,43],[46,3.4,23,49,5.18,18,40]],
    words:['晨光越過龍首原。最後一面軍旗還沒有倒。','阿七沿著龍尾道，走向含元殿。','獸尊掌中，握著全軍的名字。','「阿姊，替我們點一次名吧。」','「好。這次，念到誰，誰就回家。」']
  }
};

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const cuts=[0,3.7,7.2,10.9,13.6,17.3];
const hues={
  market:[1.14,.98,.81],zhuque:[1.22,.94,.73],pingkang:[1.1,.83,1],
  qujiang:[.91,1.05,1.14],daming:[1.03,.92,.88],siege:[1.05,.9,1.16],hanyuan:[1.28,1.09,.9]
};

// The camera and doubles use the battle rigs, but never advance the combat
// simulation. The live roster, siege clock and save stay outside this scene.
export function prologue(el,c,save,world,team,renderer,small,audio){
  const r=c.region,plan=sequences[r.id],night=r.defense;
  const stage=new Battle(r,world,{...save},small,c),cam=new T.PerspectiveCamera(45,1,.07,650);
  const lens=cinemaLens(renderer,small),fx=new T.Group(),cast=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const beast=['zhuque','siege','hanyuan'].includes(r.id);
  const [ox,oz]=plan.centre,dir=night?-1:1;
  const origin=world.floor(ox,oz);
  function place(unit,x,z,lift=0){
    const px=ox+x*dir,pz=oz+z*dir;
    unit.x=640+px*60;unit.y=500+pz*60;
    unit.ground=world.floor(px,pz)+lift;
  }
  const signs=omen(fx,r.id),sound=foley(audio,r.id);
  const rows=night?6:r.id==='daming'?4:2;
  for(let row=0;row<rows;row++){
    const wide=plan.width>=2?4:2;
    for(let i=-wide;i<=wide;i++){
      if(!i&&row===0)continue;
      const x=i*plan.width,z=-row*1.6-Math.abs(i)*.28-1;
      if(!world.pass(ox+x*dir,oz+z*dir))continue;
      const e=stage.spawn((i+row)%4===0?'runner':'grunt',640,500,{facing:dir*Math.PI/2});
      cast.push({e,x,z});
    }
  }
  const king=stage.spawn('boss',640,500,{facing:dir*Math.PI/2});
  place(king,0,0);
  stage.hero.facing=-dir*Math.PI/2;
  place(stage.hero,-.35,7.5);
  for(const {e,x,z} of cast)place(e,x,z,-3);
  team.enter(stage);
  const chosen=el.querySelector('[data-deploy]');
  if(chosen&&chosen.value!==stage.heroProfile.id&&stage.change(chosen.value))team.dress(stage);
  world.scene.add(fx);
  const edge=new T.PointLight(r.color,night?32:14,9);
  edge.position.set(ox-dir,origin+2,oz-dir*1.5);
  fx.add(edge);
  const dust=new T.BufferGeometry(),coords=new Float32Array(3*(small?135:360));
  const motes=new T.Points(dust,new T.PointsMaterial({color:night?0xff982e:0xffdb84,size:.024,
    opacity:.77,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  dust.setAttribute('position',new T.BufferAttribute(coords,3));
  motes.frustumCulled=false;
  fx.add(motes);
  const caption=el.querySelector('.caption'),line=el.querySelector('.running');
  const overlay=el.querySelector('.curtain'),hold=el.querySelector('[data-film=hold]');
  const look=new T.Vector3();
  let t=0,lastCut=-1,paused=false,staging=false,dead=false,frame,last;
  function rail(pair,u){
    const values=pair[0].map((v,i)=>T.MathUtils.lerp(v,pair[1][i],u));
    cam.position.fromArray(values);
    look.fromArray(values,3);
    cam.fov=values[6];
  }
  function local(x,y,z,ax,ay,az,fov){
    cam.position.set(ox+x*dir,origin+y,oz+z*dir);
    look.set(ox+ax*dir,origin+ay,oz+az*dir);
    cam.fov=fov;
  }
  function cutSound(cut){
    if(cut===2)audio.play('summon',{gain:.66,rate:.79});
    if(cut===3)audio.play('swing_heavy',{gain:.34,rate:.62});
    if(cut===4)audio.play('boss_intro',{gain:.55});
    if(cut===5)audio.play('officer_appear',{gain:.62});
  }
  function draw(dt){
    const shot=staging?5:cuts.findLastIndex(at=>t>=at);
    const u=shot===5?1:clamp((t-cuts[shot])/(cuts[shot+1]-cuts[shot]));
    const move=reduced?.5:u;
    if(shot!==lastCut){
      if(shot!==5||lastCut>=0)cutSound(shot);
      lastCut=shot;
      caption.textContent=plan.words[shot]||'';
      el.dataset.shot=shot;
      if(shot===5){staging=true;el.dataset.mode='orders'}
    }
    if(!staging){
      line.style.transform='scaleX('+t/cuts[5]+')';
      caption.style.opacity=clamp(Math.min(u,1-u)*11);
      overlay.style.opacity=1-clamp(Math.min(u,1-u)*(shot===0?6:23));
    }else overlay.style.opacity=0;
    const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;
    cam.aspect=w/Math.max(1,h);
    const portrait=cam.aspect<1;
    team.root.visible=shot>=2;
    signs.update(t);sound(t,paused);
    const q=clamp((t-cuts[2])/3.7);
    for(const {e,x,z} of cast){
      const delay=night?0:.09*Math.abs(x);
      const rise=night?1:ease(clamp((t-6.81-delay)/1.49));
      const advance=night?clamp(t/10.9):q;
      place(e,x,z-(1-advance)*(night?10:3.4),-2.8*(1-rise));
      e.action=advance<1?'chase':'idle';e.actionTime=t;
    }
    const walk=clamp((t-11)/5.75);
    const bossZ=-1.85*(1-walk);
    place(king,0,bossZ);
    king.action=walk>0&&walk<1?'chase':'idle';
    king.actionTime=t;
    king.facing=dir*Math.PI/2+.17*Math.sin(t*.49)+.16;
    const heroZ=7.5-2.45*clamp((t-7.5)/3.27);
    // Keep the reverse angle clear of the player and trailing equipment.
    place(stage.hero,-.35,shot>=4?12:heroZ);
    stage.hero.action=t>7.5&&t<10.77?'run':'idle';
    stage.time=t;
    const height=beast?1.55:2.12;
    let blur=0;
    if(shot===0)rail(plan.street,move);
    if(shot===1){rail(plan.insert,move);blur=7}
    if(shot===2){
      const side=[1,-1,1,-1,1,-1,-1][c.index];
      if(r.id==='zhuque')local(-7.2+5*move,.32+move,2.2,0,1,-2,53);
      else if(r.id==='hanyuan')local(1.5,8-5*move,7-move*3,0,1,-1,49);
      else if(r.id==='pingkang')local(-1.5+3.2*move,1.07,3.7,0,1.7,-1.45,44);
      else if(r.id==='qujiang')local(2.3-move,2.8-1.7*move,4.6,0,1.55,-1.15,47);
      else local(side*(3.15-5.2*move),night?5-4*move:.46+.85*move,4.7-move,0,1.14,-1.5,night?64:55);
      blur=2.7;
    }
    if(shot===3){
      if(['market','pingkang','daming'].includes(r.id)){
        const side=stage.heroProfile.id==='violet'||r.id==='pingkang'?-1:1;
        local(-.35+side*(1.68-move*.54),1.41,heroZ-1.21,-.35,1.48,heroZ,27);blur=13;
      }else{
        local(-1.05-move*.65,1.6,heroZ+1.3+move*.45,-.19,1.42,heroZ-1,38);blur=4;
      }
    }
    if(shot>=4){
      const s=staging?Math.sin((t-cuts[5])*.25):0;
      const side=staging?-.76+s*.35:1.8-move*2.45;
      const z=(beast?4.8:3.62)+(staging&&portrait?.85:0);
      local(side,height-(beast?.55:.42)+s*.1,bossZ+z+(1-move)*1.95,
        0,height-(staging?.31:.09),bossZ+(beast?.95:.07),staging?34:29-6*move);
      blur=staging?10:7;
    }
    if(portrait)cam.fov*=shot<4?1.28:1.43;
    cam.lookAt(look);
    cam.clearViewOffset();
    if(staging)cam.setViewOffset(w,h,portrait?0:-w*.211,portrait?h*.19:0,w,h);
    cam.updateProjectionMatrix();
    for(let i=0;i<coords.length;i+=3){
      const speed=.19+.08*Math.cos(i);
      coords[i]=look.x+Math.sin(i*74.7)*5+.39*Math.sin(t*.63+i);
      coords[i+1]=origin+(i*.473+t*speed)%5.6;
      coords[i+2]=look.z+Math.sin(i*27.4)*3.85;
    }
    dust.attributes.position.needsUpdate=true;
    edge.intensity=(night?28:14)*(1+.17*Math.sin(t*4));
    world.update(t,{step:0,posts:stage.posts,gate:100},look);world.cycle(t);
    team.update(stage,dt);
    lens.draw(world.scene,cam,t,cam.position.distanceTo(look),blur,hues[r.id]);
  }
  function tick(now){
    if(dead)return;
    const dt=last?Math.min(.1,(now-last)/1000):0;
    last=now;
    if(!paused&&!document.hidden&&(!staging||!reduced)){
      t+=dt;
      draw(dt);
    }
    frame=requestAnimationFrame(tick);
  }
  function action(name){
    if(name==='hold'){
      paused=!paused;hold.textContent=paused?'繼續':'暫停';
      audio.setPaused(paused);sound(t,paused);return;
    }
    paused=false;hold.textContent='暫停';audio.setPaused(false);
    staging=name==='skip';lastCut=-1;
    t=staging?cuts[5]:0;
    el.dataset.mode=staging?'orders':'film';
    draw(0);
  }
  function resize(){draw(0)}
  action(reduced||el.dataset.mode==='orders'?'skip':'replay');
  frame=requestAnimationFrame(tick);
  addEventListener('resize',resize);
  return {action,select(id){
    if(stage.change(id)){team.dress(stage);draw(0)}
  },dispose(){
    dead=true;cancelAnimationFrame(frame);removeEventListener('resize',resize);
    sound(t,true);signs.dispose();fx.removeFromParent();team.root.visible=true;team.root.removeFromParent();
    dust.dispose();motes.material.dispose();lens.dispose();
  }};
}
