// 高細節車輛模型的共用載入（zero/dev/cars-src 產生）：救援卡車、市區公車、救護車。
// 場景先用程序生成的簡單車，模型到了就把同一份幾何換掉，所有用到它的車隊一起變；載不到就維持原樣。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const files = new Map(), EMPTY = new Float32Array(9);
export const PART = { body: 0, dark: 1, metal: 2, glass: 3, lights: 4 };

// 回傳 [{ body, dark, metal, glass, lights }, …]；沒有瀏覽器或載不到時是 null
export function vehicleParts(file) {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!files.has(file)) files.set(file, new GLTFLoader().loadAsync(new URL(`./zero/assets/models/${file}`, import.meta.url).href).then(({ scene }) => {
    const list = []; scene.updateMatrixWorld(true);
    scene.traverse((o) => { const [, v, part] = o.isMesh && o.name.match(/^v(\d)_(\w+)$/) || []; if (part) (list[+v] ||= {})[part] = o.geometry; });
    return list;
  }).catch((e) => { console.warn('[車輛] 載入失敗，維持簡單車', file, e); return null; }));
  return files.get(file);
}

// 把幾個部位攤平成一份：位置套用 matrix，顏色取三個分量；tint(rgb) 可改色
export function flatten(parts, names, matrix, tint = null) {
  const list = names.map((k) => [k, parts[k]]).filter((q) => q[1]), n = list.reduce((s, [, g]) => s + g.index.count, 0);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), F = new Float32Array(n), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), rgb = [0, 0, 0]; let i = 0;
  for (const [k, g] of list) {
    const { position: p, normal: q, color: c } = g.attributes;
    for (let j = 0; j < g.index.count; j++, i++) {
      const a = g.index.getX(j); v.fromBufferAttribute(p, a).applyMatrix4(matrix).toArray(P, i * 3); v.fromBufferAttribute(q, a).applyMatrix3(nm).normalize().toArray(N, i * 3);
      rgb[0] = c.getX(a); rgb[1] = c.getY(a); rgb[2] = c.getZ(a); if (tint) tint(rgb, k); C.set(rgb, i * 3); F[i] = PART[k];
    }
  }
  return { position: P, normal: N, color: C, carPart: F };
}

// 換掉既有幾何的內容（同一個物件，使用它的網格不必重建）
export function refill(geometry, data, extra = false) {
  geometry.index = null; for (const k of Object.keys(geometry.attributes)) geometry.deleteAttribute(k);
  for (const k of ['position', 'normal', 'color']) geometry.setAttribute(k, new THREE.BufferAttribute(data ? data[k] : EMPTY.slice(), 3));
  if (extra) geometry.setAttribute('carPart', new THREE.BufferAttribute(data.carPart, 1));
  geometry.clearGroups(); geometry.computeBoundingBox(); geometry.computeBoundingSphere(); return geometry;
}
