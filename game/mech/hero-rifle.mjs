// 蒼焰的展開型步槍：平常是步槍，光波砲充能時砲管蓋上下張開、槍口縮進去，露出線圈。
//   模型在 dev/rifle-src/rifle.py，原點在膛線上、握把正上方，+Z＝槍口。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { shrinkDetail } from './texture-budget.mjs';

export const SCALE = 3.75;
const K = .1334, OPEN = .19, SPREAD = .24 * K, SLIDE = 2.45 * K, POP = .2 * K;
// 槍口（槍的座標、公尺）：步槍口在縮放管前端，砲口在線圈前面
export const MUZZLE = { rifle: (9.55 + 2.57) * K, cannon: (7.8 + 2.57) * K };

let art, loading;
export function loadHeroRifle() {
  return loading ||= new GLTFLoader().loadAsync(new URL('./assets/hero-rifle.glb', import.meta.url).href)
    .then(({ scene }) => (art = shrinkDetail(scene, 1024)))
    .catch((e) => { loading = null; console.warn('[rifle] 載入失敗，用原本的槍', e); return null; });
}
export const hasHeroRifle = () => !!art;

// 原本的模型把槍和右前臂做在同一塊；只拿掉槍的三角形，頂點不動，手指動作照舊
const GUN = [[654, 2386], [4186, 4488]];
export function stripRifle(geometry) {
  const src = geometry.index, n = src.count / 3;
  if (n !== 4488 || geometry.userData.noRifle) return geometry;
  const keep = [];
  for (let t = 0; t < n; t++) if (!GUN.some(([a, b]) => t >= a && t < b)) keep.push(src.getX(t * 3), src.getX(t * 3 + 1), src.getX(t * 3 + 2));
  geometry.setIndex(keep); geometry.userData.noRifle = true;
  return geometry;
}

// 回傳掛在前臂上的槍；mats 讓呼叫端替材質加上後視角的挖空效果
export function buildHeroRifle(decorate) {
  const root = new THREE.Group(); root.name = 'HeroRifle'; root.scale.setScalar(SCALE);
  const meshes = [], M = {};
  M.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(.02, .10, .16) });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0x06090d, roughness: .05, metalness: .3, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.4 });
  M.mark = new THREE.MeshStandardMaterial({ color: 0xb9b8b0, roughness: .55 });
  for (const part of art.children) {
    const g = new THREE.Group(); g.name = 'rifle_' + part.name; g.position.copy(part.position); g.userData.home = part.position.toArray();
    for (const src of part.children) {
      const kind = src.name.split('__')[1] || 'baked', m = new THREE.Mesh(src.geometry, null);
      if (kind.startsWith('baked')) { M.baked ||= src.material.clone(); m.material = M.baked; } else m.material = M[/glow|glass|mark/.exec(kind)[0]];
      m.name = src.name; m.castShadow = /^(body|leaf|tip)/.test(part.name) && kind.startsWith('baked'); m.receiveShadow = !kind.startsWith('glow');
      m.userData.noAO = true; g.add(m); meshes.push(m);
    }
    root.add(g);
  }
  M.baked.envMapIntensity = 1.2; for (const t of ['map', 'normalMap', 'roughnessMap']) if (M.baked[t]) M.baked[t].anisotropy = 8;
  for (const m of Object.values(M)) decorate?.(m);
  return { root, meshes };
}

const smooth = (x) => x * x * (3 - 2 * x), near = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const spring = (s, target, k, c, dt) => { s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; };
// 每台主角機一個：看光波砲的階段開合。槍被換掉（外傳機體）就什麼都不做
export class HeroRifle {
  constructor(mech) {
    this.mech = mech; this.root = mech.root.getObjectByName('HeroRifle') || null;
    this.open = { x: 0, v: 0 }; this.heat = 0; this.kick = 0; this.lastRecoil = 0; this.vent = { x: 0, v: 0 };
    if (!this.root) return;
    this.part = {}; for (const g of this.root.children) this.part[g.name.slice(6)] = g;
    this.root.traverse((o) => { if (o.name === 'body__glow') this.glow = o.material; });
    this.home = this.root.position.clone();
  }
  owns(mesh) { return mesh.parent?.parent === this.root && !!this.root; }
  // CN＝combat.cannon；charge＝充能秒數
  update(dt, CN, charge = .9) {
    if (!this.root?.parent) return;
    dt = Math.min(dt, .05);
    const phase = CN?.phase ?? null, k = phase === 'charge' ? Math.min(1, CN.t / charge) : phase === 'fire' ? 1 : 0, I = phase === 'fire' ? Math.max(0, CN.I) : 0;
    const want = phase ? 1 : 0, steps = Math.ceil(dt / .008);
    for (let i = 0; i < steps; i++) { spring(this.open, want, want ? 420 : 120, want ? 23 : 19, dt / steps); spring(this.vent, phase === 'fire' ? 1 : 0, phase === 'fire' ? 700 : 90, phase === 'fire' ? 26 : 16, dt / steps); }
    const o = this.open.x, P = this.part, shake = I * .012;
    for (const [n, s] of [['leafU', 1], ['leafD', -1]]) {
      const g = P[n], h = g.userData.home;
      g.rotation.x = -s * (OPEN * o + (shake ? (Math.random() - .5) * shake : 0)); g.position.set(h[0], h[1] + s * SPREAD * o, h[2]);
    }
    const r = this.mech.recoil || 0;
    if (r > this.lastRecoil + .2) this.kick = 1;                       // 每一發槍口都往後彈一下
    this.lastRecoil = r; this.kick = near(this.kick, 0, 22, dt);
    P.tip.position.z = P.tip.userData.home[2] - SLIDE * smooth(Math.min(1, Math.max(0, o))) - (1 - Math.min(1, o)) * .55 * K * this.kick;
    for (const [n, s] of [['finL', 1], ['finR', -1]]) P[n].position.x = P[n].userData.home[0] + s * POP * this.vent.x;
    this.root.position.copy(this.home);
    // 線圈：平常幾乎不亮，充能時由藍轉白，打完慢慢降溫
    this.heat = near(this.heat, phase === 'fire' ? 1 : k * k * .75, phase ? 14 : 1.6, dt);
    if (this.glow) { const h = this.heat, f = phase ? .88 + .12 * Math.sin((this.time = (this.time || 0) + dt) * 90) : 1; this.glow.color.setRGB((.02 + .7 * h * h) * f, (.09 + 1.9 * h) * f, (.15 + 4.2 * h) * f); }
    const m = this.mech.muzzle; if (m) m.position.copy(this.mech.muzzleLocal).lerp(this.mech.muzzleOpen || m.position, Math.min(1, Math.max(0, o)));
  }
}
