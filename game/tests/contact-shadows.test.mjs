import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ENEMY_CAP, LAYOUT, heightAt } from '../3d-next/march.js';
import { createContactShadows } from '../3d-next/contact-shadows.js';

test('one reusable shadow batch follows terrain, jumps, full teams and breakable resets', () => {
  const scene = new THREE.Scene(), hero = new THREE.Group(), heroModel = new THREE.Group();
  const moon = new THREE.DirectionalLight();
  moon.position.set(-7, 12, 4);
  hero.add(heroModel);
  for (const side of ['L', 'R']) {
    const ankle = new THREE.Bone();
    ankle.name = `J_Bip_${side}_Foot`;
    heroModel.add(ankle);
  }
  hero.position.set(0, heightAt(0, -62), -62);
  hero.updateMatrixWorld(true);
  const broken = new Set(), props = LAYOUT.breakables;
  const sync = createContactShadows(THREE, scene, heightAt, { hero, heroModel, heroBaseY: 0, moon, props, isBroken: i => broken.has(i) });
  const enemies = Array.from({ length: ENEMY_CAP.desktop }, () => ({ root: new THREE.Group() }));
  const peers = [1, 2].map(() => ({ root: new THREE.Group(), model: new THREE.Group() }));
  sync(enemies, peers, true);
  assert.equal(scene.children.length, 1);
  const { geometry, material } = scene.children[0];
  assert.equal(material.depthWrite, false);
  const full = geometry.drawRange.count;
  assert.ok(full <= geometry.index.count);
  const { position, mask } = geometry.attributes;
  const opacity = mask.getZ(0);
  const checkTerrain = () => {
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const v = geometry.index.getX(i);
      const offset = position.getY(v) - heightAt(position.getX(v), position.getZ(v));
      assert.ok(offset > 0.01 && offset < 0.09, 'contact stays close to the local floor');
    }
  };
  checkTerrain();
  broken.add(0);
  sync(enemies, peers, true);
  const pair = full - geometry.drawRange.count;
  assert.ok(pair > 0);
  assert.equal(full, (enemies.length + peers.length + props.length + 2) * pair);
  peers[0].root.visible = false;
  hero.position.y += 1.5;
  hero.updateMatrixWorld(true);
  sync(enemies, peers, false);
  assert.ok(mask.getZ(0) < opacity, 'airborne shadow fades');
  assert.equal(geometry.drawRange.count, full - 3 * pair, 'hide broken prop, stale teammate and airborne foot contacts');
  checkTerrain();
  broken.clear();
  sync(new Map(), null, false);
  assert.equal(geometry.drawRange.count, (props.length + 1) * pair, 'restore props and retire old actors on reset');
  assert.equal(geometry.attributes.position, position);
  assert.equal(scene.children.length, 1);
});
