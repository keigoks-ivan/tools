// 日本式道路標誌：高速公路綠底案內板、情報板、一般道路藍底路口案內、路口名牌、規制標誌、橫式號誌。
//   一張 2048² 畫布圖集，全部自己畫（地名用拼音對照）；街上的標誌是實例化網格，可被機體踩倒。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { signFont, signKind, onSignType } from './sign-type.mjs?v=2';

const SIZE = 2048, GREEN = '#0b6b4a', BLUE = '#12479b', WHITE = '#f3f4ee', RED = '#c0272d', YELLOW = '#f0b71c', INK = '#17191b';
// 圖格：[x, y, 寬, 高]（畫布像素）。board＝高速 4:1、guide＝路口 4:3、name＝路口名牌 4:1、rule＝規制 1:1
export const SIGN_CELLS = {
  board: Array.from({ length: 6 }, (_, i) => [i % 2 * 1024, (i >> 1) * 256, 1024, 256]),
  name: Array.from({ length: 8 }, (_, i) => [i % 4 * 512, 768 + (i >> 2) * 128, 512, 128]),
  guide: Array.from({ length: 8 }, (_, i) => [i % 4 * 512, 1024 + (i >> 2) * 384, 512, 384]),
  rule: Array.from({ length: 8 }, (_, i) => [i * 256, 1792, 256, 256]),
};
export const JUNCTIONS = [['税関前', 'Zeikan-mae'], ['元町三丁目', 'Motomachi 3'], ['中央広場前', 'Chuo-hiroba-mae'], ['栄町通', 'Sakaemachi-dori'], ['市役所前', 'City Hall'], ['三宮駅前', 'Sannomiya Sta.'], ['浜手通', 'Hamate-dori'], ['港町一丁目', 'Minatomachi 1']];
// 路口案內：直行、左、右。0、1 給往東的車（左＝山側），2、3 給往西的車（左＝海側）
export const GUIDES = [
  [['三宮', 'Sannomiya'], ['北野', 'Kitano'], ['神戸港', 'Kobe Port'], 2],
  [['芦屋', 'Ashiya'], ['新神戸駅', 'Shin-Kobe Sta.'], ['人工島', 'Port Island'], 43],
  [['須磨', 'Suma'], ['神戸港', 'Kobe Port'], ['県庁', 'Pref. Office'], 2],
  [['元町', 'Motomachi'], ['中突堤', 'Naka Pier'], ['湊川', 'Minatogawa'], 28],
];
const uvCell = ([x, y, w, h], inset = 1.5) => [(x + inset) / SIZE, 1 - (y + h - inset) / SIZE, (w - inset * 2) / SIZE, (h - inset * 2) / SIZE];

function paint(c) {
  const text = (s, x, y, px, color = WHITE, max, align = 'center') => { c.font = signFont(signKind(s) === 'road' || /^(出口|速度|落とせ)/.test(s) ? 'road' : 'ud', px, s); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y, max); };
  const round = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const plate = (w, h, bg, edge = WHITE, line = 6, gap = 7) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = edge; c.lineWidth = line; round(gap + line / 2, gap + line / 2, w - 2 * gap - line, h - 2 * gap - line, 20); c.stroke(); };
  const arrow = (x, y, len, a, t = 20, color = WHITE) => {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = color; c.beginPath();
    c.moveTo(-t / 2, 0); c.lineTo(-t / 2, -len + t * 1.5); c.lineTo(-t * 1.35, -len + t * 1.5); c.lineTo(0, -len); c.lineTo(t * 1.35, -len + t * 1.5); c.lineTo(t / 2, -len + t * 1.5); c.lineTo(t / 2, 0); c.closePath(); c.fill(); c.restore();
  };
  // 國道盾牌：圓角倒三角
  const shield = (x, y, s, n) => {
    c.save(); c.translate(x, y); c.lineJoin = 'round';
    for (const [k, col] of [[1, WHITE], [.84, BLUE]]) { c.fillStyle = c.strokeStyle = col; c.lineWidth = s * .34 * k; const a = s * .40 * k, b = s * .42 * k; c.beginPath(); c.moveTo(-a, -b * .62); c.lineTo(a, -b * .62); c.lineTo(0, b * .82); c.closePath(); c.fill(); c.stroke(); }
    text('国道', 0, -s * .30, s * .17); text(String(n), 0, -s * .02, s * .40); text('ROUTE', 0, s * .25, s * .11); c.restore();
  };
  const routeMark = (x, y, w, h, n) => { c.fillStyle = WHITE; round(x, y, w, h, 14); c.fill(); c.fillStyle = GREEN; round(x + 6, y + 6, w - 12, h - 12, 10); c.fill(); text(String(n), x + w / 2, y + h / 2 + 3, h * .72); };
  const at = (cell, draw) => { c.save(); c.translate(cell[0], cell[1]); c.beginPath(); c.rect(0, 0, cell[2], cell[3]); c.clip(); draw(cell[2], cell[3]); c.restore(); };
  c.clearRect(0, 0, SIZE, SIZE);

  // ---- 高速公路
  const [b0, b1, b2, b3, b4, b5] = SIGN_CELLS.board;
  at(b0, (w, h) => { plate(w, h, GREEN); routeMark(38, 62, 116, 116, 5); text('湾岸線', 180, 98, 76, WHITE, 280, 'left'); text('Wangan Route', 182, 168, 40, WHITE, 270, 'left'); c.fillStyle = WHITE; c.fillRect(478, 34, 4, h - 68); text('神戸', 610, 92, 84); text('Kobe', 610, 170, 42); text('須磨', 810, 92, 84); text('Suma', 810, 170, 42); arrow(944, 206, 158, 0, 30); });
  at(b1, (w, h) => { plate(w, h, GREEN); c.fillStyle = WHITE; round(34, 54, 160, 148, 12); c.fill(); text('出口', 114, 106, 62, GREEN); text('EXIT', 114, 168, 42, GREEN); text('神戸中央', 440, 92, 92); text('Kobe-Chuo', 440, 176, 46); text('2', 768, 122, 150); text('km', 880, 148, 72); });
  at(b2, (w, h) => { plate(w, h, GREEN); text('市街地', 190, 92, 88); text('City Center', 190, 174, 42); c.fillStyle = YELLOW; round(388, 48, 232, 160, 12); c.fill(); text('出口', 504, 104, 76, INK); text('EXIT', 504, 172, 46, INK); arrow(698, 208, 172, Math.PI / 4, 34); c.fillStyle = WHITE; c.fillRect(846, 34, 4, h - 68); text('500', 926, 104, 76, WHITE, 130); text('m', 926, 174, 50); });
  at(b3, (w, h) => { plate(w, h, GREEN); text('料金所', 260, 92, 104); text('Toll Gate', 260, 178, 48); text('300 m', 610, 128, 88, WHITE, 230); c.fillStyle = YELLOW; round(752, 38, 238, 180, 10); c.fill(); text('速度', 871, 88, 74, INK); text('落とせ', 871, 168, 68, INK, 210); });
  at(b4, (w, h) => { c.fillStyle = '#5b2a86'; c.fillRect(0, 0, 512, h); c.fillStyle = GREEN; c.fillRect(512, 0, 512, h); c.strokeStyle = WHITE; c.lineWidth = 6; round(10, 10, 492, h - 20, 16); c.stroke(); round(522, 10, 492, h - 20, 16); c.stroke(); text('ETC', 170, 130, 128); text('専用', 390, 130, 88); text('一般', 690, 104, 104); text('現金・カード', 690, 192, 42); arrow(930, 60, 142, Math.PI, 30); });
  at(b5, (w, h) => {        // 電光情報板：黑底點陣字
    c.fillStyle = '#0a0c0c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4c5253'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    text('この先 通行止', w / 2, 82, 92, '#ff9d2e', 920); text('避難車両優先　左側走行', w / 2, 182, 74, '#7dff6a', 920);
    c.fillStyle = 'rgba(6,8,8,.62)'; for (let x = 12; x < w - 12; x += 6) c.fillRect(x, 12, 2, h - 24); for (let y = 12; y < h - 12; y += 6) c.fillRect(12, y, w - 24, 2);
  });

  // ---- 路口名牌
  JUNCTIONS.forEach(([jp, en], i) => at(SIGN_CELLS.name[i], (w, h) => { c.fillStyle = WHITE; c.fillRect(0, 0, w, h); c.fillStyle = BLUE; round(6, 6, w - 12, h - 12, 12); c.fill(); text(jp, w / 2, 50, 64, WHITE, 470); text(en, w / 2, 102, 31, WHITE, 460); }));

  // ---- 路口案內
  GUIDES.forEach(([up, left, right, n], i) => at(SIGN_CELLS.guide[i], (w, h) => {
    plate(w, h, BLUE, WHITE, 6, 6); const y = 214;
    c.fillStyle = WHITE; c.fillRect(w / 2 - 11, 150, 22, h - 168); arrow(w / 2, 216, 112, 0, 24); arrow(w / 2, y, 214, -Math.PI / 2, 22); arrow(w / 2, y, 214, Math.PI / 2, 22);
    text(up[0], w / 2, 48, 54, WHITE, 300); text(up[1], w / 2, 88, 25, WHITE, 300);
    text(left[0], 110, 278, 50, WHITE, 164); text(left[1], 110, 324, 25, WHITE, 176); text(right[0], w - 110, 278, 50, WHITE, 164); text(right[1], w - 110, 324, 25, WHITE, 176);
    shield(w / 2, 286, 92, n);
  }));
  const [, , , , g4, g5, g6, g7] = SIGN_CELLS.guide;
  at(g4, (w, h) => { plate(w, h, BLUE); c.fillStyle = WHITE; for (const x of [172, 340]) for (let y = 30; y < h - 30; y += 60) c.fillRect(x - 4, y, 8, 36); arrow(92, 330, 240, 0, 34); arrow(92, 214, 66, -Math.PI / 2, 26); arrow(256, 330, 240, 0, 34); arrow(420, 330, 240, 0, 34); arrow(420, 214, 66, Math.PI / 2, 26); });
  at(g5, (w, h) => { plate(w, h, BLUE); c.fillStyle = WHITE; round(40, 52, 186, 186, 20); c.fill(); text('P', 133, 152, 176, BLUE); text('駐車場', 362, 104, 74, WHITE, 240); text('Parking', 362, 176, 44); c.fillStyle = '#0c1010'; c.fillRect(40, 266, w - 80, 82); text('← 100m', 150, 308, 48, WHITE); text('満車', 380, 308, 62, '#ff5a3c'); });
  at(g6, (w, h) => {
    plate(w, h, '#0f7a46'); c.fillStyle = WHITE; round(30, 60, 176, 176, 14); c.fill(); c.strokeStyle = c.fillStyle = '#0f7a46'; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.arc(128, 98, 15, 0, 7); c.fill(); for (const p of [[[122, 124], [104, 160], [66, 170]], [[104, 160], [138, 180], [128, 216]], [[122, 126], [152, 144], [174, 130]], [[122, 126], [92, 124], [78, 144]]]) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
    c.beginPath(); c.arc(118, 236, 44, Math.PI, 0); c.fill(); text('広域避難場所', 356, 112, 46, WHITE, 280); text('Evacuation Area', 356, 170, 31, WHITE, 270); text('中央広場', 230, 298, 66, WHITE, 330); arrow(446, 350, 104, 0, 28);
  });
  at(g7, (w, h) => { c.fillStyle = WHITE; c.fillRect(0, 0, w, h); c.strokeStyle = BLUE; c.lineWidth = 8; round(12, 12, w - 24, h - 24, 18); c.stroke(); text('緊急交通路', w / 2, 74, 74, BLUE, 450); c.fillStyle = RED; c.fillRect(34, 124, w - 68, 6); text('大地震発生時', w / 2, 178, 54, INK, 440); text('一般車両通行禁止', w / 2, 250, 56, RED, 450); text('Closed in Disaster', w / 2, 326, 36, INK, 430); });

  // ---- 規制標誌：四十公里、駐車禁止、車輛進入禁止、止まれ、單行、指定方向、橫越行人、信號燈警戒
  const ring = (i, draw) => at(SIGN_CELLS.rule[i], () => { c.translate(128, 128); draw(); });
  const disc = (r, col) => { c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); };
  ring(0, () => { disc(122, WHITE); disc(116, RED); disc(88, WHITE); text('40', 0, 6, 112, BLUE, 132); });
  ring(1, () => { disc(122, WHITE); disc(116, RED); disc(92, BLUE); c.save(); c.rotate(Math.PI / 4); c.fillStyle = RED; c.fillRect(-96, -13, 192, 26); c.restore(); });
  ring(2, () => { disc(122, WHITE); disc(116, RED); c.fillStyle = WHITE; c.fillRect(-82, -20, 164, 40); });
  ring(3, () => { c.lineJoin = 'round'; for (const [k, col] of [[1, WHITE], [.93, RED]]) { c.fillStyle = c.strokeStyle = col; c.lineWidth = 26 * k; c.beginPath(); c.moveTo(-104 * k, -84 * k); c.lineTo(104 * k, -84 * k); c.lineTo(0, 100 * k); c.closePath(); c.fill(); c.stroke(); } text('止まれ', 0, -46, 48); text('STOP', 0, 8, 38); });
  ring(4, () => { c.fillStyle = WHITE; c.fillRect(-124, -58, 248, 116); c.fillStyle = BLUE; c.fillRect(-117, -51, 234, 102); arrow(-98, 0, 196, Math.PI / 2, 34); });
  ring(5, () => { disc(122, WHITE); disc(116, BLUE); arrow(-26, 84, 158, 0, 30); arrow(-26, 22, 92, Math.PI / 2, 26); });
  ring(6, () => { c.lineJoin = 'round'; c.fillStyle = WHITE; c.fillRect(-122, -122, 244, 244); c.fillStyle = BLUE; c.fillRect(-115, -115, 230, 230); c.fillStyle = WHITE; c.beginPath(); c.moveTo(0, -98); c.lineTo(102, 92); c.lineTo(-102, 92); c.closePath(); c.fill(); c.fillStyle = c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.arc(4, -44, 11, 0, 7); c.fill(); for (const p of [[[2, -24], [-10, 8], [-34, 20]], [[-4, -10], [24, 4], [38, -2]], [[-10, 8], [10, 30], [20, 56]], [[-10, 8], [-26, 34], [-38, 54]]]) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } c.fillStyle = BLUE; for (let x = -76; x < 70; x += 34) c.fillRect(x, 68, 20, 16); });
  ring(7, () => { c.rotate(Math.PI / 4); c.fillStyle = INK; round(-86, -86, 172, 172, 16); c.fill(); c.fillStyle = YELLOW; round(-79, -79, 158, 158, 12); c.fill(); c.rotate(-Math.PI / 4); c.fillStyle = INK; round(-68, -26, 136, 52, 14); c.fill(); [['#1e9e62', -44], [YELLOW, 0], [RED, 44]].forEach(([col, x]) => { c.fillStyle = col; c.beginPath(); c.arc(x, 0, 17, 0, 7); c.fill(); }); });
}

let shared = null;
// 面板用圖集、支架用頂點色；每個實例帶自己的圖格
export function roadSignMaterial() {
  if (shared) return shared;
  const m = new THREE.MeshStandardMaterial({ roughness: .46, metalness: .12, vertexColors: true, alphaTest: .5 });
  if (typeof document !== 'undefined' && document.createElementNS) {
    const c = document.createElement('canvas'); c.width = c.height = SIZE; const ctx = c.getContext('2d');
    if (ctx?.roundRect) { paint(ctx); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 8; m.map.name = 'road-signs'; onSignType(() => { ctx.setTransform(1, 0, 0, 1, 0, 0); paint(ctx); m.map.needsUpdate = true; }); }
  }
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float panel; varying float vPanel;\n#ifdef USE_INSTANCING\nattribute vec4 signCell;\n#endif')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vPanel = panel;
        #if defined(USE_INSTANCING) && defined(USE_MAP)
          vMapUv = signCell.xy + uv * signCell.zw;
        #endif`);
    // 反光膜：迎光時字面仍清楚，不跟著整面牆一起沉進陰影
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPanel;')
      .replace('#include <map_fragment>', 'if (vPanel > .5) {\n#include <map_fragment>\n}')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vPanel > .5) totalEmissiveRadiance += diffuseColor.rgb * .10;');
  };
  m.customProgramCacheKey = () => 'road-signs-v1'; return (shared = m);
}

const part = (g, color, panel = 0) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set(color, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('panel', new THREE.BufferAttribute(new Float32Array(n).fill(panel), 1)); return g;
};
const ZINC = [.47, .49, .49], BACK = [.36, .38, .38], BODY = [.62, .64, .63];
const tube = (r, len, x, y, z, axis = 'y') => { const g = new THREE.CylinderGeometry(r, r * (axis === 'y' ? 1.18 : 1), len, 8, 1, true); if (axis === 'x') g.rotateZ(Math.PI / 2); return part(g.translate(x, y, z), ZINC); };
const face = (w, h, x, y, z) => part(new THREE.PlaneGeometry(w, h).translate(x, y, z), [1, 1, 1], 1);
const slab = (w, h, d, x, y, z, c = BACK) => part(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
// 立桿在原點，橫臂伸向 +x，版面朝 +z。尺寸照實物（公尺）
export function signGeometry(kind) {
  if (kind === 'guide') return mergeGeometries([tube(.15, 7.6, 0, 3.8, 0), tube(.075, 5.6, 2.7, 5.45, 0, 'x'), tube(.075, 5.6, 2.7, 6.95, 0, 'x'), slab(3.6, 2.7, .07, 3.6, 6.2, .13), face(3.6, 2.7, 3.6, 6.2, .175), slab(.5, .9, .4, 0, .45, 0, BODY)]);
  if (kind === 'signal') {
    const parts = [tube(.13, 7.2, 0, 3.6, 0), tube(.065, 5.6, 2.7, 6.35, 0, 'x'), tube(.05, 4.4, 2.2, 6.95, 0, 'x'), slab(1.32, .44, .24, 4.7, 6.0, .06, [.70, .72, .70]), slab(2.0, .5, .06, 2.5, 5.95, .09), face(2.0, .5, 2.5, 5.95, .13), slab(.34, .7, .28, .02, 3.1, .22, BODY)];
    // 橫式三燈：左青、中黃、右赤，上方各一片遮簷
    [[.04, .30, .20], [1.25, .70, .05], [.36, .04, .03]].forEach((c, i) => { const x = 4.29 + i * .41; parts.push(part(new THREE.CircleGeometry(.15, 14).translate(x, 6.0, .19), c), part(new THREE.CylinderGeometry(.17, .17, .26, 10, 1, true, Math.PI * .5, Math.PI).rotateX(Math.PI / 2).translate(x, 6.0, .31), [.2, .22, .22])); });
    return mergeGeometries(parts);
  }
  return mergeGeometries([tube(.038, 3.1, 0, 1.55, 0), slab(.05, .5, .03, 0, 2.7, .03), face(.72, .72, 0, 2.7, .052), part(new THREE.CircleGeometry(.24, 12).rotateY(Math.PI).translate(0, 2.7, .045), BACK)]);
}

// 一次放完一條街的標誌。list：[kind, cell 編號, x, z, ry, y?]
export function placeRoadSigns(world, list) {
  const material = roadSignMaterial(), d = new THREE.Object3D(), out = [];
  for (const kind of ['guide', 'signal', 'rule']) {
    const set = list.filter((s) => s[0] === kind); if (!set.length) continue;
    const g = signGeometry(kind), cells = SIGN_CELLS[kind === 'signal' ? 'name' : kind];
    g.setAttribute('signCell', new THREE.InstancedBufferAttribute(new Float32Array(set.flatMap((s) => uvCell(cells[s[1]]))), 4));
    const m = new THREE.InstancedMesh(g, material, set.length); m.name = 'road-signs-' + kind; m.castShadow = kind !== 'rule'; m.receiveShadow = true;
    set.forEach(([, , x, z, ry, y = 0], i) => {
      d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      world.trample.push({ mesh: [m], i, x, z, y, ry, r: 1.2, kind: 'lamp', down: 0 });
    });
    m.computeBoundingSphere(); world.scene.add(m); out.push(m);
  }
  return out;
}
// 門架上的大版面：[board 編號, x, y, z, rotationY, 寬]，合併成一個網格
export function highwayBoards(root, list) {
  const g = mergeGeometries(list.map(([i, x, y, z, ry, w]) => {
    const p = part(new THREE.PlaneGeometry(w, w / 4), [1, 1, 1], 1).rotateY(ry).translate(x, y, z), uv = p.attributes.uv, c = uvCell(SIGN_CELLS.board[i], 3);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, c[0] + uv.getX(k) * c[2], c[1] + uv.getY(k) * c[3]); return p;
  }));
  const m = new THREE.Mesh(g, roadSignMaterial()); m.name = 'highway-boards'; m.receiveShadow = true; m.userData.fieldGeometry = true; root.add(m); return m;
}
// 沿長街佈置：每個路口前的案內板、路口號誌與名牌、路側規制標誌。日本靠左行，標誌立在行進方向的左側
export function stripSigns(S, { r, skip }) {
  const B = 120, list = [], add = (kind, cell, x, z, ry) => { if (!skip(x, z)) list.push([kind, cell, x, z, ry]); };
  for (let i = S.roads.i0; i <= S.roads.i1; i++) for (let j = S.roads.j0; j <= S.roads.j1; j++) {
    const x = i * B, z = j * B, n = Math.abs(i * 3 + j * 5);
    // 往東（+x）的車看 −x 面、立在北側；往西相反。臂伸向車道中央
    add('signal', n % 8, x + 15.6, z - 14.6, -Math.PI / 2); add('signal', n % 8, x - 15.6, z + 14.6, Math.PI / 2);
    if ((i + j) % 2 === 0) { add('guide', [0, 1, 4, 6][(n >> 1) % 4], x - 36, z - 15.4, -Math.PI / 2); add('guide', [2, 3, 7, 5][(n >> 1) % 4], x + 36, z + 15.4, Math.PI / 2); }
    for (const [k, dx, dz, ry] of [[0, -52, -15.7, -Math.PI / 2], [1, 58, 15.7, Math.PI / 2], [6, -21, -15.7, -Math.PI / 2], [7, 66, -15.7, -Math.PI / 2], [3, 15.7, -23, 0], [2, -15.7, 24, Math.PI], [5, -29, 15.7, Math.PI / 2]]) if (r() < .55) add('rule', k, x + dx, z + dz, ry);
  }
  return list;
}
