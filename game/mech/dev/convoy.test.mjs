import test from 'node:test';
import assert from 'node:assert/strict';
import {BLOCK,Trail,choices,deal,linkKey,same,streetMap} from '../kl/convoy-map.mjs';
import {PLANS} from '../kl/convoy-stages.mjs';
import {RUN,transfer} from '../kl/convoy-run.mjs';
import {KL_STAGES} from '../kl/campaign.mjs';

test('八關都是帶車隊，每段終點都開得到、頭目守在出口',()=>{
  assert.equal(KL_STAGES.length,8);
  for(const s of KL_STAGES){
    const id=s.route.district,P=PLANS[id],map=streetMap(id);assert.ok(s.front&&P,id);assert.ok(!s.route.fork);
    const linked=(a,b)=>map.near(a).some(n=>same(n,b));
    let at=P.start;
    // 出發點後面要有路讓車隊排隊；地圖邊緣外也有街道
    assert.ok(Math.abs(P.from[0]-P.start[0])+Math.abs(P.from[1]-P.start[1])===1,id);
    for(const L of P.legs){
      assert.ok(L.tip.length<=14&&L.name.length<=8);
      if(L.type==='drive'){const d=map.reach(L.to).get(at.join());assert.ok(d>=2&&d<=8,`${id} ${L.name} ${d}`);at=L.to;}
      if(L.type==='boss')assert.ok(linked(at,L.exit),id+' 出口');
    }
    assert.equal(P.legs.at(-1).type,'boss');
  }
});
test('隨便怎麼選都到得了終點，兩條路以上內容一定不同',()=>{
  for(const [id,P] of Object.entries(PLANS))for(let run=0;run<400;run++){
    const map=streetMap(id);let from=P.from,at=P.start;
    for(const L of P.legs.filter(L=>L.type==='drive')){
      const used=new Set([linkKey(from,at)]);let slack=2,n=0;
      while(!same(at,L.to)){
        const o=deal(choices(map,from,at,L.to,used,slack));assert.ok(o.length,`${id} ${at}`);
        if(o.length>1)assert.notEqual(o[0].kind,o[1].kind);
        const pick=o[Math.floor(Math.random()*o.length)];slack-=Math.max(0,pick.d-o[0].d);used.add(linkKey(at,pick.n));from=at;at=pick.n;assert.ok(++n<20,id);
      }
    }
  }
});
test('行車線連續、靠左、不跳點',()=>{
  const t=new Trail(6);t.start([-1,0],[0,0]);t.turn([-1,0],[0,0],[0,1]);t.turn([0,0],[0,1],[-1,1]);t.turn([0,1],[-1,1],[-2,1]);
  for(let i=1;i<t.pts.length;i++)assert.ok(Math.hypot(t.pts[i].x-t.pts[i-1].x,t.pts[i].z-t.pts[i-1].z)<1.01);
  const p=t.at(60);assert.ok(Math.abs(p.z+6)<.01&&p.dx>.99);
  const q=t.at(t.length);assert.ok(Math.abs(q.z-(BLOCK+6))<.01&&q.dx<-.99);
});
test('車毀時六成的人換車，不會超載',()=>{
  const buses=[0,1,2,3].map(i=>({i,pax:24,live:true}));buses[1].live=false;
  const r=transfer(buses,buses[1]);
  assert.equal(r.moved+r.gone,24);assert.equal(r.moved,Math.round(24*RUN.save));assert.equal(buses[1].pax,0);
  buses.forEach(b=>assert.ok(b.pax<=RUN.bus.seats));
  const full=[{i:0,pax:44,live:true},{i:1,pax:30,live:false}];assert.equal(transfer(full,full[1]).moved,0);
});
