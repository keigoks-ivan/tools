// 王牌戰分階段：有名字的敵機打到三分之二、三分之一時換打法。每種新招都有預兆，躲過或擋掉之後會露出破綻
//   王牌、突擊型：光劍連斬 → 三連光束＋跳躍重擊；重裝：跳躍重擊 → 加倍齊射；一般機：長連射 → 跳躍重擊
//   陣地戰與空戰頭目（frontActor、harborAir）有自己的階段，不走這裡
import * as THREE from 'three';

export const DUEL = {
  cuts: [.66, .33], shift: 1.3, guard: .1, armor: [1, .52, .42], brace: 1,   // guard＝換階段時只吃一成傷害；armor＝各階段正面打的傷害倍率；brace＝每失衡過一次，之後就更難再打到失衡
  haste: [0, .15, .35], gap: .36, beam: .62,        // haste＝開火冷卻加快；gap＝三連光束的間隔；beam＝追加光束的傷害比例
  open: { combo: 1.5, slam: 1.6, volley: 2.2, dmg: 1.3, stag: 1.8 },
  slam: { T: 1.35, lock: .5, peak: 24, r: 32, short: 21, dmg: 900, cd: [8, 12], min: 7, max: 170, high: 34 },
};
const NAMES = ['', '第二階段', '最終階段'];
const TIPS = {
  ace: ['', '光劍連斬：砍完有破綻', '三連光束、跳躍重擊：落地有破綻'],
  brawler: ['', '光劍連斬：砍完有破綻', '跳躍重擊：落地前噴開'],
  heavy: ['', '跳躍重擊：落地前噴開', '加倍齊射：射完有破綻'],
  grunt: ['', '長連射：找掩護再反擊', '跳躍重擊：落地前噴開'],
};
const clamp = THREE.MathUtils.clamp, rand = (a, b) => a + Math.random() * (b - a);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class BossPhases {
  constructor(C) { this.C = C; this.slam = null; }
  eligible(e) { return !!TIPS[e.kind] && !e.vehicle && !e.harborAir && !e.frontActor && !e.training && (e === this.C.boss || !!e.bossName || !!e.duel); }
  phase(e) { return e.act || 0; }
  name(e) { return NAMES[e.act || 0]; }
  // 會撤退的頭目：把階段平均放在撤退線以上
  cut(e, i) { if (e.cuts) return e.cuts[i]; const floor = e.fleeAt || e.flee || 0; return floor + (1 - floor) * DUEL.cuts[i]; }

  // 傷害結算前：回傳實際傷害與失衡，shift＝這一下剛好打進下一階段
  limit(e, dmg, stag) {
    if (!this.eligible(e)) return { dmg, stag, shift: false };
    if (e.shiftT > 0) return { dmg: dmg * DUEL.guard, stag: 0, shift: false };
    // 破綻或失衡時裝甲沒用；其他時候越後面越硬
    if (e.openT > 0) { dmg *= DUEL.open.dmg; stag *= DUEL.open.stag; }
    else if (!(e.stagT > 0)) { const k = DUEL.armor[e.act || 0]; dmg *= k; stag *= k / (1 + DUEL.brace * (e.reels || 0)); }
    if (e.slam) stag = 0;
    let i = e.act || 0;
    while (i < 2 && e.ap <= e.apMax * this.cut(e, i) + .5) i++;   // 讀檔或陣地戰留下的耐久已經低於門檻
    e.act = i;
    if (i < 2 && e.ap - dmg <= e.apMax * this.cut(e, i)) return { dmg: Math.max(0, e.ap - e.apMax * this.cut(e, i)), stag: 0, shift: true };
    return { dmg, stag, shift: false };
  }

  shift(e) {
    const C = this.C, pl = C.player, a = Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
    e.act = (e.act || 0) + 1; e.shiftT = DUEL.shift; e.openT = 0; this.endSlam(e);
    e.stag = 0; e.stagT = 0; e.overT = 0; e.lunge = 0; e.lungeHit = false; e.combo = 0; e.charge = 0; e.shots = 0; e.volley = 0; e.burst = 0; e.warn = 1;
    e.fireCd = 1.7; e.altCd = Math.max(e.altCd, 2.6); e.slamCd = this.wantsSlam(e) ? .5 : 99; e.eager = !this.wantsSlam(e) || e.kind === 'ace';   // 新招馬上用一次
    if (e.m) e.m.swing = 0;
    for (const key of ['arm', 'legs', 'back']) if (e.hull?.[key].broken) C.wreck.restore(e, key);
    // 往後彈開，拉出重新對峙的距離
    e.vel.set(Math.sin(a) * 44, e.airborne ? e.vel.y : 15, Math.cos(a) * 44); e.grounded = false; e.qbT = .3;
    const at = e.chest(V3());
    C.fx.explosion(at, 1); C.fx.dust(V3(e.pos.x, e.pos.y, e.pos.z), 3 * e.scale);
    for (let i = 0; i < 6; i++) C.fx.impact(at, V3(Math.sin(i), .5, Math.cos(i)).normalize(), 'armor');
    C.audio.overdrive(); C.audio.alert('lock');
    C.cockpit.kick('land', 1); C.cockpit.fovKick = -9;
    C.slowmo = Math.max(C.slowmo || 0, .5); C.hitstop = Math.max(C.hitstop || 0, .12);
    C.say(`${e.bossName || e.label || 'ACE'}・${NAMES[e.act]}`, TIPS[e.kind][e.act], 3, 'rd');
    C.heat?.add('phase');
  }

  open(e, t) { e.openT = Math.max(e.openT || 0, t); e.overT = Math.max(e.overT, t * .8); this.C.note('敵機露出破綻', 'am'); }

  // 光劍揮完：還有下一刀就接著來；抓準時機的閃避會打斷連斬
  startCombo(e) { e.combo = this.eligible(e) && (e.kind === 'ace' || e.kind === 'brawler') ? e.act || 0 : 0; e.comboed = e.combo > 0; }
  nextSlash(e, dist, plan) {
    if (!e.comboed) return;
    const perfect = this.C.cq?.focusT > 0;
    if (e.combo > 0 && !perfect && e.stagT <= 0 && dist < 85) {
      e.combo--; e.overT = 0;
      const p = plan(dist); e.lunge = .45 + Math.max(.34, p.t); e.lungeV = Math.max(70, p.v); e.lungeHit = false;
      this.C.audio.alert('lock');
      return;
    }
    e.combo = 0; e.comboed = false;
    if (e.stagT <= 0) this.open(e, DUEL.open.combo);
  }
  beams(e) { e.shots = this.eligible(e) && (e.act || 0) >= 2 ? 2 : 0; }
  volley(e) { return this.eligible(e) && (e.act || 0) >= 2 ? 11 : 6; }
  burst(e) { return this.eligible(e) && (e.act || 0) >= 1 ? 18 : 9; }

  wantsSlam(e) { const p = e.act || 0; return e.kind === 'heavy' ? p >= 1 : p >= 2; }
  // 跳躍重擊：先升空、跟著你移動，最後 lock 秒鎖定落點
  trySlam(e, dt) {
    const C = this.C, S = DUEL.slam, pl = C.player, w = C.world;
    e.slamCd = (e.slamCd ?? rand(3, 5)) - dt;
    if (e.slamCd > 0 || this.slam || !e.grounded || e.stagT > 0 || e.overT > 0 || e.lunge > 0 || e.charge > 0 || e.volley > 0 || e.burst > 0 || !e.los || e.lame || e.components?.booster?.disabled) return;
    const d = Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z), g = w.support(pl.pos.x, pl.pos.z, 4, pl.pos.y + 2);
    e.slamCd = .8;
    if (d < S.min || d > S.max || pl.pos.y - g > S.high || C.cq?.exec || !C.canAttack(e)) return;
    const to = this.spot(e.pos, V3());
    for (let i = 1; i <= 8; i++) {   // 頭上有屋頂或半路有高樓就不跳
      const s = i / 8, x = e.pos.x + (to.x - e.pos.x) * s, z = e.pos.z + (to.z - e.pos.z) * s;
      if (w.support(x, z, 5, 1e4) > this.height(e.pos.y, to.y, s) + (i === 8 ? 3 : -4)) return;
    }
    e.slamCd = rand(...S.cd);
    e.slam = { t: 0, from: e.pos.clone(), to }; this.slam = e;
    e.grounded = false; e.warn = 1;
    C.fx.dust(e.pos, 3 * e.scale); C.audio.enemyBoost(e.id, e.pos, 1); C.audio.alert('lock');
  }
  // 落在玩家前方 short 公尺：看得到它砸下來，圈仍然罩住玩家
  spot(from, out) {
    const p = this.C.player.pos, w = this.C.world, dx = from.x - p.x, dz = from.z - p.z, n = Math.hypot(dx, dz) || 1, k = Math.min(DUEL.slam.short, n);
    const x = p.x + dx / n * k, z = p.z + dz / n * k;
    return out.set(x, w.support(x, z, 4, p.y + 4), z);
  }
  height(a, b, s) { return a + (b - a) * s + DUEL.slam.peak * 4 * Math.max(0, s ** .8 * (1 - s ** 2.2)); }

  step(e, dt) {
    const C = this.C, S = DUEL.slam, pl = C.player, X = e.slam, w = C.world, m = e.m;
    X.t += dt; e.warn = 1;
    const s = clamp(X.t / S.T, 0, 1), left = S.T - X.t;
    if (left > S.lock) {
      const q = this.spot(X.from, V3());
      if (Math.abs(q.y - X.from.y) < 40 && w.support(q.x, q.z, 5, 1e4) < q.y + 4) X.to.copy(q);
    }
    const u = smooth(0, 1 - S.lock / S.T * .55, s), px = e.pos.x, pz = e.pos.z, py = e.pos.y;
    e.pos.set(X.from.x + (X.to.x - X.from.x) * u, this.height(X.from.y, X.to.y, s), X.from.z + (X.to.z - X.from.z) * u);
    if (dt > 0) e.vel.set((e.pos.x - px) / dt, (e.pos.y - py) / dt, (e.pos.z - pz) / dt).clampLength(0, 160);
    e.face += wrap(Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) - e.face) * (1 - Math.exp(-8 * dt));
    e.thrust = s < .55 ? 1 : .2; C.audio.enemyBoost(e.id, e.pos, e.thrust);
    this.mark(X, left);
    m.animate(dt, { vel: e.vel, grounded: false, clearance: Math.max(0, e.pos.y - X.to.y), boost: 0, flight: 0, torsoYaw: e.face, pitch: 0, thrust: e.thrust, aim: null,
      lookAt: V3(pl.pos.x, pl.pos.y + 10, pl.pos.z), lean: .1, groundAt: e.groundAt });
    if (s >= 1) this.land(e);
  }
  land(e) {
    const C = this.C, S = DUEL.slam, pl = C.player, at = e.slam.to, k = e.scale;
    this.endSlam(e);
    e.pos.copy(at); e.vel.set(0, 0, 0); e.grounded = true; e.landT = .8;
    e.m.impact(1.6); e.m.landV = (e.m.landV || 0) + 7;
    C.fx.dust(V3(at.x, at.y, at.z), 4.4 * k);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; C.fx.dust(V3(at.x + Math.sin(a) * 14, at.y, at.z + Math.cos(a) * 14), 2.6 * k); }
    C.audio.explosion(at, 1); C.audio.enemyStep(at, 1.7);
    C.world.stomp?.(at.x, at.z, 9 * k, 0, 0, () => {});
    const d = Math.hypot(pl.pos.x - at.x, pl.pos.z - at.z), low = pl.pos.y - at.y < 12, agile = pl.qbT > 0 || C.cq?.qbAge <= .3;
    C.cockpit.kick('land', clamp(1.3 - d / 90, .1, 1.1));
    if (low && d < S.r && !agile) {
      if (!C.hurt(S.dmg * (1 - .4 * d / S.r), at, 'slam', e)) { const n = Math.max(d, .1); pl.vel.x += (pl.pos.x - at.x) / n * 30; pl.vel.z += (pl.pos.z - at.z) / n * 30; }
    } else if (d < S.r * 2 && agile && !C.cq?.dodged(e, 'slam')) C.note('DODGED', 'gr');
    this.open(e, DUEL.open.slam);
  }
  endSlam(e) { if (e.slam) e.slam = null; if (this.slam === e) { this.slam = null; if (this.ring) this.ring.visible = false; } }

  // 地上的落點圈：外圈固定，內圈往外長，長滿就落地
  mark(X, left) {
    if (!this.ring) {
      const mat = (o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .5, .22), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      this.ring = new THREE.Group();
      this.ring.add(new THREE.Mesh(new THREE.RingGeometry(DUEL.slam.r - .9, DUEL.slam.r, 56).rotateX(-Math.PI / 2), mat(.75)), new THREE.Mesh(new THREE.CircleGeometry(DUEL.slam.r - 1, 48).rotateX(-Math.PI / 2), mat(.16)));
      for (const o of this.ring.children) { o.userData.noAO = true; o.renderOrder = 4; }
      this.C.scene.add(this.ring);
    }
    this.ring.visible = true; this.ring.position.set(X.to.x, X.to.y + .7, X.to.z);
    this.ring.children[1].scale.setScalar(clamp(1 - left / DUEL.slam.T, .02, 1));
  }

  update(dt) {
    const s = this.slam;
    if (s && (s.dead || s.gone || !this.C.enemies.includes(s))) this.endSlam(s);
    for (const e of this.C.enemies) {
      if (e.dead || e.dropping || !this.eligible(e)) continue;
      e.shiftT = Math.max(0, (e.shiftT || 0) - dt); e.openT = Math.max(0, (e.openT || 0) - dt);
      const p = e.act || 0;
      if (!p || e.slam || e.shiftT > 0) continue;
      if (e.stagT <= 0 && e.lunge <= 0 && !(e.overT > 0)) { e.fireCd -= dt * DUEL.haste[p]; e.altCd -= dt * DUEL.haste[p]; }
      if (this.wantsSlam(e) && this.C.phase === 'fight') this.trySlam(e, dt);
      e.ember = (e.ember || 0) - dt;
      if (e.ember <= 0) { e.ember = p === 2 ? .35 : .9; this.C.fx.impact(e.m.bones.torso.localToWorld(V3(rand(-3, 3), rand(3, 6), rand(-2, 1))), V3(rand(-.5, .5), 1, rand(-.5, .5)).normalize(), 'armor'); }
    }
  }
  dispose() {
    if (!this.ring) return;
    this.ring.removeFromParent();
    for (const o of this.ring.children) { o.geometry.dispose(); o.material.dispose(); }
    this.ring = null;
  }
}
