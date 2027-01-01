// 第四章的敵人：追上來的武裝車、載著重裝機的拖車、巨型地效船「黑鯨」。座標都以車隊正中央的橋面為原點。
import * as THREE from 'three';
import { kit, C } from './part-kit.mjs';
import { Prey } from './prey.mjs';
import { Whale, whaleGeo } from './whale-model.mjs';
import { X0, DECK, SEA, HALF, PACE, WHALE } from './dash-plan.mjs';

export { Prey, Whale, whaleGeo };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rr = (a, b) => a + Math.random() * (b - a), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = THREE.MathUtils.smoothstep;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = V(), _s = V(1, 1, 1), _a = V(), _b = V(), none = new THREE.Matrix4().makeScale(0, 0, 0);

// ---- 武裝車：六輪、斜裝甲、雙管機砲
function carGeo() {
  const b = kit(), a = [.105, .12, .13], d = C.dark;
  b.box(0, 1.35, 0, 3.5, 1.0, 8.4, a); b.box(0, 2.15, .4, 3.1, .8, 6.2, a, 0, 0, 0); b.box(0, 2.0, -3.4, 3.1, .5, 2.6, a, .42); b.box(0, 1.1, -4.3, 3.6, .5, .5, C.steel); b.box(0, 2.28, -2.86, 2.7, .42, .12, [.02, .05, .07], .5); b.box(0, 1.9, 4.25, 2.8, 1.1, .2, C.steel);
  for (const s of [-1, 1]) { for (const z of [-2.7, 0, 2.7]) { b.tube(s * 1.72, .72, z, .72, .72, .6, d, 'x', 14); b.tube(s * 2.03, .72, z, .34, .34, .05, C.steel, 'x', 10); } b.box(s * 1.78, 1.6, 0, .1, .28, 7.6, C.red); b.box(s * 1.2, 1.55, -4.32, .6, .24, .14, C.lampWhite); b.box(s * 1.3, 1.6, 4.36, .5, .22, .08, C.lampRed); b.box(s * 1.2, 2.72, 1.8, .5, .4, 1.8, C.steel); }
  const t = kit(); t.tube(0, .1, 0, .95, 1.1, .4, C.steel, 'y', 12); t.box(0, .62, .1, 1.7, .8, 2.1, a); t.box(0, .72, -1.02, 1.3, .5, .4, C.steel); for (const s of [-1, 1]) { t.tube(s * .34, .68, -2.5, .09, .1, 3, C.steel, 'z', 8); t.tube(s * .34, .68, -3.95, .15, .15, .4, d, 'z', 8); } t.box(.6, 1.2, .5, .3, .4, .4, d); t.box(.6, 1.2, .28, .2, .22, .04, C.lampRed);
  return [b.build(), t.build()];
}
// ---- 平板拖車：載得動一台重裝機
function haulerGeo() {
  const b = kit(), a = [.2, .22, .2]; b.box(0, 1.5, 0, 5.0, .7, 17, a); b.box(0, 1.9, 0, 4.7, .12, 16.4, C.steel); b.box(0, 1.9, 8.2, 5, .2, .5, C.amber); b.box(0, 1.9, -8.2, 5, .2, .5, C.amber); b.box(0, 2.6, -11.6, 4.4, 3.4, 4.4, a); b.box(0, 3.4, -13.86, 3.8, 1.3, .16, [.02, .05, .07]); b.box(0, 1.2, -14, 4.6, .8, .5, C.steel); b.box(0, 1.2, -9.4, 2, .8, 5, C.dark);
  for (const s of [-1, 1]) { for (const z of [-12.6, -10, -6, -4.2, 3, 4.8, 6.6]) b.tube(s * 2.05, .8, z, .8, .8, .9, C.dark, 'x', 12); b.box(s * 2.56, 1.5, 0, .1, .3, 16, C.red); for (let z = -7; z < 8; z += 2.8) b.box(s * 2.58, 1.2, z, .08, .14, .4, C.lampWarm); b.box(s * 1.9, 1.3, 8.6, .7, .3, .1, C.lampRed); b.tube(s * 2, 4.4, -9.3, .16, .16, 3.4, C.steel, 'y', 8); } return b.build();
}

export class Convoy {   // 會把五輛醫療車、武裝車、拖車一起畫
  constructor(set, truckMeshes, n) {
    this.set = set; const root = set.root, inst = (g, m, k, name) => { const im = new THREE.InstancedMesh(g, m, k); im.name = name; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; for (let i = 0; i < k; i++) im.setMatrixAt(i, none); root.add(im); return im; };
    this.trucks = truckMeshes.map((o, i) => inst(o.geometry, o.material, n, '撤離車隊・' + i)); const [a, b] = carGeo(); this.car = inst(a, set.mat, 8, '武裝車'); this.gun = inst(b, set.mat, 8, '武裝車・砲塔'); this.haul = inst(haulerGeo(), set.mat, 9, '拖車');
    const g = kit(); g.tube(0, .15, 0, .8, .9, .3, C.steel, 'y', 12); g.box(0, .9, .2, .5, 1.3, .6, C.steel); g.box(0, 1.5, -.4, .7, .6, 1.8, C.dark); for (const s of [-1, 1]) g.tube(s * .16, 1.55, -2, .08, .08, 2.4, C.steel, 'z', 8); g.box(-.5, 1.5, .1, .5, .7, .7, [.2, .22, .2]); this.top = inst(g.build(), set.mat, 1, '車頂機槍');
  }
}

export { smooth, clamp, rr, damp, _a, _b, _m, _q, _e, _p, _s, none, X0, DECK, SEA, HALF, PACE };
