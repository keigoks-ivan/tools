// host.js: the armies beyond reach. Thousands of men who stand in their files, push at the line and fall,
// so a great battle looks great. Nobody can strike them and they strike nobody: war.js never sees them.
// On the flanks, past the edge of the field, the two lines meet and grind; behind each army its next ranks wait.
const {sin,min,max,abs,PI,floor,sign,hypot}=Math;
const KINDS={0:['spear','spear','guard','blade','spear','archer'],1:['spear','guard','spear','blade','spear','archer']};

export function host(w,{wide=100,deep=9,back=8,far=8,small=false}={}){
  const F=w.field,files=[],fallen=[];let id=90000,clock=0;
  if(small){wide=min(wide,50);deep=min(deep,6);back=min(back,4);far=min(far,5)}
  const lanes=()=>[...w.lanes].sort((a,b)=>a.x-b.x);
  // Where the two lines meet at this x: between two fronts it bends from one to the other.
  const front=x=>{const L=lanes();if(x<=L[0].x)return L[0].front;const e=L[L.length-1];if(x>=e.x)return e.front;
    for(let i=1;i<L.length;i++)if(x<=L[i].x){const a=L[i-1],b=L[i],k=(x-a.x)/(b.x-a.x);return a.front+(b.front-a.front)*k}return e.front};
  const nearest=x=>{let best=0,d=1e9;w.lanes.forEach((L,i)=>{const e=abs(L.x-x);if(e<d){d=e;best=i}});return best};
  const man=(side,kind,x,z)=>{const seed=((id*7919)%997)/97;return {host:true,id:id++,side,kind,x,z,y:0,yaw:side?0:PI,state:'stand',t:seed,seed,size:.96+seed*.008,flash:0,fade:1,k:{dur:.8+(seed%1)*.35}}};
  const file=(side,x,ranks,gap,line)=>{const f={side,x,gap,line,lane:nearest(x),men:[],out:false};
    const zc=front(x),dir=side?-1:1;
    for(let r=0;r<ranks;r++)f.men.push(man(side,KINDS[side][(r+floor(abs(x)))%6],x+((r*37)%5-2)*.09,zc+dir*(gap+r*1.45)));
    files.push(f)};
  // The flanks: the battle runs on past both edges of the field.
  for(const s of [-1,1])for(let x=F.w+3;x<F.w+wide;x+=1.45)for(const side of [0,1])file(side,s*x,deep,1.0,true);
  // Behind each army, close-packed blocks wait their turn.
  for(let x=-F.w+1;x<F.w;x+=1.42){file(1,x,back,18,false);file(0,x,back,20,false)}
  // Far off, the enemy's main body: block after block to the edge of sight, waiting to be thrown in.
  for(let b=-5;b<=5;b++)for(let k=0;k<15;k++){const x=b*30+(k-7)*1.4;file(1,x,far,66+abs(b)*3,false)}
  // How hard each side is pressed at each front (0 Tang pressed flat, 100 the enemy is), as the battle reports it.
  const press=w.lanes.map(()=>50),routed=new Set();
  function fall(f){
    const u=f.men.shift();if(!u)return;u.state='air';u.t=0;u.spin=0;u.dead=true;u.deadT=0;fallen.push(u);
    const last=f.men[f.men.length-1],dir=f.side?-1:1;f.men.push(man(f.side,KINDS[f.side][id%6],f.x,(last?last.z:front(f.x))+dir*1.45));
  }
  // Whoever charges into a block finds real men there: those within reach step out of the picture and into the fight,
  // and the files behind close up, so the block is a wall you cut into rather than scenery.
  let join=null,flow=0;
  function wake(dt){
    const h=w.hero;flow=min(4,flow+dt*5);if(!h||h.hp<=0||flow<1)return;
    let live=0;for(const u of w.units)if(u.alive)live++;let room=min(floor(flow),(w.crowd||210)+130-live);if(room<=0)return;
    for(const f of files){if(f.side!==1||abs(f.x)>F.w-1||abs(f.x-h.x)>9)continue;
      for(let r=0;r<f.men.length&&room>0;r++){const u=f.men[r];if(hypot(u.x-h.x,u.z-h.z)>7.5)continue;
        f.men.splice(r--,1);room--;flow--;
        const v=w.spawn(1,u.kind,u.x,u.z,{lane:f.lane,chase:true});v.state='stand';v.yaw=u.yaw;join?.(v,f.lane);w.joined=(w.joined||0)+1;
        const last=f.men[f.men.length-1];f.men.push(man(1,KINDS[1][id%6],f.x,(last?last.z:u.z)-1.45))}}
  }
  function tick(dt){
    clock+=dt;wake(dt);
    for(const f of files){
      const dir=f.side?-1:1,fled=f.side===1&&routed.has(f.lane),won=f.side===0&&routed.has(f.lane);
      const zc=front(f.x)+(f.line?1.2*sin(f.x*.13+clock*.25):0);
      // Men in the front rank of a flank fall now and then; more where their side is losing.
      if(f.line&&!fled&&f.men.length){const p=f.side?press[f.lane]:100-press[f.lane];if(Math.random()<dt*.035*(.3+p/40))fall(f)}
      f.men.forEach((u,r)=>{
        u.t+=dt;
        if(fled){u.state='run';u.yaw=PI;u.z-=dt*(5.5+u.seed%1);if(u.z<F.n-70)u.gone=true;return}
        const tz=zc+dir*(f.gap+r*1.45)-(won?7:0),dz=tz-u.z;
        if(abs(dz)>.35){u.state='run';u.z+=sign(dz)*min(abs(dz),dt*3.4);u.yaw=dz>0?0:PI}
        else{u.yaw=f.side?0:PI;if(f.line&&r===0&&!won){if(u.state!=='attack'){u.state='attack';u.t=u.seed%u.k.dur}else if(u.t>u.k.dur)u.t-=u.k.dur}else u.state='stand'}
      });
      if(fled)f.men=f.men.filter(u=>!u.gone);
    }
    for(const u of fallen){u.deadT+=dt;u.t+=dt;if(u.state==='air'&&u.t>.35){u.state='down';u.t=0}}
    while(fallen.length&&fallen[0].deadT>9)fallen.shift();
  }
  const all=function*(){for(const f of files)yield* f.men;yield* fallen};
  return {tick,press,all,front,count:()=>files.reduce((n,f)=>n+f.men.length,0),
    // The enemy at this front breaks and runs; the Tang files there step up to where the line was.
    rout(i){routed.add(i)},
    set join(fn){join=fn},
    rally(i){routed.delete(i)}};
}
