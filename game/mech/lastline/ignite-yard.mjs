// 第三章修船棚裡的東西：發電機拖板、接到蒼焰的粗電纜、龍骨墩、立起來的螺旋槳、切開的船首、北門鐵捲門。
// 位置同時給畫面、碰撞、敵人站位和關卡邏輯用。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const POWER = { x: 40, z: 82, use: [40, 84.1] };                                                  // 發電機；玩家站在北側操作
export const KEELS = [[30.4, 77.4, 0], [49.6, 77.4, 0], [35.4, 70.4, 0], [45.6, 69.2, 0], [27.6, 86.6, 1], [53, 87.4, 1], [40.4, 63.4, 0], [24.4, 60.4, 1], [55.6, 63.6, 1]];   // [x, z, 直擺]
export const SCREW = { x: 58.2, z: 72.6, y: 3.35, r: 3.1 };
export const BOW = { x: 24, z: 97, len: 8.4, h: 8.6 };
export const ROPES = [[24, 72.6], [55, 78], [31, 87.4], [50, 92.8], [34, 62], [46.8, 80.8]];                         // 屋頂垂降點
const iron = [.40, .43, .45], zinc = [.80, .83, .82], amber = [.95, .56, .10], ink = [.09, .10, .11], olive = [.52, .60, .38], wood = [.86, .60, .36], cement = [.92, .91, .86];

// 交給 port-scenery 的 part 使用：box／strip／bar 和其他章節相同
export function yardParts({ box, strip, bar, collider }) {
  // 發電機拖板：兩部機組、排氣管、控制盤（朝北）、警示燈
  const { x, z } = POWER;
  collider(x - 2.9, x + 2.9, 0, 1.95, z - 1.15, z + 1.15);
  box(x, .32, z, 6, .2, 2.4, iron); for (const s of [-2.3, 0, 2.3]) for (const d of [-.95, .95]) box(x + s, .12, z + d, .5, .24, .22, ink);
  for (const s of [-1.45, 1.45]) {
    box(x + s, 1.16, z, 2.6, 1.5, 2.1, olive); box(x + s, 1.95, z, 2.5, .1, 2, iron);
    for (let i = 0; i < 9; i++) { box(x + s - 1 + i * .25, 1.2, z - 1.07, .09, .95, .05, ink); }
    bar([x + s, 1.95, z - .5], [x + s, 2.75, z - .5], .1, iron); bar([x + s, 2.75, z - .5], [x + s, 2.95, z - .9], .1, iron);
    for (const e of [-1.3, 1.3]) box(x + s + e, 1.16, z, .06, 1.56, 2.16, amber);
  }
  box(x, 1.36, z + 1.1, 1.3, .92, .2, zinc); box(x, 1.36, z + 1.21, 1.12, .74, .04, ink);
  box(x - .28, 1.5, z + 1.235, .42, .3, .02, [.5, 3.1, 3.7]); for (let i = 0; i < 4; i++) box(x + .16 + i * .1, 1.52, z + 1.24, .06, .22, .03, i < 3 ? [.4, 2.6, 1.1] : [4, .7, .2]);
  box(x + .3, 1.18, z + 1.26, .1, .3, .1, [2.6, .26, .1]); box(x, .95, z + 1.24, .9, .06, .06, amber);
  for (const s of [-2.8, 2.8]) { bar([x + s, 1.9, z], [x + s, 2.6, z], .035, iron); box(x + s, 2.68, z, .2, .18, .2, [5, 1.7, .2]); }
  for (let i = 0; i < 14; i++) strip(x - 3.1 + i * .48, z + 1.62, .3, .16, i % 2 ? amber : ink, .024);
  // 龍骨墩：混凝土底、木頭墊塊、側面油漆編號條
  KEELS.forEach(([a, c, turn], i) => {
    const w = turn ? 1 : 2.9, d = turn ? 2.9 : 1; collider(a - w / 2, a + w / 2, 0, 1.16, c - d / 2, c + d / 2);
    box(a, .42, c, w, .84, d, cement); for (const s of [-1, 0, 1]) box(a + (turn ? 0 : s * .95), .95, c + (turn ? s * .95 : 0), turn ? .96 : .8, .22, turn ? .8 : .96, wood);
    box(a, 1.11, c, w * .97, .1, d * .8, wood); box(a, .5, c, w + .01, .16, d + .01, i % 2 ? amber : [.5, .12, .07]);
  });
  // 螺旋槳的支架
  const S = SCREW; for (const s of [-1, 1]) { bar([S.x + s * 2.1, .1, S.z + .9], [S.x + s * .3, S.y, S.z + .75], .14, amber); bar([S.x + s * 2.1, .1, S.z + 1.6], [S.x + s * .3, S.y, S.z + 1.5], .14, amber); }
  box(S.x, .12, S.z + 1.2, 5, .24, 1.5, iron); collider(S.x - 2.5, S.x + 2.5, 0, .24, S.z + .45, S.z + 1.95); collider(S.x - .7, S.x + .7, S.y - 1.9, S.y + .9, S.z - .5, S.z + 1.6); collider(S.x - 1.7, S.x + 1.7, .2, 2.4, S.z - .35, S.z + .35);
  // 切開的船首：肋骨和墊木
  const B = BOW; for (let i = 0; i < 5; i++) box(B.x - 3.2 + i * 1.6, .3, B.z, .5, .6, 3.6, wood); collider(B.x - B.len / 2, B.x + B.len / 2 - 1.2, 0, 4.4, B.z - 1.5, B.z + 1.5);
  // 北面的鐵捲門：這一章一直關著
  collider(33.6, 46.4, 0, 5, 111.2, 111.5); for (let i = 0; i < 15; i++) box(40, .17 + i * .33, 111.34 + (i % 2) * .04, 12.8, .3, .1, [.26, .29, .30]); for (let i = 0; i < 16; i++) box(34 + i * .8, .35, 111.27, .4, .5, .03, i % 2 ? amber : ink);
  // 滾輪電纜盤與鋼板堆
  for (const [a, c] of [[33.4, 84.8], [47.4, 85.6]]) { collider(a - .8, a + .8, 0, 1.5, c - .55, c + .55); for (const d of [-.5, .5]) bar([a, .78, c + d - .04], [a, .78, c + d + .04], .78, wood); bar([a, .78, c - .46], [a, .78, c + .46], .46, ink); }
  collider(60.4, 63.4, 0, .95, 104.4, 107.4); for (let i = 0; i < 8; i++) box(61.9 + (i % 3) * .07, .1 + i * .11, 105.9 - (i % 2) * .08, 3, .08, 3, i % 3 ? iron : [.33, .19, .12]);
}

const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// 五葉螺旋槳：葉面有扭轉和弧度
function screwGeometry() {
  const list = [], P = [], I = [], nu = 12, nv = 7, R = SCREW.r;
  for (let b = 0; b < 5; b++) {
    const a0 = b / 5 * Math.PI * 2 + .3, start = P.length / 3;
    for (let side = 0; side < 2; side++) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, r = .5 + u * (R - .5), w = Math.sin(Math.min(1, u * .86 + .16) * Math.PI) ** .6 * .84, s = (j / nv - .5) * 2, tw = .95 - u * .62, skew = u * u * .5, thick = (.11 - .085 * u) * Math.sqrt(Math.max(0, 1 - s * s));
      const along = s * w + skew, a = a0 + along * Math.cos(tw) / Math.max(r, .6); P.push(Math.cos(a) * r, Math.sin(a) * r, along * Math.sin(tw) * .72 + (side ? -thick : thick));
    }
    const row = nv + 1, half = (nu + 1) * row; for (let side = 0; side < 2; side++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = start + side * half + i * row + j; side ? I.push(q, q + 1, q + row, q + 1, q + row + 1, q + row) : I.push(q, q + row, q + 1, q + 1, q + row, q + row + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const f = g.toNonIndexed(); f.deleteAttribute('uv'); list.push(f);
  for (const h of [new THREE.CylinderGeometry(.62, .7, 1.5, 28).rotateX(Math.PI / 2), new THREE.SphereGeometry(.62, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0, -.74)]) { const k = h.toNonIndexed(); k.deleteAttribute('uv'); list.push(k); }
  return mergeGeometries(list);
}
// 船首的一段：外板是兩片往前收攏的曲面，水線以下紅漆、以上深藍，背面看得到肋骨
function bowGeometry() {
  const { len, h } = BOW, list = [], nu = 16, nv = 12;
  const at = (u, v, s) => { const y = .6 + v * (h - .6), flare = .55 + .75 * v, k = Math.pow(1 - u, .55); return [(-.5 + u * (1 + .16 * v)) * len, y, s * 1.55 * flare * k]; };
  for (const s of [-1, 1]) {
    const P = [], C = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = at(i / nu, j / nv, s), rust = .8 + .25 * Math.sin(i * 2.7 + j * 5.1) * Math.sin(j * 1.9 + i); P.push(...p); const c = p[1] < 3.3 ? [.36, .07, .045] : p[1] < 3.62 ? [.62, .62, .58] : [.045, .09, .15]; C.push(...c.map((q) => q * rust)); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = i * (nv + 1) + j, d = q + nv + 1; s > 0 ? I.push(q, d, q + 1, q + 1, d, d + 1) : I.push(q, q + 1, d, q + 1, d + 1, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); list.push(g.toNonIndexed());
    for (let r = 0; r < 6; r++) for (let j = 0; j < 6; j++) { const a = V(...at(r * .15 + .01, j / 6, s * .95)), b = V(...at(r * .15 + .01, (j + 1) / 6, s * .95)), d = b.clone().sub(a), L = d.length(), k = new THREE.BoxGeometry(.09, L + .05, .22).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...a.add(b).multiplyScalar(.5).toArray()); k.deleteAttribute('uv'); list.push(paint(k.toNonIndexed(), [.30, .13, .07])); }
  }
  for (const y of [2.7, 4.9, 7.1]) { const v = (y - .6) / (h - .6), k = new THREE.BoxGeometry(len * .8, .08, 2.3 * (.55 + .75 * v)).translate(-len * .1, y, 0); k.deleteAttribute('uv'); list.push(paint(k.toNonIndexed(), [.24, .14, .09])); }
  return mergeGeometries(list);
}

// 從發電機沿地面接到機架的兩條粗電纜；電力是沿著電纜跑的亮段
export function createYard(root) {
  const metal = new THREE.MeshStandardMaterial({ color: 0xb07a34, roughness: .34, metalness: .85 }), screw = new THREE.Mesh(screwGeometry(), metal); screw.position.set(SCREW.x, SCREW.y, SCREW.z); screw.name = '螺旋槳';
  const bow = new THREE.Mesh(bowGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .2, side: THREE.DoubleSide })); bow.position.set(BOW.x, 0, BOW.z); bow.name = '切開的船首';
  const run = { t: { value: 0 }, k: { value: 0 } }, wire = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: .6 });
  wire.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { runT: run.t, runK: run.k }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun=uv.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRun;uniform float runT,runK;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rp=fract(vRun*5.-runT);totalEmissiveRadiance+=vec3(.25,1.5,2.4)*runK*(smoothstep(.80,.97,rp)*smoothstep(1.,.98,rp)*1.5+.006);'); };
  wire.customProgramCacheKey = () => 'ignite-wire';
  const cables = [-1, 1].flatMap((s) => [0, 1].map((n) => { const c = new THREE.CatmullRomCurve3([[40 + s * (2.9 - n * .3), .9, 82.4], [40 + s * (3.5 + n * .4), .12, 83], [40 + s * (4.6 + n * .7), .085, 87.5], [40 + s * (3.2 + n * .9), .085, 93], [40 + s * (4.4 + n * .5), .46, 97.6], [40 + s * (5.1 + n * .35), .9, 100.2], [40 + s * 5.4, 2.6, 101.6]].map((p) => V(...p))); return new THREE.TubeGeometry(c, 60, .085, 8); }));
  const wires = new THREE.Mesh(mergeGeometries(cables), wire); wires.name = '電纜';
  for (const o of [screw, bow, wires]) { o.castShadow = o.receiveShadow = true; root.add(o); }
  return { run, screw, bow, wires };
}
