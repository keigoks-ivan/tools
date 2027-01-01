// 破壞：所有道具都打得爛（木箱碎裂、紙箱塌、油桶爆炸會連鎖、車子起火再爆炸、護欄碎成塊、沙包一袋一袋被打掉）
//   碎片有簡單物理（重力、彈跳、翻滾、落地停住）；牆被打會噴碎屑、爆炸會噴大塊
import * as THREE from 'three';
import * as PR from './props.js';
import { surfaceGeometry } from './kit.js';

const rr = (a, b) => a + Math.random() * (b - a);
// 撕裂的薄片：不規則外形、凹折、有厚度，鐵皮、紙板、塑膠共用這個做法
function scrap(seed, w, d, bend, thick = 0.006) {
  const h = (i) => { const v = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v); };
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) { const a = (i + h(i) * 0.55) / n * Math.PI * 2, r = 0.55 + h(i + 20) * 0.5; pts.push([Math.cos(a) * r * w / 2, Math.sin(a) * r * d / 2]); }
  const y = (x, z) => bend * (Math.abs(x + z * 0.4) / w) + bend * 0.5 * Math.sin(z / d * 5 + seed), p = [];
  const P = (q, s) => [q[0], y(q[0], q[1]) + s * thick, q[1]];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], c = [0, 0];
    p.push(...P(c, 1), ...P(b, 1), ...P(a, 1), ...P(c, -1), ...P(a, -1), ...P(b, -1), ...P(a, 1), ...P(b, 1), ...P(b, -1), ...P(a, 1), ...P(b, -1), ...P(a, -1));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

// 模型 → 耐久與破法
export const BRK = {
  wooden_military_crate: { hp: 120, kind: 'wood' }, old_military_crate: { hp: 160, kind: 'wood' },
  cardboard_box_01: { hp: 15, kind: 'card' }, plastic_crate_02: { hp: 25, kind: 'plastic' }, trashbag: { hp: 10, kind: 'card' },
  Barrel_01: { hp: 45, kind: 'boom' }, barrel_03: { hp: 140, kind: 'metal' }, propane_tank: { hp: 30, kind: 'boom', small: true },
  metal_jerrycan_green: { hp: 20, kind: 'boom', small: true }, portable_generator: { hp: 160, kind: 'boom' },
  metal_trash_can: { hp: 260, kind: 'metal' }, tool_cart: { hp: 200, kind: 'metal' }, hand_truck: { hp: 90, kind: 'metal' },
  utility_box_02: { hp: 150, kind: 'metal' }, exterior_aircon_unit: { hp: 80, kind: 'metal' }, security_light: { hp: 15, kind: 'glass' },
  mounted_fluorescent_lights: { hp: 10, kind: 'glass' }, metal_office_desk: { hp: 180, kind: 'metal' }, sofa_03: { hp: 140, kind: 'card' },
  steel_frame_shelves_01: { hp: 220, kind: 'metal' }, old_tyre: { hp: 60, kind: 'card' },
  concrete_road_barrier_02: { hp: 480, kind: 'concrete' }, covered_car: { hp: 650, kind: 'car' },
  cement_bag: { hp: 35, kind: 'bag' },
  rack_store: { hp: 170, kind: 'rack' }, rack_tools: { hp: 170, kind: 'rack' }, rack_food: { hp: 170, kind: 'rack' },
  vending: { hp: 260, kind: 'vend' }, machine: { hp: 900, kind: 'machine' }, burnt_car: { hp: 900, kind: 'husk' },
};

class Debris {
  constructor(scene, max = 320) {
    this.max = max; this.list = [];
    const mk = (color, rough, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    this.mats = { concrete: mk(0x57534d, 0.97), wood: mk(0x6e5536, 0.85), metal: mk(0x4c4f52, 0.5, 0.85), card: mk(0x6f5b40, 0.95), plastic: mk(0x34424e, 0.6), dark: mk(0x201e1c, 0.9), brick: mk(0x7c4634, 0.95), glass: mk(0x83a4a8, 0.16, 0.25) };
    this.geo = { chunk: PR.chunk(0).clone().scale(0.5, 0.5, 0.5), plank: new THREE.BoxGeometry(0.06, 0.02, 0.4), metal: scrap(1, 0.17, 0.12, 0.05), card: scrap(2, 0.2, 0.17, 0.03, 0.009), plastic: scrap(3, 0.1, 0.08, 0.03), shard: new THREE.TetrahedronGeometry(0.06) };
    this.im = {};
    for (const [k, m] of Object.entries(this.mats)) {
      const g = k === 'glass' ? this.geo.shard : k === 'wood' ? this.geo.plank : k === 'metal' || k === 'plastic' || k === 'card' ? this.geo[k] : this.geo.chunk;
      const im = new THREE.InstancedMesh(g, m, max); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      im.userData.noAO = true;
      scene.add(im); this.im[k] = im;
    }
  }
  spawn(p, v, mat, s = 1, life = 10) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ p: p.clone(), v: v.clone(), r: new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6)), w: new THREE.Vector3(rr(-9, 9), rr(-9, 9), rr(-9, 9)), mat, s, t: 0, life, rest: false });
  }
  // eye＝鏡頭位置：快貼到臉上的碎片縮小，不會一大塊蓋住畫面
  update(dt, solid, eye) {
    const cnt = {};
    for (const k in this.im) cnt[k] = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i]; d.t += dt;
      if (d.t > d.life) { this.list.splice(i, 1); continue; }
      if (!d.rest) {
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt);
        d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
        const fl = solid.floorAt(d.p.x, d.p.z, d.p.y + 0.3) + 0.03 * d.s;
        if (d.p.y < fl) {
          d.p.y = fl;
          if (Math.abs(d.v.y) < 1.2) { d.v.set(0, 0, 0); d.rest = true; d.r.x = Math.round(d.r.x / Math.PI) * Math.PI; d.r.z = Math.round(d.r.z / Math.PI) * Math.PI; }
          else { d.v.y = -d.v.y * 0.3; d.v.x *= 0.55; d.v.z *= 0.55; d.w.multiplyScalar(0.5); }
        }
      }
      const k = d.mat, im = this.im[k]; if (!im) continue;
      const fade = d.t > d.life - 1 ? (d.life - d.t) : 1;
      _q.setFromEuler(d.r); _s.setScalar(d.s * fade * (eye ? THREE.MathUtils.clamp((d.p.distanceTo(eye) - .5) / 2.2, 0, 1) : 1));
      im.setMatrixAt(cnt[k]++, _m.compose(d.p, _q, _s));
    }
    for (const k in this.im) { this.im[k].count = cnt[k]; this.im[k].instanceMatrix.needsUpdate = true; }
  }
  clear() { this.list.length = 0; }
}

export class Destruct {
  constructor(G) {
    this.G = G; this.objs = []; this.burning = []; this.queue = [];
    this.debris = new Debris(G.scene);
    this.wrecks = []; this.surfaces = []; this.surfaceBatches = new Map(); this.breaches = 0;
  }
  // Placer.add 之後呼叫：登記一個可破壞的道具（handle＝Placer 回傳的實例把手）
  register(name, handle, box) {
    const B = BRK[name]; if (!B || !handle) return null;
    const o = { name, kind: B.kind, hp: B.hp, hp0: B.hp, small: B.small, handle, box, alive: true, pos: new THREE.Vector3().setFromMatrixPosition(handle.mat) };
    if (box) box.obj = o;
    this.objs.push(o);
    return o;
  }
  // 牆皮與玻璃共用原本的合併網格，不為每扇窗增加 draw call。
  surface(s) {
    const b = s.bounds, o = { kind: 'surface', surface: s, hp: s.kind === 'glass' ? 8 : 130, alive: true,
      pos: new THREE.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), box: s.box, boxes: s.box ? [s.box] : [], parts: [{ ...b, options: s.options }] };
    if (s.box) s.box.obj = o;
    this.surfaces.push(o); this.objs.push(o); return o;
  }
  _surfaceHit(o, dmg, p, dir) {
    o.hp -= dmg;
    if (o.surface.kind === 'glass') {
      if (o.hp > 0) return;
      o.alive = false; o.surface.hide(); this._unbox(o);
      const b = o.surface.bounds;
      for (let i = 0; i < 22; i++) this.debris.spawn(new THREE.Vector3(rr(b.x0, b.x1), rr(b.y0, b.y1), rr(b.z0, b.z1)), new THREE.Vector3(rr(-1, 1), rr(0.4, 2.5), rr(-1, 1)).addScaledVector(dir, rr(1.5, 4)), 'glass', rr(0.5, 1.7), rr(3, 6));
      this.G.audio.hit && this.G.audio.hit(p, 'glass'); return;
    }
    this.wall(p, dir.clone().negate(), o.surface.bounds.mat, dmg);
    if (this.blasting && !this.big) return;
    if ((dmg < 90 && o.hp > 0) || this.breaches >= (this.big ? 30 : 16)) return;
    o.hp = 130; this.breaches++;
    const bounds = o.surface.bounds, axis = bounds.x1 - bounds.x0 > bounds.z1 - bounds.z0 ? 'x' : 'z';
    const normal = axis === 'x' ? 'z' : 'x', mid = (bounds[normal + '0'] + bounds[normal + '1']) / 2;
    // 子彈打穿一格；爆炸（this.big）轟開一大片，留下牆腳
    const big = this.big, half = big ? big.half : .54, lo = p[axis] - half, hi = p[axis] + half, bottom = big ? big.base : Math.max(0.12, p.y - 0.5), top = big ? big.base + big.tall : p.y + 0.5;
    let n0 = 1e9, n1 = -1e9, y9 = -1e9, y8 = 1e9, a9 = -1e9, a8 = 1e9;
    const materials = new Set();
    // 同時切穿外牆與內側粉刷，碰撞也切成剩下的四段。
    for (const s of this.surfaces) {
      const b = s.surface.bounds;
      if (s.surface.kind !== 'wall' || Math.abs((b[normal + '0'] + b[normal + '1']) / 2 - mid) > 0.4) continue;
      if (b[axis + '1'] <= lo || b[axis + '0'] >= hi || b.y1 <= bottom || b.y0 >= top) continue;
      const pieces = [];
      for (const q of s.parts) {
        const a = Math.max(lo, q[axis + '0']), z = Math.min(hi, q[axis + '1']), y0 = Math.max(bottom, q.y0), y1 = Math.min(top, q.y1);
        if (a >= z || y0 >= y1) { pieces.push(q); continue; }
        const put = (a0, a1, v0, v1) => { if (a1 - a0 > 0.015 && v1 - v0 > 0.015) pieces.push({ ...q, [axis + '0']: a0, [axis + '1']: a1, y0: v0, y1: v1 }); };
        put(q[axis + '0'], a, q.y0, q.y1); put(z, q[axis + '1'], q.y0, q.y1);
        put(a, z, q.y0, y0); put(a, z, y1, q.y1);
        n0 = Math.min(n0, q[normal + '0']); n1 = Math.max(n1, q[normal + '1']); y8 = Math.min(y8, y0); y9 = Math.max(y9, y1); a8 = Math.min(a8, a); a9 = Math.max(a9, z);
        // 大洞有鋼筋：看得穿、打得穿，人過不去
        if (big && !big.clear && s.box) this.G.solid.add({ [axis + '0']: a, [axis + '1']: z, [normal + '0']: q[normal + '0'], [normal + '1']: q[normal + '1'], y0, y1, noRay: true, noFloor: true, mat: 'metal' });
      }
      s.surface.hide(); s.changed = true; s.parts = pieces;
      for (const box of s.boxes) box.dead = true;
      s.boxes = s.box ? pieces.map((q) => this.G.solid.add({ ...q, obj: s })) : [];
      materials.add(s.surface.mat);
    }
    if (a9 > a8) this.collapse?.edge({ clear: big?.clear, axis, lo: a8, hi: a9, bottom: y8, top: y9, mid: (n0 + n1) / 2, thick: n1 - n0 - .01, mat: o.surface.mat });
    for (const mat of materials) {
      const list = this.surfaces.filter((s) => s.changed && s.surface.mat === mat);
      const g = surfaceGeometry(list.flatMap((s) => s.parts), list[0].surface.tile);
      let mesh = this.surfaceBatches.get(mat);
      if (!mesh) { mesh = new THREE.Mesh(g || new THREE.BufferGeometry(), mat); mesh.castShadow = mesh.receiveShadow = true; this.G.scene.add(mesh); this.surfaceBatches.set(mat, mesh); }
      else { mesh.geometry.dispose(); mesh.geometry = g || new THREE.BufferGeometry(); }
      mesh.visible = !!g;
    }
    this.G.fx.puff(p, [0.55, 0.53, 0.5], 0.8);
    for (let i = 0; i < 16; i++) this.debris.spawn(p, new THREE.Vector3(rr(-2, 2), rr(1, 4), rr(-2, 2)).addScaledVector(dir, 2), 'concrete', rr(0.2, 0.65), 8);
  }

  // 程式蓋的家具、設備、燈管（kit.js 的 furniture）：整件一起壞
  furniture(f) {
    const b = f.box, v = (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0), lamp = f.mat === 'lamp';
    const kind = lamp ? 'glass' : /wood|olive/.test(f.mat) ? 'wood' : /canvas|fabric/.test(f.mat) ? 'card' : /glass/.test(f.mat) ? 'glass' : 'metal';
    const o = { name: 'furniture', kind, hp: lamp ? 8 : Math.min(420, 90 + v * 130), handle: f, box: b, alive: true, pos: new THREE.Vector3((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2) };
    o.hp0 = o.hp; b.obj = o; this.objs.push(o); return o;
  }

  // 沙包牆：一整面牆共用一個碰撞盒，打到哪裡掉哪幾袋
  bagWall(box, bags) {
    const w = { kind: 'bagwall', box, bags: bags.map((h) => ({ h, alive: true, pos: new THREE.Vector3().setFromMatrixPosition(h.mat) })), alive: true, hp: 1e9 };
    box.obj = w; this.objs.push(w); return w;
  }

  // 子彈／光束打到東西
  hit(obj, dmg, p, dir, from = 'player') {
    const G = this.G;
    if (!obj || !obj.alive) return;
    if (obj.take) { obj.take(dmg, p, dir, from); return; }   // 會動的東西（車）自己算
    if (obj.kind === 'surface') { this._surfaceHit(obj, dmg, p, dir); return; }
    if (obj.kind === 'bagwall') {
      // 離命中點最近的 1～2 袋破掉
      let n = dmg > 80 ? 3 : dmg > 30 ? 2 : 1;
      const near = obj.bags.filter((b) => b.alive).sort((a, b) => a.pos.distanceToSquared(p) - b.pos.distanceToSquared(p));
      for (const b of near.slice(0, n)) if (b.pos.distanceTo(p) < 0.9) { b.alive = false; this._hide(b.h); this._sand(b.pos, dir); }
      const left = obj.bags.filter((b) => b.alive).length / obj.bags.length;
      if (left < 0.35) { obj.alive = false; this._unbox(obj); }
      else obj.box.y1 = Math.min(obj.box.y1, obj.box.y0 + (obj.box.y1 - obj.box.y0) * (0.4 + 0.6 * left));
      return;
    }
    obj.hp -= dmg;
    // 還沒破：小碎屑
    if (obj.kind === 'wood') for (let i = 0; i < 2; i++) this.debris.spawn(p, _v.copy(dir).multiplyScalar(-rr(1, 3)).add(new THREE.Vector3(rr(-1, 1), rr(1, 3), rr(-1, 1))), 'wood', 0.5, 5);
    if (obj.kind === 'concrete') for (let i = 0; i < 3; i++) this.debris.spawn(p, _v.copy(dir).multiplyScalar(-rr(1, 3)).add(new THREE.Vector3(rr(-1, 1), rr(1, 3), rr(-1, 1))), 'concrete', 0.18, 6);
    if (obj.kind === 'car' && obj.hp < obj.hp0 * 0.45 && !obj.fire) { obj.fire = true; this.burning.push({ o: obj, t: 0, p: obj.pos.clone().add(new THREE.Vector3(0, 1.1, 0)) }); G.audio.impact && G.audio.impact(obj.pos, 'beam'); }
    if (obj.hp <= 0) this.breakObj(obj, dir);
  }

  breakObj(o, dir = new THREE.Vector3(0, -1, 0)) {
    if (!o.alive) return;
    o.alive = false;
    const G = this.G, p = o.pos.clone(), up = new THREE.Vector3(0, 1, 0);
    this._hide(o.handle); this._unbox(o);
    // 有碰撞盒的照盒子大小撒，碎片才像是整件散掉
    const B = o.box, wx = B ? Math.min(1.4, (B.x1 - B.x0) * 0.45) : 0.4, wz = B ? Math.min(1.4, (B.z1 - B.z0) * 0.45) : 0.4, hy = B ? Math.max(0.3, Math.min(1.8, B.y1 - B.y0)) : 0.5;
    const burst = (mat, n, sp, s, y = 0.4) => { for (let i = 0; i < n; i++) this.debris.spawn(p.clone().add(new THREE.Vector3(rr(-wx, wx), Math.min(y, hy * 0.5) + rr(0, hy * 0.6), rr(-wz, wz))), new THREE.Vector3(rr(-1, 1), rr(0.5, 1.6), rr(-1, 1)).multiplyScalar(sp).addScaledVector(dir, 2), mat, s * rr(0.6, 1.3), rr(8, 14)); };
    switch (o.kind) {
      case 'wood': burst('wood', 16, 3, 1); G.fx.puff(p.clone().add(up), [0.45, 0.4, 0.33], 1); G.audio.debris && G.audio.debris(p); break;
      case 'card': burst('card', 10, 2, 0.9, 0.2); G.fx.puff(p.clone().add(up.clone().multiplyScalar(0.3)), [0.5, 0.45, 0.38], 0.7); break;
      case 'plastic': burst('plastic', 8, 2.5, 0.8, 0.1); break;
      case 'glass': G.fx.spray(p, dir.clone().negate(), 10, [2, 2.2, 2.4]); G.audio.hit && G.audio.hit(p, 'glass'); break;
      case 'metal': burst('metal', 10, 3, 1); G.fx.spray(p.clone().add(up.clone().multiplyScalar(0.5)), up, 14); G.audio.debris && G.audio.debris(p); break;
      case 'concrete': burst('concrete', 12, 2.5, 0.8, 0.3); G.fx.puff(p.clone().add(up.clone().multiplyScalar(0.5)), [0.55, 0.53, 0.5], 1.6); G.audio.debris && G.audio.debris(p);
        // 留下一小堆碎塊當矮掩體
        this.G.solid.add({ x0: p.x - 0.7, x1: p.x + 0.7, y0: 0, y1: 0.35, z0: p.z - 0.4, z1: p.z + 0.4, mat: 'concrete' }); break;
      case 'rack': burst('metal', 9, 1.6, 1.5); burst('card', 9, 1.8, 1.2); burst('plastic', 4, 1.8, 0.8); G.fx.puff(p.clone().add(up), [0.5, 0.47, 0.42], 0.9); G.audio.debris && G.audio.debris(p); break;
      case 'vend': burst('glass', 14, 2.4, 1.2); burst('metal', 10, 2.6, 1.6); burst('plastic', 5, 2.2, 0.7); G.fx.spray(p.clone().add(up.clone().multiplyScalar(0.6)), up, 22); G.audio.hit && G.audio.hit(p, 'glass'); G.audio.debris && G.audio.debris(p); break;
      case 'machine': case 'husk': burst('metal', 22, 3, 2.2); burst('dark', 8, 2.2, 0.8); G.fx.spray(p.clone().add(up), up, 26); G.fx.puff(p.clone().add(up), [0.3, 0.29, 0.28], 1.5); G.audio.debris && G.audio.debris(p); break;
      case 'boom': this.explode(p.clone().add(new THREE.Vector3(0, 0.5, 0)), o.small ? 0.7 : 1.1); burst('metal', 8, 6, 1); break;
      case 'car': this.explode(p.clone().add(new THREE.Vector3(0, 1, 0)), 1.6); burst('metal', 14, 7, 1.3); this._wreck(o); break;
    }
    // 放在它上面的東西失去支撐，跟著掉下來
    if (B && o.kind !== 'glass') for (const q of this.objs) {
      const b = q.box; if (!q.alive || q === o || !b || q.kind === 'surface' || q.kind === 'bagwall' || Math.abs(b.y0 - B.y1) > 0.14) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      if (cx > B.x0 && cx < B.x1 && cz > B.z0 && cz < B.z1) this.queue.push({ t: 0.12, o: q, dmg: 1e6, dir: new THREE.Vector3(0, -1, 0) });
    }
  }

  // 爆炸：傷害範圍內的敵人、玩家、其他道具（油桶會連鎖，稍微延遲比較好看）
  explode(p, s = 1, bits = 1) {
    const G = this.G, r = 4.5 * s; this.blasting = true;
    G.fx.explode(p, s); G.audio.explosion(p, 0.7 * s);
    G.splash(p, r, 110 * s);
    this.breach(p, s); this.collapse?.blast(p, s);
    for (const o of this.objs) {
      if (!o.alive) continue;
      const c = o.kind === 'bagwall' || o.name === 'furniture' ? o.box && _v.set((o.box.x0 + o.box.x1) / 2, o.name === 'furniture' ? (o.box.y0 + o.box.y1) / 2 : 0.4, (o.box.z0 + o.box.z1) / 2) : o.pos;
      const d = c.distanceTo(p); if (d > r) continue;
      const dmg = 260 * s * (1 - d / r);
      const dir = _v.subVectors(c, p).normalize().clone();
      if (o.kind === 'boom') this.queue.push({ t: rr(0.12, 0.3), o, dmg, dir }); else this.hit(o, dmg, c.clone(), dir);
    }
    this.blasting = false;
    // 牆面也噴出大塊碎石
    for (let i = 0; i < 14 * s * bits; i++) this.debris.spawn(p, new THREE.Vector3(rr(-1, 1), rr(0.3, 1.5), rr(-1, 1)).multiplyScalar(rr(3, 9)), Math.random() < 0.5 ? (G.haul?.active ? 'metal' : 'concrete') : 'dark', rr(0.3, 0.8), rr(8, 14));
  }

  // 爆炸最近的那面牆轟開大洞（一次最多一面；離牆 1.7 m 內才算）
  breach(p, s) {
    if (!this.collapse) return null;
    let best = null, bd = 1.7 * s; const at = new THREE.Vector3();
    for (const o of this.surfaces) {
      if (o.surface.kind !== 'wall') continue;
      for (const q of o.parts) {
        if (p.y < q.y0 - .3 || p.y > q.y1 + .3 || q.y1 - q.y0 < 1.2) continue;
        const x = Math.min(q.x1, Math.max(q.x0, p.x)), z = Math.min(q.z1, Math.max(q.z0, p.z)), d = Math.hypot(x - p.x, z - p.z); if (d >= bd) continue;
        bd = d; best = { o, q }; at.set(x, p.y, z);
      }
    }
    if (!best) return null;
    const { o, q } = best, k = Math.min(1.3, s), base = q.y0 + rr(.32, .5);
    this.big = { half: 1.15 * k, base, tall: Math.min(2.15 * k, q.y1 - base - .25) };
    const dir = new THREE.Vector3().subVectors(at, p).setY(0); if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
    if (this.big.tall > .7) this._surfaceHit(o, 400, at, dir.normalize()); this.big = null;
    return at;
  }

  // 巨大的拳頭：照指定大小拆掉一整片牆。at 在牆面上、dir＝打進去的方向
  smash(at, dir, half, tall, base, clear = false) {   // clear＝整片打通，人走得過去
    const o = this.surfaces.filter((s) => s.surface.kind === 'wall').find((s) => s.parts.some((q) => at.x > q.x0 - .4 && at.x < q.x1 + .4 && at.z > q.z0 - half && at.z < q.z1 + half && q.y1 > base && q.y0 < base + tall));
    if (!o) return false;
    const n = this.breaches; this.breaches = 0; this.big = { half, base, tall, clear };
    this._surfaceHit(o, 400, at, dir); this.big = null; this.breaches = n; return true;
  }

  // 牆被打：碎屑＋灰；大威力打出一片崩落
  wall(p, n, mat, dmg) {
    const k = mat === 'brick' || mat === 'kbrick' ? 'brick' : /metal|rust|corr|olive/.test(mat) ? 'metal' : 'concrete';
    const cnt = dmg > 100 ? 5 : 2;
    for (let i = 0; i < cnt; i++) this.debris.spawn(p.clone().addScaledVector(n, 0.05), n.clone().multiplyScalar(rr(1.5, 4)).add(new THREE.Vector3(rr(-1, 1), rr(0, 2), rr(-1, 1))), k, k === 'metal' ? 0.4 : rr(0.1, 0.25), rr(5, 9));
  }

  _hide(h) { if (h && h.hide) h.hide(); }
  _unbox(o) { if (o.box) { o.box.dead = true; } }
  _sand(p, dir) { this.G.fx.puff(p, [0.55, 0.5, 0.42], 0.8); for (let i = 0; i < 3; i++) this.debris.spawn(p, new THREE.Vector3(rr(-1, 1), rr(0.5, 2), rr(-1, 1)).addScaledVector(dir, 1.5), 'card', 0.6, 6); }
  // 燒完的車架（深色、冒煙）
  _wreck(o) {
    const g = PR.car(), m = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.9, metalness: 0.4 });
    for (const k of ['body', 'dark', 'metal']) { const mesh = new THREE.Mesh(g[k], mat); mesh.castShadow = mesh.receiveShadow = true; m.add(mesh); }
    _e.setFromRotationMatrix(o.handle.mat); m.rotation.y = _e.y;
    m.position.copy(o.pos); m.scale.set(1, 0.92, 1);
    this.G.scene.add(m); this.wrecks.push(m);
    this.G.solid.add({ x0: o.pos.x - 1.1, x1: o.pos.x + 1.1, y0: 0, y1: 1.1, z0: o.pos.z - 1.1, z1: o.pos.z + 1.1, mat: 'metal' });
    this.burning.push({ o: null, t: 0, p: o.pos.clone().add(new THREE.Vector3(0, 1, 0)), smoke: 25 });
  }

  update(dt) {
    const G = this.G;
    for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t <= 0) { this.queue.splice(i, 1); this.hit(q.o, q.dmg, q.o.pos.clone(), q.dir); } }
    // 燃燒：火焰＋濃煙；車子燒一陣子會自己爆
    for (let i = this.burning.length - 1; i >= 0; i--) {
      const b = this.burning[i]; b.t += dt;
      if (Math.random() < dt * 14) G.fx.glow.add({ p: b.p.clone().add(new THREE.Vector3(rr(-0.6, 0.6), rr(-0.2, 0.3), rr(-0.9, 0.9))), v: new THREE.Vector3(rr(-0.2, 0.2), rr(0.8, 1.6), rr(-0.2, 0.2)), t: 0, life: rr(0.4, 0.8), s0: 0.25, s1: 0.6, a: 0.9, c: new THREE.Color(2.4, 0.9, 0.25), rot: rr(0, 6), rise: 1.5 });
      if (Math.random() < dt * 5) G.fx.smoke.add({ p: b.p.clone().add(new THREE.Vector3(rr(-0.4, 0.4), 0.5, rr(-0.4, 0.4))), v: new THREE.Vector3(rr(-0.3, 0.3), rr(1, 2), rr(-0.3, 0.3)), t: 0, life: rr(3, 5), s0: 0.4, s1: rr(2, 3), a: 0.45, c: new THREE.Color(0.12, 0.11, 0.1), rot: rr(0, 6), rise: 0.5 });
      if (Math.random() < dt * 3) G.fx.flash(b.p, new THREE.Color(1, 0.5, 0.2), 8, 8, 0.25);
      if (b.o && b.o.alive && b.t > 7) this.breakObj(b.o);
      if (!b.o || !b.o.alive) { if (b.t > (b.smoke || 0) + (b.o ? 7 : 0)) this.burning.splice(i, 1); }
    }
    this.debris.update(dt, G.solid, G.camera?.position); this.collapse?.update(dt);
  }
  clear() { this.debris.clear(); this.collapse?.clear(); this.burning.length = 0; this.queue.length = 0; }
}
