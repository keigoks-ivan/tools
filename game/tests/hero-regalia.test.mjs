import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { dressHero } from '../3d-next/hero-regalia.js';
import { HEROES } from '../3d-next/heroes.js';

test('each hero wears independent fitted panels on both legs, shoulders and forearms', () => {
  for (const id of Object.keys(HEROES)) {
    const panels = new Map();
    function add(bone, geometry) {
      const points = geometry.attributes.position;
      assert.ok(points.array.every(Number.isFinite));
      assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
      if (geometry.type === 'PlaneGeometry') {
        const sign = bone.includes('_L_') ? 1 : bone.includes('_R_') ? -1 : 0;
        if (sign) for (let i = 0; i < points.count; i++) {
          assert.ok(sign * points.getX(i) > 0, id + ' ' + bone + ' crosses the body midline');
        }
        panels.set(bone, (panels.get(bone) || 0) + 1);
      }
      geometry.dispose();
    }
    dressHero(T, id, {
      add, line() {},
      yoke: (angle, t, h) => [Math.sin(angle) * t, h - t, Math.cos(angle) * t],
    });
    for (const limb of ['L', 'R']) {
      assert.equal(panels.get('J_Bip_' + limb + '_UpperLeg'), 3);
      assert.equal(panels.get('J_Bip_' + limb + '_LowerArm'), 1);
      assert.ok(panels.get('J_Bip_' + limb + '_UpperArm') > 0);
    }
  }
});
