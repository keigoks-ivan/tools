// 西站到東站的保線車在同一座城市的地底行駛。只在車站附近繪製車體、隧道和燈。
import * as THREE from 'three';
import { Soldier } from './human.js';
import { dressEvacuee } from './evacuee.mjs';
import { Builder } from './kit.js';
import { railLevel, railCeiling } from './service-levels.mjs';

const {x0,x1,z0,z1,y,stairs}=railLevel;
const start=-102,stop=-18,end=73,track=-101;
const lamp=[.14,.62,.63],amber=[1.1,.38,.042],blue=[.13,.25,.32],ivory=[.76,.81,.84];
const clamp=THREE.MathUtils.clamp;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

export function railMotion(state,dt,throttle) {
  const train=state.train;
  if(!train||train.docked)return;
  const before=train.x;
  train.speed=clamp(train.speed+dt*(throttle?3.7:-7.5),0,13);
  // 東站的止衝擋前自動減速；中途是否停車仍由玩家決定。
  train.speed=Math.min(train.speed,Math.sqrt(15*(end-before)));
  train.x=Math.min(end,before+train.speed*dt);
  if(!state.trainRescue&&Math.abs(train.x-stop)<=6.6&&train.speed===0){
    state.trainRescue=true;
    return 'rescue';
  }
  if(train.x>=end){train.speed=0;train.docked=true;return 'dock';}
  if(before<=stop+6.6&&train.x>stop+6.6&&!state.trainRescue)return 'miss';
}

export function buildNightTrain(scene,M,solid,mats){
  const panels=railCeiling(solid);
  const group=new THREE.Group(),cab=new THREE.Group(),passengers=new THREE.Group();
  group.name='零・夜間救援線';cab.name='救援保線車';
  group.visible=false;scene.add(group);group.add(cab,passengers);
  let made=false,open=0,gate,slab,indicator,door,controls,throttleHandle,feeders;
  const crew=[];
  let lastUpdate=0,boarding=0;
  function light(x,z,c,d=10,i=34) {
    const l={p:V(x,y+3.36,z),c,i,d};
    M.lights.push(l);return l;
  }
  const west=[];
  for(const [x,z] of [[-57,-69],[-80,-74],[-103,-76],[-108,-87],[-105,-96],[-18,-96],[74,-96],[75,-82],[58,-84],[34,-84],[7,-87],[-11,-89],[-23,-89],[-45,-83]]){
    const l=light(x,z,0x99d9ea,16,42);if(x<=-103)west.push(l);
  }
  // 西站分區供電。未送電時保留橘色緊急照明，直達二章的舊存檔也會復電。
  const live=s=>!!(s.reliefLight||s.railSupply||s.train||s.railExit);
  function supply(state){
    const on=live(state);
    if(feeders)feeders.visible=on;
    for(const l of west){l.c=on?0x99d9ea:0xffaa64;l.i=on?54:32;}
  }
  const mobile=light(start,track,0xffd4a3,10,29);
  for(const [x,a,b] of stairs) {
    solid.add({x0:x-1.15,x1:x+1.15,y0:y,y1:0,z0:a,z1:b,ramp:{axis:'z',dir:1},mat:'concrete'});
    for(const side of [-1,1]){
      const edge=x+side*1.18;
      solid.add({x0:edge-.047,x1:edge+.047,y0:y,y1:1,z0:a,z1:b,mat:'metal'});
    }
  }
  function position(state){
    supply(state);
    const loc=state.train?.x??start;
    cab.position.set(loc,y,track);mobile.p.x=loc+1;
    if(throttleHandle)throttleHandle.rotation.z=.42-(state.train?.speed||0)*.067;
    if(door)door.visible=!!state.train&&!state.train.docked&&!boarding;
    if(indicator)indicator.visible=!!state.railSupply;
    if(controls)for(const key in controls)operate(key,+!!state[key]);
  }
  function operate(key,k) {
    if(controls)controls[key].rotation.x=(.5-k)*1.9;
  }
  function setGate(t) {
    open=t;
    if(!gate)return;
    gate.position.y=y+t*3.6;
    gate.scale.y=Math.min(1,(-.32-gate.position.y)/3.45);
    slab.y0=gate.position.y;slab.y1=slab.y0+3.45*gate.scale.y;
  }
  function prepare(G){
    if(!made){
      ({gate,slab,indicator,door,controls,throttleHandle,feeders}=stationModel(group,cab,mats,solid,panels));
      setGate(open);
      made=true;
      position(G.journeyState);
    }
    if(G.kit&&!crew.length&&G.journeyState.train&&!G.journeyState.trainRescue&&Math.abs(G.player.pos.x-stop)<48){
      for(let i=0;i<2;i++){
        const a=new Soldier(G.kit,'pilot',{scale:i?.96:.91});
        dressEvacuee(a,i);
        a.pos.set(stop+(i?1:-1),y,track+4.25+(i?.22:0));
        a.yaw=a.bodyYaw=a.aimYaw=-2.4;a.mode='patrol';
        passengers.add(a.root);a.update(1/30);crew.push(a);
      }
    }
  }
  function reset(G,n,done){
    group.visible=false;boarding=0;lastUpdate=0;
    for(const [i,a]of crew.entries()){
      a.pos.set(stop+(i?1:-1),y,track+4.25+(i?.22:0));
      a.vel.setScalar(0);a.root.visible=true;
    }
    const s=G.journeyState;
    if(n===1&&s.train&&!done.has('C3')){
      if(!Number.isFinite(s.train.x))s.train.x=start;
      s.train.x=clamp(s.train.x,start,end);s.train.speed=0;
    }
    setGate(+!!(s.railExit||done.has('C3')));
    position(s);
  }
  function act(key,G){
    const s=G.journeyState;
    if(key==='railSupply')s.railSupply=true;
    if(key==='railExit')s.railExit=true;
    if(key==='railBoard'){
      s.train={x:start,speed:0,docked:false};
      G.player.pos.set(start,y,track);G.player.vel.setScalar(0);
      G.player.crouchK=0;G.player.moveK=G.player.sprintK=0;
      G.player.eyeH=1.62;G.player.frozen=true;G.player.yaw=Math.PI/2;G.player.pitch=0;
      G.hud.say('站務員','綠燈那裡有人！看著黃色煞車線，鬆開就能停。',4,true);
    }
    position(s);
  }
  function drive(G,dt,input){
    const p=G.player,s=G.journeyState,t=s.train;
    if(!t||t.docked)return !!t?.docked;
    if(G.scout?.active){G.scout.return();return false;}
    const keys=input.keys;
    const throttle=!boarding&&(G.railInput?.my>.25||keys.has('KeyW')||keys.has('KeyE')||keys.has('Tlock'));
    const event=railMotion(s,dt,throttle);
    p.frozen=!t.docked;p.pos.set(t.x,y,track);p.vel.setScalar(0);
    if(G.railInput) {
      p.yaw=clamp(p.yaw-(G.railInput.lookX||0),.11,Math.PI-.11);
      p.pitch=clamp(p.pitch-(G.railInput.lookY||0),-.83,.67);
    }
    if(t.speed>0)G.audio.vehicleLoop?.('rescue-rail',p.pos,'apc',t.speed/13);
    if(event==='rescue'){
      if(crew.length)boarding=.01;
      G.audio.door(p.pos);G.hud.say('避難乘客','我們是北區車庫的夜班。到了東站，讓我們先去替你開路！',4,true);
      G.saveJourney();
    }else if(event==='miss')G.hud.say('站務員','錯過月台了。先去東站，我安排另一班車。',3,true);
    else if(event==='dock'){
      G.audio.vehicleStop?.('rescue-rail');G.audio.door(p.pos);G.shake(.1);position(s);
      p.yaw=0;p.pitch=0;G.hud.prompt=null;
      G.hud.say('站務員','綠燈亮了，下車！東口被倒下的鋼梁擋住了，從舊車廂穿過去。',4,true);
      return true;
    }
    position(s);
    const dist=stop-t.x,coast=t.speed*t.speed/15;
    const key=input.touch?.on?'按住行駛':'按住 W';
    const approaching=!s.trainRescue&&dist>=-6.6;
    const braking=approaching&&dist-coast<4.3;
    const cue=boarding?'乘客上車中':!approaching?key+' 往東站':
      braking?'現在放開，煞停接人':key+'，黃燈時放開煞停';
    // 顯示現在位置和依慣性滑行的預計停車點，避免用倒數決定是否救得到人。
    const panel=G.hud.rail??={};
    panel.progress=(t.x-start)/(end-start);
    panel.rest=Math.min(1,(t.x+coast-start)/(end-start));
    panel.zone=(stop-start)/(end-start);panel.radius=6.6/(end-start);
    panel.speed=Math.round(t.speed*3.6);panel.braking=braking;
    panel.status=boarding?'開門接應':approaching?'救援月台':s.trainRescue?'東站・已接應 2 人':'東站';
    panel.distance=boarding?0:Math.max(0,Math.round((approaching?stop:end)-t.x));
    panel.instruction=cue;
    G.hud.prompt=cue;
    G.hud.obj=null;
    return false;
  }
  function tick(G,dt){
    const {pos:p}=G.player,s=G.journeyState;
    group.visible=p.y<0&&p.z<z1&&p.z>z0&&p.x>x0&&p.x<x1||
      p.y<4&&p.z< -49&&p.z> -89&&p.x> -71&&p.x< -33;
    if(!group.visible)return;
    prepare(G);
    if(feeders.visible!==live(s))supply(s);
    if(s.railExit&&open<1)setGate(Math.min(1,open+dt*1.3));
    passengers.visible=!!boarding||(!s.trainRescue&&Math.abs(p.x-stop)<48);
    if(passengers.visible&&(lastUpdate+=dt)>=1/24){
      // 進站時先往門口排隊，視角向右轉可看見兩人實際進車。讀檔時兩人已在車上。
      const step=Math.min(.083,lastUpdate);
      if(boarding)boarding+=step;
      let seated=0;
      for(let i=0;i<crew.length;i++){
        const a=crew[i],q=a.pos;
        if(boarding){
          const dx=p.x-.28-q.x,dz=track-q.z;
          const distance=Math.hypot(dx,dz),speed=boarding>i*.35?Math.min(3.75,distance/step):0;
          a.root.visible=distance>1.1;
          if(!a.root.visible){seated++;continue;}
          a.vel.set(dx,0,dz).multiplyScalar(speed/distance);
          q.addScaledVector(a.vel,step);a.mode='run';
        }else{
          a.root.visible=true;a.vel.setScalar(0);a.mode='patrol';
        }
        a.yaw=a.aimYaw=Math.atan2(p.x-.28-q.x,track-q.z);
        a.nod=.21*Math.sin(G.t*4);a.update(step);
      }
      if(boarding&&seated===crew.length){boarding=0;G.audio.door(p);}
      lastUpdate=0;
    }
  }
  return {act,tick,drive,operate,reset,hide(G){group.visible=false;if(G?.journeyState.train&&!G.journeyState.train.docked)G.player.frozen=false;}};
}

// 手繪站牌共用一張小圖集，字形交給瀏覽器的日文字型處理。
function signs(root,stations){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=1024;
  const c=canvas.getContext('2d'),points=[],uv=[];
  c.textBaseline='middle';
  stations.forEach(([text,x,z,h,angle,color],i)=>{
    const v=i*64;
    c.fillStyle='#101e28';c.fillRect(0,v,512,64);
    c.fillStyle=color||'#49d7c6';c.fillRect(4,v+4,7,56);
    c.font='bold 36px "Hiragino Sans","Yu Gothic",sans-serif';c.fillStyle='#f6fcff';c.fillText(text,26,v+33,475);
    const l=Math.cos(angle)*2,r=-Math.sin(angle)*2;
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      points.push(x+l*(2*a-1),y+h+(b-.5)*.5,z+r*(2*a-1));uv.push(a,1-(v+62-b*60)/1024);
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  const text=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex}));
  root.add(text);
}

function stationModel(group,cab,mats,solid,panels){
  const b=new Builder(mats,solid),base={ground:y};
  const ink=[.045,.071,.091],green=[.19,2.7,1.33],gold=[1.6,.87,.09],ice=[1.33,2.16,2.68];
  const wall=(a,d,c,e,h=5.28)=>b.block('concrete',a,d,y,y+h,c,e,base);
  const box=(B,k,x,h,z,w,a,l,tint,skip='')=>B.deco(k,x-w/2,x+w/2,h-a/2,h+a/2,z-l/2,z+l/2,{tint,skip,ground:B===b?y:0});
  const paint=(...args)=>box(b,'painted',...args);
  const light=(...args)=>box(b,'lamp',...args);
  const line=(x,z,w,l,tint=gold)=>box(b,'painted',x,y+.012,z,w,.01,l,tint,'ny px nx pz nz');
  const bake=(B,parent)=>{for(const m of B.build(parent))m.castShadow=false;};
  const part=(parent,x,h,z,draw)=>{
    const g=new THREE.Group(),B=new Builder(mats,solid);
    draw((...a)=>box(B,'painted',...a),(...a)=>box(B,'lamp',...a));
    bake(B,g);g.position.set(x,h,z);parent.add(g);return g;
  };
  b.deco('tile',x0,x1,y-.06,y,z0,z1,{...base,skip:'ny px nx pz nz'});
  for(const p of panels)b.deco('concrete',p.x0,p.x1,p.y0,-.30,p.z0,p.z1,{...base,skip:'py px nx pz nz'});
  for(const x of [x0,x1])wall(x-.28,x+.28,z0,z1);
  for(const z of [z0,z1])wall(x0,x1,z-.28,z+.28);
  // 兩個獨立的地面開口。牆腳和擋板收住樓梯下方，防止從側面鑽進斜坡。
  for(const [x,a,d] of stairs){
    for(let i=0;i<30;i++) {
      const z=a+(d-a)*i/30,h=y-y*(i+1)/30;
      b.deco('concrete',x-1.15,x+1.15,h-.19,h,z,z+(d-a)/30,base);
      paint(x,h+.005,z+.022,2.24,.01,.044,i%5?ivory:gold);
      for(const side of [-1,1]){
        const u=x+side*1.18;
        paint(u,h/2+.46,z+.16,.12,.96-h,.342,blue);
        if(!(i%4))light(u-side*.08,h+.32,z+.14,.05,.086,.22,lamp);
      }
    }
    for(const side of [-1,1])paint(x+side*1.18,.98,(a+d)/2,.13,.07,d-a,ivory);
  }
  // 站廳、剪票口及兩座月台之間為實牆，中途沒有橫越軌道的捷徑。
  wall(-115,-59,-65,-64.6);wall(-55,-53,-65,-64.6);
  wall(-102,-53,-77,-76.4);
  wall(-99,-53,-93,-77);wall(-53,-52,-97.7,-58);
  wall(-46,86,-77,-76.5);
  wall(-40,-26,-83,-82.4);wall(-26,-25.8,-98,-92);wall(-26,-25.8,-86,-77);
  wall(-25.8,70,-96,-95.4);wall(79,86,-96,-95.4);
  wall(-115,-104,-98.6,-98.3);wall(-100,-26,-98.6,-98.3);
  wall(-10,71,-98.6,-98.3);wall(75,86,-98.6,-98.3);
  for(const x of [-102,73]){
    for(const side of [-1,1]){
      wall(x+side*2-.12,x+side*2+.12,-103,-98.5,1.4);
      light(x+side*1.92,y+1.38,-100.7,.085,.07,4.25,green);
    }
    wall(x-2,x+2,-103.2,-103,1.6);
  }
  for(const [a,d,z] of [[-98,-54,-76.25],[-97,-59,-65.2],[-46,85,-77.16],[-25,69,-95.2],[-99,-25,-98.71],[-11,69,-98.71]]){
    for(const h of [.17,1.4,3.3])paint((a+d)*.5,y+h,z,d-a,h===1.4?.27:.14,.11,h===1.4?lamp:blue);
  }
  const pillar=(x,z)=>{
    b.block('concrete',x-.39,x+.39,y,y+5.27,z-.39,z+.39,base);
    for(const [h,w,a,tint]of [[.24,.9,.48,blue],[1.61,.8,.23,lamp],[4.65,1.1,.9,ink],[4.14,.92,.13,ivory]])
      paint(x,y+h,z,w,a,w,tint);
    light(x,y+2.4,z,.806,.083,.81,ice);
  };
  for(let x=-95;x< -55;x+=8)pillar(x,-74.9);
  for(let x=-42;x<84;x+=10)if(x!==-22)pillar(x,-80);
  for(let x=-19;x<65;x+=10)pillar(x,-92.6);
  for(const [x,z]of [[-102,-81],[-102,-88],[-112,-94],[80,-90],[69,-87]])pillar(x,z);
  for(const [a,d,z]of [[-105,-55,-70],[-44,80,-82],[-42,66,-90],[-110,80,-101]]){
    for(const offset of [-1,1]){
      paint((a+d)/2,y+4.72,z+offset*1.32,d-a,.22,.18,ink);
      paint((a+d)/2,y+4.54,z+offset*1.32,d-a,.08,.21,blue);
    }
    for(let x=a;x<d-3;x+=7.5){
      paint(x,y+4.32,z,.25,.36,6.4,ink);
      paint(x,y+4.05,z,3,.19,.44,blue);
      light(x,y+3.94,z,2.85,.045,.28,z===track?amber:ice);
    }
  }
  // 黃色導盲磚和列車里程燈。遠景只需一層頂面。
  for(const [a,d,z]of [[-104,-57,-71.7],[-43,75,-90.7],[36,76,-83.7],[-109,-100,-97]]){
    for(const offset of [-.095,0,.095])line((a+d)/2,z+offset,d-a,.069);
    for(let x=a;x<d;x+=3.6)line(x,z,.12,.41);
  }
  line(-106,-86,.32,22);line(74,-89,.3,14);
  for(const x of [-94,-82,-69,-61,41,60,68]){
    const z=x<0?-66.2:-78.1;
    b.block('metal',x-1.6,x+1.6,y,y+.5,z-.36,z+.36,base);
    for(let i=-1;i<=1;i++){
      paint(x+i,y+.53,z,.94,.1,.71,blue);
      paint(x+i,y+.86,z+.28,.94,.62,.12,blue);
    }
  }
  for(let i=0;i<5;i++){
    const x=-93+i*1.2;
    b.block('metal',x-.54,x+.54,y,y+2.5,-76.4,-75.68,base);
    paint(x,y+1.2,-75.63,1,1.9,.11,blue);
    light(x,y+1.63,-75.55,.72,.42,.08,ice);
    paint(x,y+.96,-75.52,.57,.16,.14,ink);
    light(x+.33,y+1.13,-75.5,.07,.05,.15,green);
  }
  // 軌道、隧道管線、接人月台的制動預告線。
  paint(-14,y-.021,track,200,.053,5.4,ink);
  for(const side of [-1,1]){
    const z=track+side*.8;
    paint(-14,y+.062,z,200,.07,.12,ivory);
    for(let i=0;i<3;i++)paint(-14,y+.91+i*.26,track-3.1-side*.09,200,.12,.13,i===1?amber:blue);
  }
  for(let x=-112;x<84;x+=1.2)paint(x,y+.028,track,.23,.027,2.54,blue,'ny px nx pz nz');
  wall(-114,85,-105,-104.62);
  for(let x=-109;x<=83;x+=4){
    paint(x,y+2.24,-104.25,.21,4.48,.25,ink);
    light(x,y+1.16,-104,.14,.1,.38,x>=-25&&x<=-11?green:ice);
    light(x,y+.42,-98.96,.25,.18,.18,x>=-25&&x<=-11?green:amber);
  }
  for(let x=-32;x<=-28;x+=.6)line(x,-96,.3,3.2);
  for(let x=-25;x< -11;x+=1.2)line(x,-98.15,.94,.38);
  for(const x of [-24,-18,-12]){
    paint(x,y+1.49,-96.3,.16,3,.16,blue);
    paint(x,y+3.1,-96.55,5.97,.2,2.4,ink);
    light(x,y+2.98,-97.5,5.8,.08,.12,ice);
  }
  for(const x of [-30,-24,-12,66]){
    for(const side of [-1,1]){
      const z=track+side*2.42;
      paint(x,y+2,z,.27,4.1,.27,ink);
      light(x-.16,y+2,z,.09,3.01,.19,x===-30?[1.8,.71,.052]:[.063,.97,.42]);
    }
    light(x,y+3.85,track,.21,.1,4.84,x===-30?[4,1.71,.13]:green);
  }
  // 停電車廂前後各有一扇敞開的門，兩列座椅之間留出中間走道。
  const carZ=-86;
  b.block('metal',2,32,y+2.9,y+3.22,carZ-1.66,carZ+1.66,base);
  paint(17,y+.015,carZ,30,.027,3.2,ink);
  for(const x of [2,32]){
    b.block('metal',x-.09,x+.09,y,y+3,carZ-1.61,carZ+1.61,base);
    paint(x,y+1.74,carZ,.21,.83,2,ink);
    light(x,y+2.47,carZ,.22,.16,1.04,amber);
  }
  for(const side of [-1,1]){
    const z=carZ+side*1.56;
    for(const [a,d]of (side<0?[[5.6,32]]:[[2,28],[31,32]])){
      b.block('metal',a,d,y,y+2.9,z-.074,z+.074,base);
      paint((a+d)/2,y+.79,z,d-a,.21,.16,lamp);
      paint((a+d)/2,y+2.66,z,d-a,.08,.16,gold);
      for(let x=a+1.45;x<d-1.05;x+=2.63){
        paint(x,y+1.85,z,2.31,1.25,.19,blue);
        paint(x,y+1.85,z,2.13,1.08,.2,ink);
        paint(x,y+1.85,z,.046,1.1,.22,ivory);
        const seat=carZ+side*1.15;
        b.block('painted',x-1.09,x+1.09,y,y+.48,seat-.32,seat+.32,{...base,tint:blue});
        paint(x,y+.77,seat+side*.24,2.21,.63,.16,lamp);
        paint(x,y+.5,seat,2.2,.12,.56,lamp);
        paint(x+1.11,y+1.42,seat,.04,2.84,.04,ivory);
      }
    }
    for(let x=4;x<32;x+=3){
      light(x,y+2.88,carZ+side*.7,2.51,.08,.17,x%2?ice:amber);
      paint(x,y+2.49,carZ+side*.59,.04,.78,.04,ivory);
      paint(x,y+2.1,carZ+side*.59,.21,.033,.036,ivory);
    }
    line(side<0?4:29.5,z,2.93,.13);
  }
  // 落下的梁和傾倒的隔板封住旁路，殘片不增加碰撞查詢。
  for(const [x,z,w,d] of [[18,-81,3,7.6],[18,-91.5,2.7,7.65],[-99,-67.8,2,4.6],[-22,-93,5,3.6]]){
    b.block('concrete',x-w/2,x+w/2,y,y+2.24,z-d/2,z+d/2,base);
    for(let i=0;i<10;i++){
      const g=new THREE.BoxGeometry(w*(1-i*.064),.49,d*.7);
      g.rotateX(Math.sin(i)*.34);g.rotateZ(Math.cos(i)*.4);
      b.mesh(i%3?'concrete':'rust',g,x+Math.sin(i*3)*.72,y+1+i*.3,z+Math.cos(i)*.42,i*.45,{shade:1});
      g.dispose();
    }
  }
  const gate=part(group,0,y,0,(face,l)=>{
    for(let i=0;i<17;i++)face(-25.9,.1+i*.202,-89,.24,.196,6,blue);
    face(-25.9,.27,-89,.29,.28,6,gold);
    l(-25.9,2.37,-89,.28,.082,1.8,green);
  });
  b.block('metal',-26.24,-25.64,y+3.5,-.32,-92,-86,base);
  const slab=solid.add({x0:-26,x1:-25.8,y0:y,y1:y+3.45,z0:-92,z1:-86,mat:'metal'});
  // 車站配電列。三組母線各自連到控制箱，開通後，地面的導引線延伸至駕駛門。
  for(let i=0;i<3;i++){
    const z=-88.04-i*.66;
    b.block('metal',-110.71,-109.91,y,y+2.1,z-.319,z+.319,base);
    paint(-109.88,y+1.32,z,.053,1.18,.54,ink);
    paint(-109.84,y+1.69,z,.052,.23,.39,ivory);
    paint(-109.8,y+1.69,z-.055,.059,.14,.025,ink);
    for(let j=0;j<5;j++)paint(-109.87,y+.23+j*.062,z,.085,.036,.43,ink);
    for(let j=0;j<3;j++)paint(-109.84,y+.89+j*.11,z,.064,.056,.38,blue);
    paint(-110.3,y+2.95,z,.1,1.72,.09,ivory);
    paint(-110.17,y+3.82-.13*i,z,.35,.087,.09,gold);
    paint(-109.8,y+3.1,z,.099,1.43,.12,ink);
  }
  paint(-110.3,y+3.95,-89,.49,.34,5.47,ink);
  const feeders=part(group,0,y,0,(_,l)=>{
    for(let i=0;i<3;i++){
      const z=-88.04-i*.66;
      l(-109.8,1.425,z,.059,.089,.39,green);
      l(-109.8,1.01,z,.059,.047,.34,amber);
      l(-109.73,3.1,z,.048,1.31,.077,[.34,.71,.83]);
    }
    for(let i=0;i<13;i++)l(-106.34,.018,-87-i*.8,.107,.008,.53,green);
    for(let i=0;i<6;i++)l(-106.34+i*.8,.018,-97.4,.53,.008,.107,green);
    for(let i=0;i<3;i++)l(-102,.018,-97.97-i*.42,.094,.008,.32,green);
  });
  const controls={};
  for(const [key,x,z] of [['railSupply',-110.3,-87],['railExit',-23,-90.3]]){
    const t=key==='railSupply'?Math.PI/2:0;
    b.block('metal',x-.44,x+.44,y,y+2.13,z-.44,z+.44,base);
    const panel=part(group,x,y+1.25,z,(face,l)=>{
      face(0,.02,.45,.78,1.39,.12,blue);
      face(0,0,.53,.42,.61,.08,ink);
      l(0,.5,.53,.57,.12,.07,green);
      for(const dx of [-.27,.27])face(dx,-.04,.555,.037,.76,.09,gold);
    });
    panel.rotation.y=t;
    controls[key]=part(panel,0,0,.56,face=>{
      face(0,0,.15,.089,.095,.32,ivory);
      face(0,0,.33,.38,.1,.11,amber);
    });
  }
  // 可行駛的保線車。窗框與煞車桿在駕駛視野的邊緣，正前方可看見軌道。
  part(cab,0,0,0,(face,l)=>{
    face(-.57,.045,0,4.4,.11,3.12,ink);
    face(-.57,2.74,0,4.49,.24,3.16,blue);
    face(-2.63,1.32,0,.17,2.66,3,blue);
    face(1.42,.41,0,.29,.82,3.02,amber);
    face(1.19,.82,0,.62,.19,2.92,blue);
    face(1.08,.95,0,.37,.21,1.55,ink);
    for(const side of [-1,1]){
      face(1.39,1.72,side*1.36,.18,1.98,.18,blue);
      face(1.24,1.75,side*1.245,.065,1.89,.062,ivory);
      face(-1.83,1.33,side*1.456,1.58,2.66,.18,amber);
      face(-1.83,1.66,side*1.46,1.33,1.18,.2,ink);
      face(.97,1.32,side*1.46,.82,2.64,.18,amber);
      face(.97,1.62,side*1.46,.63,1.22,.19,ink);
      face(-.19,2.43,side*1.45,1.69,.4,.17,blue);
      l(.95,1.68,side*1.57,.17,.84,.04,green);
      l(-.7,2.61,side*.83,2.89,.06,.126,ice);
      l(1.59,.56,side*1.08,.09,.32,.37,ice);
    }
    face(-.23,1.18,-1.45,1.9,2.3,.16,blue);
    for(let i=0;i<11;i++){
      face(.875,.98,i*.126-.63,.06,.116,.104,blue);
      l(.836,.98,i*.126-.63,.024,.056,.045,i<6?[.11,.42,.33]:amber);
    }
  });
  const throttleHandle=part(cab,.79,.84,.59,face=>{
    face(0,.155,0,.042,.33,.042,ivory);
    face(0,.32,0,.098,.11,.27,amber);
  });
  const indicator=part(cab,0,0,0,(_,l)=>{
    l(.88,1.069,0,.04,.012,.85,[.16,.49,.35]);
    l(-.21,2.21,1.58,1.58,.08,.04,green);
  });
  const door=part(cab,-2.3,0,0,face=>{
    face(2.04,1.13,1.45,1.67,2.24,.12,blue);
    face(2.04,1.63,1.45,1.33,.94,.15,ink);
    face(2.04,.67,1.45,1.66,.14,.163,amber);
  });
  const R=Math.PI/2;
  const stations=[
    ['← 西改札口　　のりば',-60,-76.12,2.88,0],['券売機　　きっぷ',-91,-75.52,3.06,0],
    ['保線区　　関係者以外立入禁止',-109.61,-87,2.83,R,'#f39a4b'],
    ['１　救援列車　　東口方面',-102,-98.27,3.27,0],
    ['停止位置　　救援ホーム',-18,-96.94,2.52,Math.PI,'#ffac24'],
    ['避難所　　東口へ →',74,-77.35,2.87,Math.PI],
    ['東改札口　　非常出口',34,-83,3.25,R],
    ['← 避難経路　　車内通行可',29.5,-84.27,2.74,0],
    ['非常用シャッター',-25.45,-89,3.87,R,'#f39a4b'],
    ['東口　　地上へ ↑',-48.4,-79,3.43,Math.PI],
  ];
  for(const [,x,z,h,t]of stations){
    const dx=Math.abs(Math.cos(t)),dz=Math.abs(Math.sin(t));
    paint(x-.06*Math.sin(t),y+h,z-.06*Math.cos(t),4.08*dx+.089,.57,4.08*dz+.089,ink);
    for(const sign of [-1,1])paint(x+sign*dx*1.68,y+2.64+h*.5,z+sign*dz*1.68,.038,5.28-h,.038,ink);
  }
  signs(group,stations);
  bake(b,group);
  return {gate,slab,indicator,door,controls,throttleHandle,feeders};
}
