// The hero's musou, staged in three beats. The field is gathered and hung in
// the air, the hero draws breath, and one last blow settles everything at once.
const {PI,cos,sin,min,max,atan2,hypot,ceil,floor}=Math,tau=PI*2;

// Game seconds. `hold` is the breath before the blow. The intro and the breath
// run slow, so the real length is a little over three seconds.
function act({duration,hold,impact,swings,damage,radius,finish,reach,style,steer=0}){
  const profile=scale=>({duration,swingStart:swings[0],swingEnd:swings.at(-1),swings:swings.length,times:swings,hold,impact,style,steer,
    radius,swingDamage:damage,damage:damage[0],finishRadius:reach*(scale>1?1.15:1),finishDamage:finish,damageScale:scale,
    leapAt:null,sweeps:[],
    timeScale:[[0,.28],[.13,.28],[.16,1],[hold,1],[hold+.04,.5],[impact,.5],[impact,.22],[impact+.07,.22],[impact+.3,1],[duration,1]],
    freezes:[{at:0,real:.05},{at:impact,real:.12}]});
  return {standard:profile(1),true:profile(1.5)};
}
export const finales={
  violet:act({duration:2.75,hold:1.86,impact:2.2,swings:[.42,.72,1,1.26,1.5],damage:[4,4,4,4,5],radius:400,finish:34,reach:500,style:'float',steer:40}),
  azure:act({duration:2.85,hold:2,impact:2.35,swings:[.5,.98,1.46],damage:[9,12,15],radius:440,finish:27,reach:540,style:'coil'}),
  amber:act({duration:2.75,hold:1.9,impact:2.25,swings:[.36,.54,.72,.9,1.08,1.26,1.44,1.62],damage:[5,5,5,5,5,5,5,5],radius:270,finish:22,reach:500,style:'star'}),
  jade:act({duration:2.85,hold:1.98,impact:2.3,swings:[.55,.8,1.05,1.28,1.5,1.7],damage:[5,5,5,5,5,5],radius:560,finish:24,reach:580,style:'pin'})
};
export const pressLimit=10;

// Scripted figures keep their own rules. Lords stay on the ground.
const loose=e=>e.hp>0&&!e.prop&&!e.fixed&&!e.guise&&!e.hidden&&!e.ghost&&!e.intangible&&e.ai!=='external'&&e.role!=='boss';

export function begin(b){
  const t=b.attack,F=t.profile,h=b.hero;
  t.swingTimes=F.times;t.presses=0;t.extra=[];t.held=[];
  for(const e of b.enemies){
    const d=hypot(e.x-h.x,e.y-h.y);
    if(!loose(e)||d>F.finishRadius||!b.clear(e,h))continue;
    e.held=true;e.shove=null;e.rise=undefined;
    // Golden-angle seats fill the space evenly, whoever happens to stand there.
    const i=t.held.length;
    t.held.push({e,a:atan2(e.y-h.y,e.x-h.x),r:d/60,from:d/60,lift:e.lift||0,seat:(i*.7549+.31)%1,level:(i*.5698+.17)%1,goal:i*2.4,big:e.role==='elite'});
  }
  b._emit('finale',{x:h.x,y:h.y,facing:h.facing,phase:'start',hold:F.hold,impact:F.impact,duration:F.duration,reach:F.finishRadius,held:t.held.length,true:t.true});
}

// Where each captive hangs at this moment.
function carry(b,dt){
  const t=b.attack,F=t.profile,h=b.hero,now=h.actionTime,o=t.origin;
  const k=max(0,min(1,(now-F.times[0]+.1)/(F.hold-F.times[0]))),grip=k*k*(3-2*k);
  const still=now>F.hold;
  for(const c of t.held){
    const {e}=c;
    if(!e.held||e.hp<=0)continue;
    let r=c.from,lift=0,turn=0;
    if(F.style==='float'){r=1.9+3.1*c.seat;lift=.7+2.9*c.level;turn=.55}
    else if(F.style==='coil'){r=2.1+2.2*c.seat;lift=.5+3.6*c.level;turn=2.6}
    else if(F.style==='star'){r=min(c.from,1.4+3.3*c.seat);lift=.4+1.7*c.level;turn=.3}
    else{r=max(2.5,min(c.from,6.4));lift=.35+.5*c.level;turn=0}
    if(c.big)lift*=.62;
    const follow=1-Math.exp(-dt*(still?14:7.5));
    // They also spread out evenly, so no side of the sky is left empty.
    const gap=atan2(sin(c.goal+now*turn-c.a),cos(c.goal+now*turn-c.a));
    if(F.style!=='pin')c.a+=gap*min(1,dt*3.4*grip);
    c.a+=turn*grip*dt*(still?.2:1);
    c.r+=((c.from+(r-c.from)*grip)-c.r)*follow;
    c.lift+=(lift*grip-c.lift)*follow;
    const x=o.x+cos(c.a)*c.r*60,y=o.y+sin(c.a)*c.r*60;
    e.x+=(x-e.x)*follow;e.y+=(y-e.y)*follow;
    e.lift=max(.001,c.lift+.07*sin(now*5+c.level*9)*grip);e.rise=undefined;
    e.facing+=dt*(.4+2*c.seat)*grip*(still?.15:1)*(F.style==='pin'?0:1);
    const roll=F.style==='pin'?0:grip*(c.big?.35:1);
    e.tumble={x:roll*(.9*sin(c.seat*31+now*1.3)),z:roll*(1.1*sin(c.level*27+now*1.1))};
  }
}

export function release(b){
  for(const e of b.enemies)if(e.held){e.held=false;e.tumble=null;if(e.lift>0&&e.rise===undefined)e.rise=0}
}

// Called from the hero's input step. Every press adds another cut to the storm.
export function press(b){
  const t=b.attack,now=b.hero.actionTime;
  if(!t?.flurry||!t.held||t.finished||now<t.profile.times[0]||now>t.profile.impact-.04||t.presses>=pressLimit)return;
  t.presses++;
  t.extra.push(max(now,(t.extra.at(-1)||0)+.05));
}

// Nobody falls before the last blow. What a cut would have killed is owed until then.
export function withhold(b,e,power){
  const t=b.attack;
  if(!t?.flurry||!t.held||t.finished||e.prop)return power;
  const scale=e.specialScale??1,room=max(0,floor((e.hp-1)/scale));
  if(power<=room)return power;
  e.owed=(e.owed||0)+power-room;
  return room;
}

function strike(b,index,extra){
  const t=b.attack,F=t.profile,h=b.hero,from={x:h.x,y:h.y};
  const times=F.times.length;
  if(F.style==='star'){
    // Eight points visited three apart draw the star. The last step comes home.
    const n=extra?t.swingIndex-1:index,angle=t.course+n*3*tau/8,r=extra?0:3.5*60;
    if(!extra){h.x=t.origin.x+cos(angle)*r;h.y=t.origin.y+sin(angle)*r;h.facing=atan2(h.y-from.y,h.x-from.x)}
  }
  let hits=0;
  const radius=extra?F.finishRadius:F.radius,damage=extra?1:F.swingDamage[index];
  for(const e of b.enemies){
    if(e.action==='dead'||hypot(h.x-e.x,h.y-e.y)>radius)continue;
    if(extra&&!e.held&&e.role!=='boss')continue;
    b._damageEnemy(e,damage*F.damageScale,'special',[0,0]);hits++;
  }
  b._emit('swing',{x:h.x,y:h.y,facing:h.facing,kind:'special',combo:h.combo,index,last:index===times-1&&!extra,radius:min(radius,330),flurry:true,true:t.true,hits,extra,
    ...(F.style==='star'&&!extra?{from}:null)});
}

export function advance(b,dt){
  const h=b.hero,t=b.attack,F=t.profile;
  h.actionTime+=dt;
  const now=h.actionTime,moving=hypot(b.moveInput.x,b.moveInput.y)>.1;
  t.course??=h.facing;
  if(now<F.hold&&moving&&F.style!=='star'){
    h.facing=atan2(b.moveInput.y,b.moveInput.x);
    h.x+=b.moveInput.x*F.steer*dt;h.y+=b.moveInput.y*F.steer*dt;
    t.origin={x:h.x,y:h.y};
  }
  while(t.swingIndex<F.times.length&&now>=F.times[t.swingIndex])strike(b,t.swingIndex++,false);
  while(t.extra.length&&now>=t.extra[0]&&!t.finished){t.extra.shift();strike(b,t.presses,true)}
  if(!t.drawn&&now>=F.hold){
    t.drawn=true;
    if(F.style==='star'){h.x=t.origin.x;h.y=t.origin.y;h.facing=t.course}
    b._emit('finale',{x:h.x,y:h.y,facing:h.facing,phase:'hold',impact:F.impact-F.hold});
  }
  // Two of them leave the ground for the blow.
  if(F.style==='float'||F.style==='star'){
    const up=F.style==='float'?3.1:2.5,k=max(0,min(1,(now-F.hold)/(F.impact-F.hold)));
    h.height=t.drawn&&!t.finished?up*sin(min(1,k*1.25)*PI/2)*(k>.8?1-((k-.8)/.2)**2:1):0;
  }
  if(!t.finished){
    carry(b,dt);
    if(now>=F.impact)finish(b);
  }
  // Control comes back as soon as the dust is up. A still hero plays it out.
  if(now>=F.duration||t.finished&&now>F.impact+.34&&(moving||b.inputBuffer)){
    h.action='idle';h.actionTime=0;h.height=0;b.attack=null;
    h.invulnerable=max(.35,h.invulnerable-(F.duration-now));
    b._emit('musouEnd',{x:h.x,y:h.y,true:t.true});
  }
}

function finish(b){
  const h=b.hero,t=b.attack,F=t.profile;
  t.finished=true;h.height=0;
  const power=F.finishDamage*F.damageScale*(1+.04*t.presses),before=b.kills;
  b._emit('musouFinish',{x:h.x,y:h.y,facing:h.facing,radius:F.finishRadius,damage:power,true:t.true,presses:t.presses});
  b._emit('musouFreeze',{x:h.x,y:h.y,real:F.freezes[1].real,at:F.impact,true:t.true});
  for(const e of b.enemies){
    if(e.action==='dead'||hypot(h.x-e.x,h.y-e.y)>F.finishRadius)continue;
    e.held=false;e.tumble=null;b.settling=e.owed||0;e.owed=0;
    b._damageEnemy(e,power,'special',[30,22]);
  }
  b.settling=0;
  for(const e of b.enemies)e.owed=0;
  release(b);
  b._emit('finale',{x:h.x,y:h.y,facing:h.facing,phase:'finish',kills:b.kills-before,presses:t.presses});
}
