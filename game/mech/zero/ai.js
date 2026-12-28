// 敵人：獵犬軍團步兵（步兵／指揮官／重裝兵／狙擊兵）＋偵察無人機
//   步兵：巡邏 → 察覺（警戒條）→ 找掩護 → 蹲著 → 探頭瞄準（紅色瞄準光）→ 點放 → 換位置；太近就邊退邊打
//   狙擊兵：守在高處，瞄準時拉出一條紅色雷射線（玩家看得到），充能 1.1 秒後開槍
//   聰明的地方：掩護點會避開同伴的方向（分散包抄）、偏好在玩家準心外側；被玩家用瞄準鏡對準會提早縮回；
//   玩家躲太久就有人摸過去找（往最後看到的位置），步兵／指揮官會丟手榴彈把人逼出來
//   掩體被打爛或被繞到側面就立刻換位置；同一個位置不連續探頭；受重傷會往後退；
//   搜索時最多兩人上前，其他人壓制玩家躲藏的掩體（打得爛的就把它打爛）；會射玩家旁邊的油桶，自己不躲在油桶旁
import * as THREE from 'three';
import { Soldier, wrap, lerpAngle, damp } from './human.js';
import { loseContact, watchGesture } from './guard-duty.mjs';
import { makeEnemyRifle } from './guns.js';
import { Shield, SHIELD } from './shield.mjs';
import { steer, squadFlank, searchPoint, coveringFire, shareContact, flankAvailable, segmentBox, routeDirection, allyInLane, blastRisk, hazardShot, mayHunt } from '../tactics.js';

const clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

// hp、移動速度、點放幾發、每發間隔、傷害、光彈速度、準度（越小越準）、體型
export const TYPES = {
  trooper: { hp: 150, walk: 1.6, run: 5.1, burst: [4, 6], gap: 0.18, dmg: 9, speed: 60, acc: 0.038, scale: 1, look: 'trooper', gun: 'carbine', score: 100, nades: 0.4 },
  officer: { hp: 250, walk: 1.6, run: 5.5, burst: [4, 7], gap: 0.15, dmg: 10, speed: 66, acc: 0.030, scale: 1.02, look: 'officer', gun: 'carbine', score: 250, nades: 2 },
  heavy: { hp: 650, walk: 1.2, run: 2.8, burst: [7, 12], gap: 0.1, dmg: 8, speed: 55, acc: 0.06, scale: 1.12, look: 'heavy', gun: 'heavy', armor: 0.6, score: 400 },
  sniper: { hp: 110, walk: 1.3, run: 3.8, burst: [1, 1], gap: 1, dmg: 50, speed: 150, acc: 0.005, scale: 1, look: 'sniper', gun: 'sniper', score: 300 },
  // 盾兵：盾擋正面，慢慢往前壓；轉身慢，露出頭頂、腿和右手
  shield: { hp: 170, walk: 1.35, run: 2.5, burst: [3, 5], gap: 0.2, dmg: 8, speed: 60, acc: 0.05, scale: 1.02, look: 'officer', gun: 'compact', score: 250 },
};

export function hearNoise(G, p, radius, strength) {
  for (const e of G.enemies) {
    if (e.dead || e.state === 'combat' && e.sees) continue;
    const d = e.pos.distanceTo(p); if (d > radius) continue;
    const clear = G.solid.sees(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), p.clone().add(new THREE.Vector3(0, .8, 0)));
    if (!clear && d > radius * .45) continue;
    const at = p.clone(); const error = clear ? .6 : 2;
    at.x += rr(-error, error); at.z += rr(-error, error);
    e.alert(at, strength * (1 - .4 * d / radius));
  }
}

// 無人機偵測獨立於主角視線；最多每秒五次遮蔽測試，開火才擴大搜索範圍。
export function spotScout(e, dt) {
  const G = e.G, S = G.scout;
  if (!S?.active) { e.scoutSeen = false; e.scoutLock = 0; e.scoutLOS = false; e.scoutScan = 0; return null; }
  e.scoutScan = (e.scoutScan || 0) - dt;
  if (e.scoutScan <= 0) {
    e.scoutScan = .2;
    const eye = e.s ? e.s.headPos(new THREE.Vector3()) : e.pos;
    const to = S.pos.clone().sub(eye), L = to.length(), yaw = e.s ? e.s.aimYaw : e.yaw;
    const facing = (to.x * Math.sin(yaw) + to.z * Math.cos(yaw)) / Math.max(L, .001);
    const exposed = S.exposed > 0;
    e.scoutLOS = L < (exposed ? 75 : 22) && (exposed || facing > .2) && (G.reconSees ? G.reconSees(eye, S.pos) : G.solid.sees(eye, S.pos));
  }
  e.scoutLock = clamp((e.scoutLock || 0) + dt * (e.scoutLOS ? S.exposed > 0 ? 4 : .8 : -3), 0, 1);
  e.scoutSeen = e.scoutLOS && e.scoutLock >= 1 && !(e.sees && e.pos.distanceTo(G.player.pos) < 12);
  if (!e.scoutSeen) return null;
  S.spotted = 1.5; e.alert(S.pos, 1); return S;
}

const MAG = { trooper: 18, shield: 22, officer: 24, heavy: 40, sniper: 4 };
const PEEK_SPEED = 1.6;
const STILL = { vel: new THREE.Vector3(), moveK: 0, crouchK: 0 };   // 打固定的地方：不預判移動
// 場上會爆的東西，每秒整理一次給所有敵人共用
function booms(G) {
  if (!G.destruct) return [];
  if (!(G.t < G.boomsAt)) { G.boomsAt = G.t + 1; G.booms = G.destruct.objs.filter((o) => o.alive && o.kind === 'boom'); }
  return G.booms;
}

export class Trooper {
  constructor(G, def) {
    this.G = G; this.def = def;
    const T = (this.T = TYPES[def.type || 'trooper']);
    this.type = def.type || 'trooper';
    this.s = new Soldier(G.kit, T.look, { weapon: makeEnemyRifle(T.gun), scale: T.scale, world: G.solid });
    G.scene.add(this.s.root); G.scene.add(this.s.weapon);
    if (this.type === 'shield') { this.shield = this.s.shield = new Shield(SHIELD.enemy); G.scene.add(this.shield.root); }
    this.pos = this.s.pos; this.pos.set(def.x, def.y || 0, def.z);
    this.pos.y = G.solid.floorAt(def.x, def.z, (def.y || 0) + 0.5);
    this.s.yaw = this.s.aimYaw = this.s.bodyYaw = def.yaw ?? 0;
    this.hp = T.hp; this.dead = false;
    this.state = def.alert ? 'combat' : (def.patrol ? 'patrol' : 'idle');
    this.aware = def.alert ? 1 : 0;
    this.patrol = def.patrol || null; this.pi = 0; this.wait = rr(0.5, 2);
    this.goal = null; this.cover = null; this.coverT = 0; this.phase = 'move'; this.phaseT = 0;
    this.burst = 0; this.shotT = 0; this.aimT = 0; this.aimK = 0;
    this.mag = MAG[this.type] || 20; this.ammo = this.mag; this.stagger = 0;
    this.lastSeen = def.lastSeen ? new THREE.Vector3().copy(def.lastSeen) : def.alert ? G.player.pos.clone() : this.pos.clone(); this.seeT = 0; this.sees = false; this.losT = rr(0, 0.2);
    this.stuckT = 0; this.last = this.pos.clone();
    this.entry = def.entry || null; this.entryT = 0;
    this.post = !!def.post;          // 守點：不離開
    this.id = G.nextId++;
    this.stepPh = 0;
    this.hitFlash = 0;
    if (this.type === 'sniper') { this.laser = new THREE.Mesh(LASER_GEO, laserMat()); this.laser.visible = false; G.scene.add(this.laser); }
    this.lastSpeak = -99; this.searchT = 0; this.inspectT = rr(0, .7); this.seenBodies = new Set();
    // 手榴彈（nades 小於 1＝有這個機率帶一顆）、多久沒看到玩家、被瞄準多久
    this.nades = T.nades ? (T.nades >= 1 ? T.nades : (Math.random() < T.nades ? 1 : 0)) : 0;
    this.notSeen = 0; this.hunt = false; this.aimedT = 0; this.duckAt = rr(0.3, 0.7);
    this.side = this.id % 2 ? 1 : -1; this.navT = 0; this.nav = new THREE.Vector3(); this.reportT = 0; this.pushCd = 0;
    this.role = this.type === 'heavy' || this.type === 'sniper' || this.type === 'shield' ? 'support' : this.id % 3 === 0 || this.type === 'officer' ? 'flank' : 'line';
    this.exposedT = 0; this.peeks = 0; this.suppressing = false; this.hazard = null; this.hazardCd = rr(1, 4); this.fellBack = false;
    this.path = {}; this.pushT = 0; this.pushSide = this.side; this.reaction = rr(0.2, 0.32);
  }
  get alive() { return !this.dead; }
  // 命中判定：跟著骨架的 16 段膠囊（頭、軀幹、肩、手臂、手、腿、腳），粗細照模型頂點量過，蓋住畫面上看得到的身體
  //   （原本只有頭、胸、腰三顆球＋大腿小腿中段，手臂、肩膀、膝蓋、腳打到都不算，看起來打中的只有七成算數）
  //   子彈先擦過手臂、後面 0.45 m 內接著打進軀幹或頭：算打到後面最先碰到的那個（瞄胸口不會因為舉槍的手擋在前面就只算打手）
  hitTest(o, d, maxT) {
    if (this.dead) return null;
    const s = this.s, sc = s.root.scale.x, B = s.B;
    _u.copy(this.pos); _u.y += 0.9 * sc;
    const tb = raySphere(o, d, _u, 1.35 * sc); if (tb < 0 || tb >= maxT) return null;   // 先用整個人的外接球篩：大部分敵人不在這條線上
    s.root.updateMatrixWorld(true);
    let first = null; const hs = [];
    for (const [a, b, ka, kb, r, part] of HITCAPS) {
      const A = B[a], Bb = B[b]; if (!A || !Bb) continue;
      if (this.shield && (a === 'LeftForeArm' || a === 'LeftHand')) continue;   // 握盾的手貼在盾背後，不能搶在盾前面
      const p = _v.setFromMatrixPosition(A.matrixWorld), q = _w.setFromMatrixPosition(Bb.matrixWorld);
      if (ka !== 0 || kb !== 1) { const qx = q.x - p.x, qy = q.y - p.y, qz = q.z - p.z; q.set(p.x + qx * kb, p.y + qy * kb, p.z + qz * kb); p.x += qx * ka; p.y += qy * ka; p.z += qz * ka; }
      const t = rayCapsule(o, d, p, q, r * sc);
      if (t < 0 || t >= maxT) continue;
      hs.push(t, part);
      if (!first || t < first.t) { first = { t, part }; this.legHit = /Leg|Foot/.test(a); }   // 打腿倒下的動作不同
    }
    if (first && first.part === 'limb') { let bt = 0.45 * sc; for (let i = 0; i < hs.length; i += 2) if (hs[i + 1] !== 'limb' && hs[i] - first.t < bt) { bt = hs[i] - first.t; first.part = hs[i + 1]; } }
    const plate = this.shield?.ray(o, d, first ? first.t : maxT);   // 盾在身體前面：先打到盾
    return plate != null ? { t: plate, part: 'shield' } : first;
  }
  // 盾挨子彈：不傷人，重的那幾發會把人頂退；碎掉之後就是一般步兵
  shieldHit(dmg, dir, from) {
    const gone = this.shield.hit(dmg); this.alert(from, 1);
    if (dmg > 60 || gone) { this.stagger = gone ? 1.1 : .16; this.stagV = dir.clone().setY(0).normalize().multiplyScalar(gone ? 1.5 : .8); this.burst = 0; this.aimT = 0; }
    if (!gone) return false;
    const G = this.G; G.shieldYard?.shatter(this.shield.root.position.clone(), this.s.aimYaw, dir); G.audio.shieldBreak?.();
    this.shield.dispose(); this.shield = this.s.shield = null; this.role = 'line'; this.cover = null; this.coverT = 0;
    return false;
  }
  damage(dmg, dir, part, from) {
    if (this.dead) return false;
    if (part === 'shield') { if (this.shield) return this.shieldHit(dmg, dir, from); part = 'body'; }
    const T = this.T, armored = !!(T.armor && part !== 'head');
    if (armored) dmg *= T.armor;
    this.hp -= dmg;
    this.s.impact(dir, clamp(dmg / 80, 0.3, 1.4), part === 'head', part === 'limb' && this.legHit);
    // 中彈：整個人亮一下（重裝兵裝甲擋下時是冷白色），頭上的血條亮 2.6 秒（hud.js）
    if (this.s.flash) this.s.flash(armored);
    this.hp0 = this.hp0 || T.hp; this.barT = 2.6;
    // 被打到會踉蹌退半步（重裝兵比較穩）
    if (dmg > 25) { this.stagger = this.type === 'heavy' ? 0.15 : 0.35; this.stagV = dir.clone().setY(0).normalize().multiplyScalar(this.type === 'heavy' ? 1 : 2.4); }
    this.hitFlash = 0.15;
    this.alert(from, 1);
    if (this.hp <= 0) {
      this.dead = true;
      this.G.onDown?.(this, part);
      this.s.die(dir, part === 'blast' ? 2.3 : part === 'melee' ? 1.9 : clamp(dmg / 120, 0.7, 1.6), part === 'head' || part === 'blast' || part === 'melee' ? part : part === 'limb' && this.legHit ? 'legs' : 'chest', this.G.solid);
      if (this.laser) this.laser.visible = false;
      if (this.shield) { if (this.G.shieldYard) this.G.shieldYard.drop(this.shield, this.s.aimYaw); else this.shield.dispose(); this.shield = this.s.shield = null; }
      this.G.audio.bodyFall(this.pos);
      return true;
    }
    // 被打中：蹲回掩護或換位置
    if (this.phase === 'peek' && Math.random() < 0.5) {
      if (this.cover?.protected === false) this.coverT = 0;
      else { this.phase = 'hide'; this.phaseT = rr(0.8, 1.6); }
      this.burst = 0;
    }
    return false;
  }
  alert(p, k = 1, report = false) {
    if (this.dead) return;
    this.aware = Math.min(1, this.aware + k);
    if (p) { this.lostTime = 0; this.lastSeen.copy(p); this.contactAt = this.G.t; if (this.state !== 'combat') this.searchT = 6 + k * 3; }
    if (this.aware >= 1 && this.state !== 'combat') {
      this.state = 'combat'; this.phase = 'move'; this.cover = null; this.coverT = 0;
      if (this.G.t - this.lastSpeak > 3) { this.lastSpeak = this.G.t; this.G.audio.radio('enemy', this.pos); }
      // 一個回報只傳一次，避免隔街的巡邏隊連鎖進入戰鬥。
      if (!report) for (const e of this.G.enemies) if (e !== this && !e.dead && !e.sees && e.pos.distanceTo(this.pos) < 28) e.alert(p, 0.8, true);
    }
  }

  update(dt) {
    const G = this.G, s = this.s, T = this.T, P = G.player;
    this.hitFlash -= dt;
    if (this.dead) { s.update(dt); return; }
    if (s.traverse) { s.stepTraverse(dt); return; }
    const eye = G.playerEye;
    const dist = this.pos.distanceTo(P.pos);
    const viewDist = G.scout?.active ? Math.min(dist,this.pos.distanceTo(G.scout.pos)) : dist;
    this.reportT -= dt; this.pushCd -= dt; this.pushT = Math.max(0, (this.pushT || 0) - dt); this.navT -= dt;
    // ---- 看得到玩家嗎（每 0.2 秒測一次視線）
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.2;
      const head = s.headPos(new THREE.Vector3());
      const watching=s.aimYaw+(s.glanceK||0)*.7;
      const fwd = new THREE.Vector3(Math.sin(watching), 0, Math.cos(watching));
      const to = _v.subVectors(eye, head); const L = to.length(); to.divideScalar(Math.max(L, 1e-6));
      // 換班交談與歇腳時注意力收窄。一旦看見動靜，日常行為中止並恢復平常視野。
      const cone = this.state === 'combat' ? -1 : this.duty?.kind==='talk' ? .55 :
        this.duty?.kind==='rest'||this.duty?.kind==='listen' ? .34 : .05;
      const range = this.state === 'combat' ? 110 : 60;
      this.sees = L < range && to.dot(fwd) > cone && G.solid.sees(head, eye) && (G.ground?.occupied || G.ground?.hitTest?.(head, to, L) == null) && !P.dead;
      if (this.sees) { this.lastSeen.copy(P.pos); this.contactAt = G.t; this.seeT += 0.2; } else this.seeT = 0;
    }
    const scout = spotScout(this, dt), attack = scout || P, targetSeen = !!scout || this.sees;
    loseContact(this, dt, targetSeen);
    // 無線電報位：同伴追的是上次回報的位置，沒有隔牆讀取玩家的新位置。
    if (this.state === 'combat' && this.sees && !scout && this.reportT <= 0) {
      this.reportT = this.type === 'officer' ? 0.65 : 1;
      shareContact(G.enemies, this, this.type === 'officer' ? 42 : 32, (e, p) => { if (!e.sees) e.alert(p, 0.8, true); });
    }
    // ---- 察覺：看得到就累積（越近越快；蹲著、在暗處慢一點）
    if (this.state !== 'combat') {
      if (this.sees) this.aware += dt * (1.3 / Math.max(1, dist / 7)) * (P.crouchK > 0.5 ? 0.55 : 1) * (P.sprint ? 1.5 : 1);
      else this.aware = Math.max(0, this.aware - dt * 0.06);
      if (this.aware >= 1) this.alert(P.pos, 1);
    }
    if (this.state !== 'combat') this.inspectBodies(dt);
    const duty=watchGesture(this,dt,viewDist);
    if(this.riding?.stepActor(dt))return;
    if(this.entry && (targetSeen || this.state!=='combat' || this.stagger>0 || this.pos.distanceToSquared(this.entry)<1.7 || (this.entryT+=dt)>6.8)){
      this.entry=null;this.path={};this.navT=0;
    }
    const mv = new THREE.Vector3();
    let speed = 0, face = s.yaw, mode = 'patrol', moveGoal = null;
    if (this.state === 'patrol' || this.state === 'idle') {
      if(duty?.kind==='talk'){
        const to=this.partner.pos;
        mv.set(to.x-this.pos.x,0,to.z-this.pos.z);
        face=Math.atan2(mv.x,mv.z);
        if(duty.walker===this && duty.met===null && Math.abs(wrap(face-s.bodyYaw))<1.05){
          speed=T.walk*clamp((mv.length()-2)*.87,.44,1);mv.normalize();moveGoal=to;
        }
      } else if(duty){
        face=this.def.yaw??s.yaw;
      } else if (this.patrol) {
        const tp = this.patrol[this.pi];
        _v.set(tp[0] - this.pos.x, 0, tp[1] - this.pos.z);
        if (_v.length() < 0.6) {
          const next = this.patrol[(this.pi + 1) % this.patrol.length];
          this.wait -= dt;
          if (this.wait < 1.15 && Math.hypot(next[0]-this.pos.x,next[1]-this.pos.z) > .6) {
            face = Math.atan2(next[0]-this.pos.x,next[1]-this.pos.z);
          }
          if (this.wait <= 0) { this.pi = (this.pi + 1) % this.patrol.length; this.wait = rr(1.5, 4); }
        } else {
          const distance = _v.length();
          face = Math.atan2(_v.x, _v.z);
          // 先把身體轉過來再起步，接近路口減速，把最後一步落在轉角。
          const turn = Math.abs(wrap(face - s.bodyYaw));
          speed = T.walk * (.35 + .65 * THREE.MathUtils.smoothstep(distance,.58,1.6));
          speed *= 1 - THREE.MathUtils.smoothstep(turn, .86, 1.8);
          mv.copy(_v).normalize();
          moveGoal={x:tp[0],z:tp[1]};
        }
      } else {
        // 站崗：偶爾左右看
        const home=this.def.entry||this.def;
        face = (this.def.yaw ?? 0) + Math.sin(G.t * 0.3 + this.id) * 0.54;
        const dx=home.x-this.pos.x, dz=home.z-this.pos.z;
        if (!this.post && Math.hypot(dx,dz)>1.1) {
          face=Math.atan2(dx,dz);mv.set(dx,0,dz).normalize();speed=T.walk;
          moveGoal=home;
        }
      }
      if (this.searchT > 0) {
        this.searchT -= dt; _v.subVectors(this.lastSeen, this.pos).setY(0);
        face = Math.atan2(_v.x, _v.z);
        if (_v.length() > 2 && !this.post) { mv.copy(_v).normalize(); speed = T.walk * 1.15; moveGoal = this.lastSeen; }
        else { speed = 0; face += Math.sin(G.t * 1.8 + this.id) * .65; }
        if (this.searchT <= 0 && !this.sees) { this.aware = Math.min(this.aware, .25); this.cover = null; this.path = {}; }
      } else if (this.aware > 0.3) { face = Math.atan2(this.lastSeen.x - this.pos.x, this.lastSeen.z - this.pos.z); speed = 0; }
      s.aimYaw = lerpAngle(s.aimYaw, face, 1 - Math.exp(-dt * 3));
      s.aimPitch = damp(s.aimPitch, 0, 3, dt);
      mode = 'patrol';
    } else if(this.entry) {
      // 先由街口進入現場，一旦看見玩家立即交還現有反應與搜尋流程。
      moveGoal=this.entry;
      mv.set(moveGoal.x-this.pos.x,0,moveGoal.z-this.pos.z).normalize();
      face=Math.atan2(mv.x,mv.z);
      speed=T.run; mode='run';
      s.aimYaw=lerpAngle(s.aimYaw,face,1-Math.exp(-dt*7));
      s.aimPitch=damp(s.aimPitch,0,5,dt);
    } else {
      // ---- 戰鬥
      const target = targetSeen ? attack.pos : this.lastSeen, dist = this.pos.distanceTo(target);
      const toP = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
      this.coverT -= dt; this.phaseT -= dt;
      if (this.sees && this.cover?.protected && this.coverTarget && this.coverTarget.distanceTo(target) > 6) this.coverT = 0;
      // 掩體被打爛，或躲著卻被看見（玩家繞到側面）：不待在原地挨打
      this.exposedT = this.cover?.protected && this.phase === 'hide' && this.sees && this.pos.distanceToSquared(this.cover) < .3 ? this.exposedT + dt : 0;
      if (!this.post && this.cover?.protected && (this.cover.box?.dead || this.exposedT > .45)) { this.usedCover = this.cover.clone(); this.cover = null; this.coverT = 0; this.exposedT = 0; }
      // 重傷且還有同伴：退到後面的掩體，只退一次
      if (!this.post && !this.fellBack && this.type !== 'heavy' && this.hp < T.hp * .4 && G.enemies.some(e => e !== this && !e.dead && e.state === 'combat')) {
        this.fellBack = true; this.fallT = 8; this.hunt = false; this.cover = null; this.coverT = 0;
      }
      this.fallT = Math.max(0, (this.fallT || 0) - dt);
      const sniper = this.type === 'sniper';
      // 多久沒看到玩家：躲太久就派人摸過去（往最後看到的位置找掩護）、丟手榴彈
      if (targetSeen) { this.notSeen = 0; this.hunt = false; } else this.notSeen += dt;
      if (!this.post && !sniper && !this.hunt && this.notSeen > (this.role === 'flank' ? 2 : 3.8) && this.type !== 'heavy' && !(this.fallT > 0) && mayHunt(G.enemies, this, this.notSeen)) { this.hunt = true; this.cover = null; this.coverT = 0; }
      // 有視線才看得出換彈；每側一名側翼兵推進，步槍兵與重裝兵輪流壓制。
      const support = !this.post && this.role === 'flank' && this.pushCd <= 0 && !scout && coveringFire(G.enemies, this);
      const informed = this.sees || support && G.t - (this.contactAt ?? -99) < 1.2;
      if (!this.post && this.role === 'flank' && informed && !scout && (this.sees && G.vm.reloadT >= 0 || support) && this.pushCd <= 0 && dist > 7 && dist < 36) {
        const goal = squadFlank(this.pos, target, G.enemies, this, this.side, Math.max(7, dist - 5), 0.45);
        const side = Math.sign((this.pos.z - target.z) * (goal.x - target.x) - (this.pos.x - target.x) * (goal.z - target.z)) || this.side;
        if (flankAvailable(G.enemies, this, side)) {
          this.cover = new THREE.Vector3(goal.x, this.pos.y, goal.z); this.cover.protected = false; this.coverT = 2.4;
          this.phase = 'move'; this.pushCd = 5; this.pushT = 2.4; this.pushSide = side; this.navT = 0;
        }
      }
      if (this.nades > 0 && !G.scout?.active && !this.sees && this.notSeen > 3 && G.throwGrenade && G.t - (G.lastNade ?? -99) > 8) {
        const dL = this.pos.distanceTo(this.lastSeen);
        if (dL > 7 && dL < 24) { this.nades--; G.lastNade = G.t; G.throwGrenade(s.headPos(new THREE.Vector3()).add(_w.set(0, 0.3, 0)), this.lastSeen.clone(), this); this.phase = 'hide'; this.phaseT = rr(0.8, 1.4); }
      }
      // 玩家的手榴彈落在 6 m 內：愣一下（0.3～0.8 秒）就往反方向跑；重裝兵、守點的不跑
      if (!this.post && this.type !== 'heavy') {
        this.nadeReact ??= rr(0.3, 0.8);
        for (const g of G.grenades) {
          if (!g.mine || !g.landed || g.t - g.landT < this.nadeReact || g.t >= g.fuse) continue;
          _v.set(this.pos.x - g.p.x, 0, this.pos.z - g.p.z); const L = _v.length(); if (L > 6) continue;
          if (L < 0.05) _v.set(1, 0, 0);
          this.cover = this.pos.clone().addScaledVector(_v.normalize(), 7); this.coverT = 2.5; this.phase = 'move'; this.hunt = false; break;
        }
      }
      if (!this.post && (!this.cover || this.coverT <= 0 || (this.phase !== 'move' && dist < 5))) {
        this.cover = this.findCover(this.hunt); this.peeks = 0; this.coverT = this.hunt ? rr(4, 7) : rr(6, 11); this.phase = 'move';
      }
      if (this.post && !this.cover) { this.cover = this.pos.clone(); this.phase = 'hide'; this.phaseT = rr(0.5, 1.5); }
      if (this.phase === 'move') {
        _v.set(this.cover.x - this.pos.x, 0, this.cover.z - this.pos.z);
        const L = _v.length();
        if (L < 0.5) { this.phase = this.cover.protected === false ? 'peek' : 'hide'; this.phaseT = this.phase === 'peek' ? rr(2.6, 4.4) : rr(0.3, 0.9); }
        else {
          mv.copy(_v).divideScalar(L);
          moveGoal = this.cover;
          speed = L > 3 ? T.run : T.walk * 1.4;
          // 移動中看得到玩家：邊走邊打（不跑時）
          mode = speed > T.walk * 2 ? 'run' : 'aim';
          if (this.role === 'support' && targetSeen && this.cover.protected === false) { speed = Math.min(speed, T.walk * 1.4); mode = 'aim'; }
        }
        face = toP;
      } else if (this.phase === 'hide') {
        this.burst = 0;
        s.crouchT = this.cover && this.cover.crouch ? 1 : 0;
        mode = 'patrol';
        face = toP;
        // 從探頭點真正退回掩體；走到遮蔽處才開始等下一次探頭。
        if (this.cover) {
          _v.set(this.cover.x - this.pos.x, 0, this.cover.z - this.pos.z);
          if (_v.length() > 0.2) { mv.copy(_v).normalize(); moveGoal = this.cover; speed = T.walk * 1.5; this.phaseT = Math.max(this.phaseT, 0.3); }
        }
        if (this.phaseT <= 0) {
          this.phase = 'peek';
          // 同一個位置探頭兩次就換地方，不讓玩家架好等
          if (++this.peeks > 2 && !this.post) { this.usedCover = this.cover?.clone(); this.coverT = 0; }
          const approach = this.cover?.peek ? this.pos.distanceTo(this.cover.peek) / PEEK_SPEED : 0;
          this.phaseT = rr(2.6, 4.4) + approach;
          if (approach) this.coverT = Math.max(this.coverT, this.phaseT);
          this.burst = 0; this.aimT = 0; this.aimedT = 0; this.duckAt = rr(0.3, 0.7);
        }
      } else if (this.phase === 'peek') {
        s.crouchT = this.cover && this.cover.crouch && this.cover.peekCrouch ? 1 : 0;
        mode = 'aim'; face = toP;
        if (this.cover?.peek) {
          _v.set(this.cover.peek.x - this.pos.x, 0, this.cover.peek.z - this.pos.z);
          if (_v.length() > 0.2) { mv.copy(_v).normalize(); moveGoal = this.cover.peek; speed = PEEK_SPEED; }
        }
        if (this.phaseT <= 0 || (this.burst <= 0 && this.aimT > 3)) {
          if (this.cover.protected === false) this.coverT = 0;
          else { this.phase = 'hide'; this.phaseT = rr(0.7, 1.8); if (Math.random() < 0.3) this.coverT = 0; }
        }
        // 被玩家用瞄準鏡對準（準心 3 度以內）一下子就縮回去，有時直接換位置
        if (this.sees && !scout && !this.shield && G.ads > 0.6 && G.aimDir && !this.post) {
          const to = s.chestPos(_u).sub(G.playerEye).normalize();
          if (to.dot(G.aimDir) > 0.9986) this.aimedT += dt; else this.aimedT = Math.max(0, this.aimedT - dt);
          if (this.aimedT > this.duckAt && this.burst <= 0) {
            if (this.cover.protected === false) this.coverT = 0;
            else { this.phase = 'hide'; this.phaseT = rr(0.7, 1.3); if (Math.random() < 0.35) this.coverT = 0; }
            this.aimedT = 0;
          }
        }
      }
      // 守點的（樓頂狙擊手、貨櫃牆上的兵）被打得踉蹌後走回原位：不然一路被推到樓頂裡面，看不到也打不到，這段就清不完
      if (this.post && this.stagger <= 0) { _v.set(this.def.x - this.pos.x, 0, this.def.z - this.pos.z); if (_v.length() > 0.3) { mv.copy(_v).normalize(); speed = T.walk; } }
      // 太近：退後＋側移，邊打
      if (targetSeen && dist < (this.shield ? 2.6 : 4.5) && !this.post) {
        mv.set(this.pos.x - attack.pos.x, 0, this.pos.z - attack.pos.z).normalize().add(_v.set(Math.cos(G.t + this.id), 0, Math.sin(G.t + this.id)).multiplyScalar(0.6)).normalize();
        moveGoal = null;
        speed = T.walk * 1.6; mode = 'aim'; s.crouchT = 0; this.phase = 'peek'; this.phaseT = Math.max(this.phaseT, 0.5);
      }
      // 瞄準：看得到（或剛看不到）時對準玩家身體
      let aimTgt = scout ? scout.pos.clone() : this.sees ? eye.clone().add(_w.set(0, -0.35, 0)) : this.lastSeen.clone().add(_w.set(0, 1.2, 0));
      // 看不到人但知道躲在哪：架槍的人壓制那個位置；玩家旁邊有油桶就打油桶
      const fresh = !targetSeen && G.t - (this.contactAt ?? -99) < 9;
      this.hazardCd -= dt;
      if (this.hazardCd <= 0) {
        this.hazardCd = .8; this.hazard = null;
        if (!sniper && !scout && (this.sees || fresh) && G.t - (G.lastHazard ?? -99) > 14) {
          const h = hazardShot(target, booms(G), this, G.enemies);
          if (h) { const from = s.headPos(new THREE.Vector3()), to = h.pos.clone().add(new THREE.Vector3(0, .5, 0)), L = from.distanceTo(to), hit = G.solid.ray(from, to.clone().sub(from).divideScalar(L), L + .5); if (hit?.b?.obj === h) this.hazard = h; }
        }
      }
      if (this.hazard && !this.hazard.alive) { this.hazard = null; G.lastHazard = G.t; }
      this.suppressing = !this.hazard && fresh && !this.hunt && !sniper && mode === 'aim' && this.phase === 'peek' && dist < 45 && this._suppress();
      if (this.hazard) aimTgt = this.hazard.pos.clone().add(new THREE.Vector3(0, .5, 0));
      const mayFire = targetSeen || this.suppressing || this.hazard;
      const mz = s.chestPos(new THREE.Vector3());
      const dy = aimTgt.y - mz.y, dh = Math.hypot(aimTgt.x - mz.x, aimTgt.z - mz.z);
      s.aimYaw = lerpAngle(s.aimYaw, Math.atan2(aimTgt.x - mz.x, aimTgt.z - mz.z), 1 - Math.exp(-dt * (this.shield ? 2.4 : mode === 'aim' ? 10 : 5)));
      s.aimPitch = damp(s.aimPitch, Math.atan2(dy, dh), 6, dt);
      // 開槍
      if (mode === 'aim' && mayFire) {
        this.aimT += dt;
        const ready = sniper ? 1.1 : this.reaction ?? 0.28;
        if (this.burst <= 0 && this.aimT > ready && (s.aimW ?? 1) > 0.8 && G.canShoot(this) && s.reloadT < 0 && this.stagger <= 0) { this.burst = Math.min(this.ammo, Math.round(rr(T.burst[0], T.burst[1] + 0.99))); this.shotT = 0; }
        if (this.burst > 0) {
          this.shotT -= dt;
          if (this.shotT <= 0) {
            const fired = this.fire(aimTgt, targetSeen && !this.hazard ? attack : STILL, !targetSeen || !!this.hazard); this.burst--; if (fired) this.ammo--; this.shotT = T.gap * rr(0.8, 1.3);
            if (this.burst <= 0) { this.aimT = sniper ? -0.6 : rr(-0.55, -0.18); }
            // 彈匣打空：蹲回掩護換彈
            if (this.ammo <= 0) { this.burst = 0; s.reloadT = 0; this.ammo = this.mag; if (this.phase === 'peek') { this.phase = 'hide'; this.phaseT = 1.8; } G.audio.reload && Math.random() < 0.5 && this.pos.distanceTo(P.pos) < 18 && G.audio.radio('enemy', this.pos); }
          }
        }
      } else { this.burst = 0; this.aimT = Math.max(0, this.aimT - dt * 2); }
      if (sniper) this._laser(mode === 'aim' && targetSeen && this.burst <= 0, aimTgt);
    }
    if (mode !== 'aim' && this.phase !== 'hide') s.crouchT = duty?.crouch||0;
    // ---- 移動＋碰撞＋同伴分開
    for (const e of G.enemies) {
      if (e === this || e.dead || !e.pos) continue;
      const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.8 && d2 > 1e-6) { const d = Math.sqrt(d2); mv.x += dx / d * 0.8; mv.z += dz / d * 0.8; }
    }
    if (speed > 0 && !this.post && this.stagger <= 0) {
      if (this.navT <= 0) {
        this.navT = 0.2;
        if(moveGoal && !duty && viewDist<36 && (mode==='run'||mode==='patrol') &&
           this.type!=='heavy' && s.tryTraverse?.(mv,moveGoal)){
          s.stepTraverse(dt);this.path={};return;
        }
        const foot = this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), probe = new THREE.Vector3();
        const boxes = [], clear = (ax, az, bx, bz) => {
          const mx = (ax + bx) / 2, mz = (az + bz) / 2;
          for (const box of G.solid.near(mx, mz, Math.hypot(bx - ax, bz - az) / 2 + 0.34, boxes)) {
            if (!box.noMove && !box.ramp && box.y1 > this.pos.y + 0.45 && box.y0 < this.pos.y + 1.7 && segmentBox(ax, az, bx, bz, box, 0.34)) return false;
          }
          for (const [x, z] of [[mx, mz], [bx, bz]]) if (Math.abs(G.solid.floorAt(x, z, this.pos.y + 0.5) - this.pos.y) > 0.6) return false;
          return true;
        };
        const goal = moveGoal ?? { x: this.pos.x + mv.x * 6, z: this.pos.z + mv.z * 6 };
        const path = routeDirection(this.path || (this.path = {}), this.pos, goal, clear, G.t, 1.5);
        const routed = path && this.path.points.length;
        const nav = steer(routed ? path.x : mv.x, routed ? path.z : mv.z, (x, z) => {
          probe.set(this.pos.x + x * 1.1, this.pos.y, this.pos.z + z * 1.1);
          return G.solid.pushOut(probe.clone(), 0.34, probe.y, probe.y + 1.7, 0.45) || !G.solid.sees(foot, probe.clone().add(new THREE.Vector3(0, 0.6, 0))) || Math.abs(G.solid.floorAt(probe.x, probe.z, probe.y + 0.5) - probe.y) > 0.6;
        }, this.side);
        this.nav.set(nav.x, 0, nav.z);
      }
      mv.copy(this.nav);
    }
    if (mode==='aim' && speed>0) {
      // A firing soldier can backpedal faster than he can step across his planted leg.
      const acrossHips = Math.abs(mv.x*Math.cos(s.bodyYaw)-mv.z*Math.sin(s.bodyYaw));
      speed = Math.min(speed, T.walk*1.32, T.walk*.76/Math.max(.1,acrossHips));
    }
    const want = mv.multiplyScalar(speed);
    if (this.stagger > 0) { this.stagger -= dt; want.copy(this.stagV); }
    // 從高掩體側邊探頭時身體側傾
    s.lean = 0;
    if (this.phase === 'peek' && this.cover && this.cover.peek) { const side = (this.cover.peek.x - this.cover.x) * Math.cos(s.bodyYaw) - (this.cover.peek.z - this.cover.z) * Math.sin(s.bodyYaw); s.lean = side > 0 ? -1 : 1; }
    s.vel.x = damp(s.vel.x, want.x, 8, dt); s.vel.z = damp(s.vel.z, want.z, 8, dt);
    const x0=this.pos.x,z0=this.pos.z;
    this.pos.x += s.vel.x * dt; this.pos.z += s.vel.z * dt;
    if (G.solid.pushOut(this.pos, 0.32, this.pos.y, this.pos.y + 1.7, 0.45) && dt > 0) {
      const maxSpeed = Math.hypot(s.vel.x,s.vel.z);
      s.vel.set((this.pos.x-x0)/dt,0,(this.pos.z-z0)/dt).clampLength(0,maxSpeed);
    }
    this.pos.y = G.solid.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.5, 0.1);
    // 卡住：換目標
    if (speed > 0.5) { this.stuckT += dt; if (this.stuckT > 1) { if (this.pos.distanceTo(this.last) < 0.3) { this.cover = null; this.coverT = 0; if (this.patrol) this.pi = (this.pi + 1) % this.patrol.length; } this.stuckT = 0; this.last.copy(this.pos); } }
    s.yaw = face; s.mode = mode;
    // 腳步聲
    const sp = Math.hypot(s.vel.x, s.vel.z);
    if (sp > 0.6) { this.stepPh += dt * sp / 1.5; if (this.stepPh > 1) { this.stepPh -= 1; if (dist < 25) G.audio.trooperStep(this.pos); } }
    // 遠的少做程序層
    s.update(dt, viewDist > 45);
  }

  inspectBodies(dt) {
    this.inspectT = (this.inspectT ?? 0) - dt; if (this.inspectT > 0) return; this.inspectT = .7;
    this.seenBodies ||= new Set();
    for (const e of this.G.enemies) {
      if (!e.dead || this.seenBodies.has(e.id) || e.pos.distanceTo(this.pos) > 12) continue;
      const head = this.s.headPos(new THREE.Vector3()), body = e.pos.clone().add(new THREE.Vector3(0, .4, 0));
      const dir = body.clone().sub(head).normalize();
      if (dir.dot(new THREE.Vector3(Math.sin(this.s.aimYaw), 0, Math.cos(this.s.aimYaw))) < .05 || !this.G.solid.sees(head, body)) continue;
      this.seenBodies.add(e.id); this.alert(e.pos, .65);
      if (this.G.t - this.lastSpeak > 3) { this.lastSpeak = this.G.t; this.G.audio.radio('enemy', this.pos); }
      for (const mate of this.G.enemies) if (mate !== this && !mate.dead && mate.state !== 'combat' && mate.pos.distanceTo(this.pos) < 20) {
        mate.seenBodies?.add(e.id); mate.alert(e.pos, .35);
      }
      break;
    }
  }

  // 從現在的位置打得到玩家躲藏的地方，或打得到擋在前面、打得爛的掩體
  _suppress() {
    const G = this.G;
    if (G.t < (this.supAt ?? 0)) return this.supOK;
    this.supAt = G.t + .4;
    const from = this.s.headPos(new THREE.Vector3()), to = this.lastSeen.clone().add(new THREE.Vector3(0, 1.1, 0)), L = from.distanceTo(to);
    const hit = G.solid.ray(from, to.sub(from).divideScalar(Math.max(L, 1e-6)), L);
    return (this.supOK = !hit || L - hit.t < 3.2 || !!hit.b?.obj?.alive && hit.b.obj.kind !== 'surface' && hit.t > 4);
  }

  // blind＝壓制或打油桶：彈道本來就會先撞到掩體，不要求看得到目標
  fire(tgt, target = this.G.player, blind = false) {
    const G = this.G, s = this.s, T = this.T;
    const m = s.muzzle(new THREE.Vector3());
    if (!blind && !G.solid.sees(m, tgt) || allyInLane(m, tgt, G.enemies, this, 0.3, 1.8)) { this.burst = 1; this.coverT = Math.min(this.coverT, 0.8); return false; }
    const dist = m.distanceTo(tgt);
    // 準度：距離、玩家移動、蹲、難度
    const P = target;
    let spread = T.acc * (1 + (P.moveK ?? Math.min(1, P.vel.length() / 7)) * 0.6) * (P.crouchK > 0.5 ? 0.85 : 1) * G.diff.acc;
    if (this.type !== 'sniper') spread *= clamp(dist / 12, 0.6, 1.6);
    // 預判：稍微領先玩家移動
    const lead = dist / T.speed * 0.85;
    const t = tgt.clone().addScaledVector(P.vel, lead);
    const d = t.sub(m).normalize();
    d.x += (Math.random() - 0.5) * spread * 2; d.y += (Math.random() - 0.5) * spread * 1.4; d.z += (Math.random() - 0.5) * spread * 2;
    d.normalize();
    G.bolt(m, d, T.speed, T.dmg * G.diff.dmg, this);
    s.recoil = 1;
    const kind = this.type === 'sniper' ? 'sniper' : this.type === 'heavy' ? 'heavy' : 'rifle';
    G.audio.enemyShot(m, kind);
    G.fx.muzzle(m, d, [3.2, 0.5, 0.25], this.type === 'sniper');
    return true;
  }

  _laser(on, tgt) {
    const L = this.laser;
    if (!on) { L.visible = false; this.glint = false; return; }
    const m = this.s.muzzle(new THREE.Vector3());
    const d = _v.subVectors(tgt, m); const len = d.length(); d.normalize();
    const hit = this.G.solid.ray(m, d, len);
    const l = hit ? hit.t : len;
    L.visible = true;
    L.position.copy(m).addScaledVector(d, l / 2);
    L.quaternion.setFromUnitVectors(_w.set(0, 1, 0), d);
    L.scale.set(1, l, 1);
    L.material.opacity = 0.35 + 0.35 * Math.min(1, this.aimT / 1.4);
    if (!this.glint) { this.glint = true; this.G.audio.sniperGlint(m); }
  }

  // 找掩護：附近矮牆／貨櫃／車子背對玩家那一側；看不到（蹲著）又能探頭
  // hunt＝去找躲起來的玩家：以最後看到的位置為準、要近一點、要能看到那裡（不偷看玩家真正的位置）
  findCover(hunt = false) {
    const G = this.G, S = G.solid, P = G.player, eye = this.sees ? G.playerEye : this.lastSeen.clone().add(new THREE.Vector3(0, 1.5, 0));
    const PP = this.sees ? P.pos : this.lastSeen;
    (this.coverTarget ||= new THREE.Vector3()).copy(PP);
    // 舉盾的人自己就是掩體：正面往前壓到六公尺左右
    if (this.shield) {
      const L = Math.max(.01, Math.hypot(this.pos.x - PP.x, this.pos.z - PP.z)), k = Math.min(L, 6.5) / L, a = this.side * .16;
      const x = (this.pos.x - PP.x) * k, z = (this.pos.z - PP.z) * k, v = new THREE.Vector3(PP.x + x * Math.cos(a) - z * Math.sin(a), this.pos.y, PP.z + x * Math.sin(a) + z * Math.cos(a));
      S.pushOut(v, 0.4, v.y, v.y + 1.7, 0.45); v.crouch = false; v.protected = false; return v;
    }
    // 同伴在玩家哪個方向（包抄：不要擠在同一邊）
    const mates = [];
    for (const e of G.enemies) if (e !== this && !e.dead && e.state === 'combat' && e.pos) mates.push(Math.atan2(e.pos.x - PP.x, e.pos.z - PP.z));
    const aimA = this.sees && G.aimDir ? Math.atan2(G.aimDir.x, G.aimDir.z) : null;
    const R = this.fallT > 0 ? 22 : 16, cands = [], hazards = booms(G);
    const boxes = S.near(this.pos.x, this.pos.z, R, []);
    for (const b of boxes) {
      const h = b.y1 - b.y0, fx = b.x1 - b.x0, fz = b.z1 - b.z0;
      if (b.ramp || b.y0 > this.pos.y + 0.3 || h < 0.75 || fx > 14 || fz > 14 || b.y1 < this.pos.y + 0.7) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const away = _v.set(cx - PP.x, 0, cz - PP.z).normalize();
      // 四個面中背對玩家的點
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (nx * away.x + nz * away.z < 0.3) continue;
        const along = rr(-0.35, 0.35);
        const px = nx !== 0 ? (nx > 0 ? b.x1 + 0.55 : b.x0 - 0.55) : cx + along * fx;
        const pz = nz !== 0 ? (nz > 0 ? b.z1 + 0.55 : b.z0 - 0.55) : cz + along * fz;
        const p = new THREE.Vector3(px, S.floorAt(px, pz, this.pos.y + 0.5), pz);
        if (Math.abs(p.y - this.pos.y) > 0.6) continue;
        if (S.pushOut(p.clone(), 0.3, p.y, p.y + 1.6, 0.45)) continue;
        const low = b.y1 - p.y < 1.7;
        const hidden = !S.sees(eye, _w.set(p.x, p.y + (low ? 0.95 : 1.5), p.z));
        let peek = null, peekOK = false;
        if (low) peekOK = S.sees(eye, _w.set(p.x, p.y + 1.5, p.z));
        else {
          // 高掩體從最近的邊緣探頭，站位需要同層空間和可用射界。
          const nearestSide = (nx !== 0 ? p.z - cz : p.x - cx) < 0 ? -1 : 1;
          for (const sg of [nearestSide, -nearestSide]) {
            const x = nz !== 0 ? (sg > 0 ? b.x1 + 0.45 : b.x0 - 0.45) : p.x;
            const z = nx !== 0 ? (sg > 0 ? b.z1 + 0.45 : b.z0 - 0.45) : p.z;
            if (Math.abs(x - p.x) + Math.abs(z - p.z) > 5 || !S.sees(eye, _w.set(x, p.y + 1.5, z))) continue;
            const y = S.floorAt(x, z, p.y + 0.5);
            if (Math.abs(y - p.y) > 0.45 || S.pushOut(_w.set(x, y, z), 0.34, y, y + 1.7, 0.45)) continue;
            peek = new THREE.Vector3(x, y, z); peekOK = true; break;
          }
        }
        const dp = p.distanceTo(PP), dm = p.distanceTo(this.pos);
        if (dp < 5) continue;
        if (!hidden || !peekOK) continue;
        let sc = (hidden ? 3 : 0) + (peekOK ? 2 : 0) - dm * 0.12 - Math.abs(dp - (this.type === 'sniper' ? 30 : this.fallT > 0 ? 26 : hunt ? 8 : 14)) * (hunt ? 0.12 : 0.05) + Math.random() * 0.6;
        const ang = Math.atan2(p.x - PP.x, p.z - PP.z);
        if (this.role === 'flank' && Math.sign(wrap(ang - Math.atan2(this.pos.x - PP.x, this.pos.z - PP.z))) === this.side) sc += 1.1;
        for (const m of mates) { const d = Math.abs(wrap(ang - m)); if (d < 0.6) sc -= (0.6 - d) * 2.5; }
        if (aimA !== null && Math.abs(wrap(ang - aimA)) > 1.0) sc += 0.8;   // 不在玩家準心前面
        for (const e of G.enemies) if (e !== this && !e.dead && e.cover && e.cover.distanceTo(p) < 1.6) sc -= 4;
        sc -= blastRisk(p, hazards) * 4;                                   // 不躲在油桶旁邊
        if (b.obj && b.obj.hp < 200) sc -= 0.5;                            // 一打就爛的掩體次之
        if (this.usedCover && this.usedCover.distanceToSquared(p) < 4) sc -= 2;   // 不回剛離開的位置
        cands.push({ p, box: b, sc, crouch: low, peekCrouch: false, peek, side: null });
      }
    }
    cands.sort((a, b) => b.sc - a.sc);
    if (cands.length && cands[0].sc > 1) { const c = cands[0]; const v = c.p; v.crouch = c.crouch; v.peek = c.peek; v.peekCrouch = c.peekCrouch; v.box = c.box; v.protected = true; return v; }
    // 沒掩護：往側邊找個位置
    const goal = hunt && this.pos.distanceTo(PP) < 14 ? searchPoint(PP, this.notSeen, this.side, 7, this.id)
      : squadFlank(this.pos, PP, G.enemies, this, this.side, hunt ? 7 : clamp(this.pos.distanceTo(PP), 8, 18), this.role === 'flank' ? 0.8 : 0.3);
    const v = new THREE.Vector3(goal.x, this.pos.y, goal.z);
    S.pushOut(v, 0.4, v.y, v.y + 1.7, 0.45);
    v.crouch = false; v.protected = false;
    return v;
  }

  dispose() {
    const G = this.G;
    this.s.mixer.stopAllAction(); this.s.mixer.uncacheRoot(this.s.model);
    for (const skeleton of new Set(this.s.meshes.map(m => m.skeleton))) skeleton.dispose();
    G.scene.remove(this.s.root); G.scene.remove(this.s.weapon);
    if (this.laser) G.scene.remove(this.laser);
    this.shield?.dispose();
  }
}

const LASER_GEO = new THREE.CylinderGeometry(0.004, 0.004, 1, 5, 1, true).translate(0, 0, 0);
let _lm = null;
function laserMat() { return (_lm = _lm || new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.2), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); }

export function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r;
  const h = b * b - cc; if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : (cc < 0 ? 0 : -1);
}
// 射線打膠囊（線段 a→b、半徑 r，d 是單位向量）：回傳進入的距離，沒打到 −1
export function rayCapsule(o, d, a, b, r) {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ox = o.x - a.x, oy = o.y - a.y, oz = o.z - a.z;
  const bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * ox + by * oy + bz * oz;
  const A = bb - bd * bd;
  if (A > 1e-9) {
    const B = bb * (d.x * ox + d.y * oy + d.z * oz) - bo * bd, C = bb * (ox * ox + oy * oy + oz * oz) - bo * bo - r * r * bb, h = B * B - A * C;
    if (h < 0) return -1;
    const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd;
    if (y > 0 && y < bb) return t >= 0 ? t : -1;   // 打在圓柱段
  }
  // 兩端的球
  const t0 = raySphere(o, d, a, r), t1 = raySphere(o, d, b, r);
  return t0 < 0 ? t1 : t1 < 0 ? t0 : Math.min(t0, t1);
}
// 士兵的命中膠囊：[骨頭 a, 骨頭 b, 從 a 往 b 的起點比例, 終點比例, 半徑（公尺，×體型）, 部位]
const HITCAPS = [
  ['Head', 'HeadTop_End', 0.3, 0.6, 0.125, 'head'],
  ['Hips', 'Spine2', 0, 1, 0.18, 'body'], ['LeftArm', 'RightArm', 0, 1, 0.1, 'body'],
  ...['Left', 'Right'].flatMap((s) => [
    [s + 'Arm', s + 'ForeArm', 0, 1, 0.09, 'limb'], [s + 'ForeArm', s + 'Hand', 0, 1, 0.075, 'limb'], [s + 'Hand', s + 'HandMiddle1', 0, 1.6, 0.065, 'limb'],
    [s + 'UpLeg', s + 'Leg', 0, 1, 0.135, 'limb'], [s + 'Leg', s + 'Foot', 0, 1, 0.095, 'limb'], [s + 'Foot', s + 'Toe_End', 0, 1, 0.065, 'limb'],
  ]),
];

// ---------------------------------------------------------------- 無人機
let DRONE = null;
function droneParts() {
  if (DRONE) return DRONE;
  const body = new THREE.MeshStandardMaterial({ color: 0x3e4533, roughness: 0.55, metalness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.6 });
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.25) });
  const g = {
    hull: new THREE.SphereGeometry(0.28, 20, 14).scale(1, 0.55, 1.25),
    ring: new THREE.TorusGeometry(0.22, 0.035, 8, 24).rotateX(Math.PI / 2),
    arm: new THREE.BoxGeometry(0.9, 0.04, 0.08),
    rotor: new THREE.CylinderGeometry(0.2, 0.2, 0.01, 18),
    eye: new THREE.SphereGeometry(0.06, 12, 8),
    gun: new THREE.CylinderGeometry(0.025, 0.025, 0.35, 8).rotateX(Math.PI / 2),
    fin: new THREE.BoxGeometry(0.02, 0.14, 0.2),
  };
  const rotorM = new THREE.MeshStandardMaterial({ color: 0x222222, transparent: true, opacity: 0.35, roughness: 0.4, depthWrite: false });
  return (DRONE = { body, dark, eye, rotorM, g });
}

export class Drone {
  constructor(G, def) {
    this.G = G; this.def = def; this.type = 'drone';
    const D = droneParts();
    const root = (this.root = new THREE.Group());
    const hull = new THREE.Mesh(D.g.hull, D.body); root.add(hull);
    const eye = new THREE.Mesh(D.g.eye, D.eye); eye.position.set(0, -0.04, 0.32); root.add(eye);
    const gun = new THREE.Mesh(D.g.gun, D.dark); gun.position.set(0, -0.14, 0.2); root.add(gun);
    const fin = new THREE.Mesh(D.g.fin, D.dark); fin.position.set(0, 0.1, -0.3); root.add(fin);
    this.rotors = [];
    for (const a of [0.785, 2.356, 3.927, 5.498]) {
      const arm = new THREE.Mesh(D.g.arm, D.dark); arm.rotation.y = a; arm.position.y = 0.02; root.add(arm);
      const x = Math.cos(a) * 0.42, z = -Math.sin(a) * 0.42;
      const ring = new THREE.Mesh(D.g.ring, D.body); ring.position.set(x, 0.03, z); root.add(ring);
      const r = new THREE.Mesh(D.g.rotor, D.rotorM); r.position.set(x, 0.03, z); root.add(r); this.rotors.push(r);
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    G.scene.add(root);
    this.pos = root.position; this.pos.set(def.x, def.y || 4, def.z);
    this.vel = new THREE.Vector3();
    this.hp = 90; this.dead = false; this.id = G.nextId++;
    this.yaw = def.yaw ?? 0; this.tilt = 0; this.t = rr(0, 10);
    this.state = def.alert ? 'combat' : 'patrol'; this.aware = def.alert ? 1 : 0; this.sees = false; this.losT = 0;
    this.shotT = rr(1, 2); this.burst = 0; this.home = this.pos.clone(); this.goal = this.pos.clone(); this.goalT = 0;
    this.fallV = 0; this.lastSeen = def.lastSeen ? new THREE.Vector3().copy(def.lastSeen) : def.alert ? G.player.pos.clone() : this.home.clone(); this.reportT = 0;
  }
  get alive() { return !this.dead; }
  hitTest(o, d, maxT) { if (this.dead) return null; const t = raySphere(o, d, this.pos, 0.55); return t >= 0 && t < maxT ? { t, part: 'body' } : null; }
  damage(dmg, dir, part = 'body', from = this.G.player.pos) {
    if (this.dead) return false;
    this.hp -= dmg; this.vel.addScaledVector(dir, 3); this.alert(from, 1);
    this.hp0 = this.hp0 || 90; this.barT = 2.6;   // 血條（hud.js）
    this.G.fx.spray(this.pos, dir.clone().negate(), 8);
    if (this.hp <= 0) { this.dead = true; this.fallV = 1; this.spin = rr(-6, 6); this.G.audio.droneStop(this.id); return true; }
    return false;
  }
  alert(p, k = 1, report = false) { if (this.dead) return; if (p) { this.lastSeen.copy(p); this.lostTime=0; } this.aware = Math.min(1, this.aware + k); if (this.aware >= 1) this.state = 'combat'; }
  update(dt) {
    const G = this.G, P = G.player;
    this.t += dt;
    for (const r of this.rotors) r.rotation.y += dt * (this.dead ? 8 : 60);
    if (this.dead) {
      // 冒煙墜落，撞地爆炸
      if (this.gone) return;
      this.vel.y -= 9.8 * dt; this.pos.addScaledVector(this.vel, dt);
      this.root.rotation.y += this.spin * dt; this.root.rotation.z += dt * 2;
      if (Math.random() < 0.5) G.fx.puff(this.pos, [0.15, 0.14, 0.13], 0.5);
      const fl = G.solid.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.2);
      if (this.pos.y < fl + 0.25 || G.solid.pushOut(this.pos.clone(), 0.3, this.pos.y - 0.2, this.pos.y + 0.2)) {
        if (G.destruct) G.destruct.explode(this.pos.clone(), 0.7); else { G.fx.explode(this.pos, 0.8); G.audio.explosion(this.pos, 0.6); G.splash(this.pos, 3, 30); }
        this.gone = true; this.root.visible = false;
      }
      return;
    }
    const eye = G.playerEye;
    this.losT -= dt;
    if (this.losT <= 0) { this.losT = 0.25; const distance = this.pos.distanceTo(eye);
      this.sees = distance < 50 && G.solid.sees(this.pos, eye) && (G.ground?.occupied || G.ground?.hitTest?.(this.pos, _v.subVectors(eye, this.pos).normalize(), distance) == null) && !P.dead; if (this.sees) this.lastSeen.copy(P.pos); }
    const scout = spotScout(this, dt), attack = scout || P, targetSeen = !!scout || this.sees, targetEye = scout ? scout.pos : eye;
    this.reportT -= dt;
    if (this.state === 'combat' && this.sees && !scout && this.reportT <= 0) { this.reportT = 1.2; shareContact(G.enemies, this, 36, (e, p) => { if (!e.sees) e.alert(p, 0.8, true); }); }
    if (this.state !== 'combat' && this.sees) { this.aware += dt * 1.2; if (this.aware >= 1) { this.state = 'combat'; G.audio.radio('enemy', this.pos); } }
    loseContact(this, dt, targetSeen, true);
    // 移動：巡邏繞圈；戰鬥時在玩家前上方 8～14 m 的圈上側飛
    this.goalT -= dt;
    if (this.goalT <= 0) {
      this.goalT = rr(1.5, 3);
      if (this.state === 'combat') {
        const at = this.lastSeen, a = Math.atan2(this.pos.x - at.x, this.pos.z - at.z) + rr(-0.9, 0.9), d = rr(8, 14);
        this.goal.set(at.x + Math.sin(a) * d, at.y + rr(3.5, 6), at.z + Math.cos(a) * d);
      } else this.goal.set(this.home.x + rr(-6, 6), this.home.y + rr(-0.5, 0.5), this.home.z + rr(-6, 6));
      // 不要飛進牆
      const hit = G.solid.ray(this.pos, _v.subVectors(this.goal, this.pos).normalize(), this.pos.distanceTo(this.goal));
      if (hit) this.goal.copy(this.pos).addScaledVector(_v, Math.max(0, hit.t - 1.2));
    }
    _v.subVectors(this.goal, this.pos);
    const acc = _v.clampLength(0, 1).multiplyScalar(this.state === 'combat' ? 9 : 4);
    acc.y += Math.sin(this.t * 2.3) * 0.6;
    this.vel.addScaledVector(acc, dt).multiplyScalar(Math.exp(-1.8 * dt));
    this.pos.addScaledVector(this.vel, dt);
    const hp = this.pos.clone(); if (G.solid.pushOut(hp, 0.6, this.pos.y - 0.3, this.pos.y + 0.3, 0)) { this.pos.x = hp.x; this.pos.z = hp.z; this.vel.multiplyScalar(0.3); }
    const want = this.state === 'combat' ? Math.atan2(this.lastSeen.x - this.pos.x, this.lastSeen.z - this.pos.z) : Math.atan2(this.vel.x, this.vel.z) || this.yaw;
    this.yaw = lerpAngle(this.yaw, want, 1 - Math.exp(-dt * 4));
    this.root.rotation.set(0, 0, 0); this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.yaw;
    this.root.rotation.x = clamp(this.vel.length() * 0.06, 0, 0.35);
    this.root.rotation.z = Math.sin(this.t * 1.7) * 0.05;
    G.audio.droneLoop(this.id, this.pos, 0.6 + 0.4 * Math.min(1, this.vel.length() / 4));
    // 開槍
    if (this.state === 'combat' && targetSeen) {
      this.shotT -= dt;
      if (this.shotT <= 0 && G.canShoot(this)) {
        const m = this.root.localToWorld(new THREE.Vector3(0, -0.14, 0.4));
        if (!G.solid.sees(m, targetEye) || allyInLane(m, targetEye, G.enemies, this, 0.3, 1.8)) { this.burst = 0; this.shotT = 0.2; return; }
        if (this.burst <= 0) this.burst = 3;
        const d = targetEye.clone().add(_w.set(0, scout ? 0 : -0.3, 0)).addScaledVector(attack.vel, 0.15).sub(m).normalize();
        const sp = 0.05 * G.diff.acc;
        d.x += rr(-sp, sp); d.y += rr(-sp, sp); d.z += rr(-sp, sp); d.normalize();
        G.bolt(m, d, 45, 6 * G.diff.dmg, this);
        G.audio.enemyShot(m, 'drone'); G.fx.muzzle(m, d, [3.2, 0.5, 0.25]);
        this.burst--;
        this.shotT = this.burst <= 0 ? rr(0.9, 1.5) : 0.14;
      }
    } else this.burst = 0;
  }
  dispose() { this.G.scene.remove(this.root); this.G.audio.droneStop(this.id); }
}
