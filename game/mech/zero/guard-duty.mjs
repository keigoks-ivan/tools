// 接觸記憶只由親眼目擊、聲響與同伴回報延長。遠處的駐軍同樣會解除警報。
export function loseContact(guard, dt, seen, drone = false, patrol = guard.patrol) {
  if(seen || guard.state !== 'combat') { guard.lostTime=0; return false; }
  guard.lostTime=(guard.lostTime || 0)+dt;
  if(guard.lostTime < (drone ? 10 : 8+(guard.id||0)%4))return false;
  guard.state=patrol || drone ? 'patrol' : 'idle';
  guard.aware=drone ? .18 : .48;
  guard.searchT=drone ? 0 : 4.5+(guard.id||0)%3;
  guard.lostTime=guard.notSeen=0;
  if ('burst' in guard) guard.burst=0;
  // 遠方只留巡邏紀錄，不分配導航物件。
  if (!guard.pos) return true;
  guard.pushT=guard.aimT=guard.navT=guard.goalT=0;
  guard.hunt=false;guard.cover=null;guard.coverT=0;guard.path={};guard.phase='move';
  if(guard.laser){guard.laser.visible=false;guard.glint=false;}
  return true;
}

// 每一對相鄰哨兵共同使用交班時刻，只有空閒時才轉頭回應，遠處不做配對查詢。
export function watchPartner(e) {
  if(!e.s || e.dead || e.state==='combat' || e.sees || e.searchT>0 || e.aware>.15 || e.s.vel.lengthSq()>.04)return false;
  return !e.patrol || e.wait>1;
}
export function watchGesture(e, dt, distance) {
  const {s,G}=e;
  s.rest=0;s.signal=0;s.glance=0;
  if(distance>32 || !watchPartner(e))return;
  const t=G.t+e.id*3.81;
  s.rest=Math.sin(t*.87)*.64+Math.sin(t*.42)*.36;
  e.visitT=(e.visitT||0)-dt;
  if(e.visitT<=0){
    e.visitT=1.8+(e.id%5)*.13;
    e.partner=null;
    let nearest=4.5**2;
    for(const peer of G.enemies){
      if(peer===e || !watchPartner(peer))continue;
      const d=e.pos.distanceToSquared(peer.pos);
      if(d<.6 || d>nearest || Math.abs(peer.pos.y-e.pos.y)>.65)continue;
      const angle=Math.atan2(peer.pos.x-e.pos.x,peer.pos.z-e.pos.z)-s.bodyYaw;
      if(Math.cos(angle)<-.32 || !G.solid.sees(s.headPos(e.pos.clone()),peer.s.headPos(peer.pos.clone())))continue;
      e.partner=peer;nearest=d;
    }
  }
  const peer=e.partner;
  if(!peer || !G.enemies.includes(peer) || !watchPartner(peer) || e.pos.distanceToSquared(peer.pos)>23)return;
  const phase=(G.t+Math.min(e.id,peer.id)*1.78)%12.6;
  if(phase>4)return;
  const angle=Math.atan2(peer.pos.x-e.pos.x,peer.pos.z-e.pos.z)-s.bodyYaw;
  s.glance=Math.max(-1.08,Math.min(1.08,Math.atan2(Math.sin(angle),Math.cos(angle))))*Math.sin(phase*Math.PI/4);
  const cue=phase-(e.id<peer.id ? .35 : 2);
  if(cue>0&&cue<1.45)s.signal=Math.sin(Math.PI*cue/1.45)**2;
}
