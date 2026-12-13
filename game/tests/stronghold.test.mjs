import assert from 'node:assert/strict';
import test from 'node:test';
import { StrongholdDirector, STRONGHOLD_LAYOUT } from '../3d-next/stronghold.js';
import { ENEMY_CAP, PX_PER_M, toPx } from '../3d-next/march.js';
import { HEROES } from '../3d-next/heroes.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const obstacles = STRONGHOLD_LAYOUT.obstacles.map(o => ({ ...toPx(o.x, o.z), r: (o.radius + .8) * PX_PER_M }));

function steer(hero, target) {
  let dx = target.x - hero.x, dy = target.y - hero.y;
  const d = Math.hypot(dx, dy);
  if (d < 18) return {};
  for (const o of obstacles) {
    const x = o.x - hero.x, y = o.y - hero.y;
    const along = (x * dx + y * dy) / d, side = (x * dy - y * dx) / d;
    if (along > 0 && along < Math.min(o.r + 130, d) && Math.abs(side) < o.r) {
      const angle = Math.atan2(y, x) + Math.sign(side || 1) * Math.asin(Math.min(1, o.r / Math.hypot(x, y)));
      dx = Math.cos(angle); dy = Math.sin(angle);
      break;
    }
  }
  // Compensate for Arena's different speeds on the two axes.
  dx /= 295; dy /= 235;
  const len = Math.hypot(dx, dy);
  return { x: dx / len, y: dy / len };
}

test('a full assault can recover a lost camp and clear the keep using normal controls', () => {
  for (const mobile of [true, false]) {
    const level = new StrongholdDirector({ heroProfile: HEROES.violet, mobile });
    const h = level.arena.hero;
    let westLost = false, relief = false, finished = false;
    while (level.time < 140 && level.state === 'play') {
      const target = level.arena.enemies.slice().sort((a, b) => distance(h, a) - distance(h, b))[0];
      const goal = level.hud().goal;
      let input = steer(h, target && distance(h, target) < 390 ? target : goal.center);
      if (target && distance(h, target) < 154) {
        const d = distance(h, target) || 1;
        input = { x: (target.x - h.x) / d, y: (target.y - h.y) / d };
        if (h.action === 'idle' || h.action === 'run') input[h.energy >= 100 ? 'special' : 'heavy'] = true;
      }
      level.update(1 / 30, input);
      assert.ok(level.alive() <= (mobile ? ENEMY_CAP.mobile : ENEMY_CAP.desktop));
      const [home, west] = level.sites;
      westLost ||= west.captured && west.owner === 'foe';
      relief ||= goal === home;
      for (const event of level.drainEvents()) if (event.type === 'win') finished = true;
    }
    assert.equal(level.state, 'clear');
    assert.equal(level.arena.state, 'win');
    assert.ok(westLost && relief && finished);
    assert.ok(level.sites.every(s => s.owner === 'ally'));
    assert.ok([...level.commanders.values()].every(unit => unit.hp === 0));
    assert.ok(level.result.rank && level.result.maxCombo > 0 && level.result.kills > 0);
    assert.doesNotThrow(() => JSON.stringify(level.arena.snapshot()));
  }
});

test('unguarded headquarters can fall even if the hero survives, and retry restores the garrison', () => {
  const level = new StrongholdDirector({ heroProfile: HEROES.azure });
  for (let i = 0; i < 1100; i++) level.update(.05, { x: i < 130 ? 1 : 0 });
  assert.equal(level.sites[0].owner, 'foe');
  assert.ok(level.arena.hero.hp > 0);
  assert.equal(level.arena.state, 'dead');
  assert.equal(level.state, 'failed');
  level.reset();
  assert.equal(level.arena.hero.hp, HEROES.azure.maxHp);
  assert.equal(level.state, 'play');
  assert.equal(level.result, null);
  assert.equal(level.time, 0);
  assert.deepEqual(level.sites.map(s => s.owner), ['ally', 'foe', 'foe', 'foe']);
  assert.equal(level.commanders.size, 3);
  assert.ok(level.allies.every(a => a.hp === a.maxHp));
});

test('contested flags freeze, commanders and missing camps gate occupation, and obstacles deflect movement', () => {
  const level = new StrongholdDirector();
  const [, west, east, keep] = level.sites;
  const hero = level.arena.hero;
  Object.assign(hero, west.center);
  level.update(.05);
  assert.ok(west.contested);
  assert.equal(west.progress, 0);
  assert.ok(level.locked(west));
  for (const unit of level.commanders.values()) unit.hp = 0;
  assert.equal(level.locked(west), false);
  assert.equal(level.locked(keep), true);
  west.owner = east.owner = 'ally';
  assert.equal(level.locked(keep), false);
  const rock = obstacles[0];
  hero.x = rock.x; hero.y = rock.y;
  level.update(.05);
  assert.ok(distance(hero, rock) >= rock.r - PX_PER_M * .41);
});

test('allied fighters resolve their own attacks without crediting hero kills, energy or combo', () => {
  const level = new StrongholdDirector();
  for (let i = 0; i < 500; i++) {
    level.update(.05);
    if (i % 12 === 0) assert.doesNotThrow(() => JSON.stringify(level.arena.snapshot()));
  }
  assert.ok(level.allyKills > 0);
  assert.equal(level.arena.kills, 0);
  assert.equal(level.arena.hero.energy, 0);
  assert.equal(level.maxCombo, 0);
});
