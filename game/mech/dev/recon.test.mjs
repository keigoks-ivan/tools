import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Contacts, Scout } from '../zero/recon.js';
import { DRONE } from '../zero/drone.mjs';
import { HUD } from '../zero/hud.js';
import { Solid } from '../zero/kit.js';
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
function fixture() {
  const G = { scene:new T.Scene(), player:{pos:V(),vel:V(),yaw:0,eyeH:1.6,dead:false}, vm:{busy:false}, hud:{note(){}}, solid:{sees:()=>true,pushOut:()=>false,floorAt:()=>0,ray:()=>null}, enemies:[] };
  return G;
}
test('radar only acquires in-frame visible enemies and keeps an unmoving last known contact through walls', () => {
  const G=fixture(),camera=new T.PerspectiveCamera(72,1,.05,400);camera.position.set(0,1.6,0);camera.lookAt(0,1.6,10);camera.updateMatrixWorld();
  const front={id:1,pos:V(0,0,20),type:'trooper'},behind={id:2,pos:V(0,0,-10)},outside={id:3,pos:V(20,0,8)};G.enemies.push(front,behind,outside);
  const C=new Contacts();C.update(.25,G,camera);assert.deepEqual([...C.items.keys()],[1]);
  G.solid.sees=()=>false;front.pos.x=8;C.update(1,G,camera);assert.equal(C.items.get(1).p.x,0);assert(!C.items.get(1).fresh);
  C.update(60,G,camera);assert.equal(C.items.size,1);assert.equal(C.items.get(1).p.x,0);assert(!C.items.get(1).fresh);
  front.dead=true;C.update(.01,G,camera);assert.equal(C.items.size,0);
});
test('radar removes defeated actors but does not reveal previously unseen reinforcements', () => {
  const C=new Contacts(),G=fixture(),e={id:1,pos:V()};C.reveal(e,0);G.enemies=[{...e,dead:true},{id:2,pos:V(5,0,5)}];C.update(.01,G,{});assert.equal(C.items.size,0);
});
test('scout A/D strafe follows screen left/right at every heading', () => {
  for (const yaw of [0, .7, Math.PI / 2, Math.PI, -2]) for (const mx of [-1, 1]) {
    const G=fixture(),S=new Scout(G),camera=new T.PerspectiveCamera(72,1,.05,400);camera.rotation.order='YXZ';G.player.yaw=yaw;assert(S.toggle());S.camera(camera);
    const right=V().setFromMatrixColumn(camera.matrixWorld,0),start=S.pos.clone();S.update(.1,{mx});
    assert(S.pos.clone().sub(start).dot(right)*mx>.3,`heading ${yaw}, input ${mx}`);
  }
});
test('radar detects an exposed animated chest when the head is hidden, without seeing through cover', () => {
  const G=fixture(),camera=new T.PerspectiveCamera(72,1,.05,400);camera.position.set(0,3,0);camera.lookAt(0,1,20);camera.updateMatrixWorld();
  const head=V(0,1,20),chest=V(0,.65,20),e={id:1,pos:V(0,0,20),type:'trooper',s:{headPos:out=>out.copy(head),chestPos:out=>out.copy(chest)}};G.enemies=[e];
  G.solid=new Solid();G.solid.add({x0:-1,x1:1,y0:.9,y1:1.6,z0:19.5,z1:20.5});
  const C=new Contacts();C.update(.25,G,camera);assert(C.items.has(1),'visible chest acquires crouched enemy');
  C.reset();G.solid.add({x0:-2,x1:2,y0:0,y1:5,z0:8,z1:9});C.update(.25,G,camera);assert.equal(C.items.size,0,'fully hidden enemy stays unknown');
});
test('radar detects enemies at the visible edge of a wide camera', () => {
  const G=fixture(),camera=new T.PerspectiveCamera(72,3,.05,400);camera.position.set(0,1.6,0);camera.lookAt(0,1.6,10);camera.updateMatrixWorld();
  G.enemies=[{id:1,pos:V(37,0,20),type:'trooper'}];const C=new Contacts();C.update(.25,G,camera);assert(C.items.has(1));
});
test('radar blips match screen side and remain visible at acquisition range', () => {
  for(const yaw of [0,.7,Math.PI / 2,Math.PI]) {
    const camera=new T.PerspectiveCamera(72,1,.05,400);camera.rotation.order='YXZ';camera.rotation.set(0,yaw+Math.PI,0);camera.updateMatrixWorld();
    const right=V().setFromMatrixColumn(camera.matrixWorld,0),forward=camera.getWorldDirection(V()),arcs=[];
    const x=new Proxy({arc:(...args)=>arcs.push(args)},{get:(o,k)=>o[k]||(()=>{})});
    const G=fixture();G.scout={active:true,pos:V(),yaw,battery:45};G.contacts={now:0,items:new Map([[1,{p:right.clone().multiplyScalar(20).addScaledVector(forward,10),t:0,fresh:true}],[2,{p:forward.clone().multiplyScalar(95),t:0,fresh:true}]])};
    HUD.prototype._radar.call({x},800,700,G);const blips=arcs.filter(a=>a[2]===3);assert(blips[0][0]>0,'enemy on screen right plots right');assert(blips[0][1]<0,'enemy in front plots above');assert(Math.hypot(blips[1][0],blips[1][1])<52,'95 m contact not clipped by radar rim');
  }
});
test('last known contacts survive streamed model removal, then clear on confirmed death or reset', () => {
  const G=fixture(),C=new Contacts(),camera=new T.PerspectiveCamera(72,1,.05,400),e={id:7,pos:V(12,0,20)};G.enemies=[e];C.reveal(e,0);
  G.enemies=[];const record={data:{id:7},dead:false,pos:V(70,0,20)};G.patrols={records:[record]};C.update(60,G,camera);
  assert(C.items.has(7));assert.equal(C.items.get(7).p.x,12);assert(!C.items.get(7).fresh);
  record.dead=true;C.update(.01,G,camera);assert.equal(C.items.size,0);
  G.enemies=[e];C.reveal(e,C.now);C.reset();assert.equal(C.items.size,0);assert.equal(C.search.length,0);
});
test('recon uses the detailed visible shape rather than a prop bounding box', () => {
  const G=fixture(),C=new Contacts(),camera=new T.PerspectiveCamera(72,1,.05,400);camera.position.set(0,1.6,0);camera.lookAt(0,1.6,10);camera.updateMatrixWorld();
  G.enemies=[{id:1,pos:V(0,0,20)}];G.solid.sees=()=>false;G.reconSees=()=>true;C.update(.25,G,camera);assert(C.items.has(1));
  C.reset();G.reconSees=()=>false;C.update(.25,G,camera);assert.equal(C.items.size,0);
});
test('mission search hints group broad areas without registering unseen enemy contacts', () => {
  const C=new Contacts(),enemies=[{pos:V(-1,4,-1)},{pos:V(-16,4,-8)},{pos:V(31,0,5)},{pos:V(80,0,80),dead:true}];C.searchAreas(enemies);
  assert.equal(C.items.size,0);assert.equal(C.search.length,2);
  assert.deepEqual(C.search.map(a=>a.p.toArray()),[[-10,3,-10],[30,0,10]]);
  for(const e of enemies.filter(e=>!e.dead))assert(C.search.some(a=>Math.hypot(a.p.x-e.pos.x,a.p.z-e.pos.z)<=a.radius));
  C.searchAreas([]);assert.equal(C.search.length,0);
});
test('scout projectile hit sphere obeys the nearest scenery distance and ignores inactive aircraft', () => {
  const S=new Scout(fixture());S.toggle();S.pos.set(0,3,10);const o=V(0,3,0),d=V(0,0,1);
  assert(Math.abs(S.hitTest(o,d,12)-9.57)<1e-6);assert.equal(S.hitTest(o,d,8),-1);assert.equal(S.hitTest(o,V(0,0,-1),12),-1);assert.equal(S.hitTest(V(1,3,0),d,12),-1);
  S.return();assert.equal(S.hitTest(o,d,12),-1);
});

const aimed = (S) => { const cam = new T.PerspectiveCamera(74, 1.6, .05, 400); cam.rotation.order = 'YXZ'; S.camera(cam); return cam; };
const foe = (p, hp = 150) => ({ id: Math.random(), pos: p, hp, dead: false, state: 'combat', sees: true, damage(d) { this.hp -= d; this.dead = this.hp <= 0; return this.dead; } });
test('drone flight has inertia, respects collision, ceiling, tether and an empty battery', () => {
  const G=fixture(),S=new Scout(G);assert(S.toggle());const body=G.player.pos.clone(),z0=S.pos.z,y0=S.pos.y;
  S.update(.1,{my:1,up:true});assert(S.pos.z>z0&&S.pos.y>y0);const slow=S.vel.length();S.update(.1,{my:1,up:true});assert(S.vel.length()>slow);assert.deepEqual(G.player.pos.toArray(),body.toArray());
  const p=S.pos.clone();G.solid.ray=()=>({t:.1});S.update(.1,{my:1});assert.deepEqual(S.pos.toArray(),p.toArray());G.solid.ray=()=>null;
  S.vel.set(0,0,0);S.pos.set(0,DRONE.climb,0);S.update(.1,{up:true});assert.equal(S.pos.y,DRONE.climb);
  S.vel.set(0,0,0);S.pos.set(0,2,DRONE.range-.05);S.update(.1,{my:1});assert(S.pos.z<=DRONE.range);
  S.battery=.01;S.update(.1,{});assert(!S.flying);assert(!S.root.visible);assert.equal(S.battery,0);assert(!S.toggle(),'needs some charge before relaunch');
});
test('leaving the pilot view keeps the drone as a wingman and N takes it over again in place', () => {
  const G=fixture(),S=new Scout(G);S.toggle();S.attacked();assert(!S.active);assert(S.escort);assert(S.root.visible);assert(S.reason.includes('掩護'));
  for(let i=0;i<120;i++)S.update(1/60);assert(S.pos.distanceTo(G.player.pos)<7);const at=S.pos.clone();assert(S.toggle());assert(S.active&&!S.escort);assert.deepEqual(S.pos.toArray(),at.toArray());
  const meshes=[],root=S.root,before=G.scene.children.length;root.traverse(o=>{if(o.isMesh)meshes.push(o);});assert(meshes.length<=8);
  assert(meshes.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3*(m.count||1),0)<16000);
  S.reset();assert.equal(S.root,root);assert.equal(G.scene.children.length,before);assert(!S.flying);
});
test('the wingman only engages enemies already in combat, in range and in sight', () => {
  for (const [state, z, clear, shoots] of [['combat',15,true,true],['patrol',15,true,false],['combat',60,true,false],['combat',15,false,false]]) {
    const G=fixture(),S=new Scout(G);let n=0;G.onScoutShot=s=>{n++;assert(s.escort);assert(s.dmg<DRONE.gun.dmg);};S.toggle();S.toggle();
    G.enemies=[Object.assign(foe(V(0,1,z)),{state})];G.solid.sees=()=>clear;for(let i=0;i<180;i++)S.update(1/60);assert.equal(n>0,shoots,`${state} ${z} ${clear}`);
  }
});
test('drone guns alternate barrels, overheat, lock out and recover', () => {
  const G=fixture(),S=new Scout(G);assert.equal(S.fire(new T.PerspectiveCamera()),null);S.toggle();for(let i=0;i<30;i++)S.update(1/60);const cam=aimed(S),a=S.fire(cam);
  assert(a.dir.z>.9);assert.equal(S.exposed,6);assert.equal(S.fire(cam),null,'rate of fire');S.update(DRONE.gun.rof);const b=S.fire(cam);assert(a.muzzle.x*b.muzzle.x<0);
  let n=2;for(let i=0;i<400&&!S.hot;i++){S.update(1/60);if(S.fire(cam))n++;}assert(S.hot&&n>25&&n<60);assert.equal(S.fire(cam),null);for(let i=0;i<110;i++)S.update(1/60);assert(!S.hot);assert(S.fire(cam));
  S.return();S.update(1);assert.equal(S.fire(cam),null);
});
test('holding aim locks several visible enemies, releasing sends one seeker each, and they reload', () => {
  const G=fixture(),S=new Scout(G);S.toggle();for(let i=0;i<40;i++)S.update(1/60);S.vel.set(0,0,0);const L=[foe(V(-3,2,24)),foe(V(4,2,28)),foe(V(0,2,-20))];G.enemies=L;
  const cam=aimed(S);for(let i=0;i<40;i++)S.aim(1/60,cam,true);assert.deepEqual(new Set(S.locks),new Set(L.slice(0,2)));assert.equal(S.missiles,4);
  S.aim(1/60,cam,false);assert.equal(S.queue.length,2);for(let i=0;i<120;i++)S.update(1/60);
  assert(L[0].dead&&L[1].dead&&!L[2].dead);assert.equal(S.shots.length,0);assert.equal(S.missiles,2);for(let i=0;i<60*10;i++){S.battery=80;S.update(1/60);}assert.equal(S.missiles,4);
});
test('a quick right click without a lock fires one missile straight ahead; covered enemies cannot be locked', () => {
  const G=fixture(),S=new Scout(G);S.toggle();for(let i=0;i<40;i++)S.update(1/60);G.enemies=[foe(V(0,2,24))];G.solid.sees=()=>false;const cam=aimed(S);
  S.aim(1/60,cam,true);S.aim(1/60,cam,false);assert.equal(S.locks.length,0);S.update(1/60);assert.equal(S.shots.length,1);assert.equal(S.shots[0].e,null);S.reset();assert.equal(S.shots.length,0);assert.equal(S.queue.length,0);
});
test('shootdown returns control synchronously and blocks redeployment until repaired', () => {
  const G=fixture(),S=new Scout(G),root=S.root;let returned=0;G.onScoutLost=()=>{assert(!S.active);assert(S.destroyed);returned++;};S.toggle();S.pos.y=8;S.vel.set(0,0,0);
  assert(!S.damage(9));assert.equal(S.hp,DRONE.hp-9);assert(S.active);assert(S.damage(DRONE.hp));assert.equal(returned,1);assert.equal(S.hp,0);assert.equal(S.cooldown,DRONE.repair);assert(!S.toggle());
  S.attacked();S.return();assert.equal(S.cooldown,DRONE.repair);assert(!S.damage(50));S.update(2);assert(S.pos.y<8);assert(!S.toggle());S.update(DRONE.repair-2);
  assert(!S.destroyed);assert.equal(S.hp,DRONE.hp);assert.equal(S.battery,DRONE.battery);assert(S.toggle());assert.equal(S.root,root);
  S.toggle();S.damage(999);assert.equal(returned,1,'losing the wingman does not touch the player view');S.reset();assert(!S.destroyed);assert.equal(S.hp,DRONE.hp);
});
test('thermal view restores soldier materials when leaving the drone', () => {
  const G=fixture(),S=new Scout(G),body={emissive:new T.Color(0,0,0)};G.kit={material:()=>({body})};G.enemies=[Object.assign(foe(V(0,0,30)),{T:{look:'a'}})];
  S.toggle();S.update(1/60);assert(body.emissive.r>.1);S.toggle();S.update(1/60);assert.equal(body.emissive.r,0);S.toggle();S.update(1/60);S.reset();assert.equal(body.emissive.r,0);
});
test('the launch key works while reloading and waits for a throw or strike to finish', () => {
  const G=fixture(),S=new Scout(G);G.vm={busy:true,reloadT:.4,swapT:-1,nadeT:-1,strikeT:-1};assert(S.toggle());S.return();S.update(2);
  G.vm.nadeT=.2;assert(!S.toggle());S.update(.1);assert(!S.active);G.vm.nadeT=-1;S.update(.1);assert(S.active);
  S.return();S.update(2);G.vm.strikeT=.1;S.toggle();S.update(1.3);G.vm.strikeT=-1;S.update(.1);assert(!S.active,'stale requests expire');
});
