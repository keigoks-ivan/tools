// 跟著鏡頭走的草皮：以玩家為中心的方格，一次畫完；走出去的格子搬到前面重種，同一個地方長出來的草永遠一樣
//   密度、草種看場地（COVER）；路面、整地、建物、陡坡不長。貼圖由 dev/ground-src 烘
import * as THREE from 'three';
import { treeWind } from './street-trees.mjs';
import { PARCEL, parcelIndex, parcelOrigin, parcelType } from './city-ground.mjs';

// 圖集：0 青草 1 半枯 2 短青草 3 闊葉雜草 4 枯芒草 5 青芒草 6 雪地枯草 7 短草
// k 密度、size 株高倍率、cell 方格邊長、per 每格幾叢、kinds [濕地用, 乾地用]
const WILD = { cell: 17, per: 200, size: [1.3, 2.5] };
export const COVER = {
  valley: { ...WILD, k: .92, kinds: [[0, 2, 7, 3, 0], [1, 1, 7, 6, 1]] },
  forest: { ...WILD, k: 1, kinds: [[0, 3, 2, 3, 0], [1, 7, 1, 6, 0]] },
  depot: { ...WILD, k: .38, kinds: [[1, 7, 1], [6, 1, 6]] },
  fortress: { ...WILD, k: .13, size: [.8, 1.6], kinds: [[6], [6]] },
  hillside: { cell: 9, per: 130, size: [.55, 1.05], k: 1, kinds: [[2, 7, 0, 2, 3], [7, 1, 7, 2]] },
  city: { cell: 14, per: 150, size: [.6, 1.15], k: 1, park: true, kinds: [[2, 7, 2, 3], [7, 1, 7]] },
};
// 外傳：河岸草地、溪谷、廠區草坪、擎天崗草原
Object.assign(COVER, {
  'tp-river': { ...WILD, k: 1, kinds: [[0, 2, 7, 0, 5], [1, 7, 5, 2]] }, 'tp-beitou': { ...WILD, k: 1, size: [1, 1.9], kinds: [[2, 7, 0, 2, 7], [7, 1, 2, 7]] },
  'tp-songyan': { ...WILD, k: 1, size: [.95, 1.7], kinds: [[2, 7, 2, 0], [7, 1, 7]] }, 'tp-grassland': { ...WILD, k: 1.5, high: 400, size: [.8, 2.1], kinds: [[0, 2, 7, 2, 0], [5, 1, 4, 7, 1]] },
});
COVER.kl = { cell: 15, per: 190, size: [.5, 1.05], k: 1.3, kinds: [[2, 7, 2, 3], [7, 1, 7, 2]] };
COVER.tokyo = { cell: 15, per: 170, size: [.55, 1.1], k: 1.3, kinds: [[2, 7, 2, 3], [7, 1, 7, 2]] };
for (const k of ['avenue', 'wangan', 'bayside', 'skyline']) COVER[k] = COVER.city;
export const RING = 11;   // 每邊幾格（奇數，玩家在正中間）
const MAX = 290, DENSE = [.5, 1, 1.45];   // 低、中、高畫質的密度

const LANE = 12.2;
const fr = (v) => v - Math.floor(v);
const hash = (x, z, k) => fr(Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453);
const noise = (x, z) => {
  const i = Math.floor(x), j = Math.floor(z); let a = x - i, b = z - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  return (hash(i, j, 0) * (1 - a) + hash(i + 1, j, 0) * a) * (1 - b) + (hash(i, j + 1, 0) * (1 - a) + hash(i + 1, j + 1, 0) * a) * b;
};
const gap = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 街廓裡的草地地塊；步道留空
export function parkAt(x, z, half, side) {
  if (Math.abs(x) > half || Math.abs(z) > side) return 0;
  const ix = parcelIndex(x), iz = parcelIndex(z);
  if (parcelType(ix, iz) !== 3) return 0;
  const lx = x - parcelOrigin(ix), lz = z - parcelOrigin(iz);
  if (Math.min(lx, lz, PARCEL - lx, PARCEL - lz) < .7) return 0;
  return Math.abs(lx - PARCEL / 2) < 2.9 || Math.abs(lz - PARCEL / 2) < 1.2 ? 0 : 1;
}

export class Turf {
  constructor(world, tex) {
    this.world = world; this.kit = null; this.level = 1; this.stride = MAX; this.mask = null; this.box = [];
    const p = [], uv = [], ix = [];
    for (let i = 0; i < 3; i++) {   // 三片交叉，稍微往外倒，從上往下看也有面積
      const a = i * Math.PI / 3, X = Math.cos(a) * .5, Z = Math.sin(a) * .5, ox = -Math.sin(a) * .20, oz = Math.cos(a) * .20, b = i * 4;
      p.push(-X, 0, -Z, X, 0, Z, X + ox, 1, Z + oz, -X + ox, 1, -Z + oz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.InstancedBufferGeometry(), n = RING * RING * MAX, at = (k) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); q.setUsage(THREE.DynamicDrawUsage); return q; };
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    g.setAttribute('turfA', this.a = at(4)); g.setAttribute('turfB', this.b = at(4)); g.instanceCount = n;
    this.range = { value: 100 };
    const m = this.mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .3, side: THREE.DoubleSide, roughness: .92, metalness: 0, envMapIntensity: .6 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { turfRange: this.range, turfWind: treeWind });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 turfA, turfB; uniform float turfRange, turfWind; varying vec3 vTurf;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((mod(turfB.y,4.)+uv.x)*.25,(1.-floor(turfB.y*.25)+uv.y)*.5); vTurf=vec3(uv.y,turfB.w,turfB.z);')
        .replace('#include <begin_vertex>', `
          float tRot=turfB.x, tc=cos(tRot), ts=sin(tRot), tFar=distance(turfA.xz,cameraPosition.xz), tS=turfA.w*(1.-smoothstep(turfRange*.68,turfRange,tFar));
          vec3 transformed=vec3(position.x*tc-position.z*ts,position.y*(.8+.4*turfB.z),position.x*ts+position.z*tc)*tS; transformed.xz*=1.25;
          float tBend=position.y*position.y*tS*(.10*sin(turfWind*1.6+turfA.x*.19+turfA.z*.13)+.05*sin(turfWind*3.7+turfA.x*.9+turfA.z*.7)+.05);
          transformed.x+=tBend; transformed.z+=tBend*.6; transformed+=turfA.xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTurf;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 tPx=vMapUv*vec2(2048.,1024.); diffuseColor.a*=1.+.28*max(0.,.5*log2(max(dot(dFdx(tPx),dFdx(tPx)),dot(dFdy(tPx),dFdy(tPx)))));   // 遠處縮圖把草尖吃掉，補回來
          diffuseColor.rgb*=mix(.62,.98,smoothstep(0.,.45,vTurf.x))*mix(vec3(.90,.92,.90),vec3(1.16,1.02,.84),vTurf.y)*(.82+.36*vTurf.z);
          diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.84);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    m.customProgramCacheKey = () => 'turf-v1';
    const mesh = this.mesh = new THREE.Mesh(g, m); mesh.name = 'turf'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.userData.noAO = true; mesh.visible = false;
    this.slots = new Array(RING * RING).fill(null); world.scene.add(mesh);
  }
  // 換場地：mask＝地面遮罩的像素（R 路、G 整地），rect＝它涵蓋的範圍；path＝路中線，兩側 LANE 公尺內不長
  enter(profile, mask = null, rect = null, core = null, path = null) {
    this.path = path; this.kit = COVER[profile] || null; this.mask = mask; this.rect = rect; this.core = core; this.slots.fill(null); this.fresh = true; this.mesh.visible = false;
    if (!this.kit) return;
    this.range.value = this.kit.cell * (RING - 1) / 2; this.stride = Math.min(MAX, Math.round(this.kit.per * DENSE[Math.max(0, this.level)])); this.mesh.geometry.instanceCount = RING * RING * this.stride;
  }
  density(x, z) {
    const K = this.kit;
    if (K.park) return parkAt(x, z, this.core.x, this.core.y);
    let k = K.k * step(.20, .52, noise(x / 17 + 3, z / 17) * .62 + noise(x / 5.3, z / 5.3 + 8) * .38);
    const M = this.mask, q = this.rect;
    if (M) {
      const u = Math.floor((x - q.x0) / q.w * M.width), v = Math.floor((q.z0 + q.d - z) / q.d * M.height);
      if (u >= 0 && v >= 0 && u < M.width && v < M.height) { const i = (v * M.width + u) * 4; k *= (1 - step(45, 125, M.data[i])) * (1 - step(30, 120, M.data[i + 1])); }
    }
    return k;
  }
  plant(slot, cx, cz) {
    const K = this.kit, w = this.world, S = K.cell, N = this.stride, A = this.a.array, B = this.b.array, base = slot * N;
    const boxes = w.nearBoxes(cx * S + S / 2, cz * S + S / 2, S / 2 + 2, this.box);
    const mx = (cx + .5) * S, mz = (cz + .5) * S, reach = S * .71 + LANE, near = [];
    if (this.path) for (let i = 1; i < this.path.length; i++) { const [ax, az] = this.path[i - 1], [bx, bz] = this.path[i]; if (gap(mx, mz, ax, az, bx, bz) < reach) near.push([ax, az, bx, bz]); }
    for (let i = 0; i < N; i++) {
      const o = (base + i) * 4; A[o + 3] = 0;
      const x = (cx + hash(cx, cz, i * 3 + 1)) * S, z = (cz + hash(cx, cz, i * 3 + 2)) * S, r = hash(cx, cz, i * 3 + 3);
      if (r > this.density(x, z)) continue;
      if (near.some((q) => gap(x, z, ...q) < LANE)) continue;
      const y = w.height(x, z), slope = Math.abs(w.height(x + 1.4, z) - y) + Math.abs(w.height(x, z + 1.4) - y);
      if (slope > 1.7 || y < -.9 || (!K.park && y > (K.high ?? 26) + 22 * r)) continue;
      if (boxes.some((b) => x > b.x0 - .5 && x < b.x1 + .5 && z > b.z0 - .5 && z < b.z1 + .5 && !(b.bottom > y + 2))) continue;
      const dry = step(.36, .66, noise(x / 31 + 7, z / 31) * .7 + r * .3), list = K.kinds[hash(x, z, 5) < dry ? 1 : 0], q = hash(x, z, 6);
      A[o] = x; A[o + 1] = y - .04; A[o + 2] = z; A[o + 3] = K.size[0] + (K.size[1] - K.size[0]) * q * (.55 + .45 * noise(x / 9, z / 9 + 4));
      B[o] = r * 57.3; B[o + 1] = list[Math.floor(hash(x, z, 7) * list.length)]; B[o + 2] = hash(x, z, 8); B[o + 3] = dry;
    }
    for (const at of [this.a, this.b]) { at.addUpdateRange(base * 4, N * 4); at.needsUpdate = true; }
  }
  // 每格先補最近的；剛進場一次種滿，之後每幀只種幾格
  update(p) {
    const K = this.kit, on = !!K && this.level >= 0 && !!p && p.y - this.world.height(p.x, p.z) < 95;
    this.mesh.visible = on; if (!on) return;
    const S = K.cell, half = (RING - 1) / 2, x0 = Math.floor(p.x / S), z0 = Math.floor(p.z / S), todo = [];
    for (let i = -half; i <= half; i++) for (let j = -half; j <= half; j++) {
      const cx = x0 + i, cz = z0 + j, slot = (((cx % RING) + RING) % RING) * RING + ((cz % RING) + RING) % RING, c = this.slots[slot];
      if (!c || c[0] !== cx || c[1] !== cz) todo.push([i * i + j * j, slot, cx, cz]);
    }
    if (!todo.length) return;
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, slot, cx, cz] of this.fresh ? todo : todo.slice(0, 5)) { this.plant(slot, cx, cz); this.slots[slot] = [cx, cz]; }
    this.fresh = false;
  }
  // 畫質：-1 不畫、0 一半密度、1 一般、2 加密
  setLevel(v) { if (v === this.level) return; this.level = v; const k = Object.keys(COVER).find((n) => COVER[n] === this.kit); if (k) this.enter(k, this.mask, this.rect, this.core, this.path); }
}
