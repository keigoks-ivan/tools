import { Vector3 } from 'three';
import { BODY } from './typography.mjs';
import { distance } from './ground-routes.mjs';

const point=new Vector3();
const cyan='#89f8ff',gold='#ffca7b',white='#fbfffe',green='#8ff6b9';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

export function mountGroundControls(root,touch) {
  if(!touch)return ()=>{};
  const labels={tJump:'跳躍',tBoost:'衝刺',tMsl:'瞄準',tShield:'換彈',tCannon:'切換',tOd:'蹲伏',tLock:'操作',tFire:'射擊',tView:'暫停',tNvg:'夜視'};
  const controls=[...root.querySelectorAll('.tb')].map(button=>{
    const before={button,label:button.textContent,style:button.style.cssText};
    if(labels[button.id]){button.textContent=labels[button.id];button.style.display='';}   // 機甲收起來的蹲伏、操作鈕，步行時要顯示
    else button.style.display='none';
    if(button.id==='tView')Object.assign(button.style,{top:'10px',right:'12px',bottom:'auto',width:'50px',height:'50px'});
    return before;
  });
  return ()=>{for(const {button,label,style} of controls){button.textContent=label;button.style.cssText=style;}};
}

export function drawGround(sortie){
  const {game,G,route,player:p,vm,crew,site,aboard}=sortie;
  const {hud,input}=game,touch=input.touch.on;
  const {x:c,w,h,d}=hud,cx=w/2,cy=h/2;
  const small=h<530||w<720,u=small?.82:clamp(w/1280,.9,1.35);
  hud.clear();c.save();c.setTransform(d,0,0,d,0,0);hud.fwd.copy(G.aimDir);
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const text=(s,x,y,size,color=white,max=w-24)=>{
    c.font='700 '+Math.round(size*u)+'px '+BODY;
    c.strokeStyle='#07161eee';c.lineWidth=3.5;c.strokeText(s,x,y,max);
    c.fillStyle=color;c.fillText(s,x,y,max);
  };
  const panel=(x,y,width,height)=>{
    c.fillStyle='#081820cf';c.beginPath();c.roundRect(x-width/2,y-height/2,width,height,6);c.fill();
  };
  const mark=(x,y,r,color)=>{
    c.strokeStyle='#07181ee6';c.lineWidth=5;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);
    c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.stroke();c.strokeStyle=color;c.lineWidth=2;c.stroke();
  };
  if(vm.scoped){
    const r=Math.min(w,h)*.47;
    c.fillStyle='#01080cf2';c.beginPath();c.rect(0,0,w,h);c.arc(cx,cy,r,0,Math.PI*2,true);c.fill();
    c.beginPath();c.moveTo(cx-r,cy);c.lineTo(cx+r,cy);c.moveTo(cx,cy-r);c.lineTo(cx,cy+r);
    c.strokeStyle='#1e292e';c.lineWidth=1.5;c.stroke();
  }
  const goals=route.goals,step=route.step,landing=route.landing;
  const level=p.pos.y-G.solid.ground(p.pos.x,p.pos.z);
  const upper=landing&&step===5&&route.fork.level;
  const nearby=goals.find(g=>g.action==='use'&&distance(p.pos,g.point)<=g.radius&&(!upper||Math.abs(level-upper)<.65));
  const aim=touch?'按住瞄準':'按住右鍵';
  let title=landing?[
    '射擊橘色干擾器','帶先遣隊穿過濕灘','射擊北閘控制箱或手動開南閘',
    '穿越已開放的海堤閘門',route.fork?.level?'沿堤內公路前往瞭望台':'沿堤內公路前往維修管廊',
    upper?'走樓梯上二樓，接通艦隊':(touch?'按「蹲伏」':'按 C 蹲下')+'穿過管架，切斷車庫調度',
    '通過聯絡道，接應蒼焰',
  ][step]:[
    '開啟避難所捲門','帶兩名居民穿過倒塌的騎樓',aim+'標記敵機，或啟動警笛',
    '選擇山道或公路開通接駁站','到接駁站與居民會合',
  ][step];
  if(route.done)title='地面行動完成　接通蒼焰';
  if(aboard)title='登陸艇接岸中　跟隨先遣隊';
  if(nearby)title=(touch?'按「操作」':'按 E')+'　'+nearby.name;
  if(route.final&&!crew.arrived&&distance(p.pos,route.fork.exit)<5)title=landing?'先遣隊正在穿過閘門':'最後兩人正在前往接駁站';
  if(landing&&route.final&&!site.passageOpen&&p.pos.x>32)title='先遣隊正在打開聯絡道';
  const top=small?31:41;
  panel(cx,top*u+5,Math.min(w-(touch?132:24),488*u),top*u*2);
  text(game.combat.def.ground+'　'+Math.min(route.total,step+1)+' / '+route.total,cx,(small?15:22)*u+4,16,cyan);
  text(title,cx,(small?39:52)*u+5,22,white,touch?w-142:w-24);
  if(route.selecting){
    text(landing?'北閘減少敵機　／　南閘減少戰車':'山道增加車隊耐久　／　公路增加友軍戰車',cx,(top*2+20)*u,17,gold);
  }
  if(route.rescue){
    const target=hud.proj(sortie.action.target);
    if(target.front){
      const x=clamp(target.x,74,w-74),y=clamp(target.y,(top*2+54)*u,h-65);
      mark(x,y,17*u,gold);
      c.beginPath();c.arc(x,y,21*u,-Math.PI/2,(route.lock*2-.5)*Math.PI);
      c.lineWidth=4;c.strokeStyle=green;c.stroke();
      text('標記 '+Math.floor(route.lock*100)+'%',x,y-33*u,17,gold);
    }
  }
  if(!aboard&&!route.done){
    for(const g of goals){
      const missed=upper&&level<1&&p.pos.x>17;
      const [x,z]=missed?route.fork.approach:g.point,dist=distance(p.pos,[x,z]);
      const station=!missed&&site.stations.find(s=>s.point===g.point);
      const spot=hud.proj(point.set(x,station?station.light.position.y:G.solid.ground(x,z)+1.26,z));
      const dx=x-p.pos.x,dz=z-p.pos.z;
      const sign=Math.sin(p.yaw)*dz-Math.cos(p.yaw)*dx>=0?1:-1;
      const mx=!spot.front?(sign>0?w-74:74):clamp(spot.x,74,w-74);
      const my=!spot.front?cy:clamp(spot.y,(top*2+49)*u,h-65);
      const color=g.action==='shoot'?gold:cyan;
      const arrow=!spot.front||Math.abs(spot.x-cx)>cx-20;
      const near=Math.hypot(mx-cx,my-cy)<54*u;
      if(!near||g.action!=='shoot')mark(mx,my,10*u,color);
      const line=(arrow&&sign<0?'◀ ':'')+(missed?'樓梯入口 ':goals.length>1||route.rescue?g.name+' ':'')+Math.ceil(dist)+' m'+(arrow&&sign>0?' ▶':'');
      text(line,mx,my-24*u,17,color);
    }
    for(const {person} of crew.people){
      const at=hud.proj(point.copy(person.pos).setY(person.pos.y+2.06));
      if(at.front&&at.y>110*u&&person.pos.distanceTo(p.pos)<60)text('⌄',at.x,at.y,19,green);
    }
  }
  if(!aboard&&!route.done&&vm.ads<.95){
    c.fillStyle=cyan;c.strokeStyle='#0a1830';c.lineWidth=2;
    c.beginPath();c.arc(cx,cy,2.4*u,0,Math.PI*2);c.stroke();c.fill();
    const radius=7+vm.spreadNow*cy;
    for(const [x,y] of [[-1,0],[1,0],[0,1],[0,-1]]){
      c.beginPath();c.moveTo(cx+x*radius,cy+y*radius);c.lineTo(cx+x*(radius+6),cy+y*(radius+6));
      c.lineWidth=3;c.strokeStyle='#112534';c.stroke();c.lineWidth=1.5;c.strokeStyle=white;c.stroke();
    }
  }
  if(sortie.hit>0)text('✕',cx,cy,29,gold);
  const bottom=h-(touch?18:47)*u;
  const stats='生命 '+Math.ceil(p.hp)+'　護盾 '+Math.ceil(p.shield)+'　'+(vm.reloadT>=0?'換彈中':vm.W.name.split(' ')[1]+' '+vm.ammo[vm.cur]+' / '+vm.W.mag);
  panel(cx,bottom,Math.min(w-12,390*u),32*u);
  text(stats,cx,bottom,17,p.hp<38?'#ff908b':white,touch?Math.max(168,w-510):w-24);
  if(!touch)text('WASD 移動　Shift 衝刺　C 蹲伏　右鍵瞄準　R 換彈　Q 切換　B 夜視　E 操作',cx,h-16*u,15,cyan);
  if(G.t<sortie.until&&!(touch&&small&&(route.rescue||route.selecting))){
    const y=touch?Math.min(cy-55,(top*2+52)*u):bottom-48*u;
    const width=Math.min(w-32,660*u);
    panel(cx,y,width,39*u);text(sortie.radio,cx,y,18,green,width-16);
  }
  if(p.dead)text('重新集結中　保留地面進度',cx,cy,26,gold);
  c.restore();
}
