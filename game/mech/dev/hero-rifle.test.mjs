// 展開型步槍：平常合著，主砲蓄力就張開，打完自己收回；槍口跟著往前移
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { HeroRifle } from '../hero-rifle.mjs';

test('the rifle opens for the cannon and closes again', () => {
  const root = new THREE.Group(), rifle = new THREE.Group(), muzzle = new THREE.Object3D(); rifle.name = 'HeroRifle'; root.add(rifle, muzzle);
  for (const name of ['body', 'leafU', 'leafD', 'tip', 'finL', 'finR']) { const g = new THREE.Group(); g.name = 'rifle_' + name; g.userData.home = [0, 0, 0]; rifle.add(g); }
  const mech = { root, muzzle, muzzleLocal: new THREE.Vector3(0, 0, 1), muzzleOpen: new THREE.Vector3(0, 0, 2) };
  const gun = new HeroRifle(mech), run = (s, CN) => { for (let t = 0; t < s; t += 1 / 60) gun.update(1 / 60, CN, .8); };
  run(.3, { phase: null, t: 0 }); assert.ok(gun.open.x < .02);
  run(.7, { phase: 'charge', t: .5 }); assert.ok(gun.open.x > .9, `張開 ${gun.open.x}`); assert.ok(muzzle.position.z > 1.8);
  run(2.5, { phase: null, t: 0 }); assert.ok(gun.open.x < .05, `收回 ${gun.open.x}`); assert.ok(Math.abs(muzzle.position.z - 1) < .1);
});

test('weapon models keep the moving parts the game drives', () => {
  const names = (file) => { const b = readFileSync(new URL(file, import.meta.url)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).nodes.map((n) => n.name); };
  const has = (file, parts) => { const n = names(file); for (const p of parts) assert.ok(n.some((x) => x.startsWith(p)), `${file} 少了 ${p}`); };
  has('../assets/hero-rifle.glb', ['body', 'leafU', 'leafD', 'tip', 'finL', 'finR']);
  has('../zero/assets/models/gun_rifle.glb', ['body', 'bolt', 'mag', 'trigger']);
  has('../zero/assets/models/gun_smg.glb', ['body', 'bolt', 'mag', 'trigger']);
  has('../zero/assets/models/gun_pistol.glb', ['body', 'slide', 'mag', 'trigger']);
});
