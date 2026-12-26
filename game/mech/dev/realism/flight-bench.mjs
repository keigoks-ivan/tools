// 飛行性能量測：node dev/realism/flight-bench.mjs（空曠平地、60 fps，直接跑 player.js）
import * as THREE from 'three';
import { Player } from '../../player.js';
const world = { height: () => 0, support: () => 0, collide: () => false, stomp() {}, bounds: { x0: -1e6, x1: 1e6, z0: -1e6, z1: 1e6 }, blds: [] };
const mech = () => ({ root: new THREE.Object3D(), legYaw: 0, recoil: 0 }), dt = 1 / 60;
const idle = { mx: 0, my: 0, lookX: 0, lookY: 0, qb: false, boost: false, jump: false, hover: false, descend: false, flight: false };
function airborne(en = 100) {
  const p = new Player(mech(), world, {}, { heavy: true }); p.update(dt, { ...idle, flight: true });
  for (let i = 0; i < 240; i++) p.update(dt, { ...idle, hover: i < 150 }); p.en = en; p.enIdle = 0; p.overheat = 0; p.vel.set(0, 0, 0); return p;
}
function run(input, T = 400) {
  const p = airborne(), v = []; let t = 0, z0 = p.pos.z, x0 = p.pos.x, top = 0;
  while (t < T && p.flying) { p.update(dt, { ...idle, ...(typeof input === 'function' ? input(t, p) : input) }); t += dt; v.push(p.speed); top = Math.max(top, p.speed); }
  const hit = v.findIndex((s) => s >= top * .95);
  return { 極速: +top.toFixed(1), 時速: Math.round(top * 3.6), 加速秒: +(hit * dt).toFixed(2), 滿能量秒: t >= T ? '不限' : +t.toFixed(1), 距離: Math.round(Math.hypot(p.pos.x - x0, p.pos.z - z0)) };
}
console.table({ 懸停: run({}), 一般前進: run({ my: 1 }), 按住衝刺: run({ my: 1, boost: true }), 持續上升: run({ hover: true }, 9), 急轉衝刺: run((t) => ({ my: 1, boost: true, lookX: .035 })) });
const p = airborne(); for (let i = 0; i < 240; i++) p.update(dt, { ...idle, my: 1, boost: true }); let s = 0, t0 = p.speed; while (p.speed > 3 && s < 20) { p.update(dt, { ...idle }); s += dt; } console.log('從', t0.toFixed(0), 'm/s 放開到停', s.toFixed(2), '秒');
const g = airborne(1); g.flying = false; g.pos.y = 0; g.grounded = true; let r = 0; while (g.en < 99.5 && r < 60) { g.update(dt, idle); r += dt; } console.log('落地回滿', r.toFixed(1), '秒');
