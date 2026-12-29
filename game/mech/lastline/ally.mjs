// 黑犬：第二章救出來之後跟著玩家的隊友。跟在身邊、看到敵人就點放、太近就一腳踹倒；不會死、不擋視線。
// 關卡要他做事時用 go()（走到某一點）或 carry（扛著門往前走）。
import * as THREE from 'three';
import { Soldier, wrap, lerpAngle, damp } from '../zero/human.js';
import { makeEnemyRifle } from '../zero/guns.js';
import { steer, routeDirection, segmentBox } from '../tactics.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a);
const _a = V(), _b = V(), _c = V();
export const DOG = { name: '黑犬', side: 2.9, front: 1.3, run: 6.8, walk: 1.7, dmg: 34, hit: .7, burst: [3, 5], gap: .115, rest: [.75, 1.35], range: 46, kick: 2.3, kickRest: 3.4, far: 24 };

// 該站哪裡：玩家的側前方；挑不擋槍口的那一側
export function slot(P, yaw, side, out = V()) {
  const s = Math.sin(yaw), c = Math.cos(yaw); return out.set(P.x + s * DOG.front - c * side * DOG.side, P.y, P.z + c * DOG.front + s * side * DOG.side);
}
// 離準心多近（弧度）；太近就換邊
export const offAim = (eye, yaw, p) => Math.abs(wrap(Math.atan2(p.x - eye.x, p.z - eye.z) - yaw));

function scarf(s) {
  const m = new THREE.MeshStandardMaterial({ color: 0xa8121a, roughness: .92, side: THREE.DoubleSide }), g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.TorusGeometry(8.6, 3.1, 8, 22).rotateX(Math.PI / 2).scale(1, .9, 1.12), m), roll2 = new THREE.Mesh(new THREE.TorusGeometry(9.2, 2.6, 8, 22).rotateX(Math.PI / 2 + .22), m);
  roll.position.y = 3; roll2.position.y = -.6; g.add(roll, roll2); const tails = [];
  for (const k of [-1, 1]) { const q = new THREE.PlaneGeometry(k < 0 ? 7.6 : 6.4, k < 0 ? 46 : 36, 6, 10).translate(0, k < 0 ? -23 : -18, 0), t = new THREE.Mesh(q, m); t.position.set(k * 3.1 - 1, 1.5, -9.4 - (k > 0 ? 1.4 : 0)); t.rotation.z = k * .13; t.userData.base = q.attributes.position.array.slice(); g.add(t); tails.push(t); }
  g.traverse((o) => { o.castShadow = true; }); s.B.Neck.add(g); g.position.set(0, 2, .6); return tails;
}

export function createAlly(G) {
  const gun = makeEnemyRifle('carbine'), s = new Soldier(G.kit, 'dog', { weapon: gun, scale: 1.04, world: G.solid }), tails = scarf(s);
  s.root.name = '黑犬'; G.scene.add(s.root, gun);
  const A = { s, pos: s.pos, on: false, state: 'follow', side: -1, order: null, armed: true, target: null, kills: 0, speed: 0 };
  const prop = { root: new THREE.Object3D(), grip: [0, .1, -.03] };
  let path = {}, navT = 0, nav = V(), losT = 0, sees = false, burst = 0, shotT = 0, rest = 1, kick = 0, kickT = -1, victim = null, stuck = 0, last = V(), blocked = 0, moving = false, t = 0, stepPh = 0, seen = null;

  function show(on) { A.on = on; s.root.visible = on; gun.visible = on && A.armed; }
  function place(p, yaw = 0) { s.pos.copy(p); s.pos.y = G.solid.floorAt(p.x, p.z, p.y + .5); s.yaw = s.aimYaw = s.bodyYaw = yaw; s.vel.set(0, 0, 0); path = {}; stuck = blocked = 0; victim = null; kickT = -1; last.copy(p); s.root.updateMatrixWorld(true); }
  // 離太遠或卡住：到玩家背後、畫面看不到的地方補上
  function rejoin() {
    const P = G.player.pos, y = G.player.yaw; for (const d of [3.2, 4.6, 6]) for (const o of [0, .6, -.6, 1.1, -1.1]) {
      const p = V(P.x - Math.sin(y + o) * d, P.y, P.z - Math.cos(y + o) * d), floor = G.solid.floorAt(p.x, p.z, p.y + .5); if (Math.abs(floor - P.y) > .5) continue;
      if (G.solid.pushOut(p.clone(), .36, P.y, P.y + 1.7, .45) || !G.solid.sees(V(P.x, P.y + 1.4, P.z), V(p.x, P.y + 1.4, p.z))) continue; place(p, y); return true;
    } return false;
  }
  const foe = (e) => !e.dead && e.s && !e.def?.gunner && (e.state === 'combat' || e.iced);
  function choose() {
    const head = s.headPos(V()); let best = null, bs = 1e9; seen = null;
    for (const e of G.enemies) { if (!foe(e)) continue; const d = e.pos.distanceTo(s.pos); if (d > DOG.range) continue; const c = e.s.chestPos(V()); if (!G.solid.sees(head, c)) continue; const q = d + (e === A.target ? -6 : 0) + (e.iced ? -5 : 0); if (q < bs) { bs = q; best = e; } }
    A.target = best; sees = !!best;
  }
  const clear = (ax, az, bx, bz) => {
    const y = s.pos.y, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    for (const b of G.solid.near(mx, mz, Math.hypot(bx - ax, bz - az) / 2 + .36, [])) if (!b.noMove && !b.ramp && b.y1 > y + .45 && b.y0 < y + 1.7 && segmentBox(ax, az, bx, bz, b, .36)) return false;
    return Math.abs(G.solid.floorAt(bx, bz, y + .5) - y) <= .6;
  };
  function head(goal, dt) {   // 往目標走的方向（會繞過東西）
    navT -= dt; if (navT > 0) return nav; navT = .16;
    const r = routeDirection(path, s.pos, goal, clear, t, 1.4), dx = goal.x - s.pos.x, dz = goal.z - s.pos.z, L = Math.hypot(dx, dz) || 1, probe = V();
    const q = steer(r && path.points?.length ? r.x : dx / L, r && path.points?.length ? r.z : dz / L, (x, z) => { probe.set(s.pos.x + x * .9, s.pos.y, s.pos.z + z * .9); return G.solid.pushOut(probe, .34, probe.y, probe.y + 1.7, .45); }, A.side);
    return nav.set(q.x, 0, q.z);
  }
  function shoot(e) {
    const m = s.muzzle(V()), hit = e.iced || Math.random() < DOG.hit, at = e.s.chestPos(V()).add(V(rr(-.16, .16), rr(-.2, .24), rr(-.16, .16)));
    if (!hit) at.add(V(rr(-1, 1), rr(-.2, .9), rr(-1, 1)).setLength(.75)); const d = at.clone().sub(m), L = d.length(); d.divideScalar(L);
    const w = G.solid.ray(m, d, L + (hit ? 0 : 14)), end = m.clone().addScaledVector(d, w ? w.t : L + (hit ? 0 : 14));
    G.fx.beam(m, end, 'rifle'); G.fx.muzzle(m, d, [2.4, 2.5, 2.7]); G.audio.enemyShot(m, 'rifle'); s.recoil = 1;
    if (w || !hit) { if (w) G.fx.impact(end, w.n, 'concrete', [1, 1.8, 3], .6); return; }
    G.fx.impact(at, d.clone().negate(), e.shield || e.T?.armor ? 'armor' : 'body', [3, 1.6, .6], .7);
    if (e.damage(DOG.dmg, d.clone(), e.shield ? 'shield' : 'body', s.pos.clone())) A.kills++;
  }
  // 一腳踹倒
  function boot(dt) {
    kickT += dt; const e = victim, u = kickT; if (!e || e.dead && u < .2) { kickT = -1; victim = null; return; }
    _a.subVectors(e.pos, s.pos).setY(0); const yaw = Math.atan2(_a.x, _a.z); s.yaw = s.aimYaw = lerpAngle(s.aimYaw, yaw, 1 - Math.exp(-14 * dt));
    if (u >= .2 && !e.dead) { const d = _a.normalize().clone(); d.y = .15; e.damage(9999, d, 'melee', s.pos.clone()); A.kills++; G.audio.punch?.(e.pos, 1); G.audio.hit(e.s.chestPos(V()), 'body'); G.fx.puff(e.pos.clone().setY(e.pos.y + 1), [.5, .5, .48], 1.2); if (e.pos.distanceTo(G.player.pos) < 14) G.shake(.18); }
    if (u > .55) { kickT = -1; victim = null; kick = DOG.kickRest; }
  }
  function leg() {   // 踹的那一下：右腿抬起往前蹬
    if (kickT < 0) return; const k = Math.sin(clamp(kickT / .5, 0, 1) * Math.PI), B = s.B, x = _b.set(Math.cos(s.bodyYaw), 0, -Math.sin(s.bodyYaw)), q = new THREE.Quaternion(), pq = new THREE.Quaternion();
    const turn = (b, a) => { b.parent.getWorldQuaternion(pq); q.setFromAxisAngle(_c.copy(x).applyQuaternion(pq.invert()), a); b.quaternion.premultiply(q); b.updateMatrixWorld(true); };
    turn(B.RightUpLeg, -1.62 * k); turn(B.RightLeg, .9 * Math.max(0, Math.sin(clamp(kickT / .5, 0, 1) * Math.PI * 2)) * k); turn(B.Spine, .24 * k);
  }
  function cloth(dt, out = 0) { const v = Math.hypot(s.vel.x, s.vel.z), lift = clamp(v / 6.5, 0, 1); void dt; tails.forEach((o, n) => { const p = o.geometry.attributes.position, b = o.userData.base; for (let i = 0; i < p.count; i++) { const y = -b[i * 3 + 1] / 46, w = Math.sin(t * (5 + 6 * lift) - y * 4 + n * 1.7) * (1.2 + 5 * lift) * y; p.setXYZ(i, b[i * 3] + w * .35, b[i * 3 + 1] * (1 - .55 * lift), -y * (4 + 34 * lift) - Math.sqrt(Math.max(0, y)) * out + w + Math.sin(b[i * 3] * 1.3 + y * 3 + n) * (.5 + 1.1 * y)); } p.needsUpdate = true; o.geometry.computeVertexNormals(); }); }

  function update(dt) {
    if (!A.on || dt <= 0) return; t += dt; const P = G.player, eye = G.playerEye; kick -= dt;
    if (kickT >= 0) boot(dt);
    losT -= dt; if (losT <= 0) { losT = .18; if (A.armed) choose(); else A.target = null; } if (A.target && (A.target.dead || !foe(A.target))) { A.target = null; sees = false; }
    let goal = null, arrive = .5, speed = 0, face = s.yaw, mode = 'patrol'; const d = s.pos.distanceTo(P.pos);
    if (A.order) { goal = A.order.at; arrive = A.order.near ?? .35; speed = A.order.speed ?? 3.6; }
    else if (A.state === 'follow') {
      if (d > DOG.far && !P.dead && rejoin()) return;
      // 擋到準心就換邊
      const off = offAim(eye, P.yaw, s.pos); blocked = d < 9 && off < .1 + .5 / Math.max(.8, d) ? blocked + dt : Math.max(0, blocked - dt); if (blocked > .4) { A.side = -A.side; blocked = -1.1; }
      goal = slot(P.pos, P.yaw, A.side, _c.clone()); G.solid.pushOut(goal, .4, goal.y, goal.y + 1.7, .45);
      if (!G.solid.sees(V(P.pos.x, P.pos.y + .9, P.pos.z), V(goal.x, goal.y + .9, goal.z))) goal = V(P.pos.x - Math.sin(P.yaw) * 1.5, P.pos.y, P.pos.z - Math.cos(P.yaw) * 1.5);
      const L = Math.hypot(goal.x - s.pos.x, goal.z - s.pos.z); arrive = moving ? .45 : 1.7; speed = L > 5 ? DOG.run : L > 2.6 || blocked < 0 ? 4.4 : 2.4;
      // 有人凍住就衝過去踹
      const ice = A.armed && kickT < 0 && d < 24 ? G.enemies.filter((e) => e.iced > .6 && !e.dead && e.s && Math.abs(e.pos.y - s.pos.y) < .5 && e.pos.distanceTo(s.pos) < 27 && e.pos.distanceTo(P.pos) > 3).sort((a, b) => a.pos.distanceTo(s.pos) - b.pos.distanceTo(s.pos))[0] : null;
      if (ice) { goal = ice.pos.clone(); arrive = DOG.kick - .45; speed = DOG.run; A.target = ice; kick = Math.min(kick, .1); }
      const e = A.target; if (e && kick <= 0 && kickT < 0 && e.type !== 'drone' && e.pos.distanceTo(s.pos) < DOG.kick && Math.abs(e.pos.y - s.pos.y) < .5) { victim = e; kickT = 0; burst = 0; }
    }
    const L = goal ? Math.hypot(goal.x - s.pos.x, goal.z - s.pos.z) : 0; moving = !!goal && L > arrive && kickT < 0;
    const want = _a.set(0, 0, 0); if (moving) { want.copy(head(goal, dt)).multiplyScalar(Math.min(speed, Math.max(1.1, L * 2.6))); face = Math.atan2(want.x, want.z); mode = speed > 3.2 && L > 1.6 ? 'run' : 'patrol'; } else if (A.order && !A.order.done) { A.order.done = true; if (A.order.yaw != null) face = A.order.yaw; A.order.then?.(); }
    // 開槍
    const e = kickT < 0 && A.armed ? A.target : null; rest -= dt;
    if (e) {
      const c = e.s.chestPos(V()), m = s.chestPos(V()); face = Math.atan2(c.x - m.x, c.z - m.z); s.aimYaw = lerpAngle(s.aimYaw, face, 1 - Math.exp(-11 * dt)); s.aimPitch = damp(s.aimPitch, Math.atan2(c.y - m.y, Math.hypot(c.x - m.x, c.z - m.z)), 9, dt);
      if (L < 5 && !e.iced) { mode = 'aim'; const top = blocked < 0 ? 4 : 2.6; if (want.length() > top) want.setLength(top); }
      if (mode === 'aim' && (s.aimW ?? 1) > .8 && Math.abs(wrap(face - s.aimYaw)) < .12 && sees) { if (burst <= 0 && rest <= 0) { burst = Math.round(rr(...DOG.burst)); shotT = 0; } if (burst > 0 && (shotT -= dt) <= 0) { shoot(e); burst--; shotT = DOG.gap; if (!burst) rest = rr(...DOG.rest); } }
    } else if (kickT < 0) { burst = 0; if (!moving && A.order?.yaw != null) face = A.order.yaw; else if (!moving && A.state === 'follow') face = P.yaw + A.side * .3; s.aimYaw = lerpAngle(s.aimYaw, face, 1 - Math.exp(-6 * dt)); s.aimPitch = damp(s.aimPitch, 0, 5, dt); }
    if (kickT < 0) s.yaw = face; s.mode = mode; s.crouchT = A.state === 'follow' && P.crouchK > .5 && !moving ? 1 : 0;
    s.vel.x = damp(s.vel.x, want.x, 9, dt); s.vel.z = damp(s.vel.z, want.z, 9, dt); const x0 = s.pos.x, z0 = s.pos.z;
    s.pos.x += s.vel.x * dt; s.pos.z += s.vel.z * dt; G.solid.pushOut(s.pos, .33, s.pos.y, s.pos.y + 1.7, .45);
    const q = Math.hypot(s.pos.x - P.pos.x, s.pos.z - P.pos.z); if (q < .75 && q > 1e-3 && !A.order) { s.pos.x += (s.pos.x - P.pos.x) / q * (.75 - q); s.pos.z += (s.pos.z - P.pos.z) / q * (.75 - q); G.solid.pushOut(s.pos, .33, s.pos.y, s.pos.y + 1.7, .45); }
    s.pos.y = G.solid.floorAt(s.pos.x, s.pos.z, s.pos.y + .5, .1); s.vel.set((s.pos.x - x0) / dt, 0, (s.pos.z - z0) / dt).clampLength(0, 8); A.speed = Math.hypot(s.vel.x, s.vel.z);
    if (moving && (stuck += dt) > 1.6) { if (s.pos.distanceTo(last) < .4) { path = {}; navT = 0; if (A.order) { place(A.order.at, s.yaw); } else rejoin(); } stuck = 0; last.copy(s.pos); } else if (!moving) { stuck = 0; last.copy(s.pos); }
    if (A.speed > .6) { stepPh += dt * A.speed / 1.5; if (stepPh > 1) { stepPh -= 1; if (d < 20) G.audio.trooperStep(s.pos); } }
    s.update(dt, d > 45); leg(); cloth(dt); gun.visible = A.armed;
  }
  show(false);
  return Object.assign(A, { show, place, rejoin, update, gun, drape(dt, out) { t += dt; cloth(dt, out); },
    go(at, o = {}) { A.order = { at: at.clone(), ...o }; path = {}; navT = 0; stuck = 0; last.copy(s.pos); }, follow() { A.order = null; A.state = 'follow'; path = {}; navT = 0; }, arm(on) { A.armed = on; gun.visible = on && A.on; s.weapon = on ? gun : null; s.evacuee = !on; if (!on) { A.target = null; burst = 0; } },
    // 左手頂著門（跟拿盾同一套手勢）
    brace(on) { s.shield = on ? prop : null; } });
}
