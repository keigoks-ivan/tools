// 駐守部隊獨立於任務時鐘；遠處只有狀態，接近後才建立骨架與武器。
import * as THREE from 'three';
import { loseContact } from './guard-duty.mjs';
import { startRide } from './patrol-transport.mjs';
export const MAX_ACTORS = 32;
// 低、中畫質同時在場的人數少一點，把速度留給較弱的電腦。
export const actorLimit = G => [18, 26][G.fx?.quality] ?? MAX_ACTORS;
const fields = ['hp', 'state', 'aware', 'pi', 'wait', 'ammo', 'nades', 'id', 'role', 'side', 'notSeen', 'searchT', 'lostTime', 'tookRide'];
const point = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
export class Patrols {
  constructor(G, encounters, spawn) { this.G = G; this.encounters = encounters; this.spawn = spawn; this.records = []; this.clock = 0; }
  clearRide() {
    this.ride?.dispose();
    this.ride=null;
    if(this.G.patrols===this)this.G.nextExchange=0;
  }
  // from＝選關時的章節：前面章節的守軍當作已經解決，不會站在新起點旁邊。
  reset(done, saved = [], from = 0) {
    this.clearRide();
    this.records = []; this.clock = 0;
    const states = new Map((Array.isArray(saved) ? saved : []).map(s => [s.key, s]));
    for (const E of this.encounters) {
      // after 是劇情派來的追兵，留給增援入口；其他都是事先駐守的部隊。
      if (E.after) continue;
      E.enemies.forEach((def, i) => {
        const key = E.id + ':' + i, old = states.get(key);
        const pos = new THREE.Vector3(def.x, def.y || (def.type === 'drone' ? 4 : 0), def.z);
        if (def.type !== 'drone') pos.y = this.G.solid.floorAt(pos.x, pos.z, pos.y + .5);
        const data = { state: def.patrol || def.type === 'drone' ? 'patrol' : 'idle', pi: 0, wait: 1 + i * .3, yaw: def.yaw || 0, dead: E.ch < from || done.has(E.id) && !E.operation?.bypass && !E.operation?.breakthrough };
        if (old && point(old.p) && Math.max(Math.abs(old.p[0]), Math.abs(old.p[2])) < (this.G.footExtent || 320) + 32 && old.p[1] < 40 &&
          (old.p[1]>=0 || old.p[1]>=-6.01 && this.G.solid.lowerLevels?.some(l=>old.p[0]>=l.x0&&old.p[0]<=l.x1&&old.p[2]>=l.z0&&old.p[2]<=l.z1&&old.p[1]>=l.y-.01))) {
          pos.fromArray(old.p); data.dead = !!old.dead;
          for (const k of fields) if (typeof old[k] === 'number' && Number.isFinite(old[k]) || k === 'state' && ['idle', 'patrol', 'combat'].includes(old[k]) || k === 'role' && ['line', 'support', 'flank'].includes(old[k])) data[k] = old[k];
          if (Number.isFinite(old.yaw)) data.yaw = old.yaw;
          if (point(old.lastSeen)) data.lastSeen = old.lastSeen;
          if (Array.isArray(old.seenBodies)) data.seenBodies = old.seenBodies.filter(Number.isFinite).slice(0, 160);
        }
        if (def.type !== 'drone') {
          // 舊檢查點可能保存了與車框、沙包重疊的位置；只在同層移到鄰近空位。
          const safe = pos.clone(), S = this.G.solid;
          for (let n = 0; n < 4 && S.pushOut(safe, .36, safe.y, safe.y + 1.8, .45); n++) {}
          const y = S.floorAt(safe.x, safe.z, safe.y + .5);
          if (Math.abs(y - pos.y) <= .6 && !S.pushOut(safe.clone(), .34, y, y + 1.8, .45)) { pos.copy(safe); pos.y = y; }
        }
        if (def.patrol?.length) data.pi = Math.max(0, Math.floor(data.pi || 0)) % def.patrol.length;
        const r = { key, E, def, data, p: pos, actor: null, type: def.type || 'trooper' };
        for (const k of ['dead', 'state', 'sees']) Object.defineProperty(r, k, { get: () => r.actor ? r.actor[k] : r.data[k] });
        Object.defineProperty(r, 'lastSeen', { get: () => r.actor?.lastSeen || (r.data.lastSeen ? new THREE.Vector3().fromArray(r.data.lastSeen) : r.p) });
        Object.defineProperty(r, 'pos', { get: () => r.actor?.pos || r.p });
        this.records.push(r);
      });
    }
    this.G.nextId = Math.max(this.G.nextId, ...this.records.map(r => (r.data.id || 0) + 1));
  }
  group(E) { return this.records.filter(r => r.E === E); }
  remember(r) {
    const e = r.actor; if (!e) return;
    r.p.copy(e.pos); r.data.dead = e.dead;
    // 存檔只記車下的安全落腳點，重試後不會站在空中的車斗或多搭一班。
    if(e.riding)r.p.set(e.riding.car.root.position.x-2.78,0,e.riding.car.root.position.z);
    const crossing=e.s?.traverse;
    if(crossing)r.p.copy(crossing.t<.5?crossing.start:crossing.end);
    for (const k of fields) if (e[k] !== undefined) r.data[k] = e[k];
    r.data.yaw = e.s?.yaw ?? e.yaw; r.data.lastSeen = e.lastSeen.toArray(); if (e.seenBodies) r.data.seenBodies = [...e.seenBodies];
  }
  snapshot() { return this.records.map(r => { this.remember(r); return { key: r.key, p: r.p.toArray(), ...r.data }; }); }
  release(r) {
    this.remember(r); r.actor.dispose();
    const i = this.G.enemies.indexOf(r.actor); if (i >= 0) this.G.enemies.splice(i, 1);
    r.actor = null;
  }
  create(r) {
    const d = r.data, e = this.spawn({ ...r.def, alert: false });
    e.pos.copy(r.p);
    for (const k of fields) if (d[k] !== undefined) e[k] = d[k];
    if (d.lastSeen) e.lastSeen.fromArray(d.lastSeen);
    if (Array.isArray(d.seenBodies)) e.seenBodies = new Set(d.seenBodies);
    if (e.s) { e.s.yaw = e.s.aimYaw = e.s.bodyYaw = d.yaw; e.s.update(0); }
    else { e.yaw = d.yaw; e.home.set(r.def.x, r.def.y || 4, r.def.z); }
    r.actor = e; e.resident = r;
    this.G.nextId = Math.max(this.G.nextId, e.id + 1);
  }
  distant(r, dt) {
    const d = r.data, route = r.def.patrol;
    if (!d.dead && d.state==='combat') loseContact(d,dt,false,r.type==='drone',route);
    if (d.searchT > 0) { d.searchT = Math.max(0, d.searchT - dt); if (!d.searchT && d.state !== 'combat') d.aware = Math.min(d.aware || 0, .25); return; }
    if (d.dead || d.state === 'combat' || !route?.length) return;
    const p = route[d.pi % route.length], dx = p[0] - r.p.x, dz = p[1] - r.p.z, L = Math.hypot(dx, dz);
    if (L < .6) { d.wait -= dt; if (d.wait <= 0) { d.pi = (d.pi + 1) % route.length; d.wait = 2; } return; }
    const k = Math.min(L, dt * (r.type === 'heavy' ? 1.2 : 1.6)) / L;
    const next = r.p.clone(); next.x += dx * k; next.z += dz * k;
    // 遠處也不穿牆、不從高架掉到地面；路線被擋就等近處導航接手。
    const y = this.G.solid.floorAt(next.x, next.z, r.p.y + .5);
    if (Math.abs(y - r.p.y) > .6 || !this.G.solid.sees(r.p.clone().add(new THREE.Vector3(0, .6, 0)), next.clone().add(new THREE.Vector3(0, .6, 0))) || this.G.solid.pushOut(next.clone(), .34, next.y, next.y + 1.7, .45)) return;
    next.y = y; r.p.copy(next); d.yaw = Math.atan2(dx, dz);
  }
  update(dt, warm = false) {
    this.clock += dt; if (!warm && this.clock < .5) return;
    const elapsed = this.clock; this.clock = 0;
    const center = this.G.scout?.active ? this.G.scout.pos : this.G.player.pos;
    const eye = this.G.scout?.active ? this.G.scout.pos : this.G.playerEye;
    const visible = r => this.G.solid.sees(eye, r.pos.clone().add(new THREE.Vector3(0, r.type === 'drone' ? 0 : 1.5, 0)));
    const warmRange = [18, 25, 35][this.G.fx?.quality] ?? 35;
    for (let i = this.G.enemies.length - 1; i >= 0; i--) {
      const e = this.G.enemies[i];
      if (e.departing && !e.dead && !e.resident && e.pos.distanceTo(this.G.player.pos) > 90 && e.pos.distanceTo(center) > 90 && !visible(e)) {
        e.dispose(); this.G.enemies.splice(i, 1);
      }
    }
    for (const r of this.records) {
      if (r.actor) {
        this.remember(r);
        if (!this.G.enemies.includes(r.actor)) r.actor = null;
        else if (!r.actor.riding && Math.min(r.pos.distanceTo(this.G.player.pos), r.pos.distanceTo(center)) > warmRange + 10 && !visible(r) && (r.state !== 'combat' || r.pos.distanceTo(this.G.player.pos) > 110)) this.release(r);
      } else this.distant(r, elapsed);
    }
    const near = this.records.filter(r => !r.dead && !r.actor && (r.pos.distanceTo(this.G.player.pos) < warmRange || r.pos.distanceTo(center) < 95 && visible(r))).sort((a, b) => Math.min(a.pos.distanceToSquared(this.G.player.pos), a.pos.distanceToSquared(center)) - Math.min(b.pos.distanceToSquared(this.G.player.pos), b.pos.distanceToSquared(center)));
    let slots = warm ? MAX_ACTORS : 4; const limit = actorLimit(this.G);
    for (const r of near) {
      if (slots <= 0 || this.G.enemies.filter(e => !e.dead).length >= limit) break;
      this.create(r); slots--;
    }
    if(this.ride){
      const r=this.ride;
      if(r.rider.dead || !this.G.enemies.includes(r.rider))r.stop();
      if(r.done && Math.min(r.car.root.position.distanceTo(center),r.car.root.position.distanceTo(this.G.player.pos))>42){
        r.dispose();this.ride=null;
      }
    }
    if(!this.ride)this.ride=startRide(this);
  }
}
const entrances={
  zero:[[-91,-52],[-72,-36],[-57,-65],[-40,-42],[-17,-42],[6,-42],[-32,-19],[-32,-2],[-53,8],[-55,25],[-26,29],
    [-30,42,6],[-10,42,6],[0,26],[19,19],[40,25],[31,38],[32,54],[14,68],[14,55,7],[11,72,7],[28,96,12.4]],
  lastline:[[-181,-210],[-180,-192],[-180,-138],[-189,-119],[-150,-117],[-146,-100],[-108,-100],
    [-77,-100],[-38,-100],[-12,-100],[-74,-65],[-29,-65],[21,-57],[23,-13],[0,20],[30,33],[39,47],[16,67],[40,67]],
};
// 增援從入口後方／側道出現，鏡頭看得到的位置不生人，也不貼著玩家。
export function arrivalPoint(G, def) {
  const base = new THREE.Vector3(def.x, def.y || (def.type === 'drone' ? 4 : 0), def.z);
  // 優先走最近的街道入口，只有附近沒有符合樓層和視線的入口才改用側巷。
  const walk=def.type!=='drone' && !def.post;
  const roads=walk ? (entrances[G.ground?.campaign]||[]).filter(a=>
    Math.abs((a[2]||0)-base.y)<.5 && Math.hypot(a[0]-base.x,a[1]-base.z)<31)
    .sort((a,b)=>Math.hypot(a[0]-base.x,a[1]-base.z)-Math.hypot(b[0]-base.x,b[1]-base.z)) : [];
  for (const radius of [...(roads.length?[-1]:[]),...(walk?[8,16,24,0]:[0,8,16,24]),32,48,64]) for (const [dx, dz] of radius===-1 ? roads : radius ? [[0, 1], [1, 0], [0, -1], [-1, 0], [.707, .707], [.707, -.707], [-.707, .707], [-.707, -.707]] : [[0, 0]]) {
    const p = base.clone();
    if(radius===-1){p.x=dx;p.z=dz;}else{p.x+=dx*radius;p.z+=dz*radius;}
    if (Math.hypot(p.x, p.z) > (G.arrivalExtent || G.footExtent || 160) * 1.42 || p.distanceTo(G.player.pos) < 18) continue;
    if (def.type !== 'drone') { p.y = G.solid.floorAt(p.x, p.z, base.y + .5); if (Math.abs(p.y - base.y) > .6) continue; }
    if (G.solid.pushOut(p.clone(), .6, p.y, p.y + 1.7, .45)) continue;
    if(G.enemies.some(e=>!e.dead&&e.pos.distanceToSquared(p)<1.8))continue;
    const head = p.clone().add(new THREE.Vector3(0, def.type === 'drone' ? 0 : 1.5, 0));
    const eye = G.scout?.active ? G.scout.pos : G.playerEye;
    const inView = !G.aimDir || head.clone().sub(eye).normalize().dot(G.aimDir) > .45;
    if (inView && G.solid.sees(eye, head)) continue;
    const entry=walk && p.distanceToSquared(base)>2 ? base : null;
    return { ...def, x: p.x, y: p.y, z: p.z, entry, yaw:entry?Math.atan2(base.x-p.x,base.z-p.z):def.yaw };
  }
  return null;
}
export function updateInfantry(G, dt) {
  for (const e of G.enemies) {
    const dist = G.scout?.active ? Math.min(e.pos.distanceTo(G.player.pos),e.pos.distanceTo(G.scout.pos)) : e.pos.distanceTo(G.player.pos);
    // 近處與交火維持原更新；中距離安靜巡邏降到 10 Hz，遠處降到 4 Hz。
    const facing = G.aimDir && new THREE.Vector3().subVectors(e.pos, G.playerEye).normalize().dot(G.aimDir) > .55;
    const interval = e.dead || e.riding || e.state === 'combat' || dist < 35 || facing ? 0 : dist < 70 ? .1 : .25;
    e.patrolDt = (e.patrolDt || 0) + dt;
    if (e.patrolDt + 1e-6 < interval) continue;
    const step = e.patrolDt; e.patrolDt = 0; e.update(step);
  }
}
