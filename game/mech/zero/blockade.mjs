// 第二章「封鎖線」：廂型車裡搶到無人機 → 炸掉兩台戰車 → 打下直升機，它自己撞開北門。
// 戰果存在 journeyState（armor、heliDown、drone），重來時從那裡接著打。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { van } from './props.js';
import { patrolModel } from './car-models.js';
import { DroneModel } from './drone-model.mjs?v=1';
import { ArmorFleet, Tank, Heli } from './armor.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a);
export const TANKS = [{ key: 'west', x: -15, z: -41, yaw: -Math.PI / 2 }, { key: 'east', x: 4.5, z: -41.3, yaw: -Math.PI / 2 }];
export const VAN = { x: -36.2, z: -37.1, case: [-40.35, -36.7], stand: [-41.4, -36.9] };
// 車尾兩側堆起來的鋼箱：操控無人機時躲在裡面，只有店門那側是開的。[x0, x1, z0, z1, 高]
export const STACKS = [[-42.3, -39.45, -39.35, -38.45, 1.95], [-39.25, -38.35, -36, -34.2, 1.95]];
export const CRASH = V(-7.3, .95, -39.6), GATE = V(-10, 0, -33.85);
// 無人機要先搶到才能用：第一章沒有，第二章拿到之後一直有
export const droneLocked = (campaign, chapter, state, done) => !campaign && (chapter === 1 || chapter === 2 && !state.drone && !done.has('D0'));

export function createBlockade(root, mats, solid, north) {
  const g = new THREE.Group(); g.name = '封鎖線'; g.visible = false; root.add(g);
  // 無人機班的廂型車：車尾對著店門，後門開著，箱子攤在地上
  const truck = new THREE.Group(); truck.name = '封鎖線・無人機車'; truck.position.set(VAN.x, 0, VAN.z); truck.rotation.y = Math.PI / 2; g.add(truck);
  const crate = new THREE.Group(); crate.name = '封鎖線・無人機箱'; crate.position.set(VAN.case[0], 0, VAN.case[1]); crate.rotation.y = -Math.PI / 2; g.add(crate);
  const torn = new THREE.Group(); torn.name = '封鎖線・炸開的北門'; torn.position.copy(GATE); torn.visible = false; g.add(torn);
  const boxes = [solid.add({ x0: VAN.x - 3.05, x1: VAN.x + 3.05, y0: 0, y1: 2.65, z0: VAN.z - 1, z1: VAN.z + 1, mat: 'metal', dead: true }), solid.add({ x0: VAN.case[0] - .42, x1: VAN.case[0] + .42, y0: 0, y1: .62, z0: VAN.case[1] - .62, z1: VAN.case[1] + .62, mat: 'metal', dead: true })];
  for (const [x0, x1, z0, z1, h] of STACKS) boxes.push(solid.add({ x0, x1, y0: 0, y1: h, z0, z1, mat: 'metal', dead: true }));
  let built = false, prize = null, fleet = null, heli = null, wait = 0, live = false, t = 0;
  function dress() {
    if (built) return; built = true;
    const b = new Builder(mats, solid), c = new Builder(mats, solid), d = new Builder(mats, solid), m = van(), apc = patrolModel('apc');
    if (apc) {   // 裝甲運兵車：車身＋四個輪子，車尾紅燈亮著
      for (const [key, part] of [['carPaint', 'body'], ['carDark', 'dark'], ['carMetal', 'metal'], ['carGlass', 'glass'], ['carLights', 'lights']]) b.mesh(key, apc[part], 0, 0, 0, 0, { shade: 1 });
      for (const z of [-1.75, 1.75]) for (const s of [-1, 1]) for (const [key, part] of [['carDark', 'tire'], ['carMetal', 'rim']]) b.mesh(key, apc[part], s * 1.005, .48, z, s > 0 ? 0 : Math.PI, { shade: 1 });
      for (const s of [-1, 1]) b.deco('lamp', s * .86 - .06, s * .86 + .06, 1.18, 1.31, -2.93, -2.915, { tint: [2.6, .12, .05] });
    } else for (const [part, key] of [['body', 'olive'], ['dark', 'void'], ['metal', 'metal'], ['glass', 'glass']]) b.mesh(key, m[part], 0, 0, 0, 0, { shade: 1, tint: part === 'body' ? [.75, .8, .7] : [1, 1, 1] });
    if (!apc) for (const s of [-1, 1]) { b.deco('hazard', s * 1.0 - .012, s * 1.0 + .012, .78, .92, -2.7, 2.1); b.deco('lamp', s * .82 - .1, s * .82 + .1, .92, 1.16, -3.06, -3.02, { tint: [2.6, .12, .05] }); }
    { const h = apc ? 2.36 : 2.68; b.deco('metal', -.7, .7, h, h + .04, -2.2, -1.9); for (const x of [-.6, 0, .6]) b.deco('metal', x - .02, x + .02, h + .04, h + .82, -2.1, -2.06); }   // 車頂天線
    // 打開的箱子：軟墊、上蓋、鎖扣、亮燈
    c.deco('paint', -.62, .62, 0, .5, -.42, .42); c.deco('void', -.55, .55, .5, .515, -.36, .36);
    for (const x of [-.6, .6]) for (const z of [-.4, .4]) c.deco('metal', x - .05, x + .05, 0, .53, z - .05, z + .05);
    c.deco('paint', -.62, .62, .5, 1.28, -.5, -.42); c.deco('void', -.55, .55, .56, 1.22, -.42, -.405); c.deco('lamp', -.5, .5, 1.12, 1.16, -.4, -.39, { tint: [.3, 1.9, 2.5] }); for (const x of [-.35, .35]) c.deco('hazard', x - .09, x + .09, .12, .32, .42, .43);
    // 被撞開的鋼門：門框歪掉、鐵皮捲在兩側和地上
    const sheet = (w, h, bend) => { const q = new THREE.PlaneGeometry(w, h, 6, 8), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = p.getY(i) / h + .5; p.setZ(i, bend * v * v + Math.sin(u * 5 + v * 7) * .07); } q.computeVertexNormals(); return q; };
    const put = (geo, x, y, z, rx, ry, rz) => { for (const s of [0, 1]) { const q = geo.clone(); if (s) { q.index.array.reverse(); q.computeVertexNormals(); } q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); d.mesh('corr', q, x, y, z, 0, { shade: .7, tint: [.3, .3, .31] }); q.dispose(); } geo.dispose(); };
    put(sheet(.8, 1.9, .3), -1.12, 1.0, .45, 0, -1.25, .12); put(sheet(.8, 1.5, -.28), 1.14, .8, .42, 0, 1.3, -.16); put(sheet(1.5, 1.1, .1), .35, .07, 1.7, -Math.PI / 2, 0, .5); put(sheet(1.9, .7, .8), 0, 2.2, .3, .9, 0, .05);
    for (const s of [-1, 1]) { const q = new THREE.BoxGeometry(.13, 2.35, .13).rotateZ(s * .07).rotateX(.09); d.mesh('metal', q, s * 1.27, 1.15, .1, 0, { shade: .6 }); q.dispose(); }
    const e = new Builder(mats, solid);
    for (const [x0, x1, z0, z1, h] of STACKS) {
      const long = x1 - x0 > z1 - z0, n = Math.round(Math.max(x1 - x0, z1 - z0) / .94), rows = 3, H = h / rows;
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
        const a = i / n, w = 1 / n, j = ((i * 7 + r * 5) % 3 - 1) * .025, X0 = long ? x0 + (x1 - x0) * a + .012 : x0 + j, X1 = long ? x0 + (x1 - x0) * (a + w) - .012 : x1 + j, Z0 = long ? z0 + j : z0 + (z1 - z0) * a + .012, Z1 = long ? z1 + j : z0 + (z1 - z0) * (a + w) - .012, Y = r * H;
        e.deco('olive', X0, X1, Y + .02, Y + H - .015, Z0, Z1, { tint: (i + r) % 3 ? [.8, .84, .72] : [.62, .66, .58] });
        for (const y of [Y + H * .28, Y + H * .72]) e.deco('metal', X0 - .012, X1 + .012, y - .018, y + .018, Z0 - .012, Z1 + .012, { tint: [.5, .52, .48] });
        if (long) { for (const [z, s] of [[Z0, -1], [Z1, 1]]) { e.deco('void', (X0 + X1) / 2 - .12, (X0 + X1) / 2 + .12, Y + H * .42, Y + H * .58, z + (s < 0 ? -.016 : 0), z + (s > 0 ? .016 : 0)); if ((i + r) % 2) e.deco('hazard', X0 + .08, X0 + .3, Y + .08, Y + .2, z + (s < 0 ? -.014 : 0), z + (s > 0 ? .014 : 0)); } }
      }
    }
    b.build(truck); c.build(crate); d.build(torn); e.build(g);
    prize = new DroneModel('ally', 1); prize.root.position.set(VAN.case[0], .66, VAN.case[1]); prize.pose(-Math.PI / 2, 0, 0, 0); g.add(prize.root);
  }
  // 著色器預先編好用：把車輛和道具都建出來
  function prepare(G) {
    let scene = root; while (scene.parent) scene = scene.parent;
    dress(); fleet ||= new ArmorFleet(scene, G.armorMaps || {}); fleet.onKill = (u) => killed(G, u);
  }
  const state = (G) => G.journeyState.armor ||= [];
  function killed(G, u) {
    const s = state(G); if (!s.includes(u.key)) s.push(u.key); const n = s.length;
    G.hud.note(`戰車 ${n}/${TANKS.length}`, '#ffb347'); if (n < TANKS.length) G.saveJourney();
  }
  function hide(G) {
    live = false; g.visible = false; for (const b of boxes) b.dead = true;
    if (fleet) { if (G?.enemies) for (const u of fleet.list) { const i = G.enemies.indexOf(u); if (i >= 0) G.enemies.splice(i, 1); } fleet.clear(); fleet.root.visible = false; } heli = null;
  }
  // 第三章還看得到街上的殘骸
  function reset(G, chapter, done) {
    hide(G); if (chapter !== 2 && chapter !== 3) return; const s = G.journeyState, after = chapter === 3;
    if (after || done.has('D1')) s.heliDown = true; north.set(+!!s.heliDown);
    if (typeof document === 'undefined') return;   // 沒有畫面（測試）就不建車
    prepare(G); live = true; g.visible = fleet.root.visible = true; for (const b of boxes) b.dead = false;
    if (done.has('D0')) s.drone = true; if (after || done.has('D')) s.armor = TANKS.map((k) => k.key);
    prize.root.visible = !s.drone; wait = 0; t = 0;
    for (const k of TANKS) { const dead = state(G).includes(k.key), u = fleet.add(new Tank(G, fleet, k.key, { ...k, dead })); if (dead) u.box.noRay = false; else G.enemies.push(u); }
    if (s.heliDown) { heli = fleet.add(new Heli(G, fleet, 'heli', { crash: CRASH, wreck: true })); heli.box.noRay = false; }
    torn.visible = !!s.heliDown; fleet.draw();
  }
  // 拿起來就直接起飛，馬上有東西可以打
  function take(G) {
    const s = G.journeyState; if (s.drone) return; s.drone = true; if (!live) return; prize.root.visible = false; G.scout.locked = false; G.scout.refill();
    G.audio.door(V(...VAN.case)); G.fx.flash(V(VAN.case[0], 1.2, VAN.case[1]), 0x7ff3ff, 40, 6, .3);
    G.player.yaw = Math.PI / 2; G.scout.toggle(); if (G.scout.active) { G.scout.vel.set(1.5, 9, 0); }
  }
  function crashed(G) {
    const p = V(GATE.x + .8, 1.5, GATE.z - 1.2); G.journeyState.heliDown = true; heli.box.noRay = false;
    G.destruct.explode(V(CRASH.x, 1.2, CRASH.z), 1.8); G.destruct.explode(p, 1.3); G.shake(1.2); G.audio.collapse?.(p, .8, 1.3);
    for (let i = 0; i < 30; i++) G.destruct.debris.spawn(V(GATE.x + rr(-1, 1), rr(.2, 2.2), GATE.z), V(rr(-3, 3), rr(1, 5), rr(2, 8)), i % 3 ? 'metal' : 'dark', rr(.4, 1.1), 14);
    for (let i = 0; i < 12; i++) G.fx.puff(V(GATE.x + rr(-1.6, 1.6), rr(.3, 2.4), GATE.z + rr(-1.4, 1)), [.44, .4, .36], 3);
    torn.visible = true; north.set(1);
  }
  function update(dt, G, chapter, done) {
    if (!live) return; t += dt; const s = G.journeyState, list = G.enemies;
    if (prize.root.visible) { prize.root.position.y = .66 + .012 * Math.sin(t * 2); prize.turn(dt * 3); }
    if (chapter === 2 && done.has('D') && !s.heliDown && !heli && !G.player.dead && (wait += dt) > 1.6) { heli = fleet.add(new Heli(G, fleet, 'heli', { crash: CRASH, onCrash: () => crashed(G) })); list.push(heli); G.contacts?.reveal?.(heli, G.contacts.now); }
    for (const u of fleet.list) {
      const i = list.indexOf(u);
      if (i < 0) u.update(dt); else if (u.dead && u.clock > 1) { list.splice(i, 1); u.box.noRay = false; }
      else if (!u.dead && G.hud.pins && !G.scout?.active) G.hud.pins.push({ p: u.aim, h: u.type === 'tank' ? 1.6 : 1.9 });
    }
    fleet.draw();
  }
  return {
    prepare, reset, update, hide, take,
    get armorLeft() { return fleet ? fleet.list.filter((u) => u.type === 'tank' && !u.dead).length : 0; },
    tanksDown: (G) => state(G).length >= TANKS.length, heliDown: (G) => !!G.journeyState.heliDown,
    get fleet() { return fleet; }, get heli() { return heli; },
  };
}
