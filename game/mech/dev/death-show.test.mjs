import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { slice, crack } from '../fracture.mjs';
import { beginDeath, stepDeath, severed, DEATH } from '../death-show.mjs';
import { toughness, bossAP, STURDY } from '../toughness.mjs';
import { KillCam, KILLCAM } from '../killcam.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), noop = () => {};
const kit = () => {
  const bones = {}; for (const [k, x, y] of [['torso', 0, 9], ['head', 0, 14], ['back', 0, 11], ['elbowR', 4, 9], ['elbowL', -4, 9], ['kneeR', 2, 3], ['kneeL', -2, 3]]) { const o = new THREE.Object3D(); o.position.set(x, y, 0); o.updateMatrixWorld(true); bones[k] = o; }
  const e = { kind: 'heavy', scale: 1, face: 0, pos: V(0, 0, 40), vel: V(), grounded: true, chest: (o) => o.set(0, 10, 40), hull: { head: {}, arm: {}, back: {} }, m: { bones, root: new THREE.Object3D(), legYaw: 0, animate: noop, impact: noop } };
  for (const o of Object.values(bones)) { o.position.z = 40; o.updateMatrixWorld(true); }
  const dropped = [], C = { player: { pos: V() }, world: { height: () => 0, support: () => 0, raycast: () => -1 }, fx: { explosion: noop, impact: noop, dust: noop, trail: noop }, audio: { explosion: noop, land: noop }, cockpit: { kick: noop }, wreck: { drop: (_, b) => dropped.push(b) }, moveEnemy: noop, cq: { safeT: 0, exec: null }, slowmo: 0, hitstop: 0 };
  return { e, C, dropped };
};

test('the part that took the last hit comes off, and an already broken head cannot come off twice', () => {
  const { e } = kit(); assert.equal(severed(e, V(4, 9, 40)).key, 'armR'); assert.equal(severed(e, V(-2, 3, 40)).key, 'legL'); assert.equal(severed(e, V(0, 14, 40)).key, 'head');
  e.hull.head.broken = true; assert.notEqual(severed(e, V(0, 15, 40))?.key, 'head');
});

test('every destruction style ends, on the ground, within three seconds', () => {
  for (const kind of ['grunt', 'brawler', 'ace', 'heavy']) for (const set of [{}, { cleave: true }, { bossName: 'X' }, { airborne: true }]) for (let n = 0; n < 6; n++) {
    const { e, C } = kit(); e.kind = kind; Object.assign(e, set); if (set.airborne) e.pos.y = 30;
    e.killAt = n % 2 ? V(2, 3, 40) : null; let t = 0; while (!stepDeath(C, e, 1 / 60) && t < 4) t += 1 / 60;
    assert(t < 3, `${kind} ${e.show.style} ${t}`); assert(e.pos.y >= 0 && e.pos.y < 40); assert(Number.isFinite(e.m.root.quaternion.w));
  }
  assert(DEATH.boss < KILLCAM.boss.max);
});

test('only the main campaign is sturdier; grunts stay quick to destroy', () => {
  assert.equal(toughness({ sturdy: false }, 'heavy'), 1); assert(STURDY.grunt <= 1.1 && STURDY.heavy > 1.3);
  const e = { apMax: 6000 * STURDY.ace, tough: STURDY.ace }; bossAP({ sturdy: true }, e, 2); assert.equal(e.ap, Math.round(6000 * STURDY.boss * 2));
  const s = { apMax: 6000, tough: 1 }; bossAP({ sturdy: false }, s, 2); assert.equal(s.ap, 12000);
});

test('the film camera always hands the view back, even when the target never finishes', () => {
  const { e, C } = kit(); let on = 0, off = 0; C.world.raycast = () => -1;
  const K = new KillCam(C, { allow: () => true, start: () => on++, end: () => off++ }); K.now = 50;
  const cam = new THREE.PerspectiveCamera();
  assert(K.boss(e)); for (let i = 0; i < 60 * 6; i++) { K.update(1 / 60); if (K.active) K.place(cam, 1 / 60); assert(cam.position.toArray().every(Number.isFinite)); }
  assert.equal(K.active, null); assert.deepEqual([on, off], [1, 1]);
  K.now = 90; assert(K.exec(e)); C.cq.exec = null; e.gone = true; for (let i = 0; i < 60; i++) K.update(1 / 60); assert.equal(K.active, null); assert(!K.exec(e), '剛播過就不再切');
  const L = new KillCam(C, { allow: () => false }); assert(!L.boss(e));
});

test('cutting a building keeps every triangle on its own side of the crack', () => {
  const box = new THREE.BoxGeometry(30, 60, 20, 3, 6, 2).toNonIndexed().attributes.position.array, tris = []; for (let i = 0; i < box.length; i += 3) tris.push([box[i], box[i + 1], box[i + 2]]);
  const area = (T) => { let s = 0; for (let i = 0; i < T.length; i += 3) s += V(...T[i + 1]).sub(V(...T[i])).cross(V(...T[i + 2]).sub(V(...T[i]))).length() / 2; return s; };
  for (let seed = 1; seed < 8; seed++) {
    const K = crack(1, 5, 4, seed), r = slice(tris, K), [lo, hi] = Array.isArray(r) ? r : [r.lo, r.hi];
    assert(lo.length % 3 === 0 && hi.length % 3 === 0 && lo.length && hi.length); assert(Math.abs(area(lo) + area(hi) - area(tris)) < area(tris) * .002);
    assert(lo.every((p) => p[1] <= 9.001) && hi.every((p) => p[1] >= .999));
  }
});
