// 擊破演出：最後一發打在哪裡，那裡就先斷（頭、手臂、小腿、背包），接著整台倒地、連環爆，最後才炸開
//   buckle＝跪下再往前栽、back＝被打得仰倒、side＝斷腿往那一側倒、spin＝空中失控打轉墜落、boss＝頭目站著連環爆
//   斷下來的部位和碎片都落在腳邊，不往天上飛。Combat.updateEnemies 對每台死掉的敵機每幀呼叫 step()
import * as THREE from 'three';

export const DEATH = {
  hold: { grunt: .16, brawler: .3, ace: .5, heavy: .62 },   // 中彈後撐多久才倒（秒）
  lie: { grunt: .16, brawler: .3, ace: .4, heavy: .45 },    // 倒地後多久炸開
  fall: .62, boss: 1.75, cleave: 1.05, air: 1.7, limb: 3.6, // limb＝離彈著點幾公尺內的部位會斷
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rr = (a, b) => a + Math.random() * (b - a);
const _p = V3(), _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _a = V3(), UP = V3(0, 1, 0);

// 哪個部位離彈著點最近；打在胸口的話隨機扯斷一隻手
export function severed(e, at) {
  const b = e.m?.bones; if (!b?.head || !b.elbowR) return null;
  const list = [['head', b.head], ['armR', b.elbowR], ['armL', b.elbowL], ['legR', b.kneeR], ['legL', b.kneeL], ['back', b.back]].filter(([k, o]) => o?.visible !== false && !(k === 'head' && e.hull?.head.broken) && !(k === 'armR' && e.hull?.arm.broken) && !(k === 'back' && e.hull?.back.broken));
  let best = null, near = DEATH.limb * e.scale;
  if (at) for (const [k, o] of list) { if (!o) continue; const d = o.getWorldPosition(_p).distanceTo(at); if (d < near) { near = d; best = [k, o]; } }
  if (!best && Math.random() < .6) best = list.find(([k]) => k === (Math.random() < .5 ? 'armR' : 'armL')) || null;
  return best && { key: best[0], bone: best[1] };
}

export function beginDeath(C, e, at, dir) {
  const D = DEATH, boss = e === C.boss || !!e.bossName, y = C.world.height(e.pos.x, e.pos.z);
  const X = e.show = { t: 0, style: 'buckle', pop: 0, fell: false, th: 0, om: 0, axis: V3(1, 0, 0) };
  if (e.cleave) { X.style = 'cleave'; X.end = D.cleave; e.dying = X.end; return X; }
  const push = _a.copy(dir || _p.subVectors(e.pos, C.player.pos)).setY(0); if (push.lengthSq() < .01) push.set(Math.sin(e.face), 0, Math.cos(e.face)); push.normalize();
  const limb = severed(e, at);
  if (limb) { const p = limb.bone.getWorldPosition(V3()); C.fx.explosion(p, .5); C.audio.explosion(p, 1); C.fx.impact(p, UP, 'armor'); C.wreck.drop(e, limb.bone); X.limb = limb.key; }
  if (boss) { X.style = 'boss'; X.hold = D.boss; }
  else if (e.airborne || e.harborAir || e.pos.y - y > 14 && !e.grounded) { X.style = 'spin'; X.spin = rr(3.4, 5.5) * (Math.random() < .5 ? -1 : 1); }
  else if (limb && /^leg/.test(limb.key)) X.style = 'side';
  else X.style = Math.random() < .62 ? 'back' : 'buckle';
  X.hold ??= X.style === 'buckle' ? (D.hold[e.kind] || .3) + .2 : D.hold[e.kind] || .3;
  X.lie = D.lie[e.kind] || .3;
  // 往哪倒：斷腿往斷的那一側，其餘順著子彈的方向或往前栽
  const f = e.face, to = X.style === 'side' ? _a.set(Math.cos(f), 0, -Math.sin(f)).multiplyScalar(limb.key === 'legR' ? -1 : 1) : X.style === 'back' ? push : _a.set(Math.sin(f), 0, Math.cos(f));
  X.axis.set(to.z, 0, -to.x).normalize();
  X.end = X.style === 'spin' ? D.air : X.hold + D.fall + X.lie;
  e.dying = X.end;
  return X;
}

// 回傳 true＝該炸開了
export function stepDeath(C, e, dt) {
  const X = e.show || beginDeath(C, e, e.killAt, e.killDir), m = e.m, w = C.world, D = DEATH; X.t += dt; e.dying = Math.max(0, X.end - X.t);
  const big = X.style === 'boss' || e.kind === 'heavy';
  // 一路上的小爆炸和電火花：越接近最後越密
  X.pop -= dt;
  if (X.pop <= 0) {
    X.pop = big ? rr(.08, .2) : rr(.12, .3);
    m.bones.torso.getWorldPosition(_p).add(_a.set(rr(-4, 4), rr(-5, 5), rr(-4, 4)).multiplyScalar(e.scale));
    C.fx.impact(_p, _a.set(rr(-1, 1), rr(0, 1), rr(-1, 1)).normalize(), 'armor');
    if (Math.random() < (big ? .75 : .4)) { C.fx.explosion(_p, big ? rr(.3, .6) : .3); C.audio.explosion(_p, .7); m.impact(.7); }
  }
  e.vel.x *= Math.exp(-3 * dt); e.vel.z *= Math.exp(-3 * dt);
  if (X.style === 'spin') {
    // 推進器炸掉：打轉、拖著煙往下掉，碰到東西就炸
    e.vel.y -= 26 * dt; e.pos.addScaledVector(e.vel, dt); X.th += X.spin * dt;
    m.animate(dt, { vel: e.vel, grounded: false, boost: 0, torsoYaw: e.face, pitch: 0, thrust: .3 * Math.random(), aim: null, lean: .2, collapse: .7, flight: 1 });
    m.root.quaternion.copy(_q.setFromAxisAngle(_a.set(X.axis.x, .9, X.axis.z).normalize(), X.th)).multiply(_y.setFromAxisAngle(UP, m.legYaw || 0));
    C.fx.trail(e.chest(_p));
    return X.t >= X.end || e.pos.y <= w.support(e.pos.x, e.pos.z, 2, e.pos.y + 3) + 2;
  }
  C.moveEnemy(e, dt, true);
  if (X.t < X.hold || X.style === 'cleave' || X.style === 'boss') {
    const u = X.style === 'cleave' ? 0 : Math.min(1, X.t / X.hold);
    m.animate(dt, { vel: e.vel, grounded: e.grounded, boost: 0, torsoYaw: e.face, pitch: 0, thrust: 0, aim: null, lean: .2, collapse: X.style === 'back' ? .3 * u : X.style === 'boss' ? Math.max(0, u * 1.5 - .3) : u, stagger: X.style === 'cleave' ? 2 : X.style === 'boss' ? 1.2 : 0, groundAt: e.groundAt });
    return (X.style === 'cleave' || X.style === 'boss') && X.t >= (X.style === 'boss' ? X.hold : X.end);
  }
  // 倒下：姿勢定格，繞著腳底越倒越快
  const lay = Math.PI / 2 - .06;
  if (!X.fell) {
    X.om += (1.2 + 13 * Math.sin(X.th + .12)) * dt; X.th = Math.min(lay, X.th + X.om * dt);
    if (X.th >= lay) {
      X.fell = true; X.end = X.t + X.lie;
      const L = 12 * e.scale, h = e.pos;   // 倒向＝(−axis.z, axis.x)
      for (const k of [.35, .7, 1]) C.fx.dust(_p.set(h.x - X.axis.z * L * k, h.y, h.z + X.axis.x * L * k), 2.2 * e.scale);
      C.audio.land?.(.9); const near = Math.max(0, 1 - h.distanceTo(C.player.pos) / 150); if (near) C.cockpit.kick('land', near * .7);
    }
  }
  m.root.quaternion.copy(_q.setFromAxisAngle(X.axis, X.th)).multiply(_y.setFromAxisAngle(UP, m.legYaw || 0));
  return X.fell && X.t >= X.end;
}
