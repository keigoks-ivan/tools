// 打壞部位：準心壓在敵機的頭、右臂武器、腿或背後的推進器上開火，那個部位先壞
//   頭＝瞄不準、右臂＝掉槍（重裝只剩肩部飛彈）、腿＝只能慢慢走、推進器＝不能噴射也飛不起來。打壞的當下會失衡，可以處決
//   頭目的手臂、腿、推進器只是暫時失效，過幾秒備援會接上
import * as THREE from 'three';

export const PARTS = {
  head: { name: '頭部', short: '頭', hp: .34, r: 1.9 },
  arm: { name: '右臂武器', short: '武器', hp: .42, r: 2.2 },
  legs: { name: '腿部', short: '腿', hp: .46, r: 2.3 },
  back: { name: '推進器', short: '推進器', hp: .38, r: 2.7 },
  cap: 3400, core: 1.5, stagT: 2.8, restore: 8, behind: .35, missile: .6,
};
const KEYS = ['head', 'arm', 'legs', 'back'];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V3(), _q = V3(), _r = V3(), _best = V3(), UP = V3(0, 1, 0);

// 點到射線的垂直距離；在射線後方回傳無限大
function rayGap(from, dir, p) {
  _r.subVectors(p, from);
  const along = _r.dot(dir);
  return along <= 0 ? Infinity : Math.sqrt(Math.max(0, _r.lengthSq() - along * along));
}

export class PartDamage {
  constructor(C) { this.C = C; this.focus = null; this.broken = 0; }

  attach(e) {
    if (e.vehicle || !e.m?.bones || this.C.ownParts) return;   // 斑鳩有自己的部位（肩炮、背包），不重複掛
    e.hull = {};
    for (const k of KEYS) e.hull[k] = { hp: 1, broken: false, left: 0, spark: 0 };
  }
  size(e, key) { return Math.min(PARTS.cap, e.apMax * PARTS[key].hp); }
  isBoss(e) { return e === this.C.boss || !!e.bossName || !!e.duel; }
  usable(e) { return !!e?.hull && !e.dead && !e.gone && !e.dropping && !e.frontFriendly; }

  // 部位的世界座標；腿取離射線近的那一邊
  place(e, key, out, from, dir) {
    const b = e.m.bones;
    if (key === 'head') return b.head.localToWorld(out.set(0, .7, .1));
    if (key === 'arm') return b.handR.localToWorld(out.set(0, .5, .8));
    if (key === 'back') return b.torso.localToWorld(out.set(0, 3.6, -2.3));
    b.kneeR.getWorldPosition(out);
    if (!from) return out;
    const gap = rayGap(from, dir, out);
    b.kneeL.getWorldPosition(_q);
    return rayGap(from, dir, _q) < gap ? out.copy(_q) : out;
  }

  // 準心那條線壓在哪個還沒壞的部位；正中胸口＝null。背後推進器只有從後面打得到
  pick(e, from, dir, out = null) {
    if (!this.usable(e)) return null;
    const k = e.scale, face = dir.x * Math.sin(e.face) + dir.z * Math.cos(e.face);
    let best = null, near = 1;
    if (e.harborAir || face < PARTS.behind) { if (rayGap(from, dir, e.chest(_p)) < PARTS.core * k) return null; }
    for (const key of KEYS) {
      if (e.hull[key].broken || key === 'back' && (face < PARTS.behind || e.harborAir)) continue;
      const g = rayGap(from, dir, this.place(e, key, _p, from, dir)) / (PARTS[key].r * k);
      if (g < near) { near = g; best = key; _best.copy(_p); }
    }
    if (best && out) out.copy(_best);
    return best;
  }
  // 每幀：目前鎖定的敵機被準心壓到哪裡（瞄準、開火、HUD 共用）
  aim(e, from, dir) {
    const f = this.focus || { pos: V3() }, key = e ? this.pick(e, from, dir, f.pos) : null;
    this.focus = key ? Object.assign(f, { e, key }) : null;
    return this.focus;
  }

  hit(e, key, dmg) {
    if (!key || !this.usable(e)) return false;
    const H = e.hull[key];
    if (H.broken || e.shiftT > 0) return false;
    H.hp -= dmg / this.size(e, key);
    if (H.hp > 0) return false;
    this.break(e, key);
    return true;
  }

  break(e, key) {
    const C = this.C, H = e.hull[key], boss = this.isBoss(e), at = this.place(e, key, V3());
    H.hp = 0; H.broken = true; H.left = boss && key !== 'head' ? PARTS.restore : Infinity; H.spark = 0;
    this.broken++;
    C.fx.explosion(at, .8); C.audio.explosion(at, .8); C.fx.impact(at, UP, 'armor');
    if (key === 'head') this.drop(e, e.m.bones.head);
    else if (key === 'arm') { if (!boss) this.drop(e, e.m.bones.elbowR); }
    else if (key === 'back' && !boss) this.drop(e, e.m.bones.back);
    this.apply(e);
    e.burst = 0; e.charge = 0; e.shots = 0;
    if (key === 'arm' && !boss && e.kind !== 'heavy') e.K = { ...e.K, pref: [16, 44] };   // 沒了槍：往你身上靠
    if (key === 'back' && !e.frontActor) { e.airborne = false; e.hover = 0; }
    C.stats.score += 80; C.heat?.add('part');
    if (C.od && !C.od.active) C.od.gauge = Math.min(1, C.od.gauge + .04);
    C.hitstop = Math.max(C.hitstop || 0, .07);
    if (boss) { e.stag = Math.min(e.K.stag - 1, e.stag + e.K.stag * .5); C.cq?.callout(`${PARTS[key].name}擊壞`, key === 'head' ? '敵機瞄不準' : '暫時失效', 'am'); }
    else if (!e.frontActor) { C.cq?.stagger(e, PARTS.stagT); C.cq?.callout(`${PARTS[key].name}擊壞`, '敵機失衡　按 F 處決', 'am'); }
    else C.note(`${PARTS[key].name}擊壞`, 'am');
  }
  // 壞掉的部位換成 AI、移動、開火認得的旗標
  apply(e) {
    const H = e.hull;
    e.blind = H.head.broken; e.lame = H.legs.broken;
    e.components = { cannon: { disabled: H.arm.broken }, booster: { disabled: H.legs.broken || H.back.broken } };
  }
  restore(e, key) { Object.assign(e.hull[key], { hp: 1, broken: false }); this.apply(e); }

  // 整塊掉下來：落在腳邊，不往天上飛
  drop(e, bone) {
    const C = this.C;
    e.m.root.updateMatrixWorld(true);
    const list = [];
    bone.traverse((o) => { if (o.isMesh && o.visible && e.m.meshes.includes(o)) list.push(o); });
    const out = V3().subVectors(bone.getWorldPosition(V3()), e.chest(V3())).setY(0).normalize();
    const vel = out.multiplyScalar(6).add(V3(0, 3, 0)), ax = V3(.6, .3, .7).normalize();
    for (const o of list) {
      const mesh = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.castShadow = mesh.receiveShadow = true;
      C.scene.add(mesh); o.visible = false;
      C.debris.push({ mesh, vel: vel.clone(), ax, av: 1.8, t: 0, burn: false });
    }
    for (const g of e.m.glows || []) { let p = g; while (p && p !== bone) p = p.parent; if (p) g.visible = false; }
  }

  update(dt) {
    const C = this.C;
    for (const e of C.enemies) {
      if (!e.hull || e.dead || e.gone) continue;
      if (e.components?.booster?.disabled) { e.boostT = 0; e.qbT = 0; e.hover = 0; if (!e.harborAir && !e.frontActor) e.airborne = false; }
      for (const key of KEYS) {
        const H = e.hull[key];
        if (!H.broken) continue;
        if ((H.left -= dt) <= 0) { this.restore(e, key); C.note(`${PARTS[key].name}備援接上`, 'rd'); continue; }
        if ((H.spark -= dt) > 0) continue;
        H.spark = .3 + Math.random() * .5;
        if (e.pos.distanceToSquared(C.player.pos) < 300 * 300) { this.place(e, key, _p); C.fx.impact(_p, _q.set(Math.random() - .5, .8, Math.random() - .5).normalize(), 'armor'); C.fx.trail(_p); }
      }
    }
  }
}
