import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Player } from '../player.js';
import { FLIGHT, airInterceptHeight, rayCapsule } from '../flight.mjs';
import { Input } from '../input.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const idle={mx:0,my:0,lookX:0,lookY:0};
function fixture() {
  const mech={root:new T.Group(),legYaw:0};let land=0;
  const world={height:()=>0,support:()=>0,collide:()=>false,stomp:()=>{}};
  const p=new Player(mech,world,{land:()=>land++});
  return {p,world,land:()=>land};
}
const step=(p,seconds,input={},dt=1/60)=>{for(let i=0;i<Math.round(seconds/dt);i++)p.update(dt,{...idle,...input});};

test('T takes off; neutral flight holds altitude, climb and descent use separate controls at 30/60 Hz',()=>{
  for(const dt of [1/30,1/60]) {
    const {p,land}=fixture();p.update(dt,{...idle,flight:true});step(p,2,{},dt);
    assert(p.flying&&!p.grounded&&p.pos.y>6);const y=p.pos.y;step(p,3,{},dt);
    assert(Math.abs(p.pos.y-y)<.2&&Math.abs(p.vel.y)<.1,'定高不能持續漂移');
    step(p,1,{hover:true},dt);assert(p.pos.y>y+15);step(p,1,{},dt);
    step(p,4,{descend:true},dt);assert(p.grounded&&!p.flying&&land()===1);
    step(p,1,{},dt);assert(p.pos.y===0&&p.vel.y===0);
  }
});
test('legacy held jump enters flight, toggle cancels even while climb remains held',()=>{
  const {p}=fixture();p.update(1/60,{...idle,jump:true,hover:true});step(p,1,{hover:true});assert(p.flying);
  p.update(1/60,{...idle,flight:true,hover:true});assert(!p.flying);step(p,.1,{hover:true});assert(!p.flying);
});
test('boost drains EN and forces a descent; low EN cannot re-enable flight or climb immediately',()=>{
  const {p}=fixture();p.update(1/60,{...idle,flight:true});step(p,1,{hover:true});
  let peak=0;
  for(let i=0;i<1800;i++){   // 巡航耗能改低，滿能量約能飛半分鐘
    p.update(1/60,{...idle,my:1,boost:true,hover:true});peak=Math.max(peak,p.speed);}
  assert(peak>60&&p.en>=0&&p.en<=100&&p.flightCut&&!p.flying);
  p.en=2;p.overheat=0;p.update(1/60,{...idle,flight:true});assert(!p.flying);
});
test('stationary flight recovers EN, altitude has a ceiling, restart and blocked movement remain safe',()=>{
  const {p}=fixture();p.pos.y=200;p.grounded=false;p.airT=2;p.update(1/60,{...idle,flight:true});p.en=35;
  step(p,2);assert(p.en>40);
  p.odT=40;step(p,18,{hover:true});assert(p.pos.y<=FLIGHT.ceiling+.2&&p.pos.y>FLIGHT.ceiling-1);
  p.dash(V(0,1,1).normalize(),105,.4);step(p,.3);assert(p.pos.y<=FLIGHT.ceiling,'突進也遵守飛行高度上限');
  p.update(1/60,{...idle,flight:true,flightBlocked:true});assert(!p.flying);
  step(p,8);assert(p.grounded);
});
test('flight respects wall collision and roof landing; air dash follows height as well as horizontal direction',()=>{
  const {p,world}=fixture();world.collide=pos=>{if(pos.z>30){pos.z=30;return true;}return false;};
  world.support=(x,z)=>z>=20?12:0;p.pos.set(0,35,0);p.grounded=false;p.airT=2;p.update(1/60,{...idle,flight:true});
  step(p,3,{my:1});assert(p.pos.z<=30);
  p.dash(V(0,1,1).normalize(),105,.4);const y=p.pos.y;step(p,.2);assert(p.pos.y>y+10&&p.dashV.y>60);
  p.dashT=0;step(p,4,{descend:true});assert(p.grounded&&p.pos.y===12);
});
test('three-dimensional beam capsule intersection covers vertical fire without false hits beyond range',()=>{
  const cap={x:0,z:0,y0:100,y1:117,r:3};
  assert.equal(rayCapsule(V(0,0,0),V(0,1,0),cap,200),97);
  assert.equal(rayCapsule(V(0,200,0),V(0,-1,0),cap,200),80);
  assert.equal(rayCapsule(V(0,0,0),V(0,1,0),cap,90),-1);
  assert.equal(rayCapsule(V(4,0,0),V(0,1,0),cap,200),-1);
  assert.equal(rayCapsule(V(0,108,-30),V(0,0,1),cap,100),27);
  assert.equal(rayCapsule(V(0,108,0),V(0,1,0),cap,100),0);
});
test('air interception clears roofs, separates altitude bands and respects ceiling without terrain searches',()=>{
  const a=airInterceptHeight(0,20,100,-1,3),b=airInterceptHeight(0,20,100,1,3);
  assert(a>70&&b>100&&b-a>20);
  assert(airInterceptHeight(0,90,40,-1,0)>=112);
  assert(airInterceptHeight(200,600,900,1,0)<=450);
});
test('flight input uses one key edge; Ctrl/C descent does not become another jump',()=>{
  const i=Object.assign(Object.create(Input.prototype),{keys:new Set(['KeyT','ControlLeft']),down:new Set(['KeyT']),up:new Set(),touch:{on:false},mdx:0,mdy:0,shiftT:0,sens:1});
  assert(i.state(1/60).flight&&i.state(1/60).descend&&!i.state(1/60).jump);
  i.endFrame();assert(!i.state(1/60).flight&&i.state(1/60).descend);
});

test('bay emergency glide stays off the seabed, can restart and land beyond the west quay',()=>{
  for (const dt of [1/30,1/60]) {
    const {p,world,land}=fixture();
    world.fieldRoute={bayCrossing:true};
    world.height=world.support=x=>Math.abs(x)<420?-8:0;
    p.pos.set(5,36,350); p.grounded=false; p.flying=true; p.flightAltitude=36; p.en=0;   // 懸停不再耗能，直接從斷能開始
    step(p,3,{},dt);
    assert(!p.grounded&&!p.flying&&p.pos.y>=0&&p.pos.y<1&&land()===0);
    assert(p.en>=FLIGHT.restartEN);
    assert(Math.abs(p.clearance - p.pos.y - 1.5)<.001);
    p.update(dt,{...idle,flight:true});
    step(p,1,{hover:true},dt);
    assert(p.flying&&p.pos.y>8);
    p.pos.x=-424;
    step(p,3,{descend:true},dt);
    assert(p.grounded&&!p.flying&&land()===1);
    world.fieldRoute={}; p.pos.x=0;
    step(p,2,{},dt);
    assert(p.grounded&&p.pos.y===-8);
  }
});

test('high-speed cruise reaches its speed quickly, carries a full charge across several zones and hard turns cost far more',()=>{
  const fly=(input)=>{const {p,world}=fixture();world.bounds={x0:-1e5,x1:1e5,z0:-1e5,z1:1e5};p.update(1/60,{...idle,flight:true});step(p,3,{hover:true});p.en=100;p.vel.set(0,0,0);p.pos.set(0,p.pos.y,0);
    let t=0,to=0;while(p.flying&&t<90){p.update(1/60,{...idle,...input});t+=1/60;if(!to&&p.speed>=FLIGHT.boost*.95)to=t;}return {p,t,to,d:Math.hypot(p.pos.x,p.pos.z)};};
  const cruise=fly({my:1,boost:true}),turn=fly({my:1,boost:true,lookX:.035});
  assert(cruise.to>.8&&cruise.to<1.8,'加速要有重量但不拖');
  assert(cruise.t>22&&cruise.d>2800,'滿能量要能橫越好幾個戰區');
  assert(turn.t<cruise.t/3,'急轉要大量耗能');
  assert(fly({my:1}).t>55);
});
test('at cruise speed the airframe never crosses a thin wall, sinks into a hill or bypasses the map edge, even at 20 Hz',()=>{
  for(const dt of [1/60,1/20]) {
    const {p,world,land}=fixture();
    world.collide=(pos)=>{if(pos.z>297&&pos.z<303.4+.6&&pos.x<50){pos.z=pos.z<300.5?296.6:304;return true;}return false;};
    p.pos.set(0,60,0);p.grounded=false;p.airT=2;p.update(dt,{...idle,flight:true});step(p,6,{my:1,boost:true},dt);
    assert(p.pos.z<300,'薄牆');
    const b=fixture(),hill=(x,z)=>Math.max(0,Math.min(90,(z-200)*.42));b.world.height=b.world.support=hill;b.world.bounds={x0:-100,x1:100,z0:-100,z1:900};
    b.p.pos.set(0,14,0);b.p.grounded=false;b.p.airT=2;b.p.update(dt,{...idle,flight:true});let low=99;
    for(let i=0;i<9/dt;i++){b.p.update(dt,{...idle,my:1,boost:true});low=Math.min(low,b.p.pos.y-hill(0,b.p.pos.z));}
    assert(low>=0&&b.p.flying&&b.land()===0&&b.p.pos.z===900,'貼坡飛行 '+low);
  }
});
test('an air dodge adds to the cruise instead of braking it',()=>{
  const {p}=fixture();p.update(1/60,{...idle,flight:true});step(p,2,{hover:true});p.en=100;step(p,3,{my:1,boost:true});
  p.update(1/60,{...idle,mx:1,qb:true});assert(p.vel.z>90&&Math.abs(p.vel.x)>40&&p.speed<=FLIGHT.boost+.1);
});
test('dash and flight share one key: look up to lift off, the view steers height, releasing low lands without another key',()=>{
  const {p,land}=fixture(),hold={my:1,boost:true};
  step(p,1,hold);assert(p.grounded&&!p.flying,'平視衝刺留在地面');
  p.pitch=.7;step(p,1,{...hold,fire:true});assert(p.grounded,'抬頭開火不會誤飛');
  step(p,2,hold);assert(p.flying&&p.pos.y>40);
  p.pitch=0;step(p,.6,hold);const y=p.pos.y;step(p,2,hold);assert(Math.abs(p.pos.y-y)<3,'平視就平飛');
  p.pitch=-.6;step(p,.5,{...hold,lockHold:true});assert(p.pos.y>y-3,'空中低頭鎖定不會俯衝');
  step(p,4,hold);assert(p.flying&&p.pos.y<FLIGHT.settle&&p.pos.y>1,'俯衝到低空會拉平');
  p.pitch=0;step(p,3,{});assert(p.grounded&&!p.flying&&land()===1);
});
test('releasing the dash up high hovers; a jump during a dash also takes off; blocked flight stays blocked',()=>{
  const {p}=fixture(),hold={my:1,boost:true};p.pitch=.7;step(p,2.5,hold);p.pitch=0;step(p,2,{});
  const y=p.pos.y;assert(p.flying&&y>FLIGHT.settle);step(p,2,{});assert(Math.abs(p.pos.y-y)<1);
  const b=fixture().p;step(b,.5,hold);b.update(1/60,{...idle,...hold,jump:true});assert(b.flying);
  const c=fixture().p;c.pitch=.9;step(c,1,{...hold,flightBlocked:true});c.update(1/60,{...idle,...hold,flightBlocked:true,jump:true});assert(!c.flying);
});
