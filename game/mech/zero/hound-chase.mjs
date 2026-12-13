// 高架上追車、下匝道追人，進入貨倉可以甩開獵犬。共用巷口那一具骨架。
import * as THREE from 'three';
const clamp=THREE.MathUtils.clamp;
const up=new THREE.Vector3(0,1,0);
export function createPursuit(root,diversion) {
  const hot=new THREE.MeshBasicMaterial({color:0xff6437,depthWrite:false,blending:THREE.AdditiveBlending,transparent:true,side:THREE.DoubleSide});
  const marker=new THREE.Group();
  marker.name='獵犬・衝擊位置';root.add(marker);
  for(const [r,t]of [[3.15,.08],[.69,.045]]) {
    const m=new THREE.Mesh(new THREE.RingGeometry(r-t,r,44,1,.14,5.99).rotateX(-Math.PI/2),hot);
    marker.add(m);m.userData.noAO=true;
  }
  const goal=new THREE.Vector3(),velocity=new THREE.Vector3(),target=new THREE.Vector3(),eye=new THREE.Vector3();
  let live=false,charge=0,t=0,delay=0,hidden=0,seen=false,focus=false;
  function stop(G) {
    if(live&&G?.hound)G.hound.root.visible=false;
    marker.visible=live=false;charge=0;
  }
  stop();
  function start(G,fromRamp) {
    if(live||!G.hound)return;
    const h=G.hound.root;
    live=h.visible=true;
    const p=G.player.pos;
    h.position.set(fromRamp?11:p.x-13,fromRamp?14:9,fromRamp?Math.max(27,p.z+9):55);
    delay=fromRamp?2.6:G.journeyState.ambulance?7:2.7;
    seen=focus=false;hidden=t=charge=0;
    velocity.setScalar(0);
  }
  function update(G,dt,done) {
    if(!live)return;
    if(done.has('E')||G.player.dead){stop(G);return;}
    const h=G.hound,p=G.player.pos,pos=h.root.position;
    t+=dt;
    const yard=done.has('J2')||p.z<25,bridge=!yard&&p.x<-.3;
    const dark=yard&&G.journeyState.relayOff;
    const decoy=!yard&&(G.journeyState.ambulance&&t<5||G.journeyState.beacon&&!done.has('J4'));
    if((dark||decoy)&&charge){marker.visible=false;charge=0;delay=2.7;}
    if(bridge)goal.set(decoy?-6:clamp(p.x+G.player.vel.x*.28,-32,2),8.1,54.8);
    else if(dark)goal.set(37,20,-25);
    else if(yard)goal.set(clamp(p.x+7,16,44),p.x<14?13:4,1);
    else goal.set(9.8,11,p.z+6);
    goal.y+=.6*Math.sin(t*1.7);
    // 轉彎時先抬升，再以有限的加速度追近，折返也能重新被發現。
    if(G.journeyState.diverted==='shock'&&delay>4)goal.set(46,17,-29);
    const d=Math.hypot(goal.x-pos.x,goal.z-pos.z);
    goal.y+=clamp((d-7)*.74,0,13);
    goal.sub(pos).multiplyScalar(1.6).clampLength(0,15);
    velocity.lerp(goal,1-Math.exp(-3*dt));
    pos.addScaledVector(velocity,dt);
    const yaw=Math.atan2(p.x-pos.x,p.z-pos.z);
    h.animate(dt,{vel:velocity,grounded:false,boost:Math.min(.8,d*.037),torsoYaw:yaw,pitch:-.51,
      thrust:.58+.18*Math.sin(t*2),lookAt:G.playerEye,aim:null,lean:.06});
    eye.copy(pos);eye.y+=9.4;
    const cover=G.solid.ceilAt(p.x,p.z,p.y+1.35)<p.y+6;
    const exposed=!dark&&!decoy&&!cover&&p.y>=0&&p.distanceToSquared(pos)<46*46&&G.solid.sees(eye,G.playerEye);
    hidden=exposed?0:hidden+dt;
    if(!seen&&decoy){seen=true;G.hud.say('救護隊','我們把探照燈引開，現在過橋！',3,true);}
    if(hidden>1.4&&focus){focus=false;G.hud.note('已脫離獵犬視線','#94ecc2');}
    if(charge>0) {
      // 標記後不再追隨玩家，警示圈外與有頂棚的空間安全。
      charge+=dt;marker.rotation.y-=dt*2.9;
      marker.children[1].scale.setScalar(Math.min(4.5,1+2.3*charge));
      hot.opacity=.7+.28*Math.sin(16*charge);
      if(charge<1.55)return;
      marker.visible=false;charge=0;delay=3.8;
      G.fx.beam(eye,target);G.fx.explode(target,.82);G.audio.explosion(target,.65);
      diversion?.hit(G,target);
      if(G.journeyState.diverted==='shock')delay=14;
      const r=target.distanceTo(p);
      if(!cover&&r<3.15)G.hurtPlayer(24*(1-r/3.15),pos);
      if(r<14)G.shake(.4*(1-r/14));
      return;
    }
    delay=Math.max(0,delay-dt);
    if(delay||!exposed||!G.player.grounded)return;
    target.copy(p).addScaledVector(up,.085);
    marker.position.copy(target);marker.visible=true;charge=.001;
    G.fx.flash(eye,0xff7339,140,17,.18);
    if(!focus)G.hud.note('獵犬鎖定地面・離開紅圈或進入掩體','#ff9c69');
    focus=true;
  }
  return {start,stop,update,get active(){return live;}};
}
