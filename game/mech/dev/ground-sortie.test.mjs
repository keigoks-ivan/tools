import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { World } from '../env.js';
import { GroundRoute, crewPath } from '../ground-routes.mjs';
import { buildFootSite } from '../ground-scenery.mjs';
import { HillsideFront } from '../hillside-front.mjs';
import { LandingFront } from '../landing-front.mjs';
import { buildHillside } from '../hillside-art.mjs';
import { hx } from '../hillside-layout.mjs';
import { STAGES } from '../combat.js';

const at=([x,z])=>new Vector3(x,0,z);
const silent=()=>{};
test('only the two Kobe frontlines deploy a ground team',()=>{
  assert.deepEqual(STAGES.flatMap((s,i)=>s.ground?[i+1]:[]),[3,7]);
});
for(const landing of [false,true])for(const wing of [0,1]){
  const r=new GroundRoute(landing),map=r.map,choice=map.forks[wing];
  test(choice.name+' needs the proper interaction, opens the actual gate and waits for both people',()=>{
    const scene=new Group();
    const w={height:()=>0,nearBoxes:()=>[],landingSite:{floorAt:()=>-Infinity}};
    const site=buildFootSite(w,scene,r);
    assert(!r.advance(at(map.start),true));
    assert(!r.advance(at(choice.panel),true,choice.panel));
    const first=landing?map.relay:map.shelter;
    assert(!r.advance(at(first),landing,landing?null:first));
    assert(r.advance(at(first),!landing,landing?first:null));
    assert(!r.advance(at(choice.exit),true));
    assert(r.advance(at(map.breach)));
    if(!landing){
      assert(!r.advance(at(choice.panel),true));
      if(wing){
        assert(r.advance(at(map.siren),true));
        assert.equal(r.signal,'decoy');
      }else{
        r.designate(.45,true);r.designate(.1,false);
        assert(!r.advance(at(map.breach)));
        r.designate(.75,true);assert(r.advance(at(map.breach)));
        assert.equal(r.signal,'marked');
      }
    }
    const [x,z]=choice.panel;
    const pos=at([x-2,z]);
    assert(!r.advance(pos,choice.shoot,choice.shoot?null:choice.panel));
    const aim=site.solid.ray(new Vector3(x-18,1.6,z),new Vector3(1,0,0),30);
    if(choice.shoot)assert.strictEqual(aim.b.panel,choice.panel);
    assert(r.advance(pos,!choice.shoot,choice.shoot?aim.b.panel:null));
    assert.equal(r.fork.id,choice.id);
    assert(!r.advance(at(choice.exit),true,null,false));
    const gate=landing?-63:-177;
    const blocked=f=>site.solid.pushOut(new Vector3(gate,0,f.panel[1]),.34);
    assert(blocked(choice));
    site.update(1.6);
    assert(!blocked(choice));assert(blocked(map.forks[1-wing]));
    if(landing){
      assert(!r.advance(at(choice.exit),true,null,true));
      assert(r.advance(at(choice.cross)));
      assert(r.advance(at(choice.approach)));
      assert(!r.advance(at(choice.console),true,null,false,wing?3:0));
      assert(r.advance(at(choice.console),true,null,false,choice.level));
      assert(site.solid.pushOut(at([43,0]),.34));
      site.update(2,false);assert(!site.passageOpen);
      site.update(2,true);assert(site.passageOpen);
      assert(!site.solid.pushOut(at([43,0]),.34));
      assert.equal(site.solid.floorAt(23,-18,3.1),3.07);
      assert.equal(site.solid.floorAt(14,-18,2),1.57);
      assert(site.solid.pushOut(at([15,18]),.34,0,1.74));
      assert(!site.solid.pushOut(at([15,18]),.34,0,1.2));
    }
    assert(!r.advance(at(choice.exit),true,null,false));
    for(const s of [-1,1]){
      let prev=at(landing?[-370,s*2]:[-293,-3+s*.6]);
      for(const wp of [...crewPath(landing,s),...crewPath(landing,s,choice)]){
        const next=at(wp),steps=Math.ceil(next.distanceTo(prev)*8);
        for(let i=1;i<=steps;i++){
          const p=prev.clone().lerp(next,i/steps);
          p.y=site.solid.ground(p.x,p.z);
          assert(!site.solid.pushOut(p,.32,p.y+.05,p.y+1.81,0),'crew blocked near '+p.toArray());
        }
        prev=next;
      }
    }
    assert(r.advance(at(choice.exit),false,null,true));
    assert(r.done);assert.equal(r.goals.length,0);
    assert(!r.advance(at(choice.exit),false,null,true));
    site.dispose();assert.equal(scene.children.length,0);
  });
}
const fixture=()=>({player:{pos:new Vector3(),ap:1200,apMax:9000},world:{height:()=>0,addCollider:silent},
  say:silent,lines:silent,note:silent,rifle:{},stats:{}});
test('the ridge changes actual ambulance positions and capacity, road adds a moving tank on retries',()=>{
  for(const id of ['ridge','road']){
    const C=fixture();
    C.world.hillsideSite=buildHillside(C.world,new Group());
    C.cp={sec:1,groundRoute:id};
    const f=new HillsideFront(C,{sec:1});
    f.unit=()=>({goal:new Vector3()});
    f.begin();
    assert.equal(f.integrity,id==='ridge'?4:3);
    assert.equal(f.tanks.length,id==='ridge'?2:3);
    assert.equal(C.world.hillsideSite.convoyPosition.z<0,id==='ridge');
    f.echelon=3;f.resupply=silent;f.pressure();
    assert.equal(C.cp.groundRoute,id);
    C.world.hillsideSite.dispose();
  }
});
test('the ambulance clears cover all the way up the ridge and through the tunnel',()=>{
  const w=Object.assign(Object.create(World.prototype),{boxes:[],grid:new Map(),cellSize:50,height:()=>0});
  const site=buildHillside(w,new Group());
  site.reset(0,'ridge');site.advance(8);
  for(let i=0;i<9000&&!site.evacuated;i++){
    site.update(1/60);
    assert(!w.collide(site.convoyPosition,2.4,0),'blocked near '+site.convoyPosition.toArray());
  }
  assert(site.evacuated);site.dispose();
});
test('a landing route blocks only the selected heavy reinforcement after a checkpoint restore',()=>{
  for(const id of ['left','right',null]){
    const C=fixture();C.groundRoute=id;
    C.world.landingSite={doors:{reset:silent},setPose:silent};
    const saved=new LandingFront(C,{sec:0});
    saved.groundRoute=id;saved.checkpoint(1,-171,0);
    delete C.groundRoute;
    const f=new LandingFront(C,{sec:1});
    f.unit=()=>({entity:{},goal:new Vector3()});f.hayabusa=f.unit();f.ikaru=f.unit();
    f.prepare();f.begin();
    assert.equal(f.wallGuards.left.length,id==='left'?1:2);
    assert.equal(f.wallGuards.right.length,id==='right'?1:2);
  }
});

test('only the machine diverted by the alarm returns on the hillside on a retry',()=>{
  for(const groundSignal of ['marked','decoy']){
    const C=fixture();C.cp={sec:1,groundRoute:'ridge',groundSignal};
    C.world.hillsideSite={reset:silent,signal:silent};
    const f=new HillsideFront(C,{sec:1});
    f.unit=()=>({goal:new Vector3()});
    f.begin();f.deploy(f.posts[0]);
    const entries=f.reinforcements.pending.filter(({def})=>def.x===hx(-119)+13);
    assert.equal(entries.length,groundSignal==='marked'?0:1);
  }
});

test('both inland routes replace the entire shore fight and restore in the chosen lane',()=>{
  for(const groundRoute of ['left','right']){
    const C=fixture(),s=groundRoute==='left'?-1:1;
    C.world.landingSite={doors:{reset:silent},setPose:silent};
    C.cp={sec:0,x:47,z:s*4.16,groundRoute};
    C.player.pos.set(C.cp.x,0,C.cp.z);
    const create=()=>{
      const f=new LandingFront(C,{sec:C.cp.sec});
      f.unit=(kind,x,z,friendly,post)=>({entity:{},kind,post,goal:new Vector3(),pos:at([x,z]),mech:{motion:{signalAdvance:silent}}});
      f.ikaru=f.unit('ally',45,-17);f.hayabusa=f.unit('ally',45,17);
      f.stepBattle=silent;f.relayFire=silent;
      f.prepare();f.begin();
      return f;
    };
    let f=create();
    const clear=()=>{
      f.defenders.forEach(a=>{a.entity.dead=true;});
      f.reinforcements.pending.length=0;
      C.player.pos.copy(f.marker);
      f.update(.1);
    };
    assert.equal(f.phase,'quay');assert(f.ashore);assert.equal(C.player.pos.x,47);
    assert(f.defenders.every(a=>a.pos.x>47));
    assert.equal(f.defenders.length,3);clear();
    assert.equal(f.phase,'flank');assert.equal(f.defenders.length+f.reinforcements.pending.length,9);
    clear();
    assert.equal(f.phase,'junction');assert.equal(C.cp.lane,groundRoute);
    assert(C.cp.x>47);assert.equal(C.cp.sec,1);assert.equal(C.cp.z*s,70);
    f=create();
    assert.equal(f.phase,'junction');assert.equal(f.defenders[2].kind,s<0?'tank':'brawler');
    clear();
    assert.equal(f.phase,'inland');assert.equal(f.defenders.length+f.reinforcements.pending.length,5);
    clear();
    assert.equal(f.phase,'yard');assert.equal(C.cp.sec,2);assert.equal(C.cp.x,135);
    f=create();
    assert.equal(f.phase,'yard');assert(f.defenders.every(a=>a.pos.x>C.cp.x));
    clear();
    assert.equal(f.phase,'boss');
  }
});
