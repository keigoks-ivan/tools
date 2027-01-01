// 失落防線第一章：看得到多遠、背後無聲解決、連殺、斷電、探照燈、重來
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNight, nightSight, inWare, SWEEP, CHAIN, TAKE, WARE } from '../lastline/night.mjs';
import { STACKS, CRATES, FUSE, RADIO, TOWER } from '../lastline/night-yard.mjs';
import { ENCOUNTERS, CHAPTERS } from '../lastline/script.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), noop = () => {};
function guard(x, z, yaw, extra = {}) {
  const e = { pos: V(x, 0, z), type: 'trooper', state: 'patrol', aware: 0, sees: false, dead: false, def: {}, lastSeen: V(x, 0, z), alerted: 0, ...extra,
    s: { aimYaw: yaw, yaw, aimPitch: 0, vel: V(0, 0, 0), headPos: (v) => v.set(e.pos.x, e.pos.y + 1.6, e.pos.z) },
    alert(p) { e.alerted++; e.state = 'combat'; e.lastSeen.copy(p); }, damage() { e.dead = true; } };
  return e;
}
function setup(journeyState = {}) {
  const lights = [{ p: V(-180, 5, -170), i: 40, d: 10 }], solid = { add: (b) => b, ray: () => null, sees: () => true };
  const N = createNight(new THREE.Scene(), solid, lights), sun = { castShadow: true };
  const player = { pos: V(-180, 0, -170), yaw: 0, pitch: 0, vel: V(0, 0, 0), crouchK: 1, dead: false, frozen: false };
  const G = { t: 0, world: { sun }, camera: new THREE.PerspectiveCamera(), player, playerEye: V(-180, 1.2, -170), solid, enemies: [], journeyState, stats: { kills: 0, hits: 0, shots: 0 }, shake: noop, lightVolume: null,
    vm: { quiet: false, suppress(k) { this.quiet = k; }, hush: noop }, hud: { note: noop, marker: noop }, fx: { flash: noop }, audio: { hit: noop, hitmark: noop, door: noop } };
  N.reset(G, 1, new Set());
  const run = (s) => { for (let i = 0; i < s * 60; i++) { G.t += 1 / 60; G.playerEye.set(player.pos.x, 1.2, player.pos.z); N.update(1 / 60, G, 1, new Set()); } };
  return { N, G, run, sun, lights };
}
test('視距：蹲著最近、燈下最遠、被發現後不受黑暗影響', () => {
  const s = (o) => nightSight({ lit: false, dark: false, crouch: false, front: false, combat: false, ...o });
  assert(s({ dark: true, crouch: true }) < s({ crouch: true })); assert(s({ crouch: true }) < s({})); assert(s({}) < s({ lit: true })); assert(s({ combat: true, dark: true }) >= 40);
});
test('從背後才能無聲解決；完成後時間變慢，子彈往標出來的頭靠', () => {
  const { N, G, run } = setup(), P = G.player, a = guard(-180, -168.6, 0), b = guard(-176, -160, 0);
  G.enemies = [a, b]; assert.equal(N.ready(), a); a.s.aimYaw = Math.PI; a.sees = true; a.aware = .7; assert.equal(N.ready(), null); a.s.aimYaw = 0; a.sees = false; a.aware = 0;
  assert(N.silent()); assert(P.frozen && a.held); run(TAKE.end + .05);
  assert(a.dead && !P.frozen); assert(N.chain); assert.deepEqual(N.chain.marks, [b]); assert.equal(N.timeScale, CHAIN.slow);
  const d = V(b.pos.x - P.pos.x, .3, b.pos.z - P.pos.z).normalize(), want = b.s.headPos(V(0, 0, 0)).sub(G.playerEye).normalize(); d.x += .04; d.normalize(); N.aim(d, G.playerEye); assert(d.dot(want) > .9999);
  b.dead = true; N.killed(b); assert.equal(N.streak, 2); run(2); assert.equal(N.chain, null); assert.equal(N.timeScale, 1);
});
test('隔牆、已經開打、裝了無線電之後都不能無聲解決', () => {
  const { N, G } = setup(), a = guard(-180, -168.6, 0); G.enemies = [a]; a.state = 'combat'; assert.equal(N.ready(), null); a.state = 'patrol';
  G.solid.ray = () => ({ t: 1 }); assert.equal(N.ready(), null); G.solid.ray = () => null; assert(N.ready()); N.act('radio'); assert.equal(N.ready(), null); assert(!N.quiet && !G.audio.hushed);
});
test('關燈：倉庫的燈全滅，最近兩個人來查看，離開這一章全部復原', () => {
  const { N, G, run, sun, lights } = setup(), near = guard(-185, -198, 0), mid = guard(-182, -190, 0), far = guard(-181, -140, 0); G.enemies = [near, mid, far];
  N.act('lightsOff'); run(1.5); assert(G.journeyState.dark && lights[0].i < 1); assert(near.alerted && mid.alerted && !far.alerted);
  assert(!sun.castShadow && N.beam.lamp.visible && G.vm.quiet); N.hide(); assert.equal(lights[0].i, 40); assert(sun.castShadow && !N.beam.lamp.visible && !G.vm.quiet && G.dark === null && G.loud === undefined);
});
test('探照燈照到半秒多就發現；操作的人倒下就不再抓人，也不會出錯', () => {
  const { N, G, run } = setup({ dark: true }), man = guard(TOWER.x, TOWER.z, 0, { type: 'sniper', def: { lamp: true } }), foe = guard(-185, -110, 0); man.pos.y = TOWER.deck; G.enemies = [man, foe];
  run(1); for (let i = 0; i < 60; i++) { G.player.pos.set(N.at.x, 0, N.at.z); run(1 / 60); } assert(man.alerted && foe.alerted);
  man.dead = true; run(2); assert.equal(N.caught, 0); G.enemies = [guard(-185, -110, 0)]; G.player.pos.set(N.at.x, 0, N.at.z); run(2); assert.equal(G.enemies[0].alerted, 0);
});
test('讀檔：停過電、打掉燈、裝過無線電都記得', () => {
  const a = setup({ dark: true, lampOut: true }); assert.equal(a.N.level, 1); a.run(1); assert(a.N.beam.lamp.intensity < 1);
  const b = setup({ dark: true, alarm: true }); assert(!b.N.quiet); assert.equal(b.G.loud, undefined);
});
test('佈置：貨櫃和掩體不壓在敵人、路線、任務點上；巡邏在倉庫與貨場內', () => {
  const blocks = STACKS.map(([x, z, axis]) => axis === 'z' ? [x, z, 1.22, 6.1] : [x, z, 6.1, 1.22]), clear = (x, z, r, tag) => { for (const [a, b, w, d] of blocks) assert(Math.abs(x - a) > w + r || Math.abs(z - b) > d + r, `${tag} ${x},${z} 壓在貨櫃 ${a},${b}`); };
  const list = ENCOUNTERS.filter((e) => e.ch === 1); assert.deepEqual(list.map((e) => e.id), ['N1', 'N2', 'N3', 'N4', 'N5', 'N6']); assert.equal(CHAPTERS[0].end.after, 'N6');
  for (const E of list) {
    for (const e of [...E.enemies, ...(E.stealth?.reinforce || []), ...(E.hold?.waves || []).flat()]) { if (e.type === 'drone' || e.y > 1) continue; clear(e.x, e.z, .3, E.id); for (const [x, z] of e.patrol || []) clear(x, z, .3, E.id); }
    for (const s of E.operation?.steps?.({ enemies: [] }) || []) for (const [x, z] of [...(s.via || []), s.at]) clear(x, z, .3, E.id);
  }
  for (const [x, z] of SWEEP) assert(x < -160 && z > -128 && z < -86); assert(FUSE[0] > WARE.x0 && inWare(V(FUSE[0], 0, FUSE[1]))); assert(RADIO[1] > -122); assert(CRATES.length >= 6);
  const lines = list.flatMap((E) => [...(E.lines || []), ...(E.stealth?.lines || [])]); assert(lines.every((l) => [...l[1]].length <= 14));
});
