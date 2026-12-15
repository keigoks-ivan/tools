import { distance, point } from './director.js';

// Locations follow each district's streets. Hold time is cumulative, so
// leaving the circle to dodge or finish a commander never resets it.
export const routes={
  market:[
    ['護住驛車',3,18,'hold',100],
    ['追奪冊使',-3,18,'hunt',1]
  ],
  zhuque:[
    ['追截焚冊使',46,-12,'hunt',5],
    ['守住東側車隊',44,21,'hold',30],
    ['破御道伏兵',-16,8,'break',54]
  ],
  pingkang:[
    ['守住琴臺',-6,-4,'hold',25],
    ['辨破狐將',6,3,'hunt',4],
    ['破除簾後狐影',0,9,'break',34],
    ['護住家書',-6,3,'hold',20]
  ],
  qujiang:[
    ['奪回船槳',16,9,'hunt',4],
    ['柳岸拒潮',1,6,'hold',30],
    ['清剿水鬼',-14,9,'break',46],
    ['守住舊令',-4,5,'hold',24]
  ],
  daming:[
    ['截擊西翼鬼將',-38,17,'hunt',5],
    ['守住東翼',34,-4,'hold',34],
    ['護送軍令過街',0,10,'break',52],
    ['破門前督軍',13,-20,'hunt',4]
  ],
  hanyuan:[
    ['奪回殘旗',4,41,'hunt',5],
    ['守住龍尾道',-44,-18,'hold',35],
    ['解救西側亡軍',-42,20,'break',60],
    ['斬斷點名咒',0,-21,'hunt',6],
    ['護住全軍名冊',30,-22,'hold',28]
  ]
};

export function operation(battle,index=battle.orderIndex){
  const row=battle.orders[index];
  if(!row)return null;
  const [label,x,z,kind,goal]=row;
  return {...battle.near(x,z),label,kind,goal,progress:0,radius:battle.area.id==='pingkang'?3.3:5,
    next:0,wave:0};
}

export function advance(b,at){
  if(b.support==='hold'&&b.time>=b.recover){
    b.hero.hp=Math.min(b.hero.maxHp,b.hero.hp+8);
    b.recover=b.time+8;
  }
  let m=b.mission;
  if(!m)return;
  if(m.kind==='escort'){
    b.escort(m,at);
    if(m.progress<m.goal)return;
  }
  if(b.alternate&&distance(at,b.alternate)<distance(at,m)){
    [b.currentOrder,b.alternate]=[b.alternate,m];
    [b.orders[0],b.orders[1]]=[b.orders[1],b.orders[0]];
    m=b.currentOrder;
  }
  const inside=distance(at,m)<=m.radius&&Math.abs(at.y-b.world.floor(m.x,m.z))<1.8;
  if(!m.active){
    if(!inside)return;
    b.alternate=null;
    m.active=true;
    m.firstKill=b.kills;
    b.message(m.label+'　'+({hunt:'擊破金印妖將',hold:'守住青圈',break:'擊退妖潮'})[m.kind]);
  }
  m.inside=inside;
  if(m.kind==='hold'&&inside)m.progress+=b.stepDt;
  if(m.kind==='break')m.progress=b.kills-m.firstKill;
  if(m.kind==='hunt'&&m.captain?.hp===0){
    m.progress++;
    m.captain=null;
  }
  if(m.progress>=m.goal){
    b.hero.hp=Math.min(b.hero.maxHp,b.hero.hp+18);
    b.hero.energy=Math.min(100,b.hero.energy+35);
    b.orderIndex++;
    if(b.orderIndex===1){
      b.support=m.kind;
      b.recover=b.time+8;
    }
    b.currentOrder=operation(b);
    b._emit('save',{});
    b.patrol=b.time+12;
    b.message(b.orderIndex===1?(b.support==='hunt'?'斬將得勢　攻擊 +15':'軍醫隨行　每八秒回復生命'):'軍令完成　'+(b.mission?.label||'進軍王旗'));
    b._emit('aid',{target:{...m,y:b.world.floor(m.x,m.z)}});
    return;
  }
  if(!inside&&m.kind==='hold'||m.captain||b.time<m.next)return;
  const size=m.kind==='hold'?9:m.kind==='hunt'?10:14;
  if(b.enemies.length>Math.min(b.limit-size,18))return;
  // Start outside melee range, with a clear route to the player. Alternate
  // approaches so the next group cannot all fall to the previous finisher.
  const w=b.world;
  let entry=at;
  for(let i=0;i<16;i++){
    const a=b.hero.facing+2.4*m.wave+i*.785,r=(i<8?1:.6)*(m.radius+3);
    const x=at.x+Math.cos(a)*r,z=at.z+Math.sin(a)*r;
    if(x<w.bounds[0]||x>w.bounds[1]||z<w.bounds[2]||z>w.bounds[3]||!w.pass(x,z))continue;
    if(w.visible({...at,y:at.y+1},{x,z,y:w.floor(x,z)+1})){entry={x,z};break}
  }
  const start=b.enemies.length;
  b.squad(entry,size);
  m.wave++;
  m.next=b.time+(m.kind==='hold'?5:m.kind==='hunt'?2.5:3.5);
  if(m.kind==='hunt'){
    const e=b.enemies[start];
    e.hp=e.maxHp=b.area.capital?145:60+b.chapter.index*4;
    e.specialScale=.68;
    m.captain=e;
  }
}

export function assignment(b){
  const m=b.mission,n=Math.floor(m.progress)+' / '+m.goal;
  const stage=(b.orderIndex+1)+'/'+b.orders.length+'　';
  if(m.hint)return m.hint;
  if(b.alternate)return '先守可回血・先斬加攻擊';
  if(m.kind==='escort')return stage+(m.crowded?'清除周圍妖軍':m.captain?'擊破金印・駝隊受阻':(m.inside?'隨隊前進 ':'回到駝隊 ')+n+' 步');
  if(!m.active)return stage+'前往青圈';
  if(m.kind==='hold')return stage+(m.inside?'守陣 ':'返回青圈 ')+n+' 秒';
  return stage+(m.kind==='hunt'?'斬將 ':'擊破 ')+n;
}

export function destination(m){
  return m.captain?{...point(m.captain),label:m.captain.label||'金印妖將'}:m;
}