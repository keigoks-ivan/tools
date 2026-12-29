// 乘用車的高細節外型（dev/cars-src/cars.py 產生）。載入後 props.js 的 car() 改用這裡的外型；沒載到就維持程序生成的車。
// 碰撞盒、子彈判定一律用 hull（程序生成的外殼），換外型不影響玩法。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PARTS = ['body', 'dark', 'metal', 'glass', 'lights'], CARS = [], cache = new Map(), PATROL = [], BUS = [];
async function loadParts(file, into) {
  const { scene } = await new GLTFLoader().loadAsync(new URL(`./assets/models/${file}`, import.meta.url).href);
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const [, v, part] = o.name.match(/^v(\d)_(\w+)$/) || []; if (!part) return;
    // 頂點色轉成三個分量的浮點數，跟其他道具合併時格式一致
    const g = o.geometry.toNonIndexed(), c = g.attributes.color, a = new Float32Array(c.count * 3);
    for (let i = 0; i < c.count; i++) { a[i * 3] = c.getX(i); a[i * 3 + 1] = c.getY(i); a[i * 3 + 2] = c.getZ(i); }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (into[+v] ||= {})[part] = out;
  });
}
const VAN = [];
export async function loadCars() {
  if (CARS.length) return;
  await Promise.all([
    loadParts('cars.glb', CARS).catch((e) => { CARS.length = 0; console.warn('[cars] 載入失敗，改用程序模型', e); }),
    loadParts('wreck-bus.glb', BUS).catch((e) => { BUS.length = 0; console.warn('[bus] 載入失敗，改用程序模型', e); }),
    loadParts('patrol.glb', PATROL).catch((e) => { PATROL.length = 0; console.warn('[patrol] 載入失敗，改用程序模型', e); }),
    loadParts('van.glb', VAN).catch((e) => { VAN.length = 0; console.warn('[van] 載入失敗，改用程序模型', e); }),
  ]);
}
// 救護車（dev/cars-src/van.py 產生）：車窗、紅色腰帶、字和燈都在模型裡
export const vanModel = () => (PARTS.every((k) => VAN[0]?.[k]) ? VAN[0] : null);
// 燒毀的公車（dev/cars-src/heavy.py 產生）
export const busModel = () => (BUS[0]?.body && BUS[0].dark && BUS[0].metal ? BUS[0] : null);
// 裝甲巡邏車、運兵車（dev/cars-src/patrol.py 產生）：車身五件＋輪胎、鋼圈（輪心在原點）
export function patrolModel(type) {
  const m = PATROL[type === 'apc' ? 1 : 0]; return m && [...PARTS, 'tire', 'rim'].every((k) => m[k]) ? m : null;
}
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const wave = (x, y, z, s) => Math.sin(x * 5.3 + z * 2.9 + s) * Math.sin(y * 6.7 - z * 1.9 + s * 1.7) * .6 + Math.sin(x * 13.1 - y * 11.3 + s * 2.3) * Math.sin(z * 9.7 + y * 4.1) * .4;

// 燒毀：玻璃沒了、鈑金起伏塌陷、輪胎燒扁、煙燻從窗口往上；撞毀：車頭潰縮
export function carModel(variant, { burned = false, crashed = false } = {}, hull) {
  const src = CARS[variant]; if (!src || !PARTS.every((k) => src[k])) return null;
  const key = `${variant}:${burned}:${crashed}`; if (cache.has(key)) return cache.get(key);
  const half = hull.profile.length / 2, H = hull.profile.height, out = { profile: hull.profile, hull };
  for (const part of PARTS) {
    if (burned && part === 'glass') { out.glass = null; continue; }
    if (!burned && !crashed) { out[part] = src[part]; continue; }
    const g = src[part].clone(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = c.getX(i);
      if (crashed) {
        const t = smooth(half - 1.05, half, z), w = wave(x, y, z, 3);
        z -= t * (.34 + .10 * w); y += t * (.05 * w - .10 * smooth(.45, .9, y)); x *= 1 - t * .05; x += t * .035 * w;
      }
      if (burned) {
        const w = wave(x, y, z, variant * 3), panel = part === 'body' ? 1 : .35;
        if (y > 1.0) y -= .07 * smooth(1.0, H, y) * (1 - (x / 1.0) ** 2) * Math.max(0, Math.cos(z * .9));
        y = Math.max(.004, y - .085); x += w * .012 * panel; y += (y > .3 ? w * .010 * panel : 0); z += w * .008 * panel;
        const fire = smooth(.55, 1.25, y) * (.65 + .35 * w), rustV = .52 + .30 * wave(x * .7, y * .8, z * .6, 9);
        if (part === 'body') { const k = r * (.95 - .62 * fire) * (.75 + rustV * .5); c.setXYZ(i, k, k * (.62 + .22 * fire), k * (.42 + .42 * fire)); }
        else if (part === 'dark') { const k = .03 + .10 * (.5 + .5 * w); c.setXYZ(i, k * 1.08, k * .96, k * .86); }
        else if (part === 'metal') { const k = r * .62; c.setXYZ(i, k, k * .74, k * .56); }
        else c.setXYZ(i, .06, .052, .046);
        if (part === 'body') { const e = .10; const nx = n.getX(i) + e * w, ny = n.getY(i) + e * wave(z, x, y, 5), nz = n.getZ(i) + e * wave(y, z, x, 7), l = Math.hypot(nx, ny, nz); n.setXYZ(i, nx / l, ny / l, nz / l); }
      }
      p.setXYZ(i, x, y, z);
    }
    if (crashed) g.computeVertexNormals();
    out[part] = g;
  }
  cache.set(key, out); return out;
}
