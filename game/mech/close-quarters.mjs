// 近身戰規則：光劍處決、極限閃避、精準格擋。Combat 每幀呼叫 update()，三部曲共用同一套。
// 不加按鍵：F 平常是防護罩，眼前有失衡的敵機時改成處決；閃避與防護罩抓準時機才會觸發獎勵。
import * as THREE from 'three';

export const CQ = {
  // range＝幾公尺內能處決、angle＝離準心幾弧度內、reach＝停在敵機前幾公尺；boss＝頭目吃掉的耐久比例（不會一刀死）
  exec: { range: 130, angle: .95, dy: 60, speed: 165, reach: 12, wind: .16, rush: 1.15, strike: .16, recover: .5, boss: .13, bossMin: 900, least: .3, od: .08 },
  // window＝閃避後幾秒內躲過攻擊算極限閃避；focus＝慢動作的實際秒數；crit＝重擊保留幾秒
  dodge: { window: .3, missile: 46, focus: .6, scale: .35, cd: 1.1, crit: 3, dmg: 2.2, stag: 90, whiff: .95 },
  // window＝開罩後幾秒內被打中算精準格擋；refund＝成功後防護罩只要冷卻幾秒
  guard: { window: .4, reflect: 760, stag: 90, refund: 2.5, stagT: 3.6 },
  stagT: 3.4,
};
const clamp = THREE.MathUtils.clamp;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _a = V3(), _b = V3(), _from = V3(), _to = V3(), _dir = V3(), UP = V3(0, 1, 0);
const HOT = new THREE.Color(1, .72, .4), CYAN = new THREE.Color(.4, 1.5, 2.2), HERO_BLADE = new THREE.Color(1.1, 4.4, 9);

// 刀身兩端（世界座標）
export function blade(m) {
  const h = m.bones.handL;
  h.updateWorldMatrix(true, false);
  return [h.localToWorld(V3(0, -.9, 1.9)), h.localToWorld(V3(0, -.9, 12.1))];
}

// ---- 光劍：劍柄＋白熱刀芯＋外暈，平常隱藏，揮砍時由 anim.js 打開。材質各顏色只做一份
let blades;
const inks = new Map();
export function equipSaber(m, color) {
  if (m.saber || !m.bones?.handL) return m.saber;
  blades ||= {
    hilt: new THREE.CylinderGeometry(.2, .24, 1.6, 10),
    core: new THREE.CapsuleGeometry(.17, 10.4, 3, 10).translate(0, 6.2, 0),
    halo: new THREE.CylinderGeometry(.34, .62, 11.6, 14, 1, true).translate(0, 6.3, 0),
    steel: new THREE.MeshStandardMaterial({ color: 0x2b3036, metalness: .8, roughness: .4 }),
  };
  const key = color.getHexString() + color.r;
  if (!inks.has(key)) inks.set(key, [
    new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(.55).addScalar(3.2), fog: false }),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  ]);
  const [core, halo] = inks.get(key), g = new THREE.Group();
  g.add(new THREE.Mesh(blades.hilt, blades.steel), new THREE.Mesh(blades.core, core), new THREE.Mesh(blades.halo, halo));
  for (const o of g.children) o.userData.noAO = true;
  g.position.set(0, -.9, .9); g.rotation.x = Math.PI / 2; g.visible = false; g.name = '光劍';
  m.bones.handL.add(g);
  return m.saber = g;
}

// 斬斷：腰部以上沿刀口滑落，斷面燒紅。每幀在動作算完之後呼叫
export function cleavePose(e, dt) {
  const c = e.cleave, m = e.m, b = m.bones;
  if (!c.base) {
    c.base = b.torso.position.clone();
    c.glow = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, .3, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 2.6, .5), fog: false }));
    c.glow.position.y = .75; c.glow.rotation.z = -.24 * c.side;
    b.pelvis.add(c.glow);
  }
  c.t += dt;
  const t = c.t, slip = Math.min(1, t / .95), k = slip * slip;
  b.torso.position.set(c.base.x + c.side * (1.1 * Math.min(1, t * 9) + 5 * k), c.base.y + .45 * Math.min(1, t * 9) - 5.9 * k, c.base.z + 1.3 * k);
  b.torso.rotation.z -= c.side * (.16 * Math.min(1, t * 9) + 1.2 * k);
  b.torso.rotation.x += .5 * k;
  c.glow.material.color.setRGB(9 - 6 * slip, 2.6 - 2.2 * slip, .5 - .45 * slip);
}

export class CloseCombat {
  constructor(C) {
    this.C = C;
    this.exec = null; this.target = null;
    this.qbAge = 9; this.focusT = 0; this.critT = 0; this.cd = 0; this.safeT = 0; this.refund = false;
    this.stats = { exec: 0, dodge: 0, guard: 0 };
    C.player.act = null;
    equipSaber(C.hero, HERO_BLADE);
  }
  get active() { return !!this.exec; }
  get crit() { return this.critT > 0; }

  // 座艙視角：手臂不擋窗，光劍從右下角揮過整個畫面。放在鏡頭前的世界座標，會照亮、會被敵機擋住
  cabBlade(on) {
    const C = this.C, X = this.exec || this.view;
    if (!on || !X) { this.fp?.removeFromParent(); return; }
    if (!C.hero.firstPerson || !C.camera?.quaternion) return;
    if (!this.fp) { const rig = { bones: { handL: new THREE.Group() } }; this.fp = equipSaber(rig, HERO_BLADE); this.fp.removeFromParent(); this.fp.visible = true; }
    if (!this.fp.parent) C.scene.add(this.fp);
    const K = CQ.exec, cam = C.camera, g = this.fp;
    const cut = X.phase === 'cut' ? ease(.02, K.strike + .07, X.t) : 0, rest = X.phase === 'cut' ? ease(K.strike + .1, K.strike + K.recover, X.t) : 0;
    const raise = X.phase === 'wind' ? ease(0, K.wind, X.t) : 1;
    _from.set(.42, .9, -.5).normalize(); _to.set(-.93, -.12, -.5).normalize();
    const m = this.exec ? 1 : X.side || 1, idle = X.phase === 'idle'; g.scale.set(this.exec ? 1 : .6, this.exec ? 1 : 1.12, this.exec ? 1 : .6);
    if (idle) { _from.set(.2 * m, .74, -.64); _to.copy(_from).x += .001; }
    // 舉在右上，沿弧線斜劈到左下；連斬時左右輪流
    const w = Math.acos(_from.dot(_to)), dir = _dir.copy(_from).multiplyScalar(Math.sin((1 - cut) * w)).addScaledVector(_to, Math.sin(cut * w)).divideScalar(Math.sin(w)).normalize();
    if (m < 0 && !idle) dir.x = -dir.x;
    if (idle) g.position.set(5.4, -6.7 + .12 * Math.sin(X.t * 1.7), -7.2).applyQuaternion(cam.quaternion).add(cam.position);
    else g.position.set((5.2 - 3.4 * cut) * m, -4.6 - 7 * (1 - raise) - 6 * rest + 1.2 * Math.sin(Math.PI * cut), -5.4 - 1.6 * Math.sin(Math.PI * cut)).applyQuaternion(cam.quaternion).add(cam.position);
    dir.applyQuaternion(cam.quaternion);
    g.quaternion.setFromUnitVectors(UP, dir);
    if (cut > 0 && cut < 1) C.fx.saberArc(_a.copy(g.position).addScaledVector(dir, 2.4), _b.copy(g.position).addScaledVector(dir, 12), HERO_BLADE);
  }

  // 自己出手的衝擊：鏡頭重重一沉、側甩。不走 hit，免得螢幕跳受損雜訊
  jolt(s, side) {
    const k = this.C.cockpit; k.kick('land', s);
    if (k.sp) { k.sp.rv += side * 1.1 * s; k.sp.yv += side * .5 * s; }
  }

  callout(text, sub, color = 'cy') { this.C.callout = { text, sub, color, t: 1.15, T: 1.15 }; }

  // 失衡：中斷手上的攻擊並跪地。kind＝parry 時光劍手被彈開
  stagger(e, t = CQ.stagT, kind = '') {
    const C = this.C;
    e.reels = (e.reels || 0) + 1;
    e.stag = 0; e.stagT = t; e.charge = 0; e.burst = 0; e.volley = 0; e.lunge = 0; e.lungeHit = false; e.warn = 0; e.overT = 0;
    if (e.m) { e.m.swing = 0; e.m.motion?.reel?.(kind); e.m.impact(1.4); }
    C.note('STAGGER', 'am');
  }

  isBoss(e) { return e === this.C.boss || !!e.bossName; }
  eligible(e) {
    return e.stagT > CQ.exec.least && !e.dead && !e.gone && !e.vehicle && !e.dropping && !e.fled && !e.training && e.los !== false && !!e.m?.bones;
  }
  pick() {
    const C = this.C, X = CQ.exec, pl = C.player;
    let best = null, bs = 1e9;
    for (const e of C.enemies) {
      if (!this.eligible(e)) continue;
      const d = e.pos.distanceTo(pl.pos), dy = Math.abs(e.pos.y - pl.pos.y);
      if (d > X.range || dy > (this.noFly ? 14 : X.dy)) continue;
      const a = d < 16 ? 0 : C.angTo(e);
      if (a > X.angle) continue;
      const s = a + d / 400 - (e === C.lockTarget ? .3 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  // 回傳 true＝這次按的 F 已經拿去處決，不開防護罩
  update(dt, rdt, inp, free) {
    const pl = this.C.player;
    this.qbAge = pl.qbT > 0 ? Math.max(0, .2 - pl.qbT) : this.qbAge + dt;
    this.focusT = Math.max(0, this.focusT - rdt); this.critT = Math.max(0, this.critT - rdt);
    this.cd = Math.max(0, this.cd - rdt); this.safeT = Math.max(0, this.safeT - rdt);
    this.noFly = !!inp?.flightBlocked;
    if (this.exec) { this.target = null; if (free) this.step(dt); else this.finish(); return true; }
    this.target = free ? this.pick() : null;
    if (!this.target || !inp?.shield) return false;
    this.begin(this.target);
    return true;
  }

  begin(e) {
    const C = this.C, pl = C.player;
    this.exec = { e, phase: 'wind', t: 0, air: pl.flying, struck: false, best: 1e9, stall: 0, over: 0 };
    C.killcam?.exec(e, this.isBoss(e) || e.kind === 'ace' || e.kind === 'heavy');
    C.lockTarget = e; C.stopShield(); C.shield.cooldown = Math.min(C.shield.cooldown, CQ.guard.refund);
    if (C.cannon.phase === 'charge') C.cannon.phase = null;
    e.stagT = Math.max(e.stagT, 2.4);
    pl.act = { lock: true, coil: 1, lean: .1 };
    C.hero.swingSide = 1; C.hero.swing = .99;
    C.audio.saberOn(); C.cockpit.kick('fire', .8);
    this.target = null;
  }

  face(dt, rate) {
    const C = this.C, pl = C.player, c = _a.copy(this.exec.e.pos).setY(this.exec.e.pos.y + 7.5 * this.exec.e.scale).sub(C.eye);
    const k = 1 - Math.exp(-rate * dt), flat = Math.hypot(c.x, c.z);
    pl.yaw += wrap(Math.atan2(this.exec.e.pos.x - pl.pos.x, this.exec.e.pos.z - pl.pos.z) - pl.yaw) * k;
    pl.pitch += (clamp(Math.atan2(c.y, Math.max(6, flat)), C.aimSkip ? -.12 : -.5, .5) - pl.pitch) * k;
  }

  step(dt) {
    const C = this.C, X = this.exec, K = CQ.exec, pl = C.player, hero = C.hero, e = X.e;
    X.t += dt;
    if (!X.struck && (e.gone || e.dead)) { this.finish(); return; }
    if (!X.struck) e.stagT = Math.max(e.stagT, .9);
    this.face(dt, 12);
    this.safeT = Math.max(this.safeT, .2);
    this.cabBlade(true);
    if (!hero.firstPerson && hero.swing < .74 && hero.swing > .42) { const [a, b] = blade(hero); C.fx.saberArc(a, b, HERO_BLADE); }
    if (X.phase === 'wind') {
      pl.vel.x *= Math.exp(-9 * dt); pl.vel.z *= Math.exp(-9 * dt);
      hero.swing = 1 - .16 * Math.min(1, X.t / K.wind);
      if (X.t < K.wind) return;
      X.phase = 'rush'; X.t = 0; pl.act.coil = .35; pl.act.lean = .42;
      C.audio.quickBoost(); C.cockpit.kick('qb', 1.7);
      if (pl.grounded) C.fx.skid(pl.pos, _b.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)), 1);
      return;
    }
    const reach = (hero.firstPerson ? K.reach + 2.5 : K.reach) * (.5 + .5 * e.scale), dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = Math.hypot(dx, dz), dy = e.pos.y - pl.pos.y;
    if (X.phase === 'rush') {
      const left = Math.max(0, d - reach), v = Math.min(K.speed, left / Math.max(dt, .008));
      // 被擋住了：矮房子直接撞穿，撞不穿的從上面翻過去
      if (d < X.best - .5) { X.best = d; X.stall = 0; } else if (left > 1.2) X.stall += dt;
      if (X.stall > .06 && !X.over) { X.stall = 0; if (!this.breach(dx / Math.max(d, .1), dz / Math.max(d, .1)) && !this.noFly) { X.over = .34; X.t = Math.min(X.t, .3); } }
      const over = X.over > 0; if (over) { X.over -= dt; if (X.over <= 0) X.over = -1; }
      const lift = over || Math.abs(dy) > 3 && !this.noFly;
      if (lift) { pl.flying = true; pl.grounded = false; pl.airT = Math.max(pl.airT, 1); }
      pl.dashV.set(dx / Math.max(d, .1) * v, over ? 74 : lift ? clamp(dy / Math.max(.08, left / K.speed), -110, 110) : 0, dz / Math.max(d, .1) * v);
      pl.dashT = .07;
      hero.swing = .84 - .12 * Math.min(1, X.t / .3);
      if (left < 1.2 && Math.abs(dy) < 9) {
        X.phase = 'cut'; X.t = 0; pl.dashT = 0; pl.vel.set(0, 0, 0); pl.act.lean = .2; pl.act.coil = .55;
        C.audio.saberSwing(); hero.swing = .7;
      } else if (X.t > K.rush) { C.note('衝不過去', 'dim'); this.finish(); }
      return;
    }
    // 揮斬：swing 0.7→0.45 是刀掠過正面的那一段
    pl.vel.x *= Math.exp(-14 * dt); pl.vel.z *= Math.exp(-14 * dt);
    hero.swing = X.t < K.strike ? .7 - .15 * X.t / K.strike : Math.max(.02, .55 * (1 - (X.t - K.strike) / K.recover));
    if (!X.struck && X.t >= K.strike) this.strike(e, dx / Math.max(d, .1), dz / Math.max(d, .1));
    if (X.t >= K.strike + K.recover) this.finish();
  }

  // 前面這一步有沒有撞得穿的矮建築
  breach(dx, dz) {
    const C = this.C, w = C.world, p = C.player.pos; let hit = false; if (!w?.nearBoxes || !w.hitBuilding) return false;
    for (const b of w.nearBoxes(p.x + dx * 6, p.z + dz * 6, 5, [])) {
      if (!b.bld || b.bld.st !== 0 || b.top > p.y + 15 || b.top < p.y + 1) continue;
      const at = V3(clamp(p.x, b.x0, b.x1), Math.min(b.top - .5, p.y + 4), clamp(p.z, b.z0, b.z1));
      const ox = at.x - p.x, oz = at.z - p.z; if (Math.hypot(ox, oz) > 8 || ox * dx + oz * dz < -1) continue;
      w.hitBuilding(at, 999, V3(-dx, 0, -dz)); C.audio.explosion?.(at, .9); C.fx.dust?.(at, 3.4); this.jolt(.7, 1); hit = true;
    }
    return hit;
  }

  strike(e, dx, dz) {
    const C = this.C, K = CQ.exec, pl = C.player;
    this.exec.struck = true; pl.act.coil = .2;
    const boss = this.isBoss(e), at = e.chest(V3()), dir = V3(dx, 0, dz);
    let dmg = boss ? Math.max(K.bossMin, e.apMax * K.boss) : e.ap + 1;
    if (!boss || dmg >= e.ap) e.cleave = { t: 0, side: C.hero.swingSide || 1 };
    if (e.shieldEscort && !e.shieldEscort.dead && !boss) dmg /= .35;
    C.damageEnemy(e, dmg, 0, at, dir, true);
    if (e.dead) C.slowmo = Math.max(C.slowmo, .85);
    else {
      // 頭目撐住了：被劈退、站起來繼續打
      e.cleave = null; e.stagT = .7; e.vel.set(dx * 46, 0, dz * 46);
      e.fireCd = Math.max(e.fireCd, 1.4); e.m.motion?.reel?.('cut'); C.slowmo = Math.max(C.slowmo, .35);
    }
    C.hitstop = Math.max(C.hitstop, .15); C.critMark = 1;
    // 刀口：順著刀路噴一道火花
    const rx = dz, rz = -dx;
    for (let i = -2; i <= 2; i++) {
      const p = V3(at.x + rx * i * 1.5 - dx * 2, at.y - 3.4 + i * .9, at.z + rz * i * 1.5 - dz * 2);
      C.fx.impact(p, _b.set(-dx + rx * i * .4, .5, -dz + rz * i * .4).normalize(), 'armor');
    }
    C.audio.impact(at, 'saber'); C.audio.impact(at, 'armor');
    this.jolt(1, -1); C.cockpit.fovKick = -11; C.cockpit.flashAt(HOT, 16, 0, .1, -1.4);
    // 獎勵：能量、彈匣、飛彈全滿
    pl.en = 100; pl.overheat = 0;
    C.rifle.ammo = C.rifle.mag; C.rifle.reload = -1; C.msl.cd = 1;
    if (!C.od.active) C.od.gauge = Math.min(1, C.od.gauge + K.od);
    C.heat?.add('exec');
    C.stats.score += 150; this.stats.exec++; this.safeT = 1.1;
    this.callout('光劍處決', '能量・彈藥全滿', 'am');
  }

  finish() {
    const C = this.C, pl = C.player, X = this.exec;
    this.cabBlade(false);
    this.exec = null; pl.act = null; pl.dashT = 0; C.hero.swing = 0;
    if (!X.air && pl.flying && (pl.clearance < 14 || X.e.grounded)) pl.flying = false;
    else if (pl.flying) { pl.flightAltitude = pl.pos.y; pl.dashFlight = !X.air; }
    C.audio.saberOff(); this.safeT = Math.max(this.safeT, .6);
  }

  // ---- 極限閃避：攻擊落下那一刻才剛噴開。e＝出手的敵機（飛彈沒有）
  dodged(e, kind) {
    const D = CQ.dodge, C = this.C;
    if (kind === 'saber' && e) {
      // 砍空：重心收不回來，整台往前衝過頭
      e.overT = D.whiff; e.fireCd = Math.max(e.fireCd, D.whiff + .6);
    }
    if (this.qbAge > D.window || this.cd > 0 || C.dead) return false;
    this.cd = D.cd; this.focusT = D.focus; this.critT = D.crit; this.safeT = Math.max(this.safeT, .25);
    this.stats.dodge++; C.stats.score += 60; C.heat?.add('dodge');
    if (e && kind === 'saber' && !e.dead) e.stag = Math.min(e.K.stag - 1, e.stag + e.K.stag * .6);
    C.audio.whiz(C.player.pos); C.audio.lockMulti(6);
    C.cockpit.fovKick = 10; C.cockpit.flashAt(CYAN, 5, 0, .2, -1.2);
    this.callout('極限閃避', '下一發重擊', 'cy');
    return true;
  }
  // 步槍開火時取用一次重擊
  takeCrit() { if (this.critT <= 0) return null; this.critT = 0; return CQ.dodge; }

  // ---- 精準格擋：開罩後極短時間內擋到。回傳 true＝完整擋下
  guard(e, kind, from) {
    const C = this.C, G = CQ.guard, S = C.shield, pl = C.player;
    const window = C.pursuit && e === C.boss ? .6 : G.window;
    if (!e || e.dead || !S.active || S.remaining < 2.5 - window || !(kind === 'saber' || kind === 'beam' || kind === 'shot')) return false;
    this.refund = true; this.stats.guard++; C.stats.score += 60; C.heat?.add('guard');
    const chest = C.hero.bones.torso.getWorldPosition(V3()), d = V3().subVectors(e.pos, pl.pos).setY(0).normalize();
    C.hero.shieldField?.hit(from); C.hero.motion?.parry?.();
    if (pl.grounded) { pl.vel.x -= d.x * 17; pl.vel.z -= d.z * 17; C.fx.skid(pl.pos, _b.copy(d).negate(), 1); }
    C.hitstop = Math.max(C.hitstop, .11);
    this.jolt(.9, 0); C.cockpit.fovKick = -7; C.cockpit.flashAt(CYAN, 12, 0, .1, -1.2);
    C.audio.impact(from, 'armor'); this.safeT = Math.max(this.safeT, .3);
    const at = C.hero.firstPerson && C.eye ? V3().copy(C.eye).addScaledVector(d, 9) : V3().copy(chest).addScaledVector(d, 6);
    for (let i = 0; i < 3; i++) C.fx.impact(at, _b.set(d.x + (i - 1) * .6, .6, d.z).normalize(), 'armor');
    if (kind === 'saber') {
      C.audio.impact(from, 'saber');
      e.vel.set(d.x * 40, e.vel.y, d.z * 40);
      if (this.isBoss(e) && e.harborAir) e.stag = Math.min(e.K.stag, e.stag + e.K.stag * .5); else this.stagger(e, G.stagT, 'parry');
      this.callout('精準格擋', '敵機失衡　再按 F 處決', 'cy');
    } else if (kind === 'beam') {
      const target = e.chest(V3()), dir = V3().subVectors(target, at).normalize();
      C.fx.beam(at, target, 'player'); C.fx.impact(target, _b.copy(dir).negate(), 'beam');
      this.callout('精準格擋', '光束反射', 'cy');
      C.damageEnemy(e, G.reflect, G.stag, target, dir, true);
    } else {
      e.vel.x += d.x * 26; e.vel.z += d.z * 26;
      this.callout('精準格擋', '散彈彈開', 'cy');
      C.damageEnemy(e, 60, G.stag, e.chest(V3()), d, true);
    }
    return true;
  }
}
