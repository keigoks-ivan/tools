import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Solid, SURFACES } from '../zero/kit.js';
import { buildMap, SHORE } from '../lastline/map.js';
import * as S from '../lastline/script.js';
import { customsClueForEscort, customsConvoyConfig } from '../lastline/convoy-plan.mjs';
import { drydockBreakoutConfig } from '../lastline/drydock-breakout.mjs';
import { Pilot } from '../zero/player.js';

function harbor() {
  const scene = new THREE.Scene(), solid = new Solid();
  const mats = Object.fromEntries(SURFACES.map(k => [k, new THREE.MeshStandardMaterial({ vertexColors: true })]));
  const placer = { add: () => ({ hide() {} }) };
  const map = buildMap(scene, mats, solid, placer, { rockN: null });
  return { scene, solid, map };
}
const enemies = E => [...E.enemies, ...(E.pressure?.list||[]), ...(E.stealth?.reinforce || []), ...(E.hold?.waves.flat() || [])];
test('港區獨立地圖：所有章節入口、任務導引、敵人和互動都不在實體牆內', () => {
  const { solid, map } = harbor();
  const clear = (x, y, z, name) => {
    const p = new THREE.Vector3(x, y, z), original = p.clone();
    solid.pushOut(p, .35, y, y + 1.7, .45);
    assert(p.distanceTo(original) < .01, name + ' 被實體結構擋住');
  };
  for (const C of S.CHAPTERS.filter(c => !c.mech)) {
    const start = map.marks[C.start];
    clear(...start.toArray(), C.name);
    // 街樹是無碰撞的實例，仍可能包住第一人稱鏡頭。
    const matrix = new THREE.Matrix4(), trunk = new THREE.Vector3();
    for (const mesh of map.autumn.meshes.filter(m => m.isInstancedMesh)) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      trunk.setFromMatrixPosition(matrix);
      assert(Math.hypot(trunk.x - start.x, trunk.z - start.z) > .75, C.name + ' 出生點被樹幹遮住');
    }
  }
  for (const E of S.ENCOUNTERS) {
    clear(E.guide[0], E.guide[2] || 0, E.guide[1], E.id + ' 導引');
    assert(E.after || E.trigger(new THREE.Vector3(E.guide[0], E.guide[2] || 0, E.guide[1])), E.id + ' 指示可觸發');
    for (const e of enemies(E)) clear(e.x, e.y || 0, e.z, E.id + ' ' + e.type);
    for (const p of E.pickups || []) { assert(map.items[p.id]); clear(...map.items[p.id].p.toArray(), p.id); }
    for (const id of E.targets || []) assert(map.targets[id]?.h, id + ' 缺少目標模型');
    if (E.pickup) assert(map.marks[E.pickup.at]);
    for(const p of E.operation?.points||[])clear(p[0],p.y||0,p[1],E.id+' 操作點');
    const route=E.operation?.route||[];
    for(let i=1;i<route.length;i++)for(let t=0;t<=1;t+=.02){const a=route[i-1],b=route[i];clear(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t,E.id+' 護送路線');}
  }
});
test('修船棚南門可通過蒼焰，突圍路線、作業點、敵人與檢查點皆在港內淨空', () => {
  const { map, solid } = harbor();
  const config = drydockBreakoutConfig(S.MECH_CONFIGS[4]);
  const clear = (x, z, r, y0, y1, name) => {
    const wall = solid.list.find(b => !b.dead && !b.noMove && b.y0 < y1 && b.y1 > y0
      && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1);
    assert(!wall, `${name} ${x},${z} 被實體結構擋住 ${JSON.stringify(wall)}`);
  };
  for (let z = config.start.z; z >= 45; z--) clear(40, z, 7, .4, 19, '蒼焰外型通過南門');
  const glass = map.b.B.portGlass.mesh.geometry.attributes.position.array;
  for (let i = 0; i < glass.length; i += 3) {
    const x = glass[i], y = glass[i + 1], z = glass[i + 2];
    assert(x <= 30 || x >= 50 || y >= 22 || Math.abs(z - 52) > .1, '工業窗遮住棚門');
  }
  const opening = solid.list.find(b => b.x0 === 30 && b.x1 === 50 && b.z0 === 52 && b.y0 === 22);
  assert(opening, '南門需要 20 公尺寬、22 公尺高的開口');
  const W0 = config.waves[0];
  assert(W0.go[1] + W0.go[2] < opening.z0, '須離開修船棚才進入第一場戰鬥');
  const route = [[config.start.x, config.start.z], ...config.waves.map(w => w.go), S.MECH_CONFIGS[4].route[0]];
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1], [nx, nz] = route[i], steps = Math.ceil(Math.hypot(nx - x, nz - z));
    for (let t = 0; t <= steps; t++) clear(x + (nx - x) * t / steps, z + (nz - z) * t / steps, 4, .4, 3.35, '突圍路線');
  }
  for (const W of config.waves) {
    assert(Math.hypot(W.cp[0] - W.go[0], W.cp[1] - W.go[1]) < W.go[2], `${W.title} 檢查點應能重新進戰`);
    clear(W.cp[0], W.cp[1], 4, .4, 3.35, W.title + ' 檢查點');
    for (const point of W.operation.points) clear(point[0], point[1], 4, (point.altitude ?? 0) + .4, (point.altitude ?? 0) + 3.35, point.label);
    for (const [kind, x, z, y = 0] of W.list) {
      assert(x < SHORE - 4, `${W.title} ${kind} 應在岸線內`);
      clear(x, z, 4, y + .4, y + 3.35, `${W.title} ${kind}`);
    }
  }
});
test('車隊整條路線和後車延伸留有至少 12 公尺寬，敵機降落區不在屋內或海上', () => {
  const { solid } = harbor();
  const base = S.MECH_CONFIGS[4];
  const alternatives = ['shift-log', 'fax-copy'].map(clue => customsConvoyConfig(base, clue));
  for (const C of [...Object.values(S.MECH_CONFIGS), ...alternatives]) {
    for (let j = 1; j < C.route.length; j++) {
      const a = C.route[j - 1], b = C.route[j], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = j === 1 ? -20 : 0; t <= d + (C.final && j === C.route.length - 1 ? 85 : 0); t += 2) {
        const x = a[0] + (b[0] - a[0]) * t / d, z = a[1] + (b[1] - a[1]) * t / d;
        assert(x < SHORE - 6, '車隊開到海上');
        for (const box of solid.list) if (!box.noMove && box.y1 > .5 && box.y0 < 5)
          assert(x < box.x0 - 6 || x > box.x1 + 6 || z < box.z0 - 6 || z > box.z1 + 6, `第 ${C.chapter} 章車隊 ${x},${z} 被結構擋住 ${JSON.stringify(box)}`);
      }
    }
    for (const W of C.waves) for (const [kind, x, z] of [...W.list, ...(W.reinforce || [])]) if (kind !== 'heli') {
      assert(x < SHORE - 4);
      for (const box of solid.list) if (!box.noMove && box.y1 > 3.35)
        assert(x < box.x0 - 3 || x > box.x1 + 3 || z < box.z0 - 3 || z > box.z1 + 3, kind + ' ' + x + ',' + z + ' 降落在結構內 ' + JSON.stringify(box));
    }
  }
  for (const C of alternatives) {
    const W = C.waves[2], candidates = [W.cp, ...W.operation.points];
    assert.deepEqual(C.route[2], W.go.slice(0, 2));
    for (const [x, z] of candidates) {
      assert(Math.hypot(x - W.go[0], z - W.go[1]) < W.go[2]);
      for (const box of solid.list) if (!box.noMove && box.y1 > .5 && box.y0 < 5)
        assert(x < box.x0 - 6 || x > box.x1 + 6 || z < box.z0 - 6 || z > box.z1 + 6, `${W.title} 操作或重試點被結構擋住`);
    }
  }
});
test('海關線索只修改第 4 章對應的轉運段，讀檔使用存下的道路', () => {
  const base = S.MECH_CONFIGS[4];
  const log = customsConvoyConfig(base, 'shift-log'), fax = customsConvoyConfig(base, 'fax-copy');
  assert.equal(customsConvoyConfig(base, null), base);
  assert.equal(customsConvoyConfig(S.MECH_CONFIGS[5], 'shift-log'), S.MECH_CONFIGS[5]);
  assert.deepEqual(log.route, [[192, -120], [360, -120], [600, -120], [600, 120]]);
  assert.equal(fax.route, base.route);
  assert.equal(fax.waves[2].operation.convoyRepair, 25);
  assert.equal(base.waves[2].operation.convoyRepair, undefined);
  for (const plan of [log, fax]) {
    assert.equal(plan.waves.length, base.waves.length);
    assert.equal(plan.choiceAt, base.choiceAt);
    assert.equal(plan.waves[0], base.waves[0]);
    assert.equal(plan.waves[1], base.waves[1]);
    assert.equal(plan.waves[3], base.waves[3]);
  }
  const operations = { customsClue: 'shift-log' };
  assert.equal(customsClueForEscort(operations, null), 'shift-log');
  assert.equal(customsClueForEscort(operations, { chapter: 4, wave: 2 }), null);
  assert.equal(customsClueForEscort(operations, { chapter: 4, customsClue: 'fax-copy' }), 'fax-copy');
  assert.equal(customsClueForEscort({ customsClue: 'fake' }, null), null);
});
test('登機引導的兩段樓梯與胸前平台有連續承重面；街區含汽車低於 15 萬三角形', () => {
  const { scene, solid, map } = harbor();
  for (let i = 1; i < S.HATCH_ROUTE.length; i++) {
    const a = S.HATCH_ROUTE[i - 1], b = S.HATCH_ROUTE[i];
    for (let t = 0; t <= 1; t += .02) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t;
      assert(Math.abs(solid.floorAt(x, z, y + .15) - y) < .17, `維修架懸空 ${x},${z}`);
    }
  }
  const pilot = new Pilot(solid); pilot.reset(new THREE.Vector3(4, 0, 60), 0);
  for (const [x, z, y = 0] of S.HATCH_ROUTE.slice(1)) {
    let n = 0;
    while (Math.hypot(pilot.pos.x - x, pilot.pos.z - z) > .16 && n++ < 1600) {
      pilot.yaw = Math.atan2(x - pilot.pos.x, z - pilot.pos.z);
      pilot.update(1 / 60, { mx: 0, my: 1, lookX: 0, lookY: 0 });
    }
    assert(n < 1600 && Math.abs(pilot.pos.y - y) < .2, '登機路被牆或階梯阻擋');
  }
  assert(map.baseTriangles < 150000, `原港區含汽車 ${map.baseTriangles} 三角形`);
  assert(map.kitano.triangles < 52000, `北野街區 ${map.kitano.triangles} 三角形`);
  assert(map.meshes.length <= 15 && map.totalMeshes <= 20);
  scene.traverse(o => {
    assert(!o.isLight || o.name === '探照燈', '地圖不另外增加光源');
    if (!o.isMesh) return;
    for (const a of Object.values(o.geometry.attributes)) assert([...a.array].every(Number.isFinite), '幾何含無效座標');
    if (o.geometry.attributes.color) assert([...o.geometry.attributes.color.array].every(v => v >= 0), '高柱與斜樑不能出現負值頂點顏色');
  });
});
