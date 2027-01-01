import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a);

// 對戰鬥系統來說像一台載具：鎖得到、打得到、會算連殺；怎麼動、怎麼壞由這一章自己管
export class Prey {
  constructor(id, o) {
    this.vehicle = true; this.kind = 'prop'; this.id = id; this.label = o.label; this.K = { ap: o.ap, score: o.score || 60, label: o.label, scale: o.scale || .5, cy: 0, hitR: o.r + 3, stag: 1e9, weight: .3 };
    this.pos = V(); this.vel = V(); this.ap = this.apMax = o.ap; this.big = false; this.share = .25; this.r = o.r; this.half = o.half || 0; this.stag = 0; this.stagT = 0; this.lastHit = 9; this.dead = this.gone = this.dropping = false; this.dying = 0; this.grounded = false;
    this.locks = 0; this.warn = 0; this.lunge = 0; this.strafe = 1; this.qbCd = 9; this.hideT = 0; this.los = true; this.noLos = 0; this.recoil = 0; this.pitch = this.yaw = this.roll = 0; this.fireCd = rr(1, 2.4); this.burst = 0; this.burstT = 0; this.onKilled = o.onKilled || (() => {});
    this.m = this; this.root = { removeFromParent() {} };
  }
  get scale() { return this.K.scale; }
  chest(out) { return out.copy(this.pos); }
  alive() { return !this.dead; }
  impact() {}
  capsule() { return { x: this.pos.x, z: this.pos.z, y0: this.pos.y - this.half, y1: this.pos.y + this.half, r: this.r }; }
}
