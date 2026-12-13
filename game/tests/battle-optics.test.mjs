import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { createBattleOptics } from '../3d-next/battle-optics.js';
import { heightAt, LAYOUT } from '../3d-next/march.js';

function setup() {
  const frames = [], targets = [];
  const renderer = {
    shadowMap: {}, domElement: { width: 1280, height: 720 }, info: { autoReset: true }, autoClear: true,
    setRenderTarget(t) { this.target = t; },
    copyFramebufferToTexture(t) { frames.push(t); },
    render() { targets.push(this.target); },
  };
  const scene = new T.Scene(), hero = new T.Group(), moon = new T.DirectionalLight();
  moon.position.set(-11, 12, 2);
  const optics = createBattleOptics(T, renderer, scene, moon, hero, heightAt, LAYOUT);
  return { renderer, hero, moon, optics, scene, frames, targets };
}

test('animated shadows follow the player on stairs, skip outlines and support new loadouts', () => {
  const { hero, moon, scene, optics } = setup();
  const enemy = new T.Group(), body = new T.SkinnedMesh(), shell = new T.SkinnedMesh();
  shell.material.side = T.BackSide;
  enemy.add(body, shell);
  const foes = new Map([[1, { root: enemy }]]);
  const light = moon.position.clone().normalize();
  hero.position.set(-2, 8, -62);
  optics.enable(true);
  optics.follow(foes);
  assert.ok(moon.target.position.distanceTo(new T.Vector3(-2, heightAt(-2, -62), -62)) < .03);
  assert.ok(light.distanceTo(moon.position.clone().sub(moon.target.position).normalize()) < 1e-6);
  assert.equal(body.castShadow, true);
  assert.equal(shell.castShadow, false);
  const cloak = new T.Mesh(new T.PlaneGeometry(1, 1, 11, 16));
  hero.add(cloak);
  optics.refreshHero();
  optics.follow(foes);
  assert.equal(cloak.castShadow, true);
  const floor = scene.getObjectByName('campaign-cast-shadows');
  const p = floor.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const gap = p.getY(i) - heightAt(p.getX(i), p.getZ(i));
    assert.ok(gap > .01 && gap < .09);
  }
  assert.equal(floor.material.depthWrite, false);
  optics.dispose();
  assert.equal(scene.children.length, 0);
});

test('quality switch skips every extra pass, reuses glow buffers and handles rotation', () => {
  const { renderer, optics, frames, targets } = setup();
  optics.enable(false);
  optics.render();
  assert.equal(renderer.shadowMap.enabled, false);
  assert.equal(frames.length, 0);
  optics.enable(true);
  optics.render();
  optics.render();
  assert.equal(frames[0], frames[1]);
  assert.deepEqual(targets.slice(0,3).map(t => t?.width), [320,107,undefined]);
  assert.equal(targets[0], targets[3]);
  let released = false;
  frames[0].addEventListener('dispose', () => { released = true; });
  Object.assign(renderer.domElement, { width: 721, height: 1279 });
  optics.render();
  assert.ok(released);
  assert.equal(frames.at(-1).image.height, 1279);
  assert.equal(renderer.target, null);
  assert.ok(renderer.autoClear && renderer.info.autoReset);
  optics.enable(false);
  optics.render();
  assert.equal(targets.length, 9);
  optics.dispose();
});
