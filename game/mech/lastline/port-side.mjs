// 救援、貨運和牽引線的分支共用原章節檢查點。只有完成主目標才把結果交給機甲篇。
export const RECORDS = Object.assign([-160,-171],{y:3.6,label:'抄錄夜班醫護值班表',seconds:.9});
export const BRAKE = Object.assign([66,82],{y:4.2,label:'拉開船塢止退鎖',seconds:1.1});
export const TOW_X=46, START_Z=58, BERTH_Z=103;

export function recoveryTask(def) {
  const points=[...def.points];
  points.splice(2,0,BRAKE);
  return {...def,points};
}

export function recordSupport(id) {
  try{
    const ledger=JSON.parse(localStorage.getItem('lastline.operations'))||{};
    localStorage.setItem('lastline.operations',JSON.stringify({...ledger,[id]:true}));
  }catch{}
}

export function restoreTow(state,done) {
  // 舊檢查點在解除牽引後已停妥。尚未啟動的關卡從南側吊車開始。
  if(!Number.isFinite(state.towZ)||state.towZ<START_Z||state.towZ>BERTH_Z)
    state.towZ=!done.has('G1')?START_Z:BERTH_Z;
  if(!Number.isFinite(state.towX)||state.towX<40||state.towX>TOW_X)
    state.towX=done.has('G1')&&!state.aground?40:TOW_X;
  if(!done.has('G1'))state.towX=TOW_X;
  if(done.has('G4B')||done.has('G2')){state.towZ=BERTH_Z;state.towX=40;}
}

// 右側踏板和滑車同速，實際站上踏板一段路才接通絞車手動煞車。
// 若錯過北端止退鎖，改走東側高架檢修廊，不回溯關卡或結束遊戲。
export function towStep(dt,G,done) {
  const p=G.player.pos,s=G.journeyState;
  const beforeZ=s.towZ,beforeX=s.towX;
  const onDeck=G.player.grounded&&!G.ground.occupied&&Math.abs(p.y-.37)<.09&&
    Math.abs(p.z-beforeZ)<3.33&&p.x>beforeX-8.4&&p.x<beforeX+6.21;
  const aboard=onDeck&&Math.abs(p.z-beforeZ)<3.13&&p.x<beforeX-5.95;
  if(done.has('F3')&&!done.has('G1')&&!s.braked&&!s.aground){
    const alive=id=>G.map.targets[id]?.obj?.alive!==false;
    const lines=Number(alive('tow1'))+Number(alive('tow2'));
    const speed=lines===2?2.32:lines===1?1.24:0;
    s.towZ=Math.min(BERTH_Z,beforeZ+dt*speed);
    if(aboard&&!G.scout.active){
      s.ride=(s.ride||0)+s.towZ-beforeZ;
      if(s.ride>=6){
        s.braked=true;G.audio.door(p);G.saveJourney();
        G.hud.note('隼的授權已接管絞車．打掉兩側電源，保住備用絞盤','#91f4db');
      }
    }else s.ride=0;
    if(!s.braked&&s.towZ===BERTH_Z){
      s.aground=true;
      G.hud.say('楠','卡進止退鎖了！先斷拖吊電源，再從東側橙梯上去解鎖。',4,true);
      G.hud.note('船塢已扣鎖．東側檢修廊開放','#ffbd76');
    }
  }else if(done.has('G1')&&(!s.aground||s.unlocked||done.has('G3'))){
    if(beforeZ<BERTH_Z)s.towZ=Math.min(BERTH_Z,beforeZ+dt*3.5);
    else s.towX=Math.max(40,beforeX-dt*1.85);
  }
  if(onDeck){p.z+=s.towZ-beforeZ;p.x+=s.towX-beforeX;}
  G.hero.root.position.set(s.towX,.37,s.towZ);
}
