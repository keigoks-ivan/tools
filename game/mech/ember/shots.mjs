// 開槍、子彈、手榴彈、撿東西。規則跟前傳一樣
import * as THREE from 'three';
import { hearNoise } from '../zero/ai.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _v = V(), _w = V(), clamp = THREE.MathUtils.clamp;
const NADE = { body: new THREE.CylinderGeometry(.045, .05, .12, 10), lamp: new THREE.SphereGeometry(.018, 8, 6), metal: new THREE.MeshStandardMaterial({ color: 0x3b4430, roughness: .6, metalness: .5 }), red: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .4, .25) }) };

// 斜坡、斜放的方塊：碰撞盒是外接方塊，子彈要照真正的形狀算；null＝這裡其實是空的
export function realHit(solid, b, o, d, far) {
  const span = (list) => { let lo = 0, hi = far, ax = 0; for (const [k, oo, dd, mn, mx] of list) { if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) return null; continue; } let a = (mn - oo) / dd, c = (mx - oo) / dd; if (a > c) [a, c] = [c, a]; if (a > lo) { lo = a; ax = k; } hi = Math.min(hi, c); if (lo > hi) return null; } return { lo, hi, ax }; };
  if (b.ramp) {
    const r = span([[0, o.x, d.x, b.x0, b.x1], [1, o.y, d.y, b.y0, b.y1], [2, o.z, d.z, b.z0, b.z1]]); if (!r) return null;
    const f = (t) => o.y + d.y * t - solid.top(b, o.x + d.x * t, o.z + d.z * t), a = f(r.lo), c = f(r.hi); if (a <= 0) return a > -.3 ? { t: r.lo, n: d.clone().negate() } : null; if (c > 0) return null;
    return { t: r.lo + (r.hi - r.lo) * a / (a - c), n: V(0, 1, 0) };
  }
  if (b.obb) {
    const { cx, cz, hx, hz, ry } = b.obb, c = Math.cos(ry), s = Math.sin(ry), ox = o.x - cx, oz = o.z - cz, r = span([[0, ox * c - oz * s, d.x * c - d.z * s, -hx, hx], [1, o.y, d.y, b.y0, b.y1], [2, ox * s + oz * c, d.x * s + d.z * c, -hz, hz]]);
    return r && { t: r.lo, n: r.ax === 1 ? V(0, d.y > 0 ? -1 : 1, 0) : d.clone().negate() };
  }
  return undefined;
}
export function capsule(o, d, L, cx, cz, y0, y1, r) {
  const n = Math.max(2, Math.ceil(L / .25)); for (let i = 0; i <= n; i++) { const t = i / n * L, x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < y0 - r || y > y1 + r) continue; const dx = x - cx, dz = z - cz, yy = clamp(y, y0, y1) - y; if (dx * dx + dz * dz + yy * yy < r * r) return t; } return -1;
}
export function createShots(G, { camera }) {
  const { solid, fx, audio, hud, vm, player, scene } = G, hole = [], stats = G.stats;
  function ray(o, d, max) {
    let best = null, far = max;
    for (let k = 0; k < 10; k++) { const h = solid.ray(o, d, far); if (!h) break; const r = h.b ? realHit(solid, h.b, o, d, far) : undefined; if (r === undefined) { best = h; break; } if (r) { h.t = r.t; h.n = r.n; best = h; far = r.t; } hole.push([h.b, h.b.noRay]); h.b.noRay = true; }
    for (const [b, v] of hole) b.noRay = v; hole.length = 0; return best;
  }
  function fire(shot) {
    const eye = G.playerEye, W = shot.W, d = camera.getWorldDirection(V()), big = shot.weapon === 'rifle';
    if (shot.spread > 0) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * shot.spread; d.addScaledVector(V(0, 1, 0).applyQuaternion(camera.quaternion), Math.sin(a) * r).addScaledVector(V(1, 0, 0).applyQuaternion(camera.quaternion), Math.cos(a) * r).normalize(); }
    const wall = ray(eye, d, W.range); let max = wall ? wall.t : W.range, foe = null, part = null; for (const e of G.enemies) { const h = e.hitTest(eye, d, max); if (h) { max = h.t; foe = e; part = h.part; } }
    const end = eye.clone().addScaledVector(d, max), muzzle = vm.muzzleWorld(camera); G.lastShot = G.t; fx.beam(muzzle, end, shot.weapon);
    for (const e of G.enemies) if (e !== foe && !e.dead && e.s?.flinch) { const c = e.s.headPos(_w).sub(eye), a = c.dot(d); if (a > 1 && a < max + 1 && c.addScaledVector(d, -a).lengthSq() < .8) e.s.flinch(d); }
    if (!vm.scoped) {
      fx.muzzle(muzzle, _w.subVectors(end, muzzle).normalize(), big ? [5.4, 2.7, .9] : [4.4, 2.1, .7], big, big ? .5 : .36); if (fx.quality > 0 && (big || Math.random() < .4)) fx.smoke.add({ p: muzzle.clone(), v: d.clone().multiplyScalar(.9).add(V(0, .35, 0)), t: 0, life: big ? .9 : .5, s0: .03, s1: big ? .34 : .16, a: big ? .16 : .1, c: new THREE.Color(.5, .49, .47), rot: Math.random() * 6, spin: .6, rise: .4 });
      const right = V(1, 0, 0).applyQuaternion(camera.quaternion), port = eye.clone().addScaledVector(right, .2).addScaledVector(d, .5).add(V(0, -.13, 0)); fx.spark(port, right.multiplyScalar(1.7 + Math.random() * .8).add(V(0, 1.5 + Math.random() * .7, 0)).add(player.vel), .55, big ? .013 : .008, [1.3, .85, .32], 9.8, .1, .006);
    }
    G.stats.shots++;
    if (foe) {
      G.contacts.reveal(foe, G.contacts.now); const plate = part === 'shield', armored = plate || !!(foe.T?.armor && part !== 'head'), killed = foe.damage(part === 'head' ? W.head : part === 'limb' ? W.limb : W.dmg, d.clone(), part, player.pos), n = d.clone().negate(), s = big ? 1.25 : .85; G.stats.hits++; G.lastHit = G.t;
      if (!foe.s) fx.impact(end, n, 'metal', [3, 1.6, .6], s); else if (armored) fx.impact(end, n, 'armor', [2.4, 2.8, 3.4], s * 1.2); else fx.impact(end, n, 'body', part === 'head' ? [4, 2.4, .9] : [3.4, 1.3, .45], part === 'head' ? s * 1.4 : s);
      audio.hit(eye.clone().addScaledVector(d, Math.min(max, 3)), part === 'head' ? 'head' : !foe.s ? 'metal' : armored ? 'armor' : 'body'); audio.hitmark(killed ? 'kill' : part === 'head' ? 'head' : 'hit'); hud.marker(killed ? 'kill' : part === 'head' ? 'head' : armored ? 'armor' : 'hit');
      if (plate && !G.plateTip) { G.plateTip = true; hud.note('繞到側面，或丟手榴彈', '#e2cfa8'); }
      if (killed) { G.stats.kills++; if (part === 'head') G.stats.heads++; else if (big && foe.s) G.brawl.hold(.04, .18); }
    } else if (wall) {
      const kind = /metal|rust|corr/.test(wall.mat) ? 'metal' : wall.mat === 'glass' ? 'glass' : 'concrete'; fx.impact(end, wall.n, kind, big ? [2.4, 1.6, .7] : [2, 1.3, .6], big ? 1.1 : .6); audio.hit(end, kind); if (wall.b?.obj) G.destruct.hit(wall.b.obj, W.dmg * (big ? 1.4 : 1), end, d);
    }
    hearNoise(G, player.pos, 32, .8); G.feel.fire(shot.weapon, vm.scoped, vm.ads);
  }
  function bolts(dt) {
    const eye = G.playerEye, foot = player.pos; fx.bolts.length = 0;
    for (let i = G.bolts.length - 1; i >= 0; i--) {
      const b = G.bolts[i], step = b.speed * dt, wall = solid.ray(b.p, b.dir, step), lim = wall ? wall.t : step, hit = capsule(b.p, b.dir, lim, foot.x, foot.z, foot.y + .2, eye.y + .1, .36), at = (t) => b.p.clone().addScaledVector(b.dir, t), back = b.dir.clone().negate(); b.life -= dt;
      if (hit >= 0 && !player.dead) { if (G.guard.stops(b.dmg, b.dir)) { fx.impact(at(Math.max(0, hit - .3)), back, 'armor', [3, 2.2, 1.2], .5); G.shake(.06); } else { G.hurt(b.dmg, at(-5)); fx.impact(at(hit), back, 'body', [4, .6, .3], .5); } G.bolts.splice(i, 1); continue; }
      if (!b.whiz) { const t = clamp(_v.subVectors(eye, b.p).dot(b.dir), 0, lim); if (at(t).distanceTo(eye) < 1.5) { b.whiz = true; audio.whiz(eye.clone().addScaledVector(b.dir, 2)); } }
      if (wall) { const p = at(wall.t); if (wall.b?.obj) G.destruct.hit(wall.b.obj, b.dmg * 1.5, p, b.dir); fx.impact(p, wall.n, /metal|rust|corr/.test(wall.mat) ? 'metal' : 'concrete', [4, 1.2, .4], .55); if (p.distanceTo(eye) < 25) audio.hit(p, 'metal'); G.bolts.splice(i, 1); continue; }
      b.p.addScaledVector(b.dir, step); if (b.life <= 0) { G.bolts.splice(i, 1); continue; } fx.bolts.push(b);
    }
  }
  function nade(from, vel, fuse, owner, mine = false) { const m = new THREE.Group(), body = new THREE.Mesh(NADE.body, NADE.metal), lamp = new THREE.Mesh(NADE.lamp, NADE.red); lamp.position.y = .06; lamp.userData.noAO = true; body.castShadow = true; m.add(body, lamp); m.position.copy(from); scene.add(m); G.grenades.push({ p: m.position, vel, t: 0, fuse, m, lamp, landed: false, landT: 0, warned: false, owner, mine }); }
  G.spawnNade = nade;
  G.throwGrenade = (from, to, owner) => { to.x += (Math.random() - .5) * 2.4; to.z += (Math.random() - .5) * 2.4; to.y = solid.floorAt(to.x, to.z, to.y + 1) + .1; const d = to.clone().sub(from), T = clamp(Math.hypot(d.x, d.z) / 11, .9, 1.6); nade(from, d.divideScalar(T).add(V(0, 4.9 * T, 0)), 2.6, owner); };
  // 範圍傷害；mine＝玩家造成的（吊車砸下來也算），要給命中標記
  G.splash = (p, r, dmg, mine = false) => {
    const d = player.pos.distanceTo(p); let kill = 0, hit = 0; if (d < r && !mine) { const k = dmg * (1 - d / r); G.hurt(G.guard.stops(k, _v.subVectors(player.pos, p), true) ? k * .35 : k, p); }
    for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p) < r) { const n = V().subVectors(e.pos, p).normalize(); if (e.shield) e.shieldHit(120, n, p); hit++; if (e.damage(dmg * 2, n.setY(Math.max(n.y, .3)), 'blast', p)) kill++; } else if (e.dead) e.s?.rag?.push(p, dmg / 26, r + 1);
    G.shake(.4 * (1 - Math.min(1, d / 20))); if (mine && hit) { G.lastHit = G.t; G.stats.kills += kill; audio.hitmark(kill ? 'kill' : 'hit'); hud.marker(kill ? 'kill' : 'hit'); } return kill;
  };
  function nades(dt) {
    for (let i = G.grenades.length - 1; i >= 0; i--) {
      const g = G.grenades[i]; g.t += dt; g.lamp.visible = Math.sin(g.t * (8 + g.t * 10)) > 0;
      if (!g.rest) {
        g.vel.y -= 9.8 * dt; const step = g.vel.length() * dt, dir = g.vel.clone().normalize(), hit = step > 1e-4 ? solid.ray(g.p, dir, step + .06) : null; if (hit?.n && Math.abs(hit.n.y) < .6) g.vel.addScaledVector(hit.n, -1.6 * g.vel.dot(hit.n)).multiplyScalar(.45); else g.p.addScaledVector(g.vel, dt);
        const f = solid.floorAt(g.p.x, g.p.z, g.p.y + .3); if (g.p.y < f + .06) { g.p.y = f + .06; if (!g.landed) { g.landed = true; g.landT = g.t; audio.grenade(g.p.clone()); } g.vel.y = Math.abs(g.vel.y) * .25; g.vel.x *= .55; g.vel.z *= .55; if (g.vel.length() < .6) { g.rest = true; g.vel.set(0, 0, 0); } } g.m.rotation.x += dt * 9; g.m.rotation.z += dt * 5;
      }
      if (g.landed && !g.warned && g.p.distanceTo(player.pos) < (g.mine ? 4.5 : 8)) { g.warned = true; hud.note('手榴彈！', '#ff5b4d'); }
      if (g.t >= g.fuse) { const n = G.enemies.filter((e) => !e.dead).length; G.destruct.explode(g.p.clone().add(V(0, .3, 0)), g.mine ? 1 : .8); const k = n - G.enemies.filter((e) => !e.dead).length; if (g.mine && k) { G.lastHit = G.t; G.stats.kills += k; audio.hitmark('kill'); hud.marker('kill'); } scene.remove(g.m); G.grenades.splice(i, 1); }
    }
  }
  function throwNade() {
    const d = G.aimDir, eye = G.playerEye, from = eye.clone().addScaledVector(d, .45).addScaledVector(_w.set(-d.z, 0, d.x).normalize(), .18); from.y -= .12; const dir = from.clone().sub(eye), L = dir.length(); if (solid.ray(eye, dir.divideScalar(L), L + .1)) from.copy(eye).addScaledVector(d, .05);
    G.nadeN--; nade(from, d.clone().multiplyScalar(15).add(V(0, 3.2, 0)).addScaledVector(player.vel, .5), 2.2, null, true);
  }
  // 倒下的人掉手榴彈，走過去就撿；盾牌按 E
  function pickup(input) {
    for (const e of G.enemies) if (e.dead && e.nades > 0 && !e.dropped) { e.dropped = true; const m = new THREE.Mesh(NADE.body, NADE.metal), p = e.pos.clone(); p.y = solid.floorAt(p.x, p.z, p.y + 1) + .06; m.rotation.z = Math.PI / 2; m.position.copy(p); scene.add(m); G.loot.push({ p, n: e.nades, m }); if (G.loot.length > 12) scene.remove(G.loot.shift().m); }
    for (let i = G.loot.length - 1; i >= 0; i--) { const L = G.loot[i]; if (G.nadeN >= 5 || Math.hypot(L.p.x - player.pos.x, L.p.z - player.pos.z) > 1.6 || Math.abs(L.p.y - player.pos.y) > 1.2) continue; G.nadeN = Math.min(5, G.nadeN + L.n); hud.note('手榴彈', '#b8e07a'); audio.swap(); scene.remove(L.m); G.loot.splice(i, 1); }
    if (hud.prompt) return; const it = G.shieldYard.near(player.pos), g = G.guard; if (!it || g.shield && it.shield.k <= g.k) return; hud.prompt = '按 E　盾牌'; if (input.pressed('KeyE') || input.pressed('Tlock')) { hud.prompt = null; g.carry(G.shieldYard.take(it)); }
  }
  void stats; return { ray, fire, throwNade, pickup, update(dt) { bolts(dt); nades(dt); } };
}
