// 加場戰的機具模型：折面裝甲塊（armor-kit）拼成，材質跟機甲同一套（分件縫、掉漆、流痕、泥塵）。車頭朝 -z，原點在地面。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chunk, sec, flip, shell, front } from './armor-kit.mjs';
import { applySurface } from './mech-surface.mjs';

export const INK = { black: [.045, .05, .056], coal: [.075, .083, .092], gun: [.125, .135, .145], steel: [.34, .35, .36], dark: [.022, .024, .027], rubber: [.018, .018, .019], red: [.34, .022, .016], sand: [.17, .165, .12], olive: [.085, .095, .06], tank: [.5, .49, .45], glass: [.01, .016, .02],
  white: [5, 5.2, 5.4], amber: [6, 2.6, .6], hot: [7, 1.5, .25], alarm: [6.5, .2, .08] };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _m = new THREE.Matrix4(), _e = new THREE.Euler(), PAINT = 0, METAL = 1, SOFT = 2, LAMP = 3;

// 把零件收成一份：頂點色＋kind（漆面、金屬、橡膠、燈）＋靜止座標
function builder(up = 0) {
  const list = [], B = {
    add(g, tint, kind = PAINT) {
      if (!g) return B; if (g.index) { const f = g.toNonIndexed(); g.dispose(); g = f; } const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new Float32Array(n).fill(kind);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) c[i * 3 + j] = tint[j]; for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('kind', new THREE.BufferAttribute(k, 1)); g.userData = {}; list.push(g); return B;
    },
    // 折面裝甲；both＝左右各一塊
    plate(pts, tint = INK.coal, o = {}) { const sides = o.both ? [1, -1] : [1]; for (const s of sides) { const q = chunk(s < 0 ? flip(-1, pts) : pts, o); B.add(q.body, tint); B.add(q.groove, INK.dark, SOFT); B.add(q.lid, o.lid || tint.map((v) => v * 1.18)); B.add(q.bolt, INK.steel, METAL); } return B; },
    box(x, y, z, w, h, d, tint, kind = PAINT, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rx, ry, rz))); g.translate(x, y, z); return B.add(g, tint, kind); },
    tube(x, y, z, r0, r1, L, tint, axis = 'y', n = 16, kind = METAL, rx = 0) { const g = new THREE.CylinderGeometry(r0, r1, L, n); if (axis === 'z') g.rotateX(-Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2); if (rx) g.rotateX(rx); g.translate(x, y, z); return B.add(g, tint, kind); },
    lathe(x, y, z, prof, tint, axis = 'x', n = 20, kind = METAL) { const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), n); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); g.translate(x, y, z); return B.add(g, tint, kind); },
    rod(a, b, r, tint, kind = METAL, n = 8) { const A = V(...a), D = V(...b).sub(A), L = D.length(), g = new THREE.CylinderGeometry(r, r, L, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return B.add(g, tint, kind); },
    lamp(x, y, z, w, h, d, tint) { B.box(x, y, z, w + .1, h + .1, d * .8, INK.dark, SOFT); return B.box(x, y, z, w, h, d, tint, LAMP); },
    // 輪胎：圓肩、胎塊、輪框
    wheel(x, y, z, r, w, s) {
      B.lathe(x, y, z, [[r * .55, -w / 2], [r * .9, -w / 2], [r, -w * .32], [r, w * .32], [r * .9, w / 2], [r * .55, w / 2]], INK.rubber, 'x', 16, SOFT); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; B.box(x + (i & 1 ? .1 : -.1) * w, y + Math.cos(a) * r, z + Math.sin(a) * r, w * .72, r * .07, r * .22, INK.rubber, SOFT, a); }
      B.lathe(x + s * w * .36, y, z, s > 0 ? [[r * .56, 0], [r * .5, w * .1], [r * .22, w * .02], [r * .2, w * .2], [0, w * .2]].map(([a, b]) => [a, -b]) : [[r * .56, 0], [r * .5, w * .1], [r * .22, w * .02], [r * .2, w * .2], [0, w * .2]], INK.gun, 'x', 14); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; B.tube(x + s * w * .47, y + Math.cos(a) * r * .36, z + Math.sin(a) * r * .36, r * .05, r * .05, .06, INK.steel, 'x', 4); } return B;
    },
    // 履帶：一片一片繞著導輪；r＝兩端導輪半徑
    track(x, y, z0, z1, r, w, pitch = .62) {
      const L = z1 - z0, C = L * 2 + Math.PI * 2 * r, n = Math.round(C / pitch);
      for (let i = 0; i < n; i++) { let s = i / n * C, a, py, pz; if (s < L) { py = r; pz = z0 + s; a = 0; } else if ((s -= L) < Math.PI * r) { a = s / r; py = Math.cos(a) * r; pz = z1 + Math.sin(a) * r; } else if ((s -= Math.PI * r) < L) { py = -r; pz = z1 - s; a = Math.PI; } else { a = Math.PI + (s - L) / r; py = Math.cos(a) * r; pz = z0 + Math.sin(a) * r; }
        B.box(x, y + py, pz, w, pitch * .2, pitch * .86, INK.dark, METAL, a); B.box(x, y + py + Math.cos(a) * pitch * .17, pz + Math.sin(a) * pitch * .17, w * .94, pitch * .2, pitch * .24, INK.rubber, SOFT, a); }
      for (const z of [z0, z1]) B.tube(x, y, z, r * .9, r * .9, w * .8, INK.gun, 'x', 20); const k = Math.max(2, Math.round(L / (r * 1.7))); for (let i = 0; i < k; i++) { const z = z0 + L * (i + .5) / k; B.tube(x, y - r * .12, z, r * .78, r * .78, w * .84, INK.gun, 'x', 20); B.tube(x, y - r * .12, z, r * .3, r * .3, w * .98, INK.steel, 'x', 12); } return B;
    },
    build() { const g = mergeGeometries(list), p = g.attributes.position, rest = new Float32Array(p.count * 3); for (const q of list) q.dispose(); for (let i = 0; i < p.count; i++) { rest[i * 3] = p.getX(i); rest[i * 3 + 1] = p.getY(i) + up; rest[i * 3 + 2] = p.getZ(i); } g.setAttribute('restPos', new THREE.BufferAttribute(rest, 3)); g.computeBoundingSphere(); return g; },
  };
  return B;
}

// 裝甲漆：kind 決定金屬感與粗糙度，燈自己發光。burnt＝燒過的殘骸
export function plateMaterial(burnt = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .12 }), d = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1); d.format = THREE.RedFormat; d.unpackAlignment = 1; d.needsUpdate = true; m.userData.blank = d;
  applySurface(m, { map: { value: d }, min: { value: V(-1, -1, -1) }, inv: { value: V(1, 1, 1) } }, { panels: .95, tile: .11, wear: burnt ? 2.2 : .8, dirt: burnt ? 1.6 : .75, key: burnt ? 'xb' : 'xp', vertexHead: 'attribute float kind; varying float vKind;', vertex: 'vKind = kind;', head: 'varying float vKind; float xLamp;',
    paint: `xLamp = step(2.5, vKind); float xMetal = step(.5, vKind) * (1. - step(1.5, vKind)), xSoft = step(1.5, vKind) * (1. - xLamp);
      metalnessFactor = mix(metalnessFactor, .82, xMetal); roughnessFactor = mix(mix(roughnessFactor, .42, xMetal), .9, xSoft); metalnessFactor *= 1. - xSoft;${burnt ? 'diffuseColor.rgb = mix(vec3(.02, .018, .016), vec3(.05, .03, .02), mwNoise(vRest * .9)); roughnessFactor = .95; metalnessFactor = .1; xLamp = 0.;' : ''}` });
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n diffuseColor.rgb *= 1. - xLamp; totalEmissiveRadiance += xLamp * vColor.rgb;'); };
  m.customProgramCacheKey = () => key + '-lamp'; return m;
}
// 別處做好的幾何（黑鯨）也能上同一套漆：補上靜止座標與材質種類，亮過 1.9 的頂點色當燈
export function dress(g, up = 20) {
  if (g.attributes.kind) return g; const p = g.attributes.position, c = g.attributes.color, rest = new Float32Array(p.count * 3), kind = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { rest[i * 3] = p.getX(i); rest[i * 3 + 1] = p.getY(i) + up; rest[i * 3 + 2] = p.getZ(i); kind[i] = Math.max(c.getX(i), c.getZ(i)) > 1.9 ? LAMP : PAINT; }
  g.setAttribute('restPos', new THREE.BufferAttribute(rest, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1)); return g;
}
const made = {}, once = (k, f) => () => made[k] ||= f();
const small = { bevel: .07, panel: 1.6, gap: .16, lift: .04, line: .05 }, big = { bevel: .2, panel: 9, gap: .55, lift: .16, line: .16, bolts: false };

// ---------------------------------------------------------------- 車
export const tankerGeo = once('tanker', () => {
  const b = builder(); b.box(0, 1.32, 1.6, 1.3, .5, 13, INK.dark, METAL); b.box(0, 1.55, 2.4, 2.9, .16, 11, INK.gun, METAL);
  b.lathe(0, 3.15, 2.5, [[0, -5.7], [.9, -5.62], [1.5, -5.35], [1.74, -4.9], [1.74, 4.9], [1.5, 5.35], [.9, 5.62], [0, 5.7]], INK.tank, 'z', 30, METAL); for (const z of [-2.2, .3, 2.5, 4.7, 7.2]) b.tube(0, 3.15, z, 1.79, 1.79, .14, INK.steel, 'z', 30); b.tube(0, 3.15, 1.4, 1.765, 1.765, 1.5, INK.red, 'z', 30, PAINT);
  b.box(0, 4.92, 2.5, .9, .06, 9.6, INK.gun, METAL); for (const s of [-1, 1]) { b.rod([s * .5, 5.3, -2.3], [s * .5, 5.3, 7.3], .035, INK.steel); for (let z = -2.3; z < 7.4; z += 1.6) b.rod([s * .5, 4.9, z], [s * .5, 5.3, z], .03, INK.steel); } for (const z of [-.9, 2.5, 5.9]) { b.tube(0, 5.05, z, .42, .46, .3, INK.steel, 'y', 16); b.tube(0, 5.24, z, .3, .3, .1, INK.red, 'y', 12, PAINT); } for (let i = 0; i < 6; i++) b.box(1.1, 2.3 + i * .5, 8.15 - Math.abs(i - 1.6) * .07, .7, .06, .06, INK.steel, METAL);
  // 車頭：長鼻、前面焊了撞角
  b.plate([...sec(1.3, -1.6, 1.6, -6.5, -3.7, .3), ...sec(3.3, -1.6, 1.6, -5.9, -3.7, .3), ...sec(4.7, -1.35, 1.35, -5.1, -3.7, .25)], INK.olive, small); b.plate([...sec(1.1, -1.35, 1.35, -8.3, -6.3, .25), ...sec(2.9, -1.1, 1.1, -8.1, -5.9, .25)], INK.olive, small);
  b.box(0, 3.95, -5.56, 2.5, 1, .08, INK.glass, METAL, -.53); b.box(0, 3.95, -5.6, .08, 1.02, .1, INK.olive, PAINT, -.53); for (const s of [-1, 1]) { b.box(s * 1.5, 3.9, -4.6, .06, .8, 1, INK.glass, METAL, 0, 0, s * .17); b.box(s * 2, 3.7, -5.4, .12, 1, .5, INK.dark, SOFT); b.rod([s * 1.6, 4, -5], [s * 2, 4.1, -5.4], .04, INK.steel); b.tube(s * 1.72, 4, -3.5, .16, .16, 4.2, INK.steel, 'y', 12); b.tube(s * 1.72, 3.2, -3.5, .26, .26, 2, INK.gun, 'y', 12); b.tube(s * 1.72, 6.2, -3.42, .16, .16, .5, INK.steel, 'y', 12, METAL, .5); b.lamp(s * .95, 2.2, -8.3, .42, .34, .1, INK.white); b.lamp(s * .8, 4.8, -4.8, .4, .14, .2, INK.amber); b.lamp(s * 1.2, 1.5, 8.3, .46, .2, .1, INK.alarm); b.tube(s * 1.5, 1.3, -1.1, .42, .42, 1.5, INK.steel, 'z', 16); b.box(s * 1.55, 2.02, -6.9, .8, .1, 1.9, INK.gun, PAINT); }
  for (let i = -3; i < 4; i++) b.box(i * .28, 2, -8.34, .07, 1.3, .1, INK.steel, METAL); b.plate([[-1.9, .6, -8.3], [1.9, .6, -8.3], [-1.9, 1.7, -8.3], [1.9, 1.7, -8.3], [-1.7, .75, -9.1], [1.7, .75, -9.1], [-1.7, 1.25, -9.1], [1.7, 1.25, -9.1]], INK.gun, { ...small, panel: 0 }); for (const s of [-1, 0, 1]) b.plate([[s * 1.3 - .16, .8, -9], [s * 1.3 + .16, .8, -9], [s * 1.3 - .16, 1.3, -9], [s * 1.3 + .16, 1.3, -9], [s * 1.3, 1, -10.2]], INK.steel, { bevel: .03, panel: 0 });
  for (const s of [-1, 1]) for (const z of [-7, -3.2, -1.7, 4.3, 5.8, 7.3]) b.wheel(s * 1.45, .74, z, .74, .62, s); for (const s of [-1, 1]) b.box(s * 1.45, 1.62, 5.8, .75, .07, 4.8, INK.dark, SOFT); return b.build();
});
export const carrierGeo = once('carrier', () => {
  const b = builder(); b.plate([...sec(.95, -1.35, 1.35, -4.2, 4.5, .4), ...sec(1.75, -1.9, 1.9, -4.9, 4.9, .5)], INK.black, small); b.plate([...sec(1.75, -1.9, 1.9, -4.9, 4.9, .5), ...sec(2.9, -1.3, 1.3, -2.5, 4.4, .35)], INK.coal, small); b.plate([...sec(2.85, -1.1, 1.1, .9, 4.2, .3), ...sec(3.25, -.9, .9, 1.2, 4, .25)], INK.coal, small);
  for (const s of [-1, 1]) { b.plate([[1.72, 1.9, -3.2], [2.1, 1.85, -3], [1.72, 1.9, 4], [2.1, 1.85, 3.8], [1.45, 2.6, -2.1], [1.72, 2.6, -2], [1.45, 2.6, 3.6], [1.72, 2.6, 3.4]].map(([x, y, z]) => [x * s, y, z]), INK.gun, { ...small, panel: .9 }); b.box(s * 2.02, 1.82, .4, .06, .12, 6.4, INK.red, PAINT); b.lamp(s * 1.25, 1.95, -4.72, .5, .16, .1, INK.white); b.lamp(s * 1.3, 2, 4.9, .5, .16, .08, INK.alarm); b.box(s * .55, 2.52, -3.2, .8, .3, .06, INK.glass, METAL, -.95); b.tube(s * .9, 2.95, 4.5, .16, .16, .5, INK.steel, 'z', 10); b.rod([s * 1.1, 2.9, 3.6], [s * 1.3, 5.4, 4.2], .025, INK.steel); for (let i = 0; i < 3; i++) b.tube(s * (1.15 + i * .2), 2.75 - i * .15, -2 + i * .1, .08, .08, .5, INK.dark, 'z', 8, METAL, .4); }
  b.plate([[-1.5, .8, -4.9], [1.5, .8, -4.9], [-1.7, 1.6, -4.8], [1.7, 1.6, -4.8], [-.9, .9, -5.7], [.9, .9, -5.7], [-.9, 1.25, -5.7], [.9, 1.25, -5.7]], INK.gun, { ...small, panel: 0 }); b.box(0, 2.15, 4.86, 1.5, .9, .1, INK.gun, PAINT, .2);
  for (const s of [-1, 1]) for (const z of [-3.2, -1, 1.2, 3.4]) b.wheel(s * 1.72, .8, z, .8, .62, s); return b.build();
});
// 指揮車：拖車頭＋兩層通訊車廂
export const commandGeo = once('command', () => {
  const b = builder(), o = { ...small, panel: 3, gap: .22 }; b.box(0, 1.35, 1, 1.5, .6, 17, INK.dark, METAL);
  b.plate([...sec(1.5, -2, 2, -3, 8.6, .5), ...sec(3.2, -2.4, 2.4, -3.6, 9, .6), ...sec(5, -1.9, 1.9, -2.6, 8.4, .6)], INK.coal, o); b.plate([...sec(5, -1.7, 1.7, -1.2, 7.6, .4), ...sec(5.9, -1.2, 1.2, -.2, 6.8, .4)], INK.black, o);
  b.plate([...sec(1.2, -1.9, 1.9, -8.6, -4, .5), ...sec(2.9, -2, 2, -8.3, -4, .5), ...sec(4.6, -1.5, 1.5, -6.4, -4, .4)], INK.coal, o); b.box(0, 3.72, -7.42, 2.9, .9, .08, INK.glass, METAL, -.8);
  for (const s of [-1, 1]) { b.plate([[2.15, 2, -1.8], [2.75, 2.1, -1.4], [2.15, 2, 7.6], [2.75, 2.1, 7.2], [2.05, 4.1, -1.6], [2.4, 4, -1.2], [2.05, 4.1, 7.4], [2.4, 4, 7]].map(([x, y, z]) => [x * s, y, z]), INK.gun, o); b.box(s * 2.62, 3.1, 2.9, .05, .14, 8, INK.red, PAINT); for (let z = -1; z < 7; z += 1.7) b.lamp(s * 2.35, 4.45, z, .06, .14, .9, INK.amber); b.lamp(s * 1.45, 2.1, -8.72, .6, .2, .1, INK.white); b.lamp(s * 1.6, 2.4, 9, .7, .18, .08, INK.alarm); b.rod([s * 1, 5.8, 6], [s * 1.3, 11, 6.8], .04, INK.steel); b.tube(s * 1.9, 4.1, -3.6, .17, .17, 3, INK.steel, 'y', 12); }
  b.lathe(0, 7.1, 1.6, [[0, -.5], [.5, -.45], [1.3, -.1], [1.9, .55], [1.95, .6], [1.2, .05], [.4, -.2], [0, -.25]], INK.steel, 'y', 28); b.tube(0, 6.2, 1.6, .22, .4, 1.2, INK.gun, 'y', 12); b.rod([0, 6.9, 1.6], [0, 8.3, 1.6], .05, INK.steel); b.lamp(0, 8.4, 1.6, .2, .2, .2, INK.alarm);
  b.plate([[-2.1, .8, -8.6], [2.1, .8, -8.6], [-2.1, 1.9, -8.6], [2.1, 1.9, -8.6], [-1.3, .9, -9.7], [1.3, .9, -9.7], [-1.3, 1.4, -9.7], [1.3, 1.4, -9.7]], INK.gun, { ...small, panel: 0 }); for (const s of [-1, 1]) for (const z of [-7, -4.6, -2.9, 3.2, 5, 6.8]) b.wheel(s * 1.75, .86, z, .86, .74, s); return b.build();
});
// 雙管砲塔：車頂、戰艦側舷、主砲共用（大小用縮放）
export const turretGeo = once('turret', () => {
  const b = builder(3); b.tube(0, .12, 0, 1.15, 1.25, .28, INK.gun, 'y', 24); b.plate([...sec(.25, -1.2, 1.2, -1.5, 1.7, .5), ...sec(.75, -1.35, 1.35, -1.9, 1.9, .55), ...sec(1.4, -.8, .8, -.7, 1.6, .35)], INK.coal, { ...small, panel: .8 });
  for (const s of [-1, 1]) { b.plate([[1.2, .45, -1.2], [1.6, .5, -.9], [1.2, .45, 1.5], [1.6, .5, 1.2], [.95, 1.1, -.9], [1.25, 1.05, -.7], [.95, 1.1, 1.4], [1.25, 1.05, 1.1]].map(([x, y, z]) => [x * s, y, z]), INK.gun, { ...small, panel: .5, bolts: false }); b.box(s * 1.56, .62, .15, .04, .08, 1.6, INK.red, PAINT); b.tube(s * .42, .78, -2, .24, .27, 1, INK.gun, 'z', 16); b.tube(s * .42, .78, -3.4, .12, .15, 2.4, INK.steel, 'z', 16); b.tube(s * .42, .78, -4.5, .2, .2, .5, INK.dark, 'z', 16); for (const q of [-.1, .1]) b.box(s * .42, .78, -4.5 + q, .46, .1, .07, INK.dark, METAL); }
  b.plate([[-.7, .45, -1.7], [.7, .45, -1.7], [-.7, 1.1, -1.5], [.7, 1.1, -1.5], [-.5, .55, -2.2], [.5, .55, -2.2], [-.5, 1, -2.1], [.5, 1, -2.1]], INK.black, { bevel: .05, panel: 0 }); b.box(.45, 1.6, .5, .34, .4, .5, INK.gun, PAINT); b.lamp(.45, 1.62, .24, .22, .2, .05, INK.hot); return b.build();
});
export const droneGeo = once('drone', () => {
  const b = builder(20), o = { bevel: .05, panel: .7, gap: .12, lift: .03, line: .03, bolts: false }; b.plate([[0, .02, -3], [-.42, 0, -1], [.42, 0, -1], [0, .42, -.6], [0, -.28, -.6], [-.36, 0, 2], [.36, 0, 2], [0, .34, 2], [0, -.22, 2]], INK.black, o);
  for (const s of [-1, 1]) { b.plate([[.25, .04, -1.3], [.25, -.1, -1.3], [.3, .05, 1.7], [.3, -.1, 1.7], [3, .1, 1.5], [3, .04, 1.5], [3, .1, 2.1], [3, .04, 2.1]].map(([x, y, z]) => [x * s, y, z]), INK.coal, o); b.plate([[2.92, .05, 1.2], [3.04, .05, 1.2], [2.92, .05, 2.3], [3.04, .05, 2.3], [3, .95, 1.9], [3.1, .95, 1.9], [3, .95, 2.5], [3.1, .95, 2.5]].map(([x, y, z]) => [x * s, y, z]), INK.red, { bevel: .02, panel: 0 }); }
  b.tube(0, .05, 2.1, .3, .36, .5, INK.gun, 'z', 18); b.tube(0, .05, 2.36, .22, .22, .06, INK.hot, 'z', 16, LAMP); b.lamp(0, .1, -2.3, .18, .08, .3, INK.alarm); return b.build();
});

// ---------------------------------------------------------------- 自走砲
export const howitzerGeo = once('howitzer', () => {
  const b = builder(), a = INK.sand; for (const s of [-1, 1]) { b.track(s * 1.95, 1.05, -3.9, 3.9, .82, .9, .5); b.plate([[2.35, 1.5, -4.4], [2.62, 1.45, -4.2], [2.35, 1.5, 4.6], [2.62, 1.45, 4.4], [1.9, 2.15, -4.6], [2.3, 2.1, -4.3], [1.9, 2.15, 4.7], [2.3, 2.1, 4.5]].map(([x, y, z]) => [x * s, y, z]), a, small); b.lamp(s * 1.25, 1.95, -5.2, .42, .2, .1, INK.white); b.lamp(s * 1.5, 1.9, 4.95, .4, .16, .08, INK.alarm); b.rod([s * 1.1, 1.5, 4.6], [s * 1.5, .3, 6.9], .16, INK.steel); b.tube(s * 1.35, 2.55, 3.9, .2, .2, .9, INK.gun, 'z', 12); }
  b.plate([...sec(.75, -1.4, 1.4, -4.2, 4.5, .3), ...sec(1.5, -1.45, 1.45, -5.2, 4.9, .4), ...sec(2.35, -1.9, 1.9, -3, 4.7, .4)], a, small); b.plate([[-2.2, .05, 6.7], [2.2, .05, 6.7], [-2.2, 1, 6.9], [2.2, 1, 6.9], [-2, .1, 7.2], [2, .1, 7.2], [-2, .9, 7.15], [2, .9, 7.15]], INK.gun, { bevel: .05, panel: 0 }); for (let i = -3; i < 4; i++) b.box(i * .5, 2.42, -2.2, .3, .08, 1.1, INK.dark, METAL); return b.build();
});
export const barrelGeo = once('barrel', () => {
  const b = builder(3), a = INK.sand; b.tube(0, .05, .3, 1.75, 1.85, .3, INK.gun, 'y', 26); b.plate([...sec(.2, -1.75, 1.75, -2, 3.2, .5), ...sec(1.3, -1.95, 1.95, -2.3, 3.4, .6), ...sec(2.6, -1.3, 1.3, -1, 3, .4)], a, { ...small, panel: 1.2 }); b.plate([[-.9, .6, -2.1], [.9, .6, -2.1], [-.9, 2.3, -1.5], [.9, 2.3, -1.5], [-.7, .8, -2.9], [.7, .8, -2.9], [-.7, 2, -2.5], [.7, 2, -2.5]], INK.gun, { ...small, panel: 0 });
  for (const s of [-1, 1]) { b.box(s * 1.98, 1.35, .7, .05, .5, 1.7, INK.red, PAINT); for (let i = 0; i < 4; i++) b.tube(s * (1.5 + i * .12), 2 - i * .1, -1.5, .1, .1, .6, INK.dark, 'z', 10, METAL, .5); b.box(s * 1.4, 2.1, 3.2, .8, .9, .7, INK.gun, PAINT); } b.tube(.6, 2.8, 1.2, .5, .55, .3, INK.gun, 'y', 18); b.plate([...sec(2.6, -1.1, -.3, .4, 1.4, .15), ...sec(3.2, -1, -.4, .5, 1.3, .12)], INK.gun, { bevel: .04, panel: 0 }); b.lamp(-.7, 2.95, .42, .4, .22, .05, INK.hot); b.rod([1.1, 2.6, 2.7], [1.3, 6.4, 3.1], .03, INK.steel);
  const t = builder(6); t.lathe(0, 0, 0, [[.0, 2.2], [.62, 2.1], [.62, -.4], [.5, -.7], [.5, -3.2], [.36, -3.4], [.3, -10.2], [.3, -10.4]].map(([r, h]) => [r, h]), INK.sand, 'z', 24, PAINT); for (const z of [-1, -2.4]) t.tube(0, 0, z, .58, .58, .22, INK.steel, 'z', 24); t.tube(0, 0, -6.6, .44, .44, 1.1, INK.gun, 'z', 20); for (const s of [-1, 1]) { t.tube(s * .55, .42, -1.3, .13, .13, 3.4, INK.steel, 'z', 12); t.box(s * .42, 0, -10.9, .3, .62, .22, INK.dark, METAL); t.box(s * .42, 0, -11.5, .3, .62, .22, INK.dark, METAL); } t.tube(0, 0, -11.2, .42, .42, 1.5, INK.dark, 'z', 20); return [b.build(), t.build()];
});

// ---------------------------------------------------------------- 陸上戰艦：四組履帶、撞角船首、往後收的艦橋
export const SHIP = { W: 12, L: 27, deck: 13.4, guns: [[0, 13.3, -13.2, 2.1], [0, 16.7, -3.4, 2.1], [-9.3, 11.3, -11, 1.3], [9.3, 11.3, -11, 1.3], [-9.3, 11.3, 6.5, 1.3], [9.3, 11.3, 6.5, 1.3]], cores: [[-4.9, 14.6, 19], [4.9, 14.6, 19]] };
export const shipGeo = once('ship', () => {
  const b = builder(-1), K = INK.black, A = INK.coal, G = INK.gun, P = (pts, t, o = big) => b.plate(pts, t, o), both = (pts, t, o = big) => b.plate(pts, t, { ...o, both: true }), fine = { ...big, bevel: .12, panel: 3, gap: .3, lift: .1, line: .1 };
  // 船身：底艙、中段、斜甲板
  P([...sec(4.2, -4.6, 4.6, -17, 20, 2), ...sec(8, -7.6, 7.6, -21, 24, 2.6)], K); P([...sec(8, -8.4, 8.4, -21.5, 24.5, 3), ...sec(10.6, -9.6, 9.6, -20, 24, 3), ...sec(13.2, -6.6, 6.6, -17.5, 21.5, 2.2)], A);
  // 撞角：中間一片尖脊、兩側顎甲
  P([[-6.4, 8.2, -19], [6.4, 8.2, -19], [-5, 13, -16.5], [5, 13, -16.5], [-5.4, 4.4, -17], [5.4, 4.4, -17], [-.7, 5.4, -32], [.7, 5.4, -32], [-.5, 8.6, -30], [.5, 8.6, -30]], K); P([[-1, 9, -29.5], [1, 9, -29.5], [-1.5, 13.3, -17], [1.5, 13.3, -17], [-.35, 10.8, -27.5], [.35, 10.8, -27.5], [-.7, 15, -16], [.7, 15, -16]], INK.red, { ...fine, panel: 0 });
  both([[2.2, 4.6, -27.5], [3, 3.4, -25], [6.2, 3, -18], [8.4, 4.2, -17], [2.4, 7.6, -27], [6.4, 9.6, -20.5], [9.2, 9, -18.5], [8.4, 11.4, -16.5]], A); both([[4.4, 3.2, -22], [5.2, 2.4, -21], [6.4, 2.6, -17], [5, 4.6, -21], [6.6, 5, -17.5], [2.9, 2.9, -33.5], [3.2, 3.7, -32]], INK.steel, { ...fine, panel: 0 });
  // 舷側兩段肩甲與砲座
  for (const [z0, z1] of [[-18, -4.6], [-.6, 12.8], [14.2, 23]]) { both([[9, 8.6, z0 + 1], [12, 9, z0 + 2.4], [9, 8.6, z1], [12, 9, z1 - 1], [8.8, 11.2, z0], [11, 11.2, z0 + 1.6], [8.8, 11.2, z1], [11, 11.2, z1 - .6]], A); b.box(11.72, 10.1, (z0 + z1) / 2 + .4, .16, .24, z1 - z0 - 4.4, INK.hot, LAMP, 0, 0, .43); b.box(-11.72, 10.1, (z0 + z1) / 2 + .4, .16, .24, z1 - z0 - 4.4, INK.hot, LAMP, 0, 0, -.43); }
  // 四組履帶艙
  for (const c of [-12, 12]) {
    for (const s of [-1, 1]) { b.track(s * 8.6, 2.35, c - 7.6, c + 7.6, 1.95, 3, 1.15); b.plate([[6.4, 3.4, c - 5], [7.4, 3.4, c - 5], [6.4, 3.4, c + 5], [7.4, 3.4, c + 5], [5, 7.6, c - 4], [7, 8.4, c - 4], [5, 7.6, c + 4], [7, 8.4, c + 4]].map(([x, y, z]) => [x * s, y, z]), G, fine); }
    both(shell([[c - 10.2, 3], [c - 8.4, 5.9], [c + 8.4, 5.9], [c + 10.2, 3.2], [c + 8, 2.4], [c - 8, 2.4]], 10.15, 12, .88), K); both([...sec(4.9, 6.8, 11.6, c - 9.6, c + 9.6, 1.4), ...sec(6.4, 7.4, 11, c - 7.8, c + 7.8, 1.2)], A); for (const s of [-1, 1]) { b.box(s * 11.98, 4.2, c, .12, .32, 9, INK.red, PAINT); for (const z of [-5, 0, 5]) b.tube(s * 9.4, 6.6, c + z, .55, .7, .8, INK.steel, 'y', 14); }
  }
  // 前砲座、主砲背負式座圈
  P([...sec(13, -3.9, 3.9, -18, -8, 1.6), ...sec(13.5, -3.3, 3.3, -17.2, -9, 1.4)], G, fine); P([...sec(13, -4.6, 4.6, -8.4, 2, 1.8), ...sec(16.6, -3, 3, -6.8, .4, 1.2)], A);
  // 艦橋：往後傾的三層
  P([...sec(13, -5.4, 5.4, 1, 17, 1.8), ...sec(17.4, -4.3, 4.3, 3.4, 16, 1.5)], K); P([...sec(17.4, -4, 4, 3.4, 14.6, 1.4), ...sec(21, -3.1, 3.1, 5.6, 14, 1.2)], A); P([[-5.2, 20.6, 6.2], [5.2, 20.6, 6.2], [-3.4, 20.6, 3.3], [3.4, 20.6, 3.3], [-5.2, 20.8, 11], [5.2, 20.8, 11], [-4.4, 23, 7.2], [4.4, 23, 7.2], [-2.8, 23, 5.2], [2.8, 23, 5.2], [-4.2, 23, 10.6], [4.2, 23, 10.6]], K, fine);
  b.box(0, 21.75, 4.1, 5.7, .55, .16, INK.hot, LAMP, -.67); for (const s of [-1, 1]) { b.box(s * 4.2, 21.75, 5.5, 2.5, .5, .16, INK.hot, LAMP, -.5, -s * 1.02); both([[5.1, 15, 6], [6.2, 14.6, 7.5], [5.1, 15, 15], [6.2, 14.6, 14], [4.3, 18.6, 7.6], [4.9, 18.4, 8.6], [4.3, 18.6, 14.4], [4.9, 18.4, 13.6]], G, fine); if (s < 0) break; }
  P([...sec(23, -2.2, 2.2, 6.6, 10.6, .8), ...sec(24, -1.4, 1.4, 7.2, 10, .6)], G, fine); b.tube(0, 27.5, 9, .16, .42, 7.4, INK.steel, 'y', 12); for (const [y, w] of [[26, 2.6], [27.6, 1.8], [29, 1.1]]) { b.rod([-w, y, 9], [w, y, 9], .09, INK.steel); for (const s of [-1, 1]) b.box(s * w, y + .25, 9, .2, .6, .2, INK.gun, PAINT); } b.lamp(0, 31.3, 9, .34, .34, .34, INK.alarm); b.plate([[-1.7, 24.4, 7.6], [1.7, 24.4, 7.6], [-1.5, 25.6, 7.9], [1.5, 25.6, 7.9], [-1.7, 24.4, 8], [1.7, 24.4, 8], [-1.5, 25.6, 8.2], [1.5, 25.6, 8.2]], INK.steel, { bevel: .05, panel: .9, gap: .12, bolts: false });
  // 斜煙囪、後艙散熱口、兩側爐心座
  for (const s of [-1, 1]) { b.tube(s * 2.2, 18.2, 16.8, .95, 1.2, 6, INK.gun, 'y', 20, METAL, .35); b.tube(s * 2.2, 21, 17.86, 1.05, 1.05, .5, INK.dark, 'y', 20, METAL, .35); b.tube(s * 4.9, 13.6, 19, 3.2, 3.5, 1.2, INK.gun, 'y', 28); b.tube(s * 5.6, 12.2, 24.4, 1.2, 1.2, .8, INK.dark, 'z', 20); b.tube(s * 5.6, 12.2, 24.7, .9, .9, .3, INK.hot, 'z', 18, LAMP); }
  P([...sec(5, -5.6, 5.6, 21, 25.6, 1.4), ...sec(11, -5, 5, 22, 25, 1.2)], K); for (let i = 0; i < 7; i++) b.box(0, 5.9 + i * .68, 25.6 - i * .09, 7.6, .3, .5, i % 2 ? INK.dark : INK.steel, METAL, .5); b.lamp(0, 8, 25.4, 6.4, .16, .3, INK.hot);
  // 垂直飛彈井、欄杆、天線、燈
  for (let i = 0; i < 5; i++) for (const z of [-20.2, -18.6]) if (Math.abs(i - 2) < 3 - (z < -19 ? .9 : 0)) b.plate([...sec(12.1, (i - 2) * 1.5 - .62, (i - 2) * 1.5 + .62, z - .6, z + .6, .12), ...sec(13.2, (i - 2) * 1.5 - .55, (i - 2) * 1.5 + .55, z - .5, z + .5, .1)], INK.gun, { bevel: .05, panel: 0 });
  for (const s of [-1, 1]) { for (let z = -8; z < 21; z += 2.4) b.rod([s * 6.5, 13.1, z], [s * 6.5, 14, z], .05, INK.steel, METAL, 6); b.rod([s * 6.5, 14, -8], [s * 6.5, 14, 20.8], .05, INK.steel, METAL, 6); b.rod([s * 6.5, 13.55, -8], [s * 6.5, 13.55, 20.8], .035, INK.steel, METAL, 6); b.lamp(s * 3.9, 9.9, -21.9, 1.3, .36, .2, INK.white); b.rod([s * 4, 23, 10], [s * 6.2, 29, 12.5], .06, INK.steel); } return b.build();
});
export const coreGeo = once('core', () => {
  const b = builder(3); b.lathe(0, 0, 0, [[2.9, -1.3], [2.9, .4], [2.5, 1], [1.9, 1.2], [1.8, .8], [0, .7]], INK.gun, 'y', 28); b.tube(0, .9, 0, 1.6, 1.6, .5, INK.hot, 'y', 24, LAMP); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), Q = (r, t, y) => [c * r - s * t, y, s * r + c * t]; b.plate([Q(2.6, -.5, -1.2), Q(2.6, .5, -1.2), Q(3.3, -.4, -1.1), Q(3.3, .4, -1.1), Q(1.5, -.28, 1.9), Q(1.5, .28, 1.9), Q(2.2, -.3, 1.5), Q(2.2, .3, 1.5)], i % 2 ? INK.coal : INK.red, { bevel: .06, panel: .8, gap: .14, bolts: false }); } return b.build();
});
