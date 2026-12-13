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

// 每次只約一名相鄰哨兵，走到交班的位置才開始對話。兩人共用這次交班的時鐘。
const talk = [
  ['幾點換班？','不知道。上一班到現在還沒回來。'],
  ['你聽，地下好像有發電機。','這座城還有人沒走。'],
  ['你那邊收得到指揮所嗎？','只有雜音。我再試一次。'],
  ['還記得路口那家店嗎？','記得。老闆每天五點就開門。'],
];
const city = {
  B2:['修車行都停電了，門怎麼開？','手輪還在。從裡面就能開。'],
  D0:['商場那一排也封了嗎？','沒有。那裡接的是另一條電。'],
  I0:['這間病房剛才不是空的嗎？','床單是熱的。人一定還在附近。'],
  F2:['升降台還能用嗎？','有人把備用的保險絲拆了。'],
};
const port = {
  B2:['二樓那疊交班表處理了嗎？','還沒。都留在檔案室裡。'],
  C:['醫療車上怎麼還有人？','我只知道名單上沒有他們。'],
  D0:['你簽過今天這批貨嗎？','這張單子上的簽名不是我的。'],
  F:['拖吊班的人呢？','往船塢去了。那台機體還沒斷電。'],
};
function canPause(e) {
  if(!e.s || e.dead || e.riding || e.state==='combat' || e.sees || e.searchT>0 || e.aware>.1 || e.stagger>0)return false;
  if(e.s.vel.lengthSq()>.12)return false;
  const wp=e.patrol?.[e.pi];
  return !wp || e.wait>.8 && Math.hypot(wp[0]-e.pos.x,wp[1]-e.pos.z)<.6;
}
function release(e) {
  const other=e.partner;
  if(other && other.partner===e){other.partner=null; other.duty=null; other.nextDuty=e.G.t+4+other.id%4;}
  e.partner=null;e.duty=null;e.nextDuty=e.G.t+3.7+e.id%5;
}
function approachClear(e,mate) {
  const S=e.G.solid;
  if(!S.sees(e.s.headPos(e.pos.clone()),mate.s.headPos(mate.pos.clone())))return false;
  const p=e.pos.clone(),L=e.pos.distanceTo(mate.pos);
  for(let d=.4;d<L-1.5;d+=.4){
    p.lerpVectors(e.pos,mate.pos,d/L);
    if(Math.abs(S.floorAt(p.x,p.z,p.y+.45)-p.y)>.25||S.pushOut(p,.38,p.y,p.y+1.7,.4))return false;
  }
  return true;
}
function assign(e,distance) {
  const {G}=e;
  const round=e.dutyRound=(e.dutyRound||0)+1;
  let mate=null,nearest=7.5;
  if(distance<=18 && (round%2||!e.metPeer))for(const peer of G.enemies){
    if(peer===e || peer.duty || !canPause(peer) || peer.nextDuty>G.t+1.2 || Math.abs(peer.pos.y-e.pos.y)>.4)continue;
    const distance=e.pos.distanceTo(peer.pos);
    if(distance<.95||distance>=nearest||distance>2.9&&e.post&&peer.post)continue;
    if(!approachClear(e,peer))continue;
    mate=peer;nearest=distance;
  }
  if(mate){
    const walker=e.post?mate:e;
    const text=(G.ground?.campaign==='lastline'?port:city)[e.resident?.E.id];
    const line=!e.metPeer&&text?text:talk[(round+e.id+mate.id)%talk.length];
    const d={kind:'talk',walker,host:e,start:G.t,met:null,line,said:0,check:.4};
    e.partner=mate;mate.partner=e;
    e.duty=mate.duty=d;
    mate.dutyRound=(mate.dutyRound||0)+1;
  }else{
    const kind=['rest','look','listen'][(e.id+round)%3];
    e.duty={kind,start:G.t,span:(kind==='rest'?4.6:2.8)+e.id%3*.52};
  }
}
function speak(d,part,speaker) {
  const {G}=speaker,h=G.hud;
  const at=G.scout?.active?G.scout.pos:G.playerEye;
  if(!h?.note||!at||h.sub||h.subQ?.length||h.notes?.length>=2||G.player.dead)return;
  if(part===0 && G.t<G.nextExchange || part===1 && d.said!==1)return;
  if(at.distanceToSquared(speaker.pos)>18**2||!G.solid.sees(at,speaker.s.headPos(speaker.pos.clone())))return;
  if(part===0)G.nextExchange=G.t+16;
  // 使用短訊息，不插到任務字幕的佇列裡。只在當下仍然聽得到時回覆。
  h.note((part?'同伴　':'巡邏兵　')+d.line[part],'#ffdbac');d.said++;
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const pulse=t=>Math.sin(clamp(t,0,1)*Math.PI)**2;
export function watchGesture(e,dt,distance) {
  const {s,G}=e;
  s.rest=s.signal=s.glance=s.nod=s.listen=0;
  if(distance>35||e.dead||e.riding||e.sees||e.state==='combat'||e.searchT>0||e.aware>.1||e.stagger>0){
    if(e.duty)release(e);
    return null;
  }
  if(!e.duty && canPause(e)){
    e.nextDuty??=G.t+.25+(e.id%5)*.13;
    if(G.t>=e.nextDuty)assign(e,distance);
  }
  const d=e.duty;
  if(!d)return null;
  const t=G.t-d.start;
  if(d.kind!=='talk'){
    if(t>d.span){release(e);return null;}
    const w=pulse(t/d.span);
    s.rest=(e.id%2?1:-1)*w;
    if(d.kind==='look'){
      s.glance=.88*Math.sin(t*2.5)*Math.min(1,w*3);
      s.nod=-.38*w;
    }else if(d.kind==='listen'){
      s.listen=Math.min(1,w*2);
      s.nod=.5*w;
    }else s.nod=.68*w;
    d.crouch=d.kind==='rest'?Math.min(1,w*2.2)*.84:0;
    return d;
  }
  const peer=e.partner;
  if(!peer || peer.dead || peer.duty!==d || !G.enemies.includes(peer) ||
     peer.state==='combat'||peer.searchT>0||peer.aware>.1||peer.sees||peer.riding||
     t>10||e.pos.distanceToSquared(peer.pos)>8**2){
    release(e);return null;
  }
  if(d.host===e && (d.check-=dt)<=0){
    d.check=.4;
    if(!G.solid.sees(s.headPos(e.pos.clone()),peer.s.headPos(peer.pos.clone()))){release(e);return null;}
  }
  const gap=e.pos.distanceTo(peer.pos);
  if(d.met===null && gap<2.6){d.met=G.t;e.metPeer=peer.metPeer=true;}
  if(d.met===null)return d;
  const u=G.t-d.met;
  if(u>5.5){release(e);return null;}
  const host=d.host===e;
  const cue=u-(host?.55:2.95);
  s.signal=pulse(cue/1.45);
  s.nod=.7*pulse((u-(host?3.36:1.15))/.63);
  s.rest=(host?1:-1)*pulse(u/5.5);
  if(cue>=0 && cue<.7 && d.said===(host?0:1))speak(d,d.said,e);
  return d;
}
