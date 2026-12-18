import { TANG, YAN, kinds } from './war.js';

// The kinds of part a battle is put together from. battles.js says who, where and why.
const {sin,cos,PI,hypot,min,max,abs,round,floor}=Math;
export const all=['yue','chuan','hong','luo'];
export const calm={off:true};

// The big wave of each day. Nobody is counting heads here: hit everything.
export const rush=(who,line,more={})=>({id:'rush',rush:true,goal:'大軍壓過來了，全部打飛！',kills:80,tide:{yan:.95,tang:.2,chase:1},enter:m=>m.surge(who,line),...more});
// 四波人: each bigger than the last, each from another side. lines: what she hears as they come.
export const waves=(id,goal,lines,{n:[a,b,c]=[26,34,46],from:[f,g,k]=['ahead','sides','around'],mix,captain='yancap',tide={},enter,extra,...more}={},n=[a,b,round(b*1.15),c],from=[f,g,g==='ahead'?'ahead':'behind',k])=>({id,goal,captain,tide:{yan:.14,tang:.16,chase:.5,...tide},extra,
  enter(m){m.turn=0;m.men=[];m.breath=1.2;enter?.(m)},
  step(m,dt){const left=m.men.filter(u=>u.alive&&!u.leave).length;m.alive=left;m.since=(m.since||0)+dt;extra?.(m,dt);
    if(m.turn>=n.length||m.turn&&left>max(3,m.men.length*.16)&&m.since<50)return;
    if((m.breath-=dt)>0)return;
    const i=m.turn++,last=m.turn===n.length;m.breath=1.6;m.since=0;m.w.emit('wave',{n:i,last,text:last?'最後一波！':`第 ${m.turn} 波`,small:{ahead:'從前面來',sides:'從兩邊來',behind:'從後面來',around:'四面八方都是人'}[from[i]]});
    m.men=m.wave(n[i],from[i],{mix,captain:last?captain:''});const line=[lines[0],lines[1],null,lines[2]][i];if(line)m.say(...line,.5);
    if(last){m.h.gauge=min(100,m.h.gauge+50)}},
  detail:m=>`第 ${max(1,m.turn)} 波，共 ${n.length} 波・還有 ${m.alive||0} 人`,bar:m=>(m.turn-(m.men.length?(m.alive||0)/m.men.length:1))/n.length,
  need:m=>m.turn>=n.length&&m.since>1&&m.men.filter(u=>u.alive&&!u.leave).length<=max(2,m.men.length*.08),...more});
// 撐住: stay by the red flags until help comes. Then help really comes.
export const hold=(id,goal,[x,z],seconds,{first,late,relief,r=13,help='援軍就到了',foot=false,tide={},enter,exit,...more}={})=>({id,goal,hold:true,tide:{yan:.80,tang:.16,chase:1,...tide},mark:{x,z,r},
  enter(m){m.wait=seconds;m.told=false;m.flags=[[-r,0],[r,0],[0,-r],[0,r]].map(([a,b])=>m.w.target('mark',...m.w.clear(x+max(-m.w.field.w+1-x,min(m.w.field.w-1-x,a)),z+max(m.w.field.n+1-z,min(m.w.field.s-1-z,b))),{r:.3,hp:1,safe:true,part:id}));if(first)m.say(...first,.4);enter?.(m)},
  step(m,dt){m.in=hypot(m.h.x-x,m.h.z-z)<r+4;if(m.in)m.wait-=dt;if(!m.told&&m.wait<seconds*.5){m.told=true;m.w.emit('surge',{text:'敵人全部擠上來了'});m.h.gauge=min(100,m.h.gauge+50);if(late)m.say(...late,.4)}},
  detail:m=>m.in?`撐住！再 ${max(0,Math.ceil(m.wait))} 秒，${help}`:'回到紅旗圈裡，時間才會走',bar:m=>1-m.wait/seconds,need:m=>m.wait<=0,rest:3.4,
  exit(m){for(const g of m.flags)g.gone=g.broken=true;if(relief)m.cavalry(...relief,{foot});exit?.(m)},...more});
// 斬將: several captains, each with his own men, in any order.
export const heads=(id,goal,list,{first,late,tide={},enter,...more}={})=>({id,goal,list,tide:{yan:.40,tang:.24,quiet:true,...tide},
  enter(m){const {w}=m;m.cut=0;if(first)m.say(...first,.5);
    for(const [who,x0,z0,title,line] of list){const [x,z]=w.clear(x0,z0);w.squad(YAN,round(11*m.size),x,z,{spread:5,mix:['guard','blade','spear'],goal:{x,z}});
      const o=m.lead(who,x,z,{hp:470*(m.s.battle.tier||1),title,minor:true,home:{x,z},onFall(){m.cut++;if(m.cut===list.length-1&&late)m.say(...late,.3)}});m.s.foes.push(o);
      if(line)o.shout=line}
    enter?.(m)},
  step(m){for(const o of m.s.foes)if(o.shout&&o.alive&&m.dist(o)<15){m.w.say(o.who,o.shout,{side:YAN});o.shout=''}},
  detail:m=>`還剩 ${m.s.foes.filter(o=>o.alive).length} 個`,bar:m=>m.s.foes.filter(o=>!o.alive).length/list.length,rest:2.2,...more});
// 騎馬衝陣: everybody up, through them, round, and through them again. ends: where each pass finishes.
export const charge=(id,goal,ends,{first,late,enter,mix=['spear','guard','spear','blade','rider'],...more}={})=>({id,goal,tide:{yan:.30,tang:.10,chase:.7},rest:2,
  enter(m){const {w,h}=m;m.pass=0;h.mounted=true;h.rideT=.7;w.emit('horn');w.emit('riders',{x:h.x,z:h.z});w.morale=min(100,w.morale+8);if(first)m.say(...first,.3);m.hint('騎馬時按 J 左右砍，按 K 跳下來重擊','騎馬時按「砍」左右砍');
    for(const u of m.squad(TANG,round(14*m.size),h.x,min(w.field.s,h.z+5),{mix:['rider'],spread:6}))Object.assign(u,{goal:{get x(){return h.x},get z(){return h.z-2}}});
    m.ride=()=>{const to=ends[m.pass],from=h.z,d=to-from;m.from=from;m.s.mark={x:0,z:to,r:6};for(const k of [.3,.5,.7,.88])m.squad(YAN,round(17*m.size),w.r(-5,5),from+d*k,{spread:11,mix,chase:true})};m.ride();enter?.(m)},
  step(m){const to=ends[m.pass];if(to===undefined||abs(m.h.z-to)>8)return;m.pass++;m.h.gauge=min(100,m.h.gauge+25);
    if(m.pass<ends.length){const last=m.pass===ends.length-1;m.w.emit('wave',{n:m.pass,last,text:last?'最後一趟！':'掉頭，再衝一次！',small:'騎馬踩過去'});if(last&&late)m.say(...late,.4);m.ride();if(!m.h.mounted)m.hint('按 R 騎馬','按「馬」')}},
  detail:m=>`第 ${min(ends.length,m.pass+1)} 趟，共 ${ends.length} 趟`,bar:m=>min(1,(m.pass+(m.pass<ends.length?max(0,1-abs(m.h.z-ends[m.pass])/max(8,abs(m.from-ends[m.pass]))):0))/ends.length),need:m=>m.pass>=ends.length,...more});
// ---- 12-17 夜: parts that are not simply fighting ---------------------------------------------
const gone=(m,t=.8)=>{for(const u of m.w.units)if(u.alive&&u.side===YAN){u.leave=m.w.time+m.w.r(t);u.fade=min(u.fade,1.5)}};
const living=L=>L.filter(u=>u.alive&&!u.leave);

// 摸哨: take the lookouts one at a time. Seen: the horn, and a fight, and then it is quiet again.
// posts: each a path walked up and down, [x,z,yaw he looks in while he rests].
export const sneak=(id,goal,posts,{first,quiet,beds=[],mix=['spear','blade','guard'],enter,exit,...more}={})=>({id,goal,sneak:true,tide:calm,rest:2.4,
  enter(m){const {w,h}=m;gone(m);w.hush=true;m.loud=false;m.heard=0;m.men=[];h.mounted=false;if(first)m.say(...first,.5);m.hint('別走進燈光裡。從背後砍，一刀就倒','別走進燈光裡。從背後砍');
    m.posts=posts.map(P=>{const path=P.map(([x,z,yaw])=>({x,z,yaw}));return w.spawn(YAN,'spear',path[0].x,path[0].z,{watch:{path,i:0,see:0,rest:0,look:path[0].yaw||0},hp:1,max:1,captain:false})});
    for(const [x,z,n] of beds)for(const u of m.squad(YAN,round(n*m.size),x,z,{spread:3.4,mix,goal:{x,z}})){u.asleep=2.1;u.yaw=w.r(6)}
    m.s.alarm=u=>{if(m.loud)return;m.loud=true;m.heard++;m.since=0;w.hush=false;w.emit('horn',{foe:true});w.emit('surge',{text:'被發現了'});m.men=m.wave(11,'around',{mix})};enter?.(m)},
  step(m,dt){const {w,h}=m,left=living(m.posts);
    if(!m.loud&&h.state==='special'){const u=left.find(u=>u.watch&&m.dist(u)<30);if(u)u.watch.see=1}
    if(m.loud&&(m.since+=dt)>2&&(living(m.men).length<=2||m.since>40)){m.loud=false;w.hush=true;for(const u of m.men)if(u.alive)u.leave=w.time;w.emit('rally',{text:'又安靜了'})}
    m.s.mark=m.near(left)},
  detail:m=>{const n=living(m.posts).length;return m.loud?'被發現了！先打倒圍過來的人':`還剩 ${n} 個哨兵・${m.heard?'小心燈光':'沒有人發現你'}`},bar:m=>1-living(m.posts).length/posts.length,
  need:m=>!m.loud&&!living(m.posts).length,
  exit(m){m.w.hush=false;m.s.alarm=null;if(!m.heard){m.h.gauge=100;m.cheer('沒有人發現！大招全滿');if(quiet)m.say(...quiet)}exit?.(m)},...more});

// 埋伏: a column comes down the road. Hit them from the side while they walk and they stand there gaping.
export const ambush=(id,goal,{n=44,first,late,mix=['spear','guard','spear','blade'],enter,...more}={})=>({id,goal,sneak:true,tide:{yan:.06,tang:.16,chase:.3,quiet:true},rest:2,
  enter(m){const {w,h}=m,F=w.field;gone(m);w.hush=true;m.open=false;m.men=[];if(first)m.say(...first,.4);m.hint('先別動。等他們走到你面前，再衝出去');
    // They come from whichever end of the field has more road, and pass fifteen paces in front of her.
    const z=min(F.s-18,max(F.n+18,h.z)),d=z-F.n>F.s-z?-1:1,x=0,from=d<0?max(F.n-8,z-66):min(F.s+6,z+66),to=z-d*46;m.dir=d;m.spot=m.wait={x:(h.x<0?-1:1)*15,z,r:2};w.emit('horn',{foe:true});
    const k=round(n*1.5*m.size);for(let i=0;i<k;i++){const row=floor(i/4);m.men.push(w.spawn(YAN,mix[row%mix.length],x+(i%4-1.5)*1.25,from+d*row*1.7,{march:{path:[{x,z:to}],i:0},yaw:d<0?0:PI,ox:(i%4-1.5)*1.25,oz:-d*row*1.7}))}enter?.(m)},
  step(m){const {w}=m,walk=m.men.filter(u=>u.march);m.far=walk.length?(walk.reduce((a,u)=>a+u.z,0)/walk.length-m.spot.z)*m.dir:-99;
    m.s.tip=!m.open&&m.far>9?m.spot:null;m.s.mark=m.open?null:m.spot;
    if(!m.open&&!walk.length){m.open=true;w.hush=false;m.h.gauge=min(100,m.h.gauge+50);w.emit('horn');for(const s of [-1,1])m.squad(TANG,round(12*m.size),s*min(w.field.w-2,30),m.h.z,{mix:['blade','spear'],spread:8,goal:{get x(){return m.h.x},get z(){return m.h.z}}});if(late)m.say(...late,.2)}},
  detail:m=>m.open?`還有 ${living(m.men).length} 人`:m.far>9?`躲好。他們還有 ${round(m.far)} 步`:'就是現在！衝！',bar:m=>m.open?1-living(m.men).length/m.men.length:0,
  need:m=>m.open&&living(m.men).length<=m.men.length*.1,exit(m){m.w.hush=false;m.s.tip=null},...more});

// 打鼓: run from drum to drum. Each needs a moment before it can be struck again.
export const drumming=(id,goal,spots,count,{first,late,done,gap=5,enter,...more}={})=>({id,goal,tide:{yan:.30,tang:.16,chase:.45},rest:2.4,
  enter(m){m.beats=0;m.told=false;if(first)m.say(...first,.4);m.drums=spots.map(([x,z])=>m.target('drum',...m.w.clear(x,z),{r:1.2,gap,ring(g){m.beats++;m.boom(g,9);if(!m.told&&m.beats>=count/2){m.told=true;if(late)m.say(...late,.4)}}}));enter?.(m)},
  step(m){m.s.mark=m.near(m.drums.filter(g=>(g.ringAt||0)<=m.w.time))||m.near(m.drums)},
  detail:m=>`砍大鼓 ${m.beats}／${count} 下・換著打，鼓要等一下才會響`,bar:m=>m.beats/count,need:m=>m.beats>=count,
  exit(m){for(const g of m.drums)g.safe=true;if(done)m.say(...done)},...more});

// 認人: which of them is the real one? A runner shows you, then they change places.
export const guess=(id,goal,who,{title,first,wrong=[],right=[],need=3,n=5,z0=-34,fakes='假的將軍',enter,exit,...more}={})=>({id,goal,guess:true,who,tide:{yan:.14,tang:.12,chase:.4,quiet:true},rest:2.6,
  enter(m){const {w}=m;m.got=0;m.round=0;if(first)m.say(...first,.4);const R=min(w.field.w-6,17);
    m.five=Array.from({length:n},(_,i)=>{const a=(i/(n-1)-.5)*2,[x,z]=w.clear(a*R,z0-5*cos(a*1.5)),o=m.lead(who,x,z,{title,still:true,tapGap:.8,tap:o=>m.hit(o)});o.name+='？';o.yaw=0;o.at={x,z};return o});
    m.show=()=>{m.round++;m.stage='show';m.clock=0;m.real=w.pick(m.five);m.run=w.spawn(YAN,'guard',m.real.x+w.r(-3,3),m.real.z+17,{k:{...kinds.folk,speed:7.5},path:[{x:m.real.x,z:m.real.z+2,spread:0}],raid:true});m.s.mark=m.real;w.emit('bolt',{x:m.run.x,z:m.run.z})};
    m.mix=()=>{m.stage='mix';m.s.mark=null;m.left=2+m.got*2;m.swap()};
    m.swap=()=>{const L=[...m.five],a=m.left%2?m.real:w.pick(L.filter(o=>o!==m.real)),b=w.pick(L.filter(o=>o!==a));m.pair=[a,b].map(o=>({o,x:o.x,z:o.z}));m.t=0;m.left--};
    m.hit=o=>{if(m.stage!=='pick')return;
      // A wide sweep that catches two of them is forgiven: the one she meant is the one that counts.
      if(m.dist(m.real)<m.dist(o)+.8)o=m.real;
      if(o===m.real){m.got++;m.stage='wait';m.clock=0;for(const q of m.five)q.hp=q.max*(1-m.got/need);w.emit('broken',{o,x:o.x,z:o.z});w.emit('officerSwing',{o});w.crawl(.25,.6);w.burst(o.x,o.z,6,60,11,7);const L=right[m.got-1];if(L)m.say(...L)}
      else{m.stage='wait';m.clock=-1;w.say(who,w.pick(wrong)||'哈哈，我不是！',{side:YAN});w.emit('clash',{x:o.x,z:o.z});m.squad(YAN,round(9*m.size),o.x,o.z,{spread:5,chase:true,mix:['guard','blade']})}};
    m.stage='wait';m.clock=1;enter?.(m)},
  step(m,dt){const {w}=m;m.clock+=dt;m.s.tip=m.stage==='pick'?{x:m.real.x,z:m.real.z,r:1.4}:null;
    for(const o of m.five)if(m.stage!=='mix'){o.yaw+=(Math.atan2(m.h.x-o.x,m.h.z-o.z)-o.yaw)*.08;if(o.state!=='idle'&&o.state!=='broken')w.set(o,'idle')}
    if(m.stage==='wait'&&m.clock>2.2&&m.got<need)m.show();
    else if(m.stage==='show'&&m.clock>3.6){m.run.leave=w.time;m.mix()}
    else if(m.stage==='mix'){const T=max(.62,1.05-m.got*.16);m.t+=dt/T;const k=min(1,m.t),e=k*k*(3-2*k),[p,q]=m.pair,cx=(p.x+q.x)/2,cz=(p.z+q.z)/2;
      for(const [A,B,s] of [[p,q,1],[q,p,-1]]){const x0=A.o.x,z0=A.o.z;A.o.x=A.x+(B.x-A.x)*e;A.o.z=A.z+(B.z-A.z)*e+sin(e*PI)*3.4*s;A.o.yaw=Math.atan2(A.o.x-x0,A.o.z-z0);A.o.gait=8;if(A.o.state!=='run')w.set(A.o,'run')}
      if(k>=1){if(m.left>0)m.swap();else{m.stage='pick';m.clock=0;w.emit('rally',{text:'哪一個是真的？'})}}}
    // Lost him? After a while the real one gives himself away.
    if(m.stage==='pick'&&m.clock>9&&w.rand()<dt*5)w.emit('glint',{x:m.real.x,z:m.real.z})},
  detail:m=>({wait:'看好報信的人跑去找誰',show:'就是他！記住他站在哪裡',mix:'他們換位置了！眼睛跟緊',pick:'砍真的那一個！'})[m.stage],bar:m=>m.got/need,need:m=>m.got>=need&&m.clock>1.2,
  exit(m){m.s.tip=null;for(const o of m.five){if(o===m.real){m.last={x:o.x,z:o.z}}o.still=false;o.tap=null;o.ward=o.fled=true;if(o===m.real)o.gone=true;else m.w.set(o,'flee')}exit?.(m)},...more});

// 追人: he rides, you ride. Come up beside him and strike, again and again.
export const pursue=(id,goal,who,path,{title,hits=8,first,lines=[],speed=10.7,start,mix=['rider','rider','spear'],shoot=true,enter,exit,...more}={})=>({id,goal,ride:true,who,tide:{yan:.20,tang:.08,chase:.35,quiet:true,mix:['rider','spear','guard']},rest:2.6,
  enter(m){const {w,h}=m,L=path.map(([x,z])=>({x,z})),o=m.prey=m.lead(who,...(start||[h.x*.5,h.z-20<w.field.n+4?h.z+20:h.z-20]),{title,tapGap:.55});let best=0;L.forEach((p,i)=>{if(hypot(p.x-o.x,p.z-o.z)<hypot(L[best].x-o.x,L[best].z-o.z))best=i});
    h.mounted=true;h.rideT=.8;w.emit('horn');w.emit('riders',{x:h.x,z:h.z});o.route={path:L,i:best+1,speed};m.hits=0;m.bow=3;m.s.mark=o;if(first)m.say(...first,.3);m.hint('騎到他旁邊按 J 砍。掉下馬就按 R','騎到他旁邊按「砍」。掉下馬就按「馬」');
    for(const u of m.squad(TANG,round(8*m.size),h.x,h.z+5,{mix:['rider'],spread:6}))Object.assign(u,{goal:{get x(){return h.x},get z(){return h.z+3}}});
    o.tap=()=>{m.hits++;o.hp=o.max*max(.02,1-m.hits/hits);w.emit('officerHit',{o,m:{dmg:20}});w.emit('clash',{x:o.x,z:o.z});h.gauge=min(100,h.gauge+9);w.crawl(.35,.22);const s=lines[m.hits];if(s)w.say(who,s,{side:YAN});
      // Every third blow he whips the horse and his guard turns to face her.
      if(m.hits%3===0&&m.hits<hits){o.route.v=19;m.squad(YAN,round(9*m.size),o.x,o.z,{spread:6,chase:true,mix});w.emit('raider',{o})}};enter?.(m)},
  step(m,dt){const {w,h}=m,o=m.prey;m.s.mark=o;const d=m.dist(o);if(!shoot||(m.bow-=dt)>0||d>26||d<4)return;m.bow=m.hard?2.7:3;
    // Shooting backwards from the saddle: at where she is going to be.
    for(let i=-1;i<=1;i++){const t=.75,x=h.x+sin(h.yaw)*h.speed*t+i*2.1,z=h.z+cos(h.yaw)*h.speed*t;w.arrows.push({x:o.x,z:o.z,y:2,x0:o.x,z0:o.z,x1:x,z1:z,t:0,dur:t,side:YAN,dmg:5,T:h,high:1.6})}w.emit('arrow',{x:o.x,z:o.z})},
  detail:m=>{const d=m.dist(m.prey);return !m.h.mounted&&d>9?'按 R 上馬，快追！':d>30?`他跑遠了！還差 ${round(d)} 步`:`砍中 ${m.hits}／${hits} 下`},bar:m=>m.hits/hits,need:m=>m.hits>=hits,
  exit(m){const o=m.prey;o.route=null;o.tap=null;o.ward=o.fled=true;m.w.set(o,'flee');exit?.(m)},...more});

// 抓人: take him alive, across the saddle, and bring him home. Knocked down, she drops him.
export const grab=(id,goal,who,[x,z],gate,{title,taps=3,path,duel,first,take,ring=16,mix=['guard','spear','blade'],enter,exit,...more}={})=>({id,goal,ride:true,who,gate,tide:{yan:.30,tang:.10,chase:.6,quiet:true},rest:2.6,
  enter(m){const {w,h}=m;m.carry=false;m.taken=false;h.mounted=true;h.rideT=.7;w.emit('horn');if(first)m.say(...first,.3);
    m.squad(YAN,round(ring*m.size),x,z,{spread:7,mix,goal:{x,z}});
    const o=m.prey=m.lead(who,x,z,{title,tapGap:.4,...(duel?{hp:duel,retreat:.3,hunt:true}:{})});m.s.mark=o;o.n=0;
    m.lift=()=>{m.carry=true;m.since=0;o.route=null;o.still=o.engaged=false;o.held=true;o.ward=false;o.tap=()=>{};w.emit('grab',{o,x:h.x,z:h.z});if(!h.mounted&&h.y<=0&&h.state!=='special'){h.mounted=true;h.rideT=.5;w.set(h,'idle')}
      if(!m.taken){m.taken=true;w.crawl(.2,.9);w.stats.officers++;if(take)m.say(...take,.2);m.squad(YAN,round(16*m.size),h.x,max(w.field.n+3,h.z-20),{spread:12,mix:['rider','rider','spear'],chase:true});m.squad(YAN,round(12*m.size),0,(h.z+gate.z)/2,{spread:12,mix,chase:true})}};
    if(!duel){o.still=!path;if(path)o.route={path:path.map(([x,z])=>({x,z})),i:0,speed:10.2};o.tap=()=>{if(++o.n>=taps)m.lift();else{o.hp=o.max*(1-o.n/taps);w.emit('officerHit',{o,m:{dmg:20}});w.emit('clash',{x:o.x,z:o.z})}}}
    enter?.(m)},
  onFlee(m,o){if(o!==m.prey)return false;o.fled=false;m.w.set(o,'idle');m.lift();return true},
  step(m,dt){const {w,h}=m,o=m.prey;
    if(m.carry){m.since+=dt;m.s.mark=gate;if(h.state==='down'){m.carry=false;o.held=false;o.y=0;o.still=true;w.set(o,'broken')}
      else if(!h.mounted&&h.state==='idle'&&h.t>1.4)m.hint('按 R 上馬','按「馬」')}
    else{m.s.mark=o;if(m.taken&&m.dist(o)<2.6&&h.state!=='down'&&h.state!=='hurt')m.lift()}},
  detail:m=>m.carry?`抓到了！騎回去，還有 ${round(m.dist(gate))} 步`:m.taken?'他掉下去了！回去撿':duel?'打到他站不穩':'騎馬衝進去，砍他幾下就能抓起來',bar:m=>m.carry?min(1,max(0,1-m.dist(gate)/max(20,hypot(x-gate.x,z-gate.z)))):null,
  need:m=>m.carry&&m.dist(gate)<gate.r+1.5,exit(m){const o=m.prey;o.held=false;o.gone=true;m.w.emit('cheer');m.h.gauge=min(100,m.h.gauge+50);exit?.(m)},...more});

// 趕馬: ride behind them and they run from you; into the gate with them.
export const herd=(id,goal,{n=14,at,pen,need,thieves=0,out,wet,first,late,enter,exit,...more})=>({id,goal,ride:true,herd:true,tide:{yan:.10,tang:.10,chase:.3,quiet:true,mix:['spear','guard','spear']},rest:2.4,need:m=>m.saved>=need,
  enter(m){const {w,h}=m;m.saved=m.lost=0;m.told=false;m.raid=6;h.mounted=true;h.rideT=.4;if(first)m.say(...first,.4);m.hint('繞到馬的後面，牠們就會往前跑');
    const F=w.flock={list:[],pen,out,wet,thieves:[],onHome(){m.saved++;w.emit('neigh',{});if(!m.told&&m.saved>=need/2){m.told=true;if(late)m.say(...late,.2)}},onLost(){m.lost++}};
    for(let i=0;i<n;i++){const [x,z]=at[i%at.length];F.list.push(w.spawn(TANG,'horse',x+w.r(-6,6),z+w.r(-5,5),{state:'stand',y:wet&&z<wet?-1:0}))}w.emit('neigh',{});enter?.(m)},
  step(m,dt){const {w,h}=m,F=w.flock,L=F.list=F.list.filter(u=>!u.done),open=L.filter(u=>!u.home);F.thieves=F.thieves.filter(u=>u.alive);
    let cx=0,cz=0;for(const u of open){cx+=u.x/open.length;cz+=u.z/open.length}m.mid={x:cx,z:cz};
    if(thieves&&open.length&&(m.raid-=dt)<0&&F.thieves.length<thieves){m.raid=9;F.thieves.push(...m.squad(YAN,max(3,round(thieves*.7*m.size)),cx+w.r(-14,14),cz+(pen.z>cz?15:-15),{mix:['rider'],spread:5,goal:{get x(){return m.mid.x},get z(){return m.mid.z+(pen.z>cz?8:-8)}}}));w.emit('raider',{o:{name:'搶馬的人',title:''}})}
    // Where a good rider would be: behind the one that has strayed furthest, with the gate beyond it.
    const far=open.reduce((b,u)=>{const d=hypot(u.x-pen.x,u.z-pen.z);return !b||d>b.d?{u,d}:b},null);m.s.mark=pen;
    if(far){const u=far.u,dx=u.x-pen.x,dz=u.z-pen.z,d=hypot(dx,dz)||1;m.s.tip={x:max(-w.field.w+1,min(w.field.w-1,u.x+dx/d*5)),z:max(w.field.n,u.z+dz/d*5),r:1}}else m.s.tip=null},
  detail:m=>`進城 ${m.saved} 匹，要 ${need} 匹${m.lost?`・被搶走 ${m.lost} 匹`:''}`,bar:m=>m.saved/need,fail:m=>n-m.lost<need&&'馬被搶走太多了。先打跑搶馬的騎兵，再趕馬。',
  exit(m){m.s.tip=null;const {w}=m;for(const u of w.units)if(u.k.herd&&!u.home)u.home=pen.home;for(const u of w.flock.thieves)if(u.alive)u.leave=w.time;exit?.(m)},...more});

// 帶馬: these ones follow you.
export const lead=(id,goal,{n=10,mark,need=n-2,first,late,enter,exit,...more})=>({id,goal,ride:true,herd:true,mark,tide:{yan:.22,tang:.14,chase:.5,quiet:true},rest:2.4,
  enter(m){const {w,h}=m;h.mounted=true;h.rideT=.4;if(first)m.say(...first,.4);const F=w.flock={list:[],lead:true,thieves:[]};for(let i=0;i<n;i++)F.list.push(w.spawn(TANG,'horse',h.x+w.r(-9,9),min(w.field.s-3,h.z+w.r(3,10)),{state:'stand'}));w.emit('neigh',{});m.told=false;enter?.(m)},
  step(m){const F=m.w.flock;m.n=F.list.filter(u=>hypot(u.x-mark.x,u.z-mark.z)<16).length;m.with=F.list.filter(u=>m.dist(u)<16).length;if(late&&!m.told&&m.n>2){m.told=true;m.say(...late)}
    // Some stayed behind? Go back for the last of them.
    const back=m.n<need&&m.dist(mark)<9?F.list.reduce((b,u)=>hypot(u.x-mark.x,u.z-mark.z)>hypot(b.x-mark.x,b.z-mark.z)?u:b):null;if(back)m.back=back;if(m.back&&(m.dist(m.back)<5||m.n>=need))m.back=null;m.s.tip=m.back?{x:m.back.x,z:m.back.z,r:3}:null},
  detail:m=>`跟著你 ${m.with||0} 匹，要 ${need} 匹到河邊${m.back?'・有馬沒跟上，回去接':''}`,bar:m=>(m.n||0)/need,need:m=>m.n>=need&&m.dist(mark)<9,exit(m){m.s.tip=null;exit?.(m)},...more});

// 點火: many fires look like many men. They come to put them out.
export const beacons=(id,goal,spots,{drums=[],first,lines=[],done,enter,exit,...more}={})=>({id,goal,tide:{yan:.16,tang:.06,chase:.35,quiet:true},rest:2.6,
  enter(m){const {w}=m;m.fear=0;m.told=0;m.out=7;if(first)m.say(...first,.4);m.hint('砍草堆就會點火。砍大鼓，旁邊的敵人會嚇跑');
    m.pyres=spots.map(([x,z])=>m.target('pyre',...w.clear(x,z),{r:1.3,gap:.3,ring(g){if(g.fire)return;g.fire=true;g.wet=0;m.fear+=1.5;w.emit('lit',{x:g.x,z:g.z})}}));
    m.drums=drums.map(([x,z])=>m.target('drum',...w.clear(x,z),{r:1.2,gap:7,ring(g){m.fear+=3;m.boom(g,17)}}));enter?.(m)},
  step(m,dt){const {w}=m,lit=m.pyres.filter(g=>g.fire);m.fear=min(100,m.fear+lit.length*dt*.17);
    if((m.out-=dt)<0&&lit.length>2){m.out=m.hard?6:8;const g=w.pick(lit);m.squad(YAN,round(7*m.size),g.x+w.r(-5,5),max(w.field.n+3,g.z-24),{spread:3,mix:['spear','guard','blade'],goal:{x:g.x,z:g.z+3}})}
    for(const g of lit){let near=0;for(const u of w.units)if(u.alive&&u.side===YAN&&u.state!=='air'&&u.state!=='down'&&hypot(u.x-g.x,u.z-g.z)<3.1){near=1;break}g.wet=near?g.wet+dt:max(0,g.wet-dt);if(g.wet>2.6){g.fire=false;g.wet=0;w.emit('doused',{x:g.x,z:g.z})}}
    while(m.told<lines.length&&m.fear>=(m.told+1)*100/(lines.length+1)){const L=lines[m.told++];w.say(L[0],L[1],{side:L[2]?YAN:TANG})}
    m.s.mark=m.near(m.pyres.filter(g=>!g.fire))||m.near(m.drums)},
  detail:m=>`點著 ${m.pyres.filter(g=>g.fire).length}／${spots.length} 堆・敵人害怕 ${floor(m.fear)}%`,bar:m=>m.fear/100,need:m=>m.fear>=100,
  exit(m){for(const g of [...m.pyres,...m.drums])g.safe=true;gone(m,2);m.w.emit('cheer');if(done)m.say(...done);exit?.(m)},...more});

// 夜襲: they are all asleep. For the first few steps.
export const asleep=(id,goal,camps,{first,late,kills=34,enter,...more}={})=>({id,goal,kills,tide:{yan:.34,tang:.26,chase:.5},rest:2,
  enter(m){const {w}=m;gone(m,.4);if(first)m.say(...first,.4);for(const [x,z] of camps)for(const u of m.squad(YAN,round(17*m.size),x,z,{spread:7,mix:['spear','guard','blade','archer'],goal:{x,z}})){u.asleep=4.5;u.yaw=w.r(6)}if(late)m.say(...late,7);m.s.tide=6;enter?.(m)},...more});

// 勸降: men who were told to pick up a knife and have not made up their minds. Stand among them without
// swinging and she talks them round; they turn and fight beside her. Strike one and the whole group fights.
// Rebels keep coming to break it up, so the fighting has to be done away from them.
export const parley=(id,goal,groups,{talk=4.5,first,lines=[],angry,done,mix=['guard','spear','blade'],rebels=['spear','blade','spear','archer'],enter,exit,...more}={})=>({id,goal,talk:true,tide:{yan:.10,tang:.10,chase:.4,quiet:true},rest:2.4,
  enter(m){const {w,h}=m;m.out=5;m.won=0;m.lost=0;m.talking=null;if(first)m.say(...first,.4);
    m.hint('走到他們中間，不要出手，就會開始勸。砍到他們，整隊都會打你','站進去，不要出手');
    m.groups=groups.map(([x,z,n])=>{[x,z]=w.clear(x,z);const g={x,z,n:0,hits:0,state:'wait'};
      g.flag=m.target('mark',x,z,{r:.3,hp:1,safe:true});
      const hurt=(u,by)=>{if(!by?.hero||g.state!=='wait')return;if(w.time-(g.hit||-9)<1.2)return;g.hit=w.time;g.n=max(0,g.n-1.5);if(++g.hits<3){w.emit('hint',{text:'別打他們！再打，他們就會動手',touch:'別打他們！'});u.flash=1;return}g.state='angry';m.lost++;g.flag.gone=g.flag.broken=true;
        for(const v of g.men){v.wary=null;v.chase=true}w.emit('horn',{foe:true});if(angry)m.say(...angry)};
      g.men=m.squad(YAN,max(5,round(n*m.size)),x,z,{spread:2.6,mix,goal:{x,z}});
      for(const u of g.men){u.wary={hurt};u.chase=false}
      return g});enter?.(m)},
  step(m,dt){const {w,h}=m,busy=h.state==='attack'||h.state==='special'||h.state==='dodge'||h.state==='air';
    m.talking=null;
    for(const g of m.groups){if(g.state!=='wait')continue;
      const near=hypot(h.x-g.x,h.z-g.z)<5.6;
      if(near&&!busy){g.n+=dt;m.talking=g}else g.n=max(0,g.n-dt*.35);
      if(g.n>=talk){g.state='won';m.won++;g.flag.gone=g.flag.broken=true;
        for(const u of g.men)if(u.alive){u.wary=null;u.side=TANG;u.chase=false;u.hunting=false;u.target=null;u.claimed=false}
        w.emit('rally',{text:'他們放下刀，站到你這邊了'});w.morale=min(100,w.morale+10);h.gauge=min(100,h.gauge+35);
        const L=lines[m.won-1];if(L)m.say(...L)}}
    // Rebels who will not have it: a few at a time, from ahead.
    const open=m.groups.filter(g=>g.state==='wait');
    if(open.length&&(m.out-=dt)<0){m.out=m.hard?7:9;const g=m.near(open),F=w.field;let dx=h.x-g.x,dz=h.z-g.z;const d=hypot(dx,dz)||1;dx/=d;dz/=d;
      // From beyond her, away from the men she is talking to.
      m.squad(YAN,round(6*m.size),max(-F.w+2,min(F.w-2,h.x+dx*15+w.r(-4,4))),max(F.n+3,min(F.s-3,h.z+dz*15+w.r(-4,4))),{spread:3,mix:rebels,chase:true})}
    // The bot: go and talk when nobody is in the way; otherwise clear the way first.
    let foe=0;for(const u of w.units)if(u.alive&&u.side===YAN&&!u.wary&&hypot(u.x-h.x,u.z-h.z)<8){foe=1;break}
    const g=m.near(open);m.s.tip=g&&!foe?{x:g.x,z:g.z,r:2.2}:null;m.s.mark=g&&foe?null:g||null;
    // With a fight coming and the men close, the bot first walks a few steps away from them.
    if(g&&foe){const dx=h.x-g.x,dz=h.z-g.z,d=hypot(dx,dz)||1;if(d<9)m.s.tip={x:g.x+dx/d*12,z:g.z+dz/d*12,r:1.5}}},
  detail:m=>{const g=m.talking;return g?`勸說中…… ${floor(100*g.n/talk)}%`:`勸過來 ${m.won} 隊・還有 ${m.groups.filter(g=>g.state==='wait').length} 隊在猶豫`},
  bar:m=>m.groups.filter(g=>g.state!=='wait').length/m.groups.length,
  need:m=>m.groups.every(g=>g.state!=='wait')&&!living(m.groups.flatMap(g=>g.state==='angry'?g.men:[])).length,
  exit(m){for(const g of m.groups)g.flag.gone=g.flag.broken=true;if(!m.lost){m.h.gauge=100;m.cheer('全部勸過來了！大招全滿')}if(done)m.say(...done);exit?.(m)},...more});

// 地道: men come under the wall at night to shout. She waits down in a tunnel mouth where nobody can see her
// and pulls whoever walks past down into the ground. Between the holes she is out in the open.
export const pull=(id,goal,holes,posts,{first,quiet,lines=[],taunts=[],mix=['spear','blade','guard'],enter,exit,...more}={})=>({id,goal,sneak:true,tide:calm,rest:2.4,
  enter(m){const {w,h}=m;gone(m);w.hush=true;m.loud=false;m.heard=0;m.men=[];m.told=0;h.mounted=false;if(first)m.say(...first,.5);
    m.hint('站進紅旗的洞口，誰都看不到你。等他們走到旁邊再出手','站進洞口，等他們走過來');
    m.holes=holes.map(([x,z])=>m.target('mark',...w.clear(x,z),{r:.3,hp:1,safe:true}));
    // They come out a few at a time, from the enemy lines, and stroll up and down shouting.
    m.queue=posts.map(P=>P.map(([x,z,yaw])=>({x,z,yaw})));m.posts=[];m.next=0;m.shout=4;
    m.come=()=>{const path=m.queue.shift();if(!path)return;const F=w.field,u=w.spawn(YAN,'blade',path[0].x,max(F.n+3,path[0].z-26),{watch:{path:[{x:path[0].x,z:path[0].z-26},...path],i:0,see:0,rest:0,look:0,far:13,wide:.95},hp:1,max:1,captain:false});m.posts.push(u)};
    for(let i=0;i<3;i++)m.come();m.alive=3;
    m.s.alarm=u=>{if(m.loud)return;m.loud=true;m.heard++;m.since=0;h.hidden=false;w.hush=false;w.emit('horn',{foe:true});w.emit('surge',{text:'被看到了'});m.men=m.wave(11,'around',{mix})};enter?.(m)},
  step(m,dt){const {w,h}=m,left=living(m.posts);
    const hole=m.holes.find(g=>hypot(h.x-g.x,h.z-g.z)<2.2);h.hidden=!m.loud&&!!hole;
    // Whoever falls while she is down a hole goes into the ground.
    if(m.queue.length&&left.length<3&&(m.next-=dt)<0){m.next=m.hard?2:3.5;m.come();m.alive++}
    if(taunts.length&&(m.shout-=dt)<0&&left.length){m.shout=7+w.r(4);const u=w.pick(left);w.say('yancap',w.pick(taunts),{side:YAN})}
    if(left.length<m.alive){for(const u of m.posts)if(!u.alive&&!u.sunk){u.sunk=true;w.emit('quake',{x:u.x,z:u.z,r:2.4});w.emit('rift',{x:u.x,z:u.z,i:0})}
      m.alive=left.length;const L=lines[m.told];if(L&&m.posts.length-left.length>=(m.told+1)*m.posts.length/(lines.length+1)){m.told++;m.say(...L)}}
    if(m.loud&&(m.since+=dt)>2&&(living(m.men).length<=2||m.since>40)){m.loud=false;w.hush=true;for(const u of m.men)if(u.alive)u.leave=w.time;w.emit('rally',{text:'又安靜了'})}
    // The bot: wait in the hole closest to someone, strike when he is next to it.
    const u=m.near(left);let best=null,bd=1e9;if(u)for(const g of m.holes){const d=hypot(g.x-u.x,g.z-u.z);if(d<bd){bd=d;best=g}}
    const close=u&&hypot(u.x-h.x,u.z-h.z)<3.3;m.s.tip=!m.loud&&best&&!close?{x:best.x,z:best.z,r:.9}:null;m.s.mark=m.loud||close?u:null},
  detail:m=>{const n=living(m.posts).length+m.queue.length;return m.loud?'被看到了！先打倒圍過來的人':m.h.hidden?`躲在洞裡・還有 ${n} 個在城下罵`:`還有 ${n} 個・快回洞口`},
  bar:m=>1-(living(m.posts).length+m.queue.length)/posts.length,need:m=>!m.loud&&!m.queue.length&&!living(m.posts).length,
  exit(m){m.w.hush=false;m.h.hidden=false;m.s.alarm=null;if(!m.heard){m.h.gauge=100;m.cheer('一個都沒看到你！大招全滿');if(quiet)m.say(...quiet)}exit?.(m)},...more});
