// host.js: the armies beyond reach. Thousands of men who stand in their files, push at the line and fall,
// so a great battle looks great. They are only drawn until the hero's blade, arrow or horse reaches one of them:
// then war.js asks for him (meet) and he is a man like the rest. Nobody in sight is mere scenery.
// On the flanks, past the edge of the field, the two lines meet and grind; behind each army its next ranks wait.
const {sin,min,max,abs,PI,floor,sign,hypot}=Math;
const KINDS={0:['spear','spear','guard','blade','spear','archer'],1:['spear','guard','spear','blade','spear','archer']};

export function host(w,{wide=100,deep=9,back=8,far=8,small=false}={}){
  const F=w.field,W=F.w+(F.wing||0),files=[],fallen=[];let id=90000,clock=0;
  if(small){wide=min(wide,50);deep=min(deep,6);back=min(back,4);far=min(far,5)}
  const lanes=()=>[...w.lanes].sort((a,b)=>a.x-b.x);
  // Where the two lines meet at this x: between two fronts it bends from one to the other.
  const front=x=>{const L=lanes();if(x<=L[0].x)return L[0].front;const e=L[L.length-1];if(x>=e.x)return e.front;
    for(let i=1;i<L.length;i++)if(x<=L[i].x){const a=L[i-1],b=L[i],k=(x-a.x)/(b.x-a.x);return a.front+(b.front-a.front)*k}return e.front};
  const nearest=x=>{let best=0,d=1e9;w.lanes.forEach((L,i)=>{const e=abs(L.x-x);if(e<d){d=e;best=i}});return best};
  const man=(side,kind,x,z)=>{const seed=((id*7919)%997)/97;return {host:true,id:id++,side,kind,x,z,y:0,yaw:side?0:PI,state:'stand',t:seed,seed,size:.96+seed*.008,flash:0,fade:1,k:{dur:.8+(seed%1)*.35}}};
  const file=(side,x,ranks,gap,line,fix)=>{const f={side,x,gap,line,lane:nearest(x),men:[],ranks,fix};
    const zc=fix??front(x),dir=side?-1:1;
    for(let r=0;r<ranks;r++)f.men.push(man(side,KINDS[side][(r+floor(abs(x)))%6],x+((r*37)%5-2)*.09,zc+dir*(gap+r*1.45)));
    files.push(f)};
  // The flanks: the battle runs on past both edges of the field, as far as the ground is level (field.wing).
  wide=min(wide,W+2-F.w);
  for(const s of [-1,1])for(let x=F.w+3;x<F.w+wide;x+=1.45)for(const side of [0,1])file(side,s*x,deep,1.0,true);
  // Behind each army, close-packed blocks wait their turn.
  for(let x=-W;x<W;x+=1.42){const out=abs(x)>F.w;file(1,x,back,out?20+deep:18,false);if(!out)file(0,x,back,20,false)}
  // The enemy's main body, block after block along the end of the field, waiting to be thrown in.
  for(let x=-W+1;x<W;x+=1.4)if(abs(((x+300)%30)-15)<12)file(1,x,far,0,false,F.n+5);
  // How hard each side is pressed at each front (0 Tang pressed flat, 100 the enemy is), as the battle reports it.
  const press=w.lanes.map(()=>50),routed=new Set();
  function fall(f){
    const u=f.men.shift();if(!u)return;u.state='air';u.t=0;u.spin=0;u.dead=true;u.deadT=0;fallen.push(u);
    const last=f.men[f.men.length-1],dir=f.side?-1:1;f.men.push(man(f.side,KINDS[f.side][id%6],f.x,(last?last.z:front(f.x))+dir*1.45));
  }
  // One of them steps out of the picture and into the fight; the file behind him closes up.
  let join=null,flow=0,rest=0,surge=0;
  const live=()=>{let n=0;for(const u of w.units)if(u.alive)n++;return n};
  function step(f,r,more){
    const u=f.men[r],dir=f.side?-1:1;f.men.splice(r,1);
    const v=w.enlist(w.spawn(f.side,u.kind,u.x,u.z,{lane:f.lane,...(more||{chase:true,joined:true})}),u);if(!v.sent)join?.(v,f.lane,1);w.joined=(w.joined||0)+1;
    const last=f.men[f.men.length-1];if(f.men.length<f.ranks)f.men.push(man(f.side,KINDS[f.side][id%6],f.x,(last?last.z:u.z)+dir*1.45));
    return v;
  }
  // The next ranks of the block behind a front go in at the run: n of them, from the files nearest its middle.
  function send(side,lane,n,x){
    const L=files.filter(f=>f.side===side&&f.lane===lane&&!f.line&&f.fix===undefined&&abs(f.x)<=F.w&&f.men.length).sort((a,b)=>abs(a.x-x)-abs(b.x-x)),out=[];
    for(let i=0;out.length<n&&i<L.length;i++)out.push(step(L[i],0,{sent:true,ox:(Math.random()*2-1)*11.5,oz:Math.random()*6}));
    return out;
  }
  // Where the hero can see it, the line on the flanks is no picture: both sides step up and fight it out in front
  // of their own files, and more step up as they fall.
  function engage(dt){
    const h=w.hero;surge=min(8,surge+dt*26);
    for(const f of files)if(f.line)f.hot=!routed.has(f.lane)&&abs(f.x-h.x)<20&&abs(front(f.x)-h.z)<24;
    if(surge<1)return;
    const n=[0,0];for(const u of w.units)if(u.alive&&u.wing)n[u.side]++;
    const most=(w.crowd||210)*.24;let room=min(floor(surge),(w.crowd||210)+230-live());
    const hot=files.filter(f=>f.hot&&f.men.length);
    for(let i=0;i<8&&room>0&&hot.length;i++){const f=hot[floor(Math.random()*hot.length)];if(n[f.side]>=most)continue;
      n[f.side]++;room--;surge--;const dir=f.side?-1:1;
      step(f,0,{joined:true,wing:true,ox:(id%7-3)*.9,oz:6,goal:{x:f.x,get z(){return front(f.x)+dir*.8}}})}
  }
  // Everyone the hero's blow, shot or horse touches, however many.
  function meet(x,z,r,test){
    for(const f of files){if(f.side!==1||abs(f.x-x)>r+.6)continue;
      for(let i=f.men.length-1;i>=0;i--){const u=f.men[i];if(hypot(u.x-x,u.z-z)<=r&&(!test||test(u)))step(f,i)}}
  }
  // Those close by do not wait to be struck: they come at him, a few more every moment.
  function wake(dt){
    const h=w.hero;flow=min(6,flow+dt*8);if(!h||h.hp<=0||flow<1)return;
    let room=min(floor(flow),(w.crowd||210)+150-live());if(room<=0)return;
    for(const f of files){if(f.side!==1||abs(f.x-h.x)>8)continue;
      for(let r=0;r<f.men.length&&room>0;r++)if(hypot(f.men[r].x-h.x,f.men[r].z-h.z)<7.5){step(f,r--);room--;flow--}}
  }
  // He has moved on: those he left behind go back to their files, or the field would fill without end.
  function settle(dt){
    if((rest-=dt)>0)return;rest=.5;const h=w.hero;
    for(const u of w.units){if(!u.joined||!u.alive||u.leave||!/run|stand/.test(u.state)||hypot(u.x-h.x,u.z-h.z)<(u.wing?32:24))continue;
      let best=null,bd=1e9;for(const f of files)if(f.side===u.side&&!routed.has(f.lane)){const z=f.fix??front(f.x)+(f.side?-1:1)*f.gap,d=abs(f.x-u.x)*2+abs(z-u.z);if(d<bd){bd=d;best=f}}
      if(!best||bd>30)continue;
      join?.(u,u.lane,-1);u.alive=false;u.done=true;
      const m=man(u.side,u.kind,u.x,u.z);m.yaw=u.yaw;let i=best.men.findIndex(o=>u.side?o.z<u.z:o.z>u.z);best.men.splice(i<0?best.men.length:i,0,m)}
  }
  function tick(dt){
    clock+=dt;wake(dt);engage(dt);settle(dt);
    for(const f of files){
      const dir=f.side?-1:1,fled=f.side===1&&routed.has(f.lane),won=f.side===0&&routed.has(f.lane);
      const zc=f.fix??front(f.x)+(f.line?1.2*sin(f.x*.13+clock*.25):0);
      // Far off, a man in the front rank goes down when the one across from him lands his blow; more where his side is losing.
      if(f.line&&!fled&&!f.hot&&f.men.length){const p=f.side?press[f.lane]:100-press[f.lane],u=f.men[0];
        if(u.state==='hit'){if(u.t>.42){u.state='attack';u.t=0;if(Math.random()<.3+p/250)fall(f)}}
        else if(Math.random()<dt*.16*(.4+p/60)){u.state='hit';u.t=0;u.flash=.5}}
      f.men.forEach((u,r)=>{
        u.t+=dt;if(u.flash)u.flash=max(0,u.flash-dt*3);
        const ax=f.x-u.x;if(abs(ax)>.3)u.x+=sign(ax)*min(abs(ax),dt*2.2);
        if(fled){u.state='run';u.yaw=PI;u.z-=dt*(5.5+u.seed%1);if(u.z<F.n-70)u.gone=true;return}
        const tz=zc+dir*(f.gap+(f.hot?6.5:0)+r*1.45)-(won?7:0),dz=tz-u.z;
        if(abs(dz)>.35){u.state='run';u.z+=sign(dz)*min(abs(dz),dt*3.4);u.yaw=dz>0?0:PI}
        else{u.yaw=f.side?0:PI;if(u.state==='hit'&&!f.hot);else if(f.line&&r===0&&!won&&!f.hot){if(u.state!=='attack'){u.state='attack';u.t=u.seed%u.k.dur}else if(u.t>u.k.dur)u.t-=u.k.dur}else u.state='stand'}
      });
      if(fled)f.men=f.men.filter(u=>!u.gone);
    }
    for(const u of fallen){u.deadT+=dt;u.t+=dt;if(u.state==='air'&&u.t>.35){u.state='down';u.t=0}}
    while(fallen.length&&fallen[0].deadT>9)fallen.shift();
  }
  const all=function*(){for(const f of files)yield* f.men;yield* fallen};
  return {tick,press,meet,send,all,front,count:()=>files.reduce((n,f)=>n+f.men.length,0),
    // The enemy at this front breaks and runs; the Tang files there step up to where the line was.
    rout(i){routed.add(i)},
    set join(fn){join=fn},
    rally(i){routed.delete(i)}};
}
