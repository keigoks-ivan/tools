// 步行的近戰與擊倒手感：貼到敵人面前按開火＝槍托重擊（不用多記一個鍵、不耗子彈、聲音小）
//   爆頭、重擊有極短的停頓；一場打到最後一個人倒下時放慢半秒
import * as THREE from 'three';

export const BRAWL = { range: 2.15, cone: .78, rise: 1.2, contact: .13, cd: .5, dmg: 270, heavy: 215, lunge: 4.6, lastGap: 7, lastKills: 3 };
const _d = new THREE.Vector3(), _e = new THREE.Vector3();

export class Brawl {
  constructor(o) { Object.assign(this, o); this.t = -1; this.cd = 0; this.target = null; this.slow = []; this.fight = 0; this.lastAt = -99; this.real = 0; }
  // 面前一步內、中間沒東西擋著的敵人
  find() {
    const P = this.player, sx = Math.sin(P.yaw), sz = Math.cos(P.yaw); let best = null, bd = BRAWL.range;
    for (const e of this.G.enemies) {
      if (e.dead || e.type === 'drone' || !e.s || Math.abs(e.pos.y - P.pos.y) > BRAWL.rise) continue;
      const x = e.pos.x - P.pos.x, z = e.pos.z - P.pos.z, d = Math.hypot(x, z); if (d > bd || d > .01 && (x * sx + z * sz) / d < BRAWL.cone) continue;
      _e.set(P.pos.x, P.pos.y + 1.2, P.pos.z); if (d > .3 && this.G.solid.ray(_e, _d.set(x / d, 0, z / d), d - .15)) continue;
      bd = d; best = e;
    }
    return best;
  }
  // press＝這一幀剛按下開火；回傳 true＝開火鍵這次給近戰用
  update(dt, press, ok = true) {
    this.cd -= dt;
    if (this.t >= 0) {
      const t0 = this.t; this.t += dt; if (t0 < BRAWL.contact && this.t >= BRAWL.contact) this.hit(); if (this.t > .42) this.t = -1; return true;
    }
    if (!press || !ok || this.cd > 0) return false;
    if (this.G.night?.silent()) { this.cd = BRAWL.cd; return true; }   // 潛入中：背後貼近改成無聲解決
    const e = this.find(); if (!e) return false;
    this.t = 0; this.cd = BRAWL.cd; this.target = e; this.vm.strike(); this.audio.throw?.();
    _d.subVectors(e.pos, this.player.pos).setY(0); const L = _d.length(); if (L > .9) this.player.vel.addScaledVector(_d.divideScalar(L), BRAWL.lunge * Math.min(1, (L - .7) / 1.2));
    return true;
  }
  hit() {
    if (this.G.guard?.up) this.G.guard.burst();
    const e = this.target, P = this.player; this.target = null; if (!e || e.dead) return;
    const d = _d.subVectors(e.pos, P.pos).setY(0).clone(), L = d.length() || 1; d.divideScalar(L); if (L > BRAWL.range + .7) return;
    // 正面拿盾的：先把盾砸歪、逼他露出空檔；從背後就直接放倒
    const s = e.s, front = e.shield && s ? Math.sin(s.aimYaw) * d.x + Math.cos(s.aimYaw) * d.z < -.2 : false, at = s.chestPos(new THREE.Vector3()), n = d.clone().negate();
    let dead = false;
    if (front) { e.shieldHit(150, d, P.pos); e.stagger = Math.max(e.stagger || 0, 1); e.stagV = d.clone().multiplyScalar(2.2); }
    else { dead = e.damage(e.type === 'heavy' ? BRAWL.heavy : BRAWL.dmg, d.clone().setY(.25), 'melee', P.pos); if (!dead) { e.stagger = Math.max(e.stagger || 0, 1); e.stagV = d.clone().multiplyScalar(2.6); } }
    const G = this.G; G.stats.hits++; G.stats.shots++; G.lastHit = G.t; if (dead) G.stats.kills++;
    this.fx.impact(at, n, front || e.type === 'heavy' ? 'armor' : 'body', [3.4, 1.8, .7], 1.5); this.audio.hit(at, front || e.type === 'heavy' ? 'armor' : 'body'); this.audio.hitmark(dead ? 'kill' : 'hit');
    this.hud.marker(dead ? 'kill' : 'hit'); if (dead) this.hud.note('重擊  STRIKE', '#ffb347');
    this.shake(.55); this.hold(.075, .06); this.noise?.(P.pos, 9, .5);
  }
  // 有人倒下（Trooper.damage 呼叫）
  down(e, part) {
    this.G.night?.killed(e);
    if (e.type === 'drone' || this.G.night?.quiet) return; this.fight++;
    if (part === 'head') this.hold(.05, .12);
    const left = this.G.enemies.some((o) => o !== e && !o.dead && o.type !== 'drone' && (o.state === 'combat' || o.sees));
    if (!left && this.fight >= BRAWL.lastKills && this.real - this.lastAt > BRAWL.lastGap) { this.lastAt = this.real; this.hold(.62, .3); }
    if (!left) this.fight = 0;
  }
  hold(sec, k) { this.slow.push({ t: sec, k }); }
  // 真實時間 → 遊戲時間的倍率
  scale(rdt) { this.real += rdt; let k = 1; for (const s of this.slow) { s.t -= rdt; k = Math.min(k, s.t < .12 && s.k > .2 ? 1 - (1 - s.k) * Math.max(0, s.t) / .12 : s.k); } this.slow = this.slow.filter((s) => s.t > 0); return k; }
  reset() { this.t = -1; this.target = null; this.slow.length = 0; this.fight = 0; }
}
