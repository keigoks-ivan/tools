// 室內家具：櫃台、櫃子、病床、推床、隔簾桿。碰撞盒照原本的尺寸，這裡只畫外型。
//   沿用關卡現有的兩個材質桶，不多花 draw call：烤漆 landmarkPaint（顏色走頂點色）、光面金屬 carMetal
import * as THREE from 'three';

// 室內隔間的清玻璃：看得到後面，只留一點反光；list＝[x0,x1,y0,y1,z0,z1]
export function panes(list) {
  const pane = new THREE.MeshStandardMaterial({ color: 0x24302e, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 0.8 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), pane, list.length), M = new THREE.Matrix4();
  list.forEach(([x0, x1, y0, y1, z0, z1], i) => mesh.setMatrixAt(i, M.makeScale(x1 - x0, y1 - y0, z1 - z0).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)));
  mesh.name = 'store-panes'; mesh.userData.noAO = true; mesh.receiveShadow = false; mesh.computeBoundingSphere();
  return mesh;
}
// 顏色是線性值；室內燈很亮，超過 .5 就會曝成一片白
const STEEL = [.5, .52, .53], KICK = [.022, .023, .025], CREAM = [.27, .25, .205], TOP = [.075, .078, .08], SHEET = [.46, .47, .455];

// 倒角方塊：24 個頂點、44 個三角形，倒角共用面法線，看起來是圓邊；太小的零件用普通方塊
function chamfer(w, h, d, r) {
  if (r <= .006) return new THREE.BoxGeometry(w, h, d);
  const H = [w / 2, h / 2, d / 2], p = [], n = [], uv = [], ix = [], id = {};
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) {
    const c = [0, 0, 0], m = [0, 0, 0], B = (a + 1) % 3, C = (a + 2) % 3; c[a] = s * H[a]; c[B] = u * (H[B] - r); c[C] = v * (H[C] - r); m[a] = s;
    const g = [0, 0, 0]; g[a] = s; g[B] = u; g[C] = v; id[a + '|' + g] = p.length / 3; p.push(...c); n.push(...m); uv.push(c[B], c[C]);
  }
  const at = (a, g) => id[a + '|' + g], tri = (i, j, k) => {
    const P = (q) => new THREE.Vector3(p[q * 3], p[q * 3 + 1], p[q * 3 + 2]), A = P(i), N = P(j).sub(A).cross(P(k).sub(A)); ix.push(...(N.dot(A.add(P(j)).add(P(k))) < 0 ? [i, k, j] : [i, j, k]));
  }, quad = (q) => { tri(q[0], q[1], q[2]); tri(q[1], q[3], q[2]); };
  for (let a = 0; a < 3; a++) {
    const B = (a + 1) % 3, C = (a + 2) % 3, mk = (x, y, z) => { const g = [0, 0, 0]; g[a] = x; g[B] = y; g[C] = z; return g; };
    for (const s of [-1, 1]) quad([mk(s, -1, -1), mk(s, 1, -1), mk(s, -1, 1), mk(s, 1, 1)].map((g) => at(a, g)));
    for (const s of [-1, 1]) for (const t of [-1, 1]) quad([at(B, mk(-1, s, t)), at(C, mk(-1, s, t)), at(B, mk(1, s, t)), at(C, mk(1, s, t))]);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(at(0, [x, y, z]), at(1, [x, y, z]), at(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}

// 一排病歷夾：一本一本，高低、深淺、顏色都不一樣，偶爾缺幾本。沿 z 排，兩面都看得到
const SPINES = [[.42, .4, .33], [.33, .36, .32], [.16, .24, .23], [.3, .2, .13], [.46, .43, .38], [.12, .16, .2]];
export function binders(b, x0, x1, y, z0, z1, seed = 1) {
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; seed = Math.max(1, Math.floor(seed * 7919)); r();
  for (let z = z0; z < z1 - .05;) {
    const w = Math.min(.055 + r() * .075, z1 - z); if (r() < .13) { z += w * (1 + r() * 2); continue; }
    const h = .21 + r() * .09, c = SPINES[Math.floor(r() * SPINES.length)], k = .75 + r() * .5, d = r() * .03, t = c.map((v) => v * k);
    b.deco('landmarkPaint', x0 + d, x1 - d, y, y + h, z + .003, z + w - .003, { tint: t, skip: 'ny' });
    if (r() < .6) b.deco('landmarkPaint', x0 + d - .002, x1 - d + .002, y + h * .55, y + h * .78, z + .012, z + w - .012, { tint: [.62, .6, .54], skip: 'ny py nz pz' });
    z += w;
  }
}
export function furnisher(b, solid) {
  const PAINT = 'landmarkPaint', METAL = b.B.carMetal ? 'carMetal' : 'metal';
  const one = { shade: 1 };
  // 倒圓角的方塊，用兩個對角座標
  const rb = (mat, x0, x1, y0, y1, z0, z1, r, tint) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    b.mesh(mat, chamfer(w, h, d, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, { ...one, tint });
  };
  // 兩點之間的圓管
  const tube = (ax, ay, az, bx, by, bz, r = .014, tint = STEEL) => {
    const A = new THREE.Vector3(ax, ay, az), D = new THREE.Vector3(bx, by, bz).sub(A), L = D.length();
    const g = new THREE.CylinderGeometry(r, r, L, r < .01 ? 4 : 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()));
    b.mesh(METAL, g, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 0, { ...one, tint });
  };
  // 一面門板或抽屜：沿 a（長邊）排 n 片，中間留縫；handle＝有沒有把手
  function fronts(axis, sign, face, a0, a1, y0, y1, n, rows, tint, handle) {
    const w = (a1 - a0) / n, hh = (y1 - y0) / rows, out = face + sign * .014;
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const p0 = a0 + i * w + .004, p1 = p0 + w - .008, q0 = y0 + j * hh + .004, q1 = q0 + hh - .008, lo = Math.min(face - sign * .004, out), hi = Math.max(face - sign * .004, out);
      const k = .93 + .07 * Math.sin(i * 2.7 + j * 1.9 + a0), t = tint.map((v) => v * k);
      if (axis === 'x') rb(PAINT, p0, p1, q0, q1, lo, hi, .005, t); else rb(PAINT, lo, hi, q0, q1, p0, p1, .005, t);
      if (!handle) continue;
      const m = (p0 + p1) / 2, y = rows > 1 ? (q0 + q1) / 2 + hh * .2 : q1 - .09, o = out + sign * .022;
      if (axis === 'x') rb(METAL, m - .06, m + .06, y - .006, y + .006, Math.min(out, o), Math.max(out, o), .003, STEEL);
      else rb(METAL, Math.min(out, o), Math.max(out, o), y - .006, y + .006, m - .06, m + .06, .003, STEEL);
    }
  }
  // 櫃台：內縮的踢腳、分片面板、不鏽鋼飾條、圓邊檯面；back＝工作人員那一側（'z1'…），有門和把手
  function counter(x0, x1, z0, z1, h, { tint = CREAM, top = TOP, back = 'z1', lip = .06, base = h } = {}) {
    solid.add({ x0, x1, y0: 0, y1: base, z0, z1, mat: 'paint2' });
    const i = .022, yb = .11, yt = h - .045;
    rb(PAINT, x0 + .07, x1 - .07, .001, yb + .01, z0 + .07, z1 - .07, .004, KICK);
    rb(PAINT, x0 + i, x1 - i, yb, yt, z0 + i, z1 - i, .006, tint.map((v) => v * .55));
    const nx = Math.max(1, Math.round((x1 - x0) / .78)), nz = Math.max(1, Math.round((z1 - z0) / .78)), y1 = yt - .06;
    for (const [ax, sg, face, a0, a1, n, id] of [['x', -1, z0 + i, x0 + i, x1 - i, nx, 'z0'], ['x', 1, z1 - i, x0 + i, x1 - i, nx, 'z1'], ['z', -1, x0 + i, z0 + i, z1 - i, nz, 'x0'], ['z', 1, x1 - i, z0 + i, z1 - i, nz, 'x1']])
      fronts(ax, sg, face, a0, a1, yb + .015, y1, n, 1, tint, id === back);
    rb(METAL, x0 + .012, x1 - .012, y1 + .012, y1 + .03, z0 + .012, z1 - .012, .004, STEEL);
    rb(PAINT, x0 - lip, x1 + lip, yt, h, z0 - lip, z1 + lip, .016, top);
  }
  // 小櫃子：抽屜朝 side
  function cabinet(x0, x1, z0, z1, h, { tint = CREAM, side = 'z0', rows = 3, n = 1, mat = 'metal' } = {}) {
    solid.add({ x0, x1, y0: 0, y1: h, z0, z1, mat });
    rb(PAINT, x0 + .04, x1 - .04, .001, .07, z0 + .04, z1 - .04, .004, KICK);
    rb(PAINT, x0 + .016, x1 - .016, .06, h - .02, z0 + .016, z1 - .016, .006, tint.map((v) => v * .8));
    const ax = side[0] === 'z' ? 'x' : 'z', face = { x0: x0 + .016, x1: x1 - .016, z0: z0 + .016, z1: z1 - .016 }[side];
    fronts(ax, side[1] === '0' ? -1 : 1, face, (ax === 'x' ? x0 : z0) + .016, (ax === 'x' ? x1 : z1) - .016, .075, h - .03, n, rows, tint, true);
    rb(PAINT, x0, x1, h - .024, h, z0, z1, .008, TOP);
  }
  const wheel = (x, z, r = .055) => { b.mesh(PAINT, new THREE.CylinderGeometry(r, r, .03, 10).rotateZ(Math.PI / 2), x, r, z, 0, { ...one, tint: KICK }); tube(x, r, z, x, r * 2 + .04, z, .012); };
  // 折在床尾、垂到兩側的被子：沿寬度走弧長，超過床緣就往下垂
  function blanket(x, z0, z1, y, half, tint, seed) {
    const nx = 12, nz = 5, g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, v = p.getY(i) + .5, s = u * (half + .23), over = Math.max(0, Math.abs(s) - half), z = z0 + (z1 - z0) * v;
      const wr = Math.sin(z * 17 + s * 5 + seed) * .007 + Math.sin(z * 7.3 - s * 11 + seed * 2) * .008;
      const hang = over / .23;
      p.setXYZ(i, Math.sign(s) * (Math.min(Math.abs(s), half) + .016 * Math.min(1, hang * 4) + hang * (.012 + .02 * Math.sin(z * 15 + seed))), y + .014 + wr * (1 - hang) - over + (v > .93 ? .012 : 0), z);
    }
    g.computeVertexNormals();
    b.mesh('canvas', g, x, 0, 0, 0, { ...one, tint });
  }
  // 病床：可推的鋼架、床頭尾板、側欄、床墊、枕頭；made＝蓋著被子（false：掀到一邊，空床）
  function bed(x, z0, z1, { made = true, head = true } = {}) {
    solid.add({ x0: x - .5, x1: x + .5, y0: 0, y1: .6, z0, z1, mat: 'metal' });
    const s = x * 1.7 + z0;
    for (const e of [-1, 1]) {
      const X = x + e * .45;
      tube(X, .47, z0 + .04, X, .47, z1 - .06, .021); tube(X, .24, z0 + .16, X, .24, z1 - .2, .014);
      for (const z of [z0 + .14, z1 - .2]) { wheel(X, z); tube(X, .14, z, X, .47, z, .016); }
      // 側欄：三根橫管、放低的一側
      const y = e > 0 ? .62 : .82, a = z0 + .62, c = z1 - .5;
      for (const d of [0, .1, .2]) tube(X + e * .035, y - d, a, X + e * .035, y - d, c, .009);
      for (const z of [a, (a + c) / 2, c]) tube(X + e * .035, y + .005, z, X + e * .035, y - .3, z, .011);
    }
    for (const z of [z0 + .14, z1 - .2]) tube(x - .45, .3, z, x + .45, .3, z, .014);
    rb(METAL, x - .44, x + .44, .485, .515, z0 + .06, z1 - .08, .006, STEEL.map((v) => v * .7));
    for (const [z, h] of [[z0 + .02, .92], [z1 - .05, 1.2]]) if (head || z < z1 - .3) {
      rb(PAINT, x - .4, x + .4, .52, h - .05, z - .012, z + .014, .012, [.25, .3, .27]);
      for (const e of [-1, 1]) tube(x + e * .43, .3, z, x + e * .43, h - .04, z, .017);
      tube(x - .43, h - .03, z, x + .43, h - .03, z, .017);
    }
    b.mesh('canvas', chamfer(.88, .235, z1 - z0 - .2, .045), x, .6325, (z0 + z1) / 2 - .01, 0, { ...one, tint: SHEET });
    // 枕頭：壓扁、中間鼓起
    const g = new THREE.SphereGeometry(.5, 10, 7), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.pow(Math.abs(v * 2), .55) / 2; const X = f(p.getX(i)), Z = f(p.getZ(i)); p.setXYZ(i, X * .62, p.getY(i) * (.17 - .16 * (X * X + Z * Z)) + Math.sin(X * 14 + Z * 9 + s) * .004, Z * .38); }
    g.computeVertexNormals(); b.mesh('canvas', g, x + .02 * Math.sin(s), .805, z1 - .33, .06 * Math.sin(s * 3), { ...one, tint: [.52, .53, .515] });
    if (made) blanket(x, z0 + .1, z1 - .72, .75, .44, [.12, .2, .23], s); else blanket(x, z0 + .1, z0 + .5, .75, .44, [.12, .2, .23], s);
  }
  // 推床：薄墊、兩側折下的扶手、大輪
  function trolley(x0, x1, z0, z1) {
    solid.add({ x0, x1, y0: .6, y1: .8, z0, z1, mat: 'metal' });
    const cx = (x0 + x1) / 2, w = .36, L = z1 - z0;
    rb(METAL, cx - w, cx + w, .62, .66, z0 + .05, z1 - .05, .01, STEEL);
    b.mesh(PAINT, chamfer(w * 2 - .04, .1, L - .2, .03), cx, .71, (z0 + z1) / 2, 0, { ...one, tint: [.022, .035, .045] });
    for (const e of [-1, 1]) {
      const X = cx + e * w; tube(X, .18, z0 + .25, X, .18, z1 - .25, .016); tube(X + e * .03, .8, z0 + .4, X + e * .03, .8, z1 - .4, .012);
      for (const z of [z0 + .25, z1 - .25]) { wheel(X, z, .085); tube(X, .2, z, cx + e * w * .8, .62, z, .018); }
      for (const z of [z0 + .4, (z0 + z1) / 2, z1 - .4]) tube(X + e * .03, .8, z, X, .64, z, .009);
    }
    for (const z of [z0 + .02, z1 - .02]) { tube(cx - w, .84, z, cx + w, .84, z, .014); for (const e of [-1, 1]) tube(cx + e * w, .64, z, cx + e * w, .84, z, .014); }
  }
  return { PAINT, METAL, counter, cabinet, bed, trolley, tube, rb };
}
