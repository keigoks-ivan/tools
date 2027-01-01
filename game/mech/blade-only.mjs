// 只剩光劍：右手連同步槍被斬斷之後的打法。左鍵一刀，自動撲向準心附近的敵機；連著按就一台接一台
//   不加新按鍵：左鍵（右鍵也行）＝撲上去砍，F＝防護罩／處決，E＝槽滿時的一閃（光劍暴長，橫掃整片）
//   Combat 只要看到 C.blade.on 就把武器交給這裡；斷臂、火花、手上的光劍也都在這裡
import * as THREE from 'three';
import { blade, equipSaber } from './close-quarters.mjs';

export const BLADE = {
  range: 175, cone: .95, close: 26, speed: 235, reach: 11, rush: 1.15,   // range＝幾公尺內撲得到、cone＝離準心幾弧度、close＝貼身時不管方向
  wind: .05, hit: .055, rest: .3, chain: .11, sweep: 25, od: .085, heal: .018,   // chain＝砍完幾秒後可以接下一刀；sweep＝刀鋒掃到旁邊幾公尺
  hurt: { grunt: 1, brawler: .6, heavy: .42, ace: .4 },                  // 一刀吃掉幾成耐久
  boss: { guard: .015, open: .052, stag: .3 },                           // 頭目會用刀擋：擋一刀累積失衡，破防後才真的痛
  great: { r: 150, cone: 1.2, wind: .36, cut: .2, rest: .5, boss: .15, other: .75, long: 9 },
};
const clamp = THREE.MathUtils.clamp, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), UP = V(0, 1, 0), INK = new THREE.Color(1.1, 4.4, 9);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// 撲向誰：準心越近、距離越近越優先；貼身的不管方向
export function slashScore(dist, angle, locked = false, K = BLADE) {
  if (dist > K.range || dist > K.close && angle > K.cone) return Infinity;
  return angle * (dist < K.close ? .35 : 1) + dist / 230 - (locked ? .3 : 0);
}
// 這一刀砍掉幾成耐久
export function slashShare(kind, vehicle, boss, open, K = BLADE) {
  if (vehicle) return 1;
  if (boss) return open ? K.boss.open : K.boss.guard;
  return Math.min(1, (K.hurt[kind] ?? .5) * (open ? 2.4 : 1));
}

export class BladeOnly {
  constructor(C) { this.C = C; this.on = false; this.s = null; this.side = -1; this.t = 0; this.spark = 0; this.cuts = 0; this.great = 0; }

  // 拆掉右手：shed＝真的掉一隻手在地上；從檢查點回來時只要直接少一隻
  start({ shed = false } = {}) {
    if (this.on) return; const C = this.C, h = C.hero, b = h.bones; this.on = true;
    C.parts.armR = 0; C.rifle.ammo = C.rifle.mag; C.rifle.reload = -1; C.msl.locks = []; C.msl.locking = false; C.cannon.phase = null; C.lockTarget = null;
    if (shed) this.drop();
    b.shoulderR.visible = false; h.bladeOut = true; equipSaber(h, INK);
    const g = this.stump = new THREE.Group(), at = b.shoulderR.position;
    const mat = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.62, .78, .7, 14), mat(0x23272b, .85, .5)); cup.rotation.z = -Math.PI / 2; g.add(cup);
    this.hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.4, .5), fog: false });
    const cut = new THREE.Mesh(new THREE.CylinderGeometry(.5, .56, .1, 14), this.hot); cut.rotation.z = -Math.PI / 2; cut.position.x = .36; g.add(cut);
    for (let i = 0; i < 5; i++) {   // 垂下來的管線
      const a = i * 1.26, q = new THREE.CatmullRomCurve3([V(.3, Math.sin(a) * .34, Math.cos(a) * .34), V(.75, Math.sin(a) * .3 - .15, Math.cos(a) * .42), V(.85 + .1 * i, -.7 - .22 * (i % 3), Math.cos(a) * .5)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(q, 7, .055, 5), mat(i % 2 ? 0x16181a : 0x5a2019, .3, .7)));
    }
    g.position.copy(at); g.name = '斷臂'; b.torso.add(g); this.age = shed ? 0 : 9;
  }
  // 掉下來的手：沿用原本的網格，砸在地上就不動了
  drop() {
    const C = this.C, b = C.hero.bones; b.shoulderR.updateWorldMatrix(true, true);
    const g = this.arm = new THREE.Group(), o = b.shoulderR.getWorldPosition(V()); g.position.copy(o);
    b.shoulderR.traverse((m) => { if (!m.isMesh || !m.visible) return; const k = new THREE.Mesh(m.geometry, m.material); if (m.morphTargetInfluences) k.morphTargetInfluences = m.morphTargetInfluences.slice(), k.morphTargetDictionary = m.morphTargetDictionary; m.matrixWorld.decompose(k.position, k.quaternion, k.scale); k.position.sub(o); k.castShadow = true; g.add(k); });
    const y = C.player.yaw; g.userData.v = V(-Math.cos(y) * 7, 5, Math.sin(y) * 7); g.userData.w = V(1.6, .5, 2.2); C.scene.add(g);
  }
  dispose() {
    if (!this.on) return; const b = this.C.hero.bones; b.shoulderR.visible = true; this.C.hero.bladeOut = false; this.on = false;
    this.stump?.removeFromParent(); this.stump?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.arm?.removeFromParent(); this.stump = this.arm = null;
  }

  get busy() { return !!this.s; }
  pick() {
    const C = this.C, p = C.player; let best = null, bs = Infinity;
    for (const e of C.enemies) {
      if (e.dead || e.gone || e.dropping || e.fled || e.frontFriendly || e.training) continue;
      const d = e.pos.distanceTo(p.pos); if (d > BLADE.range || e.los === false && d > 60) continue;
      const s = slashScore(d, C.angTo(e), e === C.lockTarget); if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  update(dt, inp) {
    const C = this.C; this.t += dt; this.fx(dt);
    if (C.cq.exec) { if (this.s) this.end(); return; }
    C.rifle.ammo = C.rifle.mag; C.rifle.reload = -1; C.parts.armR = 0;
    const want = !!(inp.fire || inp.lockHold);
    if (!this.s) { C.autoLock(dt); C.aimAssist(dt); }
    if ((inp.od || inp.cannon) && C.od.gauge >= 1 && !(this.s?.great)) { this.begin(null, true); return; }
    if (C.od.gauge >= 1 && !this.told) { this.told = true; if ((this.tips = (this.tips || 0) + 1) < 3) C.say('一閃', '按 E　橫掃全場', 1.8, 'cy'); } else if (C.od.gauge < 1) this.told = false;
    if (!this.s) { if (want) this.begin(this.pick()); else this.view('idle', this.t); return; }
    this.step(dt, want);
  }

  begin(e, great = false) {
    const C = this.C, p = C.player; this.side = -this.side; C.hero.swingSide = this.side;
    this.s = { e, great, phase: 'wind', t: 0, best: 1e9, stall: 0, over: 0, air: p.flying, struck: false, y: p.yaw };
    p.act = { lock: true, coil: .7, lean: .2 }; C.hero.swing = .94;
    if (great) { C.od.gauge = 0; C.od.active = false; C.audio.overdrive(); C.cockpit.kick('qb', 1.2); C.slowmo = Math.max(C.slowmo, .25); }
    else if (e) { C.lockTarget = e; C.audio.quickBoost(); } else C.audio.saberSwing();
    if (p.grounded) C.fx.skid(p.pos, _a.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)), 1);
  }
  view(phase, t) { this.C.cq.view = phase ? { phase, t, side: this.side } : null; this.C.cq.cabBlade(!!phase); }

  step(dt, want) {
    const C = this.C, S = this.s, K = BLADE, p = C.player, h = C.hero, e = S.e; S.t += dt;
    C.cq.safeT = Math.max(C.cq.safeT, S.phase === 'dash' ? .05 : 0);   // 只有撲出去的那一瞬間打不到你
    if (!h.firstPerson && (S.phase === 'cut' || S.great)) { const [a, b] = blade(h); if (S.great) b.sub(a).multiplyScalar(this.great * 1.02).add(a); C.fx.saberArc(a, b, INK); }
    if (S.great) return this.big(dt);
    if (e) this.face(e, dt);
    if (S.phase === 'wind') {
      h.swing = .94 - .1 * Math.min(1, S.t / K.wind); this.view('wind', S.t * 3);
      if (S.t < K.wind) return; S.phase = 'dash'; S.t = 0; p.act.lean = .45; C.cockpit.kick('qb', .9); C.cockpit.fovKick = 7;
      if (!e) { const f = C.aimDir; S.dir = V(f.x, p.flying ? f.y : 0, f.z).normalize(); }
      return;
    }
    if (S.phase === 'dash') {
      h.swing = .84 - .12 * Math.min(1, S.t / .16); this.view('rush', S.t);
      if (!e) { p.dashV.copy(S.dir).multiplyScalar(150); p.dashT = .06; if (S.t > .14) this.cut(); return; }
      if (e.dead || e.gone) { this.end(); return; }
      const r = K.reach * (.55 + .45 * (e.scale || 1)) + (e.vehicle ? 1.5 : 0), dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz), dy = e.pos.y - (e.vehicle && e.kind !== 'tank' ? 6 : 0) - p.pos.y, left = Math.max(0, d - r), n = Math.max(d, .1);
      if (left < 1.4 && Math.abs(dy) < 9) { this.cut(); return; }
      const v = Math.min(K.speed, left / Math.max(dt, .008));
      if (d < S.best - .4) { S.best = d; S.stall = 0; } else if (left > 1.2) S.stall += dt;
      if (S.stall > .06 && !(S.over > 0)) { S.stall = 0; if (!C.cq.breach(dx / n, dz / n)) S.over = .3; }   // 矮房子撞穿，高的翻過去
      const over = S.over > 0; if (over) S.over -= dt;
      const lift = over || Math.abs(dy) > 3; if (lift) { p.flying = true; p.grounded = false; p.airT = Math.max(p.airT, 1); }
      p.dashV.set(dx / n * v, over ? 78 : lift ? clamp(dy / Math.max(.06, left / K.speed), -150, 150) : 0, dz / n * v); p.dashT = .07;
      if (S.t > K.rush) this.end();
      return;
    }
    p.vel.x *= Math.exp(-11 * dt); p.vel.z *= Math.exp(-11 * dt);
    if (S.phase === 'cut') {
      h.swing = .7 - .16 * Math.min(1, S.t / (K.hit * 1.7)); this.view('cut', .02 + S.t * 1.5);
      if (!S.struck && S.t >= K.hit) this.land();
      if (S.t >= K.hit * 1.7) { S.phase = 'rest'; S.t = 0; p.act.lock = false; }
      return;
    }
    h.swing = Math.max(.02, .54 * (1 - S.t / K.rest)); this.view('cut', .12 + S.t * 1.6);
    if (S.t > K.chain && want) { const q = this.pick(); if (q || S.t > .2) { this.end(true); this.begin(q); return; } }
    if (S.t >= K.rest) this.end();
  }
  face(e, dt) {
    const p = this.C.player, c = e.chest(_a).sub(this.C.eye), k = 1 - Math.exp(-13 * dt);
    p.yaw += wrap(Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - p.yaw) * k; p.pitch += (clamp(Math.atan2(c.y, Math.max(8, Math.hypot(c.x, c.z))), -.4, .5) - p.pitch) * k;
  }
  cut() { const S = this.s, p = this.C.player; S.phase = 'cut'; S.t = 0; p.dashT = 0; p.vel.multiplyScalar(.12); p.act.coil = .4; p.act.lean = .24; this.C.audio.saberSwing(); }

  // 這一刀掃到的：主目標一定中，旁邊 sweep 公尺內、在刀鋒那半邊的也中
  land() {
    const C = this.C, S = this.s, p = C.player, f = _b.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)).clone(); S.struck = true; this.cuts++; let n = 0, down = 0;
    for (const e of C.enemies.slice()) {
      if (e.dead || e.gone || e.dropping || e.frontFriendly) continue;
      if (e !== S.e) { if (e.big) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > BLADE.sweep || Math.abs(e.pos.y - p.pos.y) > 14 || d > 7 && (dx * f.x + dz * f.z) / d < .1) continue; }
      n++; if (this.wound(e, f)) down++;
    }
    for (const M of C.missiles) if (M.own === 'enemy' && M.pos.distanceTo(p.pos) < 34) M.life = 0;   // 飛彈、砲彈一起劈掉
    this.fell(p.pos, f, 13);
    if (!n) return; if (down > 1) C.callout = { text: `一刀 ${down} 台`, sub: '', color: 'cy', t: 1, T: 1 };
    C.hitstop = Math.max(C.hitstop, down ? .075 : .05); C.cq.jolt(.55, this.side); C.cockpit.fovKick = -7; C.critMark = 1; p.en = 100; p.overheat = 0;
  }
  wound(e, f, big = false) {
    const C = this.C, p = C.player, at = e.chest(V()), boss = C.cq.isBoss(e), open = e.stagT > 0 || e.overT > 0 || e.openT > 0; C.stats.shots++;
    // 牠也正好揮刀過來：兩把刀撞在一起，牠先失衡
    if (!big && e.lunge > 0 && !e.vehicle) {
      e.vel.set(f.x * 34, 0, f.z * 34); C.cq.stagger(e, boss ? 2.6 : 3, 'parry'); this.clash(at, f); C.callout = { text: '拼刀', sub: '再砍', color: 'cy', t: 1, T: 1 }; C.heat?.add('guard'); return false;
    }
    const share = big ? (boss ? BLADE.great.boss : e.big ? e.share * 3 : e.vehicle || e.kind === 'grunt' ? 1 : BLADE.great.other) : e.big ? e.share : slashShare(e.kind, e.vehicle, boss, open);   // big＝戰艦、砲艦上的砲塔與爐心：一刀只砍掉 share 成
    const dmg = share >= 1 ? e.ap + 1 : e.apMax * share, dies = dmg >= e.ap && !e.fleeAt && !(boss && e.shiftT > 0);
    if (dies && !e.vehicle && e.m?.bones) e.cleave = { t: 0, side: this.side };
    C.damageEnemy(e, dmg, 0, at, f, true);
    if (!e.dead) {
      e.cleave = null;
      if (!e.vehicle) {
        if (!open) { e.stag += e.K.stag * (boss ? BLADE.boss.stag : .55); if (e.stag >= e.K.stag) C.cq.stagger(e, boss ? 3.2 : 2.4); else this.clash(at, f, .5); }
        const out = C.enc?.E?.pts[C.enc.cur?.at], push = out && (e.pos.x - out.x) * f.x + (e.pos.z - out.z) * f.z > 90 ? -8 : boss ? 14 : 24;   // 快出戰區就改往回彈
        e.vel.x += f.x * push; e.vel.z += f.z * push; e.m.motion?.reel?.('cut');
        if (e.kind === 'ace' && !(e.stagT > 0)) e.eager = true;   // 王牌擋完會馬上回一刀
      }
    } else {
      if (e.vehicle) { C.fx.explosion(_a.copy(at).addScaledVector(f, 9).setY(at.y + 5).clone(), 1.7); C.audio.explosion(at, 1.1); }   // 載具當場劈爆
      p.ap = Math.min(p.apMax, p.ap + p.apMax * BLADE.heal); if (!C.od.active) C.od.gauge = Math.min(1, C.od.gauge + BLADE.od); }
    const rx = f.z, rz = -f.x;
    for (let i = -1; i <= 1; i++) C.fx.impact(_a.set(at.x + rx * i * 1.8 - f.x * 2, at.y + i * 1.1, at.z + rz * i * 1.8 - f.z * 2), _c.set(-f.x + rx * i * .5, .6, -f.z + rz * i * .5).normalize(), 'armor');
    C.audio.impact(at, 'saber'); return e.dead;
  }
  clash(at, f, k = 1) {
    const C = this.C, q = _a.copy(at).addScaledVector(f, -5).clone();
    for (let i = 0; i < 5; i++) C.fx.impact(q, _c.set(Math.sin(i * 1.3) - f.x * .4, .5 + .3 * Math.cos(i), Math.cos(i * 1.3) - f.z * .4).normalize(), 'armor');
    C.cockpit.flashAt(new THREE.Color(.7, 1.3, 1.8), 9 * k, 0, .1, -1.2); C.audio.impact(q, 'armor'); C.audio.impact(q, 'saber'); C.hitstop = Math.max(C.hitstop, .1 * k); C.cq.jolt(.8 * k, 0);
  }
  // 刀鋒掃過的矮房子與樹
  fell(at, f, r) {
    const w = this.C.world; w.stomp?.(at.x + f.x * 9, at.z + f.z * 9, r, f.x * 40, f.z * 40);
    if (w.nearBoxes && w.hitBuilding) for (const b of w.nearBoxes(at.x + f.x * 9, at.z + f.z * 9, r * .5, [])) if (b.bld?.st === 0 && b.top > at.y + 2) { w.hitBuilding(V(clamp(at.x, b.x0, b.x1), Math.min(b.top - .5, at.y + 6), clamp(at.z, b.z0, b.z1)), 3.2, V(-f.x, 0, -f.z)); break; }
  }

  // ---- 一閃：光劍暴長，身體跟著擰一整圈
  big(dt) {
    const C = this.C, S = this.s, G = BLADE.great, p = C.player, h = C.hero, k = clamp(S.t / G.wind, 0, 1);
    C.cq.safeT = Math.max(C.cq.safeT, .3); p.vel.multiplyScalar(Math.exp(-8 * dt));
    if (S.phase === 'wind') {
      this.great = 1 + (G.long - 1) * k * k; h.swing = .95 - .23 * k; this.view('wind', .16 * k); C.fx.impact(_a.copy(p.pos).setY(p.pos.y + 16), UP, 'beam');
      if (S.t >= G.wind) { S.phase = 'cut'; S.t = 0; C.audio.saberSwing(); C.audio.cannon(p.pos.clone()); C.cockpit.kick('land', 1.3); C.cockpit.fovKick = -13; }
    } else if (S.phase === 'cut') {
      const u = Math.min(1, S.t / G.cut); h.swing = .72 - .2 * u; this.view('cut', .02 + .2 * u);
      if (!S.struck && u > .45) { S.struck = true; this.sweep(); }
      if (u >= 1) { S.phase = 'rest'; S.t = 0; p.act.lock = false; }
    } else {
      const u = S.t / G.rest; this.great = Math.max(1, G.long * (1 - u * 2.4)); h.swing = Math.max(.02, .52 * (1 - u)); this.view('cut', .24 + S.t); if (u >= 1) this.end();
    }
    if (h.saber) h.saber.scale.set(1 + (this.great - 1) * .16, this.great, 1 + (this.great - 1) * .16);
  }
  sweep() {
    const C = this.C, G = BLADE.great, p = C.player, f = V(Math.sin(p.yaw), 0, Math.cos(p.yaw)); let down = 0;
    for (const e of C.enemies.slice()) {
      if (e.dead || e.gone || e.dropping || e.frontFriendly) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > G.r || Math.abs(e.pos.y - p.pos.y) > 70 || d > 20 && Math.abs(wrap(Math.atan2(dx, dz) - p.yaw)) > G.cone) continue;
      if (this.wound(e, V(dx / (d || 1), 0, dz / (d || 1)), true)) down++;
    }
    for (const M of C.missiles) if (M.own === 'enemy' && M.pos.distanceTo(p.pos) < G.r) M.life = 0;
    for (let i = -5; i <= 5; i++) { const a = p.yaw + i * .2, r = 34 + 9 * (i & 1), x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; C.fx.dust(V(x, C.world.height(x, z), z), 4); C.fx.saberArc(_a.set(p.pos.x + Math.sin(a) * 12, p.pos.y + 11, p.pos.z + Math.cos(a) * 12), _c.set(p.pos.x + Math.sin(a) * 92, p.pos.y + 9, p.pos.z + Math.cos(a) * 92), INK); }
    for (const r of [16, 34, 52]) this.fell(_b.set(p.pos.x + f.x * r, p.pos.y, p.pos.z + f.z * r).clone(), f, 15);
    C.slowmo = Math.max(C.slowmo, .55); C.hitstop = Math.max(C.hitstop, .12); C.callout = { text: '一閃', sub: down ? `${down} 台` : '', color: 'cy', t: 1.4, T: 1.4 }; C.cq.jolt(1.2, this.side);
  }

  end(chain = false) {
    const C = this.C, S = this.s, p = C.player; this.s = null; p.act = null; p.dashT = 0; this.great = 1; C.hero.saber?.scale.setScalar(1); C.hero.swing = 0; if (!chain) this.view(null);
    if (!S.air && p.flying && p.clearance < 14 && !chain) p.flying = false; else if (p.flying) { p.flightAltitude = p.pos.y; p.dashFlight = true; }
  }
  // 斷口冒火花、慢慢冷卻；掉下去的手落地
  fx(dt) {
    const C = this.C, b = C.hero.bones; this.age += dt;
    const k = Math.max(.05, 1 - this.age / 9); this.hot?.color.setRGB(9 * k, 2.4 * k * k, .5 * k * k);
    if ((this.spark -= dt) < 0) { this.spark = this.age < 6 ? .12 + Math.random() * .3 : .7 + Math.random() * 1.6; if (this.stump && !C.hero.firstPerson) { this.stump.getWorldPosition(_a); C.fx.impact(_a, _c.set(Math.random() - .5, .4, Math.random() - .5).normalize(), 'armor'); if (this.age < 9) C.fx.trail(_a); } }
    const g = this.arm; if (!g || g.userData.done) return; const v = g.userData.v, y = C.world.height(g.position.x, g.position.z) + .7;
    v.y -= 26 * dt; g.position.addScaledVector(v, dt); g.rotation.x += g.userData.w.x * dt; g.rotation.z += g.userData.w.z * dt;
    if (g.position.y < y) { g.position.y = y; if (v.y < -7) { v.y *= -.22; v.x *= .4; v.z *= .4; g.userData.w.multiplyScalar(.35); C.fx.dust(g.position, 1.8); C.audio.impact(g.position, 'armor'); } else { g.userData.done = true; C.fx.smokeColumn?.(g.position.clone(), 14); } }
  }
}
